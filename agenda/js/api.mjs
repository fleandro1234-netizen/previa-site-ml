
const EM_DEMO = (() => {
  try {
    if (globalThis.AGENDA_DEMO === true) return true;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(globalThis.location?.hostname ?? "");
    return local && new URLSearchParams(globalThis.location?.search || "").has("demo");
  } catch {
    return false;
  }
})();

let demo = null;

async function chamaDemo(metodo, caminho, corpo, cabecalhos) {
  if (!demo) {
    const m = await import("../servidor/demo-navegador.mjs");
    demo = await m.criaDemo();
  }
  return demo.chama(metodo, caminho, corpo, cabecalhos);
}

export function emDemo() {
  return EM_DEMO;
}

export async function chama(metodo, caminho, corpo, cabecalhos) {
  if (EM_DEMO) return chamaDemo(metodo, caminho, corpo, cabecalhos);
  const opcoes = { method: metodo, headers: { Accept: "application/json", ...cabecalhos }, credentials: "same-origin" };
  if (metodo !== "GET") opcoes.headers["X-Requisicao"] = "painel";
  if (corpo !== undefined) {
    opcoes.headers["Content-Type"] = "application/json";
    opcoes.body = JSON.stringify(corpo);
  }
  let resposta;
  try {
    resposta = await fetch(caminho, opcoes);
  } catch {
    return { ok: false, status: 0, dados: {}, erro: "sem_conexao" };
  }
  let dados = {};
  try {
    dados = await resposta.json();
  } catch {
    dados = {};
  }
  return { ok: resposta.ok, status: resposta.status, dados, erro: resposta.ok ? null : dados.erro || "erro" };
}
