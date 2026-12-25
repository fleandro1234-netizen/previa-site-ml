// Entrada do profissional (PLANO, seção 5.2): chave de acesso, código de recuperação, primeiro acesso.
import { iguais, sha256 } from "../seguranca/chaves.mjs";
import { ipDe, limita, zera } from "../seguranca/limite.mjs";
import * as passkey from "../seguranca/passkey.mjs";
import { abreSessao, fechaSessao, fechaTodasAsSessoes, hashCodigoRecuperacao, sessaoDe } from "../seguranca/sessao.mjs";
import { Falha, json, lerConsulta, lerCorpo, validacao } from "./comum.mjs";

const RESPOSTA = ["id", "rawId", "type", "response", "clientExtensionResults", "authenticatorAttachment"];

export async function estado(contexto) {
  lerConsulta(contexto.url);
  const sessao = await sessaoDe(contexto);
  const temPasskey = (await contexto.ambiente.armazem.listarCredenciais()).length > 0;
  return json(200, { autenticado: Boolean(sessao), tem_passkey: temPasskey },
    sessao ? { "Set-Cookie": sessao.cookie } : {});
}

async function entrada(contexto, permitidos) {
  lerConsulta(contexto.url);
  await limita(contexto, "entrada_ip", ipDe(contexto.request));
  return lerCorpo(contexto.request, permitidos);
}

export async function opcoesDeEntrada(contexto) {
  await entrada(contexto, []);
  return json(200, await passkey.opcoesDeEntrada(contexto));
}

export async function verificarEntrada(contexto) {
  const corpo = await entrada(contexto, RESPOSTA);
  await passkey.confereEntrada(contexto, corpo);
  return abreSessao(contexto);
}

export async function recuperacao(contexto) {
  const { request, ambiente, agora } = contexto;
  lerConsulta(contexto.url);
  const { codigo } = await lerCorpo(request, ["codigo"]);
  if (typeof codigo !== "string" || codigo.length > 40) throw validacao({ codigo: "obrigatorio" });
  const ip = ipDe(request);
  await limita(contexto, "recuperacao_ip", ip); // conta antes de conferir: tentativas juntas não passam do teto
  const hash = await hashCodigoRecuperacao(codigo);
  let achou = false;
  for (const guardado of await ambiente.armazem.codigosRecuperacao()) {
    if (await iguais(guardado, hash)) achou = true; // sem sair antes: o tempo não diz a posição
  }
  if (!achou || !(await ambiente.armazem.consumirCodigo(hash, agora))) throw new Falha(401, "codigo_invalido");
  await zera(contexto, "recuperacao_ip", ip);
  return abreSessao(contexto);
}

export async function sair(contexto) {
  lerConsulta(contexto.url);
  await lerCorpo(contexto.request, []);
  return fechaSessao(contexto);
}

export async function sairDeTodos(contexto) {
  const { request } = contexto;
  lerConsulta(contexto.url);
  if (request.headers.get("X-Requisicao") !== "painel") throw new Falha(403, "origem_invalida");
  await lerCorpo(request, []);
  return fechaTodasAsSessoes(contexto);
}

async function licencaDe({ ambiente, agora }, t) {
  const hash = await sha256(typeof t === "string" ? t : "");
  if (!(await ambiente.armazem.licencaValida(hash, agora))) throw new Falha(401, "licenca_invalida");
  return hash;
}

export async function primeiroAcessoOpcoes(contexto) {
  const { t } = await entrada(contexto, ["t"]);
  return json(200, await passkey.opcoesDeRegistro(contexto, await licencaDe(contexto, t)));
}

export async function primeiroAcessoVerificar(contexto) {
  const { t, ...resposta } = await entrada(contexto, [...RESPOSTA, "t"]);
  await passkey.registra(contexto, resposta, await licencaDe(contexto, t));
  return abreSessao(contexto);
}

// Só existe em desenvolvimento e na demonstração.
export async function entrarDev(contexto) {
  if (contexto.ambiente.DEV !== "1") throw new Falha(404, "nao_encontrado");
  return abreSessao(contexto);
}
