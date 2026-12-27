// As falas gravadas do jogo. O nome de cada arquivo sai do próprio texto que está na carta:
// carta que muda de texto deixa de achar o áudio antigo, e o jogo volta a ler com a voz do aparelho.
import { paraQuem } from "./pecas.js";

// a pasta de cada voz: a que lê na vez dele e a que lê na vez dela
export const VOZES = ["ele", "ela"];
export const limpo = (t) => String(t).replace(/\s+/g, " ").trim();
// a frase como sai da boca de quem lê: "ele(a)" é sempre o outro
export const falaDe = (leitor, texto) => paraQuem(limpo(texto), leitor);

// 16 letras que mudam por inteiro quando o texto muda em uma vírgula
export function chaveDaFala(texto) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const letra of limpo(texto)) {
    const c = letra.codePointAt(0);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, "0") + (a >>> 0).toString(16).padStart(8, "0");
}
export const arquivoDaFala = (leitor, texto) => `voz/${VOZES[leitor]}/${chaveDaFala(falaDe(leitor, texto))}.mp3`;

// o aviso da vez, antes do dado: quem vai jogar é quem ouve a sua voz
export const AVISOS = [
  ["Agora é a vez dele. Rolem o dado.", "Chegou a vez dele. Rolem o dado."],
  ["Agora é a vez dela. Rolem o dado.", "Chegou a vez dela. Rolem o dado."],
];
// o que se lê de uma carta do Altar: o título e o texto, em uma fala só
export const comTitulo = (titulo, texto) => `${limpo(titulo)}. ${limpo(texto)}`;
