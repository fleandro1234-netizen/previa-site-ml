// Peças usadas pelas duas metades: folhinha, lista de dias livres e o destaque do horário.
import { el, botao, erro, anuncia } from "./ui.mjs";
import { frase } from "./textos.mjs";
import { hoje, somaDias, dataDe, diaDoMes, mesCurto, rotuloHora, rotuloCompleto } from "./datas.mjs";

export const NOMES_FORMA = { presencial: "Presencial", online: "On-line" };

export const folhinha = (data) =>
  el("div", { class: "folhinha", "aria-hidden": "true" }, el("b", {}, diaDoMes(data)), el("small", {}, mesCurto(data)));

export function marcado(instante, ...linhas) {
  return el("div", { class: "marcado" },
    folhinha(dataDe(instante)),
    el("div", {}, el("p", { class: "quando" }, rotuloCompleto(instante)), linhas.map((l) => l && el("p", {}, l))));
}

// Busca mais 14 dias e junta aos já carregados. Devolve a resposta quando falha.
export async function maisDias(app) {
  const { estado, chama } = app;
  const primeiro = hoje();
  const limite = somaDias(primeiro, estado.config.antecedencia_max_dias);
  const agenda = estado.agenda ?? { dias: [], ate: null, fim: false };
  const de = agenda.ate ? somaDias(agenda.ate, 1) : primeiro;
  let ate = somaDias(de, 13);
  if (ate > limite) ate = limite;
  const q = new URLSearchParams({ de, ate });
  // Convite e código são credenciais: vão em cabeçalho, nunca no endereço. Quem já tem pedido vê a lista pelo
  // código dele, mesmo quando os horários são só por convite.
  const cabecalhos = {};
  if (estado.convite) cabecalhos["X-Convite"] = encodeURIComponent(estado.convite);
  if (estado.codigo) cabecalhos["X-Codigo"] = encodeURIComponent(estado.codigo);
  const r = await chama("GET", `/api/publico/horarios?${q}`, undefined, cabecalhos);
  if (!r.ok) return r;
  estado.agenda = { dias: [...agenda.dias, ...r.dados.dias], ate, fim: ate >= limite };
  return null;
}

// Lista de dias com os horários da forma escolhida. aoEscolher recebe o horário.
export async function listaDeDias(app, forma, aoEscolher) {
  const { estado } = app;
  const caixa = el("div", {});
  const temNaForma = () => estado.agenda.dias.some((d) => d.horarios.some((h) => h.modalidades.includes(forma)));

  async function busca() {
    const falha = await maisDias(app);
    // Pula sozinho as quinzenas vazias para não mostrar uma tela sem nada.
    while (!falha && !estado.agenda.fim && !temNaForma()) {
      const outra = await maisDias(app);
      if (outra) return outra;
    }
    return falha;
  }

  function desenha(falha) {
    const agenda = estado.agenda ?? { dias: [], fim: false };
    const dias = agenda.dias
      .map((d) => ({ ...d, horarios: d.horarios.filter((h) => h.modalidades.includes(forma)) }))
      .filter((d) => d.horarios.length);
    const lista = el("ul", { class: "dias" }, dias.map((d) => {
      const [semana, ...resto] = d.rotulo.split(",");
      return el("li", { class: "dia" },
        folhinha(d.data),
        el("div", { class: "dia-corpo" },
          el("h2", {}, semana, el("span", { class: "so-leitor" }, ",", resto.join(","))),
          el("ul", { class: "escolhas" }, d.horarios.map((h) => {
            const texto = h.rotulo_hora || rotuloHora(h.inicio);
            return el("li", {}, el("button", {
              type: "button",
              class: "escolha",
              "data-inicio": h.inicio,
              "aria-pressed": String(estado.horario?.inicio === h.inicio),
              "aria-label": `${texto}, ${d.rotulo}`,
              onclick: () => aoEscolher({ inicio: h.inicio, data: d.data, rotulo: d.rotulo, rotulo_hora: texto }),
            }, texto));
          }))));
    }));

    const mais = botao("Ver mais dias", async (e) => {
      const b = e.currentTarget;
      if (b.getAttribute("aria-disabled")) return;
      b.setAttribute("aria-disabled", "true");
      b.textContent = "Carregando…";
      const antes = caixa.querySelectorAll(".escolha").length;
      const outra = await busca();
      desenha(outra);
      const todos = caixa.querySelectorAll(".escolha");
      if (!outra) {
        anuncia(todos.length > antes ? "Mais dias na lista." : "Não há mais horários.");
        (todos[antes] ?? caixa.querySelector(".aviso, button"))?.focus();
      } else caixa.querySelector("button.tentar")?.focus();
    }, "contorno cheio");

    caixa.replaceChildren(...[
      dias.length ? lista : null,
      !dias.length && !falha && agenda.fim
        ? el("div", { class: "aviso", tabindex: "-1" },
          el("p", {}, el("strong", {}, `Não há horário livre${estado.config.modalidades.length > 1 ? ` ${NOMES_FORMA[forma].toLowerCase()}` : ""} por enquanto.`)),
          el("p", {}, `Volte a esta página em alguns dias.${estado.config.modalidades.length > 1 ? " Você também pode olhar a outra forma, acima." : ""}`))
        : null,
      falha ? erro(frase(falha)) : null,
      falha ? botao("Tentar de novo", async () => {
        const outra = await busca();
        desenha(outra);
        caixa.querySelector(outra ? "button.tentar" : ".escolha, .aviso, button")?.focus();
      }, "contorno cheio tentar")
        : agenda.fim ? null : el("div", { class: "botoes" }, mais),
    ].filter(Boolean));
  }

  desenha(!estado.agenda || (!temNaForma() && !estado.agenda.fim) ? await busca() : null);
  return caixa;
}
