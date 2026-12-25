// Limite de tentativas pelo que foi DIGITADO (IP, telefone, código), nunca pela conta.
// No banco fica só o HMAC da chave: nem IP nem telefone são gravados (REQ-LGPD-14).
import { hmac } from "./chaves.mjs";
import { Falha } from "../rotas/comum.mjs";

export const LIMITES = Object.freeze({
  pedido_ip: { max: 10, janela_s: 3600 },
  pedido_telefone: { max: 3, janela_s: 86400 },
  codigo_ip: { max: 60, janela_s: 900 },
  codigo_digitado: { max: 30, janela_s: 900 },
  recuperacao_ip: { max: 5, janela_s: 900 },
  entrada_ip: { max: 30, janela_s: 900 },
});

export const ipDe = (request) => request.headers.get("CF-Connecting-IP") ?? "sem-ip";

const chaveDe = (ambiente, tipo, valor) => hmac(ambiente, "limite", `${tipo}:${valor}`);

export async function limita(contexto, tipo, valor) {
  const { ambiente, agora } = contexto;
  const chave = await chaveDe(ambiente, tipo, valor);
  const cabe = await ambiente.armazem.registrarTentativa(chave, { ...LIMITES[tipo], agora });
  if (!cabe) throw new Falha(429, "muitas_tentativas");
}

export async function zera(contexto, tipo, valor) {
  await contexto.ambiente.armazem.zerarTentativas(await chaveDe(contexto.ambiente, tipo, valor));
}
