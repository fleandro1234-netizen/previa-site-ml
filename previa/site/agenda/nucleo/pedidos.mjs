// Estados de um pedido e o que cada um deixa fazer.
import { ehInstante, msDe, somaMin } from "./tempo.mjs";

export const ESTADOS = Object.freeze([
  "aguardando", "proposto", "confirmado", "recusado", "expirado", "cancelado", "realizado", "faltou",
]);
export const TERMINAIS = Object.freeze(["recusado", "expirado", "cancelado", "realizado", "faltou"]);
const ORIGENS = ["site", "convite", "profissional"];

const ROTULOS = {
  aguardando: ["Aguardando confirmação", "Aguardando sua resposta"],
  proposto: ["Há novos horários para você escolher", "Aguardando a escolha do casal"],
  confirmado: ["Confirmado", "Confirmado"],
  recusado: ["Não foi possível neste horário", "Recusado"],
  expirado: ["O prazo do pedido terminou", "Vencido sem resposta"],
  cancelado: ["Cancelado", "Cancelado"],
  realizado: ["Realizado", "Realizado"],
  faltou: ["Não houve comparecimento", "Faltou"],
};

function exige(campos) {
  for (const [nome, valor] of Object.entries(campos)) {
    if (valor === undefined || valor === null) throw new TypeError(`${nome} é obrigatório`);
  }
}

// O que vier primeiro: o prazo de resposta ou a hora do próprio horário pedido.
function prazoDeResposta(agora, ajustes, horario) {
  const prazo = somaMin(agora, ajustes.expira_pedido_h * 60);
  return msDe(horario.inicio) < msDe(prazo) ? horario.inicio : prazo;
}

export function novoPedido({ dados, horario, modalidade, origem, agora, ajustes, remarca_de }) {
  exige({ dados, horario, modalidade, origem, agora, ajustes });
  if (!ORIGENS.includes(origem)) throw new TypeError(`origem inválida: ${origem}`);
  msDe(agora);
  const direto = origem === "profissional";
  return {
    estado: direto ? "confirmado" : "aguardando",
    inicio: horario.inicio,
    fim: horario.fim,
    modalidade,
    nome: dados.nome,
    whatsapp: dados.whatsapp,
    conjuge: dados.conjuge ?? null,
    origem,
    opcoes: [],
    criado_em: agora,
    mudou_em: agora,
    expira_em: direto ? null : prazoDeResposta(agora, ajustes, horario),
    remarca_de: remarca_de ?? dados.remarca_de ?? null,
    // O profissional não consente pelo casal.
    consentimento: !direto && dados.versao_texto
      ? {
        versao_texto: dados.versao_texto, privacidade_em: agora, transferencia_em: agora,
        ...(dados.ciencia_conjuge ? { conjuge_em: agora } : {}),
      }
      : null,
  };
}

// Cada função devolve o que muda no pedido, ou o código de erro (texto).
const INVALIDA = "transicao_invalida";
const encerra = (estado) => () => ({ estado });
const expira = (pedido, { agora }) => (venceu(pedido, agora) ? { estado: "expirado" } : INVALIDA);

function propor(pedido, { agora, ajustes, opcoes }) {
  exige({ ajustes });
  const boas = Array.isArray(opcoes) && opcoes.length >= 1 && opcoes.length <= 3
    && new Set(opcoes).size === opcoes.length
    && opcoes.every((o) => ehInstante(o) && msDe(o) > msDe(agora));
  if (!boas) return INVALIDA;
  return { estado: "proposto", opcoes: [...opcoes], expira_em: somaMin(agora, ajustes.expira_proposta_h * 60) };
}

function escolher(pedido, { inicio }) {
  if (!pedido.opcoes.includes(inicio)) return INVALIDA;
  const duracao = (msDe(pedido.fim) - msDe(pedido.inicio)) / 60_000;
  return { estado: "confirmado", inicio, fim: somaMin(inicio, duracao) };
}

function cancelarConfirmado(pedido, { ator, agora, ajustes }) {
  if (ator === "casal") {
    exige({ ajustes });
    if (msDe(agora) > msDe(pedido.inicio) - ajustes.prazo_cancelar_h * 3_600_000) return "fora_do_prazo";
  }
  return { estado: "cancelado" };
}

const depoisDoInicio = (estado) => (pedido, { agora }) =>
  msDe(agora) >= msDe(pedido.inicio) ? { estado } : "ainda_nao_aconteceu";

// Tabela 4.5: estado -> ação -> [quem pode, o que acontece].
const PROF = ["profissional"];
const AMBOS = ["casal", "profissional"];
const TABELA = {
  aguardando: {
    confirmar: [PROF, encerra("confirmado")],
    recusar: [PROF, encerra("recusado")],
    propor: [PROF, propor],
    cancelar: [AMBOS, encerra("cancelado")],
    expirar: [["sistema"], expira],
  },
  proposto: {
    escolher: [["casal"], escolher],
    cancelar: [AMBOS, encerra("cancelado")],
    expirar: [["sistema"], expira],
  },
  confirmado: {
    cancelar: [AMBOS, cancelarConfirmado],
    realizado: [PROF, depoisDoInicio("realizado")],
    faltou: [PROF, depoisDoInicio("faltou")],
  },
};

export function transicao(pedido, acao, contexto) {
  const { ator, agora } = contexto ?? {};
  exige({ pedido, acao, ator, agora });
  msDe(agora);
  const acoes = Object.hasOwn(TABELA, pedido.estado) ? TABELA[pedido.estado] : {};
  if (!Object.hasOwn(acoes, acao)) return { ok: false, erro: INVALIDA };
  const [atores, efeito] = acoes[acao];
  if (!atores.includes(ator)) return { ok: false, erro: "ator_nao_pode" };
  const mudancas = efeito(pedido, contexto);
  if (typeof mudancas === "string") return { ok: false, erro: mudancas };
  // Opções e prazo só existem enquanto há algo esperando resposta.
  return { ok: true, pedido: { ...pedido, opcoes: [], expira_em: null, ...mudancas, mudou_em: agora } };
}

export function podeCancelar(pedido, { ator, agora, ajustes }) {
  return transicao(pedido, "cancelar", { ator, agora, ajustes }).ok;
}

export function venceu(pedido, agora) {
  const limite = msDe(agora);
  const espera = pedido.estado === "aguardando" || pedido.estado === "proposto";
  return espera && Boolean(pedido.expira_em) && msDe(pedido.expira_em) <= limite;
}

export function rotuloEstado(estado, para) {
  const i = ["casal", "profissional"].indexOf(para);
  if (!Object.hasOwn(ROTULOS, estado) || i < 0) throw new TypeError(`sem rótulo para ${estado}/${para}`);
  return ROTULOS[estado][i];
}
