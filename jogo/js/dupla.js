// A partida em dois aparelhos: o mesmo jogo da mesa, igual nos dois. Quem está na vez joga no seu, e o outro vê acontecer.
// Aqui fica o que os dois têm em comum: o nível, a página de cada temporada, as assinaturas, o último lance e a linha que
// espera o sim de quem respondeu. Quem leva e traz é ligacao.js; quem confere revisão por revisão é espelho.js.
import * as m from "../motor.mjs";
import { app, ano } from "./pecas.js";
import { novoEspelho, memoriaNova } from "./espelho.js";
import { daJornada, maisAdiantada, temProgresso } from "./converte.js";
import { ler, gravar, mudar, mudarAno, mudouPorFora, quandoMexer, guardarTexto, CHAVE, CHAVE_DUPLA, CHAVE_ANTES } from "./nucleo.js";

// `raizes`: de que jogo é cada página. Nasce com o primeiro lance e vai junto com ela. É como se sabe que a página que chegou é de outro
// jogo, e não a continuação do meu: quem gravou primeiro na ligação não comparou nada, e o aparelho novo pode mandar a dele em branco.
const nova = () => ({ ...memoriaNova(), lances: {}, linhas: {}, raizes: {}, geral: { pede: null, abre: null, viu: [false, false] } });
const novaRaiz = () => [...crypto.getRandomValues(new Uint32Array(3))].map((x) => x.toString(36)).join("");
let naMemoria = null;      // o navegador que não deixa gravar joga até fechar a página
function lerDupla() { try { return JSON.parse(ler(CHAVE_DUPLA)) ?? naMemoria; } catch { return naMemoria; } }
function gravarDupla(g) { naMemoria = g; gravar(CHAVE_DUPLA, g ? JSON.stringify(g) : null); }
const mexer = (faz) => { const g = lerDupla(); if (g) { faz(g); gravarDupla(g); } };
// a mesma partida pode estar aberta em outra janela deste aparelho: antes de trocar uma página, as outras ficam em dia
const emDia = () => { if (mudouPorFora(CHAVE)) app.estado = m.restaurar(ler(CHAVE)); };

let saida = { mandar: async () => null, mudou: () => {} };
const espelho = novoEspelho({
  memoria: { ler: () => lerDupla() ?? nova(), gravar: (g) => { if (app.dupla) gravarDupla(g); } },
  lado: () => app.dupla?.lado, minha, aplicar, mandar: (x) => saida.mandar(x), aviso: () => saida.mudou(null),
});

// ------------------------------------------------------------ ligar e sair ---
// `antiga`: a jornada de cinquenta cartões que estava no servidor. Na primeira vez ela vira páginas do jogo, para nada se perder.
export function ligarDupla(lado, antiga, para) {
  saida = para;
  if (app.dupla?.lado === lado && lerDupla()) return;
  app.dupla = semNovidade(lado);
  if (lerDupla()?.lado === lado) return;
  trazerPaginas(daJornada(antiga, app.textos, { lado, tipo: "servidor" }));
  gravarDupla({ ...nova(), lado, raizes: Object.fromEntries(m.TEMPORADAS.filter((t) => temProgresso(app.estado.anos[t])).map((t) => [t, novaRaiz()])) });
  espelho.juntar();
}
const semNovidade = (lado) => ({ lado, junto: false, soAqui: false, fora: false, aviso: "", la: 0, desde: Date.now() });
// a ligação que já existia volta ao abrir o app, antes de o servidor responder
export function retomarDupla(para) {
  saida = para;
  const g = lerDupla();
  if (g && [0, 1].includes(g.lado)) app.dupla = semNovidade(g.lado);
}
export function desligarDupla() {
  espelho.parar();
  app.dupla = null;
  gravarDupla(null);
}
// o que veio da jornada antiga entra onde estiver mais adiantado do que o que já existe aqui
export function trazerPaginas(veio) {
  if (!veio) return;
  const jogando = Object.values(app.estado.anos).some((a) => a.partida);
  const anos = { ...app.estado.anos };
  for (const [t, pagina] of Object.entries(veio.paginas)) {
    if (!temProgresso(pagina) || maisAdiantada(anos[t], pagina) === 0) continue;
    anos[t] = pagina;
    app.veioDaJornada = true;
    porTracos(t, veio.tracos[t]);
  }
  mudar({ ...app.estado, anos });
  if (!jogando && veio.ano && Object.values(veio.paginas).some(temProgresso)) mudarAno(veio.ano);   // jornada vazia não escolhe a temporada
}
export const { receber, enviar, revs, fechada, comecarLeitura, acabarLeitura, sujarTodas, abrirMesmoAssim } = espelho;
export const revisoes = () => (app.dupla && lerDupla() ? espelho.revs() : null);

// --------------------------------------------------------- o que vai e vem ---
const chaveDoTraco = (t, l) => `mesa/assina:${t}/${l}`;
const tracos = (t) => [0, 1].map((l) => app.textos[chaveDoTraco(t, l)] ?? "");
const porTracos = (t, quais) => [0, 1].forEach((l) => { if ((app.textos[chaveDoTraco(t, l)] ?? "") !== (quais?.[l] ?? "")) guardarTexto(chaveDoTraco(t, l), quais?.[l] ?? ""); });
const temAlgo = () => Object.values(app.estado.anos).some(temProgresso);
const curto = (x, max) => (typeof x === "string" ? x.slice(0, max) : "");

function minha(t, mesmoVazia) {
  emDia();
  const g = lerDupla() ?? nova();
  if (t === 0) return JSON.stringify({ v: 1, nivel: app.estado.nivel, tem: temAlgo(), pede: g.geral.pede, abre: g.geral.abre ?? null, viu: g.geral.viu.map((x, l) => x || l === app.dupla?.lado) });
  const pagina = app.estado.anos[t];
  if (!mesmoVazia && !temProgresso(pagina)) return null;
  return JSON.stringify({ v: 1, pagina, tracos: tracos(t), lance: g.lances[t] ?? null, linha: g.linhas[t] ?? null, raiz: g.raizes?.[t] ?? null, ...(g.vale?.[t] ? { vale: true } : {}) });
}
// passa pela mesma conferência do que está gravado no aparelho: o pedaço que não fizer sentido fica em branco, nunca tela quebrada
const conferida = (t, pagina) => m.restaurar(JSON.stringify({ versao: 3, chaoAceito: true, anos: { [t]: pagina } })).anos[t];

// a mesma página, mesmo que os campos tenham sido escritos em outra ordem
const emOrdem = (x) => JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

// devolve true se o que ficou aqui é diferente do que veio, e por isso precisa voltar
function aplicar(t, texto, op) {
  emDia();
  let veio = null;
  try { veio = JSON.parse(texto); } catch { /* ilegível: fica o meu */ }
  if (!veio || typeof veio !== "object") return true;
  return t === 0 ? aplicarGeral(veio, op) : aplicarPagina(t, veio, op);
}
function aplicarGeral(veio, { juntar, conflito }) {
  const eu = app.dupla.lado;
  // o meu sim (ou pedido) dado sem rede não se perde porque o outro gravou antes: entra por cima, se ele não pediu nada no lugar
  const meu = conflito && !juntar ? (lerDupla() ?? nova()).geral : {};
  const volta = (meu.abre?.de === eu && !veio.abre) || (meu.pede?.de === eu && !veio.pede && meu.pede.nivel > veio.nivel);
  if (volta) veio = { ...veio, abre: veio.abre ?? (meu.abre?.de === eu ? meu.abre : null), pede: veio.pede ?? (meu.pede?.de === eu ? meu.pede : null) };
  let nivel = [1, 2, 3].includes(veio.nivel) ? veio.nivel : app.estado.nivel;
  // dois jogos que nunca se viram: fica o nível mais leve; quem ainda não jogou segue o outro
  if (juntar || (veio.tem === false && temAlgo())) nivel = !veio.tem ? app.estado.nivel : temAlgo() ? Math.min(nivel, app.estado.nivel) : nivel;
  const { pede, abre } = veio;
  mexer((g) => { g.geral = { viu: [0, 1].map((l) => l === eu || veio.viu?.[l] === true), pede: pede && [0, 1].includes(pede.de) && [1, 2, 3].includes(pede.nivel) && pede.nivel > nivel ? { de: pede.de, nivel: pede.nivel } : null,
    abre: abre && [0, 1].includes(abre.de) && m.TEMPORADAS.includes(abre.t) && /^(envelope|jardim|altar-nao|altar-\d)$/.test(abre.qual) ? { de: abre.de, t: abre.t, qual: abre.qual } : null }; });
  if (nivel !== app.estado.nivel) mudar({ ...app.estado, nivel });
  return volta || nivel !== veio.nivel || veio.viu?.[eu] !== true;
}
let refaz = null;          // a jogada que é só minha e vale por cima da do outro: assinar, ou fazer o meu gesto
// até a página em branco de quem recomeçou traz a temporada e os canteiros: sem isso não é página, e a minha volta para o outro
const ePagina = (t, p) => p?.t === t && Boolean(p.mapa) && m.NAIPES_DO_ANO[t].every((n) => Number.isInteger(p.mapa[n]));
function aplicarPagina(t, veio, { conflito: ambos, juntar }) {
  if (!ePagina(t, veio.pagina)) return true;
  const antes = app.estado.anos[t];
  let pagina = conferida(t, veio.pagina);
  const g0 = lerDupla() ?? nova();
  const raiz = curto(veio.raiz, 40);
  const outroJogo = juntar || Boolean(g0.raizes?.[t] && raiz !== g0.raizes[t]);
  if (outroJogo && !veio.vale && maisAdiantada(pagina, antes) === 1) return true;      // `vale`: o outro trouxe de volta de propósito a que tinha saído
  // ainda sem nenhuma partida nem semente, só um texto escrito: não há jogo para guardar, e o texto vai para a Caderneta de quem escreveu
  const soTexto = outroJogo && !juntar && !antes.partida && !Object.values(antes.mapa).some(Boolean);
  const saiu = !soTexto && outroJogo && temProgresso(antes) && emOrdem(antes) !== emOrdem(pagina);
  if (saiu) guardarSaida(t, antes);
  const conflito = ambos && !outroJogo;
  const mostrada = ambos ? "" : g0.linhas[t]?.texto ?? "";      // a linha que o outro tinha na mão quando jogou
  let volta = false;
  const eu = app.dupla.lado;
  const deles = [0, 1].map((l) => curto(veio.tracos?.[l], 20000));
  const comAMinha = conflito && refaz?.t === t ? refaz.faz(pagina) : null;
  if (comAMinha && comAMinha !== pagina) { pagina = comAMinha; deles[eu] = tracos(t)[eu]; volta = true; }
  const perdi = (conflito || soTexto) && !comAMinha && emOrdem(conferida(t, antes)) !== emOrdem(pagina);
  refaz = null;
  const l = veio.lance;
  const lance = l && Number.isInteger(l.n) ? { n: l.n, dado: Number.isInteger(l.dado) && l.dado >= 1 && l.dado <= 6 ? l.dado : null, vez: l.vez === 1 ? 1 : 0, recado: curto(l.recado, 200) } : null;
  let novo = false;
  mexer((g) => {
    novo = Boolean(lance) && lance.n !== g.lances[t]?.n;
    g.lances[t] = lance;
    if (raiz) g.raizes = { ...g.raizes, [t]: raiz };
    g.linhas[t] = veio.linha && typeof veio.linha === "object" ? { carta: curto(veio.linha.carta, 20), texto: curto(veio.linha.texto, m.MAIOR_LINHA) } : null;
  });
  mudar({ ...app.estado, anos: { ...app.estado.anos, [t]: pagina } });
  porTracos(t, deles);
  if (saiu) app.dupla.aviso = veio.vale ? "O outro aparelho trouxe de volta a partida dele. A que estava aqui, com o que vocês escreveram, ficou guardada em Ajustes."
    : "Ficou a partida mais adiantada, a do outro aparelho. A que estava aqui, com o que vocês escreveram, ficou guardada em Ajustes.";
  else if (perdi) app.dupla.aviso = "O outro aparelho andou primeiro. Vale o que está na tela.";
  else if (novo) app.dupla.aviso = "";      // o jogo já seguiu: o aviso de antes não vale mais
  saida.mudou({ t, antes, pagina, lance: novo && !outroJogo ? lance : null, juntar: outroJogo, mostrada, perdi });
  return volta;
}
const lerSaidas = () => { try { return JSON.parse(ler(CHAVE_ANTES)) ?? {}; } catch { return {}; } };
const guardarSaida = (t, pagina) => gravar(CHAVE_ANTES, JSON.stringify({ ...lerSaidas(), [t]: pagina }));
export const paginasDeAntes = () => Object.keys(lerSaidas()).map(Number);
export function trazerDeAntes() {
  const anos = { ...app.estado.anos }, saem = {};
  for (const [t, pagina] of Object.entries(lerSaidas())) {
    if (temProgresso(anos[t])) saem[t] = anos[t];         // troca de lugar: a que estava aqui fica guardada no lugar dela
    anos[t] = conferida(t, pagina);
    if (app.dupla) mexer((g) => { g.raizes = { ...g.raizes, [t]: novaRaiz() }; g.vale = { ...g.vale, [t]: true }; g.linhas[t] = null; });
  }
  mudar({ ...app.estado, anos });
  gravar(CHAVE_ANTES, Object.keys(saem).length ? JSON.stringify(saem) : null);
}

// ------------------------------------------------------- o que se faz aqui ---
quandoMexer((t) => {
  if (!app.dupla) return;
  refaz = null;
  app.dupla.aviso = "";
  mexer((g) => {
    if (app.estado.anos[t].partida?.fase !== "caderneta") g.linhas[t] = null;
    if (!g.raizes?.[t] && temProgresso(app.estado.anos[t])) g.raizes = { ...g.raizes, [t]: novaRaiz() };
  });
  espelho.sujar(t);
});
// o outro aparelho mostra o mesmo dado e o mesmo recado
export function contarLance({ dado, vez, recado }) {
  if (app.dupla) mexer((g) => { g.lances[ano()] = { n: (g.lances[ano()]?.n ?? 0) + 1, dado, vez, recado }; });
}
// Se o outro mexer no mesmo instante, a minha assinatura (ou o meu gesto) entra por cima do que ele fez. `faz(pagina)` devolve a página
// com ela; a mesma página, se ela já está lá (o outro recebeu, e a resposta é que demorou); ou null, se não cabe mais.
export const valeJunto = (faz) => { if (app.dupla) refaz = { t: ano(), faz }; };
export const linhaMostrada = () => { const x = app.dupla && lerDupla()?.linhas[ano()]; return x && x.carta === app.estado.anos[ano()].partida?.carta?.id ? x.texto : ""; };
export function mostrarLinha(texto) {
  mexer((g) => { g.linhas[ano()] = texto ? { carta: app.estado.anos[ano()].partida.carta.id, texto } : null; });
  espelho.sujar(ano());
}
// Subir de nível pede o sim dos dois: em dois aparelhos, cada um diz o seu no próprio.
export const pedidoDeNivel = () => (app.dupla && lerDupla()?.geral.pede) || null;
export const ESPERA_VERSAO = 8000;    // o outro está com o jogo aberto e ainda não disse nada desta versão: depois disto, a tela conta
export const outroEmDia = () => !app.dupla || lerDupla()?.geral.viu[1 - app.dupla.lado] === true;
export function pedirNivel(nivel) { mexer((g) => { g.geral.pede = nivel ? { de: app.dupla.lado, nivel } : null; }); espelho.sujar(0); }
// O envelope também só abre com o sim dos dois. Devolve de quem é o sim que já foi dito, ou null.
export const pedidoDeAbrir = (t, qual) => { const x = app.dupla && lerDupla()?.geral.abre; return x && x.t === t && x.qual === qual ? x.de : null; };
export function pedirAbrir(t, qual) { mexer((g) => { g.geral.abre = t ? { de: app.dupla.lado, t, qual } : null; }); espelho.sujar(0); }
export function mudarNivel(nivel, op) {
  mudar(m.mudarNivel(app.estado, nivel, op));
  if (app.dupla) pedirNivel(null);
}
