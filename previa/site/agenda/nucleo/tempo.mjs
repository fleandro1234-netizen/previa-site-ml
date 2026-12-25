// Datas e horas. "data" e "hora" são sempre de São Paulo; "Instante" é ISO 8601 UTC sem milissegundos.

export const FUSO = "America/Sao_Paulo";

// Criar um Intl.DateTimeFormat é caro (o limite é de 10 ms por requisição): um de cada, reaproveitado.
const OPCOES_SP = {
  timeZone: FUSO, hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
};
const FORMATO_SP = new Intl.DateTimeFormat("en-US", OPCOES_SP);
const FORMATO_DIA = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

const MINUTO = 60_000;
const INSTANTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function instanteDeMs(ms) {
  return new Date(ms).toISOString().slice(0, 19) + "Z";
}

function msOuNulo(instante) {
  if (typeof instante !== "string" || !INSTANTE.test(instante)) return null;
  const ms = Date.parse(instante);
  // A volta ao texto recusa datas que o Date "conserta", como 30 de fevereiro.
  return Number.isNaN(ms) || instanteDeMs(ms) !== instante ? null : ms;
}

export function ehInstante(valor) {
  return msOuNulo(valor) !== null;
}

export function msDe(instante) {
  const ms = msOuNulo(instante);
  if (ms === null) throw new TypeError(`instante inválido: ${instante}`);
  return ms;
}

// Meia-noite UTC do dia, em ms; null se o texto não for uma data que existe.
function diaOuNulo(data) {
  const partes = typeof data === "string" && DATA.exec(data);
  if (!partes) return null;
  const ms = Date.UTC(partes[1], partes[2] - 1, partes[3]);
  return instanteDeMs(ms).startsWith(data) ? ms : null;
}

export function ehData(valor) {
  return diaOuNulo(valor) !== null;
}

function msDoDia(data) {
  const ms = diaOuNulo(data);
  if (ms === null) throw new TypeError(`data inválida: ${data}`);
  return ms;
}

export function ehHora(valor) {
  return typeof valor === "string" && HORA.test(valor);
}

export function minutosDe(hora) {
  if (!ehHora(hora)) throw new TypeError(`hora inválida: ${hora}`);
  return Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
}

export function horaDe(minutos) {
  const dois = (n) => String(n).padStart(2, "0");
  return `${dois(Math.floor(minutos / 60))}:${dois(minutos % 60)}`;
}

export function diaDaSemana(data) {
  return new Date(msDoDia(data)).getUTCDay();
}

// format() sai três vezes mais barato que formatToParts(). Em en-US a ordem é mês, dia, ano, hora.
function partesSP(ms) {
  const [mes, dia, ano, h, min, s] = FORMATO_SP.format(ms).match(/\d+/g);
  return { ano, mes, dia, h, min, s };
}

// Quanto o relógio de São Paulo está à frente do UTC naquele instante (negativo).
function desvio(ms) {
  const p = partesSP(ms);
  return Date.UTC(p.ano, p.mes - 1, p.dia, p.h, p.min, p.s) - ms;
}

export function paraSP(instante) {
  const p = partesSP(msDe(instante));
  const data = `${p.ano}-${p.mes}-${p.dia}`;
  return { data, hora: `${p.h}:${p.min}`, dia_semana: diaDaSemana(data) };
}

export function deSP(data, hora) {
  const local = msDoDia(data) + minutosDe(hora) * MINUTO;
  const primeiro = local - desvio(local);
  // Segunda passada: perto de uma mudança de horário de verão o desvio do palpite pode ser outro.
  return instanteDeMs(local - desvio(primeiro));
}

// Para montar muitos horários do mesmo dia consultando o fuso uma vez só. Vale porque o horário de
// verão em São Paulo sempre mudou à meia-noite: ao meio-dia se vê o desvio do dia inteiro.
export function relogioDoDia(data) {
  const meiaNoite = msDoDia(data);
  const desvioDoDia = msDe(deSP(data, "12:00")) - (meiaNoite + 720 * MINUTO);
  return (minutos) => meiaNoite + minutos * MINUTO + desvioDoDia;
}

export function somaMin(instante, minutos) {
  if (!Number.isFinite(minutos)) throw new TypeError("minutos deve ser um número");
  return instanteDeMs(msDe(instante) + minutos * MINUTO);
}

export function diaSeguinte(data, n = 1) {
  if (!Number.isInteger(n)) throw new TypeError("n deve ser inteiro");
  return instanteDeMs(msDoDia(data) + n * 1440 * MINUTO).slice(0, 10);
}

export function semanaDe(data) {
  const inicio = diaSeguinte(data, -((diaDaSemana(data) + 6) % 7));
  return { inicio, fim: diaSeguinte(inicio, 6) };
}

export function rotuloDia(data) {
  return FORMATO_DIA.format(msDoDia(data));
}

export function rotuloHora(hora) {
  minutosDe(hora);
  const minutos = hora.slice(3);
  return `${Number(hora.slice(0, 2))}h${minutos === "00" ? "" : minutos}`;
}

export function rotuloCompleto(instante) {
  const { data, hora } = paraSP(instante);
  return `${rotuloDia(data)}, às ${rotuloHora(hora)}`;
}
