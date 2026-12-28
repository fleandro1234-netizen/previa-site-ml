// A jornada: cinquenta cartões por temporada, três fases em cada um, e cada um responde no seu celular se o outro fez.
import * as m from "../motor.mjs";
import * as j from "../jornada.mjs";
import { app, ano, C, esc, frase, icone, naipe, nomeNaipe, legenda, botao, link, medalha, bola, barra, voltarBarra, pagina, faixa, versoDaCarta, painel, marcas, quantas, campo, lido, dataEHora, escolha, noMenu, noAlto, casaCheia, comQue, verMaior,
  recadoDeErro, hoje, dataLonga, quando, hora, proximaVez, carta, siglaDe, lista, nomeMuro, ladrao, nomeDoEnvelope, plantou, paraQuem, tipoDoCartao, contagem, letraMaior, jaViuARegra, regraDoAno, porExtenso, LADO, DELE, FICHA } from "./pecas.js";
import * as D from "./desenhos.js";
import { tabuleiro, murosNoTabuleiro, pecasNoTabuleiro, pratosNoTabuleiro } from "./tabuleiro.js";
import { papelDoAltar, folhasDoPacto, tituloDoPacto, assinaturas, seloDoPacto, AINDA_SEM_SELO, diaDeOrar, cartaDoLadrao, formDeFechar, maoDeFichas, mesaPosta, lugaresDaMesa, daMare, cadeiraPosta, formDoConvite, oAltarDaLugar, camposDasMemorias, TEXTO_MEMORIAS, outroDesenho, contaDaMare, formDaCadeira, bilhetesParaReler, textoDaEntrega, listaDeMuros } from "./telas-mesa.js";
import { nomeDaTemporada, osCheios, convite, pilulaDeConversa, linkDeConversa } from "./telas.js";
import { ir, entrarEm, mudarAno, anunciar, calar, erro, guardarTexto, guardarFoto, largarRascunho } from "./nucleo.js";
import { textoQueChegou, ditosDaFase, chaveDe, comoFoi, perguntaDa, tracosDe, recolherRascunhos, NOME_FASE as FASES } from "./escritos.js";
import { formDoBilhete, fotoDe, folhaDeAssinar, assentarFoto, RASCUNHO } from "./papel.js";
import { codigoNaTela } from "./guarda.js";
import { SO_NOSSA, FALTA_LINHA, linhaEmBranco } from "./caderneta.js";
import * as ligacao from "./ligacao.js";
import * as mesa3d from "./mesa.js";

const J = () => app.jornada;
// A temporada que está na tela. Na jornada é a de agora, a não ser que o casal tenha voltado a uma que já passou.
export const emVista = () => { const t = app.vista === "jornada" ? app.vendo : ano(); return J().anos[t] ? t : J().t; };
const A = () => J().anos[emVista()];
const eu = () => J().lado;
const ela = () => LADO[1 - eu()].toLowerCase();               // "ele" ou "ela": sempre o outro
const dela = () => DELE[1 - eu()];
const local = () => J().tipo === "local";
const guardado = (k) => app.textos[`${k}:${A().t}`] ?? "";
const tela = (conteudo, extra = {}) => pagina(conteudo, { t: A().t, cabeca: barra(noMenu("voltar", "Sair")), ...extra });

// O alto de toda tela da jornada: quem está com o celular (um aparelho só), ou o aviso de que a ligação caiu; e o que o outro escreveu.
const comQuem = () => `${quemEsta()}${textoQueChegou()}${app.tela.aviso ? `<p class="escrito aviso" role="status">${esc(app.tela.aviso)}</p>` : ""}`;
const quemEsta = () => (local()
  ? `<div class="com-quem" role="group" aria-label="Quem está com o aparelho">${[0, 1].map((l) => escolha("trocar-lado", l, l === eu() ? `Com ${LADO[l].toLowerCase()}` : `Passar para ${LADO[l].toLowerCase()}`, l === eu())).join("")}</div>`
  : J().fora ? `<p class="sem-rede" role="status">Sem conexão com o outro aparelho. Tentando de novo.</p>` : "");
const espere = (frase) => `<p class="serif centro espere">${frase}</p>${local() ? botao("trocar-lado", `Passar o aparelho para ${ela()}`, `data-v="${1 - eu()}"`) : ""}`;
const verTabuleiro = () => link("ver-tabuleiro", "Tabuleiro");

// ------------------------------------------------------------------ ligar ---
export function ligar() {
  const s = app.tela;
  const comeca = app.revisao ? ano() : 1;
  const sobre = comeca === 1 ? "A jornada começa na primeira temporada. A seguinte abre quando vocês passam com os cinco canteiros cheios." : `Revisão: a jornada vai começar na ${nomeDaTemporada(comeca)}.`;
  const venceu = app.codigoVenceu ? '<p class="erro" role="status">O código venceu: ele vale por trinta minutos. Criem outro.</p>' : "";
  if (app.esperando && !s.daCamera) {
    return pagina(`<main class="meio"><h1 tabindex="-1">O código de vocês</h1>
      ${codigoNaTela(app.esperando.codigo)}
      <p class="serif centro">A distância: no outro aparelho, abram este mesmo endereço, entrem em casa, toquem em “Jornada nos dois aparelhos” e em “Já tenho um código”.</p>
      <p class="nota centro">Vale por trinta minutos e serve uma vez só. Esta tela muda sozinha quando o outro entrar.</p>
      <div class="pe">${botao("desistir", "Cancelar o código", "", "contorno")}</div></main>`, { cabeca: voltarBarra() });
  }
  if (s.passo === "lado") {
    return pagina(`<main class="meio"><h1 tabindex="-1">De quem é este aparelho?</h1>${venceu}
      <p class="serif centro">É só para o app saber de quem é cada resposta. Ele não pede nome.</p>
      <div class="par">${botao("criar", "Dele", 'data-v="0"')}${botao("criar", "Dela", 'data-v="1"')}</div>${recadoDeErro()}</main>`, { cabeca: voltarBarra() });
  }
  if (s.passo === "codigo") {
    return pagina(`<main class="meio"><h1 tabindex="-1">${s.daCamera ? "Ligar os dois aparelhos" : "Digitem o código"}</h1>
      ${s.daCamera ? `<p class="serif">O código veio pela câmera. Confiram se é o mesmo que está no outro aparelho.</p>${app.esperando ? '<p class="nota">O código que este aparelho tinha criado deixa de valer.</p>' : ""}` : ""}
      ${campo("codigo", "As seis letras do outro aparelho", { max: 8, extra: 'autocapitalize="characters" spellcheck="false" class="letras"' })}${recadoDeErro()}
      <div class="pe">${botao("entrar", "Ligar os aparelhos")}</div></main>`, { cabeca: voltarBarra() });
  }
  return pagina(`<main class="meio"><h1 tabindex="-1">A jornada</h1>
      ${app.ligacaoSaiu ? `<p class="erro">Este aparelho saiu da jornada: a ligação passou para outro aparelho ou foi desfeita. O que foi escrito aqui continua neste aparelho.</p>${botao("levar", "Levar os textos para o outro aparelho", "", "contorno")}` : venceu}
      <p class="serif">Cinquenta cartões, três fases em cada um. Os dois fazem, e cada um responde se o outro fez. A temporada passa, e a casa cresce, com quarenta cartões, os cinco canteiros cheios e o Pacto assinado.</p>
      <p>${sobre}</p>
      <h2>Dois aparelhos</h2>
      ${app.servidor ? `<p>Cada um no seu, juntos ou a distância.</p><p class="centro">${link("video", "Ver no vídeo como se faz", 'data-v="7"')}</p>${botao("ligar-dois", "Criar o código")}${botao("ligar-codigo", "Já tenho um código", "", "contorno")}`
        : `<p class="nota">Este endereço ainda não liga dois aparelhos: isso precisa do servidor do jogo.</p>`}
      <h2>Um aparelho só</h2>
      <p>Passando de mão em mão, com uma vez para cada um.</p>
      ${botao("ligar-um", "Começar neste aparelho", "", app.servidor ? "contorno" : "")}${recadoDeErro()}
    </main>`, { cabeca: voltarBarra() });
}

// ------------------------------------------------------------- o tabuleiro ---
const extra = (a) => {
  if (a.t === 2) return murosNoTabuleiro(a.ano.muros.map((w) => nomeMuro(w.id)));
  if (a.t === 3) return pecasNoTabuleiro(m.NAIPES_DO_ANO[3].map((n) => ({ vestida: a.fichas[n] > 0, trancada: a.ano.abertos.some((id) => m.LADROES[id] === n) })));
  if (a.t === 4) return pratosNoTabuleiro(a.ano.mesa);
  return "";
};
function resumo(a) {
  if (a.t === 2) return a.ano.muros.length ? `Em pé: ${lista(a.ano.muros.map((w) => nomeMuro(w.id)))}` : "Nenhum muro em pé";
  if (a.t === 3) return a.ano.abertos.length ? `${a.ano.abertos.length === 1 ? "Aberto" : "Abertos"}: ${lista(a.ano.abertos.map((id) => ladrao(id).nome))}` : "Nenhum Ladrão aberto";
  if (a.t === 4) { const mao = ["T", "D", "E"].filter((f) => a.ano.mao[f]).map((f) => FICHA[f]); return mao.length ? `Fichas na mão: ${lista(mao)}` : "Sem fichas na mão"; }
  if (a.t === 5) { const n = Math.min(6, a.ano.memorias + a.ano.ancoras); return `${n === 1 ? "Uma âncora segura" : `${n} âncoras seguram`} o peão`; }
  if (a.t === 6) { const n = a.ano.bilhetes.length; return n ? `${n === 1 ? "Um bilhete" : `${n} bilhetes`} na cadeira` : "Nenhum bilhete na cadeira"; }
  return "";
}
export const casaDaJornada = (a) => (a.altar > 0 || (a.aberto && !j.ehNaipe(a.aberto) && j.naipeDe(a.aberto) === "ALTAR") ? 31 : a.casa);
const ORDINAL = ["primeira", "segunda", "terceira", "quarta", "quinta"];
const RECADOS = {
  passo: (r) => ({ fila: "Passaram. Este cartão volta mais adiante, mais leve.", guardado: "Passaram. O cartão ficou guardado e não conta contra vocês.", contado: "Ficou para outra hora. O cartão continua contado." })[r.para],
  "outro-dia": () => "Este cartão fica para outro dia.",
  expulsou: (r) => `${ladrao(r.ladrao).nome} saiu. A peça está livre.`,
  "sem-ficha": (r) => `O cartão conta. A ficha de ${FICHA[m.CUSTO[r.naipe]]} já tinha sido usada, então ${nomeNaipe(r.naipe)} não ganhou lugar.`,
  // o cartão fecha com a frase do naipe: é o que fica daquela conversa
  contou: (r) => (r.naipe === "ESPELHO" ? C().espelho.fecho : `${naipe(r.naipe).fecho} ${plantou(r.naipe)}`),
  refeito: (r) => (r.abriu ? `Cartão refeito. Agora está tudo cheio${!A().passou ? ": o caminho para o Pacto está aberto" : A().t < 6 ? `: a ${nomeDaTemporada(A().t + 1)} já pode abrir` : ""}.`
    : r.onde ? `Cartão refeito. Entrou ${C().ficha.masculino ? "um" : "uma"} ${C().ficha.uma} em ${nomeNaipe(r.onde)}.` : "Cartão refeito. A conta não muda, e vocês ganharam mais uma conversa."),
  "oracao-depois": () => "Ninguém assumiu desta vez. Eles ficam abertos, e a oração volta quando aparecer outro Ladrão.",
  "oracao-diferentes": () => "Vocês disseram “é dos dois” para Ladrões diferentes. Conversem e escolham o mesmo.",
  "envelope-outro-dia": () => "A carta fica para outro dia. Ela espera sem prazo.",
};
export const linhaDe = (r) => (r && RECADOS[r.tipo] ? RECADOS[r.tipo](r) : "");
// Com outro cartão aberto, o aviso do anterior sobe para o alto e diz de onde é: embaixo dos botões ele parece resposta do cartão novo.
const notaVelha = () => { const x = A().nota?.velha ? linhaDe(A().nota) : ""; return x ? `<p class="nota centro recado do-anterior" role="status">Do cartão anterior: ${esc(x)}</p>` : ""; };
const aNota = (classe = "nota centro recado") => { const x = linhaDe(A().nota); return x ? `<p class="${classe}" role="status">${esc(x)}</p>` : ""; };

function guardadosNaTela(a) {
  const abertos = j.guardados(a);
  const secretos = j.guardados(a, { secretos: true });
  if (!abertos.length && !secretos.length) return "";
  const item = (id, rotulo, extra = "") => `<li><button type="button" class="muro n-${j.naipeDe(id)}" data-a="reabrir" data-v="${id}" ${extra}><strong>${nomeNaipe(j.naipeDe(id))}</strong><em>${rotulo}</em></button></li>`;
  return `<h2>Cartões guardados</h2><ul class="muros">${abertos.map((id) => item(id, "Reabrir na versão leve")).join("")}
    ${secretos.map((id) => (a.quer[id]?.[eu()] ? item(id, `O seu toque está guardado. Abre se ${ela()} também tocar.`, "disabled") : item(id, "Só abre se os dois tocarem. O outro não vê o seu toque."))).join("")}</ul>`;
}
// Temporada que passou não fecha: o que sobrou continua aberto, e qualquer cartão pode ser refeito sem mexer na conta.
function refazerNaTela(a) {
  const l = m.NAIPES_DO_ANO[a.t].filter((n) => j.paraRefazer(a, n));
  if (!(a.passou || j.faltaEncher(a)) || a.aberto || a.pergunta || !l.length) return "";
  const porEncher = m.canteirosQueFaltam(a.t, a.fichas);
  return `<h2>Refazer um cartão</h2><p class="nota">${porEncher.length ? `Falta encher ${lista(porEncher.map((n) => `${nomeNaipe(n)} (${a.fichas[n]} de ${m.ABRE_ENVELOPE[a.t]})`))}. Cada cartão refeito põe ${C().ficha.masculino ? "um" : "uma"} ${C().ficha.uma} onde falta, e a conta não muda.` : "A conta não muda. Vem um cartão deste naipe que vocês já fizeram."}</p><ul class="muros">${l.map((n) => { const quis = Object.keys(a.quer).some((id) => j.naipeDe(id) === n && a.quer[id][eu()] && a.cartoes[id].s === "contado");
    return `<li><button type="button" class="muro n-${n}" data-a="refazer" data-v="${n}" ${quis ? "disabled" : ""}><strong>${nomeNaipe(n)}</strong><em>${quis ? `O seu toque está guardado. Abre se ${ela()} também tocar.` : legenda(n)}</em></button></li>`; }).join("")}</ul>`;
}
// trocar de aparelho sem perder a jornada: o código vale para um lado só, e o celular antigo desse lado sai
const celularNovo = () => `<div class="confirma" role="group" aria-label="Mudou de aparelho?">${app.tela.novo === true
  ? `<p>De quem é o aparelho novo? A jornada continua de onde está. O que foi escrito vai por um arquivo: em Ajustes, “Levar para outro aparelho”.</p><div class="par">${botao("codigo-novo", "Meu", `data-v="${eu()}"`)}${botao("codigo-novo", eu() ? "Dele" : "Dela", `data-v="${1 - eu()}"`)}</div>${recadoDeErro()}`
  : `${codigoNaTela(app.tela.novo)}<p>Ou, no aparelho novo: “Jornada nos dois aparelhos”, “Já tenho um código”. Vale por trinta minutos e serve uma vez só.</p>`}${botao("celular-novo-nao", "Fechar", "", "contorno")}</div>`;
// Trocar de aparelho e desfazer ficam à mão dos dois, também na pausa: ninguém fica preso à espera do outro.
const daLigacao = ({ pausar = false } = {}) => (app.tela.parar
  ? `<div class="confirma" role="group" aria-label="Confirmar"><p>${local() ? "Apagar a jornada deste aparelho? O que vocês escreveram na Caderneta também sai." : "Desfazer a ligação deste aparelho? No outro, a jornada fica em pausa. Para voltar, só com um código feito lá, em “Mudou de aparelho?”."}</p>${botao("parar-sim", local() ? "Apagar a jornada" : "Desfazer a ligação")}${botao("parar-nao", "Manter", "", "contorno")}${recadoDeErro()}</div>`
  : app.tela.novo ? celularNovo() : `<nav class="atalhos" aria-label="A jornada">${pausar ? link("pausar", "Pausar") : ""}${local() ? "" : link("celular-novo", "Mudou de aparelho?")}${link("parar", local() ? "Apagar a jornada" : "Desfazer a ligação")}</nav>`);
export function oTabuleiro({ casa = null } = {}) {
  const a = A();
  const t = a.t;
  const d = C();
  const trava = a.trava;
  const naPorta = a.portas < 5 ? j.contadosNaEtapa(a, a.portas) : 0;
  const faltam = Math.max(0, j.NA_ETAPA - naPorta);
  const temSituacao = a.preparo.length || a.pergunta || a.aberto || trava === "muro";
  const encher = j.faltaEncher(a);
  const altar = a.altarAberto && a.altar < 4 && !encher;
  const espera = trava === "espera";
  const antiga = t !== J().t;
  const parar = a.nota && ["contou", "refeito"].includes(a.nota.tipo) ? botao("casa", "Parar por hoje", "", "contorno") : "";
  const principal = temSituacao ? botao("a-jornada", a.aberto ? "Voltar ao cartão" : "Continuar")
    : a.passou ? `${antiga ? botao("a-de-agora", `Voltar à ${nomeDaTemporada(J().t)}`) : botao("a-passou", "Ver o que vocês construíram")}${trava === "" ? botao("abrir", "Abrir mais um cartão", "", "contorno") : ""}${parar}`
      : `${trava === "" ? botao("abrir", "Abrir o próximo cartão") : ""}${encher ? `<p class="centro">O Pacto aparece quando ${osCheios(t)}. ${trava === "" ? "Continuem com os cartões, ou refaçam um, logo abaixo." : "Refaçam um cartão, logo abaixo, para encher o que falta."}</p>` : ""}${altar ? `${botao("abrir-altar", a.altar === 3 ? "Ir ao Pacto" : "Ir ao Altar", "", trava === "" ? "contorno" : "")}${a.altar === 3 ? `<p class="nota centro">Para o Pacto, separem um papel de vocês e uma caneta.</p>` : ""}` : ""}${parar}`;
  const porta = a.passou ? "Esta temporada passou, e os cartões continuam abertos" : a.portas < 4 ? `${faltam === 1 ? "Falta 1 cartão" : `Faltam ${faltam} cartões`} para a ${ORDINAL[a.portas]} porta`
    : a.portas === 4 ? (encher ? "Falta encher para o Pacto" : altar ? "O Altar está aberto" : "Última etapa, antes do Altar") : "As cinco portas estão abertas";
  return tela(`
    <main class="meio mesa jornada ${app.tela.grande ? "grande" : ""}">
      ${comQuem()}
      <div class="vez"><div class="quem"><h1 tabindex="-1">${d.titulo}</h1>${aNota("lembrete") || `<p>${porta}</p>`}</div>
        <p class="conta"><strong>${a.contados}</strong> <span>${a.contados > j.META ? `cartões, bastavam ${j.META}` : `de ${j.META} cartões`}</span></p></div>
      ${t > 1 ? `<button type="button" class="linha-do-ano" data-a="do-ano"><strong>${d.regra}</strong><span>${resumo(a)}</span></button>${verMaior()}` : ""}
      ${tabuleiro(t, { casa: casa ?? casaDaJornada(a), fichas: a.fichas, extra: extra(a) })}
      <div class="pe">${mesa3d.ligada(t) ? `<button type="button" class="ver-mesa" data-a="vista-mesa">${mesa3d.vistaDe(eu()) === "toda" ? "Ver de perto" : "Ver a mesa toda"}</button>` : ""}${a.nota && !a.nota.velha && ["passo", "outro-dia", "envelope-outro-dia"].includes(a.nota.tipo) ? pilulaDeConversa() : ""}${espera ? `<p class="centro">Os cartões desta etapa acabaram. Reabram ${faltam === 1 || a.portas === 4 ? "um guardado" : `${faltam} guardados`}, na versão leve, para seguir.</p>` : ""}${principal}</div>
      <section class="depois">
        ${guardadosNaTela(a)}
        ${refazerNaTela(a)}
        <h2>Desta temporada</h2>
        <nav class="atalhos" aria-label="Desta temporada">${link("caderneta", "Caderneta")}${link("envelope", "Envelope")}${t > 1 ? link("jardim", "Jardim") : ""}${link("regras", "Regras")}${t === 6 && !a.ano.entregue ? link("novo-bilhete", "Bilhete") : ""}</nav>
        <h2>A jornada</h2>
        ${daLigacao({ pausar: true })}
        ${app.revisao && (local() || app.revisaoServidor) ? `<h2>Modo de revisão</h2><p class="nota">Um casal inventado cumpre os cartões, só para ver a temporada andar.</p><div class="par">${botao("adiantar", "Adiantar 8", 'data-v="8"', "contorno")}${botao("adiantar", "Até o fim", 'data-v="50"', "contorno")}</div>` : ""}
      </section>
    </main>`, { classe: t > 1 ? "campo-do-ano escura" : "" });
}

// --------------------------------------------------------------- o cartão ---
const escrevendo = () => app.tela.escrever ?? Boolean(app.rascunhos[app.chave]?.escrito);   // o que ficou pela metade reabre sozinho
function textos(a, id, f) {
  const k = chaveDe(eu(), `carta/${a.t}/${id}/${f}`);
  const meu = app.textos[k];
  const outro = app.textos[chaveDe(1 - eu(), `carta/${a.t}/${id}/${f}`)];
  if (escrevendo()) return `<div class="escrito">${campo("escrito", local() ? "O que você quer guardar" : "Só para você, até tocar em mostrar", { linhas: 4, max: 500, padrao: meu, dica: local() ? "Fica à vista dos dois neste aparelho." : "" })}<div class="par">${botao("guardar-escrito", "Guardar")}${botao("escrever-nao", "Não guardar", "", "contorno")}</div></div>`;
  return `${meu ? `<div class="escrito"><h2>${local() ? `${LADO[eu()]} escreveu` : "Você escreveu"}</h2><p>${esc(meu)}</p>${local() ? "" : app.textos[`mostrei/${k}`] ? `<p class="nota" role="status">${comoFoi(k)}</p>` : botao("mostrar", `Mostrar para ${ela()}`, "", "contorno miudo")}</div>` : ""}
    ${outro ? `<div class="escrito"><h2>${LADO[1 - eu()]} ${local() ? "escreveu" : "mostrou"}</h2><p>${esc(outro)}</p></div>` : ""}`;
}
function cartao() {
  const a = A();
  const id = a.aberto;
  const n = j.naipeDe(id);
  const c = a.cartoes[id];
  if (n === "ESPELHO") return espelho(a, id, c);
  if (n === "ALTAR") return altar(a);
  const doCartao = C().cartas[n].find((x) => x.id === id);
  const v = a.voto;
  const L = eu();
  const O = 1 - L;
  const texto = (f) => paraQuem(c.leve && f > 0 ? doCartao.leves[f + 1] : doCartao.niveis[f + 1], L);
  const segredo = j.secreto(a.t, id);
  const degraus = FASES.map((nome, f) => (f === c.f
    ? `<div class="degrau atual pergunta" tabindex="-1" aria-current="step"><span class="rotulo">${bola(f + 1)}${nome}</span><p>${frase(texto(f))}</p></div>`
    : `<div class="degrau ${f < c.f ? "feito" : "depois-deste"}"><span class="rotulo">${bola(f + 1)}${nome}</span><span class="estado">${f < c.f ? "feito" : "abre depois"}</span>${f < c.f && !segredo ? ditosDaFase(a.t, id, f) : ""}</div>`)).join("");
  // pergunta se responde ouvindo; gesto se responde vendo
  const ouvir = tipoDoCartao(texto(c.f)) === "ouvir";
  let acoes;
  if (segredo) {
    acoes = v.v[L] === null
      ? `<p class="nota centro">Aqui ninguém confere ninguém. Cada um toca por si, e nada aparece enquanto os dois não tocarem.</p><div class="par">${botao("segredo", "Fizemos", 'data-v="sim"')}${botao("segredo", "Hoje não", "", "contorno")}</div>`
      : espere("A sua resposta está guardada.");
  } else if (v.v[O] === "falta") {
    acoes = `<p class="serif centro">${ouvir ? `${LADO[O]} quer ouvir um pouco mais de você. Conte de novo, do jeito que você consegue.` : `${LADO[O]} disse que ainda falta um pouco. Faça de novo, do jeito que você consegue.`}</p>${botao("de-novo", ouvir ? "Contei de novo" : "Fiz de novo")}${v.v[L] === null ? botao("fez", ouvir ? `Eu ouvi a parte ${dela()}` : `${LADO[O]} fez a parte ${dela()}`, "", "contorno") : ""}`;
  } else if (v.v[L] === "falta") acoes = espere(ouvir ? `Você quer ouvir mais. Quando ${ela()} contar de novo, ${ela()} toca.` : `Você disse que ainda falta. Quando ${ela()} fizer de novo, ${ela()} toca.`);
  else if (v.v[L] === "fez") acoes = espere(ouvir ? `Agora ${ela()} responde se ouviu você.` : `Agora ${ela()} responde se você fez.`);
  else {
    acoes = `<p class="centro">${ouvir ? `Falem os dois, um para o outro. Você ouviu ${texto(c.f).replace(/“[^”]*”/g, "").includes("?") ? `a resposta ${dela()}` : `o que ${ela()} disse`}?` : `Façam os dois, um para o outro. ${LADO[O]} fez?`}</p>
      <div class="par">${botao("fez", ouvir ? "Ouvi" : "Fez")}${v.faltou[L] ? "" : botao("falta", ouvir ? "Quero ouvir mais" : "Ainda falta", "", "contorno")}</div>`;
  }
  return tela(`${comQuem()}${notaVelha()}
    <main class="tela-carta n-${n}">
      <div class="papel">
        ${faixa(n, nomeNaipe(n), legenda(n))}
        <div class="corpo">
          <div class="degraus" role="group" aria-label="As três fases do cartão">${degraus}</div>
          <div class="rodape-carta"><span>${c.leve ? "versão leve" : esc(C().titulo)}</span><span>${siglaDe(id)}</span></div>
        </div>
        ${versoDaCarta()}
      </div>
      <div class="acoes">
        ${A().nota?.velha ? "" : aNota()}
        ${!c.leve && doCartao.notas?.[c.f + 1] ? `<p class="nota centro cuidado">${esc(doCartao.notas[c.f + 1])}</p>` : ""}
        ${doCartao.pesado?.includes(c.f + 1) && !c.leve ? `<p class="nota centro">Esta fase é funda. Se não for a hora, passem: não custa nada.</p><div class="extras">${linkDeConversa()}</div>` : ""}
        ${a.t === 5 && n === "TEMPESTADE" ? `<p class="nota centro">Depois deste cartão vem a Maré.</p>` : ""}
        ${acoes}
        ${segredo ? "" : textos(a, id, c.f)}
        ${app.tela.confirmaPasso ? `<div class="confirma" role="group" aria-label="Confirmar"><p>Passar este cartão? Ninguém precisa explicar.</p>${botao("passo", "Passo")}${botao("passo-nao", "Ficar no cartão", "", "contorno")}</div>${convite()}` : ""}
        <div class="extras">${segredo || app.tela.confirmaPasso ? "" : link("quero-passar", "Passo")}${segredo || escrevendo() ? "" : link("escrever", app.textos[chaveDe(L, `carta/${a.t}/${id}/${c.f}`)] ? "Editar" : "Escrever")}${app.estado.ajustes.voz ? link("ouvir", "Ouvir") : ""}${link("guardar", "Guardar o aparelho")}${letraMaior()}${verTabuleiro()}</div>
      </div>
    </main>`, { classe: app.tela.entra ? "entra" : "" });
}

function espelho(a, id, c) {
  const texto = paraQuem(C().espelho.cartas.find((x) => x.id === id).texto, c.de);   // a pergunta é feita a quem dá o palpite
  const palpite = c.de === eu();
  const quem = LADO[1 - c.de];
  let como;
  let acoes;
  if (c.leve) {
    como = palpite ? `Agora ${ela()} conta a resposta para você. Ouça e repita o que ouviu.` : `Conte a resposta para ${ela()}. Quando ${ela()} repetir o que ouviu, toque.`;
    acoes = palpite ? espere(`${quem} toca quando você tiver ouvido.`) : botao("espelho-ouviu", `${LADO[1 - eu()]} ouviu`);
  } else if (palpite) {
    como = `Responda por ${ela()}, sem perguntar. Fale em voz alta ou mande por mensagem.`;
    acoes = espere(`${quem} diz se você acertou.`);
  } else if (app.tela.errou) {
    como = `Conte a resposta verdadeira, essa é a melhor parte. ${LADO[c.de]} repete o que ouviu, e você escolhe onde fica a ficha.`;
    acoes = `<ul class="canteiros">${C().naipes.map((n) => (a.t === 3 && a.ano.abertos.some((x) => m.LADROES[x] === n.id)
      ? painel(n.id, `<span class="situacao">Trancada por um Ladrão</span>`, { rotulo: `${n.nome}, trancada por um Ladrão` })
      : painel(n.id, marcas(a.fichas[n.id]), { acao: "espelho-naipe", rotulo: `Escolher ${n.nome}. ${quantas(a.fichas[n.id])}` }))).join("")}</ul>`;
  } else {
    como = `${LADO[c.de]} responde por você, sem perguntar. Errar não custa nada: o cartão conta do mesmo jeito.`;
    acoes = `<div class="par">${botao("espelho-certo", "Acertou")}${botao("espelho-errou", "Errou")}</div>`;
  }
  const abrigo = a.t === 5 && !palpite ? campo("abrigo", "A sua resposta verdadeira, em uma linha", { max: 160, linhas: 2, padrao: guardado(chaveDoAbrigo(id)), dica: "Fica na Caderneta dos dois, junto da pergunta. Em branco também vale." }) : "";
  return tela(`${comQuem()}${notaVelha()}
    <main class="tela-carta n-ESPELHO">
      <div class="papel">${faixa("ESPELHO", "ESPELHO", legenda("ESPELHO"))}
        <div class="corpo"><div class="pergunta"><p>${frase(texto)}</p></div>
          <div class="como"><h2>${c.leve ? "Conte para mim" : "Como funciona"}</h2><p>${como}</p>${C().espelho.fim ? `<p>${esc(C().espelho.fim)}</p>` : ""}</div>
          <div class="rodape-carta"><span>${esc(C().titulo)}</span><span>${siglaDe(id)}</span></div></div>
        ${versoDaCarta()}</div>
      <div class="acoes">${A().nota?.velha ? "" : aNota()}${abrigo}${acoes}<div class="extras">${link("passo", "Passo")}${link("guardar", "Guardar o aparelho")}${letraMaior()}${verTabuleiro()}</div></div>
    </main>`, { classe: app.tela.entra ? "entra" : "" });
}

function altar(a) {
  const passo = a.altar;
  const c = C().altar.cartas[passo];
  const sim = a.voto.v[eu()];
  const espera = () => espere(`Agora ${ela()} toca também.`);
  if (passo < 3) {
    // a cadeira vazia: os bilhetes ficam à vista na hora de ler
    const osBilhetes = a.t === 6 && passo === 2 && a.ano.bilhetes.length ? `<div class="papel-claro"><h2>Os bilhetes da cadeira</h2>${listaDeBilhetes(a)}</div>` : "";
    return tela(`${comQuem()}<main class="altar">${papelDoAltar(c, passo, { leitor: eu(), pacto: !m.canteirosQueFaltam(a.t, a.fichas).length })}${osBilhetes}
      <div class="pe">${sim ? espera() : botao("altar", "Cumprimos")}
        <div class="extras no-chao">${sim ? "" : `<p class="nota centro">O Altar é dos dois juntos, em casa ou por chamada. Se um não está pronto, ele espera, sem data.</p>`}${link("guardar", "Guardar o aparelho")}${letraMaior()}${verTabuleiro()}</div></div></main>`, { escura: true });
  }
  const faltaBilhete = a.t === 6 && a.ano.bilhetes.length < m.BILHETES;
  const faltaDia = a.t === 3 && !a.ano.vigilia;
  const osDois = a.pacto.sim.every(Boolean);     // a data nasce com a primeira assinatura, e só aparece com as duas
  const folhas = folhasDoPacto(a.t, { assinar: !osDois, naUltima: Boolean(sim) || osDois });
  // o que falta aparece antes de ler as seis páginas, e não depois
  const pedeBilhete = faltaBilhete ? `<div class="papel-claro"><p>A cadeira pede ${m.BILHETES} bilhetes antes do Pacto, e tem ${a.ano.bilhetes.length}.</p>${formDoBilhete(campo("bilhete", "Escrever um bilhete", { linhas: 3, max: 240 }))}${recadoDeErro()}${botao("bilhete", "Pôr na cadeira")}</div>` : "";
  if (!folhas.ultima) return tela(`${comQuem()}<main class="altar pacto"><div class="papel">${tituloDoPacto()}${folhas.texto}</div><div class="pe">${folhas.volta ? "" : pedeBilhete}${folhas.virar}<div class="extras">${letraMaior()}${verTabuleiro()}</div></div></main>`, { escura: true });
  return tela(`${comQuem()}<main class="altar pacto"><div class="papel">
      ${tituloDoPacto()}${folhas.texto}
      ${osDois ? "" : AINDA_SEM_SELO}${assinaturas({ data: osDois ? a.pacto.data : null, quem: a.voto.v.map((x, l) => Boolean(x) || a.pacto.sim[l]), tracos: tracosDe(a.t, true) })}</div>${osDois ? seloDoPacto(a.pacto.data) : ""}
    <div class="pe">
      ${a.t === 3 ? diaDeOrar(a.ano.vigilia) : ""}
      ${pedeBilhete}
      <p class="nota">Assinem em um papel de vocês, e cada um toca ${local() ? "na sua vez" : "no seu aparelho"}. A data entra quando os dois assinarem. Se um não está pronto, o Pacto espera.</p>
      ${sim ? espera() : app.tela.assinando !== undefined && !faltaBilhete && !faltaDia ? folhaDeAssinar("Você", local() ? "Fica com o Pacto, na Caderneta deste aparelho." : `Fica com o Pacto, neste aparelho e no ${dela()}. ${app.nuvem ? "Vai fechado: só os dois aparelhos abrem." : "O servidor não guarda."}`)
    : `${botao("altar", "Eu assinei", faltaBilhete || faltaDia ? "disabled" : "")}${faltaBilhete || faltaDia ? "" : botao("assinar-dedo", `Assinar ${comQue()}`, `data-v="${eu()}"`, "contorno")}`}
      ${folhas.volta}<div class="extras">${letraMaior()}${verTabuleiro()}</div></div></main>`, { escura: true });
}

// ------------------------------------------------- antes do primeiro cartão ---
const bastaUm = () => (local() ? "" : `<p class="nota cuidado">Basta um de vocês escrever. O que for guardado primeiro vale para os dois aparelhos.</p>`);
function preparo() {
  const a = A();
  const etapa = a.preparo[0];
  const moldura = (titulo, miolo, pe, desenho = "") => tela(`${comQuem()}<main class="meio">${desenho}<h1 tabindex="-1">${titulo}</h1>${miolo}<div class="pe">${recadoDeErro()}${pe}${local() ? "" : daLigacao()}</div></main>`);   // também aqui: um celular pode se perder antes do primeiro cartão
  if (etapa === "retorno") {
    const de = a.retorno[0];
    return moldura("Carta de retorno", `<p class="serif centro">${esc(C(de).titulo)}</p><p class="serif">${frase(paraQuem(C().retorno.find((r) => r.de === de)?.texto ?? "", eu()))}</p>`, botao("preparo", "Já conversamos"));
  }
  if (etapa === "muros") {
    return a.ano.muros.some((w) => w.de === eu())
      ? moldura("O seu muro", "", espere(`Agora ${ela()} escolhe o ${dela()}.`))
      : moldura("O seu muro", `<p class="serif">Qual destes você mais costuma levantar? Só o seu, nunca o ${dela()}.</p>${listaDeMuros("muro")}<p class="nota">Procurar pastor, profissional ou polícia nunca é muro.</p>`, "");
  }
  if (etapa === "sol") return moldura("O pôr do sol da casa", `<p class="serif">A que horas a casa de vocês se recolhe? Com muro em pé nessa hora, a noite vira Vigília: uma pausa com hora de volta.</p>${campo("sol", "O nosso pôr do sol", { tipo: "time", padrao: "22:00" })}`, botao("preparo", "Marcar esta hora"));
  if (etapa === "aviso") return moldura("Antes do primeiro cartão", `<p class="serif">${esc(C().aviso)}</p><p>Ladrão é pressão, não é fato. Se por trás de uma carta há traição, vício ou violência, é a porta de saída.</p>`, botao("preparo", "Entendemos"));
  if (etapa === "memorias") return moldura("O que já atravessamos", `<p class="serif">${TEXTO_MEMORIAS}</p>${bastaUm()}${camposDasMemorias([0, 1, 2, 3].map((i) => guardado(`memoria-${i}`)))}`, botao("preparo", "Guardar e começar"));
  return moldura("A Terceira Cadeira", `${bastaUm()}${formDaCadeira(guardado("cadeira"))}`, botao("preparo", "A cadeira está posta"), cadeiraPosta(0));
}

// ----------------------------------------------------------- o que aconteceu ---
function recado() {
  const a = A();
  const r = a.recado;
  if (r.mare) return mare(r.mare);
  if (r.virou) {
    const tres = a.ano.abertos.length >= 3;
    return tela(`${comQuem()}<main class="meio do-ladrao">${cartaDoLadrao(r.virou)}
      ${linhaDe(r) ? `<p class="nota centro">${esc(linhaDe(r))}</p>` : ""}${r.porta ? `<p class="serif centro">Vocês abriram a ${ORDINAL[r.porta - 1]} porta.</p>` : ""}
      <p class="nota centro">Cada um fala só de si: “esse é meu” ou “esse não é meu”.</p>
      <div class="pe">${botao("vi-recado", tres ? `${porExtenso(a.ano.abertos.length)} abertos: orar juntos` : "Seguir")}</div></main>`, { escura: true });
  }
  if (r.bilhete) {
    return tela(`${comQuem()}<main class="meio">${cadeiraPosta(a.ano.bilhetes.length)}<h1 tabindex="-1">Vira bilhete?</h1>
      ${r.porta ? `<p class="serif centro">Vocês abriram a ${ORDINAL[r.porta - 1]} porta.</p>` : ""}
      <p class="serif">Quem respondeu decide se a resposta vai para a cadeira: uma frase, com as suas palavras.</p>
      ${formDoBilhete(campo("bilhete", "O bilhete", { linhas: 4, max: 240 }))}${recadoDeErro()}
      <div class="pe">${botao("bilhete", "Pôr na cadeira")}${botao("vi-recado", "Fica só entre nós", "", "contorno")}</div></main>`);
  }
  if (r.tipo === "entregue") {
    return tela(`${comQuem()}<main class="meio"><h1 tabindex="-1">Maior do que o jogo</h1>
      <p class="serif">${lista(r.muros.map(nomeMuro))} ficou em pé por sete dias. Isso não se resolve com carta: levem a um pastor ou a um profissional, ainda esta semana. A jornada segue.</p>
      <div class="pe">${botao("vi-recado", "Vamos levar a alguém")}</div></main>`);
  }
  return tela(`${comQuem()}<main class="meio"><h1 tabindex="-1">Uma porta se abriu</h1>
    <div class="portas" role="img" aria-label="${r.porta} de 5 portas abertas">${D.porta({ quantas: r.porta, t: a.t })}</div>
    <p class="serif centro">Vocês abriram a ${ORDINAL[r.porta - 1]} porta.<em>${contagem(a.contados, j.META)}</em></p>
    ${linhaDe(r) ? `<p class="nota centro">${esc(linhaDe(r))}</p>` : ""}
    <div class="pe">${botao("vi-recado", "Seguir")}</div></main>`, { escura: true });
}

// -------------------------------------------------------------- perguntas ----
function pergunta() {
  const a = A();
  const q = a.pergunta;
  const L = eu();
  const moldura = (titulo, miolo, pe = "") => tela(`${comQuem()}<main class="meio"><h1 tabindex="-1">${titulo}</h1>${miolo}<div class="pe">${recadoDeErro()}${pe}<div class="extras">${verTabuleiro()}</div></div></main>`);
  if (q.tipo === "ferida") return q.r[L] !== null ? moldura("Um muro se levantou?", "", espere(`A sua resposta está guardada. Falta ${ela()}.`))
    : moldura("Um muro se levantou?", `<p class="serif">Ouvindo esta ferida, deu vontade de se defender? Responda só por você: qual muro apareceu?</p>${listaDeMuros("ferida")}`, botao("ferida", "Ouvi, e não levantei muro", 'data-v="nenhum"'));
  if (q.tipo === "muro-espelho") return q.de !== L ? moldura("O que essa resposta desperta?", "", espere(`${LADO[1 - L]} diz qual muro essa resposta costuma levantar.`))
    : moldura("O que essa resposta desperta?", `<p class="serif">Você errou o Espelho. Qual muro essa resposta costuma levantar em você?</p>${listaDeMuros("muro-espelho")}`, botao("muro-espelho", "Nenhum. Seguir", 'data-v="nenhum"', "contorno"));
  if (q.tipo === "pagar") {
    const f = FICHA[m.CUSTO[q.naipe]];
    return moldura(`${nomeNaipe(q.naipe)} custa ${f}`, `${maoDeFichas(a.ano.mao)}<div class="pagar n-${q.naipe}">${medalha(q.naipe)}<div><strong>${nomeNaipe(q.naipe)}</strong><p>Paguem a ficha de ${f} e ponham o lugar neste naipe. Ou guardem a ficha para sentar alguém à Mesa.</p></div></div>`,
      `${botao("pagar", `Pagar ${f} e pôr o lugar`, 'data-v="sim"')}${botao("a-mesa", "Usar na Mesa", "", "contorno")}${botao("pagar", "Guardar a ficha", 'data-v="nao"', "contorno")}`);
  }
  if (q.tipo === "oracao") {
    if (q.orou[L] === null) return moldura("A rodada da oração", `<p class="serif">${porExtenso(a.ano.abertos.length)} Ladrões abertos: a casa ficou sem porta. Orem juntos, do jeito de vocês: em voz alta, em silêncio, lendo um salmo, em casa ou por chamada.</p>`, `${botao("orar", "Oramos", 'data-v="sim"')}${botao("orar", "Passo", "", "contorno")}`);
    if (q.orou.includes(null)) return moldura("A rodada da oração", "", espere(`Agora ${ela()} toca também.`));
    if (q.id) {
      return q.dono === 2 || q.dono === L
        ? moldura(`${ladrao(q.id).nome} tem data para sair`, `<p class="serif">${esc(ladrao(q.id).fecha)}</p><h2>Quando fecha?</h2>${dataEHora()}`, botao("marcar-data", "Marcar a data"))
        : moldura(`${ladrao(q.id).nome} tem data para sair`, "", espere(`${LADO[1 - L]} assumiu e marca a data.`));
    }
    if (q.escolha[L]) return moldura("De quem é a porta?", "", espere(`Agora ${ela()} fala de si.`));
    const id = app.tela.ladrao;
    return moldura("De quem é a porta?", `${a.nota?.tipo === "oracao-diferentes" ? aNota() : ""}<p class="serif">Cada um fala só de si. Algum destes é seu?</p><ul class="muros">${a.ano.abertos.map((x) => `<li><button type="button" class="muro" data-a="ladrao-este" data-v="${x}" aria-pressed="${x === id}"><strong>${ladrao(x).nome}</strong><em>${esc(ladrao(x).abre)}</em></button></li>`).join("")}</ul>`,
      `${id ? `${botao("assumir", "Esse é meu", 'data-v="meu"')}${botao("assumir", "É dos dois", 'data-v="juntos"', "contorno")}` : ""}${botao("assumir", "Nenhum é meu", 'data-v="nenhum"', "contorno")}`);
  }
  if (q.tipo === "intercessao") return moldura("Intercessão", `<p class="serif">Ninguém sai do Altar com porta aberta sem data. O que ninguém assumiu é dos dois.</p>${formDeFechar(a.ano.abertos, { donos: [["eu", "Esse é meu"], ["dois", "É dos dois"]], titulo: "Qual fecha agora?" })}`, botao("marcar-data", "Fechar com esta data"));
  // convite
  const nomes = (i) => guardado(`lugar-${i}`);
  const fora = j.deFora(a);
  if (q.ficha && !q.sim[L]) return moldura("A Carta do Convite", `<p class="serif">${LADO[1 - L]} propôs <strong>${esc(nomes(q.ficha.lugar) || C(4).lugares[q.ficha.lugar].nome)}</strong>, em ${dataLonga(q.ficha.data)}, às ${hora(q.ficha.hora)}.</p>`, `${botao("aceitar-convite", "Combinado")}${botao("outro-convite", "Propor outro", "", "contorno")}`);
  if (q.ficha && !app.tela.outroConvite) return moldura("A Carta do Convite", "", espere(`Falta o sim ${dela()}.`));
  return moldura("A Carta do Convite", `<p class="serif">Alguém que não mora na casa, com nome, dia e hora. Os dois precisam concordar.</p>${fora.length ? formDoConvite(fora, { nomes }) : oAltarDaLugar()}`, fora.length ? botao("convidar", "Propor este convite") : "");
}

// ---------------------------------------------------- a regra de cada ano ----
function muros() {
  const a = A();
  const L = eu();
  const linhas = a.ano.muros.map((w, i) => {
    const x = C(2).muros.find((y) => y.id === w.id);
    const meu = w.de === L;
    const acao = meu ? (w.fiz ? `<p class="nota">Agora ${ela()} responde se você fez.</p>` : `${w.faltou ? `<p>${LADO[1 - L]} disse que ainda falta um pouco. Faça de novo, do jeito que você consegue, e o muro cai.</p>` : ""}${botao("muro-fiz", w.faltou ? "Fiz de novo" : "Fiz o gesto", `data-v="${i}"`)}`)
      : w.fiz ? `<div class="par">${botao("muro-fez", `${LADO[1 - L]} fez`, `data-v="${i}"`)}${w.faltou ? "" : botao("muro-falta", "Ainda falta", `data-v="${i}"`, "contorno")}</div>` : `<p class="nota">Quando ${ela()} fizer o gesto, você responde aqui.</p>`;
    return `<li><strong>${x.nome}</strong><span>${meu ? "O seu muro" : `O muro ${dela()}`}</span><p>${esc(x.ato)}</p>${acao}</li>`;
  }).join("");
  const v = a.ano.vigilia;
  return tela(`${comQuem()}<main class="meio"><h1 tabindex="-1">${v ? "Noite de Vigília" : "Muro em pé"}</h1>
    <p class="serif">${v ? "O sol se pôs com muro em pé. Não é castigo e não tira nada: é uma pausa com hora de volta." : `Muro cai com um gesto, nunca com explicação. O próximo cartão abre quando ele cair. O sol da casa de vocês se põe às ${hora(a.ano.sol)}.`}</p>
    ${v ? (v.volta ? `<p class="hora-grande">${quando(v.volta)}</p><p class="nota centro">É a hora da volta.</p>` : `<div class="papel-claro">${campo("volta", "A que horas vocês voltam?", { tipo: "time", padrao: "20:00" })}${recadoDeErro()}${botao("marcar-volta", "Marcar a volta")}</div>`) : ""}
    <ul class="atos">${linhas}</ul>
    ${!v?.volta && v ? `<p class="nota">Na pausa, quem quiser escreve por sete minutos: como alguém de fora, que quer o bem dos dois, contaria essa briga?</p>` : ""}
    <div class="pe">${a.ano.muros.every((w) => (w.de === L ? w.fiz : !w.fiz)) && local() ? botao("trocar-lado", `Passar o aparelho para ${ela()}`, `data-v="${1 - L}"`) : ""}<div class="extras">${verTabuleiro()}</div></div></main>`);
}
function mare(r) {
  return tela(`${comQuem()}<main class="meio">${daMare(r.seguram, r.recuo)}<h1 tabindex="-1">A Maré</h1>
    ${contaDaMare(r, { memorias: [0, 1, 2, 3].slice(0, r.memorias).map((i) => guardado(`memoria-${i}`) || "Uma memória de vocês"), ancoras: r.ancoras })}
    <div class="pe">${botao("vi-recado", "Seguir")}</div></main>`, { escura: true });
}
function aMesa() {
  const a = A();
  const daqui = { mao: a.ano.mao, nomes: (i) => guardado(`lugar-${i}`) };
  return tela(`${comQuem()}<main class="meio">${mesaPosta(a.ano.mesa, daqui)}<h1 tabindex="-1">A Mesa</h1>
    <p class="serif centro">A cada três cartões, uma ficha de cada. O que sobra some.</p>
    <p class="centro">Toque na ficha de um lugar para pôr. Com três, o lugar está sentado e ganha nome de gente.</p>${maoDeFichas(a.ano.mao)}${lugaresDaMesa(a.ano.mesa, daqui)}
    <div class="pe">${botao("a-jornada", "Voltar")}</div></main>`);
}
function doAno() {
  const a = A();
  const titulo = { 2: "O Sol e os Muros", 3: "O Ladrão", 5: "A Maré", 6: "A Terceira Cadeira" }[a.t];
  const miolo = a.t === 2 ? `<p class="serif">O sol da casa se põe às ${hora(a.ano.sol ?? "22:00")}. ${resumo(a)}.</p>${campo("sol", "Mudar o pôr do sol", { tipo: "time", padrao: a.ano.sol ?? "22:00" })}${botao("mudar-sol", "Guardar a hora", "", "contorno")}`
    : a.t === 3 ? (a.ano.abertos.length ? a.ano.abertos.map((id) => `<div class="papel-claro"><h2>${ladrao(id).nome}</h2><p>${esc(ladrao(id).fecha)}</p><p class="nota">Um cartão de ${nomeNaipe(m.LADROES[id])} cumprido também o expulsa.</p></div>`).join("") : `<p class="serif centro">Nenhum Ladrão aberto. A casa está fechada.</p>`)
      : a.t === 5 ? `<p class="serif">Cada memória e cada cartão de Âncora cumprido seguram uma casa. Responder o cartão de Tempestade segura mais uma. Ao todo, até seis.</p><ul class="fios registro">${[0, 1, 2, 3].slice(0, a.ano.memorias).map((i) => `<li>${esc(guardado(`memoria-${i}`) || "Uma memória de vocês")}</li>`).join("")}</ul><p>Cartões de Âncora cumpridos: ${a.ano.ancoras}.</p>`
        : `<p class="serif centro">A cadeira é de ${esc(guardado("cadeira") || "quem Deus mandar")}.</p>${bilhetes(a, "contorno")}`;
  const fechada = a.t === 3 && !a.ano.abertos.length;
  const desenho = fechada ? noAlto(D.ladrao({ fechado: true })) : a.t === 5 ? daMare(Math.min(6, a.ano.memorias + a.ano.ancoras), 0) : a.t === 6 ? cadeiraPosta(a.ano.bilhetes.length) : "";
  return tela(`${comQuem()}<main class="meio">${desenho}<h1 tabindex="-1">${titulo}</h1>${miolo}<div class="pe">${botao("a-jornada", "Voltar")}</div></main>`, { escura: fechada || a.t === 5 });
}
const fotoDoBilhete = (b) => { const k = `bilhete-${b.n}:6`; return !app.textos[k] && app.fotos[k] ? k : ""; };
const semTexto = (a) => a.ano.bilhetes.filter((b) => !guardado(`bilhete-${b.n}`) && !fotoDoBilhete(b));
const listaDeBilhetes = (a) => { const l = a.ano.bilhetes.map((b) => (fotoDoBilhete(b) ? fotoDe(fotoDoBilhete(b)) : esc(guardado(`bilhete-${b.n}`)))).filter(Boolean); const faltam = semTexto(a).length;
  return `<ul class="fios registro">${l.map((x) => `<li>${x}</li>`).join("")}</ul>${faltam ? `<p class="nota">${faltam === 1 ? "Um bilhete está" : `${porExtenso(faltam)} bilhetes estão`} no aparelho ${dela()}.</p>` : ""}`; };
// os meus que o outro ainda não tem: sem isso ele não consegue reler
const porMostrar = (a) => (local() ? [] : a.ano.bilhetes.filter((b) => b.de === eu() && (guardado(`bilhete-${b.n}`) || fotoDoBilhete(b)) && !app.textos[`mostrei/bilhete-${b.n}:6`]));
const bilhetes = (a) => `${bilhetesParaReler(a.ano.bilhetes.map((b) => ({ ...b, foto: fotoDoBilhete(b), texto: guardado(`bilhete-${b.n}`) || `Este bilhete está no aparelho ${b.de === eu() ? "antigo, de quem escreveu" : dela()}.` })))}
  ${porMostrar(a).length ? botao("mostrar-bilhetes", `Mostrar os meus para ${ela()}`, "", "contorno") : !local() && a.ano.bilhetes.some((b) => b.de === eu()) ? `<p class="nota" role="status">Os seus já foram para o aparelho ${dela()}.</p>` : ""}`;
const novoBilhete = () => tela(`${comQuem()}<main class="meio">${cadeiraPosta(A().ano.bilhetes.length)}<h1 tabindex="-1">Um bilhete</h1><p class="serif">Uma frase para quem vai sentar na cadeira.</p>${formDoBilhete(campo("bilhete", "O bilhete", { linhas: 4, max: 240 }))}${recadoDeErro()}
  <div class="pe">${botao("bilhete", "Pôr na cadeira")}${botao("a-jornada", "Voltar", "", "contorno")}</div></main>`);

const qualLacre = () => (app.tela.jardim ? "jardim" : "envelope");
// ---------------------------------------------------------- passou de ano ----
function passou() {
  const a = A();
  const d = C();
  const L = eu();
  if (a.t === 6 && !a.ano.entregue && a.ano.releu.includes(false)) {
    const faltam = semTexto(a);
    const dosOutros = faltam.some((b) => b.de !== L);
    const pe = a.ano.releu[L] ? espere(`Agora ${ela()} relê.`)
      : `${faltam.length ? `<p class="nota centro">${dosOutros ? `Falta ler ${faltam.length === 1 ? "um bilhete" : `${faltam.length} bilhetes`} do aparelho ${dela()}. Peça para ${ela()} tocar em “Mostrar os meus”.` : "Um bilhete seu ficou no aparelho antigo. Escreva de novo ou tire da cadeira."}</p>` : ""}${botao("releu", "Pode ir", faltam.length ? "disabled" : "")}`;
    return tela(`${comQuem()}<main class="meio"><h1 tabindex="-1">Releiam tudo</h1><p class="serif">Quem receber a folha vai ler o que está aqui. Qualquer um tira o bilhete que quiser, sem explicar. Nada do jogo vai para outra pessoa sem o sim de quem disse.</p>${bilhetes(a)}<div class="pe">${recadoDeErro()}${pe}</div></main>`);
  }
  if (a.t === 6 && !a.ano.entregue) return tela(`${comQuem()}<main class="meio"><h1 tabindex="-1">O último ato</h1><p class="serif">${textoDaEntrega}</p>${botao("folha", "Ver a folha para imprimir", "", "contorno")}<div class="pe">${botao("entregue", "Entregamos")}</div></main>`, { escura: true });
  const ultima = a.t === 6;
  const porEncher = m.canteirosQueFaltam(a.t, a.fichas);
  return tela(`${textoQueChegou()}<main class="da-casa">${casaCheia({ titulo: ultima ? "A casa está pronta" : "A casa cresceu", nova: a.t, legenda: `A casa ganhou ${d.parte}`,
    texto: `O Pacto está assinado e a quinta porta se abriu.<em>A casa ganhou ${d.parte}.${ultima ? ` Ela fica para ${esc(guardado("cadeira") || "quem Deus mandar")}.` : ""}</em>`,
    botoes: `<p class="nota centro">${a.contados > j.META ? contagem(a.contados, j.META) : `${a.contados} cartões cumpridos.`} ${ultima ? "Os cartões continuam abertos para refazer." : "Esta temporada não fecha: os cartões que sobraram continuam abertos, na página dela."}</p>${ultima ? botao("casa", "Ver a nossa casa") : porEncher.length ? `<p class="centro">A ${nomeDaTemporada(a.t + 1)} abre quando ${osCheios(a.t)}. Falta encher ${lista(porEncher.map((n) => `${nomeNaipe(n)} (${a.fichas[n]} de ${m.ABRE_ENVELOPE[a.t]})`))}.</p>${botao("ver-tabuleiro", "Encher o que falta")}` : botao("seguinte", `Abrir a ${nomeDaTemporada(a.t + 1)}`)}<div class="extras">${link("envelope", `Ver ${nomeDoEnvelope()}`)}${a.t > 1 ? link("jardim", "Ver o Jardim") : ""}${link("ver-tabuleiro", "Ver o tabuleiro")}${ultima ? outroDesenho() : ""}</div>` })}</main>`, { cabeca: "" });
}
// Contou o cartão? Antes do próximo, cada um escreve a sua linha na Caderneta, no próprio celular.
const devoLinha = () => app.textos[`devolinha/${eu()}/${A().t}`] ?? "";
function minhaLinha() {
  const { t } = A();
  const id = devoLinha();
  const n = j.naipeDe(id);
  const espelho = n === "ESPELHO";
  const pergunta = espelho ? paraQuem(carta("ESPELHO", id, t).texto, eu()) : perguntaDa(t, id, 2, eu());
  const ouviu = espelho || tipoDoCartao(pergunta) === "ouvir";
  return tela(`${comQuem()}
    <main class="meio">
      <h1 tabindex="-1">A sua linha</h1>
      <p class="serif">O cartão contou, e a Caderneta é de vocês: escreva, com as suas palavras, ${ouviu ? `o que você ouviu ${dela()}` : "o que vocês viveram agora"}.</p>
      ${linhaEmBranco({ t, id: n, pergunta, rotulo: ouviu ? "O que eu ouvi" : "O que vivemos agora" })}
      ${recadoDeErro()}
      <div class="pe">${botao("guardar-linha", "Escrever na Caderneta")}${botao("guardar-linha", "Fica só entre nós", 'data-v="nossa"', "contorno")}
        <p class="nota centro">${local() ? "Os dois leem na Caderneta deste aparelho." : `${LADO[1 - eu()]} também lê, no aparelho ${dela()}.`} Dá para apagar.</p></div>
    </main>`);
}

const emPausa = () => tela(`${quemEsta()}${textoQueChegou()}<main class="meio"><h1 tabindex="-1">Jornada em pausa</h1><p class="serif centro">Tudo está guardado. Não há prazo.</p>
  <div class="pe">${J().podeRetomar ? botao("retomar", "Retomar") : `<p class="nota centro">Quem pausou retoma quando quiser.</p>`}${botao("casa", "A nossa casa", "", "contorno")}</div>
  <section class="depois">${app.tela.parar || app.tela.novo ? "" : recadoDeErro()}${daLigacao()}</section></main>`);
const regra = () => tela(`<main class="meio">${regraDoAno(A().t, "jornada")}</main>`);

// Qual tela a jornada pede agora. A chave diz quando a tela mudou de verdade.
export function telaDaJornada() {
  if (!J()) return ["ligar", ligar];
  const a = A();
  const s = app.tela;
  const t = a.t;
  if (J().pausa) return ["pausa", emPausa];
  if (!jaViuARegra(t, "jornada")) return [`regra/${t}`, regra];
  if (devoLinha() && !s.ver) return [`linha/${t}/${devoLinha()}/${eu()}`, minhaLinha];
  if (s.ver === "tabuleiro") return [`tabuleiro/${t}`, oTabuleiro];
  if (s.ver === "passou" && a.passou) return [`passou/${t}/${a.ano.entregue ?? ""}`, passou];
  if (s.ver === "mesa" && a.t === 4) return ["mesa", aMesa];
  if (s.ver === "ano") return ["ano", a.t === 4 ? aMesa : a.t === 2 && a.ano.muros.length ? muros : doAno];
  if (s.ver === "bilhete") return [`bilhete/${eu()}`, novoBilhete];
  if (a.preparo.length) return [`preparo/${a.preparo[0]}/${a.retorno.length}/${eu()}`, preparo];
  if (a.recado) return [`recado/${a.recado.id}/${eu()}`, recado];
  if (a.pergunta) return [`pergunta/${a.pergunta.tipo}/${a.pergunta.id ?? ""}/${eu()}`, pergunta];
  if (a.aberto) return [`cartao/${t}/${a.aberto}/${a.cartoes[a.aberto].f}/${eu()}`, cartao];
  if (t === 2 && a.ano.muros.length) return [`muros/${a.ano.muros.length}/${eu()}`, muros];
  // passou de ano: a casa crescendo é a primeira coisa que se vê; quem refez um cartão volta ao tabuleiro
  if (a.passou && t === J().t && !a.nota) return [`passou/${t}/${a.ano.entregue ?? ""}`, passou];
  return [`tabuleiro/${t}`, oTabuleiro];
}
export const jornada = () => telaDaJornada()[1]();
// A tela mudou, às vezes por um toque do outro celular. O que era só dela sai, e palavra digitada não some: em dois celulares
// vai para a Caderneta, só para quem escreveu. Em um celular só, o que ninguém mandou guardar não se guarda: o outro leria.
export function mudouDeTela(nova) {
  const deixei = app.chaveDaJornada;
  const { ver, erro: e, aviso, novo, parar: p, entra, campos: digitado } = app.tela;
  app.tela = { ver, erro: e, aviso, novo, parar: p, entra };
  for (const [k, campos] of Object.entries(app.rascunhos)) {
    if (k === nova || !k.startsWith("jornada/")) continue;
    if (!local() && /^jornada\/(cartao|preparo|recado|pergunta|linha|bilhete|muros)\/.*\/?[01]$/.test(k) && Number(k.at(-1)) !== eu()) { largarRascunho(k); continue; }   // rascunho de outro lado nunca vira texto meu
    const etapa = k.match(/^jornada\/preparo\/(memorias|cadeira)\//)?.[1];
    if (etapa) {
      const t = etapa === "memorias" ? 5 : 6;
      if (ligacao.pedindo || J().anos[t]?.preparo.includes(etapa)) continue;
      app.tela.aviso = guardarSobra(t, campos) || app.tela.aviso;
      largarRascunho(k);
      continue;
    }
    const x = k.match(/^jornada\/cartao\/(\d)\/([A-Z]+-\d\d)\/(\d)\/([01])$/);
    if (!x) continue;
    const [, t, id, f, l] = x;
    const a = J().anos[t];
    if (a?.aberto === id && a.cartoes[id].f === Number(f)) continue;   // a fase ainda é essa, mesmo em pausa: o rascunho espera
    const c = chaveDe(Number(l), `carta/${t}/${id}/${f}`);
    const { escrito, ...resto } = campos;
    if (escrito?.trim() && escrito.trim() !== app.textos[c]) {
      if (!local()) ligacao.escrever(c, escrito);
      app.tela.aviso = local() ? "O que se digitou no cartão anterior ficou sem guardar e não foi para a Caderneta." : "O que você estava escrevendo foi para a Caderneta, só para você.";
    }
    if (!ligacao.pedindo) app.tela.aviso = guardarSobra(Number(t), resto) || app.tela.aviso;
    largarRascunho(k);
  }
  // a linha da Caderneta e o bilhete esperam: a tela deles volta. O resto é resposta que o outro deu antes.
  app.tela.aviso = solDoOutro(deixei, digitado) || app.tela.aviso;
  // Pausar não é responder: na pausa tudo espera, e na volta só sai o que não tem mais tela.
  if (J().pausa) return;
  const semTela = deixei !== "jornada/pausa" ? [deixei] : Object.keys(app.rascunhos).filter((k) => /^jornada\/(recado|pergunta)\//.test(k) && !k.startsWith(`jornada/recado/${A().recado?.id}/`) && !k.startsWith(`jornada/pergunta/${A().pergunta?.tipo}/${A().pergunta?.id ?? ""}/`));
  if (app.doOutro || deixei === "jornada/pausa") for (const k of semTela) if (k !== nova && app.rascunhos[k] && !/^jornada\/(linha|bilhete|cartao)\//.test(k)) { app.tela.aviso = guardarSobra(A().t, app.rascunhos[k]); largarRascunho(k); }
}
// A hora do pôr do sol que eu digitei perdeu para a do outro: a tela conta as duas, em vez de trocar uma pela outra calada.
const solDoOutro = (chave, campos) => { const { sol } = A().ano; return /^jornada\/preparo\/sol\//.test(chave ?? "") && campos?.sol && sol && campos.sol !== sol ? `${LADO[1 - eu()]} marcou o pôr do sol primeiro, às ${hora(sol)}. Você tinha posto ${hora(campos.sol)}. Conversem: dá para mudar em “${C().regra}”, no tabuleiro.` : ""; };
// Digitei, e o outro respondeu antes: o que eu tinha escrito fica na minha Caderneta, só para mim, e o aviso conta isso.
function guardarSobra(t, campos) {
  const x = Object.values(campos ?? {}).map((y) => y.trim()).filter(Boolean).join("; ").slice(0, j.MAIOR_TEXTO);
  if (!x || local()) return "";
  let n = 0;
  while (app.textos[`sobra/${t}/${n}`] && n < 99) n += 1;
  guardarTexto(`sobra/${t}/${n}`, x);
  return `${LADO[1 - eu()]} respondeu primeiro. O que você digitou ficou na sua Caderneta, só para você: “${x}”.`;
}

// ------------------------------------------------------------------ toques ---
// Manda o pedido e fica na tela que a jornada pedir em seguida.
async function pede(p, { fala = "", fica = false } = {}) {
  calar();
  const { chave } = app;
  const frase = await ligacao.pedir({ t: A().t, ...p });
  if (frase) {
    // o outro foi mais rápido e a tela já é outra: o que eu digitei fica na minha Caderneta. Se ele só pausou, o rascunho espera.
    const mudou = J() && !J().pausa && telaDaJornada()[0] !== chave.replace(/^jornada\//, "");
    const meu = mudou && !/^jornada\/cartao\//.test(chave) ? guardarSobra(A().t, app.rascunhos[chave]) || solDoOutro(chave, app.tela.campos) : "";
    if (meu) { largarRascunho(chave); app.tela.aviso = meu; } else app.tela.erro = frase;
    anunciar(meu || frase);
    return false;
  }
  if (!fica) { largarRascunho(chave); app.tela = {}; } else app.tela.erro = "";
  if (fala) anunciar(fala);
  return true;
}
const chaveDoAbrigo = (id) => `abrigo-${Number(id.slice(-2))}`;
// Texto feito a dois: fica nos dois aparelhos. Primeiro o pedido vale, depois o texto vai.
const dois = (chave, texto, t = A().t) => ligacao.escrever(`${chave}:${t}`, texto, { mostrar: true });
const FALTA_DATA = "Escolham o dia e a hora.";
const formData = () => ({ data: lido("data"), hora: lido("hora") });

export const ACOES_JORNADA = {
  ligar() { ir("ligar"); },
  "ligar-um"() {
    const aparte = ligacao.comecarLocal(app.revisao ? ano() : 1);
    abrirJornada();
    if (aparte) app.tela.aviso = "O que era só seu, da jornada nos dois aparelhos, ficou guardado à parte neste aparelho. Ninguém vê, e volta quando ele se ligar de novo ao outro.";
  },
  "ligar-dois"() { ir("ligar", { tela: { passo: "lado" } }); },
  "ligar-codigo"() { ir("ligar", { tela: { passo: "codigo" } }); },
  async criar(v) { const e = await ligacao.criarCodigo(Number(v), app.revisao ? ano() : 1); if (e) erro(e); },
  async entrar() { const e = await ligacao.entrarComCodigo(lido("codigo").toUpperCase().replace(/[^A-Z]/g, "")); if (e) erro(e); else abrirJornada(); },
  async desistir() { const e = await ligacao.sairDaJornada(); if (e) erro(e); else app.tela = {}; },
  jornada: () => abrirJornada(),
  "a-jornada"() { app.tela = {}; },
  "a-passou"() { app.tela = { ver: "passou" }; },
  "a-de-agora"() { app.vendo = 0; app.tela = {}; },
  "ver-temporada"() { abrirJornada(ano()); app.tela = { ver: "tabuleiro" }; },
  "ver-tabuleiro"() { app.tela = { ver: "tabuleiro" }; },
  "do-ano"() { app.tela = { ver: "ano" }; },
  "a-mesa"() { app.tela = { ver: "mesa" }; },
  "novo-bilhete"() { app.tela = { ver: "bilhete" }; },
  "trocar-lado"(v) { ligacao.trocarLado(Number(v)); app.tela = app.tela.ver ? { ver: app.tela.ver } : {}; anunciar(`Agora com ${LADO[eu()].toLowerCase()}.`); },
  pausar() { return pede({ a: "pausar" }); },
  retomar() { return pede({ a: "retomar" }); },
  "celular-novo"() { app.tela.novo = true; },
  "celular-novo-nao"() { app.tela.novo = false; app.tela.erro = ""; },
  async "codigo-novo"(v) { const { codigo, erro: e } = await ligacao.trocarAparelho(Number(v)); if (codigo) { app.tela.novo = codigo; app.tela.erro = ""; } else erro(e); },
  parar() { app.tela.parar = true; },
  "parar-nao"() { app.tela.parar = false; },
  async "parar-sim"() {
    const umSo = local();
    const e = await ligacao.sairDaJornada();
    if (e) return erro(e);
    if (umSo) { for (const k of Object.keys(app.textos)) if (!DA_MESA.test(k)) guardarTexto(k, ""); for (const k of Object.keys(app.fotos)) if (!/^so[01]\//.test(k)) guardarFoto(k, ""); } else recolherRascunhos();
    for (const k of Object.keys(app.rascunhos)) largarRascunho(k);
    app.modo = "mesa";
    entrarEm("casa", []);
  },
  async adiantar(v) { await ligacao.adiantar(Number(v)); app.tela = {}; },

  abrir: () => pede({ a: "abrir" }),
  "abrir-altar": () => pede({ a: "abrir-altar" }),
  reabrir: (id) => pede({ a: "reabrir", id }),
  refazer: (v) => pede({ a: "refazer", naipe: v }),
  fez: () => pede({ a: "fez" }, { fica: true }),
  falta: () => pede({ a: "falta" }, { fica: true }),
  "de-novo": () => pede({ a: "de-novo" }, { fica: true }),
  segredo: (v) => pede({ a: "segredo", fizemos: v === "sim" }),
  "guardar-linha"(v) {
    const nossa = v === "nossa";
    if (!nossa && !lido("linha").trim()) return erro(FALTA_LINHA);
    const { t } = A();
    const k = `linha/${t}/${devoLinha()}`;
    const texto = nossa ? SO_NOSSA : lido("linha").replace(/\s+/g, " ").trim().slice(0, 160);
    // em um celular só, a linha dela mora ao lado da dele; em dois, a minha vai também para o outro
    if (local()) guardarTexto(chaveDe(eu(), k), texto); else ligacao.escrever(k, texto, { mostrar: !nossa });
    guardarTexto(`devolinha/${eu()}/${t}`, "");
    largarRascunho();
    app.tela = {};
    anunciar("Está na Caderneta.");
    if (local() && app.textos[`devolinha/${1 - eu()}/${t}`]) { ligacao.trocarLado(1 - eu()); anunciar(`Está na Caderneta. Agora com ${LADO[eu()].toLowerCase()}.`); }
  },
  "quero-passar"() { app.tela.confirmaPasso = true; },
  "passo-nao"() { app.tela.confirmaPasso = false; },
  passo: () => pede({ a: "passo" }),
  escrever() { app.tela.escrever = true; },
  "escrever-nao"() { largarRascunho(app.chave, "escrito"); app.tela.escrever = false; delete app.tela.campos; },   // não quis guardar: não fica em lugar nenhum
  "guardar-escrito"() { ligacao.escrever(chaveDoCartao(), lido("escrito", app.textos[chaveDoCartao()])); largarRascunho(app.chave, "escrito"); app.tela.escrever = false; delete app.tela.campos; anunciar("Guardado neste aparelho."); },
  async mostrar() { const k = chaveDoCartao(); await ligacao.escrever(k, app.textos[k], { mostrar: true }); anunciar(comoFoi(k)); },
  "espelho-ouviu": () => pede({ a: "espelho", ouviu: true }),
  "espelho-certo": () => doEspelho({ certo: true }),
  "espelho-errou"() { app.tela.errou = true; },
  "espelho-naipe": (v) => doEspelho({ naipe: v }),
  altar: () => pede({ a: "altar", data: hoje() }, { fica: true }),
  "assinar-dedo"(v) { app.tela.assinando = Number(v); app.tela.traco = ""; app.tela.levarA = ".assinar"; },
  async "assinar-pronto"() {
    const { traco } = app.tela;
    if (!traco) return;
    const [k, t] = [chaveDe(eu(), `assina:${A().t}`), A().t];
    if (!(await pede({ a: "altar", data: hoje() }, { fica: true }))) return;
    if (local()) guardarTexto(k, traco); else ligacao.escrever(`assina:${t}`, traco, { mostrar: true });
    delete app.tela.assinando;
    app.tela.traco = "";
  },
  "vi-recado": () => pede({ a: "vi-recado", id: A().recado?.id }),

  async preparo() {
    const etapa = A().preparo[0];
    if (etapa === "memorias") {
      const l = [0, 1, 2, 3].map((i) => lido(`memoria-${i}`, guardado(`memoria-${i}`)).trim()).filter(Boolean);
      if (await pede({ a: "preparo", etapa, quantas: l.length })) for (let i = 0; i < 4; i += 1) await dois(`memoria-${i}`, l[i] ?? "", 5);
      return;
    }
    if (etapa === "cadeira") { const x = lido("cadeira", guardado("cadeira")).trim(); if (await pede({ a: "preparo", etapa, comNome: Boolean(x) })) await dois("cadeira", x, 6); return; }
    return pede({ a: "preparo", etapa, hora: etapa === "sol" ? lido("sol", "22:00") : undefined });
  },
  muro: (v) => pede({ a: "preparo", etapa: "muros", muro: v }),
  ferida: (v) => pede({ a: "ferida", muro: v }),
  "muro-espelho": (v) => pede({ a: "muro-espelho", muro: v }),
  "muro-fiz": (v) => pede({ a: "muro-fiz", i: Number(v) }),
  "muro-fez": (v) => pede({ a: "muro-fez", i: Number(v), fez: true }),
  "muro-falta": (v) => pede({ a: "muro-fez", i: Number(v), fez: false }),
  "mudar-sol": () => pede({ a: "sol", hora: lido("sol") }, { fala: "Hora guardada." }),
  "marcar-volta"() { const h = lido("volta", "20:00"); return h ? pede({ a: "vigilia-volta", volta: proximaVez(h) }) : erro("Escolham a hora da volta."); },

  orar: (v) => pede({ a: "orar", oramos: v === "sim" }),
  "ladrao-este"(v) { app.tela.ladrao = v; app.tela.erro = ""; },
  dono(v) { app.tela.dono = v; app.tela.erro = ""; },
  assumir: (v) => pede({ a: "assumir", como: v, id: app.tela.ladrao }),
  async "marcar-data"() {
    if (!m.dataValida(lido("data"), lido("hora"))) return erro(FALTA_DATA);
    const q = A().pergunta;
    if (q.tipo === "oracao") return pede({ a: "marcar-data", ...formData() });
    const abertos = A().ano.abertos;
    const id = abertos.includes(app.tela.ladrao) ? app.tela.ladrao : abertos.length === 1 ? abertos[0] : null;
    if (!id) return erro("Escolham um Ladrão.");
    if (!app.tela.dono) return erro("Digam de quem ele é.");
    // o próximo começa com o mesmo dia e a mesma hora: é só trocar o que mudar
    const campos = formData();
    if (await pede({ a: "marcar-data", id, meu: app.tela.dono === "eu", ...campos }) && A().pergunta?.tipo === "intercessao") app.tela.campos = campos;
  },
  dia(v) { app.tela.dia = Number(v); },
  "vigilia-semana"() { return app.tela.dia === undefined || !lido("hora-vigilia") ? erro("Escolham o dia da semana e a hora.") : pede({ a: "vigilia-semana", dia: app.tela.dia, hora: lido("hora-vigilia") }); },

  pagar: (v) => pede({ a: "pagar", sim: v === "sim" }),
  por(v) { const [i, ficha] = v.split("-"); Object.assign(app.tela, { sentar: Number(i), sentarDeDedo: false }); return pede({ a: "por-na-mesa", lugar: Number(i), ficha, mesmoAssim: true }, { fica: true }); },
  async nomear(v) { const x = lido(`lugar-${v}`, guardado(`lugar-${v}`)).trim(); if (await pede({ a: "nomeado", lugar: Number(v), tem: Boolean(x) }, { fala: "Nome escrito.", fica: true })) { largarRascunho(app.chave, `lugar-${v}`); await dois(`lugar-${v}`, x, 4); } },
  "dar-lugar": (v) => pede({ a: "dar-lugar", lugar: Number(v) }),
  convidado(v) { app.tela.lugar = Number(v); },
  async convidar() {
    const lugar = Number(app.tela.lugar ?? j.deFora(A())[0]);
    const nome = lido(`nome-${lugar}`, guardado(`lugar-${lugar}`)).trim();
    if (!nome) return erro("Escrevam o nome do convidado.");
    if (!m.dataValida(lido("data"), lido("hora"))) return erro(FALTA_DATA);
    if (await pede({ a: "convite", lugar, ...formData() })) await dois(`lugar-${lugar}`, nome, 4);
  },
  "aceitar-convite": () => pede({ a: "convite", aceito: true }),
  "outro-convite"() { app.tela.outroConvite = true; },

  async bilhete() {
    const x = lido("bilhete").trim();
    const comFoto = Boolean(app.fotos[RASCUNHO]);
    if (!x && !comFoto) return erro(A().recado?.bilhete && app.tela.ver !== "bilhete" ? "Escrevam o bilhete, ou deixem só entre vocês." : "Escrevam o bilhete antes de pôr na cadeira.");
    const recadoAberto = A().recado?.bilhete && A().recado.id;
    if (!(await pede({ a: "bilhete" }))) return;
    const k = `bilhete-${A().ano.bilhetes.filter((b) => b.de === eu()).at(-1).n}:6`;
    if (comFoto) assentarFoto(k); else guardarTexto(k, x);
    if (recadoAberto) await pede({ a: "vi-recado", id: recadoAberto });
    anunciar("Bilhete na cadeira.");
  },
  "tirar-bilhete": (v) => { app.tela.apagando = null; return pede({ a: "tirar-bilhete", n: Number(v) }, { fica: true }); },
  async "mostrar-bilhetes"() { for (const b of porMostrar(A())) await ligacao.mostrarAoOutro(`bilhete-${b.n}:6`); anunciar(`Os seus bilhetes foram para o aparelho ${dela()}.`); },
  releu: () => pede({ a: "releu" }),
  entregue: () => pede({ a: "entregue" }),
  async seguinte() { if (await pede({ a: "temporada-seguinte" })) { app.vendo = 0; mudarAno(J().t); } },

  "envelope-adiar": () => pede({ a: "envelope-adiar", qual: qualLacre() }, { fica: true }),
  "env-fizemos": () => pede({ a: "envelope-voto", qual: qualLacre(), carta: app.tela.i + 1, fizemos: true }, { fica: true }),
  "env-hoje-nao": () => pede({ a: "envelope-voto", qual: qualLacre(), carta: app.tela.i + 1, fizemos: false }, { fica: true }),
};
const DA_MESA = /^(mesa\/|so[01]\/|dono$|visto\/regra\/\d\/mesa|lembrete$|andou$|lembrou$|vida$|desenho\/)/;   // o que não é da jornada fica
const chaveDoCartao = () => chaveDe(eu(), `carta/${A().t}/${A().aberto}/${A().cartoes[A().aberto].f}`);
async function doEspelho(p) {
  const x = lido("abrigo").trim();
  const k = chaveDoAbrigo(A().aberto);
  if (await pede({ a: "espelho", ...p }) && x) await dois(k, x, 5);
}
export function abrirJornada(t = 0) {
  if (!J()) return ir("ligar");
  app.modo = "jornada";
  app.vendo = J().anos[t] && t !== J().t ? t : 0;
  mudarAno(app.vendo || J().t);
  entrarEm("jornada");
}
