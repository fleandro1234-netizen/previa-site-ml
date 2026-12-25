// Tarefa diária: vence o que passou, apaga o que passou do prazo de guarda e faz a cópia cifrada.
import { diaSeguinte, somaMin } from "../../nucleo/indice.mjs";
import { cifra } from "../seguranca/cifra.mjs";
import { sha256 } from "../seguranca/chaves.mjs";
import { ehORobo } from "../seguranca/robo.mjs";
import { Falha, json, lerConsulta, lerCorpo } from "./comum.mjs";

// Prazos de guarda, em dias. PRAZOS A CONFIRMAR pelo profissional e pelo advogado.
export const PRAZOS = Object.freeze({
  naoConfirmadoAposHorario: 7, // REQ-LGPD-11: 7 dias depois do horário pedido...
  naoConfirmadoAposEnvio: 30, //  REQ-LGPD-11: ...ou 30 dias depois do envio, o que vier primeiro
  recusadoCancelado: 6, //        REQ-LGPD-12: "em até 7 dias"; a tarefa é diária, então 6 garante
  contatoAposUltimo: 365, //      REQ-LGPD-13: WhatsApp e cônjuge, 12 meses após o último horário
  nomeEDatas: 1826, //            REQ-LGPD-13: nome e datas, 5 anos
  registroDeAcesso: 183, //       REQ-LGPD-14: 6 meses
  privacidadeRespondida: 1826, // comprovante sem nome do pedido de direito
  conviteVencido: 7,
  tentativas: 2,
  copias: 30, //                  o que o aviso de privacidade promete
});

const antes = (agora, dias) => somaMin(agora, -dias * 1440);

export function aApagar(pedidos, agora) {
  const corte = (dias) => antes(agora, dias);
  const sai = new Set(pedidos.filter((p) => {
    if (["aguardando", "proposto", "expirado"].includes(p.estado)) {
      return p.inicio <= corte(PRAZOS.naoConfirmadoAposHorario) || p.criado_em <= corte(PRAZOS.naoConfirmadoAposEnvio);
    }
    if (p.estado === "recusado" || p.estado === "cancelado") return p.mudou_em <= corte(PRAZOS.recusadoCancelado);
    return p.inicio <= corte(PRAZOS.nomeEDatas); // confirmado que já passou, realizado, faltou
  }).map((p) => p.id));
  // O horário liberado por uma troca aceita (cancelado pelo sistema) é quem guarda o link do casal: o código do
  // link aponta para ele, e é dele que se chega ao horário novo. Fica enquanto existir pedido que o substituiu,
  // e sai na mesma passada em que o último deles sair. Repete até assentar, para a troca da troca.
  const porId = new Map(pedidos.map((p) => [p.id, p]));
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const p of pedidos) {
      if (!p.remarca_de || sai.has(p.id) || !sai.has(p.remarca_de)) continue;
      const anterior = porId.get(p.remarca_de);
      if (anterior?.estado === "cancelado" && anterior.mudou_por === "sistema") {
        sai.delete(anterior.id);
        mudou = true;
      }
    }
  }
  return pedidos.filter((p) => sai.has(p.id)).map((p) => p.id);
}

export function contatosAApagar(pedidos, agora) {
  const ultimo = new Map();
  const comContato = new Set();
  for (const p of pedidos) {
    if (!ultimo.has(p.pessoa_id) || p.inicio > ultimo.get(p.pessoa_id)) ultimo.set(p.pessoa_id, p.inicio);
    if (p.whatsapp || p.conjuge) comContato.add(p.pessoa_id);
  }
  const corte = antes(agora, PRAZOS.contatoAposUltimo);
  return [...comContato].filter((id) => ultimo.get(id) <= corte);
}

// Só o que a própria tarefa grava, com o dia no nome. Armazenamento que não lista ou não apaga fica como está:
// aí a regra de expiração tem de ser configurada nele.
const NOME_DE_COPIA = /^copias\/(\d{4}-\d{2}-\d{2})\.json\.cifrado$/;

export async function apagarCopiasVelhas(copias, agora) {
  if (typeof copias?.list !== "function" || typeof copias.delete !== "function") return;
  const corte = diaSeguinte(agora.slice(0, 10), -PRAZOS.copias);
  const velhas = [];
  let cursor;
  // Lista tudo antes de apagar, para a paginação não pular nada.
  do {
    const pagina = await copias.list({ prefix: "copias/", cursor });
    for (const { key } of pagina.objects) {
      const dia = NOME_DE_COPIA.exec(key)?.[1];
      if (dia && dia < corte) velhas.push(key);
    }
    cursor = pagina.truncated ? pagina.cursor : undefined;
  } while (cursor);
  for (const chave of velhas) await copias.delete(chave);
}

export async function diaria(contexto) {
  const { request, ambiente, agora, url } = contexto;
  if (!(await ehORobo(request, ambiente))) throw new Falha(401, "sem_chave");
  lerConsulta(url);
  await lerCorpo(request, []);
  const { armazem } = ambiente;

  const expirados = await armazem.expirarVencidos(agora);
  // Quem tem pedido de cópia ainda sem resposta não perde nada: senão não haveria o que entregar.
  const retidas = new Set((await armazem.listarPrivacidade())
    .filter((p) => p.tipo === "copia" && !p.respondido_em).map((p) => p.pessoa_id));
  const semRetidas = async () => (await armazem.listarPedidos()).filter((p) => !retidas.has(p.pessoa_id));
  const ids = aApagar(await semRetidas(), agora);
  const apagados = ids.length ? await armazem.apagarPedidos(ids) : 0;
  for (const id of contatosAApagar(await semRetidas(), agora)) await armazem.limparContatos(id);
  await armazem.apagarPessoasSemPedidos();
  await armazem.limpar({
    agora,
    registroAntes: antes(agora, PRAZOS.registroDeAcesso),
    convitesAntes: antes(agora, PRAZOS.conviteVencido),
    tentativasAntes: antes(agora, PRAZOS.tentativas),
    privacidadeAntes: antes(agora, PRAZOS.privacidadeRespondida),
  });
  await armazem.anotar({ quando: agora, acao: "tarefa_diaria", alvo: `expirados=${expirados} apagados=${apagados}` });

  const fechada = await cifra(ambiente, await armazem.exportarTudo());
  const resumo = await sha256(fechada);
  // Se guardar falhar, a resposta é erro e o robô tenta de novo.
  if (ambiente.COPIAS) {
    await ambiente.COPIAS.put(`copias/${agora.slice(0, 10)}.json.cifrado`, fechada);
    await apagarCopiasVelhas(ambiente.COPIAS, agora);
  }
  return json(200, { expirados, apagados, copia: { bytes: fechada.byteLength, sha256: resumo } });
}
