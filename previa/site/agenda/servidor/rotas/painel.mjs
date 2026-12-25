// Área restrita (PLANO, seção 5.3). A sessão já foi conferida pelo roteador.
import {
  AJUSTES_PADRAO, deSP, diaSeguinte, ehData, ehFeriado, ehInstante, ESTADOS, geraICS, horarioEstaLivre,
  horariosLivres, iniciais, novoPedido, ocupaAgenda, paraSP, rotuloDia, somaMin, transicao,
  validaAjustes, validaPedidoPublico,
} from "../../nucleo/indice.mjs";
import { identidadeDe, versoesDe } from "../textos.mjs";
import { criaCodigo, iguais, remontaCodigo, sha256 } from "../seguranca/chaves.mjs";
import {
  ajustesDele, baseDaAgenda, exigeData, Falha, json, lerAjustes, lerConsulta, lerCorpo, liberaAnterior, ligadosDe,
  ligadosNaLista, linkDoSite, mensagem, mensagemDaTroca, janela, pedidoPainel, pedidoPublicavel, podeDesfazer, regrasDele, validacao,
  vivo,
} from "./comum.mjs";

const CONVITE_DIAS = 7;
const PRAZO_RESPOSTA_DADOS_DIAS = 15;
const naoEncontrado = () => new Falha(404, "nao_encontrado");
const indisponivel = () => new Falha(409, "horario_indisponivel");

const anota = ({ ambiente, agora }, acao, alvo = "") => ambiente.armazem.anotar({ quando: agora, acao, alvo });

async function pedidos({ ambiente, agora }, filtro) {
  return (await ambiente.armazem.listarPedidos(filtro)).map((p) => vivo(p, agora));
}

export async function resumo(contexto) {
  lerConsulta(contexto.url);
  const { agora, ambiente } = contexto;
  const todos = await pedidos(contexto);
  const hoje = paraSP(agora).data;
  const ajustes = await lerAjustes(ambiente);
  const ligados = ligadosNaLista(todos);
  const painel = (lista) => Promise.all(lista.map((p) => pedidoPainel(contexto, p, ajustes, ligados(p))));
  const doDia = (data) => painel(todos.filter((p) => ocupaAgenda(p.estado) && paraSP(p.inicio).data === data));
  const privacidade = await ambiente.armazem.listarPrivacidade();
  // `mensagem` é o lembrete da véspera na forma antiga; a nova é `vespera`, que vem em todas as rotas.
  const amanha = (await doDia(diaSeguinte(hoje))).map((p) => (p.vespera
    ? { ...p, mensagem: { texto: p.vespera.mensagem, link_whatsapp: p.vespera.link_whatsapp } }
    : p));
  return json(200, {
    pendentes: await painel(todos.filter((p) => p.estado === "aguardando")),
    hoje: await doDia(hoje),
    amanha,
    privacidade_pendentes: privacidade.filter((p) => !p.respondido_em).length,
  });
}

// A lista vai aos poucos: montar o aviso de cada pedido custa processador, e o plano gratuito dá 10 ms por chamada.
export const POR_PAGINA = 50;

// Primeiro os de hoje em diante, do mais próximo ao mais distante; depois os que já passaram, do mais novo ao mais
// velho. O cursor é o último da página (início e id): continua certo mesmo se entrar pedido novo no meio.
const ordemDaLista = (corte) => (a, b) => {
  const passouA = a.inicio < corte;
  const passouB = b.inicio < corte;
  if (passouA !== passouB) return passouA - passouB;
  const ordem = a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id);
  return passouA ? -ordem : ordem;
};

function lerCursor(cursor) {
  const [inicio, id = "", ...resto] = cursor.split("~");
  if (!ehInstante(inicio) || !/^[A-Za-z0-9-]{1,64}$/.test(id) || resto.length) throw validacao({ cursor: "fora_do_limite" });
  return { inicio, id };
}

export async function listar(contexto) {
  const q = lerConsulta(contexto.url, ["estado", "de", "ate", "cursor"]);
  if (q.estado && !ESTADOS.includes(q.estado)) throw validacao({ estado: "fora_do_limite" });
  const filtro = {};
  if (q.de) filtro.de = deSP(exigeData(q.de, "de"), "00:00");
  if (q.ate) filtro.ate = deSP(diaSeguinte(exigeData(q.ate, "ate")), "00:00");
  const marca = q.cursor === undefined ? null : lerCursor(q.cursor);
  const compara = ordemDaLista(deSP(paraSP(contexto.agora).data, "00:00"));
  const lista = (await pedidos(contexto, filtro))
    .filter((p) => (!q.estado || p.estado === q.estado) && (!marca || compara(p, marca) > 0))
    .sort(compara);
  const pagina = lista.slice(0, POR_PAGINA);
  const mais = lista.length > pagina.length;
  const ajustes = await lerAjustes(contexto.ambiente);
  return json(200, {
    pedidos: await Promise.all(pagina.map((p) => pedidoPainel(contexto, p, ajustes))),
    mais,
    cursor: mais ? `${pagina.at(-1).inicio}~${pagina.at(-1).id}` : null,
  });
}

export async function verPedido(contexto, id) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  const gravado = await ambiente.armazem.pedidoPorId(id);
  if (!gravado) throw naoEncontrado();
  const atual = vivo(gravado, agora);
  return json(200, {
    pedido: await pedidoPainel(contexto, atual, await lerAjustes(ambiente), await ligadosDe(contexto, atual)),
  });
}

export async function marcar(contexto) {
  const { ambiente, agora, request } = contexto;
  lerConsulta(contexto.url);
  const corpo = await lerCorpo(request, ["nome", "whatsapp", "conjuge", "modalidade", "inicio", "fora_da_grade"]);
  const { fora_da_grade: fora = false, ...campos } = corpo;
  if (typeof fora !== "boolean") throw validacao({ fora_da_grade: "fora_do_limite" });
  const ajustes = await lerAjustes(ambiente);
  // O núcleo confere os mesmos campos do formulário do casal; o consentimento não se aplica a quem marca é ele.
  const v = validaPedidoPublico(
    { ...campos, consentimento_privacidade: true, consentimento_transferencia: true, versao_texto: "-", ciencia_conjuge: true },
    { ajustes });
  if (!v.ok) throw validacao(v.erros);
  const { inicio, modalidade, nome, whatsapp, conjuge } = v.dados;
  if (Math.abs(Date.parse(inicio) - Date.parse(agora)) > 366 * 86_400_000) throw validacao({ inicio: "data_invalida" });

  let horario = { inicio, fim: somaMin(inicio, ajustes.duracao_min) };
  if (!fora) {
    const dia = paraSP(inicio).data;
    const base = await baseDaAgenda(contexto, dia, dia);
    const livre = horarioEstaLivre({ ajustes: ajustesDele(ajustes), ...base, agora, inicio, modalidade });
    if (!livre.ok) throw indisponivel();
    horario = livre.horario;
  }
  const acesso = await criaCodigo(ambiente, "acesso");
  const pedido = novoPedido({
    dados: { nome, whatsapp, conjuge }, horario, modalidade, origem: "profissional", agora, ajustes,
  });
  // O choque (outro pedido ou dia fechado) é conferido aqui, também quando é fora da grade.
  const r = await ambiente.armazem.criarPedidoSeLivre(
    { ...pedido, codigo_hash: acesso.hash, codigo_nonce: acesso.nonce }, { regras: regrasDele(ajustes), agora });
  if (!r.ok) throw indisponivel();
  await anota(contexto, "marcar", r.pedido.id);
  return json(201, {
    pedido: await pedidoPainel(contexto, r.pedido, ajustes),
    mensagem: await mensagem(ambiente, "confirmacao", r.pedido, ajustes),
  });
}

const MENSAGEM_DA_ACAO = { confirmar: "confirmacao", recusar: "recusa", propor: "proposta", cancelar: "cancelamento" };

function choca(inicio, fim, base, intervalo_min) {
  const ini = Date.parse(inicio);
  const final = Date.parse(fim);
  const folga = intervalo_min * 60_000;
  return base.bloqueios.some((b) => ini < Date.parse(b.fim) && final > Date.parse(b.inicio))
    || base.ocupacoes.some((o) => ini < Date.parse(o.fim) + folga && final + folga > Date.parse(o.inicio));
}

export async function agir(contexto, id, acao) {
  const { ambiente, agora, request } = contexto;
  lerConsulta(contexto.url);
  const corpo = await lerCorpo(request, acao === "propor" ? ["opcoes"] : []);
  const gravado = await ambiente.armazem.pedidoPorId(id);
  if (!gravado) throw naoEncontrado();
  const atual = vivo(gravado, agora);
  const ajustes = await lerAjustes(ambiente);
  if (acao === "desfazer") return desfazer(contexto, atual, ajustes);

  if (acao === "propor") {
    const boas = Array.isArray(corpo.opcoes) && corpo.opcoes.length >= 1 && corpo.opcoes.length <= 3
      && corpo.opcoes.every(ehInstante);
    if (!boas) throw validacao({ opcoes: "data_invalida" });
  }
  const t = transicao(atual, acao, { ator: "profissional", agora, ajustes, opcoes: corpo.opcoes });
  if (!t.ok) throw new Falha(409, t.erro);
  if (acao === "propor") {
    const duracao = (Date.parse(atual.fim) - Date.parse(atual.inicio)) / 60_000;
    for (const opcao of t.pedido.opcoes) {
      const dia = paraSP(opcao).data;
      const base = await baseDaAgenda(contexto, dia, dia, id);
      if (choca(opcao, somaMin(opcao, duracao), base, ajustes.intervalo_min)) throw indisponivel();
    }
  }
  const { anterior, ...antes } = gravado;
  // Aceitar a troca de um horário confirmado libera o anterior logo em seguida (PLANO, seção 4.5). Por isso essa
  // confirmação não guarda o que desfazer: voltar atrás deixaria o casal sem nenhum dos dois.
  const pai = acao === "confirmar" && atual.remarca_de ? await ambiente.armazem.pedidoPorId(atual.remarca_de) : null;
  const troca = pai?.estado === "confirmado";
  const r = await ambiente.armazem.salvarPedido(
    { ...t.pedido, anterior: troca ? null : antes, mudou_por: "profissional" },
    { revisao: gravado.revisao, regras: acao === "confirmar" ? regrasDele(ajustes) : null, agora });
  if (!r.ok) throw r.erro === "conflito" ? new Falha(409, "transicao_invalida") : indisponivel();
  if (troca) await liberaAnterior(contexto, r.pedido, ajustes);
  await anota(contexto, acao, id);
  const tipo = MENSAGEM_DA_ACAO[acao];
  const ligados = await ligadosDe(contexto, r.pedido);
  return json(200, {
    pedido: await pedidoPainel(contexto, r.pedido, ajustes, ligados),
    ...(tipo ? { mensagem: await mensagemDaTroca(ambiente, tipo, r.pedido, ajustes, ligados.pai) } : {}),
  });
}

async function desfazer(contexto, pedido, ajustes) {
  const { ambiente, agora } = contexto;
  const falha = new Falha(409, "nao_da_para_desfazer");
  if (!podeDesfazer(pedido, agora)) throw falha;
  // O casal já pediu uma troca em cima desta confirmação: desfazer deixaria o link dele num horário que não vale
  // e, aceita a troca, dois pedidos vivos. Primeiro se responde a troca.
  if ((await ligadosDe(contexto, pedido)).filho) throw falha;
  const volta = {
    ...pedido.anterior, revisao: pedido.revisao, mudou_em: agora, anterior: null, mudou_por: null,
  };
  const r = await ambiente.armazem.salvarPedido(volta,
    { revisao: pedido.revisao, regras: ocupaAgenda(volta.estado) ? regrasDele(ajustes) : null, agora });
  if (!r.ok) throw falha;
  await anota(contexto, "desfazer", pedido.id);
  return json(200, { pedido: await pedidoPainel(contexto, r.pedido, ajustes) });
}

// A agenda sai em páginas: montar dezenas de dias de uma vez passa do teto de processador do plano gratuito.
export const DIAS_POR_PAGINA = 14;

export async function agenda(contexto) {
  const { ambiente, agora } = contexto;
  const q = lerConsulta(contexto.url, ["de", "ate", "so"]);
  const de = exigeData(q.de, "de");
  const pedida = exigeData(q.ate, "ate");
  if (pedida > diaSeguinte(de, 92)) throw validacao({ ate: "fora_do_limite" });
  // `so=livres` é para quem só vai escolher horário: os pedidos não são montados (o `aviso` de cada um custa caro).
  if (q.so !== undefined && q.so !== "livres") throw validacao({ so: "fora_do_limite" });
  const ultimo = diaSeguinte(de, DIAS_POR_PAGINA - 1);
  const mais = pedida > ultimo;
  const ate = mais ? ultimo : pedida;
  const ajustes = await lerAjustes(ambiente);
  const todos = await pedidos(contexto, janela(de, ate));
  const bloqueios = await ambiente.armazem.listarBloqueios();
  const aberturas = await ambiente.armazem.listarAberturas();
  const ocupacoes = todos.filter((p) => ocupaAgenda(p.estado));
  const livres = horariosLivres({ ajustes: ajustesDele(ajustes), bloqueios, aberturas, ocupacoes, agora, de, ate });

  const dias = [];
  for (let data = de; data <= ate; data = diaSeguinte(data)) {
    const inicio = deSP(data, "00:00");
    const fim = deSP(diaSeguinte(data), "00:00");
    const feriado = ehFeriado(data);
    const fechadoPorFeriado = Boolean(feriado) && ajustes.feriados_fechados
      && !ajustes.feriados_liberados.includes(data) && !aberturas.some((a) => a.data === data);
    const doDia = bloqueios.filter((b) => b.inicio < fim && b.fim > inicio);
    dias.push({
      data,
      rotulo: rotuloDia(data),
      feriado,
      fechado: fechadoPorFeriado || doDia.some((b) => b.inicio <= inicio && b.fim >= fim),
      livres: livres.filter((h) => h.data === data),
      ...(q.so === "livres" ? {} : {
        pedidos: await Promise.all(
          todos.filter((p) => paraSP(p.inicio).data === data).map((p) => pedidoPainel(contexto, p, ajustes))),
      }),
      bloqueios: doDia,
    });
  }
  return json(200, { dias, mais, proximo: mais ? diaSeguinte(ate) : null });
}

export async function verAjustes({ ambiente, url }) {
  lerConsulta(url);
  return json(200, { ajustes: await lerAjustes(ambiente) });
}

export async function gravarAjustes(contexto) {
  lerConsulta(contexto.url);
  const v = validaAjustes(await lerCorpo(contexto.request, null)); // o núcleo recusa campo a mais
  if (!v.ok) throw validacao(v.erros);
  await contexto.ambiente.armazem.gravarAjustes(v.ajustes);
  await anota(contexto, "ajustes");
  return json(200, { ajustes: v.ajustes });
}

export async function verBloqueios({ ambiente, url }) {
  lerConsulta(url);
  return json(200, { bloqueios: await ambiente.armazem.listarBloqueios() });
}

export async function fechar(contexto) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  const corpo = await lerCorpo(contexto.request, ["inicio", "fim", "data_inicio", "data_fim", "rotulo"]);
  const { rotulo = "" } = corpo;
  if (typeof rotulo !== "string" || rotulo.trim().length > 40) throw validacao({ rotulo: "texto_longo" });
  const porDias = corpo.data_inicio !== undefined || corpo.data_fim !== undefined;
  let { inicio, fim } = corpo;
  if (porDias) {
    if (inicio !== undefined || fim !== undefined) throw validacao({ inicio: "campo_desconhecido" });
    const erros = {};
    if (!ehData(corpo.data_inicio)) erros.data_inicio = "data_invalida";
    if (!ehData(corpo.data_fim)) erros.data_fim = "data_invalida";
    if (Object.keys(erros).length) throw validacao(erros);
    inicio = deSP(corpo.data_inicio, "00:00");
    fim = deSP(diaSeguinte(corpo.data_fim), "00:00");
  } else {
    const erros = {};
    if (!ehInstante(inicio)) erros.inicio = "data_invalida";
    if (!ehInstante(fim)) erros.fim = "data_invalida";
    if (Object.keys(erros).length) throw validacao(erros);
  }
  if (fim <= inicio) throw validacao({ [porDias ? "data_fim" : "fim"]: "faixa_invertida" });
  if (Date.parse(fim) - Date.parse(inicio) > 400 * 86_400_000) {
    throw validacao({ [porDias ? "data_fim" : "fim"]: "fora_do_limite" });
  }
  const bloqueio = await ambiente.armazem.criarBloqueio({ inicio, fim, rotulo: rotulo.trim() });
  await anota(contexto, "bloqueio", bloqueio.id);
  const conflitos = (await pedidos(contexto, { estados: ["confirmado"] }))
    .filter((p) => p.inicio < fim && p.fim > inicio);
  const ajustes = await lerAjustes(ambiente);
  return json(201, {
    bloqueios: await ambiente.armazem.listarBloqueios(),
    conflitos: await Promise.all(conflitos.map((p) => pedidoPainel(contexto, p, ajustes))),
  });
}

export async function reabrir(contexto, id) {
  lerConsulta(contexto.url);
  await lerCorpo(contexto.request, []);
  const { armazem } = contexto.ambiente;
  if (!(await armazem.apagarBloqueio(id))) throw naoEncontrado();
  await anota(contexto, "reabrir", id);
  return json(200, { bloqueios: await armazem.listarBloqueios() });
}

export async function verAberturas({ ambiente, url }) {
  lerConsulta(url);
  return json(200, { aberturas: await ambiente.armazem.listarAberturas() });
}

export async function abrir(contexto) {
  const { ambiente } = contexto;
  lerConsulta(contexto.url);
  const { data, faixas } = await lerCorpo(contexto.request, ["data", "faixas"]);
  exigeData(data, "data");
  if (!Array.isArray(faixas) || !faixas.length || faixas.length > 12) throw validacao({ faixas: "fora_do_limite" });
  // Não há validador de abertura no núcleo: as faixas passam pela mesma conferência da semana.
  const { duracao_min } = await lerAjustes(ambiente);
  const semana = { 0: faixas, 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  const v = validaAjustes({ ...AJUSTES_PADRAO, duracao_min, semana });
  if (!v.ok) throw validacao({ faixas: v.erros.semana });
  const abertura = await ambiente.armazem.criarAbertura({ data, faixas: v.ajustes.semana[0] });
  await anota(contexto, "abertura", abertura.id);
  return json(201, { aberturas: await ambiente.armazem.listarAberturas() });
}

export async function fecharAbertura(contexto, id) {
  lerConsulta(contexto.url);
  await lerCorpo(contexto.request, []);
  const { armazem } = contexto.ambiente;
  if (!(await armazem.apagarAbertura(id))) throw naoEncontrado();
  await anota(contexto, "abertura_removida", id);
  return json(200, { aberturas: await armazem.listarAberturas() });
}

export async function verConvites({ ambiente, url }) {
  lerConsulta(url);
  const convites = await ambiente.armazem.listarConvites();
  return json(200, {
    convites: convites.map((c) => ({ criado_em: c.criado_em, validade: c.validade, usado: c.usado_em !== null })),
  });
}

export async function convidar(contexto) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  await lerCorpo(contexto.request, []);
  const convite = await criaCodigo(ambiente, "convite");
  const validade = somaMin(agora, CONVITE_DIAS * 1440);
  await ambiente.armazem.criarConvite({ hash: convite.hash, criado_em: agora, validade });
  await anota(contexto, "convite");
  return json(201, { link: linkDoSite(ambiente, `/pedir/#convite=${convite.codigo}`), validade });
}

// Nome e cônjuge são os do pedido mais novo daquela pessoa.
const maisNovo = (lista) => lista.reduce((a, b) => (b.criado_em >= a.criado_em ? b : a));

export async function pessoas(contexto) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  const todos = await pedidos(contexto);
  const saida = [];
  for (const pessoa of await ambiente.armazem.listarPessoas()) {
    const dela = todos.filter((p) => p.pessoa_id === pessoa.id);
    if (!dela.length) continue;
    const { nome, conjuge } = maisNovo(dela);
    const futuros = dela.filter((p) => p.inicio > agora && ocupaAgenda(p.estado));
    const passados = dela.filter((p) => p.inicio <= agora && ["confirmado", "realizado", "faltou"].includes(p.estado));
    saida.push({
      id: pessoa.id, nome, whatsapp: pessoa.whatsapp, conjuge,
      proximo: futuros[0]?.inicio ?? null,
      ultimo: passados.at(-1)?.inicio ?? null,
    });
  }
  saida.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return json(200, { pessoas: saida });
}

async function pessoaEPedidos(contexto, id) {
  const pessoa = await contexto.ambiente.armazem.pessoaPorId(id);
  if (!pessoa) throw naoEncontrado();
  const dela = (await pedidos(contexto)).filter((p) => p.pessoa_id === id);
  return { pessoa, dela };
}

export async function copiaDaPessoa(contexto, id) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  const { pessoa, dela } = await pessoaEPedidos(contexto, id);
  if (!dela.length) throw naoEncontrado();
  const { nome, conjuge } = maisNovo(dela);
  await ambiente.armazem.responderPrivacidade(id, ["copia"], "cópia gerada", agora);
  await anota(contexto, "copia", id);
  const sobreDados = (await ambiente.armazem.listarPrivacidade()).filter((p) => p.pessoa_id === id);
  const versoes_texto = versoesDe(identidadeDe(ambiente));
  const versoes = [...new Set(dela.map((p) => p.consentimento?.versao_texto).filter(Boolean))];
  return json(200, {
    gerado_em: agora,
    pessoa: { nome, whatsapp: pessoa.whatsapp, conjuge },
    pedidos: dela.map(pedidoPublicavel),
    pedidos_sobre_dados: sobreDados.map(({ tipo, criado_em, respondido_em, resposta }) =>
      ({ tipo, criado_em, respondido_em, resposta })),
    textos_aceitos: Object.fromEntries(versoes.map((v) => [v, versoes_texto[v] ?? null])),
  });
}

export async function apagarPessoa(contexto, id) {
  const { ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  await lerCorpo(contexto.request, []);
  const { dela } = await pessoaEPedidos(contexto, id);
  // Os horários futuros são cancelados antes: fica no registro, sem nome, o que foi desmarcado.
  for (const p of dela) {
    if (p.inicio > agora && (ocupaAgenda(p.estado) || p.estado === "proposto")) await anota(contexto, "cancelar", p.id);
  }
  await ambiente.armazem.responderPrivacidade(id, ["apagar", "copia"], "dados apagados", agora);
  await ambiente.armazem.apagarPessoa(id, agora);
  await anota(contexto, "apagar", id);
  return json(200, { apagado: true });
}

// Pedidos sobre dados pessoais (REQ-LGPD-18): abertos primeiro, o mais antigo em cima.
export async function verPrivacidade(contexto) {
  const { ambiente, url } = contexto;
  lerConsulta(url);
  const todos = await pedidos(contexto);
  const whatsapps = new Map((await ambiente.armazem.listarPessoas()).map((p) => [p.id, p.whatsapp]));
  const itens = (await ambiente.armazem.listarPrivacidade()).map((p) => {
    const dela = todos.filter((x) => x.pessoa_id === p.pessoa_id);
    return {
      id: p.id,
      // Depois de apagada a pessoa, sobra o comprovante sem nome.
      pessoa: {
        id: p.pessoa_id, nome: dela.length ? maisNovo(dela).nome : null, whatsapp: whatsapps.get(p.pessoa_id) ?? null,
      },
      tipo: p.tipo,
      pedido_em: p.criado_em,
      prazo_ate: somaMin(p.criado_em, PRAZO_RESPOSTA_DADOS_DIAS * 1440),
      respondido_em: p.respondido_em,
    };
  });
  itens.sort((a, b) => Boolean(a.respondido_em) - Boolean(b.respondido_em) || a.pedido_em.localeCompare(b.pedido_em));
  return json(200, { itens });
}

export async function responderPrivacidade(contexto, id) {
  const { ambiente, agora, request } = contexto;
  lerConsulta(contexto.url);
  await lerCorpo(request, []);
  const alvo = (await ambiente.armazem.listarPrivacidade()).find((p) => p.id === id);
  if (!alvo) throw naoEncontrado();
  if (await ambiente.armazem.responderPedidoDeDados(id, "respondido pelo profissional", agora)) {
    await anota(contexto, "respondeu_privacidade", alvo.pessoa_id);
  }
  return verPrivacidade(contexto);
}

async function enderecoDoCalendario(contexto, novo) {
  const { ambiente } = contexto;
  let token = null;
  if (!novo) {
    const atual = await ambiente.armazem.lerCalendario();
    if (atual) token = await remontaCodigo(ambiente, "calendario", atual.nonce, atual.hash);
  }
  if (!token) {
    const criado = await criaCodigo(ambiente, "calendario");
    await ambiente.armazem.gravarCalendario({ hash: criado.hash, nonce: criado.nonce });
    token = criado.codigo;
  }
  return json(200, { url: linkDoSite(ambiente, `/cal/${token}.ics`) });
}

export async function verCalendario(contexto) {
  lerConsulta(contexto.url);
  return enderecoDoCalendario(contexto, false);
}

export async function renovarCalendario(contexto) {
  lerConsulta(contexto.url);
  await lerCorpo(contexto.request, []);
  await anota(contexto, "calendario");
  return enderecoDoCalendario(contexto, true);
}

// Sem sessão: quem abre é o aplicativo de calendário, com o token no endereço.
export async function calendarioICS(contexto, token) {
  const { ambiente, agora } = contexto;
  const atual = await ambiente.armazem.lerCalendario();
  if (!(await iguais(atual?.hash ?? "", await sha256(token)))) throw naoEncontrado();
  const lista = await pedidos(contexto, { de: somaMin(agora, -30 * 1440), estados: ["confirmado"] });
  const eventos = lista.map((p) => ({
    id: p.id, inicio: p.inicio, fim: p.fim, modalidade: p.modalidade, estado: p.estado,
    iniciais: iniciais(p.nome, p.conjuge),
  }));
  return new Response(geraICS({ eventos, agora, nome_calendario: "Agenda" }), {
    headers: { "Content-Type": "text/calendar; charset=utf-8" },
  });
}

export async function registro({ ambiente, url }) {
  const { limite = "50" } = lerConsulta(url, ["limite"]);
  const n = /^\d{1,3}$/.test(limite) ? Number(limite) : 0;
  if (n < 1 || n > 500) throw validacao({ limite: "fora_do_limite" });
  const linhas = await ambiente.armazem.listarRegistro(n);
  return json(200, { registro: linhas.map(({ quando, acao, alvo }) => ({ quando, acao, alvo })) });
}

