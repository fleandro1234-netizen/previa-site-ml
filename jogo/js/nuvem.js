// A conversa com o servidor do jogo na internet. O jogo mora em um endereço e o servidor em outro, então a chave deste
// aparelho vai no cabeçalho. Texto, assinatura e foto saem daqui fechados: só o outro aparelho do casal abre.
// Quem não liga dois aparelhos não fala com servidor nenhum: sem chave guardada, nada sai daqui.
import { SERVIDOR } from "../config.js";
import { ler, gravar, CHAVE_LIGACAO, CHAVE_CONTA } from "./nucleo.js";

export const NUVEM = typeof SERVIDOR === "string" ? SERVIDOR.replace(/\/+$/, "") : "";
const RITMO = [[15, 1000], [60, 2000], [300, 4000], [Infinity, 10000]];      // segundos sem novidade: de quanto em quanto se pergunta
const DEMORA = 15000;

let memoria = null;       // o navegador que não deixa gravar joga até fechar a página
function guardada() { try { return JSON.parse(ler(CHAVE_LIGACAO)) ?? memoria; } catch { return memoria; } }
function guardar(g) { memoria = g; gravar(CHAVE_LIGACAO, g ? JSON.stringify(g) : null); }
export const temChave = () => Boolean(NUVEM && guardada()?.chave);

let doOutro = null;       // a chave pública do outro aparelho
let lado = 0;
let ultimo = 0;           // a tela mais nova que este aparelho já tem
let novidade = 0;         // quando foi a última vez que algo aconteceu
let acordar = () => {};

// -------------------------------------------------------------- fechar -----
const P256 = { name: "ECDH", namedCurve: "P-256" };
const de64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
function para64(b) { let t = ""; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); }
const url64 = (b) => para64(b).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const deUrl = (t) => de64(t.replaceAll("-", "+").replaceAll("_", "/"));
async function novoPar() {
  const par = await crypto.subtle.generateKey(P256, true, ["deriveKey"]);
  return { segredo: await crypto.subtle.exportKey("jwk", par.privateKey), pub: url64(new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey))) };
}
async function chaveDoCasal() {
  const minha = await crypto.subtle.importKey("jwk", guardada().segredo, P256, false, ["deriveKey"]);
  const dele = await crypto.subtle.importKey("raw", deUrl(doOutro), P256, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: dele }, minha, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
// de quem é e o que é vão junto na conta: um pacote trocado de lugar no caminho não abre
const rotulo = (de, tipo, k) => new TextEncoder().encode(`${de}|${tipo}|${k}`);
async function fechar(tipo, k, conteudo) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifra = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: rotulo(lado, tipo, k) }, await chaveDoCasal(), new TextEncoder().encode(conteudo));
  return { tipo, k, iv: para64(iv), cifra: para64(new Uint8Array(cifra)) };
}
async function abrir({ tipo, k, iv, cifra }) {
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(iv), additionalData: rotulo(1 - lado, tipo, k) }, await chaveDoCasal(), de64(cifra)));
}

// --------------------------------------------------------------- falar -----
async function mandar(caminho, corpo) {
  const chave = guardada()?.chave;
  let sessao = "";                                              // ligar dois aparelhos pede a conta; jogar, só a chave
  if (caminho === "parear" || caminho === "entrar") try { sessao = JSON.parse(ler(CHAVE_CONTA))?.sessao ?? ""; } catch { /* sem conta */ }
  const r = await fetch(`${NUVEM}/api/${caminho}`, { method: "POST", cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(DEMORA),
    headers: { "Content-Type": "application/json", ...(chave ? { Authorization: `Bearer ${chave}` } : {}), ...(sessao ? { "X-Conta": sessao } : {}) }, body: JSON.stringify(corpo) });
  const dados = await r.json().catch(() => ({}));
  if ("pub" in dados) { doOutro = dados.pub; }
  if (dados.vista) { lado = dados.lado; ultimo = Math.max(ultimo, dados.n); }
  return { ok: r.ok, codigo: r.status, ...dados };
}
// as mesmas palavras que o servidor da rede de casa entende
export async function falar(caminho, corpo = {}) {
  if (!temChave() && (caminho === "vista" || caminho === "sair")) return { ok: true, codigo: 200 };
  if (caminho === "parear" || caminho === "entrar") {
    const par = await novoPar();
    const { chave, ...r } = await mandar(caminho, { ...corpo, pub: par.pub });
    if (r.ok && chave) { guardar({ chave, segredo: par.segredo }); if (!r.vista) { doOutro = null; ultimo = 0; } }
    return r;
  }
  if (caminho === "mostrar" || caminho === "mostrar-foto") {
    if (!doOutro) return { ok: false, codigo: 503 };             // o outro lado está sem aparelho: fica devendo
    return mandar("mostrar", await (caminho === "mostrar" ? fechar("texto", corpo.k, corpo.texto) : fechar("foto", corpo.k, corpo.foto)));
  }
  const r = await mandar(caminho, corpo);
  if ((caminho === "sair" && r.ok) || (caminho === "vista" && r.ok && !r.vista && !r.esperando)) esquecer();
  if (caminho === "agir") { novidade = Date.now(); acordar(); }
  return r;
}
function esquecer() { guardar(null); doOutro = null; ultimo = 0; }

// -------------------------------------------------------------- escutar ----
// Faz o papel do EventSource: os mesmos avisos, com perguntas curtas no lugar da conexão aberta. Com a tela apagada, silêncio.
export function escuta() {
  const ouvintes = {};
  const avisar = (tipo, dados) => { if (!fechada) for (const f of ouvintes[tipo] ?? []) f({ data: JSON.stringify(dados ?? {}) }); };
  let fechada = false, relogio = 0, aberta = false, falhas = 0, andando = false;
  const naMao = new Set();                                       // entregues à tela e ainda sem o "recebi"
  const passo = () => { const s = (Date.now() - novidade) / 1000; return RITMO.find(([ate]) => s < ate)[1]; };
  const marcar = (ms) => { clearTimeout(relogio); if (!fechada) relogio = setTimeout(perguntar, ms); };
  async function perguntar() {
    if (andando || fechada) return;
    if (document.visibilityState === "hidden") return marcar(1000);
    andando = true;
    const pubAntes = doOutro;
    const r = await mandar("novidades", { n: ultimo, tenho: [...naMao].slice(-50) }).catch(() => null);
    andando = false;
    if (fechada) return;
    if (r?.codigo === 401) { avisar("fim"); esquecer(); fechada = true; return; }
    if (r?.codigo === 429) return marcar(10000);
    if (!r?.ok) { falhas += 1; if (aberta || falhas === 1) avisar("error"); aberta = false; return marcar(Math.min(15000, 2000 * falhas)); }
    falhas = 0;
    // na volta da rede e quando o outro troca de aparelho, o que ficou devendo vai de novo
    if (!aberta || (doOutro && doOutro !== pubAntes)) { aberta = true; avisar("open"); }
    if (r.vista || r.recados || r.chegou) novidade = Date.now();
    if (r.vista) avisar("vista", r);
    for (const k of r.chegou ?? []) avisar("chegou", { k });
    for (const x of r.recados ?? []) {
      naMao.add(x.id);
      const conteudo = await abrir(x).catch(() => null);
      if (fechada) return;
      if (conteudo === null) mandar("recebi", { id: x.id, falhou: true }).catch(() => {});   // veio para uma chave que este aparelho não tem
      else avisar(x.tipo, x.tipo === "foto" ? { id: x.id, k: x.k, foto: conteudo } : { id: x.id, k: x.k, texto: conteudo });
    }
    marcar(passo());
  }
  novidade = Date.now();
  acordar = () => marcar(RITMO[0][1]);
  marcar(0);
  return { addEventListener(tipo, f) { (ouvintes[tipo] ??= []).push(f); }, close() { fechada = true; clearTimeout(relogio); acordar = () => {}; } };
}
