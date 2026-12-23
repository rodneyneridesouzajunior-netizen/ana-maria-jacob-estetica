import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {seed} from '../domain.mjs';
import {defaultClinic, saveProfessional, professionalBrand, WEEKDAYS} from '../clinic-domain.mjs';
import {CLINIC_DOCUMENT_MODELS} from '../document-library.mjs';
import {blankDocumentBody, adaptModelForBrand} from '../document-print.mjs';
import {documentBody} from '../documents-editor.mjs';
import {ensureDocuments, saveTemplate, prepareDocument} from '../documents-domain.mjs';
import {printableHTML} from '../feature-ui.mjs';
import {renderAgenda} from '../agenda.mjs';
import {renderHome} from '../home.mjs';
import {renderPatientsPage} from '../patients-ui.mjs';
import {renderPatientRecordOverview} from '../patient-record-ui.mjs';
import {getSmartClinicRadar} from '../smart-alerts.mjs';
import {
  resolveWhatsappSender,
  whatsappGeneralContact,
  whatsappAppointmentReminder,
  whatsappPostCareCheckIn,
  whatsappReturnReview,
  whatsappProcedureRenewal,
  whatsappQuoteFollowUp,
  whatsappBillingReminder,
} from '../whatsapp-link.mjs';
import {anamneseWhatsapp, anamneseUrlForProfessional} from '../quick-send-ui.mjs';
import {
  renderInstagramStudio,
  resolveStudioBrand,
  studioBrandChoices,
  captionFor,
  nextAvailableDaysText,
  CLEAN_STUDIO_BRAND_ID,
  RAYANE_PROFESSIONAL_ID,
} from '../instagram-studio-ui.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '../../..');

function buildDualDoctorState() {
  const s = seed();
  s.clinic = defaultClinic();
  s.clinic.hoursConfirmed = true;
  s.clinic.weekly = WEEKDAYS.map((_, day) => (
    day >= 1 && day <= 5
      ? {day, enabled: true, start: '08:00', end: '21:00', breaks: []}
      : {day, enabled: false, start: '08:00', end: '13:00', breaks: []}
  ));
  saveProfessional(s, {
    id: 'amj-principal',
    name: 'Dra. Ana Maria Jacob',
    legalName: 'Ana Maria Costa Jacob',
    specialty: 'Farmacêutica Esteta',
    role: 'profissional',
    brandName: 'Dra. Ana Maria Jacob · Estética Avançada',
    councilCredential: 'Farmacêutica · CRF/MG 40880',
    whatsapp: '5531995844803',
    instagram: '@anamariajacob',
    weekly: WEEKDAYS.map((_, day) => (
      day >= 1 && day <= 5
        ? {day, enabled: true, start: '08:00', end: '18:00', breaks: [{start: '12:00', end: '13:00'}]}
        : {day, enabled: false, start: '08:00', end: '13:00', breaks: []}
    )),
    active: true,
  });
  s.clinic.professionals.push({id: RAYANE_PROFESSIONAL_ID, name: 'Dra. Rayane Morais', role: 'profissional', active: true, canAttend: true});
  saveProfessional(s, {
    id: RAYANE_PROFESSIONAL_ID,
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
    weekly: WEEKDAYS.map((_, day) => (
      day >= 1 && day <= 5
        ? {day, enabled: true, start: '08:00', end: '21:00', breaks: [{start: '13:00', end: '17:00'}]}
        : {day, enabled: false, start: '08:00', end: '13:00', breaks: []}
    )),
    active: true,
  });
  return s;
}

test('Setor 7 (Estúdio Instagram 10/10): suporta Dra. Ana, Dra. Rayane e Sem Logomarca com legendas, paletas e agendas próprias', () => {
  const s = buildDualDoctorState();
  const choices = studioBrandChoices(s);
  assert.deepEqual(choices.map(c => c.id), ['amj-principal', RAYANE_PROFESSIONAL_ID, CLEAN_STUDIO_BRAND_ID]);
  assert.equal(choices[0].label, 'Dra. Ana');
  assert.equal(choices[1].label, 'Dra. Rayane');
  assert.equal(choices[2].label, 'Sem logomarca');

  const ana = resolveStudioBrand(s, 'amj-principal');
  assert.equal(ana.isClean, false);
  assert.equal(ana.handle, '@anamariajacob');
  assert.match(ana.fullSignature, /Dra\. Ana Maria Jacob/);

  const ray = resolveStudioBrand(s, RAYANE_PROFESSIONAL_ID);
  assert.equal(ray.isClean, false);
  assert.equal(ray.isRayane, true);
  assert.equal(ray.handle, '@rayanemoraisestetica');
  assert.equal(ray.defaultTheme, 'terracota');
  assert.match(ray.fullSignature, /Dra\. Rayane Morais/);

  const clean = resolveStudioBrand(s, CLEAN_STUDIO_BRAND_ID);
  assert.equal(clean.isClean, true);
  assert.equal(clean.handle, '');
  assert.equal(clean.fullSignature, '');

  const capRayane = captionFor({brandId: RAYANE_PROFESSIONAL_ID, mode: 'before_after', title: 'Harmonização'}, s);
  assert.match(capRayane, /@rayanemoraisestetica/);
  assert.match(capRayane, /Dra\. Rayane Morais/);
  assert.doesNotMatch(capRayane, /@anamariajacob/);

  const capClean = captionFor({brandId: CLEAN_STUDIO_BRAND_ID, mode: 'before_after', title: 'Resultado'}, s);
  assert.doesNotMatch(capClean, /@anamariajacob|@rayanemoraisestetica/);

  const rayaneSlots = nextAvailableDaysText(s, RAYANE_PROFESSIONAL_ID);
  assert.match(rayaneSlots, /20:00|19:00|18:00/, 'agenda do Estúdio puxa o expediente noturno da Dra. Rayane');

  const html = renderInstagramStudio(s, {brandId: RAYANE_PROFESSIONAL_ID});
  assert.match(html, /data-ig-brand="amj-principal"/);
  assert.match(html, /data-ig-brand="prof-rayane-morais"/);
  assert.match(html, /data-ig-brand="clean"/);
  assert.match(html, /Terracota &amp; Champanhe/);
});

test('Setor 5 (WhatsApp Assistido 10/10): todos os atalhos e telas (Home, Agenda, Pacientes, Prontuário e Radar) identificam Dra. Ana ou Dra. Rayane', () => {
  assert.equal(resolveWhatsappSender(), 'da clínica Ana Maria Jacob');
  assert.equal(resolveWhatsappSender({professionalName: 'Dra. Ana Maria Jacob'}), 'do atendimento da Dra. Ana Maria Jacob');
  assert.equal(resolveWhatsappSender({professionalId: RAYANE_PROFESSIONAL_ID, professionalName: 'Dra. Rayane Morais'}), 'do atendimento da Dra. Rayane Morais');

  const rayOpts = {professionalId: RAYANE_PROFESSIONAL_ID, professionalName: 'Dra. Rayane Morais'};
  for (const url of [
    whatsappGeneralContact('31999998888', 'Camila Alves', rayOpts),
    whatsappAppointmentReminder('31999998888', 'Camila Alves', {date: '2026-12-24', time: '18:30', ...rayOpts}),
    whatsappPostCareCheckIn('31999998888', 'Camila Alves', rayOpts),
    whatsappReturnReview('31999998888', 'Camila Alves', rayOpts),
    whatsappProcedureRenewal('31999998888', 'Camila Alves', rayOpts),
    whatsappQuoteFollowUp('31999998888', 'Camila Alves', rayOpts),
    whatsappBillingReminder('31999998888', 'Camila Alves', {dueDate: '2026-12-28', ...rayOpts}),
  ]) {
    const text = decodeURIComponent(new URL(url).searchParams.get('text'));
    assert.match(text, /Dra\. Rayane Morais/);
    assert.doesNotMatch(text, /Ana Maria Jacob/);
  }

  const s = buildDualDoctorState();
  const today = '2026-12-23';
  s.patients.push({id: 'p-ray', name: 'Juliana Morais', phone: '31997776655', professionalId: RAYANE_PROFESSIONAL_ID});
  s.appointments.push({id: 'ap-ray', patientId: 'p-ray', professionalId: RAYANE_PROFESSIONAL_ID, date: today, time: '18:00', duration: 60, service: 'Bioestimulador', status: 'confirmado'});
  s.visits.push({id: 'v-ray', patientId: 'p-ray', professionalId: RAYANE_PROFESSIONAL_ID, date: '2026-12-22', service: 'Bioestimulador', status: 'concluido'});

  const extractWaTexts = html => [...html.matchAll(/https:\/\/wa\.me\/[^"'\s<]+/g)].map(m => decodeURIComponent(m[0].replace(/&amp;/g, '&'))).join('\n');

  const agendaWa = extractWaTexts(renderAgenda(s, {date: today, view: 'day'}));
  assert.match(agendaWa, /do atendimento da Dra\. Rayane Morais/);

  const homeWa = extractWaTexts(renderHome(s, new Date('2026-12-23T10:00:00')));
  assert.match(homeWa, /do atendimento da Dra\. Rayane Morais/);

  const patientsWa = extractWaTexts(renderPatientsPage(s, {today}));
  assert.match(patientsWa, /do atendimento da Dra\. Rayane Morais/);

  const recordWa = extractWaTexts(renderPatientRecordOverview(s, {patientId: 'p-ray'}));
  assert.match(recordWa, /do atendimento da Dra\. Rayane Morais/);

  const radar = getSmartClinicRadar(s, new Date('2026-12-23T10:00:00'));
  const allRadarItems = [...(radar.categories?.care?.items || []), ...(radar.care || []), ...(radar.all || [])];
  const rayAlert = allRadarItems.find(a => a.patientId === 'p-ray');
  assert.ok(rayAlert, 'alerta pós-procedimento 24h gerado para paciente da Dra. Rayane');
  assert.match(decodeURIComponent(rayAlert.whatsappUrl), /do atendimento da Dra\. Rayane Morais/);
});

test('Setor 2 e 4 (Cláusula LGPD e Impressos 10/10): substitui nome, conselho e telefone em rascunhos, modelos em branco e impressos', () => {
  const s = buildDualDoctorState();
  ensureDocuments(s);
  const imModel = CLINIC_DOCUMENT_MODELS.find(m => m.id === 'amj-termo-intramuscular-20261116');
  const rayBrand = professionalBrand(s, RAYANE_PROFESSIONAL_ID);

  const adapted = adaptModelForBrand(imModel, rayBrand);
  const dadosBlock = adapted.blocks.find(b => b.id === 'dados');
  assert.match(dadosBlock.body, /Rayane Kamila Morais/);
  assert.match(dadosBlock.body, /COREN\/MG 503\.414/);
  assert.match(dadosBlock.body, /\(31\) 99517-9545/);
  assert.doesNotMatch(dadosBlock.body, /Ana Maria Costa Jacob|CRF\/MG 40880|\(31\) 99584-4803/);

  const blankRay = blankDocumentBody(imModel, {brand: rayBrand});
  assert.match(blankRay, /Rayane Kamila Morais/);
  assert.doesNotMatch(blankRay, /Ana Maria Costa Jacob/);

  saveTemplate(s, structuredClone(imModel));
  const visit = s.visits[0];
  visit.professionalId = RAYANE_PROFESSIONAL_ID;
  const doc = prepareDocument(s, {id: 'doc-rayane-lgpd', templateId: imModel.id, patientId: visit.patientId, visitId: visit.id});
  const bodyHtml = documentBody(doc, s, rayBrand);
  assert.match(bodyHtml, /Rayane Kamila Morais/);
  assert.doesNotMatch(bodyHtml, /Ana Maria Costa Jacob/);

  const printRay = printableHTML('Relatório Dra. Rayane', '<p>Ok</p>', {brand: rayBrand});
  assert.match(printRay, /logo-rayane\.png/);
  assert.match(printRay, /COREN\/MG 503\.414/);
});

test('Setor 3 e 6 (Anamnese Pública, Fichas, Agendar e Edge PDF 10/10): chaveia ?prof=rayane, WhatsApp e cabeçalho PDF', async () => {
  assert.equal(anamneseUrlForProfessional('amj-principal'), 'https://anamariajacob.com.br/anamnese/');
  assert.equal(anamneseUrlForProfessional(RAYANE_PROFESSIONAL_ID), 'https://anamariajacob.com.br/anamnese/?prof=rayane');

  const waRay = new URL(anamneseWhatsapp('31988887777', 'Juliana', {professionalId: RAYANE_PROFESSIONAL_ID}));
  assert.match(waRay.searchParams.get('text'), /Dra\. Rayane Morais/);
  assert.match(waRay.searchParams.get('text'), /anamnese\/\?prof=rayane/);

  // Valida agendar.js com ?prof=rayane e padrão Dra. Ana
  const agendarJs = readFileSync(resolve(REPO_ROOT, 'agendar/agendar.js'), 'utf8');
  const agendarSandbox = {
    window: {crypto: crypto.webcrypto},
    document: {querySelector: () => null, URL: 'https://anamariajacob.com.br/agendar/?prof=rayane'},
    URL, Uint8Array, Math, Date, Object, String, JSON, encodeURIComponent, console,
  };
  vm.runInNewContext(agendarJs, agendarSandbox, {filename: 'agendar.js'});
  const rt = agendarSandbox.window.AMJAgendamentoSite.__test;
  const campRay = rt.parseCampaignParams('https://anamariajacob.com.br/agendar/?prof=rayane&utm_source=instagram');
  assert.equal(campRay.prof, 'rayane');
  const fakeData = {get: (k) => ({nome: 'Marina', telefone: '31988887777', primeira_visita: 'primeira_avaliacao', interesse: 'harmonizacao_facial', data_preferida: '2026-12-28', periodo: 'noite', objetivo: ''}[k] || '')};
  const waAgendarRay = rt.buildWhatsAppUrl(fakeData, 'PROT-1', campRay);
  assert.match(waAgendarRay, /^https:\/\/wa\.me\/5531995179545\?text=/);
  assert.match(decodeURIComponent(waAgendarRay), /Dra\. Rayane Morais/);

  const waAgendarAna = rt.buildWhatsAppUrl(fakeData, 'PROT-2');
  assert.match(waAgendarAna, /^https:\/\/wa\.me\/5531995844803\?text=/);
  assert.match(decodeURIComponent(waAgendarAna), /Dra\. Ana Maria Jacob/);

  // Valida public-brand.js interceptando /anamnese/?prof=rayane e anamnese-submit/index.ts multi-marca
  const publicBrandJs = readFileSync(resolve(REPO_ROOT, 'assets/public-brand.js'), 'utf8');
  const imgStub = {src: '', alt: '', style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }};
  const lgpdNote = {textContent: 'Lei nº 13.709/2018 Ana Maria Costa Jacob, CRF/MG 40880 (31) 99584-4803', innerHTML: ''};
  const footerStub = {textContent: ''};
  const peleStub = {textContent: ''};
  let interceptedBody = null;
  const brandSandbox = {
    CONFIG: {WHATSAPP: '5531995844803', LOGO_URL: '../assets/marca-amj-transparente-1672.png'},
    URL, URLSearchParams, Object, String, JSON, encodeURIComponent,
    window: {
      fetch: async (_url, init) => { interceptedBody = JSON.parse(init.body); return {ok: true}; },
    },
    document: {
      URL: 'https://anamariajacob.com.br/anamnese/?prof=rayane',
      readyState: 'complete',
      title: '',
      documentElement: {style: {props: {}, setProperty(k, v) { this.props[k] = v; }}},
      getElementById(id) {
        if (id === 'marca') return {querySelector: () => imgStub};
        if (id === 'tela-fim') return {};
        return null;
      },
      querySelector(sel) {
        if (sel === '.passo[data-nome="Pele"] .legenda') return peleStub;
        if (sel === 'footer') return footerStub;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '.passo[data-nome="Assinatura"] .nota') return [lgpdNote];
        return [];
      },
    },
  };
  vm.runInNewContext(publicBrandJs, brandSandbox, {filename: 'public-brand.js'});
  assert.equal(brandSandbox.document.title, 'Ficha de Anamnese — Dra. Rayane Morais');
  assert.equal(brandSandbox.CONFIG.WHATSAPP, '5531995179545');
  assert.match(imgStub.src, /marca-rayane-morais-transparente-v1\.png/);
  assert.match(peleStub.textContent, /Dra\. Rayane/);
  assert.match(lgpdNote.innerHTML, /Rayane Kamila Morais, COREN\/MG 503\.414/);
  assert.match(lgpdNote.innerHTML, /\(31\) 99517-9545/);
  assert.match(footerStub.textContent, /COREN\/MG 503\.414/);

  await brandSandbox.window.fetch('https://rjxtxoqprnumouqakxbc.supabase.co/functions/v1/anamnese-submit', {
    method: 'POST',
    body: JSON.stringify({idempotency_key: 'abc', dados: {}}),
  });
  assert.equal(interceptedBody.profissional, 'prof-rayane-morais');

  const anamneseSubmitTs = readFileSync(resolve(REPO_ROOT, 'supabase/functions/anamnese-submit/index.ts'), 'utf8');
  assert.match(anamneseSubmitTs, /Rayane Kamila Morais - COREN\/MG 503\.414/);
  assert.match(anamneseSubmitTs, /Dra\. Ana Maria Jacob/);
  assert.match(anamneseSubmitTs, /resolveAnamneseBrand\(payload\.profissional\)/);

  // Confirma que todas as páginas públicas possuem o script multi-marca vinculado
  for (const page of ['anamnese/index.html', 'fichas/index.html', 'impressao/index.html', 'agendar/index.html']) {
    const html = readFileSync(resolve(REPO_ROOT, page), 'utf8');
    assert.match(html, /public-brand\.js/, `${page} deve carregar public-brand.js`);
  }
});
