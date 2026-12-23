import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,dateKey} from '../domain.mjs';
import {moveToRecycleBin} from '../recycle-bin.mjs';
import {validateBackupState} from '../backup.mjs';
import {
  ensureOperations,
  minStockQuantity,
  stockUnits,
  lineCost,
  suggestFefoLots,
  saveProduct,
  saveProcedure,
  receiveLot,
  adjustStock,
  saveQuote,
  approveQuote,
  deliverQuoteProduct,
  reverseQuoteProductDelivery,
  completeVisit,
  remainingSessions,
} from '../operations-domain.mjs';
import {
  catalogPage,
  renderCatalogList,
  renderOperationsPage,
  quoteRow,
  extractQuoteItems,
  quoteDocumentHTML,
  quoteDetails,
  quoteProductDeliverForm,
  quoteDeliveryReverseForm,
  completionForm,
  lotForm,
  lotVialSummary,
  lotTraceabilityRows,
  lotPatientsModal,
  stockExecutiveMetrics,
  stockPositionCSVRows,
  resolveVisitPlannedSupplies,
  handleOperationsAction,
} from '../operations-ui.mjs';

const today='2026-12-08',now='2026-12-08T14:00:00.000Z';
const op=(operationId,data={})=>({operationId,today,now,data});

function clinicState(){
  const s=seed();
  s.bills=[];s.payments=[];s.quotes=[];s.visits[0].date=today;s.visits[0].maps={};
  ensureOperations(s);
  // Duas toxinas reais da clínica: Dysport 300 U e Nabota 100 U
  saveProduct(s,op('prod-dysport',{id:'dysport-300',name:'Dysport 300 U',brand:'Ipsen',unit:'U',packageQuantity:'300',minStock:'300',unitCost:600,usage:'applied'}));
  saveProduct(s,op('prod-nabota',{id:'nabota-100',name:'Nabota 100 U',brand:'Daewoong',unit:'U',packageQuantity:'100',minStock:'100',unitCost:950,usage:'applied'}));
  saveProduct(s,op('prod-seringa',{id:'seringa-bd',name:'Seringa BD Ultra-Fine',brand:'BD',unit:'un',packageQuantity:'10',minStock:'20',unitCost:250,usage:'material'}));
  saveProcedure(s,op('proc-toxina',{
    id:'proc-toxina',
    name:'Toxina botulínica terço superior',
    category:'Injetáveis',
    recordMode:'injectable',
    price:135000,
    cost:3000,
    duration:30,
    returnDays:15,
    defaultSupplies:[{productId:'nabota-100',quantity:'45'}],
  }));
  saveProcedure(s,op('proc-retorno',{
    id:'proc-retorno-15d',
    name:'Retorno / Revisão de toxina botulínica (15 dias)',
    category:'Retornos',
    recordMode:'injectable',
    price:0,
    cost:0,
    duration:20,
    returnDays:0,
  }));
  return s;
}

test('minStock valida precisão de até 4 casas, preserva legado e passa no backup',()=>{
  const s=clinicState();
  assert.equal(s.products.find(p=>p.id==='dysport-300').minStock,300);
  assert.equal(s.products.find(p=>p.id==='nabota-100').minStock,100);
  assert.equal(minStockQuantity('2,5'),2.5);
  assert.equal(minStockQuantity(''),null);
  assert.throws(()=>saveProduct(s,op('bad-min',{id:'bad',name:'Inválido',unit:'U',unitCost:100,minStock:'0'})),/Estoque mínimo/);
  assert.throws(()=>saveProduct(s,op('bad-min2',{id:'bad',name:'Inválido',unit:'U',unitCost:100,minStock:'-5'})),/Estoque mínimo/);
  assert.throws(()=>saveProduct(s,op('bad-min3',{id:'bad',name:'Inválido',unit:'U',unitCost:100,minStock:'1,12345'})),/Estoque mínimo/);
  validateBackupState(JSON.parse(JSON.stringify(s)));
  const broken=structuredClone(s);broken.products[0].minStock=0;
  assert.throws(()=>validateBackupState(broken),/Estoque mínimo/);
  const brokenStr=structuredClone(s);brokenStr.products[0].minStock='100';
  assert.throws(()=>validateBackupState(brokenStr),/Estoque mínimo/);
});

test('defaultSupplies não cria productId na raiz do procedimento, não altera cost fixo e protege da lixeira',()=>{
  const s=clinicState();
  const proc=s.procedures.find(p=>p.id==='proc-toxina');
  assert.equal(Object.hasOwn(proc,'productId'),false);
  assert.equal(proc.cost,3000);
  assert.deepEqual(proc.defaultSupplies,[{productId:'nabota-100',unit:'U',quantity:45,quantityUnits:450000}]);
  const ret=s.procedures.find(p=>p.id==='proc-retorno-15d');
  assert.equal(Object.hasOwn(ret,'defaultSupplies'),false);
  validateBackupState(JSON.parse(JSON.stringify(s)));

  // Excluir um produto na lixeira jamais pode arrastar o procedimento junto
  const copy=structuredClone(s);
  const entry=moveToRecycleBin(copy,{type:'products',id:'nabota-100'},{operationId:'del-nabota',now});
  assert.equal(entry.targets.some(t=>t.type==='procedures'),false);
});

test('orçamento sincroniza baseCost + plannedSupplies em unitCost, blinda PDF da paciente e exibe progresso interno',()=>{
  const s=clinicState();
  receiveLot(s,op('lot-dys',{id:'lot-dys-1',productId:'dysport-300',code:'DYS-300A',expiry:'2027-05-10',quantity:'300',unitCost:600}));
  receiveLot(s,op('lot-ser',{id:'lot-ser-1',productId:'seringa-bd',code:'SER-01',expiry:'2028-01-10',quantity:'50',unitCost:250}));
  const q=saveQuote(s,op('q-dysport',{
    id:'q-1',
    patientId:'demo-marina',
    title:'Plano Toxina Speywood + Home Care',
    validUntil:'2027-01-15',
    conditions:'3x sem juros',
    items:[
      {
        id:'item-proc',
        type:'procedure',
        procedureId:'proc-toxina',
        sessions:2,
        unitPrice:135000,
        baseCost:3000,
        plannedSupplies:[
          {productId:'dysport-300',quantity:'135'},
          {productId:'seringa-bd',quantity:'2'},
        ],
      },
      {
        id:'item-prod',
        type:'product',
        productId:'seringa-bd',
        quantity:'4',
        unitPrice:1000,
        unitCost:250,
      }
    ],
  }));
  // 135 U * R$ 6,00 = R$ 810,00 (81000) + 2 seringas * R$ 2,50 = R$ 5,00 (500) + baseCost R$ 30,00 (3000) = R$ 845,00 (84500)
  const procLine=q.items[0];
  assert.equal(procLine.baseCost,3000);
  assert.equal(procLine.unitCost,84500);
  assert.equal(procLine.cost,169000);
  assert.equal(procLine.plannedSupplies.length,2);
  validateBackupState(JSON.parse(JSON.stringify(s)));

  // Blindagem absoluta do PDF / HTML da paciente
  const pdfHtml=quoteDocumentHTML(s,q);
  assert.ok(pdfHtml.includes('Toxina botulínica terço superior'));
  assert.ok(!/Dysport|Ipsen|845,00|810,00|plannedSupplies|baseCost|unitCost|custo|margem|contribui/i.test(pdfHtml));

  // Fallback de quoteRowItem sem row.querySelectorAll (compatibilidade com mocks minimalistas)
  const rowHtml=quoteRow(s,procLine);
  const fields={};
  for(const m of rowHtml.matchAll(/<input\b[^>]*>/g)){
    const name=m[0].match(/name="([^"]+)"/)?.[1],val=m[0].match(/value="([^"]*)"/)?.[1];
    if(name)fields[name]={value:val??''};
  }
  const mockForm={querySelectorAll:sel=>sel==='[data-op-row]'?[{querySelector:qSel=>fields[qSel.match(/\[name=([^\]]+)\]/)?.[1]]||null}]:[]};
  const extracted=extractQuoteItems(mockForm);
  assert.equal(extracted[0].unitCost,84500);
  assert.equal(extracted[0].baseCost,3000);
  assert.equal(extracted[0].plannedSupplies.length,2);

  // Listagem interna após aprovação: mostra ativo previsto, progresso de sessões e botão de entrega de produto
  approveQuote(s,{...op('app-q1'),quoteId:'q-1',expectedVersion:1,note:'Aprovado em consulta'});
  completeVisit(s,{...op('visit-s1'),visitId:'demo-consulta',procedureId:'proc-toxina',quoteId:'q-1',itemId:'item-proc',sessions:1,consumptions:[{lotId:'lot-dys-1',quantity:'135',reason:'Aplicado no procedimento'}]});
  const listHtml=renderOperationsPage('orcamentos',s);
  assert.match(listHtml,/Ativos previstos: Dysport 300 U · 135 U\/sessão \+ Seringa BD Ultra-Fine · 2 un\/sessão/);
  assert.match(listHtml,/1 de 2<\/strong> sessões realizadas · <span>1 disponível/);
  assert.match(listHtml,/data-op="quote-product-deliver"/);

  // Entrega e estorno de produto do orçamento aprovado
  assert.ok(quoteProductDeliverForm(s,'q-1','item-prod',{today}).body.includes('SER-01'));
  deliverQuoteProduct(s,{...op('deliv-1'),quoteId:'q-1',itemId:'item-prod',lotId:'lot-ser-1',quantity:'2',unit:'un',expectedQuoteVersion:1,expectedLotVersion:1,date:today,reason:'Entrega presencial à paciente'});
  const detailsHtml=quoteDetails(s.quotes[0],s);
  assert.match(detailsHtml,/data-op="quote-delivery-reverse"/);
  assert.ok(quoteDeliveryReverseForm(s,'deliv-1',{today}).body.includes('confirmedStockReturn'));
  reverseQuoteProductDelivery(s,{...op('rev-deliv-1'),deliveryId:'deliv-1',expectedQuoteVersion:1,expectedLotVersion:2,date:today,reason:'Devolução conferida intacta',confirmedStockReturn:true});
  validateBackupState(JSON.parse(JSON.stringify(s)));
});

test('suggestFefoLots prioriza vencimento mais próximo, desempata por frasco aberto e divide em 2 lotes',()=>{
  const s=clinicState();
  // Lote vencido (ignorado), lote cheio mesma validade (100 U), frasco aberto mesma validade (20 U), e próximo vencimento (100 U)
  s.stockLots.push({id:'expired-lot',productId:'nabota-100',code:'NAB-EXP',expiry:'2026-11-01',unit:'U',unitCost:950,initialUnits:1000000,balanceUnits:500000,supplier:'Teste',createdAt:now,version:1});
  s.stockMovements.push({id:'expired-entry',operationId:'exp-op',lotId:'expired-lot',productId:'nabota-100',type:'entrada',deltaUnits:500000,balanceAfter:500000,unitCost:950,reason:'Legado',createdAt:now});
  receiveLot(s,op('lot-nab-full',{id:'nab-full',productId:'nabota-100',code:'NAB-CHEIO',expiry:'2027-02-15',quantity:'100',unitCost:950}));
  receiveLot(s,op('lot-nab-open',{id:'nab-open',productId:'nabota-100',code:'NAB-ABERTO',expiry:'2027-02-15',quantity:'100',unitCost:950}));
  adjustStock(s,op('use-nab-open',{lotId:'nab-open',expectedVersion:1,direction:'saida',quantity:'80',reason:'Consumo anterior'})); // restam 20 U no frasco aberto
  receiveLot(s,op('lot-nab-later',{id:'nab-later',productId:'nabota-100',code:'NAB-DEPOIS',expiry:'2027-06-01',quantity:'100',unitCost:950}));

  const split=suggestFefoLots(s,'nabota-100',stockUnits('45'),today);
  assert.equal(split.length,2);
  assert.equal(split[0].lotId,'nab-open');
  assert.equal(split[0].quantity,20);
  assert.equal(split[1].lotId,'nab-full');
  assert.equal(split[1].quantity,25);

  // Na conclusão sem marcações na foto, completionForm pré-seleciona o orçamento único e já divide os 2 lotes FEFO!
  s.visits[0].procedureId='proc-toxina';
  s.visits[0].procedureVersion=1;
  s.visits[0].procedureSnapshot=structuredClone(s.procedures.find(p=>p.id==='proc-toxina'));
  saveQuote(s,op('q-nab',{id:'q-nab',patientId:'demo-marina',title:'Toxina Nabota',validUntil:'2027-02-01',items:[{id:'i-nab',procedureId:'proc-toxina',sessions:1,unitPrice:135000,baseCost:3000,plannedSupplies:[{productId:'nabota-100',quantity:'45'}]}]}));
  approveQuote(s,{...op('app-nab'),quoteId:'q-nab',expectedVersion:1,note:'Aprovado'});

  const formHtml=completionForm(s,'demo-consulta',{today}).body;
  assert.ok(!formHtml.includes('NAB-EXP'),'Lote vencido não aparece nos selects de conclusão');
  assert.match(formHtml,/Produtos e materiais baixados no estoque/);
  assert.ok(formHtml.includes('value="[&quot;q-nab&quot;,&quot;i-nab&quot;]" selected'),'Pré-seleciona o único item aprovado compatível');
  assert.ok(formHtml.includes('value="nab-open" selected'));
  assert.ok(formHtml.includes('value="nab-full" selected'));
  assert.ok(formHtml.includes('value="20"'));
  assert.ok(formHtml.includes('value="25"'));
  assert.ok(formHtml.includes('Aplicado no procedimento'));

  // Com marcações na foto, pré-seleciona o lote FEFO nas marcações sem duplicar em extraLot e oferece botão de propagação
  s.visits[0].maps={'demo-foto':{version:1,points:[{id:'pt1',kind:'ponto',x:.4,y:.3,region:'Glabela',quantity:18,unit:'U'},{id:'pt2',kind:'ponto',x:.5,y:.2,region:'Frontal',quantity:12,unit:'U'}],history:[]}};
  const markedHtml=completionForm(s,'demo-consulta',{today}).body;
  assert.match(markedHtml,/Usar este mesmo lote nas demais marcações/);
  assert.ok(markedHtml.includes('data-op="marking-lot-propagate"'));
  assert.equal((markedHtml.match(/data-auto-supply="true"/g)||[]).length,0,'Não duplica o ativo das marcações nas linhas extras');
});

test('fluxo real Nabota 100 U e Dysport 300 U: leitura de frasco aberto + retorno de 15 dias sem nova cobrança',()=>{
  const s=clinicState();
  receiveLot(s,op('lot-nab',{id:'lot-nab-100',productId:'nabota-100',code:'NAB-2027',expiry:'2027-08-01',quantity:'100',unitCost:950}));
  receiveLot(s,op('lot-dys',{id:'lot-dys-300',productId:'dysport-300',code:'DYS-2027',expiry:'2027-09-01',quantity:'300',unitCost:600}));

  // Sessão principal: aplica 42 U de Nabota 100 U
  s.visits[0].procedureId='proc-toxina';
  s.visits[0].procedureVersion=1;
  s.visits[0].procedureSnapshot=structuredClone(s.procedures.find(p=>p.id==='proc-toxina'));
  completeVisit(s,{...op('main-visit'),visitId:'demo-consulta',procedureId:'proc-toxina',consumptions:[{lotId:'lot-nab-100',quantity:'42',reason:'Aplicado no procedimento'}]});

  const vialAfterMain=lotVialSummary(s,s.stockLots.find(l=>l.id==='lot-nab-100'));
  assert.equal(vialAfterMain.isOpen,true);
  assert.match(vialAfterMain.text,/Frasco em uso: Restam 58 U de 100 U \(58%\)/);
  assert.equal(s.bills.length,1);
  assert.equal(s.bills[0].total,135000);

  // Dysport 300 U após 1 paciente (~135 U): restam 165 U de 300 U (55%)
  adjustStock(s,op('dys-p1',{lotId:'lot-dys-300',expectedVersion:1,direction:'saida',quantity:'135',reason:'Teste escala Speywood'}));
  const dysVial=lotVialSummary(s,s.stockLots.find(l=>l.id==='lot-dys-300'));
  assert.match(dysVial.text,/Frasco em uso: Restam 165 U de 300 U \(55%\)/);

  // Retorno de 15 dias da paciente: retoque complementar de +6 U de Nabota sem gerar nova cobrança a pagar!
  const retProc=s.procedures.find(p=>p.id==='proc-retorno-15d');
  const retDay='2026-12-23',retNow='2026-12-23T14:00:00.000Z';
  s.visits.push({id:'visit-ret-15d',patientId:'demo-marina',professionalId:'amj-principal',date:retDay,service:retProc.name,notes:'Retoque de 6 U em frontal lateral',status:'rascunho',photos:[],maps:{},procedureId:retProc.id,procedureVersion:retProc.version,procedureSnapshot:structuredClone(retProc)});

  // Na abertura do formulário de conclusão do retorno, não pré-preenche dose cheia por engano e sugere o lote aberto da paciente!
  assert.deepEqual(resolveVisitPlannedSupplies(s,s.visits[1],{procedureId:retProc.id}),[]);
  const retFormHtml=completionForm(s,'visit-ret-15d',{today:retDay}).body;
  assert.match(retFormHtml,/Retorno \/ Revisão · última aplicação desta paciente/);
  assert.match(retFormHtml,/Nabota 100 U · 42 U/);
  assert.match(retFormHtml,/Restam 58 U de 100 U/);
  assert.ok(retFormHtml.includes('data-qty="6"'));

  // Conclui o retorno baixando apenas as 6 U complementares
  const retRes=completeVisit(s,{operationId:'complete-ret-15d',today:retDay,now:retNow,visitId:'visit-ret-15d',procedureId:retProc.id,consumptions:[{lotId:'lot-nab-100',quantity:'6',reason:'Retoque complementar de retorno'}]});
  assert.equal(retRes.actualCost,lineCost(950,stockUnits('6')));
  const retBill=s.bills.find(b=>b.id===retRes.billId);
  assert.equal(retBill.total,0,'Retorno de 15 dias não gera cobrança duplicada');
  assert.equal(retBill.actualCost,5700,'Registra apenas o custo real das 6 U baixadas');
  const vialAfterRetouch=lotVialSummary(s,s.stockLots.find(l=>l.id==='lot-nab-100'));
  assert.match(vialAfterRetouch.text,/Frasco em uso: Restam 52 U de 100 U \(52%\)/);
  validateBackupState(JSON.parse(JSON.stringify(s)));
});

test('painel executivo do estoque, rastreabilidade ANVISA e compra de lote lançada como despesa no Financeiro',async()=>{
  const s=clinicState();
  const realToday=dateKey(),realNow=realToday+'T14:00:00.000Z';
  const expIn25=(()=>{const d=new Date(realToday+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+25);return d.toISOString().slice(0,10);})();
  s.visits[0].date=realToday;
  // Entrada de lote integrada atomicamente ao Financeiro (despesa variável já paga via Pix)
  await handleOperationsAction('lot-save',{
    operationId:'buy-dysport-op',
    today:realToday,
    now:realNow,
    id:'lot-dys-paid',
    productId:'dysport-300',
    code:'DYS-NF900',
    expiry:expIn25, // vence em 25 dias relativos ao relógio atual (<= 30d)
    quantity:'300',
    unitCost:600,
    supplier:'Distribuidora Oficial',
    reason:'NF 900',
    financeExpense:{amount:180000,category:'variavel',dueDate:realToday,paidNow:true,method:'Pix',paidDate:realToday},
  },{mutate:async fn=>fn(s)});

  assert.equal(s.expenses.length,1);
  assert.equal(s.expenses[0].amount,180000);
  assert.equal(s.expensePayments.length,1);
  assert.equal(s.expensePayments[0].method,'Pix');
  validateBackupState(JSON.parse(JSON.stringify(s)));

  // Consome 140 U na paciente Marina para testar frasco aberto + rastreabilidade ANVISA + reposição abaixo do mínimo (160 < 300)
  s.visits[0].procedureId='proc-toxina';
  s.visits[0].procedureVersion=1;
  s.visits[0].procedureSnapshot=structuredClone(s.procedures.find(p=>p.id==='proc-toxina'));
  completeVisit(s,{operationId:'use-dys-anvisa',today:realToday,now:realNow,visitId:'demo-consulta',procedureId:'proc-toxina',consumptions:[{lotId:'lot-dys-paid',quantity:'140',reason:'Terço superior Speywood'}]});

  const metrics=stockExecutiveMetrics(s,realToday);
  assert.equal(metrics.validLotsCount,1);
  assert.equal(metrics.openVials,1);
  assert.equal(metrics.exp30,1);
  assert.equal(metrics.belowMin,3); // dysport (160 < 300), nabota (0 < 100), seringa (0 < 20)

  const stockHtml=catalogPage(s,{section:'stock',query:'',status:'all',stockMode:'lots'});
  assert.match(stockHtml,/Valor em estoque válido/);
  assert.match(stockHtml,/Atenção ao vencimento/);
  assert.match(stockHtml,/Reposição \/ Abaixo do mínimo/);
  assert.match(stockHtml,/Frascos abertos \/ Lotes ativos/);
  assert.match(stockHtml,/Vence em 25 dias/);
  assert.match(stockHtml,/Restam 160 U de 300 U/);
  assert.match(stockHtml,/Pacientes deste lote/);

  const byProductHtml=renderCatalogList(s,{section:'stock',query:'',status:'all',stockMode:'products'});
  assert.match(byProductHtml,/Abaixo do mínimo · repor/);
  assert.match(byProductHtml,/\+ Novo lote/);

  // Rastreabilidade ANVISA do lote
  const trace=lotTraceabilityRows(s,'lot-dys-paid');
  assert.equal(trace.length,1);
  assert.equal(trace[0].patientId,'demo-marina');
  assert.equal(trace[0].quantity,140);
  const traceModal=lotPatientsModal(s,'lot-dys-paid');
  assert.match(traceModal.title,/Rastreabilidade ANVISA · Lote DYS-NF900/);
  assert.ok(traceModal.body.includes(s.patients.find(p=>p.id==='demo-marina').name));

  // CSV da posição atual e lote pré-selecionado
  const csvRows=stockPositionCSVRows(s,realToday);
  assert.equal(csvRows.length,2);
  assert.equal(csvRows[1][3],'DYS-NF900');
  assert.ok(lotForm(s,{productId:'dysport-300'}).body.includes('value="dysport-300" selected'));
});

test('interação DOM completa: orçamento pré-preenche defaultSupplies, recalcula ao vivo e conclusão envia chaves estritas ao servidor',async t=>{
  let JSDOM;
  try{
    const {createRequire}=await import('node:module');
    JSDOM=createRequire(import.meta.url)('jsdom').JSDOM;
  }catch{
    t.skip('jsdom indisponível neste ambiente sem NODE_PATH');
    return;
  }
  const {mountOperations,renderVisitOperations}=await import('../operations-ui.mjs');
  const dom=new JSDOM('<!doctype html><body><main id="host"></main></body>',{url:'https://anamariajacob.com.br/app/'});
  const w=dom.window,previous={};
  for(const k of ['document','FormData','AbortController','confirm']){previous[k]=globalThis[k];globalThis[k]=k==='confirm'?()=>true:w[k];}
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  t.after(()=>{w.close();for(const [k,v] of Object.entries(previous)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});

  const s=clinicState();
  receiveLot(s,op('lot-nab-dom',{id:'lot-nab-dom',productId:'nabota-100',code:'NAB-DOM',expiry:'2027-07-01',quantity:'200',unitCost:950}));
  const host=w.document.getElementById('host'),clinicalPayloads=[];
  const dispose=mountOperations(host,{
    getState:()=>s,
    mutate:async fn=>{fn(s);return s;},
    completeClinical:async payload=>{clinicalPayloads.push(payload);return true;},
    beforeOperation:()=>true,
    notify:()=>{},
    render:async()=>{},
  });
  t.after(dispose);

  // 1. Abrir novo orçamento e adicionar procedimento que possui defaultSupplies (Nabota 45 U)
  const trigger=action=>{const b=w.document.createElement('button');b.dataset.op=action;host.append(b);b.click();b.remove();};
  trigger('quote-new');
  const qForm=host.querySelector('dialog form');
  qForm.querySelector('[data-op="quote-item-add"][data-id="proc-toxina"]').click();
  const row=qForm.querySelector('[data-op-row]');
  // Custo base 30,00 + 45 U * 9,50 (427,50) = 457,50
  assert.equal(row.querySelector('[name=unitCost]').value,'457,50');
  assert.equal(row.querySelector('[data-supply-quantity]').value,'45');

  // Alterar quantidade por sessão de 45 U para 50 U ao vivo -> 30,00 + 50 * 9,50 (475,00) = 505,00
  const qtyInput=row.querySelector('[data-supply-quantity]');
  qtyInput.value='50';
  qtyInput.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(row.querySelector('[name=unitCost]').value,'505,00');

  qForm.elements.patientId.value='demo-marina';
  qForm.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  await new Promise(r=>setImmediate(r));
  assert.equal(s.quotes.length,1);
  assert.equal(s.quotes[0].items[0].unitCost,50500);
  assert.equal(s.quotes[0].items[0].plannedSupplies[0].quantity,50);

  // 2. Aprovar orçamento e abrir conclusão da consulta: mudar sessões de 1 para 2 dobra automaticamente para 100 U!
  approveQuote(s,{...op('app-dom'),quoteId:s.quotes[0].id,expectedVersion:1,note:'Aprovado DOM'});
  s.quotes[0].items[0].sessions=2;
  s.visits[0].procedureId='proc-toxina';
  s.visits[0].procedureVersion=1;
  s.visits[0].procedureSnapshot=structuredClone(s.procedures.find(p=>p.id==='proc-toxina'));
  s.visits[0].professionalId='amj-principal';

  host.innerHTML=renderVisitOperations(s,'demo-consulta');
  host.querySelector('[data-op="visit-review"]').click();
  const cForm=host.querySelector('dialog form');
  assert.equal(cForm.querySelector('[name=extraLot]').value,'lot-nab-dom');
  assert.equal(cForm.querySelector('[name=extraQuantity]').value,'50');

  cForm.elements.sessions.value='2';
  cForm.elements.sessions.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(cForm.querySelector('[name=extraQuantity]').value,'100');

  cForm.elements.reviewed.checked=true;
  cForm.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  await new Promise(r=>setImmediate(r));

  assert.equal(clinicalPayloads.length,1);
  assert.deepEqual(clinicalPayloads[0].consumptions,[{lotId:'lot-nab-dom',quantity:'100',reason:'Aplicado no procedimento'}]);
  for(const item of clinicalPayloads[0].consumptions){
    assert.deepEqual(Object.keys(item).sort(),['lotId','quantity','reason']);
  }
});
