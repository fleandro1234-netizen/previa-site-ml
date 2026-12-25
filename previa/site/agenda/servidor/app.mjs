// Roteador da API: trata(Request, ambiente) devolve Response. Só API padrão da web (PLANO, D2).
// ambiente: { DEV, armazem, agora?(), ROBO_CHAVE, CIFRA_CHAVE, ORIGEM, RP_ID, VERIFICACAO_SEGREDO,
//             VERIFICACAO_CHAVE, COPIAS?, fetch? }
import { instanteDeMs } from "../nucleo/indice.mjs";
import { comCabecalhos } from "./seguranca/cabecalhos.mjs";
import { exigeSessao } from "./seguranca/sessao.mjs";
import { Falha, json } from "./rotas/comum.mjs";
import * as publico from "./rotas/publico.mjs";
import * as sessao from "./rotas/sessao.mjs";
import * as painel from "./rotas/painel.mjs";
import { diaria } from "./rotas/tarefas.mjs";

const ABERTAS = {
  "GET /api/publico/config": publico.config,
  "GET /api/publico/horarios": publico.horarios,
  "POST /api/publico/pedidos": publico.pedir,
  "GET /api/publico/pedido": publico.ver,
  "POST /api/publico/pedido/escolher": publico.escolher,
  "POST /api/publico/pedido/cancelar": publico.cancelar,
  "POST /api/publico/pedido/remarcar": publico.remarcar,
  "POST /api/publico/pedido/desistir": publico.desistir,
  "POST /api/publico/privacidade": publico.privacidade,
  "GET /api/sessao": sessao.estado,
  "POST /api/sessao/passkey/opcoes": sessao.opcoesDeEntrada,
  "POST /api/sessao/passkey/verificar": sessao.verificarEntrada,
  "POST /api/sessao/recuperacao": sessao.recuperacao,
  "POST /api/sessao/sair": sessao.sair,
  "POST /api/sessao/sair-de-todos": sessao.sairDeTodos,
  "POST /api/sessao/primeiro-acesso/opcoes": sessao.primeiroAcessoOpcoes,
  "POST /api/sessao/primeiro-acesso/verificar": sessao.primeiroAcessoVerificar,
  "GET /dev/entrar": sessao.entrarDev,
  "POST /api/tarefas/diaria": diaria,
};

const PAINEL = {
  "GET /api/painel/resumo": painel.resumo,
  "GET /api/painel/pedidos": painel.listar,
  "POST /api/painel/pedidos": painel.marcar,
  "GET /api/painel/agenda": painel.agenda,
  "GET /api/painel/ajustes": painel.verAjustes,
  "PUT /api/painel/ajustes": painel.gravarAjustes,
  "GET /api/painel/bloqueios": painel.verBloqueios,
  "POST /api/painel/bloqueios": painel.fechar,
  "GET /api/painel/aberturas": painel.verAberturas,
  "POST /api/painel/aberturas": painel.abrir,
  "GET /api/painel/convites": painel.verConvites,
  "POST /api/painel/convites": painel.convidar,
  "GET /api/painel/pessoas": painel.pessoas,
  "GET /api/painel/calendario": painel.verCalendario,
  "POST /api/painel/calendario/renovar": painel.renovarCalendario,
  "GET /api/painel/registro": painel.registro,
  "GET /api/painel/privacidade": painel.verPrivacidade,
};

const ID = "([A-Za-z0-9-]{1,64})";
const PAINEL_COM_ID = [
  ["GET", new RegExp(`^/api/painel/pedidos/${ID}$`), painel.verPedido],
  ["POST", new RegExp(`^/api/painel/pedidos/${ID}/(confirmar|recusar|propor|cancelar|realizado|faltou|desfazer)$`), painel.agir],
  ["DELETE", new RegExp(`^/api/painel/bloqueios/${ID}$`), painel.reabrir],
  ["DELETE", new RegExp(`^/api/painel/aberturas/${ID}$`), painel.fecharAbertura],
  ["DELETE", new RegExp(`^/api/painel/pessoas/${ID}$`), painel.apagarPessoa],
  ["GET", new RegExp(`^/api/painel/pessoas/${ID}/copia$`), painel.copiaDaPessoa],
  ["POST", new RegExp(`^/api/painel/privacidade/${ID}/responder$`), painel.responderPrivacidade],
];
const CALENDARIO = /^\/cal\/([A-Za-z0-9_-]{43})\.ics$/;

// Navegador manda Origin em toda escrita: de outro site, não entra.
function conferirOrigem(request, ambiente) {
  const origem = request.headers.get("Origin");
  if (request.method === "GET" || !origem || !ambiente.ORIGEM) return;
  if (origem !== new URL(ambiente.ORIGEM).origin) throw new Falha(403, "origem_invalida");
}

async function roteia(contexto) {
  const { request, ambiente, url } = contexto;
  const caminho = url.pathname;
  const chave = `${request.method} ${caminho}`;
  conferirOrigem(request, ambiente);
  if (Object.hasOwn(ABERTAS, chave)) return ABERTAS[chave](contexto);
  const cal = request.method === "GET" && CALENDARIO.exec(caminho);
  if (cal) return painel.calendarioICS(contexto, cal[1]);

  if (caminho.startsWith("/api/painel/")) {
    const atual = await exigeSessao(contexto);
    if (request.method !== "GET" && request.headers.get("X-Requisicao") !== "painel") {
      throw new Falha(403, "origem_invalida");
    }
    let resposta = null;
    if (Object.hasOwn(PAINEL, chave)) resposta = await PAINEL[chave](contexto);
    for (const [metodo, padrao, rota] of resposta ? [] : PAINEL_COM_ID) {
      const achado = request.method === metodo && padrao.exec(caminho);
      if (achado) { resposta = await rota(contexto, achado[1], achado[2]); break; }
    }
    if (!resposta) throw new Falha(404, "nao_encontrado");
    resposta.headers.append("Set-Cookie", atual.cookie);
    return resposta;
  }
  throw new Falha(404, "nao_encontrado");
}

export async function trata(request, ambiente) {
  try {
    const agora = ambiente.agora ? ambiente.agora() : instanteDeMs(Date.now());
    return comCabecalhos(await roteia({ request, ambiente, agora, url: new URL(request.url) }));
  } catch (erro) {
    if (erro instanceof Falha) {
      return comCabecalhos(json(erro.status, { erro: erro.codigo, ...(erro.campos ? { campos: erro.campos } : {}) }));
    }
    // Sem a mensagem: ela pode trazer valor de dado.
    console.error(`erro interno: ${erro.name} ${erro.codigo ?? ""}`);
    return comCabecalhos(json(500, { erro: "erro_interno" }));
  }
}
