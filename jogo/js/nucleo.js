// Guardar, ir, voltar e avisar. Tudo que muda o estado passa por aqui.
import * as m from "../motor.mjs";
import { app, ano, pg } from "./pecas.js";
import { calarGravada } from "./voz.js";

export const CHAVE = "tres-dobras";
export const CHAVE_JORNADA = "tres-dobras-jornada";
export const CHAVE_TEXTOS = "tres-dobras-textos";
export const CHAVE_FOTOS = "tres-dobras-fotos";
export const CHAVE_RASCUNHOS = "tres-dobras-rascunhos";
export const CHAVE_QUEBRADA = "tres-dobras-jornada-quebrada";
export const CHAVE_LIGACAO = "tres-dobras-ligacao"; // a chave deste aparelho no servidor da internet: não vai em arquivo nenhum
export const CHAVE_CONTA = "tres-dobras-conta";     // o e-mail e a chave da sessão de quem entrou: não vai em arquivo nenhum
export const CHAVE_SAIR = "tres-dobras-sair";     // apagaram tudo sem rede: a ligação se desfaz quando ela voltar
export const CHAVE_DUPLA = "tres-dobras-dupla";     // em dois aparelhos: que revisão de cada parte está aqui, e o que falta mandar
export const CHAVE_ANTES = "tres-dobras-antes-da-dupla";   // a página que saiu da vista quando a do outro aparelho estava mais adiantada
export const CHAVE_ANTIGA = "tres-dobras-jornada-antiga";  // a jornada de antes da 2.20, como era, depois de virar páginas do jogo
const aviso = document.getElementById("aviso");

// O mesmo jogo pode estar aberto em duas janelas (o navegador e o ícone na tela inicial). Cada uma lembra o que leu ou
// gravou por último; se o guardado mudou por fora, ela relê antes de deixar tocar, para não gravar o velho por cima do novo.
const conhecido = {};
export function ler(chave) {
  try { return (conhecido[chave] = localStorage.getItem(chave)); } catch { app.semGravar = true; return null; }
}
export function gravar(chave, texto) {
  try { if (texto === null) localStorage.removeItem(chave); else localStorage.setItem(chave, texto); conhecido[chave] = texto; } catch { app.semGravar = true; }
}
export function mudouPorFora(chave) {
  if (app.semGravar) return false;
  try { return localStorage.getItem(chave) !== (conhecido[chave] ?? null); } catch { return false; }
}
export function mudar(novo) {
  app.estado = novo;
  gravar(CHAVE, m.serializar(novo));
}
// Em dois aparelhos, toda jogada feita aqui vai também para o outro: quem cuida disso (dupla.js) fica sabendo por aqui.
let aoMexer = () => {};
export const quandoMexer = (f) => { aoMexer = f; };
export function mudarPagina(nova) {
  if (nova === pg()) return false;
  mudar({ ...app.estado, anos: { ...app.estado.anos, [ano()]: nova } });
  aoMexer(ano());
  return true;
}
export const mudarAno = (t) => { if (t !== ano()) mudar({ ...app.estado, ano: t }); };
// o que se escreve mora só neste aparelho
export function guardarTexto(chave, texto) {
  if (texto) app.textos[chave] = texto; else delete app.textos[chave];
  gravar(CHAVE_TEXTOS, JSON.stringify(app.textos));
}
export function trocarTextos(todos) { app.textos = todos; gravar(CHAVE_TEXTOS, JSON.stringify(todos)); }
// As fotos dos bilhetes ficam em gaveta própria: se o aparelho encher, a foto não entra e o que já estava escrito não se perde.
export function lerFotos() {
  try { const f = JSON.parse(localStorage.getItem(CHAVE_FOTOS)); app.fotos = f && typeof f === "object" ? f : {}; } catch { if (!app.semGravar) app.fotos = {}; }
}
export function guardarFoto(chave, foto) {
  lerFotos();                                    // outra janela pode ter guardado uma foto enquanto isso
  const novas = { ...app.fotos };
  if (foto) novas[chave] = foto; else delete novas[chave];
  return trocarFotos(novas);
}
export function trocarFotos(novas) {
  if (!app.semGravar) {
    try { if (Object.keys(novas).length) localStorage.setItem(CHAVE_FOTOS, JSON.stringify(novas)); else localStorage.removeItem(CHAVE_FOTOS); } catch { return false; }
  }
  app.fotos = novas;
  return true;
}
// O rascunho é de quem digitou, na tela em que digitou. Some quando o pedido vale.
const gravarRascunhos = () => gravar(CHAVE_RASCUNHOS, Object.keys(app.rascunhos).length ? JSON.stringify(app.rascunhos) : null);
export function rascunhar(nome, texto) {
  app.rascunhos[app.chave] = { ...app.rascunhos[app.chave], [nome]: texto };
  gravarRascunhos();
}
export function largarRascunho(chave = app.chave, nome = null) {
  if (!app.rascunhos[chave]) return;
  if (nome) delete app.rascunhos[chave][nome];
  if (!nome || !Object.keys(app.rascunhos[chave]).length) delete app.rascunhos[chave];
  gravarRascunhos();
}

// com `tela`, abre outro passo da mesma vista, e o Voltar volta ao passo de antes
export function ir(destino, { tela = null } = {}) {
  if (destino !== app.vista || tela) app.pilha.push({ vista: app.vista, tela: app.tela });
  app.vista = destino;
  app.tela = tela ?? {};
}
export function inicio() {
  app.pilha = [];
  app.vista = "abertura";
  app.tela = {};
}
export function voltar() {
  const antes = app.pilha.pop();
  if (!antes || antes.vista === "abertura") return inicio();
  app.vista = antes.vista;
  app.tela = antes.tela;
}
// Entra direto em uma tela funda, com o caminho de volta já montado.
export function entrarEm(destino, caminho = ["casa", "temporada"]) {
  app.pilha = ["abertura", ...caminho].map((vista) => ({ vista, tela: {} }));
  app.vista = destino;
  app.tela = {};
}

export function anunciar(t) {
  aviso.textContent = "";
  setTimeout(() => { aviso.textContent = t; }, 50);
}
export const calar = () => { window.speechSynthesis?.cancel(); calarGravada(); };
export const erro = (t) => { app.tela.erro = t; anunciar(t); };
