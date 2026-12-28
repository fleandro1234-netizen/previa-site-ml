// Onde a jornada mora. Um celular só: aqui mesmo, passando de mão em mão. Dois celulares: no servidor do jogo, que guarda
// só o andamento. Texto escrito passa de um celular ao outro quando alguém toca em mostrar: pela rede de casa ele nunca é
// gravado; pela internet (nuvem.js) vai fechado, e some do servidor quando chega.
import { largarConta } from "./conta.js";
import * as j from "../jornada.mjs";
import { SERVIDOR } from "../config.js";
import * as nuvem from "./nuvem.js";
import { app, LADO, DELE } from "./pecas.js";
import { ler, gravar, guardarTexto, guardarFoto, CHAVE_JORNADA, CHAVE_QUEBRADA, CHAVE_SAIR } from "./nucleo.js";
import { acertarDono, recolherRascunhos } from "./escritos.js";

let inteira = null;       // a jornada inteira, no modo de um celular só
let eventos = null;
let aoMudar = () => {};
const fuso = () => new Date().getTimezoneOffset();
const guardarLocal = () => gravar(CHAVE_JORNADA, JSON.stringify({ tipo: "local", lado: app.jornada.lado, J: inteira }));

const { CHAVE_DE_TEXTO, MAIOR_TEXTO, DE_BILHETE, textoVale, fotoVale } = j;
const temGuardado = (k) => Boolean(app.textos[k] || app.fotos[k]);
// A verdade sobre a rede: o toque que não foi não vai sozinho depois, porque a jornada pode ter andado. O texto, sim.
export const SEM_REDE = "Sem conexão. O seu toque não foi. Toque de novo quando a rede voltar.";
const redeVoltou = () => { if (app.tela.erro === SEM_REDE) app.tela.erro = ""; };
let numero = 0;           // a tela mais nova que o servidor mandou: resposta atrasada não passa por cima dela

// O cartão que estava aberto contou: cada um deve a sua linha à Caderneta. A lembrança fica neste aparelho, então vale também
// para quem fechou o app no meio. O Altar não entra: ali quem fala é o Pacto.
function lembrarDaLinha(v, lado, tipo) {
  for (const a of Object.values(v.anos)) {
    const antes = app.textos[`aberto/${a.t}`];
    if (antes === (a.aberto ?? undefined)) continue;
    if (antes && a.cartoes[antes]?.s === "contado" && j.naipeDe(antes) !== "ALTAR") {
      for (const l of tipo === "local" ? [0, 1] : [lado]) if (!app.textos[`${tipo === "local" && l ? "outro/" : ""}linha/${a.t}/${antes}`]) guardarTexto(`devolinha/${l}/${a.t}`, antes);
    }
    guardarTexto(`aberto/${a.t}`, a.aberto ?? "");
  }
}
function mostrarVista(v, lado, tipo) {
  guardadosAParte = acertarDono(tipo === "local" ? "comum" : String(lado)) || guardadosAParte;
  lembrarDaLinha(v, lado, tipo);
  if (tipo === "servidor" && !app.textos.ligado) guardarTexto("ligado", "1");
  app.jornada = { ...v, lado, tipo, fora: false };
  // bilhete tirado da cadeira leva junto o texto e a foto guardados aqui
  const seis = v.anos[6];
  if (seis) for (const k of [...Object.keys(app.textos), ...Object.keys(app.fotos)]) {
    const n = k.match(/^bilhete-(\d+):6$/)?.[1];
    if (!n || seis.ano.bilhetes.some((b) => b.n === Number(n)) || Number(n) >= seis.ano.seguinte) continue;
    if (app.textos[k]) guardarTexto(k, "");
    if (app.fotos[k]) guardarFoto(k, "");
  }
}
let guardadosAParte = 0;  // quantos textos particulares saíram da vista quando a forma de jogar mudou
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
  if (!r.vista || (r.n <= numero && app.jornada)) return esperava !== app.esperando?.codigo;
  numero = r.n;
  mostrarVista(r.vista, r.lado, "servidor");
  return true;
}

// ------------------------------------------------------------- servidor -----
async function falar(caminho, corpo) {
  if (nuvem.NUVEM) return nuvem.falar(caminho, corpo);
  const r = await fetch(`api/${caminho}`, corpo === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const dados = await r.json().catch(() => ({}));
  return { ok: r.ok, codigo: r.status, ...dados };
}
let saindo = false;       // o adeus que o servidor manda é resposta ao meu próprio toque
function escutar() {
  app.ligacaoSaiu = false;
  app.codigoVenceu = false;
  if (eventos) return;
  eventos = nuvem.NUVEM ? nuvem.escuta() : new EventSource("api/eventos");
  eventos.addEventListener("vista", (ev) => { if (doServidor(JSON.parse(ev.data))) aoMudar(); });
  // o outro ligou um celular novo neste lado, ou esta ligação foi desfeita
  eventos.addEventListener("fim", () => { if (saindo) return; parar(); recolherRascunhos(); app.jornada = null; app.ligacaoSaiu = true; numero = 0; aoMudar(); });
  eventos.addEventListener("texto", (ev) => {
    const { id, k, texto } = JSON.parse(ev.data);
    if (CHAVE_DE_TEXTO.test(k) && textoVale(k, texto)) {
      const chave = /^(carta\/|linha\/|assina:)/.test(k) ? `outro/${k}` : k;
      const jaTinha = app.textos[chave] === texto;     // o mesmo texto, reenviado por garantia
      guardarTexto(chave, texto);
      if (!jaTinha && /^(carta\/|linha\/|bilhete-|abrigo-)/.test(k)) guardarTexto(`novo/${chave}`, "1");   // fica no alto da tela até a pessoa tocar em Li
    }
    falar("recebi", { id }).catch(() => {});
    aoMudar();
  });
  // o bilhete escrito à mão que o outro fotografou; sem espaço aqui, ele não é dado por recebido e volta na próxima ligação
  eventos.addEventListener("foto", (ev) => {
    const { id, k, foto } = JSON.parse(ev.data);
    if (DE_BILHETE.test(k) && fotoVale(foto) && app.fotos[k] !== foto) {
      if (!guardarFoto(k, foto)) { app.tela.aviso = "Chegou a foto de um bilhete, e este aparelho está sem espaço para ela. Liberem espaço e abram o jogo de novo."; aoMudar(); return; }
      guardarTexto(`novo/${k}`, "1");
    }
    falar("recebi", { id }).catch(() => {});
    aoMudar();
  });
  // o que eu mandei chegou ao outro celular
  eventos.addEventListener("chegou", (ev) => {
    const { k } = JSON.parse(ev.data);
    if (CHAVE_DE_TEXTO.test(k) && temGuardado(k)) { guardarTexto(`chegou/${k}`, "1"); aoMudar(); }
  });
  eventos.addEventListener("open", () => { mandarPendentes(); if (app.jornada?.fora) { app.jornada.fora = false; redeVoltou(); aoMudar(); } });
  eventos.addEventListener("error", () => { if (app.jornada && !app.jornada.fora) { app.jornada.fora = true; aoMudar(); } });
}
function parar() { eventos?.close(); eventos = null; }
// O celular no bolso, ou sem sinal, perde a conversa com o servidor sem o navegador avisar. Então o app olha por conta
// própria: avisa na hora em que o aparelho fica sem rede e, quando ela volta ou a tela reacende, busca a jornada de novo.
const ligado = () => app.jornada?.tipo === "servidor" || Boolean(app.esperando) || (nuvem.temChave() && !inteira);
let deNovo = 0;           // aberto sem rede, com a jornada na internet: tenta até conseguir
function ficouFora() { if (app.jornada?.tipo === "servidor" && !app.jornada.fora) { app.jornada.fora = true; aoMudar(); } }
async function retomarConversa() {
  if (await deverSair()) return;
  if (!ligado()) return;
  const r = await falar("vista").catch(() => null);
  if (!r?.ok) { if (nuvem.NUVEM && !eventos) { clearTimeout(deNovo); deNovo = setTimeout(retomarConversa, 5000); } return ficouFora(); }
  clearTimeout(deNovo);
  parar();
  if (!r.vista && !r.esperando) {
    recolherRascunhos();
    if (app.jornada || (!app.esperando && app.textos.ligado)) app.ligacaoSaiu = true; else app.codigoVenceu = true;   // código que ninguém usou não é ligação desfeita
    app.jornada = null; app.esperando = null; numero = 0;
    return aoMudar();
  }
  const voltou = Boolean(app.jornada?.fora);
  if (voltou) { app.jornada.fora = false; redeVoltou(); }
  if (doServidor(r) || voltou) aoMudar();
  escutar();
}
window.addEventListener("offline", ficouFora);
window.addEventListener("online", retomarConversa);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") retomarConversa(); });

const SEM_SERVIDOR = "Não consegui falar com o servidor do jogo. Tentem de novo.";
// ------------------------------------------------------------- começar ------
// a jornada de um celular só, como está guardada aqui; outra janela pode ter andado com ela, ou desfeito
export function lerLocal() {
  let g = null;
  const texto = ler(CHAVE_JORNADA);
  try { g = JSON.parse(texto); } catch { /* estragado: a tela avisa e oferece começar outra */ }
  inteira = g?.tipo === "local" ? j.restaurarJornada(JSON.stringify(g.J)) : null;
  if (inteira) { inteira = j.passarOTempo(inteira, { fuso: fuso() }); mostrarVista(j.vista(inteira, g.lado === 1 ? 1 : 0), g.lado === 1 ? 1 : 0, "local"); }
  else if (app.jornada?.tipo === "local") app.jornada = null;
  app.quebrada = Boolean(texto) && !inteira;
  if (app.quebrada) gravar(CHAVE_QUEBRADA, texto);   // nada se joga fora: a cópia fica guardada ao lado
}
export async function iniciarLigacao(quandoMudar) {
  aoMudar = quandoMudar;
  lerLocal();
  if (!SERVIDOR) return;
  app.nuvem = Boolean(nuvem.NUVEM);
  if (app.nuvem) app.servidor = true;            // os botões aparecem mesmo sem rede; quem toca fica sabendo
  try {
    if (await deverSair()) return;
    const r = await falar("vista");
    if (!r.ok) throw new Error("vista");
    app.servidor = true;
    app.revisaoServidor = Boolean(r.revisao);
    if (!inteira && (r.vista || r.esperando)) { doServidor(r); escutar(); }
    else if (app.textos.ligado) { recolherRascunhos(); app.ligacaoSaiu = !inteira; guardarTexto("ligado", ""); }   // saiu com o app fechado: quem abre fica sabendo, uma vez
    aoMudar();
  } catch { if (ligado()) deNovo = setTimeout(retomarConversa, 5000); /* sem servidor: a mesa e o modo de um aparelho só funcionam do mesmo jeito */ }
}

export function comecarLocal(t = 1) {
  inteira = j.novaJornada({ t, agora: Date.now() });
  app.quebrada = false;
  guardadosAParte = 0;
  mostrarVista(j.vista(inteira, 0), 0, "local");
  guardarLocal();
  return guardadosAParte;
}
export function trocarLado(lado) {
  if (app.jornada?.tipo !== "local") return;
  mostrarVista(j.vista(inteira, lado), lado, "local");
  guardarLocal();
}
// a conta deste aparelho não vale mais no servidor: a tela seguinte já é a de entrar
const semConta = () => { largarConta(); return "Entre de novo na sua conta."; };
export async function criarCodigo(lado, t) {
  if (await deverSair()) return SEM_SERVIDOR;
  const r = await falar("parear", { lado, t }).catch(() => ({ ok: false }));
  if (r.erro === "conta") return semConta();
  if (!r.ok) return SEM_SERVIDOR;
  largarQuebrada();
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
  largarQuebrada();
  parar();
  doServidor(r);
  escutar();
  return "";
}
const largarQuebrada = () => { if (app.quebrada) { gravar(CHAVE_JORNADA, null); app.quebrada = false; } };

// ------------------------------------------------------------- pedidos ------
// Devolve "" se valeu, ou a frase do que aconteceu.
export let pedindo = 0;   // um pedido meu está no ar: a tela que chegar agora é resposta a mim, não toque do outro
export async function pedir(p) {
  pedindo += 1;
  try { return await fazerPedido(p); } finally { pedindo -= 1; }
}
async function fazerPedido(p) {
  if (app.jornada.tipo === "local") {
    const { lado } = app.jornada;
    const quando = { agora: Date.now(), fuso: fuso() };
    let nova = j.agir(inteira, lado, p, quando);
    if (nova === inteira) return "Isso não vale agora.";
    // um aparelho só: os dois estão olhando a mesma tela, então o aviso lido vale pelos dois
    if (p.a === "vi-recado") nova = j.agir(nova, 1 - lado, p, quando);
    for (const a of Object.values(nova.anos)) a.notas[1 - lado] = a.notas[lado];
    inteira = nova;
    mostrarVista(j.vista(inteira, lado), lado, "local");
    guardarLocal();
    return "";
  }
  const r = await falar("agir", { pedido: p, contexto: j.contexto(app.jornada, p.t ?? app.jornada.t), fuso: fuso() }).catch(() => null);
  if (!r) return SEM_REDE;
  if (r.codigo === 503) return "O servidor não conseguiu guardar agora. Toquem de novo daqui a pouco.";
  if (r.vista) doServidor(r);
  if (r.codigo === 409) return "A jornada andou no outro aparelho. Confiram a tela e toquem de novo, se for o caso.";
  if (r.codigo === 401) { parar(); app.jornada = null; app.ligacaoSaiu = true; numero = 0; return "Esta ligação não vale mais."; }
  return r.ok ? "" : "Isso não vale agora.";
}
// Guarda o texto aqui e, se for para os dois, manda ao outro celular. Sem rede, fica marcado e vai sozinho quando ela voltar.
export async function escrever(k, texto, { mostrar = false } = {}) {
  const t = k.startsWith("assina:") ? texto : texto.trim().slice(0, MAIOR_TEXTO);
  if (t !== app.textos[k]) for (const x of ["mostrei", "chegou", "devo"]) if (app.textos[`${x}/${k}`]) guardarTexto(`${x}/${k}`, "");
  guardarTexto(k, t);
  return !mostrar || !t || mostrarAoOutro(k);
}
// manda ao outro celular o que já está guardado aqui: o texto, ou a foto do bilhete
export async function mostrarAoOutro(k) {
  if (app.jornada?.tipo !== "servidor") return true;
  guardarTexto(`mostrei/${k}`, "1");
  guardarTexto(`devo/${k}`, "1");
  return mandar(k);
}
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
    // o servidor não guarda texto em disco: enquanto o outro celular não confirmar, quem mandou manda de novo
    for (const x of Object.keys(app.textos).filter((c) => c.startsWith("mostrei/") && !app.textos[`chegou/${c.slice(8)}`])) {
      const k = x.slice(8);
      if (!temGuardado(k)) guardarTexto(x, "");
      else if (!(await mandar(k)) && app.textos[`devo/${k}`]) break;
    }
  } finally { mandando = false; }
}
// Sai da jornada. Em dois celulares, só depois do sim do servidor: sem ele, o aparelho continuaria ligado e a tela diria que não.
// Devolve "" se saiu, ou a frase do que impediu. `mesmoSemRede`: quem apaga tudo não espera; a ligação cai quando a rede voltar.
const NAO_SAIU = "Sem conexão. A ligação não foi desfeita. Tentem de novo quando a rede voltar.";
export async function sairDaJornada({ mesmoSemRede = false } = {}) {
  if (app.jornada?.tipo === "servidor" || app.esperando) {
    saindo = true;
    const r = await falar("sair", {}).catch(() => null);
    saindo = false;
    if (!r?.ok && !mesmoSemRede) return r ? "O servidor não conseguiu desfazer agora. Tentem de novo daqui a pouco." : NAO_SAIU;
    if (!r?.ok) gravar(CHAVE_SAIR, "1");
  }
  parar();
  clearTimeout(vencimento);
  inteira = null;
  numero = 0;
  app.jornada = null;
  app.esperando = null;
  for (const k of Object.keys(app.textos)) if (/^(aberto|devolinha)\//.test(k)) guardarTexto(k, "");
  gravar(CHAVE_JORNADA, null);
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
// celular novo, no meu lado ou no lado do outro: devolve o código, ou a frase do que impediu
export async function trocarAparelho(lado) {
  const r = await falar("trocar", { lado }).catch(() => null);
  if (r?.ok) return { codigo: r.codigo };
  if (r?.codigo === 409) return { erro: `O aparelho ${DELE[lado]} está com o jogo aberto agora. Se ${LADO[lado].toLowerCase()} vai trocar de aparelho, o código se pede no aparelho ${DELE[lado]}.${nuvem.NUVEM ? " Se ele acabou de ser fechado, espere meio minuto e peça de novo." : ""}` };
  return { erro: r ? "Não consegui criar o código agora. Tentem de novo." : "Sem conexão. Tentem de novo quando a rede voltar." };
}
// só na revisão: um casal inventado cumpre os cartões, para ver qualquer ponto da jornada
export async function adiantar(quantos) {
  if (app.jornada.tipo === "servidor") { const r = await falar("adiantar", { quantos }).catch(() => ({})); if (r.vista) doServidor(r); return; }
  inteira = j.adiantar(inteira, quantos);
  mostrarVista(j.vista(inteira, app.jornada.lado), app.jornada.lado, "local");
  guardarLocal();
}
// a jornada de um celular só, como texto, para ir no arquivo que muda de aparelho; a de dois celulares muda pelo código
export const entregarJornada = () => (inteira ? JSON.stringify({ tipo: "local", lado: app.jornada?.lado ?? 0, J: inteira }) : null);
