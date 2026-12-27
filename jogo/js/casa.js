// A casa que o casal constrói: cada temporada que passa põe uma parte. É o mesmo desenho dos vídeos aprovados, só que aqui
// cada parte entra na ordem em que o casal joga.
const PET = "#1F4452", VINHO = "#8A3344", OURO = "#C9A23A", TAU = Math.PI * 2;
const limite = (x) => Math.max(0, Math.min(1, x));
const faixa = (x, a, b) => limite((x - a) / (b - a));
const suave = (x) => x * x * (3 - 2 * x);
const volta = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2);
const acaso = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const cor = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mistura = (a, b, k) => { const [x, y] = [cor(a), cor(b)]; return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`; };

// `feitas`: temporadas já construídas; `nova` e `x`: a que está subindo agora, de 0 a 1
// `cadeira`: no lugar da família, a cadeira posta. Nem toda casa teve os filhos que esperou.
// Aprovado em 26/12/2026: a casa aparece sempre inteira. O que ainda falta fica em sombra, à luz da lua; o que o casal já
// construiu fica em cor. As formas, as medidas e as cores das partes prontas são as mesmas da casa aprovada.
// `cena`: desenha também o céu, a lua, os montes e o caminho, até as bordas da tela.
// `alto` e `baixo`: quanto da tela, em pontos, fica com o título e com os botões; a casa se ajeita no meio.
// `meio`: onde fica o centro da casa na largura (deitado, ela vai para a esquerda e o texto fica à direita, sob o mesmo céu).
export function desenharCasa(tela, { feitas = [], nova = 0, x = 1, cadeira = false, planta = true, cena = true, alto = 0, baixo = null, meio = .5 } = {}) {
  const larg = tela.clientWidth, alt = tela.clientHeight;
  if (!larg || !alt) return;
  const dpr = Math.min(larg * alt > 2e5 ? 2 : 3, window.devicePixelRatio || 1);       // na tela inteira, o dobro já é nítido, e anima sem engasgar
  tela.width = larg * dpr; tela.height = alt * dpr;
  const q = tela.getContext("2d");
  const f = (i) => (i === nova ? x : feitas.includes(i) ? 1 : 0);
  const luz = suave(f(6));
  const e = baixo === null ? Math.min(larg / 236, alt / 232) : Math.max(.5, Math.min((larg * 2 * Math.min(meio, 1 - meio)) / 236, (alt - alto - baixo) / 196));
  const pe = baixo === null ? 36 : baixo / e;
  q.setTransform(dpr * e, 0, 0, dpr * e, larg * meio * dpr, (alt - pe * e) * dpr);

  const circ = (cx, cy, r, c) => { q.beginPath(); q.arc(cx, cy, Math.max(0, r), 0, TAU); q.fillStyle = c; q.fill(); };
  const ret = (a, b, w, h, r, c, lin, esp) => { if (w <= 0 || h <= 0) return; q.beginPath(); if (q.roundRect) q.roundRect(a, b, w, h, r); else q.rect(a, b, w, h); if (c) { q.fillStyle = c; q.fill(); } if (lin) { q.strokeStyle = lin; q.lineWidth = esp; q.stroke(); } };
  const forma = (pts, c, lin, esp) => { q.beginPath(); pts.forEach(([a, b], i) => (i ? q.lineTo(a, b) : q.moveTo(a, b))); q.closePath(); q.fillStyle = c; q.fill(); if (lin) { q.strokeStyle = lin; q.lineWidth = esp; q.lineJoin = "round"; q.stroke(); } };
  const boneco = (h, c) => {
    const p = new Path2D(`M${-.34 * h} 0 Q${-.34 * h} ${-.1 * h} ${-.22 * h} ${-.14 * h} Q${-.1 * h} ${-.34 * h} ${-.1 * h} ${-.6 * h} L${.1 * h} ${-.6 * h} Q${.1 * h} ${-.34 * h} ${.22 * h} ${-.14 * h} Q${.34 * h} ${-.1 * h} ${.34 * h} 0 Z`);
    const k = new Path2D(); k.arc(0, -.76 * h, .21 * h, 0, TAU);
    q.lineJoin = "round"; q.strokeStyle = "#FFFDF6"; q.lineWidth = 2.4; q.stroke(p); q.stroke(k); q.fillStyle = c; q.fill(p); q.fill(k);
  };
  const cai = (i, m, j) => { const a = faixa(f(i), (m / j) * .62, (m / j) * .62 + .36); return [a, (1 - volta(a)) * -26]; };

  // céu, lua, montes e chão. A noite clareia no horizonte a cada parte pronta.
  const prontas = [1, 2, 3, 4, 5, 6].reduce((n, i) => n + suave(f(i)), 0) / 6;
  const X = larg / 2 / e, topo = -(alt / e - pe), fundo = pe;
  if (cena) {
    const desvio = ((.5 - meio) * larg) / e, lado = meio === .5 ? X : Math.min(118, 2 * X * meio);
    q.translate(desvio, 0);
    const g = q.createLinearGradient(0, topo, 0, 0);
    g.addColorStop(0, "#14283A"); g.addColorStop(.55, mistura("#22405A", "#35506A", prontas)); g.addColorStop(1, mistura("#2F566C", "#C98A5A", prontas * .62));
    q.fillStyle = g; q.fillRect(-X, topo, 2 * X, alt / e);
    for (let i = 0; i < 46; i += 1) if (meio === .5 || acaso(i, 1) < 2 * meio) circ(-X + acaso(i, 1) * 2 * X, topo + acaso(i, 2) * (-topo - 88), .45 + acaso(i, 3) * .75, `rgba(243,235,218,${.35 + .45 * acaso(i, 4)})`);
    // lua: um disco claro com a sombra do próprio céu
    const lx = -X * .66, ly = Math.max(topo + (meio === .5 ? Math.max(34, alto / e + 16) : 34), -206);
    circ(lx, ly, 19, "rgba(243,235,218,.07)"); circ(lx, ly, 11, "#F3E9CF"); circ(lx + 4.6, ly - 2.6, 9.6, "#1A3145");
    const monte = (y, h, c, d) => { q.beginPath(); q.moveTo(-X, 0); q.lineTo(-X, y); q.bezierCurveTo(-X * .5, y - h, -X * .1, y + h * .7 + d, X * .3, y - h * .25); q.bezierCurveTo(X * .6, y - h, X * .8, y - h * .2, X, y - h * .5); q.lineTo(X, 0); q.closePath(); q.fillStyle = c; q.fill(); };
    monte(-34, 26, mistura("#24465A", "#5A5F63", prontas * .7), 0); monte(-17, 15, mistura("#223F45", "#46594E", prontas * .7), 5);
    q.beginPath(); q.moveTo(-X, -3); q.quadraticCurveTo(0, -13, X, -3); q.lineTo(X, fundo); q.lineTo(-X, fundo); q.closePath(); q.fillStyle = mistura("#2C4A3A", "#4C6B45", .25 + .75 * prontas); q.fill();
    q.translate(-desvio, 0);
    // o caminho até a porta: claro perto da casa, perde-se na borda
    q.beginPath(); q.moveTo(-15, -1); q.bezierCurveTo(-20, 14, -44, 20, -40, fundo); q.lineTo(26, fundo); q.bezierCurveTo(20, 22, 20, 12, 15, -1); q.closePath(); q.fillStyle = mistura("#3B5A49", "#8C8A63", .15 + .85 * prontas); q.fill();
    // duas árvores, para a casa ter lugar
    for (const [ax, ay, k] of [[-lado * .9, 2, 1], [lado * .92, 0, .8]]) { const c1 = mistura("#1F3B34", "#3E5C39", prontas), c2 = mistura("#28483E", "#53743F", prontas); ret(ax - 1.8 * k, ay - 24 * k, 3.6 * k, 26 * k, 0, mistura("#27322F", "#6B4A2C", prontas)); q.beginPath(); q.ellipse(ax, ay - 42 * k, 17 * k, 25 * k, 0, 0, TAU); q.fillStyle = c1; q.fill(); q.save(); q.clip(); q.beginPath(); q.ellipse(ax - 7 * k, ay - 46 * k, 14 * k, 24 * k, 0, 0, TAU); q.fillStyle = c2; q.fill(); q.restore(); }
  } else {
    for (let i = 0; i < 34; i += 1) circ(-118 + acaso(i, 1) * 236, -190 + acaso(i, 2) * 130, .5 + acaso(i, 3) * .8, `rgba(243,235,218,${.25 + .6 * luz})`);
    q.beginPath(); q.ellipse(0, 10, 114, 24, 0, 0, TAU); q.fillStyle = "#4C6B45"; q.fill();
  }

  // a sombra da casa: as mesmas partes, sem cor, com um fio de lua no lado esquerdo
  // (na casa guardada, `planta` vem desligada: ali não se mostra o que faltou)
  if (planta && [1, 2, 3, 5].some((i) => f(i) < 1)) {
    const S = { base: "#486574", baseFio: "#38535F", parede: "#3C5969", junta: "#334E5D", vao: "#1B3344", caixilho: "#58757F", porta: "#2C4858", portaFio: "#213B4A", telha: "#2F4B5D", telhaFio: "#264151" };
    const morna = Math.max(suave(f(4)) * .8, luz), lume = mistura(S.vao, "#F6C667", morna), acesa = mistura(S.vao, "#FFD777", luz), abre = suave(faixa(f(4), 0, .35));
    if (f(2) < 1) {
      const gp = q.createLinearGradient(-86, 0, 86, 0); gp.addColorStop(0, "#53717F"); gp.addColorStop(.5, S.parede); gp.addColorStop(1, "#365262"); ret(-86, -94, 172, 78, 0, gp);
      q.strokeStyle = S.junta; q.lineWidth = .55; q.beginPath();
      for (let l = 0; l <= 12; l += 1) { const y = -16 - l * 6.5; q.moveTo(-86, y); q.lineTo(86, y); if (l < 12) for (let c = 0; c < 13; c += 1) { const a = -86 + c * 14.34 + (l % 2 ? 7.17 : 0); if (a > -86 && a < 86) { q.moveTo(a, y); q.lineTo(a, y - 6.5); } } }
      q.stroke();
      for (const a of [-59, 59]) { ret(a - 14, -77, 28, 32, 1, acesa, S.caixilho, 1.8); q.strokeStyle = S.caixilho; q.lineWidth = 1.1; q.beginPath(); q.moveTo(a, -76); q.lineTo(a, -46); q.moveTo(a - 13, -61); q.lineTo(a + 13, -61); q.stroke(); }
      ret(-36, -81, 72, 5, 1, S.caixilho); ret(-32, -76, 64, 60, 0, lume);
    }
    if (f(1) < 1) {
      for (let l = 0; l < 2; l += 1) for (let c = 0; c < (l ? 11 : 10); c += 1) { const w = 18.8, d = l ? w / 2 : 0, a0 = Math.max(-94, -94 + c * w - d), a1 = Math.min(94, -94 + (c + 1) * w - d); ret(a0 + .4, -8 - l * 8 + .4, a1 - a0 - .8, 7.2, 1.2, S.base, S.baseFio, .6); }
    }
    if (f(3) < 1) for (const s of [-1, 1]) { q.save(); q.scale(s, 1); const w = 31.6 * (1 - .72 * abre), a0 = 32 - w; forma([[32, -77.5], [a0, -77.5 + 5 * abre], [a0, -16 + 5 * abre], [32, -16]], S.porta, S.portaFio, .8); if (abre < .5) { ret(a0 + 4.5, -71, w - 9, 22, 1.4, "#33505F", S.portaFio, .5); ret(a0 + 4.5, -44, w - 9, 22, 1.4, "#33505F", S.portaFio, .5); } circ(a0 + 2.8, -46 + 2 * abre, 1.4, "#93A19A"); q.restore(); }
    if (f(5) < 1) {
      ret(38, -166, 15, 30, 1, S.parede); ret(36, -169, 19, 5, 1, S.caixilho);
      for (let l = 0; l < 7; l += 1) { const y = -93 - l * 8, me = 102 - l * 4.3, w = (2 * me) / 13; for (let c = 0; c < 13; c += 1) { const x0 = -me + c * w; q.beginPath(); q.moveTo(x0, y - 8.6); q.lineTo(x0 + w, y - 8.6); q.lineTo(x0 + w, y - 3); q.arc(x0 + w / 2, y - 3, w / 2, 0, Math.PI); q.closePath(); q.fillStyle = mistura((c + l) % 2 ? S.telha : "#345265", "#6C8795", Math.max(0, .5 - c * .085)); q.fill(); q.strokeStyle = S.telhaFio; q.lineWidth = .5; q.stroke(); } }
      ret(-75, -153.5, 150, 5, 2, S.telhaFio);
    }
  }

  // alicerce
  for (let l = 0; l < 2; l += 1) for (let c = 0; c < (l ? 11 : 10); c += 1) {
    const w = 18.8, d = l ? w / 2 : 0, a0 = Math.max(-94, -94 + c * w - d), a1 = Math.min(94, -94 + (c + 1) * w - d);
    const [a, y] = cai(1, Math.min(19, l * 10 + c), 20);
    if (a <= 0) continue;
    q.globalAlpha = a; ret(a0 + .4, -8 - l * 8 + y + .4, a1 - a0 - .8, 7.2, 1.2, ["#D9CFB8", "#CBC0A8", "#D2C8B2"][(c + l) % 3], "#8E846C", .6);
  }
  q.globalAlpha = 1;

  // paredes: fileiras de tijolo, com o vão da porta e das janelas
  const dentro = mistura("#37505B", "#F6C667", Math.max(suave(f(4)) * .8, luz)), vidro = mistura("#37505B", "#FFD777", luz);
  const VAOS = [[-32, 32, -78, 0], [-73, -45, -77, -45], [45, 73, -77, -45]];
  if (f(2) > 0) { q.globalAlpha = faixa(f(2), .5, 1); ret(-33, -80, 66, 64, 0, dentro); ret(-74, -78, 30, 34, 0, vidro); ret(44, -78, 30, 34, 0, vidro); q.globalAlpha = 1; }
  const ls = 12, hb = 78 / ls;
  for (let l = 0; l < ls; l += 1) for (let c = -1; c < 13; c += 1) {
    const y0 = -16 - (l + 1) * hb, ym = y0 + hb / 2;
    let a0 = -86 + c * 14.34 + (l % 2 ? 7.17 : 0), a1 = a0 + 14.34;
    a0 = Math.max(a0, -86); a1 = Math.min(a1, 86);
    if (a1 - a0 < 1) continue;
    const [k, dy] = cai(2, l * 13 + c + 1, ls * 13 + 1);
    if (k <= 0) continue;
    let partes = [[a0, a1]];
    for (const [va, vb, ya, yb] of VAOS) if (ym > ya && ym < yb) partes = partes.flatMap(([a, b]) => (b <= va || a >= vb ? [[a, b]] : [[a, va], [vb, b]].filter(([m, n]) => n - m > .8)));
    q.globalAlpha = k;
    partes.forEach(([a, b]) => ret(a + .3, y0 + .3 + dy * .6, b - a - .6, hb - .6, .6, ["#C9744A", "#BF6A41", "#D07F55", "#C46F46"][Math.floor(acaso(l, c + 2) * 4)]));
  }
  q.globalAlpha = 1;
  if (f(2) >= .9) { q.globalAlpha = faixa(f(2), .9, 1); ret(-36, -81, 72, 5, 1, "#8A4A2B"); for (const a of [-76, 42]) { ret(a, -81, 34, 4.4, 1, "#8A4A2B"); ret(a, -45.5, 34, 3.6, 1, "#8A4A2B"); } q.globalAlpha = 1; }

  // a mesa, vista pela porta aberta
  const m = f(4);
  if (m > 0) {
    q.save(); q.beginPath(); q.rect(-32, -78, 64, 62); q.clip();
    const y = -16 + (1 - volta(faixa(m, .25, .8))) * 30;
    q.globalAlpha = faixa(m, .2, .5);
    circ(0, -62, 20 * m, "rgba(255,240,190,.35)");
    q.strokeStyle = "#6B3A22"; q.lineWidth = .9; q.beginPath(); q.moveTo(0, -78); q.lineTo(0, -64); q.stroke();
    forma([[-6, -58], [6, -58], [3, -65], [-3, -65]], "#A64B2A");
    for (const a of [-23, 23]) { ret(a - 4.5, y - 24, 9, 12, 1.4, "#9A5A30"); ret(a - 5, y - 12, 10, 2.4, .8, "#7E4724"); ret(a - 4.4, y - 10, 1.6, 10, 0, "#7E4724"); ret(a + 2.8, y - 10, 1.6, 10, 0, "#7E4724"); }
    ret(-18, y - 19, 36, 3.6, 1.4, "#7E4724"); ret(-13, y - 16, 2.4, 16, 0, "#7E4724"); ret(10.6, y - 16, 2.4, 16, 0, "#7E4724"); ret(-9, y - 19, 18, 5, 0, "#FBF4E4");
    q.beginPath(); q.ellipse(0, y - 20.5, 6, 2.8, 0, 0, TAU); q.fillStyle = "#D08A43"; q.fill();
    q.restore(); q.globalAlpha = 1;
  }

  // as portas entram fechadas e se abrem quando a mesa chega
  const pt = f(3);
  if (pt > 0) {
    const ab = suave(faixa(m, 0, .35)), w = 31.5 * (1 - .72 * ab), dy = (1 - volta(faixa(pt, .05, .6))) * -34;
    q.globalAlpha = faixa(pt, 0, .35);
    for (const s of [-1, 1]) {
      q.save(); q.scale(s, 1);
      const a0 = 32 - w;
      forma([[32, -77.5 + dy], [a0, -77.5 + dy + 5 * ab], [a0, -16 + dy + 5 * ab], [32, -16 + dy]], "#2F5A6B", "#1F4452", .9);
      if (ab < .5) { ret(a0 + 4.5, -71 + dy, w - 9, 22, 1.4, "#3C6C7F", "#1F4452", .5); ret(a0 + 4.5, -44 + dy, w - 9, 22, 1.4, "#3C6C7F", "#1F4452", .5); }
      circ(a0 + 2.6, -46 + dy + 2 * ab, 1.5, OURO);
      q.restore();
    }
    q.globalAlpha = 1;
  }

  // telhado e chaminé
  const te = f(5);
  if (te > 0) {
    const ch = suave(faixa(te, .7, 1));
    if (ch > 0) { q.globalAlpha = ch; ret(38, -166 + 14 * (1 - ch), 15, 30, 1, "#BF6A41", "#8A4A2B", .7); ret(36, -169 + 14 * (1 - ch), 19, 5, 1, "#8A4A2B"); q.globalAlpha = 1; }
    for (let l = 0; l < 7; l += 1) {
      const a = faixa(te, (l / 7) * .65, (l / 7) * .65 + .3);
      if (a <= 0) continue;
      const y = -93 - l * 8 + (1 - volta(a)) * -26, me = 102 - l * 4.3, w = (2 * me) / 13;
      q.globalAlpha = a;
      for (let c = 0; c < 13; c += 1) { const x0 = -me + c * w; q.beginPath(); q.moveTo(x0, y - 8.6); q.lineTo(x0 + w, y - 8.6); q.lineTo(x0 + w, y - 3); q.arc(x0 + w / 2, y - 3, w / 2, 0, Math.PI); q.closePath(); q.fillStyle = (c + l) % 2 ? "#2F5267" : "#386079"; q.fill(); q.strokeStyle = "#213F50"; q.lineWidth = .5; q.stroke(); }
    }
    q.globalAlpha = faixa(te, .75, 1); ret(-75, -153.5, 150, 5, 2, "#213F50"); q.globalAlpha = 1;
  }

  // janelas, luz e a família
  if (f(2) >= 1) for (const a of [-59, 59]) { q.strokeStyle = "#FBF4E4"; q.lineWidth = 2; q.strokeRect(a - 13, -76, 26, 30); q.lineWidth = 1.3; q.beginPath(); q.moveTo(a, -76); q.lineTo(a, -46); q.moveTo(a - 13, -61); q.lineTo(a + 13, -61); q.stroke(); }
  if (luz > 0) {
    forma([[-32, 0], [32, 0], [56, 26], [-56, 26]], `rgba(255,214,120,${.4 * luz})`);
    [[-21, 37, PET], [-3, 34, VINHO], [17, 24, "#C8641F"], [31, 20, "#4F6B3E"], [43, 16, "#2F7594"]].slice(0, cadeira ? 2 : 5).forEach(([a, h, c], i) => {
      const k = volta(faixa(f(6), .2 + i * .12, .5 + i * .12));
      if (k <= 0) return;
      q.save(); q.translate(a, 18); q.scale(k, k); boneco(h, c); q.restore();
    });
    const k = cadeira ? volta(faixa(f(6), .5, .85)) : 0;
    if (k > 0) {
      q.save(); q.translate(27, 18); q.scale(k, k);
      ret(-8, -30, 3, 30, 1, "#8A4A2B"); ret(6, -13, 3, 13, 1, "#8A4A2B"); ret(-8, -15, 17, 3.4, 1, "#BF6A41");
      ret(-8, -30, 3, 15, 1, "#BF6A41"); for (const y of [-28, -23]) ret(-6, y, 10, 2.4, 1, "#BF6A41");
      circ(.5, -18, 2.6, OURO); q.restore();
    }
  }
}

// sobe a parte nova em pouco mais de dois segundos; quem pediu menos movimento já a vê pronta
export function construir(tela, feitas, nova, vale = () => true, opcoes = () => ({})) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return desenharCasa(tela, { feitas, nova, x: 1, ...opcoes() });
  const comeco = performance.now();
  const quadro = (agora) => {
    if (!vale()) return;
    const x = limite((agora - comeco) / 2400);
    desenharCasa(tela, { feitas, nova, x, ...opcoes() });
    if (x < 1) requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
