export const FRASES = {
  so_demonstracao: "Isto é uma demonstração: este pedido não chegou a ninguém e nenhum horário foi marcado.",
  resposta_demonstracao: "No site de verdade, a resposta viria pelo WhatsApp.",
  link_demonstracao: "Nesta demonstração, o link só abre no mesmo navegador em que o pedido foi feito.",
  horario_indisponivel: "Esse horário acabou de ser ocupado. Escolha outro.",
  muitas_tentativas: "Foram muitas tentativas em pouco tempo. Espere alguns minutos e tente de novo.",
  sem_conexao: "Sem conexão com a internet. Confira o sinal e tente de novo. O que você escreveu continua aqui.",
  nao_encontrado: "Não achamos esse pedido. Confira o link.",
  fora_do_prazo: "O prazo para mudar por aqui já passou. Avise pelo WhatsApp, na mesma conversa em que o horário foi confirmado.",
  troca_pendente: "Já há uma troca pedida esperando resposta. Para pedir outra, desista dela antes.",
  so_por_convite: "Este convite não vale mais. Peça um link novo a quem enviou.",
  verificacao: "A verificação de segurança não passou. Marque de novo e envie.",
  como_falar: "Para falar com o profissional, escreva pelo mesmo WhatsApp em que você recebeu o link.",
};
export const frase = (r) =>
  (r.status === 429 ? FRASES.muitas_tentativas : FRASES[r.erro]) || "Não deu certo agora. Tente de novo em alguns minutos.";

export function emAteDias(horas) {
  const n = Math.max(1, Math.round(horas / 24));
  return `em até ${n} ${n === 1 ? "dia" : "dias"}`;
}
