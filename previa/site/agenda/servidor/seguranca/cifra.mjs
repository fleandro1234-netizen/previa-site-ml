// Cifra da cópia diária: AES-256-GCM. Formato: "AGC1" (4 bytes) + iv (12) + texto cifrado com etiqueta.
import { chaveMestra } from "./chaves.mjs";

const MARCA = new TextEncoder().encode("AGC1");

async function chaveAes(ambiente) {
  const bytes = new TextEncoder().encode(`copia\n${chaveMestra(ambiente)}`);
  const resumo = await crypto.subtle.digest("SHA-256", bytes);
  return crypto.subtle.importKey("raw", resumo, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function cifra(ambiente, dados) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const fechado = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chaveAes(ambiente), dados);
  const saida = new Uint8Array(16 + fechado.byteLength);
  saida.set(MARCA, 0);
  saida.set(iv, 4);
  saida.set(new Uint8Array(fechado), 16);
  return saida;
}

export async function decifra(ambiente, bytes) {
  if (MARCA.some((b, i) => bytes[i] !== b)) throw new TypeError("não é uma cópia cifrada da agenda");
  const aberto = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(4, 16) }, await chaveAes(ambiente), bytes.slice(16));
  return new Uint8Array(aberto);
}
