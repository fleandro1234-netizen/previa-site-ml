import { chama } from "../rede.mjs";
import { el, linkBotao, botaoWhatsApp, nomes, modalidade } from "../ui.mjs";
import { hoje, maisDias, rotuloDia, horaDe, rotuloCompleto, maiuscula } from "../datas.mjs";

export function linhaPedido(p, { quando = false } = {}) {
  return el("a", { class: `linha${quando ? " sem-hora" : ""}`, href: `#/pedido/${encodeURIComponent(p.id)}` },
    !quando && el("span", { class: "hora" }, horaDe(p.inicio)),
    el("span", {},
      el("span", { class: "quem" }, nomes(p)),
      quando && el("span", { class: "detalhe" }, maiuscula(p.rotulo || rotuloCompleto(p.inicio))),
      el("span", { class: "detalhe" }, `${modalidade(p.modalidade)}. ${p.rotulo_estado}`),
      /* troca de um horário já confirmado: o casal continua com o horário atual até a resposta */
      p.troca_de?.estado === "confirmado" && p.estado === "aguardando" && el("span", { class: "detalhe" }, `Troca de horário. Atual: ${p.troca_de.rotulo}`),
      p.troca_para && el("span", { class: "detalhe" }, `Pediram troca para ${p.troca_para.rotulo}`)),
    el("span", { class: "seta" }, quando && p.estado === "aguardando" ? "Responder" : "Abrir"));
}

export async function inicio(c) {
  const r = await chama("GET", "/api/painel/resumo");
  if (!r.ok) return c.falha(r);
  const { pendentes = [], hoje: deHoje = [], amanha = [], privacidade_pendentes: privacidade = 0 } = r.dados;
  const dia = hoje();
  const secao = (titulo, data, itens, vazio, linha, classe = "") => el("section", { class: `bloco ${classe}`.trim() },
    el("h2", {}, titulo, data),
    itens.length ? el("ul", { class: "linhas" }, itens.map(linha)) : el("p", {}, vazio));

  c.mostra(
    privacidade > 0 && el("div", { class: "aviso" }, el("p", {}, `Pedidos sobre dados pessoais esperando: ${privacidade}.`), el("a", { class: "solta", href: "#/privacidade" }, "Ver e responder")),
    secao("Pedidos esperando resposta", pendentes.length ? el("span", { class: "conta" }, String(pendentes.length)) : null, pendentes,
      "Nenhum pedido esperando.", (p) => el("li", {}, linhaPedido(p, { quando: true })), pendentes.length ? "espera" : ""),
    secao("Hoje", el("span", { class: "data" }, rotuloDia(dia)), deHoje, "Nada marcado para hoje.",
      (p) => el("li", {}, linhaPedido(p))),
    secao("Amanhã", el("span", { class: "data" }, rotuloDia(maisDias(dia, 1))), amanha, "Nada marcado para amanhã.",
      (p) => el("li", {}, linhaPedido(p), p.vespera && el("div", { class: "acao-linha" }, botaoWhatsApp("Avisar pelo WhatsApp", p.vespera.link_whatsapp, "contorno")))),
    linkBotao("Fechar um dia", "#/fechar", "cheio"),
  );
}
