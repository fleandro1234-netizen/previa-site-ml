// Os desenhos aprovados em 26/12/2026: Maré, Cadeira, Ladrão, Mesa, porta, menu, envelope, Altar e selo do Pacto.
// Tudo em SVG, no traço dos tabuleiros aprovados: forma chapada em dois tons, luz da esquerda, fio claro fino, dourado só no que importa.
// Cada função devolve o texto de um <svg>. Nada depende de rede nem de biblioteca.
const n = (v) => Math.round(v * 100) / 100;
// Os nomes internos são fixos: a mesma tela tem de dar sempre o mesmo texto, senão ela se redesenha a cada aviso da rede.
const limpo = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const OURO = "#D9AE45", CREME = "#F3EBDA", PETROLEO = "#1F4452", VINHO = "#8A3344";
const svg = (w, h, miolo, rotulo = "", classe = "desenho", encaixe = "xMidYMid slice") => `<svg class="${classe}" viewBox="0 0 ${w} ${h}" ${rotulo ? `role="img" aria-label="${rotulo}"` : 'aria-hidden="true" focusable="false"'} preserveAspectRatio="${encaixe}">${miolo}</svg>`;
const degrade = (i, cores, vert = true) => `<linearGradient id="${i}" x1="0" y1="0" x2="${vert ? 0 : 1}" y2="${vert ? 1 : 0}">${cores.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
const cruz = (x, y, a, c = OURO) => `<path d="M${n(x - a * .1)} ${n(y - a * .5)}h${n(a * .2)}v${n(a * .26)}h${n(a * .26)}v${n(a * .19)}h${n(-a * .26)}v${n(a * .55)}h${n(-a * .2)}v${n(-a * .55)}h${n(-a * .26)}v${n(-a * .19)}h${n(a * .26)}z" fill="${c}"/>`;
const medalhao = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${n(r * 1.13)}" fill="none" stroke="${OURO}" stroke-width="${n(r * .035)}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${PETROLEO}"/>${cruz(x, y, r * 1.05)}`;

// as cores de cada temporada, tiradas da arte aprovada
export const COR = {
  1: { fundo: "#1F4452", alto: "#2A5868", baixo: "#17343F", claro: "#8FB3BE", sinal: "#D9AE45" },
  2: { fundo: "#38274B", alto: "#4B345F", baixo: "#291B39", claro: "#E9A24B", sinal: "#F4C257" },
  3: { fundo: "#3B4850", alto: "#5B6B75", baixo: "#2B363D", claro: "#A9B8C1", sinal: "#D9AE45" },
  4: { fundo: "#7E351E", alto: "#9A4528", baixo: "#632814", claro: "#F0B79A", sinal: "#F2C56B" },
  5: { fundo: "#1B2D47", alto: "#27446A", baixo: "#132136", claro: "#8FAEC4", sinal: "#D9AE45" },
  6: { fundo: "#34502A", alto: "#4C6E3B", baixo: "#263C1E", claro: "#BFD59B", sinal: "#E3B54A" },
};

// ----------------------------------------------------------------- a Maré --
// `ancoras`: quantas seguraram (0 a 6); `recuo`: casas que o peão voltou (0 = ficou firme)
export function mare({ ancoras = 3, recuo = 1 } = {}) {
  const g = "mar-c", a = "mar-a", v = "mar-v";
  const chuva = Array.from({ length: 26 }, (_, i) => { const x = (i * 71) % 410, y = (i * 47) % 190; return `<path d="M${x} ${y}l-5 17"/>`; }).join("");
  // o mar é visto em corte: em cima a onda, embaixo as âncoras presas no fundo
  const onda = (y, h, c, op, d = 0) => `<path d="M-10 ${y}C${40 + d} ${y - h} ${80 + d} ${y - h} ${125 + d} ${y - 2}S${205 + d} ${y + h * .7} ${255 + d} ${y - 4}S${340 + d} ${y - h} 400 ${y - 6}V400H-10Z" fill="${c}" opacity="${op}"/>`;
  const crista = (y, h, d, c, e) => `<path d="M-10 ${y}C${40 + d} ${y - h} ${80 + d} ${y - h} ${125 + d} ${y - 2}S${205 + d} ${y + h * .7} ${255 + d} ${y - 4}S${340 + d} ${y - h} 400 ${y - 6}" fill="none" stroke="${c}" stroke-width="${e}"/>`;
  const degraus = [[60, 233], [112, 219], [164, 205]];
  const pedra = ([x, y], cheia) => `<path d="M${x - 25} ${y}l7 -8h36l8 9 -5 13h-39z" fill="${cheia ? "#93A6B2" : "#6F8492"}" stroke="#C9D6DC" stroke-width="1.1"/><path d="M${x + 4} ${y - 8}h14l8 9 -5 13h-12z" fill="#5F7482" opacity=".55"/>`;
  const onde = recuo > 0 ? 1 : 2;
  const peao = (p, op = 1) => `<svg x="${p[0] - 21}" y="${p[1] - 41}" width="42" height="35" viewBox="0 0 60 50" opacity="${op}"><use href="#peao"/></svg>`;
  const pos = [[74, 318], [122, 332], [170, 320], [218, 334], [266, 321], [314, 333]];
  const ancora = ([x, y], i) => { const ok = i < ancoras; return `<g opacity="${ok ? 1 : .22}"><path d="M${x} ${y - 13}C${x + (232 - x) * .25} ${y - 46} ${n(232 + (x - 232) * .3)} 278 ${n(232 + (x - 232) * .24)} 240" fill="none" stroke="${ok ? OURO : "#7F9AAC"}" stroke-width="1.6" ${ok ? 'stroke-dasharray="4.5 2.6"' : 'stroke-dasharray="1.5 5"'}/><g transform="translate(${x - 12} ${y - 15}) scale(1)" fill="none" stroke="${ok ? OURO : "#7F9AAC"}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v13M12 3.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM8 11.5h8M4 13.5C4 18 8 21 12 21s8-3 8-7.5"/></g></g>`; };
  return svg(390, 360, `<defs>${degrade(g, [[0, "#132136"], [.6, "#24466A"], [1, "#2E5C80"]])}${degrade(a, [[0, "#2F6C8E"], [.5, "#1E486A"], [1, "#132A45"]])}${degrade(v, [[0, "#CDB983", .5], [1, "#CDB983", .22]])}</defs>
    <rect width="390" height="360" fill="url(#${g})"/><g stroke="#A9C1D2" stroke-width="1" opacity=".28">${chuva}</g>
    <path d="M285 -4L352 -4L292 122L196 122Z" fill="url(#${v})"/>
    ${onda(196, 20, "#2C5F82", .75, 26)}
    ${degraus.map((p, i) => pedra(p, i === onde)).join("")}
    <path d="M176 122l38 -38 58 -6 44 34 10 58 -26 58 -34 36h-66l-28 -44 -8 -54z" fill="#93A6B2" stroke="#D3DEE3" stroke-width="1.6" stroke-linejoin="round"/><path d="M272 78l44 34 10 58 -26 58 -34 36 -12 -70z" fill="#6E8594"/><path d="M176 122l38 -38 58 -6 -18 24z" fill="#B3C2CA" opacity=".75"/>
    ${medalhao(247, 158, 37)}
    ${recuo > 0 ? `<g fill="none" stroke="${OURO}" stroke-linecap="round" stroke-linejoin="round"><path d="M164 186C160 158 128 150 115 168" stroke-width="2.200" stroke-dasharray=".5 5.500"/><path d="M124.500 167L113.500 171L114 159.500" stroke-width="2.200"/></g>` : ""}
    ${peao(degraus[onde])}
    ${onda(238, 17, `url(#${a})`, .93)}${crista(238, 17, 0, "#CFE3EC", 2.2)}${crista(250, 13, 22, "#7FB0C8", 1)}
    <path d="M-5 343C60 334 130 349 200 342S330 336 395 345V365H-5Z" fill="#0F2036"/>
    ${pos.map(ancora).join("")}`, ancoras ? `A maré bate na rocha. ${ancoras} ${ancoras === 1 ? "âncora segura" : "âncoras seguram"} a casa.` : "A maré bate na rocha.");
}

// ------------------------------------------------------- a Terceira Cadeira --
// `bilhetes`: 0 a 3 ou mais. A coroa de folhas é a do tabuleiro da Herança.
export function cadeira({ bilhetes = 0 } = {}) {
  const cx = 195, cy = 166, R = 128;
  const folha = (i, q) => { const an = (i / q) * Math.PI * 2 - Math.PI / 2, x = cx + R * Math.cos(an), y = cy + R * Math.sin(an), c = ["#8FB34B", "#B7D06B", "#DCE8B9", "#7BA33F"][(i * 7) % 4], f = i % 6 === 2; return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n((an * 180) / Math.PI + 90)})"><path d="M0 -19C9 -11 12.5 -5 12.5 1.5A12.5 12.5 0 0 1 -12.5 1.5C-12.5 -5 -9 -11 0 -19Z" fill="${c}"/><path d="M0 -19C9 -11 12.5 -5 12.5 1.5A12.5 12.5 0 0 1 0 14Z" fill="#26401C" opacity=".13"/>${f ? '<circle r="4.6" cy="2" fill="#D67726"/>' : ""}</g>`; };
  const papel = (x, y, g, k = 1) => `<g transform="translate(${x} ${y}) rotate(${g}) scale(${k})"><path d="M-19 -13H19V13H-19Z" fill="#5B3A20" opacity=".22" transform="translate(1.6 2.2)"/><path d="M-19 -13H19V13H-19Z" fill="#FFFDF5"/><path d="M19 -13V13H4Z" fill="#EFE5CE"/><path d="M-14 -6.5H8M-14 -1H11M-14 4.500H2" stroke="#8C7A58" stroke-width="1.5" stroke-linecap="round"/></g>`;
  const M = { a: "#B9713C", b: "#9A5A2E", c: "#7B4522", l: "#D4925A" };
  // a cadeira, de frente: encosto com três ripas, assento, pernas e travessa. Metade em luz, metade em sombra
  const cad = `<ellipse cx="195" cy="262" rx="74" ry="9" fill="#5F7A47" opacity=".32"/>
    <path d="M150 176h11v84h-11zM229 176h11v84h-11z" fill="${M.c}"/><path d="M161 236h68v7h-68z" fill="${M.c}"/>
    <path d="M147 74q0 -8 7 -8h4q6 0 6 8V182h-17z" fill="${M.a}"/><path d="M226 74q0 -8 6 -8h4q7 0 7 8V182h-17z" fill="${M.b}"/>
    ${[82, 108, 134].map((y) => `<path d="M163 ${y}q32 -7 64 0v14q-32 -7 -64 0z" fill="${M.a}"/><path d="M195 ${y - 3.5}q18 0 32 3.500v14q-14 -3.500 -32 -3.500z" fill="${M.b}"/>`).join("")}
    <path d="M144 180h102l10 18H134z" fill="${M.l}"/><path d="M195 180h51l10 18h-61z" fill="${M.a}"/><path d="M134 198h122v10H134z" fill="${M.b}"/><path d="M195 198h61v10h-61z" fill="${M.c}"/>
    <path d="M139 208h12v56h-12z" fill="${M.a}"/><path d="M239 208h12v56h-12z" fill="${M.b}"/>`;
  const f = Array.from({ length: 27 }, (_, i) => i);
  return svg(390, 340, `<rect width="390" height="340" fill="#4B6C3A"/><path d="M0 0H390V340H0Z" fill="#34502A" opacity=".35"/>
    <g fill="#5E8148" opacity=".45">${[[28, 40, 20], [352, 58, 40], [22, 214, -30], [366, 232, 15], [338, 322, 60], [52, 318, 10]].map(([x, y, r]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(1.5)" d="M0 -19C9 -11 12.5 -5 12.5 1.5A12.5 12.5 0 0 1 -12.5 1.5C-12.5 -5 -9 -11 0 -19Z"/>`).join("")}</g>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="#E8EED2"/><path d="M${cx} ${cy - R}A${R} ${R} 0 0 1 ${cx} ${cy + R}Z" fill="#DCE5C0"/>
    <path d="M${cx - 116} 217A${R} ${R} 0 0 0 ${cx + 116} 217Z" transform="translate(0 4)" fill="#C9D6A5"/>
    ${f.map((i) => folha(i, 27)).join("")}${cad}
    ${bilhetes >= 3 ? papel(214, 184, 9) : ""}${bilhetes >= 2 ? papel(178, 185, -11) : ""}${bilhetes >= 1 ? papel(196, 181, 3, 1.06) : ""}`, `A terceira cadeira. ${["Nenhum bilhete", "Um bilhete", "Dois bilhetes", "Três bilhetes"][Math.min(3, bilhetes)]} no assento.`);
}

// --------------------------------------------------------------- o Ladrão --
// A porta de casa vista de dentro, à noite. Aberta: a sombra entra. Fechada: a tranca e o escudo.
export function ladrao({ fechado = false } = {}) {
  const p = "lad-p", c = "lad-c", z = "lad-z";
  const parede = `<rect width="390" height="300" fill="url(#${p})"/><g stroke="#5C6B74" stroke-width="1" opacity=".35">${Array.from({ length: 14 }, (_, i) => `<path d="M${-40 + i * 36} 236L${40 + i * 36} -4"/>`).join("")}</g><path d="M0 226H390V236H0Z" fill="#26313A"/><path d="M0 236H390V300H0Z" fill="#2B2F35"/><g stroke="#3A4048" stroke-width="1">${[252, 274].map((y) => `<path d="M0 ${y}H390"/>`).join("")}</g>`;
  const batente = `<path d="M131 30H259V236H131Z" fill="#7F8F99"/><path d="M195 30H259V236H195Z" fill="#65757F"/>`;
  if (fechado) return svg(390, 300, `<defs>${degrade(p, [[0, "#4A5862"], [1, "#36424B"]])}</defs>${parede}${batente}
    <path d="M141 40H249V236H141Z" fill="#2F5A6B"/><path d="M195 40H249V236H195Z" fill="#274C5B"/>
    ${[[151, 52, 36, 62], [203, 52, 36, 62], [151, 166, 36, 58], [203, 166, 36, 58]].map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${i % 2 ? "#2E5868" : "#3A6A7D"}" stroke="#1F4452"/>`).join("")}
    <path d="M195 112c13 5 26 6 34 6 0 30 -8 52 -34 64 -26 -12 -34 -34 -34 -64 8 0 21 -1 34 -6z" fill="#A9B8C1" stroke="#E2E9EC" stroke-width="1.6"/><path d="M195 119c10 4 20 5 27 5 -1 24 -8 41 -27 50z" fill="#8597A2"/><path d="M195 119c-10 4 -20 5 -27 5 1 24 8 41 27 50z" fill="#4A6470"/>${cruz(195, 146, 34)}
    <path d="M118 139h34v12h-34zM238 139h34v12h-34z" fill="${OURO}"/><path d="M118 145h34v6h-34zM238 145h34v6h-34z" fill="#B78C2E"/>`, "A porta fechada, com o escudo e a tranca.");
  return svg(390, 300, `<defs>${degrade(p, [[0, "#39454E"], [1, "#242D34"]])}${degrade(c, [[0, "#1A2C48"], [1, "#5F86A8"]])}${degrade(z, [[0, "#A9C6DC", .75], [1, "#A9C6DC", .08]])}</defs>${parede}${batente}
    <path d="M141 40H249V236H141Z" fill="url(#${c})"/><circle cx="222" cy="72" r="10" fill="#E9EEF0"/><g fill="#DCE8F0" opacity=".8"><circle cx="198" cy="58" r="1.1"/><circle cx="238" cy="98" r="1.1"/><circle cx="205" cy="96" r=".9"/></g><path d="M141 206C170 196 220 212 249 202V236H141Z" fill="#1D3040"/>
    <path d="M176 236H249L338 300H92Z" fill="url(#${z})"/>
    <path d="M214 122C204 121 199 130 197 143C195 157 187 163 184 180L179 236H248L243 180C240 163 233 157 231 143C229 130 224 123 214 122Z" fill="#0C131A"/><path d="M214 122C224 123 229 130 231 143C233 157 240 163 243 180L248 236" fill="none" stroke="#8FB4D0" stroke-width="1.500" opacity=".7"/>
    <path d="M176 236H249L268 300H116C124 286 150 262 176 236Z" fill="#0C131A" opacity=".66"/>
    <path d="M141 40L176 52V248L141 236Z" fill="#2F5A6B" stroke="#1F4452"/><path d="M147 58L170 65V126L147 121ZM147 143L170 149V228L147 222Z" fill="#3A6A7D" stroke="#1F4452"/><circle cx="171" cy="146" r="3" fill="${OURO}"/>`, "A porta entreaberta à noite, e uma sombra que entra.");
}

// ------------------------------------------------------------------ a Mesa --
// Vista de cima: cinco lugares para convidados e, no pé da mesa, o casal. `lugares`: [{ nome, fichas: ["T","D"], espacos: ["T","D","E"] }]
const FICHA = { T: ["#4F6B3E", '<path d="M-3 -4.400H3L-3 4.400H3Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>'], D: ["#A8751F", '<circle r="4" fill="none" stroke="#fff" stroke-width="1.500"/><path d="M0 -1.800V1.800" stroke="#fff" stroke-width="1.500" stroke-linecap="round"/>'], E: ["#A8402C", '<path d="M1.200 -5L-3 .8H0L-1.200 5L3 -.8H0Z" fill="#fff"/>'] };
const PRATO = ["#C85237", "#CE8F28", "#6C815D", "#7E4F35", "#893446"];
export function mesa({ lugares = [] } = {}) {
  const ficha = (x, y, tipo, posta) => `<g transform="translate(${n(x)} ${n(y)})">${posta ? `<circle cy="1.600" r="9" fill="#3A170A" opacity=".45"/><circle r="9" fill="${FICHA[tipo][0]}" stroke="#FFF6E4" stroke-width="1.400"/>${FICHA[tipo][1]}` : `<circle r="8.500" fill="none" stroke="#F3DCC0" stroke-width="1.300" stroke-dasharray="2.600 2.400" opacity=".75"/>`}</g>`;
  const cadeiraDeCima = (x, y, ang, c1, c2, op = 1) => `<g transform="translate(${x} ${y}) rotate(${ang})" opacity="${op}"><rect x="-23" y="-19" width="46" height="36" rx="8" fill="${c1}"/><path d="M0 -19H15a8 8 0 0 1 8 8V9a8 8 0 0 1 -8 8H0Z" fill="${c2}"/><rect x="-25" y="-26" width="50" height="9" rx="4.500" fill="${c2}"/></g>`;
  const prato = (x, y, c, s) => `<g transform="translate(${x} ${y})"><ellipse cy="2.600" rx="21" ry="21" fill="#4A1F0F" opacity=".3"/><circle r="21" fill="#FFFAF0" stroke="${s ? OURO : "#E7D5BB"}" stroke-width="${s ? 2.4 : 1.2}"/><circle r="14" fill="none" stroke="${c}" stroke-width="1.500" opacity="${s ? 1 : .55}"/>${s ? `<path d="M0 6.500C-11 -1 -6 -9 0 -3.500C6 -9 11 -1 0 6.500Z" fill="${c}"/>` : ""}<path d="M-28.500 -9V9M-31 -9V-4a2.500 2.500 0 0 0 5 0V-9M28.500 -9V9" stroke="#FBEBD2" stroke-width="1.500" stroke-linecap="round" fill="none"/></g>`;
  const corta = (l) => (l.length > 13 ? `${l.slice(0, 12).trim()}…` : l);
  const nome = (x, y, t, anc, s) => { const p = t.split(" "), k = Math.ceil(p.length / 2), m = t.length > 12 && p.length > 1 ? [p.slice(0, k).join(" "), p.slice(k).join(" ")].map(corta) : [corta(t)]; return m.map((l, i) => `<text x="${x}" y="${y + i * 15}" text-anchor="${anc}" font-family="Lato" font-weight="700" font-size="12" letter-spacing=".300" fill="#FFF3DF" opacity="${s ? 1 : .85}">${limpo(l)}</text>`).join(""); };
  // [cadeira, giro, prato, nome, fichas]
  const L = [
    [[195, 34], 0, [195, 90], [232, 32, "start"], [[173, 126], [195, 126], [217, 126]]],
    [[88, 162], -90, [147, 162], [10, 206, "start"], [[125, 198], [147, 198], [169, 198]]],
    [[302, 162], 90, [243, 162], [380, 206, "end"], [[221, 198], [243, 198], [265, 198]]],
    [[88, 254], -90, [147, 254], [10, 298, "start"], [[125, 290], [147, 290], [169, 290]]],
    [[302, 254], 90, [243, 254], [380, 298, "end"], [[221, 290], [243, 290], [265, 290]]],
  ];
  const sentado = (i) => lugares[i] && lugares[i].fichas.length >= lugares[i].espacos.length;
  const g = "mes-t";
  return svg(390, 420, `<defs>${degrade(g, [[0, "#A9602F"], [1, "#8C4A22"]])}</defs><rect width="390" height="420" fill="#7E351E"/><g stroke="#6B2B17" stroke-width="1.400" opacity=".6">${Array.from({ length: 13 }, (_, i) => `<path d="M0 ${i * 34}H390${Array.from({ length: 6 }, (_, j) => `M${j * 78 + (i % 2) * 39} ${i * 34}v34`).join("")}"/>`).join("")}</g>
    ${L.map(([[x, y], a], i) => cadeiraDeCima(x, y, a, sentado(i) ? "#D9A06B" : "#A95C39", sentado(i) ? "#C0834E" : "#96492B")).join("")}
    ${cadeiraDeCima(160, 390, 180, "#2F7594", "#235C76")}${cadeiraDeCima(230, 390, 180, "#A03C50", "#8A3344")}
    <rect x="108" y="62" width="174" height="314" rx="26" fill="#3D170A" opacity=".35"/><rect x="108" y="56" width="174" height="314" rx="26" fill="url(#${g})"/><path d="M195 56H256a26 26 0 0 1 26 26V344a26 26 0 0 1 -26 26H195Z" fill="#7A3E1B" opacity=".35"/><rect x="114" y="62" width="162" height="302" rx="21" fill="none" stroke="#D59A62" stroke-width="1.200" opacity=".7"/>
    ${L.map(([, , [x, y]], i) => prato(x, y, PRATO[i], sentado(i))).join("")}
    ${[[160, 340, "#2F7594"], [230, 340, "#8A3344"]].map(([x, y, c]) => prato(x, y, c, true)).join("")}
    ${L.map(([, , , , f], i) => (lugares[i]?.espacos ?? ["T", "D", "E"]).map((tipo, k) => { const resta = [...(lugares[i]?.fichas ?? [])]; for (let z = 0; z < k; z += 1) { const w = resta.indexOf(lugares[i].espacos[z]); if (w >= 0) resta.splice(w, 1); } return ficha(...f[k], tipo, resta.includes(tipo)); }).join("")).join("")}
    ${L.map(([, , , [x, y, anc]], i) => lugares[i]?.nome ? nome(x, y, lugares[i].nome, anc, sentado(i)) : "").join("")}`, "A Mesa vista de cima, com cinco lugares para convidados e o casal ao pé.");
}

// ------------------------------------------------------- uma porta se abriu --
// `quantas`: portas já abertas (1 a 5); `t`: a temporada. A porta de agora é a grande; as outras ficam na trilha de baixo.
export function porta({ quantas = 1, t = 1, k = 1 } = {}) {
  const c = COR[t], l = "por-l", r = "por-r", s = "por-s", w = 58 * (1 - .74 * k), ab = 13 * k;
  const pedras = Array.from({ length: 11 }, (_, i) => { const a = Math.PI + (i / 11) * Math.PI, b = Math.PI + ((i + 1) / 11) * Math.PI, q = (an, R) => `${n(195 + R * Math.cos(an))} ${n(112 + R * Math.sin(an))}`; return `<path d="M${q(a, 64)}L${q(a, 84)}A84 84 0 0 1 ${q(b, 84)}L${q(b, 64)}A64 64 0 0 0 ${q(a, 64)}Z" fill="${i === 5 ? OURO : i % 2 ? "#D9CFB8" : "#C9BEA5"}" stroke="${c.baixo}" stroke-width="1.300"/>`; }).join("");
  const lado = (x) => Array.from({ length: 6 }, (_, i) => `<rect x="${x}" y="${112 + i * 22}" width="20" height="22" fill="${i % 2 ? "#CBC0A8" : "#D9CFB8"}" stroke="${c.baixo}" stroke-width="1.300"/>`).join("");
  const folha = (d) => `<g transform="translate(195 0) scale(${d} 1)"><path d="M62 244V${n(110)}Q${n(62 - w * .2)} ${n(76 + ab)} ${n(62 - w)} ${n(52 + ab * 1.7)}V${n(244 - ab * .6)}Z" fill="${d < 0 ? c.alto : c.fundo}" stroke="${c.baixo}" stroke-width="1.400"/><path d="M${n(62 - w * .2)} 232V${n(126)}L${n(62 - w * .8)} ${n(112 + ab)}V${n(233 - ab * .5)}Z" fill="none" stroke="${c.claro}" stroke-opacity=".5" stroke-width="1.200"/><circle cx="${n(62 - w * .82)}" cy="${n(170 + ab * .4)}" r="2.800" fill="${OURO}"/></g>`;
  const trilha = Array.from({ length: 5 }, (_, i) => { const x = 95 + i * 50, on = i < quantas, eu = i === quantas - 1; return `<g transform="translate(${x} 330)"><path d="M-13 16V-6a13 13 0 0 1 26 0V16Z" fill="${on ? "#FFE3A1" : "none"}" stroke="${on ? OURO : c.claro}" stroke-width="${eu ? 2.6 : 1.5}" ${on ? "" : 'opacity=".6"'}/>${on ? `<path d="M-13 16V-6Q-13 -12 -9 -16L-5 -11V19Z" fill="${c.alto}"/><path d="M13 16V-6Q13 -12 9 -16L5 -11V19Z" fill="${c.alto}"/>` : `<path d="M0 -19V16" stroke="${c.claro}" stroke-width="1.200" opacity=".6"/>`}</g>`; }).join("") + `<path d="M70 349H320" stroke="${c.claro}" stroke-width="1.200" opacity=".5"/>`;
  return svg(390, 366, `<defs><radialGradient id="${l}" cx=".5" cy=".62" r=".7"><stop offset="0" stop-color="#FFF6DA"/><stop offset=".55" stop-color="#FCDD92"/><stop offset="1" stop-color="#EDB857"/></radialGradient>${degrade(r, [[0, "#FCE0A0", .7], [1, "#FCE0A0", 0]])}${degrade(s, [[0, c.alto], [1, c.fundo]])}</defs>
    <rect width="390" height="366" fill="url(#${s})"/><path d="M0 244H390V366H0Z" fill="${c.baixo}" opacity=".55"/>
    <path d="M131 244V112a64 64 0 0 1 128 0V244Z" fill="url(#${l})"/>
    <path d="M131 214C160 200 176 210 195 205S238 200 259 212V244H131Z" fill="#B9C27C"/><path d="M186 206C184 220 170 232 162 244H228C216 232 206 220 204 206Z" fill="#F6E7BE"/>
    <path d="M131 244H259L336 304H54Z" fill="url(#${r})"/>
    ${folha(-1)}${folha(1)}${lado(111)}${lado(259)}${pedras}<path d="M103 244H287V252H103Z" fill="#BFB398"/><path d="M103 252H287V256H103Z" fill="${c.baixo}" opacity=".6"/>${trilha}`, `Porta ${quantas} de 5, aberta.`);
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
  regras: "M5 3.500h14v17H5zM8.500 8h7M8.500 12h7M8.500 16h4",
  som: "M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16 9a4.200 4.200 0 0 1 0 6M18.700 6.500a8 8 0 0 1 0 11",
  mudo: "M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5",
  ajustes: "M4 7h8.500M17.500 7H20M4 17h2.500M11.500 17H20M15 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM9 14.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
};
export const iconeMenu = (qual) => `<svg class="im" viewBox="-0.5 -0.5 25 25" aria-hidden="true" focusable="false"><path d="${MENU[qual]}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ------------------------------------------------------------- o envelope --
// O envelope aprovado, com volume: aba, dobras, sombra e lacre. A cor é a da temporada; as palavras não mudam.
const PAPEL = { 1: ["#8A3344", "#742A39", "#9D4456"], 2: ["#5B3B6B", "#472C55", "#714D83"], 3: ["#4A5E6B", "#394B56", "#5F7583"], 4: ["#9A4528", "#7E351E", "#B25A3A"], 5: ["#27507A", "#1C3C5F", "#37668F"], 6: ["#4C6E3B", "#3A572C", "#61874D"] };
const lacre = (x, y, r, inteiro = true) => { const b = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, k = r * (1 + [.02, .09, -.01, .07, .03, .1, 0][i % 7]); return [x + k * Math.cos(a), y + k * Math.sin(a)]; }); let d = ""; b.forEach(([px, py], i) => { const [qx, qy] = b[(i + 1) % 14]; d += `${i ? "" : `M${n((px + b[13][0]) / 2)} ${n((py + b[13][1]) / 2)}`}Q${n(px)} ${n(py)} ${n((px + qx) / 2)} ${n((py + qy) / 2)}`; }); return `<g><path d="${d}Z" fill="#000" opacity=".28" transform="translate(1.500 3.500)"/><path d="${d}Z" fill="#C99A35"/><path d="${d}Z" fill="#E6C063" transform="translate(${n(x * .06)} ${n(y * .06)}) scale(.94)" opacity=".55"/><circle cx="${x}" cy="${y}" r="${n(r * .72)}" fill="#C2912E" stroke="#8F6A1C" stroke-width="1.200"/><g fill="none" stroke="#FFF1C4" stroke-width="${n(r * .1)}"><circle cx="${n(x - r * .17)}" cy="${y}" r="${n(r * .27)}"/><circle cx="${n(x + r * .17)}" cy="${y}" r="${n(r * .27)}"/></g>${inteiro ? "" : `<path d="M${x - r * 1.1} ${y - 3}l${n(r * .5)} 5 ${n(r * .3)} -7 ${n(r * .5)} 6 ${n(r * .4)} -6 ${n(r * .6)} 4" fill="none" stroke="#5B4110" stroke-width="2"/>`}</g>`; };
const linhas = (s, max) => s.split(" ").reduce((l, p) => { const u = l[l.length - 1]; if (u && `${u} ${p}`.length <= max) l[l.length - 1] = `${u} ${p}`; else l.push(p); return l; }, []);
// `titulo`: ["O JARDIM", "FECHADO"]; `texto`: a epígrafe inteira, com aspas; `ref`: "CÂNTICO 4.12"
export function envelope({ t = 1, aberto = false, titulo = [], texto = "", ref = "" } = {}) {
  const epigrafe = linhas(texto, 30);
  const [c, e, l] = PAPEL[t], g = "env-e", so = "env-s";
  const txt = (y, s, f, extra = "") => `<text x="150" y="${y}" text-anchor="middle" ${extra}>${s}</text>`;
  const alto = titulo.length > 1 ? 34 : 0;
  const palavras = `<g fill="${CREME}" font-family="Gentium" font-weight="700" font-size="29" letter-spacing="3">${titulo.map((x, i) => txt(232 + i * 34, x)).join("")}</g><path d="M106 ${248 + alto}h88" stroke="${OURO}" stroke-width="1.200"/><g fill="#F3DFA8" font-family="Gentium" font-style="italic" font-size="16.500">${epigrafe.map((x, i) => txt(275 + alto + i * 22, x)).join("")}</g>${txt(275 + alto + epigrafe.length * 22 + 6, ref, 0, `fill="${CREME}" font-family="Lato" font-weight="700" font-size="11.500" letter-spacing="1.600"`)}`;
  const corpo = `<rect x="14" y="98" width="272" height="306" rx="7" fill="${c}"/><path d="M150 98H279a7 7 0 0 1 7 7V397a7 7 0 0 1 -7 7H150Z" fill="${e}" opacity=".34"/><path d="M14 400L118 300M286 400L182 300" stroke="${e}" stroke-width="1.600" opacity=".7"/><path d="M15 398L119 299M285 398L181 299" stroke="${l}" stroke-width=".800" opacity=".8"/><rect x="21" y="105" width="258" height="292" rx="4" fill="none" stroke="${l}" stroke-width="1" opacity=".55"/>`;
  if (aberto) return svg(300, 430, `<ellipse cx="150" cy="411" rx="134" ry="9" fill="#2A1A12" opacity=".2"/><path d="M14 104L62 16Q66 10 73 10H227Q234 10 238 16L286 104Z" fill="${e}"/><path d="M24 102L68 22H232L276 102Z" fill="${l}" opacity=".35"/>
    <g><rect x="38" y="52" width="224" height="200" rx="9" fill="#FBF5E6"/><path d="M150 52H253a9 9 0 0 1 9 9V252H150Z" fill="#EFE5CD" opacity=".7"/><rect x="46" y="60" width="208" height="190" rx="5" fill="none" stroke="${OURO}" stroke-width="1.200"/>${cruz(150, 84, 24)}</g>
    <path d="M14 118L150 168L286 118V397a7 7 0 0 1 -7 7H21a7 7 0 0 1 -7 -7Z" fill="${c}"/><path d="M150 168L286 118V397a7 7 0 0 1 -7 7H150Z" fill="${e}" opacity=".34"/><path d="M14 118L150 168L286 118" fill="none" stroke="${l}" stroke-width="1.600"/>${palavras}`, `Envelope aberto: ${titulo.join(" ")}.`, "envelope-novo");
  return svg(300, 430, `<defs>${degrade(g, [[0, l], [1, c]])}${degrade(so, [[0, "#1B0B0F", .42], [1, "#1B0B0F", 0]])}</defs><ellipse cx="150" cy="411" rx="134" ry="9" fill="#2A1A12" opacity=".2"/>${corpo}
    <path d="M18 100L150 196L282 100V122L150 214L18 122Z" fill="url(#${so})"/><path d="M14 105a7 7 0 0 1 7 -7H279a7 7 0 0 1 7 7L160 181Q150 187 140 181Z" fill="url(#${g})"/><path d="M150 98H279a7 7 0 0 1 7 7L160 181Q155 184 150 184.500Z" fill="${e}" opacity=".35"/><path d="M14.500 106L140 181Q150 187 160 181L285.500 106" fill="none" stroke="${l}" stroke-width="1.300"/>
    <g text-anchor="middle"><text x="150" y="124" fill="${CREME}" font-family="Lato" font-weight="700" font-size="13" letter-spacing="3.500">SELADO</text><text x="150" y="142" fill="#F3DFA8" font-family="Gentium" font-style="italic" font-size="14.500">só para os dois</text></g>${lacre(150, 178, 23)}${palavras}`, `Envelope lacrado: ${titulo.join(" ")}.`, "envelope-novo");
}

// ---------------------------------------------------------- fundo do Altar --
// O motivo do tabuleiro, grande e baixo de tom, atrás do texto. O texto fica no centro; o desenho vive no pé e no alto.
export function altar({ t = 1 } = {}) {
  const c = COR[t], g = "alt-g", W = 390, H = 844;
  const motivo = {
    // três cordões que passam um por cima do outro; o fio da cor do fundo separa o de cima do de baixo
    1: () => { const N = 66, y0 = 470, passo = 5.900, P = Math.PI * 2 / 40, cor = ["#D9BC6A", "#E3A898", "#A9BAD0"], em = (k, i) => 195 + 46 * Math.sin(i * P + k * 2.0944), z = (k, i) => Math.sin(2 * (i * P + k * 2.0944)); let o = ""; for (let i = 0; i < N; i += 1) for (const k of [0, 1, 2].sort((a, b) => z(a, i) - z(b, i))) { const d = `M${n(em(k, i - .25))} ${n(y0 + (i - .25) * passo)}L${n(em(k, i + 1.250))} ${n(y0 + (i + 1.250) * passo)}`; o += `<path d="${d}" stroke="${c.baixo}" stroke-width="35"/><path d="${d}" stroke="${cor[k]}" stroke-width="27" stroke-linecap="round"/>`; } return `<g opacity=".5" fill="none">${o}</g><rect y="440" width="390" height="150" fill="url(#${"alt-x"})" opacity="0"/>`; },
    2: () => `<g>${[230, 172, 116].map((r, i) => `<path d="M${195 - r} 700a${r} ${r} 0 0 1 ${2 * r} 0z" fill="#E98A3A" opacity="${[.13, .17, .24][i]}"/>`).join("")}<path d="M135 700a60 60 0 0 1 120 0z" fill="#F4C257" opacity=".85"/><g stroke="#F4C257" stroke-width="3" stroke-linecap="round" opacity=".75">${Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i + .5) * (Math.PI / 9); return `<path d="M${n(195 + 72 * Math.cos(a))} ${n(700 + 72 * Math.sin(a))}L${n(195 + 86 * Math.cos(a))} ${n(700 + 86 * Math.sin(a))}"/>`; }).join("")}</g><path d="M0 700H390V844H0Z" fill="#23172F"/><g stroke="#E98A3A" stroke-width="3" stroke-linecap="round" opacity=".6"><path d="M120 714H270M136 728H254M150 742H240M166 756H224"/></g></g>`,
    3: () => `<g opacity=".9"><path d="M195 470c58 20 112 22 150 22 0 176 -34 284 -150 352 -116 -68 -150 -176 -150 -352 38 0 92 -2 150 -22z" fill="#5B6B75"/><path d="M195 492c50 17 96 19 130 19 -2 152 -32 250 -130 310 -98 -60 -128 -158 -130 -310 34 0 80 -2 130 -19z" fill="#334049"/><path d="M195 492c50 17 96 19 130 19 -2 152 -32 250 -130 310z" fill="#2A353D"/><g opacity=".8"><path d="M140 566h110l7 7 -7 7H140l-7 -7z" fill="${OURO}"/><path d="M181 580h14v176l-14 -18z" fill="#C9D4DA"/><path d="M195 580h14v158l-14 18z" fill="#93A4AE"/><path d="M190 530h10v36h-10z" fill="#8A6A2A"/><circle cx="195" cy="526" r="8" fill="${OURO}"/></g></g>`,
    4: () => `<g stroke="#6B2B17" stroke-width="1.600" opacity=".55">${Array.from({ length: 27 }, (_, i) => `<path d="M0 ${i * 33}H390${Array.from({ length: 5 }, (_, j) => `M${j * 86 + (i % 2) * 43} ${i * 33}v33`).join("")}"/>`).join("")}</g><g opacity=".9"><path d="M20 650L195 520L370 650V672L195 543L20 672Z" fill="#5E2412"/><path d="M44 648L195 536L346 648V844H44Z" fill="#8F4327"/><path d="M195 536L346 648V844H195Z" fill="#833A21"/><path d="M150 844V732a45 45 0 0 1 90 0V844Z" fill="#F6C667"/><path d="M150 844V732a45 45 0 0 1 12 -30V844ZM240 844V732a45 45 0 0 0 -12 -30V844Z" fill="#2F5A6B"/></g>`,
    5: () => `<path d="M268 0H352L238 566H142Z" fill="#CDB983" opacity=".16"/><g stroke="#8FAEC4" stroke-width="1.200" opacity=".25">${Array.from({ length: 22 }, (_, i) => `<path d="M${(i * 83) % 400} ${(i * 131) % 700}l-7 24"/>`).join("")}</g><g opacity=".9"><path d="M84 640l38 -76 96 -28 82 40 32 92 -34 120 -84 56H130l-46 -92z" fill="#6E8594"/><path d="M218 536l82 40 32 92 -34 120 -84 56z" fill="#56707F"/><path d="M84 640l38 -76 96 -28 -46 52z" fill="#8DA2AF"/></g><path d="M0 744C60 716 120 722 180 742S310 764 390 730V844H0Z" fill="#1C4364"/><path d="M0 744C60 716 120 722 180 742S310 764 390 730" fill="none" stroke="#A9CBDC" stroke-width="2.400"/><path d="M0 776C70 752 130 760 200 776S330 790 390 766V844H0Z" fill="#153350"/>`,
    6: () => { const R = 138, f = Array.from({ length: 25 }, (_, i) => { const a = (i / 25) * Math.PI * 2; return `<path transform="translate(${n(195 + R * Math.cos(a))} ${n(590 + R * Math.sin(a))}) rotate(${n((a * 180) / Math.PI + 90)}) scale(1.400)" d="M0 -19C9 -11 12.500 -5 12.500 1.500A12.500 12.500 0 0 1 -12.500 1.500C-12.500 -5 -9 -11 0 -19Z" fill="${["#6E9240", "#86A850", "#5C7F36"][i % 3]}"/>${i % 7 === 3 ? `<circle cx="${n(195 + R * Math.cos(a))}" cy="${n(590 + R * Math.sin(a))}" r="6" fill="#D67726"/>` : ""}`; }).join(""); return `<g opacity=".62"><path d="M172 712C174 780 152 822 104 844H286C238 822 216 780 218 712Z" fill="#7A5230"/><path d="M195 712H218C216 780 238 822 286 844H195Z" fill="#5E3F24"/><circle cx="195" cy="590" r="${R}" fill="#46683A"/>${f}</g>`; },
  };
  return svg(W, H, `<defs>${degrade(g, [[0, c.fundo], [.5, c.fundo], [1, c.baixo]])}</defs><rect width="${W}" height="${H}" fill="url(#${g})"/>${motivo[t]()}`, "", "fundo-altar", "xMidYMax slice");
}

// ------------------------------------------------------------ selo do Pacto --
// Aparece quando os dois assinam. `marca`: o endereço da marca dourada do casal (arte aprovada, sem mudar).
export function selo({ marca = "img/casal-ouro.png", data = "" } = {}) {
  const q = 28, d = Array.from({ length: q * 2 }, (_, i) => { const a = (i / (q * 2)) * Math.PI * 2, r = i % 2 ? 62 : 67.5; return `${i ? "L" : "M"}${n(75 + r * Math.cos(a))} ${n(75 + r * Math.sin(a))}`; }).join("");
  const arco = "sel-k", b = "sel-b";
  return svg(150, 172, `<defs><path id="${arco}" d="M75 75m-49 0a49 49 0 1 1 98 0a49 49 0 1 1 -98 0"/>${degrade(b, [[0, "#E9C76E"], [1, "#B98A2C"]])}</defs><path d="M50 118L38 170L57 158L68 168L74 124ZM100 118L112 170L93 158L82 168L76 124Z" fill="#8A3344"/><path d="M100 118L112 170L93 158L82 168L76 124Z" fill="#742A39"/><path d="${d}Z" fill="#000" opacity=".25" transform="translate(1.500 3)"/><path d="${d}Z" fill="url(#${b})" stroke-linejoin="round"/><circle cx="75" cy="75" r="57" fill="${PETROLEO}"/><circle cx="75" cy="75" r="40.500" fill="none" stroke="${OURO}" stroke-width="1"/><image href="${marca}" x="47" y="50" width="56" height="50" preserveAspectRatio="xMidYMid meet"/><text font-family="Lato" font-weight="700" font-size="8.800" fill="#F3DFA8"><textPath href="#${arco}" textLength="300" lengthAdjust="spacing">ASSINADO PELOS DOIS${data ? ` · ${data}` : ""} ·</textPath></text>`, "Selo do Pacto, assinado pelos dois.", "selo-pacto");
}
