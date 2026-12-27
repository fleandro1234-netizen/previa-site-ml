// O código de seis letras em forma de quadrado, para a câmera do outro celular ler. Feito aqui dentro, sem biblioteca e sem
// mandar nada para fora. Segue a norma ISO/IEC 18004: modo de bytes, correção M (15%), versões 1 a 10 (até 213 letras).
const CORRECAO = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // palavras de correção em cada bloco, por versão
const BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const bit = (x, i) => ((x >>> i) & 1) !== 0;
function modulosDeDados(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const cabem = (v) => Math.floor(modulosDeDados(v) / 8) - CORRECAO[v] * BLOCOS[v];

// ------------------------------------------------- correção de erros (Reed e Solomon) --
function vezes(x, y) { let z = 0; for (let i = 7; i >= 0; i -= 1) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
function divisor(grau) {
  const r = Array(grau).fill(0); r[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i += 1) {
    for (let k = 0; k < grau; k += 1) { r[k] = vezes(r[k], raiz); if (k + 1 < grau) r[k] ^= r[k + 1]; }
    raiz = vezes(raiz, 2);
  }
  return r;
}
function resto(dados, div) {
  const r = div.map(() => 0);
  for (const b of dados) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= vezes(c, f); }); }
  return r;
}
function comCorrecao(dados, v) {
  const n = BLOCOS[v], ec = CORRECAO[v], total = Math.floor(modulosDeDados(v) / 8);
  const curtos = n - (total % n), tam = Math.floor(total / n), div = divisor(ec);
  const blocos = [];
  for (let i = 0, k = 0; i < n; i += 1) {
    const d = dados.slice(k, k + tam - ec + (i < curtos ? 0 : 1));
    k += d.length;
    blocos.push({ d, e: resto(d, div) });
  }
  const r = [];
  for (let i = 0; i <= tam - ec; i += 1) for (const b of blocos) if (i < b.d.length) r.push(b.d[i]);
  for (let i = 0; i < ec; i += 1) for (const b of blocos) r.push(b.e[i]);
  return r;
}

// --------------------------------------------------------------- o desenho --
const MASCARAS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
export function quadrado(texto) {
  const bytes = [...new TextEncoder().encode(texto)];
  const v = CORRECAO.findIndex((_, i) => i > 0 && 4 + (i < 10 ? 8 : 16) + bytes.length * 8 <= cabem(i) * 8);
  if (v < 1) throw new Error("texto comprido demais para o quadrado");
  const bits = [];
  const poe = (x, n) => { for (let i = n - 1; i >= 0; i -= 1) bits.push(bit(x, i)); };
  poe(4, 4); poe(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) poe(b, 8);
  const teto = cabem(v) * 8;
  poe(0, Math.min(4, teto - bits.length)); poe(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xEC; bits.length < teto; p ^= 0xEC ^ 0x11) poe(p, 8);
  const dados = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | (b ? 1 : 0), 0));

  const lado = v * 4 + 17;
  const m = Array.from({ length: lado }, () => Array(lado).fill(false));
  const fixo = Array.from({ length: lado }, () => Array(lado).fill(false));
  const crava = (x, y, escuro) => { m[y][x] = escuro; fixo[y][x] = true; };
  for (let i = 0; i < lado; i += 1) { crava(6, i, i % 2 === 0); crava(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [lado - 4, 3], [3, lado - 4]]) {
    for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < lado && y >= 0 && y < lado) crava(x, y, d !== 2 && d !== 4);
    }
  }
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2, passo = Math.ceil((lado - 13) / (n * 2 - 2)) * 2;
    const em = [6]; for (let p = lado - 7; em.length < n; p -= passo) em.splice(1, 0, p);
    em.forEach((cx, i) => em.forEach((cy, k) => {
      if ((i === 0 && k === 0) || (i === 0 && k === n - 1) || (i === n - 1 && k === 0)) return;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) crava(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  const formato = (mascara) => {                  // correção M vale 00 na norma
    let r = mascara; for (let i = 0; i < 10; i += 1) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((mascara << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i += 1) crava(8, i, bit(b, i));
    crava(8, 7, bit(b, 6)); crava(8, 8, bit(b, 7)); crava(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i += 1) crava(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i += 1) crava(lado - 1 - i, 8, bit(b, i));
    for (let i = 8; i < 15; i += 1) crava(8, lado - 15 + i, bit(b, i));
    crava(8, lado - 8, true);
  };
  formato(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i += 1) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i += 1) { const x = lado - 11 + (i % 3), y = Math.floor(i / 3); crava(x, y, bit(b, i)); crava(y, x, bit(b, i)); }
  }
  const palavras = comCorrecao(dados, v);
  let i = 0;
  for (let dir = lado - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let k = 0; k < lado; k += 1) for (let c = 0; c < 2; c += 1) {
      const x = dir - c, y = ((dir + 1) & 2) === 0 ? lado - 1 - k : k;
      if (!fixo[y][x] && i < palavras.length * 8) { m[y][x] = bit(palavras[i >>> 3], 7 - (i & 7)); i += 1; }
    }
  }
  const mascarar = (n) => { for (let y = 0; y < lado; y += 1) for (let x = 0; x < lado; x += 1) if (!fixo[y][x] && MASCARAS[n](x, y) === 0) m[y][x] = !m[y][x]; };
  let melhor = 0, menor = Infinity;
  for (let n = 0; n < 8; n += 1) { mascarar(n); formato(n); const nota = defeitos(m, lado); if (nota < menor) { menor = nota; melhor = n; } mascarar(n); }
  mascarar(melhor); formato(melhor);
  return m;
}
// quanto menos riscos compridos, blocos e falsos cantos, mais fácil a câmera ler
function defeitos(m, lado) {
  let nota = 0, escuros = 0;
  for (const deitado of [true, false]) for (let a = 0; a < lado; a += 1) {
    let linha = "";
    for (let b = 0; b < lado; b += 1) linha += (deitado ? m[a][b] : m[b][a]) ? "1" : "0";
    for (const s of linha.match(/1{5,}|0{5,}/g) ?? []) nota += s.length - 2;
    for (const falso of ["10111010000", "00001011101"]) for (let p = linha.indexOf(falso); p >= 0; p = linha.indexOf(falso, p + 1)) nota += 40;
    if (deitado) escuros += linha.replaceAll("0", "").length;
  }
  for (let y = 1; y < lado; y += 1) for (let x = 1; x < lado; x += 1) if (m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) nota += 3;
  return nota + Math.floor(Math.abs((escuros * 20) / (lado * lado) - 10)) * 10;
}
// a margem clara de quatro módulos faz parte: sem ela a câmera não acha os cantos
export function desenhoDoCodigo(texto, rotulo) {
  const m = quadrado(texto), l = m.length + 8;
  const d = m.map((linha, y) => linha.map((x, i) => (x ? `M${i + 4} ${y + 4}h1v1h-1z` : "")).join("")).join("");
  return `<svg class="quadrado" viewBox="0 0 ${l} ${l}" role="img" aria-label="${rotulo}" shape-rendering="crispEdges"><path fill="#FFFFFF" d="M0 0h${l}v${l}H0z"/><path fill="#16323D" d="${d}"/></svg>`;
}
