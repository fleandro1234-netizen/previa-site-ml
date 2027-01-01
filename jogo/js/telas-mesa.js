// A partida na mesa: uma tela por fase do motor. Um aparelho para os dois, ou um para cada um: as telas são as mesmas, e em
// dois aparelhos telas-dupla.js tira do aparelho de quem espera o que é do outro.
import * as m from "../motor.mjs";
import { app, ano, C, pg, esc, frase, icone, naipe, nomeNaipe, legenda, botao, link, letreiro, medalha, bola, faceDado, barra, pagina, faixa, versoDaCarta, painel, marcas, quantas, plantou, campo, lido, dataEHora, escolha, confirmarAntes, noMenu, noAlto, casaCheia, comQue, verMaior,
  recadoDeErro, hoje, dataLonga, dataCurta, hora, quando, proximaVez, tipoDoCartao, carta as textoDe, siglaDe, lista, nomeMuro, ladrao, nomeDoEnvelope, nomeVez, quemE, donoDe, semNome, paraQuem, lerAqui, letraMaior, porExtenso, jaViuARegra, regraDoAno, LADO, SEMANA, FICHA } from "./pecas.js";
import * as D from "./desenhos.js";
import { tabuleiro, tipoDe, murosNoTabuleiro, pecasNoTabuleiro, pratosNoTabuleiro } from "./tabuleiro.js";
import * as mesa3d from "./mesa.js";
import { confirmaSubida, estaAberta, osCheios, pilulaDeConversa, linkDeConversa } from "./telas.js";
import { rodada, PLANTAR, PLANTA, FALTA_LINHA, linhaEmBranco, linhaNaFolha, lugarDaFicha, paginaDaNoite } from "./caderneta.js";
import { mudarPagina, ir, inicio, entrarEm, anunciar, calar, erro, largarRascunho, guardarTexto } from "./nucleo.js";
import { rubrica, folhaDeAssinar } from "./papel.js";
import { tracosDe } from "./escritos.js";
import { tocar } from "./som.js";
import { emDupla, quemOlha, destaTela, oOutro, doOutro } from "./telas-dupla.js";
import { contarLance, valeJunto, linhaMostrada, mostrarLinha, pedidoDeAbrir, pedirAbrir } from "./dupla.js";

const P = () => pg().partida;
const baralho = () => Object.fromEntries([...C().naipes.map((n) => [n.id, C().cartas[n.id].map((c) => c.id)]), ["ESPELHO", C().espelho.cartas.map((c) => c.id)]]);
// o que a pessoa precisa saber e a tela não diria sozinha vai no alto dela; no tabuleiro, vai na linha do recado
const comAviso = (h) => (app.tela.aviso ? h.replace(/<main[^>]*>/, (x) => `${x}<p class="escrito" role="status">${esc(app.tela.aviso)}</p>`) : h);
const tela = (conteudo, extra = {}) => pagina(comAviso(conteudo), { t: ano(), cabeca: barra(noMenu("voltar", "Sair"), noMenu("video", "Vídeos")), ...extra });
const outro = (i) => 1 - i;
// A folha que sobe: o que se escreve, se escolhe ou se lê no meio da rodada vem por cima do tabuleiro, que continua à vista
// atrás. Ela tem a altura do que traz; o resto da tela é tabuleiro.
const sobre = (miolo, extra = {}) => {
  const p = P();
  return tela(`
    <div class="tras" inert aria-hidden="true">${tabuleiro(ano(), { casa: p.casa, fichas: p.sementes, encheu: pg().mapa, extra: extraNoTabuleiro() })}</div>
    <main class="meio folha-sobe">${miolo}</main>`, { classe: "com-folha", ...extra });
};

// ------------------------------------------------ a regra do ano, à vista ---
const extraNoTabuleiro = () => {
  const a = pg();
  const x = P().x;
  if (a.t === 2) return murosNoTabuleiro(x.muros.map((w) => nomeMuro(w.id)));
  if (a.t === 3) return pecasNoTabuleiro(m.armadura(a).map(({ naipe: n, vestida }) => ({ vestida, trancada: x.abertos.some((id) => m.LADROES[id] === n) })));
  if (a.t === 4) return pratosNoTabuleiro(a.registro.mesa);
  return "";
};
export function resumoDoAno() {
  const a = pg();
  const x = P().x;
  if (a.t === 2) return x.muros.length ? `${x.muros.length === 1 ? "Um muro" : `${x.muros.length} muros`} em pé: ${lista(x.muros.map((w) => nomeMuro(w.id)))}` : "Nenhum muro em pé";
  if (a.t === 3) return x.abertos.length ? `${x.abertos.length === 1 ? "Um Ladrão aberto" : `${x.abertos.length} Ladrões abertos`}: ${lista(x.abertos.map((id) => ladrao(id).nome))}` : "Nenhum Ladrão aberto";
  if (a.t === 4) { const n = a.registro.mesa.filter(m.sentado).length; return n ? `${n === 1 ? "Um lugar sentado" : `${n} lugares sentados`} na Mesa` : "Ninguém sentado na Mesa ainda"; }
  if (a.t === 5) { const n = Math.min(6, a.registro.memorias.length + x.ancoras); return `${n === 1 ? "Uma âncora segura" : `${n} âncoras seguram`} o peão`; }
  if (a.t === 6) { const n = a.registro.bilhetes.length; return `${n === 0 ? "Nenhum bilhete" : n === 1 ? "Um bilhete" : `${n} bilhetes`} na cadeira${n < m.BILHETES ? `, de ${m.BILHETES}` : ""}`; }
  return "";
}

// --------------------------------------------------------------- a trilha ---
export const nomeDaCasa = (casa) => (casa > m.CASAS ? "No Altar" : `Casa ${casa}, ${nomeNaipe(tipoDe(ano(), casa))}`);
// enquanto o peão anda, a barra vira a bandeja: o dado que saiu e as casas que faltam, acendendo uma a uma
function bandeja({ dado, casas, mare: daMare }) {
  const n = Math.abs(casas);
  const diz = daMare ? (n ? `A maré leva ${n === 1 ? "uma casa" : `${n} casas`}` : "As âncoras seguraram") : dado ? `Saiu ${dado}` : casas > 0 ? `Andam ${n}` : `Voltam ${n}`;
  return `<div class="bandeja ${dado ? "" : "saiu"}" aria-hidden="true">${dado ? '<span class="vaga-dado"></span>' : ""}<p><strong>${diz}</strong><span class="contadas">${"<i></i>".repeat(n)}</span></p></div>`;
}
export function trilha({ casa = P().casa, andando = null } = {}) {
  const t = ano();
  const p = P();
  const { estado, tela: s } = app;
  const podeAto = t === 2 && p.fase === "rolar" && p.x.muros.some((_, i) => m.podeDerrubar(pg(), i));
  const acoes = andando ? bandeja(andando) : s.nossoDado
    ? `<p id="rot-dado">Quanto saiu no dado de vocês?</p>
       <div class="dado" role="group" aria-labelledby="rot-dado">${[1, 2, 3, 4, 5, 6].map((d) => `<button type="button" data-a="passos" data-v="${d}" aria-label="${d}">${faceDado(d)}</button>`).join("")}</div>
       ${botao("nosso-nao", "Voltar ao dado do app", "", "contorno")}`
    : `<div class="rolagem">${botao("rolar", `${faceDado(5)}Rolar o dado`)}${botao("nosso", "Nosso dado", 'aria-label="Usamos nosso dado"', "contorno")}${podeAto ? botao("derrubar", '<span>Derrubar um muro<span class="antes"> antes</span></span>', "", "contorno derruba") : ""}</div>`;
  const nomeNivel = C().niveis[estado.nivel - 1].nome;
  const onde = nomeDaCasa(casa);
  return tela(`
    <main class="meio mesa ${andando ? "andando" : ""} ${s.grande ? "grande" : ""}">
      <div class="vez">
        <div class="quem"><h1 tabindex="-1">${nomeVez(s.vezDe ?? p.vez)}</h1><p>${onde}${s.recado && !andando ? `. ${esc(s.recado)}` : ""}</p></div>
        <button type="button" class="marcador" data-a="nivel-tela" aria-label="Nível ${estado.nivel}, ${nomeNivel}. Mudar"><b>${estado.nivel}</b><span>mudar nível</span></button>
      </div>
      ${t > 1 ? `<button type="button" class="linha-do-ano" data-a="do-ano"><strong>${C().regra}</strong><span>${resumoDoAno()}</span></button>${verMaior()}` : ""}
      ${tabuleiro(t, { casa, fichas: p.sementes, encheu: pg().mapa, extra: extraNoTabuleiro() })}
      <div class="pe">${andando ? "" : `<div class="pilulas"><button type="button" class="ver-mesa" data-a="voz" aria-pressed="${estado.ajustes.voz}">${estado.ajustes.voz ? "Vozes ligadas" : "Vozes desligadas"}</button>${mesa3d.ligada(t) ? `<button type="button" class="ver-mesa" data-a="vista-mesa">${mesa3d.vistaDe(quemOlha()) === "toda" ? "Ver de perto" : "Ver a mesa toda"}</button>` : ""}${s.passaram ? pilulaDeConversa() : ""}</div>`}${acoes}</div>
    </main>`, { classe: t > 1 ? "campo-do-ano escura" : "", cabeca: barra(noMenu("voltar", "Sair"), andando ? "" : `${noMenu("video", "Vídeos")}${noMenu("regras-da-mesa", "Regras")}`) });
}
// as regras ficam a um toque, em uma folha por cima do tabuleiro
export function regrasDaMesa() {
  const t = ano();
  const p = P();
  const adiante = [1, 2, 3, 4, 5, 6].map((d) => {
    const tipo = tipoDe(t, p.casa + d);
    return `<li class="n-${tipo}" aria-label="Se sair ${d}: ${nomeNaipe(tipo)}">${faceDado(d)}${icone(naipe(tipo).icone)}<span>${nomeNaipe(tipo)}</span></li>`;
  }).join("");
  return sobre(`
      <h1 tabindex="-1">As regras</h1>
      <p class="centro">${link("video", "Ver o vídeo desta temporada", `data-v="${t}"`)}</p>
      <h2>Daqui para a frente</h2>
      <ul class="adiante">${adiante}</ul>
      <h2>Cada rodada</h2>
      ${rodada(t)}
      <h2>As regras desta temporada</h2>
      <ol class="passos">${C().regras.map((r, i) => `<li>${bola(i + 1)}<span>${esc(r.replace("ele(a)", "o outro"))}</span></li>`).join("")}</ol>
      <div class="pe">${botao("voltar", "Voltar ao tabuleiro")}</div>`);
}

// ----------------------------------------------------------------- cartas ---
const extrasCarta = (funda = false) => `<div class="extras">${funda ? linkDeConversa() : ""}${app.estado.ajustes.voz ? link("ouvir", "Ouvir") : ""}${link("guardar", "Guardar o aparelho")}${letraMaior()}${link("caderneta", "Caderneta")}</div>`;

// os três níveis à vista, como na carta impressa: o de vocês em destaque; tocar em outro muda o nível
// quem responde é quem está na vez: a frase sai na forma certa, como a voz já lê
const deQuemResponde = (x) => (semNome() ? x : paraQuem(x, P().vez));
function niveisDaCarta(c) {
  return C().niveis.map((n) => {
    const nome = `<span class="rotulo">${bola(n.nivel)}${n.nome}</span>`;
    const texto = frase(deQuemResponde(c.niveis[n.nivel]));
    return n.nivel === app.estado.nivel
      ? `<div class="degrau atual pergunta" tabindex="-1" aria-current="true">${nome}<p>${texto}</p></div>`
      : `<button type="button" class="degrau outro-nivel" data-a="nivel" data-v="${n.nivel}" aria-label="Mudar para o nível ${n.nivel}, ${n.nome}">${nome}</button>`;
  }).join("");
}
const PLANTAM = { 1: "plantam 1 semente no canteiro", 2: "guardam uma pedra no naipe", 3: "prendem um rebite na peça", 4: "põem um lugar, sem pagar, no naipe", 5: "firmam uma âncora no naipe", 6: "enxertam um ramo no naipe" };

function carta() {
  const p = P();
  const t = ano();
  const tipo = p.carta.monte;
  const c = textoDe(tipo, p.carta.id);
  const espelho = tipo === "ESPELHO";
  const corpo = espelho
    ? `<div class="pergunta"><p>${frase(deQuemResponde(c.texto))}</p></div>
       <div class="como"><h2>Como funciona</h2><p>Responda pelo seu cônjuge, sem perguntar. Acertou? Andem 2 casas. Errou? O outro conta a resposta, e vocês ${PLANTAM[t]} que o outro escolher.</p>${C().espelho.fim ? `<p>${esc(C().espelho.fim)}</p>` : ""}</div>`
    : `<div class="degraus" role="group" aria-label="Os três níveis da carta">${niveisDaCarta(c)}</div>`;
  const funda = !espelho && c.pesado?.includes(app.estado.nivel);
  const cuidado = espelho ? "" : c.notas?.[app.estado.nivel];
  const nota = funda ? "Esta pergunta é funda. Se não for a hora, passem: não custa nada."
    : t === 5 && tipo === "TEMPESTADE" ? "Depois desta carta vem a Maré, respondida ou não."
      : t === 3 && p.x.abertos.some((id) => m.LADROES[id] === tipo) ? `Cumpram a carta e ${ladrao(p.x.abertos.find((id) => m.LADROES[id] === tipo)).nome} sai daqui.` : "";
  const acoes = espelho
    ? `<div class="par">${botao("acertou", "Acertou, andam 2")}${botao("errou", "Errou")}</div>${botao("passo", "Passo", "", "contorno")}`
    : `<div class="par">${botao("cumprir", "Cumprimos")}${botao("passo", "Passo", "", "contorno")}</div>${t === 6 && tipo !== "ENVIO" ? botao("cumprir", "Cumprimos, e vira bilhete", 'data-v="bilhete"', "contorno") : ""}`;
  return tela(`
    <p class="lance">${faceDado(p.dado)}<span>Saiu ${p.dado}: casa ${p.casa}</span><strong>${nomeVez(p.vez)}</strong></p>
    <main class="tela-carta n-${tipo}">
      <div class="papel">
        ${faixa(tipo, nomeNaipe(tipo), legenda(tipo))}
        <div class="corpo">
          ${corpo}
          ${app.tela.subir ? confirmaSubida(app.tela.subir) : ""}
          <div class="rodape-carta"><span>${esc(C().titulo)}</span><span>${siglaDe(p.carta.id)}</span></div>
        </div>
        ${versoDaCarta()}
      </div>
      <div class="acoes">${cuidado ? `<p class="nota centro cuidado">${esc(cuidado)}</p>` : ""}${nota ? `<p class="nota centro">${nota}</p>` : ""}${acoes}${extrasCarta(Boolean(funda || cuidado))}</div>
    </main>`, { classe: app.tela.entra ? "entra" : "" });
}

function espelhoConta() {
  const livres = m.naipesLivres(pg());
  const linhas = m.mapaDaPartida(pg()).map((l) => (livres.includes(l.naipe)
    ? painel(l.naipe, marcas(l.partida), { acao: "plantar", rotulo: `Escolher ${nomeNaipe(l.naipe)}. ${quantas(l.partida)} nesta partida` })
    : painel(l.naipe, `<span class="situacao">Trancada por um Ladrão</span>`, { rotulo: `${nomeNaipe(l.naipe)}, trancada por um Ladrão` }))).join("");
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">Agora ${semNome() ? "ele(a)" : LADO[outro(P().vez)].toLowerCase()} conta</h1>
      <p class="serif">Quem foi adivinhado conta a resposta. Quem errou repete o que ouviu. Depois, quem contou escolhe onde ${PLANTAR[ano()]}.</p>
      ${C().espelho.fim ? `<p>${esc(C().espelho.fim)}</p>` : ""}
      <ul class="canteiros">${linhas}</ul>
      <div class="pe">${botao("passo", livres.length ? "Passo" : "Seguir", "", "contorno")}</div>
    </main>`);
}

// -------------------------------------------------------- a linha da carta ---
// Cumpriu a carta, abre a Caderneta. Quem ouviu escreve; quem respondeu lê, diz se é isso e planta com o próprio toque.
function linha() {
  const p = P();
  const t = ano();
  const { naipe: n, nivel, de } = p.linha;
  const espelho = p.carta.monte === "ESPELHO";
  const c = textoDe(p.carta.monte, p.carta.id);
  const pergunta = deQuemResponde(espelho ? c.texto : c.niveis[nivel]);      // como a carta acabou de dizer
  const ouviu = espelho || tipoDoCartao(pergunta) === "ouvir";
  const preso = t === 3 && !espelho && p.x.abertos.find((id) => m.LADROES[id] === n);
  const mesa = t === 4 && !espelho;
  const leva = preso ? `expulsa ${ladrao(preso).nome}` : mesa ? "leva a ficha para a Mesa" : PLANTA[t];
  const ficha = preso || mesa ? botao("plantar-linha", preso ? `Está escrito. ${ladrao(preso).nome} sai` : "Está escrito. Ir para a Mesa") : lugarDaFicha(n, t, p.sementes[n]);
  const rotulo = ouviu ? "O que eu ouvi" : "O que vivemos agora";
  if (emDupla()) return linhaADois({ t, n, de, pergunta, ouviu, leva, ficha, rotulo, espelho });
  return sobre(`
      <h1 tabindex="-1">Na Caderneta</h1>
      <p class="serif">${ouviu ? "Escreve quem ouviu" : "Desta vez escreve"}: <strong>${quemE(outro(de)).toLowerCase()}</strong>. Quem respondeu lê em voz alta e, se for isso mesmo, ${leva}.</p>
      ${linhaEmBranco({ t, id: n, pergunta, rotulo })}
      ${recadoDeErro()}
      <div class="pe">${ficha}
        ${botao("plantar-linha", "Fica só entre nós", 'data-v="nossa"', "contorno")}
        <p class="nota centro">Uma linha basta. ${ondeFica()}, e dá para apagar.</p>
        <div class="extras">${link("voltar-a-carta", espelho ? "Trocar de naipe" : "Voltar à carta")}</div></div>`);
}
const ondeFica = () => (app.dupla ? "O texto fica nos aparelhos de vocês dois" : "O texto fica só neste aparelho");
// Em dois aparelhos: quem ouviu escreve no seu e mostra; a linha aparece no de quem respondeu, que lê e planta com o próprio toque.
function linhaADois({ t, n, de, pergunta, ouviu, leva, ficha, rotulo, espelho }) {
  const escrito = linhaMostrada();
  const souQuemEscreve = app.dupla.lado !== de;
  const nossa = botao("plantar-linha", "Fica só entre nós", 'data-v="nossa"', "contorno");
  const volta = `<div class="extras">${link("voltar-a-carta", espelho ? "Trocar de naipe" : "Voltar à carta")}</div>`;
  const ouvido = ouviu ? "o que ouviu" : "o que vocês viveram agora";
  const folha = (resto) => sobre(`<h1 tabindex="-1">Na Caderneta</h1>${resto}`);
  if (souQuemEscreve && !escrito) {
    return folha(`<p class="serif">${ouviu ? "Escreva" : "Desta vez, escreva"} ${ouvido}. ${oOutro()} lê no aparelho ${doOutro()} e, se for isso mesmo, ${leva}.</p>
      ${linhaEmBranco({ t, id: n, pergunta, rotulo })}${recadoDeErro()}
      <div class="pe">${botao("mostrar-linha", `Mostrar a ${oOutro().toLowerCase()}`)}${nossa}<p class="nota centro">Uma linha basta. ${ondeFica()}, e dá para apagar.</p>${volta}</div>`);
  }
  if (souQuemEscreve) {
    return folha(`<p class="serif">${oOutro()} está lendo. Se for isso mesmo, ${leva}.</p>
      ${linhaNaFolha({ t, id: n, pergunta, texto: escrito, legenda: "Você escreveu" })}
      <div class="pe">${link("mudar-linha", "Mudar o que escrevi")}</div>`);
  }
  if (!escrito) {
    return folha(`<p class="serif centro espere">${oOutro()} está escrevendo ${ouvido}.</p><div class="pe">${nossa}${volta}</div>`);
  }
  return folha(`<p class="serif">Leia em voz alta o que ${oOutro().toLowerCase()} escreveu. Se for isso mesmo, toque.</p>
      ${linhaNaFolha({ t, id: n, pergunta, texto: escrito, legenda: `${oOutro()} escreveu` })}
      <div class="pe">${ficha}${botao("nao-e-isso", "Não é bem isso", "", "contorno")}${nossa}</div>`);
}

// ---------------------------------------------------------- Altar e Pacto ---
// `leitor`: na jornada, o celular tem dono, e a frase vem na forma certa de quem lê
// cada temporada tem o seu desenho atrás do Altar: a trança, o sol, o escudo, a casa, a rocha e a coroa
export const papelDoAltar = (c, passo, { leitor = null, pacto = true } = {}) => `${D.altar({ t: ano() })}<div class="papel">
    <svg class="cruz" viewBox="-14 -20 28 40" aria-hidden="true" focusable="false"><path d="M-3.5 -19h7v9h9v6.5h-9v22h-7v-22h-9V-10h9z" fill="#D9AE45"/></svg>
    <h1 tabindex="-1">ALTAR</h1>
    <p class="sub">${esc(C().altar.titulo)} · ${passo + 1} de ${pacto ? 4 : 3}</p>
    <div class="pergunta"><h2 class="${c.titulo.length > 10 ? "titulo-longo" : ""}">${c.titulo}</h2><p>${frase(leitor === null ? c.texto : paraQuem(c.texto, leitor))}</p></div>
    ${lerAqui(c)}${c.nota ? `<p class="nota cuidado">${esc(c.nota)}</p>` : ""}
    ${passo === 0 && pacto ? `<p class="nota">O último passo é o Pacto: separem um papel de vocês e uma caneta.</p>` : ""}
  </div>`;
// Em dois aparelhos, o Altar só anda com o sim de cada um, e o "hoje ainda não" de um vale para os dois.
function altarADois() {
  const eu = app.dupla.lado, sim = pedidoDeAbrir(ano(), `altar-${P().altarPasso}`), nao = pedidoDeAbrir(ano(), "altar-nao");
  const so = app.dupla.junto ? "" : link("as-duas-vezes", "Jogar as duas vezes neste aparelho");
  if (nao !== null) return `<div class="confirma" role="group" aria-label="O Altar espera"><p>${nao === eu ? "" : `Para ${oOutro().toLowerCase()}, hoje ainda não. `}O Altar espera por vocês, sem data. A partida está guardada aqui.</p>${botao("sair", "Parar por hoje")}${nao === eu ? botao("altar-fica", "Ficar no Altar", "", "contorno") : so}</div>`;
  if (sim === eu) return `<p class="serif centro espere">Falta o sim ${doOutro()}, no aparelho ${doOutro()}.</p>${botao("altar-hoje-nao", "Hoje ainda não", "", "contorno")}${so}`;
  return `${sim === null ? "" : `<p class="serif centro espere">${oOutro()} já disse que cumpriu. Falta você.</p>`}<div class="par">${botao("altar", "Cumprimos")}${botao("altar-hoje-nao", "Hoje ainda não", "", "contorno")}</div>`;
}
function altar() {
  const p = P();
  const b = pg().registro.bilhetes;
  return tela(`
    <main class="altar">
      ${papelDoAltar(C().altar.cartas[p.altarPasso], p.altarPasso, { leitor: emDupla() ? app.dupla.lado : null, pacto: m.vemOPacto(pg()) })}
      ${ano() === 6 && p.altarPasso === 2 && b.length ? `<div class="papel-claro"><h2>Os bilhetes da cadeira</h2><ul class="fios registro">${b.map((x) => `<li>${esc(x.texto)}</li>`).join("")}</ul></div>` : ""}
      <div class="pe">
        ${emDupla() ? altarADois() : app.tela.altarEspera ? `<div class="confirma" role="group" aria-label="O Altar espera"><p>O Altar espera por vocês, sem data. A partida está guardada aqui.</p>${botao("sair", "Parar por hoje")}${botao("altar-fica", "Ficar no Altar", "", "contorno")}</div>`
    : `<div class="par">${botao("altar", "Cumprimos")}${botao("altar-hoje-nao", "Hoje ainda não", "", "contorno")}</div>`}
        <div class="extras no-chao">${app.estado.ajustes.voz ? link("ouvir", "Ouvir") : ""}${link("guardar", "Guardar o aparelho")}${letraMaior()}</div>
      </div>
    </main>`, { escura: true });
}

// o texto do Pacto: na última temporada, as trinta frases das seis
export function frasesDoPacto(t = ano(), { assinar = false } = {}) {
  const d = C(t);
  return `<p class="leitura">${frase(d.pacto.leitura)}</p>${lerAqui(d.pacto)}${assinar ? '<p class="leitura onde-assina">No fim da página, cada um assina.</p>' : ""}${asFrases(d, t)}`;
}
// O Pacto Final tem uma página por temporada: lê-se uma promessa de cada vez, e as assinaturas ficam na última.
export function folhasDoPacto(t = ano(), { assinar = false, naUltima = false } = {}) {
  const partes = C(t).pactoFinal;
  if (!partes) return { ultima: true, texto: frasesDoPacto(t, { assinar }), virar: "", volta: "" };
  const fim = partes.length - 1;
  const i = Math.min(fim, Math.max(0, app.tela.folhaPacto ?? (naUltima ? fim : 0)));
  const { titulo, frases } = partes[i];
  const volta = i ? botao("pacto-vira", "Página anterior", `data-v="${i - 1}"`, "contorno") : "";
  return { ultima: i === fim, volta,
    texto: `${i ? "" : `<p class="leitura">${frase(C(t).pacto.leitura)}</p>${lerAqui(C(t).pacto)}${assinar ? '<p class="leitura onde-assina">São seis páginas. Na última, cada um assina.</p>' : ""}`}<section class="promessas"><h2>${esc(titulo)}</h2>${frases.map((f) => `<p>${esc(f)}</p>`).join("")}</section><p class="nota qual-folha">Página ${i + 1} de ${fim + 1}</p>`,
    virar: i === fim ? "" : `<div class="par">${botao("pacto-vira", "Virar a página", `data-v="${i + 1}"`)}${volta}</div>` };
}
function asFrases(d, t) {
  const [primeira, ...resto] = d.pacto.frases;
  return t === 1 ? `<p class="primeira">${esc(primeira)}</p>${resto.map((l) => `<p>${esc(l)}</p>`).join("")}` : d.pacto.frases.map((l) => `<p>${esc(l)}</p>`).join("");
}
export const AINDA_SEM_SELO = '<img class="casal" src="img/casal-ouro.png" width="360" height="243" alt=""><p class="sub">assinamos hoje, juntos</p>';
export const tituloDoPacto = (t = ano()) => `<h1 tabindex="-1">${t === 1 ? letreiro("PACTO", "O PACTO") : esc(C(t).pacto.titulo)}</h1>`;
// `tracos`: a assinatura feita com o dedo entra no lugar da palavra "assinou"
export const assinaturas = ({ data = null, quem = [false, false], tracos = [] } = {}) => `<dl class="assinaturas">
    ${LADO.map((x, i) => { const pos = quem[i] || data; const r = pos ? rubrica(tracos[i]) : ""; return `<div><dd class="${pos ? "posta" : ""}">${r ? `${r}<span class="so-leitor">assinou</span>` : pos ? "assinou" : "assina no papel"}</dd><dt>${x.toUpperCase()}</dt></div>`; }).join("")}
    <div class="${data ? "so-leitor" : ""}"><dd>${data ? dataLonga(data) : "entra quando os dois assinarem"}</dd><dt>DATA</dt></div>
  </dl>`;
// o selo com a data entra quando os dois assinaram, na borda de baixo do papel
export const seloDoPacto = (data) => `<div class="selo" aria-hidden="true">${D.selo({ data: dataLonga(data).toUpperCase() })}</div>`;
export const diaDeOrar = (v) => (v
  ? `<p class="serif centro">Dia de orar juntos: ${SEMANA[v.dia]}, às ${hora(v.hora)}.</p>`
  : `<div class="papel-claro"><p>Este Pacto só vale com dia e hora escritos. Em que dia da semana vocês oram juntos?</p>
     <div class="escolhas dias">${SEMANA.map((d, i) => escolha("dia", i, d.replace("-feira", ""), String(app.tela.dia) === String(i))).join("")}</div>
     ${campo("hora-vigilia", "Hora", { tipo: "time" })}${recadoDeErro()}${botao("vigilia-semana", "Escrever o dia e a hora")}</div>`);

function pacto() {
  const a = pg();
  const { assinou } = P();
  const pronto = assinou.every(Boolean);
  const falta = a.t === 3 && !a.registro.vigilia;
  const folhas = folhasDoPacto(a.t, { assinar: !pronto, naUltima: assinou.some(Boolean) });
  if (!folhas.ultima) {
    return tela(`
    <main class="altar pacto">
      <div class="papel">${tituloDoPacto()}${folhas.texto}</div>
      <div class="pe">${folhas.virar}<div class="extras">${letraMaior()}</div></div>
    </main>`, { escura: true });
  }
  const seguir = a.t !== 6 ? "Ver a casa crescer" : a.registro.bilhetes.length ? "Reler os bilhetes" : "Seguir";
  return tela(`
    <main class="altar pacto">
      <div class="papel">
        ${tituloDoPacto()}
        ${folhas.texto}
        ${pronto ? "" : AINDA_SEM_SELO}
        ${assinaturas({ data: pronto ? a.pactoData : null, quem: assinou, tracos: tracosDe(a.t) })}
      </div>${pronto ? seloDoPacto(a.pactoData) : ""}
      <div class="pe">
        ${a.t === 3 ? diaDeOrar(a.registro.vigilia) : ""}
        <p class="nota">${a.t === 6 ? "Quem não jogou alguma temporada lê as promessas dela pela primeira vez, e assina as que puder assinar. " : ""}Assinem em um papel de vocês. Depois, cada um toca na sua linha.</p>
        ${pronto ? botao("pacto-feito", seguir)
    : app.tela.assinando !== undefined ? folhaDeAssinar(LADO[app.tela.assinando], app.dupla ? "Fica com o Pacto, na Caderneta dos dois aparelhos." : "Fica com o Pacto, na Caderneta deste aparelho.")
      : app.tela.semAssinar ? `<div class="confirma" role="group" aria-label="Ainda não vamos assinar"><p>O Pacto espera vocês na próxima partida, sem data. A casa cresce quando ele for assinado.</p>${botao("pacto-depois", "Terminar sem assinar", "", "contorno")}${botao("pacto-fica", "Ficar no Pacto")}</div>`
      : `<div class="par">${LADO.map((x, i) => botao("assina", assinou[i] ? `${x} assinou. Desfazer` : `${x} assina`, `data-v="${i}" ${falta ? "disabled" : ""}`, assinou[i] ? "contorno" : "")).join("")}</div>${falta ? "" : `<div class="extras">${LADO.map((x, i) => (assinou[i] ? "" : link("assinar-dedo", `${x}, ${comQue()}`, `data-v="${i}"`))).join("")}</div>`}${link("pacto-nao", "Ainda não vamos assinar")}`}
        ${folhas.volta}
        <div class="extras">${letraMaior()}</div>
      </div>
    </main>`, { escura: true });
}

// só um naipe ficou vazio: ele já vem marcado
const mesDaNoite = (vazios = m.mapaDaPartida(pg()).filter((l) => l.partida === 0).map((l) => l.naipe)) => app.tela.mes ?? (vazios.length === 1 ? vazios[0] : null);
function fim() {
  const a = pg();
  const d = C();
  const linhas = m.mapaDaPartida(a);
  const vazios = linhas.filter((l) => l.partida === 0).map((l) => l.naipe);
  const fem = ["fileira", "peça"].includes(d.lugar.um);
  const nomes = linhas.map((l) => {
    const situacao = l.partida > 0 ? quantas(l.partida) : l.saiu ? `sem ${d.ficha.uma} desta vez` : "não saiu carta";
    return painel(l.naipe, marcas(l.partida, situacao), { rotulo: `${nomeNaipe(l.naipe)}: ${situacao}` });
  }).join("");
  const abre = !a.envelopeAberto && !m.travaDoEnvelope(a, Date.now());
  const assinou = P().assinou.every(Boolean);
  const porEncher = m.canteirosQueFaltam(a.t, a.mapa);
  const cadeira = a.t === 6 ? ` A casa fica para ${esc(a.registro.cadeira || "quem Deus mandar")}.` : "";
  return tela(`
    <main class="${assinou ? "da-casa" : "meio"}">
      ${assinou ? `${casaCheia({ titulo: "A casa cresceu", nova: a.t, legenda: `A casa ganhou ${d.parte}`, texto: `Vocês assinaram o Pacto.<em>A casa ganhou ${d.parte}.${cadeira}</em>`,
    botoes: `${botao("descer", "Ver o mapa desta partida", 'data-v="o-mapa"')}${a.t === 6 ? outroDesenho() : ""}` })}<div class="meio"><h2 id="o-mapa" tabindex="-1">O mapa desta partida</h2>` : '<h1 tabindex="-1">O mapa desta partida</h1>'}
      ${assinou || a.pactoData ? "" : `<p class="serif centro">${porEncher.length ? `O Pacto aparece quando ${osCheios(a.t)}. Falta encher ${lista(porEncher.map((n) => `${nomeNaipe(n)} (${a.mapa[n]} de ${m.ABRE_ENVELOPE[a.t]})`))}. Joguem quantas noites quiserem.` : "O Pacto espera vocês na próxima partida. A casa cresce quando ele for assinado."}</p>`}
      <ul class="canteiros">${nomes}</ul>
      ${paginaDaNoite(a, { opcoes: vazios.length ? vazios : linhas.map((l) => l.naipe), vazio: vazios.length > 0, mes: mesDaNoite(vazios), hoje: hoje() })}${recadoDeErro()}
      ${abre ? `<h2>${nomeDoEnvelope()}</h2><p>${fem ? "As cinco estão cheias" : "Os cinco estão cheios"}. Rompam o lacre em casa, a sós.</p>${botao("envelope", "Ver o envelope", "", "contorno")}` : ""}${a.t > 1 && !a.jardimDoAno && !m.travaDoEnvelope(a, Date.now(), "jardim") ? `<h2>O JARDIM FECHADO</h2><p>O Jardim desta temporada também pode ser aberto, a sós, se os dois quiserem.</p>${botao("jardim", "Ver o Jardim", "", "contorno")}` : ""}
      <div class="pe">${app.tela.branco && !P().pagina
    ? `<div class="confirma" role="group" aria-label="A página está em branco"><p>A página desta noite ainda está em branco.</p>${botao("preencher", "Preencher agora")}${botao("terminar", "Deixar em branco hoje", 'data-v="branco"', "contorno")}</div>`
    : `${botao("terminar", "Terminar a partida", "", P().pagina ? "" : "contorno")}${botao("caderneta", "Ver a Caderneta", "", "contorno")}`}</div>
    ${assinou ? "</div>" : ""}</main>`, assinou ? { cabeca: "" } : {});
}

// ------------------------------------------------------------ carta de retorno
function retorno() {
  const de = P().retorno[0];
  const texto = C().retorno.find((r) => r.de === de)?.texto ?? "";
  return tela(`
    <main class="tela-carta n-SELADO">
      <div class="papel">${faixa("SELADO", "CARTA DE RETORNO", esc(C(de).titulo))}
        <div class="corpo"><div class="pergunta"><p>${frase(texto)}</p></div><div class="rodape-carta"><span>${esc(C().titulo)}</span><span>antes do primeiro dado</span></div></div></div>
      <div class="acoes">${botao("retorno-lido", "Já conversamos")}${botao("retorno-lido", "Passo", "", "contorno")}</div>
    </main>`);
}

// ------------------------------------------------------- T2: o Sol e os Muros
export const listaDeMuros = (acao, extra = "") => `<ul class="muros">${C(2).muros.map((w) => `<li><button type="button" class="muro" data-a="${acao}" data-v="${w.id}"><strong>${w.nome}</strong><em>${esc(w.aparece)}</em></button></li>`).join("")}${extra}</ul>`;
export const atosDosMuros = (muros, { acao, rotulo = "Fiz o gesto", pode = () => true, dono }) => `<ul class="atos">${muros.map((w, i) => { const x = C(2).muros.find((y) => y.id === w.id); return `<li><strong>${x.nome}</strong><span>${dono(w.de)}</span><p>${esc(x.ato)}</p>${pode(i) ? botao(acao, rotulo, `data-v="${i}"`) : `<p class="nota">Um gesto por pessoa, por hoje. Este fica para a Vigília.</p>`}</li>`; }).join("")}</ul>`;
const levantou = (de) => (semNome() ? ["Levantado por quem começou", "Levantado pelo outro"][de] : `O muro ${donoDe(de)}`);
// a família da última temporada, ou a cadeira posta: quem escolhe a última imagem é o casal
export const outroDesenho = () => link("outro-desenho", app.textos["desenho/cadeira"] ? "Mostrar a família na casa" : "Preferimos a cadeira posta");
const TERCEIROS = `<p class="nota">Procurar pastor, profissional ou polícia nunca é muro.</p>`;

function muros() {
  const [primeiro] = P().x.muros;
  const quem = primeiro ? 1 - primeiro.de : P().vez;
  return sobre(`
      <h1 tabindex="-1">O seu muro</h1>
      <p class="serif">${semNome() ? (primeiro ? "Agora o outro escolhe o dele." : "Comece quem vai jogar primeiro.") : `${primeiro ? "Agora" : "Primeiro,"} ${quemE(quem).toLowerCase()} escolhe o ${quem ? "dela" : "dele"}.`} Qual destes você mais costuma levantar? Só o seu, nunca o do outro.</p>
      ${listaDeMuros("muro")}${TERCEIROS}`);
}
function ferida() {
  return sobre(`
      <h1 tabindex="-1">Um muro se levantou?</h1>
      <p class="serif">${quemE(outro(P().vez))}, que ouviu, responde só por si: deu vontade de se defender? Qual muro apareceu?</p>
      ${listaDeMuros("ferida")}${TERCEIROS}
      <div class="pe">${botao("ferida", "Ouvi, e não levantei muro", 'data-v=""')}</div>`);
}
function muroEspelho() {
  return sobre(`
      <h1 tabindex="-1">O que essa resposta desperta?</h1>
      <p class="serif">Quem errou o Espelho diz qual muro essa resposta costuma levantar nele.</p>
      ${listaDeMuros("muro-espelho")}${TERCEIROS}
      <div class="pe">${botao("muro-espelho", "Nenhum. Seguir", 'data-v=""', "contorno")}</div>`);
}
export const derrubar = () => destaTela(muroACair());
function muroACair() {
  const a = pg();
  const x = P()?.x;
  if (!x?.muros?.length) return sobre(`<h1 tabindex="-1">O muro caiu</h1><p class="serif centro">Ele deitou e virou parede da casa.</p><div class="pe">${botao("voltar", "Voltar ao tabuleiro")}</div>`);
  return sobre(`
      <h1 tabindex="-1">Derrubar um muro</h1>
      <p class="serif">Muro cai com um gesto, nunca com explicação. Quem levantou é quem faz.</p>
      ${atosDosMuros(x.muros, { acao: "derrubar-este", pode: (i) => m.podeDerrubar(a, i), dono: levantou }).replaceAll("Um gesto por pessoa, por hoje. Este fica para a Vigília.", "Um muro por rodada. Este fica para a próxima.")}
      <div class="pe">${botao("voltar", "Voltar ao tabuleiro", "", "contorno")}</div>`);
}
function chegada() {
  const a = pg();
  const x = P().x;
  return sobre(`
      <h1 tabindex="-1">O pôr do sol</h1>
      <p class="serif">${x.muros.length ? "Vocês chegaram com muro em pé. Cada um pode fazer um gesto agora. O que sobrar vira Vigília, com hora de volta." : "Nenhum muro em pé. O caminho para o Altar está aberto."}</p>
      ${x.muros.length ? atosDosMuros(x.muros, { acao: "derrubar-este", pode: (i) => m.podeDerrubar(a, i), dono: levantou }) : ""}
      <div class="pe">${botao("da-chegada", x.muros.length ? "Marcar a Vigília" : "Ir ao Altar", "", x.muros.length ? "contorno" : "")}</div>`);
}
function vigilia() {
  const x = P().x;
  const nomes = lista(x.muros.map((w) => nomeMuro(w.id)));
  if (x.volta) {
    return tela(`
      <main class="meio">
        <h1 tabindex="-1">Vigília</h1>
        <p class="hora-grande">${quando(x.volta)}</p>
        <p class="serif centro">Essa é a hora marcada para voltarem. Em pé: ${nomes}.</p>
        <p>Quem quiser, na pausa, escreve por sete minutos: como alguém de fora, que quer o bem dos dois, contaria essa briga?</p>
        <p class="nota">Podem fechar o app. A partida fica guardada aqui.</p>
        <div class="pe">${botao("voltamos", "Voltamos")}</div>
      </main>`, { escura: true });
  }
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">Vigília</h1>
      <p class="serif">A Vigília não é castigo e não tira nada. É uma pausa com hora de volta: a ira não dorme sem data para acordar.</p>
      <p>Em pé: ${nomes}. A que horas vocês voltam? Pode ser até amanhã, nesta mesma hora.</p>
      ${campo("volta", "Hora da volta", { tipo: "time", padrao: "20:00" })}${recadoDeErro()}
      <div class="pe">${botao("marcar-volta", "Marcar a volta")}</div>
    </main>`, { escura: true });
}
function volta() {
  const x = P().x;
  const ultima = x.seguidas >= 2;
  return sobre(`
      <h1 tabindex="-1">A volta</h1>
      <p class="serif">${x.muros.length ? (x.cedo ? "Vocês voltaram antes. Que bom. Querem derrubar o muro agora?" : "Primeiro o gesto. Depois, o Altar.") : "Os muros caíram e viraram parede da casa."}</p>
      ${x.muros.length ? atosDosMuros(x.muros, { acao: "derrubar-este", dono: levantou }) : ""}
      ${x.muros.length && ultima ? `<p class="violencia">Este muro ficou em pé em duas Vigílias. Ele é maior do que o jogo: levem a um pastor ou a um profissional. O Altar abre do mesmo jeito.</p>` : ""}
      <div class="pe">${botao("da-volta", !x.muros.length ? "Ir ao Altar" : ultima ? "Vamos levar a alguém" : "Marcar outra Vigília", "", x.muros.length ? "contorno" : "")}</div>`);
}

// ------------------------------------------------------------ T3: o Ladrão ---
function avisoDoAno() {
  return sobre(`<h1 tabindex="-1">Antes do dado</h1><p class="serif">${esc(C().aviso)}</p>
    <p>Ladrão é pressão, não é fato. Se por trás de uma carta há traição, vício ou violência, não é assunto de carta: é a porta de saída.</p>
    <div class="pe">${botao("aviso-lido", "Entendemos")}</div>`);
}
export const cartaDoLadrao = (id) => { const l = ladrao(id); return `${noAlto(D.ladrao())}
    <p class="de-onde">Ladrão da peça ${nomeNaipe(l.naipe, 3)}</p>
    <h1 tabindex="-1">${l.nome}</h1>
    <h2>O que abre</h2><p>${esc(l.abre)}</p><h2>O que fecha</h2><p>${esc(l.fecha)}</p>`; };
function ladraoVirou() {
  const p = P();
  const tres = p.x.abertos.length >= 3;
  return tela(`
    <p class="lance">${faceDado(p.dado)}<span>Saiu ${p.dado}: antes de andar, aparece um Ladrão</span></p>
    <main class="meio do-ladrao">
      ${cartaDoLadrao(p.x.virou)}
      <p class="nota centro">Cada um fala só de si: “esse é meu” ou “esse não é meu”. Ninguém aponta o outro.</p>
      <div class="pe">${botao("do-ladrao", tres ? `${porExtenso(p.x.abertos.length)} abertos: a rodada da oração` : "Seguir e andar")}</div>
    </main>`, { escura: true });
}
// escolher um Ladrão, dizer de quem é e marcar a data de fechar
export function formDeFechar(abertos, { donos, titulo = "Qual Ladrão vocês vão fechar?" }) {
  const id = abertos.includes(app.tela.ladrao) ? app.tela.ladrao : abertos.length === 1 ? abertos[0] : null;
  return `<h2>${titulo}</h2><ul class="muros">${abertos.map((x) => `<li><button type="button" class="muro" data-a="ladrao-este" data-v="${x}" aria-pressed="${x === id}"><strong>${ladrao(x).nome}</strong><em>${esc(ladrao(x).fecha)}</em></button></li>`).join("")}</ul>
    ${id ? `<h2>De quem ele é?</h2><div class="escolhas">${donos.map(([v, r]) => escolha("dono", v, r, String(app.tela.dono) === String(v))).join("")}</div>
      <h2>Quando ${esc(ladrao(id).nome)} fecha?</h2>${dataEHora()}` : ""}${recadoDeErro()}`;
}
const donos = () => [...[0, 1].map((i) => [i, donoDe(i).replace(/^d/, "D")]), [2, "Dos dois"]];
function oracao() {
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">A rodada da oração</h1>
      <p class="serif">${porExtenso(P().x.abertos.length)} Ladrões abertos: a casa ficou sem porta, e o peão não anda. Orem juntos, do jeito de vocês: em voz alta, em silêncio ou lendo um salmo. Quem não quiser orar diz “passo”.</p>
      ${formDeFechar(P().x.abertos, { donos: donos() })}
      <div class="pe">${botao("orar", "Marcar a data e seguir")}${botao("orar", "Ninguém assumiu agora. Seguir", 'data-v="nenhum"', "contorno")}</div>
    </main>`);
}
function intercessao() {
  const n = P().x.abertos.length;
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">Intercessão</h1>
      <p class="serif">${n === 1 ? "Sobrou um Ladrão aberto." : `Sobraram ${porExtenso(n).toLowerCase()} Ladrões abertos.`} Ninguém sai do Altar com porta aberta sem data. O que ninguém assumiu é dos dois.</p>
      ${formDeFechar(P().x.abertos, { donos: donos(), titulo: "Qual fecha agora?" })}
      ${n > 1 && app.tela.campos?.data ? `<p class="nota">O dia e a hora ficaram os mesmos. Mudem só se for diferente.</p>` : ""}
      <div class="pe">${botao("interceder", "Fechar com esta data")}</div>
    </main>`);
}

// -------------------------------------------------------------- T4: a Mesa ---
export const maoDeFichas = (mao) => `<ul class="mao" aria-label="Fichas da rodada">${["T", "D", "E"].map((f) => `<li class="ficha-${f} ${mao?.[f] ? "" : "gasta"}"><b>${FICHA[f]}</b><span class="so-leitor">${mao?.[f] ? ", disponível" : ", já usada"}</span></li>`).join("")}</ul>`;
// a própria ficha do lugar é o botão: tocou, ela sai da mão e fica posta
const cabe = (mesa, mao, i, f, k) => !mesa[i].postos[k] && mao?.[f] && C(4).lugares[i].espacos.findIndex((g, j) => g === f && !mesa[i].postos[j]) === k;
// Qual lugar está aberto embaixo do desenho: o que o casal tocou. Senão, o que acabou de receber ficha, enquanto couber mais uma ou
// faltar o nome; depois, o primeiro que ainda aceita ficha.
function lugarEmVista(mesa, mao, nomes) {
  const aceita = (i) => C(4).lugares[i].espacos.some((f, k) => cabe(mesa, mao, i, f, k));
  const semNomeAinda = (i) => mesa[i].postos.every(Boolean) && !nomes(i);
  const { sentar: s, sentarDeDedo } = app.tela;
  if (mesa[s] && (sentarDeDedo || aceita(s) || semNomeAinda(s))) return s;
  const todos = mesa.map((_, i) => i);
  return todos.find(aceita) ?? todos.find(semNomeAinda) ?? 0;
}
// a Mesa vista de cima: o lugar inteiro é a área do toque
export function mesaPosta(mesa, { mao, nomes = (i) => mesa[i].nome }) {
  const v = lugarEmVista(mesa, mao, nomes);
  const lugares = C(4).lugares.map((l, i) => ({ nome: nomes(i) || l.nome[0] + l.nome.slice(1).toLowerCase(), espacos: l.espacos, fichas: l.espacos.filter((_, k) => mesa[i].postos[k]) }));
  return noAlto(`<div class="posta">${D.mesa({ lugares })}${lugares.map((l, i) => `<button type="button" class="assento assento-${i}" data-a="lugar-da-mesa" data-v="${i}" aria-pressed="${i === v}" aria-label="${esc(nomes(i) || C(4).lugares[i].nome)}: ${l.fichas.length} de 3 fichas"></button>`).join("")}</div>`, "da-mesa");
}
export function lugaresDaMesa(mesa, { mao, nomes = (i) => mesa[i].nome }) {
  const i = lugarEmVista(mesa, mao, nomes);
  const l = C(4).lugares[i];
  const x = mesa[i];
  const cheio = x.postos.every(Boolean);
  return `<ul class="lugares"><li class="lugar ${cheio ? "cheio" : ""}"><strong>${l.nome}</strong><em>${esc(l.quem)}</em>
      <span class="postos">${l.espacos.map((f, k) => (cabe(mesa, mao, i, f, k) ? `<button type="button" class="ficha-${f}" data-a="por" data-v="${i}-${f}" aria-label="Pôr ${FICHA[f]} em ${l.nome}">${FICHA[f]}</button>` : `<i class="ficha-${f} ${x.postos[k] ? "cheio" : ""}">${x.postos[k] ? "" : `<span class="so-leitor">falta </span>`}${FICHA[f]}</i>`)).join("")}</span>
      ${cheio ? `${campo(`lugar-${i}`, "Nome de uma pessoa de verdade", { padrao: nomes(i), max: 60 })}${botao("nomear", nomes(i) ? "Trocar o nome" : "Escrever o nome", `data-v="${i}"`, "contorno miudo")}` : ""}</li></ul>`;
}
function fichas() {
  const a = pg();
  const x = P().x;
  const n = x.pagar;
  const custo = n && m.CUSTO[n];
  return tela(`
    <main class="meio">
      ${mesaPosta(a.registro.mesa, { mao: x.mao })}
      <h1 tabindex="-1">As fichas da rodada</h1>
      <p class="serif centro">Não dá para tudo. Escolham juntos.</p>
      <p class="centro">Toquem na ficha de um lugar para pôr. Com três, o lugar está sentado e ganha nome de gente. A Mesa fica posta de uma partida para a outra.</p>
      ${maoDeFichas(x.mao)}
      ${n ? `<div class="pagar n-${n}">${medalha(n)}<div><strong>${nomeNaipe(n)}</strong><p>Para pôr o lugar neste naipe, paguem a ficha de ${FICHA[custo]}.</p></div>${x.mao[custo] ? botao("pagar", `Pagar ${FICHA[custo]} e pôr o lugar`) : `<p class="nota">A ficha de ${FICHA[custo]} já foi para a Mesa. A carta vale, mas não põe lugar.</p>`}</div>` : ""}
      ${lugaresDaMesa(a.registro.mesa, { mao: x.mao })}
      <div class="pe"><p class="nota centro">O que sobrar some no fim da rodada.</p>${botao("fim-da-rodada", "Terminar a rodada")}</div>
    </main>`);
}
export function formDoConvite(deFora, { nomes }) {
  const v = Number(app.tela.lugar ?? deFora[0]);
  return `<h2>Quem vocês vão convidar?</h2><div class="escolhas">${deFora.map((i) => escolha("convidado", i, C(4).lugares[i].nome, i === v)).join("")}</div>
    ${campo(`nome-${v}`, "Nome", { padrao: nomes(v), max: 60 })}${dataEHora()}${recadoDeErro()}`;
}
export const oAltarDaLugar = () => `<p>Ninguém de fora da casa está sentado ainda. O Altar dá um lugar, sem pagar. Quem vai sentar?</p>
  <ul class="muros">${C(4).lugares.slice(1).map((l, i) => `<li><button type="button" class="muro" data-a="dar-lugar" data-v="${i + 1}"><strong>${l.nome}</strong><em>${esc(l.quem)}</em></button></li>`).join("")}</ul>`;
function convite() {
  const a = pg();
  const fora = m.deForaSentados(a);
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">A Carta do Convite</h1>
      <p class="serif">Alguém que não mora na casa, com nome, dia e hora. Os dois precisam concordar com o nome.</p>
      ${fora.length ? formDoConvite(fora, { nomes: (i) => a.registro.mesa[i].nome }) : oAltarDaLugar()}
      <div class="pe">${fora.length ? `${botao("convidar", "Fechar o convite")}<p class="nota centro">Copiem no papel e ponham na porta da geladeira.</p>` : ""}</div>
    </main>`);
}

// -------------------------------------------------------------- T5: a Maré ---
export const camposDasMemorias = (padrao) => [0, 1, 2, 3].map((i) => campo(`memoria-${i}`, `${["Primeira", "Segunda", "Terceira", "Quarta"][i]} memória`, { padrao: padrao[i] ?? "", max: 120 })).join("");
export const TEXTO_MEMORIAS = "Escrevam até quatro coisas que vocês já atravessaram juntos. Cada uma é uma âncora: segura uma casa quando a tempestade vier.";
function memorias() {
  return sobre(`
      <h1 tabindex="-1">O que já atravessamos</h1>
      <p class="serif">${TEXTO_MEMORIAS}</p>
      ${camposDasMemorias(pg().registro.memorias)}
      <p class="nota">Pode ser uma mudança, um ano difícil, uma perda. Só o que os dois quiserem lembrar hoje. ${app.dupla ? "Fica nos aparelhos de vocês dois." : "Fica só neste aparelho."}</p>
      <div class="pe">${botao("guardar-memorias", "Guardar e começar")}</div>`);
}
export function contaDaMare(r, { memorias: lembrancas, ancoras, casa = "" }) {
  const partes = [...lembrancas.map(esc)];
  if (ancoras) partes.push(ancoras === 1 ? "uma carta de Âncora cumprida" : `${ancoras} cartas de Âncora cumpridas`);
  if (r.respondeu) partes.push("a resposta desta carta");
  const nota = (x) => `<p class="nota">${x}${casa ? ` ${casa}` : ""}</p>`;
  return `<p class="mare centro">Dado ${r.dado} mais 3: força <strong>${r.forca}</strong>. Âncoras: <strong>${r.seguram}</strong>${memoriasDemais(lembrancas.length + ancoras + (r.respondeu ? 1 : 0), r.seguram)}.</p>
    <p class="resultado">${r.recuo ? `O peão recuou ${r.recuo} ${r.recuo === 1 ? "casa" : "casas"}.` : "O peão não saiu do lugar."}</p>
    ${partes.length ? `<h2>O que segurou</h2><ul class="fios registro">${partes.map((x) => `<li>${x}</li>`).join("")}</ul>${nota("Leiam em voz alta.")}` : nota("Desta vez nada segurou. A próxima carta de Âncora ajuda.")}`;
}
const memoriasDemais = (n, seguram) => (n > seguram ? " (nunca mais que seis)" : "");
export const daMare = (ancoras, recuo) => noAlto(D.mare({ ancoras, recuo }), "da-mare");
function mare() {
  const p = P();
  const r = p.x.mare;
  const seguram = Math.min(6, pg().registro.memorias.length + p.x.ancoras + (r.respondeu ? 1 : 0));
  if (!r.dado) {
    return tela(`
      <main class="meio">
        ${daMare(seguram, 0)}
        <h1 tabindex="-1">A Maré</h1>
        <p class="serif">A tempestade vem para quem responde e para quem passa. A força é o dado mais 3, e cada âncora segura uma casa.</p>
        <p class="resultado">${icone("ancora")} ${quantas(seguram)}</p>
        <div class="pe">${app.tela.nossoDado
          ? `<p id="rot-dado">Quanto saiu no dado de vocês?</p><div class="dado" role="group" aria-labelledby="rot-dado">${[1, 2, 3, 4, 5, 6].map((d) => `<button type="button" data-a="mare" data-v="${d}" aria-label="${d}">${faceDado(d)}</button>`).join("")}</div>`
          : `${botao("mare", `${faceDado(5)}Rolar o dado da tempestade`)}${botao("nosso", "Usamos nosso dado", "", "contorno discreto")}`}</div>
      </main>`, { escura: true });
  }
  return tela(`
    <main class="meio">
      ${daMare(r.seguram, r.recuo)}
      <h1 tabindex="-1">A Maré</h1>
      ${contaDaMare(r, { memorias: pg().registro.memorias, ancoras: p.x.ancoras, casa: `Casa ${r.para}. A casa onde a maré deixa não puxa carta.` })}
      <div class="pe">${botao("da-mare", "Seguir")}</div>
    </main>`, { escura: true });
}
function abrigo() {
  return sobre(`
      <h1 tabindex="-1">O abrigo</h1>
      <p class="serif">${frase(textoDe("ESPELHO", P().carta.id).texto)}</p>
      <p>Certo ou errado, a resposta verdadeira fica escrita. Quem escreve é quem foi adivinhado: ${quemE(outro(P().vez)).toLowerCase()}.</p>
      ${campo("abrigo", "A resposta verdadeira, em uma linha", { linhas: 3, max: 160 })}
      <div class="pe">${botao("guardar-abrigo", "Guardar na Caderneta")}${botao("guardar-abrigo", "Passo", 'data-v="passo"', "contorno")}</div>`);
}

// --------------------------------------------------- T6: a Terceira Cadeira ---
export const formDaCadeira = (padrao = "") => `<p class="violencia">${esc(C(6).aviso)}</p><p class="serif">Ponham uma cadeira vazia à mesa. De quem ela é?</p>
  ${campo("cadeira", "A cadeira é de", { padrao, max: 60, dica: "Um filho, um afilhado, um casal mais novo, uma turma. Pode ficar em branco: “quem Deus mandar”." })}`;
// o desenho da cadeira vai no alto, com os bilhetes que já estão nela
export const cadeiraPosta = (bilhetes) => noAlto(D.cadeira({ bilhetes }), "da-cadeira");
const naCadeira = (miolo) => tela(`<main class="meio">${cadeiraPosta(pg().registro.bilhetes.length)}${miolo}</main>`);
function cadeira() {
  return naCadeira(`<h1 tabindex="-1">A Terceira Cadeira</h1>${formDaCadeira(pg().registro.cadeira ?? "")}<div class="pe">${botao("guardar-cadeira", "A cadeira está posta")}</div>`);
}
function bilhete() {
  return naCadeira(`
      <h1 tabindex="-1">Vira bilhete?</h1>
      <p class="serif">Quem respondeu decide se a resposta vai para a cadeira: uma frase, com as suas palavras.</p>
      ${campo("bilhete", "O bilhete", { linhas: 4, max: 240 })}${recadoDeErro()}
      <div class="pe">${botao("bilhete", "Pôr na cadeira")}${botao("bilhete", "Fica só entre nós", 'data-v="nao"', "contorno")}</div>`);
}
function completar() {
  const n = pg().registro.bilhetes.length;
  const faltam = m.BILHETES - n;
  return naCadeira(`
      <h1 tabindex="-1">A cadeira espera</h1>
      <p class="serif">A cadeira pede três bilhetes antes do Altar. ${faltam === 1 ? "Falta um bilhete." : `Faltam ${faltam} bilhetes.`} Pode ser um novo, feito para a ocasião. Agora escreve ${quemE(P().vez).toLowerCase()}.</p>
      ${campo("bilhete", "O bilhete", { linhas: 4, max: 240 })}${recadoDeErro()}
      <div class="pe">${botao("bilhete", "Pôr na cadeira")}${botao("sair", "Parar por hoje", "", "contorno")}<p class="nota centro">Se hoje não sair, a partida espera por vocês aqui.</p></div>`);
}
export const bilhetesParaReler = (bilhetes) => (bilhetes.length ? `<ul class="bilhetes">${bilhetes.map((b, i) => {
  const n = b.n ?? i;
  return `<li><p>${esc(b.texto)}</p>${confirmarAntes(`bilhete-${n}`, "Tirar este bilhete da cadeira? Ele não volta.", botao("tirar-bilhete", "Tirar", `data-v="${n}"`),
    botao("apagar-texto-pede", "Tirar", `data-v="bilhete-${n}" aria-label="Tirar o bilhete: ${esc(b.texto)}"`, "contorno miudo"))}</li>`;
}).join("")}</ul>` : `<p class="nota">Nenhum bilhete na cadeira.</p>`);
function releitura() {
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">Releiam tudo</h1>
      <p class="serif">Qualquer um tira o bilhete que quiser, sem explicar. Nada do jogo vai para outra pessoa sem o sim de quem disse.</p>
      ${bilhetesParaReler(pg().registro.bilhetes)}
      <div class="pe">${botao("relemos", "Está relido, seguir")}</div>
    </main>`);
}
export const textoDaEntrega = "Entreguem um TRÊS DOBRAS a outro casal, com um bilhete escrito à mão. O jogo termina quando passa adiante.";
function entrega() {
  return tela(`
    <main class="meio">
      <h1 tabindex="-1">O último ato</h1>
      <p class="serif">${textoDaEntrega}</p>
      ${pg().registro.bilhetes.length ? `<p>Os bilhetes da cadeira estão prontos em uma folha só.</p>${botao("folha", "Ver a folha para imprimir", "", "contorno")}` : ""}
      <div class="pe">${botao("entregue", "Combinado")}</div>
    </main>`, { escura: true });
}

const chaveDoTraco = (v) => `mesa/assina:${ano()}/${v}`;
export const mesa = () => destaTela(jaViuARegra(ano(), "mesa") ? FASES[P().fase]() : sobre(regraDoAno(ano(), "mesa")));
export const FASES = {
  rolar: trilha, carta, espelho: carta, "espelho-conta": espelhoConta, caderneta: linha, altar, pacto, fim, retorno,
  muros, ferida, "muro-espelho": muroEspelho, chegada, vigilia, volta,
  aviso: avisoDoAno, ladrao: ladraoVirou, oracao, intercessao,
  fichas, convite, memorias, mare, abrigo, cadeira, bilhete, completar, releitura, entrega,
};

// ------------------------------------------------------------------- toques --
// Grava a jogada. Se o peão mudou de casa ou o dado do app rolou, a tela seguinte espera o caminho ser mostrado.
function jogada(nova, recado = "", { dado = false } = {}) {
  const antes = P();
  if (!mudarPagina(nova)) return false;
  largarRascunho();
  const p = P();
  app.tela = { recado };
  const saiu = dado ? p.x?.mare?.dado ?? p.dado : null;
  if (dado || p.casa !== antes.casa) app.tela.andar = { de: antes.casa, para: p.casa, dado: saiu, vez: antes.vez };
  contarLance({ dado: saiu, vez: antes.vez, recado });
  contarEmVoz(antes, recado);
  return true;
}
export function contarEmVoz(antes, recado) {
  const p = P();
  if (p.fase === "carta" || p.fase === "espelho") {
    const c = textoDe(p.carta.monte, p.carta.id);
    anunciar(`Saiu ${p.dado}. Casa ${p.casa}, ${nomeNaipe(p.carta.monte)}. ${c.texto ?? c.niveis[app.estado.nivel]}`);
  } else if (p.fase === "rolar") anunciar(`${recado} Peão na casa ${p.casa}. ${nomeVez(p.vez)}.`);
  else if (p.fase === "altar" && antes.fase !== "altar") anunciar("Chegaram ao Altar.");
}
// assinar é um liga e desliga: por cima do que o outro fez, só se na página dele a minha linha não está como eu deixei
function valeAssinatura(v, ficou) {
  const vigilia = JSON.stringify(pg().registro.vigilia ?? null);     // na terceira, quem assina assina aquele dia: se o outro marcou um diferente, assina de novo
  valeJunto((a) => {
    if (JSON.stringify(a.registro.vigilia ?? null) !== vigilia) return null;
    if (a.partida?.assinou?.[v] === ficou) return a;
    const n = m.assinar(a, v, hoje());
    return n === a ? null : n;
  });
}
const dataDoForm = () => ({ data: lido("data"), hora: lido("hora") });
const FALTA_DATA = "Escolham o dia e a hora.";

export const ACOES_MESA = {
  jogar() { if (estaAberta(ano())) ir("nivel"); },
  continuar(v) { if (v) app.irParaAno(Number(v)); if (!estaAberta(ano())) return entrarEm("temporada", ["casa"]); entrarEm("mesa"); },
  nova() { app.tela.confirmaNova = true; },
  "nova-nao"() { app.tela.confirmaNova = false; },
  "nova-sim"() { mudarPagina(m.encerrarPartida(pg())); app.tela = {}; ir("nivel"); },
  comeca(v) { app.tela.comeca = Number(v); app.tela.erro = ""; },
  "nivel-ok"() {
    if (!P() && app.tela.comeca === undefined) return erro("Digam quem começa.");
    if (!P()) mudarPagina(m.novaPartida(pg(), { chaoAceito: app.estado.chaoAceito, comeca: app.tela.comeca, retorno: m.TEMPORADAS.filter((t) => t < ano() && app.estado.anos[t].pactoData) }));
    entrarEm("mesa");
  },
  rolar() { jogada(m.rolar(pg(), baralho(), Math.random, app.estado.nivel), "", { dado: true }); },
  nosso() { app.tela.nossoDado = true; },
  "nosso-nao"() { app.tela.nossoDado = false; },
  passos(v) { jogada(m.avancar(pg(), Number(v), baralho(), Math.random, app.estado.nivel)); },
  cumprir(v) {
    calar();
    jogada(m.cumprir(pg(), { nivel: app.estado.nivel, bilhete: v === "bilhete" }));
  },
  "plantar-linha"(v) {
    const nossa = v === "nossa";
    const texto = emDupla() ? linhaMostrada() : lido("linha");
    if (!nossa && !texto.trim()) return erro(FALTA_LINHA);
    const { linha: { naipe: n }, carta: { monte } } = P();
    const espelho = monte === "ESPELHO";
    const preso = ano() === 3 && !espelho && P().x.abertos.find((id) => m.LADROES[id] === n);
    jogada(m.escreverLinha(pg(), { texto, soNossa: nossa, data: hoje(), agora: Date.now() }), preso ? `${ladrao(preso).nome} saiu. A peça está livre.` : ano() === 4 && !espelho ? "" : plantou(n));
  },
  "mostrar-linha"() {
    if (!lido("linha").trim()) return erro(FALTA_LINHA);
    app.tela.erro = "";
    mostrarLinha(lido("linha").trim());
    app.tela.aoAlto = true;
    anunciar(`${oOutro()} já pode ler.`);
  },
  "mudar-linha"() { mostrarLinha(""); app.tela.aoAlto = true; },
  "nao-e-isso"() { mostrarLinha(""); app.tela.aoAlto = true; },
  "voltar-a-carta"() { jogada(m.voltarDaLinha(pg())); },
  passo() { calar(); jogada(m.passar(pg(), { nivel: app.estado.nivel, agora: Date.now() }), "Passaram, e não custa nada."); app.tela.passaram = true; },
  acertou() { calar(); jogada(m.espelhoAcertou(pg()), "Andaram 2 casas."); },
  errou() { calar(); jogada(m.espelhoErrou(pg())); },
  plantar(v) { jogada(m.plantarEspelho(pg(), v)); },
  altar() {
    calar();
    if (emDupla() && pedidoDeAbrir(ano(), `altar-${P().altarPasso}`) !== 1 - app.dupla.lado) { pedirAbrir(ano(), `altar-${P().altarPasso}`); return anunciar(`Falta o sim ${doOutro()}.`); }
    if (emDupla()) pedirAbrir(null);
    jogada(m.altarSeguinte(pg()));
  },
  "altar-hoje-nao"() { calar(); if (emDupla()) pedirAbrir(ano(), "altar-nao"); else app.tela.altarEspera = true; },
  "altar-fica"() { app.tela.altarEspera = false; if (emDupla()) pedirAbrir(null); },
  "assinar-dedo"(v) { app.tela.assinando = Number(v); app.tela.traco = ""; app.tela.levarA = ".assinar"; },
  "assinar-pronto"() {
    const { assinando: v, traco } = app.tela;
    if (!traco || !(v in LADO)) return;
    if (!P().assinou[v]) ACOES_MESA.assina(v);
    if (P().assinou[v]) guardarTexto(chaveDoTraco(v), traco);
    delete app.tela.assinando; app.tela.traco = "";
  },
  assina(v) { guardarTexto(chaveDoTraco(v), ""); if (mudarPagina(m.assinar(pg(), Number(v), hoje()))) { valeAssinatura(Number(v), P().assinou[v]); if (C().pactoFinal) app.tela.folhaPacto = C().pactoFinal.length - 1; if (P().assinou.every(Boolean)) tocar("pacto"); anunciar(P().assinou.every(Boolean) ? "Os dois assinaram. O Pacto tem a data de hoje." : P().assinou[v] ? `${LADO[v]} assinou.` : "Assinatura desfeita."); } },
  "pacto-nao"() { app.tela.semAssinar = true; },
  "pacto-fica"() { app.tela.semAssinar = false; },
  "pacto-depois"() { jogada(m.concluirPacto(pg(), { semAssinar: true })); },
  "pacto-feito"() { jogada(m.concluirPacto(pg())); },
  mes(v) { app.tela.mes = v; app.tela.erro = ""; },
  "fechar-pagina"() {
    if (!mesDaNoite()) return erro("Escolham por onde cuidar neste mês.");
    if (!mudarPagina(m.fecharPagina(pg(), { cuidar: mesDaNoite(), frase: lido("noite"), data: hoje() }))) return erro("Escrevam uma frase dos dois sobre esta noite.");
    largarRascunho();
    app.tela = {};
    anunciar("Página guardada na Caderneta.");
  },
  preencher() { app.tela.branco = false; app.tela.levarA = ".livro"; },
  terminar(v) {
    if (!P().pagina && v !== "branco") { app.tela.branco = true; return; }
    largarRascunho();
    mudarPagina(m.encerrarPartida(pg()));
    entrarEm("casa", []);
  },
  "retorno-lido"() { jogada(m.lerRetorno(pg())); },

  muro(v) { jogada(m.escolherMuro(pg(), v)); },
  ferida(v) { jogada(m.responderFerida(pg(), v || null), v ? `${nomeMuro(v)} está em pé. Só cai com um gesto.` : "Ouviu sem levantar muro: mais uma pedra em ESCUTA."); },
  "muro-espelho"(v) { jogada(m.muroDoEspelho(pg(), v || null), v ? `${nomeMuro(v)} está em pé.` : ""); },
  derrubar() { ir("derrubar"); },
  "derrubar-este"(v) {
    const w = P().x.muros[Number(v)];
    const nome = nomeMuro(w.id);
    if (!mudarPagina(m.derrubarMuro(pg(), Number(v)))) return;
    valeJunto((a) => { const i = a.partida?.x.muros?.findIndex((x) => x.id === w.id && x.de === w.de) ?? -1; return i < 0 ? a : m.derrubarMuro(a, i); });
    anunciar(`${nome} caiu e virou parede da casa.`);
  },
  "da-chegada"() { jogada(m.seguirDaChegada(pg())); },
  "marcar-volta"() { const h = lido("volta", "20:00"); if (!h || !mudarPagina(m.marcarVolta(pg(), proximaVez(h), Date.now()))) return erro("Escolham a hora da volta."); app.tela = {}; },
  voltamos() { jogada(m.voltarDaVigilia(pg(), Date.now())); },
  "da-volta"() { jogada(m.concluirVolta(pg())); },

  "aviso-lido"() { jogada(m.lerAviso(pg())); },
  "do-ladrao"() { jogada(m.seguirLadrao(pg(), baralho(), Math.random, app.estado.nivel)); },
  "ladrao-este"(v) { app.tela.ladrao = v; app.tela.erro = ""; },
  dono(v) { app.tela.dono = Number(v); app.tela.erro = ""; },
  orar(v) {
    if (v === "nenhum") return void jogada(m.orar(pg(), null), "Eles ficam abertos. A oração volta no próximo Ladrão.");
    fecharLadrao(m.orar, "a data está marcada.");
  },
  interceder() { fecharLadrao(m.interceder, "a data está marcada."); },
  dia(v) { app.tela.dia = Number(v); },

  pagar() { mudarPagina(m.pagarLugar(pg())); },
  "lugar-da-mesa"(v) { Object.assign(app.tela, { sentar: Number(v), sentarDeDedo: true, levarA: ".lugares" }); },
  por(v) { const [i, f] = v.split("-"); Object.assign(app.tela, { sentar: Number(i), sentarDeDedo: false }); mudarPagina(m.porNaMesa(pg(), Number(i), f)); },
  nomear(v) { mudarPagina(m.nomearLugar(pg(), Number(v), lido(`lugar-${v}`))); anunciar("Nome escrito."); },
  // o nome que ficou digitado num lugar entra antes de a rodada fechar: sem isto ele sumia com o rascunho
  "fim-da-rodada"() { let a = pg(); (a.registro.mesa ?? []).forEach((l, i) => { const x = lido(`lugar-${i}`).trim(); if (x) a = m.nomearLugar(a, i, x); }); jogada(m.terminarRodada(a)); },
  "dar-lugar"(v) { mudarPagina(m.darLugar(pg(), Number(v))); app.tela.lugar = Number(v); },
  convidado(v) { app.tela.lugar = Number(v); },
  convidar() {
    const lugar = Number(app.tela.lugar ?? m.deForaSentados(pg())[0]);
    const nome = lido(`nome-${lugar}`, pg().registro.mesa[lugar].nome);
    if (!nome.trim()) return erro("Escrevam o nome do convidado.");
    const quandoE = dataDoForm();
    if (quandoE.data && quandoE.data < hoje()) return erro("Esse dia já passou. Escolham um dia daqui para a frente.");
    if (!jogada(m.convidar(pg(), { lugar, nome, ...quandoE }))) erro(FALTA_DATA);
  },

  "guardar-memorias"() { jogada(m.guardarMemorias(pg(), [0, 1, 2, 3].map((i) => lido(`memoria-${i}`, pg().registro.memorias[i])))); },
  mare(v) { jogada(m.soltarMare(pg(), v ? Number(v) : m.sortearDado()), "", { dado: !v }); },
  "da-mare"() { jogada(m.seguirMare(pg())); },
  "guardar-abrigo"(v) { jogada(m.guardarAbrigo(pg(), v === "passo" ? "" : lido("abrigo"))); },

  "guardar-cadeira"() { jogada(m.decidirCadeira(pg(), lido("cadeira", pg().registro.cadeira ?? ""))); },
  bilhete(v) {
    if (v !== "nao" && !lido("bilhete").trim()) return erro(P().fase === "completar" ? "Escrevam o bilhete, ou parem por hoje." : "Escrevam o bilhete, ou deixem só entre vocês.");
    jogada(m.escreverBilhete(pg(), v === "nao" ? "" : lido("bilhete")), v === "nao" ? "" : "Bilhete na cadeira.");
  },
  "tirar-bilhete"(v) { mudarPagina(m.tirarBilhete(pg(), Number(v))); app.tela.apagando = null; },
  relemos() { jogada(m.fecharReleitura(pg())); },
  entregue() { jogada(m.concluirEntrega(pg())); },
};
function fecharLadrao(faz, fala) {
  const abertos = P().x.abertos;
  const id = abertos.includes(app.tela.ladrao) ? app.tela.ladrao : abertos.length === 1 ? abertos[0] : null;
  if (!id) return erro("Escolham um Ladrão.");
  if (app.tela.dono === undefined) return erro("Digam de quem ele é.");
  if (!m.dataValida(lido("data"), lido("hora"))) return erro(FALTA_DATA);
  const campos = dataDoForm();
  if (campos.data < hoje()) return erro("Esse dia já passou. Escolham um dia daqui para a frente.");
  jogada(faz(pg(), { id, dono: app.tela.dono, ...campos }), `${ladrao(id).nome}: ${fala}`);
  if (P().fase === "intercessao") app.tela.campos = campos;   // o próximo começa com o mesmo dia e a mesma hora
}
