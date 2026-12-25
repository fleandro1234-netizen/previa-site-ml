import { diaSeguinte, somaMin } from "../../nucleo/indice.mjs";
import { cifra } from "../seguranca/cifra.mjs";
import { sha256 } from "../seguranca/chaves.mjs";
import { ehORobo } from "../seguranca/robo.mjs";
import { Falha, herdaCodigo, json, lerAjustes, lerConsulta, lerCorpo, liberaAnterior } from "./comum.mjs";

export const PRAZOS = Object.freeze({
  naoConfirmadoAposHorario: 7,
  naoConfirmadoAposEnvio: 30,
  recusadoCancelado: 6,
  contatoAposUltimo: 365,
  nomeEDatas: 1826,
  registroDeAcesso: 183,
  privacidadeRespondida: 1826,
  conviteVencido: 7,
  tentativas: 2,
  copias: 30,
});

const antes = (agora, dias) => somaMin(agora, -dias * 1440);
const ACEITOS = ["confirmado", "realizado", "faltou"];
const VALEM = ["aguardando", "proposto", ...ACEITOS];

export function aApagar(pedidos, agora) {
  const corte = (dias) => antes(agora, dias);
  const sai = new Set(pedidos.filter((p) => {
    if (["aguardando", "proposto", "expirado"].includes(p.estado)) {
      return p.inicio <= corte(PRAZOS.naoConfirmadoAposHorario) || p.criado_em <= corte(PRAZOS.naoConfirmadoAposEnvio);
    }
    if (p.estado === "recusado" || p.estado === "cancelado") return p.mudou_em <= corte(PRAZOS.recusadoCancelado);
    return p.inicio <= corte(PRAZOS.nomeEDatas);
  }).map((p) => p.id));
  const porId = new Map(pedidos.map((p) => [p.id, p]));
  for (const p of pedidos) {
    if (sai.has(p.id) || p.codigo_hash || !p.remarca_de || !VALEM.includes(p.estado)) continue;
    const caminho = [];
    let dono = porId.get(p.remarca_de);
    for (let passo = 0; passo < 6 && dono && !dono.codigo_hash; passo += 1) {
      caminho.push(dono);
      dono = dono.remarca_de ? porId.get(dono.remarca_de) : undefined;
    }
    if (dono?.codigo_hash) for (const q of [...caminho, dono]) sai.delete(q.id);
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

const NOME_DE_COPIA = /^copias\/(\d{4}-\d{2}-\d{2})\.json\.cifrado$/;

export async function apagarCopiasVelhas(copias, agora) {
  if (typeof copias?.list !== "function" || typeof copias.delete !== "function") return;
  const corte = diaSeguinte(agora.slice(0, 10), -PRAZOS.copias);
  const velhas = [];
  let cursor;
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
  const todos = await armazem.listarPedidos();
  const porId = new Map(todos.map((p) => [p.id, p]));
  const ajustes = await lerAjustes(ambiente);
  for (const p of todos) {
    if (!p.remarca_de) continue;
    const preso = ACEITOS.includes(p.estado) && porId.get(p.remarca_de)?.estado === "confirmado";
    if (preso) await liberaAnterior(contexto, p, ajustes);
    else if (!p.codigo_hash) await herdaCodigo(contexto, p);
  }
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
  if (ambiente.COPIAS) {
    await ambiente.COPIAS.put(`copias/${agora.slice(0, 10)}.json.cifrado`, fechada);
    await apagarCopiasVelhas(ambiente.COPIAS, agora);
  }
  return json(200, { expirados, apagados, copia: { bytes: fechada.byteLength, sha256: resumo } });
}
