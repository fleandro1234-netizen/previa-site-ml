// Ajustes da agenda: valor padrão e validação.
import { ehData, ehHora, minutosDe } from "./tempo.mjs";

const MODALIDADES = ["presencial", "online"];
const DIAS = ["0", "1", "2", "3", "4", "5", "6"];

function congela(valor) {
  if (valor && typeof valor === "object") {
    Object.values(valor).forEach(congela);
    Object.freeze(valor);
  }
  return valor;
}

export const AJUSTES_PADRAO = congela({
  versao: 1,
  duracao_min: 60,
  intervalo_min: 15,
  antecedencia_min_h: 48,
  antecedencia_max_dias: 45,
  limite_dia: 3,
  limite_semana: 8,
  feriados_fechados: true,
  feriados_liberados: [],
  modo_pedido: "aberto",
  expira_pedido_h: 72,
  expira_proposta_h: 72,
  prazo_cancelar_h: 24,
  modalidades: ["presencial", "online"],
  semana: {
    0: [],
    1: [],
    2: [{ inicio: "19:00", fim: "22:00", modalidades: ["presencial", "online"] }],
    3: [],
    4: [{ inicio: "19:00", fim: "22:00", modalidades: ["online"] }],
    5: [],
    6: [{ inicio: "09:00", fim: "12:00", modalidades: ["presencial"] }],
  },
  local_presencial: "",
  link_online: "",
});

const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const bom = (valor) => ({ valor });
const ruim = (erro) => ({ erro });

function inteiro(min, max, { multiplo = 1, nulo = false } = {}) {
  return (v) => {
    if (nulo && v === null) return bom(null);
    return Number.isInteger(v) && v >= min && v <= max && v % multiplo === 0 ? bom(v) : ruim("fora_do_limite");
  };
}

function umDe(...aceitos) {
  return (v) => (aceitos.includes(v) ? bom(v) : ruim("fora_do_limite"));
}

function texto(v) {
  if (typeof v !== "string") return ruim("fora_do_limite");
  const limpo = v.trim();
  return limpo.length <= 200 ? bom(limpo) : ruim("texto_longo");
}

function modalidades(v) {
  const boas = Array.isArray(v) && v.length > 0 && v.every((m) => MODALIDADES.includes(m));
  return boas ? bom([...new Set(v)]) : ruim("modalidade_invalida");
}

function datas(v) {
  return Array.isArray(v) && v.every(ehData) ? bom([...new Set(v)].sort()) : ruim("fora_do_limite");
}

function faixa(f, duracao) {
  if (!ehObjeto(f)) return ruim("fora_do_limite");
  if (Object.keys(f).some((k) => !["inicio", "fim", "modalidades"].includes(k))) return ruim("campo_desconhecido");
  if (!ehHora(f.inicio) || !ehHora(f.fim)) return ruim("fora_do_limite");
  const m = modalidades(f.modalidades);
  if (m.erro) return m;
  const tamanho = minutosDe(f.fim) - minutosDe(f.inicio);
  if (tamanho <= 0) return ruim("faixa_invertida");
  // duracao é undefined quando o próprio campo veio errado: aí não há com o que comparar.
  if (tamanho < duracao) return ruim("faixa_curta");
  return bom({ inicio: f.inicio, fim: f.fim, modalidades: m.valor });
}

function semana(v, duracao) {
  if (!ehObjeto(v)) return ruim("fora_do_limite");
  if (Object.keys(v).some((k) => !DIAS.includes(k))) return ruim("campo_desconhecido");
  const saida = {};
  for (const dia of DIAS) {
    // Dia ausente é erro: tratar como vazio apagaria a disponibilidade sem ele perceber.
    if (!Array.isArray(v[dia])) return ruim("fora_do_limite");
    const faixas = [];
    for (const f of v[dia]) {
      const r = faixa(f, duracao);
      if (r.erro) return r;
      faixas.push(r.valor);
    }
    faixas.sort((a, b) => a.inicio.localeCompare(b.inicio));
    if (faixas.some((f, i) => i > 0 && f.inicio < faixas[i - 1].fim)) return ruim("faixas_sobrepostas");
    saida[dia] = faixas;
  }
  return bom(saida);
}

const CAMPOS = {
  versao: umDe(1),
  duracao_min: inteiro(30, 180, { multiplo: 5 }),
  intervalo_min: inteiro(0, 120, { multiplo: 5 }),
  antecedencia_min_h: inteiro(0, 720),
  antecedencia_max_dias: inteiro(1, 180),
  limite_dia: inteiro(1, 12, { nulo: true }),
  limite_semana: inteiro(1, 40, { nulo: true }),
  feriados_fechados: umDe(true, false),
  feriados_liberados: datas,
  modo_pedido: umDe("aberto", "convite"),
  expira_pedido_h: umDe(24, 48, 72, 120, 168),
  expira_proposta_h: inteiro(12, 168),
  prazo_cancelar_h: inteiro(0, 168),
  modalidades,
  semana,
  local_presencial: texto,
  link_online: texto,
};

export function validaAjustes(entrada) {
  const dados = ehObjeto(entrada) ? entrada : {};
  const erros = Object.keys(dados)
    .filter((k) => !Object.hasOwn(CAMPOS, k))
    .map((k) => [k, "campo_desconhecido"]);
  const ajustes = {};
  for (const [campo, valida] of Object.entries(CAMPOS)) {
    // "semana" vem depois de "duracao_min" em CAMPOS, então a duração já foi conferida.
    const r = valida(dados[campo], ajustes.duracao_min);
    if (r.erro) erros.push([campo, r.erro]);
    else ajustes[campo] = r.valor;
  }
  // fromEntries cria propriedade própria até para uma chave "__proto__".
  return erros.length ? { ok: false, erros: Object.fromEntries(erros) } : { ok: true, ajustes };
}
