import {dateKey} from './domain.mjs';
import {isConnected} from './runtime-store.mjs';
import {effectiveProfessional} from './clinic-domain.mjs';
import {lockedDoctorId} from './team-identity.mjs';
import {patientMatches} from './patients-domain.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const routePart=value=>encodeURIComponent(String(value??'')).replace(/%3A/gi,':');
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const digits=value=>String(value??'').replace(/\D/g,'');
const brDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):'';
const brlFormatter=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const brl=value=>Number.isSafeInteger(value)?brlFormatter.format(value/100):'';

const APPOINTMENT_STATUS={agendado:'A confirmar',confirmado:'Confirmado',em_atendimento:'Em atendimento',concluido:'Atendido',cancelado:'Cancelado'};
const QUOTE_STATUS={rascunho:'Rascunho',aprovado:'Aprovado',cancelado:'Cancelado'};

/**
 * Busca somente leitura em pacientes, agendamentos e orçamentos.
 * Nunca inspeciona nem expõe notas clínicas ou observações de saúde.
 */
export function searchWorkspace(state,query,{limitPerGroup=6,connected=isConnected()}={}){
  const trimmed=String(query??'').trim().slice(0,120);
  if(!state||!trimmed)return{query:trimmed,patients:[],appointments:[],quotes:[],total:0};
  const lockedId=lockedDoctorId(state,{connected});
  const words=fold(trimmed).split(/\s+/).filter(Boolean);
  const queryDigits=digits(trimmed);
  const matchesText=text=>{
    const folded=fold(text);
    return words.every(word=>folded.includes(word));
  };
  const patientMap=new Map((state.patients||[]).map(p=>[p.id,p]));
  const billMap=new Map((state.bills||[]).map(b=>[b.id,b]));
  const patientAllowed=p=>!lockedId||!p?.professionalId||p.professionalId===lockedId;

  const patients=(state.patients||[])
    .filter(p=>patientAllowed(p)&&patientMatches(p,trimmed))
    .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-BR'))
    .slice(0,limitPerGroup)
    .map(p=>({
      kind:'patient',
      id:p.id,
      title:p.name||'Paciente sem nome',
      subtitle:[p.phone,p.city].filter(Boolean).join(' · ')||'Abrir prontuário',
      hash:`paciente/${routePart(p.id)}`,
    }));

  const today=dateKey();
  const appointments=(state.appointments||[])
    .filter(a=>{
      if(lockedId&&effectiveProfessional(a)!==lockedId)return false;
      const p=patientMap.get(a.patientId);
      const haystack=[p?.name,a.service,a.appointmentType,brDate(a.date),a.date,a.time].filter(Boolean).join(' ');
      if(matchesText(haystack))return true;
      return queryDigits.length>=3&&digits(p?.phone).includes(queryDigits);
    })
    .sort((a,b)=>{
      const rank=item=>item.status==='cancelado'?2:item.date>=today?0:1;
      const diff=rank(a)-rank(b);
      if(diff!==0)return diff;
      return rank(a)===0
        ?String(a.date||'').localeCompare(String(b.date||''))||String(a.time||'').localeCompare(String(b.time||''))
        :String(b.date||'').localeCompare(String(a.date||''))||String(b.time||'').localeCompare(String(a.time||''));
    })
    .slice(0,limitPerGroup)
    .map(a=>{
      const p=patientMap.get(a.patientId);
      return{
        kind:'appointment',
        id:a.id,
        date:a.date,
        title:p?.name||'Paciente indisponível',
        subtitle:[brDate(a.date),a.time,a.service].filter(Boolean).join(' · '),
        badge:APPOINTMENT_STATUS[a.status]||a.status||'',
      };
    });

  const quotes=(state.quotes||[])
    .filter(q=>{
      const p=patientMap.get(q.patientId);
      if(lockedId){
        const owner=q.professionalId||billMap.get(q.billId)?.professionalId||p?.professionalId||'';
        if(owner&&owner!==lockedId)return false;
      }
      const items=(q.items||[]).map(item=>item.name).filter(Boolean).join(' ');
      const haystack=[q.title||'Orçamento',p?.name,items].filter(Boolean).join(' ');
      if(matchesText(haystack))return true;
      return queryDigits.length>=3&&digits(p?.phone).includes(queryDigits);
    })
    .slice()
    .reverse()
    .slice(0,limitPerGroup)
    .map(q=>{
      const p=patientMap.get(q.patientId);
      return{
        kind:'quote',
        id:q.id,
        patientId:q.patientId,
        title:q.title||'Orçamento',
        subtitle:[p?.name||'Paciente indisponível',brl(q.total)].filter(Boolean).join(' · '),
        badge:QUOTE_STATUS[q.status]||q.status||'',
        hash:q.patientId?`orcamentos/${routePart(q.patientId)}`:'orcamentos',
      };
    });

  return{query:trimmed,patients,appointments,quotes,total:patients.length+appointments.length+quotes.length};
}

function renderResults(result){
  if(!result.query){
    return `<div class="qs-empty"><p>Digite o nome, telefone, procedimento ou título do orçamento para ir direto ao registro.</p><div class="qs-shortcuts"><a href="#pacientes" data-qs-nav="pacientes">Prontuários</a><a href="#agenda" data-qs-nav="agenda">Agenda</a><a href="#orcamentos" data-qs-nav="orcamentos">Orçamentos</a><a href="#financeiro" data-qs-nav="financeiro">Financeiro</a><a href="#estudio" data-qs-nav="estudio">Estúdio Instagram</a></div></div>`;
  }
  if(!result.total){
    return `<p class="qs-empty">Nenhum paciente, agendamento ou orçamento encontrado para “${esc(result.query)}”.</p>`;
  }
  const group=(title,items)=>!items.length?'':`<section class="qs-group"><h3>${esc(title)} <span>${items.length}</span></h3><ul>${items.map(item=>item.kind==='appointment'
    ?`<li><button type="button" class="qs-item" data-qs-appointment-date="${esc(item.date||'')}" data-qs-appointment-id="${esc(item.id)}"><span><strong>${esc(item.title)}</strong><small>${esc(item.subtitle)}</small></span>${item.badge?`<span class="qs-badge">${esc(item.badge)}</span>`:''}</button></li>`
    :`<li><button type="button" class="qs-item" data-qs-nav="${esc(item.hash)}"><span><strong>${esc(item.title)}</strong><small>${esc(item.subtitle)}</small></span>${item.badge?`<span class="qs-badge">${esc(item.badge)}</span>`:''}</button></li>`
  ).join('')}</ul></section>`;
  return group('Pacientes',result.patients)+group('Agendamentos',result.appointments)+group('Orçamentos',result.quotes);
}

export function mountGlobalSearch({trigger,dialog,getState,isReady=()=>true,onNavigate=()=>{},onOpenAppointment=()=>{}}={}){
  if(!trigger||!dialog)return{dispose(){}};
  const kbd=trigger.querySelector('kbd');
  if(kbd&&typeof navigator!=='undefined'&&!/Mac|iPhone|iPad|iPod/i.test(navigator.platform||navigator.userAgent||''))kbd.textContent='Ctrl K';
  let disposed=false;
  dialog.innerHTML=`<div class="qs-shell"><div class="qs-head"><label class="qs-input-wrap"><span class="qs-sr-only">Buscar paciente, agendamento ou orçamento</span><svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg><input type="search" id="qs-input" maxlength="120" placeholder="Buscar paciente, telefone, horário ou orçamento…" autocomplete="off"></label><button type="button" class="icon-button" data-qs-close aria-label="Fechar busca">×</button></div><div class="qs-results" data-qs-results role="region" aria-live="polite"></div></div>`;
  const input=dialog.querySelector('#qs-input');
  const results=dialog.querySelector('[data-qs-results]');

  function paint(){
    if(disposed)return;
    const result=searchWorkspace(getState?.(),input.value);
    results.innerHTML=renderResults(result);
  }
  function open(){
    if(disposed||!isReady()||dialog.open)return;
    if(document.querySelector('dialog[open]'))return;
    input.value='';
    paint();
    dialog.showModal();
    input.focus();
  }
  function close(){
    if(dialog.open)dialog.close();
    input.value='';
    results.replaceChildren();
  }
  const onTrigger=()=>open();
  const onInput=()=>paint();
  const onKeydown=event=>{
    if(disposed)return;
    const key=String(event.key||'');
    if((event.metaKey||event.ctrlKey)&&key.toLowerCase()==='k'){
      event.preventDefault();
      if(dialog.open)close();
      else open();
      return;
    }
    if(!dialog.open)return;
    const items=[...results.querySelectorAll('.qs-item, .qs-shortcuts a')];
    if(!items.length)return;
    const activeIndex=items.indexOf(document.activeElement);
    if(key==='ArrowDown'){
      event.preventDefault();
      items[(activeIndex+1)%items.length].focus();
    }else if(key==='ArrowUp'){
      event.preventDefault();
      items[activeIndex<=0?items.length-1:activeIndex-1].focus();
    }else if(key==='Enter'&&document.activeElement===input){
      event.preventDefault();
      items[0].click();
    }
  };
  const onDialogClick=event=>{
    if(event.target===dialog){close();return;}
    if(event.target.closest('[data-qs-close]')){close();return;}
    const nav=event.target.closest('[data-qs-nav]');
    if(nav){
      event.preventDefault();
      const target=nav.dataset.qsNav;
      close();
      onNavigate(target);
      return;
    }
    const appt=event.target.closest('[data-qs-appointment-id]');
    if(appt){
      event.preventDefault();
      const date=appt.dataset.qsAppointmentDate,id=appt.dataset.qsAppointmentId;
      close();
      onOpenAppointment({id,date});
    }
  };
  const onCancel=event=>{event.preventDefault();close();};

  trigger.addEventListener('click',onTrigger);
  input.addEventListener('input',onInput);
  dialog.addEventListener('click',onDialogClick);
  dialog.addEventListener('cancel',onCancel);
  document.addEventListener('keydown',onKeydown);

  return{
    open,
    close,
    dispose(){
      disposed=true;
      trigger.disabled=true;
      trigger.removeEventListener('click',onTrigger);
      input.removeEventListener('input',onInput);
      dialog.removeEventListener('click',onDialogClick);
      dialog.removeEventListener('cancel',onCancel);
      document.removeEventListener('keydown',onKeydown);
      close();
      dialog.replaceChildren();
    },
  };
}
