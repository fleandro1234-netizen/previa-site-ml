// A jornada antiga vira páginas do jogo da mesa, para a dupla que muda de jogo não perder o que fez.
// Funções puras: recebem a jornada (ou a vista de um lado) e os textos do aparelho, e não gravam nada.
import * as m from "../motor.mjs";
import * as j from "../jornada.mjs";

const UMA_MEMORIA = "Uma memória de vocês";   // a mesma frase que a Caderneta usa quando o texto está no outro aparelho
const SO_NOSSA = "Fica só entre nós.";   // igual a js/caderneta.js, que puxa a tela e por isso não se importa aqui

export function daJornada(J, textos, { lado, tipo } = {}) {
  if (!["local", "servidor"].includes(tipo) || (tipo === "servidor" && ![0, 1].includes(lado))) return null;
  try {
    const boa = conferida(J);
    if (!boa) return null;
    const ctx = { textos: textos ?? {}, lado, local: tipo === "local" };
    const anosDela = Object.values(boa.anos);
    return {
      ano: boa.t,
      paginas: Object.fromEntries(anosDela.map((a) => [a.t, paginaDe(a, ctx)])),
      tracos: Object.fromEntries(anosDela.map((a) => [a.t, [0, 1].map((l) => traco(ctx, l, a.t))])),
    };
  } catch {
    return null;
  }
}

// A vista não traz o que é surpresa ou só do servidor. Completa com vazio e passa pela mesma conferência da jornada inteira.
function conferida(J) {
  if (!J || typeof J !== "object") return null;
  const n = structuredClone(J);
  for (const a of Object.values(n.anos ?? {})) {
    if (!a || a.filas) continue;
    Object.assign(a, { filas: [[], [], [], [], []], recados: [[], []], notas: [null, null], falas: 0 });
    for (const e of [a.envelope, a.jardim]) if (e) e.em = [0, 0];
    if (a.t === 3 && typeof a.ano?.baralho === "number") a.ano.baralho = [];
  }
  if (typeof n.pausa === "boolean") n.pausa = false;
  n.rev ??= 0;                                     // os dois servidores tiram o número da revisão antes de mandar
  return j.restaurarJornada(JSON.stringify(n));
}

// ---------------------------------------------------------------- textos ---
const escrito = ({ textos }, k) => (typeof textos[k] === "string" ? textos[k] : "");
// a mesma regra de js/escritos.js (chaveDe): em um aparelho só os dela vão em "outro/"; em dois, o que veio do outro
const chaveDe = ({ local, lado }, l, k) => ((local ? l === 1 : l !== lado) ? `outro/${k}` : k);
const traco = (ctx, l, t) => { const x = escrito(ctx, chaveDe(ctx, l, `assina:${t}`)); return x.length <= j.MAIOR_ASSINATURA && j.ASSINATURA.test(x) ? x : ""; };

// ---------------------------------------------------------------- página ---
function paginaDe(a, ctx) {
  const t = a.t;
  const p = m.novaPagina(t);
  for (const n of m.NAIPES_DO_ANO[t]) p.mapa[n] = a.fichas[n];
  p.saidas = { ...p.saidas, ...vistas(a) };
  p.envelopeAberto = a.envelope.aberto === true;
  p.jardimDoAno = t > 1 && a.jardim.aberto === true;
  p.pactoData = dataDoPacto(a);
  // em dois aparelhos, "o que mudou" nunca foi mostrado ao outro: fica só onde está
  if (ctx.local) p.mudou = escrito(ctx, `mudou:${t}`);
  p.linhas = linhasDe(a, ctx);
  p.registro = REGISTRO[t]?.(a, ctx) ?? p.registro;
  // o motor apara textos e datas: o que sai daqui é exatamente o que ele aceita de volta
  return m.restaurar(JSON.stringify({ versao: m.VERSAO, anos: { [t]: p } })).anos[t];
}

// Cartas que o casal já viu, na ordem das etapas, com a que está aberta por último: o motor não repete logo a última.
function vistas(a) {
  const ids = a.etapas.flat().filter((id) => { const c = a.cartoes[id]; return j.naipeDe(id) !== "ALTAR" && (c.s !== "fila" || c.leve || c.f > 0); });
  ids.sort((x, y) => Number(x === a.aberto) - Number(y === a.aberto));
  const montes = {};
  for (const id of ids) (montes[j.naipeDe(id)] ??= []).push(id);
  return montes;
}

function dataDoPacto(a) {
  if (!a.pacto.sim.every(Boolean)) return null;
  // sem a data anotada, vale o dia em que passou ou em que começou: assinado não volta a ficar em branco
  return a.pacto.data ?? new Date(a.passou || a.desde).toISOString().slice(0, 10);
}

// A jornada não guarda em que canteiro o Espelho plantou. O que sobra de fichas, além dos cartões do naipe, conta de onde foi.
// A conta só usa o que os dois aparelhos têm, para os dois darem o mesmo nome à mesma linha.
function naipesDoEspelho(a) {
  const contados = a.etapas.flat().filter((id) => a.cartoes[id].s === "contado");
  const naipes = m.NAIPES_DO_ANO[a.t];
  const sobra = Object.fromEntries(naipes.map((n) => [n, a.fichas[n] - contados.filter((id) => j.naipeDe(id) === n).length]));
  const maior = (conta) => naipes.reduce((x, y) => (conta[y] > conta[x] ? y : x));
  const onde = {};
  for (const id of a.etapas.flat().filter((x) => j.naipeDe(x) === "ESPELHO")) {
    const n = maior(sobra);
    onde[id] = sobra[n] > 0 ? n : maior(a.fichas);
    if (sobra[n] > 0) sobra[n] -= 1;
  }
  return onde;
}

// Uma linha de cada um por cartão. Quem escreveu foi quem ouviu, e a mesa anota em `de` quem respondeu: o outro.
function linhasDe(a, ctx) {
  const espelho = naipesDoEspelho(a);
  const linhas = [];
  for (const id of a.etapas.flat()) for (const autor of [0, 1]) {
    const texto = escrito(ctx, chaveDe(ctx, autor, `linha/${a.t}/${id}`));
    const ehEspelho = j.naipeDe(id) === "ESPELHO";
    const naipe = ehEspelho ? espelho[id] : j.naipeDe(id);
    if (!texto || !m.NAIPES_DO_ANO[a.t].includes(naipe)) continue;
    const nivel = ehEspelho ? 1 : a.cartoes[id].leve ? 2 : 3;
    // "Fica só entre nós" é, na mesa, a linha sem texto
    linhas.push({ carta: id, naipe, nivel, de: 1 - autor, texto: texto === SO_NOSSA ? "" : texto, data: null });
  }
  return linhas;
}

// --------------------------------------------------------------- registro ---
const REGISTRO = {
  2: (a) => {
    // a jornada guarda quantas Vigílias houve, não a hora de cada uma; só a de agora tem hora, e ela segura o envelope
    const { noites, vigilia, parede, entregues } = a.ano;
    const vigilias = Array.from({ length: noites }, (_, i) => ({ muros: [], volta: (i === noites - 1 && (vigilia?.volta ?? vigilia?.noite)) || a.desde }));
    return { parede, entregues, vigilias };
  },
  3: (a) => ({ datas: a.ano.datas, vigilia: a.ano.vigilia }),
  4: (a, ctx) => {
    const nome = (i) => escrito(ctx, `lugar-${i}:4`);
    const { mesa, convite } = a.ano;
    return { mesa: mesa.map((l, i) => ({ postos: l.postos, nome: nome(i) })), convite: convite && { ...convite, nome: nome(convite.lugar) } };
  },
  5: (a, ctx) => ({
    memorias: Array.from({ length: Math.min(a.ano.memorias, m.MEMORIAS) }, (_, i) => escrito(ctx, `memoria-${i}:5`) || UMA_MEMORIA),
    abrigo: Object.keys(a.cartoes).filter((id) => j.naipeDe(id) === "ESPELHO")
      .map((id) => ({ carta: id, de: 1 - a.cartoes[id].de, texto: escrito(ctx, `abrigo-${Number(id.slice(-2))}:5`) })),
    tempestade3: a.ano.tempestade3,
  }),
  6: (a, ctx) => ({
    cadeira: a.ano.cadeira === null ? null : escrito(ctx, "cadeira:6"),
    // em dois aparelhos, bilhete meu que não mostrei continua só meu: a página é vista pelos dois
    bilhetes: a.ano.bilhetes.filter((b) => ctx.local || b.de !== ctx.lado || escrito(ctx, `mostrei/bilhete-${b.n}:6`))
      .map((b) => ({ texto: escrito(ctx, `bilhete-${b.n}:6`), de: b.de })),
  }),
};

// ---------------------------------------------------------------- escolha ---
const medida = (p) => {
  const fichas = m.NAIPES_DO_ANO[p.t].map((n) => p.mapa[n]);
  return [Number(Boolean(p.pactoData)), fichas.length - m.canteirosQueFaltam(p.t, p.mapa).length, fichas.reduce((x, y) => x + y, 0), p.linhas.length, Number(Boolean(p.partida))];
};
// 0 ou 1: qual das duas páginas da mesma temporada está mais adiantada. Empate fica com a primeira.
export function maisAdiantada(a, b) {
  const [x, y] = [medida(a), medida(b)];
  const i = x.findIndex((v, k) => v !== y[k]);
  return i >= 0 && y[i] > x[i] ? 1 : 0;
}

const vazio = (x) => !x || (typeof x === "object" && Object.values(x).every(vazio));
// Há qualquer coisa que o casal perderia? A cadeira decidida conta mesmo em branco ("quem Deus mandar").
export function temProgresso(pagina) {
  if (!pagina) return false;
  const { t, partida, registro, ...resto } = pagina;
  return Boolean(partida) || typeof registro?.cadeira === "string" || !vazio(registro) || !vazio(resto);
}
