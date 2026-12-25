// Datas na tela: sempre horário de Brasília. A API fala em UTC.
const FUSO = "America/Sao_Paulo";
const DIA_ISO = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
const DIA_LONGO = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const MES_CURTO = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "short" });
const HORA = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const meioDia = (data) => new Date(`${data}T12:00:00Z`);
export const hoje = () => DIA_ISO.format(new Date());
export const dataDe = (instante) => DIA_ISO.format(new Date(instante));
export function somaDias(data, n) {
  const d = meioDia(data);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const rotuloDia = (data) => DIA_LONGO.format(meioDia(data));
export const diaDoMes = (data) => String(Number(data.slice(8, 10)));
export const mesCurto = (data) => MES_CURTO.format(meioDia(data)).replace(".", "");
export function rotuloHora(instante) {
  const [h, m] = HORA.format(new Date(instante)).split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}
export const rotuloCompleto = (instante) => `${rotuloDia(dataDe(instante))}, às ${rotuloHora(instante)}`;
