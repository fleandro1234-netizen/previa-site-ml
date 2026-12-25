// Entrada com rosto ou digital (WebAuthn). Converte base64url nos dois sentidos.
const paraBytes = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(t.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const paraTexto = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export const temPasskey = () => Boolean(window.PublicKeyCredential && navigator.credentials);
const lista = (l) => (l || []).map((c) => ({ ...c, id: paraBytes(c.id) }));

export async function assina(dados) {
  const o = dados.publicKey || dados.opcoes || dados;
  const c = await navigator.credentials.get({ publicKey: { ...o, challenge: paraBytes(o.challenge), allowCredentials: lista(o.allowCredentials) } });
  const r = c.response;
  return {
    id: c.id, rawId: paraTexto(c.rawId), type: c.type,
    authenticatorAttachment: c.authenticatorAttachment || undefined,
    clientExtensionResults: c.getClientExtensionResults(),
    response: {
      clientDataJSON: paraTexto(r.clientDataJSON), authenticatorData: paraTexto(r.authenticatorData),
      signature: paraTexto(r.signature), userHandle: r.userHandle ? paraTexto(r.userHandle) : undefined,
    },
  };
}

export async function registra(dados) {
  const o = dados.publicKey || dados.opcoes || dados;
  const c = await navigator.credentials.create({ publicKey: {
    ...o, challenge: paraBytes(o.challenge), user: { ...o.user, id: paraBytes(o.user.id) }, excludeCredentials: lista(o.excludeCredentials),
  } });
  return {
    id: c.id, rawId: paraTexto(c.rawId), type: c.type,
    clientExtensionResults: c.getClientExtensionResults(),
    response: {
      clientDataJSON: paraTexto(c.response.clientDataJSON), attestationObject: paraTexto(c.response.attestationObject),
      transports: c.response.getTransports?.() || [],
    },
  };
}
