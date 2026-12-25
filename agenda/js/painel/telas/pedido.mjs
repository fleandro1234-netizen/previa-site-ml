import { chama } from "../rede.mjs";
import { el, troca, botao, linkBotao, voltar, aviso, frase, situacao, nomes, modalidade, telefone, linkWhatsApp, botaoWhatsApp } from "../ui.mjs";
import { hoje, maisDias, rotuloCompleto, rotuloDia, rotuloHora, maiuscula } from "../datas.mjs";

/* o que foi feito nesta visita. A mensagem pronta não mora aqui: vem da API em `aviso`, e sobrevive a recarregar */
const feitos = new Map();

async function busca(id) {
  const r = await chama("GET", `/api/painel/pedidos/${encodeURIComponent(id)}`);
  return r.ok ? { ok: true, p: r.dados.pedido } : r;
}

const DITO = {
  confirmar: "Horário confirmado.", recusar: "Pedido recusado.", propor: "Opções anotadas. Falta avisar o casal.",
  cancelar: "Horário cancelado.", realizado: "Anotado: aconteceu.", faltou: "Anotado: faltou.",
};

/* troca de um horário já confirmado: aceitar libera o anterior; recusar deixa o anterior como está */
function ditoDe(acao, p) {
  const veio = p?.troca_de;
  if (veio && acao === "confirmar" && veio.estado === "cancelado") return `Troca aceita. O horário anterior, ${veio.rotulo}, foi liberado.`;
  if (veio && acao === "recusar" && veio.estado === "confirmado") return `Troca recusada. O horário de ${veio.rotulo} continua confirmado.`;
  return DITO[acao];
}

/* uma acao por pedido de cada vez: tocar em Aceitar e logo em Recusar manda so a primeira */
const agindo = new Set();

async function age(id, acao, corpo) {
  if (agindo.has(id)) return { ok: false, erro: "em_envio", dados: {} };
  agindo.add(id);
  let r;
  try {
    r = await chama("POST", `/api/painel/pedidos/${encodeURIComponent(id)}/${acao}`, corpo);
  } finally {
    agindo.delete(id);
  }
  if (r.ok) feitos.set(id, { texto: ditoDe(acao, r.dados?.pedido) });
  return r;
}

export async function pedido(c) {
  const [id] = c.parametro;
  const b = await busca(id);
  if (!b.ok) return c.falha(b);
  const p = b.p;
  const feito = feitos.get(id);
  const recado = el("div");
  const erro = (r) => troca(recado, aviso(frase(r), "erro"));
  const acoes = el("div", { class: "botoes" });

  const faz = async (acao) => {
    const r = await age(id, acao);
    if (!r.ok) return erro(r);
    c.recarrega();
  };
  const pergunta = (texto, sim, acao) => () => {
    const nao = botao("Não, voltar", () => c.recarrega(), "calmo");
    troca(acoes, botao(sim, () => faz(acao), "perigo"), nao);
    troca(recado, aviso(texto));
    nao.focus();
  };

  /* os dois lados de uma troca: de que horário este pedido veio, e se há troca pedida para este horário */
  const veio = p.troca_de;
  const vai = p.troca_para;
  const ehTroca = veio?.estado === "confirmado" && (p.estado === "aguardando" || p.estado === "proposto");
  const outro = (x, texto) => el("a", { class: "solta", href: `#/pedido/${encodeURIComponent(x.id)}` }, texto);
  const sobreTroca = ehTroca ? el("div", { class: "aviso troca" },
      el("p", {}, el("strong", {}, "Pedido de troca de horário.")),
      el("p", {}, `O casal já tem horário confirmado: ${veio.rotulo}. Ele continua valendo até você responder.`),
      p.estado === "aguardando" && el("p", {}, "Se aceitar, o horário anterior é liberado e este passa a valer. Se recusar, o anterior continua confirmado."),
      outro(veio, "Ver o horário atual"))
    : vai ? el("div", { class: "aviso troca" },
      el("p", {}, el("strong", {}, "O casal pediu para trocar este horário.")),
      el("p", {}, `Novo horário pedido: ${vai.rotulo}. Este continua valendo até a troca ser aceita.`),
      outro(vai, vai.estado === "proposto" ? "Ver a troca" : "Responder à troca"))
    : veio?.estado === "cancelado" && p.estado === "confirmado"
      ? el("p", { class: "apoio" }, `Este horário veio de uma troca. O anterior, ${veio.rotulo}, não vale mais.`)
      : null;

  if (p.estado === "aguardando") {
    troca(acoes,
      botao(ehTroca ? "Aceitar a troca" : "Aceitar", () => faz("confirmar"), "cheio"),
      linkBotao("Propor outro horário", `#/propor/${encodeURIComponent(id)}`, "contorno cheio"),
      ehTroca
        ? botao("Recusar a troca", pergunta(`Recusar a troca? O horário de ${veio.rotulo} continua confirmado.`, "Sim, recusar a troca", "recusar"), "perigo cheio")
        : botao("Recusar", pergunta("Recusar este pedido?", "Sim, recusar", "recusar"), "perigo cheio"));
    acoes.classList.add("pilha");
  } else if (p.estado === "confirmado") {
    const passou = Date.parse(p.inicio) <= Date.now();
    troca(acoes,
      passou && botao("Aconteceu", () => faz("realizado")),
      passou && botao("Faltou", () => faz("faltou"), "contorno"),
      botao("Cancelar", pergunta(vai ? "Cancelar este horário? O pedido de troca do casal continua esperando a sua resposta." : "Cancelar este horário?", "Sim, cancelar", "cancelar"), "perigo"));
  } else if (p.estado === "proposto") {
    troca(acoes, botao("Cancelar", pergunta(ehTroca ? `Cancelar a troca? O horário de ${veio.rotulo} continua confirmado.` : "Cancelar este pedido?", "Sim, cancelar", "cancelar"), "perigo"));
  }

  const item = (rotulo, valor) => el("div", {}, el("dt", {}, rotulo), el("dd", {}, valor));
  const msg = p.aviso;
  const bloco = (feito || msg) && el("div", { class: "bloco" },
      feito && el("div", { class: "aviso", role: "status" }, el("p", {}, feito.texto)),
      msg && el("p", { class: "mensagem" }, msg.mensagem),
      el("div", { class: "botoes pilha" },
        msg && botaoWhatsApp("Avisar pelo WhatsApp", msg.link_whatsapp, "cheio"),
        feito && p.pode_desfazer && botao("Desfazer", async () => {
          const r = await age(id, "desfazer");
          if (!r.ok) return erro(r);
          feitos.set(id, { texto: "Desfeito. Se já avisou pelo WhatsApp, avise de novo." });
          c.recarrega();
        }, "calmo cheio")));
  /* logo depois de uma ação, o aviso vem primeiro; numa visita comum, primeiro quem pediu e quando */
  c.mostra(
    voltar("#/inicio", "o Início"),
    feito && bloco,
    sobreTroca,
    el("dl", { class: "ficha" },
      item("Quem pediu", p.nome),
      p.conjuge && item("Cônjuge", p.conjuge),
      item("WhatsApp", el("a", { href: linkWhatsApp(p.whatsapp), target: "_blank", rel: "noopener noreferrer" }, telefone(p.whatsapp))),
      item("Quando", maiuscula(p.rotulo || rotuloCompleto(p.inicio))),
      item("Como", modalidade(p.modalidade)),
      item("Situação", situacao(p)),
      p.opcoes?.length ? item("Opções dadas", el("span", {}, p.opcoes.map((o) => el("span", { style: null, class: "quem" }, maiuscula(rotuloCompleto(o)), el("br"))))) : null),
    !feito && bloco,
    !feito && p.pode_desfazer && el("div", { class: "botoes" }, botao("Desfazer", async () => {
      const r = await age(id, "desfazer");
      if (!r.ok) return erro(r);
      feitos.set(id, { texto: "Desfeito." });
      c.recarrega();
    }, "calmo cheio")),
    recado, acoes,
  );
}

export async function propor(c) {
  const [id] = c.parametro;
  const b = await busca(id);
  if (!b.ok) return c.falha(b);
  /* a agenda vem em páginas de 14 dias; só os dias com horário livre ficam na lista */
  const primeiro = hoje();
  const ultimo = maisDias(primeiro, 45);
  const dias = [];
  let proximo = primeiro;
  /* busca até achar mais um dia livre ou a agenda acabar; devolve a resposta quando falha */
  const buscaPagina = async () => {
    const antes = dias.length;
    while (proximo && dias.length === antes) {
      const r = await chama("GET", `/api/painel/agenda?de=${proximo}&ate=${ultimo}&so=livres`);
      if (!r.ok) return r;
      dias.push(...r.dados.dias.filter((d) => d.livres.length));
      proximo = r.dados.proximo;
    }
    return null;
  };
  const falhou = await buscaPagina();
  if (falhou) return c.falha(falhou);
  const marcadas = new Set();
  const recado = el("div");
  const conta = el("p", { role: "status" }, "Escolha de 1 a 3 horários.");
  const enviar = botao("Propor estes horários", async () => {
    if (!marcadas.size) return troca(recado, aviso("Escolha pelo menos um horário.", "erro"));
    const res = await age(id, "propor", { opcoes: [...marcadas].sort() });
    if (!res.ok) return troca(recado, aviso(frase(res), "erro"));
    location.replace(`#/pedido/${encodeURIComponent(id)}`);
  });
  const lista = el("div");
  /* `botao` entrega o próprio botão e já ignora o segundo toque enquanto a resposta não chega */
  const mostrarMais = async (b) => {
    b.setAttribute("aria-disabled", "true");
    b.textContent = "Carregando…";
    const antes = lista.querySelectorAll(".escolha").length;
    const falha = await buscaPagina();
    desenha(falha);
    const novos = lista.querySelectorAll(".escolha");
    if (falha) lista.querySelector("button.mais")?.focus();
    else (novos[antes] ?? lista.querySelector(".fim"))?.focus();
  };
  const desenha = (falha) => troca(lista,
    dias.map((d) => el("fieldset", { class: "grupo" },
      el("legend", {}, maiuscula(d.rotulo || rotuloDia(d.data))),
      el("div", { class: "escolhas livres" }, d.livres.map((h) => {
        const e = el("button", { type: "button", class: "escolha", "aria-pressed": String(marcadas.has(h.inicio)) }, rotuloHora(h.hora));
        e.addEventListener("click", () => {
          if (marcadas.has(h.inicio)) marcadas.delete(h.inicio);
          else if (marcadas.size < 3) marcadas.add(h.inicio);
          else { conta.textContent = "Já são 3. Toque em um escolhido para tirar."; return; }
          e.setAttribute("aria-pressed", String(marcadas.has(h.inicio)));
          conta.textContent = marcadas.size ? `Escolhidos: ${marcadas.size} de 3.` : "Escolha de 1 a 3 horários.";
          troca(recado);
        });
        return e;
      })))),
    falha && aviso(frase(falha), "erro"),
    proximo ? botao("Mostrar mais dias", mostrarMais, "calmo cheio mais")
      : dias.length > 0 && el("p", { class: "fim", tabindex: "-1" }, "Não há mais dias com horário livre."));
  desenha();
  c.mostra(
    voltar(`#/pedido/${encodeURIComponent(id)}`, "o pedido"),
    el("p", {}, `${nomes(b.p)} ${b.p.conjuge ? "pediram" : "pediu"} ${b.p.rotulo || rotuloCompleto(b.p.inicio)}.`),
    dias.length ? el("div", {}, lista, el("div", { class: "guardar" }, conta, recado, enviar))
      : el("p", {}, "Não há horário livre nos próximos 45 dias. Abra um dia a mais em ", el("a", { class: "solta", href: "#/fechar" }, "Fechar um dia"), "."),
  );
}
