// Textos prontos de WhatsApp. Neutros de propósito: quem vê a tela do celular não descobre o assunto.
import { rotuloCompleto } from "./tempo.mjs";
import { primeiroNome } from "./validacao.mjs";

const NOMES_MODALIDADE = { presencial: "presencial", online: "on-line" };

function quando(inicio) {
  if (!inicio) throw new TypeError("inicio é obrigatório");
  return rotuloCompleto(inicio);
}

function comModalidade({ inicio, modalidade }) {
  if (!Object.hasOwn(NOMES_MODALIDADE, modalidade)) throw new TypeError(`modalidade inválida: ${modalidade}`);
  return `${quando(inicio)}, ${NOMES_MODALIDADE[modalidade]}`;
}

const comLink = (frase, link) => (link ? ` ${frase}: ${link}` : "");

function fraseLocal(local, modalidade) {
  const limpo = local?.trim().replace(/\.+$/, "");
  if (!limpo) return "";
  // Depois de um endereço web vai um espaço antes do ponto, para o ponto não entrar no endereço.
  return modalidade === "online" ? ` Acesso: ${limpo}${/^https?:\S+$/.test(limpo) ? " " : ""}.` : ` Local: ${limpo}.`;
}

const TEXTOS = {
  confirmacao: (d) =>
    `Está confirmado: ${comModalidade(d)}.${fraseLocal(d.local, d.modalidade)}${comLink("Para mudar ou cancelar, use este link", d.link)}`,
  proposta: ({ opcoes, link }) => {
    if (!Array.isArray(opcoes) || !opcoes.length) throw new TypeError("opcoes é obrigatório");
    const lista = opcoes.map((o) => `- ${quando(o)}`).join("\n");
    const fim = link ? `Escolha uma neste link: ${link}` : "Responda com a opção escolhida.";
    return `Tenho estas opções de horário:\n${lista}\n${fim}`;
  },
  recusa: ({ inicio, link }) =>
    `Não vai ser possível no horário de ${quando(inicio)}.${comLink("Para ver outros horários, use este link", link)}`,
  // Recusa de uma troca: o horário que já estava confirmado continua, e o link é o dele.
  recusa_troca: ({ inicio, atual, link }) =>
    `Não vai ser possível trocar para ${quando(inicio)}. O horário de ${quando(atual)}, continua confirmado.${comLink("Para mudar ou cancelar, use este link", link)}`,
  vespera: (d) => `Lembrete do horário marcado: ${comModalidade(d)}.${comLink("Para mudar ou cancelar, use este link", d.link)}`,
  cancelamento: ({ inicio, link }) =>
    `O horário de ${quando(inicio)}, foi cancelado.${comLink("Para escolher outro, use este link", link)}`,
  convite: ({ link }) => {
    if (!link) throw new TypeError("link é obrigatório no convite");
    return `Para escolher um horário, use este link: ${link}`;
  },
};

export function textoWhatsApp(tipo, dados = {}) {
  if (!Object.hasOwn(TEXTOS, tipo)) throw new TypeError(`tipo de mensagem desconhecido: ${tipo}`);
  const nome = dados.primeiro_nome ? primeiroNome(dados.primeiro_nome) : "";
  if (!nome) throw new TypeError("primeiro_nome é obrigatório");
  return `Olá, ${nome}. ${TEXTOS[tipo](dados)}`;
}

export function linkWhatsApp(whatsappE164, texto) {
  if (!/^\+\d{10,15}$/.test(whatsappE164) || typeof texto !== "string") {
    throw new TypeError("número em E.164 e texto são obrigatórios");
  }
  return `https://wa.me/${whatsappE164.slice(1)}?text=${encodeURIComponent(texto)}`;
}
