// Meus horarios: a semana que se repete e as regras. Um botao Guardar so.
import { chama } from "../rede.mjs";
import { el, troca, botao, campo, escolhas, aviso, frase, fraseCampo, situacao, nomes } from "../ui.mjs";
import { hoje, maisDias, diaDaSemana, rotuloDia, rotuloHora, horaDe, maiuscula } from "../datas.mjs";

const DIAS = [["1", "Segunda-feira"], ["2", "Terça-feira"], ["3", "Quarta-feira"], ["4", "Quinta-feira"], ["5", "Sexta-feira"], ["6", "Sábado"], ["0", "Domingo"]];
/* mudancas ainda nao guardadas sobrevivem a troca de tela */
let rascunho = null;

const minutos = (h) => (h ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3)) : NaN);

/* a API diz que a semana esta errada; aqui se acha em qual dia e em qual intervalo */
function achaFaixa(semana, codigo, duracao) {
  for (const [dia] of DIAS) {
    const fs = semana[dia];
    for (let i = 0; i < fs.length; i++) {
      const tamanho = minutos(fs[i].fim) - minutos(fs[i].inicio);
      if (codigo === "faixa_invertida" && tamanho <= 0) return [dia, i];
      if (codigo === "faixa_curta" && tamanho < duracao) return [dia, i];
      if (codigo === "modalidade_invalida" && !fs[i].modalidades.length) return [dia, i];
      if (codigo === "fora_do_limite" && Number.isNaN(tamanho)) return [dia, i];
      if (codigo === "faixas_sobrepostas" && fs.some((o, j) => j !== i && o.inicio <= fs[i].inicio && fs[i].inicio < o.fim)) return [dia, i];
    }
  }
  return null;
}

function limpaErro(entrada) {
  const faixa = entrada.closest(".faixa");
  faixa.removeAttribute("data-erro");
  faixa.querySelector(".erro-campo").textContent = "";
}

/* opcoes em botoes; o valor atual entra mesmo que nao esteja na lista */
function numeros(titulo, base, atual, texto, aoMudar) {
  const valores = base.includes(atual) ? base : [...base, atual].sort((a, b) => (a ?? 999) - (b ?? 999));
  return escolhas(titulo, valores.map((v) => [v, texto(v)]), atual, aoMudar);
}
const horas = (h) => (h === 0 ? "Sem aviso" : h % 24 === 0 ? `${h / 24} ${h === 24 ? "dia" : "dias"}` : `${h} horas`);

export async function horarios(c) {
  if (!rascunho) {
    const r = await chama("GET", "/api/painel/ajustes");
    if (!r.ok) return c.falha(r);
    rascunho = { a: structuredClone(r.dados.ajustes), mudou: false };
  }
  const a = rascunho.a;
  const estado = el("p", { role: "status" });
  const recado = el("div");
  const marcaMudanca = () => {
    rascunho.mudou = true;
    estado.textContent = "Há mudanças não guardadas.";
    descartar.hidden = false;
    troca(recado);
  };
  const erros = new Map();
  const comErro = (chave, no) => {
    const e = el("span", { class: "erro-campo", role: "alert" });
    erros.set(chave, e);
    return el("div", {}, no, e);
  };

  const cartoes = new Map();
  function desenhaDia(dia, nomeDia) {
    const faixas = a.semana[dia];
    const caixa = cartoes.get(dia);
    troca(caixa,
      el("div", { class: "dia-cabeca" }, el("h3", {}, nomeDia), !faixas.length && el("p", { class: "apoio" }, "Não atendo")),
      faixas.map((f, i) => {
        const de = campo("Começa", { type: "time", value: f.inicio, step: 300, "aria-label": `${nomeDia}, começa` });
        const ate = campo("Termina", { type: "time", value: f.fim, step: 300, "aria-label": `${nomeDia}, termina` });
        de.entrada.addEventListener("input", (e) => { f.inicio = de.entrada.value; limpaErro(e.target); marcaMudanca(); });
        ate.entrada.addEventListener("input", (e) => { f.fim = ate.entrada.value; limpaErro(e.target); marcaMudanca(); });
        const como = escolhas(el("span", { class: "so-leitor" }, `${nomeDia}, como atende`), [["presencial", "Presencial"], ["online", "On-line"]], f.modalidades,
          (v) => { f.modalidades = v; marcaMudanca(); }, { varios: true });
        return el("div", { class: "faixa", "data-i": i },
          el("div", { class: "de-ate" }, de.caixa, ate.caixa), como,
          el("span", { class: "erro-campo", role: "alert" }),
          botao("Tirar este intervalo", () => {
            faixas.splice(i, 1);
            marcaMudanca();
            desenhaDia(dia, nomeDia);
            caixa.querySelector(".acrescentar").focus();
          }, "calmo", { "aria-label": `Tirar intervalo de ${nomeDia}` }));
      }),
      botao(faixas.length ? "Acrescentar intervalo" : "Acrescentar horário", () => {
        const ultimo = faixas.at(-1);
        const ini = ultimo ? Math.min(minutos(ultimo.fim) || 540, 21 * 60) : 19 * 60;
        const txt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
        faixas.push({ inicio: txt(ini), fim: txt(Math.min(ini + 120, 23 * 60)), modalidades: ["presencial", "online"] });
        marcaMudanca();
        desenhaDia(dia, nomeDia);
        caixa.querySelectorAll("input[type=time]")[(faixas.length - 1) * 2].focus();
      }, "contorno acrescentar", { "aria-label": `Acrescentar horário em ${nomeDia}` }));
  }
  DIAS.forEach(([d, n]) => { cartoes.set(d, el("section", { class: "dia" })); desenhaDia(d, n); });

  const muda = (chave) => (v) => { a[chave] = v; marcaMudanca(); };
  const local = campo("Local do atendimento presencial", { type: "text", maxlength: 200, value: a.local_presencial }, "O casal só vê depois de confirmado");
  local.entrada.addEventListener("input", () => muda("local_presencial")(local.entrada.value));
  const linkOnline = campo("Link do atendimento on-line", { type: "text", inputmode: "url", maxlength: 200, value: a.link_online, autocapitalize: "off", spellcheck: "false" }, "O casal só vê depois de confirmado");
  linkOnline.entrada.addEventListener("input", () => muda("link_online")(linkOnline.entrada.value));

  const descartar = botao("Desfazer as mudanças", () => { rascunho = null; c.recarrega(); }, "calmo cheio");
  descartar.hidden = !rascunho.mudou;
  estado.textContent = rascunho.mudou ? "Há mudanças não guardadas." : "";

  async function guardar() {
    erros.forEach((e) => { e.textContent = ""; });
    document.querySelectorAll(".faixa").forEach((f) => { f.removeAttribute("data-erro"); f.querySelector(".erro-campo").textContent = ""; });
    troca(recado);
    const envio = structuredClone(a);
    const usadas = Object.values(envio.semana).flat().flatMap((f) => f.modalidades);
    envio.modalidades = [...new Set([...envio.modalidades, ...usadas])];
    const r = await chama("PUT", "/api/painel/ajustes", envio);
    if (!r.ok) {
      let alvo = null;
      for (const [chave, codigo] of Object.entries(r.dados.campos || {})) {
        if (chave === "semana") {
          const onde = achaFaixa(a.semana, codigo, a.duracao_min);
          const faixa = onde && cartoes.get(onde[0]).querySelector(`.faixa[data-i="${onde[1]}"]`);
          if (faixa) {
            faixa.setAttribute("data-erro", "");
            faixa.querySelector(".erro-campo").textContent = fraseCampo(codigo);
            alvo ||= faixa;
            continue;
          }
        }
        const e = erros.get(chave);
        if (e) { e.textContent = fraseCampo(codigo); alvo ||= e.parentElement; }
        else troca(recado, aviso(`${fraseCampo(codigo)} (${chave})`, "erro"));
      }
      estado.textContent = r.erro === "validacao" ? "Não guardei. Corrija o que está marcado." : frase(r);
      if (alvo) {
        alvo.scrollIntoView({ block: "center" });
        (alvo.querySelector("input, button"))?.focus({ preventScroll: true });
      }
      return;
    }
    rascunho = null;
    await resumo(c);
  }

  c.mostra(
    el("h2", {}, "A minha semana"),
    el("div", {}, DIAS.map(([d]) => cartoes.get(d))),
    comErro("semana", null),
    el("hr", { class: "fio" }),
    el("h2", {}, "Cada horário"),
    comErro("duracao_min", numeros("Quanto dura", [45, 50, 60, 75, 90], a.duracao_min, (v) => `${v} min`, muda("duracao_min"))),
    comErro("intervalo_min", numeros("Descanso entre um e outro", [0, 10, 15, 30], a.intervalo_min, (v) => (v ? `${v} min` : "Nenhum"), muda("intervalo_min"))),
    el("h2", {}, "Limites"),
    comErro("limite_dia", numeros("No máximo por dia", [1, 2, 3, 4, 5, 6, null], a.limite_dia, (v) => (v === null ? "Sem limite" : String(v)), muda("limite_dia"))),
    comErro("limite_semana", numeros("No máximo por semana", [2, 4, 6, 8, 10, 12, null], a.limite_semana, (v) => (v === null ? "Sem limite" : String(v)), muda("limite_semana"))),
    el("hr", { class: "fio" }),
    el("h2", {}, "Pedidos do casal"),
    comErro("expira_pedido_h", numeros("Prazo para responder um pedido", [24, 48, 72, 120, 168], a.expira_pedido_h, (v) => (v === 24 ? "1 dia" : `${v / 24} dias`), muda("expira_pedido_h"))),
    comErro("antecedencia_min_h", numeros("Pedir com pelo menos quanto tempo antes", [0, 12, 24, 48, 72, 168], a.antecedencia_min_h, horas, muda("antecedencia_min_h"))),
    comErro("antecedencia_max_dias", numeros("Pedir para até quanto tempo à frente", [14, 30, 45, 60, 90], a.antecedencia_max_dias, (v) => `${v} dias`, muda("antecedencia_max_dias"))),
    comErro("modo_pedido", escolhas("Quem pode pedir", [["aberto", "Qualquer pessoa pelo site"], ["convite", "Só com convite"]], a.modo_pedido, muda("modo_pedido"), { classe: "uma" })),
    comErro("prazo_cancelar_h", numeros("O casal cancela sozinho até quanto tempo antes", [0, 12, 24, 48, 72], a.prazo_cancelar_h, (v) => (v ? horas(v) : "Até a hora"), muda("prazo_cancelar_h"))),
    comErro("feriados_fechados", escolhas("Feriados nacionais", [[true, "Não atendo"], [false, "Atendo"]], a.feriados_fechados, muda("feriados_fechados"), { classe: "duas" })),
    el("hr", { class: "fio" }),
    el("h2", {}, "Onde"),
    comErro("local_presencial", local.caixa),
    comErro("link_online", linkOnline.caixa),
    el("div", { class: "guardar" }, estado, recado, botao("Guardar", guardar)),
    descartar,
  );
}

/* depois de guardar: a proxima semana, de segunda a domingo */
async function resumo(c) {
  const segunda = maisDias(hoje(), ((8 - diaDaSemana(hoje())) % 7) || 7);
  const r = await chama("GET", `/api/painel/agenda?de=${segunda}&ate=${maisDias(segunda, 6)}`);
  const linhas = r.ok && el("ul", { class: "linhas" }, r.dados.dias.map((d) => el("li", {},
    el("strong", {}, maiuscula(d.rotulo || rotuloDia(d.data))),
    d.pedidos.filter((p) => p.estado === "confirmado" || p.estado === "aguardando").map((p) => el("div", {}, `${horaDe(p.inicio)}, ${nomes(p)}. `, situacao(p))),
    el("div", {}, d.livres.length ? `Livre: ${d.livres.map((h) => rotuloHora(h.hora)).join(", ")}` : d.feriado && d.fechado ? `Fechado: ${d.feriado}` : d.fechado ? "Fechado" : "Sem horário livre"))));
  c.titulo("Guardado");
  c.mostra(
    el("p", { role: "status" }, "Com isso, sua próxima semana fica assim:"),
    linhas || el("p", {}, "Guardei, mas não consegui mostrar a semana agora."),
    el("div", { class: "botoes pilha" },
      botao("Voltar para Meus horários", () => c.recarrega(), "contorno cheio"),
      el("a", { class: "botao cheio", href: "#/inicio" }, "Ir para o Início")),
  );
  window.scrollTo(0, 0);
}
