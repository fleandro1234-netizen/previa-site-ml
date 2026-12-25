// Mesma regra da seção 4.6 do plano (nucleo/validacao.mjs). O servidor confere de novo.
const limpa = (texto) => String(texto ?? "").normalize("NFC").replace(/\s+/g, " ").trim();

export function normalizaWhatsApp(texto) {
  const t = String(texto ?? "").trim();
  if (!/^\+?[\d ()-]+$/.test(t)) return null;
  let digitos = t.replace(/\D/g, "");
  if (t.startsWith("+") || digitos.length > 11) {
    if (!digitos.startsWith("55")) return null;
    digitos = digitos.slice(2);
  }
  return /^(1[1-9]|[2-9]\d)(9\d{8}|[2-5]\d{7})$/.test(digitos) ? `+55${digitos}` : null;
}

export function mostraWhatsApp(e164) {
  const d = e164.slice(3);
  return `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}`;
}

export const MENSAGENS = {
  nome: {
    obrigatorio: "Escreva o seu nome.",
    curto: "Escreva o nome com pelo menos 2 letras.",
    longo: "O nome passou de 80 letras. Abrevie um sobrenome.",
    caracter_invalido: "Use só letras no nome. Apague números e símbolos.",
  },
  whatsapp: { telefone_invalido: "Escreva o DDD e o número, por exemplo 11\u00a091234-5678." },
  conjuge: { so_primeiro_nome: "Escreva só o primeiro nome, sem sobrenome. Ou deixe em branco." },
};

export function confere({ nome, whatsapp, conjuge }) {
  const erros = {};
  const n = limpa(nome);
  if (!n) erros.nome = "obrigatorio";
  else if (!/^[\p{L} '’-]+$/u.test(n) || !/\p{L}/u.test(n)) erros.nome = "caracter_invalido";
  else if ([...n].length < 2) erros.nome = "curto";
  else if ([...n].length > 80) erros.nome = "longo";
  const telefone = normalizaWhatsApp(whatsapp);
  if (!telefone) erros.whatsapp = "telefone_invalido";
  const c = limpa(conjuge);
  if (c && !/^\p{L}{2,40}$/u.test(c)) erros.conjuge = "so_primeiro_nome";
  return { erros, dados: { nome: n, whatsapp: telefone, conjuge: c || null } };
}
