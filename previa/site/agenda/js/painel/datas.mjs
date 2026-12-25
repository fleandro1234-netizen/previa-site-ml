// Datas em horario de Sao Paulo, por extenso.
const FUSO = "America/Sao_Paulo";
const partes = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const porExtenso = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

export function emSP(instante) {
  const p = Object.fromEntries(partes.formatToParts(new Date(instante)).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
export const hoje = () => emSP(Date.now()).data;
export function maisDias(data, n) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const diaDaSemana = (data) => new Date(`${data}T12:00:00Z`).getUTCDay();
export const rotuloDia = (data) => porExtenso.format(new Date(`${data}T12:00:00Z`));
export const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export function rotuloHora(hora) {
  const [h, m] = hora.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}
export const horaDe = (instante) => rotuloHora(emSP(instante).hora);
export const rotuloCompleto = (instante) => `${rotuloDia(emSP(instante).data)}, às ${horaDe(instante)}`;

/* "Ferias" de dias inteiros ou um horario so */
export function rotuloPeriodo(inicio, fim) {
  const a = emSP(inicio);
  const b = emSP(new Date(Date.parse(fim) - 60000));
  const inteiro = a.hora === "00:00" && b.hora === "23:59";
  if (inteiro) return a.data === b.data ? maiuscula(rotuloDia(a.data)) : `De ${rotuloDia(a.data)} até ${rotuloDia(b.data)}`;
  if (a.data === b.data) return `${maiuscula(rotuloDia(a.data))}, das ${rotuloHora(a.hora)} às ${horaDe(fim)}`;
  return `De ${rotuloCompleto(inicio)} até ${rotuloCompleto(fim)}`;
}
