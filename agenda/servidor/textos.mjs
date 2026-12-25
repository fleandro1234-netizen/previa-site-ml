import { TEXTOS_ANTERIORES } from "./textos-anteriores.mjs";

export const VERSAO_TEXTO = "2026-12-v2";
export const VERSAO_ROTULO = "Versão de prévia";

export const IDENTIDADE = Object.freeze({
  nome: "Mauricio Leandro",
  marca: "Maurício Leandro",
  titulo: "Psicólogo",
  crp: "06/191531",
});
const CONTATO = "WhatsApp (11) 99963-6690";

export function textosDe({ nome, crp }) {
  const quem = `${nome}, psicólogo, CRP ${crp}`;
  return Object.freeze({
    AVISO_CURTO:
      `Seus dados servem só para marcar o horário. Quem cuida deles é ${quem}. Pedido não confirmado é apagado em até 30 dias. Usamos empresas de tecnologia que podem processar dados fora do Brasil. Você pode pedir para ver, corrigir ou apagar quando quiser.`,
    CONSENTIMENTO_PRIVACIDADE:
      `Tenho 18 anos ou mais. Autorizo ${nome}, psicólogo, a usar meus dados, inclusive o fato de eu procurar atendimento psicológico, para responder ao pedido e marcar o horário. Sei que posso retirar essa autorização quando quiser.`,
    CONSENTIMENTO_TRANSFERENCIA:
      "Autorizo que esses dados sejam processados por serviços de tecnologia fora do Brasil (Cloudflare e Supabase), para o site e a agenda funcionarem.",
    CONSENTIMENTO_CONJUGE:
      "A pessoa que informei sabe deste pedido e concorda que o primeiro nome dela apareça aqui.",
    AVISO_COMPLETO: [
    ["Quem cuida dos seus dados", `${quem}. Ele mesmo é o encarregado pela proteção de dados. Contato: ${CONTATO}.`],
    ["O que pedimos", "Seu nome, seu WhatsApp, o horário desejado e, se quiser, o primeiro nome do seu cônjuge. Não pedimos o motivo da procura. Por ser um pedido de atendimento psicológico, essas informações são consideradas dados de saúde, com cuidado redobrado."],
    ["Para que usamos", "Para responder ao pedido, organizar a agenda, avisar sobre o horário e cumprir os deveres da profissão. Não vendemos, não usamos para propaganda e não repassamos para outros fins. Só as empresas listadas abaixo processam os dados para o sistema funcionar."],
    ["Com que base", "Com o seu consentimento, para receber o pedido. Depois, para cuidar da saúde em atendimento feito por profissional, para cumprir obrigações legais e, se preciso, para defender direitos."],
    ["Quem nos ajuda", "Cloudflare (site e proteção contra robôs) e Supabase (banco de dados, em São Paulo). Parte do processamento pode acontecer nos Estados Unidos e em outros países onde essas empresas têm servidores, para o site funcionar, pelo tempo em que os dados forem guardados. Essas empresas seguem seus contratos e aplicam medidas de segurança. A proteção contra robôs analisa dados técnicos, como o endereço de internet e o navegador, e a Cloudflare também os usa para melhorar essa proteção. Os avisos chegam por WhatsApp, serviço da Meta com regras próprias."],
    ["Por quanto tempo", "Pedido não confirmado: até 30 dias. Recusado ou cancelado: até 7 dias. Contato de quem foi atendido: 12 meses após o último horário. Registro profissional: no mínimo 5 anos. Cópias de segurança: 30 dias."],
    ["Como protegemos", "Acesso restrito ao profissional e a quem faz a manutenção técnica do sistema, conexão segura, cópias cifradas e registro do que é feito no sistema. Se algo acontecer com seus dados e houver risco, avisaremos você e a Agência Nacional de Proteção de Dados (ANPD)."],
    ["Seus direitos", "Você pode confirmar se temos seus dados, ver, receber cópia, corrigir, pedir a exclusão ou o bloqueio do que for excessivo, pedir a portabilidade, saber com quem foram compartilhados e retirar o consentimento. Não custa nada. Alguns registros precisam ser guardados por lei, e nesse caso explicaremos. Fale pelo contato acima. Se não ficar satisfeito, você pode procurar a ANPD."],
    ["Sigilo", "O que for dito no atendimento segue o sigilo profissional."],
    ["Cookies", "O site não usa cookies de propaganda. A área restrita usa apenas o necessário para o login."],
    ["Idade", "O pedido pelo site é só para maiores de 18 anos."],
    ],
  });
}

export const {
  AVISO_CURTO, CONSENTIMENTO_PRIVACIDADE, CONSENTIMENTO_TRANSFERENCIA, CONSENTIMENTO_CONJUGE, AVISO_COMPLETO,
} = textosDe(IDENTIDADE);

export const VERSOES = Object.freeze({ ...TEXTOS_ANTERIORES, [VERSAO_TEXTO]: textosDe(IDENTIDADE) });

export function textosParaTela() {
  const t = VERSOES[VERSAO_TEXTO];
  return {
    versao: VERSAO_TEXTO,
    versao_rotulo: VERSAO_ROTULO,
    aviso_curto: t.AVISO_CURTO,
    consentimento_privacidade: t.CONSENTIMENTO_PRIVACIDADE,
    consentimento_transferencia: t.CONSENTIMENTO_TRANSFERENCIA,
    consentimento_conjuge: t.CONSENTIMENTO_CONJUGE,
    aviso_completo: t.AVISO_COMPLETO,
  };
}
