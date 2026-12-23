// Regras locais de operação. Chamar dentro de commit(mutator); nenhuma persistência própria.
// Valores monetários em centavos. Estoque em inteiros de 1/10.000 da unidade do produto.
import {markingProcedureBinding} from './domain.mjs';
export const STOCK_SCALE=10000;
export const PRODUCT_UNITS=['mL','U','fios','un','mg','g'];
export const PRODUCT_USES=['applied','material'];
export const PROCEDURE_RECORD_MODES=['injectable','non_injectable','simple'];
const collections=['products','procedures','stockLots','stockMovements','quotes','quoteSessionUses','quoteProductDeliveries','quoteProductDeliveryReversals','expectedReturns','operationHistory'];
const clone=value=>structuredClone(value);
const fail=message=>{throw Error(message);};
const integer=(value,min,max,label)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:fail(`${label} inválido.`);
const text=(value,max,label,required=true)=>{const result=String(value??'').trim();if((required&&!result)||result.length>max)fail(`Confira ${label}.`);return result;};
const identifier=value=>text(value,180,'o identificador');
const money=value=>integer(value,0,100000000,'Valor em centavos');
const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function ensureOperations(state){for(const name of collections){if(state[name]===undefined)state[name]=[];if(!Array.isArray(state[name]))fail(`Dados de ${name} incompatíveis; recupere o backup antes de continuar.`);}state.operationsSchema=1;return state;}
function atomic(state,fn){const next=clone(state);ensureOperations(next);const result=fn(next);Object.assign(state,next);return clone(result);}
export function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))fail('Data inválida.');const d=new Date(value+'T12:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==value)fail('Data inválida.');return value;}
const timestamp=input=>{const value=text(input.now,40,'a data da operação');if(!Number.isFinite(Date.parse(value)))fail('Data da operação inválida.');return value;};
function operation(state,input,type,payload,work){const id=identifier(input.operationId),fingerprint=stable(payload),previous=state.operationHistory.find(x=>x.id===id);if(previous){if(previous.type!==type||previous.fingerprint!==fingerprint)fail('Identificador de operação já usado com outros dados.');return previous.result;}const now=timestamp(input),result=work(now);state.operationHistory.push({id,type,createdAt:now,fingerprint,result:clone(result)});return result;}
export function stockUnits(quantity,{allowZero=false}={}){const value=String(quantity).trim().replace(',','.');if(!/^\d+(\.\d{1,4})?$/.test(value))fail('Quantidade deve ter até quatro casas decimais.');const [whole,decimal='']=value.split('.');return integer(Number(whole)*STOCK_SCALE+Number(decimal.padEnd(4,'0')),allowZero?0:1,1000000000000,'Quantidade');}
export const stockQuantity=units=>units/STOCK_SCALE;
export function lineCost(unitCost,units){money(unitCost);integer(units,0,1000000000000,'Quantidade');const value=(BigInt(unitCost)*BigInt(units)+5000n)/10000n;return money(Number(value));}
const requireItem=(items,id,label)=>items.find(x=>x.id===id)||fail(`${label} não encontrado.`);
const requirePatient=(state,id)=>requireItem(state.patients||[],id,'Cadastro da paciente');
const active=item=>{if(item.active===false)fail('Cadastro inativo.');return item;};
const requireVersion=(item,version)=>{if((item.version||1)!==version)fail('O registro foi alterado. Atualize a tela antes de salvar.');};
export function contribution(total,cost){money(total);money(cost);return{total,cost,result:total-cost,margin:total?Math.round((total-cost)/total*10000)/100:null,loss:cost>total};}

// Optional catalog metadata. Reuse the existing exact four-decimal quantity rules.
export function packageQuantity(value){if(value===null||value===undefined||typeof value==='string'&&!value.trim())return null;try{return stockQuantity(stockUnits(value));}catch{fail('Quantidade por embalagem deve ser positiva, com até quatro casas decimais (ex.: 2,5).');}}
export function minStockQuantity(value){if(value===null||value===undefined||typeof value==='string'&&!value.trim())return null;try{return stockQuantity(stockUnits(value));}catch{fail('Estoque mínimo deve ser positivo, com até quatro casas decimais (ex.: 2,5).');}}
export function normalizeProcedureSupplies(supplies,products=[],{requireActive=false,allowedInactiveIds=new Set()}={}){
  if(supplies===null||supplies===undefined)return [];
  if(!Array.isArray(supplies)||supplies.length>12)fail('Insumos padrão do procedimento devem ter até 12 itens.');
  const seen=new Set();
  return supplies.map(entry=>{
    if(!entry||typeof entry!=='object'||Array.isArray(entry))fail('Insumo padrão do procedimento inválido.');
    const productId=identifier(entry.productId);if(seen.has(productId))fail('Produto repetido nos insumos padrão do procedimento.');seen.add(productId);
    const product=products.find(x=>x.id===productId);if(!product)fail('Produto do insumo padrão não encontrado.');
    if(requireActive&&product.active===false&&!allowedInactiveIds.has(productId))fail('Cadastro inativo.');
    const quantityUnits=stockUnits(entry.quantity);if(entry.quantityUnits!==undefined&&entry.quantityUnits!==quantityUnits)fail('Quantidade do insumo padrão inconsistente.');
    const unit=entry.unit===undefined?product.unit:entry.unit;if(!PRODUCT_UNITS.includes(unit)||unit!==product.unit)fail('Unidade do insumo padrão incompatível com o produto.');
    return{productId,unit,quantity:stockQuantity(quantityUnits),quantityUnits};
  });
}
export function suggestFefoLots(state,productId,desiredUnits,today){
  const refDay=validDate(today),product=(state?.products||[]).find(p=>p.id===productId&&p.active!==false);if(!product)return [];
  const eligible=(state?.stockLots||[]).filter(l=>l.productId===product.id&&l.active!==false&&l.unit===product.unit&&l.balanceUnits>0&&l.expiry>=refDay).slice().sort((a,b)=>a.expiry.localeCompare(b.expiry)||(a.balanceUnits-b.balanceUnits)||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.code||'').localeCompare(String(b.code||''),'pt-BR')||a.id.localeCompare(b.id));
  if(desiredUnits===undefined||desiredUnits===null)return eligible.map(l=>({lotId:l.id,productId:product.id,productName:product.name,brand:product.brand||'',lotCode:l.code,expiry:l.expiry,unit:l.unit,unitCost:l.unitCost,balanceUnits:l.balanceUnits,initialUnits:l.initialUnits??l.balanceUnits,units:l.balanceUnits,quantity:stockQuantity(l.balanceUnits)}));
  let remaining=integer(desiredUnits,1,1000000000000,'Quantidade desejada');const allocations=[];
  for(const l of eligible){if(remaining<=0)break;const take=Math.min(remaining,l.balanceUnits);allocations.push({lotId:l.id,productId:product.id,productName:product.name,brand:product.brand||'',lotCode:l.code,expiry:l.expiry,unit:l.unit,unitCost:l.unitCost,balanceUnits:l.balanceUnits,initialUnits:l.initialUnits??l.balanceUnits,units:take,quantity:stockQuantity(take),partial:take<desiredUnits});remaining-=take;}
  return allocations;
}
export function productUnitCost(packageCost,quantity){const cost=money(packageCost),units=stockUnits(quantity);return money(Number((BigInt(cost)*BigInt(STOCK_SCALE)+BigInt(units)/2n)/BigInt(units)));}
export function procedureReturnRule(procedure){
  const unit=procedure.returnUnit??'days';if(!['days','months'].includes(unit))fail('Selecione dias ou meses para o retorno.');
  const interval=procedure.returnInterval??procedure.returnDays??0;integer(interval,0,unit==='months'?120:365,'Intervalo de retorno');
  return{interval,unit};
}
export function procedureReturnDate(date,procedure){
  const {interval,unit}=procedureReturnRule(procedure);if(!interval)return null;
  const original=new Date(validDate(date)+'T12:00:00Z');if(unit==='days'){original.setUTCDate(original.getUTCDate()+interval);return validDate(original.toISOString().slice(0,10));}
  const day=original.getUTCDate(),target=new Date(original);target.setUTCDate(1);target.setUTCMonth(target.getUTCMonth()+interval);
  const end=new Date(target);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);target.setUTCDate(Math.min(day,end.getUTCDate()));return validDate(target.toISOString().slice(0,10));
}
export const procedureDocumentIds=procedure=>[...new Set([...(procedure.requiredDocumentIds||[]),...(procedure.consentTemplateId?[procedure.consentTemplateId]:[])])];
export function resolveMarkingProcedure(visit,point){
  const binding=markingProcedureBinding(point),snapshot=binding.mode==='inherit'?visit.procedureSnapshot||null:binding.snapshot;
  return {mode:binding.mode,snapshot:snapshot?clone(snapshot):null};
}
/** One snapshot per procedure/version, independent from number of marked points. */
export function visitProcedureSnapshots(visit){
  const result=[],seen=new Map();
  const add=procedure=>{if(!procedure)return;const key=JSON.stringify([procedure.id,procedure.version]),prior=seen.get(key);if(prior&&stable(prior)!==stable(procedure))fail('Há versões divergentes do mesmo procedimento no atendimento. Confira as marcações.');if(!prior){seen.set(key,procedure);result.push(clone(procedure));}};
  add(visit.procedureSnapshot);
  for(const map of Object.values(visit.maps||{}))for(const point of map.points||[])add(resolveMarkingProcedure(visit,point).snapshot);
  return result;
}
export const visitRequiredDocumentIds=visit=>[...new Set(visitProcedureSnapshots(visit).flatMap(procedureDocumentIds))];

export function saveProduct(state,input){return atomic(state,s=>operation(s,input,'product',input.data,now=>{const data=input.data,id=identifier(data.id),old=s.products.find(x=>x.id===id);if(old)requireVersion(old,data.expectedVersion);const unit=text(data.unit,8,'a unidade');if(!PRODUCT_UNITS.includes(unit))fail('Selecione uma unidade válida.');if(old&&old.unit!==unit&&s.stockLots.some(x=>x.productId===id))fail('Não altere a unidade de um produto com lotes; crie outro cadastro.');const usage=data.usage??old?.usage??'applied';if(!PRODUCT_USES.includes(usage))fail('Selecione o uso do produto.');const profId=data.professionalId!==undefined?String(data.professionalId||'').trim():(old?.professionalId||'');const item={...old,id,...(profId?{professionalId:profId}:{}),name:text(data.name,120,'o nome do produto'),brand:text(data.brand??old?.brand,100,'a marca',false),usage,unit,...(Object.hasOwn(data,'packageQuantity')?{packageQuantity:packageQuantity(data.packageQuantity)}:{}),...(Object.hasOwn(data,'minStock')?{minStock:minStockQuantity(data.minStock)}:{}),unitCost:money(data.unitCost),active:data.active!==false,version:(old?.version||0)+1,createdAt:old?.createdAt||now,updatedAt:now};if(old)Object.assign(old,item);else s.products.push(item);return item;}));}
export function saveProcedure(state,input){return atomic(state,s=>operation(s,input,'procedure',input.data,now=>{
  const data=input.data,id=identifier(data.id),old=s.procedures.find(x=>x.id===id);if(old)requireVersion(old,data.expectedVersion);
  const documentInput=data.requiredDocumentIds??old?.requiredDocumentIds??[];if(!Array.isArray(documentInput))fail('Documentos obrigatórios inválidos.');
  const requiredDocumentIds=[...new Set(documentInput)].map(identifier);if(requiredDocumentIds.length>20)fail('Limite de documentos excedido.');
  const rule=procedureReturnRule(data.returnInterval!==undefined||data.returnUnit!==undefined?data:{returnDays:data.returnDays??old?.returnDays??0,...(data.returnDays===undefined&&old?.returnUnit?{returnInterval:old.returnInterval,returnUnit:old.returnUnit}:{})});
  const recordMode=data.recordMode??old?.recordMode??(old?'injectable':'simple');if(!PROCEDURE_RECORD_MODES.includes(recordMode))fail('Selecione um tipo de registro válido.');
  const consentTemplateId=text(data.consentTemplateId??old?.consentTemplateId,180,'o modelo de consentimento',false);
  if(consentTemplateId&&!(s.documentTemplates||[]).some(t=>t.id===consentTemplateId&&t.kind==='termo'))fail('Modelo de consentimento não encontrado. Selecione um termo existente.');
  const allowedInactiveIds=new Set((old?.defaultSupplies||[]).map(x=>x.productId));
  const defaultSupplies=Object.hasOwn(data,'defaultSupplies')?normalizeProcedureSupplies(data.defaultSupplies,s.products,{requireActive:true,allowedInactiveIds}):(old?.defaultSupplies?.length?normalizeProcedureSupplies(old.defaultSupplies,s.products):[]);
  const rawDuration=data.duration===undefined?(old?.duration??null):data.duration;
  const duration=rawDuration===null||typeof rawDuration==='string'&&!rawDuration.trim()?null:integer(rawDuration,5,480,'Duração');
  const profId=data.professionalId!==undefined?String(data.professionalId||'').trim():(old?.professionalId||'');
  const item={...old,id,...(profId?{professionalId:profId}:{}),name:text(data.name,120,'o nome do procedimento'),category:text(data.category??old?.category,80,'a categoria',false),emoji:text(data.emoji??old?.emoji,24,'o emoji',false),recordMode,price:money(data.price),cost:money(data.cost),duration,returnDays:rule.unit==='days'?rule.interval:0,returnInterval:rule.interval,returnUnit:rule.unit,consentTemplateId,requiredDocumentIds,active:data.active!==false,version:(old?.version||0)+1,createdAt:old?.createdAt||now,updatedAt:now};
  if(defaultSupplies.length)item.defaultSupplies=defaultSupplies;else delete item.defaultSupplies;
  if(old){if(!defaultSupplies.length)delete old.defaultSupplies;Object.assign(old,item);}else s.procedures.push(item);return item;
}));}
export function setCatalogActive(state,input){return atomic(state,s=>operation(s,input,'catalog-status',input.data,now=>{const d=input.data;if(!['product','procedure'].includes(d.kind)||typeof d.active!=='boolean')fail('Mudança de situação inválida.');const item=requireItem(d.kind==='product'?s.products:s.procedures,d.id,'Cadastro');requireVersion(item,d.expectedVersion);item.active=d.active;item.version=(item.version||1)+1;item.updatedAt=now;return item;}));}
export function receiveLot(state,input){return atomic(state,s=>operation(s,input,'stock-entry',input.data,now=>{const d=input.data,product=active(requireItem(s.products,d.productId,'Produto')),code=text(d.code,80,'o lote'),expiry=validDate(d.expiry),today=validDate(input.today);if(expiry<today)fail('Não registre uma entrada disponível com validade vencida.');if(s.stockLots.some(x=>x.productId===product.id&&x.code.toLocaleLowerCase()===code.toLocaleLowerCase()))fail('Este lote já existe. Use ajuste com motivo para uma nova entrada.');const units=stockUnits(d.quantity),id=identifier(d.id),unitCost=money(d.unitCost);if(s.stockLots.some(x=>x.id===id))fail('Identificador de lote já utilizado.');const profId=String(d.professionalId||product.professionalId||'').trim();const lot={id,productId:product.id,...(profId?{professionalId:profId}:{}),code,expiry,unit:product.unit,unitCost,initialUnits:units,balanceUnits:units,supplier:text(d.supplier,120,'o fornecedor',false),createdAt:now,version:1};s.stockLots.push(lot);s.stockMovements.push({id:input.operationId+':entry',operationId:input.operationId,lotId:id,productId:product.id,type:'entrada',deltaUnits:units,balanceAfter:units,unitCost,reason:text(d.reason||'Entrada inicial do lote',500,'o motivo'),createdAt:now});return lot;}));}
export function editLot(state,input){return atomic(state,s=>operation(s,input,'stock-edit',input.data,now=>{
  const d=input.data,lot=requireItem(s.stockLots,d.lotId,'Lote');requireVersion(lot,d.expectedVersion);
  for(const key of ['productId','code','expiry','initialUnits','unit','unitCost'])if(Object.hasOwn(d,key)&&d[key]!==lot[key])fail('Produto, lote, validade, quantidade inicial e custo original são preservados.');
  const balance=stockUnits(d.balance,{allowZero:true}),delta=balance-lot.balanceUnits,supplier=text(d.supplier,120,'o fornecedor',false);
  if(delta>0&&lot.expiry<validDate(input.today))fail('Lote vencido não pode voltar ao estoque disponível.');
  const reason=delta?text(d.reason,500,'o motivo do ajuste'):'';
  if(delta)s.stockMovements.push({id:input.operationId+':adjust',operationId:input.operationId,lotId:lot.id,productId:lot.productId,type:'ajuste',deltaUnits:delta,balanceAfter:balance,unitCost:lot.unitCost,reason,createdAt:now});
  lot.supplier=supplier;lot.balanceUnits=balance;lot.version++;lot.updatedAt=now;return lot;
}));}
export function adjustStock(state,input){return atomic(state,s=>operation(s,input,'stock-adjustment',input.data,now=>{const d=input.data,lot=requireItem(s.stockLots,d.lotId,'Lote');requireVersion(lot,d.expectedVersion);if(!['entrada','saida'].includes(d.direction))fail('Selecione entrada ou saída.');const reason=text(d.reason,500,'o motivo do ajuste'),units=stockUnits(d.quantity)*(d.direction==='entrada'?1:-1),balance=lot.balanceUnits+units;integer(balance,0,1000000000000,'Saldo');if(d.direction==='entrada'&&lot.expiry<validDate(input.today))fail('Lote vencido não pode voltar ao estoque disponível.');lot.balanceUnits=balance;lot.version++;const movement={id:input.operationId+':adjust',operationId:input.operationId,lotId:lot.id,productId:lot.productId,type:'ajuste',deltaUnits:units,balanceAfter:balance,unitCost:lot.unitCost,reason,createdAt:now};s.stockMovements.push(movement);return movement;}));}

export const QUOTE_PAYMENT_METHODS=['pix','credit_card','boleto'];
function normalizePlannedSupplies(supplies){
  if(!Array.isArray(supplies)||supplies.length>12)fail('Inclua até 12 ativos ou materiais previstos por procedimento.');
  const seen=new Set();
  return supplies.map(entry=>{
    if(!entry||typeof entry!=='object'||Array.isArray(entry))fail('Ativo previsto do orçamento inválido.');
    const productId=identifier(entry.productId);if(seen.has(productId))fail('Este ativo ou material foi repetido no mesmo procedimento; some a quantidade na mesma linha.');seen.add(productId);
    const productName=text(entry.productName,120,'o nome do ativo'),brand=text(entry.brand??'',100,'a marca do ativo',false),unit=entry.unit;
    if(!PRODUCT_UNITS.includes(unit))fail('Unidade do ativo previsto inválida.');
    const quantityUnits=stockUnits(entry.quantity);if(entry.quantityUnits!==undefined&&entry.quantityUnits!==quantityUnits)fail('Quantidade do ativo previsto inconsistente.');
    const unitCost=money(entry.unitCost),cost=lineCost(unitCost,quantityUnits);if(entry.cost!==undefined&&entry.cost!==cost)fail('Custo do ativo previsto inconsistente.');
    return{productId,productName,brand,unit,quantity:stockQuantity(quantityUnits),quantityUnits,unitCost,cost};
  });
}
// Recalcula cada linha pelos valores de origem; totais recebidos nunca são confiados.
export function validateQuoteItem(item){
  if(!item||typeof item!=='object')fail('Item de orçamento inválido.');const type=item.type===undefined?'procedure':item.type;if(!['procedure','product'].includes(type))fail('Tipo de item inválido.');
  if(type==='product'&&(item.plannedSupplies!==undefined||item.baseCost!==undefined))fail('Produto não aceita insumos de procedimento.');
  const unitPrice=money(item.unitPrice),discountBps=integer(item.discountBps??0,0,10000,'Desconto do item');let unitCost,count,subtotal,cost,supplyFields={};
  if(type==='procedure'){
    const sessions=integer(item.sessions,1,1000,'Sessões');count={sessions};
    if(item.plannedSupplies!==undefined||item.baseCost!==undefined){
      const plannedSupplies=item.plannedSupplies===undefined?[]:normalizePlannedSupplies(item.plannedSupplies);
      const suppliesCost=money(plannedSupplies.reduce((n,x)=>n+x.cost,0));
      const baseCost=item.baseCost!==undefined?money(item.baseCost):money((item.unitCost??0)-suppliesCost);
      const expectedUnitCost=money(baseCost+suppliesCost);
      if(item.unitCost!==undefined&&money(item.unitCost)!==expectedUnitCost)fail('Custo por sessão difere da soma entre custo fixo e ativos previstos.');
      unitCost=expectedUnitCost;
      if(plannedSupplies.length)supplyFields={baseCost,plannedSupplies};
      else if(item.baseCost!==undefined)supplyFields={baseCost};
    }else{unitCost=money(item.unitCost);}
    subtotal=money(unitPrice*sessions);cost=money(unitCost*sessions);
  }else{
    unitCost=money(item.unitCost);
    if(item.sessions!==undefined)fail('Produto não gera sessões.');const quantityUnits=stockUnits(item.quantity);if(item.quantityUnits!==undefined&&item.quantityUnits!==quantityUnits)fail('Quantidade de produto inconsistente.');count={quantity:stockQuantity(quantityUnits),quantityUnits};subtotal=lineCost(unitPrice,quantityUnits);cost=lineCost(unitCost,quantityUnits);
  }
  const discount=Math.round(subtotal*discountBps/10000);return{type,...count,unitPrice,unitCost,...supplyFields,discountBps,subtotal,cost,discount,total:subtotal-discount};
}
export function quoteTotals(items,discountBps=0){
  integer(discountBps,0,10000,'Desconto geral');if(!Array.isArray(items)||!items.length||items.length>40)fail('Inclua de 1 a 40 itens.');
  const lines=items.map(validateQuoteItem),subtotal=money(lines.reduce((n,x)=>n+x.subtotal,0)),cost=money(lines.reduce((n,x)=>n+x.cost,0)),itemDiscount=money(lines.reduce((n,x)=>n+x.discount,0)),afterItemDiscount=subtotal-itemDiscount,discount=Math.round(afterItemDiscount*discountBps/10000),total=afterItemDiscount-discount;
  return{...contribution(total,cost),subtotal,itemDiscount,afterItemDiscount,discount,discountBps};
}
export function validateQuoteHistory(history,{currentVersion}={}){
  if(!Array.isArray(history)||history.length>10000)fail('Histórico de orçamento inválido.');
  const patientIds=new Set(),procedureIds=new Set(),productIds=new Set();let previousVersion=0;
  for(const entry of history){
    if(!entry||typeof entry!=='object'||Array.isArray(entry)||!Number.isSafeInteger(entry.version)||entry.version<1||entry.version<previousVersion||currentVersion!==undefined&&entry.version>currentVersion||!['rascunho','aprovado','cancelado'].includes(entry.status)||typeof entry.at!=='string'||!Number.isFinite(Date.parse(entry.at)))fail('Versão do histórico de orçamento inválida.');
    previousVersion=entry.version;if(entry.note!==undefined&&(typeof entry.note!=='string'||entry.note.length>1000))fail('Nota do histórico de orçamento inválida.');
    if(entry.snapshot!==undefined){const snap=entry.snapshot;if(!snap||typeof snap!=='object'||Array.isArray(snap))fail('Snapshot do orçamento inválido.');
      if(typeof snap.title!=='string'||snap.title.length>120||typeof snap.conditions!=='string'||snap.conditions.length>4000||snap.notes!==undefined&&(typeof snap.notes!=='string'||snap.notes.length>4000))fail('Texto do snapshot do orçamento inválido.');
      patientIds.add(identifier(snap.patientId));if(snap.validUntil!=='')validDate(snap.validUntil);
      if(snap.paymentMethods!==undefined&&(!Array.isArray(snap.paymentMethods)||new Set(snap.paymentMethods).size!==snap.paymentMethods.length||snap.paymentMethods.some(m=>!QUOTE_PAYMENT_METHODS.includes(m))))fail('Pagamento do snapshot do orçamento inválido.');
      const totals=quoteTotals(snap.items,snap.discountBps),ids=new Set();for(const item of snap.items){const itemId=identifier(item.id);if(ids.has(itemId)||typeof item.name!=='string'||!item.name.trim()||item.name.length>120)fail('Item do histórico de orçamento inválido.');ids.add(itemId);const normalized=validateQuoteItem(item);if(normalized.type==='product'){productIds.add(identifier(item.productId));if(!PRODUCT_UNITS.includes(item.unit)||!Number.isSafeInteger(item.productVersion)||item.productVersion<1)fail('Produto do histórico de orçamento inválido.');}else{procedureIds.add(identifier(item.procedureId));if(!Number.isSafeInteger(item.procedureVersion)||item.procedureVersion<1)fail('Procedimento do histórico de orçamento inválido.');for(const sup of normalized.plannedSupplies||[])productIds.add(identifier(sup.productId));}for(const key of ['subtotal','discount','total','cost'])if(item[key]!==undefined&&item[key]!==normalized[key])fail('Total de item histórico inconsistente.');}
      for(const key of ['subtotal','discount','total','cost','result'])if(snap[key]!==totals[key])fail('Totais do histórico de orçamento inconsistentes.');for(const key of ['itemDiscount','afterItemDiscount','margin','loss'])if(snap[key]!==undefined&&snap[key]!==totals[key])fail('Resumo do histórico de orçamento inconsistente.');
    }
  }
  return{patientIds:[...patientIds],procedureIds:[...procedureIds],productIds:[...productIds]};
}
export function saveQuote(state,input){return atomic(state,s=>operation(s,input,'quote-save',input.data,now=>{
  const d=input.data,id=identifier(d.id),old=s.quotes.find(x=>x.id===id);if(old){requireVersion(old,d.expectedVersion);if(old.status!=='rascunho')fail('Orçamento aprovado ou cancelado é preservado. Crie outra proposta.');}
  requirePatient(s,d.patientId);const validUntil=text(d.validUntil,10,'a validade',false);if(validUntil){validDate(validUntil);if(validUntil<validDate(input.today))fail('A validade da proposta já terminou.');}
  if(!Array.isArray(d.items)||!d.items.length||d.items.length>40)fail('Inclua de 1 a 40 itens.');const ids=new Set(),items=d.items.map(x=>{
    const itemId=identifier(x.id);if(ids.has(itemId))fail('Item de orçamento repetido.');ids.add(itemId);
    const rawType=x?.type===undefined?'procedure':x.type;
    if(rawType==='product'){const calculated=validateQuoteItem(x),product=active(requireItem(s.products,x.productId,'Produto'));return{id:itemId,productId:product.id,productVersion:product.version,name:product.name,unit:product.unit,...calculated};}
    const procedure=active(requireItem(s.procedures,x.procedureId,'Procedimento'));
    let prepared=x;
    if(x.plannedSupplies!==undefined||x.baseCost!==undefined){
      if(!Array.isArray(x.plannedSupplies??[]))fail('Ativos previstos inválidos.');
      const rawSupplies=x.plannedSupplies??[];
      if(rawSupplies.length){
        const plannedSupplies=rawSupplies.map(sup=>{
          if(!sup||typeof sup!=='object'||Array.isArray(sup))fail('Ativo previsto do orçamento inválido.');
          const prod=active(requireItem(s.products,sup.productId,'Produto'));
          if(sup.unit!==undefined&&sup.unit!==prod.unit)fail('Unidade do ativo previsto incompatível com o produto.');
          const quantityUnits=stockUnits(sup.quantity);if(sup.quantityUnits!==undefined&&sup.quantityUnits!==quantityUnits)fail('Quantidade do ativo previsto inconsistente.');
          const supUnitCost=sup.unitCost!==undefined?money(sup.unitCost):prod.unitCost;
          return{productId:prod.id,productName:prod.name,brand:prod.brand||'',unit:prod.unit,quantity:stockQuantity(quantityUnits),quantityUnits,unitCost:supUnitCost,cost:lineCost(supUnitCost,quantityUnits)};
        });
        const suppliesCost=money(plannedSupplies.reduce((n,z)=>n+z.cost,0));
        const baseCost=x.baseCost!==undefined?money(x.baseCost):(x.unitCost!==undefined?money(x.unitCost-suppliesCost):procedure.cost);
        const unitCost=x.unitCost!==undefined?x.unitCost:money(baseCost+suppliesCost);
        prepared={...x,baseCost,unitCost,plannedSupplies};
      }else{
        const cleanCost=x.unitCost!==undefined?x.unitCost:(x.baseCost!==undefined?x.baseCost:procedure.cost);
        const copy={...x,unitCost:cleanCost};delete copy.plannedSupplies;delete copy.baseCost;
        prepared=copy;
      }
    }
    const calculated=validateQuoteItem(prepared);
    return{id:itemId,procedureId:procedure.id,procedureVersion:procedure.version,name:procedure.name,...calculated};
  });
  const methods=d.paymentMethods??old?.paymentMethods??[];if(!Array.isArray(methods)||methods.some(m=>!QUOTE_PAYMENT_METHODS.includes(m)))fail('Forma de pagamento inválida.');const paymentMethods=[...new Set(methods)],totals=quoteTotals(items,d.discountBps??0);
  const profId=d.professionalId!==undefined?String(d.professionalId||'').trim():(old?.professionalId||'');
  const item={...old,id,patientId:d.patientId,...(profId?{professionalId:profId}:{}),title:text(d.title,120,'o título',false),validUntil,conditions:text(d.conditions,4000,'as condições',false),notes:text(d.notes??old?.notes,4000,'as observações',false),paymentMethods,items,...totals,status:'rascunho',version:(old?.version||0)+1,createdAt:old?.createdAt||now,updatedAt:now,history:[...(old?.history||[]),...(old?[{version:old.version,status:old.status,snapshot:{title:old.title,patientId:old.patientId,validUntil:old.validUntil,conditions:old.conditions,notes:old.notes||'',paymentMethods:clone(old.paymentMethods||[]),items:clone(old.items),...quoteTotals(old.items,old.discountBps)},at:now}]:[])]};if(old)Object.assign(old,item);else s.quotes.push(item);return item;
}));}
export function approveQuote(state,input){return atomic(state,s=>operation(s,input,'quote-approval',{quoteId:input.quoteId,expectedVersion:input.expectedVersion,note:input.note},now=>{const q=requireItem(s.quotes,input.quoteId,'Orçamento');requireVersion(q,input.expectedVersion);if(q.status==='aprovado'){const existing=requireItem(s.bills,q.billId,'Cobrança vinculada');if(existing.cancelledAt)fail('A cobrança vinculada foi cancelada. Revise o financeiro.');return q;}if(q.status!=='rascunho')fail('Orçamento indisponível.');if(q.validUntil&&q.validUntil<validDate(input.today))fail('Orçamento vencido. Atualize a proposta antes de aprovar.');const note=text(input.note,1000,'o registro da aprovação');if(q.total<=0)fail('A proposta deve ter valor positivo para gerar cobrança.');if(s.bills.some(b=>b.quoteId===q.id&&!b.cancelledAt))fail('Já existe cobrança para esta proposta. Reconcilie o vínculo.');const profId=q.professionalId||s.patients.find(p=>p.id===q.patientId)?.professionalId;const bill={id:input.operationId+':bill',quoteId:q.id,quoteVersion:q.version,patientId:q.patientId,...(profId?{professionalId:profId}:{}),date:input.today,description:q.title||'Orçamento',total:q.total,cost:q.cost,costKind:'estimado',actualCost:0};s.bills.push(bill);q.status='aprovado';q.billId=bill.id;q.approvedAt=now;q.approvalNote=note;q.history.push({version:q.version,status:'aprovado',at:now,note});return q;}));}
export function cancelQuote(state,input){const payload={quoteId:input.quoteId,expectedVersion:input.expectedVersion,reason:input.reason,date:input.date??input.today};return atomic(state,s=>operation(s,input,'quote-cancel',payload,now=>{
  const q=requireItem(s.quotes,input.quoteId,'Orçamento');requireVersion(q,input.expectedVersion);if(!['rascunho','aprovado'].includes(q.status))fail('Este orçamento já está cancelado.');
  const reason=text(input.reason,500,'o motivo do cancelamento'),date=validDate(payload.date),origin=(q.approvedAt||q.createdAt||'').slice(0,10);if(reason.length<5)fail('Descreva o motivo do cancelamento com pelo menos 5 caracteres.');if(date>validDate(input.today)||origin&&date<origin)fail('A data do cancelamento deve ficar entre a criação/aprovação e hoje.');
  if(s.quoteSessionUses.some(use=>use.quoteId===q.id&&!use.reversedAt))fail('Há sessões utilizadas. Revise os atendimentos e seus vínculos antes de cancelar este orçamento.');
  if(activeProductDeliveries(s,q.id).length)fail('Há produtos entregues. Estorne as entregas após conferir a devolução ou a baixa indevida antes de cancelar este orçamento.');
  if(s.quoteProductDeliveryReversals.some(r=>r.quoteId===q.id&&r.date>date))fail('A data do cancelamento não pode ser anterior ao estorno da entrega.');
  if(q.status==='aprovado'){
    const bill=requireItem(s.bills,q.billId,'Cobrança vinculada');if(bill.quoteId!==q.id||bill.patientId!==q.patientId||bill.total!==q.total||bill.cancelledAt)fail('Cobrança vinculada incompatível. Revise o financeiro antes de cancelar.');
    if((s.payments||[]).some(p=>p.billId===bill.id&&!p.reversedAt))fail('Estorne os recebimentos ativos no Financeiro antes de cancelar este orçamento.');
    const payments=new Set((s.payments||[]).filter(p=>p.billId===bill.id).map(p=>p.id));if((s.paymentReversals||[]).some(r=>payments.has(r.paymentId)&&r.date>date))fail('A data do cancelamento não pode ser anterior ao estorno.');
    s.financeHistory??=[];if(!Array.isArray(s.financeHistory))fail('Histórico financeiro incompatível.');
    Object.assign(bill,{cancelledAt:now,cancelReason:reason,cancelDate:date});s.financeHistory.push({id:input.operationId+':bill-cancel',at:now,date,actor:'Operador local',action:'cancelamento_cobranca',entityId:bill.id,quoteId:q.id,reason,operationId:input.operationId,fingerprint:stable(payload)});
  }
  q.status='cancelado';q.version++;q.cancelledAt=now;q.cancelDate=date;q.cancelReason=reason;q.updatedAt=now;q.history.push({version:q.version,status:'cancelado',at:now,note:reason});return q;
}));}
export function remainingSessions(state,quoteId,itemId){const q=requireItem(state.quotes||[],quoteId,'Orçamento'),item=requireItem(q.items,itemId,'Item');if(item.type==='product'||q.status==='cancelado')return 0;return item.sessions-(state.quoteSessionUses||[]).filter(x=>x.quoteId===quoteId&&x.itemId===itemId&&!x.reversedAt).reduce((n,x)=>n+x.sessions,0);}

// Entregas e estornos são eventos imutáveis. O saldo é derivado deles, nunca de um
// contador editável no orçamento. Uma entrega pode cobrir parte do item e um lote.
function activeProductDeliveries(state,quoteId){const reversed=new Set((state.quoteProductDeliveryReversals||[]).map(x=>x.deliveryId));return(state.quoteProductDeliveries||[]).filter(x=>x.quoteId===quoteId&&!reversed.has(x.id));}
export function quoteProductDeliveryBalance(state,quoteId,itemId){
  const quote=requireItem(state.quotes||[],quoteId,'Orçamento'),item=requireItem(quote.items,itemId,'Item do orçamento');if(item.type!=='product')fail('Selecione um produto do orçamento.');
  const orderedUnits=validateQuoteItem(item).quantityUnits,deliveredUnits=activeProductDeliveries(state,quoteId).filter(x=>x.itemId===itemId).reduce((n,x)=>n+integer(x.quantityUnits,1,1000000000000,'Quantidade entregue'),0),remainingUnits=integer(orderedUnits-deliveredUnits,0,1000000000000,'Saldo a entregar');
  return{orderedUnits,deliveredUnits,remainingUnits,ordered:stockQuantity(orderedUnits),delivered:stockQuantity(deliveredUnits),remaining:stockQuantity(remainingUnits),unit:item.unit};
}
export function quoteExecutionCosts(state,quoteId){
  const quote=requireItem(state.quotes||[],quoteId,'Orçamento'),uses=(state.quoteSessionUses||[]).filter(x=>x.quoteId===quoteId&&!x.reversedAt),deliveries=activeProductDeliveries(state,quoteId),lots=new Map();
  for(const delivery of deliveries){const group=lots.get(delivery.lotId)||{unitCost:money(delivery.unitCost),units:0};if(group.unitCost!==delivery.unitCost)fail('Custo inconsistente nas entregas do mesmo lote.');group.units=integer(group.units+delivery.quantityUnits,1,1000000000000,'Quantidade entregue do lote');lots.set(delivery.lotId,group);}
  // Arredondar uma vez por lote impede que fracionar a entrega crie centavos de custo.
  const actualCost=money(uses.reduce((n,x)=>n+money(x.cost),0)+[...lots.values()].reduce((n,x)=>n+lineCost(x.unitCost,x.units),0));let pending=false;
  const remainingCost=money(quote.items.reduce((n,item)=>{if(item.type==='product'){const balance=quoteProductDeliveryBalance(state,quoteId,item.id);pending ||= balance.remainingUnits>0;return n+lineCost(item.unitCost,balance.remainingUnits);}const remaining=integer(item.sessions-uses.filter(x=>x.itemId===item.id).reduce((sum,x)=>sum+x.sessions,0),0,1000,'Sessões restantes');pending ||= remaining>0;return n+money(remaining*item.unitCost);},0));
  return{actualCost,remainingCost,cost:money(actualCost+remainingCost),costKind:!uses.length&&!deliveries.length?'estimado':pending?'realizado + estimado':'realizado'};
}
function deliveryQuote(state,quoteId,expectedVersion){
  const quote=requireItem(state.quotes,quoteId,'Orçamento');requireVersion(quote,expectedVersion);if(quote.status!=='aprovado')fail('A entrega exige um orçamento aprovado.');requirePatient(state,quote.patientId);
  const bill=requireItem(state.bills||[],quote.billId,'Cobrança vinculada');if(bill.cancelledAt||bill.quoteId!==quote.id||bill.patientId!==quote.patientId||bill.total!==quote.total||bill.quoteVersion!==quote.version)fail('Cobrança vinculada incompatível. Revise o financeiro.');return{quote,bill};
}
function deliveryReason(value){const reason=text(value,500,'o motivo da entrega ou do estorno');if(reason.length<5)fail('Descreva o motivo com pelo menos 5 caracteres.');return reason;}
const deliveryDayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
// Operational dates are civil dates at the clinic, while audit timestamps are UTC.
// Slicing a UTC timestamp would incorrectly reject deliveries after 21:00 in SP.
function deliveryCivilDay(value){const parts=Object.fromEntries(deliveryDayFormatter.formatToParts(new Date(timestamp({now:value}))).map(part=>[part.type,part.value]));return `${parts.year}-${parts.month}-${parts.day}`;}
function applyQuoteExecutionCosts(state,quote,bill){const {actualCost,cost,costKind}=quoteExecutionCosts(state,quote.id);Object.assign(bill,{actualCost,cost,costKind});}
export function deliverQuoteProduct(state,input){
  const payload={quoteId:input.quoteId,itemId:input.itemId,lotId:input.lotId,quantity:stockQuantity(stockUnits(input.quantity)),unit:input.unit,expectedQuoteVersion:input.expectedQuoteVersion,expectedLotVersion:input.expectedLotVersion,date:input.date??input.today,reason:String(input.reason??'').trim()};
  return atomic(state,s=>operation(s,input,'quote-product-delivery',payload,now=>{
    const {quote,bill}=deliveryQuote(s,payload.quoteId,payload.expectedQuoteVersion),item=requireItem(quote.items,payload.itemId,'Item do orçamento');if(item.type!=='product')fail('Procedimentos são registrados como sessões, não como entrega de produto.');
    const lot=active(requireItem(s.stockLots,payload.lotId,'Lote')),product=active(requireItem(s.products,item.productId,'Produto'));requireVersion(lot,payload.expectedLotVersion);
    if(lot.productId!==item.productId)fail('Selecione um lote do mesmo produto do orçamento.');if(payload.unit!==item.unit||lot.unit!==item.unit||product.unit!==item.unit)fail('A unidade deve ser a mesma do produto e do orçamento.');
    const today=validDate(input.today),date=validDate(payload.date);if(date>today||date<deliveryCivilDay(quote.approvedAt))fail('A data da entrega deve ficar entre a aprovação e hoje.');if(validDate(lot.expiry)<today)fail('Lote vencido. Escolha um lote válido para a entrega.');if(lot.createdAt&&date<deliveryCivilDay(lot.createdAt))fail('A entrega não pode ser anterior à entrada do lote.');
    const quantityUnits=stockUnits(payload.quantity),balance=quoteProductDeliveryBalance(s,quote.id,item.id);if(quantityUnits>balance.remainingUnits)fail('A quantidade excede o saldo a entregar deste item.');if(quantityUnits>lot.balanceUnits)fail('Saldo insuficiente no lote selecionado.');
    const reason=deliveryReason(payload.reason),delivery={id:input.operationId,operationId:input.operationId,quoteId:quote.id,quoteVersion:quote.version,itemId:item.id,patientId:quote.patientId,productId:product.id,productVersion:product.version,productName:product.name,lotId:lot.id,lotVersion:lot.version,lotCode:lot.code,expiry:lot.expiry,unit:lot.unit,unitCost:lot.unitCost,quantityUnits,quantity:stockQuantity(quantityUnits),date,reason,createdAt:now};
    s.quoteProductDeliveries.push(delivery);lot.balanceUnits-=quantityUnits;lot.version++;lot.updatedAt=now;
    s.stockMovements.push({id:input.operationId+':delivery',operationId:input.operationId,quoteId:quote.id,itemId:item.id,deliveryId:delivery.id,lotId:lot.id,productId:product.id,type:'entrega_produto',deltaUnits:-quantityUnits,balanceAfter:lot.balanceUnits,unit:lot.unit,unitCost:lot.unitCost,reason,createdAt:now});
    applyQuoteExecutionCosts(s,quote,bill);return delivery;
  }));
}
export function reverseQuoteProductDelivery(state,input){
  const payload={deliveryId:input.deliveryId,expectedQuoteVersion:input.expectedQuoteVersion,expectedLotVersion:input.expectedLotVersion,date:input.date??input.today,reason:String(input.reason??'').trim(),confirmedStockReturn:input.confirmedStockReturn};
  return atomic(state,s=>operation(s,input,'quote-product-delivery-reversal',payload,now=>{
    const delivery=requireItem(s.quoteProductDeliveries,payload.deliveryId,'Entrega'),{quote,bill}=deliveryQuote(s,delivery.quoteId,payload.expectedQuoteVersion),lot=requireItem(s.stockLots,delivery.lotId,'Lote');requireVersion(lot,payload.expectedLotVersion);
    if(s.quoteProductDeliveryReversals.some(x=>x.deliveryId===delivery.id))fail('Esta entrega já foi estornada.');if(payload.confirmedStockReturn!==true)fail('Confirme a devolução ao mesmo lote ou a correção de uma baixa indevida antes de estornar.');
    if(lot.productId!==delivery.productId||lot.unit!==delivery.unit||lot.unitCost!==delivery.unitCost||lot.code!==delivery.lotCode||lot.expiry!==delivery.expiry)fail('Lote diferente do registro da entrega. Revise o estoque.');
    const date=validDate(payload.date);if(date>validDate(input.today)||date<delivery.date)fail('A data do estorno deve ficar entre a entrega e hoje.');const reason=deliveryReason(payload.reason),balance=integer(lot.balanceUnits+delivery.quantityUnits,0,1000000000000,'Saldo do lote');
    const reversal={id:input.operationId,operationId:input.operationId,deliveryId:delivery.id,quoteId:quote.id,quoteVersion:quote.version,itemId:delivery.itemId,patientId:delivery.patientId,lotId:lot.id,lotVersion:lot.version,productId:delivery.productId,unit:delivery.unit,unitCost:delivery.unitCost,quantityUnits:delivery.quantityUnits,quantity:delivery.quantity,date,reason,confirmedStockReturn:true,createdAt:now};
    s.quoteProductDeliveryReversals.push(reversal);lot.balanceUnits=balance;lot.version++;lot.updatedAt=now;
    s.stockMovements.push({id:input.operationId+':delivery-reversal',operationId:input.operationId,quoteId:quote.id,itemId:delivery.itemId,deliveryId:delivery.id,reversalId:reversal.id,lotId:lot.id,productId:delivery.productId,type:'estorno_entrega_produto',deltaUnits:delivery.quantityUnits,balanceAfter:balance,unit:lot.unit,unitCost:lot.unitCost,reason,createdAt:now});
    applyQuoteExecutionCosts(s,quote,bill);return reversal;
  }));
}
// Validação sem mutação, compartilhada por importação e servidor. Ausência das
// coleções novas representa um backup legado sem entregas, e não dados perdidos.
export function validateQuoteProductDeliveries(state,{activeState=state}={}){
  const deliveries=state.quoteProductDeliveries??[],reversals=state.quoteProductDeliveryReversals??[];if(!Array.isArray(deliveries)||!Array.isArray(reversals))fail('Histórico de entregas inválido.');
  const allIds=new Set(),reversed=new Set(),touched=new Set(),movementIds=new Set();
  const record=(entry)=>{if(!entry||typeof entry!=='object'||Array.isArray(entry))fail('Evento de entrega inválido.');identifier(entry.id);if(allIds.has(entry.id)||entry.id!==entry.operationId)fail('Identificador de entrega ou estorno repetido.');allIds.add(entry.id);if(entry.quantity!==stockQuantity(integer(entry.quantityUnits,1,1000000000000,'Quantidade entregue')))fail('Quantidade da entrega inconsistente.');money(entry.unitCost);validDate(entry.date);timestamp({now:entry.createdAt});if(entry.reason!==deliveryReason(entry.reason))fail('Motivo da entrega inconsistente.');integer(entry.quoteVersion,1,1000000000,'Versão do orçamento');integer(entry.lotVersion,1,1000000000,'Versão do lote');};
  const movement=(entry,type,suffix,delta)=>{const id=entry.operationId+suffix,matches=(state.stockMovements||[]).filter(x=>x.id===id);if(matches.length!==1)fail('Movimento de estoque da entrega não encontrado ou repetido.');const m=matches[0];for(const key of ['operationId','quoteId','itemId','lotId','productId','unit','unitCost','reason','createdAt'])if(m[key]!==entry[key])fail('Movimento de entrega incompatível com seu histórico.');if(m.type!==type||m.deltaUnits!==delta||m.deliveryId!==(entry.deliveryId||entry.id)||type==='estorno_entrega_produto'&&m.reversalId!==entry.id)fail('Movimento de entrega incompatível com seu histórico.');movementIds.add(id);};
  for(const delivery of deliveries){record(delivery);const quote=requireItem(state.quotes||[],delivery.quoteId,'Orçamento da entrega'),item=requireItem(quote.items,delivery.itemId,'Item da entrega'),lot=requireItem(state.stockLots||[],delivery.lotId,'Lote da entrega'),product=requireItem(state.products||[],delivery.productId,'Produto da entrega');requirePatient(state,delivery.patientId);touched.add(quote.id);
    if(item.type!=='product'||item.productId!==delivery.productId||quote.patientId!==delivery.patientId||!['aprovado','cancelado'].includes(quote.status)||delivery.quoteVersion!==((quote.history||[]).find(x=>x.status==='aprovado')?.version??quote.version))fail('Vínculo de orçamento da entrega inválido.');
    if(lot.productId!==delivery.productId||lot.unit!==delivery.unit||item.unit!==delivery.unit||product.unit!==delivery.unit||lot.unitCost!==delivery.unitCost||lot.code!==delivery.lotCode||lot.expiry!==delivery.expiry||delivery.lotVersion>=lot.version)fail('Lote da entrega incompatível.');
    integer(delivery.productVersion,1,product.version,'Versão do produto');text(delivery.productName,120,'o nome do produto');if(delivery.date<deliveryCivilDay(quote.approvedAt)||delivery.date<deliveryCivilDay(lot.createdAt)||delivery.date>delivery.expiry)fail('Data histórica da entrega inválida.');movement(delivery,'entrega_produto',':delivery',-delivery.quantityUnits);
  }
  for(const reversal of reversals){record(reversal);const delivery=requireItem(deliveries,reversal.deliveryId,'Entrega estornada'),lot=requireItem(state.stockLots||[],reversal.lotId,'Lote do estorno');if(reversed.has(delivery.id))fail('Entrega estornada mais de uma vez.');reversed.add(delivery.id);
    for(const key of ['quoteId','quoteVersion','itemId','patientId','lotId','productId','unit','unitCost','quantityUnits','quantity'])if(reversal[key]!==delivery[key])fail('Estorno incompatível com a entrega original.');if(reversal.confirmedStockReturn!==true||reversal.date<delivery.date||Date.parse(reversal.createdAt)<Date.parse(delivery.createdAt)||reversal.lotVersion<=delivery.lotVersion||reversal.lotVersion>=lot.version)fail('Registro de estorno inválido.');movement(reversal,'estorno_entrega_produto',':delivery-reversal',reversal.quantityUnits);
  }
  for(const m of state.stockMovements||[])if(['entrega_produto','estorno_entrega_produto'].includes(m.type)&&!movementIds.has(m.id))fail('Movimento de entrega sem histórico correspondente.');
  for(const quoteId of touched){const original=requireItem(state.quotes,quoteId,'Orçamento'),originalBill=requireItem(state.bills||[],original.billId,'Cobrança vinculada');if(originalBill.quoteId!==quoteId||originalBill.patientId!==original.patientId||originalBill.total!==original.total)fail('Cobrança da entrega incompatível.');const quote=(activeState.quotes||[]).find(q=>q.id===quoteId);if(!quote)continue;for(const item of quote.items)if(item.type==='product')quoteProductDeliveryBalance(activeState,quoteId,item.id);if(quote.status==='cancelado'&&activeProductDeliveries(activeState,quoteId).length)fail('Orçamento cancelado mantém entregas ativas.');if(quote.status==='cancelado'&&(activeState.quoteProductDeliveryReversals||[]).some(x=>x.quoteId===quoteId&&x.date>quote.cancelDate))fail('Cancelamento anterior ao estorno da entrega.');const bill=requireItem(activeState.bills||[],quote.billId,'Cobrança vinculada');if(bill.quoteId!==quoteId||bill.patientId!==quote.patientId||bill.total!==quote.total)fail('Cobrança da entrega incompatível.');const costs=quoteExecutionCosts(activeState,quoteId);for(const key of ['actualCost','cost','costKind'])if(bill[key]!==costs[key])fail('Custo da cobrança incompatível com as entregas e sessões.');}
  return true;
}
export function allocateLotCosts(consumptions){
  const result=consumptions.map(x=>({...x})),groups=new Map();
  result.forEach((entry,index)=>{money(entry.unitCost);integer(entry.units,1,1000000000000,'Quantidade');const lotId=identifier(entry.lotId);let group=groups.get(lotId);if(!group){group={unitCost:entry.unitCost,units:0,entries:[]};groups.set(lotId,group);}if(group.unitCost!==entry.unitCost)fail('Custo inconsistente entre consumos do mesmo lote.');group.units=integer(group.units+entry.units,1,1000000000000,'Quantidade do lote');const raw=BigInt(entry.unitCost)*BigInt(entry.units);entry.cost=money(Number(raw/BigInt(STOCK_SCALE)));group.entries.push({entry,index,remainder:Number(raw%BigInt(STOCK_SCALE))});});
  for(const group of groups.values()){const target=lineCost(group.unitCost,group.units),floor=group.entries.reduce((n,x)=>n+x.entry.cost,0),residue=target-floor;group.entries.sort((a,b)=>b.remainder-a.remainder||a.index-b.index);for(let i=0;i<residue;i++)group.entries[i].entry.cost++;}
  return result;
}
export function assertVisitEditable(visit){if(!visit)fail('Consulta não encontrada.');if(visit.status==='concluido'||visit.lockedAt)fail('Consulta concluída. Preserve o registro e acrescente um adendo.');if(visit.status==='cancelado'||visit.cancelledAt)fail('Consulta cancelada. Revise o estado antes de continuar.');return visit;}
export function visitMarkings(visit){return Object.entries(visit.maps||{}).flatMap(([photoId,map])=>(map.points||[]).filter(point=>point.quantity!==null&&point.quantity!==undefined).map(point=>({photoId,pointId:point.id,region:point.region,product:point.product,quantity:point.quantity,unit:point.unit})));}
// Derive execution fees from distinct procedures, never from the number of points.
export function completionProcedures(visit,primary){
  const procedures=visitProcedureSnapshots({...visit,procedureSnapshot:primary}),ids=new Set();
  for(const p of procedures){if(ids.has(p.id))fail('O mesmo procedimento tem versões diferentes no mapa. Escolha explicitamente uma versão antes de concluir.');ids.add(p.id);}
  return procedures;
}
function completionQuoteItems(input){
  if(input.quoteItems!==undefined){if(!Array.isArray(input.quoteItems)||!input.quoteItems.length||input.quoteItems.length>100||input.itemId||input.sessions!==undefined&&input.sessions!==1)fail('Escolha os itens e sessões sem misturar os formatos do orçamento.');return input.quoteItems.map(x=>{if(!x||Object.keys(x).some(k=>!['itemId','sessions'].includes(k)))fail('Item de orçamento inválido.');return {itemId:identifier(x.itemId),sessions:integer(x.sessions,1,1000,'Sessões')};});}
  return input.quoteId?[{itemId:identifier(input.itemId),sessions:integer(input.sessions??1,1,1000,'Sessões')}]:[];
}
function allocateExecutionCost(cost,rows){
  const total=rows.reduce((n,r)=>n+r.sessions,0),result=rows.map((r,index)=>({...r,index,cost:Math.floor(cost*r.sessions/total),remainder:cost*r.sessions%total}));
  let residue=cost-result.reduce((n,r)=>n+r.cost,0);for(const r of [...result].sort((a,b)=>b.remainder-a.remainder||a.index-b.index)){if(!residue)break;r.cost++;residue--;}
  return result.map(({index,remainder,...r})=>r);
}
// Documentos obrigatórios não são inferidos de especialidade. Integração fornece IDs efetivamente
// verificados dentro do commit pela função documentCheck(state,visit,requiredIds).
export function completeVisit(state,input,{documentCheck}={}){return atomic(state,s=>operation(s,input,'visit-completion',{visitId:input.visitId,procedureId:input.procedureId,consumptions:input.consumptions||[],quoteId:input.quoteId||'',itemId:input.itemId||'',sessions:input.sessions||1,...(input.quoteItems!==undefined?{quoteItems:input.quoteItems}:{})},now=>{
  const visit=assertVisitEditable(requireItem(s.visits,input.visitId,'Consulta'));requirePatient(s,visit.patientId);const today=validDate(input.today);if(validDate(visit.date)>today)fail('Uma consulta futura não pode ser concluída hoje.');const appointment=(s.appointments||[]).find(a=>a.id===visit.appointmentId);if(appointment&&(appointment.status==='cancelado'||appointment.cancelledAt))fail('O agendamento foi cancelado. Revise o estado antes de concluir.');if(appointment&&appointment.patientId!==visit.patientId)fail('O agendamento está vinculado a outra paciente.');
  const currentProcedure=active(requireItem(s.procedures,input.procedureId,'Procedimento'));
  // The visit owns the version selected at creation. A catalog edit must not silently
  // replace its price, cost, document requirements, record mode or return interval.
  const selectedProcedure=visit.procedureSnapshot;
  if(selectedProcedure&&(selectedProcedure.id!==input.procedureId||visit.procedureId!==input.procedureId||selectedProcedure.version!==visit.procedureVersion))fail('O procedimento difere da versão selecionada nesta consulta. Revise o registro antes de concluir.');
  const procedure=selectedProcedure?active(clone(selectedProcedure)):active(currentProcedure);
  const procedures=completionProcedures(visit,procedure);for(const p of procedures)active(requireItem(s.procedures,p.id,'Procedimento da marcação'));
  const requiredDocuments=[...new Set(procedures.flatMap(procedureDocumentIds))];if(requiredDocuments.length){if(typeof documentCheck!=='function')fail('Há documentos obrigatórios configurados. Verifique-os antes de concluir.');if(documentCheck(s,visit,clone(requiredDocuments))!==true)fail('Documentos obrigatórios pendentes.');}
  const consumptions=input.consumptions||[];if(!Array.isArray(consumptions)||consumptions.length>400)fail('Consumos inválidos.');const required=visitMarkings(visit),seen=new Set(),totals=new Map();
  const usage=allocateLotCosts(consumptions.map((entry,index)=>{const lot=requireItem(s.stockLots,entry.lotId,'Lote'),product=active(requireItem(s.products,lot.productId,'Produto'));if(lot.expiry<today)fail(`Lote ${lot.code} vencido. Escolha um lote válido.`);if(lot.unit!==product.unit)fail('Unidade de lote incompatível.');const units=stockUnits(entry.quantity);let marking=null;if(entry.photoId||entry.pointId){const key=JSON.stringify([entry.photoId,entry.pointId]);if(seen.has(key))fail('A mesma marcação foi vinculada duas vezes.');seen.add(key);marking=required.find(x=>x.photoId===entry.photoId&&x.pointId===entry.pointId)||fail('Marcação de consumo não encontrada.');if(stockUnits(marking.quantity)!==units||marking.unit!==lot.unit)fail('Quantidade ou unidade do lote difere da marcação.');}const bound=marking?resolveMarkingProcedure({...visit,procedureSnapshot:procedure},visit.maps[marking.photoId].points.find(p=>p.id===marking.pointId)).snapshot:procedure;if(!bound)fail('Escolha o procedimento de cada marcação com quantidade antes de concluir.');totals.set(lot.id,(totals.get(lot.id)||0)+units);return{...entry,procedureId:bound.id,procedureVersion:bound.version,id:input.operationId+':use:'+index,lotId:lot.id,lotCode:lot.code,expiry:lot.expiry,productId:product.id,productName:product.name,unit:lot.unit,units,quantity:stockQuantity(units),unitCost:lot.unitCost,region:marking?.region||text(entry.reason,300,'o uso do material')};}));
  for(const marking of required)if(!seen.has(JSON.stringify([marking.photoId,marking.pointId])))fail('Vincule um lote a cada marcação com quantidade.');
  for(const [lotId,units] of totals){const lot=requireItem(s.stockLots,lotId,'Lote');if(lot.balanceUnits<units)fail(`Saldo insuficiente no lote ${lot.code}.`);}
  let quote=null;const selectedItems=completionQuoteItems(input),selectedIds=new Set();
  if(input.quoteId){quote=requireItem(s.quotes,input.quoteId,'Orçamento');if(quote.status!=='aprovado'||quote.patientId!==visit.patientId)fail('Escolha um orçamento aprovado desta paciente.');if(s.quoteSessionUses.some(x=>x.visitId===visit.id&&!x.reversedAt))fail('A consulta já consumiu uma sessão.');}
  else if(selectedItems.length||(input.sessions??1)!==1)fail('Múltiplas sessões exigem orçamento vinculado.');
  const selections=selectedItems.map(selection=>{if(selectedIds.has(selection.itemId))fail('O mesmo item do orçamento foi selecionado duas vezes.');selectedIds.add(selection.itemId);const item=requireItem(quote.items,selection.itemId,'Item do orçamento');if(item.type==='product')fail('Produto não pode ser utilizado como sessão.');if(!procedures.some(p=>p.id===item.procedureId))fail('O item aprovado deve corresponder a um procedimento deste atendimento.');if(remainingSessions(s,quote.id,item.id)<selection.sessions)fail('Não há sessões suficientes na proposta.');return {...selection,procedureId:item.procedureId};});
  const executions=procedures.map(p=>{const items=selections.filter(x=>x.procedureId===p.id);if(quote&&!items.length)fail('Selecione um item aprovado para cada procedimento deste atendimento.');const sessions=quote?items.reduce((n,x)=>n+x.sessions,0):1;integer(sessions,1,1000,'Sessões do procedimento');const materialCost=usage.filter(x=>x.procedureId===p.id).reduce((n,x)=>n+x.cost,0),baseCost=money(p.cost*sessions);return{procedureId:p.id,procedureVersion:p.version,procedureSnapshot:clone(p),sessions,materialCost,baseCost,actualCost:money(baseCost+materialCost)};});
  const sessions=executions[0].sessions,materialCost=usage.reduce((n,x)=>n+x.cost,0),actualCost=money(executions.reduce((n,x)=>n+x.actualCost,0)),price=money(procedures.reduce((n,p)=>n+p.price,0)),visitBills=(s.bills||[]).filter(b=>b.visitId===visit.id&&!b.cancelledAt);let bill;
  if(quote){bill=requireItem(s.bills,quote.billId,'Cobrança da proposta');if(bill.cancelledAt||bill.patientId!==visit.patientId||bill.total!==quote.total||bill.quoteId!==quote.id)fail('Cobrança da proposta incompatível. Revise o financeiro.');if(visitBills.some(b=>b.id!==bill.id))fail('A consulta já possui outra cobrança. Reconcilie antes de vincular o orçamento.');}
  else {if(visitBills.length>1)fail('A consulta tem cobranças múltiplas. Reconcilie o financeiro.');bill=visitBills[0];if(bill&&(bill.patientId!==visit.patientId||bill.total!==price||bill.quoteId))fail('A cobrança existente é incompatível com os procedimentos. Corrija o vínculo financeiro antes de concluir.');if(!bill){bill={id:input.operationId+':bill',patientId:visit.patientId,visitId:visit.id,date:visit.date,description:procedures.map(p=>p.name).join(' + '),total:price,cost:actualCost,costKind:'realizado'};s.bills.push(bill);}}
  const received=(s.payments||[]).filter(p=>p.billId===bill.id&&!p.reversedAt).reduce((n,p)=>n+p.amount,0);if(received>bill.total||received<0)fail('Recebimentos incompatíveis com a cobrança. Revise o financeiro.');
  for(const [lotId,units] of totals){const lot=requireItem(s.stockLots,lotId,'Lote');lot.balanceUnits-=units;lot.version++;s.stockMovements.push({id:input.operationId+':stock:'+lot.id,operationId:input.operationId,visitId:visit.id,lotId:lot.id,productId:lot.productId,type:'consumo',deltaUnits:-units,balanceAfter:lot.balanceUnits,unitCost:lot.unitCost,reason:'Conclusão da consulta',createdAt:now});}
  if(quote){const allocations=executions.flatMap(e=>allocateExecutionCost(e.actualCost,selections.filter(x=>x.procedureId===e.procedureId)));for(const [index,a]of allocations.entries())s.quoteSessionUses.push({id:input.operationId+':session'+(allocations.length===1?'':':'+index),operationId:input.operationId,quoteId:quote.id,itemId:a.itemId,visitId:visit.id,patientId:visit.patientId,sessions:a.sessions,cost:a.cost,procedureId:a.procedureId,createdAt:now});applyQuoteExecutionCosts(s,quote,bill);}
  else {bill.cost=actualCost;bill.actualCost=actualCost;bill.costKind='realizado';}
  visit.procedureId=procedure.id;visit.procedureVersion=procedure.version;visit.procedureSnapshot=clone(procedure);visit.recordMode=procedure.recordMode||'injectable';visit.status='concluido';visit.lockedAt=now;visit.completedAt=now;visit.completionOperationId=input.operationId;visit.billId=bill.id;visit.quoteId=quote?.id||null;visit.consumptions=usage;visit.procedureExecutions=clone(executions);visit.actualCost=actualCost;visit.addenda=visit.addenda||[];
  visit.completionSnapshot={patientId:visit.patientId,date:visit.date,service:visit.service,notes:visit.notes,photos:clone(visit.photos||[]),maps:clone(visit.maps||{}),procedure:clone(procedure),procedureExecutions:clone(executions),consumptions:clone(usage),actualCost,billId:bill.id,quoteId:quote?.id||null,sessions,quoteItems:selectedItems};
  if(appointment){appointment.status='concluido';for(const expected of s.expectedReturns)if(expected.appointmentId===appointment.id&&expected.status==='agendado')expected.status='concluido';}
  const returnDate=procedureReturnDate(visit.date,procedure);for(const [index,p]of procedures.entries()){const date=procedureReturnDate(visit.date,p);if(date){const rule=procedureReturnRule(p);s.expectedReturns.push({id:input.operationId+':return'+(index?':'+index:''),patientId:visit.patientId,visitId:visit.id,sourceVisitId:visit.id,procedureId:p.id,date,days:Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(visit.date+'T12:00:00Z'))/86400000),returnInterval:rule.interval,returnUnit:rule.unit,status:'previsto',createdAt:now,operationId:input.operationId});}}
  return{visitId:visit.id,billId:bill.id,actualCost,materialCost,returnDate};
}));}
export function addVisitAddendum(state,input){return atomic(state,s=>operation(s,input,'visit-addendum',{visitId:input.visitId,text:input.text},now=>{const visit=requireItem(s.visits,input.visitId,'Consulta');if(visit.status!=='concluido')fail('Use o registro da consulta enquanto ela estiver em aberto.');const addendum={id:input.operationId,createdAt:now,text:text(input.text,8000,'o adendo'),kind:'adendo-local'};visit.addenda=visit.addenda||[];visit.addenda.push(addendum);return addendum;}));}
