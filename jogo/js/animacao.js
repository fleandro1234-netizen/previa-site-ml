// O movimento do jogo: o dado que rola e quica, o peão que pula de casa em casa, a ficha que voa até o lugar dela e o que
// a regra de cada ano põe e tira do tabuleiro. Nada aqui decide a partida: a jogada já está gravada quando isto começa.
import { CASAS } from "../motor.mjs";
import { GEO } from "./geometria.js";
import { faceDado, icone, naipe } from "./pecas.js";
import { tocar } from "./som.js";
import { acenderAte, sinalAte, ondeFica, noLugar } from "./tabuleiro.js";

export const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const suave = (x) => x * x * (3 - 2 * x);
const entre = (a, b, k) => a + (b - a) * k;
// chama `faz` a cada quadro, de 0 a 1, enquanto a tela ainda for a mesma
async function quadros(ms, vale, faz) {
  const comeco = performance.now();
  for (let k = 0; k < 1 && vale(); ) {
    await new Promise((ok) => { requestAnimationFrame(ok); });
    k = Math.min(1, (performance.now() - comeco) / ms);
    if (vale()) faz(k);
  }
}
export function centro(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}
// o que saiu da parte visível parte da beirada, e não de fora da tela
const naTela = (p) => ({ x: Math.max(0, Math.min(innerWidth, p.x)), y: Math.max(0, Math.min(innerHeight, p.y)) });

// ----------------------------------------------------------------- o dado ---
// Seis faces, as opostas somando sete. Cada par diz quanto girar (em pé, de lado) para aquela face olhar para cima da mesa.
const VIRAR = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
const NORMAL = { 1: [0, 0, 1], 2: [0, -1, 0], 3: [1, 0, 0], 4: [-1, 0, 0], 5: [0, 1, 0], 6: [0, 0, -1] };
// O casal olha a mesa de cima, um pouco inclinado: a face que vale fica em cima e na luz, e as de lado aparecem abaixo dela, na sombra.
const OLHAR = 20;
const LUZ = [-.24, -.4, .885];
const mesaVista = (inclina = 1) => new DOMMatrix().rotateAxisAngle(1, 0, 0, OLHAR * inclina);
const naFace = (n, torto) => new DOMMatrix().rotateAxisAngle(0, 0, 1, torto).rotateAxisAngle(1, 0, 0, VIRAR[n][0]).rotateAxisAngle(0, 1, 0, VIRAR[n][1]);
const repouso = (n, torto, inclina = 1) => mesaVista(inclina).multiply(naFace(n, torto));
const sombraDa = (M, n) => {
  const [x, y, z] = NORMAL[n];
  const luz = (M.m11 * x + M.m21 * y + M.m31 * z) * LUZ[0] + (M.m12 * x + M.m22 * y + M.m32 * z) * LUZ[1] + (M.m13 * x + M.m23 * y + M.m33 * z) * LUZ[2];
  return Math.max(0, Math.min(.46, (.86 - luz) * .46));
};

// O lance tem duas partes. No ar, três quiques cada vez mais baixos. No chão, o dado tomba de quina em quina sem escorregar,
// quase para na última, cai na face que saiu, balança duas vezes e fica.
const graus = Math.PI / 180;
const NO_AR = [{ ms: 390, alto: 1, anda: .6, gira: 360 }, { ms: 250, alto: .36, anda: .89, gira: 165 }, { ms: 120, alto: .07, anda: 1, gira: 62 }];
const CHEGA = 124;                                           // quanto falta girar quando ele encosta e não sai mais do chão
const pesa = (g) => (Math.sin(g * graus) + Math.cos(g * graus) - 1) / 2;       // quanto o meio do dado sobe, em arestas, tombado g graus
const falta = (g) => { const [q, f] = [Math.floor(Math.abs(g) / 90), Math.abs(g) % 90]; return Math.sign(g) * (q + (1 - Math.cos(f * graus) + Math.sin(f * graus)) / 2); };
// quanto tempo leva cada grau: devagar em cima da quina, depressa quando cai
const NO_CHAO = (() => {
  const l = [{ ms: 0, gira: CHEGA }];
  let ms = 0;
  const cai = (de, ate, forca) => { for (let g = de; g > ate; g -= 2) { ms += 2 / Math.sqrt(Math.max(.012, forca - 1.13 * pesa(g - 1 - Math.floor((g - 1) / 90) * 90))); l.push({ ms, gira: Math.max(ate, g - 2) }); } };
  cai(CHEGA, 90, .4);
  cai(90, 0, .252);
  for (const [ate, dura] of [[-6.5, 120], [2.2, 80]]) { for (let i = 1; i <= 8; i += 1) l.push({ ms: ms + (dura * i) / 8, gira: ate * 4 * (i / 8) * (1 - i / 8) }); ms += dura; }
  return l;
})();
const POUSO = NO_AR.reduce((s, q) => s + q.ms, 0);
const LANCE = POUSO + NO_CHAO[NO_CHAO.length - 1].ms;
const RITMO = .8;                                            // o mesmo lance, um pouco mais vivo
const DURA = Math.round(LANCE * RITMO);
// quando ele bate na mesa: os três quiques e o tombo na face que saiu
const BATIDAS = [...NO_AR.map((q, i) => NO_AR.slice(0, i + 1).reduce((s, x) => s + x.ms, 0)), LANCE - 200].map((ms) => ms * RITMO);
// Os quadros do lance, em pontos da tela. `A` é de onde sai, `B` é onde para, `aresta` é o tamanho do dado, `acaso(n)` sorteia de -n a n.
export function lanceDoDado({ A, B, aresta, acaso }) {
  const rumo = Math.atan2(B.y - A.y, B.x - A.x) + acaso(.3);
  const [dx, dy] = [Math.cos(rumo), Math.sin(rumo)];
  const chega = falta(CHEGA) * aresta;
  const G = { x: B.x - dx * chega, y: B.y - dy * chega };
  const puxa = Math.hypot(G.x - A.x, G.y - A.y) * .45;       // a curva do ar entra no chão já no rumo do tombo
  const C = { x: G.x - dx * puxa, y: G.y - dy * puxa };
  const quadros = [];
  let [ms, andou, gira] = [0, 0, CHEGA + NO_AR.reduce((s, q) => s + q.gira, 0)];
  for (const q of NO_AR) {
    const n = Math.max(3, Math.round(q.ms / 24));
    for (let i = 0; i < n; i += 1) {
      const k = i / n;
      const a = entre(andou, q.anda, k);
      const g = gira - q.gira * k;
      quadros.push({ ms: ms + q.ms * k, gira: g, dx, dy, no: a, noChao: false, x: (1 - a) ** 2 * A.x + 2 * a * (1 - a) * C.x + a * a * G.x, y: (1 - a) ** 2 * A.y + 2 * a * (1 - a) * C.y + a * a * G.y,
        z: q.alto * 4 * k * (1 - k) * aresta * 1.35 + pesa(((g % 90) + 90) % 90) * aresta });
    }
    ms += q.ms; andou = q.anda; gira -= q.gira;
  }
  for (const q of NO_CHAO) quadros.push({ ms: ms + q.ms, gira: q.gira, dx, dy, no: 1, noChao: true, x: B.x - dx * falta(q.gira) * aresta, y: B.y - dy * falta(q.gira) * aresta, z: pesa(Math.abs(q.gira) % 90) * aresta });
  return quadros;
}
const LADOS = [1, 2, 3, 4, 5, 6];

// `saida`: de onde o dado parte (o botão que o casal tocou). Ele atravessa o tabuleiro, para na face que saiu e vai para a bandeja.
export async function rolarDado(raiz, face, { vale = () => true, saida = null } = {}) {
  const mesa = raiz.querySelector(".tabuleiro");
  if (!mesa) return;
  const caixa = document.createElement("div");
  caixa.className = "dado-rolando";
  caixa.setAttribute("aria-hidden", "true");
  caixa.innerHTML = `<div class="sombra-dado"></div><div class="corpo-dado"><div class="cubo">${LADOS.map((n) => `<b class="recheio d${n}"></b>`).join("")}${LADOS.map((n) => `<div class="lado d${n}" data-face="${n}">${faceDado(n)}<i></i></div>`).join("")}</div></div>`;
  mesa.append(caixa);
  const [corpo, cubo, sombra] = [".corpo-dado", ".cubo", ".sombra-dado"].map((s) => caixa.querySelector(s));
  const r = mesa.getBoundingClientRect();
  const aresta = corpo.offsetWidth / 2;     // o desenho tem o dobro do tamanho, para os pontos ficarem nítidos no ar
  const acaso = (n) => (Math.random() - .5) * 2 * n;
  const de = saida ? naTela(saida) : { x: r.left + r.width / 2, y: Math.min(innerHeight, r.bottom) };
  const A = { x: de.x - r.left, y: de.y - r.top };
  const B = { x: r.width / 2 + acaso(r.width * .08), y: Math.min(r.height / 2, (innerHeight - r.top) / 2) + acaso(r.height * .04) };
  caixa.style.perspectiveOrigin = `${B.x}px ${B.y}px`;      // visto de cima de onde ele para
  const torto = acaso(1) < 0 ? -9 - Math.abs(acaso(9)) : 9 + Math.abs(acaso(9));
  const volta = acaso(140);
  const lances = lanceDoDado({ A, B, aresta, acaso });
  const poses = lances.map((q) => ({ ...q, offset: Math.min(1, q.ms / LANCE), cresce: Math.min(1, .42 + (q.ms / LANCE) * 5) * (1 + q.z / aresta * .2),
    M: mesaVista().rotateAxisAngle(0, 0, 1, volta * (1 - q.no)).rotateAxisAngle(-q.dy, q.dx, 0, -q.gira).multiply(naFace(face, torto)) }));
  poses[poses.length - 1].offset = 1;
  const jogo = { duration: DURA, fill: "forwards" };
  const anima = (el, faz) => el.animate(poses.map((p) => ({ offset: p.offset, ...faz(p) })), jogo);
  const chao = (p) => `translate(${p.x + aresta * .1 + p.z * .3}px, ${p.y + aresta * .34 + p.z * .22}px)`;
  anima(corpo, (p) => ({ transform: `translate(${p.x}px, ${p.y - p.z * .8}px) scale3d(${p.cresce / 2}, ${p.cresce / 2}, ${p.cresce / 2})` }));
  anima(cubo, (p) => ({ transform: p.M.toString() }));
  anima(sombra, (p) => ({ transform: `${chao(p)} scale(${(1 + p.z / aresta * .5) / 2})`, opacity: Math.max(.16, .7 - p.z / aresta * .5) }));
  for (const n of LADOS) anima(caixa.querySelector(`.lado.d${n} i`), (p) => ({ opacity: sombraDa(p.M, n) }));
  tocar("dado", BATIDAS);
  await espera(DURA);
  if (!vale()) return;
  caixa.classList.add("parou");
  const placar = raiz.querySelector(".bandeja");
  placar?.classList.add("saiu");
  await espera(340);                        // tempo de os dois lerem o número no dado parado
  if (!vale()) return;
  // o dado sai da frente: alguém o pega e põe na bandeja, ao lado do número, e o peão começa a andar
  const vaga = placar?.querySelector(".vaga-dado");
  const c = centro(vaga);
  const cabe = c && c.y < innerHeight - 12;
  const vai = { duration: 360, fill: "forwards", easing: "cubic-bezier(.45,.05,.35,1)" };
  const F = cabe ? { x: c.x - r.left, y: c.y - r.top, s: vaga.offsetWidth / aresta / 2 } : { x: B.x, y: B.y, s: .4 };
  const passos = Array.from({ length: 13 }, (_, i) => { const k = i / 12; const s = entre(.5, F.s, k) + Math.sin(Math.PI * k) * .05;
    return { k, corpo: `translate(${entre(B.x, F.x, k)}px, ${entre(B.y, F.y, k) - Math.sin(Math.PI * k) * aresta * .35}px) scale3d(${s}, ${s}, ${s})`, M: repouso(face, torto * (1 - k), 1 - k) }; });
  corpo.animate(passos.map((p) => ({ transform: p.corpo, opacity: cabe ? 1 : 1 - p.k })), vai);
  cubo.animate(passos.map((p) => ({ transform: p.M.toString() })), vai);
  for (const n of LADOS) caixa.querySelector(`.lado.d${n} i`).animate(passos.map((p) => ({ opacity: n === face ? 0 : sombraDa(p.M, n) })), vai);
  sombra.animate([{ opacity: .7 }, { opacity: 0 }], { duration: 180, fill: "forwards" });
  setTimeout(() => { if (vaga) vaga.innerHTML = faceDado(face); caixa.remove(); }, 360);
  await espera(150);
}

// ----------------------------------------------------------------- o peão ---
const SVG = "http://www.w3.org/2000/svg";
// a casa sente o peão: uma onda dourada sai dela
function pisar(raiz, t, casa, forte = false) {
  const vezes = forte ? (casa > CASAS ? 3 : 2) : 1;
  for (let i = 0; i < vezes; i += 1) {
    let onda;
    if (t === 1) {
      onda = document.createElement("span");
      (casa > CASAS ? raiz.querySelector(".medalhao") : raiz.querySelector(`.casa[data-casa="${casa}"]`))?.append(onda);
    } else {
      const [x, y, raio] = ondeFica(GEO[t], casa);
      onda = document.createElementNS(SVG, "circle");
      for (const [k, v] of [["cx", x], ["cy", y], ["r", (raio ?? GEO[t].r) + 1]]) onda.setAttribute(k, v);
      raiz.querySelector(".arte .aneis")?.append(onda);
    }
    onda.setAttribute("class", `onda o${i} ${forte ? "forte" : ""}`);
    setTimeout(() => onda.remove(), 700 + i * 160);
  }
  if (t === 1 && casa <= CASAS) raiz.querySelector(`.casa[data-casa="${casa}"]`)?.animate([{ scale: 1 }, { scale: .93 }, { scale: 1.05 }, { scale: 1 }], { duration: 260 });
}

// Em tela baixa (celular deitado, letra grande, a barra do navegador) o lance pode acontecer para baixo da dobra ou atrás dos
// botões: a tela vai até ele. Devolve se precisou andar.
// com o teclado do celular ainda descendo, a barra de botões está fora do lugar e a medida sai errada
async function semTeclado() {
  const v = window.visualViewport;
  const aberto = () => v && v.height * v.scale < document.documentElement.clientHeight * .8;
  for (let i = 0; i < 12 && aberto(); i += 1) await espera(100);
  await espera(140);
}
function aVista(raiz, onde) {
  const pe = raiz.querySelector(".tela .pe");
  const r = pe?.getBoundingClientRect();
  const cobre = r && r.width > innerWidth * .6 && /sticky|fixed/.test(getComputedStyle(pe).position);
  const fundo = Math.min(innerHeight, cobre ? r.top : innerHeight) - 6;
  const l = onde.filter(Boolean).map((el) => el.getBoundingClientRect());
  if (!l.length) return false;
  let [alto, baixo] = [Math.min(...l.map((x) => x.top)), Math.max(...l.map((x) => x.bottom))];
  if (baixo - alto > fundo - 12) ({ top: alto, bottom: baixo } = l[l.length - 1]);      // não cabe tudo: vale o ponto de chegada
  const falta = baixo > fundo ? baixo - fundo + 10 : alto < 0 ? alto - 16 : 0;
  if (!falta) return false;
  scrollBy({ top: falta, behavior: "smooth" });
  return true;
}
export async function mostrarCasa(raiz, de, para) {
  const da = (casa) => (casa > CASAS ? raiz.querySelector(".medalhao") : raiz.querySelector(`[data-casa="${casa}"]`));
  if (aVista(raiz, [raiz.querySelector(".tabuleiro .peao, .peao-arte"), da(de), da(para)])) await espera(300);
}

// O peão pula de casa em casa, para a frente ou para trás. `vale()` diz se a tela ainda é a mesma: saiu, para.
// `aoPisar(casa, quantas)` avisa cada casa andada. O sinal do ano (e a trança, no primeiro) acompanha o peão, sem degrau.
export async function andarPeao(raiz, t, de, para, { vale = () => true, passo = 180, aoPisar = () => {} } = {}) {
  const sentido = Math.sign(para - de);
  for (let casa = de; casa !== para && vale(); casa += sentido) {
    const proxima = casa + sentido;
    const peao = raiz.querySelector(t === 1 ? ".tabuleiro .peao" : ".peao-arte");
    if (!peao) return;
    let pinta;
    if (t === 1) {
      const alvo = proxima > CASAS ? raiz.querySelector(".medalhao") : raiz.querySelector(`.casa[data-casa="${proxima}"]`);
      if (!alvo) return;
      const antes = peao.getBoundingClientRect();
      peao.parentElement.classList.remove("com-peao");
      alvo.classList.add("com-peao");
      alvo.append(peao);
      const depois = peao.getBoundingClientRect();
      const [dx, dy] = [antes.left + antes.width / 2 - depois.left - depois.width / 2, antes.bottom - depois.bottom];
      const alto = depois.height * .5;
      pinta = (s, pulo, sx, sy) => { peao.style.translate = `${dx * (1 - s)}px ${dy * (1 - s) - pulo * alto}px`; peao.style.scale = `${sx} ${sy}`; };
    } else {
      const [a, b] = [ondeFica(GEO[t], casa), ondeFica(GEO[t], proxima)];
      pinta = (s, pulo, sx, sy) => { peao.setAttribute("transform", noLugar([entre(a[0], b[0], s), entre(a[1], b[1], s)], { pulo: pulo * 11, sx, sy })); };
    }
    let pisou = false;
    await quadros(passo, vale, (k) => {
      const ar = Math.min(1, k / .78);
      const s = suave(ar);
      if (ar < 1) { const p = Math.sin(Math.PI * ar); pinta(s, p, 1 - p * .06, 1 + p * .09); } else {
        const p = Math.sin((Math.PI * (k - .78)) / .22);                     // pousou: amassa e volta
        pinta(1, 0, 1 + p * .1, 1 - p * .15);
        if (!pisou) { pisou = true; acenderAte(raiz, proxima); pisar(raiz, t, proxima, proxima === para); aoPisar(proxima, Math.abs(proxima - de)); }
      }
    });
    if (vale()) pinta(1, 0, 1, 1);
  }
}

// ----------------------------------------------------------- a Maré (ano 5) ---
export function levantarMare(raiz) {
  const mesa = raiz.querySelector(".moldura-arte");
  if (!mesa) return;
  const onda = document.createElement("div");
  onda.className = "vagas";
  onda.setAttribute("aria-hidden", "true");
  const crista = "M0 60 C50 10 90 10 130 52 S220 96 270 50 S350 8 400 56 V420 H0 Z";
  onda.innerHTML = `<svg viewBox="0 0 400 420" preserveAspectRatio="none"><path d="${crista}"/></svg><svg viewBox="0 0 400 420" preserveAspectRatio="none"><path d="${crista}"/></svg>`;
  mesa.append(onda);
  setTimeout(() => onda.remove(), 1950);
}
// as âncoras seguraram: o peão balança e fica
export async function balancarPeao(raiz, vale) {
  const peao = raiz.querySelector(".peao-arte use");
  peao?.animate([0, -9, 8, -6, 4, 0].map((g) => ({ transform: `rotate(${g}deg)` })), { duration: 1000, easing: "ease-in-out" });
  if (vale()) await espera(1000);
}

// ------------------------------------------------------ as peças do tabuleiro ---
const vistas = {};      // o que cada tabuleiro mostrava da última vez, para saber o que chegou e o que saiu
function pecasDe(raiz, t) {
  const l = {};
  if (t === 1) {
    raiz.querySelectorAll(".faixa-canteiros [data-naipe]").forEach((c) => c.querySelectorAll("i.cheio").forEach((el, i) => { l[`ficha-${c.dataset.naipe}-${i}`] = el; }));
  } else raiz.querySelectorAll(".arte [data-peca]").forEach((el) => { l[el.dataset.peca] = el; });
  return l;
}
function voar(raiz, el, id, t, toque) {
  const mesa = raiz.querySelector(".tabuleiro");
  const r = mesa.getBoundingClientRect();
  const alvo = el.getBoundingClientRect();
  const de = naTela(toque);
  const [A, B] = [{ x: de.x - r.left, y: de.y - r.top }, { x: alvo.left + alvo.width / 2 - r.left, y: alvo.top + alvo.height / 2 - r.top }];
  const ficha = document.createElement("div");
  ficha.className = `ficha-voa ${id ? `n-${id}` : "da-mesa"}`;
  ficha.setAttribute("aria-hidden", "true");
  if (id) ficha.innerHTML = icone(naipe(id, t).icone);
  mesa.append(ficha);
  const fim = Math.max(.12, alvo.width / ficha.offsetWidth);
  const alto = Math.min(120, 40 + Math.hypot(B.x - A.x, B.y - A.y) * .22);
  el.classList.add("espera-ficha");
  ficha.animate(Array.from({ length: 25 }, (_, i) => {
    const k = suave(i / 24);
    return { transform: `translate(${entre(A.x, B.x, k)}px, ${entre(A.y, B.y, k) - Math.sin(Math.PI * k) * alto}px) scale(${i < 5 ? .7 + i * .12 : entre(1.2, fim, ((i - 5) / 19) ** 1.6)}) rotate(${k * 360}deg)` };
  }), { duration: 780, fill: "forwards" });
  setTimeout(() => { ficha.remove(); el.classList.remove("espera-ficha"); el.classList.add("pousou"); tocar("semente"); }, 780);
}
// a semente pousou: o sinal da temporada brilha e avança um passo
function avancarSinal(raiz, t, de, ate, aoMudar) {
  sinalAte(raiz, t, de);
  const quadro = raiz.querySelector(".tabuleiro");
  setTimeout(() => {
    if (!quadro.isConnected) return;
    quadro.classList.add("sinal-brilha"); setTimeout(() => quadro.classList.remove("sinal-brilha"), 1700);
    const t0 = performance.now();
    const passo = (agora) => {
      if (!quadro.isConnected) return;
      const k = Math.min(1, Math.max(0, (agora - t0) / 900));
      sinalAte(quadro.parentElement, t, de + (ate - de) * suave(k)); aoMudar();
      if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }, 760);
}
// Compara com o que o casal viu por último: a ficha nova voa do toque até o lugar, o muro sobe, o cadeado cai, e o que saiu se despede.
export function assentarPecas(raiz, t, chave, toque, aoMudar = () => {}) {
  if (!raiz.querySelector(".tabuleiro")) return;
  const agora = pecasDe(raiz, t);
  const linha = raiz.querySelector(".linha-do-ano span")?.textContent ?? "";
  const antes = vistas[chave];
  const posto = Number(raiz.querySelector(".tabuleiro").dataset.sinal);
  vistas[chave] = { linha, posto, pecas: Object.fromEntries(Object.entries(agora).map(([k, el]) => [k, k.startsWith("ficha-") ? "" : el.outerHTML])) };
  if (!antes || semMovimento()) return;
  const novas = Object.keys(agora).filter((k) => !(k in antes.pecas));
  const foram = Object.keys(antes.pecas).filter((k) => !(k in agora) && antes.pecas[k]);
  if (linha !== antes.linha && antes.linha) raiz.querySelector(".linha-do-ano span")?.classList.add("mudou");
  if (novas.length > 4 || foram.length > 4) return;      // partida nova ou modo de revisão: nada de chuva de peças
  const cheias = novas.filter((k) => k.startsWith("ficha-")).length;
  if (cheias || posto > antes.posto) avancarSinal(raiz, t, Math.min(antes.posto, posto), posto, aoMudar);
  if (novas.length) semTeclado().then(() => aVista(raiz, novas.map((k) => agora[k])));
  for (const k of novas) {
    if (/^(ficha|posto)-/.test(k) && toque) voar(raiz, agora[k], k.startsWith("ficha-") ? k.split("-")[1] : "", t, toque);
    else agora[k].classList.add("chegou");
  }
  for (const k of foram) {
    const lugar = raiz.querySelector(".arte .do-ano");
    if (!lugar || k.startsWith("posto-")) continue;
    lugar.insertAdjacentHTML("beforeend", antes.pecas[k]);
    const el = lugar.lastElementChild;
    el.removeAttribute("data-peca");
    el.classList.remove("chegou");
    el.classList.add("saiu");
    setTimeout(() => el.remove(), 950);
  }
}

// A carta sai da casa em que o peão parou, cresce e vira.
export function cartaDaCasa(raiz, origem) {
  const papel = raiz.querySelector(".entra .papel");
  if (!papel || !origem || semMovimento()) return;
  const c = centro(papel);
  const de = naTela(origem);
  papel.animate([
    { transform: `translate(${de.x - c.x}px, ${de.y - c.y}px) scale(.12) rotate(-14deg)`, opacity: .2 },
    { transform: `translate(${(de.x - c.x) * .4}px, ${(de.y - c.y) * .4 - 26}px) scale(.62) rotate(4deg)`, opacity: 1, offset: .55 },
    { transform: "none", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.25,.7,.3,1)" });
}
