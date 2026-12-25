// Todos os pedidos: os próximos primeiro, depois os que já passaram. A API manda 50 por vez.
import { chama } from "../rede.mjs";
import { el, troca, botao, voltar, aviso, frase } from "../ui.mjs";
import { linhaPedido } from "./inicio.mjs";

export async function pedidos(c) {
  const r = await chama("GET", "/api/painel/pedidos");
  if (!r.ok) return c.falha(r);
  const lista = el("ul", { class: "linhas" });
  const conta = el("p", { class: "so-leitor", role: "status" });
  const fim = el("div");
  const junta = ({ pedidos: novos, mais, cursor }) => {
    const itens = novos.map((p) => el("li", {}, linhaPedido(p, { quando: true })));
    lista.append(...itens);
    troca(fim, mais && botao("Ver mais", async () => {
      const n = await chama("GET", `/api/painel/pedidos?cursor=${encodeURIComponent(cursor)}`);
      if (!n.ok) {
        fim.querySelector(".aviso")?.remove();
        return fim.prepend(aviso(frase(n), "erro"));
      }
      conta.textContent = "Mais pedidos na lista.";
      junta(n.dados)[0]?.querySelector("a").focus();
    }, "contorno cheio"));
    return itens;
  };
  junta(r.dados);
  c.mostra(voltar("#/mais", "Mais"), lista.children.length ? lista : el("p", {}, "Nenhum pedido."), fim, conta);
}
