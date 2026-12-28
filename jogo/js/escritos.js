// O que cada um escreveu nos cartões da jornada. Mora só neste aparelho; o que o outro mostrou também fica aqui.
// Marcas ao lado do texto: novo/ (chegou e ainda não foi lido), mostrei/ (mandei) e chegou/ (o outro celular recebeu).
import * as j from "../jornada.mjs";
import { app, C, esc, botao, link, nomeNaipe, paraQuem, carta, LADO, DELE } from "./pecas.js";
import { livro, escrita, quererApagar, SO_NOSSA } from "./caderneta.js";
import { guardarTexto, trocarTextos, trocarFotos, largarRascunho } from "./nucleo.js";
import { fotoDe } from "./papel.js";

export const NOME_FASE = ["Conhecer", "Aproximar", "Aprofundar"];
const local = () => app.jornada.tipo === "local";
// Em dois celulares, "outro/" é o que veio de lá. Em um só, os textos dele ficam na chave limpa e os dela em "outro/".
export const chaveDe = (lado, k) => ((local() ? lado === 1 : lado !== app.jornada.lado) ? `outro/${k}` : k);
const donoDa = (k) => { const veio = k.startsWith("outro/"); return local() ? Number(veio) : veio ? 1 - app.jornada.lado : app.jornada.lado; };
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
const livre = (textos, t) => { let n = 0; while (textos[`sobra/${t}/${n}`] && n < 99) n += 1; return `sobra/${t}/${n}`; };
// O aparelho saiu da jornada, ou vai mudar de mão: o que a pessoa digitou e não guardou vira texto só dela. Rascunho solto
// apareceria na tela de quem pegar o aparelho depois.
export function recolherRascunhos() {
  if (ladoDoAparelho() === null) return;
  for (const [k, campos] of Object.entries(app.rascunhos)) {
    if (!k.startsWith("jornada/")) continue;
    const { escrito = "", ...resto } = campos;
    const [, t, id, f] = k.match(/^jornada\/cartao\/(\d)\/([A-Z]+-\d\d)\/(\d)\//) ?? [];
    const carta = `carta/${t}/${id}/${f}`;
    const solto = [];
    if (escrito.trim() && escrito.trim() !== app.textos[carta]) { if (id && !app.textos[carta]) guardarTexto(carta, escrito.trim().slice(0, j.MAIOR_TEXTO)); else solto.push(escrito); }
    solto.push(...Object.values(resto));
    const x = solto.map((y) => String(y).trim()).filter(Boolean).join("; ").slice(0, j.MAIOR_TEXTO);
    const ano = t ?? (/preparo\/memorias/.test(k) ? 5 : /cadeira|bilhete/.test(k) ? 6 : app.estado.ano);
    if (x) guardarTexto(livre(app.textos, ano), x);
    largarRascunho(k);
  }
}
// De que lado é o que está escrito aqui, mesmo depois de o celular sair da jornada: 0, 1 ou null
export const ladoDoAparelho = () => (["0", "1"].includes(app.textos.dono) ? Number(app.textos.dono) : null);
export function apagarTexto(k) { for (const x of [k, `novo/${k}`, `mostrei/${k}`, `chegou/${k}`, `devo/${k}`]) if (app.textos[x]) guardarTexto(x, ""); }

const partesDa = (k) => { const m = k.match(/^(?:outro\/)?carta\/(\d)\/([A-Z]+-\d\d)\/(\d)$/); return m && { t: Number(m[1]), id: m[2], f: Number(m[3]) }; };
export function perguntaDa(t, id, f, leitor) {
  const c = C(t).cartas[j.naipeDe(id)]?.find((x) => x.id === id);
  const leve = app.jornada?.anos?.[t]?.cartoes?.[id]?.leve && f > 0;
  return c ? paraQuem((leve ? c.leves : c.niveis)[f + 1], leitor) : "";
}
const daLinha = (k) => { const m = k.match(/^(?:outro\/)?linha\/(\d)\/([A-Z]+-\d\d)$/); return m && { t: Number(m[1]), id: m[2] }; };
function ondeFoi(k) {
  const x = daLinha(k);
  if (x) return `<strong>Na Caderneta, ${nomeNaipe(j.naipeDe(x.id), x.t)}</strong>`;
  const p = partesDa(k);
  if (p) return `<strong>${nomeNaipe(j.naipeDe(p.id), p.t)}, ${NOME_FASE[p.f]}</strong> ${esc(perguntaDa(p.t, p.id, p.f, 1 - app.jornada.lado))}`;
  return k.startsWith("bilhete-") ? "Um bilhete para a cadeira" : "A resposta do Espelho";
}

// as duas assinaturas feitas com o dedo, quando houver: na mesa ficam pela pessoa; na jornada, a do outro veio do celular dele
export const tracosDe = (t, daJornada) => [0, 1].map((l) => app.textos[daJornada ? chaveDe(l, `assina:${t}`) : `mesa/assina:${t}/${l}`] ?? "");

// "Ela escreveu para você": fica no alto de toda tela da jornada até quem recebeu tocar em Li
export function textoQueChegou() {
  if (!app.jornada || local()) return "";
  const l = Object.keys(app.textos).filter((x) => x.startsWith("novo/")).map((x) => x.slice(5)).filter((k) => app.textos[k] || app.fotos[k]);
  if (!l.length) return "";
  return `<section class="escrito chegou" role="status"><h2>${LADO[1 - app.jornada.lado]} escreveu para você</h2><p class="onde">${ondeFoi(l[0])}</p>${app.textos[l[0]] ? `<p>${esc(app.textos[l[0]])}</p>` : fotoDe(l[0])}${botao("li", l.length > 1 ? `Li. ${l.length === 2 ? "Tem mais um" : `Tem mais ${l.length - 1}`}` : "Li", `data-v="${l[0]}"`, "miudo")}</section>`;
}
export const comoFoi = (k) => (app.textos[`devo/${k}`] ? "Sem conexão. Vai sozinho quando a rede voltar." : app.textos[`chegou/${k}`] ? `Chegou ao aparelho ${DELE[1 - app.jornada.lado]}.` : `Vai chegar quando ${LADO[1 - app.jornada.lado].toLowerCase()} abrir o app.`);

// os textos de uma fase, dentro do cartão
export const ditosDaFase = (t, id, f) => [0, 1].map((l) => ({ l, texto: app.textos[chaveDe(l, `carta/${t}/${id}/${f}`)] })).filter((x) => x.texto)
  .map((x) => `<span class="dito"><b>${!local() && x.l === app.jornada.lado ? "Você" : LADO[x.l]}</b> ${esc(x.texto)}</span>`).join("");

// na Caderneta: tudo o que se escreveu e se mostrou nesta temporada, cartão por cartão
const apagar = (k) => (!app.tela.escolherApagar ? "" : app.tela.apagando === k
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Apagar este texto deste aparelho?</p>${botao("apagar-texto", "Apagar", `data-v="${k}"`)}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : link("apagar-texto-pede", "Apagar", `data-v="${k}" aria-label="Apagar o texto: ${esc(app.textos[k].slice(0, 60))}"`));
// as linhas da Caderneta: uma de cada um, por cartão que contou
function linhasDaJornada(t) {
  const chaves = Object.keys(app.textos).filter((k) => daLinha(k)?.t === t);
  const ids = [...new Set(chaves.map((k) => daLinha(k).id))].sort();
  if (!ids.length) return livro(`<p class="vazia">Quando um cartão contar, cada um escreve aqui a sua linha.</p>`);
  return livro(`<ul class="linhas">${ids.map((id) => [0, 1].map((l) => chaveDe(l, `linha/${t}/${id}`)).filter((k) => app.textos[k])
    .map((k) => { const n = j.naipeDe(id); const meu = !local() && donoDa(k) === app.jornada.lado; return escrita(n, t, app.textos[k], `${nomeNaipe(n, t)}. ${meu ? "Você" : LADO[donoDa(k)]} escreveu`, app.textos[k] === SO_NOSSA ? "" : apagar(k)); }).join("")).join("")}</ul>${quererApagar(chaves.some((k) => app.textos[k] !== SO_NOSSA))}`);
}
export const escritosDoAno = (t) => `<h2>O que vocês escreveram</h2>${linhasDaJornada(t)}${dosCartoes(t)}${asSobras(t)}`;
const pedirApagar = (k) => (app.tela.apagando === k
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Apagar este texto deste aparelho?</p>${botao("apagar-texto", "Apagar", `data-v="${k}"`)}${botao("apagar-texto-nao", "Manter", "", "contorno")}</div>`
  : botao("apagar-texto-pede", "Apagar", `data-v="${k}" aria-label="Apagar o texto: ${esc(app.textos[k].slice(0, 60))}"`, "contorno miudo"));
// o que a pessoa digitou e não entrou no jogo, porque o outro respondeu antes
function asSobras(t) {
  const l = local() ? [] : Object.keys(app.textos).filter((k) => k.startsWith(`sobra/${t}/`)).sort();
  return l.length ? `<h2>O que você digitou e não entrou no jogo</h2><ul class="fios registro escritos">${l.map((k) => `<li><div class="dito">${esc(app.textos[k])}<small>Só você vê</small>${pedirApagar(k)}</div></li>`).join("")}</ul>` : "";
}
function dosCartoes(t) {
  const chaves = Object.keys(app.textos).filter((k) => partesDa(k)?.t === t).sort((x, y) => { const [a, b] = [partesDa(x), partesDa(y)]; return a.id.localeCompare(b.id) || a.f - b.f || donoDa(x) - donoDa(y); });
  if (!chaves.length) return "";
  const grupos = new Map();
  for (const k of chaves) { const { id, f } = partesDa(k); const g = `${id}/${f}`; grupos.set(g, [...(grupos.get(g) ?? []), k]); }
  const um = (k) => {
    const dono = donoDa(k);
    const meu = !local() && dono === app.jornada.lado;
    const como = local() ? "" : meu ? (app.textos[`mostrei/${k}`] ? "Você mostrou" : "Só você vê") : `${LADO[dono]} mostrou`;
    return `<div class="dito"><b>${meu ? "Você" : LADO[dono]}</b> ${esc(app.textos[k])}${como ? `<small>${como}</small>` : ""}${pedirApagar(k)}</div>`;
  };
  return `<h2>Dentro dos cartões</h2><ul class="fios registro escritos">${[...grupos].map(([g, l]) => { const [id, f] = g.split("/"); return `<li><strong>${nomeNaipe(j.naipeDe(id), t)}, ${NOME_FASE[f]}</strong><span class="onde">${esc(perguntaDa(t, id, Number(f), app.jornada.lado))}</span>${l.map(um).join("")}</li>`; }).join("")}</ul>`;
}
