// Montagem da pagina. Todo texto entra por textContent (createTextNode), nunca por innerHTML.

export function el(tag, atributos = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos || {})) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (nome.startsWith("on")) no.addEventListener(nome.slice(2), valor);
    else if (nome === "class") no.className = valor;
    else if (nome === "value") no.value = valor;
    else no.setAttribute(nome, valor === true ? "" : String(valor));
  }
  junta(no, filhos);
  return no;
}

export function junta(no, filhos) {
  for (const f of filhos.flat(Infinity)) {
    if (f === undefined || f === null || f === false) continue;
    no.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return no;
}

export function troca(no, ...filhos) {
  no.replaceChildren();
  return junta(no, filhos);
}

/* botao que nao aceita dois toques enquanto a resposta nao chega */
export function botao(texto, acao, classe = "", extra = {}) {
  const b = el("button", { type: "button", class: `botao ${classe}`.trim(), ...extra }, texto);
  b.addEventListener("click", async () => {
    if (b.getAttribute("aria-busy")) return;
    b.setAttribute("aria-busy", "true");
    try { await acao(b); } finally { b.removeAttribute("aria-busy"); }
  });
  return b;
}

/* um toque, um envio: o formulario ignora novos envios ate a resposta chegar. A chave vale para a pagina toda,
   entao sair da tela e voltar no meio do envio tambem nao manda duas vezes */
const emEnvio = new Set();
export function aoEnviar(formulario, chave, acao) {
  formulario.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (emEnvio.has(chave)) return;
    emEnvio.add(chave);
    const b = formulario.querySelector("[type=submit]");
    b.setAttribute("aria-busy", "true");
    b.setAttribute("aria-disabled", "true");
    try {
      await acao();
    } finally {
      emEnvio.delete(chave);
      b.removeAttribute("aria-busy");
      b.removeAttribute("aria-disabled");
    }
  });
}

export const linkBotao = (texto, href, classe = "", externo = false) =>
  el("a", { class: `botao ${classe}`.trim(), href, target: externo ? "_blank" : null, rel: externo ? "noopener noreferrer" : null }, texto);

export const voltar = (href, texto) => el("a", { class: "voltar", href }, `Voltar para ${texto}`);

export function campo(rotulo, atributos, dica) {
  const entrada = el("input", atributos);
  const caixa = el("label", { class: "campo" }, el("span", {}, rotulo, dica && el("span", { class: "dica" }, dica)), entrada);
  return { caixa, entrada, erro(mensagem) {
    caixa.querySelector(".erro")?.remove();
    caixa.toggleAttribute("data-erro", Boolean(mensagem));
    entrada.setAttribute("aria-invalid", mensagem ? "true" : "false");
    if (mensagem) caixa.append(el("span", { class: "erro", role: "alert" }, mensagem));
  } };
}

/* escolha em botoes visiveis. varios=true marca mais de um; senao um so */
export function escolhas(titulo, opcoes, inicial, aoMudar, { varios = false, classe = "" } = {}) {
  let atual = varios ? [...inicial] : inicial;
  const lista = opcoes.map(([valor, texto]) => {
    const b = el("button", { type: "button", class: "escolha" }, texto);
    b.addEventListener("click", () => {
      if (varios) atual = atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor];
      else atual = valor;
      pinta();
      aoMudar(varios ? [...atual] : atual);
    });
    return [valor, b];
  });
  const pinta = () => lista.forEach(([v, b]) => b.setAttribute("aria-pressed", String(varios ? atual.includes(v) : atual === v)));
  pinta();
  return el("fieldset", {}, el("legend", {}, titulo), el("div", { class: `escolhas ${classe}`.trim() }, lista.map(([, b]) => b)));
}

export function aviso(texto, tipo = "") {
  return el("div", { class: `aviso ${tipo}`.trim(), role: tipo === "erro" ? "alert" : "status" }, el("p", { style: null }, texto));
}

const FRASES = {
  sem_conexao: "Sem internet. Confira a conexão e tente de novo.",
  horario_indisponivel: "Esse horário não está mais livre. Escolha outro.",
  nao_da_para_desfazer: "Não dá mais para desfazer.",
  muitas_tentativas: "Muitas tentativas. Espere 15 minutos e tente de novo.",
  validacao: "Confira os campos marcados.",
  sem_sessao: "Sua entrada venceu. Entre de novo.",
  nao_encontrado: "Não encontrei. Volte ao Início.",
  transicao_invalida: "Esse pedido já mudou. Volte ao Início e abra de novo.",
  ainda_nao_aconteceu: "O horário ainda não chegou.",
  em_envio: "Ainda estou enviando. Espere um instante.",
};
export const frase = (r) => FRASES[r.erro] || "Não deu certo. Tente de novo.";

const CAMPOS = {
  obrigatorio: "Preencha este campo.",
  curto: "Está curto demais.",
  longo: "Está comprido demais.",
  texto_longo: "Use no máximo 200 letras.",
  caracter_invalido: "Use só letras.",
  telefone_invalido: "Escreva o DDD e o número. Exemplo: 11\u00a091234\u00a05678",
  so_primeiro_nome: "Escreva só o primeiro nome.",
  modalidade_invalida: "Marque presencial, on-line ou os dois.",
  data_invalida: "Confira a data e a hora.",
  faixa_invertida: "O fim precisa ser depois do começo.",
  faixa_curta: "Este intervalo é menor que o tempo de um horário.",
  faixas_sobrepostas: "Dois intervalos deste dia se cruzam.",
  fora_do_limite: "Valor fora do permitido.",
};
export const fraseCampo = (codigo) => CAMPOS[codigo] || "Confira este campo.";

export async function copia(texto, botaoUsado) {
  const original = botaoUsado.textContent;
  try {
    await navigator.clipboard.writeText(texto);
    botaoUsado.textContent = "Copiado";
  } catch {
    botaoUsado.textContent = "Não copiou. Segure o texto e copie.";
  }
  setTimeout(() => { botaoUsado.textContent = original; }, 3000);
}

export const linkWhatsApp = (numero, texto) =>
  `https://wa.me/${String(numero || "").replace(/\D/g, "")}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

/* link que vem da API so vira botao se for mesmo do WhatsApp */
export const eWhatsApp = (href) => typeof href === "string" && href.startsWith("https://wa.me/");
export const botaoWhatsApp = (texto, href, classe = "") => (eWhatsApp(href) ? linkBotao(texto, href, classe, true) : null);

export function telefone(numero) {
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(numero || "");
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : numero;
}

export const nomes = (p) => (p.conjuge ? `${p.nome} e ${p.conjuge}` : p.nome);
export const modalidade = (m) => (m === "online" ? "On-line" : "Presencial");
export function situacao(p) {
  const tipo = p.estado === "confirmado" ? "confirmado" : p.estado === "aguardando" || p.estado === "proposto" ? "aguardando" : "encerrado";
  return el("span", { class: `situacao ${tipo}` }, p.rotulo_estado || p.estado);
}
