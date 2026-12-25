// Pedido de horário: convite, quando, quem, confira, enviado e o aviso completo.
import { el, titulo, botao, ligacao, voltar, erro, anuncia } from "./ui.mjs";
import { frase, FRASES, emAteDias } from "./textos.mjs";
import { confere, mostraWhatsApp, MENSAGENS } from "./validar.mjs";
import { listaDeDias, marcado, NOMES_FORMA } from "./comum.mjs";
import { criaVerificacao } from "./verificacao.mjs";

const passo = (n) => el("p", { class: "passo" }, `Passo ${n} de 3`);

// Voltar do navegador depois de enviar: mostra o envio, e a entrada do histórico passa a ser essa tela.
function jaEnviado(app) {
  history.replaceState({ ...history.state, tela: "enviado" }, "");
  return enviado(app);
}

function convite() {
  return [
    titulo("Horários por convite"),
    el("p", {}, "Os horários são abertos por convite. Se você recebeu um convite, abra o link que veio nele."),
    el("p", {}, FRASES.como_falar),
  ];
}

function depoisDoHorario(app) {
  const { dados } = app.estado;
  app.ir(Object.keys(confere(dados).erros).length ? "quem" : "confira");
}

async function quando(app) {
  const { estado } = app;
  if (estado.enviado) return jaEnviado(app);
  const { config } = estado;
  if (config.modo_pedido === "convite" && !estado.convite) return convite();

  const formas = config.modalidades;
  if (formas.length === 1) estado.modalidade = formas[0];

  const lista = el("div", {});
  async function preenche() {
    const forma = estado.modalidade;
    if (!forma) { lista.replaceChildren(el("p", { class: "apoio" }, "Escolha uma das duas formas para ver os dias.")); return; }
    lista.replaceChildren(el("p", {}, "Procurando horários…"));
    const caixa = await listaDeDias(app, forma, (h) => { estado.horario = h; depoisDoHorario(app); });
    if (caixa.textContent.includes(FRASES.so_por_convite)) { lista.replaceChildren(el("p", {}, FRASES.so_por_convite)); return; }
    if (forma !== estado.modalidade) return;
    const dica = caixa.querySelector(".escolha") && el("p", { class: "apoio" }, "Toque em um horário para continuar.");
    lista.replaceChildren(...[dica, caixa].filter(Boolean));
  }

  const teclas = formas.length > 1 && el("fieldset", { class: "formas" },
    el("legend", {}, "Como vocês preferem?"),
    formas.map((f) => el("button", {
      type: "button",
      class: "escolha",
      "aria-pressed": String(estado.modalidade === f),
      onclick: (e) => {
        if (estado.modalidade === f) return;
        estado.modalidade = f;
        estado.horario = null;
        for (const b of e.currentTarget.parentNode.querySelectorAll(".escolha")) b.setAttribute("aria-pressed", String(b === e.currentTarget));
        preenche();
      },
    }, NOMES_FORMA[f])));

  const nos = [
    passo(1),
    titulo("Escolha o horário"),
    estado.aviso && erro(estado.aviso),
    el("p", {}, `Cada horário dura ${config.duracao_min} minutos, no horário de Brasília.${formas.length === 1 ? ` O atendimento é ${NOMES_FORMA[formas[0]].toLowerCase()}.` : ""}`),
    teclas || null,
    lista,
  ];
  await preenche();
  return nos;
}

function campo(nome, rotulo, dica, atributos, valor) {
  const entrada = el("input", { id: nome, name: nome, type: "text", "aria-describedby": `${nome}-dica ${nome}-erro`, ...atributos });
  entrada.value = valor;
  return el("div", { class: "campo" },
    el("label", { for: nome }, rotulo),
    el("span", { class: "dica", id: `${nome}-dica` }, dica),
    entrada,
    el("span", { class: "erro", id: `${nome}-erro` }));
}

function marcaErros(formulario, erros) {
  let primeiro = null;
  for (const nome of ["nome", "whatsapp", "conjuge"]) {
    const entrada = formulario.elements[nome];
    const caixa = entrada.closest(".campo");
    const texto = erros[nome] ? MENSAGENS[nome][erros[nome]] || "Confira este campo." : "";
    caixa.toggleAttribute("data-erro", Boolean(texto));
    entrada.setAttribute("aria-invalid", String(Boolean(texto)));
    caixa.querySelector(".erro").textContent = texto;
    if (texto) primeiro ??= entrada;
  }
  return primeiro;
}

function quem(app) {
  const { estado } = app;
  if (estado.enviado) return jaEnviado(app);
  if (!estado.horario) { app.ir("quando", { trocar: true }); return null; }

  const formulario = el("form", { method: "post", novalidate: true },
    campo("nome", "Seu nome", "Como você quer que chamem você.", { autocomplete: "name", maxlength: "90" }, estado.dados.nome),
    campo("whatsapp", "Seu WhatsApp", "Com o DDD. É por ele que vem a confirmação.", { type: "tel", inputmode: "tel", autocomplete: "tel", maxlength: "25" }, estado.dados.whatsapp),
    campo("conjuge", "Primeiro nome do cônjuge (se quiser)", "Informe só se a outra pessoa souber deste pedido.", { autocomplete: "off", maxlength: "40" }, estado.dados.conjuge),
    el("button", { type: "submit", class: "botao cheio" }, "Conferir o pedido"));

  formulario.addEventListener("input", (e) => { estado.dados[e.target.name] = e.target.value; });
  formulario.addEventListener("submit", (e) => {
    e.preventDefault();
    for (const nome of Object.keys(estado.dados)) estado.dados[nome] = formulario.elements[nome].value;
    const primeiro = marcaErros(formulario, confere(estado.dados).erros);
    if (primeiro) primeiro.focus();
    else app.ir("confira");
  });
  if (estado.errosServidor) {
    marcaErros(formulario, estado.errosServidor);
    estado.errosServidor = null;
  }

  return [
    voltar(() => app.volta("quando")),
    passo(2),
    titulo("Quem está pedindo"),
    estado.aviso && erro(estado.aviso),
    el("p", {}, `Horário escolhido: ${estado.horario.rotulo}, às ${estado.horario.rotulo_hora}.`),
    formulario,
  ];
}

function item(app, rotulo, valor, destino, oQue) {
  return el("div", {},
    el("dl", { class: "item" }, el("dt", {}, rotulo), el("dd", {}, valor)),
    ligacao("Mudar", () => app.ir(destino), { "aria-label": `Mudar ${oQue}` }));
}

// Fica fora da tela: quem sai e volta enquanto envia não consegue mandar o pedido duas vezes.
let enviandoPedido = false;

function confira(app) {
  const { estado } = app;
  if (estado.enviado) return jaEnviado(app);
  if (!estado.horario) { app.ir("quando", { trocar: true }); return null; }
  const { erros, dados } = confere(estado.dados);
  if (Object.keys(erros).length) { app.ir("quem", { trocar: true }); return null; }

  const caixa = (id, texto) => {
    const marca = el("input", { type: "checkbox", id, name: id, "aria-describedby": "erro-consentimento", onchange: (e) => {
      estado.consentiu[id] = e.target.checked;
      e.target.closest(".marcar").removeAttribute("data-erro");
    } });
    marca.checked = estado.consentiu[id];
    return el("label", { class: "marcar" }, marca, el("span", {}, texto));
  };

  const { textos } = estado.config;
  // A terceira caixa só existe com o nome do cônjuge, e vale para aquele nome.
  if (estado.cienciaDe !== dados.conjuge) {
    estado.consentiu.ciencia = false;
    estado.cienciaDe = dados.conjuge;
  }
  const marcas = ["privacidade", "transferencia", ...(dados.conjuge ? ["ciencia"] : [])];
  const quantas = marcas.length === 3 ? "três" : "duas";

  const falhas = el("div", {});
  const erroMarcas = el("span", { class: "erro-campo", id: "erro-consentimento" });
  const alvo = el("div", {});
  const chave = estado.config.verificacao_chave;
  // A situação da verificação tem lugar próprio, para o envio não apagar o aviso de falha.
  const estadoRobos = el("div", { tabindex: "-1" });
  const tentarRobos = botao("Tentar carregar de novo", () => {
    verificacao.tentaDeNovo();
    estadoRobos.focus();
  }, "contorno cheio");
  const mostraRobos = (situacao) => {
    if (situacao === "falhou") {
      estadoRobos.replaceChildren(erro("A verificação de segurança não carregou. Confira a conexão. O que você escreveu continua aqui."), tentarRobos);
    } else if (situacao === "carregando") {
      estadoRobos.replaceChildren(el("p", {}, "Carregando a verificação de segurança…"));
    } else {
      // Carregou: se o foco estava no aviso que some, vai para o botão de enviar.
      const tinhaFoco = document.activeElement === estadoRobos;
      estadoRobos.replaceChildren();
      if (tinhaFoco) enviar.focus();
    }
  };
  const verificacao = chave ? criaVerificacao(chave, alvo, mostraRobos) : null;
  const enviar = el("button", { type: "submit", class: "botao cheio enviar" }, "Pedir este horário");
  if (estado.aviso) falhas.append(erro(estado.aviso));

  const formulario = el("form", { method: "post", novalidate: true },
    el("div", { class: "privacidade" },
      el("p", {}, textos.aviso_curto),
      ligacao("Ler o Aviso de Privacidade", () => app.ir("aviso"))),
    caixa("privacidade", textos.consentimento_privacidade),
    caixa("transferencia", textos.consentimento_transferencia),
    dados.conjuge ? caixa("ciencia", textos.consentimento_conjuge) : null,
    erroMarcas,
    alvo,
    estadoRobos,
    falhas,
    enviar);

  formulario.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (enviandoPedido) { anuncia("Ainda enviando o pedido."); return; }
    falhas.replaceChildren();
    const faltam = marcas.filter((id) => !estado.consentiu[id]);
    for (const id of marcas) formulario.elements[id].closest(".marcar").toggleAttribute("data-erro", faltam.includes(id));
    erroMarcas.textContent = faltam.length ? `Para pedir o horário, marque as ${quantas} caixas.` : "";
    if (faltam.length) { anuncia(erroMarcas.textContent); formulario.elements[faltam[0]].focus(); return; }
    if (verificacao && !verificacao.token()) {
      if (verificacao.situacao() === "falhou") {
        anuncia("A verificação de segurança não carregou.");
        tentarRobos.focus();
        return;
      }
      // Sem espera sem fim: junto do pedido de paciência vai a saída.
      falhas.replaceChildren(
        erro("Espere a verificação de segurança terminar e toque de novo. Se ela não terminar, carregue outra vez."),
        botao("Tentar carregar de novo", () => { falhas.replaceChildren(); verificacao.tentaDeNovo(); estadoRobos.focus(); }, "contorno cheio"));
      return;
    }
    enviandoPedido = true;
    enviar.setAttribute("aria-disabled", "true");
    enviar.textContent = "Enviando…";
    const r = await app.chama("POST", "/api/publico/pedidos", {
      nome: dados.nome,
      whatsapp: dados.whatsapp,
      ...(dados.conjuge ? { conjuge: dados.conjuge, ciencia_conjuge: true } : {}),
      modalidade: estado.modalidade,
      inicio: estado.horario.inicio,
      consentimento_privacidade: true,
      consentimento_transferencia: true,
      versao_texto: textos.versao,
      ...(estado.convite ? { convite: estado.convite } : {}),
      ...(verificacao ? { verificacao: verificacao.token() } : {}),
    });
    enviandoPedido = false;
    enviar.removeAttribute("aria-disabled");
    enviar.textContent = "Pedir este horário";
    // A pessoa saiu da tela enquanto enviava: um pedido aceito ainda precisa ser mostrado.
    if (r.ok) {
      estado.enviado = { codigo: r.dados.codigo, pedido: r.dados.pedido };
      estado.dados = { nome: "", whatsapp: "", conjuge: "" };
      estado.consentiu = { privacidade: false, transferencia: false, ciencia: false };
      // O endereço vira o link pessoal: quem recarregar a página não perde o pedido.
      app.ir("enviado", { trocar: true, url: app.endereco({ c: r.dados.codigo }) });
      return;
    }
    if (!formulario.isConnected) return;
    verificacao?.renova();
    if (r.erro === "horario_indisponivel") {
      estado.horario = null;
      estado.agenda = null;
      estado.aviso = FRASES.horario_indisponivel;
      app.ir("quando");
    } else if (r.erro === "validacao") {
      const campos = r.dados.campos || {};
      if (campos.nome || campos.whatsapp || campos.conjuge) {
        estado.errosServidor = campos;
        app.ir("quem");
      } else if (campos.inicio || campos.modalidade) {
        estado.horario = null;
        estado.agenda = null;
        estado.aviso = FRASES.horario_indisponivel;
        app.ir("quando");
      } else falhas.replaceChildren(erro("Não deu para enviar. Recarregue a página e tente de novo."));
    } else if (r.erro === "so_por_convite") {
      falhas.replaceChildren(erro(FRASES.so_por_convite));
    } else {
      falhas.replaceChildren(erro(frase(r)));
      enviar.focus();
    }
  });

  const h = estado.horario;
  return [
    voltar(() => app.volta("quem")),
    passo(3),
    titulo("Confira antes de pedir"),
    el("div", { class: "resumo" },
      item(app, "Dia", h.rotulo, "quando", "o dia"),
      item(app, "Hora", h.rotulo_hora, "quando", "a hora"),
      item(app, "Forma", NOMES_FORMA[estado.modalidade], "quando", "a forma"),
      item(app, "Nome", dados.nome, "quem", "o nome"),
      item(app, "WhatsApp", mostraWhatsApp(dados.whatsapp), "quem", "o WhatsApp"),
      dados.conjuge ? item(app, "Cônjuge", dados.conjuge, "quem", "o nome do cônjuge") : null),
    formulario,
  ];
}

export function linkPessoal(app, codigo) {
  const url = new URL(app.endereco({ c: codigo }), location.origin).href;
  const caixa = el("textarea", { class: "link-pessoal", id: "link", readonly: true, rows: "3", spellcheck: "false", translate: "no" });
  caixa.value = url;
  const retorno = el("p", { role: "status" });
  return el("div", { class: "bloco" },
    el("h2", {}, el("label", { for: "link" }, "Guarde o seu link")),
    el("p", {}, "É por ele que você acompanha, muda ou cancela. Copie e guarde em uma conversa sua. Não passe para outras pessoas."),
    caixa,
    el("div", { class: "botoes" },
      botao("Copiar link", async () => {
        try {
          await navigator.clipboard.writeText(url);
          retorno.textContent = "Link copiado.";
        } catch {
          caixa.select();
          retorno.textContent = document.execCommand?.("copy") ? "Link copiado." : "O link está selecionado. Segure o dedo sobre ele e toque em Copiar.";
        }
      })),
    retorno);
}

function enviado(app) {
  const { estado } = app;
  if (!estado.enviado) { app.ir("quando", { trocar: true }); return null; }
  const { codigo, pedido, remarcado } = estado.enviado;
  const confirmado = pedido.estado === "confirmado";
  return [
    titulo(remarcado ? "Pedido trocado" : "Pedido enviado"),
    el("p", {}, remarcado ? "O pedido anterior foi cancelado. O novo é:" : "Recebemos o seu pedido para:"),
    marcado(pedido.inicio, NOMES_FORMA[pedido.modalidade]),
    el("p", {}, el("strong", {}, confirmado ? "O novo horário já está confirmado." : `Aguarde a confirmação pelo WhatsApp ${emAteDias(estado.config.expira_pedido_h)}.`)),
    linkPessoal(app, codigo),
    el("p", {}, el("a", { class: "solta", href: app.endereco({ c: codigo }), onclick: (e) => {
      e.preventDefault();
      estado.codigo = codigo;
      app.ir("pedido", { url: app.endereco({ c: codigo }) });
    } }, "Ver a situação do pedido")),
  ];
}

function aviso(app) {
  return [
    voltar(() => app.volta("quando")),
    titulo("Aviso de Privacidade"),
    el("div", { class: "aviso-completo" },
      el("p", { class: "apoio" }, app.estado.config.textos.versao_rotulo),
      app.estado.config.textos.aviso_completo.map(([h, t]) => [el("h2", {}, h), el("p", {}, t)])),
    botao("Voltar", () => app.volta("quando"), "contorno cheio"),
  ];
}

export const TELAS_PEDIR = { quando, quem, confira, enviado, aviso };
