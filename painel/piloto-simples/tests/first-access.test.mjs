// Primeiro acesso de uma conta nova no aplicativo: criar a própria senha,
// ligar o autenticador pelo QR code e, depois, trocar a senha quando quiser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {MIN_PASSWORD,checkedPassword,qrSource,passwordStepHTML,enrollStepHTML,changePasswordHTML,mountChangePassword} from '../first-access.mjs';
import {errorMessage} from '../integration/errors.mjs';
import {currentAccount,clearAccount} from '../current-account.mjs';
const require=createRequire(new URL('../../../../../skinpro-analise/test-tools/package.json',import.meta.url));
const {JSDOM}=require('jsdom');
const tick=async(turns=6)=>{for(let i=0;i<turns;i++)await new Promise(resolve=>setImmediate(resolve));};
const SVG='data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><rect width="2" height="2" fill="#ffffff"/><rect width="1" height="1" fill="#000000"/></svg>';

test('senha nova: mínimo de 12 caracteres e as duas digitações iguais',()=>{
 assert.equal(MIN_PASSWORD,12);
 assert.throws(()=>checkedPassword('curta','curta'),/pelo menos 12/);
 assert.throws(()=>checkedPassword('senha-bem-comprida','senha-bem-comprid4'),/iguais/);
 assert.throws(()=>checkedPassword(undefined,undefined),/pelo menos 12/);
 assert.equal(checkedPassword('  senha com espaço  ','  senha com espaço  '),'  senha com espaço  ','a senha não é alterada nem aparada');
});

test('QR code: o SVG do servidor é recodificado e qualquer outra origem é recusada',()=>{
 const safe=qrSource(SVG);
 assert.ok(safe.startsWith('data:image/svg+xml;charset=utf-8,%3Csvg'));assert.equal(/[<#"\s]/.test(safe.slice(safe.indexOf(',')+1)),false,'sem "#" cru, que cortaria a imagem');
 assert.equal(decodeURIComponent(safe.slice(safe.indexOf(',')+1)),SVG.slice(SVG.indexOf(',')+1));
 assert.equal(qrSource(safe),safe,'já codificado fica como está');
 assert.equal(qrSource('data:image/png;base64,iVBORw0KGgo='),'data:image/png;base64,iVBORw0KGgo=');
 for(const bad of ['','https://exemplo.test/qr.png','javascript:alert(1)','data:text/html,<script>alert(1)</script>','data:image/png;base64,@@@',null])assert.throws(()=>qrSource(bad),/QR code/);
});

test('telas do primeiro acesso escapam o e-mail e a chave, e nunca pré-preenchem senha',()=>{
 const hostile='"><img src=x onerror=alert(1)>@exemplo.test';
 const password=passwordStepHTML(hostile);
 assert.match(password,/data-login="new-password"/);assert.match(password,/Passo 1 de 2/);assert.equal(password.includes('<img src=x'),false);
 assert.equal((password.match(/autocomplete="new-password"/g)||[]).length,2);assert.equal(/type="password"[^>]*value=/.test(password),false);
 const enroll=enrollStepHTML({qrCode:SVG,secret:'ABC<DEF'},hostile);
 assert.match(enroll,/data-login="enroll"/);assert.match(enroll,/Passo 2 de 2/);assert.match(enroll,/class="first-access-qr" src="data:image\/svg\+xml;charset=utf-8,%3Csvg/);
 assert.ok(enroll.includes('ABC&lt;DEF'));assert.equal(enroll.includes('<img src=x'),false);
 const resumed=enrollStepHTML({resumed:true,qrCode:'',secret:''});
 assert.equal(resumed.includes('first-access-qr'),false);assert.match(resumed,/Recomeçar/);
 assert.throws(()=>enrollStepHTML({qrCode:'https://exemplo.test/qr.png'}),/QR code/);
});

test('mensagens de erro do primeiro acesso são simples e nunca repetem o texto do servidor',()=>{
 const wrapped=code=>Object.assign(Error('interno'),{code,cause:{message:'detalhe técnico secreto',status:400}});
 for(const code of ['weak_password','password_update_failed','invalid_invite','enrollment_failed','enrollment_missing','factor_cleanup_failed','invalid_totp_code']){
  const text=errorMessage(wrapped(code));assert.ok(text.length>20,code);assert.equal(text.includes('secreto'),false,code);assert.notEqual(text,errorMessage(wrapped('codigo_desconhecido')),code);
 }
});

test('trocar minha senha: valida antes de enviar, limpa os campos e não guarda a senha',async t=>{
 const dom=new JSDOM('<!doctype html><body><main></main></body>'),w=dom.window,saved=Object.getOwnPropertyDescriptor(globalThis,'FormData');
 Object.defineProperty(globalThis,'FormData',{value:w.FormData,configurable:true,writable:true});
 t.after(()=>{if(saved)Object.defineProperty(globalThis,'FormData',saved);else delete globalThis.FormData;w.close();});
 const host=w.document.querySelector('main');host.innerHTML=changePasswordHTML();
 const form=host.querySelector('[data-change-password]'),status=()=>host.querySelector('[data-change-password-status]').textContent,sent=[];let fail=false;
 const dispose=mountChangePassword(host,{updatePassword:async password=>{sent.push(password);if(fail)throw Object.assign(Error('x'),{code:'password_update_failed'});},describeError:errorMessage});
 const submit=async(a,b)=>{form.elements.password.value=a;form.elements.confirmation.value=b;form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();};
 await submit('curta','curta');assert.match(status(),/pelo menos 12/);assert.deepEqual(sent,[]);
 await submit('senha-nova-segura-1','senha-nova-segura-2');assert.match(status(),/iguais/);assert.deepEqual(sent,[]);
 await submit('senha-nova-segura-1','senha-nova-segura-1');assert.deepEqual(sent,['senha-nova-segura-1']);assert.match(status(),/Senha trocada/);
 assert.equal(form.elements.password.value,'');assert.equal(form.elements.confirmation.value,'');assert.equal(form.inert,false);
 fail=true;await submit('outra-senha-segura-9','outra-senha-segura-9');assert.match(status(),/Não foi possível salvar a senha/);assert.equal(form.elements.password.value,'');
 dispose();await submit('depois-de-desmontar-1','depois-de-desmontar-1');assert.equal(sent.length,2,'formulário desmontado não envia mais nada');
 assert.equal(mountChangePassword(host,{})(),undefined,'sem função de troca, nada é ligado');
});

test('porta de entrada: conta convidada cria a senha, liga o autenticador e só então segue para a clínica',async t=>{
 const dom=new JSDOM('<!doctype html><body><div class="app"><main id="content"></main></div></body>',{url:'https://anamariajacob.com.br/painel/piloto-simples/connected.html'}),w=dom.window;
 const names=['window','document','localStorage','sessionStorage','location','navigator','FormData','Event','CustomEvent','addEventListener','removeEventListener','dispatchEvent','fetch','setInterval','confirm','supabase','AMJAuth','history'];
 const saved=new Map(names.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 const calls=[];let step='password',pendingEnrollment=false;
 const session={access_token:'sintetico',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'22222222-2222-4222-8222-222222222222',email:'nova.profissional@exemplo.test'}};
 const controller={client:{auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}},
  async initialize(){calls.push('initialize');return {session,linkType:'invite',requiresPassword:true};},
  async getSession(){return step==='login'?null:session;},
  async getNextStep(){return step==='login'?{step,session:null}:step==='ready'?{step,session,aal:{currentLevel:'aal2'}}:{step,session,aal:{currentLevel:'aal1'}};},
  async signIn(){calls.push('signIn');},
  async updatePassword(password){calls.push(['updatePassword',password]);if(password.length<12)throw Object.assign(Error('fraca'),{code:'weak_password'});step='enroll';},
  async beginEnrollment(){calls.push('beginEnrollment');pendingEnrollment=true;return {alreadyEnrolled:false,resumed:false,factorId:'f1',qrCode:SVG,secret:'SEGREDO2345'};},
  async verifyEnrollment(code){calls.push(['verifyEnrollment',code]);if(!pendingEnrollment)throw Object.assign(Error('sem cadastro'),{code:'enrollment_missing'});if(code!=='123456')throw Object.assign(Error('código'),{code:'invalid_totp_code'});step='ready';},
  async verifyChallenge(){calls.push('verifyChallenge');},
  async signOut(){calls.push('signOut');step='login';},
  destroy(){},
 };
 const globals={window:w,document:w.document,localStorage:w.localStorage,sessionStorage:w.sessionStorage,location:w.location,navigator:w.navigator,FormData:w.FormData,Event:w.Event,CustomEvent:w.CustomEvent,history:w.history,
  addEventListener:w.addEventListener.bind(w),removeEventListener:w.removeEventListener.bind(w),dispatchEvent:w.dispatchEvent.bind(w),confirm:()=>true,setInterval:()=>0,
  fetch:async()=>{calls.push('fetch');throw Error('rede desligada neste cenário');},supabase:{createClient(){throw Error('o SDK real não é usado neste cenário');}},AMJAuth:{createController:()=>controller}};
 for(const[key,value]of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
 t.after(()=>{clearAccount();for(const[key,descriptor]of saved){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}w.close();});
 await import('../connected-bootstrap.mjs');await tick();
 const gate=w.document.querySelector('.connected-gate'),shell=w.document.querySelector('.app'),status=()=>gate.querySelector('[data-login-status]').textContent;
 const submit=async values=>{const form=gate.querySelector('form[data-login]');for(const[name,value]of Object.entries(values))form.elements[name].value=value;form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(12);};
 // Passo 1: criar a senha. Nada da clínica aparece antes do fim.
 assert.equal(shell.hidden,true);assert.match(gate.innerHTML,/Crie a sua senha/);assert.ok(gate.textContent.includes('nova.profissional@exemplo.test'));
 await submit({password:'curta',confirmation:'curta'});
 assert.match(status(),/pelo menos 12/);assert.equal(calls.some(c=>c[0]==='updatePassword'),false,'senha fraca nem chega a ser enviada');
 await submit({password:'senha-da-nova-colega-1',confirmation:'senha-diferente-000000'});assert.match(status(),/iguais/);
 await submit({password:'senha-da-nova-colega-1',confirmation:'senha-da-nova-colega-1'});
 assert.deepEqual(calls.find(c=>c[0]==='updatePassword'),['updatePassword','senha-da-nova-colega-1']);
 // Passo 2: QR code do autenticador.
 assert.match(gate.innerHTML,/Ligue o seu autenticador/);assert.ok(gate.querySelector('img.first-access-qr').getAttribute('src').startsWith('data:image/svg+xml;charset=utf-8,%3Csvg'));
 assert.ok(gate.textContent.includes('SEGREDO2345'));assert.equal(gate.innerHTML.includes('senha-da-nova-colega-1'),false,'a senha nunca volta para a tela');
 await submit({code:'000000'});assert.match(status(),/não confere|expirou/);assert.match(gate.innerHTML,/Ligue o seu autenticador/);
 assert.equal(shell.hidden,true);assert.equal(calls.includes('fetch'),false,'nenhum dado da clínica é pedido antes do autenticador');
 await submit({code:'123456'});
 // Com senha e autenticador conferidos o aplicativo tenta abrir a clínica (aqui a rede está desligada de propósito).
 assert.ok(calls.includes('fetch'));assert.match(gate.innerHTML,/Conexão ainda não confirmada/);assert.equal(shell.hidden,true);
 assert.equal(currentAccount(),null,'sem a clínica confirmada, nenhuma conta fica registrada na sessão');
 assert.equal(w.localStorage.getItem('amj.clinica.ultimo-email'),null);
 for(const store of [w.localStorage,w.sessionStorage])for(let i=0;i<store.length;i++)assert.equal(String(store.getItem(store.key(i))).includes('senha-da-nova-colega-1'),false,'a senha não é guardada no navegador');
});
