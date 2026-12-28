// Os seis tabuleiros, com as figuras realistas aprovadas (27/12/2026). O primeiro é montado em HTML, para caber em pé e deitado.
// Do segundo ao sexto, a arte vira o fundo, e por cima vão só o que se mexe: o anel de cada casa andada, as fichas, o peão e o sinal da temporada, que avança a cada semente.
import { TRILHAS, CASAS, ABRE_ENVELOPE } from "../motor.mjs";
import { GEO } from "./geometria.js";
import { CONTORNO } from "./contornos.js";
import { C, nomeNaipe, legenda, fotoDaCasa, medalha, pontos, quantas } from "./pecas.js";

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
// O sinal de cada tabuleiro avança com o que a TEMPORADA já encheu, somando as noites: ele não volta para trás e só fica inteiro
// quando os cinco canteiros estão cheios, que é o que abre a temporada seguinte. Vai de 0 a 25; na 3, que enche com quatro
// rebites em cada peça, cada rebite vale um pouco mais.
export const TODAS = 25;
export const postasDe = (t, encheu) => C(t).naipes.reduce((n, { id }) => n + Math.min(ABRE_ENVELOPE[t], Number(encheu?.[id]) || 0), 0) * 5 / ABRE_ENVELOPE[t];
const progresso = (n) => Math.max(0, Math.min(1, n / TODAS));
// temporada 1: a corda de três dobras do fundo se acende da esquerda para a direita, um pedaço por semente
// começa e termina no vão entre as duas colunas de casas, que é onde a corda se vê; com as 25, ela acende inteira
const larguraDaCorda = (n) => (n <= 0 ? 0 : n >= TODAS ? 760 : n2(100 + progresso(n) * 500));
const corda = (n) => `<svg class="corda" viewBox="0 0 760 1120" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="ponta1-${n}"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="corte1-${n}" maskUnits="userSpaceOnUse" x="0" y="0" width="760" height="1120"><rect width="${larguraDaCorda(n)}" height="1120" fill="#fff"/><rect class="ponta" x="${larguraDaCorda(n)}" width="${n > 0 ? PONTA : 0}" height="1120" fill="url(#ponta1-${n})"/></mask></defs><image class="sinal" href="img/tabuleiros/t1-corda.webp" width="760" height="1120" mask="url(#corte1-${n})"/></svg>`;
const PONTA = 70;   // a luz não acaba num corte: ela se desfaz na ponta

function daCaixa(casa, fichas, posto) {
  const casas = TRILHAS[1].map((tipo, i) => {
    const n = i + 1;
    const [c, l] = emPe(n);
    const [dc, dl] = deitado(n);
    return `<span class="casa n-${tipo} c${c} l${l} dc${dc} dl${dl} ${situacao(n, casa)}" data-casa="${n}">${fotoDaCasa(tipo, 1)}${tipo === "INICIO" ? `<small>${nomeNaipe(tipo, 1)}</small>` : `<b>${n}</b>`}${n === casa ? PEAO : ""}</span>`;
  }).join("");
  const nomes = C(1).naipes.map((n) => n.id);
  return `<div class="fundo-corda" aria-hidden="true">${corda(posto)}</div><div class="volta">
      <div class="casas" aria-hidden="true">${casas}</div>
      <div class="miolo">
        <div class="lado-altar" aria-hidden="true">
          <img class="titulo-t1" src="img/tabuleiros/t1-titulo.webp" width="792" height="325" alt="">
          <div class="medalhao">${fotoDaCasa("ALTAR", 1)}<small>ALTAR</small>${casa > CASAS ? PEAO : ""}</div>
        </div>
        <button type="button" class="faixa-canteiros" data-a="caderneta" aria-label="${rotuloDasFichas(1, fichas)}">
          ${nomes.map((n) => `<span class="n-${n}" data-naipe="${n}">${medalha(n, 1)}<span class="nome"><small>${nomeNaipe(n, 1)}</small><em>${legenda(n, 1)}</em></span>${pontos(fichas[n])}</span>`).join("")}
        </button>
      </div>
    </div>`;
}
const rotuloDasFichas = (t, fichas) => `Ver o ${C(t).mapa.titulo}. ${C(t).naipes.map((n) => `${n.nome}: ${quantas(fichas[n.id], t)}`).join(", ")}`;

// ------------------------------------------------------- temporadas 2 a 6 ---
// o anel dourado segue o contorno da própria figura da casa
function anel(t, i) {
  const G = GEO[t], [x, y] = G.p[i], c = CONTORNO[t][TRILHAS[t][i]], k = G.lado * 1.045;
  return `<path d="M${Array.from({ length: c.length / 2 }, (_, e) => `${n2(x + c[2 * e] * k)} ${n2(y + c[2 * e + 1] * k)}`).join("L")}Z"`;
}
export const ondeFica = (G, casa) => (casa > CASAS ? G.al : G.p[casa - 1]);
// o peão pequeno, apoiado na borda de baixo da casa, para o número ficar à vista
const ALTURA_PEAO = 20;
// o peão cresce e amassa a partir do pé, que fica no chão da casa
export const noLugar = ([x, y], { pulo = 0, sx = 1, sy = 1 } = {}) => `translate(${n2(x)} ${n2(y + 13 - pulo)}) scale(${n2(sx)} ${n2(sy)}) translate(${n2(-ALTURA_PEAO * .6)} ${-ALTURA_PEAO})`;

// na partida, o tabuleiro começa logo abaixo do título (a capa já o mostrou), e as casas ganham o espaço.
// `topo`: onde o recorte começa na arte de 400 de altura; `fio`: a cor da moldura aprovada.
const QUADRO = Object.fromEntries([[2, 92], [3, 93], [4, 88], [5, 90], [6, 58]].map(([t, topo]) => [t, { topo, fio: "#B7AD92" }]));
const PE = 4.200;
// O sinal de cada temporada, por semente posta (n vai de 0 a 25, e pode ser quebrado no meio da animação):
// 2, a luz do entardecer sai de trás do Altar; 3, a espada desce; 4, os cinco pratos da mesa se servem um a um;
// 5, a luz chega à rocha; 6, as seis oliveiras crescem, da menor para a maior.
const luz = (n) => (n > 0 ? n2(.1 + .9 * progresso(n)) : 0);
const ESPADA = 81;
const descida = (n) => `translate(0 ${n2((progresso(n) - 1) * ESPADA)})`;
const PALIDO = .16;
const prato = (n, i) => n2(PALIDO + (1 - PALIDO) * Math.max(0, Math.min(1, n / 5 - i)));
const pratoEm = (i) => 57.900 + i * 34.4;
const PORTE = 0.9947;   // altura da oliveira sobre a largura
const ARVORES = [[8, 36, 374.5], [212, 36, 374.5], [39, 29.5, 376.5], [187.500, 29.5, 376.5], [68.5, 22, 378], [165.500, 22, 378]];   // [esquerda, largura, chão], de trás para a frente
const arvore = (n, i) => { const [x, l, y] = ARVORES[i], k = Math.max(0, Math.min(1, progresso(n) * 6 - (5 - (i ^ 1)))), e = k ? n2(.3 + .7 * k) : 0, c = n2(x + l / 2); return { transform: `translate(${c} ${y}) scale(${e}) translate(${-c} ${-y})`, opacity: n2(Math.min(1, k * 3)) }; };
const emAtributos = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(" ");
function sinal(t, n) {
  const img = (x = "") => `<image class="sinal" href="img/tabuleiros/s${t}.webp" width="256" height="400" ${x}/>`;
  if (t === 3) return `<defs><clipPath id="corte3-${n}"><path d="M60 267.600H196V372H60Z"/></clipPath></defs><g clip-path="url(#corte3-${n})"><g class="espada" transform="${descida(n)}">${img()}</g></g>`;
  if (t === 4) return `<defs>${[0, 1, 2, 3, 4].map((i) => `<clipPath id="corte4-${n}-${i}"><rect x="${n2(pratoEm(i) - 9.6)}" y="247.500" width="19.200" height="18"/></clipPath>`).join("")}</defs><rect x="41.700" y="245.300" width="172.700" height="23.200" rx="2.800" fill="#693924" stroke="#CFA982" stroke-width=".500"/>${[0, 1, 2, 3, 4].map((i) => img(`clip-path="url(#corte4-${n}-${i})" opacity="${prato(n, i)}"`)).join("")}`;
  if (t === 6) return ARVORES.map(([x, l, y], i) => `<image class="sinal" href="img/tabuleiros/s6.webp" x="${x}" y="${n2(y - l * PORTE)}" width="${l}" height="${n2(l * PORTE)}" ${emAtributos(arvore(n, i))}/>`).join("");
  return img(`opacity="${luz(n)}"`);
}
// o número da casa, vivo, por cima do que já vem na arte
const numeros = (t, ids) => { const { p, sem, num: [d, r] } = GEO[t], R = Math.max(4.7, r + .2); return p.map(([x, y], i) => { if (!i) return ""; const q = ids.indexOf(TRILHAS[t][i]), cy = n2(y + d); return `<circle cx="${n2(x)}" cy="${cy}" r="${n2(R)}" fill="${q < 0 ? "#12262B" : sem[q]}" stroke="#EFE6D2" stroke-width=".55"/><text x="${n2(x)}" y="${n2(cy + 2.35)}" text-anchor="middle" font-family="Lato" font-weight="700" font-size="6.6" fill="#fff">${i + 1}</text>`; }).join(""); };

function daArte(t, casa, fichas, extra, posto) {
  const G = GEO[t], Q = QUADRO[t], alt = 400 - Q.topo;
  const ids = C(t).naipes.map((n) => n.id);
  const postas = G.furos.map(([x, y, k], i) => ({ x, y, k, i: i % 5 })).filter(({ k, i }) => i < Math.min(5, fichas[ids[k]])).map(({ x, y, k, i }) => `<circle class="ficha" data-peca="ficha-${ids[k]}-${i}" cx="${n2(x)}" cy="${n2(y)}" r="${G.bola}" fill="${G.sem[k]}"/>`).join("");
  const moldura = `x="${PE}" y="${n2(Q.topo + 1)}" width="${n2(256 - 2 * PE)}" height="${n2(alt - 1 - PE)}" rx="7"`;
  return `<div class="moldura-arte">
    <svg class="arte" viewBox="${n2(PE - 1)} ${Q.topo} ${n2(258 - 2 * PE)} ${n2(alt - PE + 1)}" aria-hidden="true" focusable="false">
      <defs><clipPath id="quadro${t}-${casa}"><rect ${moldura}/></clipPath></defs>
      <g clip-path="url(#quadro${t}-${casa})"><image href="img/tabuleiros/t${t}.webp" width="256" height="400"/>
      ${sinal(t, posto)}</g>
      <rect ${moldura} fill="none" stroke="${Q.fio}" stroke-width="1"/>
      <g class="aneis">${G.p.map((_, i) => (i ? `${anel(t, i)} class="anel ${situacao(i + 1, casa)}" data-casa="${i + 1}"/>` : "")).join("")}</g>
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
export const arteDeReserva = (t) => (t === 1 ? "" : `<svg class="reserva" viewBox="0 0 256 400" aria-hidden="true" focusable="false"><image href="img/tabuleiros/t${t}.webp" width="256" height="400"/>${sinal(t, 0)}</svg>`);

// `extra`: o que a regra do ano põe em cima do tabuleiro (muros, cadeados, pratos da Mesa)
// `fichas`: as que aparecem no tabuleiro; `encheu`: as da temporada inteira, que na mesa somam as noites anteriores
export function tabuleiro(t, { casa, fichas, encheu = fichas, extra = "" }) {
  const posto = postasDe(t, encheu);
  return `<div class="tabuleiro ${t > 1 ? "da-arte" : ""}" data-t="${t}" data-sinal="${posto}" data-peao="${casa}">
    <p class="so-leitor">Tabuleiro de 30 casas. ${lugarDe(t, casa)}</p>
    ${t === 1 ? daCaixa(casa, fichas, posto) : daArte(t, casa, fichas, extra, posto)}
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
    return `<g class="muro-arte" data-peca="muro-${nome}"><path d="M${n2(x)} ${y}h${n2(larg)}v${h}h${n2(-larg)}z" fill="#3E2C20"/>${tijolos}<path d="M${n2(x - 1)} ${n2(y - 2)}h${n2(larg + 2)}v2.600h${n2(-larg - 2)}z" fill="#C9AE8A"/><rect x="${n2(x + 2)}" y="${n2(y + h / 2 - ph / 2)}" width="${n2(larg - 4)}" height="${n2(ph)}" rx="1.200" fill="#2C1E15"/><text x="${n2(x + larg / 2)}" y="${n2(y + h / 2 + letra * .360)}" text-anchor="middle" font-family="Lato" font-weight="700" font-size="${n2(letra)}" fill="#F3ECDD">${nome}</text></g>`;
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
    const x = pratoEm(i);
    const cheio = l.postos.every(Boolean);
    return `${cheio ? `<circle cx="${n2(x)}" cy="256.800" r="7.400" class="prato-cheio" data-peca="prato-${i}"/>` : ""}${l.postos.map((p, k) => `<circle cx="${n2(x + (k - 1) * 6.4)}" cy="279.600" r="2.200" class="posto"/>${p ? `<circle cx="${n2(x + (k - 1) * 6.4)}" cy="279.600" r="2.200" class="posto cheio" data-peca="posto-${i}-${k}"/>` : ""}`).join("")}`;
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
// Leva o sinal da temporada até `n` sementes, sem refazer a tela. `n` pode ser quebrado: enquanto a semente pousa, o sinal caminha.
export function sinalAte(raiz, t, n) {
  const imgs = [...raiz.querySelectorAll(".tabuleiro .sinal")];
  if (t === 1) {
    const [cheia, ponta] = raiz.querySelectorAll('[id^="corte1-"] rect');
    cheia?.setAttribute("width", larguraDaCorda(n)); ponta?.setAttribute("x", larguraDaCorda(n)); ponta?.setAttribute("width", n > 0 ? PONTA : 0);
  }
  else if (t === 3) raiz.querySelector(".espada")?.setAttribute("transform", descida(n));
  else if (t === 4) imgs.forEach((el, i) => el.setAttribute("opacity", prato(n, i)));
  else if (t === 6) imgs.forEach((el, i) => { for (const [k, v] of Object.entries(arvore(n, i))) el.setAttribute(k, v); });
  else imgs[0]?.setAttribute("opacity", luz(n));
}
