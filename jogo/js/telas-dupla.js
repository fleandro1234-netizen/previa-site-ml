// Jogar em dois aparelhos: ligar um ao outro, e de quem é cada toque durante a partida. As telas do jogo são as da mesa; aqui
// se tira, do aparelho de quem espera, o que só o outro pode tocar, e se diz o que ele está fazendo.
import { app, ano, C, pg, esc, botao, link, pagina, voltarBarra, campo, lido, recadoDeErro, LADO, DELE } from "./pecas.js";
import { nomeDaTemporada } from "./telas.js";
import { codigoNaTela } from "./guarda.js";
import { ir, entrarEm, erro, anunciar, largarRascunho } from "./nucleo.js";
import { recolherRascunhos } from "./escritos.js";
import * as ligacao from "./ligacao.js";
import * as dupla from "./dupla.js";

const eu = () => app.dupla.lado;
export const oOutro = () => LADO[1 - eu()];                    // "Ele" ou "Ela": sempre quem está no outro aparelho
export const doOutro = () => DELE[1 - eu()];
const P = () => pg()?.partida;
// a partida a dois está valendo: cada um toca só no que é seu
export const emDupla = () => Boolean(app.dupla && !app.dupla.soAqui && P());
// cada um escolhe de onde olha a mesa em 3D: de perto ou a mesa toda. Em um aparelho, vale a escolha de quem está na vez.
export const quemOlha = () => (emDupla() ? app.dupla.lado : app.tela.vezDe ?? P()?.vez ?? 0);

// ------------------------------------------------------------------ ligar ---
const SAIU = '<p class="erro">Este aparelho saiu da ligação: ela passou para outro aparelho ou foi desfeita. O que foi jogado e escrito aqui continua neste aparelho.</p>';
export function ligar() {
  const s = app.tela;
  const venceu = app.codigoVenceu ? '<p class="erro" role="status">O código venceu: ele vale por trinta minutos. Criem outro.</p>' : "";
  if (app.esperando && !s.daCamera) {
    return pagina(`<main class="meio"><h1 tabindex="-1">O código de vocês</h1>
      ${codigoNaTela(app.esperando.codigo)}
      <p class="serif centro">A distância: no outro aparelho, abram este mesmo endereço, entrem em casa, toquem em “Jogar em dois aparelhos” e em “Já tenho um código”.</p>
      <p class="nota centro">Vale por trinta minutos e serve uma vez só. Esta tela muda sozinha quando o outro entrar.</p>
      <div class="pe">${botao("desistir", "Cancelar o código", "", "contorno")}</div></main>`, { cabeca: voltarBarra() });
  }
  if (app.dupla) return ligados();
  if (s.passo === "lado") {
    return pagina(`<main class="meio"><h1 tabindex="-1">De quem é este aparelho?</h1>${venceu}
      <p class="serif centro">É para o jogo saber de quem é a vez em cada aparelho. Ele não pede nome.</p>
      <div class="par">${botao("criar", "Dele", 'data-v="0"')}${botao("criar", "Dela", 'data-v="1"')}</div>${recadoDeErro()}</main>`, { cabeca: voltarBarra() });
  }
  if (s.passo === "codigo") {
    return pagina(`<main class="meio"><h1 tabindex="-1">${s.daCamera ? "Ligar os dois aparelhos" : "Digitem o código"}</h1>
      ${s.daCamera ? `<p class="serif">O código veio pela câmera. Confiram se é o mesmo que está no outro aparelho.</p>${app.esperando ? '<p class="nota">O código que este aparelho tinha criado deixa de valer.</p>' : ""}` : ""}
      ${campo("codigo", "As seis letras do outro aparelho", { max: 8, extra: 'autocapitalize="characters" spellcheck="false" class="letras"' })}${recadoDeErro()}
      <div class="pe">${botao("entrar", "Ligar os aparelhos")}</div></main>`, { cabeca: voltarBarra() });
  }
  return pagina(`<main class="meio"><h1 tabindex="-1">Em dois aparelhos</h1>
      ${app.ligacaoSaiu ? SAIU : venceu}
      <p class="serif">É o mesmo jogo, com um aparelho para cada um. Quem está na vez rola o dado e toca na carta no seu. No outro, o peão anda e a mesma carta vira.</p>
      <p>O nível e as temporadas valem para os dois. Se cada aparelho já tem um jogo, fica o que estiver mais adiantado.</p>
      ${app.servidor ? `<p class="centro">${link("video", "Ver no vídeo como se faz", 'data-v="7"')}</p>${botao("ligar-dois", "Criar o código")}${botao("ligar-codigo", "Já tenho um código", "", "contorno")}`
        : `<p class="nota">Este endereço ainda não liga dois aparelhos: isso precisa do servidor do jogo.</p>`}${recadoDeErro()}
    </main>`, { cabeca: voltarBarra() });
}
const ligados = () => pagina(`<main class="meio"><h1 tabindex="-1">Os dois aparelhos estão ligados</h1>
    <p class="serif centro">Este é o aparelho ${DELE[eu()]}. ${app.dupla.junto ? `${oOutro()} está com o jogo aberto.` : `O aparelho ${doOutro()} está com o jogo fechado.`}</p>
    ${avisos()}
    <div class="pe">${botao("jogar-a-dois", P() ? "Ir para o tabuleiro" : `Ir para a ${nomeDaTemporada(ano())}`)}</div>
    ${app.tela.parar ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Desfazer a ligação? O jogo continua inteiro em cada aparelho, e cada um segue sozinho. Para ligar de novo, é só criar outro código.</p>${botao("parar-sim", "Desfazer a ligação")}${botao("parar-nao", "Manter", "", "contorno")}${recadoDeErro()}</div>`
    : app.tela.novo ? aparelhoNovo() : `<nav class="atalhos" aria-label="A ligação">${link("celular-novo", "Mudou de aparelho?")}${link("parar", "Desfazer a ligação")}</nav>`}
  </main>`, { cabeca: voltarBarra() });
// trocar de aparelho sem perder o jogo: o código vale para um lado só, e o aparelho antigo desse lado sai
const aparelhoNovo = () => `<div class="confirma" role="group" aria-label="Mudou de aparelho?">${app.tela.novo === true
  ? `<p>De quem é o aparelho novo? O jogo continua de onde está.</p><div class="par">${botao("codigo-novo", "Meu", `data-v="${eu()}"`)}${botao("codigo-novo", eu() ? "Dele" : "Dela", `data-v="${1 - eu()}"`)}</div>${recadoDeErro()}`
  : `${codigoNaTela(app.tela.novo)}<p>Ou, no aparelho novo: “Jogar em dois aparelhos”, “Já tenho um código”. Vale por trinta minutos e serve uma vez só.</p>`}${botao("celular-novo-nao", "Fechar", "", "contorno")}</div>`;

// ----------------------------------------------------------- de quem é o toque
const vez = () => P().vez;
const quemOuve = () => 1 - P().vez;
// Devolve 0, 1 ou null (os dois podem). O que não está aqui é de quem quiser: voltar, regras, vídeo, vozes, Caderneta.
const DE_QUEM = {
  rolar: vez, nosso: vez, "nosso-nao": vez, passos: vez, cumprir: vez,
  passo: () => (P().fase === "espelho-conta" ? quemOuve() : vez()),
  acertou: quemOuve, errou: quemOuve, plantar: quemOuve,
  "mostrar-linha": () => 1 - P().linha.de, "mudar-linha": () => 1 - P().linha.de, "nao-e-isso": () => P().linha.de,
  "plantar-linha": (v) => (v === "nossa" ? null : P().linha.de),
  assina: Number, "assinar-dedo": Number, "assinar-pronto": () => app.tela.assinando,
  muro: () => (P().x.muros.length ? 1 - P().x.muros[0].de : vez()), ferida: quemOuve, "muro-espelho": vez, "derrubar-este": (v) => P().x.muros[Number(v)]?.de ?? null,
  derrubar: () => { const de = new Set(P().x.muros.map((w) => w.de)); return de.size === 1 ? [...de][0] : null; },   // só de um: o botão é dele
  "do-ladrao": vez, pagar: vez, por: vez, nomear: vez, "fim-da-rodada": vez,
  "guardar-memorias": vez, mare: vez, "da-mare": vez, "guardar-abrigo": quemOuve, "guardar-cadeira": vez, bilhete: vez,
};
const CAMPOS = [[/^linha$/, "mostrar-linha"], [/^abrigo$/, "guardar-abrigo"], [/^memoria-/, "guardar-memorias"], [/^cadeira$/, "guardar-cadeira"], [/^bilhete$/, "bilhete"], [/^lugar-/, "nomear"]];
export function podeTocar(acao, v) {
  if (!emDupla() || !(acao in DE_QUEM)) return true;
  const quem = DE_QUEM[acao](v);
  return quem === null || quem === undefined || quem === eu();
}
// o que o outro está fazendo, dito para quem espera
const ESPERA = {
  rolar: () => (vez() === eu() ? "" : `${oOutro()} rola o dado.`),      // na minha vez, o que saiu da tela foi só o muro do outro
  carta: () => `Agora você ouve. Quem responde é ${oOutro().toLowerCase()}.`,
  espelho: () => (vez() === eu() ? `Responda em voz alta. Quem diz se acertou é ${oOutro().toLowerCase()}.` : `${oOutro()} responde por você. Depois, diga se acertou.`),
  "espelho-conta": () => `${oOutro()} conta a resposta e escolhe.`,
  pacto: () => (P().assinou[eu()] && !P().assinou[1 - eu()] ? `Falta ${oOutro().toLowerCase()} assinar, no aparelho ${doOutro()}.` : ""),
  muros: () => `${oOutro()} escolhe agora.`,
  ferida: () => `${oOutro()} responde só por si.`,
  "muro-espelho": () => `${oOutro()} diz se algum muro apareceu.`,
  ladrao: () => `${oOutro()} segue e anda.`,
  fichas: () => `Escolham juntos. Quem toca nas fichas é ${oOutro().toLowerCase()}.`,
  memorias: () => `Lembrem juntos. Quem escreve é ${oOutro().toLowerCase()}.`,
  mare: () => (P().x.mare.dado ? `${oOutro()} segue.` : `${oOutro()} rola o dado da tempestade.`),
  abrigo: () => `${oOutro()} escreve a resposta verdadeira.`,
  cadeira: () => `Decidam juntos. Quem escreve é ${oOutro().toLowerCase()}.`,
  bilhete: () => `${oOutro()} decide se a resposta vira bilhete.`,
  completar: () => `${oOutro()} escreve este bilhete.`,
};
const espera = () => {
  const frase = app.vista === "derrubar" ? `${oOutro()} derruba os que levantou, no aparelho ${doOutro()}.` : ESPERA[P().fase]?.() ?? "";
  return `${frase ? `<p class="serif centro espere">${frase}</p>` : ""}${app.dupla.junto ? "" : `<p class="nota centro">O aparelho ${doOutro()} está com o jogo fechado.</p>${link("as-duas-vezes", "Jogar as duas vezes neste aparelho")}`}`;
};
// Recebe a tela da mesa e devolve a deste aparelho: sai o que é do outro, entra o que ele está fazendo.
export function destaTela(html) {
  if (!app.dupla && !app.ligacaoSaiu) return html;
  const molde = document.createElement("template");
  molde.innerHTML = html;
  const raiz = molde.content;
  let tirou = false;
  const sai = (el) => {
    const casa = el.closest("li");
    // na lista de canteiros e nas fichas da Mesa, o lugar continua à vista, só que sem toque
    if (el.closest(".canteiros, .postos")) { const x = document.createElement(el.closest(".postos") ? "i" : "div"); x.className = el.className; x.innerHTML = el.innerHTML; el.replaceWith(x); } else el.remove();
    if (casa && !casa.textContent.trim()) casa.remove();
  };
  for (const el of raiz.querySelectorAll("[data-a]")) if (!podeTocar(el.dataset.a, el.dataset.v)) { sai(el); tirou = true; }
  if (emDupla()) for (const el of raiz.querySelectorAll("[name]")) { const dono = CAMPOS.find(([nome]) => nome.test(el.name)); if (dono && !podeTocar(dono[1])) { el.closest(".campo").remove(); tirou = true; } }
  for (const el of raiz.querySelectorAll(".par, .rolagem, .dado, ul.muros, .acoes > .par")) if (!el.children.length) el.remove();
  raiz.querySelector("#rot-dado:not(:has(+ .dado))")?.remove();
  if (tirou) (raiz.querySelector(".acoes") ?? raiz.querySelector("main .pe") ?? raiz.querySelector("main")).insertAdjacentHTML("afterbegin", espera());
  const alto = avisos();
  const main = raiz.querySelector("main");
  if (alto) main.insertAdjacentHTML(main.matches(".meio") ? "afterbegin" : "beforebegin", alto);
  return molde.innerHTML;
}

// --------------------------------------------- o alto da tela: um aviso por vez
export function avisos() {
  const aviso = (x, resto = "") => `<div class="sem-rede" role="status">${x}${resto}</div>`;
  if (!app.dupla) return app.ligacaoSaiu ? aviso("Este aparelho saiu da ligação. O que se joga aqui agora fica só nele.", link("ligar", "Ver a ligação")) : "";
  const pede = dupla.pedidoDeNivel();
  const nome = pede && `${pede.nivel}, ${C(1).niveis[pede.nivel - 1].nome}`;
  if (app.dupla.saiu) return aviso(`Este aparelho não está mais ligado ao ${doOutro()}. O jogo continua inteiro aqui, e o que se joga agora fica só neste.`, link("ligar", "Ver a ligação"));
  if (app.dupla.fora) return aviso("Sem conexão com o outro aparelho. Tentando de novo.");
  if (dupla.fechada(ano())) return aviso(`Esperando o aparelho ${doOutro()} mandar a partida. Abram o jogo lá.`, link("com-o-daqui", "Seguir com o que está neste aparelho"));
  if (pede && pede.de !== eu()) return `<div class="confirma" role="group" aria-label="Subir de nível"><p>${oOutro()} quer subir para o nível ${nome}. Você também quer?</p>${botao("nivel-sim", "Sim, subir")}${botao("nivel-nao", `Ficar no nível ${app.estado.nivel}`, "", "contorno")}</div>`;
  if (app.dupla.junto && !dupla.outroEmDia() && Date.now() - app.dupla.desde > dupla.ESPERA_VERSAO) return aviso(`O aparelho ${doOutro()} ainda está com a versão antiga do jogo. Fechem o jogo lá e abram de novo.`);
  if (pede) return aviso(`Falta ${oOutro().toLowerCase()} dizer sim ao nível ${nome}, no aparelho ${doOutro()}.`, link("nivel-nao", "Desistir"));
  const { la } = app.dupla;                       // ele abriu outra temporada: cada um vê a sua até alguém ir
  if (la && la !== ano() && app.dupla.junto && app.estado.anos[la].partida) return aviso(`${oOutro()} está em ${C(la).titulo}.`, link("continuar", "Ir para lá", `data-v="${la}"`));
  if (app.dupla.aviso) return aviso(esc(app.dupla.aviso));
  if (app.dupla.soAqui && P()) return aviso("Vocês estão jogando as duas vezes neste aparelho.");
  return "";
}

export const ACOES_DUPLA = {
  ligar() { ir("ligar"); },
  "ligar-dois"() { ir("ligar", { tela: { passo: "lado" } }); },
  "ligar-codigo"() { ir("ligar", { tela: { passo: "codigo" } }); },
  async criar(v) { const e = await ligacao.criarCodigo(Number(v), app.revisao ? ano() : 1); if (e) erro(e); },
  async entrar() { const e = await ligacao.entrarComCodigo(lido("codigo").toUpperCase().replace(/[^A-Z]/g, "")); if (e) erro(e); else chegaram(); },
  async desistir() { const e = await ligacao.desfazerLigacao(); if (e) erro(e); else app.tela = {}; },
  "jogar-a-dois"() { chegaram(); },
  "celular-novo"() { app.tela.novo = true; },
  "celular-novo-nao"() { app.tela.novo = false; app.tela.erro = ""; },
  async "codigo-novo"(v) { const { codigo, erro: e } = await ligacao.trocarAparelho(Number(v)); if (codigo) { app.tela.novo = codigo; app.tela.erro = ""; } else erro(e); },
  parar() { app.tela.parar = true; },
  "parar-nao"() { app.tela.parar = false; },
  async "parar-sim"() {
    const e = await ligacao.desfazerLigacao();
    if (e) return erro(e);
    recolherRascunhos();
    for (const k of Object.keys(app.rascunhos)) largarRascunho(k);
    entrarEm("casa", []);
    anunciar("A ligação foi desfeita.");
  },
  "as-duas-vezes"() { app.dupla.soAqui = true; },
  "com-o-daqui"() { for (const t of [0, 1, 2, 3, 4, 5, 6]) if (dupla.fechada(t)) dupla.abrirMesmoAssim(t); },
  "nivel-sim"() { const p = dupla.pedidoDeNivel(); if (p) dupla.mudarNivel(p.nivel, { osDois: true }); },
  "nivel-nao"() { dupla.pedirNivel(null); },
};
// os dois acabaram de se ligar: a partida que já existe abre; sem ela, a temporada, com o botão de jogar
export function chegaram() { app.acabouDeLigar = false; if (P()) entrarEm("mesa"); else entrarEm("temporada", ["casa"]); }
