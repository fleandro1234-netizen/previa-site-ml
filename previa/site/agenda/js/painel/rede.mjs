// Unica porta de saida do painel. Em producao e na demonstracao quem fala e /js/api.mjs.
// Com ?ensaio=1 (so para conferir as telas sem servidor) as respostas vem de ensaio.mjs.
import * as api from "../api.mjs";

export const ENSAIO = new URLSearchParams(location.search).get("ensaio") === "1";
const fonte = ENSAIO ? await import("./ensaio.mjs") : api;

export const podeEntrarSemPasskey = () => ENSAIO || api.emDemo();

let aoPerderSessao = () => {};
export function quandoPerderSessao(f) { aoPerderSessao = f; }

export async function chama(metodo, caminho, corpo) {
  let r;
  try {
    r = await fonte.chama(metodo, caminho, corpo);
  } catch {
    r = { ok: false, status: 0, dados: {}, erro: "sem_conexao" };
  }
  if (r.status === 401 && r.erro === "sem_sessao") aoPerderSessao();
  return r;
}
