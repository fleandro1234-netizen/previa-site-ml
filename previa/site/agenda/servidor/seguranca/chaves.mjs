// Segredos derivados de CIFRA_CHAVE e utilidades de código opaco. Só crypto.subtle.
const texto = new TextEncoder();

export function base64url(bytes) {
  let bruto = "";
  for (const b of new Uint8Array(bytes)) bruto += String.fromCharCode(b);
  return btoa(bruto).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function deBase64url(t) {
  const b64 = t.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

export const aleatorio = (n = 32) => base64url(crypto.getRandomValues(new Uint8Array(n)));

export async function sha256(valor) {
  return hex(await crypto.subtle.digest("SHA-256", typeof valor === "string" ? texto.encode(valor) : valor));
}

// Comparação em tempo constante: compara os SHA-256, que têm sempre o mesmo tamanho.
export async function iguais(a, b) {
  const [x, y] = await Promise.all([sha256(String(a)), sha256(String(b))]);
  let diferenca = 0;
  for (let i = 0; i < x.length; i++) diferenca |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diferenca === 0;
}

// Sem CIFRA_CHAVE só em desenvolvimento e demonstração: uma chave ao acaso por armazém.
const provisorias = new WeakMap();

export function chaveMestra(ambiente) {
  const chave = ambiente.CIFRA_CHAVE;
  if (typeof chave === "string" && chave.length >= 32) return chave;
  if (ambiente.DEV !== "1") throw new Error("configuracao: CIFRA_CHAVE ausente ou curta");
  if (!provisorias.has(ambiente.armazem)) provisorias.set(ambiente.armazem, aleatorio());
  return provisorias.get(ambiente.armazem);
}

const hmacs = new Map();

export async function hmac(ambiente, rotulo, valor) {
  const mestra = chaveMestra(ambiente);
  if (!hmacs.has(mestra)) {
    hmacs.set(mestra, crypto.subtle.importKey("raw", texto.encode(mestra), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]));
  }
  return base64url(await crypto.subtle.sign("HMAC", await hmacs.get(mestra), texto.encode(`${rotulo}\n${valor}`)));
}

// Código de 256 bits que dá para montar de novo (para o link da mensagem) a partir de um número ao acaso guardado.
// O banco fica só com o SHA-256 do código; sem CIFRA_CHAVE o número guardado não serve para nada.
export async function criaCodigo(ambiente, rotulo) {
  const nonce = aleatorio(16);
  const codigo = await hmac(ambiente, rotulo, nonce);
  return { codigo, nonce, hash: await sha256(codigo) };
}

// null quando o que está gravado não bate (chave mestra trocada): melhor sem link que com link morto.
export async function remontaCodigo(ambiente, rotulo, nonce, hash) {
  if (!nonce || !hash) return null;
  const codigo = await hmac(ambiente, rotulo, nonce);
  return (await sha256(codigo)) === hash ? codigo : null;
}
