import test from 'node:test';
import assert from 'node:assert/strict';
import {searchWorkspace} from '../quick-search.mjs';

const sampleState={
  patients:[
    {id:'p1',name:'Ana Paula Souza',phone:'(31) 99999-1111',city:'Betim',notes:'Segredo clínico confidencial'},
    {id:'p2',name:'Carla Mendes',phone:'(31) 98888-2222',city:'Contagem',notes:''},
  ],
  appointments:[
    {id:'a1',patientId:'p1',date:'2026-12-10',time:'09:30',service:'Toxina botulínica',appointmentType:'Procedimento',status:'confirmado'},
    {id:'a2',patientId:'p2',date:'2026-12-08',time:'14:00',service:'Avaliação facial',appointmentType:'Avaliação',status:'cancelado'},
  ],
  quotes:[
    {id:'q1',patientId:'p1',title:'Plano harmonização',status:'rascunho',total:240000,items:[{name:'Bioestimulador'}]},
  ],
};

test('searchWorkspace encontra pacientes, agendamentos e orçamentos ignorando acentos e sem expor notas clínicas',()=>{
  const byName=searchWorkspace(sampleState,'paula');
  assert.equal(byName.patients.length,1);
  assert.equal(byName.patients[0].hash,'paciente/p1');
  assert.equal(byName.appointments.length,1);
  assert.equal(byName.quotes.length,1);
  assert.equal(byName.quotes[0].hash,'orcamentos/p1');

  const byProcedure=searchWorkspace(sampleState,'bioestimulador');
  assert.equal(byProcedure.quotes.length,1);
  assert.equal(byProcedure.patients.length,0);

  const byPhone=searchWorkspace(sampleState,'98888');
  assert.equal(byPhone.patients.length,1);
  assert.equal(byPhone.patients[0].id,'p2');

  const byPrivateNote=searchWorkspace(sampleState,'confidencial');
  assert.equal(byPrivateNote.total,0);
});

test('searchWorkspace lida com consulta vazia sem erro',()=>{
  const empty=searchWorkspace(sampleState,'   ');
  assert.equal(empty.total,0);
});
