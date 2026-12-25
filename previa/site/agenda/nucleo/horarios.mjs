// Quais horários estão livres.
import {
  diaDaSemana, diaSeguinte, ehData, horaDe, instanteDeMs, minutosDe, msDe, paraSP, relogioDoDia, semanaDe, somaMin,
} from "./tempo.mjs";
import { ehFeriado } from "./feriados.mjs";

const MINUTO = 60_000;

export function ocupaAgenda(estado) {
  return estado === "aguardando" || estado === "confirmado";
}

function prepara({ ajustes, bloqueios, aberturas, ocupacoes, agora }) {
  if (!ajustes?.semana) throw new TypeError("ajustes é obrigatório");
  for (const [nome, lista] of Object.entries({ bloqueios, aberturas, ocupacoes })) {
    if (!Array.isArray(lista)) throw new TypeError(`${nome} deve ser uma lista`);
  }
  const intervalos = (lista) => lista.map((x) => ({ ini: msDe(x.inicio), fim: msDe(x.fim) }));
  const porDia = new Map();
  const porSemana = new Map();
  const conta = (mapa, chave) => mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
  for (const o of ocupacoes) {
    const { data } = paraSP(o.inicio);
    conta(porDia, data);
    conta(porSemana, semanaDe(data).inicio);
  }
  return {
    ajustes,
    aberturas,
    bloqueios: intervalos(bloqueios),
    ocupacoes: intervalos(ocupacoes),
    porDia,
    porSemana,
    primeiro: msDe(agora) + ajustes.antecedencia_min_h * 60 * MINUTO,
    ultimo: msDe(agora) + ajustes.antecedencia_max_dias * 1440 * MINUTO,
  };
}

function faixasDoDia(data, { ajustes, aberturas }) {
  const fechado = ajustes.feriados_fechados && ehFeriado(data) !== null && !ajustes.feriados_liberados.includes(data);
  const daSemana = fechado ? [] : ajustes.semana[diaDaSemana(data)];
  return [...daSemana, ...aberturas.filter((a) => a.data === data).flatMap((a) => a.faixas)];
}

// Todos os horários que as faixas do dia permitem, antes de olhar bloqueios e ocupações.
function gradeDoDia(data, ctx) {
  const { duracao_min, intervalo_min, modalidades } = ctx.ajustes;
  const grade = new Map();
  const faixas = faixasDoDia(data, ctx);
  if (!faixas.length) return grade;
  const relogio = relogioDoDia(data);
  for (const faixa of faixas) {
    const fimDaFaixa = minutosDe(faixa.fim);
    const aceitas = faixa.modalidades.filter((m) => modalidades.includes(m));
    for (let m = minutosDe(faixa.inicio); m + duracao_min <= fimDaFaixa; m += duracao_min + intervalo_min) {
      const hora = horaDe(m);
      const ms = relogio(m);
      const inicio = instanteDeMs(ms);
      // Semana e abertura podem dar o mesmo início: vira um horário só.
      const antes = grade.get(inicio);
      if (antes) antes.modalidades = [...new Set([...antes.modalidades, ...aceitas])];
      else grade.set(inicio, { inicio, fim: instanteDeMs(ms + duracao_min * MINUTO), data, hora, modalidades: aceitas });
    }
  }
  return grade;
}

// Primeiro motivo que impede o horário, na ordem das regras; null se nada impede.
function motivo(horario, semana, ctx) {
  const { duracao_min, intervalo_min, limite_dia, limite_semana } = ctx.ajustes;
  const ini = Date.parse(horario.inicio);
  const fim = ini + duracao_min * MINUTO;
  const folga = intervalo_min * MINUTO;
  if (ctx.bloqueios.some((b) => ini < b.fim && fim > b.ini)) return "bloqueado";
  if (ctx.ocupacoes.some((o) => ini < o.fim + folga && fim + folga > o.ini)) return "ocupado";
  if (ini < ctx.primeiro) return "muito_em_cima";
  if (ini > ctx.ultimo) return "muito_longe";
  if (limite_dia !== null && (ctx.porDia.get(horario.data) ?? 0) >= limite_dia) return "limite_do_dia";
  if (limite_semana !== null && (ctx.porSemana.get(semana) ?? 0) >= limite_semana) {
    return "limite_da_semana";
  }
  return null;
}

export function horariosLivres({ de, ate, ...args }) {
  if (!ehData(de) || !ehData(ate)) throw new TypeError("de e ate devem ser datas");
  const ctx = prepara(args);
  // Fora da janela de antecedência nada é livre: não gasta processador com um pedido de datas enorme.
  const inicioDaJanela = paraSP(somaMin(args.agora, ctx.ajustes.antecedencia_min_h * 60)).data;
  const fimDaJanela = paraSP(somaMin(args.agora, ctx.ajustes.antecedencia_max_dias * 1440)).data;
  const primeiroDia = de > inicioDaJanela ? de : inicioDaJanela;
  const ultimoDia = ate < fimDaJanela ? ate : fimDaJanela;

  const livres = [];
  for (let data = primeiroDia; data <= ultimoDia; data = diaSeguinte(data)) {
    const semana = semanaDe(data).inicio;
    const doDia = [...gradeDoDia(data, ctx).values()].filter((h) => h.modalidades.length && !motivo(h, semana, ctx));
    livres.push(...doDia.sort((a, b) => a.inicio.localeCompare(b.inicio)));
  }
  return livres;
}

export function horarioEstaLivre({ inicio, modalidade, ...args }) {
  const ctx = prepara(args);
  const horario = gradeDoDia(paraSP(inicio).data, ctx).get(inicio);
  const falha = (erro) => ({ ok: false, erro });
  if (!horario || (modalidade === undefined && !horario.modalidades.length)) return falha("fora_da_agenda");
  const erro = motivo(horario, semanaDe(horario.data).inicio, ctx);
  if (erro) return falha(erro);
  if (modalidade !== undefined && !horario.modalidades.includes(modalidade)) return falha("modalidade_indisponivel");
  return { ok: true, horario };
}
