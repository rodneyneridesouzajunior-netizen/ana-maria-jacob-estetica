// Links manuais assistidos de WhatsApp (wa.me).
// Regra de privacidade (LGPD): nunca inclui procedimento, diagnóstico ou dado clínico.

export function normalizeWhatsappPhone(phone){
  const raw=String(phone??'').replace(/\D/g,'');
  if(!raw)return '';
  if(raw.length===10||raw.length===11)return '55'+raw;
  if((raw.length===12||raw.length===13)&&raw.startsWith('55'))return raw;
  return '';
}

function firstName(name){
  const part=String(name??'').trim().split(/\s+/)[0]||'';
  return part.replace(/[^\p{L}'-]/gu,'');
}

function brDate(date){
  return /^\d{4}-\d{2}-\d{2}$/.test(date||'')?date.split('-').reverse().join('/'):'';
}

export function whatsappUrl(phone,text=''){
  const digits=normalizeWhatsappPhone(phone);
  if(!digits)return '';
  const query=text?`?text=${encodeURIComponent(text)}`:'';
  return `https://wa.me/${digits}${query}`;
}

export function resolveWhatsappSender({senderLabel='',brand=null,professionalName='',professionalId=''}={}){
  if(senderLabel&&String(senderLabel).trim())return String(senderLabel).trim();
  const id=String(brand?.id||professionalId||'').trim();
  const name=String(brand?.name||professionalName||'').trim();
  const isRayane=id==='prof-rayane-morais'||/rayane/i.test(`${id} ${name} ${brand?.brandName||''}`);
  if(isRayane)return 'do atendimento da '+(name&&!/ana maria jacob/i.test(name)?name:'Dra. Rayane Morais');
  if(name&&/^dr\.?a?\b/i.test(name))return 'do atendimento da '+name;
  return 'da clínica Ana Maria Jacob';
}

export function whatsappGeneralContact(phone,patientName='',opts={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Tudo bem?`);
}

export function whatsappAppointmentReminder(phone,patientName='',{date='',time='',...opts}={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const day=brDate(date);
  const when=day&&time?`em ${day} às ${time}`:day?`em ${day}`:time?`às ${time}`:'na clínica';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Passando para confirmar seu horário ${when}. Se precisar ajustar, é só responder por aqui. Por favor, não envie informações de saúde pelo WhatsApp.`);
}

export function whatsappSiteRequestContact(phone,fullName='',opts={}){
  const first=firstName(fullName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Recebemos seu pedido de avaliação pelo site e gostaríamos de combinar o melhor dia e horário para você.`);
}

export function whatsappPostCareCheckIn(phone,patientName='',opts={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Passando para saber como você está após seu atendimento e lembrar que estamos à disposição caso precise de qualquer orientação. Por favor, não envie informações de saúde pelo WhatsApp.`);
}

export function whatsappReturnReview(phone,patientName='',opts={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Está chegando o período da sua revisão pós-atendimento e gostaríamos de agendar o melhor dia e horário para você. Por favor, não envie informações de saúde pelo WhatsApp.`);
}

export function whatsappProcedureRenewal(phone,patientName='',opts={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Tudo bem? Passando com carinho porque já está na época do seu retorno de acompanhamento periódico na clínica. Quando preferir, combinamos o melhor horário para você. Por favor, não envie informações de saúde pelo WhatsApp.`);
}

export function whatsappQuoteFollowUp(phone,patientName='',opts={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Passando para saber se você conseguiu avaliar a proposta de cuidados que preparamos para você e se podemos ajudar com alguma dúvida. Por favor, não envie informações de saúde pelo WhatsApp.`);
}

export function whatsappBillingReminder(phone,patientName='',{dueDate='',...opts}={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const day=brDate(dueDate);
  const when=day?`com vencimento em ${day}`:'registrado na clínica';
  const sender=resolveWhatsappSender(opts);
  return whatsappUrl(phone,`${greeting} Aqui é ${sender}. Passando com gentileza para lembrar sobre o lançamento ${when}. Se já tiver realizado o pagamento ou precisar de apoio, é só nos avisar por aqui. Por favor, não envie informações de saúde pelo WhatsApp.`);
}
