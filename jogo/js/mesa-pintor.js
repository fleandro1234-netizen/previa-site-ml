// Pinta num pano (canvas) o tabuleiro de arte que está na página, peça por peça: a arte aprovada, o sinal do ano, os anéis
// das casas andadas, os números, as fichas e o que a regra do ano põe em cima (muros, cadeados, pratos).
// É o mesmo desenho do tabuleiro de sempre, lido da página: a mesa em 3D não redesenha nada nem decide regra.
const figuras = new Map();
// carrega uma figura do app uma vez só; quem pede de novo recebe a mesma
export function figura(u) {
  if (!figuras.has(u)) {
    const f = { img: null, vem: null };
    f.vem = new Promise((ok, erro) => { const i = new Image(); i.onload = () => { f.img = i; ok(i); }; i.onerror = () => erro(new Error(`não carregou ${u}`)); i.src = u; });
    figuras.set(u, f);
  }
  return figuras.get(u).vem;
}
const pronta = (u) => figuras.get(u)?.img ?? null;
const num = (el, nome, padrao = 0) => { const v = el.getAttribute(nome); return v === null ? padrao : Number.parseFloat(v); };

function transformar(c, texto) {
  for (const [, nome, dentro] of texto.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = dentro.split(/[\s,]+/).filter(Boolean).map(Number);
    if (nome === "translate") c.translate(n[0], n[1] ?? 0);
    else if (nome === "scale") c.scale(n[0], n[1] ?? n[0]);
    else if (nome === "rotate") { c.translate(n[1] ?? 0, n[2] ?? 0); c.rotate((n[0] * Math.PI) / 180); c.translate(-(n[1] ?? 0), -(n[2] ?? 0)); }
    else if (nome === "matrix") c.transform(...n);
  }
}
function contorno(el) {
  const p = new Path2D();
  switch (el.localName) {
    case "rect": {
      const [x, y, l, a, r] = [num(el, "x"), num(el, "y"), num(el, "width"), num(el, "height"), num(el, "rx")];
      if (r > 0 && p.roundRect) p.roundRect(x, y, l, a, Math.min(r, l / 2, a / 2)); else p.rect(x, y, l, a);
      return p;
    }
    case "circle": p.arc(num(el, "cx"), num(el, "cy"), num(el, "r"), 0, Math.PI * 2); return p;
    case "ellipse": p.ellipse(num(el, "cx"), num(el, "cy"), num(el, "rx"), num(el, "ry"), 0, 0, Math.PI * 2); return p;
    case "line": p.moveTo(num(el, "x1"), num(el, "y1")); p.lineTo(num(el, "x2"), num(el, "y2")); return p;
    case "polygon": case "polyline": {
      const n = (el.getAttribute("points") ?? "").split(/[\s,]+/).filter(Boolean).map(Number);
      for (let i = 0; i + 1 < n.length; i += 2) { if (i) p.lineTo(n[i], n[i + 1]); else p.moveTo(n[i], n[i + 1]); }
      if (el.localName === "polygon") p.closePath();
      return p;
    }
    case "path": return new Path2D(el.getAttribute("d") ?? "");
    default: return null;
  }
}
function recortar(c, raiz, valor) {
  const id = /#([^"')]+)/.exec(valor)?.[1];
  const molde = id ? raiz.querySelector(`#${CSS.escape(id)}`) : null;
  if (!molde) return;
  const p = new Path2D();
  for (const f of molde.children) { const q = contorno(f); if (q) p.addPath(q); }
  c.clip(p);
}
const cor = (v) => (v && v !== "none" && !v.startsWith("url(") ? v : null);

function pintar(c, el, raiz, faltam) {
  const nome = el.localName;
  if (nome === "defs" || nome === "clipPath" || nome === "title" || nome === "desc" || nome === "use") return;   // "use" é só o peão: na mesa ele é a miniatura
  if (el.classList.contains("peao-arte")) return;
  const estilo = getComputedStyle(el);
  if (estilo.display === "none" || estilo.visibility === "hidden") return;
  const forca = Number.parseFloat(estilo.opacity);
  if (!(forca > 0)) return;
  c.save();
  c.globalAlpha *= forca;
  const giro = el.getAttribute("transform");
  if (giro) transformar(c, giro);
  const molde = el.getAttribute("clip-path");
  if (molde) recortar(c, raiz, molde);
  if (nome === "g") { for (const f of el.children) pintar(c, f, raiz, faltam); }
  else if (nome === "image") {
    const u = el.getAttribute("href"), img = pronta(u);
    if (img) { c.drawImage(img, num(el, "x"), num(el, "y"), num(el, "width"), num(el, "height")); faltam.feitas += 1; } else faltam.add(u);
  } else if (nome === "text") {
    const tinta = cor(estilo.fill);
    if (tinta) {
      c.font = `${estilo.fontStyle} ${estilo.fontWeight} ${Number.parseFloat(estilo.fontSize)}px ${estilo.fontFamily}`;
      c.textAlign = { middle: "center", end: "right" }[estilo.textAnchor] ?? "left";
      c.fillStyle = tinta;
      c.fillText(el.textContent, num(el, "x"), num(el, "y")); faltam.feitas += 1;
    }
  } else {
    const p = contorno(el);
    const [tinta, fio, grosso] = [cor(estilo.fill), cor(estilo.stroke), Number.parseFloat(estilo.strokeWidth)];
    const base = c.globalAlpha;
    if (p && tinta) { c.globalAlpha = base * (Number.parseFloat(estilo.fillOpacity) || 0); c.fillStyle = tinta; c.fill(p, estilo.fillRule === "evenodd" ? "evenodd" : "nonzero"); faltam.feitas += 1; }
    if (p && fio && grosso > 0) {
      c.globalAlpha = base * (Number.parseFloat(estilo.strokeOpacity) || 0);
      c.strokeStyle = fio; c.lineWidth = grosso; c.lineCap = estilo.strokeLinecap; c.lineJoin = estilo.strokeLinejoin;
      c.setLineDash(estilo.strokeDasharray === "none" ? [] : estilo.strokeDasharray.split(/[\s,]+/).map(Number.parseFloat).filter((v) => v >= 0));
      c.stroke(p); faltam.feitas += 1;
    }
  }
  c.restore();
}

// Pinta o desenho inteiro no contexto `c`, que já está na medida do tabuleiro. Devolve as figuras que ainda não tinham chegado,
// e em `feitas` quantas pinceladas deu (figura, letra, cheio e traço), para o teste saber que o pano tem o tabuleiro.
export function pintarArte(c, arte) {
  const faltam = new Set(); faltam.feitas = 0;
  for (const f of arte.children) pintar(c, f, arte, faltam);
  return Object.assign([...faltam], { feitas: faltam.feitas });
}
