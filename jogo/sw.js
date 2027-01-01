// Guarda a casca inteira na primeira abertura. A versão nova é baixada ao lado e
// só passa a valer quando a página pede, o que ela faz apenas fora de partida.
const VERSAO = "2.20.1";
const PREFIXO = "td-casca-";
const CACHE = PREFIXO + VERSAO;
const META = "td-meta";
// as falas gravadas não entram na casca: cada uma é guardada aqui na primeira vez que toca
// a marca sai do conteúdo das falas: fala regravada tem o mesmo nome, e sem marca nova o aparelho seguiria tocando a antiga (testes/voz.test.mjs diz qual pôr)
const VOZES = "td-vozes-f8a38899";
const ARQUIVOS = [
  "./", "index.html", "manifest.webmanifest", "config.js", "motor.mjs", "jornada.mjs",
  "js/app.js", "js/nucleo.js", "js/nuvem.js", "js/conta.js", "js/pecas.js", "js/telas.js", "js/telas-mesa.js", "js/telas-dupla.js", "js/dupla.js", "js/espelho.js", "js/converte.js", "js/caderneta.js", "js/papel.js", "js/guarda.js", "js/cofre.js", "js/qr.js", "js/ligacao.js", "js/escritos.js", "js/tabuleiro.js", "js/animacao.js", "js/som.js", "js/voz.js", "js/fala.js", "js/geometria.js", "js/contornos.js", "js/casa.js", "js/desenhos.js", "js/mesa.js", "js/mesa3d.js", "js/mesa-pintor.js", "js/mesa-arte.js", "vendor/three.module.min.js", "vendor/three.core.js", "vendor/LICENCA-three.txt",
  "css/fontes.css", "css/estilo.css", "css/temporadas.css", "css/saga.css", "css/mesa3d.css", "css/noite.css", "css/tablet.css",
  "temporadas/t1.json", "temporadas/t2.json", "temporadas/t3.json", "temporadas/t4.json", "temporadas/t5.json", "temporadas/t6.json",
  "img/cenas/a-mare.webp", "img/cenas/a-mesa.webp", "img/cenas/a-nossa-casa-lua.webp", "img/cenas/a-nossa-casa.webp", "img/cenas/altar-1.webp", "img/cenas/altar-2.webp", "img/cenas/altar-3.webp", "img/cenas/altar-4.webp", "img/cenas/altar-5.webp", "img/cenas/altar-6.webp", "img/cenas/ancora-presa.webp", "img/cenas/ancora-solta.webp", "img/cenas/cadeira-bilhetes.webp", "img/cenas/cadeira.webp", "img/cenas/casal-e-cadeira.webp", "img/cenas/coracao.webp", "img/cenas/envelope-1.webp", "img/cenas/envelope-2.webp", "img/cenas/envelope-3.webp", "img/cenas/envelope-4.webp", "img/cenas/envelope-5.webp", "img/cenas/envelope-6.webp", "img/cenas/familia.webp", "img/cenas/ladrao-aberto.webp", "img/cenas/ladrao-fechado.webp", "img/cenas/porta-1.webp", "img/cenas/porta-2.webp", "img/cenas/porta-3.webp", "img/cenas/porta-4.webp", "img/cenas/porta-5.webp", "img/cenas/porta-6.webp", "img/cenas/selo.webp", "img/cenas/t1.webp", "img/cenas/t2.webp", "img/cenas/t3.webp", "img/cenas/t4.webp", "img/cenas/t5.webp", "img/cenas/t6.webp",
  "img/casas/1-ALTAR.webp", "img/casas/1-ESPELHO.webp", "img/casas/1-INICIO.webp", "img/casas/1-PALAVRA.webp", "img/casas/1-PRESENTE.webp", "img/casas/1-SERVICO.webp", "img/casas/1-TEMPO.webp", "img/casas/1-TOQUE.webp", "img/casas/2-ALTAR.webp", "img/casas/2-ESCUTA.webp", "img/casas/2-ESPELHO.webp", "img/casas/2-FERIDA.webp", "img/casas/2-INICIO.webp", "img/casas/2-PERDAO.webp", "img/casas/2-REPARO.webp", "img/casas/2-VERDADE.webp", "img/casas/3-ALTAR.webp", "img/casas/3-ESPELHO.webp", "img/casas/3-FE.webp", "img/casas/3-INICIO.webp", "img/casas/3-JUSTICA.webp", "img/casas/3-PALAVRA.webp", "img/casas/3-PAZ.webp", "img/casas/3-VERDADE.webp", "img/casas/4-ALTAR.webp", "img/casas/4-BOLSA.webp", "img/casas/4-ESPELHO.webp", "img/casas/4-IGREJA.webp", "img/casas/4-INICIO.webp", "img/casas/4-MESA.webp", "img/casas/4-OFICIO.webp", "img/casas/4-SEMENTE.webp", "img/casas/5-ALTAR.webp", "img/casas/5-ANCORA.webp", "img/casas/5-ESPELHO.webp", "img/casas/5-ESPERA.webp", "img/casas/5-INICIO.webp", "img/casas/5-LAMENTO.webp", "img/casas/5-RESTAURACAO.webp", "img/casas/5-TEMPESTADE.webp", "img/casas/6-ALTAR.webp", "img/casas/6-BENCAO.webp", "img/casas/6-ENSINO.webp", "img/casas/6-ENVIO.webp", "img/casas/6-ESPELHO.webp", "img/casas/6-INICIO.webp", "img/casas/6-MEMORIA.webp", "img/casas/6-QUEBRA.webp",
  "img/tabuleiros/m1.webp", "img/tabuleiros/m2.webp", "img/tabuleiros/m3.webp", "img/tabuleiros/m4.webp", "img/tabuleiros/m5.webp", "img/tabuleiros/m6.webp", "img/tabuleiros/s2.webp", "img/tabuleiros/s3.webp", "img/tabuleiros/s4.webp", "img/tabuleiros/s5.webp", "img/tabuleiros/s6.webp", "img/tabuleiros/t1-corda.webp", "img/tabuleiros/t1-fundo.webp", "img/tabuleiros/t1-mesa-luz.webp", "img/tabuleiros/t1-mesa.webp", "img/tabuleiros/t1-titulo.webp", "img/tabuleiros/t1-verso.webp", "img/tabuleiros/t2-verso.webp", "img/tabuleiros/t2.webp", "img/tabuleiros/t3-verso.webp", "img/tabuleiros/t3.webp", "img/tabuleiros/t4-verso.webp", "img/tabuleiros/t4.webp", "img/tabuleiros/t5-verso.webp", "img/tabuleiros/t5.webp", "img/tabuleiros/t6-verso.webp", "img/tabuleiros/t6.webp",
  "img/versos/f1.webp", "img/versos/f2.webp", "img/versos/f3.webp", "img/versos/f4.webp", "img/versos/f5.webp", "img/versos/f6.webp",
  "img/casal-ouro.png", "img/casinha.webp", "img/logo-petroleo.png",
  "voz/indice.json",
  "icones/icone-192.png", "icones/icone-512.png", "icones/icone-maskable-512.png", "icones/apple-touch-180.png",
  "fontes/gentium-book-plus-latin-400-normal.woff2", "fontes/gentium-book-plus-latin-400-italic.woff2",
  "fontes/gentium-book-plus-latin-700-normal.woff2", "fontes/gentium-book-plus-latin-700-italic.woff2",
  "fontes/lato-latin-400-normal.woff2", "fontes/lato-latin-700-normal.woff2",
  "fontes/LICENCA-gentium-book-plus.txt", "fontes/LICENCA-lato.txt",
];

async function emUso() {
  const r = await (await caches.open(META)).match("em-uso");
  const nome = r ? await r.text() : null;
  return nome && (await caches.has(nome)) ? nome : null;
}
async function usar(nome) {
  await (await caches.open(META)).put("em-uso", new Response(nome));
}

self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil((async () => {
    if (!(await emUso())) await usar(CACHE);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (ev) => {
  if (ev.data?.tipo !== "aplicar") return;
  ev.waitUntil((async () => {
    const antes = await emUso();
    const mudou = antes !== CACHE && (await caches.has(CACHE));
    if (mudou) {
      await usar(CACHE);
      for (const nome of await caches.keys()) {
        if ((nome.startsWith(PREFIXO) && nome !== CACHE) || (nome.startsWith("td-vozes-") && nome !== VOZES)) await caches.delete(nome);
      }
    }
    ev.source?.postMessage({ tipo: "aplicada", mudou });
  })());
});

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  if (/\/video\/como-jogar-\d\.(mp4|webp)$/.test(url.pathname)) return;      // vídeo vai direto à rede: o iPhone pede em pedaços
  if (/\/voz\/[a-z]+\/[0-9a-f]+\.mp3$/.test(url.pathname)) {
    ev.respondWith((async () => {
      const c = await caches.open(VOZES);
      const guardada = await c.match(ev.request);
      if (guardada) return guardada;
      const r = await fetch(ev.request, { cache: "no-cache" });
      if (r.ok) await c.put(ev.request, r.clone());
      return r;
    })());
    return;
  }
  ev.respondWith((async () => {
    const c = await caches.open((await emUso()) || CACHE);
    const pedido = ev.request.mode === "navigate" ? "index.html" : ev.request;
    const guardada = await c.match(pedido, { ignoreSearch: true });
    if (!guardada) return fetch(ev.request);
    // no-store: senão o navegador reaproveita da memória o arquivo da versão anterior
    const cabecalhos = new Headers(guardada.headers);
    cabecalhos.set("Cache-Control", "no-store");
    return new Response(guardada.body, { status: guardada.status, headers: cabecalhos });
  })());
});
