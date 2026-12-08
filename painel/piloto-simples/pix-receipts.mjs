import {escapeHTML as e,brl,downloadFile} from './feature-ui.mjs';

export const PIX_RECEIPT_DB_NAME='amj-pix-receipts-v1';
export const PIX_RECEIPT_STORE='receipts';
export const PIX_RECEIPT_MIMES=Object.freeze(['image/jpeg','image/png','image/webp','application/pdf']);
export const MAX_PIX_RECEIPT_BYTES=6*1024*1024;
export const IMAGE_COMPRESS_THRESHOLD_BYTES=2*1024*1024;

const E2E_REGEX=/(?<![A-Za-z0-9])(E\d{8}\d{12}[A-Za-z0-9]{11})(?![A-Za-z0-9])/;
const LABELED_BRL_REGEX=/(?:valor(?:\s+(?:pago|da\s+transa[cç][aã]o|da\s+transfer[eê]ncia|do\s+pix|total|recebido|original|final))?|total(?:\s+pago)?)\s*[:\-–]?\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/gi;
const ANY_BRL_REGEX=/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/g;

const memoryReceipts=new Map();
let dbPromise=null;

export function formatFileSize(bytes){
 if(!Number.isFinite(bytes)||bytes<0)return '0 KB';
 if(bytes>=1024*1024)return (bytes/(1024*1024)).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:2})+' MB';
 return Math.max(1,Math.round(bytes/1024)).toLocaleString('pt-BR')+' KB';
}

export async function computeSha256(input){
 const buffer=input instanceof ArrayBuffer?input:ArrayBuffer.isView(input)?input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength):await input.arrayBuffer();
 const digest=await globalThis.crypto.subtle.digest('SHA-256',buffer);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

export function detectReceiptMime(bytes,declaredType=''){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
 if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'image/jpeg';
 if(b.length>=12&&b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return 'image/webp';
 const headLimit=Math.min(b.length,1024);
 for(let i=0;i+5<=headLimit;i++){
  if(b[i]===0x25&&b[i+1]===0x50&&b[i+2]===0x44&&b[i+3]===0x46&&b[i+4]===0x2d)return 'application/pdf';
 }
 const clean=String(declaredType||'').trim().toLowerCase();
 if(PIX_RECEIPT_MIMES.includes(clean)&&b.length>0)return null;
 return null;
}

function parsePtBrMoneyToCents(raw){
 const cleaned=String(raw||'').trim().replace(/\./g,'').replace(',','.');
 if(!/^\d+\.\d{2}$/.test(cleaned))return null;
 const cents=Math.round(Number(cleaned)*100);
 return Number.isSafeInteger(cents)&&cents>0&&cents<=100000000?cents:null;
}

function latin1Decode(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 let out='';
 const chunk=16384;
 for(let i=0;i<b.length;i+=chunk)out+=String.fromCharCode(...b.subarray(i,i+chunk));
 return out;
}

function decodePdfLiteral(inner){
 let out='';
 for(let i=0;i<inner.length;i++){
  const ch=inner[i];
  if(ch!=='\\'){out+=ch;continue;}
  const next=inner[++i];
  if(next===undefined)break;
  if(next==='n')out+='\n';
  else if(next==='r')out+='\r';
  else if(next==='t')out+='\t';
  else if(next==='b'||next==='f')out+=' ';
  else if(next==='\n')continue;
  else if(next==='\r'){if(inner[i+1]==='\n')i++;continue;}
  else if(next>='0'&&next<='7'){
   let oct=next;
   if(inner[i+1]>='0'&&inner[i+1]<='7')oct+=inner[++i];
   if(inner[i+1]>='0'&&inner[i+1]<='7')oct+=inner[++i];
   out+=String.fromCharCode(parseInt(oct,8));
  }else out+=next;
 }
 return out;
}

function decodePdfHexToken(hexRaw){
 const hex=hexRaw.replace(/\s+/g,'');
 if(hex.length<2)return '';
 const padded=hex.length%2===1?hex+'0':hex;
 const bytes=[];
 for(let i=0;i<padded.length;i+=2){
  const code=parseInt(padded.slice(i,i+2),16);
  if(Number.isNaN(code))return '';
  bytes.push(code);
 }
 // Detect UTF-16BE (with BOM FEFF or alternating 0x00 high bytes for Latin text)
 if(bytes.length>=4&&bytes.length%2===0){
  const hasBom=bytes[0]===0xfe&&bytes[1]===0xff;
  let zeroHigh=0;
  for(let i=0;i<bytes.length;i+=2)if(bytes[i]===0)zeroHigh++;
  if(hasBom||zeroHigh>=Math.ceil((bytes.length/2)*0.6)){
   let text='';
   for(let i=hasBom?2:0;i<bytes.length;i+=2){
    const code=(bytes[i]<<8)|bytes[i+1];
    if(code>=32&&code<=255||code===10||code===13||code===9)text+=String.fromCharCode(code);
    else if(code===0x20a8||code===0x00a0)text+=' ';
   }
   return text;
  }
 }
 let text='';
 for(const code of bytes){
  if(code>=32&&code<=126||code>=160&&code<=255||code===10||code===13||code===9)text+=String.fromCharCode(code);
 }
 return text;
}

function extractBalancedLiteralsAndArrays(content){
 const pieces=[];
 let i=0;
 const len=content.length;
 const readParen=(pos)=>{
  let depth=1,j=pos+1,buf='';
  while(j<len&&depth>0){
   const c=content[j];
   if(c==='\\'&&j+1<len){buf+=c+content[j+1];j+=2;continue;}
   if(c==='('){depth++;buf+=c;j++;continue;}
   if(c===')'){depth--;if(depth===0){j++;break;}buf+=c;j++;continue;}
   buf+=c;j++;
  }
  return{text:decodePdfLiteral(buf),next:j};
 };
 while(i<len){
  const c=content[i];
  if(c==='['){
   // Possible TJ array: join adjacent string/hex tokens separated by small kerning numbers
   let j=i+1,joined='',hasToken=false;
   while(j<len&&content[j]!==']'){
    const ch=content[j];
    if(ch==='('){
     const res=readParen(j);
     joined+=res.text;hasToken=true;j=res.next;
    }else if(ch==='<'&&content[j+1]!=='<'){
     const end=content.indexOf('>',j+1);
     if(end===-1)break;
     joined+=decodePdfHexToken(content.slice(j+1,end));
     hasToken=true;j=end+1;
    }else if(ch==='-'||ch==='.'||ch>='0'&&ch<='9'){
     let numEnd=j+1;
     while(numEnd<len&&/[0-9.]/.test(content[numEnd]))numEnd++;
     const kern=Number(content.slice(j,numEnd));
     if(Number.isFinite(kern)&&kern<-180&&joined&&!joined.endsWith(' '))joined+=' ';
     j=numEnd;
    }else j++;
   }
   if(hasToken&&joined.trim())pieces.push(joined);
   i=j<len?j+1:len;
  }else if(c==='('){
   const res=readParen(i);
   if(res.text.trim())pieces.push(res.text);
   i=res.next;
  }else if(c==='<'&&content[i+1]!=='<'&&i>0){
   const end=content.indexOf('>',i+1);
   if(end!==-1&&end-i<=512){
    const decoded=decodePdfHexToken(content.slice(i+1,end));
    if(decoded.trim())pieces.push(decoded);
    i=end+1;
   }else i++;
  }else i++;
 }
 // Also retain printable runs directly (e.g. uncompressed metadata / XMP / plain text)
 const printableRuns=content.match(/[\x20-\x7e\xa0-\xff]{4,}/g)||[];
 return pieces.join(' ')+'\n'+printableRuns.join(' ');
}

async function decompressBytesWithFormat(slice,format,maxOutputBytes=512*1024){
 if(typeof DecompressionStream==='undefined')return null;
 let ds;
 try{ds=new DecompressionStream(format);}catch{return null;}
 try{
  const writer=ds.writable.getWriter();
  const writePromise=writer.write(slice).then(()=>writer.close()).catch(()=>{});
  const reader=ds.readable.getReader();
  const chunks=[];
  let total=0;
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   if(value&&value.byteLength){
    total+=value.byteLength;
    if(total>maxOutputBytes){try{await reader.cancel();}catch{}break;}
    chunks.push(value);
   }
  }
  await writePromise;
  if(!total)return null;
  const out=new Uint8Array(total);
  let offset=0;
  for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength;}
  return out;
 }catch{
  return null;
 }
}

async function inflatePdfStream(streamBytes){
 let trimmed=streamBytes;
 while(trimmed.length>0&&(trimmed[trimmed.length-1]===0x0a||trimmed[trimmed.length-1]===0x0d))trimmed=trimmed.subarray(0,trimmed.length-1);
 if(!trimmed.length)return null;
 for(const candidate of [trimmed,streamBytes]){
  const inflated=await decompressBytesWithFormat(candidate,'deflate');
  if(inflated)return inflated;
  const rawInflated=await decompressBytesWithFormat(candidate,'deflate-raw');
  if(rawInflated)return rawInflated;
 }
 return null;
}

export function parsePixReceiptText(text='',fileName=''){
 const combined=`${String(text||'')}\n${String(fileName||'')}`.replace(/\u00a0/g,' ');
 const e2eMatch=combined.match(E2E_REGEX);
 const e2eId=e2eMatch?e2eMatch[1]:'';
 let amountCents=null;
 LABELED_BRL_REGEX.lastIndex=0;
 let match;
 while((match=LABELED_BRL_REGEX.exec(combined))!==null){
  const cents=parsePtBrMoneyToCents(match[1]);
  if(cents!==null){amountCents=cents;break;}
 }
 if(amountCents===null){
  ANY_BRL_REGEX.lastIndex=0;
  while((match=ANY_BRL_REGEX.exec(combined))!==null){
   const cents=parsePtBrMoneyToCents(match[1]);
   if(cents!==null){amountCents=cents;break;}
  }
 }
 const amountFormatted=amountCents!==null?brl(amountCents):'';
 return{e2eId,amountCents,amountFormatted};
}

export async function extractPixMetadataFromPdfBytes(bytes,fileName=''){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 const rawLatin1=latin1Decode(b);
 const segments=[extractBalancedLiteralsAndArrays(rawLatin1)];
 let cursor=0,streamCount=0,decompressedBudget=1536*1024;
 while(cursor<rawLatin1.length&&streamCount<48&&decompressedBudget>0){
  const streamIdx=rawLatin1.indexOf('stream',cursor);
  if(streamIdx===-1)break;
  // Ensure 'stream' is not 'endstream'
  if(streamIdx>=3&&rawLatin1.slice(streamIdx-3,streamIdx)==='end'){cursor=streamIdx+6;continue;}
  let dataStart=streamIdx+6;
  if(rawLatin1[dataStart]==='\r'&&rawLatin1[dataStart+1]==='\n')dataStart+=2;
  else if(rawLatin1[dataStart]==='\n'||rawLatin1[dataStart]==='\r')dataStart+=1;
  else{cursor=streamIdx+6;continue;}
  const endIdx=rawLatin1.indexOf('endstream',dataStart);
  if(endIdx===-1)break;
  streamCount++;
  const headerWindow=rawLatin1.slice(Math.max(0,streamIdx-512),streamIdx);
  const streamLength=endIdx-dataStart;
  if(streamLength>0&&streamLength<=MAX_PIX_RECEIPT_BYTES){
   const isFlate=/FlateDecode|\/Fl\b/i.test(headerWindow);
   const isUncompressedText=!(/\/Filter\s*\//i.test(headerWindow));
   if(isFlate){
    const inflated=await inflatePdfStream(b.subarray(dataStart,endIdx));
    if(inflated&&inflated.byteLength){
     decompressedBudget-=inflated.byteLength;
     segments.push(extractBalancedLiteralsAndArrays(latin1Decode(inflated)));
    }
   }else if(isUncompressedText&&streamLength<=256*1024){
    segments.push(extractBalancedLiteralsAndArrays(rawLatin1.slice(dataStart,endIdx)));
   }
  }
  cursor=endIdx+9;
 }
 return parsePixReceiptText(segments.join('\n'),fileName);
}

export function buildSuggestedPixReference({e2eId='',amountFormatted='',fileName='comprovante',sha256=''}={}){
 const cleanName=String(fileName||'comprovante').trim().replace(/\s+/g,' ').slice(0,48)||'comprovante';
 let ref='';
 if(e2eId&&amountFormatted)ref=`PIX ${e2eId} · ${amountFormatted}`;
 else if(e2eId)ref=`PIX ${e2eId}`;
 else if(amountFormatted)ref=`Comprovante PIX · ${amountFormatted} (${cleanName})`;
 else ref=`Comprovante · ${cleanName}${sha256?` · SHA ${sha256.slice(0,8)}`:''}`;
 return ref.slice(0,160);
}

async function compressReceiptImageIfNeeded(file,mimeType){
 if(mimeType==='application/pdf'){
  if(file.size>MAX_PIX_RECEIPT_BYTES)throw Error('O PDF do comprovante excede 6 MB. Envie um arquivo de até 6 MB.');
  return{blob:file,mimeType,fileName:String(file.name||'comprovante.pdf').trim().slice(0,140)||'comprovante.pdf'};
 }
 const baseName=String(file.name||'comprovante').trim().slice(0,140)||'comprovante.jpg';
 if(file.size<=IMAGE_COMPRESS_THRESHOLD_BYTES)return{blob:file,mimeType,fileName:baseName};
 if(typeof createImageBitmap==='function'&&typeof document!=='undefined'){
  let bitmap=null;
  try{
   bitmap=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>createImageBitmap(file));
   if(bitmap.width*bitmap.height>40000000)throw Error('Imagem grande demais. Utilize uma imagem com até 40 megapixels.');
   for(const [maxSide,quality] of [[2200,0.88],[1800,0.82],[1500,0.76]]){
    const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)break;
    ctx.fillStyle='#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const compressed=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(compressed&&(compressed.size<=IMAGE_COMPRESS_THRESHOLD_BYTES||maxSide===1500&&compressed.size<=MAX_PIX_RECEIPT_BYTES)){
     const jpgName=baseName.replace(/\.[^.]+$/,'')+'.jpg';
     return{blob:compressed,mimeType:'image/jpeg',fileName:jpgName.slice(0,140)};
    }
   }
  }finally{
   bitmap?.close?.();
  }
 }
 if(file.size>MAX_PIX_RECEIPT_BYTES)throw Error('A imagem do comprovante excede 6 MB. Envie uma imagem menor.');
 return{blob:file,mimeType,fileName:baseName};
}

export async function preparePixReceiptFile(file){
 if(!file||typeof file.arrayBuffer!=='function'||!file.size)throw Error('Selecione uma imagem (JPEG, PNG, WebP) ou PDF válido do comprovante.');
 if(file.size>25*1024*1024)throw Error('Arquivo muito grande. Escolha um comprovante de até 6 MB (ou foto de até 25 MB).');
 const initialBytes=new Uint8Array(await file.arrayBuffer());
 const detectedMime=detectReceiptMime(initialBytes,file.type);
 if(!detectedMime||!PIX_RECEIPT_MIMES.includes(detectedMime))throw Error('Formato não suportado. Use imagem JPEG, PNG, WebP ou arquivo PDF.');
 const {blob,mimeType,fileName}=await compressReceiptImageIfNeeded(file,detectedMime);
 if(blob.size>MAX_PIX_RECEIPT_BYTES)throw Error('O comprovante excede o limite de 6 MB.');
 const finalBytes=blob===file?initialBytes:new Uint8Array(await blob.arrayBuffer());
 const sha256=await computeSha256(finalBytes);
 const parsed=mimeType==='application/pdf'?await extractPixMetadataFromPdfBytes(finalBytes,fileName):parsePixReceiptText('',fileName);
 const suggestedReference=buildSuggestedPixReference({e2eId:parsed.e2eId,amountFormatted:parsed.amountFormatted,fileName,sha256});
 const normalizedBlob=blob instanceof Blob&&blob.type===mimeType?blob:new Blob([finalBytes],{type:mimeType});
 return{
  blob:normalizedBlob,
  sha256,
  mimeType,
  sizeBytes:normalizedBlob.size,
  fileName,
  e2eId:parsed.e2eId,
  amountCents:parsed.amountCents,
  amountFormatted:parsed.amountFormatted,
  suggestedReference,
 };
}

export function openPixReceiptDB(){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open(PIX_RECEIPT_DB_NAME,1);
  req.onupgradeneeded=()=>{
   const db=req.result;
   if(!db.objectStoreNames.contains(PIX_RECEIPT_STORE)){
    const store=db.createObjectStore(PIX_RECEIPT_STORE,{keyPath:'sha256'});
    store.createIndex('paymentId','paymentId',{unique:false});
    store.createIndex('paymentIds','paymentIds',{multiEntry:true});
   }
  };
  req.onsuccess=()=>{
   const db=req.result;
   db.onversionchange=()=>{db.close();if(dbPromise)dbPromise=null;};
   resolve(db);
  };
  req.onerror=()=>reject(Error('O navegador não permitiu abrir o cofre local de comprovantes.'));
  req.onblocked=()=>reject(Error('Feche outra aba aberta do aplicativo para atualizar os comprovantes.'));
 });
 dbPromise.catch(()=>{dbPromise=null;});
 return dbPromise;
}

export async function savePixReceipt({paymentId='',prepared=null,file=null}={}){
 const ready=prepared||await preparePixReceiptFile(file);
 const cleanPaymentId=String(paymentId||'').trim();
 const attachedAt=new Date().toISOString();
 const db=await openPixReceiptDB();
 if(!db){
  const existing=memoryReceipts.get(ready.sha256);
  const paymentIds=[...new Set([...(existing?.paymentIds||[]),...(cleanPaymentId?[cleanPaymentId]:[])])];
  memoryReceipts.set(ready.sha256,{
   sha256:ready.sha256,
   paymentId:cleanPaymentId||existing?.paymentId||'',
   paymentIds,
   blob:ready.blob,
   mimeType:ready.mimeType,
   sizeBytes:ready.sizeBytes,
   fileName:ready.fileName,
   e2eId:ready.e2eId||'',
   attachedAt,
  });
 }else{
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(PIX_RECEIPT_STORE,'readwrite');
   const store=tx.objectStore(PIX_RECEIPT_STORE);
   const getReq=store.get(ready.sha256);
   getReq.onsuccess=()=>{
    const existing=getReq.result;
    const paymentIds=[...new Set([...(existing?.paymentIds||[]),...(cleanPaymentId?[cleanPaymentId]:[])])];
    store.put({
     sha256:ready.sha256,
     paymentId:cleanPaymentId||existing?.paymentId||'',
     paymentIds,
     blob:ready.blob,
     mimeType:ready.mimeType,
     sizeBytes:ready.sizeBytes,
     fileName:ready.fileName,
     e2eId:ready.e2eId||'',
     attachedAt,
    });
   };
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>reject(tx.error||Error('Não foi possível salvar o comprovante neste navegador.'));
   tx.onabort=()=>reject(tx.error||Error('Gravação do comprovante interrompida.'));
  });
 }
 return{
  id:globalThis.crypto.randomUUID(),
  sha256:ready.sha256,
  mimeType:ready.mimeType,
  sizeBytes:ready.sizeBytes,
  fileName:ready.fileName,
  e2eId:ready.e2eId||'',
  attachedAt,
 };
}

export async function getPixReceipt({sha256='',paymentId=''}={}){
 const cleanHash=String(sha256||'').trim().toLowerCase();
 const cleanPaymentId=String(paymentId||'').trim();
 const db=await openPixReceiptDB();
 if(!db){
  if(cleanHash&&memoryReceipts.has(cleanHash))return memoryReceipts.get(cleanHash);
  if(cleanPaymentId){
   const matches=[...memoryReceipts.values()].filter(r=>r.paymentId===cleanPaymentId||(r.paymentIds||[]).includes(cleanPaymentId));
   matches.sort((a,b)=>String(b.attachedAt||'').localeCompare(String(a.attachedAt||'')));
   return matches[0]||null;
  }
  return null;
 }
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(PIX_RECEIPT_STORE,'readonly');
  const store=tx.objectStore(PIX_RECEIPT_STORE);
  const finishWithPaymentIndex=()=>{
   if(!cleanPaymentId){resolve(null);return;}
   const idx=store.indexNames.contains('paymentIds')?store.index('paymentIds'):store.index('paymentId');
   const allReq=idx.getAll(cleanPaymentId);
   allReq.onsuccess=()=>{
    const list=Array.isArray(allReq.result)?allReq.result:[];
    if(list.length){
     list.sort((a,b)=>String(b.attachedAt||'').localeCompare(String(a.attachedAt||'')));
     resolve(list[0]);
     return;
    }
    if(store.indexNames.contains('paymentId')&&idx.name!=='paymentId'){
     const fallbackReq=store.index('paymentId').getAll(cleanPaymentId);
     fallbackReq.onsuccess=()=>{
      const rows=Array.isArray(fallbackReq.result)?fallbackReq.result:[];
      rows.sort((a,b)=>String(b.attachedAt||'').localeCompare(String(a.attachedAt||'')));
      resolve(rows[0]||null);
     };
     fallbackReq.onerror=()=>resolve(null);
    }else resolve(null);
   };
   allReq.onerror=()=>resolve(null);
  };
  if(cleanHash){
   const req=store.get(cleanHash);
   req.onsuccess=()=>{if(req.result)resolve(req.result);else finishWithPaymentIndex();};
   req.onerror=()=>finishWithPaymentIndex();
  }else finishWithPaymentIndex();
  tx.onerror=()=>reject(tx.error||Error('Não foi possível ler o comprovante salvo neste aparelho.'));
 });
}

export function clearMemoryPixReceipts(){
 memoryReceipts.clear();
}

export function pixReceiptFieldHTML({label='Anexar comprovante PIX / pagamento (imagem ou PDF)',hint='Aceita imagem (JPEG, PNG, WebP) ou PDF de até 6 MB. Em PDFs de PIX, o código da transação e o valor são lidos automaticamente.'}={}){
 return `<div class="pix-upload-box" data-pix-upload><label class="field">${e(label)}<input type="file" name="receiptFile" accept="image/jpeg,image/png,image/webp,application/pdf"></label><p class="small-label">${e(hint)}</p><output class="pix-upload-status" data-pix-status aria-live="polite" hidden></output></div>`;
}

export function bindPixReceiptField(form,{referenceInputName='reference',expectedAmountGetter=null,onPrepared=null}={}){
 const fileInput=form?.querySelector('input[name="receiptFile"]');
 const statusOut=form?.querySelector('[data-pix-status]');
 const refInput=referenceInputName?form?.querySelector(`[name="${referenceInputName}"]`):null;
 let currentPrepared=null,lastSuggested='',token=0;
 if(!fileInput)return{getPrepared:async()=>null};
 const renderStatus=(html,tone='')=>{
  if(!statusOut)return;
  statusOut.hidden=!html;
  statusOut.dataset.tone=tone;
  statusOut.innerHTML=html;
 };
 fileInput.addEventListener('change',async()=>{
  const file=fileInput.files?.[0];
  const myToken=++token;
  currentPrepared=null;
  if(!file){renderStatus('');onPrepared?.(null);return;}
  renderStatus('Lendo comprovante e verificando integridade…','loading');
  try{
   const prepared=await preparePixReceiptFile(file);
   if(myToken!==token)return;
   currentPrepared=prepared;
   if(refInput){
    const currentVal=refInput.value.trim();
    if(!currentVal||currentVal===lastSuggested){
     refInput.value=prepared.suggestedReference;
     lastSuggested=prepared.suggestedReference;
    }
   }
   const details=[`<strong>${prepared.mimeType==='application/pdf'?'PDF verificado':'Imagem verificada'}</strong> (${e(formatFileSize(prepared.sizeBytes))})`];
   if(prepared.e2eId)details.push(`Código Bacen PIX: <code>${e(prepared.e2eId)}</code>`);
   if(prepared.amountFormatted)details.push(`Valor lido: <strong>${e(prepared.amountFormatted)}</strong>`);
   const expected=typeof expectedAmountGetter==='function'?expectedAmountGetter():null;
   let warning='';
   if(Number.isSafeInteger(expected)&&expected>0&&Number.isSafeInteger(prepared.amountCents)&&prepared.amountCents!==expected){
    warning=`<br><span class="calc-warning">Atenção: o valor identificado no PDF (${e(prepared.amountFormatted)}) difere do valor informado (${e(brl(expected))}). Confira antes de salvar.</span>`;
   }
   renderStatus(details.join(' · ')+warning,'ready');
   onPrepared?.(prepared);
  }catch(error){
   if(myToken!==token)return;
   fileInput.value='';
   renderStatus(`<span class="calc-warning">${e(error.message)}</span>`,'error');
   onPrepared?.(null);
  }
 });
 return{
  async getPrepared(){
   const file=fileInput.files?.[0];
   if(!file)return null;
   if(currentPrepared)return currentPrepared;
   currentPrepared=await preparePixReceiptFile(file);
   return currentPrepared;
  },
 };
}

const dayLabel=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''))?String(d).split('-').reverse().join('/'):'—';

export async function openPixReceiptViewer({payment,patientName='Paciente',billDescription='Cobrança',receiptMeta=null,onReplaceReceipt=null,notify=()=>{}}={}){
 if(!payment)throw Error('Recebimento não encontrado.');
 const dialog=document.createElement('dialog');
 dialog.className='feature-dialog wide pix-receipt-dialog';
 const titleId='pix-viewer-'+globalThis.crypto.randomUUID();
 dialog.setAttribute('aria-labelledby',titleId);
 let activeObjectUrl=null;
 let currentMeta=receiptMeta;
 const revokeUrl=()=>{if(activeObjectUrl){URL.revokeObjectURL(activeObjectUrl);activeObjectUrl=null;}};

 dialog.innerHTML=`<div class="dialog-top"><h2 id="${e(titleId)}">Comprovante de recebimento</h2><button type="button" class="icon-button" data-pix-close aria-label="Fechar janela">×</button></div>
 <div class="pix-viewer-body">
  <section class="pix-viewer-summary">
   <div><span>Paciente</span><strong>${e(patientName)}</strong></div>
   <div><span>Cobrança</span><strong>${e(billDescription)}</strong></div>
   <div><span>Valor e data</span><strong>${brl(payment.amount)} · ${e(dayLabel(payment.date))} (${e(payment.method||'Pix')})</strong></div>
   <div><span>Referência conferida</span><strong data-pix-ref>${e(payment.reconciliationReference||'Conferência registrada')}</strong></div>
  </section>
  <div class="pix-viewer-meta" data-pix-meta></div>
  <div class="pix-viewer-stage" data-pix-stage><p class="small-label">Carregando arquivo do comprovante…</p></div>
  ${payment.reversedAt?'':`<details class="pix-replace-details" data-pix-replace-box><summary>Substituir ou reanexar arquivo neste aparelho</summary><p class="small-label">Os dados da conferência ficam sincronizados na conta da clínica, enquanto o arquivo original permanece salvo localmente para manter o aplicativo leve. Se estiver em outro aparelho, selecione o arquivo abaixo.</p><label class="field">Selecionar imagem ou PDF<input type="file" data-pix-replace-input accept="image/jpeg,image/png,image/webp,application/pdf"></label><p class="pix-replace-feedback small-label" data-pix-replace-status role="status" aria-live="polite"></p></details>`}
  <div class="dialog-actions"><button type="button" class="primary" data-pix-close>Fechar</button></div>
 </div>`;

 document.body.append(dialog);
 const close=()=>{revokeUrl();dialog.close();};
 dialog.querySelectorAll('[data-pix-close]').forEach(btn=>{btn.onclick=close;});
 dialog.addEventListener('close',()=>{revokeUrl();dialog.remove();},{once:true});

 const metaBox=dialog.querySelector('[data-pix-meta]');
 const stage=dialog.querySelector('[data-pix-stage]');
 const refStrong=dialog.querySelector('[data-pix-ref]');
 const replaceBox=dialog.querySelector('[data-pix-replace-box]');

 const renderRecord=async()=>{
  revokeUrl();
  const record=await getPixReceipt({sha256:currentMeta?.sha256,paymentId:payment.id}).catch(()=>null);
  const meta=currentMeta||record;
  if(meta){
   const chips=[
    `Arquivo: <strong>${e(meta.fileName||'comprovante')}</strong>`,
    `Formato: <strong>${meta.mimeType==='application/pdf'?'PDF':'Imagem'}</strong> (${e(formatFileSize(meta.sizeBytes||record?.blob?.size||0))})`,
    `SHA-256: <code>${e(String(meta.sha256||'').slice(0,16))}…</code>`,
   ];
   if(meta.e2eId)chips.unshift(`Código Bacen PIX: <code>${e(meta.e2eId)}</code>`);
   metaBox.innerHTML=chips.map(item=>`<span class="pix-meta-chip">${item}</span>`).join('');
  }else{
   metaBox.innerHTML='<span class="pix-meta-chip">Nenhum metadado de arquivo vinculado ainda.</span>';
  }

  if(!record?.blob){
   if(replaceBox)replaceBox.open=true;
   stage.innerHTML=`<div class="pix-missing-card"><strong>Arquivo original não localizado neste aparelho</strong><p>A conferência deste recebimento está preservada no histórico financeiro${meta?.fileName?` (${e(meta.fileName)})`:''}. Para visualizar o comprovante aqui, reanexe o arquivo abaixo.</p></div>`;
   return;
  }

  const blob=record.blob instanceof Blob?record.blob:new Blob([record.blob],{type:record.mimeType||'application/octet-stream'});
  activeObjectUrl=URL.createObjectURL(blob);
  const downloadName=record.fileName||meta?.fileName||(record.mimeType==='application/pdf'?'comprovante-pix.pdf':'comprovante-pix.jpg');

  if(record.mimeType==='application/pdf'||blob.type==='application/pdf'){
   stage.innerHTML=`<div class="pix-pdf-card"><div class="pix-pdf-icon" aria-hidden="true">PDF</div><div class="pix-pdf-copy"><strong>${e(downloadName)}</strong><p>Documento PDF conferido (${e(formatFileSize(blob.size))})${record.e2eId||meta?.e2eId?` · Transação <code>${e(record.e2eId||meta.e2eId)}</code>`:''}.</p><div class="toolbar"><button type="button" class="primary" data-pix-open-tab>Abrir PDF em nova aba</button><button type="button" class="secondary" data-pix-download>Baixar comprovante</button></div></div></div>`;
  }else{
   stage.innerHTML=`<figure class="pix-image-figure"><img src="${e(activeObjectUrl)}" alt="Comprovante de pagamento de ${e(patientName)}"><figcaption><div class="toolbar"><button type="button" class="secondary" data-pix-open-tab>Abrir imagem em nova aba</button><button type="button" class="primary" data-pix-download>Baixar comprovante</button></div></figcaption></figure>`;
  }
  const openBtn=stage.querySelector('[data-pix-open-tab]');
  if(openBtn)openBtn.onclick=()=>{
   const win=window.open(activeObjectUrl,'_blank');
   if(!win){notify('Permita a abertura de nova aba ou use Baixar comprovante.',true);return;}
   try{win.opener=null;}catch{}
  };
  const dlBtn=stage.querySelector('[data-pix-download]');
  if(dlBtn)dlBtn.onclick=()=>downloadFile(blob,downloadName);
 };

 const replaceInput=dialog.querySelector('[data-pix-replace-input]');
 const replaceStatus=dialog.querySelector('[data-pix-replace-status]');
 if(replaceInput){
  replaceInput.addEventListener('change',async()=>{
   const file=replaceInput.files?.[0];
   if(!file)return;
   replaceInput.disabled=true;
   if(replaceStatus)replaceStatus.textContent='Verificando e salvando comprovante…';
   try{
    const prepared=await preparePixReceiptFile(file);
    const sameHash=Boolean(currentMeta?.sha256&&prepared.sha256===currentMeta.sha256);
    const savedMeta=await savePixReceipt({paymentId:payment.id,prepared});
    if(!sameHash&&typeof onReplaceReceipt==='function'){
     const nextReference=prepared.e2eId?prepared.suggestedReference:(payment.reconciliationReference?.trim()||prepared.suggestedReference);
     await onReplaceReceipt({prepared,reference:nextReference,receiptMeta:savedMeta});
     if(refStrong)refStrong.textContent=nextReference;
    }
    currentMeta=sameHash&&currentMeta?currentMeta:savedMeta;
    await renderRecord();
    const msg=sameHash?'Arquivo original idêntico confirmado e disponível neste aparelho.':'Comprovante atualizado e conferido.';
    if(replaceStatus)replaceStatus.textContent=msg;
    notify(msg);
   }catch(error){
    if(replaceStatus)replaceStatus.textContent=error.message;
    notify(error.message,true);
   }finally{
    replaceInput.value='';
    replaceInput.disabled=false;
   }
  });
 }

 dialog.showModal();
 await renderRecord();
 return dialog;
}
