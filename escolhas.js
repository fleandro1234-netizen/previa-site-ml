// Pagina de perguntas: guarda as respostas neste aparelho e monta o texto para enviar.
// Nada sai daqui sozinho: nao ha chamada de rede neste arquivo.
(() => {
  "use strict";
  const CHAVE = "escolhas-site-v1";
  const VOLTA = "escolhas-site-volta";
  const form = document.getElementById("escolhas");
  if (!form) return;
  const raiz = document.documentElement;
  const DESENHOS = { enlace: "Enlaçado", moldura: "Arco", nome: "Só o nome", janela: "Janela" };
  const ROTEIRO = [
    ["Quem assina o site", [["nome", "Nome de registro"], ["crp", "CRP"], ["foto", "Foto no site"]]],
    ["O desenho da marca", [["rota", "Desenho"]]],
    ["Sobre você", [["formacao", "Formação"], ["trajetoria", "Trajetória"], ["abordagem", "Abordagem"], ["palavra", "Uma palavra do Maurício"]]],
    ["Como você atende", [["modalidade", "Atendimento"], ["local", "Cidade e bairro"], ["plataforma", "Aplicativo do vídeo"],
      ["um_so", "Só um do casal no começo"], ["menores", "Crianças e adolescentes"],
      ["primeira", "Texto da primeira conversa"]]],
    ["A sua agenda", [["quem_pede", "Quem pode pedir horário"], ["semana", "Dias e períodos"],
      ["limite", "Atendimentos por semana"], ["regras", "Regras de horário do site"], ["aviso", "Aviso de pedido novo"]]],
    ["Contato e endereço", [["whatsapp", "WhatsApp do site"], ["email", "E-mail que você lê"],
      ["dominio", "Endereço do site"], ["encarregado", "Quem responde pelos dados"], ["mais", "Outras mudanças no site"]]],
  ];
  // O desenho já vem marcado e "outras mudanças" pode ficar em branco: nenhum dos dois entra na conta.
  const FORA_DA_CONTA = new Set(["rota", "mais"]);
  const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

  const bloco = (campo) => form.querySelector('.pergunta[data-campo="' + campo + '"]');
  const marcados = (nome) => [...form.querySelectorAll('input[type="checkbox"][name="' + nome + '"]:checked')].map((i) => i.value);

  function bruto(nome) {
    const el = form.elements[nome];
    if (!el) return "";
    return String(el.value || "").trim();
  }

  // Resposta de um campo: o texto que vai na mensagem e se ela está completa.
  function resposta(campo) {
    if (campo === "semana") {
      const pares = marcados("semana").map((v) => v.split("|"));
      const grade = DIAS.filter((d) => pares.some((m) => m[0] === d))
        .map((d) => d + ": " + pares.filter((m) => m[0] === d).map((m) => m[1]).join(", ")).join("; ");
      const obs = bruto("semana_extra");
      const texto = [grade, obs].filter(Boolean).join(". ");
      return { texto, completa: Boolean(texto) };
    }
    if (campo === "aviso") {
      const texto = marcados("aviso").join(", ");
      return { texto, completa: Boolean(texto) };
    }
    if (campo === "rota") return { texto: DESENHOS[bruto("rota")] || "", completa: true };
    if (campo === "whatsapp") {
      const numero = bruto("whatsapp");
      const texto = marcados("whatsapp_sem").length ? "Não mostrar no site" + (numero ? ". Número: " + numero : "") : numero;
      return { texto, completa: Boolean(texto) };
    }
    const valor = bruto(campo);
    if (!valor) return { texto: "", completa: false };
    const extra = form.querySelector('.extra[data-mostra-se^="' + campo + '="]');
    if (!extra || extra.hidden) return { texto: valor, completa: true };
    const complemento = bruto(campo + "_extra");
    return complemento
      ? { texto: valor + ": " + complemento, completa: true }
      : { texto: valor + " (faltou escrever o quê)", completa: false };
  }

  // Mostra e esconde o que depende de outra resposta.
  function condicoes() {
    form.querySelectorAll("[data-mostra-se]").forEach((el) => {
      const [campo, valores] = el.dataset.mostraSe.split("=");
      el.hidden = !valores.split("|").includes(bruto(campo));
    });
    form.querySelectorAll("[data-esconde-se]").forEach((el) => {
      const [campo, valores] = el.dataset.escondeSe.split("=");
      el.hidden = valores.split("|").includes(bruto(campo));
    });
  }

  function texto() {
    const hoje = new Date().toLocaleDateString("pt-BR");
    const linhas = ["Respostas do Maurício para o site (" + hoje + ")"];
    const faltam = [];
    for (const [titulo, campos] of ROTEIRO) {
      const prontas = [];
      for (const [campo, rotulo] of campos) {
        const b = bloco(campo);
        if (!b || b.hidden) continue;
        const r = resposta(campo);
        if (r.texto) prontas.push("- " + rotulo + ": " + r.texto);
        else if (!FORA_DA_CONTA.has(campo)) faltam.push(rotulo);
      }
      if (prontas.length) linhas.push("", titulo, ...prontas);
    }
    if (faltam.length) linhas.push("", "Ficou para depois: " + faltam.join("; ") + ".");
    return linhas.join("\n");
  }

  function andamento() {
    let total = 0;
    let feitas = 0;
    for (const [, campos] of ROTEIRO) {
      for (const [campo] of campos) {
        const b = bloco(campo);
        if (!b || b.hidden || FORA_DA_CONTA.has(campo)) continue;
        total += 1;
        if (resposta(campo).completa) feitas += 1;
      }
    }
    document.getElementById("conta").textContent = feitas + " de " + total + " respondidas";
  }

  function desenho() {
    const rota = bruto("rota");
    if (!DESENHOS[rota]) return;
    raiz.dataset.rota = rota;
    document.querySelectorAll("a[data-ver]").forEach((a) => {
      const aba = a.dataset.ver;
      a.setAttribute("href", "previa/index.html?rota=" + rota + (aba === "site" ? "" : "#" + aba));
    });
  }

  function guarda() {
    const campos = {};
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.type === "radio") { if (el.checked) campos[el.name] = el.value; }
      else if (el.type === "checkbox") { if (el.checked) (campos[el.name] = campos[el.name] || []).push(el.value); }
      else if (el.value) campos[el.name] = el.value;
    }
    try { localStorage.setItem(CHAVE, JSON.stringify({ v: 1, campos })); } catch { /* sem armazenamento: segue sem guardar */ }
  }

  function recupera() {
    let dados = null;
    try { dados = JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch { dados = null; }
    if (!dados || dados.v !== 1 || typeof dados.campos !== "object" || !dados.campos) return;
    for (const el of form.elements) {
      if (!el.name || !(el.name in dados.campos)) continue;
      const v = dados.campos[el.name];
      if (el.type === "radio") el.checked = v === el.value;
      else if (el.type === "checkbox") el.checked = Array.isArray(v) && v.includes(el.value);
      else if (typeof v === "string") el.value = v;
    }
  }

  const resumo = document.getElementById("resumo");
  const estado = document.getElementById("estado");
  const apagado = document.getElementById("estado-apagar");
  function atualiza() {
    condicoes();
    desenho();
    andamento();
    resumo.textContent = texto();
  }

  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", () => { atualiza(); guarda(); estado.textContent = ""; apagado.textContent = ""; });
  form.addEventListener("change", () => { atualiza(); guarda(); });

  // Quem sai para ver o site volta ao ponto em que estava.
  document.querySelectorAll("a[data-ver]").forEach((a) => a.addEventListener("click", () => {
    try { sessionStorage.setItem(VOLTA, String(Math.round(scrollY))); } catch { /* volta ao começo */ }
  }));
  function retoma() {
    let y = null;
    try { y = sessionStorage.getItem(VOLTA); sessionStorage.removeItem(VOLTA); } catch { y = null; }
    if (y !== null && Number(y) > 0) scrollTo({ top: Number(y), behavior: "instant" });
  }

  // Enviar: a lista de aplicativos do proprio celular. Sem ela, fica so o copiar.
  const enviar = document.getElementById("enviar-botao");
  const copiar = document.getElementById("copiar-botao");
  if (typeof navigator.share === "function") {
    enviar.hidden = false;
    document.getElementById("como-enviar").textContent =
      "Enviar abre a lista de aplicativos do celular. Escolha o WhatsApp e a conversa de quem lhe mandou esta página.";
    enviar.addEventListener("click", async () => {
      try {
        await navigator.share({ text: texto() });
        estado.textContent = "Texto entregue ao aplicativo. Confira na conversa se a mensagem foi enviada.";
      } catch (erro) {
        estado.textContent = erro && erro.name === "AbortError"
          ? "Envio cancelado. As respostas continuam guardadas aqui."
          : "Não deu para abrir a lista de aplicativos. Use o botão de copiar.";
      }
    });
  }

  async function copia() {
    const t = texto();
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = t;
      area.setAttribute("readonly", "");
      area.className = "pular";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      area.remove();
      return ok;
    }
  }
  let volta = 0;
  copiar.addEventListener("click", async () => {
    const ok = await copia();
    estado.textContent = ok
      ? "Respostas copiadas. Abra o WhatsApp, toque na conversa e cole."
      : "Não deu para copiar sozinho. Toque no texto acima, selecione tudo e copie.";
    if (!ok) return;
    copiar.textContent = "Copiado";
    clearTimeout(volta);
    volta = setTimeout(() => { copiar.textContent = "Copiar as respostas"; }, 4000);
  });

  // Apagar pede dois toques.
  const apagar = document.getElementById("apagar-botao");
  let prazo = 0;
  apagar.addEventListener("click", () => {
    if (!apagar.classList.contains("certeza")) {
      apagar.classList.add("certeza");
      apagar.textContent = "Toque de novo para apagar tudo";
      prazo = setTimeout(() => {
        apagar.classList.remove("certeza");
        apagar.textContent = "Apagar as respostas deste aparelho";
      }, 6000);
      return;
    }
    clearTimeout(prazo);
    try { localStorage.removeItem(CHAVE); } catch { /* nada guardado */ }
    form.reset();
    apagar.classList.remove("certeza");
    apagar.textContent = "Apagar as respostas deste aparelho";
    atualiza();
    estado.textContent = "";
    apagado.textContent = "Respostas apagadas deste aparelho.";
  });

  recupera();
  atualiza();
  retoma();
})();
