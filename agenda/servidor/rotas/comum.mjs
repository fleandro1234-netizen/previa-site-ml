import {
  deSP, diaSeguinte, ehData, iniciais, linkWhatsApp, msDe, podeCancelar, paraSP, primeiroNome,
  rotuloCompleto, rotuloEstado, semanaDe, somaMin, textoWhatsApp, transicao, venceu,
} from "../../nucleo/indice.mjs";
import { AJUSTES_INICIAIS } from "../ajustes-iniciais.mjs";
import { remontaCodigo } from "../seguranca/chaves.mjs";

export const TETO_CORPO = 16 * 1024;
export const PRAZO_DESFAZER_MIN = 10;

export class Falha extends Error {
  constructor(status, codigo, campos) {
    super(codigo);
    this.status = status;
    this.codigo = codigo;
    this.campos = campos;
  }
}

export const validacao = (campos) => new Falha(400, "validacao", campos);

export function json(status, dados, cabecalhos = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cabecalhos },
  });
}

const estranhos = (chaves, permitidas) => {
  const sobra = chaves.filter((k) => !permitidas.includes(k));
  if (sobra.length) throw validacao(Object.fromEntries(sobra.map((k) => [k, "campo_desconhecido"])));
};

export async function lerCorpo(request, permitidas) {
  if (Number(request.headers.get("Content-Length") ?? 0) > TETO_CORPO) throw new Falha(413, "corpo_grande");
  const texto = await request.text();
  if (texto.length > TETO_CORPO) throw new Falha(413, "corpo_grande");
  let corpo;
  try {
    corpo = texto ? JSON.parse(texto) : {};
  } catch {
    throw validacao({ corpo: "invalido" });
  }
  if (corpo === null || typeof corpo !== "object" || Array.isArray(corpo)) throw validacao({ corpo: "invalido" });
  if (permitidas) estranhos(Object.keys(corpo), permitidas);
  return corpo;
}

export function lerConsulta(url, permitidas = []) {
  estranhos([...url.searchParams.keys()], permitidas);
  return Object.fromEntries(url.searchParams);
}

export function exigeData(valor, campo) {
  if (!ehData(valor)) throw validacao({ [campo]: "data_invalida" });
  return valor;
}

export async function lerAjustes(ambiente) {
  return (await ambiente.armazem.lerAjustes()) ?? structuredClone(AJUSTES_INICIAIS);
}

export function vivo(pedido, agora) {
  if (!venceu(pedido, agora)) return pedido;
  return { ...transicao(pedido, "expirar", { ator: "sistema", agora }).pedido, anterior: null, mudou_por: "sistema" };
}

export function local(pedido, ajustes) {
  return pedido.modalidade === "online" ? ajustes.link_online : ajustes.local_presencial;
}

export const DIAS_DA_TROCA = 35;
const DIAS_DO_RECADO = 7;
const ESPERAM = ["aguardando", "proposto"];
const ACEITOS = ["confirmado", "realizado", "faltou"];
const esperando = (p) => ESPERAM.includes(p.estado);
const naoDeu = (p) => p.estado === "recusado" || p.estado === "expirado"
  || (p.estado === "cancelado" && p.mudou_por === "profissional");

export function encosta(a, b, intervalo_min) {
  const folga = intervalo_min * 60_000;
  return msDe(a.inicio) < msDe(b.fim) + folga && msDe(a.fim) + folga > msDe(b.inicio);
}

const ordem = (p) => (ACEITOS.includes(p.estado) ? 0 : esperando(p) ? 1 : 2);
export function filhosDe(pedido, lista, agora) {
  if (!pedido.id) return [];
  return lista.filter((p) => p.remarca_de === pedido.id).map((p) => vivo(p, agora)).sort((a, b) =>
    b.criado_em.localeCompare(a.criado_em) || b.mudou_em.localeCompare(a.mudou_em) || ordem(a) - ordem(b));
}

export function horarioQueVale(pedido, lista, agora) {
  const porId = new Map(lista.map((p) => [p.id, p]));
  let atual = pedido;
  for (let passo = 0; passo < 6; passo += 1) {
    const filhos = filhosDe(atual, lista, agora);
    const aceito = filhos.find((f) => ACEITOS.includes(f.estado));
    const espera = filhos.find(esperando);
    const substituido = atual.estado === "cancelado" && filhos.length > 0
      && (atual.mudou_por === "sistema" || (atual.mudou_por === "profissional" && Boolean(aceito ?? espera)));
    if (substituido) {
      atual = aceito ?? espera ?? filhos[0];
      continue;
    }
    const pai = atual.remarca_de ? porId.get(atual.remarca_de) : undefined;
    if (pai?.estado === "confirmado" && !ACEITOS.includes(atual.estado)) {
      atual = pai;
      continue;
    }
    break;
  }
  const filhos = filhosDe(atual, lista, agora);
  const confirmado = atual.estado === "confirmado";
  const pendentes = confirmado ? filhos.filter(esperando) : [];
  const recente = (p) => msDe(agora) - msDe(p.mudou_em) < DIAS_DO_RECADO * 86_400_000;
  const recado = confirmado && !pendentes.length && filhos[0] && naoDeu(filhos[0]) && recente(filhos[0]) ? filhos[0] : null;
  return {
    atual,
    pendentes,
    visivel: pendentes[0] ?? recado,
    aceito: confirmado ? filhos.find((f) => ACEITOS.includes(f.estado)) ?? null : null,
    pai: atual.remarca_de ? porId.get(atual.remarca_de) ?? null : null,
  };
}

export const pedidosDaTroca = ({ ambiente, agora }) =>
  ambiente.armazem.listarPedidos({ de: somaMin(agora, -DIAS_DA_TROCA * 1440) });

export async function donoDoCodigo(ambiente, pedido) {
  let dono = pedido;
  for (let passo = 0; passo < 6 && dono && !dono.codigo_hash && dono.remarca_de; passo += 1) {
    dono = await ambiente.armazem.pedidoPorId(dono.remarca_de);
  }
  return dono?.codigo_hash ? dono : null;
}

async function quemTemOLink(ambiente, pedido) {
  let topo = pedido;
  for (let passo = 0; passo < 6 && !topo.codigo_hash && topo.remarca_de; passo += 1) {
    const acima = await ambiente.armazem.pedidoPorId(topo.remarca_de);
    if (!acima) break;
    topo = acima;
  }
  if (topo.codigo_hash || !topo.id) return topo.codigo_hash ? topo : null;
  const depois = await ambiente.armazem.listarPedidos({ de: topo.criado_em });
  let frente = [topo.id];
  for (let passo = 0; passo < 6 && frente.length; passo += 1) {
    const filhos = depois.filter((p) => frente.includes(p.remarca_de));
    const com = filhos.find((p) => p.codigo_hash);
    if (com) return com;
    frente = filhos.map((p) => p.id);
  }
  return null;
}

export async function herdaCodigo({ ambiente, agora }, novo, { firme = false, registra = true } = {}) {
  let para = novo;
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    if (!para?.id || para.codigo_hash || !para.remarca_de) break;
    const aceito = ACEITOS.includes(para.estado);
    if (!aceito && !esperando(para)) break;
    let r;
    try {
      const de = await donoDoCodigo(ambiente, para);
      if (!de || de.estado === "confirmado" || (!aceito && !firme && podeDesfazer(de, agora))) break;
      r = await ambiente.armazem.passarCodigo(de.id, de.revisao, para.id, para.revisao);
      if (!r.ok) para = await ambiente.armazem.pedidoPorId(para.id);
    } catch {
      if (registra) await anotaFalha(ambiente, agora, "link_nao_passou", para.id);
      break;
    }
    if (r.ok) return r.para;
  }
  return para ?? novo;
}

async function anotaFalha(ambiente, agora, acao, alvo) {
  try {
    await ambiente.armazem.anotar({ quando: agora, acao, alvo });
  } catch { /* o banco está fora do ar: não há onde anotar */ }
}

export async function liberaAnterior(contexto, novo, ajustes, { registra = true } = {}) {
  const { ambiente, agora } = contexto;
  if (!novo.remarca_de || !ACEITOS.includes(novo.estado)) return novo;
  let ficou = false;
  await semCair(async () => {
    for (let tentativa = 0; tentativa < 3; tentativa += 1) {
      const antigo = await ambiente.armazem.pedidoPorId(novo.remarca_de);
      ficou = antigo?.estado === "confirmado";
      if (!ficou) break;
      const t = transicao(antigo, "cancelar", { ator: "profissional", agora, ajustes });
      if (!t.ok) break;
      const r = await ambiente.armazem.salvarPedido(
        { ...t.pedido, anterior: null, mudou_por: "sistema" }, { revisao: antigo.revisao, agora });
      if (r.ok) {
        ficou = false;
        await ambiente.armazem.anotar({ quando: agora, acao: "troca_aceita", alvo: antigo.id });
        break;
      }
    }
  });
  if (ficou && registra) await anotaFalha(ambiente, agora, "anterior_nao_liberado", novo.remarca_de);
  return herdaCodigo(contexto, novo, { registra });
}

async function semCair(fn) {
  try { await fn(); } catch { /* fica para a próxima tentativa */ }
}

function trocaCasal(troca) {
  const pendente = esperando(troca);
  return {
    estado: pendente ? troca.estado : troca.estado === "expirado" ? "expirado" : "recusado",
    pendente,
    inicio: troca.inicio,
    rotulo: rotuloCompleto(troca.inicio),
    opcoes: troca.opcoes.map((inicio) => ({ inicio, rotulo: rotuloCompleto(inicio) })),
  };
}

export function pedidoCasal(pedido, ajustes, agora, troca = null) {
  const contexto = { ator: "casal", agora, ajustes };
  const pode = podeCancelar(pedido, contexto);
  const esperaTroca = troca !== null && esperando(troca);
  return {
    estado: pedido.estado,
    rotulo_estado: rotuloEstado(pedido.estado, "casal"),
    inicio: pedido.inicio,
    fim: pedido.fim,
    rotulo: rotuloCompleto(pedido.inicio),
    modalidade: pedido.modalidade,
    opcoes: pedido.opcoes.map((inicio) => ({ inicio, rotulo: rotuloCompleto(inicio) })),
    pode_cancelar: pode,
    pode_remarcar: pode && (pedido.estado === "aguardando" || pedido.estado === "confirmado") && !esperaTroca,
    ...(pedido.estado === "confirmado" ? { local: local(pedido, ajustes) } : {}),
    ...(troca ? { troca: trocaCasal(troca) } : {}),
  };
}

export function podeDesfazer(pedido, agora) {
  const { anterior } = pedido;
  if (pedido.mudou_por !== "profissional" || !anterior) return false;
  if (Date.parse(agora) - Date.parse(pedido.mudou_em) >= PRAZO_DESFAZER_MIN * 60_000) return false;
  return !venceu(anterior, agora);
}

export function pedidoPublicavel(p) {
  return {
    id: p.id, estado: p.estado, inicio: p.inicio, fim: p.fim, modalidade: p.modalidade, nome: p.nome,
    whatsapp: p.whatsapp, conjuge: p.conjuge, origem: p.origem, opcoes: p.opcoes, criado_em: p.criado_em,
    mudou_em: p.mudou_em, expira_em: p.expira_em, remarca_de: p.remarca_de, consentimento: p.consentimento,
  };
}

async function avisoDe(ambiente, p, ajustes, agora, pai) {
  const tipo = {
    confirmado: p.inicio > agora ? "confirmacao" : null,
    proposto: "proposta",
    recusado: "recusa",
    cancelado: p.mudou_por === "profissional" ? "cancelamento" : null,
  }[p.estado];
  return tipo ? paraAviso(await mensagemDaTroca(ambiente, tipo, p, ajustes, pai)) : null;
}

const paraAviso = (m) => (m ? { mensagem: m.texto, link_whatsapp: m.link_whatsapp } : null);

export async function mensagemDaTroca(ambiente, tipo, pedido, ajustes, pai) {
  if (tipo !== "recusa" && tipo !== "cancelamento") return mensagem(ambiente, tipo, pedido, ajustes);
  let fica = pai?.estado === "confirmado" ? pai : null;
  if (!fica && tipo === "recusa" && pedido.remarca_de) {
    const dono = await quemTemOLink(ambiente, pedido);
    if (dono && dono.id !== pedido.id && dono.estado === "confirmado") fica = dono;
  }
  return mensagem(ambiente, fica ? "recusa_troca" : tipo, pedido, ajustes, fica);
}

export async function ligadosDe(contexto, p) {
  const { ambiente, agora } = contexto;
  const pai = p.remarca_de ? await ambiente.armazem.pedidoPorId(p.remarca_de) : null;
  const olha = p.estado === "confirmado" || podeDesfazer(p, agora);
  const filhos = olha ? filhosDe(p, await pedidosDaTroca(contexto), agora) : [];
  return {
    pai,
    filho: p.estado === "confirmado" ? filhos.find(esperando) ?? null : null,
    aceito: filhos.find((f) => ACEITOS.includes(f.estado)) ?? null,
  };
}

export function ligadosNaLista(todos) {
  const porId = new Map(todos.map((p) => [p.id, p]));
  const esperam = new Map(todos.filter((p) => p.remarca_de && esperando(p)).map((p) => [p.remarca_de, p]));
  return (p) => ({
    pai: p.remarca_de ? porId.get(p.remarca_de) ?? null : null,
    filho: p.estado === "confirmado" ? esperam.get(p.id) ?? null : null,
  });
}

const resumoDaTroca = (p) => ({ id: p.id, estado: p.estado, inicio: p.inicio, rotulo: rotuloCompleto(p.inicio) });

export async function pedidoPainel({ ambiente, agora }, p, ajustes, ligados = null) {
  const amanha = p.estado === "confirmado" && paraSP(p.inicio).data === diaSeguinte(paraSP(agora).data);
  return {
    ...pedidoPublicavel(p),
    rotulo: rotuloCompleto(p.inicio),
    rotulo_estado: rotuloEstado(p.estado, "profissional"),
    iniciais: iniciais(p.nome, p.conjuge),
    pode_desfazer: podeDesfazer(p, agora) && !ligados?.filho && !ligados?.aceito,
    aviso: await avisoDe(ambiente, p, ajustes, agora, ligados?.pai),
    ...(amanha ? { vespera: paraAviso(await mensagem(ambiente, "vespera", p, ajustes)) } : {}),
    ...(ligados?.pai ? { troca_de: resumoDaTroca(ligados.pai) } : {}),
    ...(ligados?.filho ? { troca_para: resumoDaTroca(ligados.filho) } : {}),
  };
}

export function linkDoSite(ambiente, caminho) {
  const final = ambiente.PAGINA_COM_ARQUIVO ? caminho.replace("/pedir/#", "/pedir/index.html#") : caminho;
  return `${(ambiente.ORIGEM ?? "").replace(/\/+$/, "")}${final}`;
}

export async function mensagem(ambiente, tipo, pedido, ajustes, atual = null) {
  if (!pedido.whatsapp) return null;
  const dono = await quemTemOLink(ambiente, atual ?? pedido);
  const codigo = dono ? await remontaCodigo(ambiente, "acesso", dono.codigo_nonce, dono.codigo_hash) : null;
  const texto = textoWhatsApp(tipo, {
    primeiro_nome: primeiroNome(pedido.nome),
    inicio: pedido.inicio,
    modalidade: pedido.modalidade,
    opcoes: pedido.opcoes,
    link: codigo ? linkDoSite(ambiente, `/pedir/#c=${codigo}`) : undefined,
    local: tipo === "confirmacao" ? local(pedido, ajustes) : undefined,
    ...(atual ? { atual: atual.inicio } : {}),
  });
  return { texto, link_whatsapp: linkWhatsApp(pedido.whatsapp, texto) };
}

export function janela(de, ate) {
  return {
    de: deSP(diaSeguinte(semanaDe(de).inicio, -1), "00:00"),
    ate: deSP(diaSeguinte(semanaDe(ate).fim, 2), "00:00"),
  };
}

export async function baseDaAgenda({ ambiente, agora }, de, ate, ignorar = null) {
  const { armazem } = ambiente;
  const [pedidos, bloqueios, aberturas] = await Promise.all([
    armazem.listarPedidos({ ...janela(de, ate), estados: ["aguardando", "confirmado"] }),
    armazem.listarBloqueios(),
    armazem.listarAberturas(),
  ]);
  const ocupacoes = pedidos.filter((p) => !venceu(p, agora) && p.id !== ignorar);
  return { bloqueios, aberturas, ocupacoes };
}

export const regrasDoCasal = (a) => ({
  intervalo_min: a.intervalo_min, limite_dia: a.limite_dia, limite_semana: a.limite_semana,
});

export const regrasDele = (a) => ({ intervalo_min: a.intervalo_min, limite_dia: null, limite_semana: null });
export const ajustesDele = (a) => ({
  ...a, antecedencia_min_h: 0, antecedencia_max_dias: 366, limite_dia: null, limite_semana: null,
});
