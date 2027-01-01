// O que cerca o jogo: o lembrete de uma vez por semana, os textos que mudam de celular, a casa guardada quando a vida muda
// e o quadrado que a câmera do outro celular lê. Nada aqui fala com servidor: arquivo sai e entra pela mão da pessoa.
import * as m from "../motor.mjs";
import * as j from "../jornada.mjs";
import { app, esc, botao, link, pagina, voltarBarra, campo, lido, escolha, recadoDeErro, dataLonga, hoje, SEMANA, LADO, DELE, porExtenso } from "./pecas.js";
import { mudar, gravar, guardarTexto, guardarFoto, anunciar, erro, entrarEm, CHAVE_JORNADA } from "./nucleo.js";
import { trazerAntiga } from "./ligacao.js";
import { sujarTodas } from "./dupla.js";
import { ladoDoAparelho } from "./escritos.js";
import { fechar, abrirCom, fechado, podeFechar, arrumar, MENOR_PALAVRA } from "./cofre.js";
const A_PARTE = /^so[01]\//;   // o que é só de um, guardado fora da vista quando a forma de jogar mudou
import { escolherArquivo, RASCUNHO } from "./papel.js";
import { desenhoDoCodigo } from "./qr.js";

const DIA = 24 * 60 * 60 * 1000;
export const guardada = () => app.textos.vida ?? "";      // a data em que a casa foi guardada, ou nada

// ------------------------------------------------------- arquivo que sai ----
// No navegador o arquivo é baixado. No ícone da tela de início do iPhone não há onde baixar: ali abre a janela de compartilhar.
async function entregar(nome, tipo, texto) {
  const arquivo = new File([texto], nome, { type: tipo });
  const naTelaDeInicio = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (naTelaDeInicio && navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return true; } catch (e) { if (e.name === "AbortError") return false; }
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(arquivo), download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

// ----------------------------------------------------- uma vez por semana ---
export const SEM_AVISO = "nao";
const SEMANA_PARADA = 7 * DIA;
// guarda quando o casal jogou pela última vez, sem dizer o que fez; de dez em dez minutos basta
export function marcarQueAndou(agora = Date.now()) { if (agora - Number(app.textos.andou ?? 0) > 10 * 60 * 1000) guardarTexto("andou", String(agora)); }
const temJogoAberto = () => m.TEMPORADAS.some((t) => app.estado.anos[t].partida);
export function horaDeLembrar(agora = Date.now()) {
  if (guardada() || app.textos.lembrete === SEM_AVISO || !temJogoAberto()) return false;
  const ultima = Math.max(Number(app.textos.andou ?? 0), Number(app.textos.lembrou ?? 0));
  return ultima > 0 && agora - ultima >= SEMANA_PARADA;
}
export const lembranca = () => (horaDeLembrar() ? `<div class="escrito convite" role="status"><h2>O jogo está esperando vocês</h2><p>Faz mais de uma semana. Uma carta já é um bom encontro, e não há prazo.</p><div class="par">${botao("lembrou", "Está bem", "", "miudo")}${botao("lembrete-nao", "Não lembrar mais", "", "contorno miudo")}</div></div>` : "");

export const lembrete = () => {
  const ligado = app.textos.lembrete !== SEM_AVISO;
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Um lembrete por semana</h1>
      <p class="serif">O jogo não tem prazo e não cobra. Ele pode lembrar vocês uma vez por semana, e para quando vocês pedirem.</p>
      <h2>Aqui dentro</h2>
      <ul class="fios"><li><button type="button" class="marcar" data-a="lembrete-liga" aria-pressed="${ligado}"><i aria-hidden="true"></i>Lembrar depois de uma semana parado<span class="estado">${ligado ? "ligado" : "desligado"}</span></button></li></ul>
      <p class="nota">Aparece quando vocês abrem o app, e só se houver partida em andamento.</p>
      <h2 id="rot-dia">No calendário do aparelho</h2>
      <p>Escolham o dia e a hora que são de vocês dois. O calendário avisa toda semana.</p>
      <div class="escolhas dias" role="group" aria-labelledby="rot-dia">${SEMANA.map((d, i) => escolha("dia", i, d.replace("-feira", ""), String(app.tela.dia) === String(i))).join("")}</div>
      ${campo("hora-lembrete", "Hora", { tipo: "time", padrao: "20:00" })}${recadoDeErro()}
      ${botao("por-no-calendario", "Pôr no calendário")}
      ${app.tela.salvo ? `<p class="nota" role="status">O convite saiu para o calendário. Se ele não abrir sozinho, procurem o arquivo “tres-dobras” entre os baixados.</p>` : ""}
      <p class="nota">O aviso diz só “Três Dobras, um tempo de vocês dois”. Nada do que vocês escreveram vai para o calendário. Para parar, apaguem o compromisso por lá.</p>
      <div class="pe">${botao("voltar", "Voltar", "", "contorno")}</div>
    </main>`, { cabeca: voltarBarra() });
};
// o compromisso na hora do lugar em que o casal está, sem fuso: 20h é 20h onde o celular estiver
export function convite(dia, hhmm, agora = new Date(), marca = "") {
  const [h, min] = hhmm.split(":").map(Number);
  const quando = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + ((dia - agora.getDay() + 7) % 7), h, min);
  if (quando <= agora) quando.setDate(quando.getDate() + 7);
  const n = (x) => String(x).padStart(2, "0");
  const local = `${quando.getFullYear()}${n(quando.getMonth() + 1)}${n(quando.getDate())}T${n(h)}${n(min)}00`;
  const feito = agora.toISOString().replace(/[-:]|\.\d+/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Casados para a Gloria de Deus//Tres Dobras//PT", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${marca || feito}@tres-dobras`, `DTSTAMP:${feito}`, `DTSTART:${local}`, "DURATION:PT45M",
    "RRULE:FREQ=WEEKLY", "SUMMARY:Três Dobras\\, um tempo de vocês dois", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Três Dobras\\, um tempo de vocês dois", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}

// --------------------------------------------------- levar para outro celular
const NOME_DO_ARQUIVO = "tres-dobras-textos";
const MAIOR_ARQUIVO = 6 * 1024 * 1024;
const semMarca = (k) => k.replace(/^(mostrei|chegou)\//, "");
const semLado = (k) => k.replace(/^outro\//, "");
const DA_CASA = /^(sobra\/[1-6]\/\d{1,2}|mudou:[1-6]|mesa\/assina:[1-6]\/[01]|desenho\/cadeira|visto\/regra\/[1-6]\/(mesa|jornada))$/;
function vale(k, x) {
  if (typeof x !== "string" || !x) return false;
  const limpa = semLado(semMarca(k));
  if (limpa !== semLado(k)) return x === "1" && j.CHAVE_DE_TEXTO.test(limpa);
  if (/^so[01]\//.test(k)) return !/^so[01]\//.test(k.slice(4)) && vale(k.slice(4), x);   // o que é só de um, guardado à parte
  if (/^mesa\/assina:/.test(k)) return DA_CASA.test(k) && j.textoVale("assina:1", x);
  return DA_CASA.test(k) ? x.length <= j.MAIOR_TEXTO : j.CHAVE_DE_TEXTO.test(limpa) && j.textoVale(limpa, x);
}
const escritoDeVerdade = (k) => !/^(mostrei|chegou|visto|desenho|so[01])\//.test(k);
const daJornadaDeDois = (textos) => Object.keys(textos).some((k) => !/^so[01]\//.test(k) && !DA_CASA.test(k));
export function empacotar() {
  const textos = Object.fromEntries(Object.entries(app.textos).filter(([k, x]) => !A_PARTE.test(k) && vale(k, x)));
  const fotos = Object.fromEntries(Object.entries(app.fotos).filter(([k]) => j.DE_BILHETE.test(k)));
  // o aparelho que já saiu da ligação ainda sabe de quem é o que está nele: o arquivo diz, e o celular do outro recusa
  const lado = ladoDoAparelho();
  const saiu = !app.dupla && lado !== null && (daJornadaDeDois(textos) || Object.keys(fotos).length > 0 || Object.keys(textos).some((k) => /^(sobra\/|mudou:)/.test(k)));
  return { jogo: "tres-dobras", v: 1, feito: hoje(), jornada: saiu || app.dupla ? "servidor" : null, saiu, lado: saiu || app.dupla ? lado : null, textos, fotos, mesa: m.serializar(app.estado), local: null };
}
// O que é só de um sai em arquivo próprio, com o nome do lado: o celular do outro recusa, e o novo da pessoa aceita.
const soDe = (l, todos) => Object.fromEntries(Object.entries(todos).filter(([k]) => k.startsWith(`so${l}/`) && k !== `so${l}/${RASCUNHO}`).map(([k, x]) => [k.slice(4), x]));
// No celular que já é do outro, a tela não conta que há texto guardado nem oferece o arquivo: ele abriria o que só ela escreveu.
// O texto continua guardado, e volta à vista quando ela se ligar aqui de novo.
const podeLevar = (l) => ladoDoAparelho() === null || ladoDoAparelho() === l;
const temAParte = () => [0, 1].filter((l) => podeLevar(l) && Object.keys({ ...soDe(l, app.textos), ...soDe(l, app.fotos) }).length);
const empacotarSo = (l) => ({ jogo: "tres-dobras", v: 1, feito: hoje(), jornada: "servidor", saiu: true, lado: l, textos: soDe(l, app.textos), fotos: soDe(l, app.fotos) });
const naMesa = (e) => m.TEMPORADAS.some((t) => { const a = e.anos[t]; return a.partida || a.pactoData || a.linhas.length || a.noites.length || Object.values(a.mapa).some(Boolean); });
const conta = (p) => { const n = Object.keys(p.textos).filter(escritoDeVerdade).length + m.TEMPORADAS.reduce((s, t) => s + (p.estado?.anos[t].linhas.filter((l) => l.texto).length ?? 0) + (p.estado?.anos[t].noites.length ?? 0), 0); return { n, fotos: Object.keys(p.fotos).length }; };
const emPalavras = ({ n, fotos }) => `${n === 1 ? "um texto" : `${n} textos`}${fotos ? ` e ${fotos === 1 ? "uma foto" : `${fotos} fotos`}` : ""}`;

const jornadaBoa = (texto) => { try { const x = JSON.parse(texto); return x.tipo === "local" && Boolean(j.restaurarJornada(JSON.stringify(x.J))); } catch { return false; } };
// O arquivo de um dos dois aparelhos só entra no aparelho de quem escreveu. Vale por fora, antes de pedir a palavra, e de novo por dentro.
const aindaSemCasa = (g) => { const meu = ladoDoAparelho(); return g.saiu === true && !app.dupla && (meu === null || meu === g.lado) && [0, 1].includes(g.lado); };   // o antigo já saiu e este ainda não entrou
function deOutroCelular(g) {
  if (g.jornada !== "servidor" || aindaSemCasa(g)) return "";
  if (!app.dupla) return "Primeiro liguem este aparelho ao outro: no aparelho antigo, “Mudou de aparelho?”, e aqui, “Já tenho um código”. Depois tragam o arquivo.";
  return g.lado === app.dupla.lado ? "" : `Este arquivo é do aparelho ${DELE[g.lado] ?? "do outro"}, e lá pode haver texto só ${DELE[g.lado] ?? "de quem escreveu"}. Ele abre no aparelho novo ${DELE[g.lado] ?? "de quem escreveu"}.`;
}
const PELA_METADE = "Este arquivo não é do Três Dobras, ou veio pela metade.";
// Lê o arquivo sem confiar nele: só entra o que o próprio jogo teria escrito, e nada daqui é trocado. Devolve a frase do que houve.
export function desempacotar(texto) {
  let g = null;
  try { g = JSON.parse(texto); } catch { /* não é um arquivo do jogo */ }
  if (g?.jogo !== "tres-dobras" || g.v !== 1 || !g.textos || typeof g.textos !== "object") return { erro: PELA_METADE };
  const recusa = deOutroCelular(g);
  if (recusa) return { erro: recusa };
  const semCasa = aindaSemCasa(g);
  if (g.jornada === "local" && app.dupla) return { erro: "Este aparelho está ligado ao outro, e o arquivo é de um jogo em um aparelho só. Os dois não se misturam." };
  if (g.jornada !== "servidor" && app.dupla && (Object.keys(g.fotos ?? {}).length || Object.keys(g.textos).some((k) => vale(k, g.textos[k]) && !DA_CASA.test(k)))) return { erro: "Este arquivo não diz de qual aparelho veio, e pode ter texto particular. Façam outro no aparelho de quem escreveu." };
  let novos = 0, ficaram = 0, semEspaco = 0;
  const nova = typeof g.mesa === "string" && !naMesa(app.estado) ? m.restaurar(g.mesa) : null;
  if (nova && naMesa(nova)) {
    novos += conta({ textos: {}, fotos: {}, estado: nova }).n;
    mudar({ ...nova, ajustes: app.estado.ajustes, chaoAceito: app.estado.chaoAceito });
    if (app.dupla) sujarTodas();                 // o outro aparelho recebe o que veio
  }
  if (semCasa) guardarTexto("dono", String(g.lado));
  for (const [k, x] of Object.entries(g.textos)) {
    if (!vale(k, x)) continue;
    if (app.textos[k] === undefined) { guardarTexto(k, x); if (escritoDeVerdade(k)) novos += 1; } else if (escritoDeVerdade(k) && app.textos[k] !== x) ficaram += 1;
  }
  for (const [k, x] of Object.entries(g.fotos ?? {})) {
    if (!j.DE_BILHETE.test(k) || !j.fotoVale(x) || app.fotos[k]) continue;
    if (Object.keys(app.fotos).length < j.MAX_FOTOS && guardarFoto(k, x)) novos += 1; else semEspaco += 1;
  }
  // arquivo de antes da 2.20, com a jornada em um aparelho só: depois dos textos, para as linhas dela entrarem na Caderneta
  if (g.jornada === "local" && jornadaBoa(g.local)) { gravar(CHAVE_JORNADA, g.local); trazerAntiga(); }
  return { feito: `${novos === 0 ? "Nada de novo: este aparelho já tinha tudo o que está no arquivo." : novos === 1 ? "Veio uma página escrita." : `Vieram ${novos} páginas escritas.`}${ficaram ? ` ${ficaram === 1 ? "Um texto era diferente daqui, e ficou o deste aparelho." : `${ficaram} textos eram diferentes daqui, e ficaram os deste aparelho.`}` : ""}${semEspaco ? " Alguma foto não coube neste aparelho." : ""}` };
}
// O que é só de um sai fechado com a palavra que a pessoa escolhe na hora. As letras aparecem de propósito: campo coberto, o iPhone
// toma por senha e se oferece para guardar no app Senhas, e no celular dos dois a palavra dela ficaria à mão dele.
const A_VISTA = `class="da-palavra" autocapitalize="none" autocorrect="off" spellcheck="false"`;
const SEM_CADEADO = "Neste endereço o navegador não consegue fechar nem abrir arquivo com palavra. Abram o jogo pelo endereço que começa com https.";
const OITO = porExtenso(MENOR_PALAVRA).toLowerCase();
const palavraNova = (l) => `<p>Escolha uma palavra ou uma frase curta que só você saiba. Sem ela o arquivo não abre, e o jogo não guarda a palavra em lugar nenhum. Se você esquecer, faça outro arquivo aqui: o que você escreveu continua neste aparelho.</p>
  <p class="cuidado">A palavra aparece na tela enquanto você digita. Faça isso em um momento só seu.</p>
  ${campo("palavra", "A sua palavra", { max: 60, extra: A_VISTA, dica: `Pelo menos ${OITO} letras. Maiúscula ou minúscula, tanto faz.` })}${recadoDeErro()}
  ${botao("fechar-arquivo", "Fechar e fazer o arquivo", `data-v="${l}"`)}${botao("levar-so-nao", "Agora não", "", "contorno")}`;
const soDeUm = (l) => {
  const ela = LADO[l].toLowerCase(), fechando = app.tela.fechando === l;
  return `<div class="escrito${fechando ? " abrir" : ""}">${fechando ? `<h2>O arquivo só ${DELE[l]}</h2>${palavraNova(l)}`
    : `<p>Aqui há também o que só ${ela} escreveu, do jogo em dois aparelhos. Isso não vai no arquivo de cima. Vai em outro, fechado com uma palavra que só ${ela} sabe, e o jogo só aceita no aparelho ${DELE[l]}.</p>
    ${podeFechar() ? botao("levar-so", `Fazer o arquivo só ${DELE[l]}`, `data-v="${l}"`, "contorno") : `<p class="cuidado">${SEM_CADEADO}</p>`}
    ${app.tela.salvoSo === l ? `<p role="status">O arquivo só ${DELE[l]} está pronto e fechado. No aparelho novo, o jogo vai pedir a palavra.</p>` : ""}`}</div>`;
};
const palavraDoArquivo = (l) => `<div class="escrito abrir"><h2>Este arquivo está fechado</h2><p>Nele está o que só ${LADO[l].toLowerCase()} escreveu. Digite a palavra que ${LADO[l].toLowerCase()} escolheu no aparelho antigo.</p>
  ${campo("palavra-do-arquivo", "A palavra", { max: 60, extra: A_VISTA })}${recadoDeErro()}
  ${botao("abrir-arquivo", "Abrir o arquivo")}${botao("abrir-arquivo-nao", "Agora não", "", "contorno")}</div>`;
export const levar = () => {
  const tem = conta({ textos: Object.fromEntries(Object.entries(app.textos).filter(([k, x]) => vale(k, x))), fotos: Object.fromEntries(Object.entries(app.fotos).filter(([k]) => j.DE_BILHETE.test(k))), estado: app.estado });
  const vazio = !tem.n && !tem.fotos;
  const aParte = temAParte();
  return pagina(`
    <main class="meio">
      <h1 tabindex="-1">Levar para outro aparelho</h1>
      <p class="serif">${app.dupla ? "A partida e a Caderneta já estão nos dois aparelhos. Para mudar de aparelho, o que é só deste vai" : "O que vocês escrevem mora só neste aparelho. Para mudar de aparelho, os textos vão"} em um arquivo, que sai daqui e entra lá pela mão de vocês.</p>
      <h2>No aparelho antigo</h2>
      <p>${vazio ? aParte.length ? "Ainda não há nada escrito pelos dois neste aparelho." : "Ainda não há nada escrito neste aparelho." : `Neste aparelho há ${emPalavras(tem)}.`}</p>
      ${botao("levar-fazer", "Fazer o arquivo", vazio && !naMesa(app.estado) ? "disabled" : "")}
      ${app.tela.salvo ? `<p class="nota" role="status">O arquivo está pronto, com o nome “${NOME_DO_ARQUIVO}”.</p>` : ""}
      <p class="nota cuidado">Este arquivo não tem senha: quem abrir, lê. Passem por um caminho que seja só de vocês e apaguem depois.</p>
      ${aParte.map(soDeUm).join("")}
      <h2>No aparelho novo</h2>
      <p>${app.dupla ? "Este aparelho já está ligado ao outro. É só trazer o arquivo." : "Se vocês jogam em dois aparelhos, liguem primeiro este aparelho ao outro, com o código. Depois tragam o arquivo."}</p>
      ${app.tela.trazido ? palavraDoArquivo(app.tela.trazido.lado) : `${botao("trazer", "Trazer o arquivo", "", "contorno")}${app.tela.fechando === undefined ? recadoDeErro() : ""}`}
      ${app.tela.veio ? `<p class="escrito" role="status">${esc(app.tela.veio)}</p>` : ""}
      <p class="nota">O que já está escrito neste aparelho nunca é trocado pelo arquivo.</p>
      <div class="pe">${botao("voltar", "Voltar", "", "contorno")}</div>
    </main>`, { cabeca: voltarBarra() });
};

// ---------------------------------------------------- quando a vida muda ----
export const vida = () => pagina(`
    <main class="meio">
      <h1 tabindex="-1">Quando a vida muda</h1>
      ${guardada() ? `<p class="serif">A casa está guardada desde ${dataLonga(guardada())}. O que foi construído e escrito continua aqui para ver, sempre que você quiser.</p>
      <p>Se um dia fizer sentido, ela se abre de novo do ponto em que ficou.</p>
      <div class="pe">${botao("casa", "Ver a casa")}${botao("vida-abrir", "Abrir a casa de novo", "", "contorno")}</div>`
    : `<p class="serif">Uma separação ou um luto mudam tudo, e o jogo não precisa continuar pedindo nada. A casa pode ficar guardada: o que foi construído e escrito continua aqui para ver, sem contagem, sem convite e sem lembrete.</p>
      <p>Só este aparelho muda. O outro não recebe aviso nenhum. E dá para abrir de novo quando você quiser.</p>
      <p>Você não precisa passar por isso sem companhia. Procure quem ande ao seu lado: um pastor, um profissional, alguém de confiança. Para conversar agora, a qualquer hora, o CVV atende no 188.</p>
      <div class="pe">${botao("vida-guardar", "Guardar a casa")}${botao("voltar", "Voltar", "", "contorno")}</div>`}
      <p class="nota centro">${link("ajuda", "Ver outros telefones de ajuda")}</p>
    </main>`, { cabeca: voltarBarra() });

// ----------------------------------------------------- o quadrado da câmera --
export const enderecoDoCodigo = (codigo) => `${location.origin}${location.pathname}#codigo=${codigo}`;
const soAqui = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const codigoNaTela = (codigo) => `<p class="codigo" aria-label="Código: ${codigo.split("").join(" ")}">${codigo}</p>
  ${desenhoDoCodigo(enderecoDoCodigo(codigo), "Quadrado com o código, para a câmera do outro aparelho")}
  <p class="serif centro">Juntos: apontem a câmera do outro aparelho para o quadrado e abram o endereço que aparecer.</p>${soAqui() ? `<p class="nota centro">Este endereço (${esc(location.host)}) só abre neste computador. Para ligar um aparelho, abram o jogo pelo endereço da rede.</p>` : ""}`;
// o endereço que a câmera abriu traz o código depois do #, que o navegador não manda a servidor nenhum
export function codigoDoEndereco() {
  const c = location.hash.match(/^#codigo=([A-Za-z]{6})$/)?.[1]?.toUpperCase();
  if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
  return c ?? "";
}

// a palavra vive só enquanto está sendo digitada
function limparPalavras() { app.tela.erro = ""; for (const k of ["palavra", "palavra-do-arquivo"]) delete app.tela.campos?.[k]; }
function receber(r) {
  app.tela.veio = r.feito ?? "";
  if (r.erro) erro(r.erro); else { app.tela.erro = ""; anunciar(r.feito); }
  app.tela.levarA = r.erro ? ".erro" : ".escrito[role=status]";        // a resposta nasce atrás da barra do Safari: a tela vai até ela
}
export const ACOES_GUARDA = {
  lembrou() { guardarTexto("lembrou", String(Date.now())); anunciar("Está bem. O jogo espera."); },
  "lembrete-nao"() { guardarTexto("lembrete", SEM_AVISO); anunciar("O jogo não vai mais lembrar."); },
  "lembrete-liga"() { guardarTexto("lembrete", app.textos.lembrete === SEM_AVISO ? "" : SEM_AVISO); },
  "por-no-calendario"() {
    const h = lido("hora-lembrete", "20:00");
    if (app.tela.dia === undefined || !/^\d\d:\d\d$/.test(h)) return erro("Escolham o dia da semana e a hora.");
    app.tela.erro = "";
    const marca = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
    return entregar("tres-dobras.ics", "text/calendar", convite(Number(app.tela.dia), h, new Date(), marca)).then((foi) => { app.tela.salvo = foi; });
  },
  "levar-fazer"() { return entregar(`${NOME_DO_ARQUIVO}-${hoje()}.json`, "application/json", JSON.stringify(empacotar())).then((foi) => { app.tela.salvo = foi; }); },
  "levar-so"(v) { if (podeLevar(Number(v)) && podeFechar()) { limparPalavras(); Object.assign(app.tela, { fechando: Number(v), trazido: null, salvoSo: undefined, levarA: ".abrir" }); } },
  "levar-so-nao"() { limparPalavras(); delete app.tela.fechando; },
  async "fechar-arquivo"(v) {
    const l = Number(v), palavra = arrumar(lido("palavra"));
    if (!podeLevar(l) || app.tela.fechando !== l) return;
    if (palavra.length < MENOR_PALAVRA) { erro(`A palavra precisa de pelo menos ${OITO} letras. Uma frase curta também serve.`); return; }
    app.tela.erro = "";
    if (!await entregar(`${NOME_DO_ARQUIVO}-so-${DELE[l]}-${hoje()}.json`, "application/json", JSON.stringify(await fechar(empacotarSo(l), palavra)))) return;   // desistiu de mandar: a palavra continua no campo
    limparPalavras(); delete app.tela.fechando; app.tela.salvoSo = l;
    anunciar("O arquivo está pronto e fechado.");
  },
  trazer() {
    escolherArquivo(".json,application/json", async (arquivo) => {
      limparPalavras(); delete app.tela.fechando; app.tela.veio = "";
      const texto = arquivo.size > MAIOR_ARQUIVO ? null : await arquivo.text().catch(() => "");
      const g = texto === null ? null : fechado(texto);
      const impede = g === false ? PELA_METADE : g && (deOutroCelular({ ...g, jornada: "servidor", saiu: true }) || (podeFechar() ? "" : SEM_CADEADO));
      if (g && !impede) { Object.assign(app.tela, { trazido: g, levarA: ".abrir" }); anunciar("O arquivo está fechado. Digite a palavra."); app.desenhar(); return; }
      receber(impede ? { erro: impede } : texto === null ? { erro: "Este arquivo é grande demais para ser do Três Dobras." } : desempacotar(texto));
      app.desenhar();
    });
  },
  async "abrir-arquivo"() {
    const dentro = app.tela.trazido && lido("palavra-do-arquivo").trim() ? await abrirCom(app.tela.trazido, lido("palavra-do-arquivo")) : null;
    if (dentro === null) { erro("Esta palavra não abre o arquivo. Confira letra por letra e tente de novo."); return; }
    limparPalavras(); app.tela.trazido = null;
    receber(desempacotar(dentro));
  },
  "abrir-arquivo-nao"() { limparPalavras(); app.tela.trazido = null; },
  "vida-guardar"() { guardarTexto("vida", hoje()); entrarEm("casa", []); anunciar("A casa está guardada."); },
  "vida-abrir"() { guardarTexto("vida", ""); guardarTexto("lembrou", String(Date.now())); entrarEm("casa", []); anunciar("A casa está aberta."); },
};
