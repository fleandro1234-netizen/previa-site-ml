import { chama } from "../rede.mjs";
import { el, troca, botao, linkBotao, voltar, campo, escolhas, aviso, frase, fraseCampo, aoEnviar, botaoWhatsApp } from "../ui.mjs";
import { hoje, maisDias, emSP, rotuloDia, rotuloHora, rotuloCompleto, rotuloPeriodo, maiuscula } from "../datas.mjs";
import { linhaPedido } from "./inicio.mjs";

const OCUPA = ["aguardando", "proposto", "confirmado", "realizado", "faltou"];

function diaDaSemana(c, d, recado) {
  const painel = el("div", { "aria-live": "polite" });
  const toca = (h, b, lista) => {
    const aberto = b.getAttribute("aria-pressed") === "true";
    lista.querySelectorAll(".escolha").forEach((x) => x.setAttribute("aria-pressed", "false"));
    if (aberto) return troca(painel);
    b.setAttribute("aria-pressed", "true");
    troca(painel, el("div", { class: "painel-horario" },
      el("p", {}, maiuscula(rotuloCompleto(h.inicio))),
      el("div", { class: "botoes pilha" },
        linkBotao("Marcar um horário", `#/marcar/${encodeURIComponent(h.inicio)}`, "cheio"),
        botao("Fechar este horário", async () => {
          const r = await chama("POST", "/api/painel/bloqueios", { inicio: h.inicio, fim: h.fim });
          if (!r.ok) return troca(painel, aviso(frase(r), "erro"));
          c.recarrega();
        }, "contorno cheio"))));
    painel.scrollIntoView({ block: "nearest" });
  };
  const livres = el("div", { class: "escolhas livres" });
  d.livres.forEach((h) => {
    const b = el("button", { type: "button", class: "escolha", "aria-pressed": "false" }, rotuloHora(h.hora));
    b.addEventListener("click", () => toca(h, b, livres));
    livres.append(b);
  });
  const pedidos = d.pedidos.filter((p) => OCUPA.includes(p.estado));
  return el("section", { class: "bloco" },
    el("h2", {}, maiuscula(d.rotulo || rotuloDia(d.data))),
    d.feriado && el("p", {}, `Feriado: ${d.feriado}.${d.fechado && !d.bloqueios.length ? " Dia fechado." : ""}`),
    d.fechado && !d.feriado && !d.bloqueios.length && el("p", {}, "Dia fechado."),
    d.bloqueios.map((b) => el("p", {}, `Fechado: ${rotuloPeriodo(b.inicio, b.fim)}${b.rotulo ? ` (${b.rotulo})` : ""}. `, el("a", { class: "solta", href: "#/fechar" }, "Reabrir"))),
    pedidos.length ? el("ul", { class: "linhas" }, pedidos.map((p) => el("li", {}, linhaPedido(p)))) : null,
    d.livres.length ? el("div", {}, el("p", { class: "rotulo-livres" }, "Livres:"), livres, painel) : null,
    !d.livres.length && !pedidos.length && !d.fechado && !d.feriado && el("p", {}, "Sem horário."),
    d.feriado && d.fechado && !d.bloqueios.length && d.data >= hoje() && botao("Atender neste feriado", async () => {
      const a = await chama("GET", "/api/painel/ajustes");
      if (!a.ok) return troca(recado, aviso(frase(a), "erro"));
      const ajustes = a.dados.ajustes;
      ajustes.feriados_liberados = [...new Set([...ajustes.feriados_liberados, d.data])];
      const r = await chama("PUT", "/api/painel/ajustes", ajustes);
      if (!r.ok) return troca(recado, aviso(frase(r), "erro"));
      c.recarrega();
    }, "calmo"),
  );
}

export async function semana(c) {
  const n = Number(c.parametro[0]) || 0;
  const de = maisDias(hoje(), n * 7);
  const r = await chama("GET", `/api/painel/agenda?de=${de}&ate=${maisDias(de, 6)}`);
  if (!r.ok) return c.falha(r);
  const recado = el("div");
  const navega = () => el("div", { class: "botoes" },
    linkBotao("Semana anterior", `#/semana/${n - 1}`, "calmo"),
    linkBotao("Próxima semana", `#/semana/${n + 1}`, "calmo"));
  c.mostra(
    el("p", {}, `De ${rotuloDia(de)} até ${rotuloDia(maisDias(de, 6))}.`),
    navega(), recado, el("hr", { class: "fio" }),
    r.dados.dias.map((d) => diaDaSemana(c, d, recado)),
    navega(),
    el("div", { class: "botoes" }, linkBotao("Marcar em outro horário", "#/marcar", "contorno cheio")),
  );
}

/* o que foi digitado em "Marcar um horario" e ainda nao enviado */
let rascunhoMarcar = {};

export async function marcar(c) {
  const [inicio] = c.parametro;
  const nome = campo("Nome de quem pediu", { type: "text", autocomplete: "off", autocapitalize: "words" });
  const whatsapp = campo("WhatsApp", { type: "tel", autocomplete: "off", inputmode: "tel" }, "Com o DDD");
  const conjuge = campo("Primeiro nome do cônjuge", { type: "text", autocomplete: "off", autocapitalize: "words" }, "Pode deixar em branco");
  const data = campo("Dia", { type: "date", min: hoje(), value: hoje() });
  const hora = campo("Hora", { type: "time" });
  let como = rascunhoMarcar.como ?? "presencial";
  const erroComo = el("span", { class: "erro-campo", role: "alert" });
  const recado = el("div");
  const campos = { nome, whatsapp, conjuge, inicio: hora };

  const formulario = el("form", { novalidate: true },
    inicio ? el("p", {}, el("strong", {}, maiuscula(rotuloCompleto(inicio)))) : el("div", { class: "de-ate" }, data.caixa, hora.caixa),
    nome.caixa, whatsapp.caixa, conjuge.caixa,
    escolhas("Como", [["presencial", "Presencial"], ["online", "On-line"]], como, (v) => { como = v; rascunhoMarcar.como = v; }, { classe: "duas" }),
    erroComo, recado,
    el("button", { type: "submit", class: "botao cheio" }, "Marcar este horário"));

  const digitaveis = { nome, whatsapp, conjuge, data, hora };
  for (const [k, x] of Object.entries(digitaveis)) if (rascunhoMarcar[k] !== undefined) x.entrada.value = rascunhoMarcar[k];
  formulario.addEventListener("input", (e) => {
    for (const [k, x] of Object.entries(digitaveis)) if (x.entrada === e.target) rascunhoMarcar[k] = e.target.value;
  });

  aoEnviar(formulario, "marcar", async () => {
    Object.values(campos).forEach((x) => x.erro(""));
    erroComo.textContent = "";
    troca(recado);
    if (!inicio && !hora.entrada.value) { hora.erro("Escolha a hora."); return hora.entrada.focus(); }
    const r = await chama("POST", "/api/painel/pedidos", {
      nome: nome.entrada.value.trim(),
      whatsapp: whatsapp.entrada.value.trim(),
      conjuge: conjuge.entrada.value.trim() || null,
      modalidade: como,
      inicio: inicio || new Date(`${data.entrada.value}T${hora.entrada.value}:00-03:00`).toISOString().replace(".000Z", "Z"),
      fora_da_grade: !inicio,
    });
    if (!r.ok) {
      for (const [k, v] of Object.entries(r.dados.campos || {})) {
        if (campos[k]) campos[k].erro(fraseCampo(v));
        else if (k === "modalidade") erroComo.textContent = fraseCampo(v);
      }
      troca(recado, aviso(frase(r), "erro"));
      formulario.querySelector("[aria-invalid=true]")?.focus();
      return;
    }
    rascunhoMarcar = {};
    const { pedido, mensagem } = r.dados;
    c.titulo("Horário marcado");
    c.mostra(
      el("p", {}, el("strong", {}, maiuscula(pedido.rotulo || rotuloCompleto(pedido.inicio))), `, ${emSP(pedido.inicio).data === hoje() ? "hoje, " : ""}para ${pedido.nome}.`),
      mensagem && el("p", { class: "mensagem" }, mensagem.texto),
      el("div", { class: "botoes pilha" },
        mensagem && botaoWhatsApp("Avisar pelo WhatsApp", mensagem.link_whatsapp, "cheio"),
        linkBotao("Ir para a Semana", "#/semana", "calmo cheio")),
    );
    window.scrollTo(0, 0);
  });

  c.mostra(voltar("#/semana", "a Semana"), formulario);
}
