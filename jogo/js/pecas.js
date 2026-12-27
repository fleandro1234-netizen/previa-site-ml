// Peças que todas as telas usam: o estado aberto, os textos da temporada e os pedaços de desenho (faixa, medalha, botão, campo).
import * as m from "../motor.mjs";
import { iconeMenu } from "./desenhos.js";

// o que está aberto agora. Só `estado`, `jornada` e `textos` são gravados.
// `vendo`: a temporada da jornada que está na tela, quando não é a de agora. `rascunhos`: o que se digitou e ainda não valeu, por tela.
export const app = { conteudo: {}, estado: null, jornada: null, textos: {}, fotos: {}, rascunhos: {}, chave: "", vendo: 0, vista: "abertura", pilha: [], tela: {}, semGravar: false, revisao: false, servidor: false };

export const LADO = ["Ele", "Ela"];
export const DELE = ["dele", "dela"];
// na mesa, 0 é ele e 1 é ela, porque o casal diz quem começa. Só partida da versão antiga não tem essa escolha.
export const semNome = () => { const p = app.estado.anos[app.estado.ano].partida; return Boolean(p) && (p.comeca ?? null) === null; };
export const nomeVez = (i) => (semNome() ? ["Vez de quem começou", "Vez do outro"][i] : `Vez ${DELE[i]}`);
export const donoDe = (i) => (semNome() ? ["de quem começou", "do outro"][i] : DELE[i]);
export const quemE = (i) => (semNome() ? ["Quem começou", "O outro"][i] : LADO[i]);
export const PORTA_SEGURA = "Contar a um pastor, a um profissional ou à polícia o que ameaça a sua segurança ou a dos filhos nunca quebra esta regra. Segredo de casal protege a conversa. Não protege agressão.";
const NUMERO = ["Nenhum", "Um", "Dois", "Três", "Quatro", "Cinco", "Seis", "Sete", "Oito", "Nove", "Dez", "Onze", "Doze"];
export const porExtenso = (n) => NUMERO[n] ?? String(n);
export const SUB_NIVEL = ["para começar", "para se abrir", "para ir mais fundo"];
export const FICHA = { T: "TEMPO", D: "DINHEIRO", E: "ENERGIA" };
export const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export const ano = () => app.estado.ano;
export const C = (t = ano()) => app.conteudo[t];
export const pg = () => app.estado.anos[ano()];

export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const frase = (t) => esc(t).replace(/\d+\.\d+(-\d+)?/g, '<span class="junto">$&</span>');
export const icone = (id, classe = "icone") => `<svg class="${classe}" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;

const FIXOS = { ESPELHO: { nome: "ESPELHO", icone: "ESPELHO" }, INICIO: { nome: "INÍCIO", icone: "INICIO" }, ALTAR: { nome: "ALTAR", icone: "ALTAR" }, SELADO: { nome: "SELADO", icone: "TOQUE" } };
export const naipe = (id, t = ano()) => C(t).naipes.find((n) => n.id === id) ?? { ...FIXOS[id], legenda: id === "ESPELHO" ? C(t).espelho.titulo : C(t).altar.titulo };
export const nomeNaipe = (id, t) => naipe(id, t).nome;
export const legenda = (id, t) => naipe(id, t).legenda;

export const botao = (acao, rotulo, extra = "", classe = "") => `<button type="button" class="botao ${classe}" data-a="${acao}" ${extra}>${rotulo}</button>`;
export const link = (acao, rotulo, extra = "") => `<button type="button" class="texto" data-a="${acao}" ${extra}>${rotulo}</button>`;
// letreiro com a letra da arte impressa: o desenho para os olhos, o texto para o leitor de tela
const PROPORCAO = { MARCA: [514, 197], "MARCA-LINHA": [880, 97], ALTAR: [410, 75], PACTO: [556, 75], JARDIM: [608, 187] };
export const letreiro = (id, texto = "") => `${texto ? `<span class="so-leitor">${texto}</span>` : ""}<svg class="letreiro l-${id}" viewBox="0 0 ${PROPORCAO[id].join(" ")}" aria-hidden="true" focusable="false"><use href="#l-${id}"/></svg>`;
export const filete = () => `<div class="filete" aria-hidden="true">${icone("ALTAR")}</div>`;
export const medalha = (id, t) => `<span class="medalha">${icone(naipe(id, t).icone)}</span>`;
export const bola = (n) => `<span class="bola" aria-hidden="true">${n}</span>`;
// a trança em pé, do verso das cartas e do tabuleiro
export const trancaEmPe = () => `<svg class="tranca-em-pe" viewBox="0 0 28 240" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g transform="translate(28 0) rotate(90)"><use href="#tranca" width="240" height="28"/></g></svg>`;
// a face do dado montável
const PINOS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export const faceDado = (n) => `<svg class="face" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect x="1.5" y="1.5" width="37" height="37" rx="7"/>${PINOS[n].map(([x, y]) => `<circle cx="${20 + x * 10}" cy="${20 + y * 10}" r="4"/>`).join("")}</svg>`;
export const pontos = (n, de = 5) => `<span class="pontos" aria-hidden="true">${Array.from({ length: de }, (_, i) => `<i class="${i < n ? "cheio" : ""}"></i>`).join("")}</span>`;

// O menu do alto: o desenho em cima, o nome embaixo.
const NO_MENU = { voltar: "voltar", inicio: "voltar", sair: "fechar", "regras-da-mesa": "regras", chao: "chao", ajuda: "ajuda" };
export const noMenu = (acao, rotulo) => `<button type="button" class="no-menu" data-a="${acao}">${iconeMenu(NO_MENU[acao])}<span>${rotulo}</span></button>`;
export function barra(esquerda = noMenu("inicio", "Início"), direita = "") {
  return `<header class="barra">${esquerda}<span class="vao"></span>${direita}${noMenu("chao", "Chão seguro")}${noMenu("ajuda", "Ajuda")}</header>`;
}
export const voltarBarra = () => barra(noMenu("voltar", "Voltar"));
// um desenho no alto da tela, de borda a borda
export const noAlto = (desenho, classe = "") => `<div class="no-alto ${classe}">${desenho}</div>`;
// A casa toma a tela inteira: o título em cima, a frase e os botões embaixo. O que vem depois fica na mesma página, a um toque.
export const casaCheia = ({ titulo, texto, legenda, nova = 0, botoes = "", menor = false }) => `<section class="casa-cheia escura ${menor ? "menor" : ""}">
      ${barra()}<canvas class="obra" id="obra" ${nova ? `data-nova="${nova}"` : ""} role="img" aria-label="${legenda}"></canvas>
      <h1 tabindex="-1">${titulo}</h1>
      <div class="pe"><p class="serif centro">${texto}</p>${botoes}</div>
    </section>`;
// na primeira, a faixa do alto é a trança da arte; nas outras, a textura do tabuleiro entra pelo estilo
// doze voltas da trança: mais larga que qualquer tela, ela aparece inteira na altura e só sobra dos lados
const TRANCA = `<svg class="tranca" viewBox="0 0 2880 28" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${Array.from({ length: 12 }, (_, i) => `<use href="#tranca" x="${i * 240}" width="240" height="28"/>`).join("")}</svg>`;
export function pagina(conteudo, { escura = false, cabeca = barra(), classe = "", t = 0 } = {}) {
  if (t === 1 && !escura) cabeca = cabeca.replace("</header>", `${TRANCA}</header>`);
  return `<div class="tela ${t ? `t${t}` : ""} ${escura ? "escura" : ""} ${classe}">${cabeca}${conteudo}</div>`;
}
export function faixa(tipo, titulo, sub) {
  return `<div class="faixa">${medalha(tipo)}<div><h1 tabindex="-1">${titulo}</h1><p>${sub}</p></div></div>`;
}
// O verso da carta, que vira na chegada: cada temporada tem a própria capa, com o nome do jogo.
// A primeira é a que foi para a gráfica: moldura dourada, trança e o casal. As outras saem da arte dos tabuleiros (ferramentas/gerar_versos.py).
export const artesDoVerso = (t) => (t === 1 ? ["img/casal-ouro.png"] : [`img/versos/f${t}.webp`, `img/versos/v${t}.webp`]);
export const capaDoAno = (t) => `<img class="capa-ano" src="${artesDoVerso(t)[1]}" width="896" height="1400" alt="">`;
export const versoDaCarta = (t = ano()) => `<div class="verso-carta verso-t${t}" aria-hidden="true">${t === 1
  ? `${trancaEmPe()}${letreiro("MARCA-LINHA")}${filete()}<span class="ref-verso">${esc(C(t).versiculo.referencia)}</span>${trancaEmPe()}<img src="img/casal-ouro.png" width="360" height="243" alt="">`
  : `<img class="fundo" src="${artesDoVerso(t)[0]}" width="640" height="1000" alt="">${capaDoAno(t)}`}</div>`;

// a citação numa linha e a referência em outra
export function epigrafe(texto) {
  const [citacao, ref] = texto.split("”, ");
  return `<p class="epigrafe">${esc(citacao)}”<span>${esc(ref ?? "")}</span></p>`;
}

// uma ou várias fichas, com o nome do ano: 1 semente, 3 pedras, 2 rebites
export const quantas = (n, t = ano()) => `${n} ${n === 1 ? C(t).ficha.uma : C(t).ficha.muitas}`;
export const plantou = (id, t = ano()) => ({ 1: "Semente plantada em", 2: "Pedra guardada em", 3: "Rebite preso em", 4: "Lugar posto em", 5: "Âncora firmada em", 6: "Ramo enxertado em" })[t] + (id === "ANCORA" ? " casa." : ` ${nomeNaipe(id, t)}.`);

export function painel(id, miolo, { acao = "", rotulo = "", t = ano() } = {}) {
  const dentro = `${medalha(id, t)}<span class="dados"><strong>${nomeNaipe(id, t)}</strong><em>${legenda(id, t)}</em>${miolo}</span>`;
  return acao
    ? `<li><button type="button" class="canteiro n-${id}" data-a="${acao}" data-v="${id}" aria-label="${rotulo}">${dentro}</button></li>`
    : `<li><div class="canteiro n-${id}" role="group" aria-label="${rotulo}">${dentro}</div></li>`;
}
export const marcas = (n, rotulo, de) => `<span class="linha">${pontos(n, de)}${rotulo ? `<span>${rotulo}</span>` : ""}</span>`;

// ------------------------------------------------------------------ campos --
// O que se digita fica em tela.campos enquanto a tela está aberta: redesenhar não apaga o que a pessoa escreveu.
// Saiu da tela no meio da frase, ou o outro celular andou: o rascunho espera e volta quando o campo reabre.
const valor = (nome, padrao) => app.tela.campos?.[nome] ?? app.rascunhos[app.chave]?.[nome] ?? padrao ?? "";
export const campo = (nome, rotulo, { padrao = "", max = 120, tipo = "text", linhas = 0, dica = "", extra = "" } = {}) => `<label class="campo"><span>${rotulo}</span>${linhas
  ? `<textarea name="${nome}" rows="${linhas}" maxlength="${max}" ${extra}>${esc(valor(nome, padrao))}</textarea><small class="faltam" role="status"></small>`
  : `<input name="${nome}" type="${tipo}" ${tipo === "text" ? `maxlength="${max}" autocomplete="off"` : ""} value="${esc(valor(nome, padrao))}" ${extra}>${tipo === "text" && max > 20 ? `<small class="faltam" role="status"></small>` : ""}`}${dica ? `<small>${dica}</small>` : ""}</label>`;
export const lido = (nome, padrao = "") => valor(nome, padrao);
export const dataEHora = (prefixo = "", { data = "", hora = "" } = {}) => `<div class="par">${campo(prefixo + "data", "Dia", { tipo: "date", padrao: data, extra: `min="${hoje()}"` })}${campo(prefixo + "hora", "Hora", { tipo: "time", padrao: hora })}</div>`;
export const escolha = (acao, v, rotulo, ligado, classe = "") => `<button type="button" class="${classe}" data-a="${acao}" data-v="${v}" aria-pressed="${Boolean(ligado)}">${rotulo}</button>`;
// Tirar ou apagar pede confirmação no próprio lugar. `chave` diz qual item da lista está perguntando.
export const confirmarAntes = (chave, pergunta, sim, pedir) => (app.tela.apagando === chave
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>${pergunta}</p>${sim}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : pedir);
// quem está no computador assina com o mouse
export const comQue = () => (matchMedia("(hover: hover) and (pointer: fine)").matches ? "com o mouse" : "com o dedo");
// no celular deitado o tabuleiro em pé fica pequeno: este botão o abre na largura toda, e a página rola
export const verMaior = () => `<button type="button" class="texto ver-maior" data-a="tabuleiro-maior" aria-pressed="${Boolean(app.tela.grande)}">${app.tela.grande ? "Ver o tabuleiro inteiro" : "Ver o tabuleiro maior"}</button>`;
export const recadoDeErro = () => (app.tela.erro ? `<p class="erro" role="alert">${esc(app.tela.erro)}</p>` : "");

// ------------------------------------------------------------------- datas --
export const hoje = () => new Date().toLocaleDateString("sv-SE");
export const dataLonga = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
export const dataCurta = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
export const hora = (hhmm) => hhmm.replace(":", "h").replace(/h00$/, "h");
// "hoje, às 22h30" ou "amanhã, às 8h"
export function quando(ms) {
  const d = new Date(ms);
  const dia = d.toLocaleDateString("sv-SE");
  const amanha = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE");
  const h = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${dia === hoje() ? "hoje" : dia === amanha ? "amanhã" : dataCurta(dia)}, às ${hora(h)}`;
}
// a próxima vez em que o relógio marca essa hora (sempre dentro de 24 horas)
export function proximaVez(hhmm, agora = Date.now()) {
  const [h, min] = hhmm.split(":").map(Number);
  const d = new Date(agora);
  d.setHours(h, min, 0, 0);
  if (d.getTime() <= agora) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// ------------------------------------------------------------------- texto --
export const carta = (monte, id, t = ano()) => (monte === "ESPELHO" ? C(t).espelho.cartas : C(t).cartas[monte]).find((c) => c.id === id);
// Espera e Envio começam com as mesmas três letras de Espelho e Envelope: vão por extenso, para a sigla ser de uma carta só.
export const siglaDe = (id) => id.replace(/^(ESPERA|ENVIO)-/, "$1 ").replace(/^([A-Z]{2,3})[A-Z]*-/, "$1 ");
export const lista = (nomes) => (nomes.length < 2 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`);
export const nomeMuro = (id) => C(2).muros.find((x) => x.id === id).nome;
export const ladrao = (id) => C(3).ladroes.find((x) => x.id === id);
export const nomeDoEnvelope = (t = ano()) => C(t).envelope.titulo;
// a parte da casa que o casal já construiu: Pacto assinado na mesa ou temporada passada na jornada
export const construidas = () => m.TEMPORADAS.filter((t) => app.estado.anos[t].pactoData || app.jornada?.anos?.[t]?.passou);
// Na jornada o celular tem dono, então a frase vem na forma certa de quem lê: "ele(a)" é sempre o outro, e "cansado(a)" é
// quem lê, menos quando a frase já falava do outro ("ele(a) está cansado(a)"). Na mesa, os dois leem juntos e fica como na carta.
export function paraQuem(texto, leitor) {
  const o = 1 - leitor;
  return texto.split(/(?<=[.?!”]) (?=[A-ZÀ-Ú“])/).map((f) => f.replace(/([a-zà-ú-]+)\(a\)/gi, (tudo, palavra, onde) => {
    const p = palavra.toLowerCase();
    if (["ele", "dele", "nele"].includes(p)) return o ? palavra.slice(0, -1) + "a" : palavra;
    if (p.endsWith("-o")) return o ? palavra.slice(0, -1) + "a" : palavra;
    const antes = f.slice(0, onde).toLowerCase();
    const doOutro = Math.max(...[...antes.matchAll(/(?<![a-zà-ú])ele\(a\)|(?<![a-zà-ú])o outro(?![a-zà-ú])/g)].map((x) => x.index), -1);
    const meu = Math.max(...[...antes.matchAll(/(?<![a-zà-ú])(você|te|si)(?![a-zà-ú])/g)].map((x) => x.index), -1);
    const ela = doOutro > meu ? o : leitor;
    return !ela ? palavra : palavra.endsWith("o") ? palavra.slice(0, -1) + "a" : palavra + "a";
  })).join(" ");
}
// Pergunta se responde ouvindo; pedido se responde vendo o gesto. A tela pergunta do jeito certo em cada caso.
export function tipoDoCartao(texto) {
  const semFala = texto.replace(/“[^”]*”/g, "");
  return semFala.includes("?") || /^(Conte|Diga|Complete|Fale|Descreva|Confesse|Responda|Explique|Compare|Cite)m?\b/.test(texto) ? "ouvir" : "ver";
}
// a passagem que a carta manda ler, aberta aqui mesmo
export const lerAqui = (c) => (!c?.passagem ? "" : app.tela.lendo === c.passagem.ref
  ? `<blockquote class="passagem"><p>${esc(c.passagem.texto)}</p><cite>${esc(c.passagem.ref)}</cite></blockquote>`
  : link("ler-aqui", `Ler ${esc(c.passagem.ref)} aqui`, `data-v="${esc(c.passagem.ref)}"`));
export const letraMaior = () => link("letra-maior", app.estado.ajustes.letra < 3 ? "Letra maior" : "Letra normal");
export const contagem = (n, meta) => (n > meta ? `${n} cartões. Bastavam ${meta}.` : `${n} de ${meta} cartões`);
// a regra do ano em três linhas, na primeira vez de cada aparelho
export const jaViuARegra = (t, modo) => !app.conteudo[t].explica || Boolean(app.textos[`visto/regra/${t}/${modo}`]);
export const tresLinhas = (t, modo) => `<ol class="fios regras">${app.conteudo[t].explica[modo].map((x, i) => `<li>${bola(i + 1)}<span>${esc(x)}</span></li>`).join("")}</ol><p class="nota centro">No tabuleiro, ${esc(app.conteudo[t].mapa.cheio)}.</p>`;
export const regraDoAno = (t, modo) => `<h1 tabindex="-1">${esc(app.conteudo[t].regra)}</h1><p class="serif centro">A regra desta temporada, antes de começar.</p>${tresLinhas(t, modo)}<div class="pe">${botao("regra-entendi", "Entendemos", `data-v="${t}/${modo}"`)}</div>`;
