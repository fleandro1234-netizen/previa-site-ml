import { chama } from "../rede.mjs";
import { el, troca, botao, linkBotao, voltar, aviso, frase, copia } from "../ui.mjs";
import { rotuloCompleto, rotuloDia, emSP, maiuscula } from "../datas.mjs";

export function mais(c) {
  const recado = el("div");
  const saida = el("div", { class: "botoes pilha saida" });
  const sair = async (caminho) => {
    const r = await chama("POST", caminho);
    if (!r.ok) return troca(recado, aviso(frase(r), "erro"));
    location.replace("#/entrar");
  };
  const inicial = () => troca(saida,
    botao("Sair", () => sair("/api/sessao/sair"), "perigo cheio"),
    botao("Sair de todos os aparelhos", () => {
      const nao = botao("Não, voltar", () => { troca(recado); inicial(); saida.lastElementChild.focus(); }, "calmo cheio");
      troca(recado, aviso("Todo aparelho que está dentro da agenda sai, inclusive este. Para voltar, será preciso entrar de novo. Sair de todos?"));
      troca(saida, botao("Sim, sair de todos", () => sair("/api/sessao/sair-de-todos"), "perigo cheio"), nao);
      nao.focus();
    }, "calmo cheio"));
  inicial();
  c.mostra(
    el("ul", { class: "linhas menu" }, [["pedidos", "Todos os pedidos"], ["privacidade", "Pedidos sobre dados"], ["fechar", "Fechar um dia"], ["convites", "Convites"], ["pessoas", "Pessoas"], ["calendario", "Calendário do celular"], ["registro", "Registro de ações"]]
      .map(([para, texto]) => el("li", {}, el("a", { href: `#/${para}` }, texto)))),
    recado,
    saida,
  );
}

let criado = null;

export function convites(c) {
  const recado = el("div");
  const feito = el("div");
  const mostra = () => {
    if (!criado) return;
    const texto = `Olá. Para escolher um horário, use este link: ${criado.link}`;
    troca(feito,
      el("p", { class: "mensagem endereco" }, criado.link),
      el("p", { class: "apoio" }, `Vale uma vez, até ${rotuloDia(emSP(criado.validade).data)}.`),
      el("div", { class: "botoes pilha" },
        linkBotao("Mandar pelo WhatsApp", `https://wa.me/?text=${encodeURIComponent(texto)}`, "cheio", true),
        botao("Copiar", (b) => copia(criado.link, b), "contorno cheio")));
  };
  mostra();
  c.mostra(
    voltar("#/mais", "Mais"),
    el("p", {}, "Cada convite serve para um casal."),
    botao("Criar convite", async () => {
      const r = await chama("POST", "/api/painel/convites");
      if (!r.ok) return troca(recado, aviso(frase(r), "erro"));
      criado = r.dados;
      troca(recado, aviso("Convite criado."));
      mostra();
    }, "cheio"),
    recado, feito,
  );
}

export async function calendario(c) {
  const r = await chama("GET", "/api/painel/calendario");
  if (!r.ok) return c.falha(r);
  let url = r.dados.url;
  const endereco = el("p", { class: "mensagem endereco" }, url);
  const recado = el("div");
  const troca_ = el("div", { class: "botoes pilha" });
  /* volta ao botao de trocar e devolve o foco a ele */
  const encerra = () => { inicial(); troca_.querySelector("button").focus(); };
  const inicial = () => troca(troca_, botao("Trocar o endereço", () => {
    const nao = botao("Não, manter", () => { encerra(); troca(recado); }, "calmo cheio");
    troca(recado, aviso("O endereço antigo para de funcionar. Você terá que assinar o novo no celular. Trocar?"));
    troca(troca_, botao("Sim, trocar", async () => {
      const n = await chama("POST", "/api/painel/calendario/renovar");
      if (!n.ok) return troca(recado, aviso(frase(n), "erro"));
      url = n.dados.url;
      endereco.textContent = url;
      troca(recado, aviso("Endereço trocado."));
      encerra();
    }, "perigo cheio"), nao);
    nao.focus();
  }, "calmo cheio"));
  inicial();
  const passos = (titulo, lista) => el("div", {}, el("h2", {}, titulo), el("ol", { class: "passos" }, lista.map((x) => el("li", {}, x))));
  c.mostra(
    voltar("#/mais", "Mais"),
    el("p", {}, "Os horários confirmados aparecem no calendário do celular, só com as iniciais. Não mande este endereço a ninguém."),
    endereco,
    el("div", { class: "botoes pilha" }, botao("Copiar", (b) => copia(url, b), "cheio")),
    passos("No iPhone", ["Copie o endereço acima.", "Abra Ajustes, Apps, Calendário, Contas, Adicionar Conta, Outra.", "Toque em Adicionar Calendário Assinado, cole e confirme."]),
    passos("No Android (Google Agenda)", ["Copie o endereço e abra calendar.google.com num computador.", "Ao lado de Outras agendas, clique no sinal de mais e em Do URL.", "Cole e confirme. Depois ela aparece no celular."]),
    recado, troca_,
  );
}

const ACOES = {
  entrar: "Entrada na agenda", sair: "Saída", confirmar: "Pedido aceito", recusar: "Pedido recusado", propor: "Outro horário proposto",
  cancelar: "Horário cancelado", realizado: "Marcado como aconteceu", faltou: "Marcado como faltou", desfazer: "Ação desfeita",
  marcar: "Horário marcado", ajustes: "Meus horários alterados", bloqueio: "Dia fechado", reabrir: "Dia reaberto",
  abertura: "Dia a mais aberto", convite: "Convite criado", apagar: "Dados apagados", copia: "Cópia de dados entregue",
  calendario: "Endereço do calendário trocado", pedido: "Pedido recebido",
  abertura_removida: "Dia a mais retirado", casal_escolheu: "O casal escolheu um horário", casal_cancelou: "O casal cancelou",
  casal_remarcou: "O casal remarcou", casal_pediu_troca: "O casal pediu troca de horário",
  casal_desistiu_da_troca: "O casal desistiu da troca", troca_aceita: "Troca aceita: horário anterior liberado",
  link_nao_passou: "Falha ao levar o link do casal para o horário novo (o link continua valendo; o sistema tenta de novo)",
  anterior_nao_liberado: "Troca aceita, mas o horário anterior ainda não foi liberado (o sistema tenta de novo)",
  pediu_apagar_dados: "Pediram para apagar os dados", pediu_copia_dados: "Pediram cópia dos dados",
  retirou_autorizacao: "Autorização retirada", respondeu_privacidade: "Pedido sobre dados respondido",
  sair_de_todos: "Saída de todos os aparelhos", tarefa_diaria: "Limpeza diária",
};
/* a API manda um codigo; se nao houver frase para ele, mostra as palavras do proprio codigo */
const acaoEmPalavras = (a) => ACOES[a] || ACOES[String(a).split(/[._]/).at(-1)] || maiuscula(String(a).replace(/[._]/g, " "));

export async function registro(c) {
  const r = await chama("GET", "/api/painel/registro?limite=50");
  if (!r.ok) return c.falha(r);
  c.mostra(
    voltar("#/mais", "Mais"),
    r.dados.registro.length ? el("ul", { class: "linhas" }, r.dados.registro.map((x) => el("li", {},
      el("strong", {}, acaoEmPalavras(x.acao)), el("div", { class: "apoio" }, maiuscula(rotuloCompleto(x.quando))))))
      : el("p", {}, "Nada registrado."),
  );
}
