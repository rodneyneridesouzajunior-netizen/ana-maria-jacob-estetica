// Duas profissionais no mesmo espaço: cada lançamento com o nome de quem fez,
// filtro por profissional e acerto entre elas — sem separar os dados da clínica.
import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../domain.mjs';
import {DEFAULT_PROFESSIONAL_ID,saveProfessional,ensureClinic} from '../clinic-domain.mjs';
import {ensureFinance,financeReport,financialCSV,saveExpense,payExpense,receivePayment,reversePayment} from '../finance-domain.mjs';
import {configureAccount,configureIdentity,currentIdentity,currentAccount,clearAccount} from '../current-account.mjs';
import {isTeam,teamLabels,shortName,identityFromSettings,currentProfessional,identityLabel} from '../team-identity.mjs';
import {stampAuthorship} from '../authorship.mjs';
import {CLINIC_SHARE,CLINIC_SHARE_LABEL,billProfessionalId,paymentReceiverId,expenseOwnerId,financeScopes,scopedFinance,teamFinanceReport,teamCSVColumns} from '../finance-team.mjs';
import {renderFinancePage} from '../finance-ui.mjs';
import {emptyState,validateTransition} from '../../../supabase/functions/app-workspace/rules.mjs';
import {buildBackup,verifyBackup} from '../backup.mjs';

const ANA=DEFAULT_PROFESSIONAL_ID,BIA='prof-bia';
const ACCOUNT_ANA='11111111-1111-4111-8111-111111111111',ACCOUNT_BIA='22222222-2222-4222-8222-222222222222',ACCOUNT_ADMIN='33333333-3333-4333-8333-333333333333';
const TODAY='2026-10-15',OPTIONS={period:'month',today:TODAY};

/** Clínica com Ana (principal) e mais uma profissional, uma cobrança de cada. */
function team(){
 const s=seed();ensureClinic(s);ensureFinance(s);
 s.clinic.professionals.push({id:BIA,name:'Beatriz Lima',role:'profissional',active:true,canAttend:true});
 s.appointments=[{id:'appt-bia',patientId:'demo-marina',professionalId:BIA,date:'2026-10-02',time:'10:00',duration:60,service:'Limpeza',status:'concluido'}];
 s.visits=[{id:'visit-bia',patientId:'demo-marina',appointmentId:'appt-bia',date:'2026-10-02',service:'Limpeza',status:'concluido',notes:'',photos:[],maps:{}}];
 s.bills=[{id:'bill-ana',patientId:'demo-marina',date:'2026-10-01',description:'Avulsa da Ana',total:30000,cost:0},{id:'bill-bia',patientId:'demo-marina',visitId:'visit-bia',date:'2026-10-02',description:'Atendimento da Bia',total:20000,cost:0}];
 s.payments=[];return s;
}
const settings=(actor,profiles)=>({actor_id:actor,members:[{user_id:ACCOUNT_ANA,display_name:'Ana Maria Costa Jacob',role:'owner'},{user_id:ACCOUNT_BIA,display_name:'Beatriz Lima',role:'owner'},{user_id:ACCOUNT_ADMIN,display_name:'Administrador da Clínica',role:'owner'}],profiles,policies:[]});
const link=(professional_id,user_id,status='active')=>({professional_id,user_id,status,version:1});
test.afterEach(()=>clearAccount());

test('uma só profissional: nada muda na tela nem nos dados',()=>{
 const s=seed();ensureFinance(s);
 assert.equal(isTeam(s),false);
 const html=renderFinancePage(s,OPTIONS);
 for(const marker of ['finance-who','finance-team-bar','data-finance-team','Resumo por profissional'])assert.equal(html.includes(marker),false,marker);
 assert.equal(financialCSV(s,OPTIONS).includes('Profissional'),false);
});

test('equipe só conta quem atende: secretaria e inativas não ligam o modo equipe',()=>{
 const s=seed();
 saveProfessional(s,{name:'Recepção',role:'secretaria',active:true});assert.equal(isTeam(s),false);
 saveProfessional(s,{name:'Colega Antiga',role:'profissional',active:false});assert.equal(isTeam(s),false);
 saveProfessional(s,{name:'Beatriz Lima',role:'profissional',active:true});assert.equal(isTeam(s),true);
});

test('nomes curtos nunca ficam ambíguos',()=>{
 assert.equal(shortName('  Ana   Maria Jacob '),'Ana');
 const s=seed();ensureClinic(s);s.clinic.professionals=[{id:'a',name:'Ana Maria Jacob',role:'profissional',active:true},{id:'b',name:'Ana Paula Souza',role:'profissional',active:true},{id:'c',name:'Bia Lima',role:'profissional',active:true}];
 assert.deepEqual([...teamLabels(s)],[['a','Ana Maria'],['b','Ana Paula'],['c','Bia']]);
 s.clinic.professionals[1].name='Ana Maria Jacob';
 assert.equal(teamLabels(s).get('a'),'Ana Maria Jacob');
});

test('a identidade vem só do vínculo oficial ativo desta mesma conta',()=>{
 const s=team();
 const mine=identityFromSettings(settings(ACCOUNT_BIA,[link(ANA,ACCOUNT_ANA),link(BIA,ACCOUNT_BIA)]));
 assert.deepEqual(mine,{accountId:ACCOUNT_BIA,accountName:'Beatriz Lima',professionalIds:[BIA]});
 assert.equal(currentProfessional(s,mine).id,BIA);assert.equal(identityLabel(s,mine),'Beatriz');
 // Vínculo revogado ou de outra conta não vale.
 assert.deepEqual(identityFromSettings(settings(ACCOUNT_BIA,[link(BIA,ACCOUNT_BIA,'revoked'),link(ANA,ACCOUNT_ANA)])).professionalIds,[]);
 // Conta administrativa sem perfil: aparece pelo nome da conta e não carimba ninguém.
 const admin=identityFromSettings(settings(ACCOUNT_ADMIN,[link(ANA,ACCOUNT_ANA)]));
 assert.equal(currentProfessional(s,admin),null);assert.equal(identityLabel(s,admin),'Administrador da');
 // Perfil desativado na equipe deixa de valer mesmo com vínculo ativo.
 s.clinic.professionals.find(p=>p.id===BIA).active=false;assert.equal(currentProfessional(s,mine),null);
 for(const broken of [null,{},{actor_id:'x',members:[],profiles:[]},{actor_id:ACCOUNT_BIA,members:null,profiles:[]}])assert.throws(()=>identityFromSettings(broken),/identidade/);
});

test('a identidade de outra conta nunca é aceita na sessão',()=>{
 configureAccount({userId:ACCOUNT_ANA,email:'ana@exemplo.test',updatePassword(){}});
 assert.throws(()=>configureIdentity({accountId:ACCOUNT_BIA,accountName:'Beatriz',professionalIds:[BIA]}),/não corresponde/);
 assert.equal(currentIdentity(),null);
 configureIdentity({accountId:ACCOUNT_ANA.toUpperCase(),accountName:'Ana',professionalIds:[ANA]});
 assert.deepEqual(currentIdentity().professionalIds,[ANA]);
 assert.equal(typeof currentAccount().updatePassword,'function');
 assert.throws(()=>configureAccount({userId:'sem-uuid'}),/identificação/);
 // Trocar de conta apaga a identidade anterior.
 configureAccount({userId:ACCOUNT_BIA});assert.equal(currentIdentity(),null);
 clearAccount();assert.equal(currentAccount(),null);
});

test('o carimbo de autoria marca só lançamentos novos e nunca a cobrança do atendimento',()=>{
 const before=team(),next=structuredClone(before),bia={id:BIA,name:'Beatriz Lima'};
 next.bills.push({id:'nova-avulsa',patientId:'demo-marina',date:TODAY,description:'Avulsa',total:1000,cost:0},{id:'nova-visita',patientId:'demo-marina',visitId:'visit-x',date:TODAY,description:'Atendimento',total:1000,cost:0},{id:'nova-escolhida',patientId:'demo-marina',date:TODAY,description:'Da Ana',total:1000,cost:0,professionalId:ANA});
 receivePayment(next,{id:'pay-novo',operationId:'op-pay',billId:'bill-ana',amount:1000,date:TODAY,method:'Pix'});
 saveExpense(next,{id:'exp-nova',description:'Material',amount:500,dueDate:TODAY,category:'variavel'});
 payExpense(next,{id:'pago-novo',operationId:'op-pago',expenseId:'exp-nova',amount:500,date:TODAY,method:'Pix'});
 const untouched=structuredClone(before);
 stampAuthorship(before,next,bia);
 assert.deepEqual(before,untouched,'o estado anterior não é alterado');
 assert.equal(next.bills.find(b=>b.id==='nova-avulsa').professionalId,BIA);
 assert.equal('professionalId' in next.bills.find(b=>b.id==='nova-visita'),false);
 assert.equal(next.bills.find(b=>b.id==='nova-escolhida').professionalId,ANA);
 assert.equal('professionalId' in next.bills.find(b=>b.id==='bill-ana'),false,'cobrança antiga fica como estava');
 assert.equal(next.payments.find(p=>p.id==='pay-novo').receivedBy,BIA);
 assert.equal(next.expensePayments.find(p=>p.id==='pago-novo').paidBy,BIA);
 assert.equal('professionalId' in next.expenses.find(e=>e.id==='exp-nova'),false,'despesa sem dona continua sendo da clínica');
 const fresh=next.financeHistory.filter(h=>!before.financeHistory.some(old=>old.id===h.id));
 assert.ok(fresh.length>0);assert.ok(fresh.every(h=>h.actor==='Beatriz Lima'));
 // Sem perfil ligado à conta, nada é carimbado.
 const plain=structuredClone(before);plain.bills.push({id:'x',patientId:'demo-marina',date:TODAY,description:'Avulsa',total:1000,cost:0});
 const copy=structuredClone(plain);stampAuthorship(before,plain,null);assert.deepEqual(plain,copy);
});

test('recebimento, despesa e pagamento aceitam o nome de quem fez e recusam quem não é da equipe',()=>{
 const s=team();
 receivePayment(s,{id:'p1',operationId:'op1',billId:'bill-bia',amount:5000,date:TODAY,method:'Pix',receivedBy:ANA});
 assert.equal(s.payments[0].receivedBy,ANA);
 assert.throws(()=>receivePayment(s,{id:'p2',operationId:'op2',billId:'bill-bia',amount:100,date:TODAY,method:'Pix',receivedBy:'fantasma'}));
 saveExpense(s,{id:'e1',description:'Agulhas da Bia',amount:900,dueDate:TODAY,category:'variavel',professionalId:BIA});
 assert.equal(s.expenses[0].professionalId,BIA);assert.equal(expenseOwnerId(s.expenses[0]),BIA);
 assert.throws(()=>saveExpense(s,{id:'e2',description:'Outra',amount:900,dueDate:TODAY,category:'fixa',professionalId:'fantasma'}));
 // Corrigir sem informar a dona mantém a dona; informar vazio devolve a despesa para a clínica.
 saveExpense(s,{id:'e1',description:'Agulhas e seringas',amount:900,dueDate:TODAY,category:'variavel'},{reason:'Descrição completa',expectedVersion:1});
 assert.equal(s.expenses[0].professionalId,BIA);
 saveExpense(s,{id:'e1',description:'Agulhas e seringas',amount:900,dueDate:TODAY,category:'variavel',professionalId:''},{reason:'Despesa é da clínica',expectedVersion:2});
 assert.equal(expenseOwnerId(s.expenses[0]),CLINIC_SHARE);assert.equal('professionalId' in s.expenses[0],false);
 payExpense(s,{id:'x1',operationId:'opx',expenseId:'e1',amount:400,date:TODAY,method:'Pix',paidBy:BIA});
 assert.equal(s.expensePayments[0].paidBy,BIA);
 assert.throws(()=>payExpense(s,{id:'x2',operationId:'opx2',expenseId:'e1',amount:100,date:TODAY,method:'Pix',paidBy:'fantasma'}));
});

test('lançamentos sem os campos novos continuam idênticos aos de antes',()=>{
 const s=team();
 receivePayment(s,{id:'p1',operationId:'op1',billId:'bill-ana',amount:1000,date:TODAY,method:'Pix'});
 saveExpense(s,{id:'e1',description:'Aluguel',amount:1000,dueDate:TODAY,category:'fixa'});
 payExpense(s,{id:'x1',operationId:'opx',expenseId:'e1',amount:1000,date:TODAY,method:'Pix'});
 for(const [row,field] of [[s.payments[0],'receivedBy'],[s.expenses[0],'professionalId'],[s.expensePayments[0],'paidBy']])assert.equal(field in row,false,field);
 // Repetir a mesma operação (reenvio após queda de conexão) continua sem duplicar.
 const sent=[{id:'e2',description:'Luz',amount:700,dueDate:TODAY,category:'fixa'},{operationId:'op-luz',date:TODAY}];
 saveExpense(s,...sent);const history=s.financeHistory.length;saveExpense(s,...sent);
 assert.equal(s.expenses.filter(e=>e.id==='e2').length,1);assert.equal(s.financeHistory.length,history);
 // A mesma operação com outra dona é tratada como conteúdo diferente, não como repetição silenciosa.
 assert.throws(()=>saveExpense(s,{...sent[0],professionalId:BIA},sent[1]));
});

test('de quem é cada cobrança: escolhida no lançamento, senão quem atendeu, senão a profissional principal',()=>{
 const s=team();
 assert.equal(billProfessionalId(s,s.bills.find(b=>b.id==='bill-ana')),ANA);
 assert.equal(billProfessionalId(s,s.bills.find(b=>b.id==='bill-bia')),BIA);
 s.visits[0].professionalId=ANA;assert.equal(billProfessionalId(s,s.bills.find(b=>b.id==='bill-bia')),ANA,'a profissional gravada no atendimento vale mais que a da agenda');
 delete s.visits[0].professionalId;
 assert.equal(billProfessionalId(s,{id:'z',professionalId:BIA,visitId:'visit-bia'}),BIA);
 assert.equal(billProfessionalId(s,undefined),ANA);
 assert.deepEqual(financeScopes(s).map(x=>x.id),[ANA,BIA,CLINIC_SHARE]);
});

test('filtro por profissional mostra só o que é dela e os totais batem com o geral',()=>{
 const s=team();
 receivePayment(s,{id:'p-ana',operationId:'o1',billId:'bill-ana',amount:10000,date:TODAY,method:'Pix'});
 receivePayment(s,{id:'p-bia',operationId:'o2',billId:'bill-bia',amount:5000,date:TODAY,method:'Dinheiro',receivedBy:ANA});
 saveExpense(s,{id:'e-bia',description:'Produto da Bia',amount:2000,dueDate:TODAY,category:'variavel',professionalId:BIA});
 saveExpense(s,{id:'e-clinica',description:'Aluguel',amount:8000,dueDate:TODAY,category:'fixa'});
 const ana=scopedFinance(s,ANA),bia=scopedFinance(s,BIA),clinic=scopedFinance(s,CLINIC_SHARE);
 assert.deepEqual(ana.bills.map(b=>b.id),['bill-ana']);assert.deepEqual(bia.bills.map(b=>b.id),['bill-bia']);
 assert.deepEqual(bia.payments.map(p=>p.id),['p-bia'],'o recebimento acompanha a dona da cobrança, não quem digitou');
 assert.deepEqual(bia.expenses.map(e=>e.id),['e-bia']);assert.deepEqual(clinic.expenses.map(e=>e.id),['e-clinica']);assert.equal(clinic.bills.length,0);
 assert.equal(scopedFinance(s,''),s);
 const all=financeReport(s,OPTIONS),parts=[ana,bia,clinic].map(x=>financeReport(x,OPTIONS));
 for(const key of ['billed','received','outstanding','expenses','expenseOutstanding'])assert.equal(parts.reduce((n,r)=>n+r[key],0),all[key],key);
});

test('acerto: quem recebeu o dinheiro da outra repassa; despesa paga pela outra é devolvida; estorno não entra',()=>{
 const s=team();
 // Ana recebeu R$ 150 de um atendimento da Bia.
 receivePayment(s,{id:'p1',operationId:'o1',billId:'bill-bia',amount:15000,date:TODAY,method:'Dinheiro',receivedBy:ANA});
 // Bia recebeu R$ 40 de uma cobrança da Ana.
 receivePayment(s,{id:'p2',operationId:'o2',billId:'bill-ana',amount:4000,date:TODAY,method:'Pix',receivedBy:BIA});
 // Ana recebeu a própria cobrança: não gera repasse.
 receivePayment(s,{id:'p3',operationId:'o3',billId:'bill-ana',amount:6000,date:TODAY,method:'Pix',receivedBy:ANA});
 let report=teamFinanceReport(s,OPTIONS);
 assert.deepEqual(report.transfers.map(t=>[t.from,t.to,t.amount]),[[ANA,BIA,11000]],'as duas direções são compensadas em um único repasse');
 assert.equal(report.rows.find(r=>r.id===ANA).inHand,21000);assert.equal(report.rows.find(r=>r.id===BIA).inHand,4000);
 assert.equal(report.rows.find(r=>r.id===ANA).received,10000);assert.equal(report.rows.find(r=>r.id===BIA).received,15000);
 // Despesa da Bia paga pela Ana: a Bia devolve R$ 20, reduzindo o repasse.
 saveExpense(s,{id:'e1',description:'Produto da Bia',amount:2000,dueDate:TODAY,category:'variavel',professionalId:BIA});
 payExpense(s,{id:'x1',operationId:'ox1',expenseId:'e1',amount:2000,date:TODAY,method:'Pix',paidBy:ANA});
 report=teamFinanceReport(s,OPTIONS);
 assert.deepEqual(report.transfers.map(t=>[t.from,t.to,t.amount]),[[ANA,BIA,9000]]);
 // Despesa da clínica: mostra quem pagou, sem inventar divisão.
 saveExpense(s,{id:'e2',description:'Aluguel',amount:10000,dueDate:TODAY,category:'fixa'});
 payExpense(s,{id:'x2',operationId:'ox2',expenseId:'e2',amount:10000,date:TODAY,method:'Pix',paidBy:BIA});
 report=teamFinanceReport(s,OPTIONS);
 assert.deepEqual(report.sharedPaid.map(x=>[x.id,x.amount]),[[BIA,10000]]);assert.equal(report.sharedPaidTotal,10000);
 assert.deepEqual(report.transfers.map(t=>t.amount),[9000],'despesa da clínica não vira repasse automático');
 // Estorno do recebimento cruzado tira o valor do acerto.
 reversePayment(s,{paymentId:'p1',date:TODAY,reason:'Estorno de teste'});
 report=teamFinanceReport(s,OPTIONS);
 assert.deepEqual(report.transfers.map(t=>[t.from,t.to,t.amount]),[[BIA,ANA,6000]]);
 // Fora do período, nada aparece.
 assert.deepEqual(teamFinanceReport(s,{period:'month',today:'2026-12-10'}).transfers,[]);
});

test('lançamentos antigos sem nome ficam com a profissional principal e não geram repasse',()=>{
 const s=team();s.bills=[s.bills[0]];
 receivePayment(s,{id:'p1',operationId:'o1',billId:'bill-ana',amount:1000,date:TODAY,method:'Pix'});
 assert.equal(paymentReceiverId(s,s.payments[0]),ANA);
 assert.deepEqual(teamFinanceReport(s,OPTIONS).transfers,[]);
});

test('tela do financeiro em equipe: nome na frente de cada lançamento, filtro e acerto',()=>{
 const s=team();
 receivePayment(s,{id:'p1',operationId:'o1',billId:'bill-bia',amount:5000,date:TODAY,method:'Dinheiro',receivedBy:ANA});
 saveExpense(s,{id:'e1',description:'Aluguel <b>sala</b>',amount:8000,dueDate:TODAY,category:'fixa'});
 payExpense(s,{id:'x1',operationId:'ox',expenseId:'e1',amount:8000,date:TODAY,method:'Pix',paidBy:BIA});
 const html=renderFinancePage(s,OPTIONS);
 assert.match(html,/data-fin="scope" data-scope="" aria-pressed="true">Todas</);
 assert.match(html,new RegExp(`data-who="${BIA}">Beatriz<`));assert.match(html,new RegExp(`data-who="${ANA}">Ana<`));
 assert.match(html,new RegExp(`data-who="${CLINIC_SHARE}">${CLINIC_SHARE_LABEL.replace(/[()]/g,'\\$&')}<`));
 assert.match(html,/Dinheiro recebido por Ana/);assert.match(html,/Resumo por profissional/);
 assert.match(html,/<strong>Ana<\/strong> repassa <strong>R\$\s*50,00<\/strong> para <strong>Beatriz<\/strong>/);
 assert.match(html,/Despesas da clínica pagas no período: Beatriz R\$\s*80,00/);
 assert.equal(html.includes('<b>sala</b>'),false,'texto digitado nunca vira HTML');
 // Filtrando pela Bia, some o que é da Ana e os totais passam a ser só dela.
 const bia=renderFinancePage(s,{...OPTIONS,scope:BIA});
 assert.match(bia,new RegExp(`data-finance-scope="${BIA}"`));assert.match(bia,/Mostrando só os lançamentos de <strong>Beatriz<\/strong>/);
 assert.equal(bia.includes('Avulsa da Ana'),false);assert.ok(bia.includes('Atendimento da Bia'));
 // Filtro desconhecido volta para "Todas" em vez de esconder tudo.
 assert.match(renderFinancePage(s,{...OPTIONS,scope:'inexistente'}),/data-finance-scope=""/);
});

test('CSV em equipe ganha as colunas de profissional sem mexer nas colunas existentes',()=>{
 const s=team();
 receivePayment(s,{id:'p1',operationId:'o1',billId:'bill-bia',amount:5000,date:TODAY,method:'Dinheiro',receivedBy:ANA});
 const plain=financialCSV(s,OPTIONS).split('\r\n'),withTeam=financialCSV(s,OPTIONS,teamCSVColumns(s)).split('\r\n');
 assert.equal(withTeam.length,plain.length);
 assert.ok(withTeam[0].endsWith('"Profissional";"Recebido ou pago por"')||withTeam[0].endsWith('Profissional;Recebido ou pago por'),withTeam[0]);
 withTeam.forEach((line,i)=>assert.ok(line.startsWith(plain[i]),'linha '+i));
 assert.ok(withTeam.some(line=>line.includes('Beatriz Lima')&&line.includes('Ana Maria Jacob')),'recebimento da Bia que entrou com a Ana');
});

// ---------------------------------------------------------------------------
// O servidor da clínica NÃO muda nesta entrega. Estes cenários passam os
// lançamentos com os campos novos pelas mesmas regras que o servidor aplica.
// ---------------------------------------------------------------------------
function serverBase(){
 const s=emptyState();
 s.clinic.professionals.push({id:BIA,name:'Beatriz Lima',role:'profissional',active:true,canAttend:true});
 s.patients.push({id:'patient',name:'Paciente de teste'});
 s.bills.push({id:'bill-old',patientId:'patient',date:TODAY,total:10000,cost:0,description:'Cobrança antiga'});
 ensureFinance(s);return s;
}
const NOW=TODAY+'T18:00:00.000Z',accepted=(old,next)=>assert.doesNotThrow(()=>validateTransition(old,next,{now:NOW}));

test('servidor atual aceita cobrança avulsa, recebimento, despesa e pagamento com o nome de quem fez',()=>{
 const base=serverBase(),bia={id:BIA,name:'Beatriz Lima'};
 // Cobrança avulsa nova com dona escolhida + carimbo automático.
 let next=structuredClone(base);next.bills.push({id:'bill-new',patientId:'patient',date:TODAY,total:5000,cost:0,description:'Avulsa nova'});
 stampAuthorship(base,next,bia);assert.equal(next.bills.at(-1).professionalId,BIA);accepted(base,next);
 // Recebimento com "quem recebeu".
 let after=structuredClone(next);receivePayment(after,{id:'pay',operationId:'pay-op',billId:'bill-old',amount:4000,date:TODAY,method:'Pix',receivedBy:ANA});
 stampAuthorship(next,after,bia);assert.equal(after.payments[0].receivedBy,ANA);accepted(next,after);next=after;
 // Despesa nova de uma profissional.
 after=structuredClone(next);saveExpense(after,{id:'exp',description:'Produto da Bia',amount:3000,dueDate:TODAY,category:'variavel',professionalId:BIA});
 stampAuthorship(next,after,bia);accepted(next,after);next=after;
 // Correção da despesa (troca de dona) preserva histórico e versão.
 after=structuredClone(next);saveExpense(after,{id:'exp',description:'Produto da Bia',amount:3000,dueDate:TODAY,category:'variavel',professionalId:''},{reason:'Despesa é da clínica',expectedVersion:1});
 stampAuthorship(next,after,bia);assert.equal(after.financeHistory.at(-1).actor,'Beatriz Lima');accepted(next,after);next=after;
 // Pagamento com "quem pagou".
 after=structuredClone(next);payExpense(after,{id:'out',operationId:'out-op',expenseId:'exp',amount:3000,date:TODAY,method:'Pix',paidBy:BIA});
 stampAuthorship(next,after,bia);accepted(next,after);next=after;
 // Estorno do recebimento carimbado continua aceito.
 after=structuredClone(next);reversePayment(after,{paymentId:'pay',date:TODAY,reason:'Estorno de teste'});
 stampAuthorship(next,after,bia);accepted(next,after);
});

test('servidor continua recusando reescrever cobrança ou recebimento antigo para trocar o nome',()=>{
 const base=serverBase();receivePayment(base,{id:'pay',operationId:'pay-op',billId:'bill-old',amount:4000,date:TODAY,method:'Pix'});
 for(const change of [x=>{x.bills[0].professionalId=BIA;},x=>{x.payments[0].receivedBy=BIA;}]){
  const next=structuredClone(base);change(next);assert.throws(()=>validateTransition(base,next,{now:NOW}));
 }
});

test('gravação completa no servidor (mesmo código publicado) guarda os nomes sem cortar nenhum campo',async()=>{
 const {createWorkspaceHandler}=await import('../../../supabase/functions/app-workspace/handler.mjs');
 const uuid=n=>`${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`;
 const ctx={authMethod:'supabase_auth',role:'owner',aal:'aal2',clinicId:uuid('1'),userId:uuid('2'),sessionId:uuid('3')},origin='https://anamariajacob.com.br';
 let row=null;const ops=new Map(),versions=new Map();
 const repository={
  async load(){return row;},async photos(){return [];},async photo(){return null;},
  async operation(_,id){return ops.get(id)||null;},async version(_,rev){return versions.get(rev)||null;},
  async commit(p){if((row?.revision||0)!==p.p_expected)throw Object.assign(Error('Conflito'),{status:409,code:'revision_conflict'});row={revision:p.p_state.revision,state:structuredClone(p.p_state),state_hash:p.p_state_hash,updated_at:NOW};versions.set(row.revision,row);ops.set(p.p_operation,{operation_id:p.p_operation,kind:'commit',status:'committed',fingerprint:p.p_fingerprint,revision:row.revision});return {...row,replayed:false};},
 };
 const handler=createWorkspaceHandler({repository,authenticate:async()=>ctx,authorize:async()=>{},now:()=>NOW});
 let turn=3;
 const save=async state=>{const response=await handler(new Request(origin+'/functions/v1/app-workspace',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({acao:'commit',operation_id:uuid(String(++turn)),expected_revision:state.revision,state})}));const body=await response.json();assert.equal(response.status,200,JSON.stringify(body).slice(0,400));return body.workspace.state;};
 const bia={id:BIA,name:'Beatriz Lima'};
 let saved=await save(serverBase());
 const step=async change=>{const next=structuredClone(saved);change(next);stampAuthorship(saved,next,bia);saved=await save(next);};
 await step(s=>s.bills.push({id:'bill-new',patientId:'patient',date:TODAY,total:5000,cost:0,description:'Avulsa nova',professionalId:ANA}));
 await step(s=>s.bills.push({id:'bill-auto',patientId:'patient',date:TODAY,total:2000,cost:0,description:'Avulsa sem escolha'}));
 await step(s=>receivePayment(s,{id:'pay',operationId:'pay-op',billId:'bill-new',amount:5000,date:TODAY,method:'Pix'}));
 await step(s=>saveExpense(s,{id:'exp',description:'Produto',amount:3000,dueDate:TODAY,category:'variavel',professionalId:ANA}));
 await step(s=>payExpense(s,{id:'out',operationId:'out-op',expenseId:'exp',amount:3000,date:TODAY,method:'Pix'}));
 assert.equal(saved.bills.find(b=>b.id==='bill-new').professionalId,ANA);
 assert.equal(saved.bills.find(b=>b.id==='bill-auto').professionalId,BIA);
 assert.equal(saved.payments[0].receivedBy,BIA);assert.equal(saved.expenses[0].professionalId,ANA);assert.equal(saved.expensePayments[0].paidBy,BIA);
 // Ana atendeu, Bia recebeu o dinheiro e pagou a despesa da Ana: R$ 50 − R$ 30 = Bia repassa R$ 20.
 assert.deepEqual(teamFinanceReport(saved,OPTIONS).transfers.map(t=>[t.from,t.to,t.amount]),[[BIA,ANA,2000]]);
});

test('cópia de segurança leva e devolve os nomes dos lançamentos',async()=>{
 const s=serverBase();
 s.bills.push({id:'bill-new',patientId:'patient',date:TODAY,total:5000,cost:0,description:'Avulsa nova',professionalId:BIA});
 receivePayment(s,{id:'pay',operationId:'pay-op',billId:'bill-new',amount:5000,date:TODAY,method:'Pix',receivedBy:ANA});
 saveExpense(s,{id:'exp',description:'Produto',amount:3000,dueDate:TODAY,category:'variavel',professionalId:BIA});
 payExpense(s,{id:'out',operationId:'out-op',expenseId:'exp',amount:3000,date:TODAY,method:'Pix',paidBy:ANA});
 const restored=(await verifyBackup(await buildBackup({state:s,photos:[]},async()=>{throw Error('sem fotos neste cenário');}))).state;
 assert.equal(restored.bills.find(b=>b.id==='bill-new').professionalId,BIA);assert.equal(restored.payments[0].receivedBy,ANA);
 assert.equal(restored.expenses[0].professionalId,BIA);assert.equal(restored.expensePayments[0].paidBy,ANA);
 assert.deepEqual(teamFinanceReport(restored,OPTIONS).transfers,teamFinanceReport(s,OPTIONS).transfers);
});

test('servidor atual aceita orçamento aprovado com a cobrança no nome de quem aprovou',async()=>{
 const {saveProcedure,saveQuote,approveQuote}=await import('../operations-domain.mjs');
 const op=(operationId,data={})=>({operationId,data,today:TODAY,now:NOW});
 const base=serverBase();
 saveProcedure(base,op('procedure',{id:'proc',name:'Avaliação',price:10000,cost:1000,duration:30,recordMode:'simple'}));
 saveQuote(base,op('quote',{id:'quote',patientId:'patient',title:'',validUntil:'',items:[{id:'line',procedureId:'proc',sessions:1,unitPrice:10000,unitCost:1000}]}));
 const approved=structuredClone(base);approveQuote(approved,{...op('approve'),quoteId:'quote',expectedVersion:1,note:'Confirmação de teste'});
 stampAuthorship(base,approved,{id:BIA,name:'Beatriz Lima'});
 const bill=approved.bills.find(b=>b.quoteId==='quote');
 assert.equal(bill.professionalId,BIA);assert.equal(billProfessionalId(approved,bill),BIA);
 accepted(base,approved);
});
