// Feriados nacionais. Lista fechada: Carnaval e Corpus Christi não são feriado nacional.
import { diaSeguinte, ehData } from "./tempo.mjs";

const FIXOS = [
  ["01-01", "Confraternização Universal"],
  ["04-21", "Tiradentes"],
  ["05-01", "Dia do Trabalho"],
  ["09-07", "Independência"],
  ["10-12", "Nossa Senhora Aparecida"],
  ["11-02", "Finados"],
  ["11-15", "Proclamação da República"],
  ["11-20", "Dia Nacional de Zumbi e da Consciência Negra"],
  ["12-25", "Natal"],
];

// Domingo de Páscoa no calendário gregoriano (algoritmo de Meeus).
function pascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${ano}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}

export function feriadosNacionais(ano) {
  if (!Number.isInteger(ano) || ano < 1900 || ano > 9999) throw new TypeError(`ano inválido: ${ano}`);
  const lista = FIXOS.map(([dia, nome]) => ({ data: `${ano}-${dia}`, nome }));
  lista.push({ data: diaSeguinte(pascoa(ano), -2), nome: "Sexta-feira Santa" });
  return lista.sort((x, y) => x.data.localeCompare(y.data));
}

export function ehFeriado(data) {
  if (!ehData(data)) throw new TypeError(`data inválida: ${data}`);
  return feriadosNacionais(Number(data.slice(0, 4))).find((f) => f.data === data)?.nome ?? null;
}
