import { instanteDeMs, msDe } from "../nucleo/indice.mjs";
import { trata } from "./app.mjs";
import { criaArmazemMemoria } from "./armazem/memoria.mjs";
import { semear } from "./dados-exemplo.mjs";
import { aleatorio } from "./seguranca/chaves.mjs";

export const CHAVE_GUARDADA = "agenda-demo-v1";
const VERSAO = 3;
const VALE_DIAS = 7;

export async function criaDemo({ zerar = false } = {}) {
  const armazem = criaArmazemMemoria();
  const raiz = new URL("../", import.meta.url);
  const BASE = raiz.protocol.startsWith("http") ? raiz.href : "https://demo.exemplo.test/";
  const ambiente = { DEV: "1", armazem, ORIGEM: BASE, RP_ID: "localhost", PAGINA_COM_ARQUIVO: true };
  let sessao = null;
  let codigos = null;
  let semeado = null;
  let visto = null;

  const le = () => {
    try { return globalThis.localStorage.getItem(CHAVE_GUARDADA); } catch { return null; }
  };

  function carrega(bruto) {
    try {
      const g = JSON.parse(bruto);
      const velho = Date.now() - msDe(g.semeado) > VALE_DIAS * 86_400_000;
      if (g.versao !== VERSAO || velho || typeof g.chave !== "string") return false;
      armazem.importar(g.estado);
      ambiente.CIFRA_CHAVE = g.chave;
      ({ sessao, codigos, semeado } = g);
      visto = bruto;
      return true;
    } catch {
      return false;
    }
  }

  function guarda() {
    try {
      const estado = armazem.exportar();
      estado.tentativas = [];
      const texto = JSON.stringify({ versao: VERSAO, semeado, chave: ambiente.CIFRA_CHAVE, sessao, codigos, estado });
      globalThis.localStorage.setItem(CHAVE_GUARDADA, texto);
      visto = texto;
    } catch { /* sem armazenamento: segue só na memória */ }
  }

  const pediuZerar = zerar || new URLSearchParams(globalThis.location?.search ?? "").has("zerar");
  const guardado = pediuZerar ? null : le();
  if (!guardado || !carrega(guardado)) {
    ambiente.CIFRA_CHAVE = aleatorio();
    semeado = instanteDeMs(Date.now());
    codigos = await semear(ambiente, semeado);
    guarda();
  }

  async function chama(metodo, caminho, corpo, cabecalhos) {
    const atual = le();
    if (atual && atual !== visto) carrega(atual);
    const headers = { Accept: "application/json", ...cabecalhos };
    if (metodo !== "GET") headers["X-Requisicao"] = "painel";
    if (sessao) headers["X-Sessao"] = sessao;
    if (corpo !== undefined) headers["Content-Type"] = "application/json";
    const resposta = await trata(new Request(new URL(caminho, BASE), {
      method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    }), ambiente);
    let dados = {};
    try {
      dados = await resposta.json();
    } catch {
      dados = {};
    }
    const antes = sessao;
    if (dados.sessao_dev) sessao = dados.sessao_dev;
    if (dados.autenticado === false && caminho.startsWith("/api/sessao/sair")) sessao = null;
    if (metodo !== "GET" || sessao !== antes || caminho.endsWith("/copia")) guarda();
    return { ok: resposta.ok, status: resposta.status, dados, erro: resposta.ok ? null : dados.erro || "erro" };
  }

  return { chama, codigos };
}
