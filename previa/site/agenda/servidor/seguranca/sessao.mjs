// Sessão do profissional: cookie __Host-s, 7 dias renovados a cada uso; no armazém fica só o hash.
// Desvio de desenvolvimento (PLANO, seção 8): cabeçalho X-Sessao e sessao_dev no corpo SÓ com DEV === "1".
import { somaMin } from "../../nucleo/indice.mjs";
import { aleatorio, sha256 } from "./chaves.mjs";
import { Falha, json } from "../rotas/comum.mjs";

export const DURACAO_MIN = 7 * 24 * 60;
const NOME = "__Host-s";
const FORMATO = /^[A-Za-z0-9_-]{43}$/;

const cookie = (valor, segundos) => `${NOME}=${valor}; Path=/; Max-Age=${segundos}; HttpOnly; Secure; SameSite=Lax`;

function tokenDe(request, ambiente) {
  if (ambiente.DEV === "1") {
    const cabecalho = request.headers.get("X-Sessao");
    if (cabecalho) return cabecalho;
  }
  const todos = request.headers.get("Cookie") ?? "";
  for (const parte of todos.split(";")) {
    const [nome, valor] = parte.trim().split("=");
    if (nome === NOME) return valor ?? null;
  }
  return null;
}

// Devolve { hash, cookie } renovando a validade, ou null.
export async function sessaoDe({ request, ambiente, agora }) {
  const token = tokenDe(request, ambiente);
  if (!token || !FORMATO.test(token)) return null;
  const hash = await sha256(token);
  const vale = await ambiente.armazem.renovarSessao(hash, agora, somaMin(agora, DURACAO_MIN));
  return vale ? { hash, cookie: cookie(token, DURACAO_MIN * 60) } : null;
}

export async function exigeSessao(contexto) {
  const sessao = await sessaoDe(contexto);
  if (!sessao) throw new Falha(401, "sem_sessao");
  return sessao;
}

export async function abreSessao({ ambiente, agora }) {
  const token = aleatorio(32);
  await ambiente.armazem.criarSessao(await sha256(token), somaMin(agora, DURACAO_MIN));
  await ambiente.armazem.anotar({ quando: agora, acao: "entrar" });
  const corpo = { autenticado: true, ...(ambiente.DEV === "1" ? { sessao_dev: token } : {}) };
  return json(200, corpo, { "Set-Cookie": cookie(token, DURACAO_MIN * 60) });
}

export async function fechaSessao(contexto) {
  const sessao = await sessaoDe(contexto);
  if (sessao) {
    await contexto.ambiente.armazem.apagarSessao(sessao.hash);
    await contexto.ambiente.armazem.anotar({ quando: contexto.agora, acao: "sair" });
  }
  return semSessao();
}

const semSessao = () => json(200, { autenticado: false }, { "Set-Cookie": cookie("", 0) });

// Celular perdido: derruba tudo, inclusive esta. Só quem está dentro pede.
export async function fechaTodasAsSessoes(contexto) {
  await exigeSessao(contexto);
  await contexto.ambiente.armazem.apagarSessoes();
  await contexto.ambiente.armazem.anotar({ quando: contexto.agora, acao: "sair_de_todos" });
  return semSessao();
}

// Códigos de recuperação: 16 letras e números (80 bits), sem 0, O, 1, I para não confundir no papel.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function novoCodigoRecuperacao() {
  const letras = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => ALFABETO[b % 32]).join("");
  return letras.match(/.{4}/g).join("-");
}

export const normalizaCodigoRecuperacao = (t) => t.toUpperCase().replace(/[\s-]/g, "");
export const hashCodigoRecuperacao = (t) => sha256(`recuperacao:${normalizaCodigoRecuperacao(t)}`);
