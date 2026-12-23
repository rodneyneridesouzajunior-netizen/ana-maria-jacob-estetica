import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEEKDAYS,
  defaultClinic,
  saveClinicSettings,
  saveProfessional,
  availabilityError,
  getAvailableSlots,
  scheduleClinicAppointment,
} from '../clinic-domain.mjs';
import {
  SYSTEM_ADMIN_USER_ID,
  lockedDoctorId,
  activeClinicDoctorId,
  resolveShellIdentity,
  setAdminClinicPreview,
} from '../team-identity.mjs';
import {projectDoctorWorkspace} from '../doctor-workspace.mjs';
import {configureAccount, configureIdentity, clearAccount} from '../current-account.mjs';
import {renderFinancePage} from '../finance-ui.mjs';
import {homeData, renderHome} from '../home.mjs';
import {renderPatientsPage} from '../patients-ui.mjs';
import {renderAgenda} from '../agenda.mjs';
import {searchWorkspace} from '../quick-search.mjs';
import {
  catalogPage,
  lotBatchForm,
  handleOperationsAction,
  renderOperationsPage,
} from '../operations-ui.mjs';
import {saveProduct, saveProcedure, saveQuote} from '../operations-domain.mjs';
import {renderInstagramStudio} from '../instagram-studio-ui.mjs';
import {renderFacialStudy} from '../facial-study-ui.mjs';
import {validateBackupState} from '../backup.mjs';

const TODAY = '2026-10-15';
const NOW = new Date('2026-10-15T14:00:00');
const ANA_USER_ID = 'a931b69c-0bba-47ad-ba95-912fdfb90f87';
const RAYANE_USER_ID = 'f0677a31-802c-4133-b9c7-25bb692a8e83';

function buildSharedClinicState({sharedRoom = true} = {}) {
  const s = {
    schema: 1,
    revision: 10,
    clinic: defaultClinic(),
    patients: [
      {id: 'pat-ana', name: 'Juliana Cliente Ana', phone: '31991112222', professionalId: 'amj-principal'},
      {id: 'pat-ray', name: 'Camila Cliente Rayane', phone: '31993334444', professionalId: 'prof-rayane-morais'},
    ],
    appointments: [
      {
        id: 'ag-ana-09',
        patientId: 'pat-ana',
        professionalId: 'amj-principal',
        date: TODAY,
        time: '09:00',
        duration: 60,
        service: 'Toxina Exclusiva Ana',
        status: 'confirmado',
      },
      {
        id: 'ag-ray-11',
        patientId: 'pat-ray',
        professionalId: 'prof-rayane-morais',
        date: TODAY,
        time: '11:00',
        duration: 60,
        service: 'Bioestimulador Exclusivo Rayane',
        status: 'agendado',
      },
    ],
    visits: [
      {
        id: 'vis-ana',
        patientId: 'pat-ana',
        appointmentId: 'ag-ana-09',
        professionalId: 'amj-principal',
        date: TODAY,
        service: 'Toxina Exclusiva Ana',
        status: 'rascunho',
        notes: '',
        photos: [],
        maps: {},
      },
      {
        id: 'vis-ray',
        patientId: 'pat-ray',
        appointmentId: 'ag-ray-11',
        professionalId: 'prof-rayane-morais',
        date: TODAY,
        service: 'Bioestimulador Exclusivo Rayane',
        status: 'rascunho',
        notes: '',
        photos: [],
        maps: {},
      },
    ],
    bills: [
      {
        id: 'bill-ana',
        patientId: 'pat-ana',
        visitId: 'vis-ana',
        professionalId: 'amj-principal',
        date: TODAY,
        description: 'Cobrança Privada Dra. Ana',
        total: 140000,
        cost: 20000,
      },
      {
        id: 'bill-ray',
        patientId: 'pat-ray',
        visitId: 'vis-ray',
        professionalId: 'prof-rayane-morais',
        date: TODAY,
        description: 'Cobrança Privada Dra. Rayane',
        total: 260000,
        cost: 40000,
      },
    ],
    payments: [
      {id: 'pay-ana', operationId: 'op-pay-ana', billId: 'bill-ana', date: TODAY, amount: 140000, method: 'Pix', receivedBy: 'amj-principal'},
      {id: 'pay-ray', operationId: 'op-pay-ray', billId: 'bill-ray', date: TODAY, amount: 260000, method: 'Pix', receivedBy: 'prof-rayane-morais'},
    ],
    paymentReversals: [],
    installments: [],
    installmentHistory: [],
    expenses: [],
    expensePayments: [],
    expensePaymentReversals: [],
    financeHistory: [],
    requests: [],
    products: [],
    procedures: [],
    stockLots: [],
    stockMovements: [],
    quotes: [],
    quoteSessionUses: [],
    quoteProductDeliveries: [],
    quoteProductDeliveryReversals: [],
    expectedReturns: [],
    operationHistory: [],
    patientHistory: [],
    documentTemplates: [],
    documentResponses: [],
    documentHistory: [],
    comparisons: [],
    auditLog: [],
  };

  saveProfessional(s, {
    id: 'amj-principal',
    name: 'Dra. Ana Maria Jacob',
    legalName: 'Ana Maria Costa Jacob Neri',
    role: 'profissional',
    specialty: 'Farmacêutica Esteta',
    brandName: 'Dra. Ana Maria Jacob · Estética Avançada',
    councilCredential: 'CRF/MG 40880',
    active: true,
  });
  s.clinic.professionals.push({id: 'prof-rayane-morais', name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  saveProfessional(s, {
    id: 'prof-rayane-morais',
    name: 'Dra. Rayane Morais',
    legalName: 'Rayane Kamila Morais',
    role: 'profissional',
    specialty: 'Enfermeira Esteta',
    brandName: 'Dra. Rayane Morais · Estética Regenerativa',
    councilCredential: 'COREN/MG 503.414',
    pixKey: 'rayanekamila@gmail.com',
    instagram: '@rayanemoraisestetica',
    active: true,
    weekly: WEEKDAYS.map((_, day) =>
      day >= 1 && day <= 5
        ? {day, enabled: true, start: '08:00', end: '20:00', breaks: [{start: '13:00', end: '14:00'}]}
        : {day, enabled: false, start: '08:00', end: '12:00', breaks: []},
    ),
  });
  saveClinicSettings(s, {
    name: 'Clínica Sala 504',
    weekly: s.clinic.weekly,
    sharedRoom,
  });

  saveProcedure(s, {
    operationId: 'op-proc-1',
    today: TODAY,
    now: '2026-10-15T10:00:00Z',
    data: {id: 'proc-1', name: 'Toxina Botulínica', price: 140000, cost: 20000, duration: 60, returnDays: 15, active: true},
  });
  saveQuote(s, {
    operationId: 'op-q-ana',
    today: TODAY,
    now: '2026-10-15T10:05:00Z',
    data: {
      id: 'q-ana',
      patientId: 'pat-ana',
      title: 'Plano Facial Exclusivo Ana',
      validUntil: '2026-11-15',
      discountBps: 0,
      items: [{id: 'qi-1', type: 'procedure', procedureId: 'proc-1', name: 'Toxina Botulínica', sessions: 1, unitPrice: 140000, unitCost: 20000, discountBps: 0}],
    },
  });
  saveQuote(s, {
    operationId: 'op-q-ray',
    today: TODAY,
    now: '2026-10-15T10:06:00Z',
    data: {
      id: 'q-ray',
      patientId: 'pat-ray',
      title: 'Plano Regenerativo Exclusivo Rayane',
      validUntil: '2026-11-15',
      discountBps: 0,
      items: [{id: 'qi-2', type: 'procedure', procedureId: 'proc-1', name: 'Toxina Botulínica', sessions: 1, unitPrice: 140000, unitCost: 20000, discountBps: 0}],
    },
  });

  return s;
}

test('Sala única compartilhada bloqueia choque de horário entre Dra. Ana e Dra. Rayane e remove slots ocupados', () => {
  const s = buildSharedClinicState({sharedRoom: true});
  assert.equal(s.clinic.sharedRoom, true);
  assert.doesNotThrow(() => validateBackupState(s));

  // Dra. Ana ocupa 09:00–10:00 -> Dra. Rayane NÃO pode marcar às 09:00 nem às 09:30 na mesma sala
  const errRayane = availabilityError(s, {
    date: TODAY,
    time: '09:30',
    duration: 60,
    professionalId: 'prof-rayane-morais',
    patientId: 'pat-ray',
  });
  assert.equal(errRayane, 'Sala já reservada neste horário por Dra. Ana Maria Jacob.');

  assert.throws(
    () =>
      scheduleClinicAppointment(s, {
        patientId: 'pat-ray',
        professionalId: 'prof-rayane-morais',
        date: TODAY,
        time: '09:00',
        duration: 60,
        service: 'Tentativa Conflito Sala',
      }),
    /Sala já reservada neste horário por Dra\. Ana Maria Jacob\./,
  );

  // Dra. Rayane ocupa 11:00–12:00 -> Dra. Ana NÃO vê 11:00 livre nos slots disponíveis
  const anaSlots = getAvailableSlots(s, {
    date: TODAY,
    professionalId: 'amj-principal',
    duration: 60,
    step: 30,
  });
  assert.equal(anaSlots.includes('09:00'), false);
  assert.equal(anaSlots.includes('11:00'), false);
  assert.equal(anaSlots.includes('10:00'), true);

  // Se sharedRoom for desligado (múltiplas salas), ambas podem atender às 09:00
  saveClinicSettings(s, {name: s.clinic.name, weekly: s.clinic.weekly, sharedRoom: false});
  assert.equal(
    availabilityError(s, {
      date: TODAY,
      time: '09:00',
      duration: 60,
      professionalId: 'prof-rayane-morais',
      patientId: 'pat-ray',
    }),
    null,
  );
});

test('Virada automática de interface e isolamento total por login (Dra. Rayane vs. Dra. Ana vs. Admin Neri)', t => {
  t.after(() => clearAccount());
  const s = buildSharedClinicState({sharedRoom: true});

  // 1. Login da Dra. Rayane Morais
  configureAccount({userId: RAYANE_USER_ID, email: 'rayanekamila@gmail.com'});
  configureIdentity({
    accountId: RAYANE_USER_ID,
    accountName: 'Dra. Rayane Morais',
    professionalIds: ['prof-rayane-morais'],
  });

  assert.equal(lockedDoctorId(s, {connected: true}), 'prof-rayane-morais');
  const rayShell = resolveShellIdentity(s, {connected: true});
  assert.equal(rayShell.mode, 'rayane');
  assert.equal(rayShell.logoSrc, 'assets/logo-rayane.png');
  assert.equal(rayShell.clinicTitle, 'Dra. Rayane Morais');
  assert.match(rayShell.footer, /COREN\/MG 503\.414/);

  const rayFin = renderFinancePage(s, {period: 'month', today: TODAY, connected: true});
  assert.match(rayFin, /Financeiro exclusivo de <strong>Dra\. Rayane<\/strong>/);
  assert.match(rayFin, /Cobrança Privada Dra\. Rayane/);
  assert.doesNotMatch(rayFin, /Cobrança Privada Dra\. Ana/);
  assert.doesNotMatch(rayFin, /finance-team-bar/);
  assert.doesNotMatch(rayFin, /data-finance-team/);

  const rayHomeData = homeData(s, NOW, {professionalId: 'all', connected: true});
  assert.equal(rayHomeData.locked, true);
  assert.equal(rayHomeData.professionalId, 'prof-rayane-morais');
  assert.equal(rayHomeData.billedMonth, 260000);
  const rayHomeHtml = renderHome(s, NOW, {professionalId: 'all', connected: true});
  assert.doesNotMatch(rayHomeHtml, /data-home-scope-bar/);
  assert.doesNotMatch(rayHomeHtml, /data-home-team/);
  assert.doesNotMatch(rayHomeHtml, /Juliana Cliente Ana/);

  const rayPatients = renderPatientsPage(s, {today: TODAY, connected: true});
  assert.match(rayPatients, /Camila Cliente Rayane/);
  assert.doesNotMatch(rayPatients, /Juliana Cliente Ana/);
  assert.doesNotMatch(rayPatients, /Todas \(Sala unificada\)/);
  assert.match(rayPatients, /1 de 1 paciente\(s\)/);

  const rayQuotes = renderOperationsPage('orcamentos', s, {connected: true});
  assert.match(rayQuotes, /Plano Regenerativo Exclusivo Rayane/);
  assert.doesNotMatch(rayQuotes, /Plano Facial Exclusivo Ana/);

  const raySearch = searchWorkspace(s, 'Cliente', {connected: true});
  assert.deepEqual(raySearch.patients.map(p => p.id), ['pat-ray']);
  const rayQuoteSearch = searchWorkspace(s, 'Plano', {connected: true});
  assert.deepEqual(rayQuoteSearch.quotes.map(q => q.id), ['q-ray']);

  // Agenda da sala única: Dra. Rayane vê a própria paciente completa e vê o horário da Dra. Ana como "Sala reservada" sem expor nome/WhatsApp da paciente da Dra. Ana
  const rayAgenda = renderAgenda(s, {date: TODAY, view: 'day', connected: true});
  assert.match(rayAgenda, /Camila Cliente Rayane/);
  assert.match(rayAgenda, /Sala reservada · Dra\. Ana Maria Jacob/);
  assert.doesNotMatch(rayAgenda, /Juliana Cliente Ana/);
  assert.doesNotMatch(rayAgenda, /Toxina Exclusiva Ana/);

  // 2. Login da Dra. Ana Maria Jacob
  configureAccount({userId: ANA_USER_ID, email: 'anamariajacob95@gmail.com'});
  configureIdentity({
    accountId: ANA_USER_ID,
    accountName: 'Dra. Ana Maria Jacob',
    professionalIds: ['amj-principal'],
  });

  assert.equal(lockedDoctorId(s, {connected: true}), 'amj-principal');
  const anaShell = resolveShellIdentity(s, {connected: true});
  assert.equal(anaShell.mode, 'ana');
  assert.equal(anaShell.logoSrc, 'assets/logo.png');
  assert.equal(anaShell.clinicTitle, 'Dra. Ana Maria Jacob');

  const anaFin = renderFinancePage(s, {period: 'month', today: TODAY, connected: true});
  assert.match(anaFin, /Cobrança Privada Dra\. Ana/);
  assert.doesNotMatch(anaFin, /Cobrança Privada Dra\. Rayane/);
  assert.doesNotMatch(anaFin, /finance-team-bar/);

  const anaAgenda = renderAgenda(s, {date: TODAY, view: 'day', connected: true});
  assert.match(anaAgenda, /Juliana Cliente Ana/);
  assert.match(anaAgenda, /Sala reservada · Dra\. Rayane Morais/);
  assert.doesNotMatch(anaAgenda, /Camila Cliente Rayane/);

  // 3. Login do Neri (Administrador Geral) -> enxerga tudo das duas doutoras
  configureAccount({userId: SYSTEM_ADMIN_USER_ID, email: 'rodneyneridesouzajunior@gmail.com'});
  const adminActor = {role: 'owner', actorId: SYSTEM_ADMIN_USER_ID, actorName: 'Neri', isSystemAdmin: true};
  assert.equal(lockedDoctorId(s, {connected: true, actor: adminActor}), '');
  const adminShell = resolveShellIdentity(s, {connected: true, actor: adminActor});
  assert.equal(adminShell.mode, 'admin');
  assert.equal(adminShell.dualLogo, true);
  assert.equal(adminShell.isAdmin, true);
  assert.equal(adminShell.clinicTitle, 'Dra. Ana & Dra. Rayane');

  // Admin alternando para visualizar a interface da Dra. Rayane sem sair do próprio login!
  setAdminClinicPreview('prof-rayane-morais');
  assert.equal(activeClinicDoctorId(s, {connected: true, actor: adminActor}), 'prof-rayane-morais');
  const adminAsRayane = resolveShellIdentity(s, {connected: true, actor: adminActor});
  assert.equal(adminAsRayane.mode, 'rayane');
  assert.equal(adminAsRayane.isAdmin, true);
  assert.equal(adminAsRayane.logoSrc, 'assets/logo-rayane.png');
  assert.equal(adminAsRayane.clinicTitle, 'Dra. Rayane Morais');
  setAdminClinicPreview('');

  const adminFin = renderFinancePage(s, {period: 'month', today: TODAY, connected: true});
  assert.match(adminFin, /finance-team-bar/);
  assert.match(adminFin, /data-finance-team/);
  assert.match(adminFin, /Cobrança Privada Dra\. Ana/);
  assert.match(adminFin, /Cobrança Privada Dra\. Rayane/);
});

test('Usabilidade > 9,5: Entrada rápida de nota com múltiplos lotes, Estúdio Instagram 3-cliques e Rosto 3D com atalho 2D + prefetch', async () => {
  const s = buildSharedClinicState({sharedRoom: true});
  saveProduct(s, {
    operationId: 'op-prod-1',
    today: TODAY,
    now: '2026-10-15T10:10:00Z',
    data: {id: 'prod-tox', name: 'Nabota 100U', brand: 'Daewoong', unit: 'U', packageQuantity: 100, minStock: 100, unitCost: 750, usage: 'applied', active: true},
  });
  saveProduct(s, {
    operationId: 'op-prod-2',
    today: TODAY,
    now: '2026-10-15T10:11:00Z',
    data: {id: 'prod-ah', name: 'Restylane 1mL', brand: 'Galderma', unit: 'mL', packageQuantity: 1, minStock: 2, unitCost: 42000, usage: 'applied', active: true},
  });

  // Estoque: botão Entrada rápida (nota) + gravação atômica de múltiplos lotes
  const stockHtml = catalogPage(s, {section: 'stock', query: '', status: 'all', stockMode: 'lots'});
  assert.match(stockHtml, /data-op="lot-batch-new"/);
  const batchModal = lotBatchForm(s);
  assert.equal(batchModal.action, 'lot-batch-save');
  assert.match(batchModal.body, /data-lot-batch-row/);

  await handleOperationsAction(
    'lot-batch-save',
    {
      operationId: 'op-batch-nf-1',
      today: TODAY,
      now: '2026-10-15T11:00:00Z',
      lots: [
        {id: 'lot-nf-1', productId: 'prod-tox', code: 'NAB2601', expiry: '2027-08-30', quantity: '200', unitCost: 750, supplier: ' Galderma Dist ', reason: 'NF 9841'},
        {id: 'lot-nf-2', productId: 'prod-ah', code: 'RES2602', expiry: '2027-10-15', quantity: '4', unitCost: 42000, supplier: ' Galderma Dist ', reason: 'NF 9841'},
      ],
    },
    {mutate: async fn => fn(s)},
  );
  // Isolamento 100% do Catálogo, Produtos, Procedimentos e Lotes de Estoque entre Dra. Ana e Dra. Rayane!
  const rayCatalogProds = catalogPage(s, {section: 'products', query: '', status: 'all'}, {doctorId: 'prof-rayane-morais'});
  assert.doesNotMatch(rayCatalogProds, /Nabota 100U/);
  assert.doesNotMatch(rayCatalogProds, /Restylane 1mL/);

  const rayCatalogLots = catalogPage(s, {section: 'stock', query: '', status: 'all', stockMode: 'lots'}, {doctorId: 'prof-rayane-morais'});
  assert.doesNotMatch(rayCatalogLots, /NAB2601/);
  assert.doesNotMatch(rayCatalogLots, /RES2602/);

  const anaCatalogProds = catalogPage(s, {section: 'products', query: '', status: 'all'}, {doctorId: 'amj-principal'});
  assert.match(anaCatalogProds, /Nabota 100U/);
  assert.match(anaCatalogProds, /Restylane 1mL/);

  // Dra. Rayane cadastra seu próprio produto e seu próprio lote sem cruzar com o estoque da Dra. Ana
  await handleOperationsAction(
    'product-save',
    {
      operationId: 'op-prod-ray-1',
      today: TODAY,
      now: '2026-10-15T11:10:00Z',
      id: 'prod-ray-sculp',
      name: 'Sculptra Exclusivo Rayane',
      brand: 'Galderma',
      unit: 'un',
      packageQuantity: 1,
      minStock: 1,
      unitCost: 95000,
      usage: 'applied',
      active: true,
    },
    {activeDoctorId: 'prof-rayane-morais', mutate: async fn => fn(s)},
  );
  await handleOperationsAction(
    'lot-save',
    {
      operationId: 'op-lot-ray-1',
      today: TODAY,
      now: '2026-10-15T11:11:00Z',
      id: 'lot-ray-1',
      productId: 'prod-ray-sculp',
      code: 'RAYSCU01',
      expiry: '2027-12-01',
      quantity: '3',
      unitCost: 95000,
      supplier: 'Galderma',
      reason: 'Compra Dra. Rayane',
    },
    {activeDoctorId: 'prof-rayane-morais', mutate: async fn => fn(s)},
  );

  const rayScoped = projectDoctorWorkspace(s, 'prof-rayane-morais');
  assert.deepEqual(rayScoped.products.map(p => p.name), ['Sculptra Exclusivo Rayane']);
  assert.deepEqual(rayScoped.stockLots.map(l => l.code), ['RAYSCU01']);
  assert.equal(rayScoped.procedures.length, 0);

  const anaScoped = projectDoctorWorkspace(s, 'amj-principal');
  assert.equal(anaScoped.products.some(p => p.name === 'Sculptra Exclusivo Rayane'), false);
  assert.equal(anaScoped.stockLots.some(l => l.code === 'RAYSCU01'), false);
  assert.doesNotThrow(() => validateBackupState(s));

  // Estúdio Instagram: controles finos recolhidos em <details class="ig-fine-details"> + botão rápido para prévia
  const igHtml = renderInstagramStudio(s);
  assert.match(igHtml, /class="ig-fine-details"/);
  assert.match(igHtml, /data-ig-action="jump-preview"/);

  // Estudo Facial 3D: atalho instantâneo para Mapa 2D na foto + botão de pré-carregamento em segundo plano sem abrir iframe sozinho
  const facialHtml = renderFacialStudy(s, {patientId: 'pat-ana', visitId: 'vis-ana', storageMode: 'clinic-server'});
  assert.match(facialHtml, /data-facial-fast2d/);
  assert.match(facialHtml, /#paciente\/pat-ana\/vis-ana\/mapa/);
  assert.match(facialHtml, /data-facial="prefetch"/);
  assert.doesNotMatch(facialHtml, /<iframe/);
});

test('Site exclusivo e cartão digital da Dra. Rayane Morais vinculados ao login e agendamento', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');

  const raySite = fs.readFileSync(path.join(repoRoot, 'rayane', 'index.html'), 'utf8');
  assert.match(raySite, /Dra\. Rayane Morais — Harmonização Facial e Estética Regenerativa/);
  assert.match(raySite, /COREN\/MG 503\.414/);
  assert.match(raySite, /\/agendar\/\?prof=rayane/);
  assert.match(raySite, /\/tratamentos\/\?prof=rayane/);
  assert.match(raySite, /\/fichas\/\?prof=rayane/);
  assert.match(raySite, /5531995179545/);
  assert.match(raySite, /@rayanemoraisestetica/);
  assert.doesNotMatch(raySite, /CRF\/MG 40880/);

  const rayCard = fs.readFileSync(path.join(repoRoot, 'rayane', 'cartao', 'index.html'), 'utf8');
  assert.match(rayCard, /Cartão digital \| Dra\. Rayane Morais/);
  assert.match(rayCard, /https:\/\/anamariajacob\.com\.br\/agendar\/\?prof=rayane/);
  assert.match(rayCard, /https:\/\/wa\.me\/5531995179545/);
  assert.match(rayCard, /https:\/\/anamariajacob\.com\.br\/rayane\//);

  const bootstrap = fs.readFileSync(path.join(repoRoot, 'painel', 'piloto-simples', 'connected-bootstrap.mjs'), 'utf8');
  assert.match(bootstrap, /href="https:\/\/anamariajacob\.com\.br\/rayane\/">Site Dra\. Rayane<\/a>/);

  const anamneseCss = fs.readFileSync(path.join(repoRoot, 'assets', 'anamnese-rose.css'), 'utf8');
  assert.match(anamneseCss, /body\[data-public-brand="rayane"\] #marca\{[^}]*overflow:visible/);
  assert.match(anamneseCss, /body\[data-public-brand="rayane"\] #marca img\{[^}]*position:static;width:100%/);

  const publicBrandJs = fs.readFileSync(path.join(repoRoot, 'assets', 'public-brand.js'), 'utf8');
  assert.match(publicBrandJs, /overflow:visible/);
  assert.match(publicBrandJs, /object-fit:contain/);

  // Automação de tráfego pago nos dois cartões digitais (/cartao/ e /rayane/cartao/)
  const vm = await import('node:vm');
  const cartaoAdsJs = fs.readFileSync(path.join(repoRoot, 'assets', 'cartao-ads.js'), 'utf8');
  const sb = {window: {}, URL, URLSearchParams, Object, String, Boolean, encodeURIComponent};
  vm.runInNewContext(cartaoAdsJs, sb);
  const anaAd = sb.window.AMJCartaoAds.buildCardAutomation(
    'https://anamariajacob.com.br/cartao/?utm_source=instagram&utm_medium=patrocinado&utm_campaign=harmonizacao_betim&interesse=harmonizacao_facial',
    {isRayane: false},
  );
  assert.match(anaAd.whatsappHref, /^https:\/\/wa\.me\/5531995844803\?text=/);
  assert.match(decodeURIComponent(anaAd.whatsappHref), /anúncio no Instagram[\s\S]*Harmonização facial[\s\S]*Dra\. Ana Maria Jacob/);
  assert.match(anaAd.agendarHref, /utm_campaign=harmonizacao_betim/);
  assert.match(anaAd.agendarHref, /interesse=harmonizacao_facial/);

  const rayAd = sb.window.AMJCartaoAds.buildCardAutomation(
    'https://anamariajacob.com.br/rayane/cartao/?utm_source=instagram&utm_medium=cpc&utm_campaign=bioestimulador_rayane&interesse=skinbooster',
    {isRayane: true},
  );
  assert.match(rayAd.whatsappHref, /^https:\/\/wa\.me\/5531995179545\?text=/);
  assert.match(decodeURIComponent(rayAd.whatsappHref), /Skinbooster[\s\S]*Dra\. Rayane Morais/);
  assert.match(rayAd.agendarHref, /prof=rayane/);
  assert.match(rayAd.agendarHref, /utm_campaign=bioestimulador_rayane/);
});
