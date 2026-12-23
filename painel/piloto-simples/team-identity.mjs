// Quem é quem na equipe: liga a conta que entrou ao seu nome na clínica, para
// o aplicativo saber de quem é cada lançamento. Só lê o vínculo oficial já
// confirmado no servidor; não cria contas, não muda permissões e não altera o
// cadastro da profissional (a conclusão clínica depende dele intacto).
import {clinicConfig} from './clinic-domain.mjs';
import {currentIdentity} from './current-account.mjs';
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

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
