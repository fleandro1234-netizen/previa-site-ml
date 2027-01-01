// Cinco sons curtos: o dado na mesa, o passo do peão, o papel da carta, a semente e o Pacto.
// O próprio aparelho faz o som na hora: não há arquivo de áudio, nada a baixar nem a pedir na rede. O casal desliga em Ajustes.
// As vozes gravadas (voz.js) saem pela mesma porta, e têm o seu próprio botão.
import { app } from "./pecas.js";

let mesa = null;       // só existe depois de um toque: antes disso o navegador não deixa tocar
let chiado = null;
let trocou = false;    // a sessão de áudio está como o jogo pediu
let parado = 0;        // quando um toque achou o som interrompido
const quer = () => Boolean(app.estado?.ajustes.som || app.estado?.ajustes.voz);
// Só o Safari (16.4 em diante) tem isto. No padrão dele, o aparelho no silencioso cala tudo o que o jogo toca,
// e no iPad quase ninguém percebe que está assim. "playback" faz sair mesmo assim, mas para a música de outro app:
// por isso só com os sons ou as vozes ligados. Vale também para os sons curtos, porque as vozes vêm desligadas.
function sessao(tipo) {
  try {
    const s = globalThis.navigator?.audioSession;
    if (s && s.type !== tipo) s.type = tipo;
  } catch { /* não aceitou: o som segue como o aparelho quiser */ }
}
export function acordarSom() {
  const Som = window.AudioContext || window.webkitAudioContext;
  if (!Som) return;
  if (!quer()) {
    if (trocou) sessao("auto");
    trocou = false;
    return;
  }
  sessao("playback");
  trocou = true;
  try {
    if (mesa?.state === "closed") mesa = null;
    mesa ??= new Som();
    // além de "suspended", o iPad usa "interrupted": ligação, troca de app, tela apagada
    if (mesa.state !== "running") mesa.resume().catch(() => {});
  } catch { mesa = null; }      // aparelho sem som: o jogo segue calado
}
// Há iPad em que o contexto interrompido não volta mais. Se um toque já tentou e outro, depois, ainda o acha assim, troca-se por um novo.
function noToque() {
  if (mesa?.state !== "interrupted" || !quer()) parado = 0;
  else if (!parado) parado = Date.now();
  else if (Date.now() - parado > 1000) {
    try { mesa.close().catch(() => {}); } catch { /* já estava perdido */ }
    mesa = null;
    parado = 0;
  }
  acordarSom();
}
// No Safari o contexto pode voltar da tela apagada dizendo que toca, e mudo: solta-se na saída e retoma-se na volta.
function naTela() {
  if (!mesa || mesa.state === "closed") return;
  try {
    if (document.visibilityState !== "visible") {
      if (globalThis.navigator?.audioSession) mesa.suspend().catch(() => {});
    } else if (quer()) {
      acordarSom();
      mesa?.resume().catch(() => {});
    }
  } catch { /* som é enfeite: nunca para o jogo */ }
}
// No iPad o "pointerdown" do dedo não conta como toque para liberar o áudio: contam o soltar, o clique e a tecla.
// Em captura, para o contexto já estar pedido quando o botão for agir. Ficam sempre: o aparelho pode interromper o som a qualquer hora.
for (const tipo of ["pointerup", "touchend", "click", "keydown"]) globalThis.document?.addEventListener(tipo, noToque, { capture: true, passive: true });
globalThis.document?.addEventListener("visibilitychange", naTela);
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
