import {recycleDeleteButton} from './recycle-ui.mjs';
import {isConnected} from './runtime-store.mjs';
import {dateKey,cents,billBalance} from './domain.mjs';
import {ensureFinance,financeReport,FINANCE_PERIODS,createInstallments,installmentBalance,receivePayment,reversePayment,cancelBill,saveExpense,cancelExpense,payExpense,reverseExpensePayment,expenseBalance,reconcilePayment,getPaymentReceiptMeta,financialCSV} from './finance-domain.mjs';
import {escapeHTML as e,brl,input,select,featureDialog,downloadFile,readOnlyPreview} from './feature-ui.mjs';
import {parseMoney,splitInstallments} from './calc-helpers.mjs';
import {pixReceiptFieldHTML,bindPixReceiptField,savePixReceipt,openPixReceiptViewer} from './pix-receipts.mjs';
import {isTeam,teamProfessionals,currentProfessional,lockedDoctorId,activeClinicDoctorId,isSystemAdminAccount,setAdminClinicPreview} from './team-identity.mjs';
import {currentIdentity} from './current-account.mjs';
import {CLINIC_SHARE,CLINIC_SHARE_LABEL,financeTeamIndex,billProfessionalId,paymentReceiverId,expenseOwnerId,ownerLabel,financeScopes,scopedFinance,teamFinanceReport,teamCSVColumns} from './finance-team.mjs';
const reais=value=>{const amount=parseMoney(value);if(amount===null)throw Error('Informe o valor em reais, por exemplo 1.250,00.');return amount;};
const calcBox='<output class="calc-preview" data-calc aria-live="polite"></output>';
/** Prévia do parcelamento com a mesma regra que grava o plano (createInstallments em um estado descartável). */
export function installmentPreview(s,bill,{entryAmount,entryDueDate,count,firstDueDate}){
 const entry=parseMoney(entryAmount||'0');if(entry===null)throw Error('Confira o valor da entrada.');
 const plan=createInstallments({bills:[{...bill}],payments:s.payments.filter(p=>p.billId===bill.id),installments:[]},{billId:bill.id,count:Number(count),firstDueDate,entryAmount:entry,entryDueDate});
 const parts=plan.filter(p=>p.kind!=='entry'),groups=[];for(const p of parts){const last=groups.at(-1);if(last&&last.amount===p.amount)last.count++;else groups.push({amount:p.amount,count:1});}
 const dates=parts.map(p=>day(p.dueDate)),shown=dates.length>6?dates.slice(0,3).join(', ')+' … '+dates.at(-1):dates.join(', ');
 return `Total da cobrança <strong>${brl(bill.total)}</strong>${entry?` · entrada ${brl(entry)} em ${day(entryDueDate)} · restante ${brl(bill.total-entry)}`:''}<br><strong>${groups.map(g=>`${g.count}x de ${brl(g.amount)}`).join(' + ')}</strong> · vencimento${dates.length>1?'s':''}: ${shown}`;
}
/** Prévia do recebimento: quanto falta depois deste valor e o troco quando a paciente entrega dinheiro a mais. */
export function receiptPreview({balance,amount,method,handed,label='a cobrança'}){
 const value=parseMoney(amount);if(value===null||value<=0)return '<span class="calc-warning">Informe o valor recebido, por exemplo 300,00.</span>';
 if(value>balance)return `<span class="calc-warning">Acima do saldo: o máximo é ${brl(balance)}.</span>`;
 const lines=[value===balance?`Este valor <strong>quita ${label}</strong>.`:`Depois deste recebimento ficam faltando <strong>${brl(balance-value)}</strong>.`],given=method==='Dinheiro'?parseMoney(handed):null;
 if(given!==null)lines.push(given>=value?`Troco: <strong>${brl(given-value)}</strong>`:`<span class="calc-warning">O valor entregue é menor que o valor recebido (faltam ${brl(value-given)}).</span>`);
 return lines.join('<br>');
}

let selectedPeriod='month';
let showAllRecords=false;
let selectedScope='';
// Campos "de quem é" só aparecem quando mais de uma pessoa atende na clínica.
const teamOptions=s=>teamProfessionals(s).filter(p=>p.active!==false).map(p=>[p.id,p.name]);
/** Pergunta quem ficou com o dinheiro (recebimento) ou quem pagou (despesa). */
function teamSelect(s,label,name,preferred){
 if(!isTeam(s))return '';
 const locked=activeClinicDoctorId(s)||lockedDoctorId(s);
 if(locked)return `<input type="hidden" name="${e(name)}" value="${e(locked)}">`;
 const options=teamOptions(s),mine=currentProfessional(s)?.id,value=[mine,preferred].find(id=>id&&options.some(([option])=>option===id))||'';
 return select(label,name,value?options:[['','Não informar'],...options],value);
}
/** Pergunta de quem é a despesa: de uma profissional ou da clínica inteira. */
function expenseOwnerSelect(s,old){
 if(!isTeam(s))return '';
 const locked=activeClinicDoctorId(s)||lockedDoctorId(s);
 if(locked)return `<input type="hidden" name="professionalId" value="${e(locked)}">`;
 const options=teamOptions(s),mine=currentProfessional(s)?.id,current=old?(old.professionalId||''):(mine&&options.some(([id])=>id===mine)?mine:'');
 // Mantém visível uma dona antiga que hoje está inativa, para a correção não trocar sem querer.
 if(current&&!options.some(([id])=>id===current))options.push([current,ownerLabel(s,current)+' · inativa']);
 return select('De quem é esta despesa?','professionalId',[...options,['','Clínica — dividida entre as profissionais']],current)+'<p class="small-label">Despesas da clínica (aluguel, luz, internet) aparecem separadas no resumo, para vocês combinarem a divisão.</p>';
}
const chosen=(f,name)=>{const value=String(f.get(name)||'');return value?{[name]:value}:{};};
function teamSummaryHTML(s,options){
 const report=teamFinanceReport(s,options),people=report.rows.filter(row=>row.id!==CLINIC_SHARE),clinic=report.rows.find(row=>row.id===CLINIC_SHARE);
 const rows=people.map(row=>`<tr><td><strong>${e(row.name)}</strong>${row.active?'':'<small>inativa</small>'}</td><td>${brl(row.billed)}</td><td>${brl(row.received)}</td><td>${brl(row.inHand)}</td><td>${brl(row.outstanding)}</td><td>${brl(row.expensesPaid)}</td></tr>`).join('')+`<tr><td><strong>${e(CLINIC_SHARE_LABEL)}</strong><small>despesas em comum</small></td><td>—</td><td>—</td><td>—</td><td>—</td><td>${brl(clinic?.expensesPaid||0)}</td></tr>`;
 const transfers=report.transfers.length?`<ul class="finance-settlement">${report.transfers.map(t=>`<li><strong>${e(t.fromLabel)}</strong> repassa <strong>${brl(t.amount)}</strong> para <strong>${e(t.toLabel)}</strong></li>`).join('')}</ul>`:'<p>Nenhum repasse entre as profissionais neste período.</p>';
 const shared=report.sharedPaid.length?`<p>Despesas da clínica pagas no período: ${report.sharedPaid.map(x=>`${e(x.label)} ${brl(x.amount)}`).join(' · ')}. A divisão destas despesas é combinada entre vocês.</p>`:'';
 return `<section class="card feature-section finance-team" data-finance-team><div class="card-header"><div><h2>Resumo por profissional</h2><p>${e(day(report.start))} a ${e(day(report.end))} · cada cobrança fica com quem atendeu</p></div></div><div class="table-wrap"><table><thead><tr><th>Profissional</th><th>Cobrado no período</th><th>Recebido dos atendimentos dela</th><th>Dinheiro que entrou com ela</th><th>A receber · todas as datas</th><th>Despesas pagas</th></tr></thead><tbody>${rows}</tbody></table></div><div class="finance-settlement-box"><h3>Acerto entre as profissionais</h3>${transfers}${shared}<p class="small-label">O repasse aparece quando uma recebeu o dinheiro de um atendimento da outra, ou pagou uma despesa que é da outra. Recebimentos e pagamentos estornados não entram.</p></div></section>`;
}
const installmentLabel=(s,i)=>{if(i.kind==='entry')return 'Entrada';const shift=s.installments.some(p=>p.billId===i.billId&&p.kind==='entry')?1:0;return `${i.number-shift}/${i.count-shift}`;};
const day=d=>String(d||'').split('-').reverse().join('/');
const between=(date,r)=>date>=r.start&&date<=r.end;
const button=(action,id,label,disabled=false,attrs='')=>`<button class="subtle" data-fin="${action}" data-id="${e(id)}" ${disabled?'disabled':''} ${attrs}>${label}</button>`;
const empty=(span,text)=>`<tr><td colspan="${span}">${text}</td></tr>`;
const reasonInput=()=>input('Motivo','reason','','text','required minlength="5" maxlength="300"');
const fieldDate=(label='Data do evento')=>input(label,'date',dateKey(),'date','required');
const historyLabels={despesa:'Despesa criada',correcao_despesa:'Despesa corrigida',cancelamento_despesa:'Despesa cancelada',pagamento_despesa:'Pagamento registrado',estorno_pagamento_despesa:'Pagamento estornado'};

function expenseHistory(s,item){
 const payments=new Set(s.expensePayments.filter(p=>p.expenseId===item.id).map(p=>p.id));
 return s.financeHistory.filter(h=>h.entityId===item.id||h.expenseId===item.id||payments.has(h.entityId)).map(h=>`<div class="audit-row"><strong>${e(historyLabels[h.action]||h.action)}</strong><small>${e(day(h.date||h.at?.slice(0,10)))} · ${e(h.actor||(isConnected()?'Equipe da clínica':'Operador local'))}</small>${h.reason?`<p>${e(h.reason)}</p>`:''}${h.previous?`<p>Antes: ${e(h.previous.description)} · ${brl(h.previous.amount)} · ${e(day(h.previous.dueDate))}</p>`:''}${h.snapshot?.description?`<p>Depois: ${e(h.snapshot.description)} · ${brl(h.snapshot.amount)} · ${e(day(h.snapshot.dueDate))}</p>`:''}</div>`).join('')||'<p>Registro anterior ao histórico detalhado.</p>';
}

export function openQuickBillPixDialog({billId,installmentId,getState,mutate,rerender=async()=>{},notify=()=>{}}){
 const s=getState();ensureFinance(s);
 const bill=s.bills.find(x=>x.id===billId&&!x.cancelledAt);
 if(!bill)throw Error('Cobrança indisponível.');
 const billParts=(s.installments||[]).filter(x=>x.billId===bill.id);
 const explicitPart=installmentId?billParts.find(x=>x.id===installmentId):null;
 if(installmentId&&!explicitPart)throw Error('Parcela indisponível.');
 const openParts=!explicitPart&&billParts.length?billParts.filter(x=>installmentBalance(s,x)>0):[];
 if(!explicitPart&&billParts.length&&!openParts.length)throw Error('Todas as parcelas desta cobrança já foram quitadas.');
 const initialPart=explicitPart||openParts[0]||null;
 const operationId=crypto.randomUUID(),paymentId=crypto.randomUUID();
 const billPaid=bill.total-billBalance(bill,s.payments);
 const patientName=(s.patients||[]).find(p=>p.id===bill.patientId)?.name||'';
 const partInfo=part=>({
  balance:part?installmentBalance(s,part):billBalance(bill,s.payments),
  label:part?(part.kind==='entry'?'a entrada':'esta parcela'):'a cobrança',
 });
 let activePart=initialPart,{balance,label}=partInfo(activePart);
 if(balance<=0)throw Error('Esta cobrança ou parcela já está quitada.');
 const choosePartHtml=openParts.length>1?select('Parcela a receber','installmentId',openParts.map(p=>[p.id,`${p.kind==='entry'?'Entrada':'Parcela '+installmentLabel(s,p)} · venc. ${day(p.dueDate)} · saldo ${brl(installmentBalance(s,p))}`]),initialPart.id):'';
 const title=explicitPart?(explicitPart.kind==='entry'?'Receber entrada':'Receber parcela '+installmentLabel(s,explicitPart)):'Registrar recebimento';
 const dialog=featureDialog({
  title,
  html:`<p class="small-label">${e(patientName)} · ${e(bill.description||'Cobrança')}<br>Total da cobrança <strong>${brl(bill.total)}</strong> · já recebido ${brl(billPaid)} · saldo ${brl(bill.total-billPaid)}${explicitPart?`<br>${explicitPart.kind==='entry'?'Entrada':'Parcela '+installmentLabel(s,explicitPart)}: ${brl(explicitPart.amount)} · saldo ${brl(balance)}`:''}</p>`
   +choosePartHtml
   +input('Valor recebido (R$)','amount',(balance/100).toFixed(2).replace('.',','),'text','inputmode="decimal" required')
   +fieldDate('Data do recebimento')
   +select('Forma','method',[['Pix','Pix'],['Dinheiro','Dinheiro'],['Cartão','Cartão']])
   +teamSelect(s,'Quem recebeu o dinheiro?','receivedBy',billProfessionalId(s,bill))
   +`<div data-cash hidden>${input('Valor entregue pela paciente (R$), para calcular o troco','handed','','text','inputmode="decimal" autocomplete="off"')}</div>`
   +calcBox
   +pixReceiptFieldHTML()
   +input('Referência do comprovante ou extrato (opcional)','reference','','text','maxlength="160" placeholder="Preenchida ao anexar PDF do PIX ou informe manualmente"'),
  onSubmit:async f=>{
   const chosenPart=explicitPart||(billParts.length?billParts.find(x=>x.id===(f.get('installmentId')||initialPart?.id)):null);
   const amount=reais(f.get('amount'));
   const prepared=await pixField.getPrepared();
   const receiptMeta=prepared?await savePixReceipt({paymentId,prepared}):null;
   const typedRef=String(f.get('reference')||'').trim();
   const finalRef=typedRef||(prepared?prepared.suggestedReference:'');
   await mutate(state=>{
    receivePayment(state,{id:paymentId,operationId,billId:bill.id,installmentId:chosenPart?.id,amount,date:f.get('date'),method:f.get('method'),...chosen(f,'receivedBy')});
    if(finalRef||receiptMeta)reconcilePayment(state,{paymentId,reference:finalRef||'Comprovante anexado',...(receiptMeta?{receiptMeta}:{})});
   });
   await rerender();
   notify(receiptMeta?'Recebimento registrado e conferido com comprovante.':finalRef?'Recebimento registrado e conferido.':'Registro financeiro salvo.');
  }
 });
 const form=dialog.querySelector('form'),out=form.querySelector('[data-calc]'),partSelect=form.querySelector('[name="installmentId"]'),amountInput=form.querySelector('[name="amount"]');
 const pixField=bindPixReceiptField(form,{referenceInputName:'reference',expectedAmountGetter:()=>parseMoney(new FormData(form).get('amount'))});
 const update=(event)=>{
  if(event?.target===partSelect&&partSelect){
   activePart=openParts.find(x=>x.id===partSelect.value)||initialPart;
   ({balance,label}=partInfo(activePart));
   if(amountInput)amountInput.value=(balance/100).toFixed(2).replace('.',',');
  }
  const f=new FormData(form);
  form.querySelector('[data-cash]').hidden=f.get('method')!=='Dinheiro';
  out.innerHTML=receiptPreview({balance,amount:f.get('amount'),method:f.get('method'),handed:f.get('handed'),label});
 };
 form.addEventListener('input',update);form.addEventListener('change',update);update();
 return dialog;
}

export function renderFinancePage(full,{period=selectedPeriod,today=dateKey(),allRecords=showAllRecords,scope=selectedScope,connected=isConnected()}={}){
 ensureFinance(full);
 // Com mais de uma profissional, cada lançamento mostra de quem é; doutora logada vê somente o financeiro próprio.
 const lockedId=lockedDoctorId(full,{connected});
 const team=isTeam(full),scopes=team?financeScopes(full):[],scopeId=lockedId||(scopes.some(x=>x.id===scope)?scope:''),s=scopeId?scopedFinance(full,scopeId):full,idx=team?financeTeamIndex(full):null;
 const who=id=>team?`<span class="badge finance-who" data-who="${e(id)}">${e(ownerLabel(full,id))}</span> `:'';
 const billWho=b=>team?who(billProfessionalId(full,b,idx)):'',receivedNote=p=>{if(!team)return '';const owner=billProfessionalId(full,idx.bills.get(p.billId),idx),receiver=paymentReceiverId(full,p,idx);return receiver!==owner?`<small class="finance-crossed">Dinheiro recebido por ${e(ownerLabel(full,receiver))}</small>`:'';};
 const paidNote=p=>team&&p.paidBy&&p.paidBy!==expenseOwnerId(idx.expenses.get(p.expenseId))?`<small class="finance-crossed">Pago por ${e(ownerLabel(full,p.paidBy))}</small>`:'';
 const r=financeReport(s,{period,today});
 const patientMap=new Map((s.patients||[]).map(p=>[p.id,p.name])),billMap=new Map((s.bills||[]).map(b=>[b.id,b])),expenseMap=new Map((s.expenses||[]).map(x=>[x.id,x])),paymentMap=new Map((s.payments||[]).map(p=>[p.id,p])),installmentsByBill=new Map();
 for(const i of s.installments||[]){const bucket=installmentsByBill.get(i.billId);if(bucket)bucket.push(i);else installmentsByBill.set(i.billId,[i]);}
 const patient=id=>patientMap.get(id)||'Paciente indisponível',bill=id=>billMap.get(id),expense=id=>expenseMap.get(id);
 const billRows=s.bills.filter(b=>allRecords||between(b.date,r)).map(b=>{const bal=b.cancelledAt?0:billBalance(b,s.payments),billInstallments=installmentsByBill.get(b.id)||[];return `<tr><td>${billWho(b)}<strong>${e(patient(b.patientId))}</strong><small>${e(b.description)} · ${e(day(b.date))}</small>${b.quoteId?'<span class="badge rose">Vinculada ao orçamento</span>':''}</td><td>${brl(b.total)}</td><td>${b.cancelledAt?'Cancelada':brl(bal)}</td><td>${b.cancelledAt?e(b.cancelReason):`<div class="toolbar">${recycleDeleteButton('bills',b.id)}${button('installments',b.id,'Parcelar')}${billInstallments.length?'':button('receive',b.id,'Receber',bal<=0)}${!b.quoteId?button('cancel',b.id,'Cancelar cobrança'):''}</div>${billInstallments.map(i=>{const ibal=installmentBalance(s,i),overdue=ibal>0&&i.dueDate<today;return `<div class="installment-row${overdue?' is-overdue':''}"><span>${installmentLabel(s,i)} · ${e(day(i.dueDate))}${overdue?' <span class="badge finance-overdue-badge">Vencida</span>':''} · ${brl(i.amount)} · saldo ${brl(ibal)}</span>${button('receive',b.id,i.kind==='entry'?'Receber entrada':'Receber parcela',ibal<=0,`data-installment="${e(i.id)}"`)}</div>`;}).join('')}`}</td></tr>`;}).join('');
 const receipts=[...s.payments.filter(p=>allRecords||between(p.date,r)).map(p=>{const b=bill(p.billId),receiptMeta=getPaymentReceiptMeta(s,p.id);return {date:p.date,id:p.id,html:`<tr><td>${billWho(b)}<strong>${e(patient(b?.patientId))}</strong><small>${e(b?.description||'Cobrança indisponível')}</small>${e(day(p.date))} · ${e(p.method)}${receivedNote(p)}</td><td>${brl(p.amount)}</td><td>${p.reversedAt?'Estornado posteriormente':p.reconciledAt?'Conferido':'A conferir'}${p.reconciliationReference?`<small>${e(p.reconciliationReference)}</small>`:''}${receiptMeta?'<span class="badge pix-receipt-badge">Comprovante anexado</span>':''}</td><td><div class="toolbar">${recycleDeleteButton('payments',p.id)}${receiptMeta?button('view-receipt',p.id,'Ver comprovante'):''}${p.reversedAt?'':button('reconcile',p.id,'Conferir')+button('reverse',p.id,'Estornar')}</div></td></tr>`};}),...s.paymentReversals.filter(p=>allRecords||between(p.date,r)).map(p=>{const original=paymentMap.get(p.paymentId),b=bill(original?.billId);return{date:p.date,id:p.id,html:`<tr class="finance-reversal"><td>${billWho(b)}<strong>Estorno · ${e(patient(b?.patientId))}</strong><small>${e(day(p.date))} · ${e(b?.description)}</small></td><td>${brl(-p.amount)}</td><td>${e(p.reason)}</td><td>Original preservado</td></tr>`};})].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).map(x=>x.html).join('');
 const expenseRows=s.expenses.filter(x=>allRecords||between(x.dueDate,r)).map(x=>{const ebal=expenseBalance(s,x);return `<tr><td>${who(expenseOwnerId(x))}<strong>${e(x.description)}</strong><small>${e(x.category)} · versão ${x.version||1}</small>${x.cancelledAt?'<span class="badge">Cancelada</span>':''}</td><td>${e(day(x.dueDate))}</td><td>${brl(x.amount)} / ${brl(ebal)}</td><td><div class="toolbar">${x.cancelledAt?'':button('pay-expense',x.id,'Registrar pagamento',ebal<=0)+button('edit-expense',x.id,'Corrigir')+button('cancel-expense',x.id,'Cancelar')}${button('expense-history',x.id,'Histórico')}${recycleDeleteButton('expenses',x.id)}</div></td></tr>`;}).join('');
 const outflows=[...s.expensePayments.filter(p=>allRecords||between(p.date,r)).map(p=>({date:p.date,id:p.id,html:`<tr><td>${who(expenseOwnerId(expense(p.expenseId)))}<strong>${e(expense(p.expenseId)?.description||'Despesa indisponível')}</strong><small>${e(day(p.date))}${p.method?' · '+e(p.method):''}</small>${paidNote(p)}</td><td>${brl(-p.amount)}</td><td>${p.reversedAt?'Estornado posteriormente':'Pago'}</td><td>${recycleDeleteButton('expensePayments',p.id)}${p.reversedAt?'Original preservado':button('reverse-expense',p.id,'Estornar pagamento')}</td></tr>`})),...s.expensePaymentReversals.filter(p=>allRecords||between(p.date,r)).map(p=>({date:p.date,id:p.id,html:`<tr class="finance-reversal"><td>${who(expenseOwnerId(expense(p.expenseId)))}<strong>Estorno · ${e(expense(p.expenseId)?.description)}</strong><small>${e(day(p.date))}</small></td><td>${brl(p.amount)}</td><td>${e(p.reason)}</td><td>Original preservado</td></tr>`}))].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).map(x=>x.html).join('');
 const scopeBar=team&&!lockedId?`<div class="finance-team-bar" role="group" aria-label="Mostrar lançamentos de"><span class="small-label">Mostrar lançamentos de:</span>${[{id:'',label:'Todas'},...scopes].map(x=>`<button type="button" data-fin="scope" data-scope="${e(x.id)}" aria-pressed="${x.id===scopeId}">${e(x.label)}</button>`).join('')}</div>`:'';
 return `<div class="finance-page" data-finance-period="${e(period)}" data-finance-today="${e(today)}" data-finance-scope="${e(scopeId)}"><div class="page-heading"><div><h1>Financeiro</h1><p class="subtitle">Cobranças, parcelas, recebimentos e despesas em um só lugar.</p></div><div class="toolbar"><button class="secondary" data-fin="csv">CSV do período</button><button class="secondary" data-fin="print">Relatório / PDF</button><button class="primary" data-action="new-bill">Nova cobrança</button></div></div>
 <div class="finance-period-bar"><div class="finance-periods" role="group" aria-label="Período financeiro">${FINANCE_PERIODS.map(([key,label])=>`<button type="button" data-fin="period" data-period="${key}" aria-pressed="${key===period}">${label}</button>`).join('')}</div><p class="small-label">${e(day(r.start))} a ${e(day(r.end))} · ${period==='week'?'segunda-feira até hoje':period==='today'?'movimentos de hoje':'meses de calendário até hoje'}</p></div>${scopeBar}${team&&!lockedId&&connected&&currentIdentity()&&!currentProfessional(full)?'<p class="finance-scope-note">Sua conta ainda não está ligada a um nome da equipe. Ao lançar, escolha de quem é cada cobrança ou recebimento. Para sair com o seu nome automaticamente, veja <a href="#ajustes">Conta e suporte › Minha conta</a>.</p>':''}${lockedId?`<p class="finance-scope-note" role="status">Financeiro exclusivo de <strong>${e(ownerLabel(full,lockedId))}</strong>. Cobranças, recebimentos e despesas isolados na sua conta.</p>`:scopeId?`<p class="finance-scope-note" role="status">Mostrando só os lançamentos de <strong>${e(ownerLabel(full,scopeId))}</strong>. Os totais abaixo também são só dela.</p>`:''}
 <div class="metric-grid"><article class="metric"><span>Recebido no período, líquido de estornos</span><strong class="metric-number">${brl(r.received)}</strong><small>Entradas ${brl(r.grossReceived)} · estornos ${brl(r.reversed)}</small></article><article class="metric"><span>A receber · todas as datas</span><strong class="metric-number">${brl(r.outstanding)}</strong><small>${brl(r.overdue)} em parcelas vencidas</small></article><article class="metric"><span>Movimento líquido de caixa no período</span><strong class="metric-number">${brl(r.cash)}</strong><small>Recebido menos despesas pagas, líquidos de estornos. Não é lucro líquido.</small></article></div>${team&&!lockedId&&!scopeId?teamSummaryHTML(full,{period,today}):''}
 <section class="card"><div class="card-header"><div><h2>Cobranças e parcelas ${allRecords?'· todas as datas':''}</h2><p>${brl(r.billed)} cobrados no período · filtro pela data da cobrança</p></div></div><div class="table-wrap"><table><thead><tr><th>Paciente / descrição</th><th>Valor</th><th>Saldo atual</th><th>Vencimentos / ações</th></tr></thead><tbody>${billRows||empty(4,'Nenhuma cobrança neste período.')}</tbody></table></div><p class="finance-caption"><button class="subtle" data-fin="all-records" aria-pressed="${allRecords}">${allRecords?'Voltar ao período':'Ver lançamentos de todas as datas'}</button> Altera só as listas; os totais mantêm o período escolhido.</p></section>
 <section class="card feature-section"><div class="card-header"><h2>Recebimentos e estornos ${allRecords?'· todas as datas':'do período'}</h2></div><div class="table-wrap"><table><thead><tr><th>Paciente / cobrança / evento</th><th>Movimento</th><th>Situação / motivo</th><th>Ações</th></tr></thead><tbody>${receipts||empty(4,'Nenhum recebimento ou estorno neste período.')}</tbody></table></div></section>
 <section class="card feature-section"><div class="card-header"><div><h2>Despesas ${allRecords?'· todas as datas':''}</h2><p>${brl(r.expenses)} com vencimento no período · ${brl(r.expenseOutstanding)} a pagar em todas as datas</p></div><button class="primary" data-fin="expense">Nova despesa</button></div><div class="table-wrap"><table><thead><tr><th>Descrição</th><th>Vencimento</th><th>Valor / saldo atual</th><th>Ações</th></tr></thead><tbody>${expenseRows||empty(4,'Nenhuma despesa com vencimento neste período.')}</tbody></table></div><p class="finance-caption">Cada despesa é um lançamento único (não repete automaticamente todo mês).</p></section>
 <section class="card feature-section"><div class="card-header"><div><h2>Pagamentos de despesas e estornos ${allRecords?'· todas as datas':''}</h2><p>Pagos ${brl(r.grossPaid)} · devolvidos ${brl(r.reversedExpenses)} · saída líquida ${brl(r.paid)}</p></div></div><div class="table-wrap"><table><thead><tr><th>Despesa / evento</th><th>Movimento de caixa</th><th>Situação / motivo</th><th>Ações</th></tr></thead><tbody>${outflows||empty(4,'Nenhum pagamento de despesa ou estorno neste período.')}</tbody></table></div></section>
 <details class="amj-inline-help"><summary>Sobre os cálculos do financeiro</summary><p>${isConnected()?'':'Valores de demonstração. '}Custos, despesas, taxas e tributos precisam estar completos para apurar resultado. A conferência é manual e nenhum pagamento é enviado ao banco por esta tela. Estornos entram na data do evento e preservam o movimento original.</p></details></div>`;
}

export function mountFinance(host,{getState,mutate,notify,rerender}){
 host.addEventListener('click',async event=>{
  const b=event.target.closest('[data-fin]');if(!b)return;const action=b.dataset.fin,id=b.dataset.id,s=getState(),lockedId=lockedDoctorId(s),page=host.querySelector('[data-finance-period]'),options={period:page?.dataset.financePeriod||selectedPeriod,today:page?.dataset.financeToday||dateKey()},scopeId=lockedId||(isTeam(s)?page?.dataset.financeScope||'':''),shown=scopeId?scopedFinance(s,scopeId):s,scopeName=scopeId?ownerLabel(s,scopeId):'';
  const save=async(fn,msg='Registro financeiro salvo.')=>{await mutate(fn);await rerender();notify(msg);};
  try{
   if(action==='period'){if(!FINANCE_PERIODS.some(([key])=>key===b.dataset.period))return;selectedPeriod=b.dataset.period;showAllRecords=false;await rerender();host.ownerDocument?.querySelector(`[data-fin="period"][data-period="${selectedPeriod}"]`)?.focus();return;}
   if(action==='all-records'){showAllRecords=!showAllRecords;await rerender();return;}
   if(action==='scope'){if(lockedId)return;selectedScope=financeScopes(s).some(x=>x.id===b.dataset.scope)?b.dataset.scope:'';if(isConnected()&&isSystemAdminAccount())setAdminClinicPreview(selectedScope);await rerender();host.ownerDocument?.querySelector(`[data-fin="scope"][data-scope="${selectedScope}"]`)?.focus();return;}
   if(action==='csv')return downloadFile(new Blob([financialCSV(shown,options,isTeam(s)?teamCSVColumns(s):undefined)],{type:'text/csv;charset=utf-8'}),(isConnected()?'financeiro-amj-':'financeiro-amj-demonstracao-')+options.period+'.csv');
   if(action==='print'){const r=financeReport(shown,options),finProf=scopeId?(s.clinic?.professionals||[]).find(p=>p.id===scopeId):null;return readOnlyPreview('Resumo financeiro · '+r.label+(scopeName?' · '+scopeName:''),`<p>${e(day(r.start))} a ${e(day(r.end))}${scopeName?' · somente lançamentos de '+e(scopeName):''}</p><p>Cobrado: ${brl(r.billed)}</p><p>Recebimentos: ${brl(r.grossReceived)} · estornos: ${brl(r.reversed)} · recebido líquido: ${brl(r.received)}</p><p>A receber, todas as datas: ${brl(r.outstanding)}</p><p>Despesas pagas: ${brl(r.grossPaid)} · estornos de despesas: ${brl(r.reversedExpenses)} · saída líquida: ${brl(r.paid)}</p><p>Movimento líquido de caixa: ${brl(r.cash)}</p><p>Não representa lucro líquido nem conciliação bancária automática. O CSV do mesmo período contém os lançamentos detalhados.</p>`,finProf?{brand:finProf}:{});}
   if(action==='installments'){const bill=s.bills.find(x=>x.id===id);const dialog=featureDialog({title:'Organizar parcelas',html:(bill?`<p class="small-label">${e(s.patients.find(p=>p.id===bill.patientId)?.name||'')} · ${e(bill.description||'Cobrança')} · total <strong>${brl(bill.total)}</strong></p>`:'')+input('Entrada (R$) — opcional','entryAmount','0.00','text','inputmode="decimal"')+input('Data da entrada','entryDueDate','','date')+input('Quantidade de parcelas após a entrada','count',1,'number','min="1" max="36" required')+input('Primeiro vencimento','date',dateKey(),'date','required')+calcBox+'<p class="small-label">O valor de cada parcela é calculado sozinho: a entrada é descontada do total antes de dividir o restante. Salvar o plano não registra pagamentos. Meses curtos usam o último dia disponível. Cobranças já recebidas não podem ser reparceladas.</p>',onSubmit:f=>save(state=>createInstallments(state,{billId:id,count:Number(f.get('count')),firstDueDate:f.get('date'),entryAmount:reais(f.get('entryAmount')||'0'),entryDueDate:f.get('entryDueDate')}))});if(bill){const form=dialog.querySelector('form'),out=form.querySelector('[data-calc]'),update=()=>{const f=new FormData(form);try{out.innerHTML=installmentPreview(s,bill,{entryAmount:f.get('entryAmount'),entryDueDate:f.get('entryDueDate'),count:f.get('count'),firstDueDate:f.get('date')});}catch(error){out.innerHTML=`Total da cobrança <strong>${brl(bill.total)}</strong><span class="calc-warning">${e(error.message)}</span>`;}};form.addEventListener('input',update);form.addEventListener('change',update);update();}return dialog;}
   if(action==='receive')return openQuickBillPixDialog({billId:id,installmentId:b.dataset.installment,getState,mutate,rerender,notify});
   if(action==='reverse'||action==='cancel')return featureDialog({title:action==='reverse'?'Estornar recebimento':'Cancelar cobrança',html:reasonInput()+(action==='reverse'?fieldDate('Data do estorno'):'')+'<p class="small-label">O lançamento anterior permanece no histórico.</p>',onSubmit:f=>save(state=>action==='reverse'?reversePayment(state,{paymentId:id,reason:f.get('reason'),date:f.get('date')}):cancelBill(state,{billId:id,reason:f.get('reason')}))});
   if(action==='reconcile'){
    const payment=s.payments.find(x=>x.id===id&&!x.reversedAt);
    if(!payment)throw Error('Recebimento indisponível para conferência.');
    const bill=s.bills.find(x=>x.id===payment.billId),patientName=s.patients.find(p=>p.id===bill?.patientId)?.name||'Paciente',existingMeta=getPaymentReceiptMeta(s,payment.id);
    const dialog=featureDialog({
     title:'Conferir recebimento',
     html:`<p class="small-label"><strong>${e(patientName)}</strong> · ${e(bill?.description||'Cobrança')}<br>${brl(payment.amount)} em ${e(day(payment.date))} (${e(payment.method||'Pix')})${existingMeta?`<br>Comprovante atual: <strong>${e(existingMeta.fileName)}</strong>`:''}</p>`
      +pixReceiptFieldHTML({label:existingMeta?'Substituir comprovante PIX / pagamento (opcional)':'Anexar comprovante PIX / pagamento (imagem ou PDF)'})
      +input('Referência do extrato ou comprovante','reference',payment.reconciliationReference||'','text','required maxlength="160"'),
     onSubmit:async f=>{
      const prepared=await pixField.getPrepared();
      const receiptMeta=prepared?await savePixReceipt({paymentId:id,prepared}):existingMeta;
      const ref=String(f.get('reference')||'').trim()||(prepared?prepared.suggestedReference:'');
      await save(state=>reconcilePayment(state,{paymentId:id,reference:ref,...(receiptMeta?{receiptMeta}:{})}),prepared?'Recebimento conferido com comprovante anexado.':'Conferência registrada.');
     }
    });
    const pixField=bindPixReceiptField(dialog.querySelector('form'),{referenceInputName:'reference',expectedAmountGetter:()=>payment.amount});
    return dialog;
   }
   if(action==='view-receipt'){
    const payment=s.payments.find(x=>x.id===id);
    if(!payment)throw Error('Recebimento não encontrado.');
    const bill=s.bills.find(x=>x.id===payment.billId),patientName=s.patients.find(p=>p.id===bill?.patientId)?.name||'Paciente',receiptMeta=getPaymentReceiptMeta(s,payment.id);
    return openPixReceiptViewer({
     payment,
     patientName,
     billDescription:bill?.description||'Cobrança',
     receiptMeta,
     notify,
     onReplaceReceipt:payment.reversedAt?null:async({reference,receiptMeta:nextMeta})=>{
      await mutate(state=>reconcilePayment(state,{paymentId:payment.id,reference,receiptMeta:nextMeta}));
      await rerender();
     },
    });
   }
   if(action==='expense'||action==='edit-expense'){
    const old=action==='edit-expense'?s.expenses.find(x=>x.id===id):null;if(action==='edit-expense'&&(!old||old.cancelledAt))throw Error('Despesa indisponível.');
    const expenseId=old?.id||crypto.randomUUID(),operationId=crypto.randomUUID(),expectedVersion=old?(old.version||1):undefined,operationDate=dateKey();
    return featureDialog({title:old?'Corrigir despesa':'Nova despesa',html:input('Descrição','description',old?.description||'','text','required maxlength="200"')+select('Categoria','category',[['fixa','Custo fixo'],['variavel','Custo variável'],['tributo','Tributo'],['taxa','Taxa'],['outro','Outro']],old?.category||'fixa')+input('Valor (R$)','amount',old?(old.amount/100).toFixed(2):'','text','inputmode="decimal" required')+input('Vencimento','date',old?.dueDate||dateKey(),'date','required')+expenseOwnerSelect(s,old)+(old?reasonInput()+'<p class="small-label">A versão anterior permanece no histórico. Estorne pagamentos ativos antes de corrigir.</p>':''),onSubmit:f=>save(state=>saveExpense(state,{id:expenseId,description:f.get('description'),category:f.get('category'),amount:reais(f.get('amount')),dueDate:f.get('date'),...(f.has('professionalId')?{professionalId:String(f.get('professionalId')||'')}:{})},{reason:f.get('reason')||'',operationId,expectedVersion,date:operationDate}))});
   }
   if(action==='pay-expense'){const expense=s.expenses.find(x=>x.id===id),operationId=crypto.randomUUID(),paymentId=crypto.randomUUID();return featureDialog({title:'Registrar pagamento de despesa',html:input('Valor pago (R$)','amount',(expenseBalance(s,expense)/100).toFixed(2),'text','inputmode="decimal" required')+fieldDate('Data do pagamento')+select('Forma','method',[['Pix','Pix'],['Dinheiro','Dinheiro'],['Cartão','Cartão'],['Transferência','Transferência'],['Outro','Outro']])+teamSelect(s,'Quem pagou?','paidBy',expense?.professionalId),onSubmit:f=>save(state=>payExpense(state,{id:paymentId,operationId,expenseId:id,amount:reais(f.get('amount')),date:f.get('date'),method:f.get('method'),...chosen(f,'paidBy')}))});}
   if(action==='reverse-expense'||action==='cancel-expense'){
    const operationId=crypto.randomUUID(),expectedVersion=s.expenses.find(x=>x.id===id)?.version||1;
    return featureDialog({title:action==='reverse-expense'?'Estornar pagamento de despesa':'Cancelar despesa',html:reasonInput()+fieldDate()+(action==='reverse-expense'?'<p class="small-label">Nenhum lançamento será apagado. O estorno integral registra a devolução na data informada.</p>':'<p class="small-label">O cancelamento preserva o histórico da despesa e não registra entrada de dinheiro nem devolução. Antes de cancelar, todos os pagamentos ativos precisam estar estornados.</p>'),onSubmit:f=>save(state=>action==='reverse-expense'?reverseExpensePayment(state,{paymentId:id,reason:f.get('reason'),date:f.get('date'),operationId}):cancelExpense(state,{expenseId:id,reason:f.get('reason'),date:f.get('date'),operationId,expectedVersion}))});
   }
   if(action==='expense-history'){const item=s.expenses.find(x=>x.id===id);if(!item)throw Error('Despesa indisponível.');return featureDialog({title:'Histórico · '+item.description,html:expenseHistory(s,item),submitLabel:'Fechar',onSubmit:async()=>{}});}
  }catch(error){notify(error.message,true);}
 });
}
