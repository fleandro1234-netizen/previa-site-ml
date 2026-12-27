// Fecha com uma palavra o arquivo do que é só de um. A palavra nunca é guardada: sem ela, nem o jogo abre.
// A conta é a do próprio navegador (PBKDF2 com SHA-256 e AES-GCM), que só existe em endereço com cadeado (https) ou neste computador.
const VOLTAS = 600000;                       // quem tentar adivinhar paga esta demora em cada palavra
export const MENOR_PALAVRA = 8;
const para64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const de64 = (texto) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
export const podeFechar = () => Boolean(globalThis.crypto?.subtle);
// o teclado do celular põe maiúscula na primeira letra e espaço no fim: nada disso muda a palavra
export const arrumar = (palavra) => String(palavra).normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
async function chaveDe(palavra, sal, uso) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(arrumar(palavra)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: VOLTAS }, base, { name: "AES-GCM", length: 256 }, false, [uso]);
}
export async function fechar(dentro, palavra) {
  const sal = crypto.getRandomValues(new Uint8Array(16)), vetor = crypto.getRandomValues(new Uint8Array(12));
  const cifra = await crypto.subtle.encrypt({ name: "AES-GCM", iv: vetor }, await chaveDe(palavra, sal, "encrypt"), new TextEncoder().encode(JSON.stringify(dentro)));
  return { jogo: "tres-dobras", v: 2, lado: dentro.lado, sal: para64(sal), vetor: para64(vetor), cifra: para64(new Uint8Array(cifra)) };
}
// devolve o arquivo de dentro, como texto, ou null se a palavra não serve
export async function abrirCom(g, palavra) {
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: de64(g.vetor) }, await chaveDe(palavra, de64(g.sal), "decrypt"), de64(g.cifra))); } catch { return null; }
}
const EM_64 = /^[A-Za-z0-9+/]+={0,2}$/;
// Lê o lado de fora. Devolve null se não é um arquivo fechado, false se veio pela metade.
export function fechado(texto) {
  let g = null;
  try { g = JSON.parse(texto); } catch { return null; }
  if (g?.jogo !== "tres-dobras" || g.v !== 2) return null;
  return [0, 1].includes(g.lado) && ["sal", "vetor", "cifra"].every((k) => typeof g[k] === "string" && EM_64.test(g[k])) ? g : false;
}
