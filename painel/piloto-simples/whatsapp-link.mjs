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

export function whatsappGeneralContact(phone,patientName=''){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  return whatsappUrl(phone,`${greeting} Aqui é da clínica Ana Maria Jacob. Tudo bem?`);
}

export function whatsappAppointmentReminder(phone,patientName='',{date='',time=''}={}){
  const first=firstName(patientName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  const day=brDate(date);
  const when=day&&time?`em ${day} às ${time}`:day?`em ${day}`:time?`às ${time}`:'na clínica';
  return whatsappUrl(phone,`${greeting} Aqui é da clínica Ana Maria Jacob. Passando para confirmar seu horário ${when}. Se precisar ajustar, é só responder por aqui. Por favor, não envie informações de saúde pelo WhatsApp.`);
}

export function whatsappSiteRequestContact(phone,fullName=''){
  const first=firstName(fullName);
  const greeting=first?`Olá, ${first}!`:'Olá!';
  return whatsappUrl(phone,`${greeting} Aqui é da clínica Ana Maria Jacob. Recebemos seu pedido de avaliação pelo site e gostaríamos de combinar o melhor dia e horário para você.`);
}
