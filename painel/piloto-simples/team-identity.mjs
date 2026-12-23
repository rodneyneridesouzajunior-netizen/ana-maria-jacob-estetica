// Quem é quem na equipe: liga a conta que entrou ao seu nome na clínica, para
// o aplicativo saber de quem é cada lançamento. Só lê o vínculo oficial já
// confirmado no servidor; não cria contas, não muda permissões e não altera o
// cadastro da profissional (a conclusão clínica depende dele intacto).
import {clinicConfig,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';
import {currentAccount,currentIdentity} from './current-account.mjs';
import {isConnected,getActorContext} from './runtime-store.mjs';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export const SYSTEM_ADMIN_USER_ID='c069aff2-9b81-408d-8dfe-3411f9c9419b';
let adminPreviewDoctorId='';
export const getAdminClinicPreview=()=>adminPreviewDoctorId;
export function setAdminClinicPreview(id){adminPreviewDoctorId=typeof id==='string'&&id!=='all'?id.trim():'';return adminPreviewDoctorId;}

export function isSystemAdminAccount({actor=getActorContext(),account=currentAccount()}={}){
  if(actor){
    if(actor.isSystemAdmin!==true)return false;
    if(actor.actorId&&String(actor.actorId).toLowerCase()!==SYSTEM_ADMIN_USER_ID)return false;
    return true;
  }
  return Boolean(account?.userId&&String(account.userId).toLowerCase()===SYSTEM_ADMIN_USER_ID);
}

/** Pessoas que atendem e recebem: profissionais e sócias (secretaria não entra). */
export function teamProfessionals(state){return clinicConfig(state).professionals.filter(p=>p.role!=='secretaria');}
/** O aplicativo só mostra nomes e filtros por profissional quando há mais de uma pessoa atendendo. */
export function isTeam(state){return teamProfessionals(state).filter(p=>p.active!==false).length>1;}
/** Primeiro nome (preservando título Dr./Dra. quando presente), para caber na frente de cada lançamento. */
export function shortName(name,words=1){const parts=String(name??'').trim().split(/\s+/).filter(Boolean),count=parts.length>1&&/^dr[a]?\.?$/i.test(parts[0])?words+1:words;return parts.slice(0,count).join(' ');}
/** Nomes curtos sem ambiguidade: duas "Ana" viram "Ana Maria" e "Ana Paula"; se ainda coincidir, nome completo. */
export function teamLabels(state){
  const people=clinicConfig(state).professionals,labels=new Map();
  for(const person of people){
    let label=person.name;
    for(const words of [1,2]){
      const candidate=shortName(person.name,words);
      if(candidate&&!people.some(other=>other.id!==person.id&&shortName(other.name,words).toLowerCase()===candidate.toLowerCase())){label=candidate;break;}
    }
    labels.set(person.id,label);
  }
  return labels;
}
/**
 * Lê a resposta de "listar_configuracao_clinica": a conta desta sessão, o nome
 * dela e os perfis da equipe com vínculo ativo para esta mesma conta.
 */
export function identityFromSettings(settings){
  if(!settings||!uuid(settings.actor_id)||!Array.isArray(settings.members)||!Array.isArray(settings.profiles))throw Error('A clínica não confirmou a identidade desta conta.');
  const accountId=settings.actor_id.toLowerCase(),same=value=>typeof value==='string'&&value.toLowerCase()===accountId;
  const member=settings.members.find(m=>same(m?.user_id));
  return {accountId,accountName:typeof member?.display_name==='string'?member.display_name:'',professionalIds:settings.profiles.filter(p=>p?.status==='active'&&same(p.user_id)&&typeof p.professional_id==='string').map(p=>p.professional_id)};
}
/** Perfil da equipe de quem está usando o aplicativo agora; null quando a conta ainda não foi ligada. */
export function currentProfessional(state,identity=currentIdentity()){
  if(!identity?.professionalIds?.length)return null;
  const people=clinicConfig(state).professionals;
  return identity.professionalIds.map(id=>people.find(p=>p.id===id&&p.active!==false)).find(Boolean)||null;
}
/** Texto curto para o topo da tela: "Ana" ou, sem vínculo, o nome da conta. */
export function identityLabel(state,identity=currentIdentity()){
  if(!identity)return '';
  const person=currentProfessional(state,identity);
  return person?(teamLabels(state).get(person.id)||person.name):shortName(identity.accountName,2);
}

function matchProfessionalBySession(state,{actor,account}={}){
  const active=teamProfessionals(state).filter(p=>p.active!==false);
  const email=String(account?.email||'').trim().toLowerCase();
  if(email){
    const byPix=active.find(p=>String(p.pixKey||'').trim().toLowerCase()===email);
    if(byPix)return byPix;
    if(email.includes('rayane')){const r=active.find(p=>p.id==='prof-rayane-morais'||/rayane/i.test(p.name||''));if(r)return r;}
    if(email.includes('anamariajacob')){const a=active.find(p=>p.id===DEFAULT_PROFESSIONAL_ID||/ana maria jacob/i.test(p.name||''));if(a)return a;}
  }
  const actorName=String(actor?.actorName||'').trim().toLowerCase();
  if(actorName){
    const byName=active.find(p=>{
      const n=String(p.name||'').trim().toLowerCase(),l=String(p.legalName||'').trim().toLowerCase();
      return n===actorName||l===actorName||(actorName.includes('rayane')&&/rayane/i.test(n))||(actorName.includes('ana maria')&&/ana maria/i.test(n));
    });
    if(byName)return byName;
  }
  return null;
}

/**
 * Quando uma doutora (não-admin) está logada no app conectado, trava a visão
 * de dados e o painel exclusivamente no perfil dela. Neri (Admin) e modo local retornam ''.
 */
export function lockedDoctorId(state,{connected=isConnected(),actor=getActorContext(),account=currentAccount(),identity=currentIdentity()}={}){
  if(!connected||!state||isSystemAdminAccount({actor,account}))return '';
  const prof=currentProfessional(state,identity)||matchProfessionalBySession(state,{actor,account});
  return prof?.id||'';
}

export function activeClinicDoctorId(state,{connected=isConnected(),actor=getActorContext(),account=currentAccount(),identity=currentIdentity(),previewDoctorId=adminPreviewDoctorId}={}){
  if(!connected||!state)return '';
  const locked=lockedDoctorId(state,{connected,actor,account,identity});
  if(locked)return locked;
  if(isSystemAdminAccount({actor,account})&&previewDoctorId){
    const active=teamProfessionals(state).filter(p=>p.active!==false);
    if(active.some(p=>p.id===previewDoctorId))return previewDoctorId;
  }
  return '';
}

export function resolveShellIdentity(state,{connected=isConnected(),actor=getActorContext(),account=currentAccount(),identity=currentIdentity(),previewDoctorId=adminPreviewDoctorId}={}){
  if(!connected||!state)return null;
  const isAdmin=isSystemAdminAccount({actor,account});
  const activePeople=teamProfessionals(state).filter(p=>p.active!==false);
  const buildPersonShell=(person,extra={})=>{
    const isRayane=person.id==='prof-rayane-morais'||/rayane/i.test(person.name||'');
    if(isRayane){
      const title=/^dr\.?a?\b/i.test(person.name||'')?person.name:'Dra. Rayane Morais';
      const council=person.councilCredential||'COREN/MG 503.414';
      return{
        mode:'rayane',
        isAdmin,
        previewDoctorId:extra.previewDoctorId||'',
        professionalId:person.id,
        logoSrc:'assets/logo-rayane.png',
        logoAlt:`${title} — Harmonização Facial e Estética Regenerativa`,
        logoWidth:1519,
        logoHeight:735,
        caption:isAdmin?'VISÃO ADMIN · CONSULTÓRIO':'CONSULTÓRIO',
        clinicTitle:title,
        crumbRoot:`${title} `,
        footer:`${title} · Harmonização Facial e Estética Regenerativa · ${council}`,
        docTitle:`${title} · Clínica`,
      };
    }
    const rawName=person.name||'Dra. Ana Maria Jacob';
    const title=/^dr\.?a?\b/i.test(rawName)?rawName:`Dra. ${rawName}`;
    const council=person.councilCredential||'CRF/MG 40880';
    return{
      mode:'ana',
      isAdmin,
      previewDoctorId:extra.previewDoctorId||'',
      professionalId:person.id,
      logoSrc:'assets/logo.png',
      logoAlt:`${title} — Estética Avançada`,
      logoWidth:1672,
      logoHeight:941,
      caption:isAdmin?'VISÃO ADMIN · CONSULTÓRIO':'CONSULTÓRIO',
      clinicTitle:title,
      crumbRoot:`${title} `,
      footer:`${title} · Estética Avançada · ${council}`,
      docTitle:`${title} · Clínica`,
    };
  };
  if(isAdmin){
    const previewPerson=previewDoctorId?activePeople.find(p=>p.id===previewDoctorId):null;
    if(previewPerson)return buildPersonShell(previewPerson,{previewDoctorId:previewPerson.id});
    return{
      mode:'admin',
      dualLogo:true,
      isAdmin:true,
      previewDoctorId:'',
      professionalId:'',
      logoSrc:'assets/logo.png',
      secondaryLogoSrc:'assets/logo-rayane.png',
      logoAlt:'Gestão Clínica — Dra. Ana Maria Jacob & Dra. Rayane Morais',
      logoWidth:1672,
      logoHeight:941,
      caption:'ADMINISTRAÇÃO GERAL',
      clinicTitle:'Dra. Ana & Dra. Rayane',
      crumbRoot:'Gestão Clínica ',
      footer:'Gestão Clínica Integrada · Dra. Ana Maria Jacob & Dra. Rayane Morais',
      docTitle:'Gestão Clínica · Admin',
    };
  }
  const person=currentProfessional(state,identity)||matchProfessionalBySession(state,{actor,account});
  if(!person)return null;
  return buildPersonShell(person);
}
