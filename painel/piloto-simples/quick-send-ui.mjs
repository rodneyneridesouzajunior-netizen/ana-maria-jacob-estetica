// Atalho da tela inicial: enviar anamnese ou termo pelo WhatsApp em poucos toques.
// Anamnese: link público do site, sem cadastro. Termo: exige paciente e consulta (cadastro rápido quando faltar).
import {escapeHTML as e} from './feature-ui.mjs';
import {savePatient, validCPF} from './patients-domain.mjs';
import {createVisit} from './visit-workflow.mjs';
import {prepareDocument} from './documents-domain.mjs';
import {openDocumentDelivery} from './documents-delivery-ui.mjs';
import {CLINIC_DOCUMENT_MODELS} from './document-library.mjs';
import {importClinicDocumentModels} from './documents-ui.mjs';
import {attendingProfessionals,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';
import {currentProfessional,activeClinicDoctorId} from './team-identity.mjs';

export const ANAMNESE_URL = 'https://anamariajacob.com.br/anamnese/';
export function anamneseUrlForProfessional(professionalId = '') {
  const id = String(professionalId || '').trim();
  if (id === 'prof-rayane-morais' || /rayane/i.test(id)) return ANAMNESE_URL + '?prof=rayane';
  return ANAMNESE_URL;
}
const NEW = '__nova__';
const digits = value => String(value || '').replace(/\D/g, '');
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
/** Data civil AAAA-MM-DD válida, de pessoa com 18 anos ou mais (o servidor exige maioridade para emitir o link). */
export function adultBirthDate(value) {
  const v = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) !== v) return false;
  const [y, m, d] = v.split('-').map(Number), t = today().split('-').map(Number);
  const age = t[0] - y - (t[1] < m || (t[1] === m && t[2] < d) ? 1 : 0);
  return age >= 18 && age < 120;
}

/** Link do WhatsApp com a anamnese pública. Sem dado de saúde no texto. */
export function anamneseWhatsapp(phone, name = '', {senderLabel, professionalId = ''} = {}) {
  const d = digits(phone);
  if (d.length < 10 || d.length > 13) throw Error('Informe o WhatsApp com DDD.');
  const number = d.length <= 11 ? '55' + d : d;
  const first = String(name).trim().split(/\s+/)[0] || '';
  const isRayane = professionalId === 'prof-rayane-morais' || /rayane/i.test(String(professionalId || ''));
  const sender = senderLabel || (isRayane ? 'do atendimento da Dra. Rayane Morais' : 'da clínica Ana Maria Jacob');
  const url = anamneseUrlForProfessional(professionalId);
  const text = 'Olá' + (first ? ', ' + first : '') + '! Aqui é ' + sender + '. Antes do seu atendimento, preencha a sua ficha de anamnese por este link:\n' + url + '\n\nLeva poucos minutos. Por favor, não envie informações de saúde por aqui no WhatsApp.';
  return 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
}

/** Consultas em que ainda é possível preparar documentos, mais recentes primeiro. */
export function openVisits(state, patientId) {
  return (state.visits || []).filter(v => v.patientId === patientId && v.status !== 'concluido' && v.status !== 'cancelado' && !v.lockedAt)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

/** Modelos de termo/autorização da clínica mais os da biblioteca ainda não adicionados (entram ao preparar o envio). */
export function sendableTemplates(state) {
  const own = (state.documentTemplates || []).filter(t => t.kind === 'termo' || t.kind === 'imagem');
  const ownIds = new Set(own.map(t => t.id));
  const library = CLINIC_DOCUMENT_MODELS.filter(t => (t.kind === 'termo' || t.kind === 'imagem') && !ownIds.has(t.id))
    .map(t => ({id: t.id, kind: t.kind, title: t.title, fromLibrary: true}));
  return [...own, ...library].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

export function openQuickSend({getState, persist, notify = () => {}, navigate = () => {}, openDelivery = openDocumentDelivery, openWindow = (url) => window.open(url, '_blank', 'noopener,noreferrer')}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'feature-dialog wide quick-send';
  dialog.setAttribute('aria-label', 'Enviar pelo WhatsApp');
  const state = getState();
  const templates = sendableTemplates(state);
  const patients = [...(state.patients || [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const procedures = (state.procedures || []).filter(p => p.active !== false);
  const professionals = attendingProfessionals(state);
  const defaultProfId = activeClinicDoctorId(state) || currentProfessional(state)?.id || professionals[0]?.id || DEFAULT_PROFESSIONAL_ID;
  dialog.innerHTML = `<div class="dialog-top"><h2>Enviar pelo WhatsApp</h2><button type="button" class="icon-button" data-qs="close" aria-label="Fechar janela">×</button></div>
<form data-qs-form novalidate>
 ${professionals.length > 1 ? `<label class="field">Profissional responsável (logomarca e assinatura)<select name="professionalId">${professionals.map(p => `<option value="${e(p.id)}" ${p.id === defaultProfId ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></label>` : `<input type="hidden" name="professionalId" value="${e(defaultProfId)}">`}
 <label class="field">O que enviar<select name="what" required><option value="anamnese">Ficha de anamnese (não precisa de cadastro)</option>${templates.map(t => `<option value="${e(t.id)}">${e(t.title)}${t.fromLibrary ? ' · da biblioteca' : ''}</option>`).join('')}</select></label>
 ${templates.some(t => t.fromLibrary) ? '<p class="small-label">Termos marcados “da biblioteca” são adicionados aos seus modelos ao preparar o envio. Para conferir ou editar o texto antes, use <a href="#documentos" data-qs="library">Documentos › Biblioteca de modelos</a>.</p>' : ''}
 <div data-qs-anamnese>
  <label class="field">Nome (opcional)<input name="aName" maxlength="140" autocomplete="off"></label>
  <label class="field">WhatsApp com DDD<input name="aPhone" inputmode="tel" maxlength="25" placeholder="(31) 99999-9999" autocomplete="off"></label>
 </div>
 <div data-qs-termo hidden>
  <label class="field">Paciente<select name="patientId"><option value="">Selecione</option><option value="${NEW}">+ Nova paciente (cadastro rápido)</option>${patients.map(p => `<option value="${e(p.id)}">${e(p.name)}${digits(p.phone).length >= 10 ? '' : ' · sem WhatsApp'}</option>`).join('')}</select></label>
  <div data-qs-new hidden>
   <label class="field">Nome completo<input name="pName" maxlength="140" autocomplete="off"></label>
   <label class="field">WhatsApp com DDD<input name="pPhone" inputmode="tel" maxlength="25" placeholder="(31) 99999-9999" autocomplete="off"></label>
  </div>
  <div data-qs-identity hidden>
   <p class="small-label" data-qs-identity-note>Para a paciente assinar o termo pelo link, o cadastro precisa de CPF válido e data de nascimento (maior de 18 anos).</p>
   <label class="field" data-qs-cpf>CPF da paciente<input name="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"></label>
   <label class="field" data-qs-birth>Data de nascimento<input name="birthDate" type="date" max="${today()}" autocomplete="off"></label>
   <label class="field" data-qs-phone-fix>WhatsApp com DDD<input name="fixPhone" inputmode="tel" maxlength="25" placeholder="(31) 99999-9999" autocomplete="off"></label>
  </div>
  <label class="field">Consulta<select name="visitId"></select></label>
  <label class="field" data-qs-proc hidden>Procedimento da nova consulta<select name="procedureId"><option value="">Selecione</option>${procedures.map(p => `<option value="${e(p.id)}">${e(p.name)}</option>`).join('')}</select></label>
 </div>
 <p data-qs-feedback role="status" aria-live="polite"></p>
 <div class="feature-actions"><button class="primary" type="submit" data-qs="go">Abrir WhatsApp</button><button class="secondary" type="button" data-qs="close">Cancelar</button></div>
 <p class="small-label">A mensagem não cita procedimento nem dados de saúde. Confira o número antes de enviar.</p>
</form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const $ = sel => dialog.querySelector(sel);
  const feedback = (text, error = false) => { const p = $('[data-qs-feedback]'); p.textContent = text; p.classList.toggle('error', error); };
  const close = () => { dialog.close(); dialog.remove(); };
  const refreshVisits = () => {
    const pid = form.elements.namedItem('patientId').value;
    const visits = pid && pid !== NEW ? openVisits(getState(), pid) : [];
    form.elements.namedItem('visitId').innerHTML = visits.map(v => `<option value="${e(v.id)}">${e(v.service || 'Consulta')} · ${e(String(v.date || '').split('-').reverse().join('/'))}</option>`).join('') + `<option value="${NEW}">+ Nova consulta hoje</option>`;
    form.elements.namedItem('visitId').value = visits[0]?.id || NEW;
    $('[data-qs-proc]').hidden = form.elements.namedItem('visitId').value !== NEW;
  };
  const sync = () => {
    const anamnese = form.elements.namedItem('what').value === 'anamnese';
    $('[data-qs-anamnese]').hidden = !anamnese;
    $('[data-qs-termo]').hidden = anamnese;
    $('[data-qs-new]').hidden = form.elements.namedItem('patientId').value !== NEW;
    $('[data-qs=go]').textContent = anamnese ? 'Abrir WhatsApp' : 'Preparar e gerar link';
    $('[data-qs-proc]').hidden = anamnese || form.elements.namedItem('visitId').value !== NEW;
    const pid = form.elements.namedItem('patientId').value, existing = (getState().patients || []).find(p => p.id === pid);
    const needCpf = !anamnese && (pid === NEW || (existing && !validCPF(existing.cpf || '') || existing && digits(existing.cpf).length !== 11));
    const needBirth = !anamnese && (pid === NEW || (!!existing && !adultBirthDate(existing.birthDate)));
    const needPhone = !anamnese && !!existing && digits(existing.phone).length < 10;
    $('[data-qs-identity]').hidden = !(needCpf || needBirth || needPhone);
    $('[data-qs-cpf]').hidden = !needCpf;
    $('[data-qs-birth]').hidden = !needBirth;
    $('[data-qs-phone-fix]').hidden = !needPhone;
    const proc = form.elements.namedItem('procedureId');
    if (!anamnese && !proc.value) { const match = (getState().procedures || []).find(p => p.active !== false && p.consentTemplateId === form.elements.namedItem('what').value); if (match) proc.value = match.id; }
  };
  form.elements.namedItem('what').addEventListener('change', sync);
  form.elements.namedItem('patientId').addEventListener('change', () => { refreshVisits(); sync(); });
  form.elements.namedItem('visitId').addEventListener('change', sync);
  dialog.addEventListener('click', ev => {
    const action = ev.target.closest('[data-qs]')?.dataset.qs;
    if (action === 'close') close();
    if (action === 'library') { close(); navigate('documentos'); }
  });
  dialog.addEventListener('cancel', ev => { ev.preventDefault(); close(); });
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const button = $('[data-qs=go]');
    try {
      if (form.elements.namedItem('what').value === 'anamnese') {
        const selectedProfId = form.elements.namedItem('professionalId')?.value || currentProfessional(getState())?.id || DEFAULT_PROFESSIONAL_ID;
        const selectedProf = attendingProfessionals(getState()).find(p => p.id === selectedProfId) || currentProfessional(getState());
        const senderLabel = selectedProf && selectedProf.id !== DEFAULT_PROFESSIONAL_ID
          ? 'do atendimento da ' + selectedProf.name
          : (selectedProf && /^dr\.?a?\b/i.test(selectedProf.name || '') ? 'do atendimento da ' + selectedProf.name : undefined);
        openWindow(anamneseWhatsapp(form.elements.namedItem('aPhone').value, form.elements.namedItem('aName').value, {senderLabel, professionalId: selectedProfId}));
        notify('WhatsApp aberto com o link da anamnese. Confira e toque em enviar.');
        close();
        return;
      }
      button.disabled = true;
      feedback('Preparando…');
      // Valida tudo antes de gravar; cadastro, consulta e documento entram num único salvamento.
      const templateId = form.elements.namedItem('what').value;
      const newPatient = form.elements.namedItem('patientId').value === NEW, newVisit = !form.elements.namedItem('visitId').value || form.elements.namedItem('visitId').value === NEW;
      if (!form.elements.namedItem('patientId').value) throw Error('Selecione a paciente ou faça o cadastro rápido.');
      const name = form.elements.namedItem('pName').value.trim(), phone = form.elements.namedItem('pPhone').value.trim();
      if (newPatient && name.length < 2) throw Error('Informe o nome completo da paciente.');
      if (newPatient && digits(phone).length < 10) throw Error('Informe o WhatsApp com DDD.');
      if (newVisit && !form.elements.namedItem('procedureId').value) throw Error('Escolha o procedimento da nova consulta.');
      const existing = newPatient ? null : (getState().patients || []).find(p => p.id === form.elements.namedItem('patientId').value);
      const cpfField = form.elements.namedItem('cpf').value.trim(), fixPhone = form.elements.namedItem('fixPhone').value.trim();
      const needCpf = newPatient || !existing || digits(existing.cpf).length !== 11 || !validCPF(existing.cpf);
      if (needCpf && (digits(cpfField).length !== 11 || !validCPF(cpfField))) throw Error('Informe um CPF válido da paciente. Ele é exigido para a assinatura do termo.');
      const birthField = String(form.elements.namedItem('birthDate').value || '').trim();
      const needBirth = newPatient || !existing || !adultBirthDate(existing.birthDate);
      if (needBirth && !adultBirthDate(birthField)) throw Error('Informe a data de nascimento da paciente (maior de 18 anos). O link de assinatura exige essa informação.');
      const needPhone = !!existing && digits(existing.phone).length < 10;
      if (needPhone && digits(fixPhone).length < 10) throw Error('Informe o WhatsApp da paciente com DDD.');
      const patientPatch = existing && (needCpf || needBirth || needPhone) ? {...existing, ...(needCpf ? {cpf: cpfField} : {}), ...(needBirth ? {birthDate: birthField} : {}), ...(needPhone ? {phone: fixPhone} : {})} : null;
      const patientId = newPatient ? crypto.randomUUID() : form.elements.namedItem('patientId').value;
      const visitId = newVisit ? crypto.randomUUID() : form.elements.namedItem('visitId').value;
      let record = newVisit ? null : (getState().documentResponses || []).find(d => d.visitId === visitId && d.templateId === templateId && d.status !== 'cancelado');
      if (record && patientPatch) await persist(s => { savePatient(s, patientPatch, {expectedVersion: existing.version ?? 1, operationId: crypto.randomUUID(), today: today()}); });
      if (!record) {
        const id = crypto.randomUUID();
        const chosenProfId = form.elements.namedItem('professionalId')?.value || '';
        await persist(s => {
          const profId = chosenProfId || currentProfessional(s)?.id || existing?.professionalId || attendingProfessionals(s)[0]?.id || DEFAULT_PROFESSIONAL_ID;
          if (newPatient) savePatient(s, {id: patientId, name, phone, cpf: cpfField, birthDate: birthField, ...(profId ? {professionalId: profId} : {})}, {expectedVersion: 0, operationId: crypto.randomUUID(), today: today()});
          if (patientPatch) savePatient(s, patientPatch, {expectedVersion: existing.version ?? 1, operationId: crypto.randomUUID(), today: today()});
          if (newVisit) createVisit(s, {id: visitId, patientId, procedureId: form.elements.namedItem('procedureId').value, professionalId: profId, date: today(), notes: 'Aberta pelo atalho de envio da tela inicial.'});
          if (!(s.documentTemplates || []).some(t => t.id === templateId)) importClinicDocumentModels(s, [templateId]);
          prepareDocument(s, {id, templateId, patientId, visitId});
        });
        record = getState().documentResponses.find(d => d.id === id);
      }
      if (!record) throw Error('O documento não foi confirmado. Abra a consulta e confira.');
      close();
      openDelivery(record, {getState, notify});
    } catch (error) {
      feedback(error.message || 'Não foi possível preparar o envio.', true);
      button.disabled = false;
    }
  });
  sync();
  refreshVisits();
  sync();
  dialog.showModal();
  return dialog;
}
