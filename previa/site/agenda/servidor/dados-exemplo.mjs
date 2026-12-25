// Dados INVENTADOS para desenvolvimento e demonstração. Datas sempre relativas a hoje.
import {
  AJUSTES_PADRAO, deSP, diaDaSemana, diaSeguinte, ehFeriado, novoPedido, paraSP, somaMin, transicao,
} from "../nucleo/indice.mjs";
import { criaCodigo } from "./seguranca/chaves.mjs";
import { VERSAO_TEXTO } from "./textos.mjs";

export const AJUSTES_EXEMPLO = {
  ...structuredClone(AJUSTES_PADRAO),
  semana: {
    0: [],
    1: [{ inicio: "19:00", fim: "22:00", modalidades: ["online"] }],
    2: [{ inicio: "19:00", fim: "22:00", modalidades: ["presencial", "online"] }],
    3: [{ inicio: "14:00", fim: "17:00", modalidades: ["presencial"] }],
    4: [{ inicio: "19:00", fim: "22:00", modalidades: ["online"] }],
    5: [],
    6: [{ inicio: "09:00", fim: "12:00", modalidades: ["presencial"] }],
  },
  local_presencial: "Rua de Exemplo, 100 (endereço inventado)",
  link_online: "https://exemplo.test/sala",
};

// Os próximos dias úteis da grade de exemplo, sem feriado.
function diasDeAtendimento(hoje, de, quantos) {
  const dias = [];
  for (let n = de; dias.length < quantos; n += 1) {
    const data = diaSeguinte(hoje, n);
    if (AJUSTES_EXEMPLO.semana[diaDaSemana(data)].length && !ehFeriado(data)) dias.push(data);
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

  // Telefone com DDD 00, que não existe: o exemplo não é de ninguém e o aviso pelo WhatsApp não chega a pessoa alguma.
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
    // Choque e limites não se aplicam à semente: ela mostra todos os estados.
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

  // Hoje, amanhã e a semana passada, para as telas terem o que mostrar.
  const agoraHora = Number(paraSP(agora).hora.slice(0, 2));
  const horaDeHoje = `${String(Math.min(agoraHora + 2, 22)).padStart(2, "0")}:00`;
  await cria(hoje, horaDeHoje, "Fernanda Alves", "Lucas", "06", "online", confirmado);
  await cria(diaSeguinte(hoje), "20:15", "Gabriela Nunes", null, "07", "online", confirmado);
  await cria(diaSeguinte(hoje, -7), "19:00", "Helena Castro", "Paulo", "08", "presencial", confirmado);
  await cria(diaSeguinte(hoje, -6), "19:00", "Iara Melo", "Sérgio", "09", "online",
    [["recusar"]]);

  // Um pedido sobre dados em aberto, feito há dois dias.
  if (carla) {
    await armazem.criarPrivacidade(
      { pessoa_id: carla.pedido.pessoa_id, tipo: "copia", criado_em: somaMin(agora, -2 * 1440) });
  }

  // Um dia fechado adiante.
  const [folga] = diasDeAtendimento(hoje, 16, 1);
  await armazem.criarBloqueio({
    inicio: deSP(folga, "00:00"), fim: deSP(diaSeguinte(folga), "00:00"), rotulo: "Folga de exemplo",
  });
  return codigos;
}
