import {
  deSP, diaDaSemana, diaSeguinte, ehFeriado, novoPedido, paraSP, somaMin, transicao,
} from "../nucleo/indice.mjs";
import { AJUSTES_INICIAIS } from "./ajustes-iniciais.mjs";
import { criaCodigo } from "./seguranca/chaves.mjs";
import { VERSAO_TEXTO } from "./textos.mjs";

export const AJUSTES_EXEMPLO = {
  ...structuredClone(AJUSTES_INICIAIS),
  link_online: "https://exemplo.test/sala",
};

const atende = (data) => AJUSTES_EXEMPLO.semana[diaDaSemana(data)].length > 0 && !ehFeriado(data);

function diasDeAtendimento(hoje, de, quantos, passo = 1) {
  const dias = [];
  for (let n = de; dias.length < quantos; n += passo) {
    const data = diaSeguinte(hoje, n);
    if (atende(data)) dias.push(data);
  }
  return dias;
}

export async function semear(ambiente, agora) {
  const { armazem } = ambiente;
  const ajustes = AJUSTES_EXEMPLO;
  await armazem.gravarAjustes(ajustes);
  const hoje = paraSP(agora).data;
  const primeira = (data) => AJUSTES_EXEMPLO.semana[diaDaSemana(data)][0];
  const [d1, d2, d3, d4, d5, d6, d7] = diasDeAtendimento(hoje, 3, 7);

  async function cria(data, hora, nome, conjuge, numero, modalidade, acoes = []) {
    const inicio = deSP(data, hora);
    const acesso = await criaCodigo(ambiente, "acesso");
    let pedido = novoPedido({
      dados: { nome, conjuge, whatsapp: `+55009000000${numero}`, versao_texto: VERSAO_TEXTO, ciencia_conjuge: Boolean(conjuge) },
      horario: { inicio, fim: somaMin(inicio, 60) }, modalidade, origem: "site", agora, ajustes,
    });
    for (const [acao, extra] of acoes) {
      pedido = transicao(pedido, acao, { ator: "profissional", agora, ajustes, ...extra }).pedido;
    }
    const r = await armazem.criarPedidoSeLivre(
      { ...pedido, codigo_hash: acesso.hash, codigo_nonce: acesso.nonce },
      { regras: { intervalo_min: 0, limite_dia: null, limite_semana: null }, agora });
    if (!r.ok) return null;
    return { codigo: acesso.codigo, pedido: r.pedido };
  }

  const confirmado = [["confirmar"]];
  const codigos = {};
  codigos.aguardando = (await cria(d1, primeira(d1).inicio, "Ana Souza", "João", "01", primeira(d1).modalidades[0]))?.codigo;
  await cria(d2, primeira(d2).inicio, "Bruna Lima", "Caio", "02", primeira(d2).modalidades[0]);
  const carla = await cria(d3, primeira(d3).inicio, "Carla Dias", null, "03", primeira(d3).modalidades[0], confirmado);
  codigos.confirmado = (await cria(d4, primeira(d4).inicio, "Daniela Rocha", "Marcos", "04",
    primeira(d4).modalidades[0], confirmado))?.codigo;
  codigos.proposto = (await cria(d5, primeira(d5).inicio, "Elisa Prado", "Rafael", "05", primeira(d5).modalidades[0],
    [["propor", { opcoes: [deSP(d6, primeira(d6).inicio), deSP(d7, primeira(d7).inicio)] }]]))?.codigo;

  const amanha = diaSeguinte(hoje);
  const [antes1, antes2] = diasDeAtendimento(hoje, -5, 2, -1);
  if (atende(hoje)) await cria(hoje, "10:15", "Fernanda Alves", "Lucas", "06", "online", confirmado);
  if (atende(amanha)) await cria(amanha, "10:15", "Gabriela Nunes", null, "07", "online", confirmado);
  await cria(antes2, "09:00", "Helena Castro", "Paulo", "08", "online", confirmado);
  await cria(antes1, "09:00", "Iara Melo", "Sérgio", "09", "online",
    [["recusar"]]);

  if (carla) {
    await armazem.criarPrivacidade(
      { pessoa_id: carla.pedido.pessoa_id, tipo: "copia", criado_em: somaMin(agora, -2 * 1440) });
  }

  const [folga] = diasDeAtendimento(hoje, 16, 1);
  await armazem.criarBloqueio({
    inicio: deSP(folga, "00:00"), fim: deSP(diaSeguinte(folga), "00:00"), rotulo: "Folga de exemplo",
  });
  return codigos;
}
