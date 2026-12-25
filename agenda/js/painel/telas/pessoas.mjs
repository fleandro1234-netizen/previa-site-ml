import { chama } from "../rede.mjs";
import { el, troca, botao, linkBotao, voltar, campo, aviso, frase, telefone, nomes, linkWhatsApp, aoEnviar } from "../ui.mjs";
import { rotuloCompleto, maiuscula } from "../datas.mjs";

/* o que mostrar na tela para onde se volta depois de apagar */
export const recado_ = { pessoas: "", privacidade: "" };
const quando = (x) => (x ? maiuscula(rotuloCompleto(typeof x === "string" ? x : x.inicio)) : "");

export async function geraCopia(id, area, mais = "") {
  const x = await chama("GET", `/api/painel/pessoas/${encodeURIComponent(id)}/copia`);
  if (!x.ok) { troca(area, aviso(frase(x), "erro")); return false; }
  const arquivo = URL.createObjectURL(new Blob([JSON.stringify(x.dados, null, 2)], { type: "application/json" }));
  troca(area,
    aviso(`Cópia pronta. Guarde o arquivo e envie só para a própria pessoa.${mais}`),
    el("a", { class: "botao cheio", href: arquivo, download: "copia-dos-dados.json" }, "Guardar o arquivo"));
  area.querySelector("a").focus();
  return true;
}

export async function pessoas(c) {
  const r = await chama("GET", "/api/painel/pessoas");
  if (!r.ok) return c.falha(r);
  const dito = recado_.pessoas;
  recado_.pessoas = "";

  const linha = (p) => {
    const area = el("div");
    return el("li", {},
      el("strong", {}, nomes(p)),
      el("div", {}, el("a", { class: "solta", href: linkWhatsApp(p.whatsapp), target: "_blank", rel: "noopener noreferrer" }, telefone(p.whatsapp))),
      p.proximo && el("div", { class: "apoio" }, `Próximo: ${quando(p.proximo)}`),
      p.ultimo && el("div", { class: "apoio" }, `Último: ${quando(p.ultimo)}`),
      el("div", { class: "botoes pilha" },
        botao("Entregar cópia dos dados", () => geraCopia(p.id, area), "contorno cheio"),
        linkBotao("Apagar os dados", `#/apagar/${encodeURIComponent(p.id)}`, "perigo cheio")),
      area);
  };

  c.mostra(
    voltar("#/mais", "Mais"),
    dito && el("div", { class: "aviso", role: "status" }, el("p", {}, dito)),
    r.dados.pessoas.length ? el("ul", { class: "linhas" }, r.dados.pessoas.map(linha)) : el("p", {}, "Ninguém na lista."),
  );
}

export async function apagar(c) {
  const [id, veioDe] = c.parametro;
  const origem = veioDe === "privacidade" ? "privacidade" : "pessoas";
  const r = await chama("GET", "/api/painel/pessoas");
  if (!r.ok) return c.falha(r);
  const p = r.dados.pessoas.find((x) => x.id === id);
  if (!p) return c.falha({ erro: "nao_encontrado" });
  const confirma = campo("Para confirmar, digite APAGAR", { type: "text", autocomplete: "off", autocapitalize: "characters", spellcheck: "false" });
  const recado = el("div");
  const enviar = el("button", { type: "submit", class: "botao perigo cheio", disabled: true }, "Apagar para sempre");
  const vale = () => confirma.entrada.value.trim().toUpperCase() === "APAGAR";
  confirma.entrada.addEventListener("input", () => { enviar.disabled = !vale(); });
  const formulario = el("form", { novalidate: true }, confirma.caixa, recado,
    el("div", { class: "botoes pilha" }, linkBotao("Não apagar", `#/${origem}`, "cheio"), enviar));
  aoEnviar(formulario, `apagar ${id}`, async () => {
    if (!vale() || enviar.disabled) return;
    enviar.disabled = true;
    const x = await chama("DELETE", `/api/painel/pessoas/${encodeURIComponent(id)}`);
    if (!x.ok) { enviar.disabled = false; return troca(recado, aviso(frase(x), "erro")); }
    recado_[origem] = `Os dados de ${p.nome} foram apagados.`;
    location.replace(`#/${origem}`);
  });
  c.mostra(
    el("p", {}, el("strong", {}, nomes(p)), `, ${telefone(p.whatsapp)}.`),
    el("p", {}, "Apaga tudo desta pessoa. Os horários marcados para os próximos dias são cancelados. Não dá para desfazer."),
    formulario,
  );
}
