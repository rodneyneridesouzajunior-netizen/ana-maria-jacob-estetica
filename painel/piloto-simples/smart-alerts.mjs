// Radar da Clínica: seletor puro e painel editorial recolhível por categoria.
// Privacidade (LGPD e balcão):
// - Nomes, procedimentos e valores ficam recolhidos dentro de <details>.
// - Links de WhatsApp usam somente o primeiro nome e jamais citam procedimentos ou dados de saúde.

import {dateKey} from './domain.mjs';
import {activeWorkspace} from './recycle-bin.mjs';
import {stockQuantity,remainingSessions,quoteProductDeliveryBalance,quoteTotals} from './operations-domain.mjs';
import {installmentBalance,expenseBalance} from './finance-domain.mjs';
import {
  whatsappPostCareCheckIn,
  whatsappReturnReview,
  whatsappProcedureRenewal,
  whatsappQuoteFollowUp,
  whatsappBillingReminder,
  whatsappGeneralContact,
} from './whatsapp-link.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const currencyFmt=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const qtyFmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
const money=cents=>currencyFmt.format((Number(cents)||0)/100);
const fmtQty=value=>qtyFmt.format(Number(value)||0);
const prettyDate=ymd=>/^\d{4}-\d{2}-\d{2}$/.test(ymd||'')?ymd.split('-').reverse().join('/'):'Data indisponível';
const safeIdPart=value=>String(value??'').replace(/[^A-Za-z0-9_.:-]/g,'_').slice(0,80)||'item';

export const SMART_RADAR_CATEGORIES=Object.freeze([
  Object.freeze({key:'care',label:'Pós 24h e Retornos'}),
  Object.freeze({key:'stock',label:'Estoque'}),
  Object.freeze({key:'quotes',label:'Orçamentos'}),
  Object.freeze({key:'finance',label:'Financeiro'}),
]);

function isValidYmd(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const parsed=new Date(value+'T12:00:00Z');
  return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===value;
}

function resolveToday(now=new Date()){
  if(typeof now==='string'&&isValidYmd(now))return now;
  const date=now instanceof Date?now:new Date(now);
  return dateKey(date);
}

function addDays(ymd,delta){
  const date=new Date(ymd+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()+delta);
  return date.toISOString().slice(0,10);
}

function diffDays(fromYmd,toYmd){
  const start=Date.parse(fromYmd+'T12:00:00Z');
  const end=Date.parse(toYmd+'T12:00:00Z');
  return Math.round((end-start)/86400000);
}

function readActiveWorkspace(state){
  if(!state||typeof state!=='object')return {};
  try{
    return activeWorkspace(state);
  }catch{
    return {
      ...state,
      patients:[...(state.patients||[])],
      visits:[...(state.visits||[])],
      appointments:[...(state.appointments||[])],
      expectedReturns:[...(state.expectedReturns||[])],
      products:[...(state.products||[])],
      procedures:[...(state.procedures||[])],
      stockLots:[...(state.stockLots||[])],
      stockMovements:[...(state.stockMovements||[])],
      quotes:[...(state.quotes||[])],
      quoteSessionUses:[...(state.quoteSessionUses||[])],
      quoteProductDeliveries:[...(state.quoteProductDeliveries||[])],
      quoteProductDeliveryReversals:[...(state.quoteProductDeliveryReversals||[])],
      bills:[...(state.bills||[])],
      payments:[...(state.payments||[])],
      installments:[...(state.installments||[])],
      expenses:[...(state.expenses||[])],
      expensePayments:[...(state.expensePayments||[])],
      clinic:state.clinic?{...state.clinic,readAlerts:[...(state.clinic.readAlerts||[])]}:undefined,
    };
  }
}

function resolveReturnIntervalDays(ret,visitsById,proceduresById){
  if(Number.isFinite(ret.days)&&ret.days>0)return ret.days;
  if(ret.returnUnit==='months')return Math.max(31,(Number(ret.returnInterval)||1)*30);
  if(Number.isFinite(ret.returnInterval)&&ret.returnInterval>0)return ret.returnInterval;
  if(Number.isFinite(ret.returnDays)&&ret.returnDays>0)return ret.returnDays;
  const sourceVisit=visitsById.get(ret.sourceVisitId||ret.visitId);
  if(sourceVisit&&isValidYmd(sourceVisit.date)&&isValidYmd(ret.date)){
    return Math.max(1,diffDays(sourceVisit.date,ret.date));
  }
  const proc=proceduresById.get(ret.procedureId);
  if(proc){
    if(proc.returnUnit==='months')return Math.max(31,(Number(proc.returnInterval)||1)*30);
    const procDays=Number(proc.returnInterval??proc.returnDays);
    if(Number.isFinite(procDays)&&procDays>0)return procDays;
  }
  return 15;
}

function safeQuoteTotal(quote){
  if(Number.isSafeInteger(quote.total)&&quote.total>=0)return quote.total;
  try{
    return quoteTotals(quote.items||[],quote.discountBps||0).total;
  }catch{
    return 0;
  }
}

function safeRemainingSessions(ws,quote,item){
  try{
    return Math.max(0,remainingSessions(ws,quote.id,item.id));
  }catch{
    if(item?.type==='product'||quote?.status==='cancelado')return 0;
    const used=(ws.quoteSessionUses||[])
      .filter(u=>u.quoteId===quote.id&&u.itemId===item?.id&&!u.reversedAt)
      .reduce((sum,u)=>sum+(Number(u.sessions)||0),0);
    return Math.max(0,(Number(item?.sessions)||0)-used);
  }
}

function safeProductDeliveryBalance(ws,quote,item){
  try{
    return quoteProductDeliveryBalance(ws,quote.id,item.id);
  }catch{
    const reversed=new Set((ws.quoteProductDeliveryReversals||[]).map(r=>r.deliveryId));
    const deliveredUnits=(ws.quoteProductDeliveries||[])
      .filter(d=>d.quoteId===quote.id&&d.itemId===item?.id&&!reversed.has(d.id))
      .reduce((sum,d)=>sum+(Number(d.quantityUnits)||0),0);
    const orderedUnits=Number.isSafeInteger(item?.quantityUnits)
      ?item.quantityUnits
      :Math.round((Number(item?.quantity)||0)*10000);
    const remainingUnits=Math.max(0,orderedUnits-deliveredUnits);
    return {
      orderedUnits,
      deliveredUnits,
      remainingUnits,
      ordered:stockQuantity(orderedUnits),
      delivered:stockQuantity(deliveredUnits),
      remaining:stockQuantity(remainingUnits),
      unit:item?.unit||'un',
    };
  }
}

function formatInstallmentLabel(ws,inst){
  if(inst.kind==='entry')return 'Entrada';
  if(Number.isInteger(inst.number)&&Number.isInteger(inst.count)&&inst.count>0){
    const shift=(ws.installments||[]).some(p=>p.billId===inst.billId&&p.kind==='entry')?1:0;
    return `Parcela ${Math.max(1,inst.number-shift)}/${Math.max(1,inst.count-shift)}`;
  }
  return 'Parcela';
}

export function getSmartClinicRadar(state,now=new Date()){
  const today=resolveToday(now);
  const todayPlus30=addDays(today,30);
  const ws=readActiveWorkspace(state);
  const readSet=new Set(Array.isArray(ws.clinic?.readAlerts)?ws.clinic.readAlerts:[]);

  const patientsById=new Map((ws.patients||[]).map(p=>[p.id,p]));
  const visitsById=new Map((ws.visits||[]).map(v=>[v.id,v]));
  const productsById=new Map((ws.products||[]).map(p=>[p.id,p]));
  const proceduresById=new Map((ws.procedures||[]).map(p=>[p.id,p]));
  const activeBillsById=new Map((ws.bills||[]).filter(b=>!b.cancelledAt).map(b=>[b.id,b]));

  const futureBookedPatients=new Set(
    (ws.appointments||[])
      .filter(a=>['agendado','confirmado','em_atendimento'].includes(a.status)&&isValidYmd(a.date)&&a.date>=today)
      .map(a=>a.patientId)
      .filter(Boolean)
  );
  const hasFutureAppointment=patientId=>Boolean(patientId&&futureBookedPatients.has(patientId));

  const care=[];
  const stock=[];
  const quotes=[];
  const finance=[];

  // 1. Pós 24h e Retornos (care)
  const postCareVisits=(ws.visits||[])
    .filter(v=>v.status==='concluido'&&!v.cancelledAt&&isValidYmd(v.date))
    .map(v=>({visit:v,daysAgo:diffDays(v.date,today)}))
    .filter(row=>row.daysAgo===1||row.daysAgo===2)
    .sort((a,b)=>a.daysAgo-b.daysAgo||String(a.visit.id).localeCompare(String(b.visit.id)));

  for(const {visit,daysAgo} of postCareVisits){
    const id=`radar:postcare:${safeIdPart(visit.id)}:${visit.date}`;
    if(readSet.has(id))continue;
    const patient=patientsById.get(visit.patientId);
    const patientName=patient?.name||'Paciente indisponível';
    const service=visit.procedureSnapshot?.name||visit.service||'Atendimento concluído';
    const visitProfId=visit.professionalId||patient?.professionalId||'';
    const visitProfName=(ws.clinic?.professionals||[]).find(x=>x.id===visitProfId)?.name||'';
    care.push({
      id,
      category:'care',
      kind:'post_care_24h',
      priority:'high',
      badge:daysAgo===1?'Acompanhamento 24h':'Acompanhamento 48h',
      title:patientName,
      subtitle:`${service} · concluído ${daysAgo===1?'ontem':'há 2 dias'} (${prettyDate(visit.date)})`,
      patientId:visit.patientId,
      patientName,
      visitId:visit.id,
      service,
      date:visit.date,
      daysAgo,
      whatsappUrl:whatsappPostCareCheckIn(patient?.phone,patientName,{professionalId:visitProfId,professionalName:visitProfName}),
      whatsappLabel:'WhatsApp 24h',
      actionHref:`#paciente/${encodeURIComponent(visit.patientId)}/${encodeURIComponent(visit.id)}/registro`,
      actionLabel:'Abrir consulta',
    });
  }

  const pendingExpectedReturns=(ws.expectedReturns||[])
    .filter(r=>r.status==='previsto'&&isValidYmd(r.date)&&!hasFutureAppointment(r.patientId))
    .slice()
    .sort((a,b)=>a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));

  for(const ret of pendingExpectedReturns){
    const intervalDays=resolveReturnIntervalDays(ret,visitsById,proceduresById);
    const isRenewal=intervalDays>30;
    const leadDays=isRenewal?15:5;
    const daysUntil=diffDays(today,ret.date);
    if(daysUntil>leadDays)continue;

    const id=`radar:return:${safeIdPart(ret.id)}:${ret.date}`;
    if(readSet.has(id))continue;

    const patient=patientsById.get(ret.patientId);
    const patientName=patient?.name||'Paciente indisponível';
    const sourceVisit=visitsById.get(ret.sourceVisitId||ret.visitId);
    const proc=proceduresById.get(ret.procedureId);
    const internalService=proc?.name||sourceVisit?.procedureSnapshot?.name||sourceVisit?.service||ret.service||'';
    const whenText=daysUntil<0
      ?`Data prevista ${prettyDate(ret.date)} (há ${Math.abs(daysUntil)} ${Math.abs(daysUntil)===1?'dia':'dias'})`
      :daysUntil===0
      ?`Previsto para hoje (${prettyDate(ret.date)})`
      :`Previsto para ${prettyDate(ret.date)} (em ${daysUntil} ${daysUntil===1?'dia':'dias'})`;

    care.push({
      id,
      category:'care',
      kind:isRenewal?'procedure_renewal':'return_review',
      priority:daysUntil<=0?'high':'medium',
      badge:isRenewal?'Época de renovação / retorno':'Revisão pós-atendimento',
      title:patientName,
      subtitle:[internalService,whenText].filter(Boolean).join(' · '),
      patientId:ret.patientId,
      patientName,
      returnId:ret.id,
      service:internalService,
      date:ret.date,
      intervalDays,
      daysUntil,
      isRenewal,
      whatsappUrl:isRenewal
        ?whatsappProcedureRenewal(patient?.phone,patientName,{professionalId:ret.professionalId||sourceVisit?.professionalId||patient?.professionalId||'',professionalName:(ws.clinic?.professionals||[]).find(x=>x.id===(ret.professionalId||sourceVisit?.professionalId||patient?.professionalId||''))?.name||''})
        :whatsappReturnReview(patient?.phone,patientName,{professionalId:ret.professionalId||sourceVisit?.professionalId||patient?.professionalId||'',professionalName:(ws.clinic?.professionals||[]).find(x=>x.id===(ret.professionalId||sourceVisit?.professionalId||patient?.professionalId||''))?.name||''}),
      whatsappLabel:'WhatsApp',
      actionHref:'#agenda',
      actionLabel:'Agendar',
    });
  }

  // 2. Estoque (stock)
  const lotsWithBalance=(ws.stockLots||[])
    .filter(lot=>isValidYmd(lot.expiry)&&Number(lot.balanceUnits)>0)
    .slice()
    .sort((a,b)=>a.expiry.localeCompare(b.expiry)||String(a.id).localeCompare(String(b.id)));

  for(const lot of lotsWithBalance){
    const product=productsById.get(lot.productId);
    const productName=product?.name||'Produto';
    const unit=lot.unit||product?.unit||'un';
    const qty=fmtQty(stockQuantity(Number(lot.balanceUnits)));

    if(lot.expiry<today){
      const id=`radar:lot-expired:${safeIdPart(lot.id)}:${lot.expiry}`;
      if(readSet.has(id))continue;
      stock.push({
        id,
        category:'stock',
        kind:'lot_expired',
        priority:'high',
        badge:'Lote vencido com saldo',
        title:`${productName} · Lote ${lot.code||lot.id}`,
        subtitle:`Saldo de ${qty} ${unit} · venceu em ${prettyDate(lot.expiry)}`,
        lotId:lot.id,
        productId:lot.productId,
        expiry:lot.expiry,
        balanceUnits:Number(lot.balanceUnits),
        whatsappUrl:'',
        actionHref:'#catalogo',
        actionLabel:'Abrir Catálogo',
      });
    }else if(lot.expiry<=todayPlus30){
      const daysUntil=diffDays(today,lot.expiry);
      const id=`radar:lot-expiring:${safeIdPart(lot.id)}:${lot.expiry}`;
      if(readSet.has(id))continue;
      stock.push({
        id,
        category:'stock',
        kind:'lot_expiring',
        priority:daysUntil<=7?'high':'medium',
        badge:daysUntil===0?'Lote vence hoje':'Validade próxima (30 dias)',
        title:`${productName} · Lote ${lot.code||lot.id}`,
        subtitle:`Saldo de ${qty} ${unit} · ${daysUntil===0?`vence hoje (${prettyDate(lot.expiry)})`:`vence em ${daysUntil} ${daysUntil===1?'dia':'dias'} (${prettyDate(lot.expiry)})`}`,
        lotId:lot.id,
        productId:lot.productId,
        expiry:lot.expiry,
        daysUntil,
        balanceUnits:Number(lot.balanceUnits),
        whatsappUrl:'',
        actionHref:'#catalogo',
        actionLabel:'Abrir Catálogo',
      });
    }
  }

  const activeProducts=(ws.products||[])
    .filter(p=>p.active!==false)
    .slice()
    .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-BR'));

  for(const product of activeProducts){
    const productLots=(ws.stockLots||[]).filter(l=>l.productId===product.id);
    const hadLotsBefore=productLots.length>0||(ws.stockMovements||[]).some(m=>m.productId===product.id);
    const validUnits=productLots
      .filter(l=>isValidYmd(l.expiry)&&l.expiry>=today&&Number(l.balanceUnits)>0)
      .reduce((sum,l)=>sum+Number(l.balanceUnits),0);
    const validQty=stockQuantity(validUnits);

    const hasMinStock=product.minStock!==undefined&&product.minStock!==null&&product.minStock!==''&&Number.isFinite(Number(product.minStock))&&Number(product.minStock)>0;
    const minStockVal=hasMinStock?Number(product.minStock):null;
    const hasPkgQty=product.packageQuantity!==undefined&&product.packageQuantity!==null&&product.packageQuantity!==''&&Number.isFinite(Number(product.packageQuantity))&&Number(product.packageQuantity)>0;
    const pkgQtyVal=hasPkgQty?Number(product.packageQuantity):null;

    const isZero=validQty<=0&&(hadLotsBefore||hasMinStock);
    const isBelowMin=!isZero&&hasMinStock&&validQty<minStockVal;
    const isLowPackage=!isZero&&!hasMinStock&&hasPkgQty&&hadLotsBefore&&validQty<=pkgQtyVal;

    if(!isZero&&!isBelowMin&&!isLowPackage)continue;

    const id=`radar:stock-low:${safeIdPart(product.id)}`;
    if(readSet.has(id))continue;
    const unit=product.unit||'un';
    const labelName=product.brand?`${product.name} (${product.brand})`:product.name||'Produto';

    stock.push({
      id,
      category:'stock',
      kind:isZero?'stock_zero':'stock_low',
      priority:isZero?'high':'medium',
      badge:isZero?'Estoque zerado':'Estoque baixo',
      title:labelName,
      subtitle:isZero
        ?`Sem saldo válido disponível (${unit})`
        :isBelowMin
        ?`Disponível: ${fmtQty(validQty)} ${unit} · abaixo do mínimo (${fmtQty(minStockVal)} ${unit})`
        :`Disponível: ${fmtQty(validQty)} ${unit} · até 1 embalagem (${fmtQty(pkgQtyVal)} ${unit})`,
      productId:product.id,
      availableQuantity:validQty,
      unit,
      whatsappUrl:'',
      actionHref:'#catalogo',
      actionLabel:'Abrir Catálogo',
    });
  }

  // 3. Orçamentos (quotes)
  const draftQuotes=(ws.quotes||[])
    .filter(q=>q.status==='rascunho'&&isValidYmd(q.validUntil))
    .slice()
    .sort((a,b)=>a.validUntil.localeCompare(b.validUntil)||String(a.id).localeCompare(String(b.id)));

  for(const quote of draftQuotes){
    const daysUntil=diffDays(today,quote.validUntil);
    if(daysUntil<-7||daysUntil>5)continue;
    const id=`radar:quote-expiring:${safeIdPart(quote.id)}:${quote.validUntil}`;
    if(readSet.has(id))continue;

    const patient=patientsById.get(quote.patientId);
    const patientName=patient?.name||'Paciente indisponível';
    const total=safeQuoteTotal(quote);
    const validityText=daysUntil<0
      ?`venceu em ${prettyDate(quote.validUntil)}`
      :daysUntil===0
      ?`vence hoje (${prettyDate(quote.validUntil)})`
      :`vence em ${daysUntil} ${daysUntil===1?'dia':'dias'} (${prettyDate(quote.validUntil)})`;

    quotes.push({
      id,
      category:'quotes',
      kind:'quote_expiring',
      priority:daysUntil<=1?'high':'medium',
      badge:daysUntil<0?'Proposta recém-vencida':daysUntil===0?'Proposta vence hoje':'Validade da proposta',
      title:patientName,
      subtitle:`${quote.title||'Proposta de cuidados'} · ${money(total)} · ${validityText}`,
      quoteId:quote.id,
      patientId:quote.patientId,
      patientName,
      total,
      validUntil:quote.validUntil,
      daysUntil,
      whatsappUrl:whatsappQuoteFollowUp(patient?.phone,patientName,{professionalId:quote.professionalId||patient?.professionalId||'',professionalName:(ws.clinic?.professionals||[]).find(x=>x.id===(quote.professionalId||patient?.professionalId||''))?.name||''}),
      whatsappLabel:'WhatsApp',
      actionHref:`#orcamentos/${encodeURIComponent(quote.patientId)}`,
      actionLabel:'Ver proposta',
    });
  }

  const approvedQuotes=(ws.quotes||[])
    .filter(q=>q.status==='aprovado')
    .slice()
    .sort((a,b)=>String(a.approvedAt||a.createdAt||'').localeCompare(String(b.approvedAt||b.createdAt||''))||String(a.id).localeCompare(String(b.id)));

  for(const quote of approvedQuotes){
    let openSessions=0;
    const pendingDeliveries=[];
    for(const item of quote.items||[]){
      if(item.type==='product'){
        const bal=safeProductDeliveryBalance(ws,quote,item);
        if(bal.remainingUnits>0){
          pendingDeliveries.push({
            itemId:item.id,
            name:item.name||'Produto',
            remaining:bal.remaining,
            remainingUnits:bal.remainingUnits,
            unit:bal.unit||item.unit||'un',
          });
        }
      }else{
        openSessions+=safeRemainingSessions(ws,quote,item);
      }
    }

    const needsSessions=openSessions>0&&!hasFutureAppointment(quote.patientId);
    const needsDelivery=pendingDeliveries.length>0;
    if(!needsSessions&&!needsDelivery)continue;

    const id=`radar:quote-pending:${safeIdPart(quote.id)}`;
    if(readSet.has(id))continue;

    const patient=patientsById.get(quote.patientId);
    const patientName=patient?.name||'Paciente indisponível';
    const details=[];
    if(needsSessions){
      details.push(`${openSessions} ${openSessions===1?'sessão restante':'sessões restantes'} sem agendamento`);
    }
    if(needsDelivery){
      details.push(`entrega pendente: ${pendingDeliveries.map(d=>`${fmtQty(d.remaining)} ${d.unit} de ${d.name}`).join(', ')}`);
    }

    quotes.push({
      id,
      category:'quotes',
      kind:'quote_approved_pending',
      priority:'medium',
      badge:needsSessions&&needsDelivery?'Sessões e entrega pendentes':needsDelivery?'Produto pendente de entrega':'Sessões em aberto',
      title:patientName,
      subtitle:`${quote.title||'Orçamento aprovado'} · ${details.join(' · ')}`,
      quoteId:quote.id,
      patientId:quote.patientId,
      patientName,
      remainingSessions:openSessions,
      pendingDeliveries,
      whatsappUrl:whatsappQuoteFollowUp(patient?.phone,patientName,{professionalId:quote.professionalId||patient?.professionalId||'',professionalName:(ws.clinic?.professionals||[]).find(x=>x.id===(quote.professionalId||patient?.professionalId||''))?.name||''}),
      whatsappLabel:'WhatsApp',
      actionHref:`#orcamentos/${encodeURIComponent(quote.patientId)}`,
      actionLabel:'Ver proposta',
      secondaryHref:needsSessions?'#agenda':'',
      secondaryLabel:needsSessions?'Agendar':'',
    });
  }

  // 4. Financeiro (finance) — estritamente parcelas vencidas + despesas vencidas hoje/atrasadas
  const financeState={
    ...ws,
    payments:Array.isArray(ws.payments)?ws.payments:[],
    expensePayments:Array.isArray(ws.expensePayments)?ws.expensePayments:[],
  };

  const overdueInstallments=(ws.installments||[])
    .filter(inst=>isValidYmd(inst.dueDate)&&inst.dueDate<today&&activeBillsById.has(inst.billId))
    .slice()
    .sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||Number(a.number||0)-Number(b.number||0)||String(a.id).localeCompare(String(b.id)));

  for(const inst of overdueInstallments){
    const balance=installmentBalance(financeState,inst);
    if(!(balance>0))continue;

    const id=`radar:installment-overdue:${safeIdPart(inst.id)}:${inst.dueDate}`;
    if(readSet.has(id))continue;

    const bill=activeBillsById.get(inst.billId);
    const patient=patientsById.get(bill?.patientId);
    const patientName=patient?.name||'Paciente indisponível';
    const partLabel=formatInstallmentLabel(ws,inst);

    finance.push({
      id,
      category:'finance',
      kind:'installment_overdue',
      priority:'high',
      badge:'Parcela vencida',
      title:patientName,
      subtitle:`${partLabel} · vencimento ${prettyDate(inst.dueDate)} · ${money(balance)} em aberto`,
      installmentId:inst.id,
      billId:inst.billId,
      patientId:bill?.patientId,
      patientName,
      dueDate:inst.dueDate,
      amount:balance,
      whatsappUrl:whatsappBillingReminder(patient?.phone,patientName,{dueDate:inst.dueDate,professionalId:bill?.professionalId||patient?.professionalId||'',professionalName:(ws.clinic?.professionals||[]).find(x=>x.id===(bill?.professionalId||patient?.professionalId||''))?.name||''}),
      whatsappLabel:'WhatsApp',
      actionHref:'#financeiro',
      actionLabel:'Abrir Financeiro',
    });
  }

  const dueExpenses=(ws.expenses||[])
    .filter(exp=>!exp.cancelledAt&&isValidYmd(exp.dueDate)&&exp.dueDate<=today)
    .slice()
    .sort((a,b)=>a.dueDate.localeCompare(b.dueDate)||String(a.id).localeCompare(String(b.id)));

  for(const exp of dueExpenses){
    const balance=expenseBalance(financeState,exp);
    if(!(balance>0))continue;

    const id=`radar:expense-due:${safeIdPart(exp.id)}:${exp.dueDate}`;
    if(readSet.has(id))continue;

    const isOverdue=exp.dueDate<today;
    finance.push({
      id,
      category:'finance',
      kind:'expense_due',
      priority:isOverdue?'high':'medium',
      badge:isOverdue?'Despesa atrasada':'Despesa vence hoje',
      title:exp.description||'Despesa da clínica',
      subtitle:`${isOverdue?`Vencida em ${prettyDate(exp.dueDate)}`:`Vence hoje (${prettyDate(exp.dueDate)})`} · ${money(balance)} em aberto`,
      expenseId:exp.id,
      dueDate:exp.dueDate,
      amount:balance,
      whatsappUrl:'',
      actionHref:'#financeiro',
      actionLabel:'Abrir Financeiro',
    });
  }

  const buildBucket=(key,label,items)=>({
    key,
    label,
    count:items.length,
    highPriorityCount:items.filter(item=>item.priority==='high').length,
    items,
  });

  const categories={
    care:buildBucket('care','Pós 24h e Retornos',care),
    stock:buildBucket('stock','Estoque',stock),
    quotes:buildBucket('quotes','Orçamentos',quotes),
    finance:buildBucket('finance','Financeiro',finance),
  };

  const allItems=[...care,...stock,...quotes,...finance];

  return {
    today,
    total:allItems.length,
    categories,
    care,
    stock,
    quotes,
    finance,
    items:allItems,
  };
}

function renderRadarItem(item){
  const wa=item.whatsappUrl
    ?`<a class="amj-wa-btn" href="${esc(item.whatsappUrl)}" target="_blank" rel="noopener noreferrer">${esc(item.whatsappLabel||'WhatsApp')}</a>`
    :'';
  const secondary=item.secondaryHref
    ?`<a class="secondary amj-radar-link" href="${esc(item.secondaryHref)}">${esc(item.secondaryLabel||'Abrir')}</a>`
    :'';
  const primary=item.actionHref
    ?`<a class="secondary amj-radar-link" href="${esc(item.actionHref)}">${esc(item.actionLabel||'Abrir')}</a>`
    :'';

  return `<li class="amj-radar-item" data-priority="${esc(item.priority||'medium')}" data-alert-kind="${esc(item.kind)}">
    <div class="amj-radar-item-copy">
      <div class="amj-radar-item-head">
        <span class="amj-radar-badge" data-priority="${esc(item.priority||'medium')}">${esc(item.badge)}</span>
        <strong>${esc(item.title)}</strong>
      </div>
      <p class="amount">${esc(item.subtitle)}</p>
    </div>
    <div class="amj-radar-item-actions">
      ${wa}
      ${secondary}
      ${primary}
      <button type="button" class="amj-radar-dismiss" data-action="dismiss-smart-alert" data-alert-id="${esc(item.id)}" data-id="${esc(item.id)}">Ocultar</button>
    </div>
  </li>`;
}

export function renderSmartClinicRadar(state,now=new Date()){
  const radar=getSmartClinicRadar(state,now);
  if(!radar.total)return '';

  const pills=SMART_RADAR_CATEGORIES.map(({key,label})=>{
    const bucket=radar.categories[key];
    const tone=bucket.highPriorityCount>0?'high':bucket.count>0?'active':'quiet';
    return `<span class="amj-radar-pill" data-radar-pill="${esc(key)}" data-tone="${tone}"><span>${esc(label)}</span><strong class="amount">${bucket.count}</strong></span>`;
  }).join('');

  const groups=SMART_RADAR_CATEGORIES.map(({key,label})=>{
    const bucket=radar.categories[key];
    if(!bucket.count)return '';
    const tone=bucket.highPriorityCount>0?'high':'active';
    const countLabel=`${bucket.count} ${bucket.count===1?'item':'itens'}`;
    return `<details class="amj-radar-group" data-radar-category="${esc(key)}">
      <summary class="amj-radar-summary">
        <span class="amj-radar-summary-main">
          <span class="amj-radar-dot" data-tone="${tone}" aria-hidden="true"></span>
          <strong>${esc(label)}</strong>
          <span class="amj-radar-count amount">${esc(countLabel)}</span>
        </span>
        <span class="amj-radar-disclosure" aria-hidden="true"><span class="amj-radar-closed-label">Ver detalhes</span><span class="amj-radar-open-label">Recolher</span></span>
      </summary>
      <ul class="amj-radar-list">
        ${bucket.items.map(renderRadarItem).join('')}
      </ul>
    </details>`;
  }).join('');

  const totalLabel=`${radar.total} ${radar.total===1?'lembrete ativo':'lembretes ativos'}`;

  return `<section class="sp-home-card amj-radar" aria-labelledby="amj-radar-title" data-smart-radar>
    <div class="amj-radar-header">
      <div class="amj-radar-intro">
        <span class="sp-section-kicker">Radar da clínica · ${esc(totalLabel)}</span>
        <h2 id="amj-radar-title">Acompanhamento inteligente</h2>
        <p>Visão discreta para o balcão. Abra uma categoria para conferir detalhes e atalhos rápidos.</p>
      </div>
      <div class="amj-radar-pills" aria-label="Contagem de lembretes por categoria">
        ${pills}
      </div>
    </div>
    <div class="amj-radar-groups">
      ${groups}
    </div>
  </section>`;
}
