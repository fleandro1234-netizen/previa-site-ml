import { chama, podeEntrarSemPasskey } from "../rede.mjs";
import { el, troca, botao, campo, aviso, frase, aoEnviar } from "../ui.mjs";
import { temPasskey, assina, registra } from "../passkey.mjs";

const entrou = () => { location.replace("#/inicio"); };

export function entrar(c) {
  const recado = el("div");
  const erro = (t) => troca(recado, aviso(t, "erro"));

  const comRosto = botao("Entrar com o rosto ou a digital", async () => {
    troca(recado);
    if (!temPasskey()) return erro("Este navegador não entra com rosto ou digital. Abra no Safari (iPhone) ou no Chrome (Android), ou use um código de recuperação.");
    const o = await chama("POST", "/api/sessao/passkey/opcoes");
    if (!o.ok) return erro(frase(o));
    let resposta;
    try { resposta = await assina(o.dados); } catch { return erro("A entrada não foi concluída. Toque no botão e tente de novo."); }
    const v = await chama("POST", "/api/sessao/passkey/verificar", resposta);
    if (!v.ok) return erro(frase(v));
    entrou();
  }, "cheio");

  const codigo = campo("Código de recuperação", { type: "text", name: "codigo", autocomplete: "one-time-code", autocapitalize: "characters", spellcheck: "false" }, "Um dos códigos que você guardou. Cada um vale uma vez.");
  const formulario = el("form", { hidden: true, novalidate: true }, codigo.caixa, el("button", { type: "submit", class: "botao cheio" }, "Entrar com o código"));
  aoEnviar(formulario, "recuperacao", async () => {
    codigo.erro("");
    if (!codigo.entrada.value.trim()) return codigo.erro("Escreva o código.");
    const r = await chama("POST", "/api/sessao/recuperacao", { codigo: codigo.entrada.value.trim() });
    if (r.ok) return entrou();
    codigo.erro(r.erro === "muitas_tentativas" || r.erro === "sem_conexao" ? frase(r) : "Este código não vale. Confira ou use outro.");
  });

  const comCodigo = botao("Usar um código de recuperação", () => {
    formulario.hidden = false;
    comCodigo.hidden = true;
    codigo.entrada.focus();
  }, "contorno cheio");

  // Na demonstração não há celular cadastrado: a entrada de demonstração vem primeiro e em destaque.
  const semCadastro = podeEntrarSemPasskey() && botao("Entrar na demonstração", async () => {
    const r = await chama("GET", "/dev/entrar");
    if (!r.ok) return erro(frase(r));
    entrou();
  }, "cheio");
  if (semCadastro) comRosto.classList.add("contorno");

  c.mostra(
    el("div", { class: "botoes pilha" }, semCadastro, comRosto, comCodigo),
    formulario, recado,
  );
}

/* link de uso unico (?t=) para cadastrar o celular pela primeira vez */
export function primeiroAcesso(t, tela) {
  const recado = el("div");
  const erro = (x) => troca(recado, aviso(x, "erro"));
  troca(tela, el("h1", {}, "Cadastrar este celular"),
    botao("Cadastrar o rosto ou a digital", async () => {
      if (!temPasskey()) return erro("Este navegador não permite o cadastro. Abra o mesmo link no Safari (iPhone) ou no Chrome (Android).");
      const o = await chama("POST", "/api/sessao/primeiro-acesso/opcoes", { t });
      if (!o.ok) return erro("Este link não vale mais. Peça um novo.");
      let resposta;
      try { resposta = await registra(o.dados); } catch { return erro("O cadastro não foi concluído. Tente de novo."); }
      const v = await chama("POST", "/api/sessao/primeiro-acesso/verificar", { ...resposta, t });
      if (!v.ok) return erro(frase(v));
      const codigos = v.dados.codigos || v.dados.codigos_recuperacao || [];
      const h1 = el("h1", { tabindex: "-1" }, "Celular cadastrado");
      troca(tela, h1,
        codigos.length ? el("div", {}, el("p", {}, "Anote estes códigos num papel e guarde. Eles não aparecem de novo."), el("ul", { class: "linhas" }, codigos.map((x) => el("li", { class: "endereco" }, x)))) : null,
        el("div", { class: "botoes" }, el("a", { class: "botao cheio", href: location.pathname }, codigos.length ? "Já anotei" : "Ir para a agenda")));
      h1.focus({ preventScroll: true });
    }, "cheio"), recado);
}
