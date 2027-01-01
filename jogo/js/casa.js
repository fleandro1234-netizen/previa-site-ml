// A casa que o casal constrói: a foto da casa (27/12/2026), com a ideia aprovada em 26/12/2026. A casa aparece
// sempre inteira: o que ainda falta fica ao luar, e o que o casal já construiu fica em cor, com a luz acesa.
const limite = (x) => Math.max(0, Math.min(1, x));
const faixa = (x, a, b) => limite((x - a) / (b - a));
const suave = (x) => x * x * (3 - 2 * x);
const volta = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2);
const NOITE = "12,38,40", L = 722, A = 672;

// onde está cada parte na foto de 722 por 672. A porta e as janelas ficam de fora da parede: são de outras temporadas.
const PORTA = [[328, 294], [401, 294], [401, 461], [328, 461]], VAO = [[338, 304], [380, 304], [378, 456], [340, 456]];
const JANELAS = [[[104, 288], [306, 288], [306, 398], [104, 398]], [[508, 286], [630, 286], [630, 399], [508, 399]]];
const PARTES = {
  1: [[[250, 447], [328, 447], [328, 461], [401, 461], [401, 447], [486, 447], [470, 470], [420, 488], [500, 512], [560, 552], [600, 600], [640, 672], [392, 672], [396, 560], [380, 492], [300, 472]]],
  2: [[[10, 262], [722, 262], [722, 447], [401, 447], [401, 294], [328, 294], [328, 447], [96, 447], [40, 400], [10, 330]], ...JANELAS],
  3: [PORTA, VAO],
  4: [VAO],
  5: [[[112, 142], [628, 142], [646, 214], [656, 246], [656, 263], [8, 263], [6, 228], [62, 206]]],
  6: JANELAS,
};

const figura = (nome) => { const i = new Image(); i.src = `img/cenas/${nome}.webp`; return i; };
const [COR, LUA, FAMILIA, CADEIRA] = ["a-nossa-casa", "a-nossa-casa-lua", "familia", "casal-e-cadeira"].map(figura);
const GENTE = [272, 318, 368, 364];      // onde o grupo pousa na foto (ferramentas/familia.py)
let abertas = false;      // chegar não basta: no Safari, foto que chegou e ainda não abriu desenha vazio, e a capa ficava sem a casa
export const fotosDaCasa = Promise.all([COR, LUA, FAMILIA, CADEIRA].map((i) => i.decode().catch(() => {}))).then(() => { abertas = true; });
const prontas = () => abertas && [COR, LUA, FAMILIA, CADEIRA].every((i) => i.complete && i.naturalWidth);
const ultimo = new WeakMap();
let clarao = null;      // o pedaço da foto em volta da lâmpada e do vão da porta, com a borda desfeita
function luzDaPorta() {
  if (clarao) return clarao;
  clarao = document.createElement("canvas"); clarao.width = L; clarao.height = A;
  const c = clarao.getContext("2d");
  for (const [x, y, rx, ry, forca] of [[372, 345, 150, 175, 1], [420, 500, 130, 90, .55]]) {
    c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(0,0,0,${forca})`); g.addColorStop(.45, `rgba(0,0,0,${forca * .8})`); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }
  c.globalCompositeOperation = "source-in"; c.drawImage(COR, 0, 0, L, A);
  return clarao;
}

// `feitas`: temporadas já construídas; `nova` e `x`: a que está subindo agora, de 0 a 1
// `cadeira`: no lugar da família, a cadeira posta. Nem toda casa teve os filhos que esperou.
// `planta`: na casa guardada vem desligada, e a foto aparece toda igual: ali não se mostra o que faltou.
// `alto` e `baixo`: quanto da tela, em pontos, fica com o título e com os botões; a casa se ajeita no meio.
// `meio`: onde fica o centro da casa na largura (deitado, ela vai para a esquerda e o texto fica à direita, sob o mesmo céu).
export function desenharCasa(tela, opcoes = {}) {
  const { feitas = [], nova = 0, x = 1, cadeira = false, planta = true, alto = 0, baixo = 0, meio = .5 } = opcoes;
  const larg = tela.clientWidth, alt = tela.clientHeight;
  if (!larg || !alt) return;
  ultimo.set(tela, opcoes);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  tela.width = larg * dpr; tela.height = alt * dpr;
  const q = tela.getContext("2d");
  q.setTransform(dpr, 0, 0, dpr, 0, 0); q.fillStyle = `rgb(${NOITE})`; q.fillRect(0, 0, larg, alt);
  if (!prontas()) { fotosDaCasa.then(() => { if (prontas() && tela.isConnected && ultimo.get(tela) === opcoes) desenharCasa(tela, opcoes); }); return; }

  const f = (i) => (i === nova ? x : feitas.includes(i) ? 1 : 0);
  const livre = Math.max(120, alt - alto - baixo), cabe = 2 * larg * Math.min(meio, 1 - meio);
  // em pé, a foto vai de borda a borda; a casa em si tem 640 de largura e não pode ser cortada
  const k = meio === .5 ? Math.min(larg / 636, Math.max(larg / L, livre / 560)) : Math.min(cabe / 610, livre / 430);
  const x0 = larg * meio - 338 * k, y0 = alto + livre * .5 - 318 * k;
  q.setTransform(dpr * k, 0, 0, dpr * k, x0 * dpr, y0 * dpr);
  const foto = (i, alfa, dy = 0) => { if (alfa <= 0) return; q.globalAlpha = alfa; q.drawImage(i, 0, dy, L, A); q.globalAlpha = 1; };
  const recorte = (pts, faz) => { q.save(); q.beginPath(); for (const p of pts) { p.forEach(([a, b], i) => (i ? q.lineTo(a, b) : q.moveTo(a, b))); q.closePath(); } q.clip("evenodd"); faz(); q.restore(); };

  // o céu e o jardim ganham cor a cada parte pronta
  const quanto = planta ? [1, 2, 3, 4, 5, 6].reduce((s, i) => s + suave(f(i)), 0) / 6 : 1;
  foto(LUA, 1); foto(COR, planta ? .3 + .7 * quanto : 1);
  if (planta) for (const i of [2, 1, 3, 4, 5, 6]) {
    const v = f(i);
    if (v >= 1 && quanto === 1) continue;
    const pousa = i === nova && x < 1 ? (1 - volta(faixa(x, .05, .75))) * -22 : 0;
    recorte(PARTES[i], () => { foto(LUA, 1); foto(COR, suave(v), pousa); });
  }

  // a luz da porta está sempre acesa, mesmo antes da primeira temporada: alguém espera o casal em casa
  if (planta && quanto < 1) foto(luzDaPorta(), 1 - .4 * quanto);

  // a família no caminho, de costas, olhando para a porta acesa; ou o casal com a cadeira posta. Nenhum rosto aparece.
  const chega = suave(faixa(f(6), .3, .95));
  if (chega > 0) { q.globalAlpha = chega; q.drawImage(cadeira ? CADEIRA : FAMILIA, ...GENTE); q.globalAlpha = 1; }

  // as bordas da foto se desfazem na noite, sob o título, os botões e, deitado, nos lados
  const some = (a, b, c, d, x1, y1, x2, y2) => { const g = q.createLinearGradient(a, b, c, d); g.addColorStop(0, `rgb(${NOITE})`); g.addColorStop(1, `rgba(${NOITE},0)`); q.fillStyle = g; q.fillRect(x1, y1, x2 - x1, y2 - y1); };
  some(0, 0, 0, 130, -2, -2, L + 2, 130); some(0, A, 0, A - 120, -2, A - 120, L + 2, A + 2);
  if (x0 > 0) some(0, 0, 70, 0, -2, -2, 70, A + 2);
  if (x0 + L * k < larg) some(L, 0, L - 90, 0, L - 90, -2, L + 2, A + 2);
}

// a parte nova se acende em pouco mais de dois segundos; quem pediu menos movimento já a vê pronta
export async function construir(tela, feitas, nova, vale = () => true, opcoes = () => ({})) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return desenharCasa(tela, { feitas, nova, x: 1, ...opcoes() });
  desenharCasa(tela, { feitas, nova, x: 0, ...opcoes() });
  await fotosDaCasa;
  const comeco = performance.now();
  const quadro = (agora) => {
    if (!vale()) return;
    const x = limite((agora - comeco) / 2400);
    desenharCasa(tela, { feitas, nova, x, ...opcoes() });
    if (x < 1) requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
