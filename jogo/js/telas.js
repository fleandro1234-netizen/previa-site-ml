// Telas fora da partida: capa, a nossa casa, a temporada, regras, Caderneta, envelope, chão seguro, porta de saída, ajustes e sobre.
import { arteDeReserva } from "./tabuleiro.js";
import * as m from "../motor.mjs";
import { CONTATO } from "../config.js";
import { app, ano, C, pg, esc, frase, icone, naipe, nomeNaipe, botao, link, noMenu, noAlto, casaCheia, letreiro, filete, medalha, bola, barra, voltarBarra, pagina, faixa, epigrafe,
  painel, marcas, quantas, campo, dataEHora, escolha, recadoDeErro, hoje, dataLonga, dataCurta, hora, quando, lista, nomeMuro, ladrao, nomeDoEnvelope, porExtenso, construidas, paraQuem, carta, lerAqui, letraMaior, tresLinhas, PORTA_SEGURA, SEMANA, LADO, DELE, SUB_NIVEL } from "./pecas.js";
import { escritosDoAno, tracosDe } from "./escritos.js";
import { folhasDoPacto, tituloDoPacto, outroDesenho, assinaturas, seloDoPacto } from "./telas-mesa.js";
import { rubrica } from "./papel.js";
import * as D from "./desenhos.js";
import { guardada, lembranca } from "./guarda.js";
import { avisos as daDupla } from "./telas-dupla.js";
import { PEDE_CONTA, nosAjustes } from "./conta.js";
import { livro, rodada, linhasDaMesa, noitesDaMesa, PLANTA } from "./caderneta.js";
import { pedidoDeAbrir, paginasDeAntes } from "./dupla.js";

export const textoPorta = `Se há violência, vício em curso ou traição aberta, o jogo não é o lugar. Fechem e procurem o pastor ou um profissional ainda esta semana. O jogo espera. Isso não.`;
export const textoViolencia = `Se você sofre violência: não precisa avisar o outro nem pedir ajuda junto. Procure ajuda sem esperar, do jeito que for seguro para você.`;
export const nomeDaTemporada = (t) => ({ 1: "primeira", 2: "segunda", 3: "terceira", 4: "quarta", 5: "quinta", 6: "sexta" })[t] + " temporada";

// ------------------------------------------------------------------- capa ---
// A entrada é da casa, e não de uma temporada: TRÊS DOBRAS é só a primeira. A passagem é a da casa (Josué 24.15, em conteudo/fonte/passagens.json).
const VERSO_DA_CASA = { texto: "“Eu e a minha casa serviremos ao Senhor.”", referencia: "JOSUÉ 24.15" };
export function abertura() {
  const jogada = m.TEMPORADAS.find((t) => t === ano() && pg().partida && estaAberta(t)) ?? m.TEMPORADAS.find((t) => app.estado.anos[t].partida && estaAberta(t));
  const comecou = jogada || construidas().length || app.estado.chaoAceito;
  const acoes = guardada() ? botao("casa", "Ver a casa") : jogada
    ? `${botao("continuar", `Continuar: ${C(jogada).titulo}`, `data-v="${jogada}" aria-label="Continuar a partida: ${C(jogada).titulo}"`)}`
    : botao("comecar", comecou ? "Entrar em casa" : "Começar");
  const feitas = construidas();
  const legendaDaCasa = feitas.length ? `A casa de vocês. Construído até aqui: ${partes(feitas)}.` : "A casa, à luz da lua: o terreno e a planta, prontos para começar.";
  return pagina(`
    <main class="da-casa"><section class="casa-cheia escura entrada">
      ${barra("")}<canvas class="obra" id="obra" role="img" aria-label="${legendaDaCasa}"></canvas>
      <header class="topo">
        <img class="casal" src="img/casal-ouro.png" width="360" height="243" alt="Casados para a Glória de Deus">
        <h1 tabindex="-1">A nossa casa</h1>
        ${filete()}
        <p class="sobretitulo">um jogo para casais</p>
      </header>
      <div class="pe">
        <p class="verso">${esc(VERSO_DA_CASA.texto)}</p>
        <p class="ref">${esc(VERSO_DA_CASA.referencia)}</p>
        <p class="linguagens">seis temporadas, uma casa</p>
        ${lembranca()}${acoes}
        <nav class="atalhos" aria-label="Outras telas">
          ${!guardada() && jogada ? link("casa", "As seis temporadas") : ""}${link("video", "Vídeos")}${link("ajustes", "Ajustes")}${link("sobre", "Sobre")}
        </nav>
      </div>
    </section></main>`, { escura: true, cabeca: "" });
}

// ----------------------------------------------------------- a nossa casa ---
// o Pacto assinado desta temporada, com as assinaturas feitas com o dedo
function pactoDe(t) {
  const data = app.estado.anos[t].pactoData;
  return data ? { data, tracos: tracosDe(t) } : null;
}
// Uma temporada só abre com a anterior em 100%: os cinco canteiros cheios, e ela mesma aberta. A primeira
// está sempre aberta. Partida ou anotação antiga não abre nada: fica guardada e volta quando a vez dela chegar.
// No modo de revisão as seis ficam abertas.
const fichasQueFaltam = (t) => {
  const { mapa } = app.estado.anos[t];
  return m.canteirosQueFaltam(t, mapa).map((n) => ({ naipe: n, tem: mapa?.[n] ?? 0, falta: m.ABRE_ENVELOPE[t] - (mapa?.[n] ?? 0) }));
};
export const estaAberta = (t) => t === 1 || app.revisao || (estaAberta(t - 1) && !fichasQueFaltam(t - 1).length);
export const osCheios = (t) => { const l = C(t).lugar; const masc = ["canteiro", "galho"].includes(l.um); return `${masc ? "os" : "as"} cinco ${l.muitos} de ${C(t).titulo} estiverem ${masc ? "cheios" : "cheias"}`; };
const partes = (ts) => lista(ts.map((t) => C(t).parte));
function situacaoDe(t) {
  const a = app.estado.anos[t];
  const s = [];
  if (!guardada() && !estaAberta(t)) return `<span class="situacao espera">Abre quando ${osCheios(t - 1)}</span>`;
  if (guardada()) return pactoDe(t) ? `<span class="situacao">Pacto assinado em ${dataLonga(pactoDe(t).data)}</span>` : "";   // sem conta e sem "falta"
  if (a.partida) s.push("Partida em andamento");
  if (a.pactoData) s.push(`Pacto assinado em ${dataLonga(a.pactoData)}`);
  return s.map((x) => `<span class="situacao">${x}</span>`).join("");
}
// A cada aniversário do Pacto, o convite para reler. Vale por uma semana, para não depender do dia exato em que o app abre.
export function aniversarios(agora = new Date()) {
  return m.TEMPORADAS.flatMap((t) => [app.estado.anos[t].pactoData].filter(Boolean).map((d) => {
    const [y, mes, dia] = d.split("-").map(Number);
    const anos = agora.getFullYear() - y - (new Date(agora.getFullYear(), mes - 1, dia) > agora ? 1 : 0);
    const passados = Math.floor((agora - new Date(y + anos, mes - 1, dia)) / 864e5);
    return anos >= 1 && passados < 7 ? { t, anos, data: d } : null;
  }).filter(Boolean).slice(0, 1));
}
const convites = () => aniversarios().map(({ t, anos }) => `<div class="escrito convite"><h2>${anos === 1 ? "Faz um ano" : `Faz ${anos} anos`} que vocês assinaram ${tituloLongo(t)}</h2><p>Releiam as promessas juntos, em voz alta.</p>${botao("reler-pacto", "Reler as promessas", `data-v="${t}"`, "miudo")}</div>`).join("");
const tituloLongo = (t) => C(t).pacto.titulo.toLowerCase().replace(/pacto.*/, (x) => x.replace(/(^|\s)(\p{L})(?=\p{L}{3})/gu, (_, a, b) => a + b.toUpperCase()));
export function pactoLido() {
  const t = ano();
  const { ultima, texto, virar, volta } = folhasDoPacto(t);
  return pagina(`<main class="altar pacto"><div class="papel">${tituloDoPacto(t)}${texto}${!ultima ? "" : pactoDe(t) ? assinaturas(pactoDe(t)) : '<img class="casal" src="img/casal-ouro.png" width="360" height="243" alt="">'}</div>${ultima && pactoDe(t) ? seloDoPacto(pactoDe(t).data) : ""}
  <div class="pe">${virar}${volta && ultima ? volta : ""}${botao("voltar", "Voltar", "", ultima ? "" : "contorno")}</div></main>`, { escura: true, cabeca: voltarBarra(), t });
}
// a jornada de cinquenta cartões, de antes da 2.20: virou o jogo da mesa, ou não deu para abrir. Quem jogava fica sabendo.
const daJornada = () => (app.quebrada ? '<p class="erro" role="status">Não consegui abrir a jornada que estava neste aparelho. Uma cópia dela e o que vocês escreveram continuam guardados aqui.</p>'
  : app.veioDaJornada ? '<p class="escrito" role="status">O jogo agora é um só, em um ou em dois aparelhos: o do dado e do tabuleiro. O que vocês viveram na jornada já está nas temporadas e na Caderneta.</p>' : "");
export function casa() {
  const feitas = construidas();
  if (guardada()) return casaGuardada(feitas);
  const avisos = `${app.tela.aviso ? `<p class="escrito" role="status">${esc(app.tela.aviso)}</p>` : ""}${daDupla()}${app.ligacaoSaiu && !app.dupla ? `<p class="erro" role="status">Este aparelho saiu da ligação: ela passou para outro aparelho ou foi desfeita. O que foi jogado e escrito aqui continua neste aparelho.</p>${botao("levar", "Levar os textos para o outro aparelho", "", "contorno")}` : ""}${convites()}${daJornada()}`;
  const legendaDaCasa = feitas.length ? `Construído até aqui: ${partes(feitas)}.` : "O terreno e a planta, prontos para começar.";
  return pagina(`
    <main class="da-casa">
    ${casaCheia({ titulo: "A nossa casa", legenda: legendaDaCasa, texto: `Cada temporada que vocês passam constrói uma parte.<em>${legendaDaCasa}</em>`, menor: Boolean(avisos),
      botoes: `${botao("descer", "Ver as seis temporadas", 'data-v="as-temporadas"')}${feitas.includes(6) ? outroDesenho() : ""}` })}
    <div class="meio">
      ${avisos}
      <h2 id="as-temporadas" tabindex="-1">As seis temporadas</h2>
      <ul class="estacoes">${m.TEMPORADAS.map((t) => `<li><button type="button" class="estacao t${t}" data-a="temporada" data-v="${t}">
        <img src="img/tabuleiros/m${t}.webp" width="160" height="250" alt="">
        <span class="dados"><small>Temporada ${t}</small><strong>${C(t).titulo}</strong><em>${esc(C(t).pergunta)}</em><span>Parte da casa: ${C(t).parte}</span>${situacaoDe(t)}</span>
      </button></li>`).join("")}</ul>
      <p class="centro">${link("video", "Ver os vídeos de como se joga")}</p>
      <p class="nota">Na ordem, a casa sobe do chão: cada temporada abre quando os cinco canteiros da anterior estiverem cheios.</p>
    </div></main>`, { cabeca: "" });
}

// Quando a vida muda: a casa fica para ver. Sem conta, sem convite, sem lembrete, e sem dizer que falta alguma coisa.
const estacoes = (ts) => `<ul class="estacoes">${ts.map((t) => `<li><button type="button" class="estacao t${t}" data-a="temporada" data-v="${t}">
        <img src="img/tabuleiros/m${t}.webp" width="160" height="250" alt="">
        <span class="dados"><strong>${C(t).titulo}</strong>${feitasDeCasa(t)}${situacaoDe(t)}</span>
      </button></li>`).join("")}</ul>`;
const feitasDeCasa = (t) => (construidas().includes(t) ? `<span>A casa ganhou ${C(t).parte}</span>` : "");
const vivida = (t) => { const a = app.estado.anos[t]; return Boolean(pactoDe(t) || a.linhas.length || a.noites.length || Object.values(a.mapa).some(Boolean)); };
function casaGuardada(feitas) {
  const vividas = m.TEMPORADAS.filter(vivida);
  return pagina(`
    <main class="da-casa">${casaCheia({ titulo: "A casa", legenda: feitas.length ? `A casa, com ${partes(feitas)}` : "A casa", texto: "O que foi construído e escrito está guardado aqui.", menor: true })}
    <div class="meio">
      ${daJornada()}${vividas.length ? estacoes(vividas) : ""}
      <nav class="atalhos" aria-label="Outras telas">${link("vida", "A casa guardada")}${link("ajustes", "Ajustes")}</nav>
    </div></main>`, { cabeca: "" });
}
function temporadaGuardada(t) {
  const d = C(t);
  return pagina(`
    <main class="meio estreia">
      <div class="topo-estreia">
        <img src="img/tabuleiros/m${t}.webp" width="160" height="250" alt="O tabuleiro da temporada">
        <div><h1 tabindex="-1">${d.titulo}</h1><p class="verso">${esc(d.versiculo.texto)}</p><p class="ref">${esc(d.versiculo.referencia)}</p></div>
      </div>
      <div class="pe">${botao("caderneta", "Abrir a Caderneta")}${pactoDe(t) ? botao("reler-pacto", "Reler o Pacto", `data-v="${t}"`, "contorno") : ""}</div>
    </main>`, { escura: true, cabeca: voltarBarra(), t, classe: "campo-do-ano" });
}
function temporadaFechada(t) {
  const d = C(t);
  // o que segura esta temporada: a anterior ou, se ela já estiver cheia, a primeira que ficou pela metade
  const k = fichasQueFaltam(t - 1).length ? t - 1 : m.TEMPORADAS.find((x) => fichasQueFaltam(x).length);
  const antes = C(k);
  const faltam = fichasQueFaltam(k);
  return pagina(`
    <main class="meio estreia">
      <img class="cena" src="img/cenas/t${t}.webp" width="860" height="620" alt="">
      <div class="topo-estreia">
        <p class="ordem">Temporada ${t}</p><h1 tabindex="-1">${d.titulo}</h1>${filete()}
        <p class="verso">${esc(d.versiculo.texto)}</p><p class="ref">${esc(d.versiculo.referencia)}</p>
      </div>
      <p class="pergunta-do-ano">${esc(d.pergunta)}</p>
      <p class="centro">Esta temporada abre quando ${osCheios(k)}.</p>
      <ul class="canteiros t${k}">${faltam.map((x) => painel(x.naipe, marcas(x.tem, x.falta === 1 ? "falta 1" : `faltam ${x.falta}`, m.ABRE_ENVELOPE[k]), { t: k, rotulo: `${nomeNaipe(x.naipe, k)}: ${x.falta === 1 ? "falta 1" : `faltam ${x.falta}`}` })).join("")}</ul>
      <div class="pe">${botao("temporada", `Ir para ${antes.titulo}`, `data-v="${k}"`)}<p class="nota centro">Sem prazo. O que já encheu fica guardado.</p>${vivida(t) || app.estado.anos[t].partida ? `<p class="nota centro">O que vocês já viveram nesta temporada está guardado, e continua quando ela abrir.</p>${botao("caderneta", "Ler a Caderneta desta temporada", "", "contorno")}` : ""}</div>${arteDeReserva(t)}
    </main>`, { escura: true, cabeca: voltarBarra(), t, classe: "campo-do-ano" });
}
export function temporada() {
  const t = ano();
  const d = C(t);
  if (guardada()) return temporadaGuardada(t);
  if (!estaAberta(t)) return temporadaFechada(t);
  const p = pg().partida;
  const estreando = !p && !Object.values(pg().mapa ?? {}).some(Boolean);      // quem ainda não jogou esta temporada vê o vídeo antes de tudo
  const mesa = app.tela.confirmaNova
    ? `<p>Começar outra apaga a partida em andamento. A Caderneta continua.</p>${botao("nova-sim", "Começar outra partida")}${botao("nova-nao", "Ficar com esta", "", "contorno")}`
    : p ? `${botao("continuar", "Continuar a partida")}${botao("nova", "Começar outra partida", "", "contorno")}`
      : botao("jogar", app.dupla ? "Jogar" : "Jogar na mesa");
  // em dois aparelhos é o mesmo jogo: a partida que já existe continua, igual nos dois
  const aDois = app.dupla ? `<p class="nota centro">Os dois aparelhos estão ligados: a partida é a mesma nos dois.</p>${link("ligar", "Ver a ligação")}`
    : `<p class="nota centro">Um aparelho, um dado, uma noite.</p>${botao("ligar", "Jogar em dois aparelhos", "", "contorno")}<p class="nota centro">O mesmo jogo, com um aparelho para cada um.</p>`;
  return pagina(`
    <main class="meio estreia">
      <img class="cena" src="img/cenas/t${t}.webp" width="860" height="620" alt="">
      <div class="topo-estreia">
        <p class="ordem">Temporada ${t}</p><h1 tabindex="-1">${d.titulo}</h1>${filete()}
        <p class="verso">${esc(d.versiculo.texto)}</p><p class="ref">${esc(d.versiculo.referencia)}</p>
      </div>
      <p class="pergunta-do-ano">${esc(d.pergunta)}</p>
      <p class="centro">Parte da casa: ${d.parte}${d.regra ? `<br>Regra do ano: ${d.regra}` : ""}</p>
      <div class="medalhas" aria-hidden="true">${d.naipes.map((n) => `<span class="n-${n.id}">${medalha(n.id, t)}</span>`).join("")}</div>
      ${daDupla()}<div class="pe">${estreando ? `<p class="centro">${link("video", "Primeira vez? Vejam o vídeo", `data-v="${t}"`)}</p>` : ""}${mesa}
        ${app.tela.confirmaNova ? "" : aDois}
        <nav class="atalhos" aria-label="Desta temporada">${t > 1 ? link("envelope", "Envelope") + link("jardim", "Jardim") : ""}${estreando ? "" : link("video", "Vídeo", `data-v="${t}"`)}${link("regras", "Regras")}${link("caderneta", "Caderneta")}${t > 1 ? "" : link("envelope", "Envelope")}</nav>
      </div>${arteDeReserva(t)}
    </main>`, { escura: true, cabeca: voltarBarra(), t, classe: "campo-do-ano" });
}

// Um vídeo por temporada, com o que muda em cada uma, e o sétimo, dos dois celulares. O arquivo só é pedido quando alguém toca.
const FILMES = [, 73, 69, 72, 67, 68, 68, 96];
export function video() {
  const n = app.tela.qual ?? ano();
  const tempo = `${Math.floor(FILMES[n] / 60)} minuto e ${FILMES[n] % 60} segundos`;
  const nomeDo = (i) => (i === 7 ? "Em dois aparelhos" : C(i).titulo);
  const nome = nomeDo(n);
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Como se joga</h1>
      <p class="serif centro">${nome}</p>
      <video class="filme" src="video/como-jogar-${n}.mp4" poster="video/como-jogar-${n}.webp" width="1080" height="1920" controls playsinline preload="none" aria-label="Vídeo: ${nome}"></video>
      <p class="erro centro sem-video" role="status" hidden>O vídeo precisa de internet. Confiram a ligação e toquem de novo.</p>
      <p class="nota centro">Tem ${tempo}, com voz e legenda.</p>
      <h2>Todos os vídeos</h2>
      <ul class="fios caminhos">${FILMES.map((seg, i) => (i === n ? "" : `<li><button type="button" class="caminho" data-a="outro-video" data-v="${i}"><strong>${nomeDo(i)}</strong><small>${i === 7 ? "Um aparelho para cada um" : `Temporada ${i}`}, ${Math.floor(seg / 60)} min ${seg % 60} s</small></button></li>`)).join("")}</ul>
      <div class="pe">${botao("voltar", "Voltar")}</div>
    </main>`, { cabeca: voltarBarra(), t: n === 7 ? 0 : n });
}

export function regras() {
  const t = ano();
  const d = C(t);
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Como se joga</h1>
      ${botao("video", "Ver os vídeos", `data-v="${t}"`, "contorno")}
      ${d.aviso ? `<p class="violencia">${esc(d.aviso)}</p>` : ""}
      <h2>Cada rodada</h2>
      ${rodada(t)}
      ${d.explica ? `<h2>${esc(d.regra)}, em três linhas</h2>${tresLinhas(t, "mesa")}` : ""}
      <h2>As regras desta temporada</h2>
      <ol class="fios regras">${d.regras.map((r, i) => `<li>${bola(i + 1)}<span>${esc(r.replace("ele(a)", "o outro"))}</span></li>`).join("")}</ol>
      <h2>Os cinco naipes</h2>
      <ul class="canteiros">${d.naipes.map((n) => painel(n.id, "", { t, rotulo: `${n.nome}, ${n.legenda}` })).join("")}</ul>
      ${`<p>O Pacto${t < 6 ? ", o envelope e a temporada seguinte abrem" : " e o envelope abrem"} quando ${osCheios(t)}. Antes disso, joguem quantas vezes quiserem. Somam as partidas de todas as noites, sem prazo.</p>`}
      <h2>Em dois aparelhos</h2>
      <p>É o mesmo jogo, com um aparelho para cada um. Quem está na vez rola o dado e toca na carta no seu. No outro, o peão anda e a mesma carta vira.</p>
      <p>Cumpriram? Quem ouviu escreve a linha no próprio aparelho e mostra. Quem respondeu lê no dele e, se for isso mesmo, ${PLANTA[t]}.</p>
      <div class="pe">${botao("voltar", "Voltar")}</div>
    </main>`, { cabeca: voltarBarra(), t });
}

// -------------------------------------------------------------- caderneta ---
// a página do ano, em um ou em dois aparelhos
export function paginaDoAno(t = ano()) {
  const a = app.estado.anos[t];
  return { t, mapa: a.mapa, registro: a.registro, pacto: a.pactoData, partida: a.partida, aberto: a.envelopeAberto };
}

const passou = (d) => new Date(`${d.data}T${d.hora}`).getTime() < Date.now();
const deQuem = (dono) => (dono === 2 ? "dos dois" : DELE[dono]);
// passada a data, o app pergunta; "ainda não" pede outra e não trava nada
function pergunta(tipo, i, d, rotulo) {
  if (app.tela.remarcar === `${tipo}-${i}`) return `<div class="confirma" role="group" aria-label="Marcar outra data">${dataEHora("re")}${recadoDeErro()}${botao("remarcar", "Marcar a nova data", `data-v="${tipo}-${i}"`)}</div>`;
  return `<div class="par">${botao("cumpriu", rotulo, `data-v="${tipo}-${i}"`)}${botao("ainda-nao", "Ainda não", `data-v="${tipo}-${i}"`, "contorno")}</div>`;
}

export function registroDoAno(p) {
  const r = p.registro;
  const linhas = (itens) => (itens.length ? `<ul class="fios registro">${itens.map((x) => `<li>${x}</li>`).join("")}</ul>` : "");
  if (p.t === 2) {
    if (!r.parede.length && !r.vigilias.length && !r.entregues.length) return `<p class="nota">Aqui ficam os muros que caíram e viraram parede.</p>`;
    return `<h2>Muros que viraram parede</h2>${linhas([
      r.parede.length ? `${r.parede.length === 1 ? "Um muro caiu" : `${r.parede.length} muros caíram`}: ${lista([...new Set(r.parede)].map((x) => { const n = r.parede.filter((y) => y === x).length; return `${nomeMuro(x)}${n > 1 ? ` (${n === 2 ? "duas" : porExtenso(n).toLowerCase()} vezes)` : ""}`; }))}.` : "", r.vigilias.length ? `${r.vigilias.length === 1 ? "Uma Vigília" : `${r.vigilias.length} Vigílias`}, com hora de volta.` : "",
      r.entregues.length ? `Levado a alguém: ${lista([...new Set(r.entregues)].map(nomeMuro))}.` : ""].filter(Boolean))}`;
  }
  if (p.t === 3) return `<h2>Portas com data para fechar</h2>${r.datas.length ? linhas(r.datas.map((d, i) => `<strong>${ladrao(d.id).nome}</strong> ${deQuem(d.dono)}. ${esc(ladrao(d.id).fecha)}<span class="situacao">${d.fechou ? "Fechada." : `${dataCurta(d.data)}, ${hora(d.hora)}.`}</span>${!d.fechou && passou(d) ? pergunta("porta", i, d, "Fechou") : ""}`)) : `<p class="nota">Quando um Ladrão ganhar data, ele aparece aqui.</p>`}
    ${r.vigilia ? `<h2>O dia de orar juntos</h2><p>Toda ${SEMANA[r.vigilia.dia]}, às ${hora(r.vigilia.hora)}.</p>`.replace(/Toda (sábado|domingo)/, "Todo $1") : ""}`;
  if (p.t === 4) return `<h2>Quem senta à mesa</h2>${linhas(C(4).lugares.map((l, i) => { const x = r.mesa[i]; return `<strong>${l.nome}</strong> ${m.sentado(x) ? esc(x.nome || "sentado, falta o nome") : `${x.postos.filter(Boolean).length} de 3 fichas`}`; }))}
    ${r.convite ? `<h2>A Carta do Convite</h2><p><strong>${esc(r.convite.nome || "O convidado de vocês")}</strong>, ${dataCurta(r.convite.data)}, às ${hora(r.convite.hora)}.${r.convite.aconteceu ? " Aconteceu." : ""}</p>${!r.convite.aconteceu && passou(r.convite) ? pergunta("convite", 0, r.convite, "Aconteceu") : ""}` : ""}`;
  if (p.t === 5) return `<h2>O que já atravessamos</h2>${r.memorias.length ? linhas(r.memorias.map(esc)) : `<p class="nota">As memórias que vocês escreverem ficam aqui.</p>`}
    ${r.abrigo.length ? `<h2>O abrigo de cada um</h2>${linhas(r.abrigo.map((x) => `<span class="onde">${esc(paraQuem(carta("ESPELHO", x.carta, 5).texto, 1 - x.de))}</span><strong>${LADO[x.de]}</strong> ${esc(x.texto)}`))}` : ""}`;
  if (p.t === 6) return `<h2>A Terceira Cadeira</h2><p>${r.cadeira === null || r.cadeira === undefined ? "Ainda sem dono." : `De quem é: ${esc(r.cadeira || "quem Deus mandar")}.`}</p>
    ${r.bilhetes.length ? `<h2>Bilhetes na cadeira</h2>${linhas(r.bilhetes.map((b) => esc(b.texto)))}${botao("folha", "Ver a folha para imprimir", "", "contorno")}` : ""}`;
  return "";
}

const osTracos = (l) => (l.some(Boolean) ? `<div class="rubricas">${l.map((x, i) => (x ? `<figure>${rubrica(x)}<figcaption>${LADO[i]}</figcaption></figure>` : "")).join("")}</div>` : "");
const pactoNaPagina = (p) => `<h2>O Pacto</h2>
      <p>${p.pacto ? `Assinado em ${dataLonga(p.pacto)}.` : "O Pacto se assina no Altar, quando os cinco estiverem cheios."}</p>${p.pacto ? osTracos(tracosDe(p.t)) : ""}`;
function cadernetaGuardada(t) {
  const p = paginaDoAno(t);
  const { mudou } = pg();
  const cadeira = t === 6 && p.registro.bilhetes.length ? `<h2>Bilhetes na cadeira</h2><ul class="fios registro">${p.registro.bilhetes.map((b) => `<li>${esc(b.texto)}</li>`).join("")}</ul>` : "";
  const memorias = t === 5 && p.registro.memorias.length ? `<h2>O que atravessaram</h2><ul class="fios registro">${p.registro.memorias.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">A Caderneta</h1><p class="serif centro">${C(t).titulo}</p>
      ${pg().linhas.length ? linhasDaMesa(pg()) : livro(`<p class="vazia">Esta página ficou em branco.</p>`)}${noitesDaMesa(pg())}${escritosDoAno(t)}
      ${memorias}${cadeira}${mudou ? `<h2>O que mudou</h2>${livro(`<p class="a-mao">${esc(mudou)}</p>`)}` : ""}${p.pacto ? pactoNaPagina(p) : ""}
      <div class="pe">${botao("voltar", "Voltar")}</div>
    </main>`, { cabeca: voltarBarra(), t });
}
export const GUARDADO = () => (app.dupla?.fora ? "Guardado neste aparelho. Vai para o outro quando a conexão voltar." : app.dupla ? "Guardado nos aparelhos de vocês dois." : "Guardado neste aparelho.");
export function caderneta() {
  const t = ano();
  const d = C(t);
  if (guardada()) return cadernetaGuardada(t);
  const p = paginaDoAno();
  const fichas = d.naipes.map((n) => {
    const agora = p.partida?.sementes[n.id] ?? null;
    const total = p.mapa[n.id];
    const cheio = total >= d.abre;
    const rotulo = `${n.nome}. ${agora === null ? "" : `Nesta partida: ${agora}. `}Na Caderneta: ${total}.`;
    return painel(n.id, (agora === null ? "" : marcas(agora, "nesta partida")) + marcas(total, cheio ? `${d.lugar.um} ${d.lugar.um === "canteiro" || d.lugar.um === "galho" ? "cheio" : "cheia"}` : agora === null ? "" : "na Caderneta", 5), { t, rotulo });
  }).join("");
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">${d.mapa.titulo}</h1>
      <p class="serif centro">${d.mapa.linha}<em>${d.mapa.cheio}</em></p>
      <ul class="canteiros">${fichas}</ul>
      <p class="nota centro">As ${d.ficha.muitas} de todas as partidas se somam aqui.</p>
      <h2>O que vocês escreveram</h2>${linhasDaMesa(pg())}${noitesDaMesa(pg())}${escritosDoAno(t)}
      ${registroDoAno(p)}
      ${pactoNaPagina(p)}
      ${livro(campo("mudou", "O que mudou até o ano que vem", { padrao: pg().mudou, max: 240, linhas: 3, extra: 'class="pauta"' }))}
      ${app.tela.aviso ? `<p class="escrito" role="status">${esc(app.tela.aviso)}</p>` : ""}${app.tela.salvo ? `<p class="nota" role="status">${GUARDADO()}</p>` : ""}
      <div class="pe">${botao("guardar-mudou", "Guardar o que escrevemos")}${botao("envelope", "Ver o envelope", "", "contorno")}${t > 1 ? botao("jardim", "Ver o Jardim", "", "contorno") : ""}${botao("voltar", "Voltar", "", "contorno")}</div>
    </main>`.replace(/As (rebites|lugares|ramos) de todas/, "Os $1 de todas"), { cabeca: voltarBarra(), t });
}

// --------------------------------------------------------------- envelope ---
// o envelope selado da caixa. O nome escrito na foto vai também em texto, para o leitor de tela; a passagem vem embaixo.
function oEnvelope(t, lacrado, titulo, classe = "", e = C(t).envelope) {
  const nome = e.titulo, p = nome.split(" "), k = Math.ceil(p.length / 2);
  const desenho = D.envelope({ t, aberto: !lacrado, titulo: nome.length > 10 ? [p.slice(0, k).join(" "), p.slice(k).join(" ")] : [nome] });
  return `<div class="envelope ${classe}">${desenho}<div class="so-leitor">${titulo ? `<h1 tabindex="-1">${nome}</h1>` : `<p>${nome}</p>`}</div>${epigrafe(e.epigrafe)}</div>`;
}
const MOTIVO = {
  fichas: (d) => `O selo se rompe quando ${osCheios(d.t)}. Até lá, joguem quantas vezes quiserem.`,
  vigilia: () => "Hoje é noite de Vigília. O envelope fica para outra noite.",
  muro: () => "Há muro em pé. Primeiro o gesto que o derruba, depois o envelope.",
  ladrao: () => "Há Ladrão aberto. Este envelope só se abre com a casa fechada.",
  tempestade: () => "Hoje vocês já foram fundo em uma tempestade. O envelope fica para outra noite.",
};
const eEstes = (e) => (e.asos ? "Para casais casados, a sós, em casa." : "Só abre quando os dois querem. Qualquer um adia, sem explicar.");

export function envelope() {
  const t = ano();
  const d = C(t);
  const qual = app.tela.jardim ? "jardim" : "envelope";
  const e = d[qual];
  const agora = Date.now();
  const chama = (s) => (qual === "jardim" ? s.replace("Este envelope", "O Jardim").replace("envelope", "Jardim") : s);
  const espera = !app.estado.chaoAceito ? "fichas" : m.travaDoEnvelope(pg(), agora, qual);
  const aberto = m.estaRompido(pg(), qual);
  if (espera) {
    return pagina(`
      <main class="meio com-envelope">
        ${oEnvelope(t, !aberto, true, "", e)}
        <p class="serif centro">${chama(MOTIVO[espera](d))}</p>
        <p class="nota centro">${eEstes(e)}</p>
        <div class="pe">${botao("voltar", "Voltar")}</div>
      </main>`, { cabeca: voltarBarra(), t });
  }
  const i = app.tela.i;
  if (i === undefined) {
    // em dois aparelhos, cada um diz o seu sim no próprio, e a tela não conta ao outro quem já disse
    const jaDisse = app.dupla && !aberto && pedidoDeAbrir(t, qual) === app.dupla.lado;
    return pagina(`
      <main class="meio com-envelope">
        <h1 tabindex="-1">Antes de abrir</h1>
        ${oEnvelope(t, !aberto, false, "menor", e)}
        <p>${textoPorta}</p>
        <p class="violencia">${textoViolencia}</p>
        ${jaDisse ? `<p class="serif centro">O seu sim está guardado. ${chama("O envelope")} abre quando ${LADO[1 - app.dupla.lado].toLowerCase()} também quiser, no aparelho ${DELE[1 - app.dupla.lado]}.</p>`
          : `<button type="button" class="marcar" data-a="asos" aria-pressed="${Boolean(app.tela.asos)}"><i aria-hidden="true"></i>${e.asos ? "Somos casados e estamos a sós" : app.dupla && !aberto ? "Eu quero abrir" : "Os dois querem abrir agora"}</button>`}
        <div class="pe">${!jaDisse ? botao("romper", aberto ? chama("Abrir o envelope") : "Romper o lacre", app.tela.asos ? "" : "disabled") : ""}${jaDisse ? botao("envelope-adiar", "Deixar para outro dia", "", "contorno") : ""}</div>
      </main>`, { cabeca: voltarBarra(), t });
  }
  const c = e.cartas[i];
  return pagina(`
    <main class="tela-carta n-SELADO">
      <div class="papel">
        ${faixa("SELADO", e.titulo, "só para os dois")}
        <div class="corpo">
          <span class="numero" aria-hidden="true">${i + 1}</span>
          <div class="pergunta ${c.texto.length > 210 ? "longa" : ""}"><p>${frase(c.texto)}</p></div>
          <span class="fio" aria-hidden="true"></span>
          ${epigrafe(e.epigrafe)}
          <div class="rodape-carta"><span>${esc(d.titulo)}</span><span>${i + 1} de ${e.cartas.length}</span></div>
        </div>
      </div>
      <div class="acoes">
        ${c.nota ? `<p class="nota centro cuidado">${esc(c.nota)}</p>` : ""}${recadoDeErro()}
        ${i > 0 || e.asos ? `<p class="nota centro passar">Ninguém é obrigado a responder. Se não for a hora, ${i === e.cartas.length - 1 ? "fechem" : "sigam para a próxima"}, sem explicar.</p>` : ""}
        <div class="par">${botao("j-ant", "Anterior", i === 0 ? "disabled" : "", "contorno")}${i === e.cartas.length - 1 ? botao("voltar", "Fechar") : botao("j-prox", "Próxima")}</div>
        <div class="extras">${app.estado.ajustes.voz ? link("ouvir", "Ouvir") : ""}${link("guardar", "Guardar o aparelho")}${letraMaior()}</div>
      </div>
    </main>`, { classe: app.tela.entra ? "rompe entra" : "", t });
}

// ---------------------------------------------------------- folha da cadeira ---
export function folha() {
  const p = paginaDoAno(6);
  return pagina(`
    <main class="meio folha">
      <div class="papel-folha">
        <h1 tabindex="-1">HERANÇA</h1>
        <p class="serif centro">Para ${esc(p.registro.cadeira || "quem Deus mandar")}</p>
        <ul>${p.registro.bilhetes.map((b) => `<li>${esc(b.texto)}</li>`).join("")}</ul>
        <p class="ref">${esc(C(6).versiculo.texto)}<br>${esc(C(6).versiculo.referencia)}</p>
      </div>
      <div class="pe">${botao("imprimir", "Imprimir a folha")}${botao("voltar", "Voltar", "", "contorno")}</div>
    </main>`, { cabeca: voltarBarra(), t: 6 });
}

// ------------------------------------------------------- chão e nível --------
export function chao() {
  const primeira = !app.estado.chaoAceito;
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Chão seguro</h1>
      <ol class="fios regras">
        <li>${bola(1)}<span>Ninguém ganha. Vocês chegam juntos.</span></li>
        <li>${bola(2)}<span>Direito de passar: qualquer um pode dizer “passo”, sem explicar.</span></li>
        <li>${bola(3)}<span>Nada dito aqui vira arma depois.<small class="porta-segura">${PORTA_SEGURA}</small></span></li>
      </ol>
      <h2>Porta de saída</h2>
      <p>${textoPorta}</p>
      <p class="violencia">${textoViolencia}</p>
      ${primeira ? "" : `<h2>Difícil seguir?</h2>
      <p>Se um de vocês não estiver à vontade, ou se a conversa travar, parem e chamem quem pode ajudar.</p>
      ${conversa()}`}
      <div class="pe">${primeira ? botao("aceitar", "Combinado entre nós") : botao("voltar", "Voltar")}</div>
    </main>`, { cabeca: `<header class="barra">${noMenu("voltar", "Voltar")}<span class="vao"></span>${noMenu("ajuda", "Ajuda")}</header>` });
}

export function nivel() {
  const { estado, tela } = app;
  return pagina(`
    <main class="meio">
      ${daDupla()}<h1 tabindex="-1">A altura da conversa</h1>
      <ul class="marcadores">${C(1).niveis.map((n) => `
        <li><button type="button" data-a="nivel" data-v="${n.nivel}" aria-pressed="${n.nivel === estado.nivel}">
          <span class="disco"><b>${n.nivel}</b><strong>${n.nome}</strong></span>
          <small>${SUB_NIVEL[n.nivel - 1]}</small>
        </button></li>`).join("")}
      </ul>
      <p class="serif centro">Dá para mudar a altura a qualquer hora. Para subir, os dois confirmam${app.dupla ? ", cada um no seu aparelho" : ""}.</p>
      ${tela.subir ? confirmaSubida(tela.subir) : ""}
      ${pg().partida ? "" : `<h2 id="rot-comeca">Quem começa?</h2><div class="opcoes duas" role="group" aria-labelledby="rot-comeca">${LADO.map((x, i) => escolha("comeca", i, x, tela.comeca === i)).join("")}</div>${recadoDeErro()}`}
      <div class="pe">${tela.subir ? "" : botao("nivel-ok", pg().partida ? "Voltar ao tabuleiro" : "Começar no nível " + estado.nivel)}</div>
    </main>`, { t: ano(), cabeca: voltarBarra() });
}
export const confirmaSubida = (n) => `<div class="confirma" role="group" aria-label="Confirmar nível ${n}">
    <p>Subir para ${C(1).niveis[n - 1].nome}: os dois querem?</p>
    ${botao("subir-sim", "Sim, os dois querem")}${botao("subir-nao", "Ficar no nível " + app.estado.nivel, "", "contorno")}
  </div>`;

// ---------------------------------------------------- ajuda, ajustes, sobre ---
// Quando um dos dois não está à vontade ou não consegue seguir: o caminho para uma conversa de verdade. Igual para os dois, sem
// dizer quem precisou, e a mensagem pronta não conta nada do casal.
export const conversa = (classe = "contorno") => (CONTATO.nome ? botao("contato", `Conversar com o ${CONTATO.chama}`, "", classe) : "");
export const pilulaDeConversa = () => (CONTATO.nome ? `<button type="button" class="ver-mesa" data-a="contato">Falar com o ${CONTATO.chama}</button>` : "");
export const linkDeConversa = () => (CONTATO.nome ? link("contato", `Conversar com o ${CONTATO.chama}`) : "");
export const convite = () => (CONTATO.nome ? `<div class="escrito precisa-de-gente"><p>Difícil seguir? Vocês não precisam resolver isso sozinhos.</p>${botao("contato", `Conversar com o ${CONTATO.chama}`, "", "miudo")}</div>` : "");
export function contato() {
  const ola = encodeURIComponent(`Olá, ${CONTATO.chama}. Vim pelo jogo de casais e gostaria de conversar.`);
  return pagina(`
    <main class="meio porta contato">
      <h1 tabindex="-1">Conversar com o ${esc(CONTATO.chama)}</h1>
      <p class="serif">Se um de vocês não está à vontade, ou se a conversa travou, parem por aqui. Parar também é cuidar. Procurem o ${esc(CONTATO.chama)}: os dois juntos, ou um só.</p>
      <p><strong>${esc(CONTATO.nome)}</strong>, psicólogo, ${esc(CONTATO.registro)}. Atende casais e famílias, on-line.</p>
      <div class="pe"><a class="botao" href="https://wa.me/${CONTATO.zap}?text=${ola}" target="_blank" rel="noopener noreferrer">Chamar no WhatsApp</a><a class="botao contorno" href="tel:+${CONTATO.zap}">Ligar ${esc(CONTATO.fone)}</a></div>
      <p class="nota">O app não avisa o outro nem guarda que você abriu esta tela. A mensagem e a ligação ficam no seu aparelho.</p>
      <h2>Se não dá para esperar</h2>
      <p class="violencia">Perigo agora, 190. Violência, 180. Pensando em morrer, 188, a qualquer hora. ${esc(CONTATO.chama)} não atende urgência.</p>
      ${botao("ajuda", "Ver os telefones de ajuda", "", "contorno")}
    </main>`, { cabeca: `<header class="barra">${noMenu("voltar", "Voltar")}<span class="vao"></span>${noMenu("sair", "Sair rápido")}</header>` });
}

export function porta() {
  const fone = (n, t) => `<li><a href="tel:${n}"><b>${n}</b><span>${t}</span><em>LIGAR</em></a></li>`;
  return pagina(`
    <main class="meio porta">
      <h1 tabindex="-1">Porta de saída</h1>
      <p class="serif">${textoPorta}</p>
      <p class="violencia">${textoViolencia}</p>
      <ul class="fios fones">
        ${fone("190", "Polícia, em perigo agora")}
        ${fone("180", "Central de Atendimento à Mulher")}
        ${fone("188", "CVV, apoio emocional, a qualquer hora")}
        ${fone("192", "SAMU, risco imediato à vida")}
        ${fone("100", "Violência contra criança, idoso ou pessoa com deficiência")}
      </ul>
      <p class="nota">O app não guarda que você abriu esta tela. A ligação fica no registro de chamadas do aparelho.</p>
      <div class="pe">${conversa()}${botao("sair", "Sair rápido")}</div>
      <p class="nota centro outra-ajuda">Procurando como jogar ou letra maior? ${link("regras", "Como se joga")}${link("ajustes", "Tamanho da letra")}</p>
    </main>`, { cabeca: `<header class="barra">${noMenu("voltar", "Voltar")}<span class="vao"></span>${noMenu("chao", "Chão seguro")}${noMenu("sair", "Sair rápido")}</header>` });
}

const caminho = (acao, titulo, linha) => `<li><button type="button" class="caminho" data-a="${acao}"><strong>${titulo}</strong><small>${linha}</small></button></li>`;
export function ajustes() {
  const a = app.estado.ajustes;
  const chave = (acao, rotulo, ligado) => `<li><button type="button" class="marcar" data-a="${acao}" aria-pressed="${ligado}"><i aria-hidden="true"></i>${rotulo}<span class="estado">${ligado ? "ligado" : "desligado"}</span></button></li>`;
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Ajustes</h1>
      <h2 id="rot-letra">Tamanho da letra da carta</h2>
      <div class="opcoes" role="group" aria-labelledby="rot-letra">
        ${["Normal", "Grande", "Maior"].map((r, i) => `<button type="button" data-a="letra" data-v="${i + 1}" aria-pressed="${a.letra === i + 1}">${r}</button>`).join("")}
      </div>
      <h2>Leitura, cor e som</h2>
      <ul class="fios">
        ${chave("voz", "Ler em voz alta", a.voz)}
        ${chave("contraste", "Mais contraste", a.contraste)}
        ${chave("som", "Sons do jogo", a.som)}
        ${chave("mesa3d", "Tabuleiro em 3D", a.mesa3d !== false)}
      </ul>
      <p class="nota">Com a leitura ligada, as cartas gravadas são lidas em duas vozes, uma na vez dele e outra na vez dela, e a vez é avisada antes do dado. Onde não há gravação, lê a voz do próprio aparelho; sem voz instalada em português, essa leitura não toca. Os sons são cinco, curtos: dado, passo, papel, semente e Pacto. O tabuleiro em 3D vale nas seis temporadas, e no jogo cada um escolhe se olha de perto ou a mesa toda.</p>
      <h2>O jogo e vocês</h2>
      <ul class="fios caminhos">
        ${caminho("video", "Como se joga, em vídeo", "Um por temporada e um para dois aparelhos")}
        ${guardada() ? "" : caminho("lembrete", "Um lembrete por semana", app.textos.lembrete === "nao" ? "Desligado aqui dentro" : "Aqui dentro e no calendário")}
        ${caminho("levar", "Levar para outro aparelho", "O que vocês escreveram, em um arquivo")}
        ${caminho("vida", "Quando a vida muda", guardada() ? "A casa está guardada" : "Separação ou luto: a casa fica guardada")}
      </ul>
      ${nosAjustes()}
      <h2>O que fica guardado</h2>
      <p class="nota">${app.dupla ? "Neste aparelho e no outro" : "Só neste aparelho"}: nível, partidas, fichas, cartas que já saíram, datas, estes ajustes, o que vocês escreverem no jogo e, se vocês quiserem, a assinatura${Object.keys(app.fotos).length ? " e a foto do bilhete" : ""}. O app não pede o nome de vocês.</p>
      <p class="nota">Com dois aparelhos ligados, a partida, a Caderneta, as datas e as assinaturas passam de um para o outro pelo servidor do jogo. ${app.nuvem ? `Vão fechadas, e só os dois aparelhos abrem. Ficam lá enquanto os aparelhos estiverem ligados e somem quando a ligação é desfeita. O servidor fica nos Estados Unidos ${PEDE_CONTA ? "e não recebe o nome de vocês." : "e não recebe nome nem e-mail."}` : "Não ficam gravadas lá: passam pela memória dele e somem quando ele é desligado."}</p>
      ${app.dupla && paginasDeAntes().length ? `<p class="nota">Com os aparelhos ligados, vale uma partida só. A que saiu está guardada aqui, com o que vocês escreveram.</p>${app.tela.antes ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Trazer de volta a partida guardada? Ela toma o lugar da que está nos dois, e a de agora fica guardada no lugar dela.</p>${botao("antes-sim", "Trazer de volta")}${botao("antes-nao", "Ficar com a dos dois", "", "contorno")}</div>` : botao("antes", "Trazer de volta a partida guardada", "", "contorno")}` : ""}
      ${app.tela.apagar
        ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Apagar partidas, Caderneta, textos, datas e ajustes deste aparelho${PEDE_CONTA ? ", e sair da conta" : ""}? Não dá para desfazer.</p>${botao("apagar-sim", "Apagar tudo")}${botao("apagar-nao", "Manter", "", "contorno")}</div>`
        : botao("apagar", "Apagar tudo", "", "contorno")}
      <div class="pe">${botao("voltar", "Voltar")}</div>
    </main>`, { cabeca: voltarBarra() });
}

export function sobre() {
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Sobre</h1>
      <img class="logo" src="img/logo-petroleo.png" width="640" height="204" alt="Casados para a Glória de Deus">
      <p class="serif">TRÊS DOBRAS é um jogo cooperativo para casais, do ministério Casados para a Glória de Deus. São seis temporadas, e cada uma constrói uma parte da casa.</p>
      <p>O jogo não substitui acompanhamento profissional.</p>
      <p>${PEDE_CONTA ? "Para entrar, cada um cria uma conta com e-mail e senha. O e-mail e a senha, embaralhada, ficam no serviço de contas que hospeda o jogo, nos Estados Unidos, e servem só para entrar. O jogo guarda também o dia da última entrada. Para apagar a conta, falem com quem mandou o endereço. Não há medição de uso." : "Não há cadastro nem medição de uso."} Quem hospeda os arquivos registra o acesso a eles, como em qualquer site.</p>
      <p>Para guardar no aparelho: no menu do navegador, escolham “Adicionar à tela de início”.</p>
      <h2>Licenças</h2>
      <p class="nota">O jogo é de uso livre sem fins comerciais: quem copiar ou adaptar cita a fonte e mantém esta mesma licença, a Creative Commons CC BY-NC-SA 4.0.</p>
      <p class="nota">As letras Gentium Book Plus e Lato são de licença aberta, a OFL (Open Font License).</p>
      <p class="nota">O tabuleiro em 3D usa a biblioteca three.js, de licença aberta, a MIT.</p>
      <div class="pe">${conversa()}${botao("voltar", "Voltar")}</div>
    </main>`, { cabeca: voltarBarra() });
}
