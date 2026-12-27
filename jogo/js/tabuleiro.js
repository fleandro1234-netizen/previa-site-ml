// Os seis tabuleiros. O primeiro é o do Três Dobras, em HTML, como está na caixa. Do segundo ao sexto, a arte aprovada em
// 20/12/2026 vira o fundo, e por cima vão só o que se mexe: o anel de cada casa andada, as fichas, o sinal do ano e o peão.
import { TRILHAS, CASAS } from "../motor.mjs";
import { GEO } from "./geometria.js";
import { C, naipe, nomeNaipe, legenda, icone, medalha, letreiro, filete, pontos, quantas } from "./pecas.js";

export const tipoDe = (t, casa) => (casa > CASAS ? "ALTAR" : TRILHAS[t][casa - 1]);
const situacao = (n, casa) => (n === casa ? "aqui" : n > 1 && n < casa ? "andada" : "");
const lugarDe = (t, casa) => (casa > CASAS ? "O peão está no Altar." : `O peão está na casa ${casa}, ${nomeNaipe(tipoDe(t, casa), t)}.`);

// ------------------------------------------------------------ temporada 1 ---
// As 30 casas na ordem do tabuleiro impresso, sempre no sentido do relógio a partir do INÍCIO (embaixo, à esquerda).
// Celular em pé: 7 por 10, o tabuleiro em pé aprovado em 20/12. Celular deitado: 10 por 7, o tabuleiro da caixa.
function emPe(casa) {
  if (casa <= 10) return [1, 11 - casa];
  if (casa <= 16) return [casa - 9, 1];
  if (casa <= 25) return [7, casa - 15];
  return [32 - casa, 10];
}
function deitado(casa) {
  if (casa === 1) return [1, 7];
  if (casa <= 6) return [1, 8 - casa];
  if (casa <= 16) return [casa - 6, 1];
  if (casa <= 21) return [10, casa - 15];
  return [32 - casa, 7];
}
const n2 = (v) => Math.round(v * 100) / 100;
const PEAO = '<svg class="peao"><use href="#peao"/></svg>';
const andado = (casa) => ((Math.min(casa, CASAS) - 1) / (CASAS - 1)) * 240;
const tranca = (casa) => `<use href="#tranca" width="240" height="28" opacity=".3"/><svg width="${n2(andado(casa))}" height="28" viewBox="0 0 ${n2(Math.max(1, andado(casa)))} 28" preserveAspectRatio="none"><use href="#tranca" width="240" height="28"/></svg>`;

function daCaixa(casa, fichas) {
  const casas = TRILHAS[1].map((tipo, i) => {
    const n = i + 1;
    const [c, l] = emPe(n);
    const [dc, dl] = deitado(n);
    return `<span class="casa n-${tipo} c${c} l${l} dc${dc} dl${dl} ${situacao(n, casa)}" data-casa="${n}">${tipo === "INICIO" ? "" : `<b>${n}</b>`}${icone(naipe(tipo, 1).icone, "")}<small>${nomeNaipe(tipo, 1)}</small>${n === casa ? PEAO : ""}</span>`;
  }).join("");
  const nomes = C(1).naipes.map((n) => n.id);
  // a trança se completa com a caminhada: o desenho inteiro fica claro por baixo, e a parte andada, cheia por cima
  return `<div class="volta">
      <div class="casas" aria-hidden="true">${casas}</div>
      <div class="miolo">
        <div class="lado-altar" aria-hidden="true">
          ${letreiro("MARCA")}
          ${filete()}
          <span class="sobretitulo">um jogo para casais</span>
          <svg class="tranca" viewBox="0 0 240 28" preserveAspectRatio="none">${tranca(casa)}</svg>
          <div class="medalhao">${icone("ALTAR")}${letreiro("ALTAR")}<span>a terceira dobra</span>${casa > CASAS ? PEAO : ""}</div>
        </div>
        <button type="button" class="faixa-canteiros" data-a="caderneta" aria-label="${rotuloDasFichas(1, fichas)}">
          ${nomes.map((n) => `<span class="n-${n}" data-naipe="${n}">${medalha(n, 1)}<span class="nome"><small>${nomeNaipe(n, 1)}</small><em>${legenda(n, 1)}</em></span>${pontos(fichas[n])}</span>`).join("")}
        </button>
      </div>
    </div>`;
}
const rotuloDasFichas = (t, fichas) => `Ver o ${C(t).mapa.titulo}. ${C(t).naipes.map((n) => `${n.nome}: ${quantas(fichas[n.id], t)}`).join(", ")}`;

// ------------------------------------------------------- temporadas 2 a 6 ---
const PALIDO = { 2: .12, 3: 0, 4: .2, 5: 0, 6: 0 };   // o sinal do ano aparece de leve antes de se completar
const suave = (x) => x * x * (3 - 2 * x);
const progresso = (casa) => Math.min(1, ((casa - 1) / CASAS) * 1.02);

// o anel dourado tem a forma da casa daquele ano: sol, chapa, tijolo, pedra ou folha
function anel(G, i) {
  const [x, y] = G.p[i];
  const r = G.r + 1.1;
  if (G.forma === "tijolo") return `<rect x="${n2(x - r)}" y="${n2(y - r)}" width="${n2(2 * r)}" height="${n2(2 * r)}" rx="3"`;
  if (G.forma === "chapa") {
    const k = r / Math.cos(Math.PI / 8);
    return `<polygon points="${Array.from({ length: 8 }, (_, e) => `${n2(x + k * Math.cos(Math.PI / 8 + (e * Math.PI) / 4))},${n2(y + k * Math.sin(Math.PI / 8 + (e * Math.PI) / 4))}`).join(" ")}"`;
  }
  if (G.forma === "folha") {
    const g = i > 2 ? Math.atan2(y - 187, x - 128) : i === 1 ? Math.PI : 0;
    const em = (a) => `${n2(x + r * Math.cos(a))} ${n2(y + r * Math.sin(a))}`;
    return `<path d="M${em(g + Math.PI / 4)} A${n2(r)} ${n2(r)} 0 1 1 ${em(g - Math.PI / 4)} L${n2(x + r * Math.SQRT2 * Math.cos(g))} ${n2(y + r * Math.SQRT2 * Math.sin(g))} Z"`;
  }
  return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}"`;
}
export const ondeFica = (G, casa) => (casa > CASAS ? G.al : G.p[casa - 1]);
// o peão pequeno, apoiado na borda de baixo da casa, para o número ficar à vista
const ALTURA_PEAO = 20;
// o peão cresce e amassa a partir do pé, que fica no chão da casa
export const noLugar = ([x, y], { pulo = 0, sx = 1, sy = 1 } = {}) => `translate(${n2(x)} ${n2(y + 13 - pulo)}) scale(${n2(sx)} ${n2(sy)}) translate(${n2(-ALTURA_PEAO * .6)} ${-ALTURA_PEAO})`;

// O sinal do ano: o sol desce, a espada desce, a mesa se põe da esquerda para a direita, a luz e as mudas surgem.
function corte(G, casa) {
  const k = progresso(casa);
  const [x, y, l, a] = G.caixa;
  if (G.modo === "direita") return { x, y, width: l * k, height: a };
  if (G.modo === "desce") return { x, y, width: l, height: a * k };
  return { x: 0, y: 0, width: 256, height: 400 };
}
const surge = (G, casa) => (G.modo === "surge" ? n2(suave(progresso(casa))) : 1);

// na partida, o tabuleiro começa logo abaixo do título (a capa já o mostrou), e as casas ganham o espaço.
// `topo`: onde o recorte começa na arte de 400 de altura; `fio`: a cor da moldura aprovada.
const QUADRO = { 2: { topo: 92, fio: "#F0BC57" }, 3: { topo: 93, fio: "#DDE5E8" }, 4: { topo: 88, fio: "#F0C9A2" }, 5: { topo: 87, fio: "#8FB3C6" }, 6: { topo: 58, fio: "#C3DB8E" } };
const PE = 4.200;
// o sinal do ano, inteiro em cada passo: a espada desce por trás do Altar, os pratos se enchem um a um
const descida = (casa) => `translate(0 ${n2(-(1 - suave(progresso(casa))) * 88)})`;
const PRATOS = [46, 76.8, 111, 145, 179.2, 211];
const larguraDosPratos = (casa) => n2(PRATOS[Math.floor(progresso(casa) * 5 + .001)] - PRATOS[0]);
function sinal(t, casa) {
  const img = (x = "") => `<image class="sinal" href="img/tabuleiros/s${t}.webp" width="256" height="400" ${x}/>`;
  if (t === 3) {
    const [x, y] = GEO[3].al, r = 32;
    return `<defs><clipPath id="corte${t}-${casa}"><path d="M60 ${y}H${x - r}A${r} ${r} 0 0 0 ${x + r} ${y}H196V372H60Z"/></clipPath></defs><g clip-path="url(#corte${t}-${casa})"><g class="espada" transform="${descida(casa)}">${img()}</g></g>`;
  }
  if (t === 4) {
    return `<defs><clipPath id="corte${t}-${casa}"><rect x="${PRATOS[0]}" y="249" width="${larguraDosPratos(casa)}" height="20"/></clipPath></defs><rect x="41.200" y="246.800" width="173.600" height="24.400" rx="4.600" fill="#CFA982" stroke="#7E4F35" stroke-width=".800"/><rect x="43.400" y="249" width="169.200" height="20" rx="2.800" fill="#F6EEDF" stroke="#C97A5E" stroke-width=".400"/>${img(`opacity="${PALIDO[4]}"`)}${img(`clip-path="url(#corte${t}-${casa})"`)}`;
  }
  if (t === 2) { const c = corte(GEO[2], casa); return `<defs><clipPath id="corte${t}-${casa}"><rect x="${c.x}" y="${c.y}" width="${n2(c.width)}" height="${n2(c.height)}"/></clipPath></defs>${img(`opacity="${PALIDO[2]}"`)}${img(`clip-path="url(#corte${t}-${casa})"`)}`; }
  return img(`opacity="${surge(GEO[t], casa)}"`);
}
const numeros = (t, ids) => GEO[t].p.map(([x, y], i) => { if (!i) return ""; const q = ids.indexOf(TRILHAS[t][i]), cy = n2(y - GEO[t].r * .52); return `<circle cx="${n2(x)}" cy="${cy}" r="4.700" fill="${q < 0 ? "#1F4452" : GEO[t].sem[q]}"/><text x="${n2(x)}" y="${n2(cy + 2.350)}" text-anchor="middle" font-family="Lato" font-weight="700" font-size="6.600" fill="#fff">${i + 1}</text>`; }).join("");

function daArte(t, casa, fichas, extra) {
  const G = GEO[t], Q = QUADRO[t], alt = 400 - Q.topo;
  const ids = C(t).naipes.map((n) => n.id);
  const postas = G.furos.map(([x, y, k], i) => ({ x, y, k, i: i % 5 })).filter(({ k, i }) => i < Math.min(5, fichas[ids[k]])).map(({ x, y, k, i }) => `<circle class="ficha" data-peca="ficha-${ids[k]}-${i}" cx="${n2(x)}" cy="${n2(y)}" r="2.6" fill="${G.sem[k]}"/>`).join("");
  const moldura = `x="${PE}" y="${n2(Q.topo + 1)}" width="${n2(256 - 2 * PE)}" height="${n2(alt - 1 - PE)}" rx="7"`;
  return `<div class="moldura-arte">
    <svg class="arte" viewBox="${n2(PE - 1)} ${Q.topo} ${n2(258 - 2 * PE)} ${n2(alt - PE + 1)}" aria-hidden="true" focusable="false">
      <defs><clipPath id="quadro${t}-${casa}"><rect ${moldura}/></clipPath></defs>
      <g clip-path="url(#quadro${t}-${casa})"><image href="img/tabuleiros/t${t}.webp" width="256" height="400"/>
      ${sinal(t, casa)}</g>
      <rect ${moldura} fill="none" stroke="${Q.fio}" stroke-width="1"/>
      <g class="aneis">${G.p.map((_, i) => (i ? `${anel(G, i)} class="anel ${situacao(i + 1, casa)}" data-casa="${i + 1}"/>` : "")).join("")}</g>
      <g class="numeros">${numeros(t, ids)}</g>
      <g>${postas}</g>
      <g class="do-ano">${extra}</g>
      <g class="peao-arte" transform="${noLugar(ondeFica(G, casa))}"><use href="#peao" width="${n2(ALTURA_PEAO * 1.2)}" height="${ALTURA_PEAO}"/></g>
    </svg>
    <button type="button" class="toque-mapa" data-a="caderneta" aria-label="${rotuloDasFichas(t, fichas)}"></button>
  </div>`;
}

// A arte abre já na tela da temporada, num ponto que não se vê: quando o tabuleiro entra, ela está pronta. As mesmas imagens e
// na mesma ordem do tabuleiro, porque é por aí que a tela seguinte as reconhece.
export const arteDeReserva = (t) => (t === 1 ? "" : `<svg class="reserva" viewBox="0 0 256 400" aria-hidden="true" focusable="false">${[`t${t}`, ...(PALIDO[t] ? [`s${t}`] : []), `s${t}`].map((nome) => `<image href="img/tabuleiros/${nome}.webp" width="256" height="400"/>`).join("")}</svg>`);

// `extra`: o que a regra do ano põe em cima do tabuleiro (muros, cadeados, pratos da Mesa)
export function tabuleiro(t, { casa, fichas, extra = "" }) {
  return `<div class="tabuleiro ${t > 1 ? "da-arte" : ""}" data-t="${t}" data-peao="${casa}">
    <p class="so-leitor">Tabuleiro de 30 casas. ${lugarDe(t, casa)}</p>
    ${t === 1 ? daCaixa(casa, fichas) : daArte(t, casa, fichas, extra)}
  </div>`;
}

// --------------------------------------------------- o que a regra põe ali --
// T2: os muros em pé, na frente do Altar; os que caíram deitam em fileira, logo abaixo
// muro de tijolo, do tamanho do que ele representa, erguido entre o Altar e as fichas. Até cinco em pé, um ao lado do outro.
export function murosNoTabuleiro(nomes) {
  const q = Math.min(5, nomes.length), larg = Math.min(64, 226 / q - 2), porLinha = 5;
  return nomes.slice(0, 10).map((nome, i) => {
    const linha = Math.floor(i / porLinha), nesta = Math.min(porLinha, nomes.length - linha * porLinha), duas = nomes.length > porLinha;
    const x = 128 + ((i % porLinha) - (nesta - 1) / 2) * (larg + 2) - larg / 2, h = duas ? 12.500 : 22, y = duas ? 282 + linha * 13.200 : 283.500, f = duas ? 3 : 4, a = h / f, b = larg / Math.max(3, Math.round(larg / 13));
    const tijolos = Array.from({ length: f }, (_, l) => Array.from({ length: Math.round(larg / b) + 1 }, (_, c) => { const x0 = Math.max(x, x + (c - (l % 2) / 2) * b), x1 = Math.min(x + larg, x + (c + 1 - (l % 2) / 2) * b); return x1 - x0 < .800 ? "" : `<path d="M${n2(x0 + .250)} ${n2(y + l * a + .250)}H${n2(x1 - .250)}V${n2(y + (l + 1) * a - .250)}H${n2(x0 + .250)}Z" fill="${["#8C6A4E", "#7D5C43", "#977556"][(l * 3 + c * 2 + i) % 3]}"/>`; }).join("")).join("");
    const letra = Math.min(6.600, (larg - 5) / (nome.length * .720)), ph = letra + 3;
    return `<g class="muro-arte" data-peca="muro-${nome}"><path d="M${n2(x)} ${y}h${n2(larg)}v${h}h${n2(-larg)}z" fill="#3E2C20"/>${tijolos}<path d="M${n2(x - 1)} ${n2(y - 2)}h${n2(larg + 2)}v2.600h${n2(-larg - 2)}z" fill="#C9AE8A"/><rect x="${n2(x + 2)}" y="${n2(y + h / 2 - ph / 2)}" width="${n2(larg - 4)}" height="${n2(ph)}" rx="1.200" fill="#F3ECDD"/><text x="${n2(x + larg / 2)}" y="${n2(y + h / 2 + letra * .360)}" text-anchor="middle" font-family="Lato" font-weight="700" font-size="${n2(letra)}" fill="#3E2C20">${nome}</text></g>`;
  }).join("");
}
// T3: peça com Ladrão ganha cadeado, em cima do desenho e nunca do nome; peça vestida, o contorno dourado
export function pecasNoTabuleiro(situacoes) {
  return situacoes.map(({ trancada, vestida }, i) => {
    const x = 57 + i * 35.7;
    if (trancada) return `<g class="cadeado" data-peca="cadeado-${i}"><rect x="${n2(x - 16.6)}" y="143" width="33.2" height="26.400" rx="3.4" class="veu"/><path d="M${n2(x - 4.4)} 156 v-4.2 a4.400 4.400 0 0 1 8.800 0 v4.2" class="arco-cadeado"/><rect x="${n2(x - 6.6)}" y="155.600" width="13.200" height="10.400" rx="1.800" class="corpo-cadeado"/></g>`;
    return vestida ? `<rect x="${n2(x - 16.6)}" y="143" width="33.2" height="43" rx="3.4" class="peca-vestida" data-peca="vestida-${i}"/>` : "";
  }).join("");
}
// T4: três pontos embaixo de cada prato, um por ficha posta; prato cheio ganha o anel
export function pratosNoTabuleiro(mesa) {
  return mesa.map((l, i) => {
    const x = 60 + i * 34.1;
    const cheio = l.postos.every(Boolean);
    return `${cheio ? `<circle cx="${n2(x)}" cy="259" r="10.4" class="prato-cheio" data-peca="prato-${i}"/>` : ""}${l.postos.map((p, k) => `<circle cx="${n2(x + (k - 1) * 6.4)}" cy="279.600" r="2.200" class="posto"/>${p ? `<circle cx="${n2(x + (k - 1) * 6.4)}" cy="279.600" r="2.200" class="posto cheio" data-peca="posto-${i}-${k}"/>` : ""}`).join("")}`;
  }).join("");
}

// ------------------------------------------------ o que acompanha o peão ---
export function acenderAte(raiz, casa) {
  raiz.querySelectorAll("[data-casa]").forEach((el) => {
    const n = Number(el.dataset.casa);
    el.classList.toggle("andada", n > 1 && n < casa);
    el.classList.toggle("aqui", n === casa);
  });
}
// a trança do primeiro ano e o sinal dos outros. `casa` pode ser quebrada: no meio do pulo, o sinal também está no meio
export function sinalAte(raiz, t, casa) {
  if (t === 1) {
    const s = raiz.querySelector(".tabuleiro .tranca svg");
    const l = n2(andado(casa));
    s?.setAttribute("width", l);
    s?.setAttribute("viewBox", `0 0 ${Math.max(1, l)} 28`);
    return;
  }
  if (t === 3) return raiz.querySelector(".espada")?.setAttribute("transform", descida(casa));
  if (t > 4) return raiz.querySelector(".sinal")?.setAttribute("opacity", surge(GEO[t], casa));
  const r = raiz.querySelector(`[id^="corte${t}-"] rect`);
  if (t === 2) r?.setAttribute("height", n2(corte(GEO[2], casa).height));
  else r?.setAttribute("width", larguraDosPratos(casa));
}
