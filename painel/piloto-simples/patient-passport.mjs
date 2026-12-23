import {escapeHTML as esc,featureDialog,downloadFile} from './feature-ui.mjs';
import {isConnected} from './runtime-store.mjs';
import {visitProcedureSnapshots} from './operations-domain.mjs';
import {professionalBrand,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';
const formatPhoneBR=raw=>{const d=String(raw||'').replace(/\D/g,''),local=d.startsWith('55')&&d.length>=12?d.slice(2):d;return local.length===11?`(${local.slice(0,2)}) ${local.slice(2,7)}-${local.slice(7)}`:local.length===10?`(${local.slice(0,2)}) ${local.slice(2,6)}-${local.slice(6)}`:String(raw||'').trim();};

export const PASSPORT_TITLE='Certificado de Aplicação & Cuidados Pós-Procedimento';
export const OFFICIAL_PROFESSIONAL='Ana Maria Costa Jacob Neri · Farmacêutica · CRF/MG 40880';

const rows=value=>Array.isArray(value)?value:[];
const fold=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

function parsedDay(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+'T12:00:00Z');
 return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value?date:null;
}
const shortDay=value=>parsedDay(value)?.toLocaleDateString('pt-BR',{timeZone:'UTC'})||'Não informada';
const longDay=value=>parsedDay(value)?.toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})||'Data não informada';
const fmtQty=(value,unit)=>{
 if(!Number.isFinite(value)||value<=0)return 'Conforme registro clínico';
 return `${value.toLocaleString('pt-BR',{maximumFractionDigits:4})}${unit?' '+unit:''}`;
};

const CARE_GUIDES=Object.freeze([
 {
  key:'toxina',
  title:'Cuidados após Toxina Botulínica',
  match:text=>/\b(toxina|botul|botox|dysport|xeomin)\b/.test(text),
  tips:[
   'Permaneça com a cabeça elevada e evite se deitar ou abaixar a cabeça por tempo prolongado nas primeiras 4 horas.',
   'Não massageie, aperte ou esfregue as regiões aplicadas nas primeiras 24 horas (inclusive ao higienizar o rosto ou passar protetor solar).',
   'Evite exercícios físicos intensos, sauna, banho muito quente e bebida alcoólica nas primeiras 24 horas.',
   'O efeito inicia gradualmente entre 3 e 5 dias e se estabiliza por volta de 14 a 15 dias — momento ideal para a avaliação de revisão.',
  ],
 },
 {
  key:'preenchimento',
  title:'Cuidados após Preenchimento / Ácido Hialurônico',
  match:text=>/\b(preenchimento|hialuron|labial|rinomodela|full\s*face|skinbooster|olheira|malar|mento|mandibula)\b/.test(text),
  tips:[
   'Evite comprimir, massagear ou apoiar o rosto sobre a região tratada nas primeiras 48 horas (salvo orientação específica da profissional).',
   'Se houver leve inchaço ou sensibilidade nos primeiros 2 dias, aplique compressa fria suave envolvida em tecido limpo, sem pressionar.',
   'Evite atividade física intensa, exposição solar direta, fontes de calor (sauna, vapor, água muito quente) e bebidas alcoólicas por 48 horas.',
   'Beba bastante água ao longo dos dias — a hidratação favorece a acomodação natural do produto nos tecidos.',
   'Sinal de atenção: pequenos roxinhos ou inchaço leve são esperados; caso sinta dor intensa progressiva, palidez na pele ou alteração visual, fale imediatamente com a clínica.',
  ],
 },
 {
  key:'bioestimulador',
  title:'Cuidados após Bioestimulador de Colágeno',
  match:text=>/\b(bioestimulador|colageno|sculptra|radiesse|elleva|harmonyca|hidroxiapatita|poli-?l-?latico)\b/.test(text),
  tips:[
   'Quando orientada em consultório para o produto aplicado, realize a massagem suave 5-5-5: 5 minutos, 5 vezes ao dia, durante 5 dias, com as mãos limpas e creme hidratante deslizante.',
   'Evite exercícios físicos intensos, sauna, piscina e exposição solar direta nas primeiras 48 horas.',
   'Evite usar anti-inflamatórios por conta própria, pois o estímulo natural controlado faz parte da formação de novo colágeno.',
   'A produção de colágeno acontece de forma gradual e progressiva, com resultados mais visíveis entre 30 e 90 dias.',
  ],
 },
 {
  key:'fios',
  title:'Cuidados após Fios Faciais (PDO / Tração)',
  match:text=>/\b(fio|fios|pdo|silhouette|tracao)\b/.test(text),
  tips:[
   'Evite abrir excessivamente a boca, mastigar alimentos muito duros ou agendar procedimentos odontológicos nos primeiros 15 dias.',
   'Procure dormir de barriga para cima nos primeiros 5 a 7 dias para não pressionar as laterais do rosto no travesseiro.',
   'Não massageie, esfregue ou realize limpeza de pele e massagens faciais na região por pelo menos 21 a 30 dias.',
   'Evite atividades físicas de impacto, sauna e calor intenso na primeira semana após o procedimento.',
  ],
 },
 {
  key:'peeling_micro',
  title:'Cuidados após Peeling / Microagulhamento / Renovação da Pele',
  match:text=>/\b(peeling|microagulhamento|intradermo|mesoterapia|renovacao|pele)\b/.test(text),
  tips:[
   'Lave a região apenas com sabonete neutro suave e água fria ou morna, secando com leves toques de toalha limpa sem esfregar.',
   'Nunca puxe ou arranque pelinhas em descamação — deixe a pele se renovar naturalmente para evitar manchas e marcas.',
   'Pause o uso de ácidos, esfoliantes e maquiagem nas primeiras 48 a 72 horas, retomando apenas conforme orientação individual.',
   'Proteja rigorosamente do sol, evitando praia, piscina e suor intenso nos primeiros 7 dias, e aplique o protetor solar indicado.',
  ],
 },
]);

const GENERAL_CARE_GUIDE=Object.freeze({
 key:'geral',
 title:'Orientações Gerais Pós-Procedimento',
 tips:[
  'Mantenha as mãos limpas e evite tocar, coçar ou pressionar a área cuidada nas primeiras 24 horas.',
  'Use protetor solar diariamente e evite exposição direta ao sol caso apresente sensibilidade ou pequenos hematomas.',
  'Mantenha ótima ingestão de água e siga as recomendações individualizadas conversadas durante o atendimento.',
  'Qualquer dúvida durante a sua recuperação, entre em contato diretamente com a clínica pelos canais abaixo.',
 ],
});

export function resolvePostProcedureCareGuides(procedures=[],serviceFallback=''){
 const corpus=fold([...procedures.flatMap(p=>[p?.name,p?.category]),serviceFallback].filter(Boolean).join(' '));
 const matched=CARE_GUIDES.filter(guide=>guide.match(corpus));
 return matched.length?matched:[GENERAL_CARE_GUIDE];
}

function resolveProceduresList(visit){
 const executions=rows(visit.completionSnapshot?.procedureExecutions??visit.procedureExecutions);
 if(executions.length)return executions.map(e=>e.procedureSnapshot).filter(Boolean);
 try{
  const snaps=visitProcedureSnapshots(visit);
  if(snaps.length)return snaps;
 }catch{}
 const single=visit.completionSnapshot?.procedure||visit.procedureSnapshot;
 if(single)return [single];
 return visit.service?[{name:visit.service,category:''}]:[];
}

function resolveTraceabilityRows(state,visit){
 const raw=rows(visit.completionSnapshot?.consumptions??visit.consumptions);
 if(!raw.length)return [];
 const products=rows(state?.products);
 const lots=rows(state?.stockLots);
 const enriched=raw.map(item=>{
  const prod=products.find(p=>p.id===item.productId)||products.find(p=>fold(p.name)===fold(item.productName));
  const lot=lots.find(l=>l.id===item.lotId);
  return{
   productId:item.productId||prod?.id||'',
   productName:String(item.productName||prod?.name||'Produto registrado').trim(),
   brand:String(item.brand||prod?.brand||'').trim(),
   usage:item.usage||prod?.usage||'applied',
   quantity:Number.isFinite(item.quantity)?item.quantity:null,
   unit:String(item.unit||lot?.unit||prod?.unit||'').trim(),
   lotCode:String(item.lotCode||lot?.code||'Não informado').trim(),
   expiry:item.expiry||lot?.expiry||'',
  };
 });
 const applied=enriched.filter(x=>x.usage!=='material');
 const selected=applied.length?applied:enriched;
 const grouped=new Map();
 for(const row of selected){
  const key=JSON.stringify([fold(row.productName),fold(row.brand),fold(row.lotCode),row.expiry,row.unit]);
  const existing=grouped.get(key);
  if(existing){
   if(Number.isFinite(existing.quantity)&&Number.isFinite(row.quantity)){
    existing.quantity=Math.round((existing.quantity+row.quantity)*10000)/10000;
   }
  }else{
   grouped.set(key,{...row});
  }
 }
 return [...grouped.values()];
}

function resolveExpectedReturn(state,patient,visit){
 const returns=rows(state?.expectedReturns)
  .filter(r=>r&&r.patientId===patient.id&&(r.sourceVisitId===visit.id||r.visitId===visit.id)&&r.status!=='cancelado'&&parsedDay(r.date))
  .slice()
  .sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const target=returns[0];
 if(!target)return null;
 const appointment=target.appointmentId?rows(state?.appointments).find(a=>a.id===target.appointmentId&&a.patientId===patient.id&&a.status!=='cancelado'):null;
 const scheduled=target.status==='agendado'&&Boolean(appointment);
 return{
  date:target.date,
  dateShort:shortDay(target.date),
  dateLong:longDay(target.date),
  status:scheduled?'agendado':target.status,
  time:scheduled&&/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment?.time||'')?appointment.time:'',
 };
}

export function buildPatientPassportData(state,{patientId,visitId,connected=isConnected()}={}){
 const patient=rows(state?.patients).find(p=>p.id===patientId);
 const visit=rows(state?.visits).find(v=>v.id===visitId&&v.patientId===patientId);
 if(!patient||!visit)throw Error('Atendimento não encontrado para emitir o certificado.');
 const procedures=resolveProceduresList(visit);
 const procedureNames=procedures.map(p=>String(p?.name||'').trim()).filter(Boolean);
 const procedureLabel=procedureNames.length?procedureNames.join(' + '):(visit.service||'Atendimento estético');
 const appointment=rows(state?.appointments).find(a=>a.id===visit.appointmentId&&a.patientId===patient.id);
 const profRecord=rows(state?.clinic?.professionals).find(p=>p.id===(visit.professionalId||appointment?.professionalId));
 const profFold=fold(profRecord?.name||'');
 const pb=professionalBrand(state,profRecord?.id||visit.professionalId||patient.professionalId||DEFAULT_PROFESSIONAL_ID);
 const isRayane=pb.id==='prof-rayane-morais'||/rayane/i.test(pb.name||'');
 const professionalLabel=!profRecord?.name||profFold.includes('ana maria')
  ?OFFICIAL_PROFESSIONAL
  :[pb.name,pb.legalName&&pb.legalName!==pb.name?pb.legalName:'',pb.councilCredential].filter(Boolean).join(' · ')||`${profRecord.name.trim()} · Resp. Técnica: ${OFFICIAL_PROFESSIONAL}`;
 const products=resolveTraceabilityRows(state,visit);
 const careGuides=resolvePostProcedureCareGuides(procedures,procedureLabel);
 const expectedReturn=resolveExpectedReturn(state,patient,visit);
 const clinicName=isRayane?(pb.brandName||pb.name):String(state?.clinic?.name||'Ana Maria Jacob').trim()||'Ana Maria Jacob';
 return{
  title:PASSPORT_TITLE,
  connected:Boolean(connected),
  clinicName,
  isRayane,
  professionalBrand:pb,
  patientName:String(patient.name||'Paciente').trim(),
  visitId:visit.id,
  visitDate:visit.date,
  visitDateShort:shortDay(visit.date),
  visitDateLong:longDay(visit.date),
  visitStatus:visit.status,
  professionalLabel,
  procedureLabel,
  procedures,
  products,
  careGuides,
  expectedReturn,
 };
}

export const PASSPORT_EMBED_STYLE=`<style>
.amj-passport{color:#32251f;font-size:13.5px;line-height:1.68}
.amj-passport-eyebrow{margin:0 0 6px;font-size:10.5px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#8b6420}
.amj-passport-subtitle{margin:6px 0 0;font-size:13px;color:#6d5f57}
.amj-passport-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 18px;padding:18px 20px;margin:18px 0 22px;border:1px solid #e4d6c3;border-radius:14px;background:linear-gradient(145deg,#fffdf9,#f9f3e8)}
.amj-passport-grid div{min-width:0}
.amj-passport-grid .amj-passport-wide{grid-column:1/-1;padding-top:8px;border-top:1px solid #ebe0d0}
.amj-passport-grid span{display:block;font-size:10.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#7b6a58;margin-bottom:3px}
.amj-passport-grid strong{display:block;font-size:14px;font-weight:600;color:#2b1f1a;overflow-wrap:anywhere}
.amj-passport-section{margin:22px 0;break-inside:avoid}
.amj-passport-section h2{font-family:Cormorant,Georgia,serif;font-size:22px;font-weight:600;letter-spacing:-.01em;color:#32251f;margin:0 0 10px;padding-bottom:6px;border-bottom:1px solid #e2d2b5}
.amj-passport-table{width:100%;border-collapse:collapse;font-size:12.5px;background:#fffdf9;border:1px solid #e6dbc9;border-radius:12px;overflow:hidden}
.amj-passport-table th{background:#f5ede0;color:#5f4d3b;font-weight:600;font-size:11px;letter-spacing:.05em;text-transform:uppercase;padding:10px 10px;border-bottom:1px solid #e2d4be;text-align:left}
.amj-passport-table td{padding:10px 10px;border-bottom:1px solid #efe6d8;vertical-align:middle;color:#32251f}
.amj-passport-table tr:last-child td{border-bottom:0}
.amj-passport-lot{display:inline-block;padding:2px 8px;border-radius:6px;border:1px solid #d8be8a;background:#fbf5e8;color:#5f4314;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:600}
.amj-passport-empty{padding:14px 16px;border:1px dashed #d8c8b0;border-radius:12px;background:#fcf9f3;color:#6d5f57;font-size:12.5px;margin:0}
.amj-passport-care-card{padding:16px 18px;margin:0 0 12px;border:1px solid #e6dbc9;border-left:3px solid #c5a059;border-radius:12px;background:#fffdf9;break-inside:avoid}
.amj-passport-care-card h3{margin:0 0 8px;font-size:14px;font-weight:600;color:#4a3525}
.amj-passport-care-card ul{margin:0;padding-left:18px}
.amj-passport-care-card li{margin:0 0 6px;line-height:1.6;color:#3b2e28}
.amj-passport-care-card li:last-child{margin-bottom:0}
.amj-passport-footer-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:22px;break-inside:avoid}
.amj-passport-box{padding:15px 17px;border:1px solid #e4d6c3;border-radius:12px;background:#faf5eb}
.amj-passport-box span{display:block;font-size:10.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#8b6420;margin-bottom:4px}
.amj-passport-box strong{display:block;font-size:14px;color:#2b1f1a;margin-bottom:4px}
.amj-passport-box p{margin:0;font-size:12px;line-height:1.55;color:#635449}
.amj-passport-sign{margin-top:24px;padding-top:14px;border-top:1px solid #e6dbc9;display:flex;justify-content:space-between;align-items:flex-end;gap:18px;flex-wrap:wrap;font-size:12px;color:#6d5f57;break-inside:avoid}
.amj-passport-sign strong{display:block;color:#32251f;font-size:13px}
@media(max-width:600px){.amj-passport-grid,.amj-passport-footer-grid{grid-template-columns:minmax(0,1fr)}}
</style>`;

export function renderPatientPassportBody(data){
 const productsHtml=data.products.length
  ?`<table class="amj-passport-table"><thead><tr><th>Produto aplicado</th><th>Marca</th><th>Quantidade</th><th>Código do Lote</th><th>Validade</th></tr></thead><tbody>${data.products.map(item=>`<tr><td><strong>${esc(item.productName)}</strong></td><td>${esc(item.brand||'Uso clínico')}</td><td>${esc(fmtQty(item.quantity,item.unit))}</td><td><span class="amj-passport-lot">${esc(item.lotCode)}</span></td><td>${esc(shortDay(item.expiry))}</td></tr>`).join('')}</tbody></table>`
  :'<p class="amj-passport-empty">Procedimento registrado sem lotes de aplicação vinculados neste resumo.</p>';

 const careHtml=data.careGuides.map(guide=>`<article class="amj-passport-care-card"><h3>${esc(guide.title)}</h3><ul>${guide.tips.map(tip=>`<li>${esc(tip)}</li>`).join('')}</ul></article>`).join('');

 const returnCopy=data.expectedReturn
  ?`<strong>${data.expectedReturn.status==='agendado'?'Retorno agendado':'Revisão prevista'}: ${esc(data.expectedReturn.dateShort)}${data.expectedReturn.time?` às ${esc(data.expectedReturn.time)}`:''}</strong><p>${esc(data.expectedReturn.dateLong)}. Caso precise ajustar o melhor horário, fale conosco.</p>`
  :'<strong>Acompanhamento personalizado</strong><p>A revisão será alinhada conforme a evolução natural do seu procedimento e orientação em consultório.</p>';

 return `${PASSPORT_EMBED_STYLE}<div class="amj-passport">
  <p class="amj-passport-eyebrow">Passaporte Pós-Procedimento · Rastreabilidade &amp; Cuidados</p>
  <p class="amj-passport-subtitle">Registro individual entregue à paciente com a identificação dos produtos utilizados e orientações pós-atendimento.</p>
  <section class="amj-passport-grid" aria-label="Identificação do atendimento">
   <div><span>Paciente</span><strong>${esc(data.patientName)}</strong></div>
   <div><span>Data do atendimento</span><strong>${esc(data.visitDateLong)}</strong></div>
   <div class="amj-passport-wide"><span>Procedimento realizado</span><strong>${esc(data.procedureLabel)}</strong></div>
   <div class="amj-passport-wide"><span>Profissional responsável</span><strong>${esc(data.professionalLabel)}</strong></div>
  </section>
  <section class="amj-passport-section" aria-labelledby="passport-lots-heading">
   <h2 id="passport-lots-heading">Rastreabilidade Sanitária dos Produtos Aplicados</h2>
   ${productsHtml}
  </section>
  <section class="amj-passport-section" aria-labelledby="passport-care-heading">
   <h2 id="passport-care-heading">Guia Personalizado de Cuidados Pós-Procedimento</h2>
   ${careHtml}
  </section>
  <div class="amj-passport-footer-grid">
   <section class="amj-passport-box"><span>Revisão e Retorno</span>${returnCopy}</section>
   <section class="amj-passport-box"><span>Contato Profissional</span><strong>${esc(data.isRayane?data.clinicName:`${data.clinicName} · Estética Avançada`)}</strong><p>${data.isRayane?esc([data.professionalBrand?.whatsapp?'WhatsApp '+formatPhoneBR(data.professionalBrand.whatsapp):'',data.professionalBrand?.instagram||''].filter(Boolean).join(' · ')||'Atendimento e acompanhamento pós-procedimento pelos canais oficiais.'):'anamariajacob.com.br<br>Atendimento e acompanhamento pós-procedimento pelos canais oficiais da clínica.'}</p></section>
  </div>
  <footer class="amj-passport-sign">
   <div><strong>${esc(data.isRayane?data.professionalLabel:OFFICIAL_PROFESSIONAL)}</strong><span>${esc(data.isRayane?(data.professionalBrand?.specialty||'Responsável pelo Atendimento · Estética Avançada'):'Responsável Técnica · Estética Avançada')}</span></div>
   <div><span>Emitido em ${esc(data.visitDateShort)}</span></div>
  </footer>
 </div>`;
}

export function renderPatientPassportHTML(state,options={}){
 const data=state&&state.title===PASSPORT_TITLE&&Array.isArray(state.careGuides)?state:buildPatientPassportData(state,options);
 const isRayane=Boolean(data.isRayane);
 const logo=esc(new URL(isRayane?'./assets/logo-rayane.png':'./assets/logo.png',import.meta.url).href);
 const font=esc(new URL('./assets/Poppins-Regular.ttf',import.meta.url).href);
 const serif=esc(new URL('./assets/CormorantGaramond.ttf',import.meta.url).href);
 const body=renderPatientPassportBody(data);
 const legalNote=data.connected
  ?'Certificado informativo de rastreabilidade sanitária e orientações pós-procedimento para guarda da paciente.'
  :'Demonstração local com dados fictícios. Sem validade de documento clínico ou sanitário.';
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(PASSPORT_TITLE)} — ${esc(data.patientName)}</title><style>
 @font-face{font-family:Poppins;src:url("${font}") format("truetype");font-display:swap}
 @font-face{font-family:Cormorant;src:url("${serif}") format("truetype");font-display:swap}
 *{box-sizing:border-box}
 body{font:13.5px/1.7 Poppins,"Segoe UI",sans-serif;color:#32251f;background:#faf7f2;margin:0;padding:24px}
 .passport-sheet{width:100%;max-width:820px;margin:0 auto;padding:34px 38px;background:#fffdf9;border:1px solid #e5d8c5;border-top:4px solid ${isRayane?'#8c6245':'#c5a059'};border-radius:20px;box-shadow:0 10px 36px rgba(50,37,31,.06)}
 .passport-header{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;padding-bottom:20px;margin-bottom:18px;border-bottom:1px solid #e5d8c7}
 .passport-brand{position:relative;display:block;overflow:hidden;aspect-ratio:${isRayane?'2.06':'1.52'};width:${isRayane?'210px':'176px'};max-width:100%;flex:none}
 .passport-brand img{${isRayane?'width:100%;height:100%;object-fit:contain;display:block':'position:absolute;width:142%;max-width:none;height:auto;left:-22%;top:-13%;margin:0'}}
 .passport-heading{min-width:0;flex:1}
 .passport-heading h1{font-family:Cormorant,Georgia,serif;font-size:clamp(26px,3.8vw,34px);font-weight:600;line-height:1.15;letter-spacing:-.02em;margin:0;color:#32251f}
 .passport-note{margin:20px 0 0;padding:12px 15px;border-radius:10px;background:#f7f0e2;border:1px solid #e4d4b6;color:#6c4f1c;font-size:11.5px;line-height:1.6}
 .print-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}
 #print{font:600 14px/1.4 Poppins,"Segoe UI",sans-serif;min-height:46px;padding:11px 22px;border:1px solid #32251f;border-radius:12px;background:#32251f;color:#fffdf9;cursor:pointer}
 #print:focus-visible{outline:3px solid #8b6420;outline-offset:3px}
 @media(max-width:600px){body{padding:12px}.passport-sheet{padding:22px 18px;border-radius:16px}.passport-brand{width:${isRayane?'172px':'148px'}}.print-actions #print{width:100%}}
 @media print{@page{size:A4;margin:11mm}body{background:#fff;padding:0;font-size:11.5px}.passport-sheet{max-width:none;padding:0;border:0;border-top:3px solid ${isRayane?'#8c6245':'#c5a059'};padding-top:10px;border-radius:0;box-shadow:none}.print-actions{display:none!important}.passport-note{background:#fff;border-color:${isRayane?'#8c6245':'#c5a059'}}thead{display:table-header-group}tr,img{break-inside:avoid}}
 </style></head><body><main class="passport-sheet"><header class="passport-header"><span class="passport-brand"><img src="${logo}" alt="${esc(isRayane?(data.professionalBrand?.brandName||'Dra. Rayane Morais'):'Ana Maria Jacob — Estética Avançada')}"></span><div class="passport-heading"><h1>${esc(PASSPORT_TITLE)}</h1></div></header>${body}<p class="passport-note">${esc(legalNote)}</p><div class="print-actions"><button id="print" type="button">Imprimir / salvar PDF</button></div></main></body></html>`;
}

export function openPatientPassportPrint(state,options={}){
 const data=state&&state.title===PASSPORT_TITLE&&Array.isArray(state.careGuides)?state:buildPatientPassportData(state,options);
 const w=window.open('','_blank');
 if(!w)throw Error('Permita a abertura da janela para imprimir ou salvar o certificado em PDF.');
 try{w.opener=null;}catch{}
 w.document.open();
 w.document.write(renderPatientPassportHTML(data));
 w.document.close();
 const btn=w.document.getElementById('print');
 if(btn)btn.onclick=()=>w.print();
 return w;
}

function passportSlug(name,date){
 const clean=fold(name).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'paciente';
 const day=/^\d{4}-\d{2}-\d{2}$/.test(String(date||''))?date:'registro';
 return `passaporte-pos-procedimento-${clean}-${day}.html`;
}

export function openPatientPassportModal(state,options={}){
 const data=buildPatientPassportData(state,options);
 const body=renderPatientPassportBody(data);
 const modal=featureDialog({
  title:PASSPORT_TITLE,
  wide:true,
  submitLabel:'Fechar',
  html:`<div class="document-readonly">${body}</div><div class="feature-actions"><button type="button" class="primary" data-passport-print>Imprimir / salvar PDF</button><button type="button" class="secondary" data-passport-download>Baixar certificado HTML</button></div><p class="small-label">Na janela de impressão do navegador ou celular, escolha “Salvar como PDF” (formato A4 ou A5) para enviar o cartão à paciente pelo WhatsApp.</p>`,
  onSubmit:()=>{},
 });
 modal.querySelector('.dialog-actions [data-close]')?.remove();
 modal.querySelector('[data-passport-print]').onclick=()=>{
  try{openPatientPassportPrint(data);}
  catch(error){
   modal.querySelector('.error').textContent=error.message;
   options.notify?.(error.message,true);
  }
 };
 modal.querySelector('[data-passport-download]').onclick=()=>{
  const html=renderPatientPassportHTML(data).replace('<button id="print" type="button">Imprimir / salvar PDF</button>','<p>Use o menu do navegador (Imprimir → Salvar como PDF) para gerar o PDF.</p>');
  downloadFile(new Blob([html],{type:'text/html;charset=utf-8'}),passportSlug(data.patientName,data.visitDate));
 };
 return modal;
}
