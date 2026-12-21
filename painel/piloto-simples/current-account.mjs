// Conta individual que está usando o aplicativo nesta sessão. Fica só na
// memória da aba: nada é gravado no navegador e a senha nunca passa por aqui.
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
let account=null,identity=null;
/** Chamado pelo acesso seguro depois que senha e autenticador foram conferidos. */
export function configureAccount(value){
  identity=null;
  if(!value){account=null;return null;}
  if(!uuid(value.userId))throw Error('Conta sem identificação válida.');
  account=Object.freeze({userId:value.userId.toLowerCase(),email:typeof value.email==='string'?value.email.trim().slice(0,254):'',updatePassword:typeof value.updatePassword==='function'?value.updatePassword:null});
  return account;
}
export const currentAccount=()=>account;
/**
 * Quem é esta conta na equipe, conforme o vínculo oficial confirmado pelo
 * servidor (Configuração clínica › Conta da profissional). Uma identidade de
 * outra conta nunca é aceita.
 */
export function configureIdentity(value){
  if(!value){identity=null;return null;}
  if(!uuid(value.accountId)||account&&account.userId!==value.accountId.toLowerCase())throw Error('A identidade não corresponde à conta desta sessão.');
  identity=Object.freeze({accountId:value.accountId.toLowerCase(),accountName:typeof value.accountName==='string'?value.accountName.trim().slice(0,120):'',professionalIds:Object.freeze([...(value.professionalIds||[])].filter(id=>typeof id==='string'&&id))});
  return identity;
}
export const currentIdentity=()=>identity;
export function clearAccount(){account=null;identity=null;}
