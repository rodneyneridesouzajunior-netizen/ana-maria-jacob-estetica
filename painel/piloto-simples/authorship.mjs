// Carimbo automático de autoria: quando a conta que entrou está ligada a um
// perfil da equipe, os lançamentos NOVOS desta gravação recebem o nome dela.
// Nunca altera registros que já existiam nem cobranças de atendimento (essas
// seguem a profissional do próprio atendimento, conferida pelo servidor).
const known=rows=>new Set((rows||[]).map(row=>row.id));
/**
 * @param before estado antes da alteração
 * @param next   estado depois da alteração (modificado no lugar)
 * @param professional perfil de quem está usando o aplicativo, ou null
 */
export function stampAuthorship(before,next,professional){
  if(!professional?.id||!next)return next;
  const id=professional.id,name=String(professional.name||'').trim();
  const fresh=(key,fn)=>{const old=known(before?.[key]);for(const row of next[key]||[])if(row&&!old.has(row.id))fn(row);};
  // Cobrança avulsa ou de orçamento: fica com quem lançou, se ninguém foi escolhida.
  fresh('bills',bill=>{if(!bill.visitId&&!bill.professionalId)bill.professionalId=id;});
  // Quem registrou o recebimento ou o pagamento ficou com o dinheiro / pagou a conta.
  fresh('payments',payment=>{if(!payment.receivedBy)payment.receivedBy=id;});
  fresh('expensePayments',payment=>{if(!payment.paidBy)payment.paidBy=id;});
  // Histórico financeiro passa a mostrar o nome de quem fez, no lugar de "Operador local".
  if(name)fresh('financeHistory',entry=>{if(!entry.actor||entry.actor==='Operador local')entry.actor=name;});
  return next;
}
