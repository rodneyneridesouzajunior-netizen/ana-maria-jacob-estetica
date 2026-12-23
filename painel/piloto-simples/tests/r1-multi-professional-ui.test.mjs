import test from 'node:test';
import assert from 'node:assert/strict';
import {homeData,renderHome} from '../home.mjs';
import {renderAgenda} from '../agenda.mjs';
import {availabilityError,defaultClinic,saveProfessional,WEEKDAYS} from '../clinic-domain.mjs';
import {canManageSystemConfig,SYSTEM_ADMIN_USER_ID} from '../clinic-ui.mjs';
import {saveProcedure} from '../operations-domain.mjs';
import {validateBackupState} from '../backup.mjs';
import {saveSiteRequest,confirmSiteRequest} from '../site-domain.mjs';
import {createSiteBookingService} from '../site-booking-service.mjs';
import {configureAccount,configureIdentity,clearAccount} from '../current-account.mjs';

const now=new Date('2026-10-15T12:00:00');
const today='2026-10-15';
const uuid=n=>`${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`;

function multiProfState(){
  const clinic=defaultClinic();
  saveProfessional( {clinic}, {
    id:'amj-principal',
    name:'Ana Maria Jacob',
    role:'profissional',
    councilCredential:'CRF/MG 40880',
    active:true,
  });
  clinic.professionals.push({
    id:'prof-rayane-morais',
    name:'Dra. Rayane Morais',
    role:'profissional',
    councilCredential:'COREN/MG 503.414',
    active:true,
    canAttend:true,
    weekly:WEEKDAYS.map((_,day)=>day>=1&&day<=5?{day,enabled:true,start:'08:00',end:'21:00',breaks:[{start:'13:00',end:'17:00'}]}:{day,enabled:false,start:'08:00',end:'13:00',breaks:[]}),
  });
  return {
    schema:1,
    revision:1,
    clinic,
    patients:[
      {id:'p-ana',name:'Paciente da Ana',phone:'31999991111',professionalId:'amj-principal'},
      {id:'p-rayane',name:'Paciente da Rayane',phone:'31999992222',professionalId:'prof-rayane-morais'},
    ],
    appointments:[
      {id:'ag-ana',patientId:'p-ana',professionalId:'amj-principal',date:today,time:'09:00',duration:60,service:'Toxina Ana',status:'confirmado'},
      {id:'ag-rayane',patientId:'p-rayane',professionalId:'prof-rayane-morais',date:today,time:'18:00',duration:null,service:'Harmonização Rayane',status:'agendado'},
    ],
    visits:[
      {id:'v-ana',patientId:'p-ana',professionalId:'amj-principal',date:today,service:'Toxina Ana',status:'concluido',photos:[],maps:{}},
      {id:'v-rayane',patientId:'p-rayane',professionalId:'prof-rayane-morais',date:today,service:'Harmonização Rayane',status:'rascunho',photos:[],maps:{}},
    ],
    bills:[
      {id:'b-ana',patientId:'p-ana',visitId:'v-ana',professionalId:'amj-principal',date:today,description:'Atendimento Ana',total:100000,cost:20000},
      {id:'b-rayane',patientId:'p-rayane',visitId:'v-rayane',professionalId:'prof-rayane-morais',date:today,description:'Atendimento Rayane',total:250000,cost:50000},
    ],
    payments:[
      {id:'pay-ana',operationId:'op-1',billId:'b-ana',date:today,amount:40000,method:'Pix',receivedBy:'amj-principal'},
      {id:'pay-rayane',operationId:'op-2',billId:'b-rayane',date:today,amount:150000,method:'Pix',receivedBy:'prof-rayane-morais'},
    ],
    paymentReversals:[],
    installments:[],
    installmentHistory:[],
    expenses:[],
    expensePayments:[],
    expensePaymentReversals:[],
    expectedReturns:[],
    quotes:[],
  };
}

test('home.mjs separa totais financeiros, consultas, pacientes e agenda por profissional (Ana vs. Rayane)',t=>{
  t.after(()=>clearAccount());
  const s=multiProfState();

  const all=homeData(s,now,{professionalId:'all'});
  assert.equal(all.team,true);
  assert.equal(all.professionalId,null);
  assert.equal(all.billedMonth,350000);
  assert.equal(all.receivedMonth,190000);
  assert.equal(all.todayCount,2);
  assert.equal(all.patientCount,2);
  assert.equal(all.teamSummaries.length,2);

  const ana=homeData(s,now,{professionalId:'amj-principal'});
  assert.equal(ana.professionalId,'amj-principal');
  assert.equal(ana.billedMonth,100000);
  assert.equal(ana.receivedMonth,40000);
  assert.equal(ana.outstanding,60000);
  assert.equal(ana.todayCount,1);
  assert.equal(ana.patientCount,1);
  assert.deepEqual(ana.todayAppointments.map(a=>a.id),['ag-ana']);
  assert.deepEqual(ana.recent.map(v=>v.id),['v-ana']);

  const rayane=homeData(s,now,{professionalId:'prof-rayane-morais'});
  assert.equal(rayane.professionalId,'prof-rayane-morais');
  assert.equal(rayane.billedMonth,250000);
  assert.equal(rayane.receivedMonth,150000);
  assert.equal(rayane.outstanding,100000);
  assert.equal(rayane.todayCount,1);
  assert.equal(rayane.patientCount,1);
  assert.deepEqual(rayane.todayAppointments.map(a=>a.id),['ag-rayane']);
  assert.deepEqual(rayane.recent.map(v=>v.id),['v-rayane']);

  // Quando a conta conectada da Dra. Rayane está ativa, o padrão da Home já filtra para ela
  configureAccount({userId:'f0677a31-802c-4133-b9c7-25bb692a8e83',email:'rayanekamila@gmail.com'});
  configureIdentity({accountId:'f0677a31-802c-4133-b9c7-25bb692a8e83',accountName:'Dra. Rayane Morais',professionalIds:['prof-rayane-morais']});
  const html=renderHome(s,now);
  assert.match(html,/Boa tarde, Dra\. Rayane Morais\./);
  assert.match(html,/Paciente da Rayane/);
  assert.doesNotMatch(html,/Paciente da Ana/);
  assert.match(html,/data-home-team/);
});

test('duração nula no catálogo e formatação null-safe na agenda (nunca "null min") + availabilityError exportado',()=>{
  const s=multiProfState();
  s.appointments[1].duration=60;
  s.products=[];s.stockLots=[];s.stockMovements=[];s.procedures=[];s.documentTemplates=[];s.documentResponses=[];s.comparisons=[];s.auditLog=[];s.requests=[];s.operationHistory=[];s.patientHistory=[];s.financeHistory=[];s.quoteSessionUses=[];s.quoteProductDeliveries=[];s.quoteProductDeliveryReversals=[];
  saveProcedure(s,{operationId:'proc-null',today,now:'2026-10-15T12:00:00Z',data:{id:'proc-sem-duracao',name:'Procedimento livre',price:50000,cost:5000,duration:null,returnDays:0,active:true}});
  assert.equal(s.procedures[0].duration,null);
  assert.doesNotThrow(()=>validateBackupState(s));

  // Simula item de agenda legado/externo sem duração para validar formatação null-safe e availabilityError
  s.appointments[1].duration=null;
  assert.equal(typeof availabilityError,'function');
  assert.equal(availabilityError(s,{date:today,time:'18:00',duration:null,professionalId:'prof-rayane-morais'}),'Já existe um atendimento deste profissional nesse intervalo.');
  assert.equal(availabilityError(s,{date:today,time:'19:00',duration:null,professionalId:'prof-rayane-morais'}),null);

  const homeHtml=renderHome(s,now,{professionalId:'prof-rayane-morais'});
  assert.doesNotMatch(homeHtml,/null min|undefined min/);
  const agendaHtml=renderAgenda(s,{date:today,view:'day'});
  assert.doesNotMatch(agendaHtml,/null min|undefined min/);
  assert.match(agendaHtml,/Duração não informada/);
});

test('canManageSystemConfig() libera apenas Neri no modo conectado e bloqueia Ana e Rayane',()=>{
  assert.equal(canManageSystemConfig({connected:false,actor:null}),true);
  assert.equal(canManageSystemConfig({connected:true,actor:null}),false);
  assert.equal(canManageSystemConfig({connected:true,actor:{role:'owner',actorId:SYSTEM_ADMIN_USER_ID,isSystemAdmin:true}}),true);
  assert.equal(canManageSystemConfig({connected:true,actor:{role:'owner',actorId:'a931b69c-0bba-47ad-ba95-912fdfb90f87',isSystemAdmin:false}}),false);
  assert.equal(canManageSystemConfig({connected:true,actor:{role:'owner',actorId:'a931b69c-0bba-47ad-ba95-912fdfb90f87',isSystemAdmin:true}}),false);
  assert.equal(canManageSystemConfig({connected:true,actor:{role:'professional',actorId:'f0677a31-802c-4133-b9c7-25bb692a8e83',isSystemAdmin:false}}),false);
});

test('solicitação do site herda professionalId selecionado para new_patient',async t=>{
  const s=multiProfState();
  s.requests=[];
  const req=saveSiteRequest(s,{operationId:'req-site-rayane',name:'Nova Cliente Site',phone:'(31) 98888-9999',date:today,period:'Tarde',interest:'Avaliação inicial',demoConsent:true},{now});
  const confirmed=confirmSiteRequest(s,{requestId:req.id,newPatient:true,appointment:{date:today,time:'19:30',duration:60,service:'Avaliação inicial',professionalId:'prof-rayane-morais'},confirmedAmbiguity:true,now});
  assert.equal(confirmed.patient.professionalId,'prof-rayane-morais');

  const sent=[];
  const session={requireReady:async()=>({token:'t'}),assertCurrent:async()=>{},subscribe:()=>()=>{}};
  const service=createSiteBookingService({
    session,
    uuidFactory:()=>uuid('5'),
    fetchImpl:async(_url,opt)=>{
      const body=JSON.parse(opt.body);
      sent.push(body);
      return Response.json({
        ok:true,auth_method:'supabase_auth',role:'professional',clinic_id:uuid('1'),
        workspace_revision:4,
        operation:{id:body.operation_id,kind:'site_booking',status:'committed'},
        booking:{request_id:body.request_id,patient_id:body.new_patient.id,appointment_id:body.appointment.id,operation_id:body.operation_id,workspace_revision:4},
      });
    },
  });
  t.after(()=>service.dispose());
  await service.schedule({
    request_id:uuid('4'),
    expected_request_version:1,
    expected_revision:3,
    new_patient:{id:uuid('6'),name:'Cliente Site',phone:'31988889999'},
    appointment:{id:uuid('7'),professionalId:'prof-rayane-morais',date:today,time:'18:00',duration:60,service:'Avaliação'},
    confirmed_identity:true,
    confirmed_schedule:true,
  });
  assert.equal(sent[0].new_patient.professionalId,'prof-rayane-morais');
});
