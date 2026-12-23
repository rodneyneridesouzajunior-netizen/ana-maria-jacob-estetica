import test from 'node:test';import assert from 'node:assert/strict';
import {buildSiteBooking,createSiteBooking} from './site-booking.mjs';import {emptyState,validateTransition} from './rules.mjs';
const id=n=>`${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`;
const now='2026-10-15T18:00:00Z',ctx={clinicId:id('1'),userId:id('2'),sessionId:id('3')};
const source=()=>({id:id('4'),version:1,status:'pending',contact_consent:true,full_name:'Pessoa Fictícia',phone:'+5531999990000',interest:'avaliacao_sem_procedimento',booking:null});
const input=()=>({acao:'agendar_pedido_site',operation_id:id('5'),request_id:id('4'),expected_revision:0,expected_request_version:1,new_patient:{id:id('6'),name:'Pessoa Fictícia',phone:'31999990000'},appointment:{id:id('7'),professionalId:'amj-principal',date:'2026-10-16',time:'14:00',duration:60,service:'Avaliação'},confirmed_identity:true,confirmed_schedule:true});
test('booking builds a validated future appointment and patient history without modifying caller or request/CRM',()=>{const old=emptyState(),s=source(),p=input(),built=buildSiteBooking(old,s,p,{now});assert.equal(old.patients.length,0);assert.equal(s.status,'pending');assert.equal(built.state.requests.length,0);assert.equal(built.appointment.patientId,p.new_patient.id);assert.equal(built.appointment.status,'confirmado');assert.equal(built.state.patientHistory.length,1);assert.doesNotThrow(()=>validateTransition(old,built.state,{now}));});
test('booking never silently merges identity and does not duplicate same name or phone',()=>{const old=emptyState(),p=input();old.patients.push({id:'existing',name:'Pessoa Fictícia',phone:'31999990000'});assert.throws(()=>buildSiteBooking(old,source(),p,{now}),{code:'site_booking_patient_ambiguous'});delete p.new_patient;p.patient_id='existing';assert.equal(buildSiteBooking(old,source(),p,{now}).state.patients.length,1);old.patients[0].name='Outra pessoa';assert.throws(()=>buildSiteBooking(old,source(),p,{now}),{code:'site_booking_identity_mismatch'});});
test('source version, status, existing booking and confirmations reject without partial writes',()=>{for(const [s,p,code]of [[{...source(),version:2},input(),'site_request_changed'],[{...source(),status:'archived'},input(),'site_request_unavailable'],[{...source(),booking:{}},input(),'site_request_already_booked'],[source(),{...input(),confirmed_identity:false},'site_booking_confirmation_required'],[source(),{...input(),confirmed_schedule:false},'site_booking_confirmation_required']]){const old=emptyState();assert.throws(()=>buildSiteBooking(old,s,p,{now}),{code});assert.equal(old.patients.length,0);}});
test('hours, breaks, collisions and past times are checked before saving a patient',()=>{for(const changes of [{date:'2026-10-14'},{time:'12:00'},{date:'2026-10-18'},{time:'18:00'},{time:'25:00'}]){const old=emptyState(),p=input();Object.assign(p.appointment,changes);assert.throws(()=>buildSiteBooking(old,source(),p,{now}));assert.equal(old.patientHistory.length,0);}const old=emptyState();old.patients.push({id:'other',name:'Outra paciente'});old.appointments.push({id:'slot',patientId:'other',date:'2026-10-16',time:'14:30',duration:30,professionalId:'amj-principal',status:'confirmado',service:'Avaliação'});assert.throws(()=>buildSiteBooking(old,source(),input(),{now}),{code:'site_booking_slot_invalid'});});
test('server checks CAS, replays exact operation and fingerprints altered intent',async()=>{const old=emptyState(),s=source();let booked=null,calls=0;const repository={load:async()=>({revision:0,state:old}),photos:async()=>[],bookingSource:async()=>s,bookingOperation:async()=>booked,bookSiteRequest:async p=>{calls++;booked={fingerprint:p.p_fingerprint,workspace_revision:1,booking:{request_id:p.p_request,operation_id:p.p_operation,patient_id:p.p_patient,appointment_id:p.p_appointment,workspace_revision:1}};assert.equal(p.p_state.auditLog[0].actorId,ctx.userId);return booked;}};let authorized=0;const run=createSiteBooking({repository,authorize:async()=>{authorized++;},now:()=>now});const p=input();assert.equal((await run(p,ctx,{})).workspace_revision,1);assert.equal((await run(p,ctx,{})).operation.replayed,true);assert.equal(calls,1);assert.equal(authorized,2);await assert.rejects(run({...p,appointment:{...p.appointment,time:'15:00'}},ctx,{}),{code:'operation_reused'});booked=null;await assert.rejects(run({...p,expected_revision:1},ctx,{}),{code:'revision_conflict'});assert.equal(calls,1);});
test('new_patient accepts explicit professionalId and inherits appointment.professionalId when omitted',()=>{
 const old=emptyState();
 old.clinic.professionals.push({id:'prof-rayane-morais',name:'Dra. Rayane Morais',role:'profissional',active:true,canAttend:true});
 const withExplicit=input();
 withExplicit.appointment.professionalId='prof-rayane-morais';
 withExplicit.new_patient.professionalId='prof-rayane-morais';
 const builtExplicit=buildSiteBooking(old,source(),withExplicit,{now});
 assert.equal(builtExplicit.patient.professionalId,'prof-rayane-morais');
 assert.equal(builtExplicit.state.patients[0].professionalId,'prof-rayane-morais');

 const inherited=input();
 inherited.appointment.professionalId='prof-rayane-morais';
 const builtInherited=buildSiteBooking(old,source(),inherited,{now});
 assert.equal(builtInherited.patient.professionalId,'prof-rayane-morais');

 const invalid=input();
 invalid.new_patient.professionalId='../invalid';
 assert.throws(()=>buildSiteBooking(old,source(),invalid,{now}),{code:'site_booking_invalid'});
});
