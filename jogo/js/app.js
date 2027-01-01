// Três Dobras no celular, as seis temporadas. As regras estão em motor.mjs, em um ou em dois aparelhos;
// aqui ficam o arranque, o caminho entre as telas, os toques e o voltar do aparelho.
import * as m from "../motor.mjs";
import { app, ano, C, pg, link, noMenu, artesDoVerso, capaDoAno, lido, construidas, jaViuARegra, semNome, faceDado } from "./pecas.js";
import * as telas from "./telas.js";
import { ACOES_MESA, trilha, nomeDaCasa, derrubar, mesa, regrasDaMesa, contarEmVoz } from "./telas-mesa.js";
import { acordarSom, tocar } from "./som.js";
import * as voz from "./voz.js";
import { falaDe } from "./fala.js";
import { ligar, ACOES_DUPLA, chegaram, podeTocar, emDupla, quemOlha, oOutro } from "./telas-dupla.js";
import { pedidoDeAbrir, pedirAbrir, pedidoDeNivel, pedirNivel, mudarNivel, trazerDeAntes, sujarTodas, linhaMostrada } from "./dupla.js";
import { iniciarLigacao, trazerAntiga, desfazerLigacao } from "./ligacao.js";
import { apagarTexto, guardarSobra } from "./escritos.js";
import { pintarFotos, ligarAssinatura, riscando } from "./papel.js";
import { lembrete, levar, vida, ACOES_GUARDA, codigoDoEndereco, marcarQueAndou, guardada } from "./guarda.js";
import { PEDE_CONTA, telaDaConta, pedirConta, conferirConta, sairDaConta, esquecerConta, ACOES_CONTA } from "./conta.js";
import { CHAVE, CHAVE_JORNADA, CHAVE_DUPLA, CHAVE_ANTES, CHAVE_ANTIGA, CHAVE_SAIR, CHAVE_TEXTOS, CHAVE_FOTOS, CHAVE_RASCUNHOS, CHAVE_QUEBRADA, lerFotos, guardarFoto, ler, gravar, mudouPorFora, mudar, mudarPagina, mudarAno, guardarTexto, rascunhar, largarRascunho, ir, inicio, voltar, entrarEm, anunciar, calar, erro } from "./nucleo.js";
import { andarPeao, mostrarCasa, rolarDado, semMovimento, assentarPecas, cartaDaCasa, levantarMare, balancarPeao, centro } from "./animacao.js";
import * as mesa3d from "./mesa.js";
import { acenderAte } from "./tabuleiro.js";
import { desenharCasa, construir } from "./casa.js";

const raiz = document.getElementById("app");
app.irParaAno = mudarAno;
app.revisao = new URLSearchParams(location.search).has("revisao");
let ultimaChave = "";
let naTela = null;                     // o que está desenhado agora, para não redesenhar igual por cima
const semEntrada = (html) => html.replace(/^<div class="[^"]*"/, (x) => x.split(/[\s"]+/).filter((c) => !["rompe", "entra", ""].includes(c)).join(" "));
const jaEstaNaTela = (html, chave) => naTela && raiz.firstElementChild && naTela.chave === chave && naTela.html === semEntrada(html) && naTela.erro === (app.tela.erro || "") && !app.tela.levarA && !app.tela.aoAlto;
let animando = 0;                      // a animação em curso; trocar o número faz a antiga parar

const TELAS = {
  abertura: telas.abertura, casa: telas.casa, temporada: telas.temporada, regras: telas.regras, video: telas.video, caderneta: telas.caderneta, envelope: telas.envelope, folha: telas.folha,
  chao: telas.chao, nivel: telas.nivel, porta: telas.porta, contato: telas.contato, ajustes: telas.ajustes, sobre: telas.sobre, "pacto-lido": telas.pactoLido,
  conta: telaDaConta, mesa, derrubar, "regras-da-mesa": regrasDaMesa, ligar, lembrete, levar, vida,
};
const chaveDaMesa = (t, { partida: p, registro }) => `mesa/${t}/${p.fase}/${p.carta?.id}/${p.altarPasso}/${p.vez}/${p.x?.muros?.length ?? ""}/${p.x?.virou ?? ""}/${p.x?.mare?.dado ?? ""}/${registro.bilhetes?.length ?? ""}`;
function chaveDaTela() {
  if (app.vista === "mesa") return jaViuARegra(ano(), "mesa") ? chaveDaMesa(ano(), pg()) : `mesa/${ano()}/regra`;
  return `${app.vista}/${ano()}/${app.tela.i}/${app.tela.passo}${app.tela.qual ? `/${app.tela.qual}` : ""}`;
}

// ---------------------------------------------------------------- desenhar ---
// O Safari abre de novo a imagem de cada elemento novo, e o tabuleiro sumia por quase um segundo a cada lance. Por isso a
// imagem já aberta volta para a tela seguinte, só com os atributos dela em dia.
const abertas = new Map();
// O verso aparece por um instante só: as imagens dele abrem antes, assim que a temporada está na tela.
function abrirVerso(t) {
  for (const src of artesDoVerso(t)) {
    if (abertas.has(`img ${src} 1`)) continue;
    const arte = new Image();
    arte.src = src;
    arte.decode?.().catch(() => {});       // sem a imagem a carta vira do mesmo jeito, só com a cor do ano
    abertas.set(`img ${src} 1`, arte);
  }
}
let fimDaEntrada = 0;
// enquanto a carta ainda está de costas, os botões dela não valem: ninguém passa ou cumpre o que não leu
// As medidas são as de css/estilo.css: o nome do jogo à vista, o verso que fecha e a frente que abre.
const LER_O_NOME = 580;
const VIRADA = LER_O_NOME + 160 + 220;
function esperarVirar(acoes) {
  if (!acoes || semMovimento()) return;
  acoes.inert = true;
  setTimeout(() => { acoes.inert = false; }, VIRADA);
}
function trocarTela(html) {
  const folha = document.createElement("template");
  folha.innerHTML = html;
  const vezes = {};
  const volta = [];
  folha.content.querySelectorAll("img, image").forEach((nova) => {
    const nome = `${nova.localName} ${nova.getAttribute("src") ?? nova.getAttribute("href")}`;
    vezes[nome] = (vezes[nome] ?? 0) + 1;
    const chave = `${nome} ${vezes[nome]}`;
    const velha = abertas.get(chave);
    if (!velha) { abertas.set(chave, nova); return; }
    const lugar = document.createComment("");
    nova.replaceWith(lugar);
    volta.push([lugar, velha, nova]);
  });
  // o Safari do iPhone mede a página vazia no meio da troca e volta para o topo: a altura fica segura, e a posição é reposta
  const onde = window.scrollY;
  raiz.style.minHeight = `${raiz.offsetHeight}px`;
  raiz.replaceChildren(folha.content);
  for (const [lugar, velha, nova] of volta) {
    for (const { name } of [...velha.attributes]) if (!nova.hasAttribute(name)) velha.removeAttribute(name);
    for (const { name, value } of nova.attributes) if (velha.getAttribute(name) !== value) velha.setAttribute(name, value);
    lugar.replaceWith(velha);
  }
  raiz.style.minHeight = "";
  if (window.scrollY !== onde) window.scrollTo(0, onde);
}
function pintar(html, chave) {
  const nova = chave !== ultimaChave;
  const ativo = document.activeElement;
  const foco = nova ? null : ativo?.closest?.("[data-a]");
  const seletor = foco && `[data-a="${foco.dataset.a}"]${foco.dataset.v ? `[data-v="${foco.dataset.v}"]` : ""}`;
  const escrevendo = !nova && ativo?.name ? { nome: ativo.name, de: ativo.selectionStart, ate: ativo.selectionEnd } : null;
  const guardado = raiz.querySelector(".guardado");
  trocarTela(html);
  if (app.semGravar) raiz.querySelector("main")?.insertAdjacentHTML("afterbegin", '<p class="nota">Este navegador não está guardando a partida.</p>');
  if (app.tela.erro && !raiz.querySelector(".erro")) {
    const p = document.createElement("p");
    p.className = "erro";
    p.setAttribute("role", "alert");
    p.textContent = app.tela.erro;
    (raiz.querySelector(".pe") ?? raiz.querySelector(".acoes") ?? raiz.querySelector("main")).prepend(p);
  }
  pintarFotos(raiz);
  if (guardado) { raiz.querySelector(".tela").inert = true; raiz.append(guardado); }
  if (nova) {
    window.scrollTo(0, 0);
    if (!guardado) raiz.querySelector("h1")?.focus({ preventScroll: true });
    // a classe de animação sai por tempo: o conteúdo nunca depende dela
    clearTimeout(fimDaEntrada);
    const deCostas = raiz.querySelector(".entra:has(.verso-carta) .acoes");
    esperarVirar(deCostas);
    if (deCostas && !semMovimento()) setTimeout(() => tocar("papel"), LER_O_NOME);
    // a tela nova chega em um sopro; o tabuleiro e a carta têm a entrada deles
    raiz.querySelector(".tela")?.classList.add("chega");
    fimDaEntrada = setTimeout(() => raiz.querySelector(".tela")?.classList.remove("entra", "rompe", "chega"), 1200);
  } else if (escrevendo) {
    const c = raiz.querySelector(`[name="${escrevendo.nome}"]`);
    c?.focus({ preventScroll: true });
    try { c?.setSelectionRange(escrevendo.de, escrevendo.ate); } catch { /* data e hora não têm cursor */ }
  } else if (seletor) {
    // na carta, o nível tocado deixa de ser botão: o foco vai para ele, já em destaque
    (raiz.querySelector(seletor) ?? raiz.querySelector(".degrau.atual"))?.focus({ preventScroll: true });
  }
  const confirma = raiz.querySelector(".confirma");
  if (confirma) {
    confirma.scrollIntoView({ block: "nearest" });
    confirma.querySelector("button, input")?.focus({ preventScroll: true });
  }
  if (app.tela.levarA) {   // o casal pediu para preencher: a tela vai até a folha
    raiz.querySelector(app.tela.levarA)?.scrollIntoView({ block: app.tela.levarA === ".lugares" ? "nearest" : "center" });
    raiz.querySelector(`${app.tela.levarA} button:not([disabled]), ${app.tela.levarA} textarea, ${app.tela.levarA} .da-palavra`)?.focus({ preventScroll: true });
    delete app.tela.levarA;
  }
  if (app.tela.aoAlto) {   // a mesma tela passou a dizer outra coisa: com letra grande, a novidade ficaria acima do que está à vista
    delete app.tela.aoAlto;
    window.scrollTo(0, 0);
    raiz.querySelector("h1")?.focus({ preventScroll: true });
  }
  ajustarCampos();
  ultimaChave = chave;
  naTela = { chave, html: semEntrada(html), erro: app.tela.erro || "" };
}
// O campo cresce com o texto, para a frase inteira ficar à vista de quem vai ler, e avisa quando o espaço está acabando.
const PERTO_DO_FIM = 30;          // em campo curto, o último quarto dele
function ajustarCampos() {
  const onde = window.scrollY;
  for (const c of raiz.querySelectorAll(".campo textarea, .campo input[maxlength]")) {
    if (c.localName === "textarea") { c.style.height = "auto"; c.style.height = `${c.scrollHeight + c.offsetHeight - c.clientHeight}px`; }
    const resta = c.maxLength - c.value.length;
    const aviso = resta > Math.min(PERTO_DO_FIM, c.maxLength / 4) ? "" : resta <= 0 ? `Chegou ao limite de ${c.maxLength} letras.` : resta === 1 ? "Cabe mais 1 letra." : `Cabem mais ${resta} letras.`;
    const lugar = c.closest(".campo")?.querySelector(".faltam");
    if (lugar && lugar.textContent !== aviso) lugar.textContent = aviso;
  }
  if (window.scrollY !== onde) window.scrollTo(0, onde);
}
window.addEventListener("resize", ajustarCampos);
function desenhar() {
  desenharTela();
  try { falarSozinha(); } catch { /* voz é enfeite: nunca para o jogo */ }
}
function desenharTela() {
  pedirConta();                          // só na página que pede conta: sem ela, daqui para dentro é a tela de entrar
  const h = document.documentElement;
  const { ajustes } = app.estado;
  h.classList.toggle("letra-2", ajustes.letra === 2);
  h.classList.toggle("letra-3", ajustes.letra === 3);
  h.classList.toggle("contraste", ajustes.contraste);
  // a mesa em 3D começa a chegar antes do tabuleiro, para já estar pronta quando ele abrir: na capa da temporada,
  // e na capa do app quando há partida para continuar
  if ((["temporada", "mesa", "ligar"].includes(app.vista) || (app.vista === "abertura" && pg()?.partida)) && mesa3d.quer(ano())) mesa3d.preparar(() => { if (app.vista === "mesa" && !raiz.querySelector(".andando")) desenhar(); acertarMesa(); }, ano());
  if (app.vista === "mesa" && !pg().partida) entrarEm("temporada", ["casa"]);
  if (app.vista === "mesa" && app.tela.andar) { animando += 1; animarMesa(app.tela.andar, animando); return; }
  const base = chaveDaTela();
  let chave = base;
  app.chave = chave;                                                   // o rascunho é da tela, não da página dela
  const folha = app.tela.folhaPacto === undefined ? base : `${base}/folha-${app.tela.folhaPacto}`;
  chave = folha;
  app.tela.entra = chave !== ultimaChave;
  const html = TELAS[app.vista]();
  // a rede avisa a toda hora; se nada mudou, a ficha continua no ar, a carta continua virando e o que se digita fica como está
  if (jaEstaNaTela(html, chave)) { acertarHistorico(); return; }
  animando += 1;
  pintar(html, chave);
  acertarFundo();
  if (["temporada", "mesa"].includes(app.vista)) abrirVerso(ano());
  assentar();
  if (app.tela.entra) { cartaDaCasa(raiz, app.origem); app.origem = null; }
  const obra = raiz.querySelector("#obra");
  if (obra) {
    const novaParte = Number(obra.dataset.nova) || 0;
    const feitas = construidas().filter((t) => t !== novaParte);
    if (novaParte && app.tela.entra) construir(obra, feitas, novaParte, () => obra.isConnected, () => jeitoDaCasa(obra));
    else desenharCasa(obra, { feitas, nova: novaParte, ...jeitoDaCasa(obra) });
  }
  acertarHistorico();
}
// só o tabuleiro em jogo: a ficha que entrou desde a última vez voa do toque do casal até o lugar dela
const assentar = () => { caberTabuleiro(); if (!raiz.querySelector(".tras") && app.vista === "mesa") assentarPecas(raiz, ano(), `${app.vista}/${ano()}`, app.toque, mesa3d.repintar); acertarMesa(); };
const acertarMesa = () => mesa3d.acertar(raiz, { t: ano(), quem: quemOlha() });
// onde a carta do app aparece na tela: logo abaixo do alto da página, com os dois botões e os atalhos embaixo
const lugarDaCarta = () => { const p = raiz.querySelector(".tela").getBoundingClientRect(); const alto = raiz.querySelector(".barra").getBoundingClientRect().bottom + 40; return { x: p.left + 12, y: alto, w: p.width - 24, h: innerHeight - alto - 132 }; };
const peaoNaTela = () => centro(raiz.querySelector(".tabuleiro .peao, .peao-arte"));
const comCadeira = () => Boolean(app.textos["desenho/cadeira"]);
// a casa que toma a tela fica entre o título e os botões, do tamanho que couber; deitado, ela vai para a esquerda do texto
function jeitoDaCasa(obra) {
  const jeito = { cadeira: comCadeira(), planta: !guardada() };
  const cheia = obra.closest(".casa-cheia");
  if (!cheia) return jeito;
  const quadro = cheia.getBoundingClientRect(), pe = cheia.querySelector(".pe").getBoundingClientRect();
  if (pe.left > quadro.left + quadro.width / 3) return { ...jeito, alto: 30, baixo: 40, meio: (pe.left - quadro.left) / 2 / quadro.width };
  const alto = (cheia.querySelector(".topo") ?? cheia.querySelector("h1")).getBoundingClientRect().bottom - quadro.top + 8;
  const sobra = quadro.height - alto - pe.height - 196 * (quadro.width / 236);
  return { ...jeito, alto, baixo: pe.height + Math.max(34, Math.min(96, sobra * .5)) };
}
// O tabuleiro ocupa a altura que sobra de verdade: mede o que está acima dele e os botões de baixo, e o resto é dele. Guarda a
// maior medida de cada tela, para ele não mudar de tamanho nem de lugar quando um recado quebra em duas linhas.
const medidas = {};
function caberTabuleiro() {
  const mesa = raiz.querySelector(".mesa");
  const quadro = mesa?.querySelector(".tabuleiro");
  if (!quadro) return;
  const nome = [app.vista, ano(), innerWidth, matchMedia("(max-height: 720px)").matches, app.estado.ajustes.letra].join("/");
  const pe = mesa.querySelector(":scope > .pe");
  quadro.style.removeProperty("--descer");
  const aoLado = pe && pe.getBoundingClientRect().left >= quadro.getBoundingClientRect().right;
  const alto = quadro.getBoundingClientRect().top + window.scrollY;
  const antes = { alto: 0, baixo: 0, ...medidas[nome] };
  // só a sobra de uma ou duas linhas de recado é guardada: a de um aviso inteiro, como a linha que o outro escreveu, sai com ele
  if (antes.alto - alto > 3.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)) antes.alto = 0;
  // durante o lance, no lugar dos botões está a bandeja do dado, de outra altura: vale a medida de antes
  const m2 = medidas[nome] = mesa.classList.contains("andando") && antes.alto ? antes
    : { alto: aoLado ? alto : Math.max(antes.alto, alto), baixo: aoLado ? 10 : Math.max(antes.baixo, pe?.offsetHeight ?? 6) };
  if (m2.alto > alto) quadro.style.setProperty("--descer", `${m2.alto - alto}px`);
  mesa.style.setProperty("--fora", `${Math.ceil(m2.alto + m2.baixo)}px`);
}

// o fundo atrás do app, à vista no computador, acompanha a temporada da tela
function acertarFundo() {
  const daTela = raiz.querySelector(".tela")?.classList;
  for (let t = 2; t <= 6; t += 1) document.documentElement.classList.toggle(`fundo-t${t}`, Boolean(daTela?.contains(`t${t}`)));
}

// O dado rola, o peão anda casa a casa, e só então a carta vira. A jogada já está gravada: sair no meio não perde nada.
async function animarMesa({ de, para, dado, vez }, eu) {
  delete app.tela.andar;
  if (semMovimento()) return desenhar();
  const vale = () => eu === animando;
  app.tela.vezDe = vez;
  const mare = pg().partida.fase === "mare";
  const saida = centro(raiz.querySelector('[data-a="rolar"] .face, [data-a="mare"]:not([data-v]) .face'));
  pintar(trilha({ casa: de, andando: { dado, casas: para - de, mare } }), `andando/${ano()}`);
  acertarFundo();
  acertarHistorico();
  assentar();
  const em3d = mesa3d.ligada(ano()) && document.documentElement.classList.contains("mesa-3d");
  if (dado && em3d) { await mesa3d.rolar(dado, vale); const vaga = raiz.querySelector(".vaga-dado"); if (vaga) vaga.innerHTML = faceDado(dado); raiz.querySelector(".bandeja")?.classList.add("saiu"); if (vale()) await new Promise((ok) => { setTimeout(ok, 340); }); }
  if (dado && !em3d) await rolarDado(raiz, dado, { vale, saida });
  if (vale() && !em3d) await mostrarCasa(raiz, de, para);
  if (mare && vale()) { if (em3d) mesa3d.mare(vale); else levantarMare(raiz); await new Promise((ok) => { setTimeout(ok, 380); }); }
  if (mare && de === para) await (em3d ? mesa3d.balancar(vale) : balancarPeao(raiz, vale));
  const onde = raiz.querySelector(".vez .quem p");
  const luzes = raiz.querySelectorAll(".bandeja .contadas i");
  const aoPisar = (casa, quantas) => { tocar("passo"); onde.textContent = nomeDaCasa(casa); luzes[quantas - 1]?.classList.add("cheio"); };
  // na mesa em 3D o tabuleiro da página acompanha por baixo (o anel da casa), e a mesa copia dele
  if (em3d) await mesa3d.andar(de, para, { vale, passo: mare ? 150 : 180, aoPisar: (casa, quantas) => { acenderAte(raiz, casa); mesa3d.repintar(); aoPisar(casa, quantas); } });
  else await andarPeao(raiz, ano(), de, para, { vale, passo: mare ? 150 : 180, aoPisar });
  if (vale() && de !== para) await new Promise((ok) => { setTimeout(ok, para > m.CASAS ? 620 : 140); });
  // na mesa em 3D a carta sai do monte do naipe e vem até o casal; a carta do app aparece no lugar dela
  const puxada = em3d && vale() ? pg().partida?.carta : null;
  if (puxada) { tocar("papel"); await mesa3d.tirar(puxada.monte, vale, lugarDaCarta()); }
  if (!vale()) return;
  app.origem = em3d ? null : peaoNaTela();
  delete app.tela.vezDe;
  desenhar();
}

// ------------------------------------------------------ voz e celular guardado
// quem está lendo: quem está na vez, em um ou em dois aparelhos
const quemLe = () => (app.vista === "mesa" && pg()?.partida && !semNome() ? pg().partida.vez : null);
// o que se lê da tela: cada carta é uma fala, com o título junto quando ela tem
const falasDaTela = () => [...raiz.querySelectorAll(".pergunta")].map((e) => [...e.querySelectorAll("h2, p")].map((x) => x.textContent.trim()).filter(Boolean).join(". ")).filter(Boolean);
function peloAparelho(leitor, textos) {
  const fala = window.speechSynthesis;
  // só voz local, para o texto não sair do aparelho
  const daqui = fala?.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith("pt"))
    .sort((a, b) => Number(b.lang.endsWith("BR")) - Number(a.lang.endsWith("BR")))[0];
  if (!daqui) return anunciar("Este aparelho não tem voz em português instalada.");
  const u = new SpeechSynthesisUtterance(textos.map((t) => (leitor === null ? t : falaDe(leitor, t))).join(". "));
  u.voice = daqui;
  u.lang = daqui.lang;
  fala.speak(u);
}
// A carta que tem gravação sai na voz de quem lê. Sem gravação, lê a voz do aparelho, e só quando o casal pede.
const qualCarta = (leitor, textos) => `carta/${leitor}/${textos.join("|")}`;
let emCurso = "";        // a fala gravada que está tocando: é de uma tela, e cala quando a tela muda
function ouvir({ sozinha = false } = {}) {
  const leitor = quemLe();
  const textos = falasDaTela();
  calar();
  if (!textos.length) return;
  if (voz.temGravada(leitor, textos)) {
    emCurso = qualCarta(leitor, textos);
    voz.falarGravada(leitor, textos).then((tocou) => { if (!tocou && !sozinha) peloAparelho(leitor, textos); });
  } else if (!sozinha) peloAparelho(leitor, textos);
}
// Com as vozes ligadas, a carta gravada é lida quando abre e a vez é avisada antes do dado. Cada uma, uma vez só.
let ultimaFala = "";
function falarSozinha() {
  if (!app.estado.ajustes.voz) { ultimaFala = ""; return; }
  if (!voz.vozPronta()) { voz.prepararVoz().then(() => { if (voz.vozPronta()) falarSozinha(); }); return; }
  const leitor = quemLe();
  const textos = falasDaTela();
  const p = app.vista === "mesa" ? pg()?.partida : null;
  // em dois aparelhos, a voz sai sozinha só no de quem está na vez: lado a lado, os dois falariam juntos. No outro, sai no "Ouvir".
  if (emDupla() && p && p.vez !== app.dupla.lado) { if (voz.falando() && qualCarta(leitor, textos) !== emCurso) voz.calarGravada(); return; }
  const naVez = !textos.length && p?.fase === "rolar" && leitor !== null && Boolean(raiz.querySelector('.mesa:not(.andando) [data-a="rolar"]'));
  const rodada = naVez ? Object.values(p.sementes ?? {}).reduce((s, n) => s + n, 0) + p.casa : 0;
  const qual = textos.length ? qualCarta(leitor, textos) : naVez ? `vez/${ano()}/${p.vez}/${rodada}` : "";
  if (voz.falando() && qual !== emCurso) voz.calarGravada();      // a tela mudou: a fala da tela anterior não segue por cima
  if (!qual || qual === ultimaFala) return;
  if (textos.length) {
    if (!voz.temGravada(leitor, textos)) return;
    ultimaFala = qual;
    ouvir({ sozinha: true });
  } else {
    ultimaFala = qual;
    emCurso = qual;
    voz.falarGravada(leitor, [voz.avisoDaVez(p.vez, rodada)]);
  }
}
function guardar() {
  const d = document.createElement("div");
  d.className = "guardado";
  d.setAttribute("role", "dialog");
  d.setAttribute("aria-modal", "true");
  d.setAttribute("aria-label", "Aparelho guardado");
  d.innerHTML = `<div class="barra"><span class="vao"></span>${noMenu("chao", "Chão seguro")}${noMenu("ajuda", "Ajuda")}</div><button type="button" class="volta-toque" data-a="destapar">${capaDoAno(ano())}<span>Olhem um para o outro.<br>Toquem aqui para voltar.</span></button>`;
  raiz.querySelector(".tela").inert = true;
  raiz.append(d);
  d.querySelector(".volta-toque").focus();
}
const tirarTampa = () => raiz.querySelector(".guardado")?.remove();
function destapar() {
  tirarTampa();
  const coberta = raiz.querySelector(".tela");
  if (coberta) coberta.inert = false;
  raiz.querySelector("h1")?.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ toques ---
const qualLacre = () => (app.tela.jardim ? "jardim" : "envelope");
const comChao = (faz) => { if (app.estado.chaoAceito) return faz(); ir("chao"); app.tela.depois = faz; };
// "Fechou?" e "Aconteceu?": responde o casal, em qualquer um dos aparelhos
const cumprir = (tipo, i, resposta) => mudarPagina(tipo === "porta" ? m.responderData(pg(), i, { fechou: resposta.sim, ...resposta }) : m.responderConvite(pg(), { aconteceu: resposta.sim, ...resposta }));
const apagado = () => anunciar(app.dupla ? "Texto apagado dos dois aparelhos." : "Texto apagado deste aparelho.");
const ACOES = {
  ...ACOES_GUARDA,
  ...ACOES_CONTA,
  lembrete() { ir("lembrete"); },
  levar() { ir("levar"); },
  vida() { ir("vida"); },
  "assinar-limpar"() { app.tela.traco = ""; },
  "assinar-fechar"() { delete app.tela.assinando; app.tela.traco = ""; },
  inicio() { inicio(); atualizarSeDer(); },
  voltar() { calar(); voltar(); if (app.vista === "abertura") atualizarSeDer(); },
  // com o celular guardado, a ajuda tira a tampa: ela não pode ficar por baixo
  chao() { tirarTampa(); if (app.vista !== "chao") ir("chao"); },
  ajuda() { tirarTampa(); calar(); ir("porta"); },
  contato() { calar(); ir("contato"); },
  sair() { calar(); inicio(); },
  ajustes() { ir("ajustes"); },
  sobre() { ir("sobre"); },
  comecar() { comChao(() => entrarEm("casa", [])); },
  casa() { entrarEm("casa", []); },
  temporada(v) {
    mudarAno(Number(v));
    ir("temporada");
  },
  "apagar-texto-pede"(v) { app.tela.apagando = v; },
  "apagar-texto-nao"() { app.tela.apagando = null; },
  "apagar-texto"(v) { apagarTexto(v); app.tela.apagando = null; anunciar("Texto apagado deste aparelho."); },
  "apagar-foto"(v) { guardarFoto(v, ""); app.tela.apagando = null; anunciar("Foto apagada deste aparelho."); },
  "ler-aqui"(v) { app.tela.lendo = v; },
  "letra-maior"() { mudar(m.ajustar(app.estado, { letra: app.estado.ajustes.letra < 3 ? app.estado.ajustes.letra + 1 : 1 })); },
  "regra-entendi"(v) { guardarTexto(`visto/regra/${v}`, "1"); },
  descer(v) {
    const el = document.getElementById(v);
    el?.scrollIntoView({ block: "start", behavior: semMovimento() ? "auto" : "smooth" });
    el?.focus({ preventScroll: true });
  },
  "outro-desenho"() { guardarTexto("desenho/cadeira", comCadeira() ? "" : "1"); },
  "reler-pacto"(v) { mudarAno(Number(v)); ir("pacto-lido"); },
  regras() { ir("regras"); },
  video(v) { calar(); ir("video", { tela: { qual: Number(v) || ano() } }); },
  "outro-video"(v) { app.tela = { qual: Number(v) }; },                // a lista fica na mesma página: "Voltar" volta para o jogo
  "regras-da-mesa"() { ir("regras-da-mesa"); },
  "pacto-vira"(v) { app.tela.folhaPacto = Number(v); },
  caderneta() { ir("caderneta"); },
  "apagar-linha"(v) { mudarPagina(m.apagarLinha(pg(), Number(v))); app.tela.apagando = null; apagado(); },
  "apagar-noite"(v) { mudarPagina(m.apagarNoite(pg(), Number(v))); app.tela.apagando = null; apagado(); },
  "escolher-apagar"() { app.tela.escolherApagar = !app.tela.escolherApagar; app.tela.apagando = null; },
  "todas-as-linhas"() { app.tela.todas = true; },
  envelope() { ir("envelope"); },
  // o Jardim do ano. Na primeira temporada ele é o próprio envelope.
  jardim() { ir("envelope"); app.tela = { jardim: ano() > 1 }; },
  folha() { ir("folha"); },
  imprimir() { window.print(); },
  "tabuleiro-maior"() { app.tela.grande = !app.tela.grande; },
  "do-ano"() { ({ 2: () => ir("derrubar"), 3: () => ir("caderneta"), 4: () => ir("caderneta"), 5: () => ir("caderneta"), 6: () => ir("caderneta") })[ano()](); },
  "nivel-tela"() { ir("nivel"); },
  aceitar() {
    const { depois } = app.tela;
    mudar(m.aceitarChao(app.estado));
    if (depois) { app.pilha = []; depois(); } else voltar();
  },
  nivel(v) {
    const n = Number(v);
    if (n <= app.estado.nivel) { mudarNivel(n); app.tela.subir = null; }
    else if (!emDoisAgora()) app.tela.subir = n;
    else if (pedidoDeNivel()?.de === 1 - app.dupla.lado && pedidoDeNivel().nivel === n) mudarNivel(n, { osDois: true });   // o outro já tinha pedido este
    else { pedirNivel(n); app.tela.aoAlto = true; anunciar(`Falta ${oOutro().toLowerCase()} dizer sim no outro aparelho.`); }
  },
  "subir-sim"() { mudarNivel(app.tela.subir, { osDois: true }); app.tela.subir = null; },
  "subir-nao"() { app.tela.subir = null; },
  dia(v) { app.tela.dia = Number(v); },
  "vigilia-semana"() { if (app.tela.dia === undefined || !lido("hora-vigilia") || !mudarPagina(m.marcarVigilia(pg(), app.tela.dia, lido("hora-vigilia")))) erro("Escolham o dia da semana e a hora."); else app.tela.erro = ""; },
  "guardar-mudou"() {
    const texto = lido("mudou");
    mudarPagina(m.escreverMudou(pg(), texto));
    app.tela.salvo = true;
    app.tela.aviso = "";
    anunciar(telas.GUARDADO());
  },
  cumpriu(v) { const [tipo, i] = v.split("-"); return cumprir(tipo, Number(i), { sim: true }); },
  "ainda-nao"(v) { app.tela.remarcar = v; },
  remarcar(v) {
    const [tipo, i] = v.split("-");
    if (!m.dataValida(lido("redata"), lido("rehora"))) return erro("Escolham o dia e a hora.");
    app.tela.remarcar = null;
    return cumprir(tipo, Number(i), { sim: false, data: lido("redata"), hora: lido("rehora") });
  },
  asos() { app.tela.asos = !app.tela.asos; },
  romper() {
    if (!app.tela.asos) return;
    const qual = qualLacre();
    // em dois aparelhos, um diz o sim no seu e o lacre só se rompe com o sim do outro
    if (!m.estaRompido(pg(), qual) && emDoisAgora() && pedidoDeAbrir(ano(), qual) !== 1 - app.dupla.lado) { pedirAbrir(ano(), qual); return; }
    if (!m.estaRompido(pg(), qual)) { mudarPagina(m.abrirEnvelope(pg(), { osDois: true, agora: Date.now(), qual })); if (app.dupla) pedirAbrir(null); }
    if (m.estaRompido(pg(), qual)) app.tela = { i: 0, jardim: app.tela.jardim };
  },
  "envelope-adiar"() { pedirAbrir(null); app.tela.asos = false; },
  antes() { app.tela.antes = true; },
  "antes-nao"() { app.tela.antes = false; },
  "antes-sim"() { trazerDeAntes(); sujarTodas(); app.tela.antes = false; anunciar("A partida deste aparelho voltou."); },
  "j-ant"() { calar(); app.tela.i = Math.max(0, app.tela.i - 1); },
  "j-prox"() { calar(); app.tela.i = Math.min(C()[qualLacre()].cartas.length - 1, app.tela.i + 1); },
  letra(v) { mudar(m.ajustar(app.estado, { letra: Number(v) })); },
  // o toque que liga as vozes é o que acorda o som no iPad: a primeira carta já sai falada
  voz() { mudar(m.ajustar(app.estado, { voz: !app.estado.ajustes.voz })); calar(); acordarSom(); if (app.estado.ajustes.voz) voz.prepararVoz(); },
  mesa3d() { mudar(m.ajustar(app.estado, { mesa3d: app.estado.ajustes.mesa3d === false })); },
  "vista-mesa"() { const vistas = [mesa3d.vistaDe(0), mesa3d.vistaDe(1)]; const q = quemOlha(); vistas[q] = vistas[q] === "toda" ? "perto" : "toda"; mudar(m.ajustar(app.estado, { vistas })); },
  som() { mudar(m.ajustar(app.estado, { som: !app.estado.ajustes.som })); acordarSom(); setTimeout(() => tocar("semente"), 60); },
  contraste() { mudar(m.ajustar(app.estado, { contraste: !app.estado.ajustes.contraste })); },
  apagar() { app.tela.apagar = true; },
  "apagar-nao"() { app.tela.apagar = false; },
  async "apagar-sim"() {
    await desfazerLigacao({ mesmoSemRede: true });
    if (PEDE_CONTA) { await sairDaConta(); esquecerConta(); }
    for (const k of [CHAVE, CHAVE_JORNADA, CHAVE_DUPLA, CHAVE_ANTES, CHAVE_ANTIGA, CHAVE_TEXTOS, CHAVE_FOTOS, CHAVE_RASCUNHOS, CHAVE_QUEBRADA]) gravar(k, null);
    app.estado = m.estadoInicial();
    app.textos = {};
    app.fotos = {};
    app.rascunhos = {};
    app.quebrada = false;
    app.veioDaJornada = false;
    inicio();
    anunciar(ler(CHAVE_SAIR) ? "Tudo apagado neste aparelho. A ligação com o outro se desfaz quando a rede voltar." : "Tudo apagado.");
  },
};
// um aparelho de cada um, com a partida a dois valendo ou ainda por começar
const emDoisAgora = () => Boolean(app.dupla && !app.dupla.soAqui);
const naPartida = () => ["mesa", "derrubar"].includes(app.vista);
const acaoDe = (nome) => (naPartida() ? ACOES_MESA[nome] : null) ?? ACOES[nome] ?? ACOES_MESA[nome] ?? ACOES_DUPLA[nome];
let ocupado = false;
// Toque duplo vale um só: o segundo, no mesmo lugar e em menos de meio segundo, cairia no botão da tela que acabou de chegar.
const DUPLO = 450, PERTO = 40;
const FOLHEAR = 200;       // folhear o envelope é tocar seguido no mesmo botão: ali só o toque que quicou não vale
let toqueDeAntes = { x: 0, y: 0, quando: -DUPLO, acao: "" };
function toqueRepetido(ev, acao) {
  const janela = /^j-(ant|prox)$/.test(acao) && acao === toqueDeAntes.acao ? FOLHEAR : DUPLO;
  const dedo = ev.detail > 0 && (ev.pointerType ? ev.pointerType !== "mouse" : matchMedia("(pointer: coarse)").matches);
  const repetido = (ev.detail > 1 || dedo) && ev.timeStamp - toqueDeAntes.quando < janela && Math.hypot(ev.clientX - toqueDeAntes.x, ev.clientY - toqueDeAntes.y) < PERTO;
  if (!repetido) toqueDeAntes = { x: ev.clientX, y: ev.clientY, quando: ev.timeStamp, acao };
  return repetido;
}
let abrindo = null;       // na primeira vez, a capa aparece antes de as outras temporadas chegarem
raiz.addEventListener("pointerdown", acordarSom, { passive: true });
raiz.addEventListener("click", async (ev) => {
  const alvo = ev.target.closest("[data-a]");
  if (raiz.querySelector(".andando") && !alvo) { app.tela.vezDe = undefined; desenhar(); return; }   // tocar na tela pula a animação
  // na mesa em 3D, tocar nos canteiros abre o Mapa, como no tabuleiro de sempre, e tocar no envelope abre o envelope
  if (!alvo && raiz.querySelector(".na-mesa-3d") && ev.target.closest(".mesa")) { const o = mesa3d.noPonto(ev.clientX, ev.clientY); if (o === "canteiros") raiz.querySelector(".faixa-canteiros, .toque-mapa")?.click(); if (o === "envelope") { ACOES.envelope(); desenhar(); } return; }
  if (!alvo || alvo.disabled || ocupado || toqueRepetido(ev, alvo.dataset.a)) return;
  if (abrindo) { ocupado = true; alvo.setAttribute("aria-busy", "true"); const veio = await abrindo; ocupado = false; if (!veio) return; }
  if ("chegou" in raiz.dataset && !["sair", "ajuda", "chao"].includes(alvo.dataset.a)) return;   // o dedo já vinha descendo na tela de antes
  if (alcancar()) return;   // a tela estava velha: mostra a de agora e espera outro toque
  const { a: acao, v } = alvo.dataset;
  app.toque = centro(alvo);
  app.origem = null;
  if (acao === "ouvir") return ouvir();
  if (acao === "guardar") { guardar(); acertarHistorico(); return; }
  if (acao === "destapar") { destapar(); acertarHistorico(); return; }
  if (acao === "jogar" || acao === "ligar") { comChao(() => acaoDe(acao)(v)); desenhar(); return; }
  if (naPartida() && !podeTocar(acao, v)) return;          // em dois aparelhos, cada um toca só no que é seu
  const r = acaoDe(acao)(v);
  if (r?.then) { ocupado = true; try { await r; } finally { ocupado = false; } }
  if (naPartida()) marcarQueAndou();
  desenhar();
});
raiz.addEventListener("input", (ev) => {
  if (!ev.target.name) return;
  app.tela.campos = { ...app.tela.campos, [ev.target.name]: ev.target.value };
  if (ev.target.maxLength > 0) ajustarCampos();
  // o que se digita no jogo e na Caderneta não se perde se a tela mudar, ou o app fechar, no meio da frase
  if (((app.vista === "mesa" && app.dupla) || ["linha", "noite"].includes(ev.target.name)) && !["date", "time"].includes(ev.target.type)) rascunhar(ev.target.name, ev.target.value);
});
// na conta, o Enter do teclado vale o botão da tela
raiz.addEventListener("keydown", (ev) => { if (app.vista === "conta" && ev.key === "Enter" && ev.target.name) { ev.preventDefault(); raiz.querySelector(".pe .botao")?.click(); } });
raiz.addEventListener("change", (ev) => { if (ev.target.name) app.tela.campos = { ...app.tela.campos, [ev.target.name]: ev.target.value }; });
// no Safari do iPhone, quando o teclado fecha, os botões presos embaixo aparecem no lugar certo, mas o toque os atravessa e cai no tabuleiro: refaz-se o lugar deles
window.visualViewport?.addEventListener("resize", () => {
  const pe = raiz.querySelector(".mesa > .pe");
  if (!pe) return;
  pe.style.position = "static";
  void pe.offsetHeight;
  pe.style.position = "";
});
window.addEventListener("resize", () => { caberTabuleiro(); const o = raiz.querySelector("#obra"); if (o) { const n = Number(o.dataset.nova) || 0; desenharCasa(o, { feitas: construidas(), nova: n, ...jeitoDaCasa(o) }); } });

// ------------------------------------------------------ voltar do aparelho --
// O app é uma página só. Para o botão (ou o gesto) de voltar do aparelho não fechar o jogo no meio, cada tela aberta
// acima da capa vale uma entrada no histórico do navegador. Voltar pelo aparelho faz o mesmo que o "Voltar" da tela.
// Na capa não sobra entrada nenhuma: ali o voltar do aparelho sai do app, como em qualquer aplicativo.
// As entradas só guardam um número (o degrau). Nenhuma tela é reaberta pelo "avançar" do navegador.
// o erro de um vídeo não sobe pela página: é ouvido na descida
raiz.addEventListener("error", (ev) => { if (ev.target.localName === "video") { const a = raiz.querySelector(".sem-video"); if (a) a.hidden = false; } }, true);
let degrau = Number(history.state?.degrau) || 0;   // em que entrada do histórico o app está (0 = a da capa)
let viajando = 0;                                  // history.go() do próprio app que ainda não chegou
let espera = 0;
try { history.scrollRestoration = "manual"; } catch { /* navegador antigo: segue sem */ }

// quantas telas estão abertas acima da capa
function profundidade() {
  return app.pilha.length + (raiz.querySelector(".guardado") ? 1 : 0);
}
// deixa o histórico com tantas entradas quantas telas abertas
function acertarHistorico() {
  if (viajando) return;   // uma volta do próprio app está a caminho: quando chegar, acerta de novo
  const alvo = profundidade();
  try {
    for (; degrau < alvo; degrau += 1) history.pushState({ degrau: degrau + 1 }, "");
    if (degrau > alvo) {
      const passos = alvo - degrau;
      degrau = alvo;
      viajando = 1;
      history.go(passos);
      // se o navegador não avisar a chegada, não fica esperando para sempre
      clearTimeout(espera);
      espera = setTimeout(() => { if (viajando) { viajando = 0; degrau = Number(history.state?.degrau) || 0; acertarHistorico(); } }, 1500);
    }
  } catch { /* navegador que recusa o histórico: o jogo segue, só sem o voltar do aparelho */ }
}
// fecha telas até sobrar "alvo" abertas: a tampa do celular guardado primeiro, depois o mesmo caminho do "Voltar"
function recuarAte(alvo) {
  let mudou = false;
  for (let i = 0; i < 12 && profundidade() > alvo; i += 1) {
    if (raiz.querySelector(".guardado")) destapar();
    else { calar(); voltar(); mudou = true; }
  }
  if (mudou) desenhar();
}
window.addEventListener("popstate", () => {
  const onde = Number(history.state?.degrau) || 0;
  degrau = onde;
  if (viajando) { viajando = 0; clearTimeout(espera); }   // foi o próprio app que andou no histórico
  else if (app.estado) recuarAte(onde);                    // foi o aparelho
  acertarHistorico();
});

// ------------------------------------------------- versão nova do aplicativo --
// A casca nova fica guardada ao lado e só passa a valer na capa, nunca no meio de uma carta. A partida está gravada.
let registro = null;
function atualizarSeDer() { if (app.vista === "abertura") registro?.active?.postMessage({ tipo: "aplicar" }); }
async function ligarCasca() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("message", (ev) => { if (ev.data?.tipo === "aplicada" && ev.data.mudou && app.vista === "abertura") location.reload(); });
  try {
    await navigator.serviceWorker.register("sw.js");
    registro = await navigator.serviceWorker.ready;
    atualizarSeDer();
    registro.addEventListener("updatefound", () => {
      const novo = registro.installing;
      novo?.addEventListener("statechange", () => { if (novo.state === "activated") atualizarSeDer(); });
    });
  } catch { /* sem service worker o jogo funciona, só não abre sem internet */ }
}

// ------------------------------------------- o jogo aberto em duas janelas --
const lerTextos = () => {
  try { app.textos = JSON.parse(ler(CHAVE_TEXTOS)) ?? {}; } catch { app.textos = {}; }
  lerFotos();
  try { app.rascunhos = JSON.parse(ler(CHAVE_RASCUNHOS)) ?? {}; } catch { app.rascunhos = {}; }
};
const chegaramTodas = () => m.TEMPORADAS.every((t) => app.conteudo[t]);
function alcancar() {
  if (!app.estado || !chegaramTodas()) return false;      // com as cartas ainda a caminho, não há o que redesenhar
  const [estado, textos] = [CHAVE, CHAVE_TEXTOS].map(mudouPorFora);
  if (!estado && !textos) return false;
  if (estado) app.estado = m.restaurar(ler(CHAVE));
  if (textos) lerTextos();
  if (app.vista === "mesa") app.tela = {};   // o que se escolhia ali era da carta antiga
  desenhar();
  return true;
}
window.addEventListener("storage", (ev) => { if (ev.key === CHAVE_FOTOS) { lerFotos(); if (chegaramTodas()) desenhar(); } else alcancar(); });
window.addEventListener("pageshow", alcancar);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") alcancar(); });

async function iniciar() {
  const novo = ![CHAVE, CHAVE_JORNADA, CHAVE_TEXTOS].some(ler) && !codigoDoEndereco();
  app.estado = m.restaurar(ler(CHAVE));
  lerTextos();
  const buscar = async (t) => { const r = await fetch(`temporadas/t${t}.json`); if (!r.ok) throw new Error(r.status); app.conteudo[t] = await r.json(); };
  const naoVeio = () => { raiz.innerHTML = '<p class="carregando">Não foi possível abrir as cartas. Tentem de novo.</p>'; return false; };
  // Quem abre pela primeira vez vê a capa e o botão assim que a primeira temporada chega; as outras vêm enquanto se lê a capa.
  const primeira = buscar(1);
  const resto = () => Promise.all(m.TEMPORADAS.slice(1).map(buscar));
  if (novo) {
    try { await primeira; } catch { return naoVeio(); }
    abrindo = resto().then(() => true, naoVeio);
    desenhar();
    const veio = await abrindo;
    abrindo = null;
    if (!veio) return;
  } else {
    try { await Promise.all([primeira, resto()]); } catch { return naoVeio(); }
  }
  window.speechSynthesis?.getVoices();
  if (app.estado.ajustes.voz) voz.prepararVoz();      // a lista das falas chega enquanto se lê a capa
  const ligando = iniciarLigacao(chegou);
  if (!app.textos.andou) marcarQueAndou();      // a semana começa a contar da primeira vez que o app abre
  const codigo = codigoDoEndereco();
  desenhar();
  ligarCasca();
  if (await conferirConta()) desenhar();
  await ligando;
  if (codigo) chegouPelaCamera(codigo);
}
// ------------------------------------------------ o que chega do outro aparelho
const A_CAMINHO = 700;             // depois que a tela muda pela mão do outro, o toque que já vinha descendo não vale
let soltaOToque = 0;
function seguraOToque() { raiz.dataset.chegou = ""; clearTimeout(soltaOToque); soltaOToque = setTimeout(() => { delete raiz.dataset.chegou; }, A_CAMINHO); }
// `x`: a página que o outro mandou ({ t, antes, pagina, lance, juntar, mostrada }); sem ela, mudou só a ligação, o nível ou um pedido
function chegou(x) {
  if (!chegaramTodas()) return;
  const andando = Boolean(raiz.querySelector(".andando"));
  const chave = x?.antes?.partida ? chaveDaMesa(x.t, x.antes) : "";
  const naTela = app.vista === "mesa" && x?.t === ano() ? [...raiz.querySelectorAll("[name]")].map((c) => c.name) : [];
  const mudou = x ? chegouJogada(x) : ligaram();
  if (riscando()) return;                                 // com o dedo no papel de assinar, a tela espera ele levantar
  if (andando && !mudou && app.vista === "mesa") return;  // o peão termina de andar, e a tela seguinte já sai em dia
  desenhar();
  if (mudou) seguraOToque();
  if (chave) recolherSobra(x, chave, naTela);
  if (x?.perdi) recolherOQuePerdeu(x);
}
// Os dois guardaram um texto no mesmo instante, e vale o que chegou primeiro: o daqui não some, vai para a Caderneta, só neste aparelho.
const escritosDaPagina = (p) => [...p.linhas.map((l) => l.texto), ...p.noites.map((n) => n.frase), p.mudou, ...(p.registro.bilhetes ?? []).map((b) => b.texto), ...(p.registro.memorias ?? [])].filter((s) => typeof s === "string" && s.trim());
function recolherOQuePerdeu({ t, antes, pagina }) {
  const ficou = new Set(escritosDaPagina(pagina));
  const meus = escritosDaPagina(antes).filter((s) => !ficou.has(s));
  for (const s of meus) guardarSobra(t, s);
  if (!meus.length) return;
  app.tela.salvo = false;
  app.tela.aviso = `${oOutro()} guardou primeiro. O que você escreveu foi para a Caderneta, só para você.`;
  anunciar(app.tela.aviso);
  desenhar();
}
// O que se digitou aqui e a tela nova não pede mais: não se perde, vai para a Caderneta, só neste aparelho. Vale também para o que estava
// no rascunho com o app fechado, ou em outra tela. Fica de fora o que já entrou na página e a linha que o outro leu antes de escolher.
function recolherSobra({ t, pagina, mostrada }, chave, naTela) {
  const virou = !pagina.partida || chaveDaMesa(t, pagina) !== chave;
  const entrou = (x) => x === mostrada || pagina.linhas.some((l) => l.texto === x);
  const sumiu = (nome) => virou || (naTela.includes(nome) && !raiz.querySelector(`[name="${nome}"]`));
  const sobrou = Object.entries(app.rascunhos[chave] ?? {}).filter(([nome, x]) => x.trim() && !entrou(x.trim()) && sumiu(nome));
  for (const [, x] of sobrou) guardarSobra(t, x);
  if (virou) largarRascunho(chave); else for (const [nome] of sobrou) largarRascunho(chave, nome);
  if (sobrou.length) contarDaSobra();
}
function contarDaSobra() {
  const frase = "O que você estava escrevendo foi para a Caderneta, só para você.";
  if (app.vista === "mesa" && pg()?.partida?.fase === "rolar") app.tela.recado = `${app.tela.recado ?? ""} ${frase}`.trim(); else app.tela.aviso = frase;
  anunciar(frase);
  if (!raiz.querySelector(".andando")) desenhar();        // com o peão andando, a tela seguinte já sai com ela
}
// o outro entrou com o código: a tela do código dá lugar ao jogo
function ligaram() {
  const agora = app.acabouDeLigar && app.vista === "ligar";
  app.acabouDeLigar = false;
  if (agora) chegaram();
  return Boolean(agora);
}
// Devolve true se a tela daqui mudou por causa do que o outro fez.
function chegouJogada({ t, antes, pagina, lance, juntar, mostrada }) {
  const p = pagina.partida;
  const comecou = p && !antes.partida;
  app.dupla.la = lance || comecou || (p && JSON.stringify(p) !== JSON.stringify(antes.partida)) ? t : app.dupla.la;      // onde o outro está jogando
  if (comecou && ["casa", "temporada", "nivel", "ligar"].includes(app.vista)) {
    mudarAno(t);
    entrarEm("mesa");
    if (!juntar) app.tela.recado = `${oOutro()} abriu a partida.`;
    return true;
  }
  if (t !== ano()) return false;
  if (!p && antes.partida && ["mesa", "derrubar", "regras-da-mesa", "nivel"].includes(app.vista)) {
    entrarEm("casa", []);
    app.tela.aviso = juntar ? "Os dois aparelhos se ligaram, e ficou o jogo que estava mais adiantado." : `${oOutro()} encerrou a partida. O que vocês escreveram está na Caderneta.`;
    anunciar(app.tela.aviso);
    return true;
  }
  if (app.vista !== "mesa" || !p || !antes.partida || !jaViuARegra(t, "mesa")) return false;
  const de = antes.partida;
  if (!lance && chaveDaMesa(t, antes) === chaveDaMesa(t, pagina) && linhaMostrada() !== mostrada) app.tela.aoAlto = true;     // a linha chegou, ou voltou para mudar
  if (!lance && chaveDaMesa(t, antes) === chaveDaMesa(t, pagina)) return false;     // a mesma tela, com uma assinatura, uma ficha ou uma linha a mais
  app.tela = { recado: lance?.recado ?? "" };
  if (!juntar && (lance?.dado || p.casa !== de.casa)) app.tela.andar = { de: de.casa, para: p.casa, dado: lance?.dado ?? null, vez: lance?.vez ?? de.vez };
  contarEmVoz(de, app.tela.recado);
  return true;
}
// A câmera abriu o endereço com o código: o app leva até a tela certa, com as letras no lugar. Quem liga é o toque da pessoa.
function chegouPelaCamera(codigo) {
  if (!app.servidor || guardada()) return;
  if (app.dupla) { entrarEm("ligar", ["casa"]); erro("Este aparelho já está ligado a outro. Para ligar a um diferente, primeiro desfaçam esta ligação."); return desenhar(); }
  if (app.esperando?.codigo === codigo) return;                    // é o quadrado deste mesmo celular
  comChao(() => { entrarEm("ligar", ["casa"]); app.tela = { passo: "codigo", daCamera: true, campos: { codigo } }; });
  desenhar();
}
window.addEventListener("hashchange", () => { const c = codigoDoEndereco(); if (c && app.estado) chegouPelaCamera(c); });
app.desenhar = desenhar;
ligarAssinatura(raiz);
iniciar();
