import {isConnected,getActorContext} from './runtime-store.mjs';
import {dateKey} from './domain.mjs';
import {financeReport} from './finance-domain.mjs';
import {getClinicAlerts,effectiveProfessional,DEFAULT_PROFESSIONAL_ID,clinicConfig} from './clinic-domain.mjs';
import {renderGoalCard,renderClinicAlerts} from './clinic-ui.mjs';
import {whatsappAppointmentReminder} from './whatsapp-link.mjs';
import {renderSmartClinicRadar} from './smart-alerts.mjs';
import {currentProfessional,isTeam,teamProfessionals,teamLabels,lockedDoctorId} from './team-identity.mjs';
import {currentIdentity} from './current-account.mjs';
import {scopedFinance} from './finance-team.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const percentFmt=new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1});
const money=cents=>currency.format(cents/100);
const shortDate=value=>new Date(value+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
const patientMapOf=state=>new Map((state.patients||[]).map(p=>[p.id,p]));
const appointmentMapOf=state=>new Map((state.appointments||[]).map(a=>[a.id,a]));
const visitProfId=(visit,appts,patients)=>visit?.professionalId||(visit?.appointmentId?appts.get(visit.appointmentId)?.professionalId:'')||(visit?.patientId?patients.get(visit.patientId)?.professionalId:'')||DEFAULT_PROFESSIONAL_ID;
const patientProfId=(state,patient)=>{
  if(!patient)return '';
  if(patient.professionalId)return patient.professionalId;
  const appts=appointmentMapOf(state);
  const visits=(state.visits||[]).filter(v=>v.patientId===patient.id).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  if(visits.length){
    const explicit=visits.find(v=>v.professionalId||(v.appointmentId&&appts.get(v.appointmentId)?.professionalId));
    return explicit?(explicit.professionalId||appts.get(explicit.appointmentId)?.professionalId):DEFAULT_PROFESSIONAL_ID;
  }
  const patientAppts=(state.appointments||[]).filter(a=>a.patientId===patient.id).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  if(patientAppts.length)return effectiveProfessional(patientAppts[0]);
  return '';
};
export function scopedHomeState(state,professionalId){
  if(!professionalId||professionalId==='all')return state;
  const fin=scopedFinance(state,professionalId),appts=appointmentMapOf(state),patientsById=patientMapOf(state);
  const appointments=(state.appointments||[]).filter(a=>effectiveProfessional(a)===professionalId);
  const visits=(state.visits||[]).filter(v=>visitProfId(v,appts,patientsById)===professionalId);
  const visitsById=new Map((state.visits||[]).map(v=>[v.id,v]));
  const patients=(state.patients||[]).filter(p=>patientProfId(state,p)===professionalId);
  const expectedReturns=(state.expectedReturns||[]).filter(r=>{
    const v=visitsById.get(r.sourceVisitId||r.visitId);
    if(v)return visitProfId(v,appts,patientsById)===professionalId;
    const p=patientsById.get(r.patientId);
    return p?patientProfId(state,p)===professionalId:false;
  });
  const quotes=(state.quotes||[]).filter(q=>q.professionalId?q.professionalId===professionalId:patientProfId(state,patientsById.get(q.patientId))===professionalId);
  return {...fin,appointments,visits,patients,expectedReturns,quotes};
}
const icons={arrow:'<path d="M4 10h12M11 5l5 5-5 5"/>',calendar:'<rect x="3" y="5" width="14" height="12" rx="2"/><path d="M6 3v4m8-4v4M3 10h14m3 3h2"/>',plus:'<path d="M10 4v12M4 10h12"/>',target:'<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3"/><path d="M10 10l6-6m-3 0h3v3"/>',people:'<circle cx="7" cy="7" r="3"/><path d="M2 17c0-6 10-6 10 0m2-13a3 3 0 0 1 0 6m1 3c2 0 3 2 3 4"/>',wallet:'<rect x="2" y="5" width="16" height="12" rx="2"/><path d="M2 9h16m-5 4h2"/>',check:'<path d="M4 10l4 4 8-8"/>',document:'<path d="M5 2h7l4 4v12H5zM12 2v5h4M8 10h5m-5 3h5"/>'};
const icon=name=>`<svg viewBox="0 0 20 20" aria-hidden="true">${icons[name]||icons.arrow}</svg>`;

function computeHomeMetrics(state,now=new Date()){
  const today=dateKey(now),month=today.slice(0,7),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const bills=state.bills||[],visits=state.visits||[],appointments=state.appointments||[],patients=state.patients||[];
  const financial=financeReport({...state},{period:'month',today});
  const daily=financeReport({...state},{period:'today',today}),dailyBills=bills.filter(bill=>bill.date===today&&!bill.cancelledAt);
  const knownDailyCosts=dailyBills.length>0&&dailyBills.every(bill=>Number.isSafeInteger(bill.cost)&&bill.cost>=0);
  const dailyContribution=knownDailyCosts?daily.billed-daily.variableCost:null;
  const series=Array.from({length:6},(_,i)=>{const day=new Date(now.getFullYear(),now.getMonth()-5+i,1),key=dateKey(day).slice(0,7),report=key===month?financial:financeReport({...state},key);return{key,label:day.toLocaleDateString('pt-BR',{month:'short'}).replace('.',''),total:report.billed,received:report.received,grossReceived:report.grossReceived,reversed:report.reversed};});
  const groups=new Map();for(const visit of visits){const name=visit.service||'Atendimento sem nome';groups.set(name,(groups.get(name)||0)+1);}
  const todayAppointments=appointments.filter(item=>item.date===today&&item.status!=='cancelado')
    .sort((first,second)=>String(first.time).localeCompare(String(second.time)));
  return{
    today,month,series,
    billedToday:daily.billed,receivedToday:daily.received,billCountToday:dailyBills.length,
    ticketToday:dailyBills.length?Math.round(daily.billed/dailyBills.length):null,
    contributionToday:dailyContribution,contributionMarginToday:dailyContribution!==null&&daily.billed>0?dailyContribution/daily.billed:null,
    billedMonth:financial.billed,
    receivedMonth:financial.received,grossReceivedMonth:financial.grossReceived,reversedMonth:financial.reversed,
    outstanding:financial.outstanding,
    todayCount:todayAppointments.length,todayAppointments:todayAppointments.slice(0,5),
    patientCount:patients.length,
    upcoming:appointments.filter(item=>['agendado','confirmado'].includes(item.status)&&(item.date>today||item.date===today&&item.time>=clock)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,4),
    procedures:[...groups].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'pt-BR')).slice(0,5),
    recent:visits.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5)
  };
}

export function homeData(state,now=new Date(),options={}){
  const connected=options?.connected!==undefined?Boolean(options.connected):isConnected();
  const lockedId=lockedDoctorId(state,{connected});
  const team=isTeam(state),attending=team?teamProfessionals(state).filter(p=>p.active!==false):[];
  const requested=options?.professionalId;
  let selectedScope='';
  if(lockedId){
    selectedScope=lockedId;
  }else if(team){
    if(requested!==undefined)selectedScope=(!requested||requested==='all'||!attending.some(p=>p.id===requested))?'':requested;
    else{const mine=currentProfessional(state)?.id;selectedScope=mine&&attending.some(p=>p.id===mine)?mine:'';}
  }
  const scoped=selectedScope?scopedHomeState(state,selectedScope):state;
  const base=computeHomeMetrics(scoped,now);
  const labels=team?teamLabels(state):new Map();
  const teamSummaries=team&&!lockedId?attending.map(p=>{
    const pMetrics=computeHomeMetrics(scopedHomeState(state,p.id),now);
    return {id:p.id,name:p.name,label:labels.get(p.id)||p.name,councilCredential:p.councilCredential||'',billedToday:pMetrics.billedToday,receivedToday:pMetrics.receivedToday,billedMonth:pMetrics.billedMonth,receivedMonth:pMetrics.receivedMonth,outstanding:pMetrics.outstanding,todayCount:pMetrics.todayCount,patientCount:pMetrics.patientCount};
  }):[];
  return{...base,team,locked:Boolean(lockedId),professionalId:selectedScope||null,teamSummaries};
}

// Alias compatível para consumidores que usam o nome descritivo do seletor.
export const getHomeData=homeData;

function revenueChart(series){
  const max=Math.max(...series.map(item=>item.total),100),top=Math.ceil(max/10000)*10000;
  const chart={left:112,right:424,top:24,bottom:173};
  const slot=(chart.right-chart.left)/series.length,barWidth=30;
  const amount=value=>value>=100000000?'R$ '+(value/100000000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi':value>=100000?'R$ '+(value/100000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':'R$ '+(value/100).toLocaleString('pt-BR',{maximumFractionDigits:0});
  return `<svg class="sp-revenue-chart" viewBox="0 0 448 211" role="img" aria-label="Gráfico de barras de cobranças mensais nos últimos seis meses"><title>Cobranças mensais registradas</title><desc>${esc(series.map(item=>item.label+': '+money(item.total)).join('; '))}</desc>${[0,.5,1].map(fraction=>{const y=chart.bottom-fraction*(chart.bottom-chart.top);return `<line x1="${chart.left}" y1="${y}" x2="427" y2="${y}" class="sp-chart-grid"/><text x="${chart.left-10}" y="${y+4}" text-anchor="end" class="sp-chart-label">${esc(amount(top*fraction))}</text>`;}).join('')}${series.map((item,index)=>{const center=chart.left+(index+.5)*slot,x=center-barWidth/2,height=item.total/top*(chart.bottom-chart.top),y=chart.bottom-height,radius=Math.min(5,height/2);return `${height>0?`<rect class="sp-chart-bar" x="${x}" y="${y}" width="${barWidth}" height="${height}" rx="${radius}"><title>${esc(item.label+': '+money(item.total))}</title></rect>`:''}<text x="${center}" y="202" text-anchor="middle" class="sp-chart-label">${esc(item.label)}</text>`;}).join('')}</svg>`;
}

function serviceTone(service){
  const text=String(service||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  return /\bavalia/.test(text)?'avaliacao':/\bretorno\b/.test(text)?'retorno':'procedimento';
}
const statusText={agendado:'A confirmar',confirmado:'Confirmado',em_atendimento:'Em atendimento',rascunho:'Rascunho',concluido:'Concluído',cancelado:'Cancelado'};
const statusTone=status=>status==='concluido'?'complete':status==='cancelado'?'cancelled':'draft';

function mobileDaySummary(data){
  const billed=money(data.billedToday),amountSize=billed.length>18?'compact':billed.length>14?'medium':'normal';
  const margin=data.contributionMarginToday===null?'—':percentFmt.format(data.contributionMarginToday);
  const details=[['Recebido hoje',money(data.receivedToday)],['Ticket por cobrança',data.ticketToday===null?'—':money(data.ticketToday)],['Contribuição',data.contributionToday===null?'—':money(data.contributionToday)],['Margem de contribuição',margin]];
  return `<section class="amj-day-summary" aria-labelledby="amj-day-summary-title"><div class="amj-day-summary-top"><span>${icon('wallet')} Movimento de hoje</span><span class="amj-day-count">${data.todayCount} na agenda</span></div><h2 id="amj-day-summary-title">Faturamento de hoje</h2><strong class="amj-day-amount amount" data-amount-size="${amountSize}">${billed}</strong><p class="amj-day-caption">${data.billCountToday} ${data.billCountToday===1?'cobrança registrada':'cobranças registradas'}</p><dl class="amj-day-metrics">${details.map(([label,value])=>`<div><dt>${label}</dt><dd class="amount">${value}</dd></div>`).join('')}</dl><details class="amj-day-definitions"><summary>Entenda os valores ${icon('plus')}</summary><p>Faturamento é o valor cobrado; recebido desconta os estornos do dia. Ticket é a média por cobrança. Contribuição e margem consideram apenas os custos registrados nas cobranças, antes de despesas fixas e tributos. Não representam lucro líquido. “—” indica ausência de base para calcular.</p></details></section>`;
}

function todayRows(state,items,patientsById,{showWho=false,labels=new Map()}={}){
  if(!items.length)return `<div class="sp-empty"><span class="sp-empty-symbol" aria-hidden="true">${icon('calendar')}</span><strong>Nenhum atendimento para hoje.</strong><p>Consulte os próximos horários ou agende um atendimento.</p></div>`;
  return items.map((item,index)=>{
    const p=patientsById.get(item.patientId),rawName=p?.name||'Cadastro indisponível',name=esc(rawName),id=esc(item.id);
    const editable=['agendado','confirmado'].includes(item.status);
    const profId=effectiveProfessional(item),profName=(state?.clinic?.professionals||[]).find(x=>x.id===profId)?.name||'';
    const wa=editable?whatsappAppointmentReminder(p?.phone,rawName,{date:item.date,time:item.time,professionalId:profId,professionalName:profName}):'';
    const dur=Number(item.duration),durText=item.duration!==null&&item.duration!==undefined&&item.duration!==''&&Number.isFinite(dur)&&dur>0?` · ${esc(dur)} min`:'';
    const who=showWho?labels.get(effectiveProfessional(item))||'':'';
    return `<article class="sp-next-row ${index===0?'sp-next-first':''}" data-service-tone="${serviceTone(item.service)}"><div class="sp-next-time"><strong>${esc(item.time)}</strong></div><div class="sp-next-person"><strong>${name}</strong><span>${esc(item.service)}${who?` · ${esc(who)}`:''}</span><small><i aria-hidden="true"></i>${esc(statusText[item.status]||item.status)}${durText}</small></div><div class="sp-care-row-actions">${item.status==='agendado'?`<button type="button" class="amj-confirm-btn" data-action="confirm-appointment" data-id="${id}" aria-label="Confirmar horário de ${name}">Confirmar</button>`:''}${wa?`<a class="amj-wa-btn" href="${esc(wa)}" target="_blank" rel="noopener noreferrer" aria-label="Confirmar horário de ${name} no WhatsApp">WhatsApp</a>`:''}${editable?`<button type="button" class="sp-care-reschedule" data-action="edit-appointment" data-id="${id}" aria-label="Reagendar ${name}">Reagendar</button>`:''}<button type="button" class="sp-open-button" data-action="attend" data-id="${id}" aria-label="Abrir atendimento de ${name}">${icon('arrow')}</button></div></article>`;
  }).join('');
}
function recentRows(state,items,patientsById,{showWho=false,labels=new Map(),appointmentsById=new Map()}={}){
  return items.map(visit=>{const pName=patientsById.get(visit.patientId)?.name||'Cadastro indisponível',bills=state.bills.filter(bill=>(bill.visitId===visit.id||bill.id===visit.billId)&&!bill.cancelledAt),total=bills.reduce((sum,bill)=>sum+bill.total,0),packageBill=bills.some(bill=>bill.quoteId),who=showWho?labels.get(visitProfId(visit,appointmentsById,patientsById))||'':'';return `<tr><td><strong>${esc(pName)}</strong>${who?`<small>${esc(who)}</small>`:''}</td><td><span class="sp-service-name" data-service-tone="${serviceTone(visit.service)}">${esc(visit.service)}</span></td><td>${shortDate(visit.date)}</td><td class="amount">${bills.length?money(total)+(packageBill?'<small>Total do orçamento vinculado</small>':''):'Sem cobrança vinculada'}</td><td><span class="sp-record-status" data-status-tone="${statusTone(visit.status)}">${esc(statusText[visit.status]||visit.status)}</span></td><td><a class="sp-table-open" href="#paciente/${encodeURIComponent(visit.patientId)}/${encodeURIComponent(visit.id)}/registro" aria-label="Abrir consulta de ${esc(pName)}, ${shortDate(visit.date)}">Abrir ${icon('arrow')}</a></td></tr>`;}).join('');
}
function teamScopeBar(data){
  if(!data.team||data.locked)return '';
  return `<div class="finance-team-bar" data-home-scope-bar role="group" aria-label="Filtrar início por profissional"><span class="small-label">Visão:</span><button type="button" data-action="home-scope" data-scope="all" aria-pressed="${!data.professionalId}">Todas (Clínica)</button>${data.teamSummaries.map(p=>`<button type="button" data-action="home-scope" data-scope="${esc(p.id)}" aria-pressed="${data.professionalId===p.id}">${esc(p.label)}</button>`).join('')}</div>`;
}
function teamSummarySection(data){
  if(!data.team||data.locked||!data.teamSummaries.length)return '';
  return `<section class="sp-home-card" data-home-team aria-label="Resumo separado por profissional"><div class="sp-card-title"><div><span class="sp-section-kicker">Contas separadas</span><h2>Por profissional</h2><p>Clientes e valores financeiros separados entre as profissionais</p></div><span class="sp-card-icon" aria-hidden="true">${icon('people')}</span></div><div class="table-wrap"><table><thead><tr><th scope="col">Profissional</th><th scope="col">Agenda hoje</th><th scope="col">Cobrado no mês</th><th scope="col">Recebido líquido</th><th scope="col">A receber</th><th scope="col">Pacientes</th></tr></thead><tbody>${data.teamSummaries.map(p=>`<tr><td><strong>${esc(p.name)}</strong>${p.councilCredential?`<small>${esc(p.councilCredential)}</small>`:''}</td><td>${p.todayCount}</td><td class="amount">${money(p.billedMonth)}</td><td class="amount">${money(p.receivedMonth)}</td><td class="amount">${money(p.outstanding)}</td><td>${p.patientCount}</td></tr>`).join('')}</tbody></table></div></section>`;
}

export function renderHome(state,now=new Date(),options={}){
  const data=homeData(state,now,options),scopedState=data.professionalId?scopedHomeState(state,data.professionalId):state;
  const patientsById=patientMapOf(state),appointmentsById=appointmentMapOf(state),labels=data.team?teamLabels(state):new Map(),showWho=data.team&&!data.professionalId;
  const hour=now.getHours(),greeting=hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite';
  const monthLabel=now.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),topProcedure=Math.max(...data.procedures.map(item=>item.count),1);
  const metrics=[{label:'Recebido líquido · até hoje',value:money(data.receivedMonth),icon:'wallet'},{label:'A receber · total',value:money(data.outstanding),icon:'wallet'},{label:'Na agenda hoje',value:data.todayCount,icon:'calendar'},{label:'Pacientes cadastradas',value:data.patientCount,icon:'people'}];
  const alerts=getClinicAlerts(scopedState,now),alertPanel=alerts.length?`<details class="sp-home-card clinic-section" data-clinic-section="Avisos do início"><summary><span><strong>${alerts.length} aviso(s) interno(s)</strong><small>Retornos e horários próximos. Sem envio de mensagens.</small></span><span aria-hidden="true" class="clinic-disclosure">＋</span></summary><div class="clinic-section-body">${renderClinicAlerts(scopedState,now)}</div></details>`:'';
  const smartRadar=renderSmartClinicRadar(scopedState,now);
  const activeProf=data.professionalId?clinicConfig(state).professionals.find(p=>p.id===data.professionalId):null;
  const greetName=(isConnected()?(currentProfessional(state)?.name||currentIdentity()?.accountName||getActorContext()?.actorName):(activeProf?.name||currentProfessional(state)?.name))||'Ana Maria Jacob';
  const scopeSubtitle=activeProf?`Exibindo clientes, agenda e valores financeiros de ${activeProf.name}.`:'Seu atendimento e sua gestão, no mesmo lugar.';
  return `<div class="sp-home sp-home-refined" data-home-professional="${esc(data.professionalId||'all')}">
    <section class="sp-hero sp-care-intro" aria-labelledby="sp-home-title">
      <div class="sp-hero-heading"><div><p class="sp-hero-date">${icon('calendar')}${esc(now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))}</p><h1 id="sp-home-title">${greeting}, ${esc(greetName)}.</h1><p>${esc(scopeSubtitle)}</p>${teamScopeBar(data)}</div></div>
    </section>
    <section class="sp-care-priorities" aria-label="Prioridades de atendimento">
      <article class="sp-home-card sp-care-docs">
        <div class="sp-card-title"><div><span class="sp-section-kicker">Fichas das pacientes</span><h2>Anamneses</h2></div><span class="sp-card-icon" aria-hidden="true">${icon('document')}</span></div>
        <p class="sp-care-doc-copy">${isConnected()?'Envie a anamnese ou um termo pelo WhatsApp, mesmo para quem ainda não tem cadastro, e consulte as fichas recebidas.':'Consulte os documentos das pacientes e os modelos disponíveis.'}</p>
        <div class="sp-care-links"><button type="button" class="primary" data-action="quick-send">Enviar pelo WhatsApp</button><a class="secondary" href="${isConnected()?'#originais/anamneses':'#documentos'}">${isConnected()?'Anamneses preenchidas':'Anamneses e termos'}</a><a class="secondary" href="#estudio">Estúdio Instagram</a></div>
      </article>
      <section class="sp-home-card sp-next">
        <div class="sp-card-title"><div><span class="sp-section-kicker">Sua agenda</span><h2>Agenda de hoje</h2>${data.todayCount>data.todayAppointments.length?`<p>Mostrando ${data.todayAppointments.length} de ${data.todayCount} horários.</p>`:''}</div></div>
        <div class="sp-care-links"><button type="button" class="primary" data-action="new-appointment">${icon('plus')} Agendar atendimento</button><a class="secondary" href="#agenda/hoje">Ver agenda de hoje</a></div>
        <div class="sp-next-list">${todayRows(scopedState,data.todayAppointments,patientsById,{showWho,labels})}</div>
        <div class="sp-care-links"><a class="secondary" href="#agenda/proximos">Próximos horários</a><a class="secondary" href="#agenda/aguardando">Aguardando confirmação</a></div>
      </section>
    </section>
    ${smartRadar}
    ${teamSummarySection(data)}
    <div class="sp-overview">
      <section class="sp-hero" aria-label="Indicadores financeiros">
        ${mobileDaySummary(data)}
        <div class="sp-hero-body"><div class="sp-billed"><span class="sp-hero-value-label">Faturamento de ${esc(monthLabel)}</span><strong class="sp-hero-value amount">${money(data.billedMonth)}</strong><small>Cobranças registradas no mês até hoje</small></div><div class="sp-hero-metrics">${metrics.map(metric=>`<div><span class="sp-mini-label">${icon(metric.icon)}${metric.label}</span><strong class="amount">${metric.value}</strong></div>`).join('')}</div></div>
      </section>
      <div class="sp-goal-wrap"><span class="sp-goal-icon" aria-hidden="true">${icon('target')}</span>${renderGoalCard(data.locked?scopedState:state,{month:data.month,today:data.today})}</div>
    </div>
    <div class="sp-home-grid">
      <section class="sp-home-card sp-revenue"><div class="sp-card-title"><div><span class="sp-section-kicker">Visão financeira</span><h2>Faturamento</h2><p>Seis meses · mês atual até hoje</p></div><span class="sp-card-icon" aria-hidden="true">${icon('wallet')}</span></div><div class="sp-revenue-total"><strong class="amount">${money(data.billedMonth)}</strong><span>mês até hoje</span></div>${revenueChart(data.series)}<a class="sp-card-footer" href="#financeiro">Recebimentos e despesas ${icon('arrow')}</a></section>
      <section class="sp-home-card sp-procedures"><div class="sp-card-title"><div><span class="sp-section-kicker">Visão dos registros</span><h2>Procedimentos</h2></div><span class="sp-card-icon sp-card-icon-gold" aria-hidden="true">${icon('document')}</span></div><ol class="sp-procedure-list">${data.procedures.map((item,index)=>`<li><div><span class="sp-procedure-rank">${index+1}</span><strong>${esc(item.name)}</strong><span class="sp-procedure-count">${item.count}</span></div><span class="sp-procedure-track" aria-hidden="true"><span style="width:${item.count/topProcedure*100}%"></span></span></li>`).join('')}</ol>${data.procedures.length?'':`<div class="sp-empty"><strong>Seus registros aparecerão aqui.</strong><p>Cadastre a paciente e abra sua primeira consulta.</p><a class="sp-inline-action" href="#pacientes">Abrir prontuários ${icon('arrow')}</a></div>`}<p class="sp-procedure-note">Inclui rascunhos de consulta. Não indica procedimentos concluídos.</p><a class="sp-card-footer" href="#catalogo">Consultar catálogo ${icon('arrow')}</a></section>
    </div>
    ${alertPanel}
    <section class="sp-home-card sp-recent"><div class="sp-card-title"><div><span class="sp-section-kicker">Continue de onde parou</span><h2>Últimos atendimentos</h2><p>Situação de cada consulta e sua cobrança vinculada</p></div><a href="#pacientes">Ver prontuários ${icon('arrow')}</a></div>${data.recent.length?`<div class="table-wrap" role="region" aria-label="Últimos atendimentos; role horizontalmente em telas pequenas" tabindex="0"><table><thead><tr><th scope="col">Paciente</th><th scope="col">Atendimento</th><th scope="col">Data</th><th scope="col">Valor cobrado</th><th scope="col">Situação</th><th scope="col"><span class="sp-sr-only">Abrir consulta</span></th></tr></thead><tbody>${recentRows(scopedState,data.recent,patientsById,{showWho,labels,appointmentsById})}</tbody></table></div>`:`<div class="sp-empty"><strong>Nenhuma consulta cadastrada.</strong><p>Comece pelo cadastro da paciente para manter tudo no mesmo prontuário.</p><button type="button" data-action="new-patient" class="sp-inline-action">Cadastrar paciente ${icon('plus')}</button></div>`}</section>
    <details class="amj-inline-help sp-home-footnote"><summary>Sobre estes números</summary><p>${isConnected()?'Dados salvos no servidor da clínica.':'Dados locais de demonstração.'} Recebido líquido desconta estornos do mês. Cobranças canceladas ficam fora dos valores; nenhuma medida acima representa lucro.</p></details>
  </div>`;
}
