// As cenas do jogo: Maré, Cadeira, Ladrão, Mesa, porta, menu, envelope, Altar e selo do Pacto.
// O fundo é a foto aprovada (27/12/2026, preparada por ferramentas/figuras_realistas.py); o que muda na partida é desenhado por cima.
// Cada função devolve o texto de um <svg>. Nada depende de rede nem de biblioteca.
const n = (v) => Math.round(v * 100) / 100;
// Os nomes internos são fixos: a mesma tela tem de dar sempre o mesmo texto, senão ela se redesenha a cada aviso da rede.
const limpo = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const OURO = "#D9AE45";
const svg = (w, h, miolo, rotulo = "", classe = "desenho", encaixe = "xMidYMid slice") => `<svg class="${classe}" viewBox="0 0 ${w} ${h}" ${rotulo ? `role="img" aria-label="${rotulo}"` : 'aria-hidden="true" focusable="false"'} preserveAspectRatio="${encaixe}">${miolo}</svg>`;
const foto = (nome, w, h, extra = "") => `<image href="img/cenas/${nome}.webp" width="${w}" height="${h}" preserveAspectRatio="none" ${extra}/>`;

// ----------------------------------------------------------------- a Maré --
// `ancoras`: quantas seguraram (0 a 6). As que seguram ficam claras; as outras, apagadas.
export function mare({ ancoras = 3 } = {}) {
  return svg(390, 360, `<defs><linearGradient id="mare-v" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0B1B2C" stop-opacity=".82"/><stop offset=".55" stop-color="#0B1B2C" stop-opacity=".6"/><stop offset="1" stop-color="#0B1B2C" stop-opacity="0"/></linearGradient></defs>${foto("a-mare", 390, 360)}<rect width="390" height="104" fill="url(#mare-v)"/>${Array.from({ length: 6 }, (_, i) => foto(i < ancoras ? "ancora-presa" : "ancora-solta", 45.4, 45.4, `x="${n(48.75 + i * 58.5 - 22.7)}" y="${n(317.9 - 22.7)}"`)).join("")}`,
    ancoras ? `A maré bate na rocha. ${ancoras} ${ancoras === 1 ? "âncora segura" : "âncoras seguram"} a casa.` : "A maré bate na rocha.");
}

// ------------------------------------------------------- a Terceira Cadeira --
// `bilhetes`: 0 a 3 ou mais. O branco vem primeiro, depois o pardo, e o terceiro é outro branco por cima.
const BRANCO = "M426 653L611 628L640 696L445 727Z";
export function cadeira({ bilhetes = 0 } = {}) {
  const com = foto("cadeira-bilhetes", 1000, 872, 'clip-path="url(#cad-b)"');
  return svg(390, 340, `<defs><clipPath id="cad-b"><path d="${BRANCO}"/></clipPath></defs>${foto(bilhetes >= 2 ? "cadeira-bilhetes" : "cadeira", 390, 340)}
    ${bilhetes === 1 ? `<g transform="scale(.39)">${com}</g>` : ""}${bilhetes >= 3 ? `<g transform="scale(.39) translate(12 26) rotate(14 530 680)"><path d="${BRANCO}" fill="#1A120C" opacity=".45" transform="translate(4 6)"/>${com}</g>` : ""}`, `A terceira cadeira. ${["Nenhum bilhete", "Um bilhete", "Dois bilhetes", "Três bilhetes"][Math.min(3, bilhetes)]} no assento.`, "desenho", "xMidYMax slice");
}

// --------------------------------------------------------------- o Ladrão --
// A porta de casa vista de dentro. Aberta: a noite entra. Fechada: a tranca e o escudo.
export const ladrao = ({ fechado = false } = {}) => svg(390, 300, foto(fechado ? "ladrao-fechado" : "ladrao-aberto", 390, 300), fechado ? "A porta fechada, com o escudo e a tranca." : "A porta entreaberta à noite, e um vulto lá fora.");

// ------------------------------------------------------------------ a Mesa --
// Vista de cima: cinco lugares para convidados e, no pé da mesa, o casal. `lugares`: [{ nome, fichas: ["T","D"], espacos: ["T","D","E"] }]
const FICHA = { T: ["#4F6B3E", '<path d="M-3 -4.400H3L-3 4.400H3Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>'], D: ["#A8751F", '<circle r="4" fill="none" stroke="#fff" stroke-width="1.500"/><path d="M0 -1.800V1.800" stroke="#fff" stroke-width="1.500" stroke-linecap="round"/>'], E: ["#A8402C", '<path d="M1.200 -5L-3 .8H0L-1.200 5L3 -.8H0Z" fill="#fff"/>'] };
export function mesa({ lugares = [] } = {}) {
  const ficha = (x, y, tipo, posta) => `<g transform="translate(${n(x)} ${n(y)})">${posta ? `<circle r="9.200" fill="${FICHA[tipo][0]}" stroke="#FFF6E4" stroke-width="1.400"/>${FICHA[tipo][1]}` : `<circle r="9.200" fill="#5E3A24" stroke="#F1E3CC" stroke-width="1.300"/>`}</g>`;
  const corta = (l) => (l.length > 15 ? `${l.slice(0, 14).trim()}…` : l);
  // [prato, etiqueta (centro e topo), centro das fichas]
  const LADO = 96, L = [[[190.7, 81.9], [296.4, 36.6], [194.6, 123.6]], [[145.1, 163.4], [49.6, 191], [149.4, 205.1]], [[239.1, 163.4], [340.4, 191], [243, 205.1]], [[145.1, 253.1], [49.6, 281.2], [149.4, 294.8]], [[239.1, 253.1], [340.4, 281.2], [243, 294.8]]];
  const nome = ([x, y], t) => { const p = t.split(" "), k = Math.ceil(p.length / 2), m = t.length > 14 && p.length > 1 ? [p.slice(0, k).join(" "), p.slice(k).join(" ")].map(corta) : [corta(t)], a = m.length * 13 + 9.5; return `<rect x="${n(x - LADO / 2)}" y="${y}" width="${LADO}" height="${a}" rx="2" fill="#24140E"/>${m.map((l, i) => `<text x="${x}" y="${n(y + 15 + i * 13)}" text-anchor="middle" font-family="Lato" font-weight="700" font-size="11.500" fill="#FFF8EA">${limpo(l)}</text>`).join("")}`; };
  const coracao = ([x, y]) => foto("coracao", 20, 20, `x="${n(x - 10)}" y="${n(y - 9.500)}"`);
  const sentado = (i) => lugares[i] && lugares[i].fichas.length >= lugares[i].espacos.length;
  return svg(390, 420, `${foto("a-mesa", 390, 420)}${[[155.200, 342], [226.600, 342]].map(coracao).join("")}
    ${L.map(([prato, etiqueta, [fx, fy]], i) => `${sentado(i) ? coracao(prato) : ""}${(lugares[i]?.espacos ?? ["T", "D", "E"]).map((tipo, k) => { const resta = [...(lugares[i]?.fichas ?? [])]; for (let z = 0; z < k; z += 1) { const w = resta.indexOf(lugares[i].espacos[z]); if (w >= 0) resta.splice(w, 1); } return ficha(fx + (k - 1) * 20.300, fy, tipo, resta.includes(tipo)); }).join("")}${lugares[i]?.nome ? nome(etiqueta, lugares[i].nome) : ""}`).join("")}`, "A Mesa vista de cima, com cinco lugares para convidados e o casal ao pé.");
}

// ------------------------------------------------------- uma porta se abriu --
// `quantas`: portas já abertas (1 a 5); `t`: a temporada. A porta de agora é a da foto; as outras ficam na trilha de baixo.
export function porta({ quantas = 1, t = 1 } = {}) {
  return svg(390, 366, `${foto(`porta-${t}`, 390, 366)}${Array.from({ length: 5 }, (_, i) => { const on = i < quantas; return `<g transform="translate(${95 + i * 50} 330)"><path d="M-12 16V-18H12V16Z" fill="${on ? "#FFE3A1" : "none"}" stroke="${on ? "#F1D9A0" : "#D9D2C0"}" stroke-width="${i === quantas - 1 ? 2.600 : 1.500}" ${on ? "" : 'opacity=".6"'}/>${on ? '<path d="M-12 16V-18L1 -13V20Z" fill="#23505A" stroke="#F1D9A0" stroke-width=".800"/><circle cx="-2" cy="1" r="1.200" fill="#F1D9A0"/>' : '<circle cx="7.500" cy="0" r="1.300" fill="#D9D2C0" opacity=".7"/>'}</g>`; }).join("")}`, `Porta ${quantas} de 5, aberta.`);
}

// --------------------------------------------------------- ícones do menu --
// No traço dos ícones aprovados das temporadas 2 a 6: quadro de 24, linha de 2.3, pontas redondas.
export const MENU = {
  voltar: "M20 12H4.500M10.500 5.500L4 12l6.500 6.500",
  fechar: "M6 6l12 12M18 6L6 18",
  chao: "M3 11.500L12 4.500l9 7M2.500 20.500h19M12 11.200a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM8.300 20.300c0-3.300 1.600-4.300 3.700-4.300s3.700 1 3.700 4.300",
  ajuda: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.300 9.500a2.700 2.700 0 1 1 4 2.400c-.900.500-1.300 1-1.300 1.900M12 16.800v.100",
  guardar: "M7.500 2.500h9a1.800 1.800 0 0 1 1.800 1.800v15.400a1.800 1.800 0 0 1-1.800 1.800h-9a1.800 1.800 0 0 1-1.800-1.800V4.300a1.800 1.800 0 0 1 1.800-1.800zM9 11.300c1.600 2 4.400 2 6 0M12 12.900v1.900",
  letra: "M2.500 19L8 5.500 13.500 19M4.400 14.500h7.200M15.500 19l3.200-7.800L22 19M16.600 16.400h4.200",
  caderneta: "M6.500 3h12v18h-12a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.500 3v18M11.800 8h3.700M11.800 12h3.700",
  video: "M3.500 5h17a1.500 1.500 0 0 1 1.500 1.500v11a1.500 1.500 0 0 1-1.500 1.500h-17A1.500 1.500 0 0 1 2 17.500v-11A1.500 1.500 0 0 1 3.500 5zM10 9v6l5-3z",
  regras: "M5 3.500h14v17H5zM8.500 8h7M8.500 12h7M8.500 16h4",
  som: "M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16 9a4.200 4.200 0 0 1 0 6M18.700 6.500a8 8 0 0 1 0 11",
  mudo: "M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5",
  ajustes: "M4 7h8.500M17.500 7H20M4 17h2.500M11.500 17H20M15 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM9 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
};
export const iconeMenu = (qual) => `<svg class="im" viewBox="-0.5 -0.5 25 25" aria-hidden="true" focusable="false"><path d="${MENU[qual]}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ------------------------------------------------------------- o envelope --
// O envelope da foto já traz o nome escrito. Aberto, é a mesma foto com a aba erguida e a carta de fora; o lacre fica partido ao meio.
// `titulo`: ["O JARDIM", "FECHADO"]. O Jardim é o mesmo envelope nas seis.
export function envelope({ t = 1, aberto = false, titulo = [] } = {}) {
  const nome = titulo.join(" "), k = nome === "O JARDIM FECHADO" ? 1 : t, img = foto(`envelope-${k}`, 300, 430);
  if (!aberto) return svg(300, 430, img, `Envelope lacrado: ${nome}.`, "envelope-novo");
  return svg(300, 430, `<defs><clipPath id="env-b"><path d="M0 430V27H20.500L144 178Q152 189 160 178L283 27H300V430Z"/></clipPath></defs>${img}<path d="M22 26H282V200H22Z" fill="#1B0B0F" opacity=".5"/>
    <g><path d="M36 8H268V210H36Z" fill="#000" opacity=".25" transform="translate(2 4)"/><rect x="36" y="8" width="232" height="202" rx="3" fill="#F7F0DF"/><rect x="43" y="15" width="218" height="190" rx="2" fill="none" stroke="${OURO}" stroke-width="1.200"/>${foto("coracao", 34, 34, 'x="135" y="48"')}</g>
    <g clip-path="url(#env-b)">${img}</g>`, `Envelope aberto: ${nome}.`, "envelope-novo");
}

// ---------------------------------------------------------- fundo do Altar --
// A foto da capa do ano, baixa de tom, atrás do texto. O texto fica no centro; a foto vive no pé.
export const altar = ({ t = 1 } = {}) => svg(390, 843, foto(`altar-${t}`, 390, 843), "", "fundo-altar", "xMidYMax slice");

// ------------------------------------------------------------ selo do Pacto --
// Aparece quando os dois assinam. A medalha é a foto; a data é a do casal, escrita no anel.
export function selo({ data = "" } = {}) {
  return svg(150, 172, `<defs><path id="sel-k" d="M22.900 72.100a52 52 0 0 0 104 0"/></defs>${foto("selo", 150, 172)}<text font-family="Lato" font-weight="700" font-size="7.600" letter-spacing=".700" fill="#FFF8EA" text-anchor="middle"><textPath href="#sel-k" startOffset="50%">${limpo(data)}</textPath></text>`, `Selo do Pacto: ASSINADO PELOS DOIS, ${limpo(data)}.`, "selo-pacto");
}
