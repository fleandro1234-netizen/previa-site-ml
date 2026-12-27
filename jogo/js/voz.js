// As duas vozes gravadas do jogo: uma lê na vez dele, a outra na vez dela.
// Cada fala é um arquivo pequeno, pedido só quando vai tocar. Sem gravação, quem chamou lê com a voz do aparelho.
import { VOZES, AVISOS, chaveDaFala, falaDe } from "./fala.js";
import { acordarSom, saidaDeSom } from "./som.js";

let indice = null;             // as falas que existem, por voz. Vazio enquanto a lista não chegou
let pedido = null;
let turno = 0;
let fontes = [];
const prontas = new Map();     // as últimas falas tocadas, já abertas: o "Ouvir" repete sem pedir de novo

export const vozPronta = () => Boolean(indice);
export function prepararVoz() {
  pedido ??= fetch("voz/indice.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error("sem a lista das falas"))))
    .then((j) => { indice = VOZES.map((v) => new Set(j[v] ?? [])); })
    .catch(() => { pedido = null; });      // sem rede agora: tenta de novo na próxima carta
  return pedido;
}
const chaves = (leitor, textos) => textos.map((t) => chaveDaFala(falaDe(leitor, t)));
export const arquivos = (leitor, textos) => chaves(leitor, textos).map((c) => `voz/${VOZES[leitor]}/${c}.mp3`);
// só vale tocar gravado se a tela inteira tem gravação: meia carta em cada voz confunde
export const temGravada = (leitor, textos) => Boolean(indice) && [0, 1].includes(leitor) && textos.length > 0
  && chaves(leitor, textos).every((c) => indice[leitor].has(c));

export const falando = () => fontes.length > 0;
export function calarGravada() {
  turno += 1;
  for (const f of fontes) { try { f.stop(); } catch { /* já tinha acabado */ } }
  fontes = [];
  delete document.documentElement.dataset.falando;
}
async function abrir(ctx, arquivo) {
  if (prontas.has(arquivo)) return prontas.get(arquivo);
  const r = await fetch(arquivo);
  if (!r.ok) throw new Error(`sem a fala ${arquivo}`);
  const bruto = await r.arrayBuffer();
  const som = await new Promise((ok, erro) => { ctx.decodeAudioData(bruto, ok, erro); });
  prontas.set(arquivo, som);
  if (prontas.size > 12) prontas.delete(prontas.keys().next().value);
  return som;
}
// Toca as falas em fila, na voz de quem lê. Devolve false se não pôde tocar: aí quem chamou decide o que fazer.
export async function falarGravada(leitor, textos) {
  calarGravada();
  if (!temGravada(leitor, textos)) return false;
  acordarSom();
  const ctx = saidaDeSom();
  if (!ctx) return false;
  const meu = turno;
  // sem um toque na tela o navegador não deixa tocar, e esperar por ele deixaria a fala presa
  if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), new Promise((ok) => { setTimeout(ok, 400); })]);
  if (ctx.state !== "running") return false;
  const lista = arquivos(leitor, textos);
  let sons;
  try { sons = await Promise.all(lista.map((a) => abrir(ctx, a))); } catch { return false; }
  if (meu !== turno) return true;          // o jogo calou, ou outra fala entrou, enquanto esta chegava
  const h = document.documentElement;
  let quando = ctx.currentTime + .06;
  fontes = sons.map((som) => {
    const f = ctx.createBufferSource();
    f.buffer = som;
    f.connect(ctx.destination);
    f.start(quando);
    quando += som.duration + .4;
    return f;
  });
  h.dataset.fala = lista.join(" ");
  h.dataset.falando = VOZES[leitor];
  fontes[fontes.length - 1].onended = () => { if (meu === turno) { fontes = []; delete h.dataset.falando; } };
  return true;
}
export const avisoDaVez = (vez, n = 0) => AVISOS[vez][n % AVISOS[vez].length];
