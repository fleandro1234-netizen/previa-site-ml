// Face do casal (PLANO, seção 5.1). Sem conta: o que identifica é o código do link.
import {
  diaSeguinte, ehInstante, horarioEstaLivre, horariosLivres, novoPedido, rotuloDia, rotuloHora,
  transicao, validaPedidoPublico,
} from "../../nucleo/indice.mjs";
import { identidadeDe, textosParaTela, VERSAO_TEXTO } from "../textos.mjs";
import { criaCodigo, sha256 } from "../seguranca/chaves.mjs";
import { ipDe, limita } from "../seguranca/limite.mjs";
import { passouNaVerificacao } from "../seguranca/robo.mjs";
import {
  baseDaAgenda, encosta, exigeData, Falha, horarioQueVale, json, lerAjustes, lerConsulta, lerCorpo, liberaAnterior,
  pedidoCasal, pedidosDaTroca, regrasDele, regrasDoCasal, validacao, vivo,
} from "./comum.mjs";

const MAIOR_PERIODO_DIAS = 186;
const soPorConvite = () => new Falha(403, "so_por_convite");
const indisponivel = () => new Falha(409, "horario_indisponivel");

export async function config({ ambiente, url }) {
  lerConsulta(url);
  const a = await lerAjustes(ambiente);
  return json(200, {
    modo_pedido: a.modo_pedido,
    modalidades: a.modalidades,
    duracao_min: a.duracao_min,
    antecedencia_min_h: a.antecedencia_min_h,
    antecedencia_max_dias: a.antecedencia_max_dias,
    expira_pedido_h: a.expira_pedido_h,
    versao_texto: VERSAO_TEXTO,
    identidade: identidadeDe(ambiente),
    textos: textosParaTela(identidadeDe(ambiente)),
    verificacao_chave: (ambiente.VERIFICACAO_SEGREDO && ambiente.VERIFICACAO_CHAVE) || null,
  });
}

async function conviteVale({ ambiente, agora }, convite) {
  return typeof convite === "string" && convite !== ""
    && ambiente.armazem.conviteValido(await sha256(convite), agora);
}

export async function horarios(contexto) {
  const { request, ambiente, agora, url } = contexto;
  const q = lerConsulta(url, ["de", "ate"]);
  // Código e convite são credenciais: vêm em cabeçalho, para não ficarem em registro de acesso.
  const codigo = request.headers.get("X-Codigo");
  const convite = request.headers.get("X-Convite");
  const de = exigeData(q.de, "de");
  const ate = exigeData(q.ate, "ate");
  if (ate > diaSeguinte(de, MAIOR_PERIODO_DIAS)) throw validacao({ ate: "fora_do_limite" });
  const ajustes = await lerAjustes(ambiente);
  // Quem já tem pedido e quer remarcar manda o código dele: vê os horários mesmo no modo convite, sem o próprio
  // pedido contar contra o limite do dia e da semana.
  const dono = codigo === null ? null : (await porCodigo(contexto, codigo)).pedido;
  const remarca = dono !== null && transicao(dono, "cancelar", { ator: "casal", agora, ajustes }).ok;
  if (ajustes.modo_pedido === "convite" && !remarca && !(await conviteVale(contexto, convite))) throw soPorConvite();
  const base = await baseDaAgenda(contexto, de, ate, remarca ? dono.id : null);
  // Horário confirmado continua reservado até a troca ser aceita: o novo não pode encostar nele.
  const fica = remarca && dono.estado === "confirmado";
  const livres = horariosLivres({ ajustes, ...base, agora, de, ate })
    .filter((h) => !fica || !encosta(h, dono, ajustes.intervalo_min));
  const dias = [];
  for (const h of livres) {
    let dia = dias[dias.length - 1];
    if (dia?.data !== h.data) dias.push(dia = { data: h.data, rotulo: rotuloDia(h.data), horarios: [] });
    dia.horarios.push({ inicio: h.inicio, hora: h.hora, rotulo_hora: rotuloHora(h.hora), modalidades: h.modalidades });
  }
  return json(200, { dias });
}

export async function pedir(contexto) {
  const { request, ambiente, agora, url } = contexto;
  lerConsulta(url);
  const ip = ipDe(request);
  await limita(contexto, "pedido_ip", ip);
  const corpo = await lerCorpo(request, null); // o núcleo recusa campo a mais
  const ajustes = await lerAjustes(ambiente);

  const conviteHash = (await conviteVale(contexto, corpo.convite)) ? await sha256(corpo.convite) : null;
  if (ajustes.modo_pedido === "convite" && !conviteHash) throw soPorConvite();

  const v = validaPedidoPublico(corpo, { ajustes });
  if (!v.ok) {
    // Quando só falta a ciência do cônjuge, o erro diz isso; com outros campos errados, vão todos juntos.
    const soCiencia = Object.keys(v.erros).join() === "ciencia_conjuge";
    throw soCiencia ? new Falha(400, "ciencia_conjuge", v.erros) : validacao(v.erros);
  }
  if (v.dados.versao_texto !== VERSAO_TEXTO) throw validacao({ versao_texto: "desconhecida" });
  await limita(contexto, "pedido_telefone", v.dados.whatsapp);
  if (!(await passouNaVerificacao(ambiente, corpo.verificacao, ip))) throw new Falha(403, "verificacao");

  const { inicio, modalidade } = v.dados;
  const dia = inicio.slice(0, 10);
  const base = await baseDaAgenda(contexto, diaSeguinte(dia, -1), diaSeguinte(dia, 1));
  const livre = horarioEstaLivre({ ajustes, ...base, agora, inicio, modalidade });
  if (!livre.ok) throw indisponivel();

  const acesso = await criaCodigo(ambiente, "acesso");
  const pedido = novoPedido({
    dados: v.dados, horario: livre.horario, modalidade, origem: conviteHash ? "convite" : "site", agora, ajustes,
  });
  const r = await ambiente.armazem.criarPedidoSeLivre(
    { ...pedido, codigo_hash: acesso.hash, codigo_nonce: acesso.nonce },
    { regras: regrasDoCasal(ajustes), conviteHash, agora });
  if (!r.ok) throw r.erro === "convite" ? soPorConvite() : indisponivel();
  await ambiente.armazem.anotar({ quando: agora, acao: "pedido", alvo: r.pedido.id });
  return json(201, { codigo: acesso.codigo, pedido: pedidoCasal(r.pedido, ajustes, agora) });
}

// Usado só para gastar o mesmo trabalho quando o código não existe.
const FANTASMA = Object.freeze({
  estado: "confirmado", inicio: "2000-01-01T12:00:00Z", fim: "2000-01-01T13:00:00Z", modalidade: "online",
  opcoes: [], expira_em: null,
});

// Mesmas consultas e mesmo trabalho para código certo e errado.
// O código leva ao horário que está VALENDO: numa troca de horário confirmado, o link do casal continua o mesmo
// antes e depois de o profissional responder (ver horarioQueVale). `pendentes` são as trocas esperando resposta.
async function porCodigo(contexto, codigo) {
  const { ambiente, agora, request } = contexto;
  const digitado = typeof codigo === "string" ? codigo.slice(0, 100) : "";
  await limita(contexto, "codigo_ip", ipDe(request));
  await limita(contexto, "codigo_digitado", digitado);
  const pedido = await ambiente.armazem.pedidoPorCodigo(await sha256(digitado));
  const ajustes = await lerAjustes(ambiente);
  const recentes = await pedidosDaTroca(contexto);
  let vale = horarioQueVale(vivo(pedido ?? FANTASMA, agora), recentes, agora);
  // Estado do meio de uma troca aceita (o novo confirmado e o anterior ainda não liberado): termina agora.
  if (vale.aceito) {
    await liberaAnterior(contexto, vale.aceito, ajustes);
    vale = horarioQueVale(vale.aceito, recentes.filter((p) => p.id !== vale.atual.id), agora);
  } else if (vale.pai?.estado === "confirmado" && vale.atual.estado === "confirmado") {
    await liberaAnterior(contexto, vale.atual, ajustes);
  }
  const casal = pedidoCasal(vale.atual, ajustes, agora, vale.visivel);
  if (!pedido) throw new Falha(404, "nao_encontrado");
  return { pedido: vale.atual, ajustes, casal, pendentes: vale.pendentes };
}

export async function ver(contexto) {
  lerConsulta(contexto.url);
  const { casal } = await porCodigo(contexto, contexto.request.headers.get("X-Codigo"));
  return json(200, { pedido: casal });
}

async function acaoDoCasal(contexto, permitidos) {
  lerConsulta(contexto.url);
  const corpo = await lerCorpo(contexto.request, ["c", ...permitidos]);
  if (permitidos.includes("inicio") && !ehInstante(corpo.inicio)) throw validacao({ inicio: "data_invalida" });
  return { corpo, ...(await porCodigo(contexto, corpo.c)) };
}

const transicaoRecusada = (erro) => new Falha(409, erro === "conflito" ? "transicao_invalida" : erro);
const doCasal = (pedido) => ({ ...pedido, anterior: null, mudou_por: "casal" });

// Cancela as trocas que esperam resposta. O horário confirmado não é tocado. Devolve quantas cancelou.
async function desisteDasTrocas({ ambiente, agora }, pendentes, ajustes) {
  let quantas = 0;
  for (const troca of pendentes) {
    const t = transicao(troca, "cancelar", { ator: "casal", agora, ajustes });
    if (!t.ok) continue;
    const r = await ambiente.armazem.salvarPedido(doCasal(t.pedido), { revisao: troca.revisao, agora });
    if (!r.ok) continue;
    await ambiente.armazem.anotar({ quando: agora, acao: "casal_desistiu_da_troca", alvo: troca.id });
    quantas += 1;
  }
  return quantas;
}

export async function escolher(contexto) {
  const { ambiente, agora } = contexto;
  const { corpo, pedido, ajustes, pendentes } = await acaoDoCasal(contexto, ["inicio"]);
  // Troca com outros horários propostos: a escolha vale para o pedido novo, e o atual só é liberado depois.
  const alvo = pendentes.find((p) => p.estado === "proposto") ?? pedido;
  const t = transicao(alvo, "escolher", { ator: "casal", agora, ajustes, inicio: corpo.inicio });
  if (!t.ok) {
    if (alvo.estado === "proposto") throw indisponivel();
    throw transicaoRecusada(t.erro);
  }
  if (corpo.inicio <= agora) throw indisponivel();
  const r = await ambiente.armazem.salvarPedido(doCasal(t.pedido),
    { revisao: alvo.revisao, regras: regrasDele(ajustes), agora });
  if (!r.ok) throw r.erro === "conflito" ? transicaoRecusada(r.erro) : indisponivel();
  await liberaAnterior(contexto, r.pedido, ajustes);
  await ambiente.armazem.anotar({ quando: agora, acao: "casal_escolheu", alvo: alvo.id });
  return json(200, { pedido: pedidoCasal(r.pedido, ajustes, agora) });
}

export async function cancelar(contexto) {
  const { ambiente, agora } = contexto;
  const { pedido, ajustes, pendentes } = await acaoDoCasal(contexto, []);
  const t = transicao(pedido, "cancelar", { ator: "casal", agora, ajustes });
  if (!t.ok) throw transicaoRecusada(t.erro);
  const r = await ambiente.armazem.salvarPedido(doCasal(t.pedido), { revisao: pedido.revisao, agora });
  if (!r.ok) throw transicaoRecusada(r.erro);
  await ambiente.armazem.anotar({ quando: agora, acao: "casal_cancelou", alvo: pedido.id });
  // Quem cancela o horário atual não fica com uma troca pedida para ele.
  await desisteDasTrocas(contexto, pendentes, ajustes);
  return json(200, { pedido: pedidoCasal(r.pedido, ajustes, agora) });
}

// Desistir da troca pedida: o horário confirmado continua como está.
export async function desistir(contexto) {
  const { agora } = contexto;
  const { pedido, ajustes, pendentes } = await acaoDoCasal(contexto, []);
  if (!(await desisteDasTrocas(contexto, pendentes, ajustes))) throw transicaoRecusada("transicao_invalida");
  return json(200, { pedido: pedidoCasal(pedido, ajustes, agora) });
}

// Dois casos (PLANO, seção 4.5):
// - pedido que ainda ESPERA resposta: sai o pedido antigo e entra o novo, com código novo (nada estava garantido);
// - horário já CONFIRMADO: o pedido novo espera a resposta e o horário atual CONTINUA valendo, com o mesmo link.
//   Só quando o profissional aceita o novo é que o anterior é liberado (liberaAnterior). Se ele recusar, se o
//   prazo vencer ou se o casal desistir, o horário confirmado fica como está.
export async function remarcar(contexto) {
  const { ambiente, agora } = contexto;
  const { corpo, pedido, ajustes, pendentes } = await acaoDoCasal(contexto, ["inicio"]);
  const fim = transicao(pedido, "cancelar", { ator: "casal", agora, ajustes });
  if (!fim.ok) throw transicaoRecusada(fim.erro);
  if (pedido.estado === "proposto") throw transicaoRecusada("transicao_invalida");
  const mantem = pedido.estado === "confirmado";
  if (mantem && pendentes.length) throw new Falha(409, "troca_pendente");

  const { inicio } = corpo;
  const dia = inicio.slice(0, 10);
  const base = await baseDaAgenda(contexto, diaSeguinte(dia, -1), diaSeguinte(dia, 1), pedido.id);
  const livre = horarioEstaLivre({ ajustes, ...base, agora, inicio, modalidade: pedido.modalidade });
  if (!livre.ok) throw indisponivel();
  // O horário atual continua reservado: o novo não pode encostar nele (o banco também recusaria).
  if (mantem && encosta(livre.horario, pedido, ajustes.intervalo_min)) throw indisponivel();

  const acesso = await criaCodigo(ambiente, "acesso");
  const novo = novoPedido({
    dados: { nome: pedido.nome, whatsapp: pedido.whatsapp, conjuge: pedido.conjuge },
    horario: livre.horario, modalidade: pedido.modalidade, agora, ajustes, remarca_de: pedido.id,
    // Quem remarca volta a esperar a confirmação, mesmo que o primeiro tenha sido marcado por ele.
    origem: pedido.origem === "profissional" ? "site" : pedido.origem,
  });
  // O armazém grava o antigo e cria o novo de uma vez, sem contar o antigo nos limites. Com o horário
  // confirmado, o antigo vai como está: só a criação do novo é que importa.
  const antigo = mantem ? pedido : { ...doCasal(fim.pedido), codigo_hash: null, codigo_nonce: null };
  const r = await ambiente.armazem.trocarPedido(antigo, pedido.revisao,
    { ...novo, consentimento: pedido.consentimento, codigo_hash: acesso.hash, codigo_nonce: acesso.nonce },
    { regras: regrasDoCasal(ajustes), agora });
  if (!r.ok) throw r.erro === "conflito" ? transicaoRecusada(r.erro) : indisponivel();
  await ambiente.armazem.anotar({ quando: agora, acao: mantem ? "casal_pediu_troca" : "casal_remarcou", alvo: r.pedido.id });
  if (!mantem) return json(200, { codigo: acesso.codigo, pedido: pedidoCasal(r.pedido, ajustes, agora) });
  // O link do casal não muda: é o do horário que continua valendo.
  return json(200, { codigo: corpo.c, pedido: pedidoCasal(pedido, ajustes, agora, r.pedido) });
}

export async function privacidade(contexto) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  const corpo = await lerCorpo(contexto.request, ["c", "tipo"]);
  if (!["apagar", "copia", "revogar"].includes(corpo.tipo)) throw validacao({ tipo: "fora_do_limite" });
  const { pedido, ajustes, pendentes: trocas } = await porCodigo(contexto, corpo.c);
  const revoga = corpo.tipo === "revogar";
  if (revoga) {
    await cancelaPorRevogacao(contexto, pedido, ajustes);
    await desisteDasTrocas(contexto, trocas, ajustes);
  }
  // Retirar a autorização abre um pedido de exclusão, que o profissional responde.
  const tipo = revoga ? "apagar" : corpo.tipo;
  const pendentes = await ambiente.armazem.listarPrivacidade();
  if (!pendentes.some((p) => p.pessoa_id === pedido.pessoa_id && p.tipo === tipo && !p.respondido_em)) {
    await ambiente.armazem.criarPrivacidade({ pessoa_id: pedido.pessoa_id, tipo, criado_em: agora });
    if (!revoga) await ambiente.armazem.anotar({ quando: agora, acao: `pediu_${tipo}_dados`, alvo: pedido.pessoa_id });
  }
  if (revoga) await ambiente.armazem.anotar({ quando: agora, acao: "retirou_autorizacao", alvo: pedido.pessoa_id });
  return json(202, { recebido: true });
}

// Só o pedido do próprio código: o número de WhatsApp não é conferido, e quem pedisse com o número de outra pessoa
// não pode desmarcar os horários dela. O prazo de cancelamento não se aplica a quem retira a autorização.
async function cancelaPorRevogacao({ ambiente, agora }, pedido, ajustes) {
  if (pedido.estado === "confirmado" && pedido.inicio <= agora) return;
  const t = transicao(pedido, "cancelar", { ator: "casal", agora, ajustes: { ...ajustes, prazo_cancelar_h: 0 } });
  if (!t.ok) return; // já estava encerrado
  const r = await ambiente.armazem.salvarPedido(doCasal(t.pedido), { revisao: pedido.revisao, agora });
  if (!r.ok) throw transicaoRecusada(r.erro);
  await ambiente.armazem.anotar({ quando: agora, acao: "casal_cancelou", alvo: pedido.id });
}

