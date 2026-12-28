// A partida na mesa, das seis temporadas: um celular, um dado, uma noite. Lógica pura: não toca em tela nem em armazenamento.
// Toda função recebe uma página (o que o casal tem naquele ano) e devolve uma página nova. Pedido fora de hora devolve a mesma.
// A regra escrita está em REGRAS-DA-SAGA.md, seções 1.4 a 1.9 e a ficha de cada temporada.

export const VERSAO = 3;
export const TEMPORADAS = [1, 2, 3, 4, 5, 6];
export const NAIPES_DO_ANO = {
  1: ["PALAVRA", "TEMPO", "PRESENTE", "SERVICO", "TOQUE"],
  2: ["ESCUTA", "VERDADE", "FERIDA", "PERDAO", "REPARO"],
  3: ["VERDADE", "JUSTICA", "PAZ", "FE", "PALAVRA"],
  4: ["MESA", "BOLSA", "SEMENTE", "OFICIO", "IGREJA"],
  5: ["TEMPESTADE", "ANCORA", "LAMENTO", "ESPERA", "RESTAURACAO"],
  6: ["MEMORIA", "BENCAO", "ENSINO", "QUEBRA", "ENVIO"],
};
// o mesmo caminho nas seis: 25 casas de naipe, 4 Espelhos e o Início
const DESENHO = "I 0 1 2 3 4 E 0 1 2 3 4 0 E 1 2 3 4 0 1 E 2 3 4 0 1 2 E 3 4".split(" ");
export const TRILHAS = Object.fromEntries(TEMPORADAS.map((t) => [t, DESENHO.map((c) => (c === "I" ? "INICIO" : c === "E" ? "ESPELHO" : NAIPES_DO_ANO[t][Number(c)]))]));
export const CASAS = DESENHO.length;
export const PASSOS_ALTAR = 4;
export const ABRE_ENVELOPE = { 1: 5, 2: 5, 3: 4, 4: 5, 5: 5, 6: 5 };

export const MUROS = ["ORGULHO", "SILENCIO", "IRONIA", "PLACAR", "TERCEIROS"];
const dois = (n) => String(n).padStart(2, "0");
export const LADROES = Object.fromEntries(["VERDADE", "VERDADE", "JUSTICA", "JUSTICA", "PAZ", "PAZ", "PAZ", "FE", "FE", "FE", "PALAVRA", "PALAVRA"].map((n, i) => [`LADRAO-${dois(i + 1)}`, n]));
export const CUSTO = { MESA: "T", BOLSA: "D", SEMENTE: "T", OFICIO: "E", IGREJA: "T" };
export const LUGARES = [["T", "T", "E"], ["T", "D", "E"], ["T", "T", "E"], ["T", "E", "D"], ["T", "D", "E"]];   // o primeiro é ALGUÉM DE CASA
export const MEMORIAS = 4;
// perguntas de Espelho que tocam dor antiga: não são a primeira da jornada nem saem no nível 1 enquanto houver outra
export const ESPELHOS_FUNDOS = { 1: [2, 4], 2: [1, 4, 6], 3: [1, 4], 4: [], 5: [5], 6: [5] };
export const BILHETES = 3;
const DIA = 24 * 60 * 60 * 1000;

const copia = (x) => structuredClone(x);
export const embaralhar = (lista, rng = Math.random) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.min(i, Math.floor(rng() * (i + 1))); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const porNaipe = (t, valor) => Object.fromEntries(NAIPES_DO_ANO[t].map((n) => [n, valor()]));

// o que a regra do ano deixa registrado de uma partida para a outra (a página da Caderneta)
const REGISTRO = {
  1: () => ({}),
  2: () => ({ parede: [], vigilias: [], entregues: [] }),
  3: () => ({ datas: [], vigilia: null }),
  4: () => ({ mesa: LUGARES.map(() => ({ postos: [false, false, false], nome: "" })), convite: null }),
  5: () => ({ memorias: [], abrigo: [], tempestade3: 0 }),   // abrigo: [{ carta, de, texto }], a pergunta do Espelho e a resposta de quem ouviu
  6: () => ({ cadeira: null, bilhetes: [] }),
};

export function novaPagina(t) {
  return { t, mapa: porNaipe(t, () => 0), saidas: { ...porNaipe(t, () => []), ESPELHO: [] }, envelopeAberto: false, jardimDoAno: false, pactoData: null, mudou: "", linhas: [], noites: [], registro: REGISTRO[t](), partida: null };
}
export function estadoInicial() {
  return { versao: VERSAO, chaoAceito: false, nivel: 1, ano: 1, ajustes: { letra: 1, voz: false, contraste: false, som: true, mesa3d: true, vistas: ["perto", "perto"] }, anos: Object.fromEntries(TEMPORADAS.map((t) => [t, novaPagina(t)])) };
}
export const aceitarChao = (e) => ({ ...copia(e), chaoAceito: true });
// Descer é livre. Subir pede que os dois confirmem.
export function mudarNivel(e, nivel, { osDois = false } = {}) {
  if (![1, 2, 3].includes(nivel) || (nivel > e.nivel && !osDois)) return e;
  return { ...copia(e), nivel };
}
export const ajustar = (e, ajustes) => ({ ...copia(e), ajustes: { ...e.ajustes, ...ajustes } });

// ------------------------------------------------------------------ começo --
// O que vem antes do primeiro dado. "retorno": temporadas anteriores com o Pacto assinado, de quem se lê a carta de retorno.
const PREPARO = { 2: ["muros"], 3: ["aviso"], 5: ["memorias"], 6: ["cadeira"] };

// `comeca`: 0 se ele começa, 1 se ela. A partir daí 0 é ele e 1 é ela em tudo. Partida da versão antiga, sem a escolha, fica com null.
export function novaPartida(a, { chaoAceito = false, retorno = [], comeca = null, rng = Math.random } = {}) {
  if (!chaoAceito) return a;
  const n = copia(a);
  const p = { fase: "rolar", casa: 1, vez: comeca === 1 ? 1 : 0, comeca: [0, 1].includes(comeca) ? comeca : null, dado: null, carta: null, altarPasso: 0, assinou: [false, false], sementes: porNaipe(a.t, () => 0), saiu: porNaipe(a.t, () => false), preparo: [], retorno: retorno.filter((x) => x < a.t), depois: null, linha: null, pagina: false, x: {} };
  if (p.retorno.length) p.preparo.push("retorno");
  p.preparo.push(...(PREPARO[a.t] ?? []));
  if (a.t === 2) p.x = { muros: [], ato: false, chegada: null, volta: null, seguidas: 0, cedo: false };
  if (a.t === 3) p.x = { baralho: embaralhar(Object.keys(LADROES), rng), abertos: [], virou: null };
  if (a.t === 4) p.x = { mao: null, pagar: null };
  if (a.t === 5) p.x = { ancoras: 0, mare: null };
  n.partida = p;
  return seguirPreparo(n);
}
export const encerrarPartida = (a) => ({ ...copia(a), partida: null });

const naFase = (a, ...fases) => a.partida !== null && fases.includes(a.partida.fase);
function seguirPreparo(n) {
  n.partida.fase = n.partida.preparo.shift() ?? "rolar";
  return n;
}
export function lerRetorno(a) {
  if (!naFase(a, "retorno")) return a;
  const n = copia(a);
  n.partida.retorno.shift();
  return n.partida.retorno.length ? n : seguirPreparo(n);
}
export const lerAviso = (a) => (naFase(a, "aviso") ? seguirPreparo(copia(a)) : a);

// ------------------------------------------------------------------- dado ---
export const sortearDado = (rng = Math.random) => 1 + Math.min(5, Math.floor(rng() * 6));

// Sorteia sem repetir até esgotar. Muda `n.saidas` (que já é cópia).
function puxar(n, baralho, monte, rng, nivel = 3) {
  const todas = baralho[monte];
  let saidas = n.saidas[monte].filter((id) => todas.includes(id));
  let livres = todas.filter((id) => !saidas.includes(id));
  if (livres.length === 0) {
    const ultima = saidas[saidas.length - 1];
    saidas = [];
    // na virada do monte, não repete logo a última carta
    livres = todas.length > 1 ? todas.filter((id) => id !== ultima) : todas.slice();
  }
  const leves = monte === "ESPELHO" && nivel === 1 ? livres.filter((x) => !ESPELHOS_FUNDOS[n.t].includes(Number(x.slice(-2)))) : [];
  if (leves.length) livres = leves;
  const id = livres[Math.min(livres.length - 1, Math.floor(rng() * livres.length))];
  n.saidas[monte] = [...saidas, id];
  return id;
}

// `passos` vem do dado do app (sortearDado) ou do dado do casal.
export function avancar(a, passos, baralho, rng = Math.random, nivel = 3) {
  if (!naFase(a, "rolar") || !Number.isInteger(passos) || passos < 1 || passos > 6) return a;
  const n = copia(a);
  const p = n.partida;
  p.dado = passos;
  if (a.t === 4) p.x.mao = { T: true, D: true, E: true };   // três fichas por rodada
  // A Armadura: saiu 1 ou 2, vira um Ladrão antes de andar
  if (a.t === 3 && passos <= 2 && p.x.baralho.length) {
    p.x.virou = p.x.baralho.shift();
    p.x.abertos.push(p.x.virou);
    p.fase = "ladrao";
    return n;
  }
  return andar(n, baralho, rng, nivel);
}
export function rolar(a, baralho, rng = Math.random, nivel = 3) {
  return naFase(a, "rolar") ? avancar(a, sortearDado(rng), baralho, rng, nivel) : a;
}
function andar(n, baralho, rng, nivel) {
  const p = n.partida;
  const destino = p.casa + p.dado;
  if (destino > CASAS) return irAoAltar(n);
  p.casa = destino;
  const tipo = TRILHAS[n.t][destino - 1];
  p.fase = tipo === "ESPELHO" ? "espelho" : "carta";
  p.carta = { monte: tipo, id: puxar(n, baralho, tipo, rng, nivel) };
  if (tipo !== "ESPELHO") p.saiu[tipo] = true;
  return n;
}

// ------------------------------------------------------------------ carta ---
function plantar(n, naipe) {
  n.partida.sementes[naipe] += 1;
  n.partida.saiu[naipe] = true;
  n.mapa[naipe] += 1;
}
function fimDaVez(n) {
  const p = n.partida;
  p.fase = "rolar"; p.carta = null; p.depois = null; p.vez = 1 - p.vez;
  if (n.t === 2) p.x.ato = false;
  if (n.t === 3) p.x.virou = null;
  if (n.t === 4) { p.x.mao = null; p.x.pagar = null; }
  if (n.t === 5) p.x.mare = null;
  return n;
}
const fechar = (n) => (n.partida.depois === "altar" ? irAoAltar(n) : fimDaVez(n));
const ladraoDe = (p, naipe) => p.x.abertos.findIndex((id) => LADROES[id] === naipe);

// `nivel` e `agora` só interessam à Tempestade; `bilhete` é o casal querendo guardar a resposta na Terceira Cadeira.
export function cumprir(a, { nivel = 1, bilhete = false } = {}) {
  return naFase(a, "carta") ? abrirLinha(a, { naipe: a.partida.carta.monte, nivel, bilhete: bilhete === true, de: a.partida.vez }) : a;
}

// ---- a Caderneta: quem preenche é o casal. Cumpriu a carta, abre a página do ano na linha dela. Quem ouviu escreve o que
// ouviu; quem respondeu lê, diz se é isso e planta. Sem a linha escrita (ou "Fica só entre nós"), a ficha não entra.
export const MAIOR_LINHA = 160;
const MAIS_LINHAS = 300, MAIS_NOITES = 60;
function abrirLinha(a, linha) {
  const n = copia(a);
  Object.assign(n.partida, { fase: "caderneta", linha });
  return n;
}
// tocou por engano: a carta continua ali, e nada foi plantado
export function voltarDaLinha(a) {
  if (!naFase(a, "caderneta")) return a;
  const n = copia(a);
  Object.assign(n.partida, { fase: n.partida.carta.monte === "ESPELHO" ? "espelho-conta" : "carta", linha: null });
  return n;
}
export function escreverLinha(a, { texto = "", soNossa = false, data = null, agora = 0 } = {}) {
  if (!naFase(a, "caderneta")) return a;
  const escrito = soNossa ? "" : textoCurto(texto, MAIOR_LINHA);
  if (!escrito && !soNossa) return a;
  const n = copia(a);
  const p = n.partida;
  const { naipe, nivel, bilhete, de } = p.linha;
  n.linhas = [...n.linhas, { carta: p.carta.id, naipe, nivel, de, texto: escrito, data: DATA.test(data ?? "") ? data : null }].slice(-MAIS_LINHAS);
  p.linha = null;
  return p.carta.monte === "ESPELHO" ? plantouEspelho(n, naipe) : plantou(n, naipe, { nivel, bilhete, agora });
}
// o texto sai deste aparelho; a ficha, que é do caminho, fica
export function apagarLinha(a, i) {
  if (!a.linhas[i]?.texto) return a;
  const n = copia(a);
  Object.assign(n.linhas[i], { texto: "", apagada: true });   // para a folha não dizer que o casal escolheu “Fica só entre nós”
  return n;
}
// O fim da noite: o casal escolhe por onde passar mais neste mês e escreve uma frase dos dois.
export function fecharPagina(a, { cuidar, frase, data } = {}) {
  const escrito = textoCurto(frase, 240);
  if (!naFase(a, "fim") || a.partida.pagina || !NAIPES_DO_ANO[a.t].includes(cuidar) || !escrito || !DATA.test(data ?? "")) return a;
  const n = copia(a);
  n.noites = [...n.noites, { cuidar, frase: escrito, data }].slice(-MAIS_NOITES);
  n.partida.pagina = true;
  return n;
}
export function apagarNoite(a, i) {
  if (!a.noites[i]) return a;
  const n = copia(a);
  n.noites.splice(i, 1);
  return n;
}

// a linha está escrita: a ficha entra, e a regra de cada ano faz a sua parte
function plantou(n, naipe, { nivel, bilhete, agora }) {
  const p = n.partida;
  if (n.t === 3) {
    const i = ladraoDe(p, naipe);
    if (i >= 0) { p.x.abertos.splice(i, 1); return fimDaVez(n); }   // expulsa em vez de plantar
  }
  if (n.t === 4) { p.x.pagar = naipe; p.fase = "fichas"; return n; }   // plantar custa
  plantar(n, naipe);
  if (n.t === 2 && naipe === "FERIDA") { p.fase = "ferida"; return n; }
  if (n.t === 5 && naipe === "ANCORA") p.x.ancoras += 1;
  if (n.t === 5 && naipe === "TEMPESTADE") return chegarMare(n, true, nivel, agora);
  if (n.t === 6 && (naipe === "ENVIO" || bilhete)) { p.fase = "bilhete"; return n; }
  return fimDaVez(n);
}
// "Passo" não planta, não conta e não guarda qual carta foi.
export function passar(a, { nivel = 1, agora = 0 } = {}) {
  if (!naFase(a, "carta", "espelho", "espelho-conta")) return a;
  const n = copia(a);
  const p = n.partida;
  if (n.t === 4) { p.x.pagar = null; p.fase = "fichas"; return n; }
  if (n.t === 5 && p.fase === "carta" && p.carta.monte === "TEMPESTADE") return chegarMare(n, false, nivel, agora);
  return fimDaVez(n);
}

// ---------------------------------------------------------------- Espelho ---
// Acertou: andam 2 e a casa nova não puxa carta.
export function espelhoAcertou(a) {
  if (!naFase(a, "espelho")) return a;
  const n = copia(a);
  const p = n.partida;
  const destino = p.casa + 2;
  p.casa = Math.min(CASAS, destino);
  p.depois = destino > CASAS ? "altar" : "vez";
  return depoisDoEspelho(n);
}
export function espelhoErrou(a) {
  if (!naFase(a, "espelho")) return a;
  const n = copia(a);
  n.partida.fase = "espelho-conta";
  return n;
}
// Na Armadura, só em naipe sem Ladrão. Se todos estiverem trancados, segue sem plantar.
export const naipesLivres = (a) => NAIPES_DO_ANO[a.t].filter((n) => a.t !== 3 || ladraoDe(a.partida, n) < 0);
export function plantarEspelho(a, naipe) {
  if (!naFase(a, "espelho-conta") || !naipesLivres(a).includes(naipe)) return a;
  return abrirLinha(a, { naipe, nivel: 1, bilhete: false, de: 1 - a.partida.vez });   // quem contou foi o outro
}
function plantouEspelho(n, naipe) {
  plantar(n, naipe);
  n.partida.depois = "vez";
  if (n.t === 2) { n.partida.fase = "muro-espelho"; return n; }
  return depoisDoEspelho(n);
}
function depoisDoEspelho(n) {
  const extra = { 4: "fichas", 5: "abrigo", 6: "bilhete" }[n.t];
  if (!extra) return fechar(n);
  n.partida.fase = extra;
  return n;
}

// ------------------------------------------------- T2: o Sol e os Muros ----
const temMuro = (p, id, de) => p.x.muros.some((m) => m.id === id && m.de === de);
export function escolherMuro(a, id) {
  if (!naFase(a, "muros") || !MUROS.includes(id)) return a;
  const n = copia(a);
  n.partida.x.muros.push({ id, de: n.partida.x.muros.length ? 1 - n.partida.x.muros[0].de : n.partida.vez });   // quem começa escolhe primeiro
  return n.partida.x.muros.length === 2 ? seguirPreparo(n) : n;
}
// quem ouviu a FERIDA: `null` quer dizer "ouvi, e não levantei muro"
export function responderFerida(a, id) {
  if (!naFase(a, "ferida") || (id !== null && !MUROS.includes(id))) return a;
  const n = copia(a);
  const quem = 1 - n.partida.vez;
  if (id === null) plantar(n, "ESCUTA");
  else if (!temMuro(n.partida, id, quem)) n.partida.x.muros.push({ id, de: quem });
  return fimDaVez(n);
}
// quem errou o Espelho: `null` é passo
export function muroDoEspelho(a, id) {
  if (!naFase(a, "muro-espelho") || (id !== null && !MUROS.includes(id))) return a;
  const n = copia(a);
  if (id !== null && !temMuro(n.partida, id, n.partida.vez)) n.partida.x.muros.push({ id, de: n.partida.vez });
  return fechar(n);
}
export function podeDerrubar(a, i) {
  const p = a.partida;
  const m = p?.x.muros?.[i];
  if (!m) return false;
  if (p.fase === "rolar") return !p.x.ato;          // um muro por rodada, antes do dado
  if (p.fase === "chegada") return !p.x.chegada[m.de];   // na chegada, cada um pode fazer um ato
  return p.fase === "volta";
}
export function derrubarMuro(a, i) {
  if (a.t !== 2 || !podeDerrubar(a, i)) return a;
  const n = copia(a);
  const p = n.partida;
  const [m] = p.x.muros.splice(i, 1);
  n.registro.parede.push(m.id);
  if (p.fase === "rolar") p.x.ato = true;
  if (p.fase === "chegada") p.x.chegada[m.de] = true;
  return n;
}
export function seguirDaChegada(a) {
  if (!naFase(a, "chegada")) return a;
  const n = copia(a);
  if (!n.partida.x.muros.length) return abrirAltar(n);
  n.partida.fase = "vigilia";
  return n;
}
// A Vigília é pausa com hora de volta, em até 24 horas.
export function marcarVolta(a, volta, agora) {
  if (!naFase(a, "vigilia") || a.partida.x.volta || !Number.isFinite(volta) || volta <= agora || volta > agora + DIA) return a;
  const n = copia(a);
  n.partida.x.volta = volta;
  n.partida.x.seguidas += 1;
  n.registro.vigilias.push({ muros: n.partida.x.muros.map((m) => m.id), volta });
  return n;
}
// Voltaram antes da hora: ótimo, mas a noite não conta como Vigília.
export function voltarDaVigilia(a, agora = Infinity) {
  if (!naFase(a, "vigilia") || !a.partida.x.volta) return a;
  const n = copia(a);
  const x = n.partida.x;
  x.cedo = agora < x.volta;
  if (x.cedo) { x.seguidas -= 1; n.registro.vigilias.pop(); }
  x.volta = null;
  n.partida.fase = "volta";
  return n;
}
// Muro que não cai em duas Vigílias seguidas é levado a alguém, e o Altar abre.
export function concluirVolta(a) {
  if (!naFase(a, "volta")) return a;
  const n = copia(a);
  const p = n.partida;
  if (p.x.muros.length && p.x.seguidas < 2) { p.fase = "vigilia"; return n; }
  n.registro.entregues.push(...p.x.muros.map((m) => m.id));
  p.x.muros = [];
  return abrirAltar(n);
}

// ------------------------------------------------------- T3: o Ladrão -------
export function seguirLadrao(a, baralho, rng = Math.random, nivel = 3) {
  if (!naFase(a, "ladrao")) return a;
  const n = copia(a);
  if (n.partida.x.abertos.length >= 3) { n.partida.fase = "oracao"; return n; }   // casa sem porta: o peão não anda
  return andar(n, baralho, rng, nivel);
}
// só texto: uma lista com um texto dentro passaria pela conta e quebraria quem lê depois
export const soTexto = (forma) => ({ test: (x) => typeof x === "string" && forma.test(x) });
const DATA = soTexto(/^\d{4}-\d{2}-\d{2}$/);
const HORA = soTexto(/^([01]\d|2[0-3]):[0-5]\d$/);
// o dia tem de existir no calendário: 31 de fevereiro não vale
const diaExiste = (d) => { const [a, m, dia] = d.split("-").map(Number); const x = new Date(a, m - 1, dia); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === dia; };
export const dataValida = (d, h) => DATA.test(d ?? "") && diaExiste(d) && HORA.test(h ?? "");
// `dono`: 0 ou 1 para "esse é meu", 2 para "assumimos juntos". Sem escolha (null), os três ficam e o jogo segue.
export function orar(a, escolha) {
  if (!naFase(a, "oracao")) return a;
  if (escolha === null) return fimDaVez(copia(a));
  const n = fecharComData(a, escolha);
  return n === a ? a : fimDaVez(n);
}
function fecharComData(a, { id, dono, data, hora } = {}) {
  const i = a.partida.x.abertos.indexOf(id);
  if (i < 0 || ![0, 1, 2].includes(dono) || !dataValida(data, hora)) return a;
  const n = copia(a);
  n.partida.x.abertos.splice(i, 1);
  n.registro.datas.push({ id, dono, data, hora, fechou: false });
  return n;
}
// A INTERCESSÃO fecha os que sobraram, um por um, cada um com a sua data.
export function interceder(a, escolha) {
  if (!naFase(a, "intercessao")) return a;
  const n = fecharComData(a, escolha);
  if (n === a) return a;
  if (!n.partida.x.abertos.length) { n.partida.fase = "altar"; n.partida.altarPasso = 1; }
  return n;
}
export function responderData(a, i, { fechou, data, hora } = {}) {
  const d = a.registro.datas?.[i];
  if (!d || d.fechou || (!fechou && !dataValida(data, hora))) return a;
  const n = copia(a);
  if (fechou) n.registro.datas[i].fechou = true;
  else Object.assign(n.registro.datas[i], { data, hora });
  return n;
}
// Peça vestida: tem rebite plantado e nenhum Ladrão em cima.
export const armadura = (a) => NAIPES_DO_ANO[3].map((naipe) => ({ naipe, vestida: a.mapa[naipe] > 0 && !(a.partida && ladraoDe(a.partida, naipe) >= 0) }));
export function marcarVigilia(a, dia, hora) {
  if (a.t !== 3 || !Number.isInteger(dia) || dia < 0 || dia > 6 || !HORA.test(hora ?? "")) return a;
  const n = copia(a);
  n.registro.vigilia = { dia, hora };
  return n;
}

// --------------------------------------------------------- T4: a Mesa -------
export const sentado = (lugar) => lugar.postos.every(Boolean);
export function pagarLugar(a) {
  const p = a.partida;
  if (!naFase(a, "fichas") || !p.x.pagar || !p.x.mao[CUSTO[p.x.pagar]]) return a;
  const n = copia(a);
  n.partida.x.mao[CUSTO[p.x.pagar]] = false;
  plantar(n, p.x.pagar);
  n.partida.x.pagar = null;
  return n;
}
export const cabeFicha = (a, lugar, ficha) => LUGARES[lugar]?.some((f, i) => f === ficha && !a.registro.mesa[lugar].postos[i]) ?? false;
export function porNaMesa(a, lugar, ficha) {
  if (!naFase(a, "fichas") || !a.partida.x.mao[ficha] || !cabeFicha(a, lugar, ficha)) return a;
  const n = copia(a);
  n.partida.x.mao[ficha] = false;
  n.registro.mesa[lugar].postos[LUGARES[lugar].findIndex((f, i) => f === ficha && !a.registro.mesa[lugar].postos[i])] = true;
  return n;
}
export function nomearLugar(a, lugar, nome) {
  if (a.t !== 4 || !a.registro.mesa[lugar] || !sentado(a.registro.mesa[lugar])) return a;
  const n = copia(a);
  n.registro.mesa[lugar].nome = textoCurto(nome, 60);
  return n;
}
export const terminarRodada = (a) => (naFase(a, "fichas") ? fechar(copia(a)) : a);
// Sem ninguém de fora sentado, o Altar dá um lugar, sem pagar.
export const deForaSentados = (a) => a.registro.mesa.map((l, i) => i).filter((i) => i > 0 && sentado(a.registro.mesa[i]));
export function darLugar(a, lugar) {
  if (!naFase(a, "convite") || !(lugar >= 1 && lugar <= 4) || deForaSentados(a).length) return a;
  const n = copia(a);
  n.registro.mesa[lugar].postos = [true, true, true];
  return n;
}
// O Altar só fecha com a Carta do Convite: nome, dia e hora, de alguém que não mora na casa.
export function convidar(a, { lugar, nome, data, hora } = {}) {
  if (!naFase(a, "convite") || !deForaSentados(a).includes(lugar) || !textoCurto(nome, 60) || !dataValida(data, hora)) return a;
  const n = copia(a);
  n.registro.mesa[lugar].nome = textoCurto(nome, 60);
  n.registro.convite = { lugar, nome: textoCurto(nome, 60), data, hora, aconteceu: false };
  n.partida.fase = depoisDoAltar(n);
  return n;
}
export function responderConvite(a, { aconteceu, data, hora } = {}) {
  if (!a.registro.convite || (!aconteceu && !dataValida(data, hora))) return a;
  const n = copia(a);
  Object.assign(n.registro.convite, aconteceu ? { aconteceu: true } : { data, hora });
  return n;
}

// --------------------------------------------------------- T5: a Maré -------
export function guardarMemorias(a, lista) {
  if (!naFase(a, "memorias") || !Array.isArray(lista)) return a;
  const n = copia(a);
  n.registro.memorias = lista.map((x) => textoCurto(x, 120)).filter(Boolean).slice(0, MEMORIAS);
  return seguirPreparo(n);
}
function chegarMare(n, respondeu, nivel, agora) {
  n.partida.fase = "mare";
  n.partida.x.mare = { respondeu, dado: null };
  if (nivel === 3) n.registro.tempestade3 = agora;
  return n;
}
// Conta única da Maré, usada também pela jornada: força = dado + 3; cada âncora segura uma casa, nunca mais que 6.
export function mare({ dado, memorias, ancoras, respondeu, casa }) {
  const forca = dado + 3;
  const seguram = Math.min(6, memorias + ancoras + (respondeu ? 1 : 0));
  const para = Math.max(1, casa - Math.max(0, forca - seguram));
  return { dado, forca, seguram, de: casa, para, recuo: casa - para };
}
export function soltarMare(a, dado) {
  if (!naFase(a, "mare") || a.partida.x.mare.dado || !Number.isInteger(dado) || dado < 1 || dado > 6) return a;
  const n = copia(a);
  const p = n.partida;
  Object.assign(p.x.mare, mare({ dado, memorias: n.registro.memorias.length, ancoras: p.x.ancoras, respondeu: p.x.mare.respondeu, casa: p.casa }));
  p.casa = p.x.mare.para;
  return n;
}
export const seguirMare = (a) => (naFase(a, "mare") && a.partida.x.mare.dado ? fimDaVez(copia(a)) : a);
// Espelho O ABRIGO: a pergunta e a resposta verdadeira ficam escritas, com a letra de quem precisa. Vazio é passo.
export function guardarAbrigo(a, texto) {
  if (!naFase(a, "abrigo")) return a;
  const n = copia(a);
  const { carta, vez } = n.partida;
  const t = textoCurto(texto, 160);
  if (t) n.registro.abrigo = [...n.registro.abrigo.filter((x) => x.carta !== carta.id || x.de !== 1 - vez), { carta: carta.id, de: 1 - vez, texto: t }];
  return fechar(n);
}

// ----------------------------------------------- T6: a Terceira Cadeira -----
// Vazio vale: "quem Deus mandar".
export function decidirCadeira(a, nome) {
  if (!naFase(a, "cadeira")) return a;
  const n = copia(a);
  n.registro.cadeira = textoCurto(nome, 60);
  return seguirPreparo(n);
}
export function escreverBilhete(a, texto) {
  if (!naFase(a, "bilhete", "completar")) return a;
  const t = textoCurto(texto, 240);
  if (naFase(a, "completar") && !t) return a;
  const n = copia(a);
  if (t) n.registro.bilhetes.push({ texto: t, de: n.partida.vez });
  if (n.partida.fase === "bilhete") return fechar(n);
  n.partida.vez = 1 - n.partida.vez;
  return n.registro.bilhetes.length >= BILHETES ? abrirAltar(n) : n;
}
export function tirarBilhete(a, i) {
  if (!naFase(a, "releitura") || !a.registro.bilhetes[i]) return a;
  const n = copia(a);
  n.registro.bilhetes.splice(i, 1);
  return n;
}
export function fecharReleitura(a) {
  if (!naFase(a, "releitura")) return a;
  const n = copia(a);
  n.partida.fase = "entrega";
  return n;
}

// ---------------------------------------------------------- Altar e Pacto ---
function irAoAltar(n) {
  const p = n.partida;
  p.casa = CASAS + 1; p.carta = null; p.depois = null; p.altarPasso = 0;
  if (n.t === 2 && p.x.muros.length) { p.fase = "chegada"; p.x.chegada = [false, false]; return n; }
  if (n.t === 4) { p.x.mao = null; p.x.pagar = null; }
  if (n.t === 6 && vemOPacto(n) && n.registro.bilhetes.length < BILHETES) { p.fase = "completar"; return n; }
  return abrirAltar(n);
}
// O Pacto fecha a temporada: só aparece com os cinco canteiros cheios, e uma vez. Antes disso, o casal joga quantas noites quiser.
export const vemOPacto = (a) => !a.pactoData && !canteirosQueFaltam(a.t, a.mapa).length;
const depoisDoAltar = (a) => (vemOPacto(a) ? "pacto" : "fim");
function abrirAltar(n) {
  n.partida.fase = "altar";
  n.partida.altarPasso = 0;
  return n;
}
// Três cartas; a quarta é o próprio Pacto, com o texto à vista, quando a temporada termina. No Altar ninguém passa sozinho: "Hoje ainda não" guarda a partida como está.
export function altarSeguinte(a) {
  if (!naFase(a, "altar")) return a;
  const n = copia(a);
  const p = n.partida;
  if (n.t === 3 && p.altarPasso === 0 && p.x.abertos.length) { p.fase = "intercessao"; return n; }
  if (n.t === 4 && p.altarPasso === 2) { p.fase = "convite"; return n; }
  if (p.altarPasso < PASSOS_ALTAR - 2) p.altarPasso += 1;
  else p.fase = depoisDoAltar(n);
  return n;
}
export function marcarPacto(a, data) {
  if (!DATA.test(data)) return a;
  // o Pacto da Vigília só vale com dia e hora escritos
  if (a.t === 3 && !a.registro.vigilia) return a;
  const n = { ...copia(a), pactoData: data };
  if (n.partida) n.partida.assinou = [true, true];
  return n;
}
// Cada um assina a sua linha. Com as duas, o Pacto ganha a data de hoje. Tocar de novo antes da segunda desfaz.
export function assinar(a, quem, data) {
  if (!naFase(a, "pacto") || ![0, 1].includes(quem) || !DATA.test(data) || a.partida.assinou.every(Boolean) || (a.t === 3 && !a.registro.vigilia)) return a;
  const n = copia(a);
  n.partida.assinou[quem] = !n.partida.assinou[quem];
  return n.partida.assinou.every(Boolean) ? marcarPacto(n, data) : n;
}
// `semAssinar`: o casal decidiu que ainda não é a hora. A partida termina, e a casa espera a assinatura para crescer.
export function concluirPacto(a, { semAssinar = false } = {}) {
  if (!naFase(a, "pacto") || (!a.partida.assinou.every(Boolean) && !semAssinar)) return a;
  const n = copia(a);
  // na temporada 6, a releitura e o último ato vêm depois do Pacto assinado; sem bilhete não há o que reler
  n.partida.fase = n.t !== 6 || !n.partida.assinou.every(Boolean) ? "fim" : n.registro.bilhetes.length ? "releitura" : "entrega";
  return n;
}
export function concluirEntrega(a) {
  if (!naFase(a, "entrega")) return a;
  const n = copia(a);
  n.partida.fase = "fim";
  return n;
}

// --------------------------------------------------------------- envelope ---
// Os canteiros que ainda não encheram. Os cinco cheios abrem três coisas: o Pacto, o envelope e a temporada seguinte.
export const canteirosQueFaltam = (t, fichas) => NAIPES_DO_ANO[t].filter((n) => !(fichas?.[n] >= ABRE_ENVELOPE[t]));
// Devolve "" quando pode abrir, ou o motivo de esperar.
// `qual`: o envelope do ano ou o Jardim do ano, que da segunda em diante são dois, com a mesma regra e cada um com o seu sim.
export const estaRompido = (a, qual = "envelope") => (qual === "jardim" && a.t > 1 ? a.jardimDoAno : a.envelopeAberto);
export function travaDoEnvelope(a, agora = 0, qual = "envelope") {
  if (!estaRompido(a, qual) && canteirosQueFaltam(a.t, a.mapa).length) return "fichas";
  if (a.t === 2 && naFase(a, "vigilia", "volta")) return "vigilia";
  if (a.t === 2 && agora && a.registro.vigilias.some((v) => agora - v.volta < DIA / 2)) return "vigilia";   // a noite da Vigília vale até o fim, mesmo com a partida já no Altar
  if (a.t === 2 && a.partida?.x.muros.length) return "muro";
  if (a.t === 3 && a.partida?.x.abertos.length) return "ladrao";
  if (a.t === 5 && a.registro.tempestade3 && agora - a.registro.tempestade3 < DIA / 2) return "tempestade";
  return "";
}
export function abrirEnvelope(a, { osDois = false, agora = 0, qual = "envelope" } = {}) {
  if (!osDois || travaDoEnvelope(a, agora, qual)) return a;
  return { ...copia(a), [qual === "jardim" && a.t > 1 ? "jardimDoAno" : "envelopeAberto"]: true };
}

export function mapaDaPartida(a) {
  return NAIPES_DO_ANO[a.t].map((naipe) => ({ naipe, partida: a.partida ? a.partida.sementes[naipe] : 0, casa: a.mapa[naipe], saiu: a.partida ? a.partida.saiu[naipe] : false }));
}
export const naipesVazios = (a) => mapaDaPartida(a).filter((l) => l.partida === 0);
export const escreverMudou = (a, texto) => ({ ...copia(a), mudou: textoCurto(texto, 240) });

// ---------------------------------------------------------------- guardar ---
export const textoCurto = (t, max) => (typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, max) : "");
const inteiro = (v, min, max, padrao) => (Number.isInteger(v) && v >= min && v <= max ? v : padrao);
const lista = (v, filtro, max = 200) => (Array.isArray(v) ? v.filter(filtro).slice(-max) : []);   // passou do teto, ficam os mais novos
const FASES = {
  todas: ["rolar", "carta", "espelho", "espelho-conta", "caderneta", "altar", "pacto", "fim", "retorno"],
  2: ["muros", "ferida", "muro-espelho", "chegada", "vigilia", "volta"], 3: ["aviso", "ladrao", "oracao", "intercessao"],
  4: ["fichas", "convite"], 5: ["memorias", "mare", "abrigo"], 6: ["cadeira", "bilhete", "completar", "releitura", "entrega"],
};
export const fasesDe = (t) => [...FASES.todas, ...(FASES[t] ?? [])];
export const serializar = (e) => JSON.stringify(e);

const muroBom = (m) => m && MUROS.includes(m.id) && [0, 1].includes(m.de);
const ladraoBom = (id) => id in LADROES;
const dataBoa = (d) => d && ladraoBom(d.id) && [0, 1, 2].includes(d.dono) && dataValida(d.data, d.hora);

function lerRegistro(t, r = {}) {
  const b = REGISTRO[t]();
  if (!r || typeof r !== "object") return b;
  if (t === 2) return { parede: lista(r.parede, (x) => MUROS.includes(x)), entregues: lista(r.entregues, (x) => MUROS.includes(x)),
    vigilias: lista(r.vigilias, (v) => v && Number.isFinite(v.volta)).map((v) => ({ muros: lista(v.muros, (x) => MUROS.includes(x)), volta: v.volta })) };
  if (t === 3) return { datas: lista(r.datas, dataBoa).map(({ id, dono, data, hora, fechou }) => ({ id, dono, data, hora, fechou: fechou === true })),
    vigilia: r.vigilia && inteiro(r.vigilia.dia, 0, 6, -1) >= 0 && HORA.test(r.vigilia.hora ?? "") ? { dia: r.vigilia.dia, hora: r.vigilia.hora } : null };
  if (t === 4) return { mesa: b.mesa.map((l, i) => ({ postos: l.postos.map((_, k) => r.mesa?.[i]?.postos?.[k] === true), nome: textoCurto(r.mesa?.[i]?.nome, 60) })),
    convite: r.convite && inteiro(r.convite.lugar, 1, 4, 0) && dataValida(r.convite.data, r.convite.hora) ? { lugar: r.convite.lugar, nome: textoCurto(r.convite.nome, 60), data: r.convite.data, hora: r.convite.hora, aconteceu: r.convite.aconteceu === true } : null };
  if (t === 5) return { memorias: lista(r.memorias, (x) => textoCurto(x, 120), MEMORIAS).map((x) => textoCurto(x, 120)), abrigo: lista(r.abrigo, (x) => x && /^ESPELHO-0[1-6]$/.test(x.carta ?? "") && [0, 1].includes(x.de) && textoCurto(x.texto, 160), 12).map(({ carta, de, texto }) => ({ carta, de, texto: textoCurto(texto, 160) })), tempestade3: Number.isFinite(r.tempestade3) ? r.tempestade3 : 0 };
  if (t === 6) return { cadeira: typeof r.cadeira === "string" ? textoCurto(r.cadeira, 60) : null, bilhetes: lista(r.bilhetes, (x) => x && textoCurto(x.texto, 240)).map((x) => ({ texto: textoCurto(x.texto, 240), de: inteiro(x.de, 0, 1, 0) })) };
  return b;
}

function lerPartida(t, p) {
  if (!p || typeof p !== "object" || !fasesDe(t).includes(p.fase)) return null;
  const casa = inteiro(p.casa, 1, CASAS + 1, 0);
  if (!casa) return null;
  const comCarta = ["carta", "espelho", "espelho-conta"].includes(p.fase);
  if (comCarta) {
    if (typeof p.carta?.id !== "string") return null;
    if (p.fase === "carta" ? !NAIPES_DO_ANO[t].includes(p.carta.monte) : p.carta.monte !== "ESPELHO") return null;
  }
  // no meio da linha: precisa saber de que carta e de que naipe ela é
  let linha = null;
  if (p.fase === "caderneta") {
    const { carta, linha: l } = p;
    const doEspelho = carta?.monte === "ESPELHO";
    if (typeof carta?.id !== "string" || !NAIPES_DO_ANO[t].includes(l?.naipe) || (!doEspelho && carta.monte !== l.naipe)) return null;
    linha = { naipe: l.naipe, nivel: inteiro(l.nivel, 1, 3, 1), bilhete: l.bilhete === true, de: inteiro(l.de, 0, 1, 0) };
  }
  const x = p.x ?? {};
  const limpo = {};
  if (t === 2) Object.assign(limpo, { muros: lista(x.muros, muroBom, 10).map(({ id, de }) => ({ id, de })), ato: x.ato === true, chegada: Array.isArray(x.chegada) ? [x.chegada[0] === true, x.chegada[1] === true] : null, volta: Number.isFinite(x.volta) ? x.volta : null, seguidas: inteiro(x.seguidas, 0, 9, 0), cedo: x.cedo === true });
  if (t === 3) Object.assign(limpo, { baralho: lista(x.baralho, ladraoBom, 12), abertos: lista(x.abertos, ladraoBom, 12), virou: ladraoBom(x.virou) ? x.virou : null });
  if (t === 4) Object.assign(limpo, { mao: x.mao ? { T: x.mao.T === true, D: x.mao.D === true, E: x.mao.E === true } : null, pagar: NAIPES_DO_ANO[4].includes(x.pagar) ? x.pagar : null });
  if (t === 5) {
    const m = x.mare;
    limpo.ancoras = inteiro(x.ancoras, 0, 99, 0);
    limpo.mare = m && typeof m === "object" ? { respondeu: m.respondeu === true, dado: null, ...(inteiro(m.dado, 1, 6, 0) ? { dado: m.dado, forca: inteiro(m.forca, 4, 9, 4), seguram: inteiro(m.seguram, 0, 6, 0), de: inteiro(m.de, 1, CASAS, casa), para: inteiro(m.para, 1, CASAS, casa), recuo: inteiro(m.recuo, 0, 9, 0) } : {}) } : null;
  }
  // fase que depende de um dado que se perdeu: não dá para retomar
  if ((p.fase === "fichas" && !limpo.mao) || (p.fase === "mare" && !limpo.mare) || (p.fase === "ladrao" && !limpo.virou) || (p.fase === "chegada" && !limpo.chegada)) return null;
  return {
    fase: p.fase, casa, vez: inteiro(p.vez, 0, 1, 0), comeca: inteiro(p.comeca, 0, 1, null), dado: inteiro(p.dado, 1, 6, null),
    carta: p.carta && typeof p.carta.id === "string" ? { monte: String(p.carta.monte), id: p.carta.id } : null,
    altarPasso: inteiro(p.altarPasso, 0, PASSOS_ALTAR - 2, 0), assinou: [p.assinou?.[0] === true, p.assinou?.[1] === true],
    sementes: Object.fromEntries(NAIPES_DO_ANO[t].map((n) => [n, inteiro(p.sementes?.[n], 0, 999, 0)])),
    saiu: Object.fromEntries(NAIPES_DO_ANO[t].map((n) => [n, p.saiu?.[n] === true])),
    preparo: lista(p.preparo, (f) => fasesDe(t).includes(f), 5), retorno: lista(p.retorno, (r) => TEMPORADAS.includes(r) && r < t, 5),
    depois: ["vez", "altar"].includes(p.depois) ? p.depois : null, linha, pagina: p.pagina === true, x: limpo,
  };
}

function lerPagina(t, d, chaoAceito) {
  const a = novaPagina(t);
  if (!d || typeof d !== "object") return a;
  for (const n of NAIPES_DO_ANO[t]) a.mapa[n] = inteiro(d.mapa?.[n], 0, 9999, 0);
  for (const monte of Object.keys(a.saidas)) a.saidas[monte] = lista(d.saidas?.[monte], (id) => typeof id === "string", 60);
  a.envelopeAberto = d.envelopeAberto === true || d.jardimAberto === true;
  a.jardimDoAno = d.jardimDoAno === true;
  a.pactoData = DATA.test(d.pactoData ?? "") ? d.pactoData : null;
  a.mudou = textoCurto(d.mudou, 240);
  const { linhas, noites } = d;
  a.linhas = lista(linhas, (l) => l && NAIPES_DO_ANO[t].includes(l.naipe) && /^[A-Z]{2,12}-\d\d$/.test(l.carta ?? ""), MAIS_LINHAS)
    .map((l) => ({ carta: l.carta, naipe: l.naipe, nivel: inteiro(l.nivel, 1, 3, 1), de: inteiro(l.de, 0, 1, 0), texto: textoCurto(l.texto, MAIOR_LINHA), data: DATA.test(l.data ?? "") ? l.data : null, ...(l.apagada === true && !l.texto ? { apagada: true } : {}) }));
  a.noites = lista(noites, (l) => l && NAIPES_DO_ANO[t].includes(l.cuidar) && textoCurto(l.frase, 240) && DATA.test(l.data ?? ""), MAIS_NOITES)
    .map((l) => ({ cuidar: l.cuidar, frase: textoCurto(l.frase, 240), data: l.data }));
  a.registro = lerRegistro(t, d.registro);
  a.partida = chaoAceito ? lerPartida(t, d.partida) : null;
  if (a.partida?.fase === "retorno" && !a.partida.retorno.length) a.partida = null;
  return a;
}

// Aceita o formato atual, o 2 (o Três Dobras sozinho) e o 1 (protótipo). Qualquer outra coisa, inclusive texto quebrado, vira estado inicial.
export function restaurar(texto) {
  const base = estadoInicial();
  let d;
  try { d = JSON.parse(texto); } catch { return base; }
  if (!d || typeof d !== "object" || ![1, 2, 3].includes(d.versao)) return base;
  base.nivel = inteiro(d.nivel, 1, 3, 1);
  if (d.versao === 1) {
    for (const n of NAIPES_DO_ANO[1]) base.anos[1].mapa[n] = inteiro(d.sementes?.[n], 0, 9999, 0);
    base.ajustes.letra = inteiro(d.letra, 1, 3, 1);
    return base;
  }
  base.chaoAceito = d.chaoAceito === true;
  base.ajustes = { letra: inteiro(d.ajustes?.letra, 1, 3, 1), voz: d.ajustes?.voz === true, contraste: d.ajustes?.contraste === true, som: d.ajustes?.som !== false, mesa3d: d.ajustes?.mesa3d !== false, vistas: [0, 1].map((i) => (d.ajustes?.vistas?.[i] === "toda" ? "toda" : "perto")) };
  if (d.versao === 2) { base.anos[1] = lerPagina(1, d, base.chaoAceito); return base; }
  base.ano = inteiro(d.ano, 1, 6, 1);
  for (const t of TEMPORADAS) base.anos[t] = lerPagina(t, d.anos?.[t], base.chaoAceito);
  return base;
}
