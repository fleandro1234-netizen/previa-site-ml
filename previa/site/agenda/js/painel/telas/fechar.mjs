import { chama } from "../rede.mjs";
import { el, troca, botao, linkBotao, campo, escolhas, aviso, frase, fraseCampo, linkWhatsApp, nomes, voltar, aoEnviar } from "../ui.mjs";
import { hoje, maiuscula, rotuloDia, rotuloHora, rotuloCompleto, rotuloPeriodo } from "../datas.mjs";

/* o que acabou de ser feito, para mostrar depois de redesenhar */
let ultimo = null;
/* o que foi digitado e ainda nao enviado: voltar, avancar ou usar a barra de baixo nao apaga */
let rascunhoFechar = {};
let rascunhoAbrir = {};

function guardaDigitado(formulario, rascunho, campos) {
  for (const [nome, x] of Object.entries(campos)) x.entrada.value = rascunho()[nome] ?? "";
  formulario.addEventListener("input", () => {
    for (const [nome, x] of Object.entries(campos)) rascunho()[nome] = x.entrada.value;
  });
}

const erroDe = (r) => (r.erro === "validacao" && r.dados.campos ? Object.values(r.dados.campos).map(fraseCampo).join(" ") : frase(r));

export async function fechar(c) {
  const [b, a] = await Promise.all([chama("GET", "/api/painel/bloqueios"), chama("GET", "/api/painel/aberturas")]);
  if (!b.ok) return c.falha(b);
  if (!a.ok) return c.falha(a);
  const feito = ultimo;
  ultimo = null;

  const de = campo("Primeiro dia", { type: "date", min: hoje() });
  const ate = campo("Último dia", { type: "date", min: hoje() }, "Um dia só: repita");
  const rotulo = campo("Nome, se quiser", { type: "text", maxlength: 40, placeholder: "Férias" }, "Só você vê");
  de.entrada.addEventListener("change", () => { if (!ate.entrada.value || ate.entrada.value < de.entrada.value) ate.entrada.value = de.entrada.value; });
  const recado = el("div");
  const formulario = el("form", { novalidate: true }, el("div", { class: "de-ate" }, de.caixa, ate.caixa), rotulo.caixa, recado,
    el("button", { type: "submit", class: "botao cheio" }, "Fechar"));
  guardaDigitado(formulario, () => rascunhoFechar, { de, ate, rotulo });
  aoEnviar(formulario, "fechar", async () => {
    de.erro(""); ate.erro(""); troca(recado);
    if (!de.entrada.value) { de.erro("Escolha a data."); return de.entrada.focus(); }
    if (!ate.entrada.value) ate.entrada.value = de.entrada.value;
    if (ate.entrada.value < de.entrada.value) { ate.erro("O último dia vem antes do primeiro."); return ate.entrada.focus(); }
    const r = await chama("POST", "/api/painel/bloqueios", { data_inicio: de.entrada.value, data_fim: ate.entrada.value, rotulo: rotulo.entrada.value.trim() });
    if (!r.ok) return troca(recado, aviso(erroDe(r), "erro"));
    rascunhoFechar = {};
    const x = de.entrada.value, y = ate.entrada.value;
    ultimo = { texto: x === y ? `Fechado: ${rotuloDia(x)}.` : `Fechado de ${rotuloDia(x)} até ${rotuloDia(y)}.`, conflitos: r.dados.conflitos || [] };
    c.recarrega();
  });

  /* abrir um dia a mais */
  const dia = campo("Dia", { type: "date", min: hoje() });
  const ini = campo("Começa", { type: "time" });
  const fim = campo("Termina", { type: "time" });
  let como = rascunhoAbrir.como ?? ["presencial", "online"];
  const recadoAbrir = el("div");
  const abrir = el("form", { novalidate: true }, dia.caixa, el("div", { class: "de-ate" }, ini.caixa, fim.caixa),
    escolhas("Como", [["presencial", "Presencial"], ["online", "On-line"]], como, (v) => { como = v; rascunhoAbrir.como = v; }, { varios: true, classe: "duas" }),
    recadoAbrir, el("button", { type: "submit", class: "botao cheio contorno" }, "Abrir este dia"));
  guardaDigitado(abrir, () => rascunhoAbrir, { dia, ini, fim });
  aoEnviar(abrir, "abrir", async () => {
    troca(recadoAbrir);
    if (!dia.entrada.value || !ini.entrada.value || !fim.entrada.value) return troca(recadoAbrir, aviso("Escolha o dia, o começo e o fim.", "erro"));
    if (fim.entrada.value <= ini.entrada.value) return troca(recadoAbrir, aviso(fraseCampo("faixa_invertida"), "erro"));
    if (!como.length) return troca(recadoAbrir, aviso(fraseCampo("modalidade_invalida"), "erro"));
    const r = await chama("POST", "/api/painel/aberturas", { data: dia.entrada.value, faixas: [{ inicio: ini.entrada.value, fim: fim.entrada.value, modalidades: como }] });
    if (!r.ok) return troca(recadoAbrir, aviso(erroDe(r), "erro"));
    rascunhoAbrir = {};
    ultimo = { texto: `Aberto: ${rotuloDia(dia.entrada.value)}.`, conflitos: [] };
    c.recarrega();
  });

  const tira = (caminho, texto) => async () => {
    const r = await chama("DELETE", caminho);
    if (!r.ok) return troca(recado, aviso(frase(r), "erro"));
    ultimo = { texto, conflitos: [] };
    c.recarrega();
  };
  const bloqueios = b.dados.bloqueios.filter((x) => Date.parse(x.fim) > Date.now());
  const aberturas = a.dados.aberturas.filter((x) => x.data >= hoje());

  c.mostra(
    voltar("#/mais", "Mais"),
    feito && el("section", { class: "bloco" },
      el("div", { class: "aviso", role: "status" }, el("p", {}, feito.texto)),
      feito.conflitos.length ? el("div", { class: "bloco espera" },
        el("h2", {}, "Já marcados nesse período"),
        el("ul", { class: "linhas" }, feito.conflitos.map((p) => el("li", {},
          el("strong", {}, nomes(p)), el("div", {}, maiuscula(p.rotulo || rotuloCompleto(p.inicio))),
          el("div", { class: "botoes pilha" },
            linkBotao("Avisar pelo WhatsApp", linkWhatsApp(p.whatsapp, `Olá, ${p.nome.split(" ")[0]}. Preciso falar sobre o horário de ${rotuloCompleto(p.inicio)}.`), "", true),
            linkBotao("Ver o pedido", `#/pedido/${encodeURIComponent(p.id)}`, "contorno")))))) : null),
    formulario,
    el("section", { class: "bloco" }, el("h2", {}, "Fechados"),
      bloqueios.length ? el("ul", { class: "linhas" }, bloqueios.map((x) => el("li", {},
        el("strong", {}, rotuloPeriodo(x.inicio, x.fim)), x.rotulo && el("div", { class: "apoio" }, x.rotulo),
        botao("Reabrir", tira(`/api/painel/bloqueios/${encodeURIComponent(x.id)}`, "Reaberto."), "calmo"))))
        : el("p", {}, "Nada fechado.")),
    el("section", { class: "bloco" }, el("h2", {}, "Abrir um dia a mais"), abrir,
      aberturas.length ? el("ul", { class: "linhas" }, aberturas.map((x) => el("li", {},
        el("strong", {}, maiuscula(rotuloDia(x.data))),
        x.faixas.map((f) => el("div", {}, `Das ${rotuloHora(f.inicio)} às ${rotuloHora(f.fim)}`)),
        botao("Tirar", tira(`/api/painel/aberturas/${encodeURIComponent(x.id)}`, "Dia a mais retirado."), "calmo")))) : null),
  );
  window.scrollTo(0, 0);
}
