// Proteção contra robôs (REQ-LGPD-27). Só carrega quando a configuração traz uma chave;
// sem chave, a página não faz nenhum pedido a outro domínio.
const ENDERECO = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const ESPERA_MS = 15000;           // passou disso sem resposta, conta como falha
let carregando = null;

function carrega() {
  if (globalThis.turnstile) return Promise.resolve(globalThis.turnstile);
  carregando ??= new Promise((certo, errado) => {
    const s = document.createElement("script");
    const desiste = () => { clearTimeout(prazo); carregando = null; s.remove(); errado(new Error("verificacao")); };
    const prazo = setTimeout(desiste, ESPERA_MS);
    s.src = ENDERECO;
    s.onload = () => {
      if (!globalThis.turnstile) return desiste();
      clearTimeout(prazo);
      certo(globalThis.turnstile);
    };
    s.onerror = desiste;
    document.head.append(s);
  });
  return carregando;
}

// aoMudar(situacao) recebe "carregando", "carregada" ou "falhou".
export function criaVerificacao(chave, alvo, aoMudar) {
  let token = null;
  let id = null;
  let api = null;
  let situacao = "carregando";
  const muda = (nova) => { if (nova !== situacao) { situacao = nova; aoMudar(nova); } };

  function liga() {
    muda("carregando");
    carrega().then((t) => {
      api = t;
      id = t.render(alvo, {
        sitekey: chave,
        language: "pt-BR",
        size: "flexible",
        callback: (v) => { token = v; muda("carregada"); },
        "expired-callback": () => { token = null; },
        "error-callback": () => { token = null; muda("falhou"); return true; },
      });
      if (situacao === "carregando") muda("carregada");
    }).catch(() => muda("falhou"));
  }

  liga();
  return {
    token: () => token,
    situacao: () => situacao,
    renova: () => { token = null; if (api && id !== null) api.reset(id); },
    tentaDeNovo: () => {
      token = null;
      if (api && id !== null) api.remove?.(id);
      id = null;
      alvo.replaceChildren();
      liga();
    },
  };
}
