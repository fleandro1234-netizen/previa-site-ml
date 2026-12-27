// Cinco sons curtos: o dado na mesa, o passo do peão, o papel da carta, a semente e o Pacto.
// O próprio aparelho faz o som na hora: não há arquivo de áudio, nada a baixar nem a pedir na rede. O casal desliga em Ajustes.
// As vozes gravadas (voz.js) saem pela mesma porta, e têm o seu próprio botão.
import { app } from "./pecas.js";

let mesa = null;       // só existe depois de um toque: antes disso o navegador não deixa tocar
let chiado = null;
export function acordarSom() {
  const Som = window.AudioContext || window.webkitAudioContext;
  if (!Som || !(app.estado?.ajustes.som || app.estado?.ajustes.voz)) return;
  try {
    mesa ??= new Som();
    if (mesa.state === "suspended") mesa.resume().catch(() => {});
  } catch { mesa = null; }      // aparelho sem som: o jogo segue calado
}
// por onde as vozes gravadas também saem
export const saidaDeSom = () => (mesa && mesa.state !== "closed" ? mesa : null);
function tom({ em = 0, de, ate = de, dura, forca, forma = "sine" }) {
  const t = mesa.currentTime + em;
  const [o, g] = [mesa.createOscillator(), mesa.createGain()];
  o.type = forma;
  o.frequency.setValueAtTime(de, t);
  o.frequency.exponentialRampToValueAtTime(ate, t + dura);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(forca, t + Math.min(.012, dura / 4));
  g.gain.exponentialRampToValueAtTime(.0001, t + dura);
  o.connect(g).connect(mesa.destination);
  o.start(t);
  o.stop(t + dura + .02);
}
function sopro({ em = 0, de, ate = de, dura, forca, largo = 1 }) {
  if (!chiado) {
    chiado = mesa.createBuffer(1, mesa.sampleRate, mesa.sampleRate);
    const d = chiado.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  }
  const t = mesa.currentTime + em;
  const [f, filtro, g] = [mesa.createBufferSource(), mesa.createBiquadFilter(), mesa.createGain()];
  f.buffer = chiado;
  filtro.type = "bandpass";
  filtro.Q.value = largo;
  filtro.frequency.setValueAtTime(de, t);
  filtro.frequency.exponentialRampToValueAtTime(ate, t + dura);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(forca, t + dura * .2);
  g.gain.exponentialRampToValueAtTime(.0001, t + dura);
  f.connect(filtro).connect(g).connect(mesa.destination);
  f.start(t, Math.random() * .5, dura + .02);
}
const SONS = {
  // `quando`: a hora de cada batida do dado na mesa, em milésimos de segundo
  dado: (quando = [0]) => quando.forEach((ms, i) => {
    const forca = .26 * .62 ** i;
    sopro({ em: ms / 1000, de: 1900, ate: 700, dura: .05, forca });
    tom({ em: ms / 1000, de: 210, ate: 120, dura: .07, forca });
  }),
  passo: () => tom({ de: 430, ate: 260, dura: .06, forca: .13, forma: "triangle" }),
  papel: () => sopro({ de: 1700, ate: 4200, dura: .2, forca: .07, largo: .7 }),
  semente: () => { tom({ de: 587, dura: .16, forca: .1 }); tom({ em: .08, de: 880, dura: .24, forca: .1 }); },
  pacto: () => [293.7, 440, 587.3, 740].forEach((de, i) => tom({ em: i * .13, de, dura: 1.9 - i * .15, forca: .09 })),
};
export function tocar(nome, ...com) {
  if (!mesa || mesa.state !== "running" || !app.estado?.ajustes.som || document.hidden) return;
  try { SONS[nome](...com); } catch { /* som é enfeite: nunca para o jogo */ }
}
