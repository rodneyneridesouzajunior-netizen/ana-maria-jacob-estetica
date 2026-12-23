import {isConnected} from './runtime-store.mjs';
import {requestActionCode} from './action-confirmation.mjs';
export const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brlFormatter=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
export const brl=value=>brlFormatter.format((value||0)/100);
export function input(label,name,value='',type='text',attrs=''){return `<label class="field">${escapeHTML(label)}<input name="${name}" value="${escapeHTML(value)}" type="${type}" ${attrs}></label>`;}
export function textArea(label,name,value='',attrs=''){return `<label class="field">${escapeHTML(label)}<textarea name="${name}" ${attrs}>${escapeHTML(value)}</textarea></label>`;}
export function select(label,name,options,value=''){return `<label class="field">${escapeHTML(label)}<select name="${name}">${options.map(([id,text])=>`<option value="${escapeHTML(id)}" ${id===value?'selected':''}>${escapeHTML(text)}</option>`).join('')}</select></label>`;}
export function featureDialog({title,html,onSubmit,submitLabel='Salvar',wide=false,confirmAction=null}){
 const dialog=document.createElement('dialog');dialog.className='feature-dialog'+(wide?' wide':'');const id=crypto.randomUUID();dialog.setAttribute('aria-labelledby',id);
 dialog.innerHTML=`<div class="dialog-top"><h2 id="${id}">${escapeHTML(title)}</h2><button type="button" class="icon-button" data-close aria-label="Fechar janela">×</button></div><form>${html}<p class="error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" data-close>Cancelar</button><button class="primary" type="submit">${escapeHTML(submitLabel)}</button></div></form>`;
 document.body.append(dialog);let saving=false;const form=dialog.querySelector('form');const canClose=()=>!saving&&(!form.dataset.unsaved||confirm('Há alterações não salvas neste formulário. Descartar?'));
 form.addEventListener('input',()=>form.dataset.unsaved='true');form.addEventListener('change',()=>form.dataset.unsaved='true');form.addEventListener('pointerdown',e=>{if(e.target.matches('canvas'))form.dataset.unsaved='true';});
 dialog.addEventListener('cancel',e=>{if(!canClose())e.preventDefault();});dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(canClose())dialog.close();});dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.addEventListener('submit',async e=>{e.preventDefault();if(saving)return;saving=true;const values=new FormData(form),buttons=dialog.querySelectorAll('button');form.inert=true;buttons.forEach(b=>b.disabled=true);try{if(confirmAction)await requestActionCode([confirmAction]);await onSubmit(values,dialog);delete form.dataset.unsaved;dialog.close();}catch(error){dialog.querySelector('.error').textContent=error.message;}finally{saving=false;form.inert=false;buttons.forEach(b=>b.disabled=false);}});dialog.showModal();return dialog;
}
export function downloadFile(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
// The same-origin assets resolve correctly from local, connected and released app URLs.
// Callers supply their existing escaped document body; this wrapper does not rewrite it.
export function printableHTML(title,body,options={}){
 const brand=options?.brand&&options.brand.id&&options.brand.id!=='amj-principal'?options.brand:null;
 const isRayane=Boolean(brand&&(brand.id==='prof-rayane-morais'||/rayane/i.test(`${brand.logoUrl||''} ${brand.brandName||''} ${brand.name||''}`)));
 const logo=escapeHTML(new URL(isRayane?'./assets/logo-rayane.png':'./assets/logo.png',import.meta.url).href),font=escapeHTML(new URL('./assets/Poppins-Regular.ttf',import.meta.url).href),serif=escapeHTML(new URL('./assets/CormorantGaramond.ttf',import.meta.url).href);
 const accent=isRayane?'#8c6245':'#c5a059';
 const brandCss=brand?(isRayane?`.report-brand{position:relative;display:block;overflow:hidden;aspect-ratio:2.067;width:210px;max-width:100%;background:none;border:0;margin-bottom:10px}\n .report-brand img{position:static;width:100%;max-width:100%;height:100%;object-fit:contain;margin:0}`:`.report-brand-text{display:block;margin-bottom:10px;font-family:Cormorant,Georgia,serif;font-size:22px;font-weight:600;color:#32251f}`):`.report-brand{position:relative;display:block;overflow:hidden;aspect-ratio:1.52;width:190px;max-width:100%;background:none;border:0;margin-bottom:12px}\n .report-brand img{position:absolute;width:142%;max-width:none;height:auto;left:-22%;top:-13%;margin:0}`;
 const brandSub=brand?[brand.specialty,brand.councilCredential,brand.taxId?'CPF: '+brand.taxId:''].filter(Boolean).join(' · '):'';
 const brandHeader=brand?(isRayane?`<span class="report-brand"><img src="${logo}" width="1519" height="735" alt="${escapeHTML(brand.brandName||brand.name)}"></span>`:`<strong class="report-brand-text">${escapeHTML(brand.brandName||brand.name)}</strong>`)+(brandSub?`<p style="margin:0 0 10px;font-size:12px;color:#6d5f57">${escapeHTML(brandSub)}</p>`:''):`<span class="report-brand"><img src="${logo}" width="1672" height="941" alt="Ana Maria Jacob — Estética Avançada"></span>`;
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${escapeHTML(title)}</title><style>
 @font-face{font-family:Poppins;src:url("${font}") format("truetype");font-display:swap}
 @font-face{font-family:Cormorant;src:url("${serif}") format("truetype");font-display:swap}
 *{box-sizing:border-box}body{font:14px/1.8 Poppins,"Segoe UI",sans-serif;color:#32251f;background:#faf7f2;margin:0;padding:24px}
 .report-page{width:100%;max-width:920px;margin:auto;padding:36px;background:#fffdf9;border:1px solid #e7ddd1;border-top:3px solid ${accent};border-radius:18px;box-shadow:0 4px 30px rgba(50,37,31,.05)}
 .report-header{padding-bottom:22px;margin-bottom:26px;border-bottom:1px solid #e5d8c7}
 ${brandCss}
 h1{font-family:Cormorant,Georgia,serif;font-size:clamp(28px,4.5vw,38px);font-weight:500;line-height:1.18;letter-spacing:-.02em;margin:0;overflow-wrap:anywhere;color:#32251f}
 h2,h3{line-height:1.4;color:#32251f;break-after:avoid}p{margin:0 0 16px}
 .report-content{min-width:0;overflow-wrap:anywhere}.report-content img,.report-content svg{max-width:100%;height:auto}
 table{border-collapse:collapse;width:100%;font-size:13px}td,th{text-align:left;padding:10px 8px;border-bottom:1px solid #ece3d7;vertical-align:top;overflow-wrap:anywhere}th{background:#f6f0e8;font-weight:600;color:#6d5f57}
 pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}a{color:#8b6420;text-underline-offset:3px}
 .note{background:#f7f0e2;border:1px solid #e4d4b6;border-radius:12px;padding:16px;margin:28px 0 20px;color:#6c4f1c;font-size:12px;line-height:1.8;overflow-wrap:anywhere}
 .print-actions{display:flex;justify-content:flex-end}#print{font:600 14px/1.5 Poppins,"Segoe UI",sans-serif;min-height:48px;padding:12px 22px;border:1px solid #32251f;border-radius:12px;background:#32251f;color:#fffdf9;cursor:pointer}
 #print:focus-visible,a:focus-visible{outline:3px solid #8b6420;outline-offset:4px}
 @media(max-width:600px){body{padding:12px}.report-page{padding:22px 18px;border-radius:16px}.report-brand{width:160px}.report-header{margin-bottom:22px}td,th{padding:9px 5px}.print-actions #print{width:100%}}
 @media print{@page{margin:14mm}body{background:#fff;padding:0}.report-page{max-width:none;padding:0;border:0;border-radius:0;box-shadow:none}.print-actions{display:none}.report-header{break-inside:avoid}.note{background:#fff;border-color:${accent}}thead{display:table-header-group}tr,img,svg{break-inside:avoid}}
 </style></head><body><main class="report-page"><header class="report-header">${brandHeader}<h1>${escapeHTML(title)}</h1></header><div class="report-content">${body}</div><p class="note">${isConnected()?'Exportação para conferência; não comprova assinatura clínica, pagamento ou emissão fiscal.':'Demonstração local com dados fictícios. Sem validade de documento clínico ou fiscal.'}</p><div class="print-actions"><button id="print" type="button">Imprimir / salvar PDF</button></div></main></body></html>`;
}
export function printable(title,body,options={}){
 const w=window.open('','_blank');if(!w)throw Error('Permita a abertura da janela para imprimir ou salvar em PDF.');
 try{w.opener=null;}catch{}
 w.document.open();w.document.write(printableHTML(title,body,options));w.document.close();w.document.getElementById('print').onclick=()=>w.print();return w;
}
// Reading a saved record must work even when the host cannot display popup windows.
export function readOnlyPreview(title,body,options={}){
 const brand=options?.brand&&options.brand.id&&options.brand.id!=='amj-principal'?options.brand:null;
 const fileSlug=brand&&/rayane/i.test(`${brand.id||''} ${brand.name||''}`)?'documento-dra-rayane-morais.html':'documento-ana-maria-jacob.html';
 const modal=featureDialog({title,wide:true,submitLabel:'Fechar',html:'<p class="read-only-note">Visualização somente para leitura. O registro original permanece preservado.</p><div class="document-readonly">'+body+'</div><div class="feature-actions"><button type="button" class="secondary" data-preview-print>Abrir impressão / PDF</button><button type="button" class="secondary" data-preview-download>Baixar documento HTML</button></div><p class="small-label">Se a janela de impressão não abrir, baixe o HTML, abra no navegador e use Imprimir. O arquivo HTML não é um PDF.</p>',onSubmit:()=>{}});
 modal.querySelector('.dialog-actions [data-close]').remove();
 modal.querySelector('[data-preview-print]').onclick=()=>{try{printable(title,body,options);}catch(error){modal.querySelector('.error').textContent=error.message;}};
 modal.querySelector('[data-preview-download]').onclick=()=>{
  // No executable code in the exported file; printing uses the browser menu.
  const html=printableHTML(title,body,options).replace('<button id="print" type="button">Imprimir / salvar PDF</button>','<p>Use o menu do navegador para imprimir ou salvar como PDF.</p>');
  downloadFile(new Blob([html],{type:'text/html;charset=utf-8'}),fileSlug);
 };
 return modal;
}
