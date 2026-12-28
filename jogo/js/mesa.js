// A mesa em 3D das seis temporadas. Este arquivo é leve: decide se a mesa entra e conversa com o resto do app.
// A cena, com a biblioteca de 3D, fica em mesa3d.js e só é carregada quando o tabuleiro vai aparecer.
// A mesa só mostra: a regra, a casa, as fichas e a vez continuam vindo do tabuleiro de sempre, que fica na página, invisível.
// Do ano 2 ao 6 a mesa pinta no tabuleiro dela o mesmo desenho que está na página (mesa-pintor.js).
import { CASAS } from "../motor.mjs";
import { app } from "./pecas.js";
import { semMovimento } from "./animacao.js";

const COM_MESA = [1, 2, 3, 4, 5, 6];                          // as temporadas que têm mesa em 3D
export const VISTAS = ["perto", "toda"];
let cena = null;
let pedida = null;
let falhou = false;
let podeGL = null;
let avisar = () => {};
function temGL() {
  if (podeGL === null) { try { podeGL = Boolean(document.createElement("canvas").getContext("webgl2")); } catch { podeGL = false; } }
  return podeGL;
}
// quem pediu menos movimento ao aparelho, quem desligou nos Ajustes e o aparelho sem 3D ficam no tabuleiro de sempre
export const quer = (t) => COM_MESA.includes(t) && app.estado?.ajustes.mesa3d !== false && !falhou && !semMovimento() && temGL();
export const ligada = (t) => Boolean(cena) && quer(t);
const desistir = (e) => { falhou = true; console.warn("A mesa em 3D não abriu; o jogo segue no tabuleiro de sempre.", e); avisar(); };
// `t` é o ano que vai abrir: as figuras dele já vêm chegando
export function preparar(aoChegar, t = 0) {
  if (aoChegar) avisar = aoChegar;
  pedida ??= import("./mesa3d.js").then((m) => m.criar(document.querySelector("#mesa3d"), { aoFalhar: desistir })).then((c) => { cena = c; avisar(); }).catch(desistir);
  if (COM_MESA.includes(t)) pedida.then(() => cena?.aprontar(t)).catch(() => {});
  return pedida;
}
export const vistaDe = (quem) => (app.estado?.ajustes.vistas?.[quem] === "toda" ? "toda" : "perto");

// Onde a mesa aparece. Com os botões embaixo, a largura toda, na altura do tabuleiro. Com os botões ao lado (tablet, computador e
// celular deitados), a coluna do tabuleiro, na altura toda: a mesa não passa por baixo dos botões.
const vaoDaMesa = (q, p, pe) => (pe && pe.left >= q.right - 2 ? { x: p.left, y: 8, w: pe.left - 12 - p.left, h: innerHeight - 16 } : { x: p.left, y: q.top, w: p.width, h: q.height });

// Depois de cada pintura: se a tela é a do tabuleiro, a mesa aparece e copia dele a casa do casal e as sementes.
export function acertar(raiz, { t, quem = 0 } = {}) {
  const tela = document.querySelector("#mesa3d");
  const quadro = raiz.querySelector(".mesa > .tabuleiro");                 // na partida em um celular e na jornada
  const aqui = Boolean(quadro) && ligada(t);
  document.documentElement.classList.toggle("mesa-3d", aqui);
  if (tela) tela.hidden = !aqui;
  if (!aqui) { cena?.descansar(); return false; }
  const pagina = quadro.closest(".tela");
  const campo = getComputedStyle(pagina).getPropertyValue("--campo").trim();
  pagina.classList.add("escura", "na-mesa-3d");
  const noAltar = quadro.querySelector(".medalhao .peao");
  const casa = t > 1 ? Number(quadro.dataset.peao) || 1 : noAltar ? CASAS + 1 : Number(quadro.querySelector(".casa.aqui")?.dataset.casa) || 1;
  const sementes = Object.fromEntries([...quadro.querySelectorAll(".faixa-canteiros [data-naipe]")].map((c) => [c.dataset.naipe, c.querySelectorAll(".pontos .cheio").length]));
  cena.mostrar({ t, campo, arte: quadro.querySelector("svg.arte, svg.corda"), casa, sementes, vista: vistaDe(quem), vao: () => { const q = quadro.isConnected ? quadro.getBoundingClientRect() : null; const p = pagina.getBoundingClientRect(); return q && vaoDaMesa(q, p, quadro.parentElement.querySelector(":scope > .pe")?.getBoundingClientRect()); } });
  return true;
}
export const rolar = (face, vale) => cena.rolar(face, vale);
export const andar = (de, para, op) => cena.andar(de, para, op);
export const tirar = (monte, vale, onde) => cena.tirar(monte, vale, onde);
export const mare = (vale) => cena.mare(vale);
export const balancar = (vale) => cena.balancar(vale);
// a página mudou no meio do caminho (o anel acendeu, o sol desceu): o pano do tabuleiro é pintado de novo
export const repintar = () => cena?.repintar();
export const ondeEsta = () => cena?.ondeEsta() ?? null;
// o que há na mesa no ponto tocado: "canteiros", "envelope" ou nada
export const noPonto = (x, y) => cena?.noPonto(x, y) ?? null;
