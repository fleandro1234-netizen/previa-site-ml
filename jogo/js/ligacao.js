// Dois aparelhos ligados no mesmo casal. A partida passa por partes (dupla.js): pela rede de casa em texto, só na memória do
// servidor; pela internet (nuvem.js), fechada para quem está no meio do caminho.
import { largarConta } from "./conta.js";
import * as j from "../jornada.mjs";
import { SERVIDOR } from "../config.js";
import * as nuvem from "./nuvem.js";
import * as dupla from "./dupla.js";
import { daJornada } from "./converte.js";
import { app, LADO, DELE } from "./pecas.js";
import { ler, gravar, guardarTexto, guardarFoto, CHAVE_JORNADA, CHAVE_ANTIGA, CHAVE_SAIR } from "./nucleo.js";
import { acertarDono, recolherRascunhos } from "./escritos.js";

let eventos = null;
let aoMudar = () => {};
const { CHAVE_DE_TEXTO, DE_BILHETE, textoVale, fotoVale } = j;
const temGuardado = (k) => Boolean(app.textos[k] || app.fotos[k]);
let numero = 0;           // a resposta mais nova que o servidor mandou: a atrasada não passa por cima dela

// Código em espera vence em trinta minutos: na hora, o app pergunta ao servidor e a tela conta que ele não vale mais.
let vencimento = 0;
function vigiarCodigo() {
  clearTimeout(vencimento);
  if (app.esperando?.resta) vencimento = setTimeout(retomarConversa, app.esperando.resta + 1000);
}
// devolve true se a tela mudou
function doServidor(r) {
  if ("revisao" in r) app.revisaoServidor = Boolean(r.revisao);
  const esperava = app.esperando?.codigo;
  app.esperando = r.esperando ?? null;
  vigiarCodigo();
  if (!r.vista || (r.n <= numero && app.dupla)) return esperava !== app.esperando?.codigo;
  numero = r.n;
  const novidade = !app.dupla;
  if (novidade) app.acabouDeLigar = true;
  acertarDono(String(r.lado));
  if (novidade) recolherRascunhos(/^jornada\//);      // a tela da jornada não existe mais: o que ficou pela metade nela vai para a Caderneta
  if (!app.textos.ligado) guardarTexto("ligado", "1");
  dupla.ligarDupla(r.lado, r.vista, { mandar: mandarParte, mudou: (x) => aoMudar(x) });
  return novidade;
}

// ------------------------------------------------------------- servidor -----
async function falar(caminho, corpo) {
  if (nuvem.NUVEM) return nuvem.falar(caminho, corpo);
  const r = await fetch(`api/${caminho}`, corpo === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const dados = await r.json().catch(() => ({}));
  return { ok: r.ok, codigo: r.status, ...dados };
}
// uma parte da partida, na rede de casa: o mesmo formato que a nuvem devolve já aberto
const emCasa = ({ t, rev, pacote, de }) => ({ t, rev, de, texto: pacote });
async function mandarParte({ t, base, texto }) {
  const r = await (nuvem.NUVEM ? falar("mesa", { t, base, texto }) : falar("mesa", { t, base, pacote: texto })).catch(() => null);
  if (r?.mesa && !nuvem.NUVEM) return { ...r, mesa: emCasa(r.mesa) };
  return r;
}
let saindo = false;       // o adeus que o servidor manda é resposta ao meu próprio toque
function soltar(porque) {
  parar();
  recolherRascunhos();
  dupla.desligarDupla();
  app[porque] = true;
  numero = 0;
}
function escutar() {
  app.ligacaoSaiu = false;
  app.codigoVenceu = false;
  if (eventos) return;
  eventos = nuvem.NUVEM ? nuvem.escuta(dupla.revisoes) : new EventSource("api/eventos");
  const ouvir = (tipo, faz) => eventos.addEventListener(tipo, (ev) => faz(ev.data ? JSON.parse(ev.data) : {}));
  ouvir("vista", (r) => { if (doServidor(r)) aoMudar(); });
  ouvir("mesa", (x) => { if (app.dupla) dupla.receber(nuvem.NUVEM ? x : emCasa(x)); });
  ouvir("junto", ({ junto, saiu = false }) => {
    dupla.acabarLeitura();
    if (!app.dupla) return;
    app.dupla.junto = junto;
    if (saiu !== Boolean(app.dupla.saiu)) { app.dupla.saiu = saiu; if (saiu) app.dupla.soAqui = true; }      // o outro desfez a ligação: cada um segue sozinho
    if (junto) app.dupla.soAqui = false;
    dupla.enviar();
    aoMudar();
    if (junto && !dupla.outroEmDia()) setTimeout(() => { if (app.dupla && !dupla.outroEmDia()) aoMudar(); }, dupla.ESPERA_VERSAO + 100);
  });
  // o outro ligou um aparelho novo neste lado, ou esta ligação foi desfeita
  ouvir("fim", () => { if (saindo) return; soltar(app.dupla ? "ligacaoSaiu" : "codigoVenceu"); app.esperando = null; aoMudar(); });   // código que ninguém usou não é ligação desfeita
  // da versão de antes: o que o outro escreveu nos cartões e ainda não tinha chegado entra na Caderneta
  ouvir("texto", ({ id, k, texto }) => {
    if (CHAVE_DE_TEXTO.test(k) && textoVale(k, texto)) guardarTexto(/^(carta\/|linha\/|assina:)/.test(k) ? `outro/${k}` : k, texto);
    falar("recebi", { id }).catch(() => {});
  });
  ouvir("foto", ({ id, k, foto }) => {
    if (DE_BILHETE.test(k) && fotoVale(foto) && app.fotos[k] !== foto && !guardarFoto(k, foto)) return;   // sem espaço: não é dada por recebida
    falar("recebi", { id }).catch(() => {});
  });
  ouvir("chegou", ({ k }) => { if (CHAVE_DE_TEXTO.test(k) && temGuardado(k)) guardarTexto(`chegou/${k}`, "1"); });
  ouvir("open", () => {
    mandarPendentes();
    if (nuvem.NUVEM) { if (app.dupla && nuvem.outroTrocou()) dupla.sujarTodas(); dupla.enviar(); } else dupla.comecarLeitura();
    if (app.dupla?.fora) { app.dupla.fora = false; aoMudar(); }
  });
  ouvir("error", ficouFora);
}
function parar() { eventos?.close(); eventos = null; }
// O aparelho no bolso, ou sem sinal, perde a conversa com o servidor sem o navegador avisar. Então o app olha por conta
// própria: avisa na hora em que fica sem rede e, quando ela volta ou a tela reacende, conversa de novo.
const ligado = () => Boolean(app.dupla || app.esperando || nuvem.temChave());
let deNovo = 0;           // aberto sem rede, com a ligação na internet: tenta até conseguir
function ficouFora() { if (app.dupla && !app.dupla.fora) { app.dupla.fora = true; aoMudar(); } }
async function retomarConversa() {
  if (await deverSair()) return;
  if (!ligado()) return;
  const r = await falar("vista").catch(() => null);
  if (!r?.ok) { if (nuvem.NUVEM && !eventos) { clearTimeout(deNovo); deNovo = setTimeout(retomarConversa, 5000); } return ficouFora(); }
  clearTimeout(deNovo);
  parar();
  if (!r.vista && !r.esperando) {
    soltar(app.dupla || (!app.esperando && app.textos.ligado) ? "ligacaoSaiu" : "codigoVenceu");   // código que ninguém usou não é ligação desfeita
    app.esperando = null;
    return aoMudar();
  }
  const voltou = Boolean(app.dupla?.fora);
  if (voltou) app.dupla.fora = false;
  if (doServidor(r) || voltou) aoMudar();
  escutar();
}
window.addEventListener("offline", ficouFora);
window.addEventListener("online", retomarConversa);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") retomarConversa(); });

const SEM_SERVIDOR = "Não consegui falar com o servidor do jogo. Tentem de novo.";
// ------------------------------------------------------------- começar ------
// A jornada de cinquenta cartões em um aparelho só, de antes da 2.20: vira páginas do jogo, uma vez. O texto dela, como era,
// fica guardado ao lado.
export function trazerAntiga() {
  const texto = ler(CHAVE_JORNADA);
  if (!texto) return;
  let g = null;
  try { g = JSON.parse(texto); } catch { /* estragada: fica só a cópia */ }
  const veio = g?.tipo === "local" ? daJornada(g.J, app.textos, { tipo: "local" }) : null;
  gravar(CHAVE_ANTIGA, texto);
  recolherRascunhos();
  dupla.trazerPaginas(veio);
  app.quebrada = !veio;
  gravar(CHAVE_JORNADA, null);
}
export async function iniciarLigacao(quandoMudar) {
  aoMudar = quandoMudar;
  trazerAntiga();
  if (!SERVIDOR) return;
  app.nuvem = Boolean(nuvem.NUVEM);
  if (app.nuvem) app.servidor = true;            // os botões aparecem mesmo sem rede; quem toca fica sabendo
  dupla.retomarDupla({ mandar: mandarParte, mudou: (x) => aoMudar(x) });   // sem rede ainda, a partida a dois abre do mesmo jeito
  try {
    if (await deverSair()) return;
    const r = await falar("vista");
    if (!r.ok) throw new Error("vista");
    app.servidor = true;
    app.revisaoServidor = Boolean(r.revisao);
    if (r.vista || r.esperando) { doServidor(r); escutar(); }
    else if (app.dupla || app.textos.ligado) { soltar("ligacaoSaiu"); guardarTexto("ligado", ""); }   // saiu com o app fechado: quem abre fica sabendo, uma vez
    aoMudar();
  } catch { ficouFora(); if (ligado()) deNovo = setTimeout(retomarConversa, 5000); /* sem servidor, a mesa em um aparelho funciona do mesmo jeito */ }
}

// a conta deste aparelho não vale mais no servidor: a tela seguinte já é a de entrar
const semConta = () => { largarConta(); return "Entre de novo na sua conta."; };
export async function criarCodigo(lado, t) {
  if (await deverSair()) return SEM_SERVIDOR;
  const r = await falar("parear", { lado, t }).catch(() => ({ ok: false }));
  if (r.erro === "conta") return semConta();
  if (!r.ok) return SEM_SERVIDOR;
  parar();                                       // a escuta antiga, se houver, é de outro código
  doServidor(r);
  escutar();
  return "";
}
export async function entrarComCodigo(codigo) {
  if (await deverSair()) return SEM_SERVIDOR;     // a saída que ficou devendo vem antes, para não derrubar a ligação nova
  const r = await falar("entrar", { codigo }).catch(() => ({ ok: false }));
  if (r.erro === "conta") return semConta();
  if (r.codigo === 429) return "Muitas tentativas. Esperem alguns minutos.";
  if (!r.ok) return r.codigo ? "Este código não vale, ou já venceu: cada um dura trinta minutos. Confiram as letras ou peçam outro." : SEM_SERVIDOR;
  parar();
  doServidor(r);
  escutar();
  return "";
}

// ------------------------------------------- o que ficou devendo da 2.19 ----
async function mandar(k) {
  const texto = app.textos[k];
  const foto = texto ? undefined : app.fotos[k];
  const r = await (foto ? falar("mostrar-foto", { k, foto }) : falar("mostrar", { k, texto })).catch(() => null);
  if (!r || r.codigo >= 500 || r.codigo === 429) return false;   // tenta de novo na volta da rede
  if (app.textos[k] === texto && (!foto || app.fotos[k] === foto)) guardarTexto(`devo/${k}`, "");
  if (!r.ok) guardarTexto(`mostrei/${k}`, "");                   // o servidor recusou: não se diz que mostrou
  return r.ok;
}
let mandando = false;
async function mandarPendentes() {
  if (mandando) return;
  mandando = true;
  try {
    for (const x of Object.keys(app.textos).filter((c) => c.startsWith("mostrei/") && !app.textos[`chegou/${c.slice(8)}`])) {
      const k = x.slice(8);
      if (!temGuardado(k)) guardarTexto(x, "");
      else if (!(await mandar(k)) && app.textos[`devo/${k}`]) break;
    }
  } finally { mandando = false; }
}

// ----------------------------------------------------------- desfazer -------
// Só depois do sim do servidor: sem ele, o aparelho continuaria ligado e a tela diria que não.
// Devolve "" se saiu, ou a frase do que impediu. `mesmoSemRede`: quem apaga tudo não espera; a ligação cai quando a rede voltar.
const NAO_SAIU = "Sem conexão. A ligação não foi desfeita. Tentem de novo quando a rede voltar.";
export async function desfazerLigacao({ mesmoSemRede = false } = {}) {
  if (app.dupla || app.esperando) {
    saindo = true;
    const r = await falar("sair", {}).catch(() => null);
    saindo = false;
    if (!r?.ok && !mesmoSemRede) return r ? "O servidor não conseguiu desfazer agora. Tentem de novo daqui a pouco." : NAO_SAIU;
    if (!r?.ok) gravar(CHAVE_SAIR, "1");
  }
  parar();
  clearTimeout(vencimento);
  numero = 0;
  dupla.desligarDupla();
  app.esperando = null;
  guardarTexto("ligado", "");
  return "";
}
// cumpre o pedido de sair que ficou esperando a rede; devolve true se ainda não deu
async function deverSair() {
  if (!ler(CHAVE_SAIR)) return false;
  const r = await falar("sair", {}).catch(() => null);
  if (!r?.ok) return true;
  gravar(CHAVE_SAIR, null);
  return false;
}
// aparelho novo, no meu lado ou no lado do outro: devolve o código, ou a frase do que impediu
export async function trocarAparelho(lado) {
  const r = await falar("trocar", { lado }).catch(() => null);
  if (r?.ok) return { codigo: r.codigo };
  if (r?.codigo === 409) return { erro: `O aparelho ${DELE[lado]} está com o jogo aberto agora. Se ${LADO[lado].toLowerCase()} vai trocar de aparelho, o código se pede no aparelho ${DELE[lado]}.${nuvem.NUVEM ? " Se ele acabou de ser fechado, espere meio minuto e peça de novo." : ""}` };
  return { erro: r ? "Não consegui criar o código agora. Tentem de novo." : "Sem conexão. Tentem de novo quando a rede voltar." };
}
