// Primeiro acesso de uma conta nova: criar a senha (convite ou recuperação) e
// ligar o aplicativo autenticador. Só monta telas e chama o controlador de
// acesso já existente; a senha e o código nunca são guardados neste módulo.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const MIN_PASSWORD=12;

/** Confere a senha nova antes de enviar; devolve a senha ou lança uma mensagem simples. */
export function checkedPassword(password,confirmation){
  const value=String(password??'');
  if(value.length<MIN_PASSWORD)throw Error(`Crie uma senha com pelo menos ${MIN_PASSWORD} caracteres.`);
  if(value!==String(confirmation??''))throw Error('As duas senhas precisam ser iguais.');
  return value;
}

const account=email=>email?`<p class="first-access-account">Conta: <strong>${esc(email)}</strong></p>`:'';
const passwordFields=()=>`<label class="field">Nova senha (mínimo de ${MIN_PASSWORD} caracteres)<input name="password" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label><label class="field">Repita a nova senha<input name="confirmation" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD}" required></label>`;

/** Tela 1 de 2 — a pessoa convidada cria a própria senha. */
export function passwordStepHTML(email=''){
  return `<p class="first-access-step">Passo 1 de 2</p><h1>Crie a sua senha</h1><p>Esta senha é só sua. Não use a mesma senha de outra pessoa da clínica.</p>${account(email)}<form data-login="new-password" method="post" action="#">${passwordFields()}<button class="primary" type="submit">Salvar senha e continuar</button><button class="subtle" type="button" data-login-exit>Sair</button></form>`;
}

/**
 * O servidor entrega o QR code como "data:image/svg+xml;utf-8,<svg…>". O "#"
 * das cores cortaria a imagem em alguns navegadores, então o SVG é recodificado.
 * Qualquer coisa que não seja uma imagem embutida é recusada.
 */
export function qrSource(qrCode){
  const value=String(qrCode??'').trim(),svg=/^data:image\/svg\+xml(?:;charset=utf-8|;utf-8|;utf8)?,/i.exec(value);
  if(svg){const body=value.slice(svg[0].length);return /[<#"\s]/.test(body)?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(body):value;}
  if(/^data:image\/(?:png|gif|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value))return value;
  throw Error('O QR code recebido não é válido. Saia e entre de novo para gerar outro.');
}

/** Tela 2 de 2 — ligar o aplicativo autenticador pelo QR code. */
export function enrollStepHTML({qrCode='',secret='',resumed=false}={},email=''){
  const qr=resumed?'':qrSource(qrCode);
  const guide=resumed
    ?'<p>A configuração já tinha começado neste aparelho. Digite o código de 6 números que aparece agora no seu aplicativo autenticador.</p><p class="first-access-hint">Se você não chegou a ler o QR code, toque em <strong>Recomeçar</strong> e entre de novo para gerar outro.</p>'
    :`<ol class="first-access-list"><li>No celular, instale um aplicativo autenticador (por exemplo, <strong>Google Authenticator</strong>).</li><li>No aplicativo, toque em <strong>+</strong> e escolha <strong>Ler QR code</strong>.</li><li>Aponte a câmera para o quadrado abaixo.</li><li>Digite aqui o código de 6 números que aparecer.</li></ol><img class="first-access-qr" src="${esc(qr)}" alt="QR code para o aplicativo autenticador" width="200" height="200">${secret?`<details class="first-access-secret"><summary>Não consigo ler o QR code</summary><p>No aplicativo autenticador, escolha <strong>Inserir chave de configuração</strong> e digite:</p><code>${esc(secret)}</code></details>`:''}`;
  return `<p class="first-access-step">Passo 2 de 2</p><h1>Ligue o seu autenticador</h1><p>O autenticador é um aplicativo no seu celular que mostra um código novo a cada 30 segundos. Ele protege os dados das pacientes mesmo se alguém descobrir a sua senha.</p>${account(email)}${guide}<form data-login="enroll" method="post" action="#"><label class="field">Código de 6 números<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label><button class="primary" type="submit">Confirmar e entrar</button><button class="subtle" type="button" data-login-exit>${resumed?'Recomeçar':'Sair'}</button></form>`;
}

/** Formulário de troca de senha dentro do aplicativo (Conta e suporte). */
export function changePasswordHTML(){
  return `<form class="first-access-change" data-change-password method="post" action="#"><h2>Trocar minha senha</h2><p>Use esta opção se você recebeu uma senha provisória ou acha que alguém viu a sua senha. A troca vale só para a sua conta.</p>${passwordFields()}<p data-change-password-status role="status" aria-live="polite"></p><button class="primary" type="submit">Salvar nova senha</button></form>`;
}

/** Liga o formulário de troca de senha. `updatePassword` vem do controlador de acesso. */
export function mountChangePassword(host,{updatePassword,describeError=error=>error?.message||'Não foi possível trocar a senha.'}={}){
  const form=host?.querySelector?.('[data-change-password]');
  if(!form||typeof updatePassword!=='function')return ()=>{};
  let busy=false;
  const status=text=>{const el=form.querySelector('[data-change-password-status]');if(el)el.textContent=text;};
  const submit=async event=>{
    event.preventDefault();if(busy)return;
    const values=new FormData(form);let password;
    try{password=checkedPassword(values.get('password'),values.get('confirmation'));}catch(error){status(error.message);return;}
    busy=true;form.inert=true;status('Salvando a nova senha…');
    try{await updatePassword(password);form.reset();status('Senha trocada. Use a nova senha na próxima vez que entrar.');}
    catch(error){for(const field of form.querySelectorAll('input[type="password"]'))field.value='';status(describeError(error));}
    finally{busy=false;form.inert=false;}
  };
  form.addEventListener('submit',submit);
  return ()=>form.removeEventListener('submit',submit);
}
