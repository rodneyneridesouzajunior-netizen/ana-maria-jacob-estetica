// Proteção contra clickjacking: o app nunca roda dentro de outra página.
if(typeof window!=='undefined'&&window.top!==window.self){document.documentElement.style.display='none';try{window.top.location.replace(window.location.href);}catch{}throw new Error('Aplicativo bloqueado dentro de outra página.');}
import {loadClinicAuth} from './integration/auth-loader.mjs';
import {createSessionBridge} from './integration/session.mjs';
import {errorMessage} from './integration/errors.mjs';
import {createCloudStore} from './cloud-store.mjs';
import {activeWorkspace} from './recycle-bin.mjs';
import {configureRuntimeStore} from './runtime-store.mjs';
import {createClinicalBridgeService} from './clinical-bridge-service.mjs';
import {configureClinicalBridge,clearClinicalBridge,getClinicalBridge} from './clinical-bridge-runtime.mjs';
import {passwordStepHTML,enrollStepHTML,checkedPassword} from './first-access.mjs';
import {configureAccount,clearAccount} from './current-account.mjs';
const shell=document.querySelector('.app'),content=document.getElementById('content');
const gate=document.createElement('section');gate.className='connected-gate';gate.setAttribute('aria-label','Acesso ao aplicativo da clínica');
document.body.prepend(gate);shell.hidden=true;
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let auth,bridge,store,started=false,busy=false;
const message=text=>{const el=gate.querySelector('[data-login-status]');if(el)el.textContent=text;};
const dualBrandHeader='<div class="connected-dual-brands" aria-label="Consultórios integrados"><div class="connected-brand-slot connected-brand-ana"><img src="assets/logo.png" alt="Dra. Ana Maria Jacob — Estética Avançada"></div><span class="connected-brand-sep" aria-hidden="true"></span><div class="connected-brand-slot connected-brand-rayane"><img src="assets/logo-rayane.png" alt="Dra. Rayane Morais — Harmonização Facial e Estética Regenerativa"></div></div>';
const base=body=>`<div class="connected-card">${dualBrandHeader}<p class="eyebrow">ÁREA PRIVADA · CONSULTÓRIOS INTEGRADOS</p>${body}<p data-login-status role="status" aria-live="polite"></p><div class="connected-links"><a href="https://anamariajacob.com.br/">Site Dra. Ana</a><span aria-hidden="true">·</span><a href="https://anamariajacob.com.br/?prof=rayane">Site Dra. Rayane</a><span aria-hidden="true">·</span><a href="https://anamariajacob.com.br/app/guia/" target="_blank" rel="noopener noreferrer">Guia</a></div></div>`;
function invalidate(){clearAccount();clearClinicalBridge();window.dispatchEvent(new Event('amj:connection-invalidated'));shell.hidden=true;gate.hidden=false;gate.innerHTML=base('<h1>Acesso encerrado</h1><p>Os dados privados foram retirados desta tela.</p><button class="primary" data-login-reload>Entrar novamente</button>');}
async function ready(){
  if(started){location.reload();return;}
  bridge=createSessionBridge(auth);
  store=createCloudStore({session:bridge,onInvalidated:invalidate,onStatus:state=>{
    const daily=document.querySelector('[data-cloud-daily-status]');if(daily){daily.dataset.kind=state.kind;daily.textContent=state.kind==='saved'?'Alterações salvas':state.kind==='saving'?'Salvando…':state.kind==='locked'?'Entre novamente para continuar':state.pending?'Salvamento precisa de conferência · abra Conta e suporte':state.kind==='error'||state.kind==='conflict'?state.message:'Conferindo salvamento…';}
    const status=document.querySelector('[data-cloud-status]');if(status){status.textContent=state.message;status.dataset.kind=state.kind;}
    document.querySelector('[data-cloud-resolve]')?.toggleAttribute('hidden',!state.pending||state.canDiscardPending);
    document.querySelector('[data-cloud-conflict]')?.toggleAttribute('hidden',!state.canDiscardPending);
    const recovery=document.querySelector('[data-cloud-reconcile]');
    if(recovery){recovery.hidden=!state.canReconcilePending;recovery.title=state.reconciliationBlockedReason||'Conferir alterações de outros aparelhos e reaplicar a gravação recusada.';}
  }});
  try{await store.load();}catch(error){store.dispose();bridge.destroy();gate.innerHTML=base('<h1>Conexão ainda não confirmada</h1><p>'+escape(error.message)+'</p><button class="primary" data-login-reload>Conferir conexão novamente</button>');return;}
  // Quem entrou: só o identificador, o e-mail e a troca da própria senha ficam disponíveis ao aplicativo.
  try{const access=await bridge.requireReady(),session=await auth.getSession();configureAccount({userId:access.userId,email:session?.user?.email||'',updatePassword:password=>auth.updatePassword(password)});}catch{clearAccount();}
  configureClinicalBridge(createClinicalBridgeService({session:bridge}));
  configureRuntimeStore(store);started=true;gate.hidden=true;shell.hidden=false;
  await import('./app.mjs');
}
async function show(){
  const next=await auth.getNextStep(),email=next.session?.user?.email||'';
  if(next.step==='ready'){await ready();return;}
  // Conta nova: primeiro cria a própria senha, depois liga o autenticador pelo QR code.
  if(next.step==='password'){gate.innerHTML=base(passwordStepHTML(email));return;}
  let enrollment=null;
  if(next.step==='enroll'){enrollment=await auth.beginEnrollment();if(!enrollment.alreadyEnrolled){gate.innerHTML=base(enrollStepHTML(enrollment,email));return;}}
  if(next.step==='challenge'||enrollment?.alreadyEnrolled)gate.innerHTML=base('<h1>Confirme o autenticador</h1><form data-login="mfa"><label class="field">Código de 6 dígitos<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><button class="primary" type="submit">Confirmar acesso</button><button class="subtle" type="button" data-login-exit>Trocar conta</button></form>');
  else gate.innerHTML=base('<h1>Entrar na clínica</h1><p>Entre com o e-mail e a senha da sua conta individual.</p><form data-login="password" method="post" action="#"><label class="field">E-mail da clínica<input name="email" type="email" autocomplete="username" required value="'+escapeAttr(rememberedEmail())+'"></label><label class="field">Senha<input name="password" type="password" autocomplete="current-password" required></label><button class="primary" type="submit">Entrar com segurança</button></form>');
}

// Lembra o acesso: o e-mail fica neste aparelho e a senha vai para o gerenciador de senhas do navegador.
const EMAIL_KEY='amj.clinica.ultimo-email';
function rememberedEmail(){try{return localStorage.getItem(EMAIL_KEY)||'';}catch{return '';}}
function escapeAttr(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
async function rememberLogin(email,password){try{localStorage.setItem(EMAIL_KEY,email);}catch{}try{if(globalThis.PasswordCredential&&navigator.credentials?.store)await navigator.credentials.store(new PasswordCredential({id:email,password,name:'Ana Maria Jacob · Clínica'}));}catch{}}
gate.addEventListener('submit',async event=>{const form=event.target.closest('[data-login]');if(!form)return;event.preventDefault();if(busy)return;busy=true;const values=new FormData(form),kind=form.dataset.login;let newPassword='';if(kind==='new-password'){try{newPassword=checkedPassword(values.get('password'),values.get('confirmation'));}catch(error){message(error.message);busy=false;return;}}form.inert=true;message(kind==='new-password'?'Salvando a sua senha…':'Conferindo o acesso…');try{if(kind==='mfa')await auth.verifyChallenge(String(values.get('code')));else if(kind==='new-password')await auth.updatePassword(newPassword);else if(kind==='enroll')await auth.verifyEnrollment(String(values.get('code')));else{const email=String(values.get('email')),password=String(values.get('password'));await auth.signIn(email,password);await rememberLogin(email,password);}form.reset();await show();}catch(error){for(const field of form.querySelectorAll('input[type="password"]'))field.value='';message(errorMessage(error));}finally{busy=false;form.inert=false;}});
gate.addEventListener('click',async event=>{if(event.target.closest('[data-login-reload]'))location.reload();if(event.target.closest('[data-login-exit]')&&!busy){busy=true;try{try{await auth.signOut();}catch{/* o acesso local já foi fechado */}await show();}catch(error){gate.innerHTML=base('<h1>Não foi possível continuar</h1><p>'+escape(errorMessage(error))+'</p><button class="primary" data-login-reload>Tentar novamente</button>');}finally{busy=false;}}});
// Sai sozinho após 30 minutos sem uso. Nunca sai com gravação pendente ou alteração não salva.
const IDLE_MS=30*60*1000;let lastActivity=Date.now();
for(const type of ['pointerdown','keydown','wheel','touchstart','scroll'])addEventListener(type,()=>{lastActivity=Date.now();},{passive:true,capture:true});
async function checkIdle(){if(!bridge||shell.hidden||Date.now()-lastActivity<IDLE_MS)return;const service=getClinicalBridge(),pending=service?.getPendingLink?.();if(store?.isBusy()||service?.isLinkBusy?.()||pending&&!pending.rejected||!window.dispatchEvent(new Event('amj:before-sign-out',{cancelable:true}))){lastActivity=Date.now();return;}try{await bridge.signOut();}catch{invalidate();}}
setInterval(checkIdle,60*1000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void checkIdle();});
document.querySelector('[data-cloud-exit]')?.addEventListener('click',async()=>{const originalService=getClinicalBridge(),pending=originalService?.getPendingLink?.();if(store?.isBusy()||originalService?.isLinkBusy?.()||pending&&!pending.rejected){document.querySelector('[data-cloud-status]').textContent='Confira a gravação pendente antes de sair da conta.';return;}if(!window.dispatchEvent(new Event('amj:before-sign-out',{cancelable:true})))return;if(!confirm('Sair da conta e retirar os dados desta tela? Alterações não salvas serão descartadas.'))return;try{await bridge.signOut();}catch{invalidate();}});
document.querySelector('[data-cloud-resolve]')?.addEventListener('click',async()=>{try{await store.resolvePending();window.dispatchEvent(new Event('amj:cloud-refresh'));}catch(error){document.querySelector('[data-cloud-status]').textContent=error.message;}});
document.querySelector('[data-cloud-refresh]')?.addEventListener('click',()=>window.dispatchEvent(new Event('amj:cloud-refresh')));
document.querySelector('[data-cloud-conflict]')?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('amj:cloud-reload-request',{detail:{refresh:()=>store.refreshAfterConflict().then(activeWorkspace)}})));
document.querySelector('[data-cloud-reconcile]')?.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('amj:cloud-reconcile-request',{detail:{reconcile:()=>store.reconcilePending().then(activeWorkspace)}})));
gate.innerHTML=base('<h1>Preparando acesso seguro…</h1>');
try{auth=await loadClinicAuth();await auth.initialize();await show();}catch(error){gate.innerHTML=base('<h1>Não foi possível iniciar o acesso</h1><p>'+escape(errorMessage(error))+'</p><button class="primary" data-login-reload>Tentar novamente</button>');}
addEventListener('pagehide',()=>{clearClinicalBridge();store?.dispose();bridge?.destroy();auth?.destroy();},{once:true});
addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
