import test from 'node:test';
import assert from 'node:assert/strict';
import {professionalBrand, saveProfessional, defaultClinic} from '../../../painel/piloto-simples/clinic-domain.mjs';
import {savePatient} from '../../../painel/piloto-simples/patients-domain.mjs';
import {createWorkspaceHandler} from './handler.mjs';
import {emptyState, hash, stable} from './rules.mjs';

const uuid = (n) => `${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`;

test('multi-marca: professionalBrand separa marca, conselho e CNPJ de Ana vs. Rayane', () => {
  const state = {clinic: defaultClinic()};
  const rayane = saveProfessional(state, {
    name: 'Dra. Rayane Kamila Morais',
    role: 'profissional',
    brandName: 'Dra. Rayane Morais · Estética Avançada',
    councilCredential: 'CRBM/MG 12345',
    taxId: '12.345.678/0001-90',
    whatsapp: '5531988887777',
    instagram: '@rayanemorais',
    active: true,
  });

  const anaBrand = professionalBrand(state, 'amj-principal');
  assert.equal(anaBrand.id, 'amj-principal');
  assert.match(anaBrand.name, /Ana Maria Jacob/);

  const rayaneBrand = professionalBrand(state, rayane.id);
  assert.equal(rayaneBrand.id, rayane.id);
  assert.equal(rayaneBrand.brandName, 'Dra. Rayane Morais · Estética Avançada');
  assert.equal(rayaneBrand.councilCredential, 'CRBM/MG 12345');
  assert.equal(rayaneBrand.taxId, '12.345.678/0001-90');
});

test('multi-profissional & trava Admin: Rayane (professional) opera pacientes/bloqueios, mas não altera configurações estruturais', async () => {
  let storedRow = null;
  const initial = emptyState();
  initial.revision = 1;
  const rayane = saveProfessional(initial, {
    name: 'Dra. Rayane Kamila Morais',
    role: 'profissional',
    brandName: 'Dra. Rayane Morais · Estética',
    active: true,
  });
  storedRow = {revision: 1, state: initial, state_hash: await hash(stable(initial))};

  let currentActor = {
    authMethod: 'supabase_auth',
    role: 'professional',
    aal: 'aal2',
    clinicId: uuid('1'),
    userId: 'f0677a31-802c-4133-b9c7-25bb692a8e83',
    displayName: 'Dra. Rayane Kamila Morais',
    sessionId: uuid('3'),
  };

  const repository = {
    load: async () => structuredClone(storedRow),
    photos: async () => [],
    operation: async () => null,
    version: async () => structuredClone(storedRow),
    commit: async ({p_state, p_state_hash}) => {
      storedRow = {revision: p_state.revision, state: structuredClone(p_state), state_hash: p_state_hash};
      return {...storedRow, replayed: false};
    },
  };

  const handler = createWorkspaceHandler({
    authenticate: async () => currentActor,
    authorize: async () => ({mode: 'admin_session'}),
    repository,
    now: () => '2026-12-22T20:00:00.000Z',
  });

  // 1. Rayane abre o workspace compartilhado
  const openRes = await handler(new Request('https://anamariajacob.com.br/workspace', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://anamariajacob.com.br'},
    body: JSON.stringify({acao: 'abrir'}),
  }));
  assert.equal(openRes.status, 200);
  const openBody = await openRes.json();
  assert.equal(openBody.ok, true);
  assert.equal(openBody.role, 'professional');
  assert.equal(openBody.is_system_admin, false);

  // 2. Rayane cadastra uma paciente vinculada a ela (permitido!)
  const nextAllowed = structuredClone(storedRow.state);
  savePatient(nextAllowed, {
    id: 'pac-rayane-1',
    name: 'Cliente da Rayane',
    phone: '(31) 99888-1122',
    professionalId: rayane.id,
  }, {now: '2026-12-22T20:00:00.000Z', today: '2026-12-22'});

  const commitOkRes = await handler(new Request('https://anamariajacob.com.br/workspace', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://anamariajacob.com.br'},
    body: JSON.stringify({
      acao: 'commit',
      operation_id: uuid('a'),
      expected_revision: 1,
      state: nextAllowed,
    }),
  }));
  assert.equal(commitOkRes.status, 200);
  const commitOkBody = await commitOkRes.json();
  assert.equal(commitOkBody.ok, true);
  assert.equal(commitOkBody.workspace.state.patients[0].professionalId, rayane.id);

  // 3. Rayane tenta alterar configurações estruturais da clínica (ex: nome ou expediente) -> BLOQUEADO 403!
  const nextForbidden = structuredClone(storedRow.state);
  nextForbidden.clinic.name = 'Tentativa de Alteração Estrutural';
  const commitDeniedRes = await handler(new Request('https://anamariajacob.com.br/workspace', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://anamariajacob.com.br'},
    body: JSON.stringify({
      acao: 'commit',
      operation_id: uuid('b'),
      expected_revision: 2,
      state: nextForbidden,
    }),
  }));
  assert.equal(commitDeniedRes.status, 403);
  const commitDeniedBody = await commitDeniedRes.json();
  assert.equal(commitDeniedBody.codigo, 'system_admin_required');
});
