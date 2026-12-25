// Chave de acesso (WebAuthn). A biblioteca é carregada só aqui e só na hora de usar (PLANO, seção 8).
import { somaMin } from "../../nucleo/indice.mjs";
import { base64url, deBase64url, sha256 } from "./chaves.mjs";
import { Falha } from "../rotas/comum.mjs";

const VALIDADE_DESAFIO_MIN = 5;
const USUARIO = new TextEncoder().encode("profissional");

async function biblioteca() {
  try {
    return await Promise.reject(new Error("sem biblioteca na demonstração"));
  } catch {
    throw new Falha(503, "passkey_indisponivel");
  }
}

function config(ambiente) {
  if (!ambiente.RP_ID || !ambiente.ORIGEM) throw new Error("configuracao: RP_ID e ORIGEM");
  return { rpID: ambiente.RP_ID, origem: ambiente.ORIGEM };
}

async function guardaDesafio({ ambiente, agora }, desafio, tipo, licenca = null) {
  await ambiente.armazem.criarDesafio(await sha256(desafio), {
    tipo, licenca, expira_em: somaMin(agora, VALIDADE_DESAFIO_MIN),
  });
}

// Tira o desafio de dentro da resposta do navegador e o APAGA antes de conferir a assinatura: uso único.
// Chave sincronizada (iPhone, Android) manda contador 0, então é só isto que barra a repetição.
async function gastaDesafio({ ambiente, agora }, resposta, tipo) {
  let desafio;
  try {
    desafio = JSON.parse(new TextDecoder().decode(deBase64url(resposta.response.clientDataJSON))).challenge;
  } catch {
    throw new Falha(401, "passkey_invalida");
  }
  const dados = typeof desafio === "string"
    ? await ambiente.armazem.consumirDesafio(await sha256(desafio), agora) : null;
  if (!dados || dados.tipo !== tipo) throw new Falha(401, "passkey_invalida");
  return { desafio, licenca: dados.licenca };
}

export async function opcoesDeEntrada(contexto) {
  const { rpID } = config(contexto.ambiente);
  const lib = await biblioteca();
  const opcoes = await lib.generateAuthenticationOptions({ rpID, userVerification: "required" });
  await guardaDesafio(contexto, opcoes.challenge, "entrada");
  return opcoes;
}

export async function confereEntrada(contexto, resposta) {
  const { rpID, origem } = config(contexto.ambiente);
  const { armazem } = contexto.ambiente;
  const lib = await biblioteca();
  const { desafio } = await gastaDesafio(contexto, resposta, "entrada");
  const credencial = typeof resposta.id === "string" ? await armazem.credencialPorId(resposta.id) : null;
  if (!credencial) throw new Falha(401, "passkey_invalida");
  let r;
  try {
    r = await lib.verifyAuthenticationResponse({
      response: resposta,
      expectedChallenge: desafio,
      expectedOrigin: origem,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: credencial.id,
        publicKey: deBase64url(credencial.chave_publica),
        counter: Number(credencial.contador),
        transports: credencial.transportes,
      },
    });
  } catch {
    throw new Falha(401, "passkey_invalida");
  }
  if (!r.verified) throw new Falha(401, "passkey_invalida");
  await armazem.atualizarContador(credencial.id, r.authenticationInfo.newCounter);
}

export async function opcoesDeRegistro(contexto, licenca) {
  const { rpID } = config(contexto.ambiente);
  const lib = await biblioteca();
  const existentes = await contexto.ambiente.armazem.listarCredenciais();
  const opcoes = await lib.generateRegistrationOptions({
    rpName: "Minha agenda",
    rpID,
    userName: "profissional",
    userID: USUARIO,
    attestationType: "none",
    excludeCredentials: existentes.map((c) => ({ id: c.id, transports: c.transportes })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  await guardaDesafio(contexto, opcoes.challenge, "registro", licenca);
  return opcoes;
}

export async function registra(contexto, resposta, licenca) {
  const { rpID, origem } = config(contexto.ambiente);
  const { armazem } = contexto.ambiente;
  const lib = await biblioteca();
  const gasto = await gastaDesafio(contexto, resposta, "registro");
  if (gasto.licenca !== licenca) throw new Falha(401, "passkey_invalida");
  let r;
  try {
    r = await lib.verifyRegistrationResponse({
      response: resposta,
      expectedChallenge: gasto.desafio,
      expectedOrigin: origem,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch {
    throw new Falha(401, "passkey_invalida");
  }
  if (!r.verified) throw new Falha(401, "passkey_invalida");
  // A licença só é gasta quando o registro deu certo, e só uma vez.
  if (!(await armazem.consumirLicenca(licenca, contexto.agora))) throw new Falha(401, "licenca_invalida");
  const { credential } = r.registrationInfo;
  await armazem.criarCredencial({
    id: credential.id,
    chave_publica: base64url(credential.publicKey),
    contador: credential.counter,
    transportes: resposta.response.transports ?? [],
  });
}
