// Armazém em memória: desenvolvimento, testes e demonstração. Mesma interface do supabase.mjs (ver CONTRATO.md).
// Sem node:* e sem pacote: roda também dentro da página da demonstração.
import { msDe, paraSP, semanaDe, somaMin } from "../../nucleo/indice.mjs";

const copia = (v) => (v === null || v === undefined ? null : structuredClone(v));
const OCUPAM = ["aguardando", "confirmado"];
const ESPERAM = ["aguardando", "proposto"];

const venceuEm = (p, agora) => ESPERAM.includes(p.estado) && p.expira_em !== null && p.expira_em <= agora;

export function criaArmazemMemoria() {
  const t = {
    ajustes: null,
    pedidos: new Map(),
    pessoas: new Map(),
    bloqueios: new Map(),
    aberturas: new Map(),
    privacidade: new Map(),
    convites: new Map(),
    sessoes: new Map(),
    desafios: new Map(),
    licencas: new Map(),
    credenciais: new Map(),
    codigos: new Map(),
    tentativas: new Map(),
    calendario: null,
    registro: [],
    exclusoes: [],
  };
  const novoId = () => crypto.randomUUID();

  // Seção crítica: o que é "conferir e gravar" passa um de cada vez.
  let fila = Promise.resolve();
  function tranca(fn) {
    const vez = fila.then(fn);
    fila = vez.catch(() => {});
    return vez;
  }

  function expira(agora) {
    let n = 0;
    for (const p of t.pedidos.values()) {
      if (!venceuEm(p, agora)) continue;
      Object.assign(p, { estado: "expirado", opcoes: [], expira_em: null, mudou_em: agora, anterior: null, mudou_por: "sistema" });
      p.revisao += 1;
      n += 1;
    }
    return n;
  }

  // Motivo que impede [inicio, fim), ou null. `fora` são os ids que não contam (o próprio pedido).
  function impede(pedido, regras, fora) {
    const ini = msDe(pedido.inicio);
    const fim = msDe(pedido.fim);
    const folga = regras.intervalo_min * 60_000;
    const vivos = [...t.pedidos.values()].filter((p) => OCUPAM.includes(p.estado) && !fora.includes(p.id));
    if ([...t.bloqueios.values()].some((b) => ini < msDe(b.fim) && fim > msDe(b.inicio))) return "bloqueado";
    if (vivos.some((p) => ini < msDe(p.fim) + folga && fim + folga > msDe(p.inicio))) return "ocupado";
    const dia = paraSP(pedido.inicio).data;
    const dias = vivos.map((p) => paraSP(p.inicio).data);
    if (regras.limite_dia != null && dias.filter((d) => d === dia).length >= regras.limite_dia) return "limite_do_dia";
    if (regras.limite_semana != null) {
      const semana = semanaDe(dia).inicio;
      if (dias.filter((d) => semanaDe(d).inicio === semana).length >= regras.limite_semana) return "limite_da_semana";
    }
    return null;
  }

  function pessoaDe(whatsapp) {
    for (const p of t.pessoas.values()) if (whatsapp && p.whatsapp === whatsapp) return p.id;
    const id = novoId();
    t.pessoas.set(id, { id, whatsapp });
    return id;
  }

  function insere(registro) {
    const p = {
      ...copia(registro),
      id: novoId(),
      pessoa_id: pessoaDe(registro.whatsapp),
      revisao: 1,
      anterior: registro.anterior ?? null,
      mudou_por: registro.mudou_por ?? null,
    };
    t.pedidos.set(p.id, p);
    return copia(p);
  }

  function grava(registro, revisao) {
    const atual = t.pedidos.get(registro.id);
    const novo = { ...copia(registro), pessoa_id: atual.pessoa_id, revisao: revisao + 1 };
    t.pedidos.set(novo.id, novo);
    return copia(novo);
  }

  const conviteVale = (hash, agora) => {
    const c = t.convites.get(hash);
    return Boolean(c) && c.usado_em === null && c.validade > agora;
  };

  const lista = (mapa) => [...mapa.values()].map(copia);
  const porInicio = (a, b) => a.inicio.localeCompare(b.inicio);
  const cria = (mapa, item) => {
    const novo = { ...copia(item), id: novoId() };
    mapa.set(novo.id, novo);
    return copia(novo);
  };

  const MAPAS = ["pedidos", "pessoas", "bloqueios", "aberturas", "privacidade", "convites", "sessoes", "desafios",
    "licencas", "credenciais", "codigos", "tentativas"];

  return {
    // Estado inteiro em JSON puro, e de volta. É o que deixa a demonstração lembrar de uma página para a outra.
    exportar() {
      const estado = copia({ ajustes: t.ajustes, calendario: t.calendario, registro: t.registro, exclusoes: t.exclusoes });
      for (const nome of MAPAS) estado[nome] = copia([...t[nome]]);
      return estado;
    },
    importar(estado) {
      const listas = [...MAPAS, "registro", "exclusoes"];
      if (!estado || listas.some((nome) => !Array.isArray(estado[nome]))) throw new TypeError("estado ilegível");
      for (const nome of MAPAS) t[nome] = new Map(copia(estado[nome]));
      for (const nome of ["ajustes", "calendario", "registro", "exclusoes"]) t[nome] = copia(estado[nome]);
    },

    async lerAjustes() { return copia(t.ajustes); },
    async gravarAjustes(ajustes) { t.ajustes = copia(ajustes); },

    async listarPedidos({ de, ate, estados } = {}) {
      const serve = (p) => (!de || p.inicio >= de) && (!ate || p.inicio < ate) && (!estados || estados.includes(p.estado));
      return [...t.pedidos.values()].filter(serve).sort(porInicio).map(copia);
    },
    async pedidoPorId(id) { return copia(t.pedidos.get(id)); },
    async pedidoPorCodigo(hash) {
      return copia([...t.pedidos.values()].find((p) => p.codigo_hash === hash));
    },

    criarPedidoSeLivre(registro, { regras, conviteHash, agora }) {
      return tranca(async () => {
        expira(agora);
        if (conviteHash && !conviteVale(conviteHash, agora)) return { ok: false, erro: "convite" };
        const erro = impede(registro, regras, []);
        if (erro) return { ok: false, erro };
        await null; // como num banco, há uma espera entre conferir e gravar: só a tranca segura
        if (conviteHash) t.convites.get(conviteHash).usado_em = agora;
        return { ok: true, pedido: insere(registro) };
      });
    },

    salvarPedido(registro, { revisao, regras, agora }) {
      return tranca(async () => {
        expira(agora);
        const atual = t.pedidos.get(registro.id);
        if (!atual || atual.revisao !== revisao) return { ok: false, erro: "conflito" };
        const erro = regras ? impede(registro, regras, [registro.id]) : null;
        if (erro) return { ok: false, erro };
        await null;
        return { ok: true, pedido: grava(registro, revisao) };
      });
    },

    trocarPedido(antigo, revisao, novo, { regras, agora }) {
      return tranca(async () => {
        expira(agora);
        const atual = t.pedidos.get(antigo.id);
        if (!atual || atual.revisao !== revisao) return { ok: false, erro: "conflito" };
        const erro = impede(novo, regras, [antigo.id]);
        if (erro) return { ok: false, erro };
        // O antigo não conta nos limites, mas se CONTINUA ocupando a agenda o novo não pode encostar nele:
        // no banco quem recusa é a trava ag_sem_choque.
        const folga = regras.intervalo_min * 60_000;
        const encosta = msDe(novo.inicio) < msDe(antigo.fim) + folga && msDe(novo.fim) + folga > msDe(antigo.inicio);
        if (OCUPAM.includes(antigo.estado) && encosta) return { ok: false, erro: "ocupado" };
        await null;
        grava(antigo, revisao);
        return { ok: true, pedido: insere(novo) };
      });
    },

    expirarVencidos(agora) { return tranca(() => expira(agora)); },
    async apagarPedidos(ids) { return ids.filter((id) => t.pedidos.delete(id)).length; },
    async limparContatos(pessoaId) {
      const pessoa = t.pessoas.get(pessoaId);
      if (pessoa) pessoa.whatsapp = null;
      for (const p of t.pedidos.values()) {
        if (p.pessoa_id !== pessoaId) continue;
        Object.assign(p, { whatsapp: null, conjuge: null, anterior: null });
      }
    },

    async listarPessoas() { return lista(t.pessoas); },
    async pessoaPorId(id) { return copia(t.pessoas.get(id)); },
    apagarPessoa(id, quando) {
      return tranca(() => {
        if (!t.pessoas.delete(id)) return false;
        for (const p of t.pedidos.values()) if (p.pessoa_id === id) t.pedidos.delete(p.id);
        t.exclusoes.push({ pessoa_id: id, quando });
        return true;
      });
    },
    async apagarPessoasSemPedidos() {
      const usadas = new Set([...t.pedidos.values()].map((p) => p.pessoa_id));
      for (const id of t.pessoas.keys()) if (!usadas.has(id)) t.pessoas.delete(id);
    },

    async listarBloqueios() { return lista(t.bloqueios).sort(porInicio); },
    async criarBloqueio(b) { return tranca(() => cria(t.bloqueios, b)); },
    async apagarBloqueio(id) { return t.bloqueios.delete(id); },
    async listarAberturas() { return lista(t.aberturas).sort((a, b) => a.data.localeCompare(b.data)); },
    async criarAbertura(a) { return cria(t.aberturas, a); },
    async apagarAbertura(id) { return t.aberturas.delete(id); },

    async criarPrivacidade(p) { return cria(t.privacidade, { ...p, respondido_em: null, resposta: null }); },
    async listarPrivacidade() { return lista(t.privacidade); },
    async responderPrivacidade(pessoaId, tipos, resposta, quando) {
      for (const p of t.privacidade.values()) {
        if (p.pessoa_id !== pessoaId || p.respondido_em || !tipos.includes(p.tipo)) continue;
        Object.assign(p, { respondido_em: quando, resposta });
      }
    },

    // true só na primeira resposta.
    async responderPedidoDeDados(id, resposta, quando) {
      const p = t.privacidade.get(id);
      if (!p || p.respondido_em) return false;
      Object.assign(p, { respondido_em: quando, resposta });
      return true;
    },

    async criarConvite({ hash, criado_em, validade }) {
      t.convites.set(hash, { hash, criado_em, validade, usado_em: null });
    },
    async conviteValido(hash, agora) { return conviteVale(hash, agora); },
    async listarConvites() { return lista(t.convites).sort((a, b) => b.criado_em.localeCompare(a.criado_em)); },

    async criarSessao(hash, expira_em) { t.sessoes.set(hash, expira_em); },
    async renovarSessao(hash, agora, expira_em) {
      const vence = t.sessoes.get(hash);
      if (!vence || vence <= agora) { t.sessoes.delete(hash); return false; }
      t.sessoes.set(hash, expira_em);
      return true;
    },
    async apagarSessao(hash) { t.sessoes.delete(hash); },
    async apagarSessoes() { t.sessoes.clear(); },

    async criarDesafio(hash, dados) { t.desafios.set(hash, copia(dados)); },
    async consumirDesafio(hash, agora) {
      const d = t.desafios.get(hash);
      t.desafios.delete(hash);
      return d && d.expira_em > agora ? copia(d) : null;
    },

    async criarLicenca(hash, expira_em) { t.licencas.set(hash, expira_em); },
    async licencaValida(hash, agora) { return (t.licencas.get(hash) ?? "") > agora; },
    async consumirLicenca(hash, agora) {
      const vale = (t.licencas.get(hash) ?? "") > agora;
      t.licencas.delete(hash);
      return vale;
    },

    async listarCredenciais() { return lista(t.credenciais); },
    async credencialPorId(id) { return copia(t.credenciais.get(id)); },
    async criarCredencial(c) { t.credenciais.set(c.id, copia(c)); },
    async atualizarContador(id, contador) { t.credenciais.get(id).contador = contador; },

    async gravarCodigosRecuperacao(hashes) { t.codigos = new Map(hashes.map((h) => [h, null])); },
    async codigosRecuperacao() { return [...t.codigos].filter(([, usado]) => !usado).map(([h]) => h); },
    async consumirCodigo(hash, agora) {
      if (!t.codigos.has(hash) || t.codigos.get(hash)) return false;
      t.codigos.set(hash, agora);
      return true;
    },

    registrarTentativa(chave, { max, janela_s, agora }) {
      return tranca(() => {
        const desde = somaMin(agora, -janela_s / 60);
        const recentes = (t.tentativas.get(chave) ?? []).filter((q) => q > desde);
        const cabe = recentes.length < max;
        if (cabe) recentes.push(agora);
        t.tentativas.set(chave, recentes);
        return cabe;
      });
    },
    async zerarTentativas(chave) { t.tentativas.delete(chave); },

    async lerCalendario() { return copia(t.calendario); },
    async gravarCalendario(c) { t.calendario = copia(c); },

    async anotar({ quando, acao, alvo = "" }) { t.registro.push({ quando, acao, alvo }); },
    async listarRegistro(limite) { return t.registro.slice(-limite).reverse().map(copia); },

    async limpar({ agora, registroAntes, convitesAntes, tentativasAntes, privacidadeAntes }) {
      for (const [h, vence] of t.sessoes) if (vence <= agora) t.sessoes.delete(h);
      for (const [h, d] of t.desafios) if (d.expira_em <= agora) t.desafios.delete(h);
      for (const [h, vence] of t.licencas) if (vence <= agora) t.licencas.delete(h);
      for (const [h, c] of t.convites) if (c.validade <= convitesAntes) t.convites.delete(h);
      for (const [chave, quando] of t.tentativas) {
        if (quando.every((q) => q <= tentativasAntes)) t.tentativas.delete(chave);
      }
      for (const [id, p] of t.privacidade) {
        if (p.respondido_em && p.respondido_em <= privacidadeAntes) t.privacidade.delete(id);
      }
      t.registro = t.registro.filter((r) => r.quando > registroAntes);
    },

    async exportarTudo() {
      const tudo = {
        formato: 1,
        ajustes: t.ajustes,
        pessoas: lista(t.pessoas),
        pedidos: lista(t.pedidos),
        bloqueios: lista(t.bloqueios),
        aberturas: lista(t.aberturas),
        privacidade: lista(t.privacidade),
        convites: lista(t.convites),
        credenciais: lista(t.credenciais),
        codigos: [...t.codigos].map(([hash, usado_em]) => ({ hash, usado_em })),
        calendario: t.calendario,
        registro: t.registro,
        exclusoes: t.exclusoes,
      };
      return new TextEncoder().encode(JSON.stringify(tudo));
    },

    restaurarTudo(dados, { excluir = [] } = {}) {
      return tranca(() => {
        const cheio = t.ajustes || t.pedidos.size || t.pessoas.size || t.credenciais.size || t.codigos.size;
        if (cheio) return { ok: false, erro: "banco_nao_vazio" };
        const fora = new Set([...excluir, ...dados.exclusoes.map((e) => e.pessoa_id)]);
        t.ajustes = copia(dados.ajustes);
        for (const p of dados.pessoas) if (!fora.has(p.id)) t.pessoas.set(p.id, copia(p));
        for (const p of dados.pedidos) if (!fora.has(p.pessoa_id)) t.pedidos.set(p.id, copia(p));
        for (const nome of ["bloqueios", "aberturas", "privacidade", "credenciais"]) {
          for (const item of dados[nome]) t[nome].set(item.id, copia(item));
        }
        for (const c of dados.convites) t.convites.set(c.hash, copia(c));
        t.codigos = new Map(dados.codigos.map((c) => [c.hash, c.usado_em]));
        t.calendario = copia(dados.calendario);
        t.registro = copia(dados.registro);
        t.exclusoes = copia(dados.exclusoes);
        return { ok: true };
      });
    },
  };
}
