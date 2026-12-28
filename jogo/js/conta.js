// A conta de quem joga: e-mail e senha, só na página que pede conta (CONTAS, em config.js). O que fica no aparelho é o e-mail e a chave
// da sessão; a senha vive enquanto está sendo digitada. Quem já entrou joga sem internet: o servidor só é perguntado quando há rede.
import { CONTAS } from "../config.js";
import { app, pagina, campo, botao, link, voltarBarra, recadoDeErro, esc } from "./pecas.js";
import { ler, gravar, entrarEm, ir, erro, anunciar, CHAVE_CONTA } from "./nucleo.js";
import { NUVEM } from "./nuvem.js";

export const PEDE_CONTA = Boolean(CONTAS && NUVEM);
const conta = () => { try { return JSON.parse(ler(CHAVE_CONTA)) ?? null; } catch { return null; } };
let memoria = null;                  // o navegador que não deixa gravar vale até fechar a página
export const temConta = () => !PEDE_CONTA || Boolean((conta() ?? memoria)?.sessao);
export const emailDaConta = () => (PEDE_CONTA ? (conta() ?? memoria)?.email ?? "" : "");
const guardar = (c) => { memoria = c; gravar(CHAVE_CONTA, c ? JSON.stringify(c) : null); };
// o e-mail fica, para a próxima vez já abrir em Entrar com ele no lugar
export const largarConta = () => { const email = emailDaConta(); guardar(email ? { email } : null); };

// o que abre sem conta: a capa, a ajuda e o que explica o jogo
const LIVRES = new Set(["abertura", "conta", "chao", "porta", "contato", "ajustes", "sobre", "regras", "video"]);
let depois = null;                   // aonde a pessoa ia quando a conta foi pedida
export function pedirConta() {
  if (temConta() || LIVRES.has(app.vista)) return;
  depois = { vista: app.vista, tela: app.tela, pilha: app.pilha };
  entrarEm("conta", []);
}

async function mandar(nome, corpo = {}) {
  const { sessao } = conta() ?? memoria ?? {};
  try {
    const r = await fetch(`${NUVEM}/api/${nome}`, { method: "POST", cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json", ...(sessao ? { "X-Conta": sessao } : {}) }, body: JSON.stringify(corpo) });
    return { ok: r.ok, codigo: r.status, ...(await r.json().catch(() => ({}))) };
  } catch { return { ok: false, codigo: 0 }; }
}
// a cada abertura, com rede: a conta apagada ou a senha trocada em outro aparelho fecham este
export async function conferirConta() {
  if (!PEDE_CONTA || !temConta()) return false;
  const r = await mandar("conta");
  if (r.codigo !== 401) return false;
  largarConta();
  return true;
}
export async function sairDaConta() {
  if (!PEDE_CONTA || !temConta()) return;
  await mandar("sairconta");
  largarConta();
}
export const esquecerConta = () => { if (PEDE_CONTA) guardar(null); };

// ------------------------------------------------------------- a tela -------
const passoDe = () => app.tela.passo ?? (emailDaConta() ? "entrar" : "criar");
const oEmail = () => campo("email", "E-mail", { tipo: "email", padrao: emailDaConta(), extra: 'autocomplete="username" inputmode="email" maxlength="254" autocapitalize="none" spellcheck="false"' });
const aSenha = (rotulo, nova) => `${campo("senha", rotulo, { tipo: app.tela.verSenha ? "text" : "password", max: 128, extra: `${app.tela.verSenha ? "" : `maxlength="128" autocomplete="${nova ? "new-password" : "current-password"}"`} autocapitalize="none" spellcheck="false"`, dica: nova ? "Oito letras ou mais. Não use a senha do e-mail nem a do banco." : "" })}
      ${link("conta-ver", app.tela.verSenha ? "Esconder a senha" : "Mostrar a senha", `aria-pressed="${Boolean(app.tela.verSenha)}"`)}`;
const outro = (passo, rotulo) => link("conta-passo", rotulo, `data-v="${passo}"`);
export function telaDaConta() {
  const telas = {
    criar: () => `<h1 tabindex="-1">Criar a sua conta</h1>
      <p class="serif">Um e-mail e uma senha, uma vez só. Cada um cria a sua.</p>
      ${oEmail()}${aSenha("Escolha uma senha", true)}
      <div class="pe">${recadoDeErro()}${botao("conta-criar", "Criar a conta")}${outro("entrar", "Já tenho conta")}</div>
      <p class="nota">O e-mail serve só para entrar e para trocar a senha. O outro não vê o seu, e o jogo não pede nome.</p>`,
    entrar: () => `<h1 tabindex="-1">Entrar</h1>
      ${oEmail()}${aSenha("Senha", false)}
      <div class="pe">${recadoDeErro()}${botao("conta-entrar", "Entrar")}${outro("criar", "Criar uma conta")}${outro("esqueci", "Esqueci a senha")}</div>`,
    esqueci: () => `<h1 tabindex="-1">Trocar a senha</h1>
      <p class="serif">Um código de seis números vai para o seu e-mail.</p>
      ${oEmail()}
      <div class="pe">${recadoDeErro()}${botao("conta-codigo", "Mandar o código")}${outro("entrar", "Voltar para Entrar")}</div>`,
    nova: () => `<h1 tabindex="-1">Digite o código</h1>
      <p class="serif">Se ${esc(app.tela.campos?.email ?? "este e-mail")} tem conta, o código chega logo e vale por poucos minutos. A mensagem vem em inglês. Olhe também na caixa de spam.</p>
      ${campo("codigo", "Os seis números", { max: 6, extra: 'inputmode="numeric" spellcheck="false" class="letras"' })}${aSenha("Escolha a senha nova", true)}
      <div class="pe">${recadoDeErro()}${botao("conta-nova", "Trocar e entrar")}${outro("esqueci", "Mandar outro código")}</div>`,
  };
  return pagina(`<main class="meio">${telas[passoDe()]()}</main>`, { cabeca: voltarBarra() });
}
export const nosAjustes = () => (!PEDE_CONTA ? "" : `<h2>A sua conta</h2>
      ${temConta() ? `<p class="nota">Este aparelho está na conta ${esc(emailDaConta())}. Sair não apaga o que está guardado aqui.</p>${botao("conta-sair", "Sair da conta", "", "contorno")}` : '<p class="nota">Este aparelho está sem conta. O jogo pede a sua ao entrar em casa.</p>'}`);

const FRASES = {
  "e-mail": "Confira o e-mail: ele precisa ter o arroba e o fim, como em nome@exemplo.com.", senha: "A senha precisa ter pelo menos oito letras ou números.",
  "já existe": "Este e-mail já tem conta. Toque em “Já tenho conta”.", "senha errada": "E-mail ou senha não conferem.", código: "Este código não vale, ou já venceu. Confira os números ou peça outro.",
  cheio: "Os lugares deste teste já estão todos ocupados. Fale com quem mandou o endereço.", devagar: "Muitas tentativas. Espere alguns minutos.",
};
const frase = (r) => FRASES[r.erro] ?? (r.codigo === 0 ? "Não consegui falar com o servidor. Confira a internet e tente de novo." : "O servidor não conseguiu agora. Tente de novo daqui a pouco.");
// o que o preenchimento automático pôs no campo nem sempre avisa: vale o que está escrito na tela
const escrito = (nome) => document.querySelector(`#app [name="${nome}"]`)?.value ?? app.tela.campos?.[nome] ?? "";
function comEmail() { app.tela.campos = { ...app.tela.campos, email: escrito("email").trim() }; return app.tela.campos.email; }
const comSenha = () => { const s = escrito("senha"); app.tela.campos = { ...app.tela.campos, senha: s }; return s; };
function entrou(r) {
  guardar({ sessao: r.sessao, email: r.email });
  app.tela = {};                     // a senha digitada acaba aqui
  app.pilha = [];
  if (depois) { ({ vista: app.vista, tela: app.tela, pilha: app.pilha } = depois); depois = null; } else entrarEm("casa", []);
  anunciar("Você entrou.");
}
async function tentar(nome, corpo) {
  app.tela.erro = "";
  if (!/^\S+@\S+\.\S{2,}$/.test(corpo.email)) return erro(FRASES["e-mail"]);
  if ("senha" in corpo && corpo.senha.length < 8) return erro(nome === "entrarconta" ? FRASES["senha errada"] : FRASES.senha);
  const r = await mandar(nome, corpo);
  return r.ok ? r : erro(frase(r));
}
export const ACOES_CONTA = {
  "conta-passo"(v) { const email = escrito("email") || app.tela.campos?.email; app.tela = { passo: v, campos: email ? { email } : {} }; },
  "conta-ver"() { comSenha(); app.tela.verSenha = !app.tela.verSenha; },
  async "conta-criar"() { const r = await tentar("criarconta", { email: comEmail(), senha: comSenha() }); if (r) entrou(r); },
  async "conta-entrar"() { const r = await tentar("entrarconta", { email: comEmail(), senha: comSenha() }); if (r) entrou(r); },
  async "conta-codigo"() { const email = comEmail(); if (await tentar("esqueci", { email })) app.tela = { passo: "nova", campos: { email } }; },
  async "conta-nova"() {
    const codigo = escrito("codigo").replace(/\D/g, ""), senha = comSenha();
    app.tela.campos = { ...app.tela.campos, codigo };
    const r = await tentar("novasenha", { email: app.tela.campos.email, codigo, senha });
    if (r) entrou(r);
  },
  async "conta-sair"() { await sairDaConta(); anunciar("Você saiu da conta."); },
};
