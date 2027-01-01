// A Caderneta: a folha pautada em que o casal escreve com as próprias palavras. O app abre a página e nunca preenche por ele.
import { app, C, esc, frase, icone, nomeNaipe, medalha, bola, botao, link, campo, escolha, dataLonga, naipe, LADO } from "./pecas.js";

// o gesto de cada temporada, dito para quem faz
export const PLANTAR = { 1: "plantar a semente", 2: "guardar a pedra", 3: "prender o rebite", 4: "pôr o lugar", 5: "firmar a âncora", 6: "enxertar o ramo" };
export const PLANTA = { 1: "planta a semente", 2: "guarda a pedra", 3: "prende o rebite", 4: "põe o lugar", 5: "firma a âncora", 6: "enxerta o ramo" };
const GESTO = { 1: "Plantar em", 2: "Guardar em", 3: "Prender em", 4: "Pôr em", 5: "Firmar em", 6: "Enxertar em" };
export const SO_NOSSA = "Fica só entre nós.";
const APAGADO = "Texto apagado.";
export const FALTA_LINHA = "A linha está em branco. Escrevam, ou toquem em “Fica só entre nós”.";

// A rodada, igual nas seis temporadas e em um ou dois aparelhos: ninguém anda sem rolar, e nenhuma ficha entra sem a linha escrita por eles.
export const rodada = (t) => `<ol class="passos rodada">${["Rolem o dado e andem o peão. A casa diz o naipe da carta.", "Quem está na vez responde em voz alta. O outro só ouve.",
    "Cumpriram? Quem ouviu escreve uma linha na Caderneta, com as próprias palavras.", `Quem respondeu lê. Se for isso mesmo, ${PLANTA[t]} com o próprio toque.`, "A vez passa para o outro. Passar a carta não custa nada."]
  .map((x, i) => `<li>${bola(i + 1)}<span>${x}</span></li>`).join("")}</ol><p class="nota">No fim da noite, os dois escrevem a página: por onde cuidar neste mês e uma frase sobre o que levam dali.</p>`;

// a folha creme, com a costura e a margem
export const livro = (miolo, classe = "") => `<div class="livro ${classe}">${miolo}</div>`;
// a linha de hoje: de que carta ela é, e o lugar de escrever
const deQual = (t, id, pergunta) => `<div class="de-qual">${medalha(id, t)}<p><strong>${nomeNaipe(id, t)}</strong><span>${frase(pergunta)}</span></p></div>`;
// a linha já escrita, no aparelho de quem lê
export const linhaNaFolha = ({ t, id, pergunta, texto, legenda }) => livro(`${deQual(t, id, pergunta)}<ul class="linhas">${escrita(id, t, texto, legenda)}</ul>`, `n-${id}`);
export const linhaEmBranco = ({ t, id, pergunta, rotulo, padrao = "" }) => livro(`
    ${deQual(t, id, pergunta)}
    ${campo("linha", rotulo, { linhas: 3, max: 160, padrao, extra: 'class="pauta" placeholder="Toque aqui para escrever"' })}`, `n-${id}`);

// o lugar da ficha: o toque é o gesto de plantar. A próxima fica marcada, à espera
export function lugarDaFicha(id, t, tem) {
  const vagas = Array.from({ length: 5 }, (_, i) => `<i class="${i < tem ? "cheio" : i === tem ? "vaga" : ""}"></i>`).join("");
  return `<button type="button" class="plantar n-${id}" data-a="plantar-linha">${medalha(id, t)}<span class="dados"><strong>${GESTO[t]} ${nomeNaipe(id, t)}</strong><span class="pontos" aria-hidden="true">${vagas}</span></span></button>`;
}

// ------------------------------------------------- o que já está escrito ---
// "Apagar" só aparece quando o casal pede: a folha é para reler
export const quererApagar = (tem) => (!tem ? "" : link("escolher-apagar", app.tela.escolherApagar ? "Pronto" : "Apagar algum texto"));
const apagavel = (acao, i, texto) => (!app.tela.escolherApagar ? "" : app.tela.apagando === `${acao}-${i}`
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>${app.dupla ? "Apagar este texto dos dois aparelhos?" : "Apagar este texto deste aparelho?"}</p>${botao(acao, "Apagar", `data-v="${i}"`)}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : link("apagar-texto-pede", "Apagar", `data-v="${acao}-${i}" aria-label="Apagar o texto: ${esc(texto.slice(0, 60))}"`));
export const escrita = (n, t, texto, legenda, resto = "") => `<li class="n-${n}">${icone(naipe(n, t).icone)}<div><p class="${texto && ![SO_NOSSA, APAGADO].includes(texto) ? "a-mao" : "nossa"}">${esc(texto || SO_NOSSA)}</p><small>${legenda}</small>${resto}</div></li>`;
const NA_FOLHA = 10;
export function linhasDaMesa(a) {
  if (!a.linhas.length) return livro(`<p class="vazia">A primeira linha entra quando vocês cumprirem uma carta. Quem escreve são vocês.</p>`);
  const de = app.tela.todas ? 0 : Math.max(0, a.linhas.length - NA_FOLHA);
  let dia = "";
  const itens = a.linhas.map((l, i) => ({ ...l, i })).slice(de).map((l) => {
    const nova = l.data && l.data !== dia ? `<li class="dia">${dataLonga(l.data)}</li>` : "";
    dia = l.data ?? dia;
    return nova + escrita(l.naipe, a.t, l.apagada ? APAGADO : l.texto, nomeNaipe(l.naipe, a.t) + (l.texto ? `. ${LADO[1 - l.de]} escreveu` : ""), l.texto ? apagavel("apagar-linha", l.i, l.texto) : "");
  }).join("");
  return livro(`<ul class="linhas">${itens}</ul>${de ? botao("todas-as-linhas", `Ver as ${a.linhas.length} linhas`, "", "contorno miudo") : ""}${quererApagar(a.linhas.some((l) => l.texto) || a.noites.length)}`);
}
const paraCuidar = (x, t) => `Para cuidar neste mês: ${nomeNaipe(x.cuidar, t)}`;
export const noitesDaMesa = (a) => (a.noites.length ? `<h2>As noites de jogo</h2>${livro(`<ul class="linhas">${a.noites.map((x, i) => `<li class="dia">${dataLonga(x.data)}</li>${escrita(x.cuidar, a.t, x.frase, paraCuidar(x, a.t), apagavel("apagar-noite", i, x.frase))}`).join("")}</ul>`)}` : "");

// -------------------------------------------------- a página desta noite ----
// `opcoes`: os naipes por onde não passaram hoje; se passaram por todos, os cinco
export function paginaDaNoite(a, { opcoes, vazio, mes, hoje }) {
  if (a.partida.pagina) {
    const x = a.noites.at(-1);
    return `<h2>A página desta noite</h2>${livro(`<ul class="linhas"><li class="dia">${dataLonga(x.data)}</li>${escrita(x.cuidar, a.t, x.frase, paraCuidar(x, a.t))}</ul>`)}`;
  }
  const d = C(a.t);
  const fem = ["fileira", "peça"].includes(d.lugar.um);
  const [o, um] = fem ? ["a", "uma"] : ["o", "um"];
  return `<h2>A página desta noite</h2>${livro(`
    <p>${vazio ? `${o.toUpperCase()} ${d.lugar.um} ${fem ? "vazia" : "vazio"} é um recado, não um diagnóstico: por ali vocês não passaram hoje. ` : ""}Escolham juntos ${um} para cuidar neste mês.</p>
    <div class="escolhas">${opcoes.map((n) => escolha("mes", n, `${icone(naipe(n, a.t).icone)}${nomeNaipe(n, a.t)}`, mes === n, `n-${n}`)).join("")}</div>
    ${campo("noite", "O que levamos desta noite", { linhas: 3, max: 240, extra: 'class="pauta"' })}
    <p class="assina-dia">${dataLonga(hoje)}</p>
    ${botao("fechar-pagina", "Guardar a página")}`)}`;
}
