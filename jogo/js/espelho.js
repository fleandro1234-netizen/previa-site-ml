// Mantém as partes do jogo iguais nos dois aparelhos. Aqui não se sabe o que é uma parte: só a revisão de cada uma, quais mudaram
// neste aparelho e ainda não foram, e de quem veio a última. Sem tela e sem rede próprias, para o teste embaralhar tudo à vontade.
export const PARTES = [0, 1, 2, 3, 4, 5, 6];      // o nível, e a página de cada temporada
export const memoriaNova = () => ({ revs: {}, sujas: {}, juntar: {}, fechadas: {}, foram: {} });
// O que saiu deste aparelho e ainda não teve resposta, resumido em um número. "Veio do meu lado" não basta para saber que é meu: pode
// ser do aparelho que eu usava antes, e aí o que está lá é a partida, e o que está aqui é o vazio.
const resumo = (x) => { let a = 5381, b = 52711; for (let i = 0; i < x.length; i += 1) { const c = x.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; } return `${a.toString(36)}.${b.toString(36)}.${x.length}`; };
const MAX_FORAM = 8;
const LOGO = 30, DEPOIS = 4000, DEVAGAR = 10000, SERVIDOR_ANTIGO = 60000;
const SEGUIDAS = 30;                               // mais do que isto em uma rodada só é laço, não jogo

// `minha(t, mesmoVazia)`: o texto da minha parte, ou null se não há nada nela e isso não precisa ser dito. `aplicar(t, texto, { conflito, juntar })`: põe no jogo o que veio
// do outro e devolve true se o resultado ficou diferente do que veio. `mandar({ t, base, texto })`: a resposta do servidor, ou null.
export function novoEspelho({ memoria, lado, minha, aplicar, mandar, aviso = () => {}, depois = setTimeout, cancelar = clearTimeout }) {
  const mudancas = {};                             // quantas vezes cada parte mudou aqui: a resposta diz respeito à que foi, não à de agora
  let enviando = false, denovo = false, relogio = null, lidas = null;
  const marcar = (ms) => { cancelar(relogio); relogio = depois(enviar, ms); };
  const mexer = (faz) => { const g = memoria.ler(); faz(g); memoria.gravar(g); };

  function sujar(t) {
    mudancas[t] = (mudancas[t] ?? 0) + 1;
    mexer((g) => { g.sujas[t] = true; });
    marcar(LOGO);
  }
  const sujarTodas = () => PARTES.forEach(sujar);

  async function enviar() {
    if (enviando) { denovo = true; return; }
    enviando = true;
    let volta = null;
    try {
      for (let i = 0; volta === null; i += 1) {
        const g = memoria.ler();
        const t = PARTES.find((x) => g.sujas[x] && !g.fechadas[x]);
        if (t === undefined) break;
        if (i >= SEGUIDAS) { volta = DEPOIS; break; }
        const base = g.revs[t] ?? 0, texto = minha(t, base > 0), marca = mudancas[t];
        if (texto === null) { mexer((h) => { delete h.sujas[t]; delete h.juntar[t]; }); continue; }
        mexer((h) => { h.foram = { ...h.foram, [t]: [...(h.foram?.[t] ?? []).filter((x) => x !== resumo(texto)), resumo(texto)].slice(-MAX_FORAM) }; });
        volta = respondido(t, marca, await mandar({ t, base, texto }));
      }
    } finally { enviando = false; }
    if (denovo) { denovo = false; marcar(LOGO); } else if (volta) marcar(volta);
  }
  // null: seguir para a próxima. Número: parar e tentar de novo daqui a tanto.
  function respondido(t, marca, r) {
    if (!r) return DEPOIS;
    if (r.ok) {
      // só quem foi o primeiro a gravar deixa de ter o que juntar: o outro é que vai comparar
      mexer((g) => { if (r.rev > (g.revs[t] ?? 0)) g.revs[t] = r.rev; if (mudancas[t] === marca) delete g.sujas[t]; delete g.juntar[t]; });
      return null;
    }
    if (r.codigo === 409 && r.mesa) {
      if (!r.mesa.rev) mexer((g) => { delete g.revs[t]; }); else receber(r.mesa, { manda: true });
      return null;
    }
    return r.codigo === 404 ? SERVIDOR_ANTIGO : r.codigo === 429 ? DEVAGAR : DEPOIS;
  }

  // `manda`: é o que está guardado agora, mesmo com número menor que o meu (o servidor de casa recomeça do zero).
  function receber({ t, rev, de, texto }, { manda = false } = {}) {
    if (!PARTES.includes(t)) return;
    lidas?.add(t);
    const g = memoria.ler();
    const tinha = g.revs[t] ?? 0;
    if (manda || lidas ? rev === tinha && !g.fechadas[t] : rev <= tinha) return;
    if (rev < tinha) g.juntar[t] = true;
    g.revs[t] = rev;
    if (texto === null) { g.fechadas[t] = true; memoria.gravar(g); aviso(); return; }   // fechado para outra chave: espera o outro mandar de novo
    const estava = g.fechadas[t];
    delete g.fechadas[t];
    if (de === lado() && g.foram?.[t]?.includes(resumo(texto))) { memoria.gravar(g); if (estava) aviso(); return; }   // é eco do que saiu daqui
    const juntar = Boolean(g.juntar[t]), conflito = Boolean(g.sujas[t]) && !juntar;
    delete g.sujas[t]; delete g.juntar[t];
    memoria.gravar(g);
    if (aplicar(t, texto, { conflito, juntar })) sujar(t);
    aviso();
  }

  return {
    sujar, sujarTodas, enviar, receber,
    // a primeira vez dos dois juntos: cada parte é comparada, e não trocada
    juntar() { mexer((g) => { for (const t of PARTES) g.juntar[t] = true; }); sujarTodas(); },
    revs: () => memoria.ler().revs,
    fechada: (t) => Boolean(memoria.ler().fechadas[t]),
    // ninguém vai mandar: o que está aqui passa a valer
    abrirMesmoAssim(t) { mexer((g) => { delete g.fechadas[t]; }); sujar(t); },
    // o servidor de casa conta tudo o que tem quando o aparelho liga: o que ele não contou, perdeu
    comecarLeitura() { lidas = new Set(); },
    acabarLeitura() {
      if (!lidas) return;
      const perdidas = PARTES.filter((t) => memoria.ler().revs[t] && !lidas.has(t));
      lidas = null;
      mexer((g) => { for (const t of perdidas) { delete g.revs[t]; g.juntar[t] = true; } });
      perdidas.forEach(sujar);
    },
    parar() { cancelar(relogio); denovo = false; },
  };
}
