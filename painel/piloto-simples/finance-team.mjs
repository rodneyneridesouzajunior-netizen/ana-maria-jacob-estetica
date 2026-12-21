// Financeiro por profissional: de quem é cada cobrança e despesa, quem pegou o
// dinheiro e o acerto entre as profissionais que dividem o mesmo espaço.
// Somente leitura: nenhum lançamento é alterado por este módulo.
import {DEFAULT_PROFESSIONAL_ID,clinicConfig} from './clinic-domain.mjs';
import {financeReport,financePeriod} from './finance-domain.mjs';
import {teamProfessionals,teamLabels} from './team-identity.mjs';

/** Despesa da clínica inteira (aluguel, luz…), dividida entre as profissionais. */
export const CLINIC_SHARE='clinica';
export const CLINIC_SHARE_LABEL='Clínica (dividida)';

const index=rows=>new Map((rows||[]).map(row=>[row.id,row]));
/** Índices reutilizáveis para não percorrer as listas a cada linha da tela. */
export function financeTeamIndex(s){
  return {visits:index(s.visits),appointments:index(s.appointments),bills:index(s.bills),payments:index(s.payments),expenses:index(s.expenses),expensePayments:index(s.expensePayments)};
}
/** Dona da cobrança: a escolhida no lançamento; senão quem fez o atendimento; registros antigos ficam com a profissional principal. */
export function billProfessionalId(s,bill,idx=financeTeamIndex(s)){
  if(!bill)return DEFAULT_PROFESSIONAL_ID;
  if(bill.professionalId)return bill.professionalId;
  const visit=bill.visitId?idx.visits.get(bill.visitId):null;
  if(visit?.professionalId)return visit.professionalId;
  const appointment=visit?.appointmentId?idx.appointments.get(visit.appointmentId):null;
  return appointment?.professionalId||DEFAULT_PROFESSIONAL_ID;
}
/** Quem ficou com o dinheiro. Sem registro, vale a dona da cobrança. */
export function paymentReceiverId(s,payment,idx=financeTeamIndex(s)){
  return payment?.receivedBy||billProfessionalId(s,idx.bills.get(payment?.billId),idx);
}
/** Dona da despesa; sem profissional, é despesa da clínica. */
export function expenseOwnerId(expense){return expense?.professionalId||CLINIC_SHARE;}
/** Quem pagou a despesa. Sem registro, vale a dona da despesa (ou a clínica). */
export function expensePayerId(s,payment,idx=financeTeamIndex(s)){
  return payment?.paidBy||expenseOwnerId(idx.expenses.get(payment?.expenseId));
}
/** Nome para mostrar na frente do lançamento. */
export function ownerLabel(s,id,labels=teamLabels(s)){
  if(id===CLINIC_SHARE)return CLINIC_SHARE_LABEL;
  return labels.get(id)||clinicConfig(s).professionals.find(p=>p.id===id)?.name||'Profissional indisponível';
}
/** Opções do filtro: cada profissional e, por último, as despesas da clínica. */
export function financeScopes(s){
  const labels=teamLabels(s);
  return [...teamProfessionals(s).map(p=>({id:p.id,label:labels.get(p.id)||p.name,name:p.name,active:p.active!==false})),{id:CLINIC_SHARE,label:CLINIC_SHARE_LABEL,name:CLINIC_SHARE_LABEL,active:true}];
}
/**
 * Mesma estrutura do estado, só com os lançamentos de uma profissional (ou da
 * clínica). Os recebimentos acompanham a dona da cobrança, não quem digitou.
 */
export function scopedFinance(s,scopeId){
  if(!scopeId)return s;
  const idx=financeTeamIndex(s);
  const bills=(s.bills||[]).filter(b=>billProfessionalId(s,b,idx)===scopeId),billIds=new Set(bills.map(b=>b.id));
  const payments=(s.payments||[]).filter(p=>billIds.has(p.billId)),paymentIds=new Set(payments.map(p=>p.id));
  const expenses=(s.expenses||[]).filter(e=>expenseOwnerId(e)===scopeId),expenseIds=new Set(expenses.map(e=>e.id));
  const expensePayments=(s.expensePayments||[]).filter(p=>expenseIds.has(p.expenseId));
  return {...s,bills,payments,
    paymentReversals:(s.paymentReversals||[]).filter(r=>paymentIds.has(r.paymentId)),
    installments:(s.installments||[]).filter(i=>billIds.has(i.billId)),
    installmentHistory:(s.installmentHistory||[]).filter(i=>billIds.has(i.billId)),
    expenses,expensePayments,
    expensePaymentReversals:(s.expensePaymentReversals||[]).filter(r=>expenseIds.has(r.expenseId))};
}
const add=(map,key,value)=>map.set(key,(map.get(key)||0)+value);
const pairKey=(from,to)=>from+'\u0000'+to;
/**
 * Resumo do período por profissional e o acerto entre elas.
 * - `rows`: o que é de cada uma (cobrado, recebido, a receber, despesas pagas).
 * - `transfers`: quem precisa repassar quanto para quem — dinheiro que uma
 *   recebeu de atendimento da outra, e despesa de uma paga pela outra.
 * - `sharedPaid`: despesas da clínica pagas por cada uma. A divisão é combinada
 *   entre as profissionais; o aplicativo só mostra os valores.
 * Recebimentos e pagamentos estornados não entram no acerto.
 */
export function teamFinanceReport(s,options){
  const range=financePeriod(options),idx=financeTeamIndex(s),labels=teamLabels(s),scopes=financeScopes(s);
  const inRange=date=>typeof date==='string'&&date>=range.start&&date<=range.end,label=id=>ownerLabel(s,id,labels);
  const rows=scopes.map(scope=>{const r=financeReport(scopedFinance(s,scope.id),options);return {id:scope.id,label:scope.label,name:scope.name,active:scope.active,billed:r.billed,received:r.received,outstanding:r.outstanding,expensesPaid:r.paid,expenseOutstanding:r.expenseOutstanding,cash:r.cash};});
  const inHand=new Map(),owed=new Map(),sharedPaid=new Map();
  for(const p of s.payments||[]){
    if(p.reversedAt||!inRange(p.date))continue;
    const owner=billProfessionalId(s,idx.bills.get(p.billId),idx),receiver=paymentReceiverId(s,p,idx);
    add(inHand,receiver,p.amount);
    if(receiver!==owner)add(owed,pairKey(receiver,owner),p.amount);
  }
  for(const p of s.expensePayments||[]){
    if(p.reversedAt||!inRange(p.date))continue;
    const owner=expenseOwnerId(idx.expenses.get(p.expenseId)),payer=expensePayerId(s,p,idx);
    if(owner===CLINIC_SHARE){if(payer!==CLINIC_SHARE)add(sharedPaid,payer,p.amount);continue;}
    if(payer!==owner&&payer!==CLINIC_SHARE)add(owed,pairKey(owner,payer),p.amount);
  }
  // Compensa as duas direções: sobra um único repasse por dupla.
  const transfers=[],seen=new Set();
  for(const [key,amount]of owed){
    const [from,to]=key.split('\u0000');if(seen.has(key))continue;
    const back=owed.get(pairKey(to,from))||0;seen.add(key);seen.add(pairKey(to,from));
    const net=amount-back;if(!net)continue;
    transfers.push(net>0?{from,to,fromLabel:label(from),toLabel:label(to),amount:net}:{from:to,to:from,fromLabel:label(to),toLabel:label(from),amount:-net});
  }
  transfers.sort((a,b)=>a.fromLabel.localeCompare(b.fromLabel,'pt-BR')||a.toLabel.localeCompare(b.toLabel,'pt-BR'));
  for(const row of rows)row.inHand=inHand.get(row.id)||0;
  return {...range,rows,transfers,
    sharedPaid:[...sharedPaid].map(([id,amount])=>({id,label:label(id),amount})).sort((a,b)=>a.label.localeCompare(b.label,'pt-BR')),
    sharedPaidTotal:[...sharedPaid.values()].reduce((n,v)=>n+v,0)};
}
/** Colunas extras do CSV: de quem é o lançamento e quem recebeu ou pagou. */
export function teamCSVColumns(s){
  const idx=financeTeamIndex(s),people=new Map(clinicConfig(s).professionals.map(p=>[p.id,p.name]));
  const name=id=>id===CLINIC_SHARE?CLINIC_SHARE_LABEL:people.get(id)||'';
  return {headers:['Profissional','Recebido ou pago por'],cells(kind,record){
    if(!record)return ['',''];
    if(kind==='bill')return [name(billProfessionalId(s,record,idx)),''];
    if(kind==='payment')return [name(billProfessionalId(s,idx.bills.get(record.billId),idx)),name(paymentReceiverId(s,record,idx))];
    if(kind==='expense')return [name(expenseOwnerId(record)),''];
    if(kind==='expensePayment')return [name(expenseOwnerId(idx.expenses.get(record.expenseId))),record.paidBy?name(record.paidBy):''];
    return ['',''];
  }};
}
