// Cabeçalhos de segurança. Um lugar só, para a API, para o calendário e para as páginas.
const COMUNS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

export const CABECALHOS_API = Object.freeze({
  ...COMUNS,
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Cache-Control": "no-store",
});

// Páginas: só o próprio domínio. A única exceção é a verificação contra robôs (Turnstile), e só na face do casal,
// quando há chave configurada.
const ROBOS = "https://challenges.cloudflare.com";

function csp(comRobos) {
  return [
    "default-src 'self'",
    comRobos ? `script-src 'self' ${ROBOS}` : "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    comRobos ? `frame-src ${ROBOS}` : "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function cabecalhosDePagina(caminho, temChave) {
  const casal = /^\/pedir(\/|$)/.test(caminho);
  return { ...COMUNS, "Content-Security-Policy": csp(Boolean(temChave) && casal) };
}

export function comCabecalhos(resposta, cabecalhos = CABECALHOS_API) {
  const nova = new Response(resposta.body, resposta);
  for (const [nome, valor] of Object.entries(cabecalhos)) nova.headers.set(nome, valor);
  return nova;
}
