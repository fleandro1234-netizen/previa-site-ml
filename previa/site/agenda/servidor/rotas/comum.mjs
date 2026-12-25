// Peças comuns das rotas: resposta, erro, leitura estrita da entrada e montagem do que sai.
import {
  AJUSTES_PADRAO, deSP, diaSeguinte, ehData, iniciais, linkWhatsApp, msDe, podeCancelar, paraSP, primeiroNome,
  rotuloCompleto, rotuloEstado, semanaDe, somaMin, textoWhatsApp, transicao, venceu,
} from "../../nucleo/indice.mjs";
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

// Corpo JSON que tem de ser objeto. `permitidas` nula deixa a conferência para quem chamou.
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
  return (await ambiente.armazem.lerAjustes()) ?? structuredClone(AJUSTES_PADRAO);
}

// Um pedido que passou do prazo já conta como expirado, mesmo antes da tarefa diária gravar.
export function vivo(pedido, agora) {
  if (!venceu(pedido, agora)) return pedido;
  return { ...transicao(pedido, "expirar", { ator: "sistema", agora }).pedido, anterior: null, mudou_por: "sistema" };
}

export function local(pedido, ajustes) {
  return pedido.modalidade === "online" ? ajustes.link_online : ajustes.local_presencial;
}

// Troca de um horário JÁ CONFIRMADO (PLANO, seção 4.5). O pedido novo aponta o atual em `remarca_de` e espera a
// resposta; o atual continua confirmado até o profissional aceitar o novo. Assim o casal nunca fica sem horário.
export const DIAS_DA_TROCA = 35;
const DIAS_DO_RECADO = 7;
const ESPERAM = ["aguardando", "proposto"];
const ACEITOS = ["confirmado", "realizado", "faltou"];
const esperando = (p) => ESPERAM.includes(p.estado);
const naoDeu = (p) => p.estado === "recusado" || p.estado === "expirado"
  || (p.estado === "cancelado" && p.mudou_por === "profissional");

// Dois horários se chocam contando o intervalo entre atendimentos: a mesma conta do armazém e do banco.
export function encosta(a, b, intervalo_min) {
  const folga = intervalo_min * 60_000;
  return msDe(a.inicio) < msDe(b.fim) + folga && msDe(a.fim) + folga > msDe(b.inicio);
}

// Os pedidos que remarcam este, do mais novo para o mais velho. No empate de relógio, o aceito vem primeiro.
const ordem = (p) => (ACEITOS.includes(p.estado) ? 0 : esperando(p) ? 1 : 2);
export function filhosDe(pedido, lista, agora) {
  if (!pedido.id) return [];
  return lista.filter((p) => p.remarca_de === pedido.id).map((p) => vivo(p, agora)).sort((a, b) =>
    b.criado_em.localeCompare(a.criado_em) || b.mudou_em.localeCompare(a.mudou_em) || ordem(a) - ordem(b));
}

// A partir de qualquer pedido da cadeia, o horário que está valendo e as trocas que esperam resposta para ele.
// `lista` são os pedidos recentes (pedidosDaTroca). Não grava nada.
export function horarioQueVale(pedido, lista, agora) {
  const porId = new Map(lista.map((p) => [p.id, p]));
  let atual = pedido;
  for (let passo = 0; passo < 6; passo += 1) {
    const filhos = filhosDe(atual, lista, agora);
    const aceito = filhos.find((f) => ACEITOS.includes(f.estado));
    const espera = filhos.find(esperando);
    // Cancelado pelo sistema = liberado por uma troca aceita: quem vale é o pedido que o substituiu.
    // Cancelado pelo profissional com a troca ainda de pé: o que resta ao casal é o pedido de troca.
    const substituido = atual.estado === "cancelado" && filhos.length > 0
      && (atual.mudou_por === "sistema" || (atual.mudou_por === "profissional" && Boolean(aceito ?? espera)));
    if (substituido) {
      atual = aceito ?? espera ?? filhos[0];
      continue;
    }
    // Troca que espera, foi recusada ou venceu: quem vale é o horário confirmado de onde ela saiu.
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
    // O que o casal vê junto do horário confirmado: a troca que espera, ou a última que não deu certo.
    visivel: pendentes[0] ?? recado,
    // Estado do meio (o novo já confirmado e o anterior ainda não liberado): quem lê termina com liberaAnterior.
    aceito: confirmado ? filhos.find((f) => ACEITOS.includes(f.estado)) ?? null : null,
    pai: atual.remarca_de ? porId.get(atual.remarca_de) ?? null : null,
  };
}

export const pedidosDaTroca = ({ ambiente, agora }) =>
  ambiente.armazem.listarPedidos({ de: somaMin(agora, -DIAS_DA_TROCA * 1440) });

// Troca aceita: o horário anterior só é liberado DEPOIS de o novo estar confirmado. Se esta gravação falhar, o
// casal fica com os dois horários (nunca com nenhum) e a próxima leitura pelo link tenta de novo.
export async function liberaAnterior({ ambiente, agora }, novo, ajustes) {
  if (!novo.remarca_de || !ACEITOS.includes(novo.estado)) return false;
  for (let tentativa = 0; tentativa < 3; tentativa += 1) {
    const antigo = await ambiente.armazem.pedidoPorId(novo.remarca_de);
    if (!antigo || antigo.estado !== "confirmado") return false;
    const t = transicao(antigo, "cancelar", { ator: "profissional", agora, ajustes });
    const r = await ambiente.armazem.salvarPedido(
      { ...t.pedido, anterior: null, mudou_por: "sistema" }, { revisao: antigo.revisao, agora });
    if (r.ok) {
      await ambiente.armazem.anotar({ quando: agora, acao: "troca_aceita", alvo: antigo.id });
      return true;
    }
  }
  return false;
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

// `troca` é o pedido de troca que o casal vê junto deste horário confirmado (horarioQueVale().visivel), ou nulo.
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
    // Uma troca esperando de cada vez.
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

// Os campos do Pedido (PLANO, seção 3), um a um: interno nenhum sai por engano.
export function pedidoPublicavel(p) {
  return {
    id: p.id, estado: p.estado, inicio: p.inicio, fim: p.fim, modalidade: p.modalidade, nome: p.nome,
    whatsapp: p.whatsapp, conjuge: p.conjuge, origem: p.origem, opcoes: p.opcoes, criado_em: p.criado_em,
    mudou_em: p.mudou_em, expira_em: p.expira_em, remarca_de: p.remarca_de, consentimento: p.consentimento,
  };
}

// O que há para avisar no estado ATUAL, ou null. Assim o botão existe mesmo depois de recarregar a página.
// `pai` é o horário de onde este pedido saiu, quando ele é uma troca.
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

// Recusar ou cancelar um pedido de troca não tira o horário do casal: a mensagem diz isso e leva ao link do
// horário que continua.
export function mensagemDaTroca(ambiente, tipo, pedido, ajustes, pai) {
  const continua = (tipo === "recusa" || tipo === "cancelamento") && pai?.estado === "confirmado";
  return mensagem(ambiente, continua ? "recusa_troca" : tipo, pedido, ajustes, continua ? pai : null);
}

// Os dois lados de uma troca vistos pelo painel: de qual horário este pedido vem e se há troca pedida para ele.
export async function ligadosDe(contexto, p) {
  const { ambiente, agora } = contexto;
  const pai = p.remarca_de ? await ambiente.armazem.pedidoPorId(p.remarca_de) : null;
  const filho = p.estado === "confirmado"
    ? filhosDe(p, await pedidosDaTroca(contexto), agora).find(esperando) ?? null
    : null;
  return { pai, filho };
}

// O mesmo, tirado de uma lista de pedidos que já está na mão (o Início): nenhuma consulta a mais.
export function ligadosNaLista(todos) {
  const porId = new Map(todos.map((p) => [p.id, p]));
  const esperam = new Map(todos.filter((p) => p.remarca_de && esperando(p)).map((p) => [p.remarca_de, p]));
  return (p) => ({
    pai: p.remarca_de ? porId.get(p.remarca_de) ?? null : null,
    filho: p.estado === "confirmado" ? esperam.get(p.id) ?? null : null,
  });
}

const resumoDaTroca = (p) => ({ id: p.id, estado: p.estado, inicio: p.inicio, rotulo: rotuloCompleto(p.inicio) });

// `ligados` (ligadosDe) só vem na tela de um pedido: nas listas custaria uma consulta por linha.
export async function pedidoPainel({ ambiente, agora }, p, ajustes, ligados = null) {
  const amanha = p.estado === "confirmado" && paraSP(p.inicio).data === diaSeguinte(paraSP(agora).data);
  return {
    ...pedidoPublicavel(p),
    rotulo: rotuloCompleto(p.inicio),
    rotulo_estado: rotuloEstado(p.estado, "profissional"),
    iniciais: iniciais(p.nome, p.conjuge),
    // Com troca pedida em cima desta confirmação não há o que desfazer (a rota recusa do mesmo jeito).
    pode_desfazer: podeDesfazer(p, agora) && !ligados?.filho,
    aviso: await avisoDe(ambiente, p, ajustes, agora, ligados?.pai),
    ...(amanha ? { vespera: paraAviso(await mensagem(ambiente, "vespera", p, ajustes)) } : {}),
    ...(ligados?.pai ? { troca_de: resumoDaTroca(ligados.pai) } : {}),
    ...(ligados?.filho ? { troca_para: resumoDaTroca(ligados.filho) } : {}),
  };
}

// O código vai no fragmento (#): o navegador não o manda ao servidor, então não entra em registro de acesso.
export function linkDoSite(ambiente, caminho) {
  // Na demonstração estática não há servidor que entregue index.html sozinho: o arquivo vai escrito no endereço.
  const final = ambiente.PAGINA_COM_ARQUIVO ? caminho.replace("/pedir/#", "/pedir/index.html#") : caminho;
  return `${(ambiente.ORIGEM ?? "").replace(/\/+$/, "")}${final}`;
}

// Texto pronto para ele mandar pelo WhatsApp dele. Sem número guardado, não há mensagem.
// `atual` só vem na recusa de uma troca: é o horário que continua confirmado, e o link passa a ser o dele.
export async function mensagem(ambiente, tipo, pedido, ajustes, atual = null) {
  if (!pedido.whatsapp) return null;
  const dono = atual ?? pedido;
  const codigo = await remontaCodigo(ambiente, "acesso", dono.codigo_nonce, dono.codigo_hash);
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

// O que já ocupa a agenda em volta de de..ate: as semanas INTEIRAS mais um dia de cada lado, porque os limites por
// dia e semana e o intervalo dependem delas (ver "Pedidos entre frentes").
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

// Para o que ele faz: limites e antecedência são regras de quem pede, não dele.
export const regrasDele = (a) => ({ intervalo_min: a.intervalo_min, limite_dia: null, limite_semana: null });
export const ajustesDele = (a) => ({
  ...a, antecedencia_min_h: 0, antecedencia_max_dias: 366, limite_dia: null, limite_semana: null,
});
