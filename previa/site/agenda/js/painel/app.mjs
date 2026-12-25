// Casca do painel: simbolo, rota visual, navegacao por endereco (#/tela/parametro).
import { chama, ENSAIO, quandoPerderSessao } from "./rede.mjs";
import { emDemo } from "../api.mjs";
import { el, troca, botao, frase } from "./ui.mjs";
import { entrar, primeiroAcesso } from "./telas/entrar.mjs";
import { inicio } from "./telas/inicio.mjs";
import { pedido, propor } from "./telas/pedido.mjs";
import { semana, marcar } from "./telas/semana.mjs";
import { horarios } from "./telas/horarios.mjs";
import { fechar } from "./telas/fechar.mjs";
import { mais, convites, calendario, registro } from "./telas/mais.mjs";
import { pessoas, apagar } from "./telas/pessoas.mjs";
import { privacidade } from "./telas/privacidade.mjs";
import { pedidos } from "./telas/pedidos.mjs";

const TELAS = {
  entrar: [entrar, null, "Entrar"],
  inicio: [inicio, "inicio", "Início"],
  pedido: [pedido, "inicio", "Pedido"],
  propor: [propor, "inicio", "Propor outro horário"],
  semana: [semana, "semana", "Semana"],
  marcar: [marcar, "semana", "Marcar um horário"],
  horarios: [horarios, "horarios", "Meus horários"],
  fechar: [fechar, "mais", "Fechar um dia"],
  mais: [mais, "mais", "Mais"],
  pedidos: [pedidos, "mais", "Todos os pedidos"],
  privacidade: [privacidade, "mais", "Pedidos sobre dados"],
  convites: [convites, "mais", "Convites"],
  pessoas: [pessoas, "mais", "Pessoas"],
  apagar: [apagar, "mais", "Apagar os dados"],
  calendario: [calendario, "mais", "Calendário do celular"],
  registro: [registro, "mais", "Registro de ações"],
};

const raiz = document.documentElement;
const consulta = new URLSearchParams(location.search);
const rota = consulta.get("rota");
if (["enlace", "moldura", "nome", "janela"].includes(rota)) raiz.dataset.rota = rota;
document.getElementById("marca-ensaio").hidden = !ENSAIO;
document.getElementById("faixa-demo").hidden = !emDemo();

const tela = document.getElementById("tela");
const barra = document.getElementById("barra");
let vez = 0;

async function simbolo() {
  if (raiz.dataset.rota === "nome") return; // marca só com o nome
  try {
    const todos = await (await fetch("../marca/simbolos.json")).json();
    const doc = new DOMParser().parseFromString(todos[raiz.dataset.rota].simples, "image/svg+xml");
    const svg = doc.documentElement;
    if (svg.nodeName !== "svg") return;
    svg.removeAttribute("role");
    svg.removeAttribute("aria-label");
    document.getElementById("simbolo").replaceChildren(document.importNode(svg, true));
  } catch { /* sem simbolo, a agenda funciona igual */ }
}

async function desenha() {
  const minha = ++vez;
  const [nome, ...resto] = location.hash.replace(/^#\//, "").split("/");
  const [funcao, secao, titulo] = TELAS[nome] || TELAS.inicio;
  barra.hidden = !secao;
  for (const a of barra.querySelectorAll("a")) {
    if (a.dataset.secao === secao) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  document.title = `${titulo} | Minha agenda`;
  const h1 = el("h1", { tabindex: "-1" }, titulo);
  const corpo = el("div", {}, el("p", {}, "Carregando."));
  troca(tela, h1, corpo);
  window.scrollTo(0, 0);
  const contexto = {
    parametro: resto.map(decodeURIComponent),
    titulo: (t) => { h1.textContent = t; },
    ainda: () => minha === vez,
    recarrega: desenha,
    falha(r) {
      troca(corpo, el("div", { class: "aviso erro", role: "alert" }, el("p", {}, frase(r))), botao("Tentar de novo", desenha));
    },
    mostra(...nos) {
      if (minha !== vez) return;
      troca(corpo, ...nos);
      /* se o que estava com o foco saiu da tela, o foco vai para o titulo */
      if (document.activeElement === document.body) h1.focus({ preventScroll: true });
    },
  };
  h1.focus({ preventScroll: true });
  try {
    await funcao(contexto);
  } catch (e) {
    console.error(e);
    if (minha === vez) contexto.falha({ erro: "erro" });
  }
}

export function vai(destino) {
  if (location.hash === destino) desenha();
  else location.hash = destino;
}

/* a pagina nunca fica escondida atras da barra, seja qual for o tamanho da letra */
new ResizeObserver(() => raiz.style.setProperty("--altura-barra", `${barra.offsetHeight}px`)).observe(barra);

quandoPerderSessao(() => { if (!location.hash.startsWith("#/entrar")) location.replace("#/entrar"); });
window.addEventListener("hashchange", desenha);

simbolo();
if (consulta.has("t")) {
  barra.hidden = true;
  const t = consulta.get("t");
  /* a licenca do primeiro acesso sai do endereco logo depois de lida, para nao ficar no historico */
  const limpa = new URL(location.href);
  limpa.searchParams.delete("t");
  history.replaceState(history.state, "", limpa);
  primeiroAcesso(t, tela);
} else {
  const s = await chama("GET", "/api/sessao");
  if (!s.ok || !s.dados.autenticado) history.replaceState(null, "", "#/entrar");
  else if (!location.hash || location.hash.startsWith("#/entrar")) history.replaceState(null, "", "#/inicio");
  desenha();
}
