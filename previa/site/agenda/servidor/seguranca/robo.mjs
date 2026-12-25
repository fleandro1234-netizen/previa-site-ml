// Quem chama a tarefa diária, e a verificação contra robôs do formulário público.
import { iguais } from "./chaves.mjs";

export async function ehORobo(request, ambiente) {
  const veio = request.headers.get("X-Robo-Chave");
  if (!ambiente.ROBO_CHAVE || !veio) return false;
  return iguais(veio, ambiente.ROBO_CHAVE);
}

const VERIFICA = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Sem segredo só passa em desenvolvimento: em produção o formulário fica fechado até configurar.
export async function passouNaVerificacao(ambiente, token, ip) {
  if (!ambiente.VERIFICACAO_SEGREDO) return ambiente.DEV === "1";
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const corpo = new URLSearchParams({ secret: ambiente.VERIFICACAO_SEGREDO, response: token });
  if (ip !== "sem-ip") corpo.set("remoteip", ip);
  try {
    const resposta = await (ambiente.fetch ?? fetch)(VERIFICA, { method: "POST", body: corpo });
    return (await resposta.json()).success === true;
  } catch {
    return false;
  }
}
