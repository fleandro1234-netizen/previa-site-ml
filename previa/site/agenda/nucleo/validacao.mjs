// Conferência do que chega do formulário público.
import { ehInstante } from "./tempo.mjs";

const CAMPOS = [
  "nome", "whatsapp", "conjuge", "modalidade", "inicio", "consentimento_privacidade",
  "consentimento_transferencia", "versao_texto", "convite", "verificacao", "ciencia_conjuge",
];

// NFC junta o acento à letra: assim o tamanho e o teste de "só letras" valem para qualquer teclado.
const limpa = (texto) => texto.normalize("NFC").replace(/\s+/g, " ").trim();
const tamanho = (texto) => [...texto].length;
const vazio = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

export function normalizaWhatsApp(texto) {
  if (typeof texto !== "string") return null;
  const t = texto.trim();
  if (!/^\+?[\d ()-]+$/.test(t)) return null;
  let digitos = t.replace(/\D/g, "");
  const temPais = t.startsWith("+") || digitos.length > 11;
  if (temPais) {
    if (!digitos.startsWith("55")) return null;
    digitos = digitos.slice(2);
  }
  // DDD de 11 a 99; celular 9XXXXXXXX ou fixo começando de 2 a 5.
  return /^(1[1-9]|[2-9]\d)(9\d{8}|[2-5]\d{7})$/.test(digitos) ? `+55${digitos}` : null;
}

export function primeiroNome(nome) {
  if (typeof nome !== "string") throw new TypeError("nome é obrigatório");
  return limpa(nome).split(" ")[0];
}

export function iniciais(nome, conjuge) {
  const inicial = (n) => /\p{L}/u.exec(primeiroNome(n))?.[0].toLocaleUpperCase("pt-BR");
  const a = inicial(nome);
  if (!a) throw new TypeError("nome sem letras");
  const b = vazio(conjuge) ? undefined : inicial(conjuge);
  return b ? `${a}. e ${b}.` : `${a}.`;
}

function confereNome(v) {
  if (vazio(v)) return { erro: "obrigatorio" };
  if (typeof v !== "string") return { erro: "caracter_invalido" };
  const nome = limpa(v);
  if (!/^[\p{L} '’-]+$/u.test(nome) || !/\p{L}/u.test(nome)) return { erro: "caracter_invalido" };
  if (tamanho(nome) < 2) return { erro: "curto" };
  if (tamanho(nome) > 80) return { erro: "longo" };
  return { valor: nome };
}

function confereConjuge(v) {
  if (vazio(v)) return { valor: null };
  const nome = typeof v === "string" ? limpa(v) : "";
  return /^\p{L}{2,40}$/u.test(nome) ? { valor: nome } : { erro: "so_primeiro_nome" };
}

function confereWhatsApp(v) {
  const valor = normalizaWhatsApp(v);
  return valor ? { valor } : { erro: "telefone_invalido" };
}

function confereVersao(v) {
  if (typeof v !== "string" || v === "") return { erro: "obrigatorio" };
  return v.length <= 20 ? { valor: v } : { erro: "longo" };
}

const consentimento = (v) => (v === true ? { valor: v } : { erro: "consentimento_obrigatorio" });

export function validaPedidoPublico(entrada, { ajustes } = {}) {
  if (!ajustes?.modalidades) throw new TypeError("ajustes é obrigatório");
  const corpo = entrada !== null && typeof entrada === "object" && !Array.isArray(entrada) ? entrada : {};

  const estranhos = Object.keys(corpo).filter((k) => !CAMPOS.includes(k));
  if (estranhos.length) {
    return { ok: false, erros: Object.fromEntries(estranhos.map((k) => [k, "campo_desconhecido"])) };
  }

  const conferidos = {
    nome: confereNome(corpo.nome),
    whatsapp: confereWhatsApp(corpo.whatsapp),
    conjuge: confereConjuge(corpo.conjuge),
    modalidade: ajustes.modalidades.includes(corpo.modalidade) ? { valor: corpo.modalidade } : { erro: "modalidade_invalida" },
    inicio: ehInstante(corpo.inicio) ? { valor: corpo.inicio } : { erro: "data_invalida" },
    consentimento_privacidade: consentimento(corpo.consentimento_privacidade),
    consentimento_transferencia: consentimento(corpo.consentimento_transferencia),
    versao_texto: confereVersao(corpo.versao_texto),
  };
  // Só há de quem dar ciência quando um nome foi informado.
  if (!vazio(corpo.conjuge)) conferidos.ciencia_conjuge = consentimento(corpo.ciencia_conjuge);
  const erros = Object.entries(conferidos).filter(([, r]) => r.erro).map(([campo, r]) => [campo, r.erro]);
  if (erros.length) return { ok: false, erros: Object.fromEntries(erros) };

  const { nome, whatsapp, conjuge, modalidade, inicio, versao_texto, ciencia_conjuge } = conferidos;
  return {
    ok: true,
    dados: {
      nome: nome.valor, whatsapp: whatsapp.valor, conjuge: conjuge.valor,
      modalidade: modalidade.valor, inicio: inicio.valor, versao_texto: versao_texto.valor,
      ...(ciencia_conjuge ? { ciencia_conjuge: true } : {}),
    },
  };
}
