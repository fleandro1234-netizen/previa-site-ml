// Ponto unico de conversa com a API. As telas so usam `chama`.
//
//   const r = await chama("GET", "/api/publico/config");
//   r.ok      -> true quando o status e 2xx
//   r.status  -> numero
//   r.dados   -> corpo JSON ja lido (objeto), ou {} quando nao houver
//   r.erro    -> codigo de erro da API (texto) ou "sem_conexao" quando a rede falhou
//
// O quarto parametro, opcional, sao cabecalhos a mais (o codigo do casal vai em X-Codigo, nunca no endereco).
//
// Modo demonstracao (sem servidor): a pagina define globalThis.AGENDA_DEMO = true antes de carregar (e o que a previa
// montada faz), ou ?demo=1 quando o endereco e a propria maquina de quem desenvolve. Em endereco publicado ?demo=1 e
// ignorado, para um link errado nao mostrar pedido de mentira a ninguem.
// Nesse modo as chamadas vao para o MESMO codigo do servidor rodando dentro da pagina, com dados inventados.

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
    // O servidor de demonstracao mora em /servidor/demo-navegador.mjs (escrito pela frente do servidor).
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
