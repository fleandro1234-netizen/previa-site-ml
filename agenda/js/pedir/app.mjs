import { chama as chamaApi, emDemo } from "../api.mjs";
import { el, titulo, botao, erro, anuncia } from "./ui.mjs";
import { frase } from "./textos.mjs";
import { TELAS_PEDIR } from "./telas-pedir.mjs";
import { TELAS_ACOMPANHAR } from "./telas-acompanhar.mjs";

const parametros = new URLSearchParams(location.search);

const chama = parametros.has("ensaio")
  ? (await import("./ensaio.mjs")).criaEnsaio(parametros.get("caso"))
  : chamaApi;
const faixa = document.getElementById("faixa-ensaio");
if (emDemo()) faixa.textContent = "Demonstração: nada do que você preencher aqui é enviado.";
faixa.hidden = !emDemo() && !parametros.has("ensaio");

const fragmento = () => new URLSearchParams(location.hash.slice(1));
const doLink = {
  c: fragmento().get("c") ?? parametros.get("c"),
  convite: fragmento().get("convite") ?? parametros.get("convite"),
};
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
  horario: null,
  agenda: null,
  dados: { nome: "", whatsapp: "", conjuge: "" },
  consentiu: { privacidade: false, transferencia: false, ciencia: false },
  cienciaDe: null,
  recebido: null,
  aviso: null,
  codigo: doLink.c,
  pedido: null,
  opcao: null,
  enviado: null,
  remarcando: false,
};

function endereco(extra = {}) {
  const q = new URLSearchParams();
  const hash = new URLSearchParams();
  for (const k of ["ensaio", "demo", "caso"]) if (parametros.has(k)) q.set(k, parametros.get(k));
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
  if (h1) document.title = `${h1.textContent} | ${estado.config.identidade.marca}`;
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
  volta(reserva) {
    if (history.state?.passos) history.back();
    else app.ir(reserva, { trocar: true });
  },
  redesenha: () => mostra(history.state?.tela ?? telaAtual, true),
  telaDeErro(r, tentar) {
    return [
      titulo("Não carregou"),
      erro(r.erro === "sem_conexao" ? "Sem conexão com a internet. Confira o sinal e tente de novo." : frase(r)),
      botao("Tentar de novo", tentar, "cheio"),
    ];
  },
};

document.querySelector(".pular").addEventListener("click", (e) => {
  e.preventDefault();
  principal.focus();
});

addEventListener("popstate", (e) => { if (e.state?.tela) mostra(e.state.tela, true); });
addEventListener("hashchange", () => {
  if (history.state?.tela) return;
  const { c, convite } = Object.fromEntries(fragmento());
  if ((c && c !== estado.codigo) || (convite && convite !== estado.convite)) location.reload();
});

function identidade({ marca, titulo: profissao, crp }) {
  document.getElementById("marca-nome").textContent = marca;
  document.getElementById("marca-registro").textContent = `${profissao}, CRP ${crp}`;
  document.getElementById("rodape").textContent = `${marca}, ${profissao.toLowerCase()}, CRP ${crp}`;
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
