// Face do casal: escolhe a origem dos dados, guarda o que foi digitado (só na memória) e troca as telas.
import { chama as chamaApi, emDemo } from "../api.mjs";
import { el, titulo, botao, erro, anuncia } from "./ui.mjs";
import { frase } from "./textos.mjs";
import { TELAS_PEDIR } from "./telas-pedir.mjs";
import { TELAS_ACOMPANHAR } from "./telas-acompanhar.mjs";

const parametros = new URLSearchParams(location.search);
const rota = ["enlace", "moldura", "nome", "janela"].includes(parametros.get("rota")) ? parametros.get("rota") : "enlace";
document.documentElement.dataset.rota = rota;

const chama = parametros.has("ensaio")
  ? (await import("./ensaio.mjs")).criaEnsaio(parametros.get("caso"))
  : chamaApi;
// A mesma faixa serve ao ensaio e à demonstração.
const faixa = document.getElementById("faixa-ensaio");
if (emDemo()) faixa.textContent = "Demonstração: os dados são inventados e nada é enviado.";
faixa.hidden = !emDemo() && !parametros.has("ensaio");

// O código e o convite vêm no fragmento (#), que o navegador não manda ao servidor. Ficam só em variável da página:
// nada em sessionStorage nem em localStorage.
const fragmento = () => new URLSearchParams(location.hash.slice(1));
const doLink = {
  c: fragmento().get("c") ?? parametros.get("c"),
  convite: fragmento().get("convite") ?? parametros.get("convite"),
};
// Link antigo, com ?c= ou ?convite=: continua valendo, e o endereço passa para a forma nova.
if (parametros.has("c") || parametros.has("convite")) {
  const url = new URL(location.href);
  const hash = new URLSearchParams();
  for (const k of ["c", "convite"]) {
    url.searchParams.delete(k);
    if (doLink[k]) hash.set(k, doLink[k]);
  }
  url.hash = hash.toString();
  history.replaceState(history.state, "", url);
}

const estado = {
  config: null,
  convite: doLink.convite,
  modalidade: null,
  horario: null,               // { inicio, data, rotulo, rotulo_hora }
  agenda: null,                // { dias, ate, fim }
  dados: { nome: "", whatsapp: "", conjuge: "" },
  consentiu: { privacidade: false, transferencia: false, ciencia: false },
  cienciaDe: null,             // nome do cônjuge para o qual a terceira caixa foi marcada
  recebido: null,              // tipo do pedido sobre dados que acabou de ser enviado
  aviso: null,                 // mensagem para mostrar uma vez na próxima tela
  codigo: doLink.c,
  pedido: null,                // PedidoCasal carregado
  opcao: null,                 // horário proposto tocado, esperando a confirmação
  enviado: null,               // { codigo, pedido, remarcado }
  remarcando: false,
};

// Endereço da própria página, mantendo só o que escolhe o visual e a origem dos dados.
function endereco(extra = {}) {
  const q = new URLSearchParams();
  const hash = new URLSearchParams();
  for (const k of ["rota", "ensaio", "demo", "caso"]) if (parametros.has(k)) q.set(k, parametros.get(k));
  for (const [k, v] of Object.entries(extra)) (k === "c" || k === "convite" ? hash : q).set(k, v);
  const texto = q.toString();
  const fim = hash.toString();
  return location.pathname + (texto ? `?${texto}` : "") + (fim ? `#${fim}` : "");
}

const principal = document.getElementById("conteudo");
let vez = 0;
let telaAtual = "quando";

async function mostra(nome, focar) {
  const minha = ++vez;
  telaAtual = nome;
  const tela = TELAS_PEDIR[nome] || TELAS_ACOMPANHAR[nome];
  const nos = await tela(app);
  if (minha !== vez || !nos) return;
  principal.replaceChildren(...nos.filter(Boolean));
  estado.aviso = null;
  const h1 = principal.querySelector("h1");
  if (h1) document.title = `${h1.textContent} · ${estado.config.identidade.nome}`;
  if (focar && h1) {
    window.scrollTo(0, 0);
    h1.focus({ preventScroll: true });
  }
}

export const app = {
  estado,
  chama,
  endereco,
  ir(tela, { trocar = false, url } = {}) {
    const passos = (history.state?.passos ?? 0) + (trocar ? 0 : 1);
    history[trocar ? "replaceState" : "pushState"]({ tela, passos }, "", url);
    return mostra(tela, true);
  },
  // "Voltar" da página usa o do navegador; se não há para onde, vai à tela indicada.
  volta(reserva) {
    if (history.state?.passos) history.back();
    else app.ir(reserva, { trocar: true });
  },
  // O conteúdo é trocado, então o foco vai para o título da tela (nunca cai no body).
  redesenha: () => mostra(history.state?.tela ?? telaAtual, true),
  telaDeErro(r, tentar) {
    return [
      titulo("Não carregou"),
      erro(r.erro === "sem_conexao" ? "Sem conexão com a internet. Confira o sinal e tente de novo." : frase(r)),
      botao("Tentar de novo", tentar, "cheio"),
    ];
  },
};

// "Ir para o conteúdo" só move o foco: seguir o endereço apagaria o estado da tela no histórico.
document.querySelector(".pular").addEventListener("click", (e) => {
  e.preventDefault();
  principal.focus();
});

addEventListener("popstate", (e) => { if (e.state?.tela) mostra(e.state.tela, true); });
// Outro link pessoal aberto nesta mesma aba muda só o fragmento, e o navegador não recarrega sozinho.
addEventListener("hashchange", () => {
  if (history.state?.tela) return; // voltar e avançar dentro da página
  const { c, convite } = Object.fromEntries(fragmento());
  if ((c && c !== estado.codigo) || (convite && convite !== estado.convite)) location.reload();
});

// Cabeçalho e rodapé só aparecem com o que veio da API: antes disso a página não mostra nome nenhum.
function identidade({ nome, titulo: profissao, crp }) {
  document.getElementById("marca-nome").textContent = nome;
  document.getElementById("marca-registro").textContent = `${profissao} · CRP ${crp}`;
  document.getElementById("rodape").replaceChildren(el("p", {}, `${nome}, ${profissao.toLowerCase()}, CRP ${crp}`));
  // Na marca "nome" não há símbolo: o cabeçalho mostra só o nome.
  if (rota === "nome") return;
  // O símbolo é um arquivo do próprio site; se não vier, a página segue sem ele.
  fetch("../marca/simbolos.json")
    .then((r) => r.json())
    .then((simbolos) => {
      const doc = new DOMParser().parseFromString(simbolos[rota].simples, "image/svg+xml");
      const svg = doc.documentElement;
      if (svg.nodeName !== "svg") return;
      svg.removeAttribute("role");
      svg.removeAttribute("aria-label");
      document.getElementById("simbolo").append(document.importNode(svg, true));
    })
    .catch(() => {});
}

async function comeca() {
  anuncia("");
  const r = await chama("GET", "/api/publico/config");
  if (!r.ok) {
    principal.replaceChildren(...app.telaDeErro(r, comeca));
    principal.querySelector("h1").focus({ preventScroll: true });
    return null;
  }
  estado.config = r.dados;
  identidade(r.dados.identidade);
  if (parametros.has("aviso")) return app.ir("aviso", { trocar: true });
  return app.ir(estado.codigo ? "pedido" : "quando", { trocar: true });
}

comeca();
