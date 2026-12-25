// Acompanhar pelo link pessoal: situação, escolher, remarcar, cancelar e os pedidos sobre os dados.
// Troca de um horário já confirmado: o horário atual continua valendo até o profissional aceitar o novo, e o link
// é o mesmo antes e depois. A API manda a troca dentro do pedido, em `troca`.
import { el, titulo, botao, voltar, erro, anuncia } from "./ui.mjs";
import { frase, FRASES, emAteDias } from "./textos.mjs";
import { listaDeDias, marcado, NOMES_FORMA } from "./comum.mjs";
import { rotuloCompleto } from "./datas.mjs";

const AGUARDANDO = ["aguardando", "proposto"];

async function carrega(app) {
  const r = await app.chama("GET", "/api/publico/pedido", undefined, { "X-Codigo": encodeURIComponent(app.estado.codigo) });
  if (r.ok) app.estado.pedido = r.dados.pedido;
  return r;
}

// Envia uma ação; se falhar, mostra a frase ao lado dos botões. Trava enquanto envia.
// Se o horário não serve mais, vai para "aoRecusar" (ou redesenha a própria tela) com a frase no alto.
let ocupado = false;
async function acao(app, botaoTocado, falhas, rota, corpo, aoDarCerto, aoRecusar) {
  if (ocupado) return;
  ocupado = true;
  botaoTocado.setAttribute("aria-disabled", "true");
  falhas.replaceChildren();
  anuncia("Enviando…");
  let r;
  try {
    r = await app.chama("POST", rota, corpo);
  } finally {
    ocupado = false;
    botaoTocado.removeAttribute("aria-disabled");
  }
  if (r.ok) return aoDarCerto(r);
  if (r.erro === "horario_indisponivel" || r.erro === "fora_do_prazo") {
    app.estado.aviso = frase(r);
    app.estado.agenda = null;
    const segue = aoRecusar ? aoRecusar(r) : app.redesenha();
    return segue.then(() => anuncia(frase(r)));
  }
  falhas.replaceChildren(erro(frase(r)));
}

function seusDados(app) {
  return el("div", { class: "bloco" },
    el("h2", {}, "Seus dados"),
    el("p", {}, "Você pode pedir uma cópia do que guardamos, pedir para apagar ou retirar a sua autorização."),
    el("div", { class: "botoes" },
      botao("Pedir cópia", () => app.ir("copia"), "calmo"),
      botao("Pedir para apagar", () => app.ir("apagar"), "calmo"),
      botao("Retirar minha autorização", () => app.ir("revogar"), "calmo")));
}

// O que o casal vê junto do horário confirmado quando há troca pedida, proposta no lugar ou que não deu certo.
function caixaDaTroca(app, p) {
  const { estado } = app;
  const t = p.troca;
  if (!t) return null;
  if (t.estado === "aguardando") {
    return el("div", { class: "aviso troca" },
      el("h2", {}, "Troca pedida"),
      el("p", {}, `Você pediu para trocar para ${t.rotulo}.`),
      el("p", {}, el("strong", {}, "O horário acima continua valendo até a troca ser confirmada.")),
      el("p", {}, `A resposta chega pelo WhatsApp ${emAteDias(estado.config.expira_pedido_h)}. Se não for possível, nada muda.`),
      el("div", { class: "botoes" }, botao("Desistir da troca", () => app.ir("desistir"), "contorno")));
  }
  if (t.estado === "proposto") {
    return el("div", { class: "aviso troca" },
      el("h2", {}, "Troca: há outros horários"),
      el("p", {}, `Não foi possível trocar para ${t.rotulo}. No lugar, há estes horários:`),
      el("ul", { class: "opcoes" }, t.opcoes.map((o) => el("li", {}, el("button", {
        type: "button", class: "escolha",
        onclick: () => { estado.opcao = o; app.ir("escolher"); },
      }, o.rotulo)))),
      el("p", {}, el("strong", {}, "Enquanto você não escolher, o horário acima continua valendo.")),
      el("div", { class: "botoes" }, botao("Nenhum serve: manter o horário atual", () => app.ir("desistir"), "contorno")));
  }
  return el("div", { class: "aviso troca" },
    el("p", {}, t.estado === "expirado"
      ? `A troca para ${t.rotulo} ficou sem resposta dentro do prazo.`
      : `Não foi possível trocar para ${t.rotulo}.`),
    el("p", {}, el("strong", {}, "O horário acima continua confirmado.")));
}

async function pedido(app) {
  const { estado } = app;
  const r = await carrega(app);
  if (!r.ok) {
    if (r.status === 404) {
      return [titulo("Pedido não encontrado"), el("p", {}, FRASES.nao_encontrado),
        el("p", {}, FRASES.como_falar),
        el("p", {}, el("a", { class: "solta", href: app.endereco() }, "Pedir um horário"))];
    }
    return app.telaDeErro(r, () => app.redesenha());
  }
  const p = estado.pedido;
  const c = estado.codigo;
  estado.remarcando = false;
  const falhas = el("div", {});
  const nos = [titulo("Seu pedido")];
  if (estado.aviso) nos.push(erro(estado.aviso));
  const classe = p.estado === "confirmado" ? "confirmado" : AGUARDANDO.includes(p.estado) ? "aguardando" : "encerrado";
  nos.push(el("p", {}, "Situação: ", el("span", { class: `situacao ${classe}` }, p.rotulo_estado)));

  if (p.estado === "proposto") {
    nos.push(
      el("p", {}, `Você tinha pedido ${rotuloCompleto(p.inicio)}. Escolha um destes horários:`),
      el("ul", { class: "opcoes" }, p.opcoes.map((o) => el("li", {}, el("button", {
        type: "button", class: "escolha",
        onclick: () => { estado.opcao = o; app.ir("escolher"); },
      }, o.rotulo)))),
      el("p", {}, "Se nenhum servir, dá para cancelar este pedido e pedir outro horário."),
      el("div", { class: "botoes" }, botao("Nenhum serve: cancelar e pedir outro", () => app.ir("cancelar"), "contorno")));
  } else {
    nos.push(marcado(p.inicio, NOMES_FORMA[p.modalidade]));
  }
  if (p.estado === "confirmado") nos.push(caixaDaTroca(app, p));

  if (p.estado === "aguardando") nos.push(el("p", {}, `Aguarde a confirmação pelo WhatsApp ${emAteDias(estado.config.expira_pedido_h)}.`));
  if (p.estado === "confirmado") {
    const endereco = p.local?.trim();
    const titulo2 = p.modalidade === "online" ? "Como entrar" : "Onde será";
    const reserva = p.modalidade === "online" ? "O acesso chega pelo WhatsApp." : "O endereço chega pelo WhatsApp.";
    const conteudo = !endereco ? reserva
      : /^https:\/\/\S+$/.test(endereco) ? el("a", { class: "solta", href: endereco, rel: "noreferrer noopener", target: "_blank" }, endereco) : endereco;
    nos.push(el("h2", {}, titulo2), el("p", {}, conteudo));
    if (!p.pode_cancelar && !p.pode_remarcar) nos.push(el("div", { class: "aviso" }, el("p", {}, FRASES.fora_do_prazo)));
  }
  if (["recusado", "expirado", "cancelado"].includes(p.estado)) {
    nos.push(el("p", {}, "Este pedido está encerrado. Se quiser, peça outro horário."),
      el("a", { class: "botao cheio", href: app.endereco() }, "Pedir outro horário"));
  }

  const botoes = [
    (p.estado === "confirmado" || p.estado === "aguardando") && p.pode_remarcar && botao("Remarcar", () => { estado.agenda = null; estado.horario = null; app.ir("remarcar"); }, "contorno"),
    (p.estado === "confirmado" || p.estado === "aguardando") && p.pode_cancelar && botao("Cancelar", () => app.ir("cancelar"), "perigo"),
  ].filter(Boolean);
  if (botoes.length) nos.push(el("div", { class: "botoes" }, botoes));
  nos.push(falhas, seusDados(app));
  return nos.filter(Boolean);
}

// As telas abaixo dependem do pedido carregado.
function precisaPedido(app) {
  if (app.estado.pedido) return true;
  app.ir("pedido", { trocar: true });
  return false;
}

function cancelar(app) {
  if (!precisaPedido(app)) return null;
  const { pedido: p, codigo: c } = app.estado;
  const falhas = el("div", {});
  // Com horários propostos não há o que manter marcado: o pedido inteiro é cancelado.
  const proposto = p.estado === "proposto";
  return [
    voltar(() => app.volta("pedido")),
    titulo(proposto ? "Cancelar e pedir outro horário?" : "Cancelar este horário?"),
    proposto && el("p", {}, "Os horários sugeridos deixam de valer e este pedido é cancelado. Depois você pode pedir outro horário. O que você tinha pedido era:"),
    marcado(p.inicio, NOMES_FORMA[p.modalidade]),
    !proposto && el("p", {}, "Depois de cancelar, o horário fica livre para outras pessoas."),
    p.troca?.pendente && el("p", {}, "A troca que você pediu também é cancelada."),
    falhas,
    el("div", { class: "botoes pilha" },
      botao(proposto ? "Sim, cancelar o pedido" : "Sim, cancelar", (e) => acao(app, e.currentTarget, falhas, "/api/publico/pedido/cancelar", { c },
        () => app.ir("pedido", { trocar: true }).then(() => anuncia("Horário cancelado."))), "perigo"),
      botao(proposto ? "Não, voltar aos horários" : "Não, manter", () => app.volta("pedido"), "contorno")),
  ];
}

// Confirmação antes de enviar o horário escolhido entre os propostos.
function escolher(app) {
  if (!precisaPedido(app)) return null;
  const { estado } = app;
  const { pedido: p, codigo: c, opcao: o } = estado;
  // Vale para o pedido com horários propostos e para a troca de um horário confirmado com horários propostos.
  const daTroca = p.estado === "confirmado" && p.troca?.estado === "proposto";
  if (!o || (p.estado !== "proposto" && !daTroca)) { app.ir("pedido", { trocar: true }); return null; }
  const falhas = el("div", {});
  const paraPedido = () => app.ir("pedido", { trocar: true });
  return [
    voltar(() => app.volta("pedido")),
    titulo("Confirmar este horário?"),
    marcado(o.inicio, NOMES_FORMA[p.modalidade]),
    daTroca && el("p", {}, `Ao confirmar, este passa a ser o seu horário, e o de ${rotuloCompleto(p.inicio)} é liberado.`),
    falhas,
    el("div", { class: "botoes pilha" },
      botao("Sim, confirmar", (e) => acao(app, e.currentTarget, falhas, "/api/publico/pedido/escolher", { c, inicio: o.inicio },
        () => { estado.opcao = null; return paraPedido().then(() => anuncia("Horário confirmado.")); }, paraPedido)),
      botao("Voltar aos horários", () => app.volta("pedido"), "contorno")),
  ];
}

async function remarcar(app) {
  if (!precisaPedido(app)) return null;
  const { estado } = app;
  const p = estado.pedido;
  estado.remarcando = true;
  const caixa = await listaDeDias(app, p.modalidade, (h) => { estado.horario = h; app.ir("trocar"); });
  // Em modo convite o servidor não libera a lista para quem já tem pedido (ver COMO-RETOMAR).
  const semLista = caixa.textContent.includes(FRASES.so_por_convite);
  return [
    voltar(() => app.volta("pedido")),
    titulo("Escolha o novo horário"),
    estado.aviso && erro(estado.aviso),
    el("p", {}, p.estado === "confirmado"
      ? `Hoje está marcado: ${rotuloCompleto(p.inicio)}. Ele continua valendo até a troca ser confirmada pelo profissional.`
      : `Você pediu: ${rotuloCompleto(p.inicio)}. Só muda quando você confirmar a troca.`),
    semLista ? el("div", { class: "aviso" }, el("p", {}, "Para remarcar, avise pelo WhatsApp, na mesma conversa em que o horário foi confirmado.")) : caixa,
  ];
}

function trocar(app) {
  if (!precisaPedido(app)) return null;
  const { estado } = app;
  if (!estado.horario) { app.ir("pedido", { trocar: true }); return null; }
  const { pedido: p, codigo: c, horario: h } = estado;
  const falhas = el("div", {});
  // Horário já confirmado: a troca é um pedido, e o horário atual não sai enquanto o novo não for aceito.
  const confirmado = p.estado === "confirmado";
  const explica = confirmado
    ? [
      el("p", {}, `Horário atual: ${rotuloCompleto(p.inicio)}.`),
      el("p", {}, el("strong", {}, "Novo horário pedido:")),
      marcado(h.inicio, NOMES_FORMA[p.modalidade]),
      el("p", {}, "O profissional precisa confirmar o novo horário. ",
        el("strong", {}, "Até lá, o horário atual continua valendo."), " Se não for possível, nada muda."),
      el("p", {}, "O seu link continua o mesmo."),
    ]
    : [
      el("p", {}, `Sai: ${rotuloCompleto(p.inicio)}.`),
      el("p", {}, el("strong", {}, "Entra:")),
      marcado(h.inicio, NOMES_FORMA[p.modalidade]),
      el("p", {}, "O seu link muda depois da troca. Guarde o novo."),
    ];
  return [
    voltar(() => app.volta("remarcar")),
    titulo(confirmado ? "Pedir a troca de horário?" : "Trocar o horário?"),
    ...explica,
    falhas,
    el("div", { class: "botoes" },
      botao(confirmado ? "Pedir a troca" : "Trocar o horário", (e) => acao(app, e.currentTarget, falhas, "/api/publico/pedido/remarcar", { c, inicio: h.inicio },
        (r) => {
          if (r.dados.pedido.troca) {
            // O link e o horário continuam os mesmos: volta ao pedido, que agora mostra a troca esperando.
            estado.pedido = r.dados.pedido;
            estado.horario = null;
            return app.ir("pedido", { trocar: true }).then(() => anuncia("Troca pedida. O horário atual continua valendo."));
          }
          estado.enviado = { codigo: r.dados.codigo, pedido: r.dados.pedido, remarcado: true };
          estado.codigo = r.dados.codigo;
          estado.pedido = r.dados.pedido;
          estado.horario = null;
          // O endereço antigo deixou de valer.
          return app.ir("enviado", { trocar: true, url: app.endereco({ c: r.dados.codigo }) });
        },
        // Horário tomado: volta à lista, com o aviso. Fora do prazo: volta ao pedido.
        (r) => app.ir(r.erro === "horario_indisponivel" ? "remarcar" : "pedido", { trocar: true }))),
      botao("Manter como está", () => app.ir("pedido"), "contorno")),
  ];
}

// Desistir da troca pedida: o horário confirmado não muda.
function desistir(app) {
  if (!precisaPedido(app)) return null;
  const { pedido: p, codigo: c } = app.estado;
  if (!p.troca?.pendente) { app.ir("pedido", { trocar: true }); return null; }
  const falhas = el("div", {});
  return [
    voltar(() => app.volta("pedido")),
    titulo("Desistir da troca?"),
    el("p", {}, `O pedido de troca para ${p.troca.rotulo} é cancelado.`),
    el("p", {}, el("strong", {}, "O horário que continua valendo é:")),
    marcado(p.inicio, NOMES_FORMA[p.modalidade]),
    falhas,
    el("div", { class: "botoes pilha" },
      botao("Sim, desistir da troca", (e) => acao(app, e.currentTarget, falhas, "/api/publico/pedido/desistir", { c },
        () => app.ir("pedido", { trocar: true }).then(() => anuncia("Troca cancelada. O horário continua o mesmo."))), "perigo"),
      botao("Não, manter a troca pedida", () => app.volta("pedido"), "contorno")),
  ];
}

function sobreDados(app, tipo) {
  if (!precisaPedido(app)) return null;
  const falhas = el("div", {});
  const copia = tipo === "copia";
  return [
    voltar(() => app.volta("pedido")),
    titulo(copia ? "Pedir cópia dos seus dados" : "Pedir para apagar seus dados"),
    el("p", {}, copia
      ? "O profissional recebe o pedido e responde pelo seu WhatsApp com o que está guardado sobre você."
      : "O profissional recebe o pedido e responde pelo seu WhatsApp. Se houver horário marcado, ele será cancelado. Alguns registros precisam ser guardados por lei."),
    falhas,
    el("div", { class: "botoes" },
      botao(copia ? "Enviar pedido de cópia" : "Enviar pedido para apagar",
        (e) => acao(app, e.currentTarget, falhas, "/api/publico/privacidade", { c: app.estado.codigo, tipo },
          () => { app.estado.recebido = tipo; return app.ir("recebido", { trocar: true }); }), copia ? "" : "perigo"),
      botao("Voltar sem pedir", () => app.volta("pedido"), "contorno")),
  ];
}

// Retirar a autorização desmarca o horário na hora e abre o pedido de exclusão: por isso a tela explica antes.
function revogar(app) {
  if (!precisaPedido(app)) return null;
  const { pedido: p, codigo: c } = app.estado;
  const aberto = ["aguardando", "proposto", "confirmado"].includes(p.estado) && Date.parse(p.inicio) > Date.now();
  const falhas = el("div", {});
  return [
    voltar(() => app.volta("pedido")),
    titulo("Retirar a sua autorização?"),
    aberto
      ? el("p", {}, p.estado === "confirmado" ? "O seu horário marcado será cancelado agora:" : "O seu pedido de horário será cancelado agora:")
      : null,
    aberto ? marcado(p.inicio, NOMES_FORMA[p.modalidade]) : null,
    p.troca?.pendente ? el("p", {}, "A troca que você pediu também é cancelada.") : null,
    el("p", {}, "O profissional recebe um pedido para apagar os seus dados e responde pelo seu WhatsApp. Alguns registros precisam ser guardados por lei."),
    aberto ? el("p", {}, "Não dá para desfazer. Para voltar, será preciso pedir um novo horário.") : null,
    falhas,
    el("div", { class: "botoes pilha" },
      botao("Sim, retirar a autorização", (e) => acao(app, e.currentTarget, falhas, "/api/publico/privacidade", { c, tipo: "revogar" },
        () => { app.estado.recebido = "revogar"; app.estado.agenda = null; return app.ir("recebido", { trocar: true }); }), "perigo"),
      botao("Não, voltar", () => app.volta("pedido"), "contorno")),
  ];
}

function recebido(app) {
  const revogou = app.estado.recebido === "revogar";
  return [
    titulo(revogou ? "Autorização retirada" : "Pedido recebido"),
    revogou ? el("p", {}, "Se havia horário em aberto, ele foi cancelado. O pedido para apagar os seus dados foi enviado.") : null,
    el("p", {}, "A resposta vem pelo WhatsApp informado no pedido."),
    botao("Voltar ao meu pedido", () => app.ir("pedido"), "contorno cheio"),
  ];
}

export const TELAS_ACOMPANHAR = {
  pedido, escolher, cancelar, remarcar, trocar, desistir, recebido, revogar,
  copia: (app) => sobreDados(app, "copia"),
  apagar: (app) => sobreDados(app, "apagar"),
};
