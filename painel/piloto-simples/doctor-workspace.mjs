// Projeção isolada por doutora: cada profissional enxerga uma interface 100% própria
// (pacientes, prontuários, catálogo de procedimentos, produtos, lotes de estoque,
// orçamentos, financeiro, termos respondidos, comparações e lixeira).
// A única ponte física entre as duas é a Agenda da Sala Única Compartilhada.
import {DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';
import {scopedFinance, billProfessionalId, expenseOwnerId, financeTeamIndex} from './finance-team.mjs';

export function inferPatientOwnerMap(state) {
  const owners = new Map();
  const apptsByPatient = new Map();
  const visitsByPatient = new Map();
  for (const a of state?.appointments || []) {
    const list = apptsByPatient.get(a.patientId);
    if (list) list.push(a);
    else apptsByPatient.set(a.patientId, [a]);
  }
  for (const v of state?.visits || []) {
    const list = visitsByPatient.get(v.patientId);
    if (list) list.push(v);
    else visitsByPatient.set(v.patientId, [v]);
  }
  for (const p of state?.patients || []) {
    if (p.professionalId) {
      owners.set(p.id, p.professionalId);
      continue;
    }
    const visits = (visitsByPatient.get(p.id) || []).slice().sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
    const vProf = visits.find(v => v.professionalId)?.professionalId;
    if (vProf) {
      owners.set(p.id, vProf);
      continue;
    }
    const appts = (apptsByPatient.get(p.id) || []).slice().sort((x, y) => String(y.date || '').localeCompare(String(x.date || '')));
    const aProf = appts.find(a => a.professionalId)?.professionalId;
    owners.set(p.id, aProf || DEFAULT_PROFESSIONAL_ID);
  }
  return owners;
}

export function projectDoctorWorkspace(state, doctorId, {keepSharedRoomAppointments = false} = {}) {
  if (!state || !doctorId || doctorId === 'all') return state;

  const patientOwner = inferPatientOwnerMap(state);
  const apptOwner = new Map((state.appointments || []).map(a => [a.id, a.professionalId || patientOwner.get(a.patientId) || DEFAULT_PROFESSIONAL_ID]));
  const productOwner = new Map((state.products || []).map(p => [p.id, p.professionalId || DEFAULT_PROFESSIONAL_ID]));
  const procedureOwner = new Map((state.procedures || []).map(p => [p.id, p.professionalId || DEFAULT_PROFESSIONAL_ID]));
  const lotOwner = new Map((state.stockLots || []).map(l => [l.id, l.professionalId || productOwner.get(l.productId) || DEFAULT_PROFESSIONAL_ID]));

  const patients = (state.patients || []).filter(p => (patientOwner.get(p.id) || DEFAULT_PROFESSIONAL_ID) === doctorId);
  const patientIds = new Set(patients.map(p => p.id));

  const products = (state.products || []).filter(p => (productOwner.get(p.id) || DEFAULT_PROFESSIONAL_ID) === doctorId);
  const procedures = (state.procedures || []).filter(p => (procedureOwner.get(p.id) || DEFAULT_PROFESSIONAL_ID) === doctorId);
  const stockLots = (state.stockLots || []).filter(l => (lotOwner.get(l.id) || DEFAULT_PROFESSIONAL_ID) === doctorId);
  const lotIds = new Set(stockLots.map(l => l.id));
  const stockMovements = (state.stockMovements || []).filter(m => lotIds.has(m.lotId));

  const visits = (state.visits || []).filter(v => {
    const owner = v.professionalId || (v.appointmentId ? apptOwner.get(v.appointmentId) : '') || patientOwner.get(v.patientId) || DEFAULT_PROFESSIONAL_ID;
    return owner === doctorId;
  });
  const visitIds = new Set(visits.map(v => v.id));

  const appointments = keepSharedRoomAppointments
    ? (state.appointments || [])
    : (state.appointments || []).filter(a => (apptOwner.get(a.id) || DEFAULT_PROFESSIONAL_ID) === doctorId);

  const fin = scopedFinance(state, doctorId);
  const billIds = new Set((fin.bills || []).map(b => b.id));
  const paymentIds = new Set((fin.payments || []).map(p => p.id));
  const expenseIds = new Set((fin.expenses || []).map(e => e.id));
  const idx = financeTeamIndex(state);

  const quotes = (state.quotes || []).filter(q => {
    const linkedBill = q.billId ? idx.bills.get(q.billId) : null;
    const owner = q.professionalId || (linkedBill ? billProfessionalId(state, linkedBill, idx) : '') || patientOwner.get(q.patientId) || DEFAULT_PROFESSIONAL_ID;
    return owner === doctorId;
  });
  const quoteIds = new Set(quotes.map(q => q.id));

  const quoteSessionUses = (state.quoteSessionUses || []).filter(u => quoteIds.has(u.quoteId) || visitIds.has(u.visitId));
  const quoteProductDeliveries = (state.quoteProductDeliveries || []).filter(d => quoteIds.has(d.quoteId));
  const quoteProductDeliveryReversals = (state.quoteProductDeliveryReversals || []).filter(r => quoteIds.has(r.quoteId));

  const expectedReturns = (state.expectedReturns || []).filter(r => visitIds.has(r.sourceVisitId || r.visitId) || patientIds.has(r.patientId));
  const documentResponses = (state.documentResponses || []).filter(d => visitIds.has(d.visitId) || patientIds.has(d.patientId));
  const responseIds = new Set(documentResponses.map(d => d.id));
  const documentHistory = (state.documentHistory || []).filter(h => responseIds.has(h.responseId || h.documentId));
  const comparisons = (state.comparisons || []).filter(c => patientIds.has(c.patientId));
  const facialStudies = (state.facialStudies || []).filter(f => visitIds.has(f.visitId) || patientIds.has(f.patientId));
  const patientHistory = (state.patientHistory || []).filter(h => patientIds.has(h.patientId));
  const financeHistory = (state.financeHistory || []).filter(h => billIds.has(h.entityId) || paymentIds.has(h.entityId) || expenseIds.has(h.entityId) || expenseIds.has(h.expenseId));

  const targetBelongsToDoctor = target => {
    if (!target || typeof target !== 'object') return false;
    const {type, id} = target;
    if (type === 'patients') return (patientOwner.get(id) || DEFAULT_PROFESSIONAL_ID) === doctorId;
    if (type === 'products') return (productOwner.get(id) || DEFAULT_PROFESSIONAL_ID) === doctorId;
    if (type === 'procedures') return (procedureOwner.get(id) || DEFAULT_PROFESSIONAL_ID) === doctorId;
    if (type === 'stockLots') return (lotOwner.get(id) || DEFAULT_PROFESSIONAL_ID) === doctorId;
    if (type === 'appointments') return (apptOwner.get(id) || DEFAULT_PROFESSIONAL_ID) === doctorId;
    if (type === 'visits' || type === 'points' || type === 'photos') {
      const vId = type === 'visits' ? id : target.parentId;
      const v = (state.visits || []).find(x => x.id === vId);
      const owner = v ? (v.professionalId || apptOwner.get(v.appointmentId) || patientOwner.get(v.patientId) || DEFAULT_PROFESSIONAL_ID) : DEFAULT_PROFESSIONAL_ID;
      return owner === doctorId;
    }
    if (type === 'quotes') {
      const q = (state.quotes || []).find(x => x.id === id);
      const owner = q ? (q.professionalId || patientOwner.get(q.patientId) || DEFAULT_PROFESSIONAL_ID) : DEFAULT_PROFESSIONAL_ID;
      return owner === doctorId;
    }
    if (type === 'bills') {
      const b = idx.bills.get(id);
      return b ? billProfessionalId(state, b, idx) === doctorId : false;
    }
    if (type === 'payments') {
      const p = idx.payments.get(id), b = p ? idx.bills.get(p.billId) : null;
      return b ? billProfessionalId(state, b, idx) === doctorId : false;
    }
    if (type === 'expenses') {
      const e = idx.expenses.get(id);
      return e ? expenseOwnerId(e) === doctorId : false;
    }
    if (type === 'expensePayments') {
      const ep = idx.expensePayments.get(id), e = ep ? idx.expenses.get(ep.expenseId) : null;
      return e ? expenseOwnerId(e) === doctorId : false;
    }
    if (type === 'blocks') {
      const blk = (state.clinic?.blocks || []).find(x => x.id === id);
      return blk ? (blk.professionalId || DEFAULT_PROFESSIONAL_ID) === doctorId : false;
    }
    return doctorId === DEFAULT_PROFESSIONAL_ID;
  };

  const recycleBin = Array.isArray(state.recycleBin)
    ? state.recycleBin.filter(entry => Array.isArray(entry?.targets) && entry.targets.length > 0 && entry.targets.every(targetBelongsToDoctor))
    : state.recycleBin;

  const clinic = state.clinic
    ? {
        ...state.clinic,
        blocks: (state.clinic.blocks || []).filter(b => !b.professionalId || b.professionalId === doctorId),
      }
    : state.clinic;

  return {
    ...fin,
    clinic,
    patients,
    patientHistory,
    appointments,
    visits,
    products,
    procedures,
    stockLots,
    stockMovements,
    quotes,
    quoteSessionUses,
    quoteProductDeliveries,
    quoteProductDeliveryReversals,
    expectedReturns,
    documentResponses,
    documentHistory,
    comparisons,
    facialStudies,
    financeHistory,
    ...(recycleBin !== undefined ? {recycleBin} : {}),
  };
}
