import {getDocumentsService,safeDocumentURL} from './documents-service.mjs';
import {escapeHTML as e} from './feature-ui.mjs';
import {requestActionCode} from './action-confirmation.mjs';
import {professionalBrand,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';

/** Link do WhatsApp com mensagem pronta. Sem nome do procedimento nem dado de saúde no texto. */
export function whatsappMessage(state,record,issue){
 const patient=(state.patients||[]).find(p=>p.id===record.patientId);
 const digits=String(patient?.phone||'').replace(/\D/g,'');
 if(digits.length<10||digits.length>13)throw Error('Cadastre o WhatsApp da paciente (com DDD) para enviar por aqui. Você ainda pode copiar o link.');
 const number=digits.length<=11?'55'+digits:digits;
 const first=String(patient.name||'').trim().split(/\s+/)[0]||'';
 const until=issue.expires_at?new Date(issue.expires_at).toLocaleDateString('pt-BR'):'';
 const url=safeDocumentURL(issue.public_url,{publicPage:true});
 const visit=(state.visits||[]).find(v=>v.id===record.visitId);
 const profId=visit?.professionalId||patient?.professionalId||DEFAULT_PROFESSIONAL_ID;
 const pb=profId&&profId!==DEFAULT_PROFESSIONAL_ID?professionalBrand(state,profId):null;
 const sender=pb&&pb.id!==DEFAULT_PROFESSIONAL_ID?'do atendimento da '+(pb.name||'Dra. Rayane Morais'):'da clínica Ana Maria Jacob';
 const text='Olá'+(first?', '+first:'')+'! Aqui é '+sender+'. Segue o link para você ler, preencher e assinar o seu documento antes do atendimento:\n'+url+'\n\nO link é pessoal'+(until?' e vale até '+until:'')+'. Por favor, não envie informações de saúde por aqui no WhatsApp.';
 return 'https://wa.me/'+number+'?text='+encodeURIComponent(text);
}

const statusLabel={issued:'Aguardando a paciente',processing:'Recebimento em conferência',received:'Recebido · aguardando revisão profissional',revoked:'Link revogado',expired:'Link expirado'};
/** Emissions are server records, separate from editable clinic drafts. */
export function openDocumentDelivery(record,{getState,notify=()=>{},service=getDocumentsService()}={}){
 if(!service)throw Error('Entre na área conectada para emitir o documento.');
 const dialog=document.createElement('dialog');dialog.className='feature-dialog wide';dialog.setAttribute('aria-label','Assinatura e original do documento');
 dialog.innerHTML=`<div class="dialog-top"><h2>${e(record.title)}</h2><button type="button" class="icon-button" data-delivery="close" aria-label="Fechar janela">×</button></div><p>Versão ${e(record.templateVersion)} · A emissão preserva o texto, a paciente e a consulta. Alterações futuras do modelo não reescrevem este documento.</p><p data-feedback role="status" aria-live="polite"></p><div data-emissions></div><form data-issue><label class="field">Validade do link<select name="days"><option value="3" selected>3 dias</option><option value="1">1 dia</option><option value="7">7 dias</option></select></label><label class="checkline"><input type="checkbox" name="reviewed" required> Conferi o texto, a paciente e a consulta antes de disponibilizar este documento.</label><button class="primary" type="submit">Gerar link para a paciente</button></form><div class="feature-actions"><button class="secondary" data-delivery="refresh" type="button">Atualizar recebimento</button><button class="secondary" data-delivery="retry" type="button" hidden>Reenviar mesma operação</button></div><p class="small-label">O link permite ler e responder somente este documento. Compartilhe apenas com a paciente. O documento recebido fica associado a esta consulta. O recebimento não substitui a revisão da profissional.</p>`;
 document.body.append(dialog);dialog.showModal();let busy=false,closed=false,issues=[],revokeTarget=null;
 const feedback=(message,error=false)=>{if(closed)return;const n=dialog.querySelector('[data-feedback]');n.textContent=message;n.className=error?'error':'';notify(message,error);};
 const lock=value=>{busy=value;const pending=!!service.getPending();dialog.querySelectorAll('button,input,select').forEach(b=>b.disabled=value);dialog.querySelectorAll('[data-delivery=revoke],[data-delivery=revoke-confirm],[data-delivery=revoke-cancel]').forEach(b=>b.disabled=value||pending);dialog.querySelector('[data-delivery=retry]').hidden=!pending;};
 const current=()=>{if(closed||!dialog.isConnected)throw Error('A janela foi fechada. Reabra os documentos.');const d=getState().documentResponses.find(d=>d.id===record.id);if(!d||d.patientId!==record.patientId||d.visitId!==record.visitId)throw Error('O contexto do documento mudou. Abra a consulta novamente.');return d;};
 function render(){dialog.querySelector('[data-emissions]').innerHTML=issues.length?issues.map(issue=>`<article class="card card-body" data-issue-id="${e(issue.id)}"><span class="badge ${issue.status==='received'?'green':'rose'}">${e(statusLabel[issue.status]||issue.status)}</span><p>Emissão ${e(issue.id.slice(0,8))} · validade ${e(new Date(issue.expires_at).toLocaleString('pt-BR'))}</p>${issue.received_at?`<p>Recebido em ${e(new Date(issue.received_at).toLocaleString('pt-BR'))}</p>`:''}<div class="feature-actions">${issue.public_url?`<button class="primary" type="button" data-delivery="whatsapp" data-id="${e(issue.id)}">Enviar pelo WhatsApp</button><button class="secondary" type="button" data-delivery="copy" data-id="${e(issue.id)}">Copiar link da paciente</button><button class="subtle" type="button" data-delivery="open" data-id="${e(issue.id)}">Abrir documento</button>`:''}${issue.received_at?`<button class="secondary" type="button" data-delivery="pdf" data-id="${e(issue.id)}">Abrir PDF original</button>`:''}${['issued','processing','received'].includes(issue.status)&&revokeTarget!==issue.id?`<button class="subtle" type="button" data-delivery="revoke" data-id="${e(issue.id)}">Revogar este link</button>`:''}</div>${revokeTarget===issue.id?`<div class="note-box" role="group" aria-label="Confirmação de revogação"><p><strong>Revogar este link?</strong> A paciente não poderá mais abri-lo. O original já recebido, se houver, continuará preservado.</p><div class="feature-actions"><button class="primary" type="button" data-delivery="revoke-confirm" data-id="${e(issue.id)}">Confirmar revogação</button><button class="secondary" type="button" data-delivery="revoke-cancel" data-id="${e(issue.id)}">Cancelar</button></div></div>`:''}${issue.status==='received'?`<a class="subtle" href="#paciente/${e(record.patientId)}/${e(record.visitId)}/documentos">Ver documentos da consulta →</a>`:''}</article>`).join(''):'<p class="note-box">Este documento ainda não possui emissão para a paciente.</p>';}
 async function refresh(){current();const result=await service.list(record.id);current();if(!Array.isArray(result.issues)||result.issues.some(i=>i.document_id!==record.id||i.patient_id!==record.patientId||i.visit_id!==record.visitId))throw Error('A lista de emissões não foi confirmada.');issues=result.issues;revokeTarget=null;render();}
 async function run(fn){if(busy||closed)return;lock(true);try{current();await fn();}catch(error){feedback(error.message,true);}finally{if(!closed)lock(false);}}
 const unsubscribe=service.session.subscribe(()=>{closed=true;dialog.close();});
 dialog.addEventListener('close',()=>{closed=true;unsubscribe?.();dialog.remove();},{once:true});
 dialog.addEventListener('cancel',event=>{if(busy||service.getPending()){event.preventDefault();feedback('Confira a gravação pendente antes de fechar.',true);}});
 dialog.querySelector('form').addEventListener('submit',event=>{event.preventDefault();const f=new FormData(event.target);void run(async()=>{if(!f.has('reviewed'))throw Error('Confira o documento antes de emitir.');const d=current();const result=await service.issue({document_id:d.id,expected_revision:getState().revision,expires_in_days:Number(f.get('days'))});await refresh();feedback('Link confirmado no servidor. Use Copiar link da paciente para compartilhar.');return result;});});
 dialog.addEventListener('click',event=>{const button=event.target.closest('[data-delivery]');if(!button||busy)return;const action=button.dataset.delivery,issue=issues.find(i=>i.id===button.dataset.id);
  if(action==='close'){if(service.getPending())return feedback('Reenvie a mesma operação antes de fechar.',true);dialog.close();return;}
  void run(async()=>{
   if(action==='refresh'){await refresh();feedback('Recebimento atualizado pelo servidor.');}
   if(action==='retry'){await service.retry();await refresh();feedback('Gravação confirmada.');}
   if(action==='whatsapp'){const message=whatsappMessage(getState(),record,issue);window.open(message,'_blank','noopener,noreferrer');feedback('WhatsApp aberto com a mensagem pronta. Confira e toque em enviar.');}
   else if(action==='copy'){await navigator.clipboard.writeText(safeDocumentURL(issue.public_url,{publicPage:true}));feedback('Link copiado. Envie somente à paciente.');}
   if(action==='open'||action==='pdf'){const original=action==='pdf'?await service.openPDF(issue.id):null;current();if(original&&(original.issue?.id!==issue.id||!/^[a-f0-9]{64}$/.test(original.pdf?.sha256||'')))throw Error('O original esperado não foi confirmado.');const url=safeDocumentURL(action==='pdf'?original.pdf.url:issue.public_url,{publicPage:action==='open'});const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';a.click();}
   if(['revoke','revoke-confirm','revoke-cancel'].includes(action)){
    if(service.getPending())throw Error('Confira a gravação pendente antes de alterar esta revogação.');
    if(!issue||!['issued','processing','received'].includes(issue.status))throw Error('A emissão não está disponível para revogação.');
    if(action==='revoke'){revokeTarget=issue.id;render();dialog.querySelector('[data-delivery=revoke-cancel]')?.focus();return;}
    if(revokeTarget!==issue.id)throw Error('Confira a emissão e confirme a revogação novamente.');
    if(action==='revoke-cancel'){revokeTarget=null;render();dialog.querySelector(`[data-delivery="revoke"][data-id="${issue.id}"]`)?.focus();return;}
    await requestActionCode(['Revogar o link deste documento']);current();await service.revoke(issue.id);await refresh();feedback('Link revogado. Histórico preservado.');
   }
  });
 });
 void run(refresh);return dialog;
}
