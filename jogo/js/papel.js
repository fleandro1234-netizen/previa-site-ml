// O que o casal faz à mão e entra no jogo: a assinatura com o dedo, feita neste aparelho. E a foto do bilhete que o casal tirou antes
// da 2.20, quando ela existia: continua guardada e à vista na Caderneta, mas não se tira outra.
import * as j from "../jornada.mjs";
import { app, esc, botao, comQue } from "./pecas.js";

// ------------------------------------------------------- escolher arquivo ---
// O campo mora fora da tela do jogo: o outro aparelho pode mandar redesenhar a tela enquanto a pessoa escolhe.
let campoDeArquivo = null;
export function escolherArquivo(aceita, faz) {
  campoDeArquivo?.remove();
  const c = campoDeArquivo = document.createElement("input");
  Object.assign(c, { type: "file", accept: aceita, className: "so-leitor", tabIndex: -1 });
  c.setAttribute("aria-hidden", "true");
  c.addEventListener("change", () => { const a = c.files?.[0]; c.remove(); if (a) faz(a); });
  document.body.append(c);
  c.click();
}

// ------------------------------------------------------------------- foto ---
export const RASCUNHO = "rascunho";      // a foto que não chegou a ir para a cadeira
export const fotoDe = (k, rotulo = "Bilhete escrito à mão") => `<canvas class="foto-bilhete" data-foto="${esc(k)}" data-n="${app.fotos[k]?.length ?? 0}" width="300" height="200" role="img" aria-label="${esc(rotulo)}"></canvas>`;

const abertas = new Map();   // foto -> imagem aberta: na tela seguinte ela aparece na hora
async function abrir(foto) {
  const b = Uint8Array.from(atob(foto.slice(foto.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const img = await createImageBitmap(new Blob([b], { type: "image/jpeg" }));
  if (abertas.size > 24) abertas.clear();
  abertas.set(foto, img);
  return img;
}
function por(tela, img) { tela.width = img.width; tela.height = img.height; tela.getContext("2d").drawImage(img, 0, 0); }
export function pintarFotos(raiz) {
  for (const tela of raiz.querySelectorAll("canvas[data-foto]")) {
    const foto = app.fotos[tela.dataset.foto];
    if (!foto) continue;
    if (abertas.has(foto)) por(tela, abertas.get(foto));
    else abrir(foto).then((img) => { if (tela.isConnected) por(tela, img); }).catch(() => { tela.replaceWith(Object.assign(document.createElement("p"), { className: "nota", textContent: "Não consegui abrir esta foto." })); });
  }
}

// ------------------------------------------------------------- assinatura ---
export const rubrica = (d) => (d && j.textoVale("assina:1", d) ? `<svg class="rubrica" viewBox="0 0 300 100" aria-hidden="true"><path d="${d}"/></svg>` : "");
export const folhaDeAssinar = (quem, onde) => `<div class="papel-claro assinar" role="group" aria-label="Assinar ${comQue()}">
    <h2>${quem} assina aqui, ${comQue()}</h2>
    <svg class="onde-assinar" viewBox="0 0 300 100" data-riscar aria-hidden="true"><path class="pauta-de-assinar" d="M18 78L282 78"/><path class="traco" d="${app.tela.traco ?? ""}"/></svg>
    ${botao("assinar-pronto", "Esta é a minha assinatura", app.tela.traco ? "" : "disabled")}
    <div class="par">${botao("assinar-limpar", "Limpar", "", "contorno")}${botao("assinar-fechar", "Fechar", "", "contorno")}</div>
    <p class="nota">${onde}</p>
  </div>`;

// Tira os pontos que não mudam o risco (Ramer, Douglas e Peucker), até caber no tamanho combinado.
function enxugar(p, folga) {
  if (p.length < 3) return p;
  const [[ax, ay], [bx, by]] = [p[0], p.at(-1)];
  const c = Math.hypot(bx - ax, by - ay);
  let longe = 0, onde = 0;
  for (let i = 1; i < p.length - 1; i += 1) {
    const d = c ? Math.abs((by - ay) * p[i][0] - (bx - ax) * p[i][1] + bx * ay - by * ax) / c : Math.hypot(p[i][0] - ax, p[i][1] - ay);
    if (d > longe) { longe = d; onde = i; }
  }
  return longe <= folga ? [p[0], p.at(-1)] : [...enxugar(p.slice(0, onde + 1), folga).slice(0, -1), ...enxugar(p.slice(onde), folga)];
}
const emTraco = (riscos) => riscos.map((r) => r.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("")).join("");
const emPontos = (d) => (d ? d.split("M").slice(1).map((r) => r.split("L").map((p) => p.split(" ").map(Number))) : []);
export function emTamanho(riscos) {
  for (const folga of [0.6, 1, 1.6, 2.4, 4, 7]) { const d = emTraco(riscos.map((r) => enxugar(r, folga))); if (d.length <= j.MAIOR_ASSINATURA) return d; }
  return "";
}
let risco = null;            // os pontos do dedo que está na tela agora
export const riscando = () => Boolean(risco);
export function ligarAssinatura(raiz) {
  const ponto = (ev, folha) => { const r = folha.getBoundingClientRect(); const em = (v, de, tam, ate) => Math.max(0, Math.min(ate, Math.round(((v - de) / tam) * ate))); return [em(ev.clientX, r.left, r.width, 300), em(ev.clientY, r.top, r.height, 100)]; };
  raiz.addEventListener("pointerdown", (ev) => {
    const folha = ev.target.closest?.("[data-riscar]");
    if (!folha || risco || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    ev.preventDefault();
    try { folha.setPointerCapture(ev.pointerId); } catch { /* dedo que já saiu */ }
    const p = ponto(ev, folha);
    risco = { id: ev.pointerId, folha, antes: app.tela.traco ?? "", pontos: [p, p] };   // um toque só também marca: é o ponto do i
    pintar();
  });
  raiz.addEventListener("pointermove", (ev) => {
    if (risco?.id !== ev.pointerId) return;
    for (const e of ev.getCoalescedEvents?.() ?? [ev]) { const p = ponto(e, risco.folha), u = risco.pontos.at(-1); if (Math.hypot(p[0] - u[0], p[1] - u[1]) >= 1.5) risco.pontos.push(p); }
    pintar();
  });
  const pintar = () => risco.folha.querySelector(".traco").setAttribute("d", risco.antes + emTraco([risco.pontos]));
  const acabar = (ev) => {
    if (risco?.id !== ev.pointerId) return;
    const novo = emTamanho([...emPontos(risco.antes), risco.pontos]);
    if (novo) app.tela.traco = novo;
    risco = null;
    app.desenhar();
  };
  raiz.addEventListener("pointerup", acabar);
  raiz.addEventListener("pointercancel", acabar);
}
