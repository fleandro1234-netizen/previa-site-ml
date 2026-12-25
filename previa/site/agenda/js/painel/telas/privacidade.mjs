// Pedidos sobre dados pessoais (cópia, exclusão, retirada da autorização): quem pediu, o quê e até quando responder.
import { chama } from "../rede.mjs";
import { el, troca, botao, linkBotao, voltar, aviso, frase, telefone, linkWhatsApp } from "../ui.mjs";
import { emSP, rotuloDia } from "../datas.mjs";
import { geraCopia, recado_ } from "./pessoas.mjs";

const O_QUE = { copia: "Pediu uma cópia dos dados", apagar: "Pediu para apagar os dados" };
const dia = (instante) => rotuloDia(emSP(instante).data);

function linha(c, x) {
  const { nome, whatsapp, id } = x.pessoa;
  const area = el("div");
  const botoes = el("div", { class: "botoes pilha" });
  const marcar = botao("Marcar como respondido", () => {
    const nao = botao("Não, voltar", () => { troca(area); inicial(); marcar.focus(); }, "calmo cheio");
    troca(area, aviso("Marcar como respondido? Faça isso só depois de responder a pessoa."));
    troca(botoes, botao("Sim, já respondi", async () => {
      const r = await chama("POST", `/api/painel/privacidade/${encodeURIComponent(x.id)}/responder`);
      if (!r.ok) return troca(area, aviso(frase(r), "erro"));
      c.recarrega();
    }, "cheio"), nao);
    nao.focus();
  }, "calmo cheio");
  /* sem nome, os dados já foram apagados: sobra só marcar a resposta */
  const inicial = () => troca(botoes,
    nome && botao("Gerar cópia", async () => {
      const copia = x.tipo === "copia";
      const deu = await geraCopia(id, area, copia ? " O pedido já conta como respondido." : "");
      if (deu && copia) troca(botoes);
    }, "contorno cheio"),
    nome && linkBotao("Apagar dados", `#/apagar/${encodeURIComponent(id)}/privacidade`, "perigo cheio"),
    marcar);
  if (!x.respondido_em) inicial();
  const atrasado = !x.respondido_em && Date.parse(x.prazo_ate) < Date.now();
  return el("li", {},
    el("strong", {}, nome || "Sem nome"),
    el("div", {}, O_QUE[x.tipo] || "Pedido sobre os dados"),
    el("div", { class: "apoio" }, `Pedido em ${dia(x.pedido_em)}`),
    x.respondido_em
      ? el("div", { class: "apoio" }, `Respondido em ${dia(x.respondido_em)}`)
      : el("div", { class: atrasado ? "erro-campo" : "" }, atrasado ? `O prazo passou: era até ${dia(x.prazo_ate)}` : `Responder até ${dia(x.prazo_ate)}`),
    whatsapp && !x.respondido_em && el("div", {}, el("a", { class: "solta", href: linkWhatsApp(whatsapp), target: "_blank", rel: "noopener noreferrer" }, telefone(whatsapp))),
    area, x.respondido_em ? null : botoes);
}

export async function privacidade(c) {
  const r = await chama("GET", "/api/painel/privacidade");
  if (!r.ok) return c.falha(r);
  const dito = recado_.privacidade;
  recado_.privacidade = "";
  const abertos = r.dados.itens.filter((x) => !x.respondido_em);
  const feitos = r.dados.itens.filter((x) => x.respondido_em);
  c.mostra(
    voltar("#/mais", "Mais"),
    dito && el("div", { class: "aviso", role: "status" }, el("p", {}, dito)),
    abertos.length ? el("ul", { class: "linhas" }, abertos.map((x) => linha(c, x))) : el("p", {}, "Nenhum pedido esperando resposta."),
    feitos.length ? el("section", { class: "bloco respondidos" }, el("h2", {}, "Já respondidos"),
      el("ul", { class: "linhas" }, feitos.map((x) => linha(c, x)))) : null,
  );
}
