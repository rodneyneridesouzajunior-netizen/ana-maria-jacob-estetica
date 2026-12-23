import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, resolve} from 'node:path';
import {
  professionalBrand,
  saveProfessional,
  saveBlock,
  defaultClinic,
  validateClinicAppointment,
  getAvailableSlots,
  WEEKDAYS,
} from '../../../painel/piloto-simples/clinic-domain.mjs';
import {saveTemplate, prepareDocument} from '../../../painel/piloto-simples/documents-domain.mjs';
import {savePatient} from '../../../painel/piloto-simples/patients-domain.mjs';
import {saveProcedure} from '../../../painel/piloto-simples/operations-domain.mjs';
import {validateBackupState} from '../../../painel/piloto-simples/backup.mjs';
import {shortName} from '../../../painel/piloto-simples/team-identity.mjs';
import {whatsappMessage} from '../../../painel/piloto-simples/documents-delivery-ui.mjs';
import {quoteDocumentHTML} from '../../../painel/piloto-simples/operations-ui.mjs';
import {printableHTML} from '../../../painel/piloto-simples/feature-ui.mjs';
import {createClinicalCompletionService} from '../../../painel/piloto-simples/clinical-completion-service.mjs';
import {applyDocumentPageBrand} from '../../../documento/documento.mjs';
import {
  issueSnapshot,
  canonical,
  digest,
  assertIssueIntegrity,
} from '../_shared/custom-documents.mjs';
import {createPDFRenderer, PDF_ASSETS, KNOWN_BRAND_LOGOS} from '../documento-paciente/pdf.mjs';
import {createWorkspaceHandler} from './handler.mjs';
import {PRIMARY_CLINIC_ID, SYSTEM_ADMIN_USER_ID} from './clinical-settings.mjs';
import {emptyState, hash, stable, validateTransition} from './rules.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../../..');
const uuid = (n) => `${n.repeat(8)}-${n.repeat(4)}-4${n.repeat(3)}-8${n.repeat(3)}-${n.repeat(12)}`;

const ANA_USER_ID = 'a931b69c-0bba-47ad-ba95-912fdfb90f87';
const RAYANE_USER_ID = 'f0677a31-802c-4133-b9c7-25bb692a8e83';

function rayaneWeekly() {
  return WEEKDAYS.map((_, day) => (
    day >= 1 && day <= 5
      ? {day, enabled: true, start: '08:00', end: '21:00', breaks: [{start: '13:00', end: '17:00'}]}
      : {day, enabled: false, start: '08:00', end: '13:00', breaks: []}
  ));
}

function anaWeekly() {
  return WEEKDAYS.map((_, day) => (
    day >= 1 && day <= 5
      ? {day, enabled: true, start: '08:00', end: '18:00', breaks: [{start: '12:00', end: '13:00'}]}
      : {day, enabled: false, start: '08:00', end: '13:00', breaks: []}
  ));
}

test('multi-marca e dados oficiais: Ana vs. Dra. Rayane Morais com COREN, CPF, PIX, especialidade e shortName', () => {
  const state = {clinic: defaultClinic()};
  saveProfessional(state, {
    id: 'amj-principal',
    name: 'Ana Maria Jacob',
    legalName: 'Ana Maria Costa Jacob',
    specialty: 'Farmacêutica Esteta',
    role: 'profissional',
    brandName: 'Ana Maria Jacob · Estética Avançada',
    councilCredential: 'Farmacêutica · CRF/MG 40880',
    whatsapp: '5531995844803',
    instagram: '@anamariajacob',
    weekly: anaWeekly(),
    active: true,
  });
  state.clinic.professionals.push({id: 'prof-rayane-morais', name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  const rayane = saveProfessional(state, {
    id: 'prof-rayane-morais',
    name: 'Dra. Rayane Morais',
    legalName: 'Rayane Kamila Morais',
    specialty: 'Enfermeira Esteta. Especialista em Estética Regenerativa e Harmonização Facial',
    role: 'profissional',
    brandName: 'Dra. Rayane Morais · Harmonização Facial e Estética Regenerativa',
    councilCredential: 'Enfermeira Esteta · COREN/MG 503.414',
    taxId: '088.829.126-47',
    pixKey: '08882912647',
    whatsapp: '5531995179545',
    instagram: '@rayanemoraisestetica',
    logoUrl: 'https://anamariajacob.com.br/assets/marca-rayane-morais-transparente-v1.png',
    weekly: rayaneWeekly(),
    active: true,
  });

  assert.equal(shortName('Dra. Rayane Morais'), 'Dra. Rayane');
  assert.equal(shortName('Ana Maria Jacob'), 'Ana');

  const anaBrand = professionalBrand(state, 'amj-principal');
  assert.equal(anaBrand.id, 'amj-principal');
  assert.equal(anaBrand.legalName, 'Ana Maria Costa Jacob');
  assert.equal(anaBrand.councilCredential, 'Farmacêutica · CRF/MG 40880');

  const rayaneBrand = professionalBrand(state, rayane.id);
  assert.equal(rayaneBrand.id, 'prof-rayane-morais');
  assert.equal(rayaneBrand.name, 'Dra. Rayane Morais');
  assert.equal(rayaneBrand.legalName, 'Rayane Kamila Morais');
  assert.equal(rayaneBrand.specialty, 'Enfermeira Esteta. Especialista em Estética Regenerativa e Harmonização Facial');
  assert.equal(rayaneBrand.councilCredential, 'Enfermeira Esteta · COREN/MG 503.414');
  assert.equal(rayaneBrand.taxId, '088.829.126-47');
  assert.equal(rayaneBrand.pixKey, '08882912647');
  assert.equal(rayaneBrand.whatsapp, '5531995179545');
  assert.equal(rayaneBrand.instagram, '@rayanemoraisestetica');
});

test('horários independentes por profissional: Rayane (08h-13h e 17h-21h, seg-sex) vs. Ana (08h-12h e 13h-18h)', () => {
  const state = emptyState();
  state.patients.push({id: 'p1', name: 'Paciente Agenda'});
  state.clinic.hoursConfirmed = true;
  state.clinic.weekly = WEEKDAYS.map((_, day) => (
    day >= 1 && day <= 5
      ? {day, enabled: true, start: '08:00', end: '21:00', breaks: []}
      : {day, enabled: false, start: '08:00', end: '13:00', breaks: []}
  ));

  saveProfessional(state, {
    id: 'amj-principal',
    name: 'Ana Maria Jacob',
    role: 'profissional',
    weekly: anaWeekly(),
    active: true,
  });
  state.clinic.professionals.push({id: 'prof-rayane-morais', name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  saveProfessional(state, {
    id: 'prof-rayane-morais',
    name: 'Dra. Rayane Morais',
    role: 'profissional',
    weekly: rayaneWeekly(),
    active: true,
  });

  // Quarta-feira 2026-12-23
  const wednesday = '2026-12-23';
  const appt = (extra) => ({id: 'ap-1', patientId: 'p1', date: wednesday, time: '09:00', duration: 60, service: 'Atendimento', status: 'confirmado', ...extra});

  // 14:00 -> Ana atende, Rayane está no intervalo (13h às 17h)
  assert.equal(validateClinicAppointment(state, appt({time: '14:00', professionalId: 'amj-principal'})).time, '14:00');
  assert.throws(() => validateClinicAppointment(state, appt({time: '14:00', professionalId: 'prof-rayane-morais'})), /intervalo/i);

  // 19:00 -> Rayane atende (17h às 21h), Ana já encerrou às 18h
  assert.equal(validateClinicAppointment(state, appt({time: '19:00', professionalId: 'prof-rayane-morais'})).time, '19:00');
  assert.throws(() => validateClinicAppointment(state, appt({time: '19:00', professionalId: 'amj-principal'})), /expediente/i);

  // 20:30 com 60 min para Rayane passa das 21:00 -> bloqueado
  assert.throws(() => validateClinicAppointment(state, appt({time: '20:30', professionalId: 'prof-rayane-morais'})), /expediente/i);

  // Sábado 2026-12-26 -> fechado para Rayane
  assert.throws(() => validateClinicAppointment(state, appt({date: '2026-12-26', time: '09:00', professionalId: 'prof-rayane-morais'})), /fechada/i);

  const rayaneSlots = getAvailableSlots(state, {date: wednesday, duration: 60, professionalId: 'prof-rayane-morais'});
  assert.ok(rayaneSlots.includes('08:00'));
  assert.ok(rayaneSlots.includes('12:00'));
  assert.ok(!rayaneSlots.includes('13:00'));
  assert.ok(!rayaneSlots.includes('16:00'));
  assert.ok(rayaneSlots.includes('17:00'));
  assert.ok(rayaneSlots.includes('20:00'));
});

test('procedimentos sem minutos inventados (duration: null): catálogo, backup e transição operacional aceitam duration nulo', () => {
  const before = emptyState();
  before.revision = 1;
  const next = structuredClone(before);
  const proc = saveProcedure(next, {
    operationId: 'proc-rayane-1',
    today: '2026-12-23',
    now: '2026-12-23T01:00:00.000Z',
    data: {
      id: 'rayane-botox-fullface',
      name: 'Botox fullface',
      category: 'Dra. Rayane Morais',
      price: 135000,
      cost: 0,
      duration: null,
      recordMode: 'injectable',
    },
  });
  assert.equal(proc.duration, null);
  assert.equal(proc.price, 135000);

  // String vazia ou undefined também resultam em duration: null
  const proc2 = saveProcedure(next, {
    operationId: 'proc-rayane-2',
    today: '2026-12-23',
    now: '2026-12-23T01:00:00.000Z',
    data: {
      id: 'rayane-peim',
      name: 'PEIM (Microvasos — sessão)',
      category: 'Dra. Rayane Morais',
      price: 15000,
      cost: 0,
      duration: '',
      recordMode: 'injectable',
    },
  });
  assert.equal(proc2.duration, null);

  // Valores inválidos quando preenchidos continuam rejeitados
  for (const bad of [0, 4, 481, -30, 'abc']) {
    assert.throws(() => saveProcedure(structuredClone(next), {
      operationId: 'bad',
      today: '2026-12-23',
      now: '2026-12-23T01:00:00.000Z',
      data: {id: 'bad-proc', name: 'Inválido', price: 10000, cost: 0, duration: bad},
    }), /duração/i);
  }

  validateBackupState(next);
  validateTransition(before, next, {photos: [], now: '2026-12-23T01:00:00.000Z'});
});

test('contas das Drs (Ana e Rayane) vs. Admin exclusivo (Neri): permissões de leitura, operação diária e bloqueio estrutural', async () => {
  const initial = emptyState();
  initial.revision = 1;
  initial.clinic.professionals.push({id: 'prof-rayane-morais', name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  const rayane = saveProfessional(initial, {
    id: 'prof-rayane-morais',
    name: 'Dra. Rayane Morais',
    role: 'profissional',
    brandName: 'Dra. Rayane Morais · Harmonização Facial e Estética Regenerativa',
    active: true,
  });
  let storedRow = {revision: 1, state: initial, state_hash: await hash(stable(initial))};

  let currentActor = null;
  const repository = {
    load: async () => structuredClone(storedRow),
    photos: async () => [],
    operation: async () => null,
    version: async () => structuredClone(storedRow),
    clinicalSettings: async ({p_actor}) => ({
      members: [
        {user_id: SYSTEM_ADMIN_USER_ID, display_name: 'Rodney Neri', role: 'owner', can_link_clinical: true},
        {user_id: ANA_USER_ID, display_name: 'Ana Maria Jacob', role: 'professional', can_link_clinical: true},
        {user_id: RAYANE_USER_ID, display_name: 'Dra. Rayane Morais', role: 'professional', can_link_clinical: true},
      ],
      profiles: [],
      policies: [],
      actor_id: p_actor,
    }),
    configureClinicalProfile: async (args) => ({id: args.p_operation, professional_id: args.p_professional, user_id: args.p_member, status: args.p_status, version: 1, replayed: false}),
    commit: async ({p_state, p_state_hash}) => {
      storedRow = {revision: p_state.revision, state: structuredClone(p_state), state_hash: p_state_hash};
      return {...storedRow, replayed: false};
    },
  };

  const handler = createWorkspaceHandler({
    authenticate: async () => currentActor,
    authorize: async () => ({mode: 'admin_session'}),
    repository,
    now: () => '2026-12-23T01:00:00.000Z',
  });

  const post = async (payload) => {
    const res = await handler(new Request('https://anamariajacob.com.br/workspace', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: 'https://anamariajacob.com.br'},
      body: JSON.stringify(payload),
    }));
    return {status: res.status, body: await res.json()};
  };

  // Testar AMBAS as contas das Drs (Rayane e Ana) na clínica real
  for (const [idx, dr] of [
    {userId: RAYANE_USER_ID, name: 'Dra. Rayane Morais', profId: rayane.id},
    {userId: ANA_USER_ID, name: 'Ana Maria Jacob', profId: 'amj-principal'},
  ].entries()) {
    currentActor = {
      authMethod: 'supabase_auth',
      role: 'professional',
      aal: 'aal2',
      clinicId: PRIMARY_CLINIC_ID,
      userId: dr.userId,
      displayName: dr.name,
      sessionId: uuid(String(idx + 1)),
    };

    // Leitura de identidade/configuração clínica no boot FUNCIONA (200) sem deslogar a Dra.!
    const settingsRes = await post({acao: 'listar_configuracao_clinica'});
    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.body.is_system_admin, false);
    assert.equal(settingsRes.body.settings.is_system_admin, false);

    // Operação clínica normal (cadastrar paciente + criar bloqueio de agenda) FUNCIONA (200)
    const nextAllowed = structuredClone(storedRow.state);
    savePatient(nextAllowed, {
      id: `pac-dr-${idx}`,
      name: `Paciente ${dr.name}`,
      phone: '(31) 99888-1122',
      professionalId: dr.profId,
    }, {now: '2026-12-23T01:00:00.000Z', today: '2026-12-23'});
    saveBlock(nextAllowed, {
      date: '2026-12-24',
      start: idx === 0 ? '10:00' : '11:00',
      end: idx === 0 ? '11:00' : '12:00',
      reason: 'Compromisso pessoal',
      professionalId: dr.profId,
    });
    const okCommit = await post({
      acao: 'commit',
      operation_id: uuid(idx === 0 ? 'a' : 'b'),
      expected_revision: storedRow.revision,
      state: nextAllowed,
    });
    assert.equal(okCommit.status, 200);

    // Tentativa de alterar configuração estrutural da clínica -> BLOQUEADO 403 system_admin_required
    const forbiddenClinic = structuredClone(storedRow.state);
    forbiddenClinic.clinic.name = 'Alteração não autorizada';
    const deniedClinic = await post({
      acao: 'commit',
      operation_id: uuid(idx === 0 ? 'c' : 'd'),
      expected_revision: storedRow.revision,
      state: forbiddenClinic,
    });
    assert.equal(deniedClinic.status, 403);
    assert.equal(deniedClinic.body.codigo, 'system_admin_required');

    // Tentativa de alterar vínculo de conta profissional -> BLOQUEADO 403 system_admin_required
    const deniedProfile = await post({
      acao: 'configurar_conta_profissional',
      operation_id: uuid(idx === 0 ? 'e' : 'f'),
      professional_id: dr.profId,
      member_id: dr.userId,
      expected_version: 0,
      status: 'active',
      reason: 'Tentativa pela conta da Dra.',
      confirmed: true,
    });
    assert.equal(deniedProfile.status, 403);
    assert.equal(deniedProfile.body.codigo, 'system_admin_required');
  }

  // Defesa em profundidade: mesmo que Ana tivesse role='owner' na clínica real, sem o userId do Neri continua bloqueada
  currentActor = {
    authMethod: 'supabase_auth',
    role: 'owner',
    aal: 'aal2',
    clinicId: PRIMARY_CLINIC_ID,
    userId: ANA_USER_ID,
    displayName: 'Ana Maria Jacob',
    sessionId: uuid('7'),
  };
  const anaOwnerAttempt = await post({
    acao: 'configurar_conta_profissional',
    operation_id: uuid('8'),
    professional_id: 'amj-principal',
    member_id: ANA_USER_ID,
    expected_version: 0,
    status: 'active',
    reason: 'Defesa em profundidade',
    confirmed: true,
  });
  assert.equal(anaOwnerAttempt.status, 403);
  assert.equal(anaOwnerAttempt.body.codigo, 'system_admin_required');

  // Neri (Admin exclusivo: owner + SYSTEM_ADMIN_USER_ID) PODE configurar vínculos e estrutura da clínica!
  currentActor = {
    authMethod: 'supabase_auth',
    role: 'owner',
    aal: 'aal2',
    clinicId: PRIMARY_CLINIC_ID,
    userId: SYSTEM_ADMIN_USER_ID,
    displayName: 'Rodney Neri',
    sessionId: uuid('9'),
  };
  const neriSettings = await post({acao: 'listar_configuracao_clinica'});
  assert.equal(neriSettings.status, 200);
  assert.equal(neriSettings.body.is_system_admin, true);
  assert.equal(neriSettings.body.settings.is_system_admin, true);

  const neriProfileOk = await post({
    acao: 'configurar_conta_profissional',
    operation_id: uuid('8'),
    professional_id: 'prof-rayane-morais',
    member_id: RAYANE_USER_ID,
    expected_version: 0,
    status: 'active',
    reason: 'Configuração oficial pelo Neri',
    confirmed: true,
  });
  assert.equal(neriProfileOk.status, 200);

  const neriClinicEdit = structuredClone(storedRow.state);
  neriClinicEdit.clinic.hoursConfirmed = true;
  const neriCommitOk = await post({
    acao: 'commit',
    operation_id: uuid('0'),
    expected_revision: storedRow.revision,
    state: neriClinicEdit,
  });
  assert.equal(neriCommitOk.status, 200);
});

test('clinical-completion-service: aceita role professional sem deslogar no boot ou em 403 system_admin_required, mas invalida se o papel mudar no meio da sessão', async () => {
  let invalidated = 0;
  const makeSession = () => ({
    requireReady: async () => ({token: 'jwt-token', clinicId: PRIMARY_CLINIC_ID, userId: RAYANE_USER_ID}),
    assertCurrent: async () => {},
    invalidate: () => { invalidated++; },
    subscribe: () => () => {},
  });

  let nextResponse = {ok: true, auth_method: 'supabase_auth', role: 'professional', clinic_id: PRIMARY_CLINIC_ID, settings: {members: [], profiles: [], policies: [], is_system_admin: false}};
  const svc = createClinicalCompletionService({
    session: makeSession(),
    request: async () => nextResponse,
  });

  const res = await svc.settings();
  assert.equal(res.role, 'professional');
  assert.equal(invalidated, 0);

  // Erro 403 system_admin_required via fetch real NÃO derruba a sessão da Dra., mas 403 comum (access_denied) derruba
  const svc403 = createClinicalCompletionService({
    session: makeSession(),
    fetchImpl: async () => new Response(JSON.stringify({ok: false, codigo: 'system_admin_required', erro: 'Apenas o administrador do sistema (Neri) pode alterar.'}), {status: 403, headers: {'Content-Type': 'application/json'}}),
  });
  await assert.rejects(() => svc403.settings(), /administrador/);
  assert.equal(invalidated, 0);

  const svcRevoked = createClinicalCompletionService({
    session: makeSession(),
    fetchImpl: async () => new Response(JSON.stringify({ok: false, codigo: 'access_denied', erro: 'Acesso revogado.'}), {status: 403, headers: {'Content-Type': 'application/json'}}),
  });
  await assert.rejects(() => svcRevoked.settings(), /Entre novamente/);
  assert.equal(invalidated, 1);

  // Mudança inesperada de papel no meio da mesma sessão derruba por segurança
  nextResponse = {ok: true, auth_method: 'supabase_auth', role: 'owner', clinic_id: PRIMARY_CLINIC_ID, settings: {}};
  await assert.rejects(() => svc.settings(), /O serviço não confirmou a clínica e a conta atuais/);
  assert.equal(invalidated, 2);
});

test('documentos, /documento/, WhatsApp, orçamento e PDF assinado renderizam a marca e logo real da Dra. Rayane sem misturar com Ana', async () => {
  const fontBytes = new Uint8Array(readFileSync(resolve(REPO_ROOT, 'assets/amj-poppins-20261015.ttf')));
  const anaLogoBytes = new Uint8Array(readFileSync(resolve(REPO_ROOT, 'assets/identidade-visual-transparente-v1.png')));
  const rayaneLogoBytes = new Uint8Array(readFileSync(resolve(REPO_ROOT, 'assets/marca-rayane-morais-transparente-v1.png')));

  assert.equal(await digest(rayaneLogoBytes), KNOWN_BRAND_LOGOS['https://anamariajacob.com.br/assets/marca-rayane-morais-transparente-v1.png']);

  const state = emptyState();
  state.clinic.professionals.push({id: 'prof-rayane-morais', name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  saveProfessional(state, {
    id: 'prof-rayane-morais',
    name: 'Dra. Rayane Morais',
    legalName: 'Rayane Kamila Morais',
    specialty: 'Enfermeira Esteta. Especialista em Estética Regenerativa e Harmonização Facial',
    role: 'profissional',
    brandName: 'Dra. Rayane Morais · Harmonização Facial e Estética Regenerativa',
    councilCredential: 'Enfermeira Esteta · COREN/MG 503.414',
    taxId: '088.829.126-47',
    pixKey: '08882912647',
    whatsapp: '5531995179545',
    instagram: '@rayanemoraisestetica',
    logoUrl: 'https://anamariajacob.com.br/assets/marca-rayane-morais-transparente-v1.png',
    active: true,
  });

  const patient = {id: 'p1', name: 'Juliana Teste', cpf: '52998224725', birthDate: '1992-05-10', phone: '(31) 99111-2233', professionalId: 'prof-rayane-morais'};
  const visit = {id: 'v1', patientId: 'p1', professionalId: 'prof-rayane-morais', status: 'rascunho', date: '2026-12-23'};
  state.patients.push(patient);
  state.visits.push(visit);

  saveTemplate(state, {
    id: 'amj-termo-preenchimento-hialuronico-20261016',
    kind: 'termo',
    title: 'Consentimento — Preenchimento facial',
    body: 'Profissional responsável: Ana Maria Costa Jacob, CRF/MG 40880.\nEm caso de urgência, comunique a clínica pelo número (31) 99584-4803.',
    blocks: [{id: 'b1', title: 'Contato', body: 'Telefone da profissional: (31) 99584-4803 · Ana Maria Costa Jacob.'}],
    questions: [],
  });
  const docRecord = prepareDocument(state, {
    id: 'doc-rayane-1',
    templateId: 'amj-termo-preenchimento-hialuronico-20261016',
    patientId: 'p1',
    visitId: 'v1',
  });

  const rayaneBrand = professionalBrand(state, 'prof-rayane-morais');
  const issued = issueSnapshot(docRecord, patient, visit, {now: '2026-12-23T12:00:00.000Z', professionalBrand: rayaneBrand});

  // 1. Texto adaptado para Rayane ANTES do hash criptográfico
  assert.doesNotMatch(issued.snapshot.body, /Ana Maria|40880|99584-4803/);
  assert.match(issued.snapshot.body, /Rayane Kamila Morais, Enfermeira Esteta - COREN\/MG 503\.414/);
  assert.match(issued.snapshot.body, /\(31\) 99517-9545/);
  assert.match(issued.snapshot.blocks[0].body, /\(31\) 99517-9545/);
  assert.equal(issued.confirmation.professional_brand.pixKey, '08882912647');

  const snapshot_hash = await digest(canonical(issued));
  await assertIssueIntegrity({...issued, snapshot_hash});

  // 2. /documento/ troca logo, tema e título para Rayane
  const headerImg = {src: '../assets/marca-amj-transparente-1672.png', alt: 'Ana', removeAttribute(attr) { delete this[attr]; }, width: 1672, height: 941};
  const footer = {innerHTML: ''};
  const mockDoc = {
    title: 'Seu documento · Ana Maria Jacob',
    body: {dataset: {}},
    querySelector(sel) { return sel === 'header.brand img' ? headerImg : sel === 'footer' ? footer : null; },
  };
  applyDocumentPageBrand(mockDoc, issued.confirmation.professional_brand);
  assert.equal(mockDoc.body.dataset.brandTheme, 'rayane');
  assert.equal(headerImg.src, '../assets/marca-rayane-morais-transparente-v1.png');
  assert.match(mockDoc.title, /Dra\. Rayane Morais/);
  assert.match(footer.innerHTML, /COREN\/MG 503\.414/);

  // 3. WhatsApp de entrega usa o nome da Dra. Rayane (e mantém Ana para atendimentos da Ana)
  const issueLink = {id: 'i1', public_url: 'https://anamariajacob.com.br/documento/#token=0f8fad5b-d9cb-469f-a165-70867728950e.' + 'a'.repeat(64), expires_at: '2026-12-30T12:00:00.000Z'};
  const waRayane = new URL(whatsappMessage(state, docRecord, issueLink)).searchParams.get('text');
  assert.match(waRayane, /do atendimento da Dra\. Rayane Morais/);
  assert.doesNotMatch(waRayane, /Ana Maria Jacob/);

  // 4. Orçamento e impressão HTML usam logo-rayane.png, PIX e paleta #8c6245
  const quoteHtml = quoteDocumentHTML(state, {
    id: 'q1',
    version: 1,
    status: 'aprovado',
    patientId: 'p1',
    professionalId: 'prof-rayane-morais',
    total: 135000,
    items: [{id: 'qi1', procedureId: 'p-botox', procedureName: 'Botox fullface', sessions: 1, unitPrice: 135000, unitCost: 0, lineTotal: 135000}],
  });
  assert.match(quoteHtml, /logo-rayane\.png/);
  assert.match(quoteHtml, /COREN\/MG 503\.414/);
  assert.match(quoteHtml, /08882912647/);
  assert.doesNotMatch(quoteHtml, /Ana Maria Jacob/);

  const printHtml = printableHTML('Termo Rayane', '<p>Corpo</p>', {brand: rayaneBrand});
  assert.match(printHtml, /logo-rayane\.png/);
  assert.match(printHtml, /#8c6245/);

  // 5. PDF oficial assinado (createPDFRenderer) embute o PNG real da marca da Rayane (e faz fallback seguro se offline)
  const embeddedPngs = [];
  const drawnImages = [];
  const drawnTexts = [];
  let pdfAuthor = '';
  const mockFont = {
    getCharacterSet: () => [...Array.from({length: 512}, (_, i) => i), 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026],
    widthOfTextAtSize: (str, size) => str.length * size * 0.5,
  };
  const MockPDFDocument = {
    async create() {
      return {
        registerFontkit() {},
        async embedFont() { return mockFont; },
        async embedPng(bytes) { embeddedPngs.push(bytes); return {width: 1519, height: 735}; },
        setTitle() {},
        setAuthor(a) { pdfAuthor = a; },
        setCreator() {},
        setProducer() {},
        setCreationDate() {},
        setModificationDate() {},
        getPageCount() { return 0; },
        addPage() {
          return {
            drawImage(img, opts) { drawnImages.push({img, opts}); },
            drawText(txt) { drawnTexts.push(txt); },
            drawLine() {},
          };
        },
        getPages() { return [{drawText() {}}]; },
        async save() { return new Uint8Array([37, 80, 68, 70, 45]); },
      };
    },
  };
  const renderer = createPDFRenderer({
    PDFDocument: MockPDFDocument,
    rgb: (r, g, b) => ({r, g, b}),
    fontkit: {},
    fetchImpl: async (url) => {
      if (url === PDF_ASSETS.font.url) return new Response(fontBytes);
      if (url === PDF_ASSETS.logo.url) return new Response(anaLogoBytes);
      if (url === 'https://anamariajacob.com.br/assets/marca-rayane-morais-transparente-v1.png') return new Response(rayaneLogoBytes);
      return new Response('not found', {status: 404});
    },
  });

  const pdfBytes = await renderer(
    {...issued, id: uuid('1'), snapshot_hash, signed_at: '2026-12-23T12:05:00.000Z'},
    {
      submission: {
        answers: {},
        confirmation_text: issued.confirmation.text,
        signer_name: 'Juliana Teste',
        signature_strokes: [[{x: 0.1, y: 0.2}, {x: 0.4, y: 0.5}]],
      },
    },
  );
  assert.equal(pdfBytes[0], 37);
  assert.equal(embeddedPngs.length, 1);
  assert.equal(await digest(embeddedPngs[0]), await digest(rayaneLogoBytes));
  assert.equal(drawnImages.length, 1);
  assert.match(pdfAuthor, /Dra\. Rayane Morais/);
  assert.ok(drawnTexts.some((t) => /Rayane Kamila Morais/.test(t)));

  // Fallback offline sem quebrar o PDF caso o logo externo falhe temporariamente
  const offlineRenderer = createPDFRenderer({
    PDFDocument: MockPDFDocument,
    rgb: (r, g, b) => ({r, g, b}),
    fontkit: {},
    assets: {font: fontBytes, logo: anaLogoBytes},
    fetchImpl: async () => new Response('offline', {status: 503}),
  });
  const fallbackBytes = await offlineRenderer(
    {...issued, id: uuid('2'), snapshot_hash, signed_at: '2026-12-23T12:06:00.000Z'},
    {
      submission: {
        answers: {},
        confirmation_text: issued.confirmation.text,
        signer_name: 'Juliana Teste',
        signature_strokes: [[{x: 0.1, y: 0.2}, {x: 0.4, y: 0.5}]],
      },
    },
  );
  assert.equal(fallbackBytes[0], 37);
});

test('clínica sintética vs primária: status_configuracao_clinica, configurar_documentos_procedimento e emitir_documento_paciente', async () => {
  const SYNTHETIC_CLINIC_ID = uuid('7');
  const SYNTHETIC_OWNER_ID = uuid('8');
  const SYNTHETIC_PROF_ID = uuid('9');

  const initial = emptyState();
  initial.revision = 1;
  initial.clinic.professionals.push({id: 'prof-rayane-morais', name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  saveProfessional(initial, {
    id: 'prof-rayane-morais',
    name: 'Dra. Rayane Morais',
    legalName: 'Rayane Kamila Morais',
    role: 'profissional',
    councilCredential: 'COREN/MG 503.414',
    whatsapp: '5531995179545',
    active: true,
  });
  saveTemplate(initial, {
    id: 'tpl-termo-m2',
    kind: 'termo',
    title: 'Termo de Toxina Botulínica',
    body: 'Profissional: Ana Maria Costa Jacob, CRF/MG 40880.',
    blocks: [],
    questions: [],
  });
  saveProcedure(initial, {
    operationId: 'proc-m2',
    today: '2026-12-23',
    now: '2026-12-23T01:00:00.000Z',
    data: {
      id: 'proc-m2-1',
      name: 'Toxina Botulínica',
      price: 120000,
      cost: 20000,
      duration: null,
      consentTemplateId: 'tpl-termo-m2',
    },
  });
  initial.patients.push({
    id: 'pat-rayane',
    name: 'Mariana Paciente',
    cpf: '52998224725',
    birthDate: '1992-05-10',
    phone: '31991112233',
    professionalId: 'prof-rayane-morais',
  });
  initial.visits.push({
    id: 'vis-rayane',
    patientId: 'pat-rayane',
    professionalId: 'prof-rayane-morais',
    status: 'rascunho',
    date: '2026-12-23',
  });
  prepareDocument(initial, {
    id: 'doc-m2-rayane',
    templateId: 'tpl-termo-m2',
    patientId: 'pat-rayane',
    visitId: 'vis-rayane',
  });

  let storedRow = {revision: 1, state: initial, state_hash: await hash(stable(initial))};
  let currentActor = null;
  const issues = new Map();

  const repository = {
    load: async () => structuredClone(storedRow),
    photos: async () => [],
    operation: async () => null,
    version: async () => structuredClone(storedRow),
    clinicalSettings: async ({p_actor}) => ({members: [], profiles: [], policies: [], actor_id: p_actor}),
    clinicalConfigurationOperation: async () => null,
    configureClinicalPolicy: async (args) => ({
      id: args.p_operation,
      procedure_id: args.p_procedure,
      procedure_version: args.p_procedure_version,
      requirements: args.p_requirements,
      status: args.p_status,
      version: 1,
      replayed: false,
    }),
    customIssue: async ({p_id}) => issues.get(p_id) || null,
    customTokenHash: async (issue) => digest('tok-' + issue.id),
    customIssueCreate: async ({p_snapshot}) => {
      const saved = {...p_snapshot, status: 'issued', issued_at: '2026-12-23T01:00:00.000Z'};
      issues.set(saved.id, saved);
      return saved;
    },
    customPublicURL: async (issue) => `https://anamariajacob.com.br/documento/#token=${issue.id}.${'a'.repeat(64)}`,
    commit: async ({p_state, p_state_hash}) => {
      storedRow = {revision: p_state.revision, state: structuredClone(p_state), state_hash: p_state_hash};
      return {...storedRow, replayed: false};
    },
  };

  const handler = createWorkspaceHandler({
    authenticate: async () => currentActor,
    authorize: async () => ({mode: 'admin_session'}),
    repository,
    now: () => '2026-12-23T01:00:00.000Z',
  });
  const post = async (payload) => {
    const res = await handler(new Request('https://anamariajacob.com.br/workspace', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Origin: 'https://anamariajacob.com.br'},
      body: JSON.stringify(payload),
    }));
    return {status: res.status, body: await res.json()};
  };

  // 1. Clínica sintética: owner diferente de Neri é system_admin (preserva contratos de testes)
  currentActor = {
    authMethod: 'supabase_auth',
    role: 'owner',
    aal: 'aal2',
    clinicId: SYNTHETIC_CLINIC_ID,
    userId: SYNTHETIC_OWNER_ID,
    displayName: 'Owner Sintético',
    sessionId: uuid('1'),
  };
  const ownerPolicy = await post({
    acao: 'configurar_documentos_procedimento',
    operation_id: uuid('a'),
    procedure_id: 'proc-m2-1',
    procedure_version: 1,
    requirements: [{template_id: 'tpl-termo-m2', source_type: 'custom_doc'}],
    expected_version: 0,
    status: 'active',
    reason: 'Política permitida ao owner sintético',
    confirmed: true,
  });
  assert.equal(ownerPolicy.status, 200);
  assert.equal(ownerPolicy.body.is_system_admin, true);

  // 2. Clínica sintética: professional é bloqueado em configurar_documentos_procedimento e em alteração estrutural de clinic,
  //    mas pode ler status_configuracao_clinica e emitir documento com a marca da Dra. Rayane.
  currentActor = {
    authMethod: 'supabase_auth',
    role: 'professional',
    aal: 'aal2',
    clinicId: SYNTHETIC_CLINIC_ID,
    userId: SYNTHETIC_PROF_ID,
    displayName: 'Profissional Sintética',
    sessionId: uuid('2'),
  };
  const statusCfg = await post({
    acao: 'status_configuracao_clinica',
    operation_id: uuid('a'),
    kind: 'policy',
  });
  assert.equal(statusCfg.status, 200);
  assert.equal(statusCfg.body.is_system_admin, false);

  const profPolicy = await post({
    acao: 'configurar_documentos_procedimento',
    operation_id: uuid('b'),
    procedure_id: 'proc-m2-1',
    procedure_version: 1,
    requirements: [{template_id: 'tpl-termo-m2', source_type: 'custom_doc'}],
    expected_version: 0,
    status: 'active',
    reason: 'Bloqueado para professional',
    confirmed: true,
  });
  assert.equal(profPolicy.status, 403);
  assert.equal(profPolicy.body.codigo, 'system_admin_required');

  const profClinicCommit = await post({
    acao: 'commit',
    operation_id: uuid('c'),
    expected_revision: storedRow.revision,
    state: {...structuredClone(storedRow.state), clinic: {...storedRow.state.clinic, name: 'Hack'}},
  });
  assert.equal(profClinicCommit.status, 403);
  assert.equal(profClinicCommit.body.codigo, 'system_admin_required');

  const issuedRes = await post({
    acao: 'emitir_documento_paciente',
    operation_id: uuid('d'),
    expected_revision: storedRow.revision,
    document_id: 'doc-m2-rayane',
    expires_in_days: 7,
  });
  assert.equal(issuedRes.status, 200);
  const storedIssue = issues.get(uuid('d'));
  assert.equal(storedIssue.confirmation.professional_brand.id, 'prof-rayane-morais');
  assert.match(storedIssue.snapshot.body, /Rayane Kamila Morais, COREN\/MG 503\.414/);
});

test('migration SQL trava app_workspace_commit para não-Neri e crm-fichas libera apenas listar_solicitacoes_site para professional', () => {
  const migrationSql = readFileSync(
    resolve(REPO_ROOT, 'supabase/migrations/20261223020000_workspace_commit_admin_lock_and_crm_site_list.sql'),
    'utf8',
  );
  assert.match(migrationSql, /create or replace function public\.app_workspace_commit\(/i);
  assert.match(migrationSql, /34a18ef9-28c2-426a-afb3-eaa732ffed58/);
  assert.match(migrationSql, /c069aff2-9b81-408d-8dfe-3411f9c9419b/);
  assert.match(migrationSql, /-\s*'blocks'\s*-\s*'readAlerts'/i);
  assert.match(migrationSql, /raise exception 'system_admin_required' using errcode = '42501'/i);
  assert.match(migrationSql, /create or replace function public\.crm_site_booking_list_workspace\(/i);
  assert.match(migrationSql, /role in \('owner', 'professional'\)/i);

  const crmIndex = readFileSync(resolve(REPO_ROOT, 'supabase/functions/crm-fichas/index.ts'), 'utf8');
  assert.match(crmIndex, /SITE_LIST_AUTH_CONFIG/);
  assert.match(crmIndex, /context\.role !== "owner" && action !== "listar_solicitacoes_site"/);
  assert.match(crmIndex, /crm_site_booking_list_workspace/);
});
