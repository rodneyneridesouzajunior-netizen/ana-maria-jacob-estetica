import {visibleQuestions} from '../_shared/app-workspace-domain/documents-domain.mjs';
import {reject,digest} from '../_shared/custom-documents.mjs';
export const PDF_ASSETS=Object.freeze({font:{url:'https://anamariajacob.com.br/assets/amj-poppins-20261015.ttf',hash:'7e65201e9b79159e2300267cc885e16c8dcef2424cdfa09a29bfb0980a94a7ba'},logo:{url:'https://anamariajacob.com.br/assets/identidade-visual-transparente-v1.png',hash:'6dd5a16fa082b9875882ad795f975eff3a1423fc4198937a1fc4f955584d33ff'}});
export const KNOWN_BRAND_LOGOS=Object.freeze({
 'https://anamariajacob.com.br/assets/identidade-visual-transparente-v1.png':'6dd5a16fa082b9875882ad795f975eff3a1423fc4198937a1fc4f955584d33ff',
 'https://anamariajacob.com.br/assets/marca-rayane-morais-transparente-v1.png':'c8b87a33d3242046da9e724a0a46bf832cc084f6a0c3ddf20847d8f5479618cf',
});
const graphemes=new Intl.Segmenter('pt-BR',{granularity:'grapheme'});
function usesWordWrap(issue){const version=issue.confirmation?.renderer_version;if(version===undefined||version==='2026-10-16-v1')return false;if(version==='2026-10-16-v2')return true;reject('custom_pdf_version','A versão de renderização deste documento não está disponível.',409);}
// Issued v1 originals may have been uploaded before an interrupted finalize.
// Their retry must reproduce the original bytes, even after a renderer release.
export function legacyPDFLines(value,measure,maxWidth){const lines=[];for(const paragraph of String(value??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')){let line='';for(const char of [...paragraph]){if(measure(line+char)>maxWidth&&line){lines.push(line);line='';}line+=char;}lines.push(line);}return lines;}
/** Keep ordinary words intact. Only an over-wide token uses hard wrapping,
 * and even then a combining character stays attached to its base letter. */
export function wrapPDFLines(value,measure,maxWidth){
 const lines=[],cache=new Map(),width=s=>{if(!cache.has(s))cache.set(s,measure(s));return cache.get(s);};
 for(const paragraph of String(value??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')){
  let line='',spacing='';
  for(const token of paragraph.split(/( +)/u).filter(Boolean)){
   if(/^ +$/.test(token)){spacing+=token;continue;}
   const candidate=line+spacing+token;
   if(width(candidate)<=maxWidth){line=candidate;spacing='';continue;}
   if(line){lines.push(line);line='';}spacing='';
   if(width(token)<=maxWidth){line=token;continue;}
   for(const {segment} of graphemes.segment(token)){
    if(width(segment)>maxWidth)reject('custom_pdf_layout','Um símbolo ultrapassa a largura disponível no PDF.');
    if(line&&width(line+segment)>maxWidth){lines.push(line);line='';}line+=segment;
   }
  }
  lines.push(line);
 }
 return lines;
}
export function createPDFRenderer({PDFDocument,rgb,fontkit,fetchImpl=fetch,assets=null}){
 let loaded;const brandLogoCache=new Map();
 async function load(){if(assets)return assets;if(!loaded)loaded=Promise.all(Object.entries(PDF_ASSETS).map(async([key,spec])=>{const r=await fetchImpl(spec.url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('asset');const b=new Uint8Array(await r.arrayBuffer());if(b.length>4000000||await digest(b)!==spec.hash)throw Error('asset integrity');return[key,b];})).then(Object.fromEntries).catch(e=>{loaded=null;throw e;});return loaded;}
 async function loadBrandLogo(url,baseAssets){
  if(!url)return null;
  if(url===PDF_ASSETS.logo.url)return baseAssets.logo||null;
  if(baseAssets?.brandLogos?.[url])return baseAssets.brandLogos[url];
  const expectedHash=KNOWN_BRAND_LOGOS[url];if(!expectedHash)return null;
  if(brandLogoCache.has(url))return brandLogoCache.get(url);
  const task=(async()=>{const r=await fetchImpl(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('brand logo');const b=new Uint8Array(await r.arrayBuffer());if(b.length>4000000||await digest(b)!==expectedHash)throw Error('brand logo integrity');return b;})();
  brandLogoCache.set(url,task);
  try{return await task;}catch{brandLogoCache.delete(url);return null;}
 }
 const render=async(issue,packet)=>{
  const a=await load(),doc=await PDFDocument.create();doc.registerFontkit(fontkit);
  const brand=issue.confirmation?.professional_brand||null;
  const authorName=brand?.brandName||brand?.name||'Ana Maria Jacob';
  const isCustomBrand=Boolean(brand&&brand.id!=='amj-principal');
  const logoBytes=isCustomBrand?await loadBrandLogo(brand.logoUrl,a):a.logo;
  const font=await doc.embedFont(a.font,{subset:true}),logo=logoBytes?await doc.embedPng(logoBytes):null,chars=new Set(font.getCharacterSet()),stamp=new Date(issue.signed_at);
  doc.setTitle(issue.title);doc.setAuthor(authorName);doc.setCreator(authorName+' - documentos');doc.setProducer(authorName);doc.setCreationDate(stamp);doc.setModificationDate(stamp);
  let page,y;const width=595.28,height=841.89,left=46,right=549.28;
  const sanitizeForFont=str=>[...String(str??'')].filter(c=>c==='\n'||chars.has(c.codePointAt(0))).join('');
  const addPage=()=>{
   if(doc.getPageCount()>=150)reject('custom_pdf_limit','O documento ultrapassou o limite de páginas.');
   page=doc.addPage([width,height]);
   if(!isCustomBrand&&logo){
    const s=Math.min(144/logo.width,64/logo.height);
    page.drawImage(logo,{x:left,y:height-90,width:logo.width*s,height:logo.height*s});
   }else if(isCustomBrand&&logo){
    const s=Math.min(156/logo.width,60/logo.height),lw=logo.width*s,lh=logo.height*s;
    page.drawImage(logo,{x:left,y:height-28-lh,width:lw,height:lh});
    const cred=[brand.councilCredential,brand.taxId?'CPF: '+brand.taxId:''].filter(Boolean).join('  |  ');
    if(cred)page.drawText(sanitizeForFont(cred),{x:left+lw+14,y:height-64,size:8,font,color:rgb(.35,.32,.34)});
    page.drawLine({start:{x:left,y:height-94},end:{x:right,y:height-94},thickness:0.6,color:rgb(.55,.38,.27)});
   }else if(brand){
    page.drawText(sanitizeForFont(brand.brandName||brand.name),{x:left,y:height-52,size:13,font,color:rgb(.55,.38,.27)});
    const sub=[brand.councilCredential,brand.taxId?'CPF/CNPJ: '+brand.taxId:''].filter(Boolean).join('  |  ');
    if(sub)page.drawText(sanitizeForFont(sub),{x:left,y:height-68,size:8.5,font,color:rgb(.35,.32,.34)});
    page.drawLine({start:{x:left,y:height-78},end:{x:right,y:height-78},thickness:0.7,color:rgb(.55,.38,.27)});
   }
   y=height-108;
  };addPage();
  function text(value,{size=9.5,gap=5,color=rgb(.16,.14,.15)}={}){
   value=String(value??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ');
   if([...value].some(c=>c!=='\n'&&!chars.has(c.codePointAt(0))))reject('custom_pdf_character','O texto contém um caractere sem representação no PDF. Revise o modelo antes de emitir.');
   const wrap=usesWordWrap(issue)?wrapPDFLines:legacyPDFLines;
   for(const line of wrap(value,line=>font.widthOfTextAtSize(line,size),right-left)){if(y<56)addPage();page.drawText(line||' ',{x:left,y,size,font,color});y-=size*1.5;}y-=gap;
  }
  const rawCpf=String(issue.identity?.cpf||'').replace(/\D/g,'');
  const formattedCpf=/^\d{11}$/.test(rawCpf)?`${rawCpf.slice(0,3)}.${rawCpf.slice(3,6)}.${rawCpf.slice(6,9)}-${rawCpf.slice(9)}`:'';
  const profIdentity=brand?(brand.legalName&&brand.legalName!==brand.name?`${brand.name} (${brand.legalName})`:brand.name):'';
  const profLine=brand?`Profissional responsavel: ${sanitizeForFont([profIdentity,brand.councilCredential,brand.taxId?'CPF/CNPJ '+brand.taxId:''].filter(Boolean).join(' - '))}\n`:'';
  text(issue.title,{size:17,gap:12});text(`Paciente: ${issue.identity.name}${formattedCpf?' (CPF: '+formattedCpf+')':''}\n${profLine}Versão do modelo: ${issue.template_version}\nEmissão: ${issue.id}\nManifestação recebida em: ${stamp.toISOString()}`);
  text(issue.snapshot.body);for(const b of issue.snapshot.blocks||[]){text(b.title,{size:12});text(b.body);}
  const answers=packet.submission.answers;
  if(visibleQuestions(issue.snapshot,answers).length)text('Respostas registradas',{size:12});
  for(const q of visibleQuestions(issue.snapshot,answers)){text(q.label);text(answers[q.id]||'Não respondido',{gap:10});}
  text('Confirmação expressa',{size:12});text(packet.submission.confirmation_text);
  if(issue.kind==='anamnese')text(packet.submission.general_data_text);
  if(issue.kind==='imagem')text('Decisão independente sobre imagem: '+({tratamento:'somente para tratamento',publicacao:'autorização de publicação',nao_autorizado:'uso não autorizado'})[packet.submission.image_use]);
  text('Assinante: '+packet.submission.signer_name);
  if(y<180)addPage();const sy=y-105,sw=340,sh=95;
  for(const stroke of packet.submission.signature_strokes)for(let i=1;i<stroke.length;i++)page.drawLine({start:{x:left+stroke[i-1].x*sw,y:sy+(1-stroke[i-1].y)*sh},end:{x:left+stroke[i].x*sw,y:sy+(1-stroke[i].y)*sh},thickness:1.3,color:rgb(.16,.14,.15)});
  y=sy-17;text('Assinatura eletronica desenhada e confirmada pessoalmente pela assinante identificada (validade juridica nos termos da MP 2.200-2/2001 Art. 10 par. 2 e Lei 14.063/2020).',{size:8});
  if(packet.forensic_evidence){
   const fe=packet.forensic_evidence;
   text(sanitizeForFont(`Evidencia tecnica: IP ${fe.ip_masked||'n/d'}${fe.ip_sha256?' (SHA-256 IP: '+fe.ip_sha256.slice(0,24)+'...)':''} | Dispositivo: ${(fe.user_agent||'n/d').slice(0,72)}`),{size:7.2});
  }
  text('SHA-256 da versão apresentada: '+issue.snapshot_hash,{size:7.2});
  const pages=doc.getPages();pages.forEach((p,i)=>p.drawText(`${i+1} / ${pages.length}`,{x:width-77,y:28,size:8,font,color:rgb(.35,.32,.34)}));
  return doc.save({useObjectStreams:false});
 };
 // Validate user text BEFORE a submission is reserved. Once reserved, the
 // answers and signature are immutable, so a render error must not trap it.
 render.validate=async(issue,submission)=>{
  const a=await load(),font=fontkit.create(a.font),chars=new Set(font.characterSet),values=[issue.title,issue.identity.name,issue.snapshot.body,...(issue.snapshot.blocks||[]).flatMap(b=>[b.title,b.body]),...visibleQuestions(issue.snapshot,submission.answers).flatMap(q=>[q.label,submission.answers[q.id]||'']),submission.signer_name,submission.confirmation_text,submission.general_data_text||''];let lines=0;
  for(const value of values){const text=String(value).replace(/\r\n?/g,'\n').replace(/\t/g,'    ');if([...text].some(c=>c!=='\n'&&!chars.has(c.codePointAt(0))))reject('custom_pdf_character','Há um caractere que o PDF não representa. Remova emojis ou símbolos especiais da resposta, ou peça a revisão do modelo.');
   if(usesWordWrap(issue))lines+=wrapPDFLines(text,line=>font.layout(line).glyphs.reduce((sum,g)=>sum+g.advanceWidth,0)/font.unitsPerEm*17,490).length;
   else for(const paragraph of text.split('\n')){let width=0;for(const char of [...paragraph])width+=font.glyphForCodePoint(char.codePointAt(0)).advanceWidth/font.unitsPerEm*17;lines+=1+Math.ceil(width/490);}
  }
  // Conservative upper bound at title size, including line breaks, headings
  // and page furniture. Content is rejected explicitly, never truncated.
  if(lines>3000)reject('custom_pdf_limit','O conteúdo excede o limite do PDF. Peça à clínica para dividir o modelo em documentos menores.');
 };
 return render;
}
