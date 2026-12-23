import {recycleDeleteButton} from './recycle-ui.mjs';
import {multipleQuoteHTML,updateMultipleQuote,extractMultipleQuote,peekMultipleQuote} from './operations-completion-quote.mjs';
import {dateKey,cents as strictCents} from './domain.mjs';
// Aceita também o ponto de milhar digitado à brasileira ("1.200,00"); o restante segue a regra estrita.
const cents=value=>{const text=String(value??'').trim();return strictCents(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(text)?text.replace(/\./g,''):text);};
import {parseMoney,parseUnits,unitsText,bpsText,decimalText,discountFromAmount,discountFromTotal,unitPriceForTotal,lineValue,compareToTable,marginOf,moneyText} from './calc-helpers.mjs';
import {isConnected} from './runtime-store.mjs';
import {saveExpense,payExpense} from './finance-domain.mjs';
import {professionalBrand,attendingProfessionals,professionalName,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';
import {currentProfessional,isTeam,lockedDoctorId,activeClinicDoctorId} from './team-identity.mjs';
import {projectDoctorWorkspace} from './doctor-workspace.mjs';
const formatPhoneBR=raw=>{const d=String(raw||'').replace(/\D/g,''),local=d.startsWith('55')&&d.length>=12?d.slice(2):d;return local.length===11?`(${local.slice(0,2)}) ${local.slice(2,7)}-${local.slice(7)}`:local.length===10?`(${local.slice(0,2)}) ${local.slice(2,6)}-${local.slice(6)}`:String(raw||'').trim();};
const modeText=(local,connected)=>isConnected()?connected:local;
// The main consent is already required. Hide only its redundant checkbox,
// retaining prior additional selections so changing the main term loses no ID.
export function syncProcedureDocumentSelection(form){
 if(form?.dataset?.opForm!=='procedure-save'||typeof form.querySelectorAll!=='function')return;
 const principal=form.elements?.consentTemplateId?.value||'';
 for(const row of form.querySelectorAll('[data-procedure-document]')){
  const input=row.querySelector('input[type="checkbox"]'),included=input.value===principal;
  row.querySelector('[data-preserved-requirement]')?.remove();
  input.hidden=included;input.disabled=included;
  row.querySelector('[data-principal-note]').hidden=!included;
  if(included&&input.checked){const retained=form.ownerDocument.createElement('input');retained.type='hidden';retained.name=input.name;retained.value=input.value;retained.dataset.preservedRequirement='true';row.append(retained);}
 }
}
import {PRODUCT_UNITS,stockUnits,stockQuantity,lineCost,productUnitCost,procedureReturnRule,suggestFefoLots,saveProduct,saveProcedure,setCatalogActive,receiveLot,editLot,adjustStock,saveQuote,approveQuote,cancelQuote,remainingSessions,deliverQuoteProduct,reverseQuoteProductDelivery,quoteProductDeliveryBalance,completeVisit,addVisitAddendum,visitMarkings,visitProcedureSnapshots,quoteTotals,validateQuoteItem} from './operations-domain.mjs';
// Integração: renderOperationsPage(route,state) + mountOperations(host,context).
// context: getState()=>state atual; mutate(fn)=>Promise<state> que chama commit e atualiza
// o estado do app; notify(message,isError); render()=>Promise; route opcional.
// Para a consulta: inserir renderVisitOperations(state,visitId), montar no mesmo host.
// documentTemplates: [{id,name/title,active}], documentCheck(state,visit,requiredIds).
// mount retorna cleanup; não persiste fora de context.mutate e não altera notas/mapas.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unesc=value=>String(value??'').replace(/&(?:quot|#39|lt|gt|amp);/g,m=>({'&quot;':'"','&#39;':"'",'&lt;':'<','&gt;':'>','&amp;':'&'}[m]));
const moneyFormatter=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const numberFormatter=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:4});
const civilDayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const money=value=>moneyFormatter.format(value/100);
const number=value=>numberFormatter.format(value);
const day=value=>value?String(value).split('-').reverse().join('/'):'—';
const uid=()=>crypto.randomUUID();
function civilDay(iso){if(!iso||!Number.isFinite(Date.parse(iso)))return null;const parts=Object.fromEntries(civilDayFormatter.formatToParts(new Date(iso)).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;}
function daysBetween(fromDay,toDay){return Math.round((Date.parse(toDay+'T12:00:00Z')-Date.parse(fromDay+'T12:00:00Z'))/86400000);}

// Procedimentos padrão da clínica, cada um ligado ao seu termo. Preço começa em zero e deve ser definido no Catálogo.
export const STANDARD_PROCEDURES=Object.freeze([
 ['amj-proc-toxina','Toxina botulínica','Injetáveis','✦','injectable',30,'amj-termo-toxina-20261016'],
 ['amj-proc-retorno-toxina','Retorno / Revisão de toxina botulínica (15 dias)','Retornos','↺','injectable',20,'amj-termo-toxina-20261016'],
 ['amj-proc-preenchimento','Preenchimento com ácido hialurônico','Injetáveis','✦','injectable',60,'amj-termo-preenchimento-20261016'],
 ['amj-proc-labial','Preenchimento labial','Injetáveis','✦','injectable',60,'amj-termo-labial-20261016'],
 ['amj-proc-full-face','Preenchimento facial full face','Injetáveis','✦','injectable',90,'amj-termo-full-face-20261016'],
 ['amj-proc-rinomodelacao','Rinomodelação','Injetáveis','✦','injectable',60,'amj-termo-rinomodelacao-20261016'],
 ['amj-proc-bioestimulador','Bioestimulador de colágeno','Injetáveis','✦','injectable',60,'amj-termo-bioestimuladores-20261016'],
 ['amj-proc-fios-pdo','Fios de PDO','Injetáveis','✦','injectable',60,'amj-termo-fios-pdo-20261016'],
 ['amj-proc-fios-silhouette','Fios Silhouette','Injetáveis','✦','injectable',60,'amj-termo-fios-silhouette-20261016'],
 ['amj-proc-hialuronidase','Hialuronidase','Injetáveis','✦','injectable',30,'amj-termo-hialuronidase-20261016'],
 ['amj-proc-skinbooster','Skinbooster','Injetáveis','✦','injectable',45,'amj-termo-skinbooster-20261112'],
 ['amj-proc-intradermoterapia','Intradermoterapia','Injetáveis','✦','injectable',30,'amj-termo-intradermoterapia-20261112'],
 ['amj-proc-peeling','Peeling químico superficial','Pele','◇','simple',45,'amj-termo-peeling-quimico-20261112'],
 ['amj-proc-microagulhamento','Microagulhamento facial e capilar','Pele','◇','simple',60,'amj-termo-microagulhamento-20261112'],
 ['amj-proc-intramuscular','Aplicação intramuscular com prescrição','Aplicações','✚','simple',15,'amj-termo-intramuscular-20261116'],
].map(([id,name,category,emoji,recordMode,duration,consentTemplateId])=>Object.freeze({id,name,category,emoji,recordMode,duration,consentTemplateId})));
const foldName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
/** Padrões que ainda não existem (por id ou por nome igual) e cujo termo já está nos modelos da clínica. */
export function missingStandardProcedures(state,doctorId=activeClinicDoctorId(state)){
  const scoped=doctorId?projectDoctorWorkspace(state,doctorId):state;
  const have=new Set((scoped.procedures||[]).flatMap(p=>[p.id,foldName(p.name)]));
  const templates=new Set((state.documentTemplates||[]).filter(t=>t.kind==='termo').map(t=>t.id));
  const names=(scoped.procedures||[]).map(p=>foldName(p.name));
  const prefix=doctorId&&doctorId!==DEFAULT_PROFESSIONAL_ID?`${doctorId}:`:'';
  return STANDARD_PROCEDURES
    .filter(p=>!have.has(prefix+p.id)&&!have.has(p.id)&&!names.some(n=>n===foldName(p.name)||n.startsWith(foldName(p.name)+' '))&&templates.has(p.consentTemplateId))
    .map(p=>({...p,id:prefix+p.id,...(doctorId?{professionalId:doctorId}:{})}));
}

const attr=(name,value)=>`${name}="${esc(value)}"`;
const input=(name,label,value='',type='text',extra='')=>`<label class="op-field"><span>${esc(label)}</span><input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const select=(name,label,options,selected='',extra='')=>`<label class="op-field"><span>${esc(label)}</span><select name="${name}" ${extra}>${options.map(x=>`<option value="${esc(x.value)}" ${x.value===selected?'selected':''} ${x.disabled?'disabled':''} ${x.extra||''}>${esc(x.label)}</option>`).join('')}</select></label>`;
const textarea=(name,label,value='',max=4000)=>`<label class="op-field"><span>${esc(label)}</span><textarea name="${name}" maxlength="${max}" rows="3">${esc(value)}</textarea></label>`;
const button=(label,action,id='',extra='',className='secondary')=>`<button type="button" class="${className}" data-op="${action}" data-id="${esc(id)}" ${extra}>${label}</button>`;
const MAX_EXTRA_MATERIALS=30;
const MAX_SUPPLIES_PER_ITEM=12;
const empty=message=>`<p class="op-empty">${esc(message)}</p>`;
const pill=(label,tone='')=>`<span class="op-status ${tone}">${esc(label)}</span>`;
const heading=(title,intro,actions='')=>`<div class="page-heading"><div><p class="eyebrow">OPERAÇÃO DA CLÍNICA</p><h1>${title}</h1><p class="subtitle">${intro}</p></div><div class="op-actions">${actions}</div></div>`;
const options=(items,label=x=>x.name)=>items.filter(x=>x.active!==false).slice().sort((a,b)=>String(label(a)).localeCompare(String(label(b)),'pt-BR')).map(x=>({value:x.id,label:label(x)}));
const packageLabel=p=>p.packageQuantity==null?'Quantidade por embalagem não informada':`${number(p.packageQuantity)} ${p.unit} por embalagem`;
const minStockLabel=p=>p.minStock==null?'':`Estoque mínimo: ${number(p.minStock)} ${p.unit}`;
const decimal=centavos=>(centavos/100).toFixed(2).replace('.',',');
function marginText(q){return q.margin===null?'Sem margem calculável':`${number(q.margin)}% de contribuição estimada`;}

function validProductStockUnits(s,productId,today=dateKey()){
  return (s.stockLots||[]).filter(l=>l.productId===productId&&l.active!==false&&l.balanceUnits>0&&l.expiry>=today).reduce((n,l)=>n+l.balanceUnits,0);
}
function validFefoLots(s,{unit='',productId='',today=dateKey()}={}){
  const products=new Map((s.products||[]).map(p=>[p.id,p]));
  return (s.stockLots||[]).filter(l=>{
    if(l.active===false||l.balanceUnits<=0||l.expiry<today)return false;
    const p=products.get(l.productId);if(!p||p.active===false||p.unit!==l.unit)return false;
    if(unit&&l.unit!==unit)return false;
    if(productId&&l.productId!==productId)return false;
    return true;
  }).slice().sort((a,b)=>a.expiry.localeCompare(b.expiry)||(a.balanceUnits-b.balanceUnits)||String(products.get(a.productId)?.name||'').localeCompare(String(products.get(b.productId)?.name||''),'pt-BR')||String(a.code||'').localeCompare(String(b.code||''),'pt-BR')||a.id.localeCompare(b.id));
}
function lotOptionLabel(s,lot){
  const p=(s.products||[]).find(x=>x.id===lot.productId),brand=p?.brand?` (${p.brand})`:'';
  return `${p?.name||'?'}${brand} · lote ${lot.code} · saldo ${number(stockQuantity(lot.balanceUnits))} ${lot.unit} · validade ${day(lot.expiry)}`;
}
function lotInitialUnits(s,lot){
  return lot.initialUnits??(s.stockMovements||[]).find(m=>m.lotId===lot.id&&m.type==='entrada')?.deltaUnits??lot.balanceUnits;
}
function lotFirstUseDate(s,lotId){
  let earliest=null;
  for(const m of s.stockMovements||[]){
    if(m.lotId!==lotId||!(m.deltaUnits<0)||!m.createdAt)continue;
    if(!earliest||String(m.createdAt)<String(earliest))earliest=m.createdAt;
  }
  return earliest?civilDay(earliest)||String(earliest).slice(0,10):null;
}
export function lotVialSummary(s,lot){
  const product=(s.products||[]).find(p=>p.id===lot.productId),initial=lotInitialUnits(s,lot),balance=lot.balanceUnits,firstUse=lotFirstUseDate(s,lot.id);
  const packUnits=product?.packageQuantity!=null?stockUnits(product.packageQuantity):null;
  if(balance<=0)return{isOpen:false,closedCount:0,firstUse,text:initial>0?`Esgotado (entrada de ${number(stockQuantity(initial))} ${lot.unit})`:'Sem saldo'};
  if(packUnits&&packUnits>0){
    const remainder=balance%packUnits,closedCount=Math.floor(balance/packUnits);
    if(remainder>0){
      const pct=Math.round(remainder/packUnits*100);
      return{isOpen:true,remainingUnits:remainder,capacityUnits:packUnits,pct,closedCount,firstUse,text:`Frasco em uso: Restam ${number(stockQuantity(remainder))} ${lot.unit} de ${number(stockQuantity(packUnits))} ${lot.unit} (${pct}%)${closedCount>0?` · +${closedCount} ${closedCount===1?'frasco fechado':'frascos fechados'}`:''}${firstUse?` · Aberto em ${day(firstUse)}`:''}`};
    }
    const usedPacks=initial>balance?Math.floor((initial-balance)/packUnits):0;
    return{isOpen:false,closedCount,firstUse,text:`${closedCount} ${closedCount===1?'embalagem fechada':'embalagens fechadas'} de ${number(stockQuantity(packUnits))} ${lot.unit}${usedPacks>0?` (${usedPacks} já utilizada${usedPacks===1?'':'s'})`:''}`};
  }
  if(initial>0&&balance<initial){
    const pct=Math.round(balance/initial*100);
    return{isOpen:true,remainingUnits:balance,capacityUnits:initial,pct,closedCount:0,firstUse,text:`Frasco em uso: Restam ${number(stockQuantity(balance))} ${lot.unit} de ${number(stockQuantity(initial))} ${lot.unit} (${pct}%)${firstUse?` · Aberto em ${day(firstUse)}`:''}`};
  }
  return{isOpen:false,closedCount:0,firstUse:null,text:`Intacto (${number(stockQuantity(balance))} ${lot.unit})`};
}
function lotStatus(lot,today=dateKey()){
  if(lot.expiry<today)return lot.balanceUnits>0?pill('Vencido com saldo · descartar','danger'):pill('Vencido · sem saldo');
  if(lot.balanceUnits<=0)return pill('Sem saldo');
  const dLeft=daysBetween(today,lot.expiry);
  if(dLeft===0)return pill('Vence hoje','danger');
  if(dLeft<=30)return pill(`Vence em ${dLeft} ${dLeft===1?'dia':'dias'}`,'danger');
  if(dLeft<=60)return pill(`Vence em ${dLeft} dias`,'warn');
  return `${pill('Disponível','good')}<small>Vence em ${dLeft} dias</small>`;
}

export function stockExecutiveMetrics(s,today=dateKey()){
  const lots=s.stockLots||[],products=(s.products||[]).filter(p=>p.active!==false);
  const validLots=lots.filter(l=>l.active!==false&&l.balanceUnits>0&&l.expiry>=today);
  const validValue=validLots.reduce((n,l)=>n+lineCost(l.unitCost,l.balanceUnits),0);
  const validProductIds=new Set(validLots.map(l=>l.productId));
  let exp30=0,exp60=0,expiredWithBalance=0,openVials=0;
  for(const l of lots){
    if(l.active===false||l.balanceUnits<=0)continue;
    if(l.expiry<today){expiredWithBalance++;continue;}
    const dLeft=daysBetween(today,l.expiry);
    if(dLeft<=30)exp30++;else if(dLeft<=60)exp60++;
    if(lotVialSummary(s,l).isOpen)openVials++;
  }
  let belowMin=0,zeroStock=0,configuredMin=0;
  for(const p of products){
    const avail=validProductStockUnits(s,p.id,today);
    if(avail<=0)zeroStock++;
    if(p.minStock!=null){configuredMin++;if(avail<stockUnits(p.minStock))belowMin++;}
  }
  return{validValue,validLotsCount:validLots.length,validProductsCount:validProductIds.size,exp30,exp60,expiredWithBalance,attentionTotal:exp30+exp60+expiredWithBalance,belowMin,zeroStock,configuredMin,openVials};
}
function renderStockExecutiveCards(s,today=dateKey()){
  const m=stockExecutiveMetrics(s,today);
  return `<section class="stock-kpi-grid" aria-label="Resumo executivo do estoque">
    <article class="stock-kpi featured"><span>Valor em estoque válido</span><strong>${money(m.validValue)}</strong><small>${m.validLotsCount} ${m.validLotsCount===1?'lote válido':'lotes válidos'} · ${m.validProductsCount} ${m.validProductsCount===1?'produto':'produtos'}</small></article>
    <article class="stock-kpi ${m.expiredWithBalance||m.exp30?'alert':m.exp60?'warn':''}"><span>Atenção ao vencimento</span><strong>${m.attentionTotal} ${m.attentionTotal===1?'lote':'lotes'}</strong><small>${m.exp30} em ≤30d · ${m.exp60} em 31–60d · ${m.expiredWithBalance} ${m.expiredWithBalance===1?'vencido com saldo':'vencidos com saldo'}</small></article>
    <article class="stock-kpi ${m.belowMin?'alert':m.zeroStock?'warn':''}"><span>Reposição / Abaixo do mínimo</span><strong>${m.belowMin} ${m.belowMin===1?'produto':'produtos'}</strong><small>${m.zeroStock} ${m.zeroStock===1?'ativo sem saldo':'ativos sem saldo'}${m.configuredMin?` · ${m.configuredMin} com mínimo definido`:' · defina o mínimo em Produtos'}</small></article>
    <article class="stock-kpi"><span>Frascos abertos / Lotes ativos</span><strong>${m.openVials} ${m.openVials===1?'frasco em uso':'frascos em uso'}</strong><small>${m.validLotsCount} ${m.validLotsCount===1?'lote ativo disponível':'lotes ativos disponíveis'}</small></article>
  </section>`;
}

export function renderOperationsPage(route,state,options={}){if(route==='catalogo')return catalogPage(state,catalogView,options);if(route==='orcamentos')return quotesPage(state,options);return '';}
const catalogView={section:'overview',query:'',status:'all',stockMode:'lots'};
const catalogSections={procedures:{title:'Procedimentos',intro:'Valores, duração, insumos padrão e registro de cada atendimento.',add:'Adicionar procedimento',action:'procedure-new',icon:'✦'},products:{title:'Produtos',intro:'Produtos, embalagens, estoque mínimo e custos por unidade.',add:'Adicionar produto',action:'product-new',icon:'◈'},stock:{title:'Estoque',intro:'Visão executiva, frascos abertos, ordem de vencimento e rastreabilidade por lote.',add:'Novo lote',action:'lot-new',icon:'▤'}};
const recordLabels={injectable:'Com aplicação injetável',non_injectable:'Sem aplicação injetável',simple:'Registro simples'};
const useLabels={applied:'Aplicado no paciente',material:'Material usado no atendimento'};
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
export function filterCatalog(s,section,query='',status='all'){
  const today=dateKey(),products=s.products||[],items=section==='procedures'?s.procedures||[]:section==='products'?products:s.stockLots||[],needle=fold(query.trim());
  return items.filter(x=>{
    if(section==='stock'){
      if(status==='available'&&(x.balanceUnits<=0||x.expiry<today))return false;
      if(status==='expiring'&&(x.balanceUnits<=0||x.expiry<today||daysBetween(today,x.expiry)>60))return false;
      if(status==='open'&&!(x.balanceUnits>0&&x.expiry>=today&&lotVialSummary(s,x).isOpen))return false;
      if(status==='expired'&&x.expiry>=today)return false;
      if(status==='empty'&&x.balanceUnits>0)return false;
    }else{
      if(status==='active'&&x.active===false)return false;
      if(status==='inactive'&&x.active!==false)return false;
    }
    const product=section==='stock'?products.find(p=>p.id===x.productId):null;
    return !needle||fold([x.name,x.category,x.brand,x.code,x.supplier,product?.name,product?.brand].filter(Boolean).join(' ')).includes(needle);
  });
}
function filterStockByProduct(s,query='',status='all',today=dateKey()){
  const needle=fold(query.trim()),lots=s.stockLots||[];
  return (s.products||[]).filter(p=>{
    const pLots=lots.filter(l=>l.productId===p.id&&l.active!==false);
    if(p.active===false&&!pLots.length)return false;
    const validUnits=validProductStockUnits(s,p.id,today),hasExpiredWithBalance=pLots.some(l=>l.expiry<today&&l.balanceUnits>0);
    const hasExpiring=pLots.some(l=>l.balanceUnits>0&&l.expiry>=today&&daysBetween(today,l.expiry)<=60);
    const hasOpen=pLots.some(l=>l.balanceUnits>0&&l.expiry>=today&&lotVialSummary(s,l).isOpen);
    const belowMin=p.minStock!=null&&validUnits<stockUnits(p.minStock);
    if(status==='available'&&validUnits<=0)return false;
    if(status==='low'&&!belowMin)return false;
    if(status==='expiring'&&!hasExpiring)return false;
    if(status==='open'&&!hasOpen)return false;
    if(status==='expired'&&!hasExpiredWithBalance)return false;
    if(status==='empty'&&validUnits>0)return false;
    return !needle||fold([p.name,p.brand,p.unit,...pLots.map(l=>`${l.code} ${l.supplier||''}`)].filter(Boolean).join(' ')).includes(needle);
  });
}
function returnLabel(p){const {interval,unit}=procedureReturnRule(p);return interval?`Retorno em ${interval} ${unit==='months'?(interval===1?'mês':'meses'):(interval===1?'dia':'dias')}`:'Sem retorno configurado';}
function catalogStatusButton(kind,item){return button(item.active===false?'Reativar':'Inativar','catalog-status',item.id,`data-kind="${kind}"`,'catalog-text-button');}
function movementPatientName(s,m){
  if(m.visitId){const v=(s.visits||[]).find(x=>x.id===m.visitId);return (s.patients||[]).find(p=>p.id===v?.patientId)?.name||'';}
  if(m.deliveryId){const d=(s.quoteProductDeliveries||[]).find(x=>x.id===m.deliveryId);return (s.patients||[]).find(p=>p.id===d?.patientId)?.name||'';}
  if(m.quoteId){const q=(s.quotes||[]).find(x=>x.id===m.quoteId);return (s.patients||[]).find(p=>p.id===q?.patientId)?.name||'';}
  return '';
}
function stockHistory(s){
  const lots=s.stockLots||[],products=s.products||[],movements=s.stockMovements||[];
  return `<details class="card catalog-history"><summary>Histórico do estoque <span>${movements.length} movimentos</span></summary><p class="op-note">Cada entrada, consumo, entrega e ajuste é preservado com lote, produto e paciente.</p><div class="op-actions">${button('Exportar histórico CSV','stock-export')}${button('Exportar posição atual (CSV)','stock-position-export')}</div>${movements.length?`<div class="table-wrap"><table><thead><tr><th>Data / lote</th><th>Produto / paciente</th><th>Movimento</th><th>Saldo após</th><th>Motivo</th></tr></thead><tbody>${movements.slice().reverse().slice(0,100).map(x=>{const lot=lots.find(l=>l.id===x.lotId),prod=products.find(p=>p.id===(x.productId||lot?.productId)),patientName=movementPatientName(s,x);return`<tr><td>${esc(new Date(x.createdAt).toLocaleString('pt-BR'))}<small>Lote ${esc(lot?.code||x.lotId)}</small></td><td><strong>${esc(prod?.name||'Produto')}</strong>${patientName?`<small>Paciente: ${esc(patientName)}</small>`:''}</td><td>${x.deltaUnits>0?'+':''}${number(stockQuantity(x.deltaUnits))} ${esc(lot?.unit||prod?.unit||'')}<small>${esc(x.type)}</small></td><td>${number(stockQuantity(x.balanceAfter))} ${esc(lot?.unit||prod?.unit||'')}</td><td>${esc(x.reason)}</td></tr>`;}).join('')}</tbody></table></div><p class="op-note">Exibidos os últimos 100 movimentos.</p>`:empty('As movimentações aparecerão aqui.')}</details>`;
}

function procedureDefaultSuppliesText(s,proc){
  if(!proc.defaultSupplies?.length)return '';
  const products=s.products||[];
  return proc.defaultSupplies.map(sup=>{const p=products.find(x=>x.id===sup.productId);return `${p?.name||'Produto'} (${number(sup.quantity)} ${sup.unit})`;}).join(' + ');
}

export function renderCatalogList(rawState,view,options={}){
  const activeId=options?.doctorId!==undefined?options.doctorId:activeClinicDoctorId(rawState,options);
  const s=activeId?projectDoctorWorkspace(rawState,activeId):rawState;
  const section=view.section,today=dateKey();
  if(section==='stock'&&view.stockMode==='products'){
    const items=filterStockByProduct(s,view.query,view.status,today);
    if(!items.length)return empty('Nenhum produto encontrado para este filtro de estoque.');
    const lots=s.stockLots||[];
    const rows=items.slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(p=>{
      const pLots=lots.filter(l=>l.productId===p.id&&l.active!==false);
      const validLots=pLots.filter(l=>l.balanceUnits>0&&l.expiry>=today).sort((a,b)=>a.expiry.localeCompare(b.expiry)||(a.balanceUnits-b.balanceUnits));
      const expiredBalanceLots=pLots.filter(l=>l.balanceUnits>0&&l.expiry<today);
      const validUnits=validLots.reduce((n,l)=>n+l.balanceUnits,0);
      const validValue=validLots.reduce((n,l)=>n+lineCost(l.unitCost,l.balanceUnits),0);
      const belowMin=p.minStock!=null&&validUnits<stockUnits(p.minStock);
      const nextLot=validLots[0]||null;
      const openLot=validLots.find(l=>lotVialSummary(s,l).isOpen);
      const openSummary=openLot?lotVialSummary(s,openLot):null;
      const statusBadge=belowMin?pill('Abaixo do mínimo · repor','danger'):validUnits<=0?pill('Sem saldo válido'):pill('Estoque em dia','good');
      return `<tr>
        <td><strong>${esc(p.name)}</strong><small>${esc(p.brand||'Sem marca informada')} · ${esc(packageLabel(p))}</small>${p.minStock!=null?`<small>Estoque mínimo: ${number(p.minStock)} ${esc(p.unit)}</small>`:''}${statusBadge}</td>
        <td><strong>${number(stockQuantity(validUnits))} ${esc(p.unit)}</strong><small>${validLots.length} ${validLots.length===1?'lote válido':'lotes válidos'}</small>${openSummary?`<small class="stock-vial-note">${esc(openSummary.text)}</small>`:''}</td>
        <td>${nextLot?`${day(nextLot.expiry)} · lote ${esc(nextLot.code)}<br>${lotStatus(nextLot,today)}`:'<span class="op-muted">Nenhum lote válido</span>'}${expiredBalanceLots.length?`<small class="stock-expired-alert">${expiredBalanceLots.length} ${expiredBalanceLots.length===1?'lote vencido com saldo':'lotes vencidos com saldo'} · descartar</small>`:''}</td>
        <td><strong>${money(validValue)}</strong><small>Ref. catálogo: ${money(p.unitCost)} / ${esc(p.unit)}</small></td>
        <td><div class="catalog-row-actions">${p.active!==false?button('+ Novo lote','lot-new','',`data-product-id="${esc(p.id)}"`,'primary'):''}${pLots.length?button('Ver lotes','stock-filter-product',p.name):''}${button('Editar produto','product-edit',p.id,'','catalog-text-button')}</div></td>
      </tr>`;
    }).join('');
    return `<p class="catalog-result-count" role="status">${items.length} ${items.length===1?'produto':'produtos'}</p><div class="table-wrap"><table><thead><tr><th>Produto / marca</th><th>Saldo válido somado</th><th>Próximo vencimento</th><th>Valor em estoque</th><th>Ações</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  const items=filterCatalog(s,section,view.query,view.status);
  if(!items.length)return empty('Nenhum registro encontrado. Confira a busca e o filtro ou adicione um cadastro.');
  let columns,rows;
  if(section==='procedures'){
    columns=['Procedimento','Preço / custo por sessão','Duração / retorno','Registro','Ações'];
    rows=items.map(x=>{const defaultText=procedureDefaultSuppliesText(s,x);return `<tr><td><div class="catalog-name"><span class="catalog-emoji" aria-hidden="true">${esc(x.emoji||'✦')}</span><div><strong>${esc(x.name)}</strong><small>${esc(x.category||'Sem categoria')} · ${x.active===false?'Inativo':'Ativo'}</small>${defaultText?`<small class="catalog-supplies-note">Insumo padrão: ${esc(defaultText)}</small>`:''}</div></div></td><td>${money(x.price)}<small>Custo adicional ${money(x.cost)}</small>${x.price<x.cost?pill('Preço abaixo do custo','danger'):''}</td><td>${x.duration?`${x.duration} min`:'Livre'}<small>${esc(returnLabel(x))}</small></td><td>${esc(recordLabels[x.recordMode||'injectable'])}${x.consentTemplateId?'<small>Termo específico vinculado</small>':''}</td><td><div class="catalog-row-actions">${button('Editar','procedure-edit',x.id)}${catalogStatusButton('procedure',x)}${recycleDeleteButton('procedures',x.id)}</div></td></tr>`;}).join('');
  }else if(section==='products'){
    columns=['Produto / marca','Unidade','Custo por unidade','Utilização','Ações'];
    rows=items.map(x=>{const minLabel=minStockLabel(x),avail=validProductStockUnits(s,x.id,today),below=x.active!==false&&x.minStock!=null&&avail<stockUnits(x.minStock);return `<tr><td><strong>${esc(x.name)}</strong><small>${esc(x.brand||'Sem marca informada')} · ${x.active===false?'Inativo':'Ativo'}</small><small class="catalog-package">${esc(packageLabel(x))}${minLabel?' · '+esc(minLabel):''}</small>${below?pill('Abaixo do mínimo','danger'):''}</td><td>${esc(x.unit)}</td><td>${money(x.unitCost)} / ${esc(x.unit)}<small>Saldo válido: ${number(stockQuantity(avail))} ${esc(x.unit)}</small></td><td>${esc(useLabels[x.usage||'applied'])}</td><td><div class="catalog-row-actions">${x.active!==false?button('+ Novo lote','lot-new','',`data-product-id="${esc(x.id)}"`):''}${button('Editar','product-edit',x.id)}${catalogStatusButton('product',x)}${recycleDeleteButton('products',x.id)}</div></td></tr>`;}).join('');
  }else{
    columns=['Produto / lote','Validade','Saldo / rendimento','Fornecedor','Ações'];
    const sortedLots=items.slice().sort((a,b)=>{
      const aHas=a.balanceUnits>0?0:1,bHas=b.balanceUnits>0?0:1;
      if(aHas!==bHas)return aHas-bHas;
      return a.expiry.localeCompare(b.expiry)||(a.balanceUnits-b.balanceUnits)||String(a.code||'').localeCompare(String(b.code||''),'pt-BR');
    });
    rows=sortedLots.map(x=>{
      const prod=(s.products||[]).find(p=>p.id===x.productId),vial=lotVialSummary(s,x);
      return `<tr><td><strong>${esc(prod?.name||'Produto indisponível')}</strong>${prod?.brand?`<small>${esc(prod.brand)}</small>`:''}<small>Lote ${esc(x.code)} · custo ${money(x.unitCost)} / ${esc(x.unit)}</small></td><td>${day(x.expiry)}<br>${lotStatus(x,today)}</td><td><strong>${number(stockQuantity(x.balanceUnits))} ${esc(x.unit)}</strong><small class="${vial.isOpen?'stock-vial-note':''}">${esc(vial.text)}</small><small>Valor do saldo: ${money(lineCost(x.unitCost,x.balanceUnits))}</small></td><td>${esc(x.supplier||'Não informado')}</td><td><div class="catalog-row-actions">${button('Pacientes deste lote','lot-patients',x.id)}${prod?.active!==false?button('+ Novo lote','lot-new','',`data-product-id="${esc(x.productId)}"`,'catalog-text-button'):''}${button('Editar','lot-edit',x.id)}${button('Ajustar','lot-adjust',x.id,'','catalog-text-button')}${recycleDeleteButton('stockLots',x.id)}</div></td></tr>`;
    }).join('');
  }
  return `<p class="catalog-result-count" role="status">${items.length} ${items.length===1?'registro':'registros'}</p><div class="table-wrap"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
export function catalogPage(rawState,view=catalogView,options={}){const activeId=options?.doctorId!==undefined?options.doctorId:activeClinicDoctorId(rawState,options),s=activeId?projectDoctorWorkspace(rawState,activeId):rawState,current=catalogSections[view.section];
  if(!current)return `<div class="operations-root catalog-root" data-op-route="catalogo">${heading('Catálogo','Tudo o que você precisa para organizar os atendimentos.')}<div class="catalog-landing">${Object.entries(catalogSections).map(([key,c])=>{const list=key==='procedures'?s.procedures||[]:key==='products'?s.products||[]:s.stockLots||[],count=key==='stock'?list.length:list.filter(x=>x.active!==false).length;return `<button class="catalog-entry" type="button" data-op="catalog-open" data-id="${key}"><span class="catalog-entry-icon" aria-hidden="true">${c.icon}</span><span class="catalog-entry-copy"><strong>${c.title}</strong><span>${c.intro}</span><small>${count} ${key==='stock'?'lotes cadastrados':'cadastros ativos'}</small></span><span class="catalog-entry-arrow" aria-hidden="true">↗</span></button>`;}).join('')}</div><p class="catalog-local-note">${modeText('Versão em testes · dados de demonstração salvos neste navegador.','Gravações confirmadas no servidor da clínica.')}</p></div>`;
  const stockMode=view.stockMode||'lots';
  const filters=view.section==='stock'
    ?(stockMode==='products'
      ?[{value:'all',label:'Todos os produtos'},{value:'available',label:'Com saldo válido'},{value:'low',label:'Abaixo do mínimo'},{value:'open',label:'Com frasco em uso'},{value:'expiring',label:'Vencendo em até 60 dias'},{value:'expired',label:'Com lote vencido e saldo'},{value:'empty',label:'Sem saldo válido'}]
      :[{value:'all',label:'Todos os lotes'},{value:'available',label:'Com saldo e válidos'},{value:'open',label:'Frascos em uso'},{value:'expiring',label:'Vencendo em até 60 dias'},{value:'expired',label:'Vencidos'},{value:'empty',label:'Sem saldo'}])
    :[{value:'all',label:'Ativos e inativos'},{value:'active',label:'Somente ativos'},{value:'inactive',label:'Somente inativos'}];
  const stockHeader=view.section==='stock'?`${renderStockExecutiveCards(s)}<div class="stock-mode-bar"><div class="stock-mode-switch" role="group" aria-label="Modo de visualização do estoque">${button('Visão por Produto (somada)','stock-mode','products',`aria-pressed="${stockMode==='products'}"`,stockMode==='products'?'stock-mode-btn active':'stock-mode-btn')}${button('Visão por Lotes (ordem de vencimento)','stock-mode','lots',`aria-pressed="${stockMode!=='products'}"`,stockMode!=='products'?'stock-mode-btn active':'stock-mode-btn')}</div><div class="op-actions">${button('Exportar posição atual (CSV)','stock-position-export')}</div></div>`:'';
  return `<div class="operations-root catalog-root" data-op-route="catalogo"><nav class="catalog-nav" aria-label="Seções do catálogo">${button('← Catálogo','catalog-open','overview','','catalog-text-button')}${Object.entries(catalogSections).map(([key,c])=>button(c.title,'catalog-open',key,key===view.section?'aria-current="page"':'','catalog-tab')).join('')}</nav>${heading(current.title,current.intro,button('Atualizar','catalog-refresh')+button('Como cadastrar','catalog-help',view.section)+(view.section==='procedures'&&missingStandardProcedures(s,activeId).length?button('Adicionar procedimentos padrão ('+missingStandardProcedures(s,activeId).length+')','procedures-standard'):'')+(view.section==='stock'?button('Entrada rápida (nota)','lot-batch-new'):'')+button(current.add,current.action,'','','primary'))}${stockHeader}<section class="card catalog-list"><div class="catalog-toolbar">${input('catalogQuery','Buscar',view.query||'','search','data-catalog-search placeholder="Nome, categoria, marca ou lote…" autocomplete="off"')}${select('catalogStatus','Mostrar',filters,view.status||'all','data-catalog-filter')}</div><div data-catalog-list>${renderCatalogList(s,{...view,stockMode},{doctorId:''})}</div></section>${view.section==='stock'?stockHistory(s):'<p class="catalog-local-note">Inativar preserva o histórico. Use o filtro para localizar e reativar um cadastro.</p>'}</div>`;
}

const paymentLabels={pix:'Pix',credit_card:'Cartão de crédito',boleto:'Boleto'};
const quoteTitle=q=>q.title||'Orçamento';
const quoteValidity=q=>q.validUntil?'Válido até '+day(q.validUntil):'Validade não definida';
const quoteQuantity=item=>item.type==='product'?`${number(item.quantity)} ${item.unit||''}`:`${item.sessions} ${item.sessions===1?'sessão':'sessões'}`;
function quotePlannedSuppliesBadge(item){
  if(item.type==='product'||!item.plannedSupplies?.length)return '';
  const summary=item.plannedSupplies.map(s=>`${esc(s.productName)} · ${number(s.quantity)} ${esc(s.unit)}/sessão`).join(' + ');
  return `<small class="quote-planned-supplies">${item.plannedSupplies.length>1?'Ativos previstos':'Ativo previsto'}: ${summary}</small>`;
}
function quoteItemExecutionCell(s,q,item){
  if(item.type==='product'){
    if(q.status!=='aprovado')return q.status==='cancelado'?'Cancelado':'Não se aplica';
    const bal=quoteProductDeliveryBalance(s,q.id,item.id);
    const pct=bal.orderedUnits>0?Math.min(100,Math.round(bal.deliveredUnits/bal.orderedUnits*100)):0;
    return `<div class="quote-delivery-cell"><small class="quote-na-note">Sessões: Não se aplica</small><div class="quote-progress-text"><strong>${number(bal.delivered)} de ${number(bal.ordered)} ${esc(bal.unit)}</strong> entregues · <span>${number(bal.remaining)} ${esc(bal.unit)} restantes</span></div><div class="quote-progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${bal.ordered}" aria-valuenow="${bal.delivered}"><span style="width:${pct}%"></span></div><div class="quote-inline-actions">${bal.remainingUnits>0?button('Entregar / Dar baixa','quote-product-deliver',q.id,`data-item-id="${esc(item.id)}"`,'primary quote-mini-btn'):pill('Entrega concluída','good')}${bal.deliveredUnits>0?button('Entregas / Estornar','quote-view',q.id,'','catalog-text-button quote-mini-btn'):''}</div></div>`;
  }
  if(q.status==='cancelado')return 'Canceladas';
  if(q.status!=='aprovado')return 'Após aprovação';
  const rem=remainingSessions(s,q.id,item.id),total=item.sessions,done=Math.max(0,total-rem),pct=total>0?Math.min(100,Math.round(done/total*100)):0;
  const startBtn=rem>0?`<div class="quote-inline-actions"><button type="button" class="secondary quote-mini-btn" data-action="start-quote-visit" data-quote-id="${esc(q.id)}" data-item-id="${esc(item.id)}" data-patient-id="${esc(q.patientId)}" data-procedure-id="${esc(item.procedureId)}">Iniciar atendimento</button></div>`:'';
  return `<div class="quote-session-progress"><div class="quote-progress-text"><strong>${done} de ${total}</strong> ${total===1?'sessão realizada':'sessões realizadas'} · <span>${rem} ${rem===1?'disponível':'disponíveis'}</span></div><div class="quote-progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><span style="width:${pct}%"></span></div>${startBtn}</div>`;
}
function quotesPage(s,{patientId='',professionalId='',connected=isConnected()}={}){
 const lockedId=lockedDoctorId(s,{connected});
 const activeProfFilter=lockedId||professionalId||'';
 const quoteProf=q=>{const pat=(s.patients||[]).find(p=>p.id===q.patientId),bill=q.billId?(s.bills||[]).find(b=>b.id===q.billId):null;return q.professionalId||bill?.professionalId||pat?.professionalId||'';};
 const selectedPatient=patientId?(s.patients||[]).find(p=>p.id===patientId&&(!lockedId||!p.professionalId||p.professionalId===lockedId)):null;
 const missingPatient=Boolean(patientId&&!selectedPatient);
 const quotes=missingPatient?[]:(s.quotes||[]).filter(q=>{
   if(patientId&&q.patientId!==patientId)return false;
   if(activeProfFilter){const qp=quoteProf(q);if(qp&&qp!==activeProfFilter)return false;}
   return true;
 });
 const filterBanner=selectedPatient
   ?`<div class="op-patient-filter"><div><strong>Orçamentos de ${esc(selectedPatient.name)}</strong><span>Mostrando apenas as propostas desta paciente.</span></div><div class="op-actions"><a class="secondary" href="#paciente/${encodeURIComponent(selectedPatient.id)}">← Voltar ao prontuário</a><a class="subtle" href="#orcamentos">Ver todos os orçamentos</a></div></div>`
   :missingPatient
   ?`<div class="op-patient-filter"><div><strong>Paciente não encontrada</strong><span>O cadastro pode estar na lixeira ou indisponível.</span></div><a class="secondary" href="#orcamentos">Ver todos os orçamentos</a></div>`
   :'';
 const newButton=button('Novo orçamento','quote-new','',selectedPatient?`data-patient-id="${esc(selectedPatient.id)}"`:'','primary');
 const team=isTeam(s)&&!lockedId;
 return `<div class="operations-root quotes-root" data-op-route="orcamentos">${heading('Orçamentos',selectedPatient?'Propostas preparadas para '+esc(selectedPatient.name)+'.':'Procedimentos e produtos em uma proposta clara.',newButton)}${filterBanner}<p class="op-note">Custos, ativos previstos e contribuição aparecem apenas para a clínica. Aprovar gera uma cobrança no Financeiro.</p>${quotes.length?quotes.slice().reverse().map(q=>{const totals=quoteTotals(q.items,q.discountBps),qProfId=team?quoteProf(q):'';return `<article class="card op-section op-quote"><header><div><h2>${esc(quoteTitle(q))}</h2><p>${esc(s.patients.find(p=>p.id===q.patientId)?.name)} · versão ${q.version} · ${esc(quoteValidity(q))}${qProfId?' · '+esc(professionalName(s,qProfId)):''}</p></div>${pill({rascunho:'Rascunho',aprovado:'Aprovado',cancelado:'Cancelado'}[q.status]||q.status,q.status==='aprovado'?'good':'')}</header><div class="op-summary"><article><span>Total da proposta</span><strong>${money(totals.total)}</strong></article><article><span>Custo estimado · interno</span><strong>${money(totals.cost)}</strong></article><article class="${totals.loss?'op-loss':''}"><span>Contribuição estimada · interna</span><strong>${money(totals.result)}</strong><small>${marginText(totals)}</small></article></div>${totals.loss?'<p class="op-warning">Esta proposta apresenta prejuízo estimado. Revise preço, desconto e custos antes de aprovar.</p>':''}<div class="table-wrap"><table><thead><tr><th>Item</th><th>Quantidade</th><th>Preço ofertado</th><th>Desconto do item</th><th>Total do item</th><th>Sessões / entregas</th></tr></thead><tbody>${q.items.map(item=>{const line=validateQuoteItem(item);return `<tr><td><strong>${esc(item.name)}</strong><small>${item.type==='product'?'Produto':'Procedimento'}</small>${quotePlannedSuppliesBadge(item)}</td><td>${esc(quoteQuantity(item))}</td><td>${money(item.unitPrice)}</td><td>${number(line.discountBps/100)}%${line.discount?` · ${money(line.discount)}`:''}</td><td>${money(line.total)}</td><td>${quoteItemExecutionCell(s,q,item)}</td></tr>`;}).join('')}</tbody></table></div><p class="op-note">Descontos nos itens: ${money(totals.itemDiscount)} · desconto geral: ${money(totals.discount)} (${number(totals.discountBps/100)}%).</p><div class="op-actions">${button('Ver proposta / versões','quote-view',q.id)}${button('Imprimir / PDF','quote-print',q.id)}${button('Baixar HTML','quote-html',q.id)}${q.status==='aprovado'&&q.billId?`<button type="button" class="secondary" data-action="receive" data-id="${esc(q.billId)}">Receber / Anexar PIX</button>`:''}${recycleDeleteButton('quotes',q.id)}${q.status==='rascunho'?button('Editar','quote-edit',q.id)+button('Aprovar','quote-approve',q.id,'','primary'):''}${['rascunho','aprovado'].includes(q.status)?button('Cancelar','quote-cancel',q.id):''}</div>${q.status==='aprovado'?'<p class="op-note">Cobrança vinculada no Financeiro. Aprovar não movimenta estoque automaticamente.</p>':''}</article>`;}).join(''):empty(selectedPatient?'Nenhum orçamento cadastrado para esta paciente ainda. Clique em Novo orçamento para montar a primeira proposta.':'Adicione procedimentos e produtos do catálogo para montar sua primeira proposta.')}</div>`;
}

export function renderVisitOperations(s,visitId){const v=s.visits.find(x=>x.id===visitId);if(!v)return '';const completed=v.status==='concluido';return `<section class="card op-section operations-root" data-op-visit="${esc(v.id)}"><header><div><h2>${completed?'Consulta concluída':'Conclusão do atendimento'}</h2><p>${completed?'Registro preservado. Correções são acrescentadas como adendo.':'Revise procedimento, consumos e vínculo do orçamento antes de concluir.'}</p></div>${completed?pill('Concluída','good'):button('Revisar e concluir','visit-review',v.id,'','primary')}</header>${completed?`<div class="op-actions">${button('Adicionar adendo','visit-addendum',v.id)}<button type="button" class="secondary" data-action="open-passport" data-id="${esc(v.id)}" data-patient-id="${esc(v.patientId)}">Passaporte pós-procedimento / PDF</button></div><p class="op-note">Concluída em ${esc(new Date(v.completedAt||v.lockedAt).toLocaleString('pt-BR'))}. Custo de execução ${money(v.actualCost||0)}. ${v.quoteId?'Sessão vinculada ao orçamento.':''}</p>${(v.consumptions||[]).map(x=>`<p>${esc(x.productName)} · ${number(x.quantity)} ${esc(x.unit)} · lote ${esc(x.lotCode)} · validade ${day(x.expiry)}</p>`).join('')}${(v.addenda||[]).map(x=>`<article class="op-addendum"><strong>Adendo · ${esc(new Date(x.createdAt).toLocaleString('pt-BR'))}</strong><p>${esc(x.text).replace(/\n/g,'<br>')}</p></article>`).join('')}`:'<p class="op-note">'+modeText('Somente dados de demonstração.','Registro no servidor da clínica.')+' A confirmação baixa o estoque, utiliza sessões quando selecionadas e cria o retorno previsto configurado.</p>'}</section>`;}

export function productForm(s,id){const p=(s.products||[]).find(x=>x.id===id)||{id:uid(),name:'',unit:'mL',unitCost:0,active:true};return{title:id?'Editar produto':'Novo produto',action:'product-save',body:`<input type="hidden" name="id" value="${esc(p.id)}"><input type="hidden" name="expectedVersion" value="${p.version||0}">${input('name','Nome do produto',p.name,'text','required maxlength="120"')}${input('brand','Marca',p.brand||'','text','maxlength="100"')}<div class="op-fields">${select('unit','Unidade',PRODUCT_UNITS.map(x=>({value:x,label:x})),p.unit)}${input('packageQuantity','Quantidade por embalagem',p.packageQuantity==null?'':String(p.packageQuantity).replace('.',','),'text','inputmode="decimal" maxlength="30" aria-describedby="package-quantity-help"')}${input('minStock','Estoque mínimo para alerta (opcional)',p.minStock==null?'':String(p.minStock).replace('.',','),'text','inputmode="decimal" maxlength="30"')}</div><p class="op-note" id="package-quantity-help">Conteúdo de uma embalagem em <strong data-package-unit>${esc(p.unit)}</strong> (ex.: 300 para Dysport 300 U, 100 para Nabota 100 U, 1 para seringa de 1 mL). O estoque mínimo avisa quando repor.</p>${input('unitCost','Custo por unidade (R$)',decimal(p.unitCost),'text','required inputmode="decimal"')}<p class="op-note">Custo por <strong data-package-unit>${esc(p.unit)}</strong> de consumo, não pela embalagem inteira.</p><output class="calc-preview" data-product-preview aria-live="polite"></output>${select('usage','Uso do produto',Object.entries(useLabels).map(([value,label])=>({value,label})),p.usage||'applied')}<details class="catalog-calculator" ${id?'':'open'}><summary>Calcular custo pela embalagem</summary><p class="op-note">Valor pago ÷ quantidade por embalagem informada acima. Em produto novo, o custo por unidade é preenchido sozinho enquanto você digita. Se o custo já foi informado, ele só muda ao clicar em Usar custo calculado. O resultado é arredondado para centavos.</p><div class="op-fields">${input('packageCost','Valor da embalagem (R$)','','text','inputmode="decimal"')}</div>${button('Usar custo calculado','product-calculate')}<output data-catalog-cost role="status"></output></details><label class="op-check"><input name="active" type="checkbox" ${p.active!==false?'checked':''}> Produto ativo</label><p class="op-note">A unidade de um produto que já possui lotes não pode ser trocada. O custo salvo orienta os próximos lotes; os custos históricos são preservados.</p>`};}

function procedureSupplyRowHTML(s,sup={}){
  const products=(s.products||[]).filter(p=>p.active!==false||p.id===sup.productId).slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const selectedProd=products.find(p=>p.id===sup.productId);
  const opts=[{value:'',label:'Sem ativo/material padrão'},...products.map(p=>({value:p.id,label:`${p.name}${p.brand?' · '+p.brand:''} (${p.unit}) · ${money(p.unitCost)}/${p.unit}${p.active===false?' — inativo':''}`,extra:`data-unit="${esc(p.unit)}"`}))];
  const qtyVal=sup.quantity==null||sup.quantity===''?'':String(sup.quantity).replace('.',',');
  return `<div class="quote-supply-row" data-proc-supply><label class="op-field"><span>Produto / ativo padrão</span><select data-proc-supply-product>${opts.map(o=>`<option value="${esc(o.value)}" ${o.value===(sup.productId||'')?'selected':''} ${o.extra||''}>${esc(o.label)}</option>`).join('')}</select></label><label class="op-field"><span>Quantidade por sessão (<strong data-proc-supply-unit>${esc(selectedProd?.unit||sup.unit||'un')}</strong>)</span><input type="text" data-proc-supply-qty inputmode="decimal" placeholder="Ex.: 45" value="${esc(qtyVal)}"></label>${button('Remover','proc-supply-remove','','','quote-remove')}</div>`;
}
export function procedureForm(s,id,ctx={}){const p=(s.procedures||[]).find(x=>x.id===id)||{id:uid(),name:'',price:0,cost:0,duration:null,returnDays:0,recordMode:'simple',requiredDocumentIds:[],active:true},templates=(typeof ctx.documentTemplates==='function'?ctx.documentTemplates():ctx.documentTemplates)||s.documentTemplates||[],rule=procedureReturnRule(p),categories=[...new Set((s.procedures||[]).map(x=>x.category).filter(Boolean))],listId='categories-'+uid(),missing=(p.requiredDocumentIds||[]).filter(id=>!templates.some(t=>t.id===id)),supplies=p.defaultSupplies?.length?p.defaultSupplies:[{}];return{title:id?'Editar procedimento':'Novo procedimento',action:'procedure-save',body:`<input type="hidden" name="id" value="${esc(p.id)}"><input type="hidden" name="expectedVersion" value="${p.version||0}">${input('name','Nome do procedimento',p.name,'text','required maxlength="120"')}<div class="op-fields">${input('category','Categoria',p.category||'','text',`maxlength="80" list="${listId}"`)}<datalist id="${listId}">${categories.map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist>${input('emoji','Emoji (opcional)',p.emoji||'','text','maxlength="24"')}${input('price','Preço padrão por sessão (R$)',decimal(p.price),'text','required inputmode="decimal"')}${input('cost','Custo por sessão (R$)',decimal(p.cost),'text','required inputmode="decimal"')}${input('duration','Duração em min (opcional)',p.duration??'','number','min="5" max="480" placeholder="Opcional"')}</div><output class="calc-preview" data-procedure-preview aria-live="polite"></output><p class="op-note">O custo por sessão acima é apenas o custo fixo adicional. Os produtos configurados abaixo são somados separadamente no orçamento e na baixa de estoque.</p><fieldset class="op-fieldset"><legend>Ativos e materiais padrão por sessão (opcional)</legend><p class="op-note">Pré-preenche automaticamente novos orçamentos e sugere o lote que vence primeiro na conclusão do atendimento (ex.: Nabota 100 U · 45 U ou Dysport 300 U · 135 U).</p><div data-proc-supplies>${supplies.map(sup=>procedureSupplyRowHTML(s,sup)).join('')}</div>${button('+ Adicionar ativo/material padrão','proc-supply-add','','','quote-hint-action')}</fieldset>${select('recordMode','Registro do atendimento',Object.entries(recordLabels).map(([value,label])=>({value,label})),p.recordMode||'injectable')}<div class="op-fields">${input('returnInterval','Intervalo de retorno (0 = sem retorno)',rule.interval,'number',`required min="0" max="${rule.unit==='months'?120:365}"`)}${select('returnUnit','Unidade do intervalo',[{value:'days',label:'Dias'},{value:'months',label:'Meses'}],rule.unit)}</div><p class="op-note">Meses seguem o calendário. Se o dia não existir no mês de destino, o retorno fica no último dia desse mês.</p>${select('consentTemplateId','Modelo de consentimento',[{value:'',label:'Nenhum termo específico'},...templates.filter(t=>t.kind==='termo').map(t=>({value:t.id,label:t.name||t.title||t.id}))],p.consentTemplateId||'')}<p class="op-note">O termo escolhido será exigido na conclusão. Sem modelo específico, valem somente os documentos obrigatórios abaixo.</p><details><summary>Documentos obrigatórios adicionais</summary><fieldset class="op-fieldset"><legend>Vínculos deste procedimento</legend>${templates.length?templates.map(t=>`<label class="op-check" data-procedure-document><input type="checkbox" name="requiredDocumentIds" value="${esc(t.id)}" ${(p.requiredDocumentIds||[]).includes(t.id)?'checked':''}> ${esc(t.name||t.title||t.id)} <small data-principal-note hidden>Já incluído como termo principal</small></label>`).join(''):empty('Nenhum modelo disponível nesta tela.')}${missing.map(id=>`<input type="hidden" name="requiredDocumentIds" value="${esc(id)}">`).join('')}${missing.length?'<p class="op-warning">Há vínculos anteriores não disponíveis nesta lista. Eles serão preservados e continuarão exigidos.</p>':''}</fieldset></details><label class="op-check"><input name="active" type="checkbox" ${p.active!==false?'checked':''}> Procedimento ativo</label>`};}

function catalogStatusForm(s,kind,id){if(!['product','procedure'].includes(kind))throw Error('Cadastro inválido.');const item=(kind==='product'?s.products:s.procedures)?.find(x=>x.id===id);if(!item)throw Error('Cadastro não encontrado.');const activating=item.active===false;return{title:`${activating?'Reativar':'Inativar'} ${kind==='product'?'produto':'procedimento'}`,action:'catalog-state-save',submit:activating?'Reativar cadastro':'Inativar cadastro',body:`<input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="kind" value="${kind}"><input type="hidden" name="expectedVersion" value="${item.version||1}"><input type="hidden" name="active" value="${activating}"><p><strong>${esc(item.name)}</strong></p><p>${activating?'O cadastro voltará a aparecer nas novas seleções.':'O cadastro sairá das novas seleções. Consultas, propostas, lotes e movimentações anteriores serão preservados.'}</p>${!activating?'<p class="op-warning">Enquanto inativo, este cadastro não poderá ser utilizado para concluir novos atendimentos, mesmo que já exista um orçamento ou lote vinculado. Você poderá reativá-lo.</p>':''}`};}
export function lotEditForm(s,id){const lot=(s.stockLots||[]).find(x=>x.id===id);if(!lot)throw Error('Lote não encontrado.');const product=(s.products||[]).find(x=>x.id===lot.productId),initial=lot.initialUnits??(s.stockMovements||[]).find(x=>x.lotId===id&&x.type==='entrada')?.deltaUnits;return{title:`Editar lote ${lot.code}`,action:'lot-edit-save',body:`<input type="hidden" name="lotId" value="${esc(id)}"><input type="hidden" name="expectedVersion" value="${lot.version}"><div class="op-fields catalog-locked">${input('originalProduct','Produto',product?.name||'Produto indisponível','text','readonly')}${input('originalCode','Lote',lot.code,'text','readonly')}${input('originalExpiry','Validade',day(lot.expiry),'text','readonly')}${input('originalQuantity','Quantidade inicial',initial===undefined?'Não disponível no histórico':`${number(stockQuantity(initial))} ${lot.unit}`,'text','readonly')}</div><p class="op-note">Os dados da entrada original e seu custo são preservados.</p>${input('supplier','Fornecedor',lot.supplier||'','text','maxlength="120"')}${input('balance',`Saldo atual (${lot.unit})`,number(stockQuantity(lot.balanceUnits)).replace(/\./g,''),'text','required inputmode="decimal"')}${textarea('reason','Motivo obrigatório se alterar o saldo','',500)}<p class="op-note">Alterar o saldo registra a diferença como um ajuste no histórico. Informe zero para retirar todo o saldo; o lote continuará registrado.</p>`};}
function catalogHelp(section){const copy={procedures:'<ol><li>Informe nome, categoria e, se desejar, emoji.</li><li>Cadastre preço, custo adicional por sessão e duração.</li><li>Opcionalmente, defina os ativos/materiais padrão por sessão para pré-preencher orçamentos e baixas de estoque.</li><li>Escolha o tipo de registro, o retorno e os documentos exigidos.</li></ol><p>Para retornos de 15 dias sem nova cobrança, utilize um procedimento de Retorno com preço R$ 0,00.</p>',products:'<ol><li>Informe nome, marca, unidade, quantidade por embalagem (ex.: 300 U ou 100 U) e estoque mínimo para alerta.</li><li>Informe o custo de uma unidade, ou calcule dividindo o preço da embalagem pela quantidade.</li><li>Indique se o produto é aplicado na paciente ou usado como material do atendimento.</li></ol><p>Após criar lotes, a unidade fica protegida para preservar as quantidades históricas.</p>',stock:'<ol><li>Cadastre o produto antes de abrir um novo lote.</li><li>Informe código, validade, quantidade, custo e fornecedor (e, se quiser, já lance a compra como Despesa no Financeiro).</li><li>Use a Visão por Produto (somada) ou por Lotes (ordem de vencimento) e clique em Pacientes deste lote para auditoria sanitária ANVISA.</li></ol><p>Produto, código, validade, quantidade inicial e custo da entrada são preservados. Lotes vencidos não aceitam aumento de saldo disponível.</p>'};return{title:`Como cadastrar · ${catalogSections[section]?.title||'Catálogo'}`,body:`<div class="catalog-help">${copy[section]||''}<p class="op-note">${modeText('Versão em testes. Salvar aqui grava dados de demonstração neste navegador.','As gravações confirmadas ficam no servidor da clínica.')}</p></div>`};}
export function lotForm(s,{productId=''}={}){
  const selected=(s.products||[]).find(p=>p.id===productId&&p.active!==false),defaultCost=selected?decimal(selected.unitCost):'',today=dateKey();
  return{title:'Entrada de lote',action:'lot-save',body:`<input type="hidden" name="id" value="${uid()}">${select('productId','Produto',[{value:'',label:'Selecione o produto'},...options(s.products||[],x=>`${x.name}${x.brand?' ('+x.brand+')':''} · ${x.unit}`)],selected?.id||'','required')}<div class="op-fields">${input('lotPackages','Embalagens recebidas (opcional)','','text','inputmode="decimal" autocomplete="off"')}${input('lotPaid','Valor total pago na nota (R$) (opcional)','','text','inputmode="decimal" autocomplete="off"')}</div><p class="op-note">Informe quantas embalagens chegaram e o valor total pago: a quantidade de entrada e o custo por unidade são calculados sozinhos.</p><div class="op-fields">${input('code','Código do lote','','text','required maxlength="80"')}${input('expiry','Validade','','date','required')}${input('quantity','Quantidade de entrada','','text','required inputmode="decimal"')}${input('unitCost','Custo por unidade (R$)',defaultCost,'text','required inputmode="decimal"')}</div>${input('supplier','Fornecedor (opcional)','','text','maxlength="120"')}<output class="calc-preview" data-lot-preview aria-live="polite"></output>${textarea('reason','Motivo / documento da entrada','Entrada inicial do lote',500)}<fieldset class="op-fieldset"><legend>Lançamento opcional no Financeiro</legend><label class="op-check"><input type="checkbox" name="recordExpense" data-lot-expense-toggle> Lançar a compra deste lote como Despesa no Financeiro</label><div data-lot-expense-fields hidden><div class="op-fields">${select('expenseCategory','Categoria da despesa',[{value:'variavel',label:'Variável (insumos e produtos)'},{value:'fixa',label:'Fixa'},{value:'outro',label:'Outro'}],'variavel')}${input('expenseDueDate','Vencimento da despesa',today,'date')}</div><label class="op-check"><input type="checkbox" name="expensePaidNow"> Já foi paga (registrar saída no caixa)</label><div class="op-fields">${select('expenseMethod','Forma de pagamento',[{value:'Pix',label:'Pix'},{value:'Cartão',label:'Cartão'},{value:'Transferência',label:'Transferência'},{value:'Dinheiro',label:'Dinheiro'},{value:'Outro',label:'Outro'}],'Pix')}${input('expensePaidDate','Data do pagamento',today,'date')}</div><p class="op-note">Grava a entrada do lote e a despesa financeira juntos na mesma operação.</p></div></fieldset>`};
}
export function lotBatchRowHTML(s){
  const prods=options(s.products||[],x=>`${x.name}${x.brand?' ('+x.brand+')':''} · ${x.unit}`);
  const opts=[{value:'',label:'Selecione o produto…'},...prods.map(p=>{const raw=(s.products||[]).find(x=>x.id===p.value);return{...p,extra:raw?`data-default-cost="${esc(decimal(raw.unitCost))}"`:''};})];
  return `<div class="op-extra" data-lot-batch-row><div class="op-fields"><label class="op-field"><span>Produto</span><select data-batch-product>${opts.map(o=>`<option value="${esc(o.value)}" ${o.extra||''}>${esc(o.label)}</option>`).join('')}</select></label><label class="op-field"><span>Código do lote</span><input type="text" data-batch-code maxlength="80" placeholder="Ex.: LOT26A"></label><label class="op-field"><span>Validade</span><input type="date" data-batch-expiry></label><label class="op-field"><span>Quantidade</span><input type="text" data-batch-qty inputmode="decimal" placeholder="Ex.: 100"></label><label class="op-field"><span>Custo unitário (R$)</span><input type="text" data-batch-cost inputmode="decimal" placeholder="0,00"></label></div>${button('Remover linha','lot-batch-row-remove','','','catalog-text-button')}</div>`;
}
export function lotBatchForm(s){
  const rows=[0,1,2].map(()=>lotBatchRowHTML(s)).join('');
  return{title:'Entrada rápida de nota (vários lotes)',action:'lot-batch-save',submit:'Registrar todos os lotes',body:`<p class="op-note">Cadastre vários itens de uma mesma nota fiscal ou remessa de uma só vez. Linhas em branco são ignoradas.</p><div class="op-fields">${input('supplier','Fornecedor da nota (opcional)','','text','maxlength="120"')}${input('reason','Documento / referência da entrada','Entrada rápida de nota fiscal','text','required maxlength="500"')}</div><div data-lot-batch-list>${rows}</div>${button('+ Adicionar linha na nota','lot-batch-row-add','','','quote-hint-action')}`};
}
function adjustmentForm(s,id){const lot=s.stockLots.find(x=>x.id===id);if(!lot)throw Error('Lote não encontrado.');return{title:`Ajustar lote ${lot.code}`,action:'lot-adjust-save',body:`<input type="hidden" name="lotId" value="${esc(id)}"><input type="hidden" name="expectedVersion" value="${lot.version}"><p>Saldo atual: <strong>${number(stockQuantity(lot.balanceUnits))} ${esc(lot.unit)}</strong></p><div class="op-fields">${select('direction','Tipo de ajuste',[{value:'entrada',label:'Acrescentar ao saldo'},{value:'saida',label:'Retirar do saldo'}])}${input('quantity','Quantidade','','text','required inputmode="decimal"')}</div>${textarea('reason','Motivo obrigatório','',500)}<p class="op-note">O ajuste fica no histórico e não substitui a baixa feita na conclusão da consulta.</p>`};}

export function lotTraceabilityRows(s,lotId){
  const lot=(s.stockLots||[]).find(l=>l.id===lotId);if(!lot)throw Error('Lote não encontrado.');
  const patients=new Map((s.patients||[]).map(p=>[p.id,p])),reversedDeliveries=new Set((s.quoteProductDeliveryReversals||[]).map(r=>r.deliveryId)),rows=[];
  for(const v of s.visits||[]){
    const uses=(v.consumptions||[]).filter(c=>c.lotId===lotId);if(!uses.length)continue;
    const patient=patients.get(v.patientId),units=uses.reduce((n,c)=>n+(c.units??stockUnits(c.quantity)),0),regions=uses.map(c=>`${c.region||'Aplicação'} (${number(c.quantity)} ${c.unit})`).join(', ');
    rows.push({date:v.date,kind:'Atendimento clínico',patientId:v.patientId,patientName:patient?.name||'Paciente',patientPhone:patient?.phone||'',visitId:v.id,reference:v.procedureSnapshot?.name||v.service||'Consulta',detail:regions,quantity:stockQuantity(units),units,unit:lot.unit,status:'Concluído'});
  }
  for(const d of s.quoteProductDeliveries||[]){
    if(d.lotId!==lotId)continue;
    const patient=patients.get(d.patientId),quote=(s.quotes||[]).find(q=>q.id===d.quoteId),rev=reversedDeliveries.has(d.id);
    rows.push({date:d.date,kind:'Entrega de orçamento',patientId:d.patientId,patientName:patient?.name||'Paciente',patientPhone:patient?.phone||'',quoteId:d.quoteId,reference:quoteTitle(quote||{}),detail:d.reason,quantity:d.quantity,units:d.quantityUnits,unit:d.unit,status:rev?'Estornada':'Entregue'});
  }
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
export function lotPatientsModal(s,lotId){
  const lot=(s.stockLots||[]).find(l=>l.id===lotId);if(!lot)throw Error('Lote não encontrado.');
  const prod=(s.products||[]).find(p=>p.id===lot.productId),vial=lotVialSummary(s,lot),rows=lotTraceabilityRows(s,lotId);
  const activeRows=rows.filter(r=>r.status!=='Estornada'),uniquePatients=new Set(activeRows.map(r=>r.patientId)).size,totalTrackedUnits=activeRows.reduce((n,r)=>n+r.units,0);
  return{title:`Rastreabilidade ANVISA · Lote ${lot.code}`,body:`<div class="lot-trace-modal"><div class="op-summary"><article><span>Produto e lote</span><strong>${esc(prod?.name||'Produto')}</strong><small>Lote ${esc(lot.code)} · validade ${day(lot.expiry)}${lot.supplier?' · '+esc(lot.supplier):''}</small></article><article><span>Pacientes atendidas</span><strong>${uniquePatients}</strong><small>Total aplicado/entregue: ${number(stockQuantity(totalTrackedUnits))} ${esc(lot.unit)}</small></article><article><span>Saldo atual no lote</span><strong>${number(stockQuantity(lot.balanceUnits))} ${esc(lot.unit)}</strong><small>${esc(vial.text)}</small></article></div><div class="op-actions">${button('Exportar rastreabilidade (CSV)','lot-patients-export',lot.id)}</div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Data</th><th>Paciente</th><th>Origem</th><th>Região / detalhe</th><th>Quantidade</th><th>Situação</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${day(r.date)}</td><td><strong>${esc(r.patientName)}</strong>${r.patientPhone?`<small>${esc(r.patientPhone)}</small>`:''}</td><td>${esc(r.kind)}<small>${esc(r.reference)}</small></td><td>${esc(r.detail)}</td><td><strong>${number(r.quantity)} ${esc(r.unit)}</strong></td><td>${pill(r.status,r.status==='Estornada'?'':'good')}</td></tr>`).join('')}</tbody></table></div>`:empty('Nenhuma paciente vinculada a este lote até o momento.')}</div>`};
}

export function quotePickerResults(s,query='',type='all'){const needle=fold(query),items=[...(s.procedures||[]).map(x=>({...x,type:'procedure'})),...(s.products||[]).map(x=>({...x,type:'product'}))].filter(x=>x.active!==false&&(type==='all'||x.type===type)&&(!needle||fold([x.name,x.brand,x.category].join(' ')).includes(needle)));return items.length?`<div class="quote-picker-results">${items.slice(0,10).map(x=>button(`<span><strong>${esc(x.emoji||'')}${x.emoji?' ':''}${esc(x.name)}</strong><small>${x.type==='product'?`Produto · ${esc(x.unit)} · informe o preço ofertado`:`Procedimento · ${money(x.price)} / sessão`}</small></span><span aria-hidden="true">+</span>`,'quote-item-add',x.id,`data-type="${x.type}"`,'quote-picker-item')).join('')}</div>${items.length>10?'<p class="op-note">Mostrando 10 resultados. Digite mais detalhes para encontrar o item desejado.</p>':''}`:empty('Nenhum item ativo encontrado. Confira a busca ou cadastre no Catálogo.');}

function quoteSupplyRowHTML(s,sup={},today=dateKey()){
  const products=(s.products||[]).filter(p=>p.active!==false||p.id===sup.productId).slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const selected=products.find(p=>p.id===sup.productId);
  const unit=selected?.unit||sup.unit||'un',unitCost=sup.unitCost??selected?.unitCost??0;
  const qtyUnits=sup.quantityUnits??(sup.quantity?parseUnits(String(sup.quantity)):null);
  const subtotalText=sup.productId&&qtyUnits?`${money(lineCost(unitCost,qtyUnits))} / sessão`:'';
  const opts=[{value:'',label:'Selecione o ativo ou material do catálogo'},...products.map(p=>{
    const avail=validProductStockUnits(s,p.id,today),costToUse=p.id===sup.productId&&sup.unitCost!==undefined?sup.unitCost:p.unitCost;
    return{value:p.id,label:`${p.name}${p.brand?' · '+p.brand:''} (${p.unit}) · ${money(costToUse)}/${p.unit} · estoque ${number(stockQuantity(avail))} ${p.unit}${p.active===false?' — inativo':''}`,extra:`data-unit="${esc(p.unit)}" data-unit-cost="${costToUse}" data-product-name="${esc(p.name)}" data-brand="${esc(p.brand||'')}"`};
  })];
  const qtyVal=sup.quantity==null||sup.quantity===''?'':String(sup.quantity).replace('.',',');
  return `<div class="quote-supply-row" data-quote-supply><label class="op-field"><span>Ativo / produto do catálogo</span><select data-supply-product>${opts.map(o=>`<option value="${esc(o.value)}" ${o.value===(sup.productId||'')?'selected':''} ${o.extra||''}>${esc(o.label)}</option>`).join('')}</select></label><label class="op-field"><span>Quantidade por sessão (<strong data-supply-unit>${esc(unit)}</strong>)</span><input type="text" data-supply-quantity inputmode="decimal" placeholder="Ex.: 45" value="${esc(qtyVal)}"></label><output class="quote-supply-subtotal" data-supply-subtotal>${esc(subtotalText)}</output>${button('Remover','quote-supply-remove','','','quote-remove')}</div>`;
}
export function quoteRow(s,item){
  const type=item.type||'procedure',product=type==='product',catalog=(product?s.products:s.procedures)?.find(x=>x.id===(product?item.productId:item.procedureId)),name=item.name||catalog?.name||'Item indisponível',unit=item.unit||catalog?.unit||'';
  const table=!product&&Number.isSafeInteger(catalog?.price)&&catalog.price>0?catalog.price:null;
  const planned=!product&&Array.isArray(item.plannedSupplies)?item.plannedSupplies:[];
  const suppliesCost=planned.reduce((n,x)=>n+(x.cost??lineCost(x.unitCost??0,x.quantityUnits??stockUnits(x.quantity))),0);
  const baseCost=!product?(item.baseCost!==undefined?item.baseCost:Math.max(0,(item.unitCost??catalog?.cost??0)-suppliesCost)):0;
  const effectiveUnitCost=!product?(planned.length?baseCost+suppliesCost:(item.unitCost??baseCost)):item.unitCost;
  const suppliesSection=product?'':`<section class="quote-supplies-box" data-quote-supplies-box><div class="quote-supplies-head"><div><strong>Ativo / produto utilizado neste procedimento (controle de estoque e custo interno)</strong><small>Usado para calcular a margem interna da clínica e sugerir automaticamente o lote que vence primeiro no atendimento. Nunca aparece para a paciente.</small></div>${button('+ Outro ativo/material','quote-supply-add','','','quote-hint-action')}</div><div data-quote-supplies>${(planned.length?planned:[{}]).map(sup=>quoteSupplyRowHTML(s,sup)).join('')}</div><output class="quote-supplies-summary" data-quote-supplies-summary aria-live="polite">${planned.length?`Ativos por sessão: ${esc(money(suppliesCost))} + custo fixo ${esc(money(baseCost))} = ${esc(money(effectiveUnitCost))} / sessão`:''}</output></section>`;
  const internalSection=product
    ?`<details class="quote-internal"><summary>Custo estimado · somente para a clínica</summary>${input('unitCost','Custo por unidade (R$)',decimal(effectiveUnitCost),'text','required inputmode="decimal"')}<p class="op-note">O produto usa o custo estimado desta unidade. Este campo não aparece na proposta da paciente.</p></details>`
    :`<details class="quote-internal"><summary>Custo estimado · somente para a clínica</summary><input type="hidden" name="plannedSuppliesJson" value="${esc(planned.length?JSON.stringify(planned):'')}"><div class="op-fields">${input('baseCost','Custo fixo adicional por sessão (R$)',decimal(baseCost),'text','inputmode="decimal"')}${input('unitCost','Custo total por sessão (R$)',decimal(effectiveUnitCost),'text',`required inputmode="decimal"${planned.length?' readonly':''}`)}</div><p class="op-note">O custo total por sessão soma automaticamente os ativos selecionados acima com o custo fixo adicional por sessão. Este campo nunca aparece no PDF da paciente.</p></details>`;
  return `<article class="quote-item-editor" data-op-row${table?` data-table-price="${table}"`:''}><input type="hidden" name="itemId" value="${esc(item.id)}"><input type="hidden" name="itemType" value="${esc(type)}"><input type="hidden" name="${product?'productId':'procedureId'}" value="${esc(product?item.productId:item.procedureId)}"><header><div><strong>${esc(name)}</strong><span>${product?'Produto · '+esc(unit):'Procedimento'}</span></div>${button('Remover','quote-row-remove','','aria-label="Remover '+esc(name)+'"','quote-remove')}</header>${catalog?.active===false?'<p class="op-warning">Este cadastro foi inativado. Reative-o no Catálogo ou remova o item para salvar uma revisão.</p>':''}<div class="quote-item-fields">${product?input('quantity',`Quantidade (${unit})`,String(item.quantity??1).replace('.',','),'text','required inputmode="decimal"'):input('sessions','Sessões',item.sessions??1,'number','min="1" max="1000" required')}${input('unitPrice',`Preço ofertado por ${product?'unidade':'sessão'} (R$)`,item.unitPrice===null?'':decimal(item.unitPrice),'text','required inputmode="decimal"')}${input('itemDiscount','Desconto do item (%)',number((item.discountBps||0)/100),'text','required inputmode="decimal"')}${input('itemDiscountValue','ou desconto em R$','','text','inputmode="decimal" autocomplete="off" data-quote-helper')}${input('itemTotal','ou total do item (R$)','','text','inputmode="decimal" autocomplete="off" data-quote-helper')}<output class="quote-line-total" data-quote-line-total aria-live="polite"></output></div><p class="quote-table-hint" data-quote-table-hint ${table?'':'hidden'}></p>${suppliesSection}${internalSection}</article>`;
}
export function quoteForm(s,id,{patientId=''}={}){const validPatient=patientId&&(s.patients||[]).some(p=>p.id===patientId)?patientId:'';const q=(s.quotes||[]).find(x=>x.id===id)||{id:uid(),patientId:validPatient,title:'',validUntil:'',conditions:'',notes:'',paymentMethods:[],items:[],discountBps:0};const teamProfs=isTeam(s)?attendingProfessionals(s):[],patProf=validPatient?(s.patients||[]).find(p=>p.id===validPatient)?.professionalId:'',defaultProf=q.professionalId||patProf||currentProfessional(s)?.id||teamProfs[0]?.id||'';const profField=teamProfs.length?select('professionalId','Profissional responsável',teamProfs.map(p=>({value:p.id,label:p.name})),defaultProf,'required'):'';return{title:id?'Revisar orçamento':'Novo orçamento',action:'quote-save',body:`<div class="quote-editor"><input type="hidden" name="id" value="${esc(q.id)}"><input type="hidden" name="expectedVersion" value="${q.version||0}"><div class="op-fields">${select('patientId','Paciente',[{value:'',label:'Selecione a paciente'},...options(s.patients)],q.patientId,'required')}${profField}${input('title','Título (opcional)',q.title,'text','maxlength="120"')}</div><section class="quote-picker"><h3>Adicionar itens</h3><div class="op-fields">${input('quoteSearch','Buscar no catálogo','','search','data-quote-search autocomplete="off" placeholder="Nome, categoria ou marca"')}${select('quoteType','Tipo de item',[{value:'all',label:'Procedimentos e produtos'},{value:'procedure',label:'Procedimentos'},{value:'product',label:'Produtos'}],'all','data-quote-type')}</div><div data-quote-results>${quotePickerResults(s)}</div></section><section class="quote-selected"><h3>Itens da proposta</h3><div data-op-items>${q.items.map(x=>quoteRow(s,x)).join('')}</div><p class="op-note" data-quote-empty ${q.items.length?'hidden':''}>Escolha um item no catálogo acima para começar.</p></section><div class="op-fields">${input('discount','Desconto geral (%)',number((q.discountBps||0)/100),'text','inputmode="decimal" required')}${input('discountValue','ou desconto geral em R$','','text','inputmode="decimal" autocomplete="off" data-quote-helper')}${input('finalTotal','ou total final da proposta (R$)','','text','inputmode="decimal" autocomplete="off" data-quote-helper')}${input('validUntil','Validade (opcional)',q.validUntil||'','date')}</div><p class="op-note">Digite o desconto em %, em R$ ou o total que deseja cobrar: os outros campos são calculados sozinhos. O desconto geral é aplicado depois dos descontos de cada item.</p><fieldset class="quote-payments"><legend>Formas de pagamento aceitas</legend>${Object.entries(paymentLabels).map(([value,label])=>`<label class="op-check"><input type="checkbox" name="paymentMethods" value="${value}" ${(q.paymentMethods||[]).includes(value)?'checked':''}> ${label}</label>`).join('')}</fieldset>${textarea('conditions','Condições de pagamento',q.conditions)}${textarea('notes','Observações para a paciente',q.notes||'')}<output class="op-total quote-total" data-op-quote-total aria-live="polite"></output><p class="op-note">Salvar mantém um rascunho. Aprovar gera cobrança; o recebimento é separado. Produtos não geram sessões nem baixa automática na aprovação. Propostas aprovadas preservam seus valores.</p></div>`};}

function extractRowPlannedSupplies(row,source){
  const read=name=>row.querySelector(`[name=${name}]`)?.value;
  if(typeof row.querySelectorAll!=='function'){
    const raw=read('plannedSuppliesJson');if(!raw)return null;
    const parsed=JSON.parse(unesc(raw));if(!Array.isArray(parsed)||!parsed.length)return null;
    const baseCost=cents(read('baseCost')??'0'),suppliesCost=parsed.reduce((n,x)=>n+lineCost(x.unitCost,x.quantityUnits??stockUnits(x.quantity)),0);
    const unitCostField=row.querySelector('[name=unitCost]');if(unitCostField)unitCostField.value=decimalText(baseCost+suppliesCost);
    return{baseCost,unitCost:baseCost+suppliesCost,plannedSupplies:parsed};
  }
  const supplyRows=[...row.querySelectorAll('[data-quote-supply]')];
  const plannedSupplies=[],seen=new Set();
  for(const sRow of supplyRows){
    const sel=sRow.querySelector('[data-supply-product]'),qtyEl=sRow.querySelector('[data-supply-quantity]'),subOut=sRow.querySelector('[data-supply-subtotal]'),unitLabel=sRow.querySelector('[data-supply-unit]');
    const productId=sel?.value||'',qtyRaw=String(qtyEl?.value??'').trim();
    const opt=sel?.selectedOptions?.[0]||[...(sel?.options||[])].find(o=>o.value===productId);
    const unit=opt?.dataset?.unit||'un';
    if(unitLabel&&productId)unitLabel.textContent=unit;
    if(!productId&&!qtyRaw){if(subOut)subOut.textContent='';continue;}
    if(!productId&&qtyRaw){if(subOut)subOut.textContent='';throw Error('Selecione o ativo ou produto utilizado no procedimento.');}
    if(productId&&!qtyRaw){if(subOut)subOut.textContent='Informe a quantidade';throw Error('Informe a quantidade por sessão do ativo selecionado.');}
    if(seen.has(productId))throw Error('Este ativo ou material foi repetido no mesmo procedimento; some a quantidade na mesma linha.');
    seen.add(productId);
    const quantityUnits=stockUnits(qtyRaw),unitCost=Number(opt?.dataset?.unitCost||0),cost=lineCost(unitCost,quantityUnits);
    if(subOut)subOut.textContent=`${money(cost)} / sessão`;
    plannedSupplies.push({productId,productName:opt?.dataset?.productName||opt?.textContent?.split(' · ')[0]||'Produto',brand:opt?.dataset?.brand||'',unit,quantity:stockQuantity(quantityUnits),quantityUnits,unitCost,cost});
  }
  const jsonField=row.querySelector('[name=plannedSuppliesJson]'),unitCostField=row.querySelector('[name=unitCost]'),baseCostField=row.querySelector('[name=baseCost]'),summaryOut=row.querySelector('[data-quote-supplies-summary]');
  if(plannedSupplies.length){
    const baseCost=cents(baseCostField?.value??'0'),suppliesCost=plannedSupplies.reduce((n,x)=>n+x.cost,0),totalUnitCost=baseCost+suppliesCost;
    if(unitCostField){unitCostField.value=decimalText(totalUnitCost);unitCostField.readOnly=true;}
    if(jsonField)jsonField.value=JSON.stringify(plannedSupplies);
    if(summaryOut)summaryOut.textContent=`Ativos por sessão: ${money(suppliesCost)} + custo fixo ${money(baseCost)} = ${money(totalUnitCost)} / sessão`;
    return{baseCost,unitCost:totalUnitCost,plannedSupplies};
  }
  if(jsonField)jsonField.value='';
  if(unitCostField)unitCostField.readOnly=false;
  if(summaryOut)summaryOut.textContent='';
  if(source&&source===baseCostField&&unitCostField)unitCostField.value=baseCostField.value;
  else if(source&&source===unitCostField&&baseCostField)baseCostField.value=unitCostField.value;
  return null;
}
function quoteRowItem(row,source){
  const read=name=>row.querySelector(`[name=${name}]`)?.value,type=read('itemType')||'procedure';
  if(type==='product')return{id:read('itemId'),type,productId:read('productId'),quantity:read('quantity'),unitPrice:cents(read('unitPrice')),unitCost:cents(read('unitCost')),discountBps:discountBps(read('itemDiscount')??'0')};
  const supplyData=extractRowPlannedSupplies(row,source);
  return{id:read('itemId'),type,procedureId:read('procedureId'),sessions:Number(read('sessions')),unitPrice:cents(read('unitPrice')),unitCost:supplyData?supplyData.unitCost:cents(read('unitCost')),...(supplyData?{baseCost:supplyData.baseCost,plannedSupplies:supplyData.plannedSupplies}:{}),discountBps:discountBps(read('itemDiscount')??'0')};
}
export function extractQuoteItems(form,source){return [...form.querySelectorAll('[data-op-row]')].map(row=>quoteRowItem(row,source));}
function discountBps(value){const normalized=String(value).trim().replace(',','.');if(!/^\d+(\.\d{1,2})?$/.test(normalized))throw Error('Informe desconto com até duas casas decimais.');return Math.round(Number(normalized)*100);}
const softCents=value=>{try{return cents(value);}catch{return null;}};
const setField=(scope,name,value,source)=>{const field=scope.querySelector(`[name=${name}]`);if(field&&field!==source)field.value=value;};
const rowUnits=row=>{if((row.querySelector('[name=itemType]')?.value||'procedure')==='product')return parseUnits(row.querySelector('[name=quantity]')?.value);const sessions=Number(row.querySelector('[name=sessions]')?.value);return Number.isSafeInteger(sessions)&&sessions>=1&&sessions<=1000?sessions*10000:null;};
const rowSubtotal=row=>{const price=softCents(row.querySelector('[name=unitPrice]')?.value),units=rowUnits(row);return price===null||units===null?null:lineValue(price,units);};
/** Campos de apoio do orçamento: o que foi digitado em R$ vira o percentual (ou o preço) realmente gravado. */
export function applyQuoteHelper(form,source){
  if(!source||!Object.hasOwn(source.dataset||{},'quoteHelper'))return null;const row=source.closest('[data-op-row]');
  // Cada tecla parte dos valores que a linha tinha ao começar a digitar, e não do resultado da tecla anterior.
  if(row){if(source.dataset.basePrice===undefined){source.dataset.basePrice=row.querySelector('[name=unitPrice]')?.value??'';source.dataset.baseDiscount=row.querySelector('[name=itemDiscount]')?.value??'0';}else{setField(row,'unitPrice',source.dataset.basePrice);setField(row,'itemDiscount',source.dataset.baseDiscount);}}
  const typed=parseMoney(source.value);if(typed===null)return null;
  if(row){
    const subtotal=rowSubtotal(row),units=rowUnits(row);
    if(source.name==='itemDiscountValue'){const found=subtotal?discountFromAmount(subtotal,typed):null;if(!found)return{error:'O desconto não pode ser maior que o valor do item.'};setField(row,'itemDiscount',bpsText(found.bps));return{typed,kind:'discount'};}
    if(source.name==='itemTotal'){
      const found=subtotal&&typed<=subtotal?discountFromTotal(subtotal,typed):null;
      if(found){setField(row,'itemDiscount',bpsText(found.bps));return{typed,kind:'total'};}
      const price=units?unitPriceForTotal(typed,units):null;if(!price)return{error:'Informe a quantidade antes do total do item.'};
      setField(row,'unitPrice',decimalText(price.unitPrice));setField(row,'itemDiscount','0');return{typed,kind:'total'};
    }
    return null;
  }
  let base;try{base=quoteTotals(extractQuoteItems(form),0).total;}catch{return null;}
  const found=source.name==='discountValue'?discountFromAmount(base,typed):source.name==='finalTotal'?discountFromTotal(base,typed):null;
  if(!found)return{error:source.name==='finalTotal'?'O total final não pode ser maior que a soma dos itens. Ajuste o preço dos itens.':'O desconto geral não pode ser maior que a soma dos itens.'};
  setField(form,'discount',bpsText(found.bps));return{typed,kind:source.name==='finalTotal'?'final':'general'};
}
function quoteTableHint(row,item,line){
  const hint=row.querySelector('[data-quote-table-hint]'),table=Number(row.dataset?.tablePrice);if(!hint||!table||item.type==='product'){if(hint)hint.hidden=true;return line.subtotal;}
  const compared=compareToTable(table,item.unitPrice),tableSubtotal=table*item.sessions;hint.hidden=false;
  if(!compared||compared.direction==='igual'){hint.innerHTML=`Valor de tabela: <strong>${moneyText(table)}</strong> por sessão.${line.discount?` Com o desconto de ${bpsText(line.discountBps)}%, a paciente economiza ${moneyText(line.discount)} neste item.`:''}`;return tableSubtotal;}
  const below=compared.direction==='abaixo',saving=tableSubtotal-line.total,asDiscount=below?discountFromTotal(tableSubtotal,line.total):null;
  hint.innerHTML=`Valor de tabela: <strong>${moneyText(table)}</strong> por sessão. O preço ofertado está <strong>${moneyText(compared.diff)} ${below?'abaixo':'acima'}</strong> (${bpsText(compared.bps)}%)${saving>0?`: economia de ${moneyText(saving)} neste item`:''}. ${asDiscount?button(`Lançar como desconto de ${bpsText(asDiscount.bps)}%`,'quote-row-table-discount','','','quote-hint-action'):''}${button('Usar valor de tabela','quote-row-table-price','','','quote-hint-action')}`;return tableSubtotal;
}
/** Troca "preço menor que a tabela" por "preço de tabela + desconto", com o total do item o mais próximo possível. */
export function quoteRowToTable(row,{asDiscount=false}={}){
  const table=Number(row.dataset?.tablePrice);if(!table)throw Error('Este item não tem valor de tabela no Catálogo.');
  if(asDiscount){const item=quoteRowItem(row),line=validateQuoteItem(item),found=discountFromTotal(table*item.sessions,line.total);if(!found)throw Error('O preço ofertado está acima da tabela; não há desconto a lançar.');setField(row,'unitPrice',decimalText(table));setField(row,'itemDiscount',bpsText(found.bps));}
  else setField(row,'unitPrice',decimalText(table));
}
/** Produto: custo por unidade a partir da embalagem, calculado enquanto se digita. */
export function updateProductPreview(form,source){
  const out=form.querySelector?.('[data-product-preview]');if(!out)return;const unit=esc(form.elements.unit.value),pack=softCents(form.elements.packageCost.value),units=parseUnits(form.elements.packageQuantity.value),costField=form.elements.unitCost;
  if(source===costField)delete costField.dataset.auto;let current=softCents(costField.value);const lines=[];
  if(pack!==null&&units){
    const computed=Math.round(pack*10000/units);
    if(source&&['packageCost','packageQuantity'].includes(source.name)&&(current===null||current===0||costField.dataset.auto==='true')){costField.value=decimalText(computed);costField.dataset.auto='true';current=computed;}
    lines.push(`${moneyText(pack)} ÷ ${unitsText(units)} ${unit} = <strong>${moneyText(computed)} por ${unit}</strong>`);
    if(current!==computed)lines.push(`<span class="calc-warning">O custo por unidade digitado é ${current===null?'inválido':moneyText(current)}. Toque em “Usar custo calculado” para trocar.</span>`);
  }else if(units&&current)lines.push(`Equivale a <strong>${moneyText(lineValue(current,units))}</strong> por embalagem de ${unitsText(units)} ${unit}.`);
  out.innerHTML=lines.join('<br>');
}
/** Procedimento: quanto sobra por sessão e a margem. */
export function updateProcedurePreview(form){
  const out=form.querySelector?.('[data-procedure-preview]');if(!out)return;const m=marginOf(softCents(form.elements.price.value),softCents(form.elements.cost.value));
  out.innerHTML=!m?'':`Sobra por sessão: <strong>${moneyText(m.result)}</strong>${m.marginBps===null?'':` (${bpsText(m.marginBps)}%)`}, sem contar os produtos baixados do estoque.${m.loss?'<span class="calc-warning">O custo está maior que o preço.</span>':''}`;
}
/** Lote: embalagens × conteúdo e valor pago ÷ quantidade preenchem a quantidade e o custo por unidade. */
export function updateLotPreview(form,s,source){
  const out=form.querySelector?.('[data-lot-preview]');if(!out)return;const product=(s.products||[]).find(p=>p.id===form.elements.productId.value),unit=esc(product?.unit||''),pack=product?.packageQuantity==null?null:parseUnits(product.packageQuantity);
  const name=source?.name,packages=parseUnits(form.elements.lotPackages.value),paid=parseMoney(form.elements.lotPaid.value);
  if(pack&&packages&&['lotPackages','productId'].includes(name))form.elements.quantity.value=unitsText(Math.round(pack*packages/10000));
  const units=parseUnits(form.elements.quantity.value),fromPaid=paid!==null&&units?unitPriceForTotal(paid,units):null;
  if(fromPaid&&['lotPaid','lotPackages','quantity','productId'].includes(name))form.elements.unitCost.value=decimalText(fromPaid.unitPrice);
  const cost=softCents(form.elements.unitCost.value),lines=[];
  if(product&&!pack&&form.elements.lotPackages.value.trim())lines.push('<span class="calc-warning">Este produto não tem “Quantidade por embalagem” no cadastro. Informe a quantidade de entrada diretamente.</span>');
  if(units&&cost!==null){const total=lineValue(cost,units);lines.push(`Entram <strong>${unitsText(units)} ${unit}</strong> · ${moneyText(cost)} por ${unit||'unidade'} · total do lote <strong>${moneyText(total)}</strong>`);if(paid!==null&&paid!==total)lines.push(fromPaid?.unitPrice===cost?`Diferença de ${moneyText(Math.abs(paid-total))} para o valor pago, por arredondamento do custo por unidade.`:`<span class="calc-warning">O total do lote difere do valor pago em ${moneyText(Math.abs(paid-total))}. Confira a quantidade e o custo por unidade.</span>`);}
  else if(product&&pack)lines.push(`Cada embalagem de ${esc(product.name)} tem ${unitsText(pack)} ${unit}.`);
  const expFields=form.querySelector('[data-lot-expense-fields]');
  if(expFields)expFields.hidden=!form.elements.recordExpense?.checked;
  out.innerHTML=lines.join('<br>');
}
/** Conclusão da consulta: total marcado, uso e saldo de cada lote, custo dos materiais e cobrança prevista. */
export function updateCompletionPreview(form,s){
  const out=form.querySelector?.('[data-completion-preview]');if(!out)return;const lots=new Map(),byUnit=new Map();let missing=0;
  const add=(lotId,units)=>{const lot=(s.stockLots||[]).find(l=>l.id===lotId);if(lot)lots.set(lot,(lots.get(lot)||0)+units);};
  for(const row of form.querySelectorAll('[data-op-consumption]')){const units=parseUnits(row.dataset.quantity);if(!units)continue;const unit=row.dataset.unit||'';byUnit.set(unit,(byUnit.get(unit)||0)+units);const lotId=row.querySelector('select')?.value;if(lotId)add(lotId,units);else missing++;}
  for(const row of form.querySelectorAll('[data-op-extra]')){const lotId=row.querySelector('[name=extraLot]')?.value,units=parseUnits(row.querySelector('[name=extraQuantity]')?.value);if(lotId&&units)add(lotId,units);}
  const lines=[];if(byUnit.size)lines.push('Total marcado nesta consulta: <strong>'+[...byUnit].map(([unit,units])=>`${unitsText(units)} ${esc(unit)}`).join(' · ')+'</strong>'+(missing?` · falta escolher o lote de ${missing} marcação(ões)`:''));
  let material=0;for(const [lot,units] of lots){const product=(s.products||[]).find(p=>p.id===lot.productId),cost=lineValue(lot.unitCost,units),left=lot.balanceUnits-units;material+=cost;lines.push(`${esc(product?.name||'Produto')} · lote ${esc(lot.code)}: usando ${unitsText(units)} ${esc(lot.unit)} (${moneyText(cost)}) · `+(left<0?`<span class="calc-warning">faltam ${unitsText(-left)} ${esc(lot.unit)} neste lote (saldo ${unitsText(lot.balanceUnits)} ${esc(lot.unit)})</span>`:`sobram ${unitsText(left)} ${esc(lot.unit)}`));}
  const visit=(s.visits||[]).find(v=>v.id===form.elements.visitId?.value);let procedures=[];try{procedures=visit?visitProcedureSnapshots(visit):[];}catch{procedures=[];}
  if(!visit?.procedureSnapshot){const chosen=(s.procedures||[]).find(p=>p.id===form.elements.procedureId?.value);if(chosen&&!procedures.some(p=>p.id===chosen.id))procedures=[chosen,...procedures];}
  const withQuote=Boolean(form.elements.quoteSelection?.value||form.elements.multiQuoteId?.value);
  if(procedures.length&&withQuote)lines.push(`Sessão coberta pelo orçamento aprovado: <strong>nenhuma cobrança nova</strong>. Materiais desta consulta: ${moneyText(material)}.`);
  else if(procedures.length){
    const price=procedures.reduce((n,p)=>n+(p.price||0),0),baseCost=procedures.reduce((n,p)=>n+(p.cost||0),0);
    if(price===0){lines.push(`Retorno / atendimento sem nova cobrança: <strong>${moneyText(0)}</strong> · custo previsto ${moneyText(baseCost+material)} (base ${moneyText(baseCost)} + materiais ${moneyText(material)}).`);}
    else{const m=marginOf(price,baseCost+material)||{result:price-baseCost-material,marginBps:null};lines.push(`Cobrança desta consulta: <strong>${moneyText(price)}</strong>${procedures.length>1?` (${procedures.map(p=>`${esc(p.name)} ${moneyText(p.price||0)}`).join(' + ')})`:''} · custo previsto ${moneyText(baseCost+material)} (base ${moneyText(baseCost)} + materiais ${moneyText(material)}) · sobra ${moneyText(m.result)}${m.marginBps===null?'':` (${bpsText(m.marginBps)}%)`}`);}
  }
  else if(lots.size)lines.push(`Materiais desta consulta: <strong>${moneyText(material)}</strong>`);
  out.innerHTML=lines.join('<br>');
}
/** Um só ponto de entrada para as prévias calculadas dos formulários de operações. */
export function updateFormPreviews(form,s,source){
  const kind=form?.dataset?.opForm;if(!kind||!form.querySelector)return;
  if(kind==='quote-save')updateQuotePreview(form,source);else if(kind==='product-save')updateProductPreview(form,source);else if(kind==='procedure-save')updateProcedurePreview(form);else if(kind==='lot-save')updateLotPreview(form,s,source);else if(kind==='visit-complete'){try{updateCompletionPreview(form,s);}catch{const out=form.querySelector('[data-completion-preview]');if(out)out.textContent='';}}
}
export function updateQuotePreview(form,source){
  const output=form.querySelector?.('[data-op-quote-total]');if(!output)return;if(!source)for(const helper of form.querySelectorAll?.('[data-quote-helper]')||[]){delete helper.dataset.basePrice;delete helper.dataset.baseDiscount;}const rows=[...form.querySelectorAll('[data-op-row]')],placeholder=form.querySelector('[data-quote-empty]');if(placeholder)placeholder.hidden=rows.length>0;if(!rows.length){output.textContent='Adicione itens para calcular a proposta.';return;}
  const helper=applyQuoteHelper(form,source),sourceRow=helper?source.closest('[data-op-row]'):null;
  try{
    const items=extractQuoteItems(form,source),q=quoteTotals(items,discountBps(form.elements.discount.value));let tableTotal=0,hasTable=false;
    rows.forEach((row,i)=>{if(Number(row.dataset?.tablePrice))hasTable=true;
      const computed=validateQuoteItem(items[i]),line=row.querySelector('[data-quote-line-total]'),mine=sourceRow===row?helper:null;
      const note=!mine?'':mine.error?` · ${mine.error}`:mine.kind==='total'&&mine.typed!==computed.total?` (valor mais próximo possível de ${money(mine.typed)})`:mine.kind==='discount'&&mine.typed!==computed.discount?` (desconto mais próximo possível de ${money(mine.typed)}: ${money(computed.discount)})`:'';
      if(line)line.textContent=`Total do item: ${money(computed.total)}${note}`;
      setField(row,'itemDiscountValue',decimalText(computed.discount),source);setField(row,'itemTotal',decimalText(computed.total),source);tableTotal+=quoteTableHint(row,items[i],computed);
    });
    setField(form,'discountValue',decimalText(q.discount),source);setField(form,'finalTotal',decimalText(q.total),source);
    const general=helper&&!sourceRow?helper:null,reached=general?(general.kind==='final'?q.total:q.discount):0,saving=tableTotal-q.total;
    const generalNote=!general?'':general.error?`<span class="op-warning">${esc(general.error)}</span>`:general.typed!==reached?`<span>Com desconto em %, o valor mais próximo possível de ${money(general.typed)} é ${money(reached)}.</span>`:'';
    const tableNote=hasTable&&tableTotal>0&&saving!==0?`<span>Pelo valor de tabela seriam ${money(tableTotal)}: ${saving>0?`a paciente economiza ${money(saving)} (${bpsText(Math.round(saving*10000/tableTotal))}%)`:`a proposta está ${money(-saving)} acima da tabela`}.</span>`:'';
    output.innerHTML=`<span>Subtotal ${money(q.subtotal)} · descontos dos itens ${money(q.itemDiscount)} · desconto geral ${money(q.discount)}</span><strong>Total para a paciente ${money(q.total)}</strong>${generalNote}${tableNote}<span class="quote-internal-summary">Somente para a clínica: custo estimado ${money(q.cost)} · contribuição ${money(q.result)} · ${marginText(q)}</span>${q.loss?'<span class="op-warning">Prejuízo estimado: revise o preço ou os custos.</span>':''}`;
  }catch(error){for(const row of rows){const line=row.querySelector('[data-quote-line-total]');if(line)line.textContent=sourceRow===row&&helper.error?helper.error:'Confira os valores';}output.textContent=helper?.error||error.message;}
}

export function clinicalBindingForm(s,id){
 const visit=s.visits.find(v=>v.id===id);if(!visit)throw Error('Consulta indisponível.');
 const fixed=visit.procedureSnapshot,procedures=(s.procedures||[]).filter(p=>p.active!==false),professionals=(s.clinic?.professionals||[]).filter(p=>p.active!==false&&p.role!=='secretaria'&&p.canAttend!==false);
 return {title:'Preservar a configuração desta consulta',action:'visit-bind-procedure',submit:'Salvar configuração e continuar',body:`<input type="hidden" name="visitId" value="${esc(id)}"><p>Esta consulta precisa registrar sua versão de procedimento${visit.professionalId?'':' e a profissional responsável'} antes da revisão final. Fotos, marcações, notas e data serão preservadas.</p>${fixed?`<input type="hidden" name="procedureSelection" value="${esc(JSON.stringify([fixed.id,fixed.version]))}"><p class="op-note"><strong>${esc(fixed.name)}</strong> · versão ${fixed.version} já preservada.</p>`:select('procedureSelection','Procedimento e versão a preservar',[{value:'',label:'Selecione explicitamente'},...procedures.map(p=>({value:JSON.stringify([p.id,p.version]),label:`${p.name} · versão ${p.version} · ${money(p.price)}`}))],'','required')}${!visit.professionalId?select('professionalId','Profissional responsável',[{value:'',label:'Selecione explicitamente'},...professionals.map(p=>({value:p.id,label:p.name}))],'','required'):`<p>Profissional: ${esc(s.clinic?.professionals?.find(p=>p.id===visit.professionalId)?.name||'Vínculo existente preservado')}.</p>`}<label class="op-check"><input type="checkbox" name="confirmed" required> Conferi a configuração. Esta versão ficará preservada no histórico da consulta.</label><p class="op-note">Esta etapa salva a configuração; a conclusão continua exigindo revisão dos documentos e confirmação pessoal.</p>`};
}

function isReturnOrReviewContext(s,visit,procedure){
  const appointment=(s.appointments||[]).find(a=>a.id===visit.appointmentId);
  const label=`${procedure?.name||''} ${visit.service||''} ${appointment?.appointmentType||''}`;
  return Boolean((procedure?.price===0&&/\b(retorno|revis[aã]o|retoque)\b/i.test(label))||(appointment?.expectedReturnId&&procedure?.price===0));
}
function findLastPatientAppliedLot(s,patientId,today=dateKey()){
  const completed=(s.visits||[]).filter(v=>v.patientId===patientId&&v.status==='concluido'&&(v.consumptions||[]).length).slice().sort((a,b)=>String(b.completedAt||b.date).localeCompare(String(a.completedAt||a.date)));
  for(const prev of completed){
    for(const c of prev.consumptions){
      const prod=(s.products||[]).find(p=>p.id===c.productId&&p.active!==false);
      if(!prod||prod.usage==='material')continue;
      const sameLot=(s.stockLots||[]).find(l=>l.id===c.lotId&&l.active!==false&&l.balanceUnits>0&&l.expiry>=today);
      const fefo=sameLot?{lotId:sameLot.id,lotCode:sameLot.code,balanceUnits:sameLot.balanceUnits,expiry:sameLot.expiry}:suggestFefoLots(s,prod.id,null,today)[0]||null;
      return{date:prev.date,productId:prod.id,productName:prod.name,unit:prod.unit,appliedQuantity:c.quantity,previousLotCode:c.lotCode,suggestedLot:fefo,vialText:sameLot?lotVialSummary(s,sameLot).text:(fefo?`Lote ${fefo.lotCode} (${number(stockQuantity(fefo.balanceUnits))} ${prod.unit})`:'Sem lote válido em estoque')};
    }
  }
  return null;
}
function resolveHistoricalProcedureSupplies(s,patientId,procedureId){
  if(!procedureId)return [];
  const completed=(s.visits||[]).filter(v=>v.status==='concluido'&&(v.procedureId===procedureId||(v.consumptions||[]).some(c=>c.procedureId===procedureId))&&(v.consumptions||[]).length).slice().sort((a,b)=>{
    const samePat=(b.patientId===patientId?1:0)-(a.patientId===patientId?1:0);
    return samePat||String(b.completedAt||b.date).localeCompare(String(a.completedAt||a.date));
  });
  const last=completed[0];if(!last)return [];
  const exec=(last.procedureExecutions||[]).find(e=>e.procedureId===procedureId),sess=Math.max(1,exec?.sessions||last.completionSnapshot?.sessions||1);
  const byProduct=new Map();
  for(const c of last.consumptions||[]){
    if(c.procedureId&&c.procedureId!==procedureId)continue;
    const prod=(s.products||[]).find(p=>p.id===c.productId&&p.active!==false);if(!prod)continue;
    byProduct.set(prod.id,(byProduct.get(prod.id)||0)+Math.max(1,Math.round((c.units??stockUnits(c.quantity))/sess)));
  }
  return [...byProduct].map(([productId,quantityUnits])=>{const p=s.products.find(x=>x.id===productId);return{productId,productName:p.name,unit:p.unit,quantityUnits};});
}
export function resolveVisitPlannedSupplies(s,visit,{procedureId='',quoteSelection='',sessions=1,multiQuote=null}={}){
  const sess=Math.max(1,Number.isFinite(Number(sessions))?Math.floor(Number(sessions)):1);
  const aggregated=new Map();
  const addSupply=(productId,units)=>{
    const prod=(s.products||[]).find(p=>p.id===productId&&p.active!==false);if(!prod||!(units>0))return;
    const cur=aggregated.get(prod.id)||{productId:prod.id,productName:prod.name,unit:prod.unit,totalUnits:0};
    cur.totalUnits+=units;aggregated.set(prod.id,cur);
  };
  if(multiQuote?.quoteId&&multiQuote.quoteItems?.length){
    const q=(s.quotes||[]).find(x=>x.id===multiQuote.quoteId);
    for(const sel of multiQuote.quoteItems){
      const item=q?.items.find(i=>i.id===sel.itemId);if(!item)continue;
      if(item.plannedSupplies?.length){for(const sup of item.plannedSupplies)addSupply(sup.productId,(sup.quantityUnits??stockUnits(sup.quantity))*sel.sessions);}
      else{
        const proc=(s.procedures||[]).find(p=>p.id===item.procedureId);
        if(proc?.defaultSupplies?.length)for(const sup of proc.defaultSupplies)addSupply(sup.productId,(sup.quantityUnits??stockUnits(sup.quantity))*sel.sessions);
      }
    }
    return [...aggregated.values()];
  }
  if(quoteSelection){
    try{
      const [qId,itemId]=JSON.parse(quoteSelection),q=(s.quotes||[]).find(x=>x.id===qId),item=q?.items.find(i=>i.id===itemId);
      if(item?.plannedSupplies?.length){
        for(const sup of item.plannedSupplies)addSupply(sup.productId,(sup.quantityUnits??stockUnits(sup.quantity))*sess);
        return [...aggregated.values()];
      }
    }catch{/* ignore malformed selection */}
  }
  const procId=visit.procedureSnapshot?.id||procedureId||visit.procedureId||'';
  const catalogProc=(s.procedures||[]).find(p=>p.id===procId),effectiveProc=visit.procedureSnapshot||catalogProc;
  const defSupplies=visit.procedureSnapshot?.defaultSupplies?.length?visit.procedureSnapshot.defaultSupplies:catalogProc?.defaultSupplies;
  if(defSupplies?.length){
    for(const sup of defSupplies)addSupply(sup.productId,(sup.quantityUnits??stockUnits(sup.quantity))*sess);
    return [...aggregated.values()];
  }
  if(isReturnOrReviewContext(s,visit,effectiveProc))return [];
  for(const sup of resolveHistoricalProcedureSupplies(s,visit.patientId,procId))addSupply(sup.productId,sup.quantityUnits*sess);
  return [...aggregated.values()];
}

function extraMaterialRowHTML(s,{lotId='',quantity='',reason='',auto=false}={},today=dateKey()){
  const fefoLots=validFefoLots(s,{today});
  return `<div class="op-extra" data-op-extra${auto?' data-auto-supply="true"':''}>${select('extraLot','Lote do material',[{value:'',label:'Sem material adicional'},...fefoLots.map(l=>({value:l.id,label:lotOptionLabel(s,l)}))],lotId)}<div class="op-fields">${input('extraQuantity','Quantidade',quantity,'text','inputmode="decimal"')}${input('extraReason','Descrição do uso',reason,'text','maxlength="300"')}</div>${button('Remover este material','extra-remove')}</div>`;
}
function allocateMarkingFefoLots(s,markings,plannedSupplies,today=dateKey()){
  const chosen=new Array(markings.length).fill('');
  if(!markings.length||!plannedSupplies.length)return chosen;
  const byUnit=new Map();
  for(const sup of plannedSupplies){const list=byUnit.get(sup.unit)||[];list.push(sup);byUnit.set(sup.unit,list);}
  const virtualBalance=new Map((s.stockLots||[]).map(l=>[l.id,l.balanceUnits]));
  markings.forEach((m,idx)=>{
    const candidates=byUnit.get(m.unit)||[];if(!candidates.length)return;
    const matched=(m.product?candidates.find(c=>fold(c.productName).includes(fold(m.product))||fold(m.product).includes(fold(c.productName))):null)||(candidates.length===1?candidates[0]:candidates[0]);
    if(!matched)return;
    const needed=stockUnits(m.quantity),lots=validFefoLots(s,{unit:m.unit,productId:matched.productId,today});
    const fit=lots.find(l=>(virtualBalance.get(l.id)||0)>=needed)||lots[0];
    if(fit){chosen[idx]=fit.id;virtualBalance.set(fit.id,Math.max(0,(virtualBalance.get(fit.id)||0)-needed));}
  });
  return chosen;
}
function buildAutoExtraRowsData(s,plannedSupplies,today=dateKey()){
  const rows=[],missingAlerts=[];
  for(const sup of plannedSupplies){
    const allocs=suggestFefoLots(s,sup.productId,sup.totalUnits,today);
    if(!allocs.length){missingAlerts.push(`${sup.productName} (${unitsText(sup.totalUnits)} ${sup.unit})`);continue;}
    const covered=allocs.reduce((n,a)=>n+a.units,0);
    if(covered<sup.totalUnits&&allocs.length===1){
      rows.push({lotId:allocs[0].lotId,quantity:unitsText(sup.totalUnits),reason:'Aplicado no procedimento',auto:true});
    }else{
      for(const a of allocs)rows.push({lotId:a.lotId,quantity:unitsText(a.units),reason:'Aplicado no procedimento',auto:true});
    }
  }
  return{rows:rows.slice(0,MAX_EXTRA_MATERIALS),missingAlerts};
}
function syncCompletionPlannedSupplies(form,s,today=dateKey()){
  if(typeof form?.querySelectorAll!=='function')return;
  const visit=(s.visits||[]).find(v=>v.id===form.elements?.visitId?.value);if(!visit)return;
  const planned=resolveVisitPlannedSupplies(s,visit,{procedureId:form.elements?.procedureId?.value||'',quoteSelection:form.elements?.quoteSelection?.value||'',sessions:form.elements?.sessions?.value||1,multiQuote:peekMultipleQuote(form)});
  const markingRows=[...form.querySelectorAll('[data-op-consumption]')];
  if(markingRows.length){
    const markings=visitMarkings(visit),picks=allocateMarkingFefoLots(s,markings,planned,today);
    markingRows.forEach((row,i)=>{const sel=row.querySelector('select');if(!sel)return;if(!sel.value||row.dataset.autoLot==='true'){if(picks[i]){sel.value=picks[i];row.dataset.autoLot='true';}else if(row.dataset.autoLot==='true'){sel.value='';delete row.dataset.autoLot;}}});
    return;
  }
  const list=form.querySelector('[data-op-extra-list]');if(!list)return;
  const manualRows=[...list.querySelectorAll('[data-op-extra]')].filter(r=>r.dataset.autoSupply!=='true'&&(r.querySelector('[name=extraLot]')?.value||r.querySelector('[name=extraQuantity]')?.value?.trim()||r.querySelector('[name=extraReason]')?.value?.trim()));
  const {rows,missingAlerts}=buildAutoExtraRowsData(s,planned,today);
  const warnNode=form.querySelector('[data-completion-supply-alert]');
  if(warnNode){warnNode.hidden=!missingAlerts.length;warnNode.textContent=missingAlerts.length?`Atenção: ativo previsto sem lote válido em estoque: ${missingAlerts.join(', ')}. Cadastre o lote ou ajuste o consumo antes de concluir.`:'';}
  for(const r of [...list.querySelectorAll('[data-op-extra]')])if(!manualRows.includes(r))r.remove();
  const toRender=rows.length?rows:(manualRows.length?[]:[{}]);
  if(toRender.length)list.insertAdjacentHTML('afterbegin',toRender.map(r=>extraMaterialRowHTML(s,r,today)).join(''));
}

export function completionForm(s,id,{today=dateKey()}={}){
  const v=s.visits.find(x=>x.id===id);if(!v)throw Error('Consulta indisponível.');
  const selectedProcedure=(s.procedures||[]).find(p=>p.id===v.procedureId),unavailable=v.procedureId&&(!selectedProcedure||selectedProcedure.active===false),fixedProcedure=v.procedureSnapshot;
  const multiple=visitProcedureSnapshots(v).length>1,markings=visitMarkings(v);
  const quoteEntries=(s.quotes||[]).filter(q=>q.patientId===v.patientId&&q.status==='aprovado').flatMap(q=>q.items.filter(x=>remainingSessions(s,q.id,x.id)>0&&(!fixedProcedure||x.procedureId===fixedProcedure.id)).map(x=>({quoteId:q.id,itemId:x.id,procedureId:x.procedureId,value:JSON.stringify([q.id,x.id]),label:`${quoteTitle(q)} · ${x.name} · ${remainingSessions(s,q.id,x.id)} disponível(is)`})));
  const targetProcId=fixedProcedure?.id||v.procedureId||'';
  let preselectedQuote='';
  if(!multiple){
    if(v.quoteId){const fromVisitQuote=quoteEntries.filter(e=>e.quoteId===v.quoteId&&(!targetProcId||e.procedureId===targetProcId));if(fromVisitQuote.length===1)preselectedQuote=fromVisitQuote[0].value;}
    if(!preselectedQuote&&targetProcId){const matching=quoteEntries.filter(e=>e.procedureId===targetProcId);if(matching.length===1)preselectedQuote=matching[0].value;}
  }
  const initialProcId=targetProcId||(preselectedQuote?quoteEntries.find(e=>e.value===preselectedQuote)?.procedureId||'':'');
  const effectiveProc=fixedProcedure||(s.procedures||[]).find(p=>p.id===initialProcId);
  const planned=multiple?[]:resolveVisitPlannedSupplies(s,v,{procedureId:initialProcId,quoteSelection:preselectedQuote,sessions:1});
  const markingPicks=markings.length?allocateMarkingFefoLots(s,markings,planned,today):[];
  const {rows:autoExtras,missingAlerts}=!markings.length?buildAutoExtraRowsData(s,planned,today):{rows:[],missingAlerts:[]};
  const extraRowsToRender=autoExtras.length?autoExtras:[{}];
  const isRetContext=isReturnOrReviewContext(s,v,effectiveProc),lastApplied=!markings.length&&(isRetContext||(!planned.length&&effectiveProc?.price===0))?findLastPatientAppliedLot(s,v.patientId,today):null;
  const retouchBanner=lastApplied?`<div class="op-retouch-card" data-retouch-card><div><strong>Retorno / Revisão · última aplicação desta paciente</strong><p>${esc(lastApplied.productName)} · ${number(lastApplied.appliedQuantity)} ${esc(lastApplied.unit)} em ${day(lastApplied.date)} (lote ${esc(lastApplied.previousLotCode)}) · ${esc(lastApplied.vialText)}</p></div>${lastApplied.suggestedLot?`<div class="op-actions">${button(`Usar lote ${esc(lastApplied.suggestedLot.lotCode)} para retoque`,'return-retouch-pick',lastApplied.suggestedLot.lotId,`data-qty=""`,'secondary')}${[2,4,6,10,15].map(q=>button(`+${q} ${esc(lastApplied.unit)}`,'return-retouch-pick',lastApplied.suggestedLot.lotId,`data-qty="${q}"`,'quote-hint-action')).join('')}</div>`:''}<small>Se não houve aplicação complementar neste retorno, mantenha os campos abaixo em branco e conclua sem nova cobrança.</small></div>`:'';
  const unitCounts=markings.reduce((acc,m)=>{acc[m.unit]=(acc[m.unit]||0)+1;return acc;},{});
  return{title:'Revisar e concluir consulta',action:'visit-complete',body:`<input type="hidden" name="visitId" value="${esc(v.id)}"><p>${esc(s.patients.find(p=>p.id===v.patientId)?.name)} · ${day(v.date)}</p>${fixedProcedure?`<input type="hidden" name="procedureId" value="${esc(fixedProcedure.id)}"><div class="op-note" data-procedure-snapshot><strong>Procedimento preservado nesta consulta</strong><p>${esc(fixedProcedure.name)} · versão ${fixedProcedure.version}</p><p>Valor avulso ${money(fixedProcedure.price)} · custo base ${money(fixedProcedure.cost)}. Os materiais utilizados são somados ao custo na conclusão.</p><p>A versão escolhida na abertura é preservada. Os procedimentos definidos nas marcações também entram na conferência de documentos, materiais e cobrança.</p></div>`:select('procedureId','Procedimento do catálogo',[{value:'',label:'Selecione o procedimento'},...options(s.procedures||[]),...(unavailable?[{value:v.procedureId,label:(selectedProcedure?.name||v.procedureSnapshot?.name||'Procedimento anterior')+' — indisponível',disabled:true}]:[])],initialProcId,'required')}${unavailable?'<p class="op-warning">O procedimento escolhido no início está inativo ou indisponível. '+(fixedProcedure?'Reative esse cadastro antes de concluir; a versão selecionada será preservada.':'Reative o cadastro ou selecione outro antes de concluir.')+'</p>':''}${multiple?multipleQuoteHTML(s,v):`<div class="op-fields">${select('quoteSelection','Sessão de orçamento aprovado',[{value:'',label:'Sem orçamento: cobrança do procedimento'},...quoteEntries],preselectedQuote)}${input('sessions','Sessões utilizadas',1,'number','required min="1" max="1000"')}</div>`}<fieldset class="op-fieldset"><legend>Consumo das marcações</legend>${markings.length?markings.map((m,i)=>{const unitLots=validFefoLots(s,{unit:m.unit,today}),picked=markingPicks[i]||'';return `<div class="op-consumption" data-op-consumption ${picked?'data-auto-lot="true"':''} ${attr('data-photo-id',m.photoId)} ${attr('data-point-id',m.pointId)} ${attr('data-quantity',m.quantity)} ${attr('data-unit',m.unit)}><p><strong>${esc(m.region)}</strong> · ${number(m.quantity)} ${esc(m.unit)}${m.product?' · '+esc(m.product):''}</p><div class="op-consumption-controls">${select('lot-'+i,'Lote usado nesta marcação (vence primeiro no topo)',[{value:'',label:'Selecione o lote correspondente'},...unitLots.map(l=>({value:l.id,label:lotOptionLabel(s,l)}))],picked,'required')}${unitCounts[m.unit]>1?button('Usar este mesmo lote nas demais marcações','marking-lot-propagate',String(i),`data-unit="${esc(m.unit)}"`,'catalog-text-button op-propagate-lot'):''}</div></div>`;}).join(''):empty('Nenhuma marcação com quantidade nesta consulta.')}</fieldset><p class="op-warning" data-completion-supply-alert ${missingAlerts.length?'':'hidden'}>${missingAlerts.length?esc(`Atenção: ativo previsto sem lote válido em estoque: ${missingAlerts.join(', ')}. Cadastre o lote ou ajuste o consumo antes de concluir.`):''}</p><output class="calc-preview" data-completion-preview aria-live="polite"></output>${retouchBanner}<fieldset class="op-fieldset"><legend>Produtos e materiais baixados no estoque</legend><p class="op-note">Ativos aplicados no procedimento (sugeridos automaticamente pelo lote que vence primeiro) e <strong>Materiais adicionais (opcional)</strong> como luvas, seringas e soro. Use uma linha para cada lote.</p><div data-op-extra-list>${extraRowsToRender.map(r=>extraMaterialRowHTML(s,r,today)).join('')}</div>${button('+ Adicionar outro material','extra-add')}</fieldset><p class="op-note">Confirme o produto e a quantidade de cada lote antes de concluir. Apenas lotes válidos, com saldo e produto ativo aparecem na lista.</p><label class="op-check"><input type="checkbox" name="reviewed" required> Revisei procedimento, lotes, quantidades e cobrança. ${modeText('Quero concluir este atendimento de demonstração.','Quero concluir este atendimento.')}</label><p class="op-warning">A conclusão preserva o registro, baixa lotes e utiliza sessões em uma única gravação. Depois, acrescente correções por adendo.</p>`};
}

export function quoteDocumentHTML(state,quote){
 const patient=state.patients.find(x=>x.id===quote.patientId),totals=quoteTotals(quote.items,quote.discountBps);
 const linkedBill=quote.billId?(state.bills||[]).find(b=>b.id===quote.billId):null;
 const lastVisit=patient?(state.visits||[]).filter(v=>v.patientId===patient.id&&v.professionalId).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0]:null;
 const profId=quote.professionalId||linkedBill?.professionalId||patient?.professionalId||lastVisit?.professionalId||currentProfessional(state)?.id||DEFAULT_PROFESSIONAL_ID;
 const pb=professionalBrand(state,profId),isRayane=pb.id==='prof-rayane-morais'||/rayane/i.test(pb.name||'');
 const logo=esc(new URL(isRayane?'./assets/logo-rayane.png':'./assets/logo.png',import.meta.url).href);
 const fontSerif=esc(new URL('./assets/CormorantGaramond.ttf',import.meta.url).href);
 const fontSans=esc(new URL('./assets/Poppins-Regular.ttf',import.meta.url).href);
 const statusLabel={rascunho:'Rascunho',aprovado:'Aprovada',cancelado:'Cancelada'}[quote.status]||quote.status;
 const issuedAt=quote.updatedAt||quote.createdAt?new Date(quote.updatedAt||quote.createdAt).toLocaleDateString('pt-BR'):new Date().toLocaleDateString('pt-BR');
 const headerTitle=isRayane?(pb.name||'Dra. Rayane Morais'):'Ana Maria Jacob';
 const headerTag=(isRayane?'HARMONIZAÇÃO FACIAL E ESTÉTICA REGENERATIVA · ':'ESTÉTICA AVANÇADA · ')+modeText('PILOTO LOCAL / DOCUMENTO DE DEMONSTRAÇÃO','PROPOSTA PERSONALIZADA');
 const headerMeta=isRayane
  ?`${esc([pb.legalName||pb.name,pb.councilCredential,pb.taxId?'CPF '+pb.taxId:''].filter(Boolean).join(' · '))}<br>${esc(['Rua Clotildes Borges, 370 · sala 504 · Betim/MG',pb.whatsapp?formatPhoneBR(pb.whatsapp):'',pb.instagram||''].filter(Boolean).join(' · '))}`
  :'Ana Maria Costa Jacob Neri · Farmacêutica · CRF/MG 40880<br>Rua Clotildes Borges, 370 · sala 504 · Betim/MG · (31) 99584-4803';
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Proposta · ${esc(quoteTitle(quote))}</title><style>
 @font-face{font-family:Cormorant;src:url("${fontSerif}") format("truetype");font-display:swap}
 @font-face{font-family:Poppins;src:url("${fontSans}") format("truetype");font-display:swap}
 *{box-sizing:border-box}
 body{font:14px/1.65 Poppins,"Segoe UI",sans-serif;color:#32251f;background:#faf6f1;margin:0;padding:28px 18px}
 .sheet{max-width:860px;margin:0 auto;background:#fffdf9;border:1px solid #e5d8c7;border-top:4px solid ${isRayane?'#8c6245':'#c5a059'};border-radius:18px;padding:38px 42px;box-shadow:0 16px 40px rgba(50,37,31,.06)}
 header{display:flex;justify-content:space-between;align-items:center;gap:24px;padding-bottom:22px;margin-bottom:26px;border-bottom:1px solid #e5d8c7}
 .brand-box{position:relative;display:block;overflow:hidden;aspect-ratio:${isRayane?'2.06':'1.52'};width:${isRayane?'210px':'168px'};flex:none}
 .brand-box img{${isRayane?'width:100%;height:100%;object-fit:contain;display:block':'position:absolute;width:142%;max-width:none;height:auto;left:-22%;top:-13%'}}
 .clinic-meta{text-align:right}
 .clinic-meta h1{font:500 28px/1.1 Cormorant,Georgia,serif;color:#32251f;margin:0}
 .clinic-meta .tag{font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:${isRayane?'#8c6245':'#8b6420'};margin:5px 0 8px}
 .clinic-meta p{margin:0;font-size:12px;color:#6f6158;line-height:1.55}
 .proposal-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:18px}
 .eyebrow{font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:${isRayane?'#8c6245':'#8b6420'};margin:0 0 6px}
 .proposal-head h2{font:500 32px/1.12 Cormorant,Georgia,serif;color:#32251f;margin:0}
 .status-pill{display:inline-block;padding:5px 12px;border-radius:999px;border:1px solid #d8c7b2;background:#f7f0e2;color:${isRayane?'#8c6245':'#8b6420'};font-size:11px;font-weight:600;letter-spacing:.04em;white-space:nowrap}
 .quote-meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;padding:16px 18px;border:1px solid #eadfce;border-radius:12px;background:#fbf7f1;margin-bottom:24px}
 .quote-meta span{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${isRayane?'#8c6245':'#8b6420'};margin-bottom:4px}
 .quote-meta strong{display:block;font-size:14px;font-weight:600;color:#32251f}
 .quote-meta small{display:block;font-size:12px;color:#6f6158;margin-top:2px}
 table{border-collapse:collapse;width:100%;margin:0 0 22px;font-size:13px}
 th,td{border-bottom:1px solid #ede4d8;text-align:left;padding:12px 10px;vertical-align:top}
 th{background:#f7f1e9;color:#6f6158;font-size:11px;letter-spacing:.08em;text-transform:uppercase;font-weight:600}
 th.num,td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 td strong{display:block;color:#32251f;font-weight:600}
 small{display:block;color:#6f6158;font-size:12px}
 .quote-summary{margin-left:auto;max-width:360px;padding:18px 20px;border:1px solid #e3cfcc;border-radius:14px;background:#fcf6f7;break-inside:avoid}
 .summary-row{display:flex;justify-content:space-between;gap:14px;font-size:13px;color:#6f6158;padding:4px 0;font-variant-numeric:tabular-nums}
 .summary-row strong{color:#32251f;font-weight:500}
 .summary-total{display:flex;justify-content:space-between;align-items:baseline;gap:14px;margin-top:10px;padding-top:12px;border-top:1px solid #dfcad0}
 .summary-total span{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:${isRayane?'#9c4b52':'#703046'};font-weight:600}
 strong.total{font:600 28px/1.1 Cormorant,Georgia,serif;color:${isRayane?'#9c4b52':'#703046'};font-variant-numeric:tabular-nums}
 .quote-conditions{display:grid;grid-template-columns:1fr 1.4fr;gap:20px;margin-top:24px;padding-top:20px;border-top:1px solid #ede4d8;break-inside:avoid}
 h3{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:${isRayane?'#8c6245':'#8b6420'};margin:0 0 8px;font-weight:600}
 .methods{display:flex;flex-wrap:wrap;gap:8px;margin:0}
 .method-chip{display:inline-block;padding:5px 11px;border:1px solid #e2d4c2;border-radius:999px;background:#fffdf9;font-size:12px;color:#32251f}
 p.copy{margin:0;white-space:pre-wrap;font-size:13px;color:#4a3d36}
 .quote-notes{margin-top:18px;padding:16px 18px;border-left:3px solid ${isRayane?'#8c6245':'#c5a059'};background:#fbf7f1;border-radius:0 10px 10px 0;break-inside:avoid}
 footer{margin-top:28px;padding-top:16px;border-top:1px solid #ede4d8;display:flex;justify-content:space-between;gap:16px;align-items:flex-end;break-inside:avoid}
 .note{color:#6f6158;font-size:11px;line-height:1.6;margin:0;max-width:560px}
 .signature-note{text-align:right;font-size:11px;color:${isRayane?'#8c6245':'#8b6420'};white-space:nowrap}
 @media print{@page{size:A4 portrait;margin:14mm 15mm}body{background:#fff;padding:0;font-size:12px;print-color-adjust:exact;-webkit-print-color-adjust:exact}.sheet{max-width:none;border:0;border-top:3px solid ${isRayane?'#8c6245':'#c5a059'};border-radius:0;padding:10px 0 0;box-shadow:none}tr,header,footer,.quote-meta,.quote-summary,.quote-conditions,.quote-notes{break-inside:avoid}thead{display:table-header-group}h2,h3{break-after:avoid}}
 @media(max-width:640px){body{padding:12px}.sheet{padding:22px 18px}header,.proposal-head,footer{flex-direction:column;align-items:flex-start}.clinic-meta,.signature-note{text-align:left}.quote-meta,.quote-conditions{grid-template-columns:1fr}table{font-size:11px}th,td{padding:8px 5px}}
 </style></head><body><article class="sheet">
 <header><span class="brand-box"><img src="${logo}" alt="${esc(pb.brandName||headerTitle)}"></span><div class="clinic-meta"><h1>${esc(headerTitle)}</h1><p class="tag">${esc(headerTag)}</p><p>${headerMeta}</p></div></header>
 <div class="proposal-head"><div><p class="eyebrow">PROPOSTA DE CUIDADOS</p><h2>${esc(quoteTitle(quote))}</h2></div><span class="status-pill">${esc(statusLabel)}</span></div>
 <div class="quote-meta"><div><span>Paciente</span><strong>${esc(patient?.name||'Não informada')}</strong>${patient?.phone?`<small>${esc(patient.phone)}</small>`:''}</div><div><span>Validade</span><strong>${esc(quoteValidity(quote))}</strong><small>Emissão: ${esc(issuedAt)}</small></div><div><span>Referência</span><strong>Versão ${quote.version}</strong><small>estado ${esc(quote.status)}</small></div></div>
 <table><thead><tr><th>Item</th><th>Quantidade</th><th class="num">Preço ofertado</th><th class="num">Desconto</th><th class="num">Total do item</th></tr></thead><tbody>${quote.items.map(x=>{const line=validateQuoteItem(x);return `<tr><td><strong>${esc(x.name)}</strong><small>${x.type==='product'?'Produto':'Procedimento'}</small></td><td>${esc(quoteQuantity(x))}</td><td class="num">${money(x.unitPrice)}</td><td class="num">${number(line.discountBps/100)}%${line.discount?`<small>− ${money(line.discount)}</small>`:''}</td><td class="num"><strong>${money(line.total)}</strong></td></tr>`;}).join('')}</tbody></table>
 <div class="quote-summary"><div class="summary-row"><span>Subtotal</span><strong>${money(totals.subtotal)}</strong></div><div class="summary-row"><span>Descontos dos itens</span><strong>${money(totals.itemDiscount)}</strong></div><div class="summary-row"><span>Desconto geral (${number(totals.discountBps/100)}%)</span><strong>${money(totals.discount)}</strong></div><div class="summary-total"><span>Total da proposta</span><strong class="total">Total: ${money(totals.total)}</strong></div></div>
 <div class="quote-conditions"><div><h3>Formas de pagamento</h3>${quote.paymentMethods?.length?`<p class="methods">${quote.paymentMethods.map(x=>`<span class="method-chip">${esc(paymentLabels[x]||x)}</span>`).join('')}</p>`:'<p class="copy">A combinar com a clínica.</p>'}</div><div><h3>Condições de pagamento</h3><p class="copy">${esc(quote.conditions||'A combinar no agendamento.')}</p></div></div>
 ${quote.notes?`<section class="quote-notes"><h3>Observações</h3><p class="copy">${esc(quote.notes)}</p></section>`:''}
 <footer><p class="note">${modeText('Proposta de teste (PILOTO LOCAL). ','')}Este documento apresenta os valores e condições da proposta e não comprova pagamento, assinatura ou consentimento clínico.${isRayane&&pb.pixKey?` Chave PIX profissional: ${esc(pb.pixKey)}.`:''}</p><span class="signature-note">${esc(isRayane?(pb.instagram||pb.name):'anamariajacob.com.br')}</span></footer>
 </article></body></html>`;
}
export function safeCSV(rows){const cell=value=>{let v=String(value??'');if(/^[\s]*[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n');}
function download(content,type,name){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export function quoteProductDeliverForm(s,quoteId,itemId,{today=dateKey()}={}){
  const q=(s.quotes||[]).find(x=>x.id===quoteId);if(!q||q.status!=='aprovado')throw Error('A entrega exige um orçamento aprovado.');
  const item=(q.items||[]).find(x=>x.id===itemId);if(!item||item.type!=='product')throw Error('Selecione um produto do orçamento.');
  const bal=quoteProductDeliveryBalance(s,q.id,item.id);if(bal.remainingUnits<=0)throw Error('Este produto já foi totalmente entregue.');
  const fefoLots=validFefoLots(s,{productId:item.productId,unit:item.unit,today});
  const suggested=suggestFefoLots(s,item.productId,bal.remainingUnits,today)[0]||null;
  const defaultQty=suggested?unitsText(suggested.units):unitsText(bal.remainingUnits);
  return{title:`Entregar produto · ${item.name}`,action:'quote-product-deliver-save',submit:'Confirmar entrega e baixar estoque',body:`<input type="hidden" name="quoteId" value="${esc(q.id)}"><input type="hidden" name="itemId" value="${esc(item.id)}"><input type="hidden" name="unit" value="${esc(item.unit)}"><input type="hidden" name="expectedQuoteVersion" value="${q.version}"><p><strong>${esc(item.name)}</strong> · pedido ${number(bal.ordered)} ${esc(bal.unit)} · já entregue ${number(bal.delivered)} ${esc(bal.unit)} · <strong>saldo a entregar ${number(bal.remaining)} ${esc(bal.unit)}</strong></p>${select('lotId','Lote para baixa (o que vence primeiro aparece no topo)',[{value:'',label:'Selecione um lote válido'},...fefoLots.map(l=>({value:l.id,label:lotOptionLabel(s,l),extra:`data-lot-version="${l.version}"`}))],suggested?.lotId||'','required')}${!fefoLots.length?'<p class="op-warning">Não há lote válido com saldo para este produto. Registre a entrada do lote no Estoque antes de entregar.</p>':''}<div class="op-fields">${input('quantity',`Quantidade entregue agora (${item.unit})`,defaultQty,'text','required inputmode="decimal"')}${input('date','Data da entrega',today,'date','required')}</div>${textarea('reason','Registro / observação da entrega (obrigatório, mín. 5 caracteres)','Entrega de produto do orçamento aprovado',500)}<p class="op-note">A entrega baixa o lote imediatamente e atualiza o custo realizado da proposta no Financeiro.</p>`};
}
export function quoteDeliveryReverseForm(s,deliveryId,{today=dateKey()}={}){
  const d=(s.quoteProductDeliveries||[]).find(x=>x.id===deliveryId);if(!d)throw Error('Entrega não encontrada.');
  const q=(s.quotes||[]).find(x=>x.id===d.quoteId),lot=(s.stockLots||[]).find(x=>x.id===d.lotId);
  if(!q||!lot)throw Error('Vínculo de orçamento ou lote indisponível.');
  return{title:`Estornar entrega · ${d.productName}`,action:'quote-product-delivery-reverse-save',submit:'Confirmar estorno e devolver ao lote',body:`<input type="hidden" name="deliveryId" value="${esc(d.id)}"><input type="hidden" name="expectedQuoteVersion" value="${q.version}"><input type="hidden" name="expectedLotVersion" value="${lot.version}"><p><strong>${esc(d.productName)}</strong> · ${number(d.quantity)} ${esc(d.unit)} · lote ${esc(d.lotCode)} · entregue em ${day(d.date)}</p>${input('date','Data do estorno',today,'date','required')}${textarea('reason','Motivo obrigatório do estorno (mín. 5 caracteres)','',500)}<label class="op-check"><input type="checkbox" name="confirmedStockReturn" required> Confirmo a devolução intacta ao mesmo lote (${esc(d.lotCode)}) ou a correção de uma baixa registrada indevidamente.</label><p class="op-warning">O estorno preserva o evento original no histórico, devolve a quantidade ao lote e recompõe o saldo a entregar do orçamento.</p>`};
}

export function quoteDetails(q,s=null){
  const totals=quoteTotals(q.items,q.discountBps);
  const productItems=q.items.filter(i=>i.type==='product');
  let deliveriesSection='';
  if(s&&productItems.length){
    const deliveries=(s.quoteProductDeliveries||[]).filter(d=>d.quoteId===q.id);
    const reversals=new Map((s.quoteProductDeliveryReversals||[]).filter(r=>r.quoteId===q.id).map(r=>[r.deliveryId,r]));
    deliveriesSection=`<h3>Entregas de produtos deste orçamento</h3><div class="quote-deliveries-summary">${productItems.map(item=>{const bal=quoteProductDeliveryBalance(s,q.id,item.id);return `<div class="quote-delivery-summary-row"><div><strong>${esc(item.name)}</strong> · entregue ${number(bal.delivered)} de ${number(bal.ordered)} ${esc(bal.unit)} (restam ${number(bal.remaining)} ${esc(bal.unit)})</div>${q.status==='aprovado'&&bal.remainingUnits>0?button('Entregar / Dar baixa','quote-product-deliver',q.id,`data-item-id="${esc(item.id)}"`,'primary quote-mini-btn'):''}</div>`;}).join('')}</div>${deliveries.length?`<div class="table-wrap"><table><thead><tr><th>Data</th><th>Produto / lote</th><th>Quantidade</th><th>Motivo</th><th>Situação</th></tr></thead><tbody>${deliveries.slice().reverse().map(d=>{const rev=reversals.get(d.id);return `<tr><td>${day(d.date)}</td><td><strong>${esc(d.productName)}</strong><small>Lote ${esc(d.lotCode)} · val. ${day(d.expiry)}</small></td><td>${number(d.quantity)} ${esc(d.unit)}</td><td>${esc(d.reason)}${rev?`<small>Estornado em ${day(rev.date)}: ${esc(rev.reason)}</small>`:''}</td><td>${rev?pill('Estornada'):`${pill('Entregue','good')} ${q.status==='aprovado'?button('Estornar entrega','quote-delivery-reverse',d.id,'','catalog-text-button'):''}`}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="op-note">Nenhuma entrega de produto registrada ainda.</p>'}`;
  }
  return `<h3>Condições de pagamento</h3><p>${(q.paymentMethods||[]).map(x=>esc(paymentLabels[x]||x)).join(' · ')||'Formas de pagamento não definidas.'}</p><p class="op-pre">${esc(q.conditions||'Condições não informadas.')}</p>${q.notes?`<h3>Observações para a paciente</h3><p class="op-pre">${esc(q.notes)}</p>`:''}<p>Subtotal ${money(totals.subtotal)} · descontos nos itens ${money(totals.itemDiscount)} · desconto geral ${money(totals.discount)} · total ${money(totals.total)}</p>${deliveriesSection}<h3>Versões e decisões</h3>${(q.history||[]).map(x=>`<details><summary>Versão ${x.version} · ${esc(x.status)} · ${esc(new Date(x.at).toLocaleString('pt-BR'))}</summary>${x.snapshot?`<p>${esc(quoteTitle(x.snapshot))} · total ${money(x.snapshot.total)}</p>${x.snapshot.items.map(item=>`<p>${esc(item.name)} · ${esc(quoteQuantity(item))} × ${money(item.unitPrice)} · desconto ${number((item.discountBps||0)/100)}%</p>`).join('')}<p class="op-pre">${esc(x.snapshot.conditions)}</p><p class="op-pre">${esc(x.snapshot.notes||'')}</p><p>${(x.snapshot.paymentMethods||[]).map(p=>esc(paymentLabels[p]||p)).join(' · ')}</p>`:''}<p>${esc(x.note||'Versão preservada')}</p></details>`).join('')||empty('Primeira versão da proposta.')}<p>Versão atual: ${q.version} · ${esc(q.status)}</p>`;
}

export function stockPositionCSVRows(s,today=dateKey()){
  const products=new Map((s.products||[]).map(p=>[p.id,p]));
  const sorted=(s.stockLots||[]).slice().sort((a,b)=>a.expiry.localeCompare(b.expiry)||(a.balanceUnits-b.balanceUnits));
  return [
    ['Produto','Marca','Unidade','Lote','Validade','Dias para vencer','Situação','Quantidade inicial','Saldo atual','Frasco / rendimento','Estoque mínimo','Custo por unidade (R$)','Valor do saldo (R$)','Fornecedor','Primeira utilização'],
    ...sorted.map(l=>{
      const p=products.get(l.productId),vial=lotVialSummary(s,l),initial=lotInitialUnits(s,l),dLeft=daysBetween(today,l.expiry);
      const status=l.expiry<today?(l.balanceUnits>0?'Vencido com saldo (descartar)':'Vencido sem saldo'):l.balanceUnits<=0?'Sem saldo':dLeft<=30?'Vencendo em até 30 dias':dLeft<=60?'Vencendo em até 60 dias':'Disponível';
      return [p?.name||'',p?.brand||'',l.unit,l.code,l.expiry,String(dLeft),status,number(stockQuantity(initial)),number(stockQuantity(l.balanceUnits)),vial.text,p?.minStock==null?'':number(p.minStock),decimal(l.unitCost),decimal(lineCost(l.unitCost,l.balanceUnits)),l.supplier||'',vial.firstUse||''];
    })
  ];
}

// API de ações também utilizável pelo app; dados são objetos simples normalizados pela UI.
export async function handleOperationsAction(action,data,context){
  const activeProf=context?.activeDoctorId||activeClinicDoctorId(context?.getCanonicalState?.()||context?.getState?.()||context?.state)||'';
  const withOwner=(s,collection,payload)=>{
    if(!activeProf||payload.professionalId)return payload;
    const existing=(s[collection]||[]).find(x=>x.id===payload.id);
    if(existing)return existing.professionalId?{...payload,professionalId:existing.professionalId}:payload;
    return {...payload,professionalId:activeProf};
  };
  const common={operationId:data.operationId||uid(),now:data.now||new Date().toISOString(),today:data.today||dateKey()},runners={
  'product-save':s=>saveProduct(s,{...common,data:withOwner(s,'products',data)}), 'procedure-save':s=>saveProcedure(s,{...common,data:withOwner(s,'procedures',data)}),
  'catalog-state-save':s=>setCatalogActive(s,{...common,data}),
  'lot-save':s=>{
    const {financeExpense,...rawLot}=data;
    const lotData=withOwner(s,'stockLots',rawLot);
    const lot=receiveLot(s,{...common,data:lotData});
    if(financeExpense){
      const product=(s.products||[]).find(p=>p.id===lot.productId);
      const expProf=lot.professionalId||product?.professionalId||activeProf||'';
      const description=`Compra de estoque · ${product?.name||'Produto'} · lote ${lot.code}${lot.supplier?' ('+lot.supplier+')':''}`.slice(0,200);
      const expense=saveExpense(s,{id:common.operationId+':expense',description,amount:financeExpense.amount,dueDate:financeExpense.dueDate||common.today,category:financeExpense.category||'variavel',...(expProf?{professionalId:expProf}:{})},{operationId:common.operationId+':expense-op',date:common.today});
      if(financeExpense.paidNow)payExpense(s,{id:common.operationId+':expense-pay',operationId:common.operationId+':expense-pay-op',expenseId:expense.id,amount:financeExpense.amount,date:financeExpense.paidDate||common.today,method:financeExpense.method||'Pix',...(expProf?{paidBy:expProf}:{})});
    }
    return lot;
  },
  'lot-edit-save':s=>editLot(s,{...common,data}), 'lot-adjust-save':s=>adjustStock(s,{...common,data}),
  'lot-batch-save':s=>{
    const items=Array.isArray(data.lots)?data.lots:[];
    if(!items.length)throw Error('Preencha ao menos um lote da nota para registrar.');
    return items.map((lotData,idx)=>receiveLot(s,{...common,operationId:`${common.operationId}:${idx}`,data:withOwner(s,'stockLots',{id:lotData.id||uid(),...lotData})}));
  },
  'quote-save':s=>saveQuote(s,{...common,data:withOwner(s,'quotes',data)}), 'quote-approve-save':s=>approveQuote(s,{...common,...data}),
  'quote-cancel-save':s=>cancelQuote(s,{...common,...data}),
  'quote-product-deliver-save':s=>deliverQuoteProduct(s,{...common,...data}),
  'quote-product-delivery-reverse-save':s=>reverseQuoteProductDelivery(s,{...common,...data}),
  'visit-complete':s=>completeVisit(s,{...common,...data},{documentCheck:context.documentCheck}),
  'visit-addendum-save':s=>addVisitAddendum(s,{...common,...data})};
  const runner=runners[action];if(!runner)throw Error('Ação operacional desconhecida.');let result;await context.mutate(s=>{result=runner(s);});return result;
}
const mounts=new WeakMap();
export function mountOperations(host,context){mounts.get(host)?.();const controller=new AbortController();let busy=false,dialog=null;const signal=controller.signal,getState=context.getState||(()=>context.state),notify=(message,error=false)=>context.notify?.(message,error);
  function refreshCatalogList(){const list=host.querySelector('[data-catalog-list]');if(list)list.innerHTML=renderCatalogList(getState(),catalogView);}
  function renderCatalog(){host.innerHTML=catalogPage(getState());const heading=host.querySelector('h1');if(heading){heading.tabIndex=-1;heading.focus();}}
  function refreshQuotePicker(form){const target=form.querySelector('[data-quote-results]');if(target)target.innerHTML=quotePickerResults(getState(),form.elements.quoteSearch.value,form.elements.quoteType.value);}
  function close(){if(busy)return false;const form=dialog?.querySelector('form');if(form?.dataset.unsaved&&!confirm('Há alterações não salvas neste formulário. Descartar?'))return false;dialog?.close();dialog?.remove();dialog=null;return true;}
  function modal(config){if(context.beforeOperation?.()===false||!close())return;dialog=document.createElement('dialog');dialog.className='op-dialog';const titleId='op-title-'+uid();dialog.setAttribute('aria-labelledby',titleId);dialog.innerHTML=`<form data-op-form="${config.action||'view'}"><header><h2 id="${titleId}">${esc(config.title)}</h2>${button('Fechar','modal-close','','aria-label="Fechar janela"')}</header><input type="hidden" name="operationId" value="${uid()}"><div class="op-dialog-body">${config.body}</div><p class="op-form-error" role="alert"></p><footer>${button('Cancelar','modal-close')}${config.action?'<button class="primary" type="submit">'+(config.submit||'Salvar')+'</button>':''}</footer></form>`;host.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();close();},{signal});syncProcedureDocumentSelection(dialog.querySelector('form'));dialog.showModal();updateFormPreviews(dialog.querySelector('form'),getState());}
  const findQuote=id=>getState().quotes?.find(x=>x.id===id)||(()=>{throw Error('Orçamento indisponível.');})();
  host.addEventListener('click',async e=>{const el=e.target.closest('[data-op]');if(!el||!host.contains(el))return;e.preventDefault();if(busy)return;const action=el.dataset.op,id=el.dataset.id,s=getState();try{
    if(action==='extra-add'||action==='extra-remove'){
      // Materiais adicionais da conclusão: uma linha por lote, sem limite prático de um só.
      const form=el.closest('[data-op-form]'),list=form?.querySelector('[data-op-extra-list]');if(!list)return;
      const reset=row=>{delete row.dataset.autoSupply;row.querySelectorAll('input').forEach(field=>{field.value='';field.defaultValue='';});const sel=row.querySelector('select');sel.querySelectorAll('option[selected]').forEach(o=>o.removeAttribute('selected'));sel.value='';};
      if(action==='extra-add'){if(list.children.length>=MAX_EXTRA_MATERIALS)throw Error(`Limite de ${MAX_EXTRA_MATERIALS} materiais adicionais por atendimento.`);const row=list.firstElementChild.cloneNode(true);reset(row);list.append(row);row.querySelector('select').focus();}
      else{const row=el.closest('[data-op-extra]');if(list.children.length>1)row.remove();else reset(row);}
      form.dataset.unsaved='true';updateFormPreviews(form,s);return;
    }
    if(action==='marking-lot-propagate'){
      const form=el.closest('[data-op-form]'),sourceRow=el.closest('[data-op-consumption]'),chosen=sourceRow?.querySelector('select')?.value||'';
      if(!chosen){notify('Selecione primeiro um lote nesta marcação.',true);return;}
      const unit=el.dataset.unit||'';
      for(const row of form.querySelectorAll('[data-op-consumption]')){if(unit&&row.dataset.unit!==unit)continue;const sel=row.querySelector('select');if(sel&&[...sel.options].some(o=>o.value===chosen)){sel.value=chosen;delete row.dataset.autoLot;}}
      form.dataset.unsaved='true';updateFormPreviews(form,s);return;
    }
    if(action==='return-retouch-pick'){
      const form=el.closest('[data-op-form]'),list=form?.querySelector('[data-op-extra-list]');if(!list)return;
      let target=[...list.querySelectorAll('[data-op-extra]')].find(r=>!r.querySelector('[name=extraLot]')?.value||r.querySelector('[name=extraLot]')?.value===id);
      if(!target){if(list.children.length>=MAX_EXTRA_MATERIALS)throw Error(`Limite de ${MAX_EXTRA_MATERIALS} materiais adicionais por atendimento.`);target=list.firstElementChild.cloneNode(true);list.append(target);}
      delete target.dataset.autoSupply;
      const sel=target.querySelector('[name=extraLot]'),qty=target.querySelector('[name=extraQuantity]'),reason=target.querySelector('[name=extraReason]');
      if(sel)sel.value=id;if(qty){if(el.dataset.qty)qty.value=el.dataset.qty;qty.focus();}if(reason&&!reason.value.trim())reason.value='Retoque complementar de retorno';
      form.dataset.unsaved='true';updateFormPreviews(form,s);return;
    }
    if(action==='quote-supply-add'||action==='quote-supply-remove'){
      const form=el.closest('[data-op-form]'),row=el.closest('[data-op-row]'),list=row?.querySelector('[data-quote-supplies]');if(!list)return;
      if(action==='quote-supply-add'){if(list.children.length>=MAX_SUPPLIES_PER_ITEM)throw Error(`Limite de ${MAX_SUPPLIES_PER_ITEM} ativos ou materiais por procedimento.`);list.insertAdjacentHTML('beforeend',quoteSupplyRowHTML(s,{}));list.lastElementChild?.querySelector('select')?.focus();}
      else{const sRow=el.closest('[data-quote-supply]');if(list.children.length>1)sRow.remove();else{const sel=sRow.querySelector('select'),qty=sRow.querySelector('input'),out=sRow.querySelector('[data-supply-subtotal]');if(sel)sel.value='';if(qty)qty.value='';if(out)out.textContent='';}}
      form.dataset.unsaved='true';updateQuotePreview(form);return;
    }
    if(action==='proc-supply-add'||action==='proc-supply-remove'){
      const form=el.closest('[data-op-form]'),list=form?.querySelector('[data-proc-supplies]');if(!list)return;
      if(action==='proc-supply-add'){if(list.children.length>=MAX_SUPPLIES_PER_ITEM)throw Error(`Limite de ${MAX_SUPPLIES_PER_ITEM} ativos ou materiais padrão por procedimento.`);list.insertAdjacentHTML('beforeend',procedureSupplyRowHTML(s,{}));list.lastElementChild?.querySelector('select')?.focus();}
      else{const sRow=el.closest('[data-proc-supply]');if(list.children.length>1)sRow.remove();else{const sel=sRow.querySelector('select'),qty=sRow.querySelector('input');if(sel)sel.value='';if(qty)qty.value='';}}
      form.dataset.unsaved='true';return;
    }
    if(action==='modal-close'){close();return;}
    if(action==='procedures-standard'){const activeProf=context.activeDoctorId||activeClinicDoctorId(context.getCanonicalState?.()||s)||'';const list=missingStandardProcedures(s,activeProf);if(!list.length){notify('Todos os procedimentos padrão já estão no catálogo.');return;}if(!confirm('Adicionar '+list.length+' procedimentos ao catálogo, cada um ligado ao seu termo?\n\n'+list.map(p=>'• '+p.name).join('\n')+'\n\nO preço começa em R$ 0,00: defina os valores depois em Editar.'))return;busy=true;try{const now=new Date().toISOString(),today=dateKey();await context.mutate(state=>{for(const p of missingStandardProcedures(state,activeProf))saveProcedure(state,{operationId:uid(),now,today,data:{id:p.id,name:p.name,category:p.category,emoji:p.emoji,recordMode:p.recordMode,price:0,cost:0,duration:p.duration,returnDays:0,consentTemplateId:p.consentTemplateId,requiredDocumentIds:[p.consentTemplateId],active:true,...(p.professionalId?{professionalId:p.professionalId}:{})}});});notify(list.length+' procedimentos adicionados. Defina os preços em Editar.');}finally{busy=false;}refreshCatalogList();renderCatalog();return;}
    if(action==='catalog-open'){if(!close())return;catalogView.section=catalogSections[id]?id:'overview';catalogView.query='';catalogView.status='all';renderCatalog();}
    else if(action==='stock-mode'){if(!close())return;catalogView.stockMode=id==='products'?'products':'lots';catalogView.status='all';renderCatalog();}
    else if(action==='stock-filter-product'){if(!close())return;catalogView.stockMode='lots';catalogView.query=id||'';catalogView.status='all';renderCatalog();}
    else if(action==='catalog-refresh'){if(!close())return;busy=true;el.disabled=true;try{if(context.refreshCatalog)await context.refreshCatalog();if(signal.aborted)return;renderCatalog();notify(modeText('Lista atualizada com os dados locais.','Lista atualizada com os dados do servidor.'));}finally{busy=false;if(el.isConnected)el.disabled=false;}}
    else if(action==='catalog-help')modal(catalogHelp(id));
    else if(action==='catalog-status')modal(catalogStatusForm(s,el.dataset.kind,id));
    else if(action==='product-calculate'){const form=el.closest('form'),cost=productUnitCost(cents(form.elements.packageCost.value),form.elements.packageQuantity.value);form.elements.unitCost.value=decimal(cost);form.dataset.unsaved='true';const output=form.querySelector('[data-catalog-cost]');if(output)output.textContent=`${money(cost)} por ${form.elements.unit.value}${cost===0?' — valor arredondado para zero; confira se esta unidade representa o custo adequadamente.':'.'}`;form.elements.unitCost.dataset.auto='true';updateProductPreview(form);}
    else if(action==='product-new'||action==='product-edit')modal(productForm(s,action==='product-edit'?id:null));
    else if(action==='procedure-new'||action==='procedure-edit')modal(procedureForm(s,action==='procedure-edit'?id:null,context));
    else if(action==='lot-new')modal(lotForm(s,{productId:el.dataset.productId||''}));
    else if(action==='lot-batch-new')modal(lotBatchForm(s));
    else if(action==='lot-batch-row-add'||action==='lot-batch-row-remove'){
      const form=el.closest('[data-op-form]'),list=form?.querySelector('[data-lot-batch-list]');if(!list)return;
      if(action==='lot-batch-row-add'){if(list.children.length>=10)throw Error('Limite de 10 lotes por lançamento rápido.');list.insertAdjacentHTML('beforeend',lotBatchRowHTML(s));list.lastElementChild?.querySelector('select')?.focus();}
      else{const row=el.closest('[data-lot-batch-row]');if(list.children.length>1)row?.remove();else if(row){row.querySelectorAll('input').forEach(i=>{i.value='';});const sel=row.querySelector('select');if(sel)sel.value='';}}
      form.dataset.unsaved='true';return;
    }
    else if(action==='lot-edit')modal(lotEditForm(s,id));
    else if(action==='lot-adjust')modal(adjustmentForm(s,id));
    else if(action==='lot-patients')modal(lotPatientsModal(s,id));
    else if(action==='lot-patients-export'){
      const lot=(s.stockLots||[]).find(l=>l.id===id);if(!lot)throw Error('Lote não encontrado.');
      const prod=(s.products||[]).find(p=>p.id===lot.productId),rows=lotTraceabilityRows(s,id);
      const csvRows=[['Data','Paciente','Telefone','Origem','Referência','Detalhe / região','Produto','Lote','Validade','Quantidade','Unidade','Situação'],...rows.map(r=>[r.date,r.patientName,r.patientPhone,r.kind,r.reference,r.detail,prod?.name||'',lot.code,lot.expiry,number(r.quantity),r.unit,r.status])];
      download(safeCSV(csvRows),'text/csv;charset=utf-8',`rastreabilidade-lote-${lot.code.replace(/[^a-zA-Z0-9_-]/g,'_')}.csv`);
      notify('Rastreabilidade do lote exportada em CSV.');
    }
    else if(action==='quote-new'||action==='quote-edit'){const prefillPatientId=action==='quote-new'?(el.dataset.patientId||context.patientId||''):'';modal(quoteForm(s,action==='quote-edit'?id:null,{patientId:prefillPatientId}));}
    else if(action==='quote-item-add'){
      const form=el.closest('form');if(form.querySelectorAll('[data-op-row]').length>=40)throw Error('Limite de 40 itens.');const type=el.dataset.type;if(!['procedure','product'].includes(type))throw Error('Tipo de item inválido.');const item=(type==='product'?s.products:s.procedures)?.find(x=>x.id===id&&x.active!==false);if(!item)throw Error('Cadastro indisponível. Atualize a busca.');
      let row;
      if(type==='product'){row={id:uid(),type,productId:item.id,name:item.name,unit:item.unit,quantity:1,unitPrice:null,unitCost:item.unitCost,discountBps:0};}
      else{
        const plannedSupplies=(item.defaultSupplies||[]).flatMap(ds=>{const prod=(s.products||[]).find(p=>p.id===ds.productId&&p.active!==false);if(!prod)return [];const quantityUnits=ds.quantityUnits??stockUnits(ds.quantity);return[{productId:prod.id,productName:prod.name,brand:prod.brand||'',unit:prod.unit,quantity:stockQuantity(quantityUnits),quantityUnits,unitCost:prod.unitCost,cost:lineCost(prod.unitCost,quantityUnits)}];});
        const baseCost=item.cost,suppliesCost=plannedSupplies.reduce((n,x)=>n+x.cost,0);
        row={id:uid(),type,procedureId:item.id,name:item.name,sessions:1,unitPrice:item.price,unitCost:baseCost+suppliesCost,...(plannedSupplies.length?{baseCost,plannedSupplies}:{}),discountBps:0};
      }
      form.querySelector('[data-op-items]').insertAdjacentHTML('beforeend',quoteRow(s,row));form.dataset.unsaved='true';updateQuotePreview(form);
    }
    else if(action==='quote-row-table-discount'||action==='quote-row-table-price'){const form=el.closest('form');quoteRowToTable(el.closest('[data-op-row]'),{asDiscount:action==='quote-row-table-discount'});form.dataset.unsaved='true';updateQuotePreview(form);}
    else if(action==='quote-row-remove'){const form=el.closest('form');el.closest('[data-op-row]').remove();form.dataset.unsaved='true';updateQuotePreview(form);}
    else if(action==='quote-view'){const q=findQuote(id);modal({title:quoteTitle(q),body:quoteDetails(q,s)});}
    else if(action==='quote-product-deliver'){modal(quoteProductDeliverForm(s,id,el.dataset.itemId));}
    else if(action==='quote-delivery-reverse'){modal(quoteDeliveryReverseForm(s,id));}
    else if(action==='quote-approve'){const q=findQuote(id);modal({title:modeText('Aprovar proposta de demonstração','Aprovar proposta'),action:'quote-approve-save',submit:'Aprovar e vincular cobrança',body:`<input type="hidden" name="quoteId" value="${esc(id)}"><input type="hidden" name="expectedVersion" value="${q.version}"><p>${esc(quoteTitle(q))} · ${money(q.total)}</p>${q.loss?'<p class="op-warning">Atenção: custo estimado maior que o preço. Esta proposta apresenta prejuízo.</p>':''}${textarea('note','Registro da aprovação (obrigatório)',modeText('SIMULAÇÃO LOCAL — sem contratação ou pagamento real.',''),1000)}<label class="op-check"><input type="checkbox" name="approved" required> Revisei valores e condições. Aprovar e gerar uma única cobrança, sem recebimento.</label>`});}
    else if(action==='quote-cancel'){const q=findQuote(id);modal({title:q.status==='aprovado'?'Cancelar orçamento e cobrança':'Cancelar rascunho',action:'quote-cancel-save',submit:'Confirmar cancelamento',body:`<input type="hidden" name="quoteId" value="${esc(id)}"><input type="hidden" name="expectedVersion" value="${q.version}"><p><strong>${esc(quoteTitle(q))}</strong> · ${money(q.total)}</p>${input('date','Data do cancelamento',dateKey(),'date','required')}${textarea('reason','Motivo obrigatório','',500)}${q.status==='aprovado'?'<p class="op-warning">Este cancelamento preserva o orçamento e cancela sua cobrança vinculada. Só é permitido sem recebimentos ativos e sem sessões utilizadas. Estorne pagamentos no Financeiro e revise atendimentos utilizados antes de continuar.</p>':'<p class="op-note">O rascunho e suas versões serão preservados no histórico.</p>'}`});}
    else if(action==='quote-html'){download(quoteDocumentHTML(s,findQuote(id)),'text/html;charset=utf-8',modeText('proposta-amj-piloto.html','proposta-amj.html'));notify('Arquivo HTML da proposta exportado.');}
    else if(action==='quote-print'){const win=window.open('','_blank');if(!win)throw Error('Permita abrir a prévia de impressão neste navegador.');win.opener=null;win.document.open();win.document.write(quoteDocumentHTML(s,findQuote(id)));win.document.close();const ready=Promise.all([win.document.fonts?.ready,...[...win.document.images].map(img=>img.complete?null:new Promise(r=>{img.onload=img.onerror=r;}))]);await Promise.race([ready,new Promise(r=>setTimeout(r,600))]);win.focus();win.print();notify('Prévia aberta. Escolha Salvar como PDF na impressão.');}
    else if(action==='stock-export'){const rows=[['Data','Lote','Produto','Marca','Unidade','Tipo','Quantidade','Saldo após','Custo por unidade (R$)','Paciente','Motivo'],...(s.stockMovements||[]).map(m=>{const lot=(s.stockLots||[]).find(x=>x.id===m.lotId),p=(s.products||[]).find(x=>x.id===(m.productId||lot?.productId));return[m.createdAt,lot?.code,p?.name,p?.brand||'',lot?.unit||p?.unit||'',m.type,number(stockQuantity(m.deltaUnits)),number(stockQuantity(m.balanceAfter)),decimal(m.unitCost),movementPatientName(s,m),m.reason];})];download(safeCSV(rows),'text/csv;charset=utf-8',modeText('historico-estoque-amj-piloto.csv','historico-estoque-amj.csv'));notify('Histórico do estoque exportado.');}
    else if(action==='stock-position-export'){download(safeCSV(stockPositionCSVRows(s)),'text/csv;charset=utf-8',modeText('posicao-estoque-amj-piloto.csv','posicao-estoque-amj.csv'));notify('Posição atual do estoque exportada.');}
    else if(action==='visit-review'){const v=s.visits.find(v=>v.id===id);modal(context.completeClinical&&v&&(!v.procedureSnapshot||!v.professionalId)?clinicalBindingForm(s,id):completionForm(s,id));}
    else if(action==='visit-addendum')modal({title:'Adendo à consulta concluída',action:'visit-addendum-save',body:`<input type="hidden" name="visitId" value="${esc(id)}">${textarea('text','Texto do adendo','',8000)}<p class="op-note">O adendo preserva o registro original e não altera cobranças nem estoque. Ajustes financeiros e de estoque precisam de seus próprios registros.</p>`});
  }catch(error){notify(error.message,true);}},{signal});
  host.addEventListener('input',e=>{if(busy)return;if(Object.hasOwn(e.target.dataset||{},'catalogSearch')){catalogView.query=e.target.value;refreshCatalogList();return;}const form=e.target.closest('[data-op-form]');if(!form||!host.contains(form)||form.dataset.opForm==='view')return;if(Object.hasOwn(e.target.dataset||{},'quoteSearch')){refreshQuotePicker(form);return;}form.dataset.unsaved='true';if(form.dataset.opForm==='visit-complete'){const extraRow=e.target.closest?.('[data-op-extra]');if(extraRow)delete extraRow.dataset.autoSupply;if(e.target.name==='sessions'||e.target.name?.startsWith('multi-sessions-'))syncCompletionPlannedSupplies(form,getState());}updateFormPreviews(form,getState(),e.target);},{signal});
  host.addEventListener('change',e=>{if(busy)return;const el=e.target;if(Object.hasOwn(el.dataset||{},'catalogFilter')){catalogView.status=el.value;refreshCatalogList();return;}const form=el.closest('[data-op-form]');if(!form||!host.contains(form)||form.dataset.opForm==='view')return;if(Object.hasOwn(el.dataset||{},'quoteType')){refreshQuotePicker(form);return;}form.dataset.unsaved='true';if(form.dataset.opForm==='product-save'&&el.name==='unit')for(const label of form.querySelectorAll('[data-package-unit]'))label.textContent=el.value;const s=getState();
    if(Object.hasOwn(el.dataset||{},'procSupplyProduct')){const row=el.closest('[data-proc-supply]'),uNode=row?.querySelector('[data-proc-supply-unit]'),opt=el.selectedOptions?.[0];if(uNode&&opt?.dataset?.unit)uNode.textContent=opt.dataset.unit;}
    if(Object.hasOwn(el.dataset||{},'batchProduct')){const row=el.closest('[data-lot-batch-row]'),costInp=row?.querySelector('[data-batch-cost]'),opt=el.selectedOptions?.[0];if(costInp&&opt?.dataset?.defaultCost&&!costInp.value.trim())costInp.value=opt.dataset.defaultCost;}
    if(form.dataset.opForm==='visit-complete'){
      const extraRow=el.closest?.('[data-op-extra]');if(extraRow)delete extraRow.dataset.autoSupply;
      const markRow=el.closest?.('[data-op-consumption]');if(markRow)delete markRow.dataset.autoLot;
      if(el.name==='multiQuoteId'){updateMultipleQuote(form);syncCompletionPlannedSupplies(form,s);}
      if(el.name==='selected-item'||el.name==='procedureId'||el.name==='sessions'||el.name?.startsWith('multi-sessions-'))syncCompletionPlannedSupplies(form,s);
    }
    if(form.dataset.opForm==='procedure-save'&&el.name==='consentTemplateId')syncProcedureDocumentSelection(form);if(form.dataset.opForm==='procedure-save'&&el.name==='returnUnit')form.elements.returnInterval.max=el.value==='months'?'120':'365';if(form.dataset.opForm==='quote-save')updateQuotePreview(form);if(form.dataset.opForm==='lot-save'&&el.name==='productId'){const p=s.products?.find(x=>x.id===el.value);if(p)form.elements.unitCost.value=decimal(p.unitCost);}if(form.dataset.opForm==='visit-complete'&&el.name==='quoteSelection'){if(el.value){const [qId,itemId]=JSON.parse(el.value),q=s.quotes.find(x=>x.id===qId),item=q?.items.find(x=>x.id===itemId),visit=s.visits.find(v=>v.id===form.elements.visitId.value);if(!item||visit?.procedureSnapshot&&item.procedureId!==visit.procedureSnapshot.id){el.value='';notify('Escolha uma sessão do procedimento preservado nesta consulta.',true);return;}if(!visit?.procedureSnapshot)form.elements.procedureId.value=item.procedureId;}syncCompletionPlannedSupplies(form,s);}},{signal});
  host.addEventListener('change',e=>{if(busy)return;const form=e.target.closest?.('[data-op-form]');if(!form||!host.contains(form)||['view','quote-save'].includes(form.dataset.opForm))return;updateFormPreviews(form,getState(),e.target);},{signal});
  host.addEventListener('submit',async e=>{const form=e.target.closest('[data-op-form]');if(!form)return;e.preventDefault();if(busy||form.dataset.opForm==='view')return;const action=form.dataset.opForm;if(['visit-complete','visit-bind-procedure'].includes(action)&&context.beforeOperation?.()===false)return;const values=new FormData(form),d=Object.fromEntries(values),errorNode=form.querySelector('.op-form-error');try{
    if(action==='visit-bind-procedure'){
     if(!values.has('confirmed'))throw Error('Confira e confirme a configuração da consulta.');if(!context.bindClinicalProcedure)throw Error('A configuração clínica não está disponível nesta tela.');
     const selected=JSON.parse(d.procedureSelection||'null');if(!Array.isArray(selected)||selected.length!==2||!Number.isSafeInteger(selected[1]))throw Error('Selecione o procedimento e sua versão.');
     const current=getState().visits.find(v=>v.id===d.visitId);if(!current)throw Error('Consulta indisponível.');if(!current.professionalId&&!d.professionalId)throw Error('Selecione a profissional responsável.');
     const payload={visitId:d.visitId,procedureId:selected[0],procedureVersion:selected[1],...(!current.professionalId?{professionalId:d.professionalId}: {})};
     busy=true;form.inert=true;errorNode.textContent='';await context.bindClinicalProcedure(payload);if(signal.aborted)return;delete form.dataset.unsaved;busy=false;close();modal(completionForm(getState(),d.visitId));notify('Configuração preservada no servidor. Revise os materiais antes de concluir.');return;
    }
    if(d.expectedVersion!==undefined)d.expectedVersion=Number(d.expectedVersion);
    if(action==='product-save'){d.unitCost=cents(d.unitCost);d.active=values.has('active');}
    if(action==='procedure-save'){
      const rawDuration=String(d.duration??'').trim();
      d.price=cents(d.price);d.cost=cents(d.cost);d.duration=rawDuration===''?null:Number(rawDuration);d.returnInterval=Number(d.returnInterval);d.active=values.has('active');d.requiredDocumentIds=values.getAll('requiredDocumentIds');
      if(typeof form.querySelectorAll==='function'){
        const supplies=[];
        for(const sRow of form.querySelectorAll('[data-proc-supply]')){
          const productId=sRow.querySelector('[data-proc-supply-product]')?.value||'',quantity=String(sRow.querySelector('[data-proc-supply-qty]')?.value??'').trim();
          if(!productId&&!quantity)continue;
          if(!productId&&quantity)throw Error('Selecione o produto do ativo ou material padrão.');
          if(productId&&!quantity)throw Error('Informe a quantidade padrão por sessão.');
          supplies.push({productId,quantity});
        }
        const hadSupplies=Boolean((getState().procedures||[]).find(p=>p.id===d.id)?.defaultSupplies?.length);
        if(supplies.length||hadSupplies)d.defaultSupplies=supplies;
      }
    }
    if(action==='catalog-state-save')d.active=d.active==='true';
    if(action==='lot-save'){
      const paidAmount=d.lotPaid?.trim()?cents(d.lotPaid):null;
      const wantExpense=values.has('recordExpense');
      const expCfg=wantExpense?{category:d.expenseCategory||'variavel',dueDate:d.expenseDueDate||dateKey(),paidNow:values.has('expensePaidNow'),method:d.expenseMethod||'Pix',paidDate:d.expensePaidDate||dateKey()}:null;
      for(const k of ['lotPackages','lotPaid','recordExpense','expenseCategory','expenseDueDate','expensePaidNow','expenseMethod','expensePaidDate'])delete d[k];
      d.unitCost=cents(d.unitCost);
      if(expCfg){
        const amount=paidAmount??lineCost(d.unitCost,stockUnits(d.quantity));
        if(amount<=0)throw Error('Informe um valor positivo para lançar a compra como despesa no Financeiro.');
        d.financeExpense={...expCfg,amount};
      }
    }
    if(action==='lot-batch-save'){
      const supplier=String(d.supplier||'').trim(),reason=String(d.reason||'Entrada rápida de nota fiscal').trim()||'Entrada rápida de nota fiscal',lots=[];
      const rows=[...(form.querySelectorAll?.('[data-lot-batch-row]')||[])];
      rows.forEach((row,idx)=>{
        const productId=row.querySelector('[data-batch-product]')?.value||'';
        const code=String(row.querySelector('[data-batch-code]')?.value||'').trim();
        const expiry=String(row.querySelector('[data-batch-expiry]')?.value||'').trim();
        const quantity=String(row.querySelector('[data-batch-qty]')?.value||'').trim();
        const rawCost=String(row.querySelector('[data-batch-cost]')?.value||'').trim();
        if(!productId&&!code&&!expiry&&!quantity)return;
        if(!productId||!code||!expiry||!quantity)throw Error(`Linha ${idx+1}: preencha produto, lote, validade e quantidade.`);
        const prod=(getState().products||[]).find(p=>p.id===productId);
        const unitCost=rawCost?cents(rawCost):(prod?.unitCost??0);
        lots.push({id:uid(),productId,code,expiry,quantity,unitCost,supplier,reason});
      });
      if(!lots.length)throw Error('Preencha ao menos um lote da nota para registrar.');
      d.lots=lots;delete d.supplier;delete d.reason;
    }
    if(action==='quote-save'){for(const helper of ['itemDiscountValue','itemTotal','discountValue','finalTotal','baseCost','plannedSuppliesJson'])delete d[helper];d.items=extractQuoteItems(form);d.discountBps=discountBps(d.discount);d.paymentMethods=values.getAll('paymentMethods');}
    if(action==='quote-product-deliver-save'){
      d.expectedQuoteVersion=Number(d.expectedQuoteVersion);
      const lotOpt=form.elements?.lotId?.selectedOptions?.[0]||[...(form.elements?.lotId?.options||[])].find(o=>o.value===d.lotId);
      const lotVersion=lotOpt?.dataset?.lotVersion?Number(lotOpt.dataset.lotVersion):(getState().stockLots||[]).find(l=>l.id===d.lotId)?.version;
      d.expectedLotVersion=Number(lotVersion);
    }
    if(action==='quote-product-delivery-reverse-save'){
      d.expectedQuoteVersion=Number(d.expectedQuoteVersion);d.expectedLotVersion=Number(d.expectedLotVersion);d.confirmedStockReturn=values.has('confirmedStockReturn');
    }
    if(action==='visit-complete'){
      if(!values.has('reviewed'))throw Error('Confirme a revisão.');
      d.sessions=Number(d.sessions||1);
      if(form.elements.multiQuoteId){Object.assign(d,extractMultipleQuote(form));delete d.multiQuoteId;delete d['selected-item'];for(const k of Object.keys(d))if(k.startsWith('multi-sessions-'))delete d[k];}
      if(d.quoteSelection){[d.quoteId,d.itemId]=JSON.parse(d.quoteSelection);delete d.quoteSelection;}else delete d.quoteSelection;
      for(const k of Object.keys(d))if(k.startsWith('lot-')||['extraLot','extraQuantity','extraReason','reviewed'].includes(k))delete d[k];
      d.consumptions=[...form.querySelectorAll('[data-op-consumption]')].map(row=>({photoId:row.dataset.photoId,pointId:row.dataset.pointId,quantity:row.dataset.quantity,lotId:row.querySelector('select').value}));
      for(const row of form.querySelectorAll('[data-op-extra]')){const lotId=row.querySelector('[name=extraLot]').value,quantity=row.querySelector('[name=extraQuantity]').value,reason=row.querySelector('[name=extraReason]').value;if(lotId)d.consumptions.push({lotId,quantity,reason});else if(quantity.trim())throw Error('Selecione o lote do material adicional.');}
    }
    if(action==='visit-complete'&&context.completeClinical){busy=true;form.inert=true;errorNode.textContent='';const concluded=await context.completeClinical(d);if(!concluded)return;delete form.dataset.unsaved;busy=false;close();notify('Consulta concluída; confirmação pessoal, estoque e vínculos salvos no servidor.');if(context.render)await context.render();return;}
    busy=true;form.inert=true;errorNode.textContent='';await handleOperationsAction(action,d,context);delete form.dataset.unsaved;busy=false;close();notify(action==='visit-complete'?'Consulta concluída; estoque e vínculos gravados juntos.':modeText('Registro salvo no piloto local.','Registro confirmado no servidor da clínica.'));if(context.render)await context.render();else{const route=context.route||host.querySelector('[data-op-route]')?.dataset.opRoute;if(route)host.innerHTML=renderOperationsPage(route,getState(),{patientId:context.patientId});}
  }catch(error){if(errorNode.isConnected)errorNode.textContent=error.message;else notify(error.message,true);}finally{busy=false;form.inert=false;}},{signal});
  const cleanup=()=>{controller.abort();dialog?.remove();mounts.delete(host);};mounts.set(host,cleanup);return cleanup;
}
