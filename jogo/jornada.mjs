// A jornada nos dois celulares: 50 cartões por temporada, três fases, 80% para passar. Lógica pura, igual no celular e no servidor.
// O estado NUNCA guarda texto escrito pelo casal: só número, data, hora e código de cartão. Texto mora no aparelho.
// `lado` é 0 (ele) ou 1 (ela). Tudo entra por agir(J, lado, pedido, {agora, rng}) e sai por vista(J, lado), que tira o que é secreto.
// A regra escrita está em REGRAS-DA-SAGA.md, seções 1.5 e 1.6 e "Nos dois celulares" de cada temporada.
import { NAIPES_DO_ANO, TEMPORADAS, ABRE_ENVELOPE, canteirosQueFaltam, MUROS, LADROES, CUSTO, LUGARES, MEMORIAS, BILHETES, ESPELHOS_FUNDOS, dataValida, soTexto, embaralhar, sortearDado, mare } from "./motor.mjs";

export const PORTAS = [6, 12, 18, 24, 30];
export const META = 40;
export const CARTOES = 50;
// texto que um celular pode mandar ao outro: a chave diz o que é, e nada fora desta lista passa
export const CHAVE_DE_TEXTO = /^(carta\/[1-6]\/[A-Z]{2,12}-\d\d\/[0-2]|linha\/[1-6]\/[A-Z]{2,12}-\d\d|(lugar-[0-4]|memoria-[0-3]|cadeira|abrigo-[1-6]|bilhete-\d{1,3}|assina):[1-6])$/;
export const MAIOR_TEXTO = 600;
// A assinatura feita com o dedo é um risco em uma folha de 300 por 100: só números, para nada além de traço caber ali.
export const ASSINATURA = /^(?:M\d{1,3} \d{1,3}(?:L\d{1,3} \d{1,3})+)+$/;
export const MAIOR_ASSINATURA = 2400;
// A foto do bilhete escrito à mão: JPEG regravado no próprio celular, pequeno, sem o lugar nem a hora em que foi tirada.
export const EH_FOTO = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/;
export const MAIOR_FOTO = 120000;
export const MAX_FOTOS = 12;
export const DE_BILHETE = /^bilhete-\d{1,3}:6$/;
export const fotoVale = (x) => typeof x === "string" && x.length <= MAIOR_FOTO && EH_FOTO.test(x);
export const textoVale = (k, x) => typeof x === "string" && Boolean(x.trim()) && (k.startsWith("assina:") ? x.length <= MAIOR_ASSINATURA && ASSINATURA.test(x) : x.length <= MAIOR_TEXTO);
export const NA_ETAPA = 8;         // contados que abrem a porta
const DIA = 24 * 60 * 60 * 1000;
export const PRAZO = 7 * DIA;
export const SIM_VALE = 30 * 60 * 1000;   // o "eu quero abrir" de um espera o do outro por meia hora: sim de ontem não vale hoje
const HORA = soTexto(/^([01]\d|2[0-3]):[0-5]\d$/);
const DATA = soTexto(/^\d{4}-\d{2}-\d{2}$/);
const item = (lista, i) => (Number.isInteger(i) && i >= 0 && i < lista.length ? lista[i] : null);   // pedido vem de fora: índice só se for número
const dois = (n) => String(n).padStart(2, "0");
const copia = (x) => structuredClone(x);

export const naipeDe = (id) => id.slice(0, id.lastIndexOf("-"));
export const ehNaipe = (id) => !["ESPELHO", "ALTAR"].includes(naipeDe(id));
// onde ninguém confere ninguém: o TOQUE da primeira temporada (o envelope tem voto próprio)
export const secreto = (t, id) => t === 1 && naipeDe(id) === "TOQUE";

// ---------------------------------------------------------- uma temporada ---
function sortearEtapas(t, rng) {
  const nomes = NAIPES_DO_ANO[t];
  const contaMax = (seq) => [0, 1, 2, 3].some((e) => nomes.some((n) => seq.slice(e * 9, e * 9 + 9).filter((x) => x === n).length > 2));
  let seq;
  do { seq = []; for (let b = 0; b < 8; b += 1) seq.push(...embaralhar(nomes, rng)); } while (contaMax(seq));
  const monte = Object.fromEntries(nomes.map((n) => [n, embaralhar([1, 2, 3, 4, 5, 6, 7, 8], rng).map((k) => `${n}-${dois(k)}`)]));
  // o primeiro Espelho da jornada nunca é dos fundos: ninguém começa pela maior dor
  const sorteio = embaralhar([1, 2, 3, 4, 5, 6], rng);
  const espelhos = [...sorteio.splice(sorteio.findIndex((k) => !ESPELHOS_FUNDOS[t].includes(k)), 1), ...sorteio].map((k) => `ESPELHO-${dois(k)}`);
  const tira = (n) => monte[n].shift();
  const etapas = [0, 1, 2, 3].map((e) => {
    const c = seq.slice(e * 9, e * 9 + 9).map(tira);
    c.splice(Math.min(9, Math.floor(rng() * 10)), 0, espelhos.shift());
    return c;
  });
  etapas.push([...embaralhar([...seq.slice(36).map(tira), ...espelhos], rng), "ALTAR-01", "ALTAR-02", "ALTAR-03", "ALTAR-04"]);
  return etapas;
}

const DO_ANO = {
  1: () => ({}),
  2: () => ({ sol: null, muros: [], parede: [], entregues: [], vigilia: null, noites: 0 }),
  3: (rng) => ({ baralho: embaralhar(Object.keys(LADROES), rng), abertos: [], datas: [], vigilia: null }),
  4: () => ({ mao: { T: false, D: false, E: false }, mesa: LUGARES.map(() => ({ postos: [false, false, false], nome: false })), convite: null }),
  5: () => ({ memorias: 0, ancoras: 0, tempestade3: 0 }),
  6: () => ({ cadeira: null, bilhetes: [], seguinte: 1, releu: [false, false], entregue: false }),
};
const PREPARO = { 2: ["muros", "sol"], 3: ["aviso"], 5: ["memorias"], 6: ["cadeira"] };

const novoEnvelope = () => ({ sim: [false, false], em: [0, 0], aberto: false, feitos: {}, voto: {} });
export function novaTemporada(t, { agora = 0, rng = Math.random, anteriores = [] } = {}) {
  const etapas = sortearEtapas(t, rng);
  const cartoes = {};
  let vez = 0;
  for (const id of etapas.flat()) {
    cartoes[id] = { f: 0, leve: false, s: "fila" };        // f: fases fechadas; s: fila, aberto, contado, guardado
    if (naipeDe(id) === "ESPELHO") { cartoes[id].de = vez % 2; vez += 1; }   // a vez do Espelho se reveza: três para cada um
  }
  return {
    t, desde: agora, etapas, filas: etapas.map((e) => e.filter((id) => naipeDe(id) !== "ALTAR")), cartoes,
    aberto: null, voto: null, contados: 0, abertos: 0, portas: 0, casa: 1, altar: 0,
    fichas: Object.fromEntries(NAIPES_DO_ANO[t].map((n) => [n, 0])),
    preparo: [...(anteriores.length ? ["retorno"] : []), ...(PREPARO[t] ?? [])], retorno: anteriores,
    pergunta: null, quer: {}, envelope: novoEnvelope(), jardim: novoEnvelope(),
    recados: [[], []], notas: [null, null], falas: 0,        // o que cada um ainda não leu: um não fecha o aviso do outro
    pacto: { sim: [false, false], data: null }, passou: null, ano: DO_ANO[t](rng),
  };
}
export function novaJornada({ t = 1, agora = 0, rng = Math.random } = {}) {
  return { v: 1, t, anos: { [t]: novaTemporada(t, { agora, rng }) }, pausa: false, pausouEm: 0, rev: 0 };
}

// ----------------------------------------------------------------- leitura --
export const etapaDe = (a, id) => a.etapas.findIndex((e) => e.includes(id));
export const contadosNaEtapa = (a, e) => a.etapas[e].filter((id) => a.cartoes[id].s === "contado").length;
export const altarAberto = (a) => a.portas >= 4 && a.etapas[4].slice(0, 6).filter((id) => a.cartoes[id].s === "contado").length >= 4;
const muroEmPe = (a) => a.t === 2 && a.ano.muros.length > 0;
export const deFora = (a) => a.ano.mesa.map((l, i) => i).filter((i) => i > 0 && a.ano.mesa[i].postos.every(Boolean));

// o próximo cartão da fila: primeiro o que sobrou das etapas já abertas
export function proximo(a) {
  for (let e = 0; e <= Math.min(a.portas, 4); e += 1) if (a.filas[e].length) return a.filas[e][0];
  return null;
}
// As três cartas do Altar feitas, e o Pacto à espera dos cinco canteiros cheios. Refazer um cartão enche o que falta.
export const faltaEncher = (a) => !a.passou && a.altar === 3 && canteirosQueFaltam(a.t, a.fichas).length > 0;
// O que está impedindo de abrir o cartão seguinte. "" quer dizer: pode abrir.
export function trava(a) {
  if (a.preparo.length) return "preparo";
  if (a.pergunta) return a.pergunta.tipo;
  if (a.aberto) return "aberto";
  if (muroEmPe(a)) return "muro";
  if (!proximo(a)) return a.portas >= 5 ? "acabou" : faltaEncher(a) ? "encher" : altarAberto(a) ? "so-altar" : "espera";
  return "";
}
// Cartões guardados. Os de TOQUE não entram: só reabrem se os dois os procurarem.
export const guardados = (a, { secretos = false } = {}) => Object.keys(a.cartoes).filter((id) => a.cartoes[id].s === "guardado" && secreto(a.t, id) === secretos);
export const guardadosDaPorta = (a) => guardados(a).filter((id) => etapaDe(a, id) === a.portas);
// Da segunda temporada em diante há dois lacres, o do ano e o do Jardim: a mesma regra, e cada um com o seu sim e os seus votos.
export const lacre = (a, qual) => (qual === "jardim" && a.t > 1 ? a.jardim : a.envelope);
// Vale também depois de aberto: noite de Vigília, muro em pé, Ladrão aberto e tempestade funda seguram o envelope todas as vezes.
export function travaDoEnvelope(a, agora, qual) {
  if (!lacre(a, qual).aberto && canteirosQueFaltam(a.t, a.fichas).length) return "fichas";
  if (a.t === 2 && a.ano.vigilia) return "vigilia";
  if (muroEmPe(a)) return "muro";
  if (a.t === 3 && a.ano.abertos.length) return "ladrao";
  if (a.t === 5 && a.ano.tempestade3 && agora - a.ano.tempestade3 < DIA / 2) return "tempestade";
  return "";
}

// ------------------------------------------------------------ andamento -----
const novoVoto = () => ({ v: [null, null], faltou: [false, false], em: [0, 0] });
// O que aconteceu, para contar aos dois. O que pede tela inteira entra na fila de cada um e só sai quando ELE lê;
// o que é uma linha fica à vista até o próximo toque da pessoa.
export const telaInteira = (r) => Boolean(r && (r.mare || r.virou || r.porta || r.bilhete || r.tipo === "entregue"));
const diz = (ctx, parte) => { ctx.recado = { ...(ctx.recado ?? {}), ...parte }; };
function contarAosDois(a, ctx) {
  for (const r of [ctx.mare && { mare: ctx.mare }, ctx.recado]) {
    if (!r) continue;
    if (telaInteira(r)) { a.falas += 1; for (const l of a.recados) { l.push({ ...r, id: a.falas }); if (l.length > 20) l.shift(); } }
    else a.notas = [{ ...r }, { ...r }];
  }
}
function abrirCartao(a, id) {
  a.aberto = id;
  a.voto = novoVoto();
  a.notas = a.notas.map((x) => x && { ...x, velha: true });   // quem ainda não leu lê, mas sabendo que é do cartão anterior
  a.cartoes[id].s = "aberto";
  a.abertos += 1;
  if (a.t === 4 && (a.abertos - 1) % 3 === 0) a.ano.mao = { T: true, D: true, E: true };   // o que sobrou some
}
function plantar(a, naipe) { a.fichas[naipe] += 1; }
const ladraoDe = (a, naipe) => a.ano.abertos.indexOf(a.ano.abertos.find((id) => LADROES[id] === naipe));

function soltar(a, respondeu, ctx) {
  const c = a.cartoes[a.aberto];
  if (c.rolou || a.passou || altarAberto(a)) return;   // uma vez por cartão, e nunca com o Altar aberto: o peão já chegou
  c.rolou = true;
  const r = mare({ dado: sortearDado(ctx.rng), memorias: a.ano.memorias, ancoras: a.ano.ancoras, respondeu, casa: a.casa });
  a.casa = r.para;
  ctx.mare = { ...r, respondeu, ancoras: a.ano.ancoras, memorias: a.ano.memorias };
}

function contar(a, ctx) {
  const { agora, plantarEm = null } = ctx;
  const id = a.aberto;
  const naipe = naipeDe(id);
  a.cartoes[id].s = "contado";
  a.contados += 1;
  if (a.portas < 5) a.casa = altarAberto(a) || naipe === "ALTAR" ? 30 : Math.min(a.casa + 1, Math.max(a.casa, PORTAS[a.portas]));
  if (naipe === "ESPELHO") {
    const planta = plantarEm && !(a.t === 3 && ladraoDe(a, plantarEm) >= 0);
    if (planta) plantar(a, plantarEm);
    diz(ctx, { tipo: "contou", naipe: planta ? plantarEm : "ESPELHO" });
  } else if (naipe !== "ALTAR") {
    if (a.t === 3 && ladraoDe(a, naipe) >= 0) diz(ctx, { tipo: "expulsou", ladrao: a.ano.abertos.splice(ladraoDe(a, naipe), 1)[0] });
    else if (a.t === 4) {
      if (a.ano.mao[CUSTO[naipe]]) a.pergunta = { tipo: "pagar", naipe };
      else diz(ctx, { tipo: "sem-ficha", naipe });
    } else { plantar(a, naipe); diz(ctx, { tipo: "contou", naipe }); }
    if (a.t === 2 && naipe === "FERIDA") a.pergunta = { tipo: "ferida", r: [null, null], em: agora };
    if (a.t === 5 && naipe === "ANCORA") a.ano.ancoras += 1;
    if (a.t === 5 && naipe === "TEMPESTADE") soltar(a, true, ctx);
  }
  if (a.t === 6 && ["ENVIO", "ESPELHO"].includes(naipe)) diz(ctx, { bilhete: true });
  a.aberto = null;
  a.voto = null;
  // o Ladrão vem pela conta: um a cada três contados, do 2º ao 35º, nunca depois de aberto o Altar
  if (a.t === 3 && a.contados >= 2 && a.contados <= 35 && (a.contados - 2) % 3 === 0 && !altarAberto(a) && a.ano.baralho.length) {
    const l = a.ano.baralho.shift();
    a.ano.abertos.push(l);
    diz(ctx, { virou: l });
    if (a.ano.abertos.length >= 3) a.pergunta = { tipo: "oracao", orou: [null, null], escolha: [null, null], id: null, dono: null, em: agora };
  }
  abrirPorta(a, ctx);
}
function abrirPorta(a, ctx) {
  // a última porta é o Pacto: só abre com as quatro cartas do Altar feitas
  if (a.portas < 5 && contadosNaEtapa(a, a.portas) >= NA_ETAPA && (a.portas < 4 || a.altar === 4)) {
    a.casa = PORTAS[a.portas];
    a.portas += 1;
    if (a.portas < 5) diz(ctx, { porta: a.portas });   // a quinta é o Pacto, e quem conta é a casa crescendo
  }
  if (altarAberto(a)) a.casa = 30;
}
// "Passo": volta mais adiante, na mesma etapa, na versão leve. Passou de novo, fica guardado.
function guardarOuLevar(a, ctx, tipo = "passo") {
  const id = a.aberto;
  const c = a.cartoes[id];
  if (c.refaz) voltarAosCumpridos(c);
  else if (c.leve) {
    c.s = "guardado";
    if (a.t === 5 && naipeDe(id) === "TEMPESTADE") soltar(a, false, ctx);
  } else {
    c.leve = true;
    c.s = "fila";
    a.filas[etapaDe(a, id)].push(id);
  }
  a.aberto = null;
  a.voto = null;
  diz(ctx, tipo === "passo" ? { tipo, para: c.s } : { tipo });
}
// cartão refeito: volta para os cumpridos, e a conta da temporada não muda
function voltarAosCumpridos(c) { c.s = "contado"; c.f = 3; c.vezes = (c.vezes ?? 0) + 1; delete c.refaz; }
function fecharFase(a, ctx) {
  const c = a.cartoes[a.aberto];
  c.f += 1;
  if (a.t === 5 && naipeDe(a.aberto) === "TEMPESTADE" && c.f === 3 && !c.leve) a.ano.tempestade3 = ctx.agora;
  if (c.f < 3) a.voto = novoVoto();
  else if (c.refaz) {
    // o cartão refeito não mexe na conta, mas põe a ficha que falta: no canteiro dele ou, se já encheu, no primeiro por encher.
    // Assim ninguém fica preso, nem precisa insistir num assunto que um dos dois não quer.
    const faltam = canteirosQueFaltam(a.t, a.fichas);
    const naipe = naipeDe(a.aberto);
    const onde = faltam.includes(naipe) ? naipe : faltam[0] ?? null;
    if (onde) plantar(a, onde);
    diz(ctx, { tipo: "refeito", naipe, ...(onde ? { onde, abriu: faltam.length === 1 && a.fichas[onde] >= ABRE_ENVELOPE[a.t] } : {}) });
    voltarAosCumpridos(c); a.aberto = null; a.voto = null; }
  else contar(a, ctx);
}
const passouDeAno = (a, agora) => {
  if (a.contados >= META && a.portas === 5 && a.pacto.sim.every(Boolean) && !a.passou) a.passou = agora;
};

// ---------------------------------------------------------- pelo relógio ----
// O que muda sozinho com o tempo. Devolve true se mudou alguma coisa. `noite(ms, "22:00")` devolve o último pôr do sol antes de `ms`.
function ultimoSol(agora, sol, fuso) {
  const [h, m] = sol.split(":").map(Number);
  const local = agora - fuso * 60000;                 // relógio da casa, em UTC fingido
  const dia = Math.floor(local / DIA) * DIA + (h * 60 + m) * 60000;
  return (dia <= local ? dia : dia - DIA) + fuso * 60000;
}
export function relogio(a, { agora, rng = Math.random, fuso = 180 }) {
  let mudou = false;
  const ctx = { agora, rng };
  // fase: se o outro não responde em sete dias, fecha com a palavra de quem fez. Nunca no TOQUE.
  if (a.aberto && ehNaipe(a.aberto) && !secreto(a.t, a.aberto)) {
    const v = a.voto;
    const fez = [0, 1].find((l) => v.v[l] === "fez" && v.v[1 - l] === null && agora - v.em[l] >= PRAZO);
    if (fez !== undefined) { fecharFase(a, ctx); mudou = true; }
  }
  if (a.pergunta?.tipo === "ferida" && agora - a.pergunta.em >= PRAZO) { a.pergunta.r = a.pergunta.r.map((r) => r ?? "nenhum"); fecharFerida(a, agora); mudou = true; }
  if (a.pergunta?.tipo === "muro-espelho" && agora - a.pergunta.em >= PRAZO) { a.pergunta = null; mudou = true; }
  // a oração também não prende ninguém: em sete dias ela fica para o próximo Ladrão, e os abertos continuam abertos
  if (a.pergunta?.tipo === "oracao" && agora - a.pergunta.em >= PRAZO) { a.pergunta = null; diz(ctx, { tipo: "oracao-depois" }); mudou = true; }
  for (const e of [a.envelope, a.jardim]) for (const l of [0, 1]) if (!e.aberto && e.sim[l] && agora - e.em[l] >= SIM_VALE) { e.sim[l] = false; mudou = true; }
  if (a.t === 2 && a.ano.muros.length) {
    const velhos = a.ano.muros.filter((m) => agora - m.em >= PRAZO);
    if (velhos.length) {
      a.ano.entregues.push(...velhos.map((m) => m.id));
      a.ano.muros = a.ano.muros.filter((m) => !velhos.includes(m));
      diz(ctx, { tipo: "entregue", muros: velhos.map((m) => m.id) });
      if (!a.ano.muros.length) a.ano.vigilia = null;
      mudou = true;
    }
    // chegou o pôr do sol com muro em pé: Vigília, uma por noite
    if (a.ano.sol && a.ano.muros.length && !a.preparo.length) {
      const sol = ultimoSol(agora, a.ano.sol, a.ano.fuso ?? fuso);   // o relógio da casa é o de quem marcou a hora
      // uma Vigília por noite: mudar a hora do pôr do sol na mesma noite não conta outra
      if (a.ano.muros.some((m) => m.em < sol) && sol - (a.ano.vigilia?.noite ?? -Infinity) >= DIA / 2) { a.ano.vigilia = { noite: sol, volta: null }; a.ano.noites += 1; mudou = true; }
    }
  }
  contarAosDois(a, ctx);
  return mudou;
}
function fecharFerida(a, agora) {
  const levantou = a.pergunta.r.map((r, l) => ({ id: r, de: l })).filter((m) => m.id !== "nenhum");
  for (const m of levantou) if (!a.ano.muros.some((x) => x.id === m.id && x.de === m.de)) a.ano.muros.push({ ...m, em: agora, fiz: false, faltou: false });
  if (!levantou.length) plantar(a, "ESCUTA");
  a.pergunta = null;
}
function cairMuro(a, i) {
  const [m] = a.ano.muros.splice(i, 1);
  a.ano.parede.push(m.id);
  if (!a.ano.muros.length) a.ano.vigilia = null;
}

// ----------------------------------------------------------- pedidos --------
const livre = (a) => !a.aberto && !a.pergunta && !a.preparo.length && !muroEmPe(a);
export const paraRefazer = (a, naipe) => a.etapas.flat().filter((id) => naipeDe(id) === naipe && a.cartoes[id].s === "contado").sort((x, y) => (a.cartoes[x].vezes ?? 0) - (a.cartoes[y].vezes ?? 0))[0] ?? null;
// cartão secreto só abre se os dois tocarem; o toque de um não aparece para o outro
function osDoisQuerem(a, lado, id) {
  if (!secreto(a.t, id)) return true;
  const q = a.quer[id] ?? [false, false];
  q[lado] = true;
  a.quer[id] = q;
  if (!q[1 - lado]) return false;
  delete a.quer[id];
  return true;
}
const PEDIDOS = {
  // antes do primeiro cartão
  preparo(a, lado, p, { agora, fuso }) {
    const etapa = a.preparo[0];
    if (p.etapa !== etapa) return false;
    if (etapa === "retorno") { a.retorno.shift(); if (a.retorno.length) return true; }
    if (etapa === "muros") {   // cada um escolhe o seu, nunca o do outro
      if (!MUROS.includes(p.muro) || a.ano.muros.some((m) => m.de === lado)) return false;
      a.ano.muros.push({ id: p.muro, de: lado, em: agora, fiz: false, faltou: false });
      if (a.ano.muros.length < 2) return true;
      a.ano.muros.forEach((m) => { m.em = agora; });
    }
    if (etapa === "sol") { if (!HORA.test(p.hora ?? "")) return false; a.ano.sol = p.hora; a.ano.fuso = fuso; }
    if (etapa === "memorias") { if (!Number.isInteger(p.quantas) || p.quantas < 0 || p.quantas > MEMORIAS) return false; a.ano.memorias = p.quantas; }
    if (etapa === "cadeira") a.ano.cadeira = p.comNome === true;
    a.preparo.shift();
    return true;
  },
  sol(a, lado, p, { fuso }) {
    if (a.t !== 2 || !HORA.test(p.hora ?? "")) return false;
    a.ano.sol = p.hora;
    a.ano.fuso = fuso;
    return true;
  },
  abrir(a) {
    if (trava(a)) return false;
    const id = proximo(a);
    const e = etapaDe(a, id);
    a.filas[e].shift();
    abrirCartao(a, id);
    return true;
  },
  "abrir-altar"(a) {
    if (!altarAberto(a) || a.altar >= 4 || faltaEncher(a) || !["", "so-altar"].includes(trava(a))) return false;
    abrirCartao(a, `ALTAR-${dois(a.altar + 1)}`);
    return true;
  },
  fez(a, lado, p, ctx) {
    if (!a.aberto || !ehNaipe(a.aberto) || secreto(a.t, a.aberto) || a.voto.v[lado] === "fez") return false;
    a.voto.v[lado] = "fez";
    a.voto.em[lado] = ctx.agora;
    if (a.voto.v[1 - lado] === "fez") fecharFase(a, ctx);
    return true;
  },
  // uma vez por pessoa em cada fase
  falta(a, lado) {
    if (!a.aberto || !ehNaipe(a.aberto) || secreto(a.t, a.aberto) || a.voto.v[lado] !== null || a.voto.faltou[lado]) return false;
    a.voto.v[lado] = "falta";
    a.voto.faltou[lado] = true;
    return true;
  },
  // quem ouviu "ainda falta" fez de novo, do jeito que consegue: a fase fecha
  "de-novo"(a, lado, p, ctx) {
    if (!a.aberto || a.voto?.v[1 - lado] !== "falta") return false;
    a.voto.v[1 - lado] = "fez";
    a.voto.em[1 - lado] = ctx.agora;
    if (a.voto.v[lado] === "fez") fecharFase(a, ctx);
    return true;
  },
  // voto secreto: nada aparece enquanto os dois não tocarem
  segredo(a, lado, p, ctx) {
    if (!a.aberto || !secreto(a.t, a.aberto) || typeof p.fizemos !== "boolean" || a.voto.v[lado] !== null) return false;
    a.voto.v[lado] = p.fizemos ? "fez" : "hoje-nao";
    if (a.voto.v[1 - lado] === null) return true;
    if (a.voto.v.every((v) => v === "fez")) fecharFase(a, ctx);
    else guardarOuLevar(a, ctx, "outro-dia");
    return true;
  },
  passo(a, lado, p, ctx) {
    if (!a.aberto || naipeDe(a.aberto) === "ALTAR" || secreto(a.t, a.aberto)) return false;
    guardarOuLevar(a, ctx);
    return true;
  },
  // Espelho: quem está na vez dá o palpite, e o outro diz se acertou. Na volta ("conte para mim") só existe "Ouviu".
  espelho(a, lado, p, ctx) {
    const c = a.aberto && a.cartoes[a.aberto];
    if (!c || naipeDe(a.aberto) !== "ESPELHO" || lado !== 1 - c.de) return false;
    if (c.leve ? p.ouviu === true : p.certo === true) { contar(a, ctx); return true; }
    if (c.leve || !NAIPES_DO_ANO[a.t].includes(p.naipe)) return false;
    ctx.plantarEm = p.naipe;
    contar(a, ctx);
    if (a.t === 2) a.pergunta = { tipo: "muro-espelho", de: c.de, em: ctx.agora };
    return true;
  },
  // Altar: os dois juntos, sem passo
  altar(a, lado, p, ctx) {
    if (!a.aberto || naipeDe(a.aberto) !== "ALTAR") return false;
    if (a.voto.v[lado]) return false;
    const n = a.altar + 1;
    if (n === 4) {
      if (a.t === 3 && !a.ano.vigilia) return false;                       // o Pacto da Vigília só vale com dia e hora
      if (a.t === 6 && a.ano.bilhetes.length < BILHETES) return false;     // a cadeira pede três
      a.pacto.sim[lado] = true;
      if (DATA.test(p.data ?? "")) a.pacto.data = p.data;
    }
    a.voto.v[lado] = "fez";
    if (!a.voto.v.every(Boolean)) return true;
    a.altar = n;
    contar(a, ctx);
    if (a.t === 3 && n === 1 && a.ano.abertos.length) a.pergunta = { tipo: "intercessao" };
    if (a.t === 4 && n === 3) a.pergunta = { tipo: "convite", ficha: null, sim: [false, false] };
    passouDeAno(a, ctx.agora);
    return true;
  },
  // guardado: qualquer um reabre na versão leve. O secreto pede o toque dos dois, e nada aparece antes.
  reabrir(a, lado, p) {
    const c = typeof p.id === "string" && Object.hasOwn(a.cartoes, p.id) ? a.cartoes[p.id] : null;
    if (!c || c.s !== "guardado" || !livre(a) || a.quer[p.id]?.[lado]) return false;
    if (osDoisQuerem(a, lado, p.id)) abrirCartao(a, p.id);
    return true;
  },
  // temporada passada não fecha, e quem espera o Pacto também pode refazer: os cartões cumpridos se refazem, do mais antigo para o mais novo, sem mexer na conta
  refazer(a, lado, p) {
    const id = (a.passou || faltaEncher(a)) && livre(a) && NAIPES_DO_ANO[a.t].includes(p.naipe) ? paraRefazer(a, p.naipe) : null;
    if (!id || a.quer[id]?.[lado]) return false;
    if (!osDoisQuerem(a, lado, id)) return true;
    Object.assign(a.cartoes[id], { f: 0, leve: false, refaz: true });
    abrirCartao(a, id);
    return true;
  },
  // cada um fecha só o aviso que está na tela dele
  "vi-recado"(a, lado, p) {
    const r = a.recados[lado][0];
    if (!r || (p.id !== undefined && p.id !== r.id)) return false;
    a.recados[lado].shift();
    return true;
  },

  // ---- T2: muros
  ferida(a, lado, p, { agora }) {
    if (a.pergunta?.tipo !== "ferida" || a.pergunta.r[lado] !== null || (p.muro !== "nenhum" && !MUROS.includes(p.muro))) return false;
    a.pergunta.r[lado] = p.muro;
    if (a.pergunta.r.every((r) => r !== null)) fecharFerida(a, agora);
    return true;
  },
  "muro-espelho"(a, lado, p, { agora }) {
    if (a.pergunta?.tipo !== "muro-espelho" || a.pergunta.de !== lado || (p.muro !== "nenhum" && !MUROS.includes(p.muro))) return false;
    if (p.muro !== "nenhum" && !a.ano.muros.some((m) => m.id === p.muro && m.de === lado)) a.ano.muros.push({ id: p.muro, de: lado, em: agora, fiz: false, faltou: false });
    a.pergunta = null;
    return true;
  },
  "muro-fiz"(a, lado, p) {
    const m = a.t === 2 && !a.preparo.length && item(a.ano.muros, p.i);
    if (!m || m.de !== lado || m.fiz) return false;
    m.fiz = true;
    if (m.faltou) cairMuro(a, p.i);   // já ouviu "ainda falta" uma vez: fez de novo, cai
    return true;
  },
  "muro-fez"(a, lado, p) {
    const m = a.t === 2 && item(a.ano.muros, p.i);
    if (!m || m.de === lado || !m.fiz) return false;
    if (p.fez) cairMuro(a, p.i);
    else if (m.faltou) return false;
    else { m.faltou = true; m.fiz = false; }
    return true;
  },
  "vigilia-volta"(a, lado, p, { agora }) {
    if (a.t !== 2 || !a.ano.vigilia || !Number.isFinite(p.volta) || p.volta <= agora || p.volta > agora + DIA) return false;
    a.ano.vigilia.volta = p.volta;
    return true;
  },

  // ---- T3: a rodada da oração e as datas
  orar(a, lado, p) {
    const q = a.pergunta;
    if (q?.tipo !== "oracao" || q.orou[lado] !== null || typeof p.oramos !== "boolean") return false;
    q.orou[lado] = p.oramos;
    return true;
  },
  // cada um fala só de si: "meu", "juntos" ou "nenhum"
  assumir(a, lado, p, ctx) {
    const q = a.pergunta;
    if (q?.tipo !== "oracao" || q.orou.includes(null) || q.id || q.escolha[lado] || !["meu", "juntos", "nenhum"].includes(p.como)) return false;
    if (p.como !== "nenhum" && !a.ano.abertos.includes(p.id)) return false;
    q.escolha[lado] = { como: p.como, id: p.como === "nenhum" ? null : p.id };
    if (p.como === "meu") { q.id = p.id; q.dono = lado; return true; }
    if (q.escolha.includes(null)) return true;
    const [x, y] = q.escolha;
    if (x.como === "juntos" && y.como === "juntos" && x.id === y.id) { q.id = x.id; q.dono = 2; }
    // os dois assumiram juntos, mas cada um apontou um Ladrão: o jogo conta e pergunta de novo
    else if (x.como === "juntos" && y.como === "juntos") { q.escolha = [null, null]; diz(ctx, { tipo: "oracao-diferentes" }); }
    else { a.pergunta = null; diz(ctx, { tipo: "oracao-depois" }); }   // ninguém assumiu: os três ficam, e a oração volta no próximo Ladrão
    return true;
  },
  "marcar-data"(a, lado, p) {
    const q = a.pergunta;
    if (!q || !dataValida(p.data, p.hora)) return false;
    if (q.tipo === "oracao") {
      if (!q.id || (q.dono !== 2 && q.dono !== lado)) return false;   // ninguém marca data para o outro cumprir
      a.ano.abertos.splice(a.ano.abertos.indexOf(q.id), 1);
      a.ano.datas.push({ id: q.id, dono: q.dono, data: p.data, hora: p.hora, r: [null, null], fechou: false });
      a.pergunta = null;
      return true;
    }
    if (q.tipo !== "intercessao" || !a.ano.abertos.includes(p.id)) return false;
    a.ano.abertos.splice(a.ano.abertos.indexOf(p.id), 1);
    a.ano.datas.push({ id: p.id, dono: p.meu ? lado : 2, data: p.data, hora: p.hora, r: [null, null], fechou: false });
    if (!a.ano.abertos.length) a.pergunta = null;
    return true;
  },
  // "Fechou?" aos dois. "Ainda não" pede data nova, e não trava nada.
  fechou(a, lado, p) {
    const d = a.t === 3 && item(a.ano.datas, p.i);
    if (!d || d.fechou) return false;
    if (p.sim) { d.r[lado] = true; d.fechou = d.r.every(Boolean); return true; }
    if (!dataValida(p.data, p.hora)) return false;
    Object.assign(d, { data: p.data, hora: p.hora, r: [null, null] });
    return true;
  },
  "vigilia-semana"(a, lado, p) {
    if (a.t !== 3 || !Number.isInteger(p.dia) || p.dia < 0 || p.dia > 6 || !HORA.test(p.hora ?? "")) return false;
    a.ano.vigilia = { dia: p.dia, hora: p.hora };
    return true;
  },

  // ---- T4: a Mesa
  pagar(a, lado, p, ctx) {
    if (a.pergunta?.tipo !== "pagar") return false;
    const { naipe } = a.pergunta;
    if (p.sim) { a.ano.mao[CUSTO[naipe]] = false; plantar(a, naipe); diz(ctx, { tipo: "contou", naipe }); }
    a.pergunta = null;
    return true;
  },
  "por-na-mesa"(a, lado, p) {
    if (a.t !== 4 || a.pergunta?.tipo === "pagar" && p.ficha === CUSTO[a.pergunta.naipe] && !p.mesmoAssim) return false;
    const l = item(a.ano.mesa, p.lugar);
    const k = l ? LUGARES[p.lugar].findIndex((f, i) => f === p.ficha && !l.postos[i]) : -1;
    if (k < 0 || !a.ano.mao[p.ficha]) return false;
    a.ano.mao[p.ficha] = false;
    l.postos[k] = true;
    if (a.pergunta?.tipo === "pagar" && p.ficha === CUSTO[a.pergunta.naipe]) a.pergunta = null;   // a ficha foi para a Mesa: a carta vale, mas não planta
    return true;
  },
  nomeado(a, lado, p) {   // o nome mesmo fica nos aparelhos
    const l = a.t === 4 && item(a.ano.mesa, p.lugar);
    if (!l || !l.postos.every(Boolean)) return false;
    l.nome = p.tem === true;
    return true;
  },
  "dar-lugar"(a, lado, p) {
    if (a.pergunta?.tipo !== "convite" || ![1, 2, 3, 4].includes(p.lugar) || deFora(a).length) return false;
    a.ano.mesa[p.lugar].postos = [true, true, true];
    return true;
  },
  // um propõe o convidado, com dia e hora; vale com o sim dos dois
  convite(a, lado, p) {
    const q = a.pergunta;
    if (q?.tipo !== "convite") return false;
    if (p.aceito) {
      if (!q.ficha || q.sim[lado]) return false;
      q.sim[lado] = true;
    } else {
      if (!deFora(a).includes(p.lugar) || !dataValida(p.data, p.hora)) return false;
      q.ficha = { lugar: p.lugar, data: p.data, hora: p.hora };
      q.sim = [lado === 0, lado === 1];
    }
    if (q.sim.every(Boolean)) { a.ano.convite = { ...q.ficha, r: [null, null], aconteceu: false }; a.pergunta = null; }
    return true;
  },
  aconteceu(a, lado, p) {
    const c = a.t === 4 && a.ano.convite;
    if (!c || c.aconteceu) return false;
    if (p.sim) { c.r[lado] = true; c.aconteceu = c.r.every(Boolean); return true; }
    if (!dataValida(p.data, p.hora)) return false;
    Object.assign(c, { data: p.data, hora: p.hora, r: [null, null] });
    return true;
  },

  // ---- T6: a Terceira Cadeira. O texto fica nos aparelhos; aqui só quem escreveu.
  bilhete(a, lado) {
    if (a.t !== 6 || a.ano.entregue || a.ano.bilhetes.length >= 60) return false;
    a.ano.bilhetes.push({ n: a.ano.seguinte, de: lado });
    a.ano.seguinte += 1;
    a.ano.releu = [false, false];
    return true;
  },
  "tirar-bilhete"(a, lado, p) {   // qualquer um tira, sem explicar
    const i = a.t === 6 ? a.ano.bilhetes.findIndex((b) => b.n === p.n) : -1;
    if (i < 0) return false;
    a.ano.bilhetes.splice(i, 1);
    return true;
  },
  releu(a, lado) {
    if (a.t !== 6 || !a.passou || a.ano.releu[lado]) return false;
    a.ano.releu[lado] = true;
    return true;
  },
  entregue(a) {
    if (a.t !== 6 || !a.ano.releu.every(Boolean) || a.ano.entregue) return false;
    a.ano.entregue = true;
    return true;
  },

  // ---- envelope: os dois querem; depois, cada carta com voto secreto, sem prazo e sem contar
  "envelope-sim"(a, lado, p, { agora }) {
    const e = lacre(a, p.qual);
    if (e.aberto || travaDoEnvelope(a, agora, p.qual) || e.sim[lado]) return false;
    e.sim[lado] = true;
    e.em[lado] = agora;
    if (e.sim.every(Boolean)) e.aberto = true;
    return true;
  },
  // cada um tira só o próprio sim, e a resposta é a mesma quer o outro tenha dito sim ou não
  "envelope-adiar"(a, lado, p) {
    const e = lacre(a, p.qual);
    if (e.aberto || !e.sim[lado]) return false;
    e.sim[lado] = false;
    return true;
  },
  "envelope-voto"(a, lado, p, ctx) {
    const e = lacre(a, p.qual);
    if (!e.aberto || travaDoEnvelope(a, ctx.agora, p.qual) || !Number.isInteger(p.carta) || p.carta < 1 || p.carta > 10 || typeof p.fizemos !== "boolean" || e.feitos[p.carta]) return false;
    const v = e.voto[p.carta] ?? [null, null];
    if (v[lado] !== null) return false;
    v[lado] = p.fizemos;
    e.voto[p.carta] = v;
    if (v.includes(null)) return true;
    delete e.voto[p.carta];
    if (v.every(Boolean)) e.feitos[p.carta] = true;
    else diz(ctx, { tipo: "envelope-outro-dia" });
    return true;
  },
};

// Da jornada inteira, e não de uma temporada
const GERAIS = {
  "temporada-seguinte"(J, lado, p, { agora, rng, lancadas = 6 }) {
    const a = J.anos[J.t];
    if (!a.passou || canteirosQueFaltam(a.t, a.fichas).length || J.t >= Math.min(6, lancadas) || J.anos[J.t + 1]) return false;
    J.t += 1;
    J.anos[J.t] = novaTemporada(J.t, { agora, rng, anteriores: Object.keys(J.anos).map(Number).filter((x) => J.anos[x].passou) });
    return true;
  },
  // desfazer: qualquer um, sem pedir e sem explicar. Só quem parou pode retomar.
  pausar(J, lado, p, { agora }) { if (J.pausa) return false; J.pausa = lado + 1; J.pausouEm = agora; return true; },
  // o tempo parado não conta: todo prazo em aberto anda para a frente o quanto durou a pausa
  retomar(J, lado, p, { agora }) {
    if (J.pausa !== lado + 1) return false;
    const parado = Math.max(0, agora - J.pausouEm);
    for (const a of Object.values(J.anos)) {
      if (a.voto) a.voto.em = a.voto.em.map((x) => (x ? x + parado : 0));
      if (a.pergunta?.em) a.pergunta.em += parado;
      for (const w of a.ano.muros ?? []) w.em += parado;
      // pausa longa: a volta marcada antes já não quer dizer nada. A noite fica anotada, para a mesma Vigília não contar duas vezes
      if (a.t === 2 && a.ano.vigilia && parado >= DIA / 2) a.ano.vigilia.volta = null;
      if (a.ano.tempestade3) a.ano.tempestade3 += parado;
    }
    J.pausa = false;
    J.pausouEm = 0;
    return true;
  },
};

// Devolve uma jornada nova, ou a mesma se o pedido não vale. `rev` sobe a cada mudança: o celular manda a que viu.
// Um pedido só leva texto curto, número e sim ou não. O que vier diferente é de aparelho adulterado, e não entra.
const simples = (x) => x === undefined || typeof x === "boolean" || Number.isFinite(x) || (typeof x === "string" && x.length <= 200);
export function agir(J, lado, pedido, { agora = Date.now(), rng = Math.random, fuso = 180, lancadas = 6 } = {}) {
  if (![0, 1].includes(lado) || !pedido || typeof pedido.a !== "string" || !Object.values(pedido).every(simples) || (J.pausa && pedido.a !== "retomar")) return J;
  const n = copia(J);
  const t = pedido.t ?? n.t;
  if (!Object.hasOwn(n.anos, t)) return J;
  const a = n.anos[t];
  const andou = !J.pausa && relogio(a, { agora, rng, fuso });   // em pausa, o relógio espera a retomada
  const ctx = { agora, rng, lancadas, fuso };
  const geral = Object.hasOwn(GERAIS, pedido.a) && GERAIS[pedido.a](n, lado, pedido, ctx);
  const local = !geral && Object.hasOwn(PEDIDOS, pedido.a) && PEDIDOS[pedido.a](a, lado, pedido, ctx);
  if (!geral && !local && !andou) return J;
  if (local && pedido.a !== "vi-recado") a.notas[lado] = null;   // tocou em outra coisa: a linha de aviso já foi lida
  contarAosDois(a, ctx);
  n.rev += 1;
  return n;
}
export function passarOTempo(J, { agora = Date.now(), rng = Math.random, fuso = 180 } = {}) {
  if (J.pausa) return J;
  const n = copia(J);
  if (!Object.values(n.anos).map((a) => relogio(a, { agora, rng, fuso })).some(Boolean)) return J;
  n.rev += 1;
  return n;
}

// Celular novo de um lado: o que essa pessoa respondeu em segredo e ainda não valeu some, para não aparecer no aparelho que entra.
export function esquecerSegredos(J, lado) {
  const n = copia(J);
  for (const a of Object.values(n.anos)) {
    if (a.aberto && secreto(a.t, a.aberto)) { a.voto.v[lado] = null; a.voto.em[lado] = 0; }
    for (const e of [a.envelope, a.jardim]) {
      if (!e.aberto) { e.sim[lado] = false; e.em[lado] = 0; }
      for (const [k, v] of Object.entries(e.voto)) { v[lado] = null; if (v[1 - lado] === null) delete e.voto[k]; }
    }
    for (const [k, q] of Object.entries(a.quer)) { q[lado] = false; if (!q[1 - lado]) delete a.quer[k]; }
    const q = a.pergunta;
    if (q?.tipo === "ferida") q.r[lado] = null;
    if (q?.tipo === "oracao" && !q.id) { q.orou[lado] = null; q.escolha[lado] = null; }
  }
  return n;
}

// O que cada um pode ver. O voto secreto do outro, o "sim" do envelope e a vontade de reabrir nunca aparecem antes dos dois.
export function vista(J, lado) {
  const v = copia(J);
  const outro = 1 - lado;
  v.podeRetomar = J.pausa === lado + 1;
  v.pausa = Boolean(J.pausa);
  delete v.pausouEm;
  for (const a of Object.values(v.anos)) {
    delete a.filas;                                     // a fila é surpresa
    a.recado = a.recados[lado][0] ?? null;
    a.nota = a.notas[lado];
    for (const k of ["recados", "notas", "falas"]) delete a[k];
    if (a.t === 3) a.ano.baralho = a.ano.baralho.length;
    if (a.aberto && secreto(a.t, a.aberto)) a.voto.v[outro] = null;
    for (const e of [a.envelope, a.jardim]) {
      delete e.em;
      e.sim[outro] = e.aberto;
      for (const k of Object.keys(e.voto)) { e.voto[k][outro] = null; if (e.voto[k][lado] === null) delete e.voto[k]; }
    }
    for (const k of Object.keys(a.quer)) { a.quer[k][outro] = false; if (!a.quer[k][lado]) delete a.quer[k]; }
    if (a.pergunta?.tipo === "ferida") a.pergunta.r[outro] = null;
    if (a.pergunta?.tipo === "oracao") {   // "Passo" na oração não se conta ao outro: só que já tocou
      if (a.pergunta.orou[outro] !== null) a.pergunta.orou[outro] = true;
      if (!a.pergunta.id) a.pergunta.escolha[outro] = null;
    }
    a.trava = trava(J.anos[a.t]);
    a.altarAberto = altarAberto(J.anos[a.t]);
    a.faltaNaFila = J.anos[a.t].filas.slice(0, Math.min(a.portas, 4) + 1).flat().length;
  }
  return v;
}

// O que a pessoa estava vendo quando tocou. Igual para os dois lados e sem nada secreto: o servidor compara e recusa toque atrasado.
export function contexto(J, t = J.t) {
  const a = J.anos[t];
  if (!a) return "";
  return [J.t, a.t, Boolean(J.pausa), a.preparo[0] ?? "", a.retorno.length, a.aberto ?? "", a.aberto ? `${a.cartoes[a.aberto].f}${a.cartoes[a.aberto].leve}` : "", a.pergunta?.tipo ?? "", a.pergunta?.id ?? "",
    a.altar, a.portas, a.ano.muros?.map((m) => `${m.id}${m.de}`).join() ?? "", Boolean(a.passou)].join("|");
}

// Para abrir qualquer temporada sem jogar os 50 cartões (só no modo de revisão).
export function adiantar(J, quantos, { agora = Date.now(), rng = Math.random } = {}) {
  let n = J;
  const faz = (lado, p) => { const x = agir(n, lado, p, { agora, rng }); const foi = x !== n; n = x; return foi; };
  const alvo = n.anos[n.t].contados + quantos;
  for (let k = 0; k < 4000 && n.anos[n.t].contados < alvo && !n.anos[n.t].passou; k += 1) if (!passoSozinho(n, faz, rng)) break;
  if (n === J) return J;
  n = copia(n);
  for (const a of Object.values(n.anos)) a.recados = a.recados.map((l) => l.slice(-1));   // na revisão, só o último aviso
  return n;
}
// Um casal inventado que responde tudo: usado na revisão e nos testes.
export function passoSozinho(J, faz, rng = Math.random) {
  const a = J.anos[J.t];
  const data = { data: "2027-12-01", hora: "20:00" };
  if (a.preparo.length) {
    const e = a.preparo[0];
    if (e === "muros") return faz(a.ano.muros.some((m) => m.de === 0) ? 1 : 0, { a: "preparo", etapa: e, muro: a.ano.muros.length ? "PLACAR" : "SILENCIO" });
    return faz(0, { a: "preparo", etapa: e, hora: "22:00", quantas: 4, comNome: false });
  }
  const q = a.pergunta;
  if (q?.tipo === "ferida") return faz(q.r[0] === null ? 0 : 1, { a: "ferida", muro: rng() < .5 ? "nenhum" : "IRONIA" });
  if (q?.tipo === "muro-espelho") return faz(q.de, { a: "muro-espelho", muro: "ORGULHO" });
  if (q?.tipo === "pagar") return faz(0, { a: "pagar", sim: true });
  if (q?.tipo === "oracao") {
    if (q.orou.includes(null)) return faz(q.orou.indexOf(null), { a: "orar", oramos: true });
    if (!q.id) return faz(0, { a: "assumir", como: "meu", id: a.ano.abertos[0] });
    return faz(q.dono === 2 ? 0 : q.dono, { a: "marcar-data", ...data });
  }
  if (q?.tipo === "intercessao") return faz(0, { a: "marcar-data", id: a.ano.abertos[0], ...data });
  if (q?.tipo === "convite") {
    if (!deFora(a).length) return faz(0, { a: "dar-lugar", lugar: 1 });
    return q.ficha ? faz(1, { a: "convite", aceito: true }) : faz(0, { a: "convite", lugar: deFora(a)[0], ...data });
  }
  if (a.t === 2 && a.ano.muros.length) { const m = a.ano.muros[0]; return m.fiz ? faz(1 - m.de, { a: "muro-fez", i: 0, fez: true }) : faz(m.de, { a: "muro-fiz", i: 0 }); }
  if (a.t === 4) for (const ficha of ["T", "D", "E"]) for (let l = 0; l < 5; l += 1) if (a.ano.mao[ficha] && !a.aberto && faz(0, { a: "por-na-mesa", lugar: l, ficha })) return true;
  if (!a.aberto) {
    if (faz(0, { a: "abrir" }) || faz(0, { a: "abrir-altar" })) return true;
    if (faltaEncher(a)) { const n = canteirosQueFaltam(a.t, a.fichas).find((x) => paraRefazer(a, x)) ?? NAIPES_DO_ANO[a.t].find((x) => paraRefazer(a, x)); return faz(0, { a: "refazer", naipe: n }) || faz(1, { a: "refazer", naipe: n }); }
    const g = guardadosDaPorta(a)[0] ?? guardados(a)[0];
    return g ? faz(0, { a: "reabrir", id: g }) : false;
  }
  const n = naipeDe(a.aberto);
  const falta = a.voto.v[0] ? 1 : 0;
  if (n === "ESPELHO") { const c = a.cartoes[a.aberto]; return faz(1 - c.de, c.leve ? { a: "espelho", ouviu: true } : rng() < .5 ? { a: "espelho", certo: true } : { a: "espelho", naipe: NAIPES_DO_ANO[a.t].find((x) => a.t !== 3 || ladraoDe(a, x) < 0) ?? NAIPES_DO_ANO[a.t][0] }); }
  if (n === "ALTAR") {
    if (a.altar === 3 && a.t === 3 && !a.ano.vigilia) return faz(0, { a: "vigilia-semana", dia: 4, hora: "21:00" });
    if (a.altar === 3 && a.t === 6 && a.ano.bilhetes.length < BILHETES) return faz(a.ano.bilhetes.length % 2, { a: "bilhete" });
    return faz(falta, { a: "altar", data: "2027-12-01" });
  }
  return faz(falta, secreto(a.t, a.aberto) ? { a: "segredo", fizemos: true } : { a: "fez" });
}

// ---------------------------------------------------------------- guardar ---
// Lê uma jornada gravada. Qualquer coisa fora do formato vira null: melhor recomeçar do que travar a tela.
function mesmaForma(x, modelo) {
  if (modelo === null) return true;
  if (Array.isArray(modelo)) return Array.isArray(x);
  if (typeof modelo !== "object") return typeof x === typeof modelo;
  return Boolean(x) && typeof x === "object" && !Array.isArray(x) && Object.keys(modelo).every((k) => Object.hasOwn(x, k) && mesmaForma(x[k], modelo[k]));
}
const entre = (x, de, ate) => Number.isInteger(x) && x >= de && x <= ate;
const par = (x) => Array.isArray(x) && x.length === 2;
function temporadaInteira(a, t) {
  const modelo = novaTemporada(t);
  if (!mesmaForma(a, modelo) || a.t !== t) return false;
  const ids = a.etapas.flat();
  if (a.etapas.length !== 5 || ids.length !== CARTOES || new Set(ids).size !== CARTOES || ids.some((id) => !Object.hasOwn(modelo.cartoes, id))) return false;
  if (a.filas.length !== 5 || a.filas.flat().some((id) => !Object.hasOwn(modelo.cartoes, id))) return false;
  if (!Object.values(a.cartoes).every((c) => entre(c.f, 0, 3) && ["fila", "aberto", "contado", "guardado"].includes(c.s))) return false;
  if (!entre(a.contados, 0, CARTOES) || !entre(a.portas, 0, 5) || !entre(a.altar, 0, 4) || !entre(a.casa, 1, 30) || !Object.values(a.fichas).every((x) => entre(x, 0, 99))) return false;
  if (!par(a.recados) || !a.recados.every(Array.isArray) || !par(a.notas) || !par(a.pacto.sim) || ![a.envelope, a.jardim].every((e) => par(e.sim) && par(e.em))) return false;
  if (a.aberto !== null && (!Object.hasOwn(modelo.cartoes, a.aberto) || !par(a.voto?.v) || !par(a.voto.faltou) || !par(a.voto.em))) return false;
  if (a.pergunta !== null && typeof a.pergunta?.tipo !== "string") return false;
  if (t === 4 && (a.ano.mesa.length !== LUGARES.length || !a.ano.mesa.every((l) => Array.isArray(l?.postos) && l.postos.length === 3))) return false;
  return t !== 6 || par(a.ano.releu);
}
export function restaurarJornada(texto) {
  let J;
  try { J = JSON.parse(texto); } catch { return null; }
  if (J?.v !== 1 || !TEMPORADAS.includes(J.t) || !J.anos?.[J.t] || !Number.isInteger(J.rev) || ![false, 1, 2].includes(J.pausa)) return null;
  // jornada gravada antes de o Jardim ter o seu lacre: ganha um, fechado, e nada se perde
  for (const a of Object.values(J.anos)) if (a && typeof a === "object" && a.jardim === undefined) a.jardim = novoEnvelope();
  return Object.entries(J.anos).every(([t, a]) => TEMPORADAS.includes(Number(t)) && temporadaInteira(a, Number(t))) ? J : null;
}
