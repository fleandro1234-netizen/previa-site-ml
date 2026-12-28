// A cena da mesa em 3D: o tabuleiro do ano deitado na mesa, com a arte aprovada, a casinha que é a peça do casal, os montes e o envelope.
// No ano 1 a foto do tabuleiro e o lugar de cada casa vêm de ferramentas/arte_mesa.mjs. Do ano 2 ao 6 o tabuleiro é o mesmo
// desenho que está na página, pintado num pano por mesa-pintor.js, e as casas vêm de geometria.js. Nada aqui decide regra.
import * as THREE from "../vendor/three.module.min.js";
import { ARTE } from "./mesa-arte.js";
import { GEO } from "./geometria.js";
import { CONTORNO } from "./contornos.js";
import { NAIPES_DO_ANO, TRILHAS } from "../motor.mjs";
import { C } from "./pecas.js";
import { figura, pintarArte } from "./mesa-pintor.js";

const COR_1 = { PALAVRA: 0xc49d28, TEMPO: 0x3b7a9e, PRESENTE: 0x6b8559, SERVICO: 0xc5553d, TOQUE: 0x8a2f45, ESPELHO: 0x24424f };
// o papel do envelope de cada temporada, colhido da figura dele
const COR_DO_ENVELOPE = { 1: "#7A2539", 2: "#6F4B69", 3: "#54677A", 4: "#A93F30", 5: "#2F3C60", 6: "#34573F" };
const W = 6, ESP = 0.16, RELEVO = .075, CASAS = ARTE.casas.length;
const PASSO_DOS_MONTES = .86;
const PONTOS = 6;                                             // pontos do pano para cada unidade do desenho do tabuleiro
const suave = (k) => k * k * (3 - 2 * k);
const solta = (k) => 1 - (1 - k) ** 3;
const reta = (k) => k;

export async function criar(tela, { aoFalhar = () => {} } = {}) {
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: "low-power" });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x0f262e); cena.fog = new THREE.Fog(0x0f262e, 18, 38);
  const cam = new THREE.PerspectiveCamera(46, 1, .1, 90);
  cena.add(new THREE.HemisphereLight(0xfff6e6, 0x27404a, 2.1));
  const sol = new THREE.DirectionalLight(0xffe9c4, 2.3);
  sol.position.set(4.5, 10, 5.5); cena.add(sol);
  const nitida = (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = r.capabilities.getMaxAnisotropy(); return t; };
  // Os panos são pintados na memória comum, e não na placa de vídeo: a cópia de um pano da placa para a mesa em 3D perdia
  // um triângulo do tabuleiro no Android (visto no emulador em 27/12/2026)
  const pincel = (c) => c.getContext("2d", { willReadFrequently: true });
  const pano = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(pincel(c), w, h); return nitida(new THREE.CanvasTexture(c)); };
  await Promise.all([document.fonts.load('700 60px "Gentium"'), document.fonts.load('italic 400 30px "Gentium"'), document.fonts.load('700 12px "Lato"')]);

  // ---------- a mesa
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ color: 0x1b3f4c, roughness: 1 }));
  chao.rotation.x = -Math.PI / 2; cena.add(chao);
  // As sombras são manchas macias pintadas embaixo de cada peça, e não sombra calculada pela placa de vídeo:
  // no Safari o mapa de sombra desta versão da biblioteca escurecia a mesa inteira (visto no simulador em 26/12/2026).
  const borrao = pano(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(6,18,24,1)"); g.addColorStop(.55, "rgba(6,18,24,.55)"); g.addColorStop(1, "rgba(6,18,24,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const caixa = pano(256, 256, (c) => { c.shadowColor = "rgba(6,18,24,1)"; c.shadowBlur = 26; c.fillStyle = "rgba(6,18,24,1)"; c.fillRect(44, 44, 168, 168); });
  // `largo` e `fundo` são o tamanho da peça que faz a sombra; a mancha passa um pouco dela
  function mancha(textura, largo, fundo, forca, y, pai = cena) {
    const sobra = textura === caixa ? 256 / 168 : 1.5;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(largo * sobra, fundo * sobra), new THREE.MeshBasicMaterial({ map: textura, transparent: true, opacity: forca, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.userData.forca = forca; pai.add(m); return m;
  }
  const papel = new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: .85 });
  const nogueira = new THREE.MeshStandardMaterial({ color: 0x7a4a2c, roughness: .7 });   // a borda das casas
  const selo = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: .35, metalness: .6, emissive: 0x7a5a00, emissiveIntensity: .2 });

  // ---------- o que é de cada ano: o tabuleiro, os montes com o verso daquele ano e o envelope
  let kit = null;
  const noTabuleiro = ([u, v], y = ESP) => new THREE.Vector3((u - .5) * W, y, (v - .5) * kit.H);
  const lugar = (casa) => noTabuleiro(casa > CASAS ? kit.altar : kit.pts[casa - 1], casa > 1 && casa <= CASAS ? ESP + RELEVO : ESP);
  const prontas = new Map();
  // as figuras do ano chegam antes de o tabuleiro abrir: o verso das cartas e a arte
  function aprontar(t) {
    if (!prontas.has(t)) {
      const arte = t === 1 ? [figura("img/tabuleiros/t1-mesa.webp"), figura("img/tabuleiros/t1-mesa-luz.webp")] : [figura(`img/tabuleiros/t${t}.webp`), figura(`img/tabuleiros/s${t}.webp`)];
      prontas.set(t, Promise.all([figura(`img/tabuleiros/t${t}-verso.webp`), ...arte]).then(([costas, foto, luz]) => ({ costas, foto, luz })));
    }
    return prontas.get(t);
  }
  function desmontar() {
    if (!kit) return;
    cena.remove(kit.grupo);
    kit.grupo.traverse((o) => { o.geometry?.dispose(); });
    kit.tex.dispose(); kit.verso.dispose();
    kit = null;
  }
  function montar(t, figs, arte, campo) {
    desmontar();
    const g = new THREE.Group();
    const k = { t, grupo: g, arte, pano: null, montes: {}, graos: {} };
    if (t === 1) {
      Object.assign(k, { H: W / ARTE.proporcao, pts: ARTE.casas, altar: ARTE.altar, faixa: ARTE.faixa, escala: .8, largo: 3.5, fio: "#b48f2a" });
      // duas fotos do mesmo tabuleiro: com a corda apagada e com ela acesa. A acesa entra até onde a corda já brilha.
      Object.assign(k, { foto: figs.foto, luz: figs.luz, corda: 0 });
      k.pano = document.createElement("canvas"); k.pano.width = figs.foto.naturalWidth; k.pano.height = figs.foto.naturalHeight;
      k.tex = nitida(new THREE.CanvasTexture(k.pano));
    } else {
      const v = arte.viewBox.baseVal, G = GEO[t], em = ([x, y]) => [(x - v.x) / v.width, (y - v.y) / v.height];
      Object.assign(k, { H: (W * v.height) / v.width, pts: G.p.map(em), altar: em(G.al), faixa: [0, 0, 1, 1], escala: .68, largo: 3.1, vb: [v.x, v.y] });
      k.fio = arte.querySelector(':scope > rect[fill="none"]')?.getAttribute("stroke") ?? "#b48f2a";
      k.pano = document.createElement("canvas"); k.pano.width = Math.round(v.width * PONTOS); k.pano.height = Math.round(v.height * PONTOS);
      k.tex = nitida(new THREE.CanvasTexture(k.pano));
    }
    k.fundo = -k.H / 2 - .98;                                  // a linha dos montes, do lado de lá do tabuleiro
    // a mesa tem a cor do ano; o ar em volta, a mesma cor mais funda
    const daMesa = t === 1 ? new THREE.Color(0x1b3f4c) : new THREE.Color(campo || "#1F4452").multiplyScalar(.8);
    const doAr = t === 1 ? new THREE.Color(0x0f262e) : new THREE.Color(campo || "#1F4452").multiplyScalar(.3);
    chao.material.color.copy(daMesa); cena.background.copy(doAr); cena.fog.color.copy(doAr);
    const c8 = (x) => Math.round(x * 255), rgb = { r: 0, g: 0, b: 0 };
    doAr.getRGB(rgb, THREE.SRGBColorSpace);
    document.documentElement.style.setProperty("--mesa-ar", `${c8(rgb.r)}, ${c8(rgb.g)}, ${c8(rgb.b)}`);

    mancha(caixa, W + .12, k.H + .12, .6, .004, g).position.set(.08, .004, .1);
    const borda = new THREE.MeshStandardMaterial({ color: t === 1 ? 0xb48f2a : new THREE.Color(k.fio).multiplyScalar(.72), roughness: .45, metalness: .35 });
    const tabuleiro = new THREE.Mesh(new THREE.BoxGeometry(W, ESP, k.H), [borda, borda, new THREE.MeshBasicMaterial({ map: k.tex }), borda, borda, borda]);
    tabuleiro.position.y = ESP / 2; g.add(tabuleiro);         // a arte fica com a cor exata da aprovada

    // as casas são peças de madeira com a foto em cima, como na prévia aprovada: a face é o próprio pano do tabuleiro, então o
    // anel da casa andada e o número sobem junto. O INÍCIO fica no plano, porque a etiqueta dele passa da borda da figura.
    const face = new THREE.MeshBasicMaterial({ map: k.tex }), lado = (t === 1 ? ARTE.lado : GEO[t].lado * 1.09 / arte.viewBox.baseVal.width) * W;
    k.pts.forEach(([u, v], i) => {
      if (!i) return;
      const c = CONTORNO[t][TRILHAS[t][i]], pos = new THREE.Vector3((u - .5) * W, ESP, (v - .5) * k.H), forma = new THREE.Shape(Array.from({ length: c.length / 2 }, (_, e) => new THREE.Vector2(c[2 * e] * lado, -c[2 * e + 1] * lado)));
      const formas = [forma];
      if (t > 1) { const [d, raio] = GEO[t].num, e = W / arte.viewBox.baseVal.width, disco = new THREE.Shape(); disco.absarc(0, -d * e, (Math.max(4.7, raio + .2) + .3) * e, 0, Math.PI * 2); formas.push(disco); }
      formas.forEach((f, qual) => {
        const geo = new THREE.ExtrudeGeometry(f, { depth: RELEVO + qual * .003, bevelEnabled: false, curveSegments: 20 }); geo.rotateX(-Math.PI / 2);
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let q = 0; q < p.count; q += 1) uv.setXY(q, (p.getX(q) + pos.x) / W + .5, .5 - (p.getZ(q) + pos.z) / k.H);
        const m = new THREE.Mesh(geo, [face, nogueira]); m.position.copy(pos); g.add(m);
      });
      mancha(t === 1 || t === 4 ? caixa : borrao, lado * (t === 1 || t === 4 ? 1.02 : 1.12), lado * (t === 1 || t === 4 ? 1.02 : 1.12), t === 1 || t === 4 ? .55 : .8, ESP + .003, g).position.set(pos.x + .035, ESP + .003, pos.z + .05);
    });

    // o verso da carta é a foto do verso que o app mostra quando a carta chega de costas
    k.verso = nitida(new THREE.Texture(figs.costas)); k.verso.needsUpdate = true;
    const matVerso = new THREE.MeshStandardMaterial({ map: k.verso, roughness: .6 });
    carta.material[4].map = k.verso; carta.material[4].needsUpdate = true;

    // os montes, um por naipe e o do Espelho, e o envelope do ano
    const nomes = t === 1 ? Object.keys(COR_1) : [...NAIPES_DO_ANO[t], "ESPELHO"];
    const corte = new THREE.MeshStandardMaterial({ roughness: .88, metalness: 0, map: pano(32, 128, (c, w, h) => { c.fillStyle = "#eee2c9"; c.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) { c.fillStyle = "#cdbd9f"; c.fillRect(0, y, w, 1); c.fillStyle = "#fff7e6"; c.fillRect(0, y + 1, w, 1); } }) });
    nomes.forEach((nome, i) => {
      const m = new THREE.Group();
      const cor = t === 1 ? COR_1[nome] : i < 5 ? GEO[t].sem[i] : 0x24424f;
      const bandeja = new THREE.Mesh(new THREE.BoxGeometry(.74, .05, 1.16), new THREE.MeshStandardMaterial({ color: new THREE.Color(cor), roughness: .6 }));
      bandeja.position.y = .025;
      const pilha = new THREE.Mesh(new THREE.BoxGeometry(.6, .2, 1.017), [corte, corte, matVerso, papel, corte, corte]);   // de lado, vê-se o corte das cartas
      pilha.position.y = .15;
      m.add(bandeja, pilha); m.position.set(-2.82 + i * PASSO_DOS_MONTES, 0, k.fundo); g.add(m); k.montes[nome] = m;
      mancha(caixa, .78, 1.2, .5, .005, g).position.set(m.position.x + .04, .005, m.position.z + .05);
    });
    const env = C(t)?.envelope ?? {}, titulo = env.titulo ?? "", onde = (env.epigrafe ?? "").split(", ").at(-1) ?? "";
    const frenteDoEnvelope = pano(760, 540, (c, w, h) => {
      const tinta = "#F3ECDD";
      c.fillStyle = COR_DO_ENVELOPE[t]; c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(0,0,0,.38)"; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * .56); c.lineTo(w, 0); c.stroke();
      c.strokeStyle = "#DDBB5C"; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
      c.fillStyle = tinta; c.textAlign = "center";
      let corpo = 52;
      do { c.font = `700 ${corpo}px "Gentium"`; corpo -= 2; } while (c.measureText(titulo).width > w - 70 && corpo > 24);
      c.fillText(titulo, w / 2, h * .84);
      c.font = 'italic 400 30px "Gentium"'; c.fillText(onde, w / 2, h * .93);
    });
    k.envelope = new THREE.Group();
    const beira = new THREE.MeshStandardMaterial({ color: new THREE.Color(COR_DO_ENVELOPE[t]), roughness: .85 });
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(1.06, .05, .75), [beira, beira, new THREE.MeshStandardMaterial({ map: frenteDoEnvelope, roughness: .8 }), beira, beira, beira]);
    corpo.position.y = .03;
    const lacre = new THREE.Mesh(new THREE.CylinderGeometry(.13, .14, .035, 36), selo); lacre.position.set(0, .07, .04);
    const rebordo = new THREE.Mesh(new THREE.TorusGeometry(.099, .011, 6, 28), selo); rebordo.rotation.x = Math.PI / 2; rebordo.position.set(0, .0875, .04);   // a borda alta do sinete
    k.envelope.add(corpo, lacre, rebordo); k.envelope.scale.setScalar(.82); k.envelope.position.set(2.74, 0, k.fundo + .05); k.envelope.rotation.y = -.14; g.add(k.envelope);
    const s = mancha(caixa, .9, .64, .45, .005, g); s.position.set(2.78, .005, k.fundo + .09); s.rotation.z = -.14;

    // no ano 1, as sementes de cada canteiro; nos outros, as fichas já estão no desenho do tabuleiro
    if (t === 1) for (const [naipe, lugares] of Object.entries(ARTE.canteiros)) k.graos[naipe] = lugares.map((ponto) => { const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 18, 12), matSemente); b.position.set((ponto[0] - .5) * W, ESP + .045, (ponto[1] - .5) * k.H); b.scale.setScalar(0); b.visible = false; g.add(b); return b; });
    cena.add(g);
    kit = k;
    casal.scale.setScalar(k.escala);
  }

  // ---------- a peça do casal: a casinha de madeira, a "nossa casa"
  // (uma casinha pequena, e não duas figuras: a peça não diz quem é o casal)
  function casinha() {
    const g = new THREE.Group();
    const veio = (claro, escuro) => pano(256, 256, (c, w, h) => {
      c.fillStyle = claro; c.fillRect(0, 0, w, h); let s = 11; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 46; i += 1) { const y = sorte() * h * 1.3 - 30, d = 18 + sorte() * 34; c.strokeStyle = escuro; c.globalAlpha = .08 + sorte() * .2; c.lineWidth = 1 + sorte() * 7; c.beginPath(); c.moveTo(-5, y + d); c.bezierCurveTo(w * .3, y + d * .2, w * .6, y + d * .9, w + 5, y - d * .3); c.stroke(); }
    });
    const madeira = (textura) => { textura.wrapS = textura.wrapT = THREE.RepeatWrapping; textura.repeat.set(2, 2); return new THREE.MeshStandardMaterial({ map: textura, roughness: .55 }); };
    const parede = madeira(veio("#5f3a23", "#24130a")), telha = new THREE.MeshStandardMaterial({ color: 0x7d5238, roughness: .6 }), vao = new THREE.MeshStandardMaterial({ color: 0x24130b, roughness: .8 });
    const frente = new THREE.Shape([[-.235, 0], [.235, 0], [.235, .3], [0, .53], [-.235, .3]].map(([x, y]) => new THREE.Vector2(x, y)));
    const corpo = new THREE.Mesh(new THREE.ExtrudeGeometry(frente, { depth: .34, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 2 }), parede); corpo.position.set(0, .008, -.17);
    const agua = (lado) => { const t = new THREE.Mesh(new THREE.BoxGeometry(.4, .05, .4), telha); t.position.set(lado * .143, .425, 0); t.rotation.z = -lado * .775; return t; };
    const arco = new THREE.Shape(); arco.moveTo(-.06, 0); arco.lineTo(.06, 0); arco.lineTo(.06, .14); arco.absarc(0, .14, .06, 0, Math.PI, false); arco.lineTo(-.06, 0);
    const porta = new THREE.Mesh(new THREE.ExtrudeGeometry(arco, { depth: .008, bevelEnabled: false }), vao); porta.position.set(0, .008, .176);
    g.add(corpo, agua(1), agua(-1), porta);
    return g;
  }
  const casal = new THREE.Group();
  const peca = casinha();
  casal.add(peca); casal.scale.setScalar(.92);
  casal.position.set(0, ESP, 0); cena.add(casal);
  const sombraDaCasa = mancha(borrao, .78, .7, .5, ESP + .004), sombraDoDado = mancha(borrao, .5, .5, .45, ESP + RELEVO + .005);
  // a sombra fica no tabuleiro quando a peça sobe: abre e clareia com a altura
  const assenta = (m, x, z, altura, tamanho = 1) => { m.position.x = x + altura * .12; m.position.z = z + altura * .1; m.scale.setScalar(tamanho * (1 + altura * .5)); m.material.opacity = m.userData.forca * Math.max(.25, 1 - altura * .55); };
  const anel = new THREE.Mesh(new THREE.RingGeometry(.455, .5, 56), new THREE.MeshBasicMaterial({ color: 0xe5be55, transparent: true, opacity: .8, depthWrite: false }));   // um filete, para não brigar com as casas
  anel.rotation.x = -Math.PI / 2; cena.add(anel);

  // ---------- o dado
  const pontos = { 1: [[.5, .5]], 2: [[.28, .28], [.72, .72]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.28, .28], [.72, .28], [.28, .72], [.72, .72]], 5: [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]], 6: [[.28, .24], [.72, .24], [.28, .5], [.72, .5], [.28, .76], [.72, .76]] };
  const faceDado = (v) => new THREE.MeshStandardMaterial({ roughness: .38, metalness: 0, map: pano(160, 160, (c, w) => { c.fillStyle = "#f6efe0"; c.fillRect(0, 0, w, w); c.fillStyle = "#1f4654"; for (const [x, y] of pontos[v]) { c.beginPath(); c.arc(x * w, y * w, 15, 0, 7); c.fill(); } }) });
  // faces do cubo, na ordem da biblioteca: +x, -x, +y, -y, +z, -z
  // quinas arredondadas de verdade: cada ponto do cubo é puxado para uma esfera pequena em volta do miolo
  const cubo = new THREE.BoxGeometry(.44, .44, .44, 8, 8, 8);
  { const pos = cubo.attributes.position, nor = cubo.attributes.normal, q = new THREE.Vector3(), centro = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      q.fromBufferAttribute(pos, i); centro.copy(q).clampScalar(-.165, .165); q.sub(centro).normalize();
      nor.setXYZ(i, q.x, q.y, q.z); q.multiplyScalar(.055).add(centro); pos.setXYZ(i, q.x, q.y, q.z);
    } }
  const dado = new THREE.Mesh(cubo, [3, 4, 1, 6, 2, 5].map(faceDado));
  dado.visible = false; cena.add(dado);
  const giro = (x, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z));
  const PARA_CIMA = { 1: giro(0, 0), 6: giro(Math.PI, 0), 2: giro(-Math.PI / 2, 0), 5: giro(Math.PI / 2, 0), 3: giro(0, Math.PI / 2), 4: giro(0, -Math.PI / 2) };

  // ---------- a carta que sai do monte, de costas, como a carta do app chega
  // na carta que voa o verso tem a cor exata do verso do app, para a troca de uma pela outra não aparecer
  const carta = new THREE.Mesh(new THREE.BoxGeometry(.6, 1.017, .012), [papel, papel, papel, papel, new THREE.MeshBasicMaterial({ fog: false }), papel]);
  carta.visible = false; cena.add(carta);
  const DEITADA = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));   // o verso para cima, como no monte

  // ---------- as sementes do ano 1, a onda da Maré e a poeira dourada no ar
  const matSemente = new THREE.MeshStandardMaterial({ color: 0xe6bd3a, roughness: .3, metalness: .5, emissive: 0x6b4d00, emissiveIntensity: .35 });
  const vagas = pano(256, 256, (c, w, h) => {
    c.fillStyle = "rgba(38,104,146,.78)"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(214,236,244,.75)"; c.lineWidth = 7; c.lineCap = "round";
    for (let y = 22; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 64) c.bezierCurveTo(x + 16, y - 20, x + 48, y + 20, x + 64, y); c.stroke(); }
  });
  vagas.wrapS = vagas.wrapT = THREE.RepeatWrapping; vagas.repeat.set(2, 3);
  const onda = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: vagas, transparent: true, opacity: 0, depthWrite: false }));
  onda.rotation.x = -Math.PI / 2; onda.visible = false; cena.add(onda);
  const poeira = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffe6a8, size: .05, transparent: true, opacity: .42, depthWrite: false, map: pano(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }) }));
  { const n = 120, p = new Float32Array(n * 3); let s = 7; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i += 1) { p[i * 3] = (sorte() - .5) * 11; p[i * 3 + 1] = .4 + sorte() * 4.5; p[i * 3 + 2] = (sorte() - .5) * 15; }
    poeira.geometry.setAttribute("position", new THREE.BufferAttribute(p, 3)); poeira.userData.base = p.slice(); cena.add(poeira); }

  // ---------- o tempo: os movimentos em andamento, tocados a cada quadro
  let T = 0;
  const fila = [];
  // `vale()` diz se a tela ainda é a mesma: o casal tocou para pular, o movimento vai direto ao fim
  const anima = (ms, f, { curva = suave, vale = () => true } = {}) => new Promise((ok) => { fila.push({ t0: T, fim: T + ms, f, curva, vale, ok }); });
  const espera = (ms, vale) => anima(ms, () => {}, { vale });

  // ---------- o pano do tabuleiro, do ano 2 ao 6: pintado de novo quando a página muda, e mais umas vezes logo depois,
  // porque as peças da página chegam aos poucos (a ficha que pousa, o anel que acende)
  let sujoAte = 0, pintadoEm = -999;
  function pintaPano() {
    pintadoEm = T;
    if (!kit?.pano || !kit.arte?.isConnected) return;
    const c = pincel(kit.pano);
    if (kit.t === 1) {
      const { width: w, height: h } = kit.pano, e = Math.max(w / 760, h / 1120), ate = w / 2 + (Number(kit.arte.querySelector("rect")?.getAttribute("width") ?? 0) - 380) * e;
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(kit.foto, 0, 0);
      const faixa = (x, larg, forca) => { c.save(); c.globalAlpha = forca; c.beginPath(); c.rect(x, 0, larg, h); c.clip(); c.drawImage(kit.luz, 0, 0, w, h); c.restore(); };
      if (Number(kit.arte.querySelector("rect")?.getAttribute("width")) > 0) { faixa(0, ate, 1); for (let i = 0; i < 14; i += 1) faixa(Math.round(ate) + i * Math.round(e * 5), Math.round(e * 5), 1 - (i + 1) / 15); }
      kit.tex.needsUpdate = true; tela.dataset.pano = "2"; tela.dataset.corda = String(Math.round(ate));
      return;
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = kit.fio; c.fillRect(0, 0, kit.pano.width, kit.pano.height);
    c.setTransform(PONTOS, 0, 0, PONTOS, -kit.vb[0] * PONTOS, -kit.vb[1] * PONTOS);
    const faltam = pintarArte(c, kit.arte);
    kit.tex.needsUpdate = true;
    tela.dataset.pano = String(faltam.feitas);   // quantas pinceladas o tabuleiro do ano levou, na última passada
    if (faltam.length) Promise.all(faltam.map(figura)).then(() => repintar(300), () => {});
  }
  function repintar(ms = 700) { sujoAte = Math.max(sujoAte, T + ms); pintaPano(); }

  // ---------- a câmera: de perto, seguindo o casal, ou a mesa toda. O tabuleiro fica no vão entre o alto e os botões.
  let vista = "perto", presa = false, camPronta = false, medirVao = () => null;
  const vao = { x: 0, y: 0, w: 1, h: 1 }, olho = new THREE.Vector3(), mira = new THREE.Vector3();
  const telaLarga = () => innerWidth >= 600 && innerHeight >= 520;      // tablet e computador
  function querCamera() {
    const H = kit.H, tg = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), fw = vao.w / innerWidth, fh = vao.h / innerHeight;
    if (vista === "toda") {
      const fundo = H + 1.5, d = Math.max((W + .5) / (2 * tg * cam.aspect * fw), fundo * (telaLarga() ? 1.12 : .93) / (2 * tg * fh)), alvo = new THREE.Vector3(0, 0, -.62);
      return [alvo.clone().addScaledVector(new THREE.Vector3(0, 1, .42).normalize(), d), alvo];
    }
    // de perto: uma faixa do tabuleiro, com o casal um pouco abaixo do meio e sem sobrar mesa vazia embaixo ou em cima
    // em tela larga a fileira de baixo, que está mais perto do olho, abre mais que o meio: a folga guarda os cantos, onde a casinha começa
    const largo = Math.min((W + .5) * 1.3, Math.max(kit.largo, kit.largo * (cam.aspect * fw) / .46)), d = largo / (2 * tg * cam.aspect * fw), rumo = new THREE.Vector3(0, .8, .62).normalize();
    const meioFundo = d * tg * fh / rumo.y, sobra = Math.max(0, W / 2 + .3 - largo / 2);
    // em tela larga o vão é alto, e a conta simples do fundo erra: o que está embaixo cabe menos, e o que está em cima, mais
    const cheia = telaLarga(), abre = tg * fh, embaixo = cheia ? d * abre / (rumo.y + rumo.z * abre) : meioFundo, emCima = cheia ? d * abre / (rumo.y - rumo.z * abre) : meioFundo;
    const [perto, longe] = [H / 2 + .35 - embaixo, kit.fundo - .75 + emCima];
    const f = new THREE.Vector3(THREE.MathUtils.clamp(casal.position.x, -sobra, sobra), 0, perto < longe ? (perto + longe) / 2 : THREE.MathUtils.clamp(casal.position.z - meioFundo * .28, longe, perto));
    if (cheia) {                                                       // a casinha inteira à vista, também nos cantos de baixo
      const meia = largo / 2 * (1 - (casal.position.z - f.z) * rumo.z / d) - .75;
      f.x = THREE.MathUtils.clamp(f.x, casal.position.x - meia, casal.position.x + meia);
    }
    return [f.clone().addScaledVector(rumo, d), f];
  }
  function mede() {
    const [w, h] = [innerWidth, innerHeight];
    r.setSize(w, h, false); cam.aspect = w / h;
    Object.assign(vao, medirVao() ?? { x: 0, y: h * .16, w, h: h * .66 });
    tela.dataset.vao = [vao.x, vao.y, vao.w, vao.h].map(Math.round).join(" ");
    // o centro da cena vai para o meio do vão, e não para o meio da tela
    cam.setViewOffset(w, h, w / 2 - (vao.x + vao.w / 2), h / 2 - (vao.y + vao.h / 2), w, h);
    cam.updateProjectionMatrix();
  }
  function sempre(dt) {
    const s = T / 1000;
    for (const o of [casal, anel, sombraDaCasa]) o.visible = Boolean(kit);
    const p = poeira.geometry.attributes.position, b = poeira.userData.base;
    for (let i = 0; i < p.count; i += 1) { p.array[i * 3 + 1] = b[i * 3 + 1] + .18 * Math.sin(s * .5 + i); p.array[i * 3] = b[i * 3] + .12 * Math.sin(s * .31 + i * 1.7); }
    p.needsUpdate = true;
    selo.emissiveIntensity = .25 + .2 * Math.sin(s * 1.7);
    if (!kit) { sombraDoDado.visible = false; return; }
    const k = casal.scale.x, porte = k / .92;
    anel.position.set(casal.position.x, casal.position.y + .008, casal.position.z); anel.material.opacity = .45 + .3 * Math.sin(s * 3.2); anel.scale.setScalar(porte * (1 + .06 * Math.sin(s * 3.2)));
    sombraDaCasa.position.y = casal.position.y + .006; assenta(sombraDaCasa, casal.position.x + .04, casal.position.z + .05, peca.position.y * k, porte);
    sombraDoDado.visible = dado.visible;
    if (dado.visible) { assenta(sombraDoDado, dado.position.x + .03, dado.position.z + .04, Math.max(0, dado.position.y - ESP - RELEVO - .22)); sombraDoDado.material.opacity *= dado.scale.x; }
    if (sujoAte && T - pintadoEm > 110) { if (T >= sujoAte) sujoAte = 0; pintaPano(); }
    if (!presa) {
      const [o, m] = querCamera(), q = camPronta ? 1 - Math.exp(-dt / 240) : 1; camPronta = true;
      olho.lerp(o, q); mira.lerp(m, q); cam.position.copy(olho); cam.lookAt(mira);
    }
  }
  let acordada = false, antes = 0;
  function quadro(agora) {
    if (!acordada) return;
    const dt = Math.min(50, agora - antes || 16); antes = agora; T += dt;
    for (let i = fila.length - 1; i >= 0; i -= 1) {
      const a = fila[i], acabou = T >= a.fim || !a.vale();
      a.f(acabou ? 1 : a.curva((T - a.t0) / (a.fim - a.t0)));
      if (acabou) { fila.splice(i, 1); a.ok(); }
    }
    sempre(dt); r.render(cena, cam);
    requestAnimationFrame(quadro);
  }
  function acordar() { if (acordada || document.hidden) return; acordada = true; antes = performance.now(); requestAnimationFrame(quadro); }
  // fora da tela a mesa para de desenhar, e o que estava em movimento chega ao fim
  function dormir() { acordada = false; for (const a of fila.splice(0)) { a.f(1); a.ok(); } }
  addEventListener("resize", mede);
  addEventListener("scroll", mede, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) dormir(); else if (!tela.hidden) acordar(); });

  // ---------- o que o app pede
  const raio = new THREE.Raycaster();
  let casa = 1, movendo = 0, pedido = null, vindo = 0;
  // onde a casinha aparece na tela, em pontos da página
  const ondeEsta = () => { const p = casal.position.clone().project(cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };
  const marca = () => { Object.assign(tela.dataset, { pronta: kit ? "1" : "0", ano: String(kit?.t ?? 0), casa: String(casa), vista, movendo: String(movendo) }); };
  const pousa = () => { if (kit) casal.position.copy(lugar(casa)); casal.rotation.z = 0; peca.position.y = 0; peca.rotation.z = 0; };
  function aplicar({ casa: onde, sementes = {}, vista: qual, arte = null }) {
    kit.arte = arte; mede();
    if (qual !== vista) { vista = qual; }
    if (!movendo) { casa = onde; pousa(); carta.visible = false; dado.visible = false; onda.visible = false; presa = false; }
    for (const [naipe, lista] of Object.entries(kit.graos)) lista.forEach((s, i) => {
      const tem = i < (sementes[naipe] ?? 0);
      if (tem && !s.visible) { s.visible = true; anima(420, (k) => s.scale.setScalar(.2 + 1.3 * Math.sin(k * Math.PI * .72))).then(() => s.scale.setScalar(1)); }
      if (!tem && s.visible) { s.visible = false; s.scale.setScalar(0); }
    });
    repintar(1500); marca(); acordar();
  }
  // `t` é o ano; `arte`, o desenho do tabuleiro que está na página (do ano 2 ao 6); `campo`, a cor do ano
  function mostrar(op) {
    pedido = op; medirVao = op.vao;
    if (kit?.t === op.t) return aplicar(op);
    if (vindo === op.t) return undefined;
    vindo = op.t; desmontar(); camPronta = false; marca(); mede(); acordar();
    return aprontar(op.t).then((figs) => {
      if (vindo === op.t) vindo = 0;
      if (pedido.t !== op.t) return;
      montar(op.t, figs, pedido.arte, pedido.campo); aplicar(pedido);
    }, (e) => { if (vindo === op.t) vindo = 0; aoFalhar(e); });
  }
  function descansar() { dormir(); carta.visible = false; dado.visible = false; onda.visible = false; presa = false; movendo = 0; pousa(); marca(); }

  async function rolar(face, vale = () => true) {
    if (!kit) return;
    movendo += 1; marca();
    const alvo = casal.position.clone().lerp(new THREE.Vector3(0, 0, casal.position.z * .55), .45); alvo.y = ESP + RELEVO + .22;
    const de = alvo.clone().add(new THREE.Vector3(2.4, 0, 2.6)), eixo = new THREE.Vector3(1, .35, .6).normalize(), q = new THREE.Quaternion();
    dado.visible = true; dado.scale.setScalar(1);
    await anima(1050, (k) => {
      dado.position.lerpVectors(de, alvo, solta(k)); dado.position.y = alvo.y + Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 1.7 * 2.6;
      dado.quaternion.copy(PARA_CIMA[face]).multiply(q.setFromAxisAngle(eixo, (1 - k) ** 2 * 15));
    }, { curva: reta, vale });
    movendo -= 1; marca();
  }
  const guardarDado = (vale) => anima(240, (k) => dado.scale.setScalar(1 - k), { vale }).then(() => { dado.visible = false; });

  // a casinha pula de casa em casa; `aoPisar(casa, quantas)` avisa cada casa
  async function andar(de, para, { vale = () => true, passo = 180, aoPisar = () => {} } = {}) {
    if (!kit) return;
    movendo += 1; marca();
    if (dado.visible) guardarDado(vale);
    const sentido = Math.sign(para - de), dura = Math.max(300, passo * 1.75);
    casa = de; pousa();
    for (let n = de; n !== para && vale() && kit; n += sentido) {
      const [a, b] = [lugar(n), lugar(n + sentido)];
      await anima(dura, (k) => {
        casal.position.lerpVectors(a, b, suave(k));
        peca.position.y = Math.sin(Math.PI * k) * .42; peca.rotation.z = -.09 * Math.sin(Math.PI * 2 * k);
      }, { curva: reta, vale });
      if (!vale()) break;
      casa = n + sentido; marca(); aoPisar(casa, Math.abs(casa - de));
      await espera(40, vale);
    }
    casa = para; pousa();
    movendo -= 1; marca();
  }

  // a carta sai do monte do naipe, sobe e vem de costas até ficar de frente para o casal, do tamanho da carta do app
  async function tirar(monte, vale = () => true, onde = null) {
    const pilha = kit?.montes[monte];
    if (!pilha) return;
    movendo += 1; marca();
    const p0 = pilha.position.clone(); p0.y = .27;
    sempre(0); presa = true;
    // `onde` é o retângulo da tela em que a carta do app vai aparecer: a carta da mesa para ali, do mesmo tamanho
    const alvo = onde ?? { x: vao.x + vao.w * .05, y: vao.y, w: vao.w * .9, h: vao.h };
    const tg = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), dc = 3.2, altura = 2 * dc * tg;
    const escala = Math.min(alvo.h / innerHeight * altura / 1.017, alvo.w / innerHeight * altura / .6);
    const frente = cam.getWorldDirection(new THREE.Vector3());
    raio.setFromCamera(new THREE.Vector2(((alvo.x + alvo.w / 2) / innerWidth) * 2 - 1, 1 - ((alvo.y + alvo.h / 2) / innerHeight) * 2), cam);
    const p2 = raio.ray.origin.clone().addScaledVector(raio.ray.direction, dc / raio.ray.direction.dot(frente));
    const p1 = p0.clone().lerp(p2, .35).add(new THREE.Vector3(0, 1.6, 0)), q2 = cam.quaternion.clone();
    carta.visible = true; carta.position.copy(p0); carta.quaternion.copy(DEITADA); carta.scale.setScalar(1);
    await anima(200, (k) => { carta.position.y = p0.y + k * .35; }, { vale });
    const a = carta.position.clone();
    await anima(760, (k) => {
      const u = 1 - k;
      carta.position.set(u * u * a.x + 2 * u * k * p1.x + k * k * p2.x, u * u * a.y + 2 * u * k * p1.y + k * k * p2.y, u * u * a.z + 2 * u * k * p1.z + k * k * p2.z);
      carta.quaternion.slerpQuaternions(DEITADA, q2, k); carta.scale.setScalar(1 + (escala - 1) * k);
    }, { vale });
    await espera(120, vale);
    movendo -= 1; marca();
  }

  // a Maré do ano 5: a onda passa por cima do tabuleiro; se as âncoras seguraram, o casal balança e fica
  async function mare(vale = () => true) {
    if (!kit) return;
    onda.visible = true; onda.scale.set(W + .3, kit.H + .3, 1); onda.position.set(0, ESP + RELEVO + .02, 0);
    await anima(1500, (k) => { onda.material.opacity = .66 * Math.sin(Math.PI * k); vagas.offset.y = k * .7; }, { curva: reta, vale });
    onda.visible = false; onda.material.opacity = 0;
  }
  async function balancar(vale = () => true) {
    if (!kit) return;
    movendo += 1; marca();
    await anima(1000, (k) => { casal.rotation.z = .2 * Math.sin(k * Math.PI * 4) * (1 - k); }, { curva: reta, vale });
    casal.rotation.z = 0;
    movendo -= 1; marca();
  }

  // o que há no ponto tocado da tela
  const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ESP), bate = new THREE.Vector3();
  function noPonto(x, y) {
    if (!kit) return null;
    raio.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), cam);
    if (raio.intersectObject(kit.envelope, true).length) return "envelope";
    if (!raio.ray.intersectPlane(plano, bate)) return null;
    const [u, v] = [bate.x / W + .5, bate.z / kit.H + .5], [u0, v0, u1, v1] = kit.faixa;
    return u >= u0 && u <= u1 && v >= v0 && v <= v1 ? "canteiros" : null;
  }
  mede(); sempre(0); r.render(cena, cam); marca();
  return { aprontar, mostrar, descansar, repintar, rolar, andar, tirar, mare, balancar, noPonto, ondeEsta };
}
