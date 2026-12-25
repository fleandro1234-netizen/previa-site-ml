// Calendário no formato iCalendar (RFC 5545). Do casal só saem as iniciais.
import { msDe } from "./tempo.mjs";

const carimbo = (instante) => {
  msDe(instante);
  return instante.replace(/[-:]/g, "");
};

const escapa = (texto) => String(texto).replace(/[\\;,]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");

const octetos = (caractere) => {
  const c = caractere.codePointAt(0);
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

// Dobra em 75 octetos sem partir um caractere; o espaço da continuação conta.
function dobra(linha) {
  let saida = "";
  let usados = 0;
  for (const caractere of linha) {
    const n = octetos(caractere);
    if (usados + n > 75) {
      saida += "\r\n ";
      usados = 1;
    }
    saida += caractere;
    usados += n;
  }
  return saida;
}

function evento({ id, inicio, fim, iniciais }, agora) {
  if (!id) throw new TypeError("id é obrigatório");
  // Trava contra passar o nome inteiro por engano.
  if (!/^\p{L}\.( e \p{L}\.)?$/u.test(iniciais)) throw new TypeError("iniciais inválidas");
  return [
    "BEGIN:VEVENT",
    `UID:${escapa(id)}@agenda`,
    `DTSTAMP:${carimbo(agora)}`,
    `DTSTART:${carimbo(inicio)}`,
    `DTEND:${carimbo(fim)}`,
    `SUMMARY:Horário reservado (${iniciais})`,
    "END:VEVENT",
  ];
}

export function geraICS({ eventos, agora, nome_calendario }) {
  if (!Array.isArray(eventos) || !nome_calendario) throw new TypeError("eventos e nome_calendario são obrigatórios");
  msDe(agora);
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//agenda//nucleo//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapa(nome_calendario)}`,
    ...eventos.filter((e) => e.estado === undefined || e.estado === "confirmado").flatMap((e) => evento(e, agora)),
    "END:VCALENDAR",
  ];
  return linhas.map(dobra).join("\r\n") + "\r\n";
}
