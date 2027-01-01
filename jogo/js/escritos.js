// O que cada um escreveu nos cartões da jornada, de antes da 2.20, continua na Caderneta. Mora só neste aparelho; o que o outro
// mostrou também está aqui. Marcas ao lado do texto: novo/ (chegou), mostrei/ (mandei) e chegou/ (o outro aparelho recebeu).
import * as j from "../jornada.mjs";
import { textoCurto, MAIOR_LINHA } from "../motor.mjs";
import { app, C, esc, botao, link, nomeNaipe, paraQuem, LADO } from "./pecas.js";
import { livro, escrita, quererApagar, SO_NOSSA } from "./caderneta.js";
import { fotoDe } from "./papel.js";
import { guardarTexto, trocarTextos, trocarFotos, largarRascunho } from "./nucleo.js";

const NOME_FASE = ["Conhecer", "Aproximar", "Aprofundar"];
// De que lado é o que está escrito aqui, mesmo depois de o aparelho sair da ligação: 0, 1 ou null (o aparelho dos dois)
export const ladoDoAparelho = () => (["0", "1"].includes(app.textos.dono) ? Number(app.textos.dono) : null);
const local = () => ladoDoAparelho() === null;
// Em dois aparelhos, "outro/" é o que veio de lá. Em um só, os textos dele ficam na chave limpa e os dela em "outro/".
const chaveDe = (lado, k) => ((local() ? lado === 1 : lado !== ladoDoAparelho()) ? `outro/${k}` : k);
const donoDa = (k) => { const veio = k.startsWith("outro/"); return local() ? Number(veio) : veio ? 1 - ladoDoAparelho() : ladoDoAparelho(); };
// O aparelho lembra de quem é a chave limpa: "0" ou "1", o dono do celular, na jornada de dois; "comum" na de um celular só.
// Mudou a forma de jogar, ou o dono? As chaves mudam junto, para ninguém assinar o que é do outro, e o que era só de uma pessoa
// (escrito e não mostrado) sai da vista e fica guardado à parte, em so0/ ou so1/, até ela se ligar de novo. Devolve quantos saíram.
const TEM_LADO = /^(outro\/)?(carta\/|linha\/|assina:)/;
const SO_DELA = /^(carta\/|sobra\/|bilhete-|mudou:)/;
const MARCA = /^(novo|mostrei|chegou|devo)\//;
export function acertarDono(novo) {
  const antes = app.textos.dono;
  if (antes === novo) return 0;
  recolherRascunhos();
  const deUm = ["0", "1"].includes(antes);
  const todos = {};
  let aparte = 0;
  const vira = antes !== undefined && (antes === "1") !== (novo === "1");
  for (const [k, x] of Object.entries(app.textos)) {
    const particular = deUm && SO_DELA.test(k) && !app.textos[`mostrei/${k}`];
    if (particular) { todos[`so${antes}/${k}`] = x; aparte += 1; }
    else if (vira && TEM_LADO.test(k)) todos[k.startsWith("outro/") ? k.slice(6) : `outro/${k}`] = x;
    else if (!vira || !MARCA.test(k)) todos[k] = x;
  }
  // a foto do bilhete segue a mesma regra do texto, e a que ainda não foi para a cadeira também
  const fotos = {};
  for (const [k, x] of Object.entries(app.fotos)) {
    const particular = deUm && !/^so[01]\//.test(k) && !app.textos[`mostrei/${k}`];
    fotos[particular ? `so${antes}/${k}` : k] = x;
    if (particular) aparte += 1;
  }
  const meu = `so${novo}/`;
  for (const k of Object.keys(todos)) if (k.startsWith(meu)) {
    const limpa = k.slice(4), x = todos[k];
    delete todos[k];
    if (todos[limpa] === undefined || todos[limpa] === x) todos[limpa] = x; else todos[livre(todos, limpa.match(/\d(?=\/|$)/)?.[0] ?? 1)] = x;   // o lugar já tem outro texto: os dois ficam
  }
  for (const k of Object.keys(fotos)) if (k.startsWith(meu) && !fotos[k.slice(4)]) { fotos[k.slice(4)] = fotos[k]; delete fotos[k]; }
  trocarTextos({ ...todos, dono: novo });
  if (Object.keys(app.fotos).length) trocarFotos(fotos);
  return aparte;
}
// o que se digitou e não entrou no jogo, porque o outro andou antes, não se perde: vai para a Caderneta, à parte
export const guardarSobra = (t, texto) => { const x = String(texto).trim().slice(0, j.MAIOR_TEXTO); if (x) guardarTexto(livre(app.textos, t), x); };
const livre = (textos, t) => { let n = 0; while (textos[`sobra/${t}/${n}`] && n < 99) n += 1; return `sobra/${t}/${n}`; };
// O aparelho saiu da jornada, ou vai mudar de mão: o que a pessoa digitou e não guardou vira texto só dela. Rascunho solto
// apareceria na tela de quem pegar o aparelho depois.
export function recolherRascunhos(quais = /^(jornada|mesa)\//) {
  if (ladoDoAparelho() === null) return;
  for (const [k, campos] of Object.entries(app.rascunhos)) {
    if (!quais.test(k)) continue;
    const { escrito = "", ...resto } = campos;
    const [, t, id, f] = k.match(/^jornada\/cartao\/(\d)\/([A-Z]+-\d\d)\/(\d)\//) ?? [];
    const carta = `carta/${t}/${id}/${f}`;
    const solto = [];
    if (escrito.trim() && escrito.trim() !== app.textos[carta]) { if (id && !app.textos[carta]) guardarTexto(carta, escrito.trim().slice(0, j.MAIOR_TEXTO)); else solto.push(escrito); }
    solto.push(...Object.values(resto));
    const x = solto.map((y) => String(y).trim()).filter(Boolean).join("; ").slice(0, j.MAIOR_TEXTO);
    const ano = t ?? k.match(/^(?:mesa|jornada\/linha)\/(\d)/)?.[1] ?? (/preparo\/memorias/.test(k) ? 5 : /cadeira|bilhete/.test(k) ? 6 : app.estado.ano);
    if (x) guardarTexto(livre(app.textos, ano), x);
    largarRascunho(k);
  }
}
export function apagarTexto(k) { for (const x of [k, `novo/${k}`, `mostrei/${k}`, `chegou/${k}`, `devo/${k}`]) if (app.textos[x]) guardarTexto(x, ""); }

const partesDa = (k) => { const m = k.match(/^(?:outro\/)?carta\/(\d)\/([A-Z]+-\d\d)\/(\d)$/); return m && { t: Number(m[1]), id: m[2], f: Number(m[3]) }; };
function perguntaDa(t, id, f, leitor) {
  const c = C(t).cartas[j.naipeDe(id)]?.find((x) => x.id === id);
  return c ? (leitor === null ? c.niveis[f + 1] : paraQuem(c.niveis[f + 1], leitor)) : "";
}
const daLinha = (k) => { const m = k.match(/^(?:outro\/)?linha\/(\d)\/([A-Z]+-\d\d)$/); return m && { t: Number(m[1]), id: m[2] }; };
// as duas assinaturas feitas com o dedo, quando houver
export const tracosDe = (t) => [0, 1].map((l) => app.textos[`mesa/assina:${t}/${l}`] ?? "");

// na Caderneta: tudo o que se escreveu e se mostrou nesta temporada, cartão por cartão
const apagar = (k) => (!app.tela.escolherApagar ? "" : app.tela.apagando === k
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Apagar este texto deste aparelho?</p>${botao("apagar-texto", "Apagar", `data-v="${k}"`)}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : link("apagar-texto-pede", "Apagar", `data-v="${k}" aria-label="Apagar o texto: ${esc(app.textos[k].slice(0, 60))}"`));
// O conversor já pôs as linhas da jornada na página: aqui fica o que ela não comporta, as respostas de dentro dos cartões.
// Menos a linha que ficou de fora: a que chegou da versão de antes depois da passagem, ou a de uma página que deu lugar à mais adiantada.
export const escritosDoAno = (t) => `${linhasDeFora(t)}${dosCartoes(t)}${soDaqui(t)}${asSobras(t)}`;
// o bilhete fotografado, o que não foi mostrado e "o que mudou" de cada um: nunca saíram deste aparelho, e continuam à vista de quem escreveu
function soDaqui(t) {
  const textos = [`mudou:${t}`, ...(t === 6 ? Object.keys(app.textos).filter((k) => j.DE_BILHETE.test(k) && !app.textos[`mostrei/${k}`]) : [])].filter((k) => app.textos[k] && !local());
  const fotos = t === 6 ? Object.keys(app.fotos).filter((k) => j.DE_BILHETE.test(k)) : [];
  if (!textos.length && !fotos.length) return "";
  return `<h2>Só neste aparelho</h2><ul class="fios registro">${textos.map((k) => `<li><p class="a-mao">${esc(app.textos[k])}</p>${pedirApagar(k)}</li>`).join("")}${fotos.map((k) => `<li>${fotoDe(k)}${apagarFoto(k)}</li>`).join("")}</ul>`;
}
const apagarFoto = (k) => (app.tela.apagando === k
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Apagar esta foto deste aparelho?</p>${botao("apagar-foto", "Apagar", `data-v="${esc(k)}"`)}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : botao("apagar-texto-pede", "Apagar", `data-v="${esc(k)}" aria-label="Apagar a foto do bilhete"`, "contorno miudo"));
const pedirApagar = (k) => (app.tela.apagando === k
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Apagar este texto deste aparelho?</p>${botao("apagar-texto", "Apagar", `data-v="${k}"`)}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : botao("apagar-texto-pede", "Apagar", `data-v="${k}" aria-label="Apagar o texto: ${esc(app.textos[k].slice(0, 60))}"`, "contorno miudo"));
// o que a pessoa digitou e não entrou no jogo, porque o outro andou antes
function asSobras(t) {
  const l = local() ? [] : Object.keys(app.textos).filter((k) => k.startsWith(`sobra/${t}/`)).sort();
  return l.length ? `<h2>O que você digitou e não entrou no jogo</h2><ul class="fios registro escritos">${l.map((k) => `<li><div class="dito">${esc(app.textos[k])}<small>Só você vê</small>${pedirApagar(k)}</div></li>`).join("")}</ul>` : "";
}
function linhasDeFora(t) {
  const naPagina = (k) => { const { id } = daLinha(k); return app.estado.anos[t].linhas.some((l) => l.carta === id && l.de === 1 - donoDa(k) && (l.apagada || l.texto === textoCurto(app.textos[k], MAIOR_LINHA))); };
  const l = Object.keys(app.textos).filter((k) => daLinha(k)?.t === t && app.textos[k] !== SO_NOSSA && !naPagina(k)).sort();
  return l.length ? `<h2>Da jornada de antes</h2><ul class="fios registro escritos">${l.map((k) => `<li><strong>${nomeNaipe(j.naipeDe(daLinha(k).id), t)}</strong><div class="dito"><b>${!local() && donoDa(k) === ladoDoAparelho() ? "Você" : LADO[donoDa(k)]}</b> ${esc(app.textos[k])}${pedirApagar(k)}</div></li>`).join("")}</ul>` : "";
}
function dosCartoes(t) {
  const chaves = Object.keys(app.textos).filter((k) => partesDa(k)?.t === t).sort((x, y) => { const [a, b] = [partesDa(x), partesDa(y)]; return a.id.localeCompare(b.id) || a.f - b.f || donoDa(x) - donoDa(y); });
  if (!chaves.length) return "";
  const grupos = new Map();
  for (const k of chaves) { const { id, f } = partesDa(k); const g = `${id}/${f}`; grupos.set(g, [...(grupos.get(g) ?? []), k]); }
  const um = (k) => {
    const dono = donoDa(k);
    const meu = !local() && dono === ladoDoAparelho();
    const como = local() ? "" : meu ? (app.textos[`mostrei/${k}`] ? "Você mostrou" : "Só você vê") : `${LADO[dono]} mostrou`;
    return `<div class="dito"><b>${meu ? "Você" : LADO[dono]}</b> ${esc(app.textos[k])}${como ? `<small>${como}</small>` : ""}${pedirApagar(k)}</div>`;
  };
  return `<h2>Dentro dos cartões</h2><ul class="fios registro escritos">${[...grupos].map(([g, l]) => { const [id, f] = g.split("/"); return `<li><strong>${nomeNaipe(j.naipeDe(id), t)}, ${NOME_FASE[f]}</strong><span class="onde">${esc(perguntaDa(t, id, Number(f), ladoDoAparelho()))}</span>${l.map(um).join("")}</li>`; }).join("")}</ul>`;
}
