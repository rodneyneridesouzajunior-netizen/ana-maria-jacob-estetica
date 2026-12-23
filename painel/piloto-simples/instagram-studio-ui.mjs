// Estúdio Instagram · Edição Editorial Multi-Marca (Dra. Ana Maria Jacob & Dra. Rayane Morais + Modo Limpo)
// 100% local no navegador (HTML5 Canvas em alta resolução): não altera o banco da clínica,
// nunca inclui nome de paciente nas artes e exige confirmação de autorização de imagem (LGPD)
// antes de baixar ou compartilhar composições de Antes e Depois.
import {dateKey} from './domain.mjs';
import {attendingProfessionals,getAvailableSlots,professionalBrand,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';
import {currentProfessional,shortName} from './team-identity.mjs';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const CLEAN_STUDIO_BRAND_ID='clean';
export const RAYANE_PROFESSIONAL_ID='prof-rayane-morais';

const FORMATS={
  feed:{label:'Feed (4:5)',short:'4:5',hint:'1080 × 1350 · Melhor proporção no Feed',w:1080,h:1350},
  story:{label:'Stories / Reels / Edits (9:16)',short:'9:16',hint:'1080 × 1920 · Pronto para Stories e app Edits',w:1080,h:1920},
  square:{label:'Quadrado (1:1)',short:'1:1',hint:'1080 × 1080 · Clássico de galeria',w:1080,h:1080},
};

const COMPOSITIONS={
  fullbleed:{label:'Revista (tela cheia)',hint:'Fotos de ponta a ponta com filete dourado e assinatura'},
  gallery:{label:'Galeria (passe-partout)',hint:'Margens amplas de museu com papel editorial fino'},
  cinema:{label:'Vertical (divisão horizontal)',hint:'Antes em cima, Depois embaixo · ideal para Stories/Edits'},
};

const THEMES={
  champagne:{
    label:'Atelier Champagne',
    bg:'#F6F1E9',bg2:'#ECE2D3',surface:'#FBF8F3',
    ink:'#251C17',muted:'#6B5B50',accent:'#A87F3B',accentBright:'#D9B878',
    line:'rgba(168,127,59,.36)',hairline:'rgba(37,28,23,.14)',
    logoTint:'#7E5B24',fullbleedLogoTint:'#FAF2E4',
    washRgb:'26,18,14',dividerColor:'rgba(234,210,164,0.82)',
    swatch:'#F6F1E9',swatchEdge:'#B48C48',isDark:false,
  },
  terracota:{
    label:'Terracota & Champanhe',
    bg:'#FAF4E8',bg2:'#F2E5CA',surface:'#FDF9F1',
    ink:'#2C1E16',muted:'#6E5343',accent:'#8C6245',accentBright:'#D4B07A',
    line:'rgba(140,98,69,.36)',hairline:'rgba(44,30,22,.14)',
    logoTint:'#8C6245',fullbleedLogoTint:'#F8EBC0',
    washRgb:'28,18,13',dividerColor:'rgba(248,235,192,0.84)',
    swatch:'#F8EBC0',swatchEdge:'#8C6245',isDark:false,
  },
  noir:{
    label:'Noir Editorial',
    bg:'#14110F',bg2:'#1D1815',surface:'#1B1613',
    ink:'#F6F0E6',muted:'#C2B4A4',accent:'#D8B56F',accentBright:'#EBD095',
    line:'rgba(216,181,111,.34)',hairline:'rgba(246,240,230,.16)',
    logoTint:'#E7CB8D',fullbleedLogoTint:'#EBD095',
    washRgb:'14,11,9',dividerColor:'rgba(216,181,111,0.86)',
    swatch:'#14110F',swatchEdge:'#D8B56F',isDark:true,
  },
  porcelana:{
    label:'Porcelana Minimal',
    bg:'#FCFBF9',bg2:'#F3EFE9',surface:'#FFFFFF',
    ink:'#221E1C',muted:'#6E655F',accent:'#8E6E3B',accentBright:'#C8A86C',
    line:'rgba(142,110,59,.26)',hairline:'rgba(34,30,28,.12)',
    logoTint:'#3D3026',fullbleedLogoTint:'#FFFFFF',
    washRgb:'24,22,21',dividerColor:'rgba(255,255,255,0.82)',
    swatch:'#FCFBF9',swatchEdge:'#9A7942',isDark:false,
  },
};

const TEXTURES={
  none:{label:'Puro (liso)',alpha:0},
  paper:{label:'Papel fino',alpha:0.038},
  velvet:{label:'Textura suave',alpha:0.062},
};

const MODES=[
  {id:'before_after',label:'Antes e Depois',hint:'Editorial com enquadramento fino'},
  {id:'slots',label:'Horários livres',hint:'Puxado da Agenda, sem nomes'},
  {id:'procedure',label:'Vitrine de procedimento',hint:'Destaque do Catálogo da clínica'},
  {id:'quote',label:'Bastidores / Frase',hint:'Foto ou citação emoldurada'},
  {id:'storytelling',label:'Histórias Reais',hint:'Autoestima · Stories e Reels'},
];

const STORY_SUBMODES={
  sequence:{label:'Sequência de Stories (4 lâminas)',hint:'Narrativa emocionante em 4 capítulos (9:16)'},
  reels_cover:{label:'Capa de Reels (grade 4:5 protegida)',hint:'Assinatura e manchete seguras na grade do perfil'},
  video_overlay:{label:'Moldura transparente p/ Vídeo (Edits / Reels)',hint:'PNG com fundo 100% transparente sobre o vídeo'},
};

const STORY_PRESETS={
  espelho:{
    label:'1. Voltar a se olhar com carinho no espelho',
    seriesTag:'HISTÓRIAS REAIS · AUTOESTIMA',
    slide1:'“Eu evitava fotos e já não me reconhecia no espelho. Achava que a beleza não era mais para mim.”',
    slide2:'Na avaliação, entendemos que ela não precisava se transformar em outra pessoa — só devolver descanso, harmonia e leveza ao próprio rosto.',
    slide3:'Semanas depois, o relato mais bonito não foi sobre um traço isolado. Foi ouvir: “voltei a me olhar com carinho todos os dias”.',
    slide4:'Toda história de autoestima começa com escuta, calma e respeito à sua essência. Quando sentir que é o seu momento, estaremos aqui.',
    reelsHeadline:'“Voltei a me olhar com carinho no espelho”',
    reelsSubtitle:'Uma história real sobre leveza, acolhimento e autoestima',
    overlayTitle:'Histórias reais de autoestima',
  },
  cansaco:{
    label:'2. Quando o cansaço escondia quem ela era por dentro',
    seriesTag:'HISTÓRIAS REAIS · AUTOESTIMA',
    slide1:'“Todo mundo perguntava se eu estava triste ou exausta, mesmo nos meus dias mais felizes. Aquilo foi apagando a minha confiança.”',
    slide2:'Com um planejamento sutil e individualizado, cuidamos dos pontos de sombra e sustentação sem alterar nenhuma expressão dela.',
    slide3:'Reencontrar no espelho a mesma energia que ela sentia por dentro mudou a postura, o sorriso e a segurança de estar entre pessoas.',
    slide4:'Cuidar de você não é vaidade superficial — é alinhar como você se vê com a mulher que você é. Agende sua avaliação individual.',
    reelsHeadline:'Quando o rosto volta a refletir a sua alegria',
    reelsSubtitle:'Naturalidade para suavizar o cansaço sem mudar quem você é',
    overlayTitle:'Quando a autoestima volta a sorrir',
  },
  fotos:{
    label:'3. Sutileza que devolve a confiança nas fotos',
    seriesTag:'HISTÓRIAS REAIS · AUTOESTIMA',
    slide1:'“Nos aniversários da família, eu era sempre quem tirava a foto só para não precisar aparecer. Eu tinha vergonha do meu próprio rosto.”',
    slide2:'Fomos devagar, respeitando cada proporção e priorizando estímulo de colágeno e naturalidade, sem nenhum exagero.',
    slide3:'Na última viagem em família, ela voltou a estar no centro das fotos — tranquila, segura e reconhecendo a própria beleza.',
    slide4:'A estética avançada mais bonita é aquela que ninguém aponta o que foi feito, mas todo mundo percebe como você está radiante.',
    reelsHeadline:'Deixar de se esconder nas fotos em família',
    reelsSubtitle:'Sutileza, técnica e respeito à sua beleza natural',
    overlayTitle:'Beleza natural que devolve a confiança',
  },
};

function stripOuterQuotes(str){
  return String(str||'').trim().replace(/^[“"«'\s]+|[”"»'\s]+$/g,'').trim();
}
function ensureSentence(str){
  const s=String(str||'').trim();
  if(!s)return '';
  return /[.!?…”"]$/.test(s)?s:`${s}.`;
}

function sortedPatients(state){
  return [...(state?.patients||[])].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-BR'));
}
function sortedProcedures(state){
  return [...(state?.procedures||[])].filter(p=>p.active!==false).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-BR'));
}
function patientPhotos(state,patientId){
  if(!patientId)return [];
  const visits=(state?.visits||[]).filter(v=>v.patientId===patientId).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const items=[];
  for(const v of visits){
    for(const p of v.photos||[]){
      items.push({visitId:v.id,date:v.date||'',service:v.service||v.procedureSnapshot?.name||'Atendimento',photo:p});
    }
  }
  return items;
}

export function studioBrandChoices(state){
  const list=attendingProfessionals(state);
  const items=[];
  const ana=list.find(p=>p.id===DEFAULT_PROFESSIONAL_ID)||{id:DEFAULT_PROFESSIONAL_ID,name:'Dra. Ana Maria Jacob'};
  items.push({id:ana.id,label:/^dr\.?a?\b/i.test(ana.name||'')?shortName(ana.name):'Dra. Ana',hint:'Logo e @anamariajacob'});
  for(const p of list){
    if(p.id===ana.id)continue;
    const pb=professionalBrand(state,p.id);
    items.push({id:p.id,label:shortName(p.name)||p.name,hint:`Logo e ${pb.instagram||'marca própria'}`});
  }
  if(!items.some(i=>i.id===RAYANE_PROFESSIONAL_ID)){
    items.push({id:RAYANE_PROFESSIONAL_ID,label:'Dra. Rayane',hint:'Logo e @rayanemoraisestetica'});
  }
  items.push({id:CLEAN_STUDIO_BRAND_ID,label:'Sem logomarca',hint:'Arte limpa, sem logo nem @'});
  return items;
}

export function resolveStudioBrand(state,brandId=DEFAULT_PROFESSIONAL_ID){
  if(brandId===CLEAN_STUDIO_BRAND_ID){
    const fallbackProf=currentProfessional(state)?.id||attendingProfessionals(state)[0]?.id||DEFAULT_PROFESSIONAL_ID;
    return{
      id:CLEAN_STUDIO_BRAND_ID,
      isClean:true,
      isRayane:false,
      professionalId:fallbackProf,
      authorName:'',
      displayName:'Arte limpa',
      fullSignature:'',
      handle:'',
      handleUpper:'',
      specialtyUpper:'ESTÉTICA AVANÇADA',
      defaultTheme:'champagne',
      fileSlug:'arte-limpa',
    };
  }
  const targetId=brandId||DEFAULT_PROFESSIONAL_ID;
  const pb=professionalBrand(state,targetId);
  const isRayane=targetId===RAYANE_PROFESSIONAL_ID||pb.id===RAYANE_PROFESSIONAL_ID||/rayane/i.test(`${pb.name||''} ${pb.brandName||''}`);
  if(isRayane){
    const rawHandle=pb.instagram&&pb.instagram!=='@anamariajacob'?pb.instagram:'@rayanemoraisestetica';
    const handle=rawHandle.startsWith('@')?rawHandle:'@'+rawHandle;
    const authorName=pb.name&&!/ana maria jacob/i.test(pb.name)?pb.name:'Dra. Rayane Morais';
    return{
      id:RAYANE_PROFESSIONAL_ID,
      isClean:false,
      isRayane:true,
      professionalId:pb.id===RAYANE_PROFESSIONAL_ID?pb.id:RAYANE_PROFESSIONAL_ID,
      authorName,
      displayName:authorName,
      fullSignature:`${authorName} · Estética Regenerativa`,
      handle,
      handleUpper:handle.toUpperCase(),
      specialtyUpper:'ESTÉTICA REGENERATIVA',
      defaultTheme:'terracota',
      fileSlug:'dra-rayane-morais',
    };
  }
  const rawHandle=pb.instagram||'@anamariajacob';
  const handle=rawHandle.startsWith('@')?rawHandle:'@'+rawHandle;
  const rawName=pb.name||'Dra. Ana Maria Jacob';
  const authorName=/^dr\.?a?\b/i.test(rawName)?rawName:`Dra. ${rawName}`;
  return{
    id:DEFAULT_PROFESSIONAL_ID,
    isClean:false,
    isRayane:false,
    professionalId:DEFAULT_PROFESSIONAL_ID,
    authorName,
    displayName:authorName,
    fullSignature:`${authorName} · Estética Avançada`,
    handle,
    handleUpper:handle.toUpperCase(),
    specialtyUpper:'ESTÉTICA AVANÇADA',
    defaultTheme:'champagne',
    fileSlug:'dra-ana-maria-jacob',
  };
}

export function nextAvailableDaysText(state,professionalId=''){
  const today=dateKey();
  const base=new Date(today+'T12:00:00');
  const requested=professionalId&&professionalId!==CLEAN_STUDIO_BRAND_ID?professionalId:'';
  const prof=requested||currentProfessional(state)?.id||attendingProfessionals(state)[0]?.id||DEFAULT_PROFESSIONAL_ID;
  const lines=[];
  for(let offset=0;offset<14&&lines.length<5;offset++){
    const d=new Date(base);
    d.setDate(base.getDate()+offset);
    const key=dateKey(d);
    let slots=[];
    try{slots=getAvailableSlots(state,{date:key,professionalId:prof,duration:60,step:60});}catch{slots=[];}
    if(!slots.length)continue;
    const weekday=d.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','');
    const dayLabel=d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
    const cap=weekday.charAt(0).toUpperCase()+weekday.slice(1);
    const sample=slots.length>4?[slots[0],slots[Math.floor(slots.length/2)],slots[slots.length-1]]:slots;
    lines.push(`${cap} ${dayLabel} · ${sample.join(' · ')}`);
  }
  if(!lines.length){
    if(prof===RAYANE_PROFESSIONAL_ID){
      return 'Segunda · 09:00 · 11:30 · 18:00 · 20:00\nTerça · 08:30 · 17:30 · 19:30\nQuinta · 09:00 · 12:00 · 18:30\nSexta · 10:00 · 17:00 · 19:00';
    }
    return 'Terça · 09:30 · 14:00 · 16:30\nQuarta · 10:00 · 15:00\nQuinta · 09:00 · 13:30 · 17:00\nSexta · 10:30 · 14:30';
  }
  return lines.join('\n');
}

export function captionFor(draft,state=null){
  const brand=resolveStudioBrand(state,draft.brandId);
  const handle=brand.handle;
  const placeLine=brand.isClean?'Betim/MG':`Betim/MG · ${brand.authorName}`;
  const placeHandleLine=brand.isClean?'Betim/MG':`Betim/MG · ${handle}`;
  const tagMain=brand.isRayane?'#esteticaregenerativa #harmonizacaofacial':'#esteticaavancada #naturalidade';
  const handlePrefix=handle?`${handle} `:'';
  if(draft.mode==='before_after'){
    const title=(draft.title||'').trim()||(brand.isRayane?'Harmonização & Estética Regenerativa':'Estética Avançada');
    return `${title} — naturalidade, técnica e cuidado em cada detalhe.\n\nCada rosto é único e todo protocolo começa por uma avaliação individualizada em consultório.\n\n• Agende sua avaliação pelo link na bio ou WhatsApp.\n• ${placeLine}\n\n*Resultados individuais variam conforme avaliação clínica. Imagem publicada com autorização expressa da paciente.*\n\n${handlePrefix}${tagMain} #betim`;
  }
  if(draft.mode==='slots'){
    return `Agenda da semana aberta ✨\n\nSeparamos os horários disponíveis para avaliação e atendimento${brand.isClean?'':' com '+brand.authorName}. Escolha o melhor momento para cuidar de você.\n\n• Reserve seu horário pelo link na bio ou WhatsApp.\n• ${placeHandleLine}\n\n#agendadasemana ${tagMain} #betim`;
  }
  if(draft.mode==='procedure'){
    const title=(draft.title||'').trim()||'Cuidado Personalizado';
    return `${title} ✨\n\n${draft.bullet1?`• ${draft.bullet1}\n`:''}${draft.bullet2?`• ${draft.bullet2}\n`:''}${draft.bullet3?`• ${draft.bullet3}\n`:''}\nAgende sua avaliação individual pelo link na bio para entender o que faz sentido para você.\n\n${placeHandleLine} ${tagMain}`;
  }
  if(draft.mode==='storytelling'){
    const rawHook=draft.storySubmode==='reels_cover'?(draft.reelsHeadline||draft.storySlide1):draft.storySlide1;
    const hook=stripOuterQuotes(rawHook)||'Voltar a se olhar com carinho no espelho';
    const care=ensureSentence(stripOuterQuotes(draft.storySlide2));
    const impact=ensureSentence(draft.storySlide3);
    return `“${hook}” ✨\n\nPor trás de cada protocolo bem indicado existe uma história real de autoestima, escuta e acolhimento.\n\n${care?`${care}\n\n`:''}${impact?`${impact}\n\n`:''}• Agende sua avaliação individualizada pelo link na bio ou WhatsApp.\n• ${placeLine}\n\n*Relato real compartilhado sem identificação para proteção integral da privacidade (LGPD). Resultados são individuais e dependem de avaliação clínica.*\n\n${handlePrefix}#historiasreais #autoestima ${tagMain} #betim`;
  }
  return `${(draft.quoteText||'').trim()||'Beleza natural se constrói com técnica, calma e olhar individual.'}\n\n• Agende sua avaliação pelo link na bio.\n• ${placeHandleLine}`;
}

function spokenScriptFor(draft){
  const s1=stripOuterQuotes(draft.storySlide1)||'Eu evitava fotos e já não me reconhecia no espelho.';
  const s2=ensureSentence(stripOuterQuotes(draft.storySlide2)||'Na avaliação, cuidamos da harmonia do rosto com muita sutileza e respeito à essência dela.');
  const s3=ensureSentence(draft.storySlide3||'Semanas depois, o mais emocionante foi ver a confiança dela voltar a brilhar no espelho.');
  const s4=ensureSentence(stripOuterQuotes(draft.storySlide4)||'Toda história de autoestima começa com escuta, calma e naturalidade.');
  const hasCta=/avaliaç|bio|whatsapp|agend/i.test(s4);
  const closing=hasCta
    ?s4
    :`${s4} Se você também sente que chegou o seu momento de se olhar com esse carinho, toque no link da bio para agendarmos a sua avaliação individual.`;
  return `[Olhando para a câmera · tom calmo e acolhedor · 30 a 45 seg]\n\nEsses dias, aqui no consultório, eu ouvi um desabafo que muitas mulheres guardam em silêncio:\n“${s1}”\n\n${s2}\n\n${s3}\n\n${closing}`;
}

function loadImage(src){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.crossOrigin='anonymous';
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('Não foi possível carregar a imagem selecionada.'));
    img.src=src;
  });
}

// Calcula a caixa exata não-transparente da logo para eliminar bordas vazias e deixar a assinatura nítida.
function buildTrimmedLogo(img){
  const w=img.naturalWidth,h=img.naturalHeight;
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,w,h).data;
  let minX=w,minY=h,maxX=0,maxY=0;
  for(let y=0;y<h;y+=2){
    for(let x=0;x<w;x+=2){
      if(data[(y*w+x)*4+3]>16){
        if(x<minX)minX=x;
        if(y<minY)minY=y;
        if(x>maxX)maxX=x;
        if(y>maxY)maxY=y;
      }
    }
  }
  if(maxX<=minX||maxY<=minY)return{canvas:c,w,h,cache:new Map()};
  const pad=8;
  const sx=Math.max(0,minX-pad),sy=Math.max(0,minY-pad);
  const sw=Math.min(w-sx,maxX-minX+pad*2),sh=Math.min(h-sy,maxY-minY+pad*2);
  const trimmed=document.createElement('canvas');
  trimmed.width=sw;trimmed.height=sh;
  trimmed.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
  return{canvas:trimmed,w:sw,h:sh,cache:new Map()};
}

function getTintedLogo(trimmed,color){
  if(!trimmed)return null;
  if(!color||color==='original')return trimmed.canvas;
  if(trimmed.cache.has(color))return trimmed.cache.get(color);
  const c=document.createElement('canvas');
  c.width=trimmed.w;c.height=trimmed.h;
  const ctx=c.getContext('2d');
  ctx.drawImage(trimmed.canvas,0,0);
  ctx.globalCompositeOperation='source-in';
  ctx.fillStyle=color;
  ctx.fillRect(0,0,trimmed.w,trimmed.h);
  trimmed.cache.set(color,c);
  return c;
}

// Textura sutil de papel editorial gerada uma única vez (nunca distorce a pele da foto!).
let grainPatternCanvas=null;
function getGrainCanvas(){
  if(grainPatternCanvas)return grainPatternCanvas;
  const c=document.createElement('canvas');
  c.width=180;c.height=180;
  const ctx=c.getContext('2d');
  const img=ctx.createImageData(180,180);
  let seed=48271;
  const rand=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
  for(let i=0;i<img.data.length;i+=4){
    const v=rand()>0.5?240:30;
    img.data[i]=v;img.data[i+1]=v-4;img.data[i+2]=v-10;
    img.data[i+3]=Math.round(rand()*255);
  }
  ctx.putImageData(img,0,0);
  grainPatternCanvas=c;
  return c;
}

function applyPaperTexture(ctx,W,H,textureId){
  const cfg=TEXTURES[textureId]||TEXTURES.none;
  if(!cfg.alpha)return;
  ctx.save();
  ctx.globalAlpha=cfg.alpha;
  const pat=ctx.createPattern(getGrainCanvas(),'repeat');
  if(pat){ctx.fillStyle=pat;ctx.fillRect(0,0,W,H);}
  ctx.restore();
}

function drawTrackedText(ctx,text,cx,y,tracking=4,align='center'){
  const str=String(text||'');
  if(!str)return;
  const chars=[...str];
  const widths=chars.map(ch=>ctx.measureText(ch).width);
  const total=widths.reduce((a,b)=>a+b,0)+tracking*Math.max(0,chars.length-1);
  let x=align==='center'?cx-total/2:align==='right'?cx-total:cx;
  ctx.save();
  ctx.textAlign='left';
  for(let i=0;i<chars.length;i++){
    ctx.fillText(chars[i],x,y);
    x+=widths[i]+tracking;
  }
  ctx.restore();
}

function wrapLines(ctx,text,maxWidth,maxLines=5){
  const paragraphs=String(text||'').split(/\r?\n/);
  const out=[];
  for(const raw of paragraphs){
    const words=raw.trim().split(/\s+/).filter(Boolean);
    if(!words.length){if(out.length&&out.length<maxLines)out.push('');continue;}
    let line=words[0];
    for(let i=1;i<words.length;i++){
      const test=line+' '+words[i];
      if(ctx.measureText(test).width<=maxWidth)line=test;
      else{out.push(line);line=words[i];if(out.length>=maxLines)return out;}
    }
    out.push(line);
    if(out.length>=maxLines)return out;
  }
  return out.slice(0,maxLines);
}

function drawCoverPhoto(ctx,img,box,frame,{placeholder='Adicionar foto',isDark=false}={}){
  const {x,y,w,h}=box;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,w,h);
  ctx.clip();

  if(img&&img.naturalWidth&&img.naturalHeight){
    const baseScale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const zoom=Math.max(1,Math.min(2.6,Number(frame?.zoom)||1));
    const scale=baseScale*zoom;
    const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
    // Permite deslocar suavemente mesmo no zoom 1.0x se a imagem tiver sobra lateral/vertical,
    // e oferece margem extra ao dar zoom para centralizar olhos e rosto com precisão.
    const slackX=Math.max(0,(dw-w)/2);
    const slackY=Math.max(0,(dh-h)/2);
    const dx=x+(w-dw)/2+((Number(frame?.offsetX)||0)/100)*slackX;
    const dy=y+(h-dh)/2+((Number(frame?.offsetY)||0)/100)*slackY;
    ctx.fillStyle=isDark?'#1C1714':'#EAE3D8';
    ctx.fillRect(x,y,w,h);
    ctx.drawImage(img,dx,dy,dw,dh);
  }else{
    const g=ctx.createLinearGradient(x,y,x,y+h);
    if(isDark){g.addColorStop(0,'#231D1A');g.addColorStop(1,'#181412');}
    else{g.addColorStop(0,'#EFE9DF');g.addColorStop(1,'#E4DBCD');}
    ctx.fillStyle=g;
    ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=isDark?'rgba(212,175,105,.22)':'rgba(154,121,66,.26)';
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.arc(x+w/2,y+h/2-22,34,0,Math.PI*2);
    ctx.stroke();
    ctx.fillStyle=isDark?'rgba(246,240,230,.58)':'rgba(37,28,23,.48)';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='400 24px Poppins, sans-serif';
    ctx.fillText('+',x+w/2,y+h/2-21);
    ctx.font='500 22px Poppins, sans-serif';
    ctx.fillText(placeholder,x+w/2,y+h/2+40);
  }
  ctx.restore();
}

function drawCroppedLogo(ctx,trimmed,cx,topY,targetH,{tint='original',opacity=1,shadow=false,fallbackText='DRA. ANA MARIA JACOB',skip=false}={}){
  if(skip||opacity<=0)return 0;
  if(!trimmed){
    if(!fallbackText)return 0;
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.fillStyle=tint==='original'?'#8B6420':tint;
    ctx.font='500 38px Cormorant, Georgia, serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,fallbackText,cx,topY,5,'center');
    ctx.restore();
    return 44;
  }
  const src=getTintedLogo(trimmed,tint);
  const maxW=Math.round((ctx.canvas?.width||1080)*0.72);
  let w=targetH*(trimmed.w/trimmed.h),h=targetH;
  if(w>maxW){const ratio=maxW/w;w=maxW;h=Math.round(targetH*ratio);}
  ctx.save();
  ctx.globalAlpha=opacity;
  if(shadow){
    ctx.shadowColor='rgba(12,8,6,.48)';
    ctx.shadowBlur=18;
    ctx.shadowOffsetY=3;
  }
  ctx.drawImage(src,cx-w/2,topY+(targetH-h)/2,w,h);
  ctx.restore();
  return targetH;
}

function activeTrimmedLogo(assets,brand){
  if(brand.isClean)return null;
  return brand.isRayane?(assets.rayaneLogoTrimmed||null):assets.logoTrimmed;
}

function computeBeforeAfterBoxes(draft,W,H){
  const isStory=draft.format==='story';
  const isSquare=draft.format==='square';
  const comp=draft.composition||'fullbleed';
  if(comp==='cinema'){
    // Cabeçalho e rodapé editoriais dedicados: a assinatura NUNCA sobrepõe a testa da paciente
    // e respeita as áreas seguras de Stories / Reels / Edits!
    const headerH=isStory?296:isSquare?166:208;
    const footerH=isStory?252:isSquare?138:168;
    const bodyH=H-headerH-footerH;
    const half=(bodyH-2)/2;
    return{
      headerH,footerH,
      before:{x:0,y:headerH,w:W,h:half},
      after:{x:0,y:headerH+half+2,w:W,h:half},
      divider:{x1:0,y1:headerH+half+1,x2:W,y2:headerH+half+1,horizontal:true},
    };
  }
  if(comp==='gallery'){
    const sidePad=Math.round(W*0.068);
    const topSafe=isStory?Math.round(H*0.185):isSquare?Math.round(H*0.205):Math.round(H*0.192);
    const bottomSafe=isStory?Math.round(H*0.165):isSquare?Math.round(H*0.175):Math.round(H*0.175);
    const gap=isStory?46:18;
    const areaW=W-sidePad*2;
    const areaH=H-topSafe-bottomSafe;
    if(isStory){
      const bh=(areaH-gap)/2;
      return{
        before:{x:sidePad,y:topSafe,w:areaW,h:bh},
        after:{x:sidePad,y:topSafe+bh+gap,w:areaW,h:bh},
        divider:null,
      };
    }
    const bw=(areaW-gap)/2;
    return{
      before:{x:sidePad,y:topSafe,w:bw,h:areaH},
      after:{x:sidePad+bw+gap,y:topSafe,w:bw,h:areaH},
      divider:null,
    };
  }
  // Editorial Full-Bleed (tela cheia de revista)
  const halfW=(W-2)/2;
  return{
    before:{x:0,y:0,w:halfW,h:H},
    after:{x:halfW+2,y:0,w:halfW,h:H},
    divider:{x1:halfW+1,y1:0,x2:halfW+1,y2:H,horizontal:false},
  };
}

function drawEditorialTag(ctx,text,x,y,{align='left',baseline='bottom'}={}){
  ctx.save();
  ctx.font='500 17px Poppins, sans-serif';
  const chars=[...String(text||'')];
  const tracking=5;
  const textW=chars.reduce((sum,ch)=>sum+ctx.measureText(ch).width,0)+tracking*Math.max(0,chars.length-1);
  const padX=16,padY=9;
  const boxW=textW+padX*2,boxH=34;
  const bx=align==='center'?x-boxW/2:align==='right'?x-boxW:x;
  const by=baseline==='bottom'?y-boxH:y;
  ctx.fillStyle='rgba(20,16,14,0.56)';
  ctx.fillRect(bx,by,boxW,boxH);
  ctx.strokeStyle='rgba(232,201,136,0.46)';
  ctx.lineWidth=1;
  ctx.strokeRect(bx+0.5,by+0.5,boxW-1,boxH-1);
  ctx.fillStyle='#FAF5EC';
  ctx.textBaseline='middle';
  drawTrackedText(ctx,text,bx+padX,by+boxH/2+0.5,tracking,'left');
  ctx.restore();
}

function drawDiamondDivider(ctx,cx,cy,halfW,color,{diamondR=5}={}){
  ctx.save();
  ctx.strokeStyle=color;
  ctx.lineWidth=1.4;
  const gap=diamondR+12;
  if(halfW>gap){
    ctx.beginPath();
    ctx.moveTo(cx-halfW,cy);ctx.lineTo(cx-gap,cy);
    ctx.moveTo(cx+gap,cy);ctx.lineTo(cx+halfW,cy);
    ctx.stroke();
  }
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.moveTo(cx,cy-diamondR);
  ctx.lineTo(cx+diamondR,cy);
  ctx.lineTo(cx,cy+diamondR);
  ctx.lineTo(cx-diamondR,cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCoutureCorners(ctx,box,color,{arm=62,inset=11,innerAlpha=0.45,jewel=true}={}){
  const {x,y,w,h}=box;
  const corners=[
    [x,y,1,1],
    [x+w,y,-1,1],
    [x,y+h,1,-1],
    [x+w,y+h,-1,-1],
  ];
  ctx.save();
  ctx.strokeStyle=color;
  ctx.lineWidth=1.75;
  for(const [cx,cy,dx,dy] of corners){
    ctx.beginPath();
    ctx.moveTo(cx+dx*arm,cy);
    ctx.lineTo(cx,cy);
    ctx.lineTo(cx,cy+dy*arm);
    ctx.stroke();
    if(jewel){
      ctx.fillStyle=color;
      ctx.beginPath();
      ctx.arc(cx+dx*4,cy+dy*4,2.2,0,Math.PI*2);
      ctx.fill();
    }
  }
  if(inset>0&&arm>inset+18){
    ctx.globalAlpha*=innerAlpha;
    ctx.lineWidth=1;
    const innerArm=arm-inset-10;
    for(const [cx,cy,dx,dy] of corners){
      const ix=cx+dx*inset,iy=cy+dy*inset;
      ctx.beginPath();
      ctx.moveTo(ix+dx*innerArm,iy);
      ctx.lineTo(ix,iy);
      ctx.lineTo(ix,iy+dy*innerArm);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGuidePill(ctx,text,cx,cy){
  ctx.save();
  ctx.font='600 17px Poppins, sans-serif';
  const padX=18,boxH=34;
  const tw=ctx.measureText(text).width;
  const bw=tw+padX*2;
  ctx.fillStyle='rgba(20,16,14,0.84)';
  ctx.fillRect(cx-bw/2,cy-boxH/2,bw,boxH);
  ctx.strokeStyle='rgba(232,201,136,0.82)';
  ctx.lineWidth=1.2;
  ctx.strokeRect(cx-bw/2+0.5,cy-boxH/2+0.5,bw-1,boxH-1);
  ctx.fillStyle='#FAF2E4';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,cx,cy+0.5);
  ctx.restore();
}

function paintStorySequenceSlide(ctx,W,H,draft,assets,theme,brand){
  applyPaperTexture(ctx,W,H,draft.texture);
  const slide=Math.max(1,Math.min(4,Number(draft.storySlide)||1));
  const m=48;
  const pad=96;
  const logoImg=activeTrimmedLogo(assets,brand);
  const logoOpts={tint:theme.logoTint,opacity:draft.logoOpacity,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean};

  // Moldura arquitetônica de alta costura
  ctx.strokeStyle=theme.line;
  ctx.lineWidth=1.4;
  ctx.strokeRect(m,m,W-m*2,H-m*2);
  drawCoutureCorners(ctx,{x:m,y:m,w:W-m*2,h:H-m*2},theme.accent,{arm:54,inset:10,jewel:true});

  // Barra editorial dos 4 capítulos dentro da zona segura superior
  const segW=112,segGap=14;
  const totalSegW=segW*4+segGap*3;
  const segStartX=(W-totalSegW)/2;
  const segY=186;
  for(let i=1;i<=4;i++){
    ctx.fillStyle=i===slide?theme.accent:(i<slide?theme.line:theme.hairline);
    ctx.fillRect(segStartX+(i-1)*(segW+segGap),segY,segW,i===slide?3:2);
  }

  const seriesTag=(draft.storySeriesTag||'HISTÓRIAS REAIS · AUTOESTIMA').trim().toUpperCase();
  ctx.fillStyle=theme.accent;
  ctx.font='500 17px Poppins, sans-serif';
  ctx.textBaseline='top';
  drawTrackedText(ctx,`${seriesTag}  ·  0${slide} / 04`,W/2,212,5,'center');

  let interactiveBoxes=null;

  if(slide===1){
    drawCroppedLogo(ctx,logoImg,W/2,264,136,logoOpts);
    ctx.fillStyle=theme.muted;
    ctx.font='500 16px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'CAPÍTULO 01 · O SENTIMENTO ANTES',W/2,436,6,'center');

    ctx.save();
    ctx.fillStyle=theme.accent;
    ctx.globalAlpha=0.45;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font='400 168px Cormorant, Georgia, serif';
    ctx.fillText('“',W/2,510);
    ctx.restore();

    const raw=draft.storySlide1.trim()||STORY_PRESETS.espelho.slide1;
    const quoteText=/^[“"]/.test(raw)?raw:`“${raw}”`;
    const fontSize=quoteText.length>190?56:64;
    const lineH=quoteText.length>190?72:82;
    ctx.fillStyle=theme.ink;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font=`italic 400 ${fontSize}px Cormorant, Georgia, serif`;
    const lines=wrapLines(ctx,quoteText,W-pad*2,8);
    const blockH=lines.length*lineH;
    let ty=Math.max(648,Math.round(1030-blockH/2));
    for(const line of lines){
      ctx.fillText(line,W/2,ty);
      ty+=lineH;
    }
    drawDiamondDivider(ctx,W/2,Math.min(1560,ty+44),88,theme.accent);

    ctx.fillStyle=theme.muted;
    ctx.font='400 16px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'RELATO REAL EM CONSULTÓRIO · IDENTIDADE PRESERVADA',W/2,1638,3,'center');
    ctx.fillStyle=theme.accent;
    ctx.font='500 17px Poppins, sans-serif';
    drawTrackedText(ctx,'TOQUE PARA CONTINUAR A HISTÓRIA  →',W/2,1690,4,'center');
    if(!brand.isClean){
      ctx.fillStyle=theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      drawTrackedText(ctx,brand.handleUpper,W/2,1744,6,'center');
    }
  }else if(slide===2){
    drawCroppedLogo(ctx,logoImg,W/2,264,128,logoOpts);
    ctx.fillStyle=theme.muted;
    ctx.font='500 16px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'CAPÍTULO 02 · O OLHAR E O ACOLHIMENTO',W/2,428,6,'center');

    ctx.fillStyle=theme.accent;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font='400 50px Cormorant, Georgia, serif';
    ctx.fillText('II',W/2,492);
    drawDiamondDivider(ctx,W/2,566,84,theme.accent);

    const body=draft.storySlide2.trim()||STORY_PRESETS.espelho.slide2;
    const fontSize=body.length>195?52:58;
    const lineH=body.length>195?68:76;
    ctx.fillStyle=theme.ink;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font=`400 ${fontSize}px Cormorant, Georgia, serif`;
    const lines=wrapLines(ctx,body,W-pad*2,8);
    const blockH=lines.length*lineH;
    let ty=Math.max(630,Math.round(1030-blockH/2));
    for(const line of lines){
      ctx.fillText(line,W/2,ty);
      ty+=lineH;
    }

    const pillY=Math.min(1560,ty+48);
    ctx.fillStyle=theme.accent;
    ctx.fillRect(W/2-38,pillY,76,1.5);
    ctx.font='500 16px Poppins, sans-serif';
    drawTrackedText(ctx,'ESCUTA INDIVIDUALIZADA · NATURALIDADE · SEM EXAGEROS',W/2,pillY+24,4,'center');

    ctx.fillStyle=theme.accent;
    ctx.font='500 17px Poppins, sans-serif';
    drawTrackedText(ctx,'CONTINUA NA PRÓXIMA LÂMINA  →',W/2,1690,4,'center');
    if(!brand.isClean){
      ctx.fillStyle=theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      drawTrackedText(ctx,brand.handleUpper,W/2,1744,6,'center');
    }
  }else if(slide===3){
    ctx.fillStyle=theme.muted;
    ctx.font='500 16px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'CAPÍTULO 03 · O REENCONTRO COM A AUTOESTIMA',W/2,254,5,'center');

    const body=draft.storySlide3.trim()||STORY_PRESETS.espelho.slide3;
    if(assets.storyPhoto){
      const box={x:96,y:310,w:W-192,h:700};
      interactiveBoxes={storyPhoto:box};
      drawCoverPhoto(ctx,assets.storyPhoto,box,draft.storyPhoto,{placeholder:'Foto opcional',isDark:theme.isDark});
      ctx.strokeStyle=theme.hairline;
      ctx.lineWidth=1.5;
      ctx.strokeRect(box.x,box.y,box.w,box.h);
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=1;
      ctx.strokeRect(box.x-8,box.y-8,box.w+16,box.h+16);

      const fontSize=body.length>185?44:50;
      const lineH=body.length>185?58:64;
      ctx.fillStyle=theme.ink;
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font=`italic 400 ${fontSize}px Cormorant, Georgia, serif`;
      const lines=wrapLines(ctx,body,W-pad*2,6);
      const blockH=lines.length*lineH;
      let ty=Math.max(1056,Math.round(1335-blockH/2));
      for(const line of lines){
        ctx.fillText(line,W/2,ty);
        ty+=lineH;
      }

      if(!brand.isClean){
        ctx.fillStyle=theme.accent;
        ctx.fillRect(W/2-36,1666,72,1.5);
        ctx.fillStyle=theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        drawTrackedText(ctx,brand.handleUpper,W/2,1688,6,'center');
      }
      ctx.save();
      ctx.globalAlpha=0.78;
      ctx.font='400 14px Poppins, sans-serif';
      ctx.textAlign='center';
      ctx.fillText('Relato e imagem publicados com autorização expressa · Resultados individuais',W/2,1732);
      ctx.restore();
    }else{
      drawCroppedLogo(ctx,logoImg,W/2,306,132,logoOpts);
      ctx.fillStyle=theme.accent;
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font='400 50px Cormorant, Georgia, serif';
      ctx.fillText('III',W/2,486);
      drawDiamondDivider(ctx,W/2,560,84,theme.accent);

      const fontSize=body.length>195?54:60;
      const lineH=body.length>195?70:78;
      ctx.fillStyle=theme.ink;
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font=`italic 400 ${fontSize}px Cormorant, Georgia, serif`;
      const lines=wrapLines(ctx,body,W-pad*2,8);
      const blockH=lines.length*lineH;
      let ty=Math.max(630,Math.round(1035-blockH/2));
      for(const line of lines){
        ctx.fillText(line,W/2,ty);
        ty+=lineH;
      }
      drawDiamondDivider(ctx,W/2,Math.min(1560,ty+46),78,theme.accent);

      ctx.fillStyle=theme.accent;
      ctx.font='500 17px Poppins, sans-serif';
      drawTrackedText(ctx,'CONVITE FINAL A SEGUIR  →',W/2,1690,4,'center');
      if(!brand.isClean){
        ctx.fillStyle=theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        drawTrackedText(ctx,brand.handleUpper,W/2,1744,6,'center');
      }
    }
  }else{
    // Lâmina 04 · Convite Acolhedor com assinatura completa
    drawCroppedLogo(ctx,logoImg,W/2,276,174,logoOpts);
    ctx.fillStyle=theme.accent;
    ctx.font='500 16px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'CAPÍTULO 04 · SEU MOMENTO DE CUIDADO',W/2,488,6,'center');
    drawDiamondDivider(ctx,W/2,542,76,theme.accent);

    const body=draft.storySlide4.trim()||STORY_PRESETS.espelho.slide4;
    const fontSize=body.length>195?50:56;
    const lineH=body.length>195?66:74;
    ctx.fillStyle=theme.ink;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font=`italic 400 ${fontSize}px Cormorant, Georgia, serif`;
    const lines=wrapLines(ctx,body,W-pad*2,7);
    const blockH=lines.length*lineH;
    let ty=Math.max(598,Math.round(915-blockH/2));
    for(const line of lines){
      ctx.fillText(line,W/2,ty);
      ty+=lineH;
    }

    // Cartão arquitetônico de convite para avaliação
    const card={x:108,y:1294,w:W-216,h:220};
    ctx.save();
    ctx.fillStyle=theme.surface;
    ctx.globalAlpha=theme.isDark?0.74:0.82;
    ctx.fillRect(card.x,card.y,card.w,card.h);
    ctx.restore();
    ctx.strokeStyle=theme.line;
    ctx.lineWidth=1.5;
    ctx.strokeRect(card.x,card.y,card.w,card.h);
    ctx.strokeStyle=theme.hairline;
    ctx.lineWidth=1;
    ctx.strokeRect(card.x+8,card.y+8,card.w-16,card.h-16);

    ctx.fillStyle=theme.ink;
    ctx.font='500 20px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'AGENDE SUA AVALIAÇÃO INDIVIDUAL',W/2,card.y+50,4,'center');
    drawDiamondDivider(ctx,W/2,card.y+106,64,theme.accent,{diamondR:4});
    ctx.fillStyle=theme.muted;
    ctx.font='400 21px Poppins, sans-serif';
    ctx.textAlign='center';
    ctx.fillText('Link na bio ou WhatsApp · Atendimento com hora marcada',W/2,card.y+136);

    // Assinatura editorial completa da doutora selecionada (ou oculta no modo Sem logomarca)
    if(!brand.isClean){
      ctx.fillStyle=theme.ink;
      ctx.font='500 38px Cormorant, Georgia, serif';
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.fillText(brand.fullSignature,W/2,1594);
      ctx.fillStyle=theme.accent;
      ctx.fillRect(W/2-38,1658,76,1.5);
      ctx.fillStyle=theme.muted;
      ctx.font='500 18px Poppins, sans-serif';
      drawTrackedText(ctx,`${brand.handleUpper} · BETIM / MG`,W/2,1682,5,'center');
    }
    ctx.save();
    ctx.globalAlpha=0.74;
    ctx.font='400 14px Poppins, sans-serif';
    ctx.textAlign='center';
    ctx.fillText('Avaliação clínica individualizada · Privacidade protegida (LGPD)',W/2,brand.isClean?1682:1732);
    ctx.restore();
  }

  return interactiveBoxes;
}

function paintReelsCover(ctx,W,H,draft,assets,theme,brand,{showGuides=false}={}){
  // Janela central exata 4:5 (1080 × 1350) na grade do perfil: y entre 285 e 1635!
  const GRID_TOP=285,GRID_BOT=1635;
  const pad=96;
  const hasPhoto=Boolean(assets.reelsPhoto);
  const useLight=hasPhoto||theme.isDark;
  let interactiveBoxes=null;

  if(hasPhoto){
    const box={x:0,y:0,w:W,h:H};
    interactiveBoxes={reelsPhoto:box};
    drawCoverPhoto(ctx,assets.reelsPhoto,box,draft.reelsPhoto,{placeholder:'Foto de capa',isDark:true});

    const wash=theme.washRgb||'18,13,11';
    const topGrad=ctx.createLinearGradient(0,0,0,660);
    topGrad.addColorStop(0,`rgba(${wash},0.72)`);
    topGrad.addColorStop(0.58,`rgba(${wash},0.42)`);
    topGrad.addColorStop(1,`rgba(${wash},0)`);
    ctx.fillStyle=topGrad;
    ctx.fillRect(0,0,W,660);

    const botGrad=ctx.createLinearGradient(0,860,0,H);
    botGrad.addColorStop(0,`rgba(${wash},0)`);
    botGrad.addColorStop(0.42,`rgba(${wash},0.56)`);
    botGrad.addColorStop(0.82,`rgba(${wash},0.86)`);
    botGrad.addColorStop(1,`rgba(${wash},0.92)`);
    ctx.fillStyle=botGrad;
    ctx.fillRect(0,860,W,H-860);

    drawCoutureCorners(ctx,{x:54,y:GRID_TOP+30,w:W-108,h:GRID_BOT-GRID_TOP-60},'rgba(232,201,136,0.68)',{arm:48,inset:9,jewel:true});
  }else{
    applyPaperTexture(ctx,W,H,draft.texture);
    // Moldura externa 9:16 sutil + moldura nobre posicionada dentro da janela 4:5 da grade
    ctx.strokeStyle=theme.hairline;
    ctx.lineWidth=1.2;
    ctx.strokeRect(36,48,W-72,H-96);
    const safeFrame={x:56,y:GRID_TOP+28,w:W-112,h:GRID_BOT-GRID_TOP-56};
    ctx.strokeStyle=theme.line;
    ctx.lineWidth=1.5;
    ctx.strokeRect(safeFrame.x,safeFrame.y,safeFrame.w,safeFrame.h);
    drawCoutureCorners(ctx,safeFrame,theme.accent,{arm:54,inset:10,jewel:true});
  }

  // Assinatura protegida dentro da janela 4:5 (y >= 342 > 285)
  drawCroppedLogo(ctx,activeTrimmedLogo(assets,brand),W/2,342,150,{
    tint:useLight?'#FAF2E4':theme.logoTint,
    opacity:draft.logoOpacity,
    shadow:useLight,
    fallbackText:brand.authorName.toUpperCase(),
    skip:brand.isClean,
  });

  const headline=(draft.reelsHeadline||'').trim()||STORY_PRESETS.espelho.reelsHeadline;
  const subtitle=(draft.reelsSubtitle||'').trim();
  const seriesTag=(draft.storySeriesTag||'HISTÓRIAS REAIS · AUTOESTIMA').trim().toUpperCase();

  ctx.save();
  if(useLight){
    ctx.shadowColor='rgba(10,7,5,0.62)';
    ctx.shadowBlur=16;
  }

  ctx.font='400 24px Poppins, sans-serif';
  const subLines=subtitle?wrapLines(ctx,subtitle,W-pad*2,2):[];
  const headSize=headline.length>72?62:72;
  const headLineH=headline.length>72?74:84;
  ctx.font=`italic 500 ${headSize}px Cormorant, Georgia, serif`;
  const headLines=wrapLines(ctx,headline,W-pad*2,3);

  if(hasPhoto){
    // Com foto: posiciona manchete no terço inferior da janela 4:5 para deixar o rosto livre no centro!
    const handleY=1548;
    const subStartY=handleY-34-subLines.length*34;
    const headStartY=subStartY-(subLines.length?22:12)-headLines.length*headLineH;

    if(seriesTag){
      ctx.fillStyle=useLight?'#E8C988':theme.accent;
      ctx.font='500 17px Poppins, sans-serif';
      ctx.textBaseline='top';
      drawTrackedText(ctx,seriesTag,W/2,headStartY-38,6,'center');
    }

    ctx.fillStyle='#FAF5EC';
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font=`italic 500 ${headSize}px Cormorant, Georgia, serif`;
    headLines.forEach((line,i)=>ctx.fillText(line,W/2,headStartY+i*headLineH));

    if(subLines.length){
      ctx.fillStyle='rgba(250,245,236,0.88)';
      ctx.font='400 23px Poppins, sans-serif';
      subLines.forEach((line,i)=>ctx.fillText(line,W/2,subStartY+i*34));
    }

    if(!brand.isClean){
      ctx.fillStyle='#E8C988';
      ctx.fillRect(W/2-36,handleY-20,72,1.5);
      ctx.fillStyle='rgba(250,245,236,0.94)';
      ctx.font='500 17px Poppins, sans-serif';
      drawTrackedText(ctx,brand.handleUpper,W/2,handleY,6,'center');
    }
  }else{
    // Sem foto: composição editorial escultural centralizada na janela 4:5
    if(seriesTag){
      ctx.fillStyle=theme.accent;
      ctx.font='500 17px Poppins, sans-serif';
      ctx.textBaseline='top';
      drawTrackedText(ctx,seriesTag,W/2,612,7,'center');
    }
    drawDiamondDivider(ctx,W/2,664,86,theme.accent);

    const totalTextH=headLines.length*headLineH+(subLines.length?36+subLines.length*36:0);
    let cy=Math.max(720,Math.round(1035-totalTextH/2));
    ctx.fillStyle=useLight?'#FAF5EC':theme.ink;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font=`italic 500 ${headSize}px Cormorant, Georgia, serif`;
    for(const line of headLines){
      ctx.fillText(line,W/2,cy);
      cy+=headLineH;
    }
    if(subLines.length){
      cy+=24;
      ctx.fillStyle=useLight?'rgba(250,245,236,0.84)':theme.muted;
      ctx.font='400 24px Poppins, sans-serif';
      for(const line of subLines){
        ctx.fillText(line,W/2,cy);
        cy+=36;
      }
    }
    if(!brand.isClean){
      drawDiamondDivider(ctx,W/2,1492,72,useLight?'#E8C988':theme.accent,{diamondR:4});
      ctx.fillStyle=useLight?'rgba(250,245,236,0.90)':theme.muted;
      ctx.font='500 18px Poppins, sans-serif';
      drawTrackedText(ctx,`${brand.handleUpper} · ${brand.specialtyUpper}`,W/2,1536,5,'center');
    }
  }
  ctx.restore();

  // Guia visual do recorte 4:5 da grade do perfil (100% removida ao exportar PNG!)
  if(showGuides){
    ctx.save();
    ctx.fillStyle='rgba(16,12,10,0.22)';
    ctx.fillRect(0,0,W,GRID_TOP);
    ctx.fillRect(0,GRID_BOT,W,H-GRID_BOT);

    ctx.strokeStyle='rgba(226,186,104,0.95)';
    ctx.lineWidth=2.5;
    ctx.setLineDash([12,8]);
    ctx.beginPath();
    ctx.moveTo(0,GRID_TOP);ctx.lineTo(W,GRID_TOP);
    ctx.moveTo(0,GRID_BOT);ctx.lineTo(W,GRID_BOT);
    ctx.stroke();
    ctx.setLineDash([]);

    drawGuidePill(ctx,'Área visível na grade do perfil (4:5)',W/2,GRID_TOP+26);
    drawGuidePill(ctx,'Área visível na grade do perfil · limite inferior',W/2,GRID_BOT-26);
    ctx.restore();
  }

  return interactiveBoxes;
}

function paintVideoOverlay(ctx,W,H,draft,assets,brand,{showGuides=false}={}){
  // Fundo 100% transparente real no canvas e no PNG exportado!
  ctx.clearRect(0,0,W,H);

  const isLight=(draft.overlayTone||'light')!=='dark';
  const goldColor=brand.isRayane?(isLight?'#F8EBC0':'#8C6245'):(isLight?'#E8C988':'#9A722D');
  const textColor=isLight?'#FAF5EC':'#251C17';
  const mutedColor=isLight?'rgba(250,245,236,0.92)':'rgba(37,28,23,0.88)';
  const logoTint=brand.isRayane?(isLight?'#F8EBC0':'#8C6245'):(isLight?'#FAF2E4':'#5C4118');

  const frameBox={x:54,y:122,w:W-108,h:1648};

  // Cantoneiras e filetes laterais finíssimos de alta costura
  ctx.save();
  if(isLight){
    ctx.shadowColor='rgba(10,7,5,0.45)';
    ctx.shadowBlur=10;
  }
  drawCoutureCorners(ctx,frameBox,goldColor,{arm:66,inset:11,innerAlpha:0.52,jewel:true});

  const sideGrad=ctx.createLinearGradient(0,frameBox.y+90,0,frameBox.y+frameBox.h-90);
  sideGrad.addColorStop(0,'rgba(232,201,136,0)');
  sideGrad.addColorStop(0.14,isLight?'rgba(232,201,136,0.42)':'rgba(154,114,45,0.38)');
  sideGrad.addColorStop(0.86,isLight?'rgba(232,201,136,0.42)':'rgba(154,114,45,0.38)');
  sideGrad.addColorStop(1,'rgba(232,201,136,0)');
  ctx.strokeStyle=sideGrad;
  ctx.lineWidth=1.25;
  ctx.beginPath();
  ctx.moveTo(frameBox.x,frameBox.y+90);ctx.lineTo(frameBox.x,frameBox.y+frameBox.h-90);
  ctx.moveTo(frameBox.x+frameBox.w,frameBox.y+90);ctx.lineTo(frameBox.x+frameBox.w,frameBox.y+frameBox.h-90);
  ctx.stroke();
  ctx.restore();

  // Assinatura nítida e luminosa na zona segura superior (y ≈ 160)
  drawCroppedLogo(ctx,activeTrimmedLogo(assets,brand),W/2,158,148,{
    tint:logoTint,
    opacity:draft.logoOpacity,
    shadow:isLight,
    fallbackText:brand.authorName.toUpperCase(),
    skip:brand.isClean,
  });

  ctx.save();
  if(isLight){
    ctx.shadowColor='rgba(10,7,5,0.68)';
    ctx.shadowBlur=16;
    ctx.shadowOffsetY=2;
  }else{
    ctx.shadowColor='rgba(255,252,246,0.65)';
    ctx.shadowBlur=10;
  }

  const kicker=(draft.overlayKicker||'').trim().toUpperCase();
  const overlayTitle=(draft.overlayTitle||'').trim();

  if(kicker){
    ctx.fillStyle=goldColor;
    ctx.font='500 16px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,kicker,W/2,overlayTitle?1488:1618,7,'center');
  }

  // Frase-título opcional na base segura (y ≈ 1540)
  if(overlayTitle){
    ctx.fillStyle=textColor;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    const fontSize=overlayTitle.length>38?48:56;
    const lineH=overlayTitle.length>38?56:64;
    ctx.font=`italic 400 ${fontSize}px Cormorant, Georgia, serif`;
    const lines=wrapLines(ctx,overlayTitle,W-180,2);
    const startY=lines.length>1?1526:1540;
    lines.forEach((line,i)=>ctx.fillText(line,W/2,startY+i*lineH));
  }

  // Filete dourado + @ da doutora (y ≈ 1690)
  if(!brand.isClean){
    drawDiamondDivider(ctx,W/2,1662,56,goldColor,{diamondR:3.8});
    ctx.fillStyle=mutedColor;
    ctx.font='500 18px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,brand.handleUpper,W/2,1688,6,'center');
  }
  ctx.restore();

  if(showGuides){
    ctx.save();
    ctx.strokeStyle='rgba(226,186,104,0.65)';
    ctx.lineWidth=1.5;
    ctx.setLineDash([8,8]);
    ctx.beginPath();
    ctx.moveTo(54,285);ctx.lineTo(W-54,285);
    ctx.moveTo(54,1635);ctx.lineTo(W-54,1635);
    ctx.stroke();
    ctx.setLineDash([]);
    drawGuidePill(ctx,'Zona segura de vídeo · PNG 100% transparente',W/2,360);
    ctx.restore();
  }

  return null;
}

function paintCanvas(canvas,draft,assets,{showGuides=false,state=null}={}){
  const effectiveFormat=draft.mode==='storytelling'?'story':draft.format;
  const fmt=FORMATS[effectiveFormat]||FORMATS.feed;
  const theme=THEMES[draft.theme]||THEMES.champagne;
  const brand=resolveStudioBrand(state,draft.brandId);
  const logoImg=activeTrimmedLogo(assets,brand);
  canvas.width=fmt.w;
  canvas.height=fmt.h;
  const ctx=canvas.getContext('2d');
  const W=fmt.w,H=fmt.h;
  const isStory=effectiveFormat==='story';
  const isSquare=effectiveFormat==='square';
  const isTransparentOverlay=draft.mode==='storytelling'&&draft.storySubmode==='video_overlay';

  if(isTransparentOverlay){
    ctx.clearRect(0,0,W,H);
  }else{
    // Fundo editorial base
    const bgGrad=ctx.createLinearGradient(0,0,W*0.4,H);
    bgGrad.addColorStop(0,theme.bg);
    bgGrad.addColorStop(1,theme.bg2);
    ctx.fillStyle=bgGrad;
    ctx.fillRect(0,0,W,H);
  }

  let interactiveBoxes=null;

  if(draft.mode==='before_after'){
    const comp=draft.composition||'fullbleed';
    const boxes=computeBeforeAfterBoxes(draft,W,H);
    interactiveBoxes=boxes;

    if(comp==='gallery'){
      applyPaperTexture(ctx,W,H,draft.texture);

      // Assinatura recortada no topo, proporcional, nítida e com contraste de joalheria
      const logoH=isStory?168:isSquare?134:152;
      const logoY=Math.round((boxes.before.y-logoH)/2)+(isStory?16:0);
      drawCroppedLogo(ctx,logoImg,W/2,Math.max(30,logoY),logoH,{tint:theme.logoTint,opacity:draft.logoOpacity,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean});

      // Fotografias em corte arquitetônico nítido (cantos retos de galeria)
      drawCoverPhoto(ctx,assets.before,boxes.before,draft.before,{placeholder:'Foto Antes',isDark:theme.isDark});
      drawCoverPhoto(ctx,assets.after,boxes.after,draft.after,{placeholder:'Foto Depois',isDark:theme.isDark});

      // Borda ultrafina elegante
      ctx.strokeStyle=theme.hairline;
      ctx.lineWidth=1.5;
      ctx.strokeRect(boxes.before.x+0.75,boxes.before.y+0.75,boxes.before.w-1.5,boxes.before.h-1.5);
      ctx.strokeRect(boxes.after.x+0.75,boxes.after.y+0.75,boxes.after.w-1.5,boxes.after.h-1.5);

      // Rótulos minimalistas fora da foto (padrão galeria de arte)
      if(draft.showLabels){
        ctx.fillStyle=theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        if(isStory){
          ctx.textBaseline='bottom';
          drawTrackedText(ctx,'01  ANTES',boxes.before.x+2,boxes.before.y-12,5,'left');
          drawTrackedText(ctx,'02  DEPOIS',boxes.after.x+2,boxes.after.y-12,5,'left');
        }else{
          ctx.textBaseline='top';
          const capY=boxes.before.y+boxes.before.h+18;
          drawTrackedText(ctx,'ANTES',boxes.before.x+boxes.before.w/2,capY,6,'center');
          drawTrackedText(ctx,'DEPOIS',boxes.after.x+boxes.after.w/2,capY,6,'center');
        }
      }

      // Rodapé editorial limpo e bem centralizado na margem inferior
      const footStart=boxes.after.y+boxes.after.h+(isStory?28:50);
      if(draft.title.trim()){
        ctx.fillStyle=theme.ink;
        ctx.textAlign='center';
        ctx.textBaseline='top';
        ctx.font=`italic 400 ${isStory?50:44}px Cormorant, Georgia, serif`;
        ctx.fillText(draft.title.trim().slice(0,48),W/2,footStart);
      }
      const handleY=H-(isStory?124:68);
      if(!brand.isClean){
        ctx.fillStyle=theme.accent;
        ctx.fillRect(W/2-34,handleY-22,68,1.5);
        ctx.fillStyle=theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        ctx.textBaseline='top';
        drawTrackedText(ctx,brand.handleUpper,W/2,handleY,5,'center');
      }
      if(draft.showDisclaimer){
        ctx.fillStyle=theme.muted;
        ctx.globalAlpha=0.72;
        ctx.font='400 14px Poppins, sans-serif';
        ctx.textAlign='center';
        ctx.fillText('Resultados variam conforme avaliação individual · Publicação autorizada',W/2,brand.isClean?handleY:handleY+28);
        ctx.globalAlpha=1;
      }
    }else if(comp==='cinema'){
      // VERTICAL EDITORIAL: cabeçalho + rodapé no papel da clínica, fotos 100% de ponta a ponta no centro!
      applyPaperTexture(ctx,W,H,draft.texture);

      // Assinatura grande e nítida no cabeçalho (NUNCA sobrepõe o rosto!)
      const logoH=isStory?148:isSquare?108:132;
      const logoY=isStory?Math.round(boxes.headerH-logoH-28):Math.round((boxes.headerH-logoH)/2);
      drawCroppedLogo(ctx,logoImg,W/2,Math.max(24,logoY),logoH,{tint:theme.logoTint,opacity:draft.logoOpacity,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean});

      // Fotografias edge-to-edge (largura total 1080 px)
      drawCoverPhoto(ctx,assets.before,boxes.before,draft.before,{placeholder:'Foto Antes',isDark:theme.isDark});
      drawCoverPhoto(ctx,assets.after,boxes.after,draft.after,{placeholder:'Foto Depois',isDark:theme.isDark});

      // Filetes dourados finos nas bordas superior, central e inferior das fotos
      ctx.save();
      ctx.strokeStyle=theme.accent;
      ctx.lineWidth=1.5;
      ctx.beginPath();
      ctx.moveTo(0,boxes.before.y);ctx.lineTo(W,boxes.before.y);
      ctx.moveTo(0,boxes.after.y+boxes.after.h);ctx.lineTo(W,boxes.after.y+boxes.after.h);
      ctx.stroke();

      ctx.strokeStyle=theme.dividerColor;
      ctx.lineWidth=2;
      ctx.beginPath();
      ctx.moveTo(0,boxes.divider.y1);ctx.lineTo(W,boxes.divider.y2);
      ctx.stroke();
      const cx=W/2,cy=boxes.divider.y1,r=8;
      ctx.fillStyle=theme.accentBright;
      ctx.beginPath();
      ctx.moveTo(cx,cy-r);ctx.lineTo(cx+r,cy);ctx.lineTo(cx,cy+r);ctx.lineTo(cx-r,cy);ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Etiquetas arquitetônicas ANTES / DEPOIS com leitura perfeita sobre qualquer fundo de foto
      if(draft.showLabels){
        drawEditorialTag(ctx,'ANTES',32,boxes.before.y+boxes.before.h-18,{align:'left',baseline:'bottom'});
        drawEditorialTag(ctx,'DEPOIS',32,boxes.after.y+18,{align:'left',baseline:'top'});
      }

      // Rodapé editorial no papel da clínica (dentro da zona segura de Stories/Reels)
      const footTop=boxes.after.y+boxes.after.h;
      const hasTitle=Boolean(draft.title.trim());
      if(hasTitle){
        ctx.fillStyle=theme.ink;
        ctx.textAlign='center';
        ctx.textBaseline='top';
        ctx.font=`italic 400 ${isStory?48:40}px Cormorant, Georgia, serif`;
        ctx.fillText(draft.title.trim().slice(0,48),W/2,footTop+(isStory?26:18));
      }
      const handleY=hasTitle?(footTop+(isStory?106:82)):(footTop+Math.round((boxes.footerH-52)/2));
      if(!brand.isClean){
        ctx.fillStyle=theme.accent;
        ctx.fillRect(W/2-34,handleY-18,68,1.5);
        ctx.fillStyle=theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        ctx.textBaseline='top';
        drawTrackedText(ctx,brand.handleUpper,W/2,handleY,5,'center');
      }
      if(draft.showDisclaimer){
        ctx.fillStyle=theme.muted;
        ctx.globalAlpha=0.72;
        ctx.font='400 14px Poppins, sans-serif';
        ctx.textAlign='center';
        ctx.fillText('Resultados individuais variam conforme avaliação · Publicação autorizada',W/2,brand.isClean?handleY:handleY+28);
        ctx.globalAlpha=1;
      }
    }else{
      // REVISTA TELA CHEIA (fotos de ponta a ponta lado a lado!)
      const hasBoth=Boolean(assets.before||assets.after);
      drawCoverPhoto(ctx,assets.before,boxes.before,draft.before,{placeholder:'Foto Antes',isDark:hasBoth?true:theme.isDark});
      drawCoverPhoto(ctx,assets.after,boxes.after,draft.after,{placeholder:'Foto Depois',isDark:hasBoth?true:theme.isDark});

      // Véu editorial suave APENAS no topo e na base (nunca escurece o rosto!)
      const wash=theme.washRgb||'18,13,11';
      if(hasBoth||theme.isDark){
        const topGrad=ctx.createLinearGradient(0,0,0,H*(isStory?0.22:0.21));
        topGrad.addColorStop(0,`rgba(${wash},0.64)`);
        topGrad.addColorStop(0.55,`rgba(${wash},0.24)`);
        topGrad.addColorStop(1,`rgba(${wash},0)`);
        ctx.fillStyle=topGrad;
        ctx.fillRect(0,0,W,H*0.24);

        const botGrad=ctx.createLinearGradient(0,H*(isStory?0.74:0.70),0,H);
        botGrad.addColorStop(0,`rgba(${wash},0)`);
        botGrad.addColorStop(0.45,`rgba(${wash},0.36)`);
        botGrad.addColorStop(1,`rgba(${wash},0.78)`);
        ctx.fillStyle=botGrad;
        ctx.fillRect(0,H*0.68,W,H*0.32);
      }

      // Assinatura flutuando no topo com nitidez (sem nenhuma linha cortando por trás!)
      const topLogoY=isStory?Math.round(H*0.072):Math.round(H*0.032);
      const topLogoH=brand.isClean?0:(isStory?152:isSquare?118:136);

      // Filete dourado ultrafino dividindo Antes e Depois — começa ABAIXO da logo e termina ACIMA do rodapé!
      if(boxes.divider){
        const lineStart=brand.isClean?Math.round(H*0.04):(topLogoY+topLogoH+24);
        const lineEnd=H-(isStory?270:isSquare?142:168);
        ctx.save();
        const divGrad=ctx.createLinearGradient(0,lineStart,0,lineEnd);
        divGrad.addColorStop(0,'rgba(234,210,164,0)');
        divGrad.addColorStop(0.10,theme.dividerColor);
        divGrad.addColorStop(0.90,theme.dividerColor);
        divGrad.addColorStop(1,'rgba(234,210,164,0)');
        ctx.strokeStyle=divGrad;
        ctx.lineWidth=2;
        ctx.beginPath();
        ctx.moveTo(boxes.divider.x1,lineStart);
        ctx.lineTo(boxes.divider.x2,lineEnd);
        ctx.stroke();
        ctx.restore();
      }

      // Textura suave apenas sobre as bordas/véu (sem alterar a pele)
      if(draft.texture&&draft.texture!=='none'){
        ctx.save();
        ctx.globalAlpha=(TEXTURES[draft.texture]?.alpha||0)*0.45;
        const pat=ctx.createPattern(getGrainCanvas(),'repeat');
        if(pat){ctx.fillStyle=pat;ctx.fillRect(0,0,W,H*0.18);ctx.fillRect(0,H*0.78,W,H*0.22);}
        ctx.restore();
      }

      drawCroppedLogo(ctx,logoImg,W/2,topLogoY,topLogoH,{
        tint:(hasBoth||theme.isDark)?theme.fullbleedLogoTint:theme.logoTint,
        opacity:draft.logoOpacity,
        shadow:hasBoth||theme.isDark,
        fallbackText:brand.authorName.toUpperCase(),
        skip:brand.isClean,
      });

      // Micro-rótulos elegantes ANTES / DEPOIS com filete dourado
      if(draft.showLabels){
        ctx.save();
        const useLightInk=hasBoth||theme.isDark;
        ctx.fillStyle=useLightInk?'rgba(250,245,236,0.95)':theme.ink;
        if(useLightInk){ctx.shadowColor='rgba(12,8,6,0.72)';ctx.shadowBlur=12;}
        ctx.font='500 18px Poppins, sans-serif';
        ctx.textBaseline='bottom';
        const lblY=H-(isStory?300:isSquare?166:188);
        drawTrackedText(ctx,'ANTES',boxes.before.w/2,lblY,7,'center');
        drawTrackedText(ctx,'DEPOIS',boxes.after.x+boxes.after.w/2,lblY,7,'center');
        ctx.fillStyle=theme.accentBright;
        ctx.fillRect(boxes.before.w/2-20,lblY+8,40,1.5);
        ctx.fillRect(boxes.after.x+boxes.after.w/2-20,lblY+8,40,1.5);
        ctx.restore();
      }

      // Título editorial e assinatura no rodapé (respeitando zona segura de Stories/Reels)
      const bottomBase=H-(isStory?168:68);
      const useLightFooter=hasBoth||theme.isDark;
      ctx.save();
      if(useLightFooter){ctx.shadowColor='rgba(12,8,6,0.60)';ctx.shadowBlur=14;}
      if(draft.title.trim()){
        ctx.fillStyle=useLightFooter?'#FAF5EC':theme.ink;
        ctx.textAlign='center';
        ctx.textBaseline='bottom';
        ctx.font=`italic 400 ${isStory?54:48}px Cormorant, Georgia, serif`;
        ctx.fillText(draft.title.trim().slice(0,48),W/2,bottomBase-36);
      }
      if(!brand.isClean){
        ctx.fillStyle=theme.accentBright;
        ctx.fillRect(W/2-36,bottomBase-24,72,1.5);
        ctx.fillStyle=useLightFooter?'rgba(250,245,236,0.92)':theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        ctx.textBaseline='top';
        drawTrackedText(ctx,brand.handleUpper,W/2,bottomBase-10,6,'center');
      }
      if(draft.showDisclaimer){
        ctx.fillStyle=useLightFooter?'rgba(250,245,236,0.66)':theme.muted;
        ctx.font='400 14px Poppins, sans-serif';
        ctx.textAlign='center';
        ctx.fillText('Resultados individuais variam conforme avaliação · Publicação autorizada',W/2,brand.isClean?bottomBase-4:bottomBase+18);
      }
      ctx.restore();
    }

    // Guia visual de alinhamento dos olhos (SOMENTE na prévia, NUNCA vai na imagem exportada!)
    if(showGuides){
      ctx.save();
      ctx.strokeStyle='rgba(218,175,92,0.80)';
      ctx.lineWidth=2;
      ctx.setLineDash([10,8]);
      const yEye=boxes.before.y+boxes.before.h*0.38;
      const yChin=boxes.before.y+boxes.before.h*0.64;
      if(comp==='cinema'){
        const xCenter=W/2;
        ctx.beginPath();ctx.moveTo(xCenter,boxes.before.y);ctx.lineTo(xCenter,boxes.after.y+boxes.after.h);ctx.stroke();
      }else{
        ctx.beginPath();ctx.moveTo(boxes.before.x,yEye);ctx.lineTo(boxes.after.x+boxes.after.w,yEye);ctx.stroke();
        ctx.strokeStyle='rgba(218,175,92,0.45)';
        ctx.beginPath();ctx.moveTo(boxes.before.x,yChin);ctx.lineTo(boxes.after.x+boxes.after.w,yChin);ctx.stroke();
      }
      ctx.restore();
    }
  }else if(draft.mode==='slots'){
    applyPaperTexture(ctx,W,H,draft.texture);
    const pad=Math.round(W*0.09);
    // Moldura arquitetônica ultrafina (não arredondada)
    const m=Math.round(W*0.045);
    ctx.strokeStyle=theme.line;
    ctx.lineWidth=1.5;
    ctx.strokeRect(m,m,W-m*2,H-m*2);

    const topY=isStory?Math.round(H*0.095):Math.round(H*0.058);
    const logoH=drawCroppedLogo(ctx,logoImg,W/2,topY,isStory?172:146,{tint:theme.logoTint,opacity:draft.logoOpacity,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean});
    let cy=topY+(logoH?logoH+(isStory?56:40):(isStory?36:24));

    ctx.fillStyle=theme.accent;
    ctx.font='500 18px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'AGENDA DA SEMANA',W/2,cy,8,'center');
    cy+=44;

    ctx.fillStyle=theme.ink;
    ctx.textAlign='center';
    ctx.font=`400 ${isStory?82:70}px Cormorant, Georgia, serif`;
    for(const line of wrapLines(ctx,draft.slotsTitle||'Horários disponíveis',W-pad*2,2)){
      ctx.fillText(line,W/2,cy);
      cy+=isStory?86:74;
    }

    ctx.fillStyle=theme.muted;
    ctx.font='400 22px Poppins, sans-serif';
    ctx.fillText((draft.slotsSubtitle||'Atendimento individualizado · Betim/MG').slice(0,64),W/2,cy+8);
    cy+=isStory?86:64;

    // Linhas tipográficas de revista separadas por filetes finos (sem caixas pesadas!)
    const rows=String(draft.slotsText||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(0,6);
    const rowH=isStory?132:102;
    ctx.strokeStyle=theme.hairline;
    ctx.lineWidth=1.5;
    for(const [idx,row] of rows.entries()){
      const [dayPart,...rest]=row.split('·');
      const times=rest.join('·').trim();
      ctx.beginPath();ctx.moveTo(pad,cy);ctx.lineTo(W-pad,cy);ctx.stroke();

      ctx.textBaseline='middle';
      ctx.textAlign='left';
      ctx.fillStyle=theme.ink;
      ctx.font=`500 ${isStory?38:34}px Cormorant, Georgia, serif`;
      ctx.fillText((dayPart||row).trim().slice(0,22),pad+6,cy+rowH/2);

      if(times){
        ctx.textAlign='right';
        ctx.fillStyle=theme.muted;
        ctx.font=`400 ${isStory?25:23}px Poppins, sans-serif`;
        ctx.fillText(times.slice(0,34),W-pad-6,cy+rowH/2);
      }
      cy+=rowH;
      if(idx===rows.length-1){
        ctx.beginPath();ctx.moveTo(pad,cy);ctx.lineTo(W-pad,cy);ctx.stroke();
      }
    }

    const ctaY=H-(isStory?210:118);
    ctx.fillStyle=theme.accent;
    ctx.fillRect(W/2-36,ctaY-26,72,1.5);
    ctx.fillStyle=theme.ink;
    ctx.font='500 20px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'AGENDE PELO LINK NA BIO OU WHATSAPP',W/2,ctaY,4,'center');
    if(!brand.isClean){
      ctx.fillStyle=theme.muted;
      ctx.font='400 17px Poppins, sans-serif';
      drawTrackedText(ctx,`${brand.handleUpper} · BETIM / MG`,W/2,ctaY+38,5,'center');
    }
  }else if(draft.mode==='procedure'){
    applyPaperTexture(ctx,W,H,draft.texture);
    const pad=Math.round(W*0.09);
    const m=Math.round(W*0.045);
    ctx.strokeStyle=theme.line;
    ctx.lineWidth=1.5;
    ctx.strokeRect(m,m,W-m*2,H-m*2);

    const topY=isStory?Math.round(H*0.09):Math.round(H*0.056);
    const logoH=drawCroppedLogo(ctx,logoImg,W/2,topY,isStory?162:136,{tint:theme.logoTint,opacity:draft.logoOpacity,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean});
    let cy=topY+(logoH?logoH+(isStory?44:30):(isStory?32:20));

    ctx.fillStyle=theme.accent;
    ctx.font='500 17px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,(draft.procCategory||'ESTÉTICA AVANÇADA').toUpperCase(),W/2,cy,8,'center');
    cy+=38;

    ctx.fillStyle=theme.ink;
    ctx.textAlign='center';
    ctx.font=`400 ${isStory?76:66}px Cormorant, Georgia, serif`;
    for(const line of wrapLines(ctx,draft.title||'Cuidado Personalizado',W-pad*2,2)){
      ctx.fillText(line,W/2,cy);
      cy+=isStory?80:70;
    }
    cy+=20;

    if(assets.single){
      const imgH=isStory?440:300;
      const box={x:pad,y:cy,w:W-pad*2,h:imgH};
      interactiveBoxes={single:box};
      drawCoverPhoto(ctx,assets.single,box,draft.single,{isDark:theme.isDark});
      ctx.strokeStyle=theme.hairline;
      ctx.lineWidth=1.5;
      ctx.strokeRect(box.x,box.y,box.w,box.h);
      cy+=imgH+38;
    }

    const bullets=[draft.bullet1,draft.bullet2,draft.bullet3].map(s=>String(s||'').trim()).filter(Boolean);
    const itemH=assets.single?(isStory?130:104):(isStory?175:142);
    ctx.strokeStyle=theme.hairline;
    ctx.lineWidth=1.5;
    for(const [idx,text] of bullets.entries()){
      ctx.beginPath();ctx.moveTo(pad,cy);ctx.lineTo(W-pad,cy);ctx.stroke();
      ctx.fillStyle=theme.accent;
      ctx.textAlign='left';
      ctx.textBaseline='middle';
      ctx.font='400 38px Cormorant, Georgia, serif';
      ctx.fillText(`0${idx+1}`,pad+4,cy+itemH/2);

      ctx.fillStyle=theme.ink;
      ctx.textBaseline='top';
      ctx.font='400 24px Poppins, sans-serif';
      const wrapped=wrapLines(ctx,text,W-pad*2-88,3);
      const sy=cy+(itemH-wrapped.length*34)/2;
      wrapped.forEach((l,i)=>ctx.fillText(l,pad+78,sy+i*34));
      cy+=itemH;
      if(idx===bullets.length-1){
        ctx.beginPath();ctx.moveTo(pad,cy);ctx.lineTo(W-pad,cy);ctx.stroke();
      }
    }

    if(!brand.isClean){
      const footY=H-(isStory?155:76);
      ctx.fillStyle=theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      ctx.textBaseline='top';
      drawTrackedText(ctx,`${brand.handleUpper} · ${brand.specialtyUpper}`,W/2,footY,5,'center');
    }
  }else if(draft.mode==='storytelling'){
    if(draft.storySubmode==='reels_cover'){
      interactiveBoxes=paintReelsCover(ctx,W,H,draft,assets,theme,brand,{showGuides});
    }else if(draft.storySubmode==='video_overlay'){
      interactiveBoxes=paintVideoOverlay(ctx,W,H,draft,assets,brand,{showGuides});
    }else{
      interactiveBoxes=paintStorySequenceSlide(ctx,W,H,draft,assets,theme,brand);
    }
  }else{
    // Bastidores / Depoimento (capa editorial minimalista)
    const pad=Math.round(W*0.09);
    if(assets.single){
      const box={x:0,y:0,w:W,h:H};
      interactiveBoxes={single:box};
      drawCoverPhoto(ctx,assets.single,box,draft.single,{isDark:true});
      const wash=ctx.createLinearGradient(0,H*0.42,0,H);
      wash.addColorStop(0,'rgba(18,13,11,0)');
      wash.addColorStop(0.55,'rgba(18,13,11,0.52)');
      wash.addColorStop(1,'rgba(18,13,11,0.84)');
      ctx.fillStyle=wash;
      ctx.fillRect(0,H*0.42,W,H*0.58);

      const topY=isStory?Math.round(H*0.078):Math.round(H*0.042);
      drawCroppedLogo(ctx,logoImg,W/2,topY,isStory?154:134,{tint:brand.isRayane?'#F8EBC0':'#FAF2E4',opacity:draft.logoOpacity,shadow:true,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean});

      let qy=H-(isStory?440:320);
      ctx.save();
      ctx.shadowColor='rgba(12,8,6,.55)';
      ctx.shadowBlur=14;
      ctx.fillStyle='#FAF5EC';
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font=`italic 400 ${isStory?54:48}px Cormorant, Georgia, serif`;
      for(const line of wrapLines(ctx,`“${draft.quoteText.trim()}”`,W-pad*2,4)){
        ctx.fillText(line,W/2,qy);
        qy+=isStory?64:56;
      }
      if(!brand.isClean&&draft.quoteAuthor.trim()){
        ctx.fillStyle=brand.isRayane?'#F8EBC0':'#E8C988';
        ctx.fillRect(W/2-34,qy+14,68,1.5);
        ctx.fillStyle='rgba(250,245,236,0.86)';
        ctx.font='500 18px Poppins, sans-serif';
        drawTrackedText(ctx,draft.quoteAuthor.trim().toUpperCase(),W/2,qy+32,6,'center');
      }
      ctx.restore();
    }else{
      applyPaperTexture(ctx,W,H,draft.texture);
      const m=Math.round(W*0.045);
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=1.5;
      ctx.strokeRect(m,m,W-m*2,H-m*2);

      const topY=isStory?Math.round(H*0.11):Math.round(H*0.072);
      drawCroppedLogo(ctx,logoImg,W/2,topY,isStory?174:152,{tint:theme.logoTint,opacity:draft.logoOpacity,fallbackText:brand.authorName.toUpperCase(),skip:brand.isClean});

      ctx.fillStyle=theme.accent;
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font='400 140px Cormorant, Georgia, serif';
      ctx.fillText('“',W/2,H*0.31);

      let qy=H*0.41;
      ctx.fillStyle=theme.ink;
      ctx.font=`italic 400 ${isStory?66:58}px Cormorant, Georgia, serif`;
      for(const line of wrapLines(ctx,draft.quoteText.trim()||'Beleza natural se constrói com técnica, calma e olhar individual.',W-pad*2,5)){
        ctx.fillText(line,W/2,qy);
        qy+=isStory?78:68;
      }
      if(!brand.isClean&&draft.quoteAuthor.trim()){
        ctx.fillStyle=theme.accent;
        ctx.fillRect(W/2-40,qy+24,80,1.5);
        ctx.fillStyle=theme.muted;
        ctx.font='500 18px Poppins, sans-serif';
        drawTrackedText(ctx,draft.quoteAuthor.trim().toUpperCase(),W/2,qy+46,6,'center');
      }
      if(!brand.isClean){
        ctx.fillStyle=theme.muted;
        ctx.font='500 17px Poppins, sans-serif';
        drawTrackedText(ctx,brand.handleUpper,W/2,H-(isStory?150:72),6,'center');
      }
    }
  }

  return interactiveBoxes;
}

export function renderInstagramStudio(state,{patientId='',brandId=''}={}){
  const patients=sortedPatients(state);
  const procedures=sortedProcedures(state);
  const validPatient=patients.some(p=>p.id===patientId)?patientId:'';
  const curProf=currentProfessional(state);
  const initialBrandId=brandId||(curProf?.id===RAYANE_PROFESSIONAL_ID?RAYANE_PROFESSIONAL_ID:DEFAULT_PROFESSIONAL_ID);
  const brandMeta=resolveStudioBrand(state,initialBrandId);
  const brandChoices=studioBrandChoices(state);
  const initialTheme=brandMeta.defaultTheme||'champagne';
  return `<section class="ig-studio" data-ig-studio data-initial-patient="${esc(validPatient)}" data-initial-brand="${esc(brandMeta.id)}">
    <div class="page-heading">
      <div>
        <p class="eyebrow">ESTÚDIO EDITORIAL MULTI-MARCA</p>
        <h1>Estúdio Instagram</h1>
        <p class="subtitle">Pronto em 3 cliques: escolha a marca, encaixe as fotos (arraste para mover, roda/pinça para zoom e duplo clique para centralizar) e baixe em 1080 px.</p>
      </div>
      <button type="button" class="secondary ig-jump-preview" data-ig-action="jump-preview">Ver prévia e baixar</button>
    </div>

    <nav class="ig-mode-tabs" role="tablist" aria-label="Tipo de arte para Instagram">
      ${MODES.map((m,i)=>`<button type="button" role="tab" class="ig-mode-tab ${i===0?'active':''}" data-ig-mode="${m.id}" aria-selected="${i===0}"><strong>${esc(m.label)}</strong><small>${esc(m.hint)}</small></button>`).join('')}
    </nav>

    <div class="ig-workspace">
      <div class="card ig-controls">
        <div class="ig-control-group">
          <h2>1. Identidade, formato e acabamento</h2>
          <div class="ig-field">
            <span>Identidade visual na arte</span>
            <div class="ig-pill-row" role="group" aria-label="Logomarca e identidade da doutora">
              ${brandChoices.map(b=>`<button type="button" class="ig-pill ${b.id===brandMeta.id?'active':''}" data-ig-brand="${esc(b.id)}" aria-pressed="${b.id===brandMeta.id}" title="${esc(b.hint)}">${esc(b.label)}</button>`).join('')}
            </div>
          </div>
          <div class="ig-pill-row" role="group" aria-label="Formato da imagem">
            ${Object.entries(FORMATS).map(([id,f])=>`<button type="button" class="ig-pill ${id==='feed'?'active':''}" data-ig-format="${id}" aria-pressed="${id==='feed'}">${esc(f.label)}</button>`).join('')}
          </div>
          <p class="small-label" data-ig-format-hint>${esc(FORMATS.feed.hint)}</p>
          <div class="ig-theme-row" role="group" aria-label="Paleta visual">
            ${Object.entries(THEMES).map(([id,t])=>`<button type="button" class="ig-theme-chip ${id===initialTheme?'active':''}" data-ig-theme="${id}" aria-pressed="${id===initialTheme}"><span class="ig-swatch" style="background:${t.swatch};border-color:${t.swatchEdge}"></span>${esc(t.label)}</button>`).join('')}
          </div>
          <details class="ig-fine-details">
            <summary>Acabamento fino (textura do papel e intensidade da logo)</summary>
            <div class="ig-inline-row">
              <label class="ig-field"><span>Textura editorial</span>
                <select data-ig-select="texture">
                  ${Object.entries(TEXTURES).map(([id,t])=>`<option value="${id}" ${id==='paper'?'selected':''}>${esc(t.label)}</option>`).join('')}
                </select>
              </label>
              <label class="ig-field" data-ig-logo-opacity-wrap ${brandMeta.isClean?'hidden':''}><span>Intensidade da logomarca</span>
                <select data-ig-select="logoOpacity">
                  <option value="0.95" selected>Destaque suave (95%)</option>
                  <option value="0.65">Discreta (65%)</option>
                  <option value="0.35">Marca d’água (35%)</option>
                </select>
              </label>
            </div>
          </details>
        </div>

        <div class="ig-panel" data-ig-panel="before_after">
          <h2>2. Composição e fotografias</h2>
          <div class="ig-pill-row" role="group" aria-label="Estilo de composição">
            ${Object.entries(COMPOSITIONS).map(([id,c])=>`<button type="button" class="ig-pill ${id==='fullbleed'?'active':''}" data-ig-comp="${id}" aria-pressed="${id==='fullbleed'}" title="${esc(c.hint)}">${esc(c.label)}</button>`).join('')}
          </div>

          <div class="ig-field">
            <label for="ig-patient">Puxar fotos de um prontuário (opcional)</label>
            <select id="ig-patient" data-ig-patient>
              <option value="">Escolher do aparelho ou selecione uma paciente…</option>
              ${patients.map(p=>`<option value="${esc(p.id)}" ${p.id===validPatient?'selected':''}>${esc(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="ig-photo-selectors" data-ig-chart-photos hidden></div>

          <div class="ig-upload-grid">
            <div class="ig-upload-box">
              <div class="ig-box-head"><strong>Antes</strong><label class="secondary ig-file-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="before"></label></div>
              <details class="ig-fine-details">
                <summary>Ajuste fino manual (ou role direto na prévia)</summary>
                <div class="ig-sliders">
                  <label><span>Zoom</span><input type="range" min="1" max="2.5" step="0.02" value="1" data-ig-frame="before.zoom"></label>
                  <label><span>Horiz.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="before.offsetX"></label>
                  <label><span>Vert.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="before.offsetY"></label>
                </div>
              </details>
            </div>
            <div class="ig-upload-box">
              <div class="ig-box-head"><strong>Depois</strong><label class="secondary ig-file-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="after"></label></div>
              <details class="ig-fine-details">
                <summary>Ajuste fino manual (ou role direto na prévia)</summary>
                <div class="ig-sliders">
                  <label><span>Zoom</span><input type="range" min="1" max="2.5" step="0.02" value="1" data-ig-frame="after.zoom"></label>
                  <label><span>Horiz.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="after.offsetX"></label>
                  <label><span>Vert.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="after.offsetY"></label>
                </div>
              </details>
            </div>
          </div>

          <div class="ig-inline-actions">
            <button type="button" class="subtle" data-ig-action="swap">⇄ Inverter fotos</button>
            <button type="button" class="subtle" data-ig-action="sync-zoom">Igualar zoom</button>
            <button type="button" class="subtle" data-ig-action="reset-frame">Centralizar</button>
            <label class="ig-guide-toggle"><input type="checkbox" data-ig-check="showGuides" checked> <span>Linha guia dos olhos</span></label>
          </div>

          <div class="ig-field-grid">
            <label class="ig-field"><span>Título discreto (opcional — pode deixar vazio)</span><input type="text" maxlength="48" data-ig-input="title" value="" list="ig-proc-list" placeholder="Ex.: Harmonização Facial"></label>
          </div>
          <datalist id="ig-proc-list">${procedures.map(p=>`<option value="${esc(p.name)}"></option>`).join('')}</datalist>

          <div class="ig-checks-inline">
            <label class="ig-check"><input type="checkbox" data-ig-check="showLabels" checked> <span>Mostrar “Antes / Depois”</span></label>
            <label class="ig-check"><input type="checkbox" data-ig-check="showDisclaimer" checked> <span>Aviso ético discreto no rodapé</span></label>
          </div>
        </div>

        <div class="ig-panel" data-ig-panel="slots" hidden>
          <h2>2. Horários disponíveis da semana</h2>
          <p class="small-label">Calculados pela sua Agenda e expediente, sem nome de nenhuma paciente. Edite livremente:</p>
          <div class="ig-field-grid">
            <label class="ig-field"><span>Título</span><input type="text" maxlength="42" data-ig-input="slotsTitle" value="Horários disponíveis"></label>
            <label class="ig-field"><span>Subtítulo</span><input type="text" maxlength="64" data-ig-input="slotsSubtitle" value="Atendimento individualizado · Betim/MG"></label>
          </div>
          <label class="ig-field"><span>Dias e horários (um por linha)</span><textarea rows="5" maxlength="500" data-ig-input="slotsText">${esc(nextAvailableDaysText(state,brandMeta.professionalId))}</textarea></label>
          <button type="button" class="subtle" data-ig-action="refresh-slots">↻ Atualizar da Agenda</button>
        </div>

        <div class="ig-panel" data-ig-panel="procedure" hidden>
          <h2>2. Vitrine de procedimento</h2>
          <label class="ig-field"><span>Puxar do Catálogo</span><select data-ig-proc-select><option value="">Personalizado…</option>${procedures.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.duration?` (${p.duration} min)`:''}</option>`).join('')}</select></label>
          <div class="ig-field-grid">
            <label class="ig-field"><span>Categoria</span><input type="text" maxlength="36" data-ig-input="procCategory" value="ESTÉTICA AVANÇADA"></label>
            <label class="ig-field"><span>Procedimento</span><input type="text" maxlength="48" data-ig-input="title" value="${esc(procedures[0]?.name||'Bioestimulador de Colágeno')}"></label>
          </div>
          <label class="ig-field"><span>Ponto 01</span><input type="text" maxlength="105" data-ig-input="bullet1" value="Avaliação individualizada respeitando anatomia e naturalidade."></label>
          <label class="ig-field"><span>Ponto 02</span><input type="text" maxlength="105" data-ig-input="bullet2" value="Protocolo realizado em consultório com materiais certificados."></label>
          <label class="ig-field"><span>Ponto 03</span><input type="text" maxlength="105" data-ig-input="bullet3" value="Acompanhamento próximo e orientações claras de pós-cuidado."></label>
          <div class="ig-inline-actions">
            <label class="secondary ig-file-btn">Foto opcional<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="single"></label>
            <button type="button" class="subtle" data-ig-action="clear-single">Remover foto</button>
          </div>
        </div>

        <div class="ig-panel" data-ig-panel="quote" hidden>
          <h2>2. Bastidores ou frase</h2>
          <p class="small-label">Adicione uma foto do consultório para capa em tela cheia ou gere uma citação minimalista no papel da clínica.</p>
          <label class="ig-field"><span>Frase ou depoimento (sem dados privados)</span><textarea rows="3" maxlength="220" data-ig-input="quoteText">Beleza natural se constrói com técnica, calma e olhar individual.</textarea></label>
          <label class="ig-field"><span>Assinatura discreta</span><input type="text" maxlength="45" data-ig-input="quoteAuthor" value="${esc(brandMeta.authorName||'Dra. Ana Maria Jacob')}"></label>
          <div class="ig-inline-actions">
            <label class="secondary ig-file-btn">Foto de bastidores (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="single"></label>
            <button type="button" class="subtle" data-ig-action="clear-single">Remover foto</button>
          </div>
        </div>

        <div class="ig-panel" data-ig-panel="storytelling" hidden>
          <h2>2. Modelo de história real (Stories e Reels)</h2>
          <div class="ig-submode-grid" role="group" aria-label="Modelo de História Real">
            ${Object.entries(STORY_SUBMODES).map(([id,sm],idx)=>`<button type="button" class="ig-submode-btn ${idx===0?'active':''}" data-ig-story-submode="${id}" aria-pressed="${idx===0}"><strong>${esc(sm.label)}</strong><small>${esc(sm.hint)}</small></button>`).join('')}
          </div>

          <label class="ig-field">
            <span>História-base inspiradora (100% segura pela LGPD · sem nomes)</span>
            <select data-ig-story-preset>
              ${Object.entries(STORY_PRESETS).map(([id,p],idx)=>`<option value="${id}" ${idx===0?'selected':''}>${esc(p.label)}</option>`).join('')}
              <option value="custom">Edição livre / personalizada</option>
            </select>
          </label>

          <div class="ig-story-box" data-ig-story-box="sequence">
            <div class="ig-field">
              <span>Visualizar lâmina ao vivo no quadro</span>
              <div class="ig-slide-tabs" role="tablist" aria-label="Selecionar lâmina da sequência">
                ${[1,2,3,4].map(n=>`<button type="button" role="tab" class="ig-slide-tab ${n===1?'active':''}" data-ig-slide="${n}" aria-selected="${n===1}">Lâmina ${n}</button>`).join('')}
              </div>
            </div>

            <label class="ig-field"><span>Selo superior da série</span><input type="text" maxlength="44" data-ig-input="storySeriesTag" value="${esc(STORY_PRESETS.espelho.seriesTag)}"></label>

            <div class="ig-story-chapters">
              <div class="ig-story-chapter is-active" data-ig-chapter="1">
                <div class="ig-chapter-head">
                  <span class="ig-chapter-title"><span class="ig-chapter-num">01</span>Lâmina 01 · O Sentimento Antes</span>
                  <button type="button" class="subtle ig-chapter-preview-btn" data-ig-slide="1">Ver lâmina 1</button>
                </div>
                <label class="ig-field"><span>Gancho emocional em destaque</span><textarea rows="3" maxlength="240" data-ig-input="storySlide1" data-ig-focus-slide="1">${esc(STORY_PRESETS.espelho.slide1)}</textarea></label>
              </div>

              <div class="ig-story-chapter" data-ig-chapter="2">
                <div class="ig-chapter-head">
                  <span class="ig-chapter-title"><span class="ig-chapter-num">02</span>Lâmina 02 · O Olhar e o Acolhimento</span>
                  <button type="button" class="subtle ig-chapter-preview-btn" data-ig-slide="2">Ver lâmina 2</button>
                </div>
                <label class="ig-field"><span>Escuta clínica e cuidado sem exageros</span><textarea rows="3" maxlength="250" data-ig-input="storySlide2" data-ig-focus-slide="2">${esc(STORY_PRESETS.espelho.slide2)}</textarea></label>
              </div>

              <div class="ig-story-chapter" data-ig-chapter="3">
                <div class="ig-chapter-head">
                  <span class="ig-chapter-title"><span class="ig-chapter-num">03</span>Lâmina 03 · O Reencontro com a Autoestima</span>
                  <button type="button" class="subtle ig-chapter-preview-btn" data-ig-slide="3">Ver lâmina 3</button>
                </div>
                <label class="ig-field"><span>Transformação emocional real</span><textarea rows="3" maxlength="250" data-ig-input="storySlide3" data-ig-focus-slide="3">${esc(STORY_PRESETS.espelho.slide3)}</textarea></label>
                <div class="ig-upload-box">
                  <div class="ig-box-head">
                    <strong>Foto sutil opcional (bastidores ou resultado)</strong>
                    <div class="ig-inline-actions">
                      <label class="secondary ig-file-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="storyPhoto"></label>
                      <button type="button" class="subtle" data-ig-action="clear-story-photo" data-ig-clear-story-photo hidden>Remover foto</button>
                    </div>
                  </div>
                  <div class="ig-sliders" data-ig-story-photo-sliders hidden>
                    <label><span>Zoom</span><input type="range" min="1" max="2.5" step="0.02" value="1" data-ig-frame="storyPhoto.zoom"></label>
                    <label><span>Horiz.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="storyPhoto.offsetX"></label>
                    <label><span>Vert.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="storyPhoto.offsetY"></label>
                  </div>
                  <small class="small-label">Sem identificação de paciente. A confirmação LGPD só é pedida quando você anexa foto aqui.</small>
                </div>
              </div>

              <div class="ig-story-chapter" data-ig-chapter="4">
                <div class="ig-chapter-head">
                  <span class="ig-chapter-title"><span class="ig-chapter-num">04</span>Lâmina 04 · Convite Acolhedor</span>
                  <button type="button" class="subtle ig-chapter-preview-btn" data-ig-slide="4">Ver lâmina 4</button>
                </div>
                <label class="ig-field"><span>Convite elegante com assinatura da doutora</span><textarea rows="3" maxlength="240" data-ig-input="storySlide4" data-ig-focus-slide="4">${esc(STORY_PRESETS.espelho.slide4)}</textarea></label>
              </div>
            </div>
          </div>

          <div class="ig-story-box" data-ig-story-box="reels_cover" hidden>
            <p class="ig-studio-note"><strong>Grade 4:5 protegida:</strong> a logomarca selecionada, a manchete e o @ ficam 100% dentro da área central visível na grade do perfil (linhas guia douradas na prévia).</p>
            <label class="ig-field"><span>Selo superior discreto</span><input type="text" maxlength="44" data-ig-input="storySeriesTag" value="${esc(STORY_PRESETS.espelho.seriesTag)}"></label>
            <label class="ig-field"><span>Manchete emocional de capa</span><textarea rows="2" maxlength="110" data-ig-input="reelsHeadline">${esc(STORY_PRESETS.espelho.reelsHeadline)}</textarea></label>
            <label class="ig-field"><span>Subtítulo discreto</span><input type="text" maxlength="92" data-ig-input="reelsSubtitle" value="${esc(STORY_PRESETS.espelho.reelsSubtitle)}"></label>

            <div class="ig-upload-box">
              <div class="ig-box-head">
                <strong>Foto de fundo opcional (com véu editorial suave)</strong>
                <div class="ig-inline-actions">
                  <label class="secondary ig-file-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="reelsPhoto"></label>
                  <button type="button" class="subtle" data-ig-action="reset-reels-frame" data-ig-reels-photo-reset hidden>Centralizar</button>
                  <button type="button" class="subtle" data-ig-action="clear-reels-photo" data-ig-clear-reels-photo hidden>Remover foto</button>
                </div>
              </div>
              <div class="ig-sliders" data-ig-reels-photo-sliders hidden>
                <label><span>Zoom</span><input type="range" min="1" max="2.5" step="0.02" value="1" data-ig-frame="reelsPhoto.zoom"></label>
                <label><span>Horiz.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="reelsPhoto.offsetX"></label>
                <label><span>Vert.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="reelsPhoto.offsetY"></label>
              </div>
            </div>

            <label class="ig-check"><input type="checkbox" data-ig-check="showGuides" checked> <span>Linha guia do recorte 4:5 da grade do perfil (removida ao baixar o PNG)</span></label>
          </div>

          <div class="ig-story-box" data-ig-story-box="video_overlay" hidden>
            <p class="ig-studio-note"><strong>Camada pronta para o Edits e Stories:</strong> o quadriculado da prévia mostra a transparência real. Ao baixar, o PNG vem com fundo 100% transparente para sobrepor ao vídeo gravado.</p>
            <label class="ig-field">
              <span>Cor da assinatura e cantoneiras sobre o vídeo</span>
              <select data-ig-select="overlayTone">
                <option value="light" selected>Marfim luminoso e dourado (ideal para a maioria dos vídeos)</option>
                <option value="dark">Bronze escuro e dourado (para vídeos com fundo muito claro)</option>
              </select>
            </label>
            <label class="ig-field"><span>Selo superior discreto (opcional)</span><input type="text" maxlength="40" data-ig-input="overlayKicker" value="HISTÓRIAS REAIS" placeholder="Ex.: HISTÓRIAS REAIS"></label>
            <label class="ig-field"><span>Frase-título na base segura (opcional)</span><input type="text" maxlength="64" data-ig-input="overlayTitle" value="${esc(STORY_PRESETS.espelho.overlayTitle)}" placeholder="Deixe vazio para usar apenas assinatura e moldura"></label>
            <label class="ig-check"><input type="checkbox" data-ig-check="showGuides" checked> <span>Linha guia da zona segura de vídeo (removida ao baixar o PNG)</span></label>
          </div>
        </div>
      </div>

      <div class="ig-preview-col">
        <section class="card ig-preview-card">
          <div class="ig-preview-head">
            <div>
              <strong>Prévia editorial</strong>
              <small data-ig-dimensions>1080 × 1350 px · Arraste a foto para enquadrar</small>
            </div>
            <span class="ig-live-pill" data-ig-live-pill>Alta resolução</span>
          </div>

          <div class="ig-canvas-stage" data-ig-stage>
            <canvas data-ig-canvas aria-label="Prévia da arte para Instagram"></canvas>
            <span class="ig-transparency-badge" data-ig-transparent-badge hidden>Fundo 100% transparente no PNG baixado</span>
          </div>

          <div class="ig-slide-tabs" data-ig-preview-slides role="tablist" aria-label="Navegação rápida entre lâminas" hidden>
            ${[1,2,3,4].map(n=>`<button type="button" role="tab" class="ig-slide-tab ${n===1?'active':''}" data-ig-slide="${n}" aria-selected="${n===1}">Lâmina ${n}</button>`).join('')}
          </div>

          <label class="ig-check ig-consent-check" data-ig-consent-box>
            <input type="checkbox" data-ig-check="authorized">
            <span><strong>Confirmação de imagem (LGPD):</strong> confirmo que a paciente assinou autorização para divulgação. <em data-ig-consent-state>Marque para liberar o download.</em></span>
          </label>

          <div class="ig-export-actions">
            <button type="button" class="secondary ig-seq-download-btn" data-ig-action="download-sequence" hidden>Baixar as 4 lâminas em sequência (PNG)</button>
            <button type="button" class="primary" data-ig-action="download">Baixar imagem PNG (alta resolução)</button>
            <button type="button" class="secondary" data-ig-action="share">Compartilhar (iPhone / Edits / Instagram)</button>
          </div>
          <p class="small-label ig-edits-tip">No celular, toque em <strong>Compartilhar</strong> para mandar direto para o <strong>Edits</strong> ou <strong>Instagram</strong>. No Mac, você pode baixar o PNG ou enviar por AirDrop.</p>
        </section>

        <details class="card ig-caption-card">
          <summary class="ig-caption-summary"><span>Sugestão de legenda pronta</span><button type="button" class="secondary" data-ig-action="copy-caption">Copiar legenda</button></summary>
          <textarea rows="5" data-ig-caption aria-label="Legenda sugerida para Instagram"></textarea>
        </details>

        <details class="card ig-caption-card ig-script-card" data-ig-script-card open hidden>
          <summary class="ig-caption-summary">
            <span class="ig-summary-title">
              <span>Roteiro falado sugerido para gravar o Reels / Stories</span>
              <small>30 a 45 segundos · Fala natural em 1ª pessoa olhando para a câmera</small>
            </span>
            <span class="ig-summary-actions">
              <button type="button" class="subtle" data-ig-action="refresh-script">↻ Atualizar</button>
              <button type="button" class="secondary" data-ig-action="copy-script">Copiar roteiro</button>
            </span>
          </summary>
          <textarea rows="8" data-ig-script aria-label="Roteiro falado sugerido para gravar o Reels ou Stories"></textarea>
        </details>
      </div>
    </div>
  </section>`;
}

export function mountInstagramStudio(root,{getState,readPhoto,notify=()=>{}}={}){
  const studio=root?.querySelector?.('[data-ig-studio]');
  if(!studio)return{dispose(){}};
  const canvas=studio.querySelector('[data-ig-canvas]');
  const stageEl=studio.querySelector('[data-ig-stage]');
  const transparentBadge=studio.querySelector('[data-ig-transparent-badge]');
  const livePill=studio.querySelector('[data-ig-live-pill]');
  const previewSlidesEl=studio.querySelector('[data-ig-preview-slides]');
  const captionEl=studio.querySelector('[data-ig-caption]');
  const scriptCardEl=studio.querySelector('[data-ig-script-card]');
  const scriptEl=studio.querySelector('[data-ig-script]');
  const consentBox=studio.querySelector('[data-ig-consent-box]');
  const consentState=studio.querySelector('[data-ig-consent-state]');
  const shareBtn=studio.querySelector('[data-ig-action="share"]');
  const downloadBtn=studio.querySelector('[data-ig-action="download"]');
  const seqDownloadBtn=studio.querySelector('[data-ig-action="download-sequence"]');
  const chartPhotosEl=studio.querySelector('[data-ig-chart-photos]');

  const defaultPreset=STORY_PRESETS.espelho;
  const initialBrand=resolveStudioBrand(getState?.(),studio.dataset.initialBrand||DEFAULT_PROFESSIONAL_ID);
  const draft={
    brandId:initialBrand.id,
    mode:'before_after',
    format:'feed',
    composition:'fullbleed',
    theme:initialBrand.defaultTheme||'champagne',
    texture:'paper',
    logoOpacity:0.95,
    title:'',
    showLabels:true,
    showDisclaimer:true,
    showGuides:true,
    authorized:false,
    before:{zoom:1,offsetX:0,offsetY:0},
    after:{zoom:1,offsetX:0,offsetY:0},
    single:{zoom:1,offsetX:0,offsetY:0},
    storyPhoto:{zoom:1,offsetX:0,offsetY:0},
    reelsPhoto:{zoom:1,offsetX:0,offsetY:0},
    slotsTitle:'Horários disponíveis',
    slotsSubtitle:'Atendimento individualizado · Betim/MG',
    slotsText:studio.querySelector('[data-ig-input="slotsText"]')?.value||'',
    procCategory:initialBrand.specialtyUpper||'ESTÉTICA AVANÇADA',
    bullet1:studio.querySelector('[data-ig-input="bullet1"]')?.value||'',
    bullet2:studio.querySelector('[data-ig-input="bullet2"]')?.value||'',
    bullet3:studio.querySelector('[data-ig-input="bullet3"]')?.value||'',
    quoteText:studio.querySelector('[data-ig-input="quoteText"]')?.value||'',
    quoteAuthor:studio.querySelector('[data-ig-input="quoteAuthor"]')?.value||initialBrand.authorName,
    storySubmode:'sequence',
    storyPreset:'espelho',
    storySlide:1,
    storySeriesTag:defaultPreset.seriesTag,
    storySlide1:defaultPreset.slide1,
    storySlide2:defaultPreset.slide2,
    storySlide3:defaultPreset.slide3,
    storySlide4:defaultPreset.slide4,
    reelsHeadline:defaultPreset.reelsHeadline,
    reelsSubtitle:defaultPreset.reelsSubtitle,
    overlayTone:'light',
    overlayKicker:'HISTÓRIAS REAIS',
    overlayTitle:defaultPreset.overlayTitle,
  };
  const assets={logoTrimmed:null,rayaneLogoTrimmed:null,before:null,after:null,single:null,storyPhoto:null,reelsPhoto:null};
  const tempUrls=new Set();
  let disposed=false,captionTouched=false,scriptTouched=false,themeTouched=false,authorTouched=false,lastBoxes=null,drag=null;

  const needsConsent=()=>
    draft.mode==='before_after'||
    (draft.mode==='storytelling'&&draft.storySubmode==='sequence'&&Boolean(assets.storyPhoto));

  const syncFrameSliders=()=>{
    for(const slot of ['before','after','storyPhoto','reelsPhoto']){
      for(const prop of ['zoom','offsetX','offsetY']){
        const el=studio.querySelector(`[data-ig-frame="${slot}.${prop}"]`);
        if(el)el.value=String(draft[slot][prop]);
      }
    }
  };

  const syncStoryUi=()=>{
    const isStoryMode=draft.mode==='storytelling';
    const isSeq=isStoryMode&&draft.storySubmode==='sequence';
    const isOverlay=isStoryMode&&draft.storySubmode==='video_overlay';

    if(stageEl){
      stageEl.classList.toggle('is-transparent-mode',isOverlay);
      stageEl.classList.toggle('is-transparent-light',isOverlay&&draft.overlayTone==='dark');
    }
    if(transparentBadge)transparentBadge.hidden=!isOverlay;
    if(livePill)livePill.textContent=isOverlay?'PNG transparente':'Alta resolução';
    if(previewSlidesEl)previewSlidesEl.hidden=!isSeq;
    if(seqDownloadBtn)seqDownloadBtn.hidden=!isSeq;
    if(scriptCardEl)scriptCardEl.hidden=!isStoryMode;

    studio.querySelectorAll('[data-ig-story-submode]').forEach(btn=>{
      const on=btn.dataset.igStorySubmode===draft.storySubmode;
      btn.classList.toggle('active',on);
      btn.setAttribute('aria-pressed',String(on));
    });
    studio.querySelectorAll('[data-ig-story-box]').forEach(box=>{
      box.hidden=box.dataset.igStoryBox!==draft.storySubmode;
    });
    studio.querySelectorAll('.ig-slide-tab[data-ig-slide]').forEach(btn=>{
      const on=Number(btn.dataset.igSlide)===draft.storySlide;
      btn.classList.toggle('active',on);
      btn.setAttribute('aria-selected',String(on));
    });
    studio.querySelectorAll('[data-ig-chapter]').forEach(card=>{
      card.classList.toggle('is-active',Number(card.dataset.igChapter)===draft.storySlide);
    });
    studio.querySelectorAll('[data-ig-format]').forEach(btn=>{
      const fmtId=btn.dataset.igFormat;
      const activeFmt=isStoryMode?'story':draft.format;
      const on=fmtId===activeFmt;
      btn.disabled=isStoryMode&&fmtId!=='story';
      btn.classList.toggle('active',on);
      btn.setAttribute('aria-pressed',String(on));
    });

    const hasStoryPhoto=Boolean(assets.storyPhoto);
    const storyPhotoSliders=studio.querySelector('[data-ig-story-photo-sliders]');
    const clearStoryPhotoBtn=studio.querySelector('[data-ig-clear-story-photo]');
    if(storyPhotoSliders)storyPhotoSliders.hidden=!hasStoryPhoto;
    if(clearStoryPhotoBtn)clearStoryPhotoBtn.hidden=!hasStoryPhoto;

    const hasReelsPhoto=Boolean(assets.reelsPhoto);
    const reelsPhotoSliders=studio.querySelector('[data-ig-reels-photo-sliders]');
    const clearReelsPhotoBtn=studio.querySelector('[data-ig-clear-reels-photo]');
    const resetReelsPhotoBtn=studio.querySelector('[data-ig-reels-photo-reset]');
    if(reelsPhotoSliders)reelsPhotoSliders.hidden=!hasReelsPhoto;
    if(clearReelsPhotoBtn)clearReelsPhotoBtn.hidden=!hasReelsPhoto;
    if(resetReelsPhotoBtn)resetReelsPhotoBtn.hidden=!hasReelsPhoto;
  };

  const syncButtons=()=>{
    const needsAuth=needsConsent();
    if(consentBox)consentBox.hidden=!needsAuth;
    const blocked=needsAuth&&!draft.authorized;
    if(consentBox){
      consentBox.classList.toggle('is-confirmed',!blocked);
      if(!blocked)consentBox.classList.remove('is-attention');
    }
    if(consentState)consentState.textContent=blocked?'Marque esta caixa para liberar o envio e o salvamento da imagem.':'Autorização confirmada · pronto para baixar ou compartilhar.';
    for(const btn of [shareBtn,downloadBtn,seqDownloadBtn]){
      if(!btn)continue;
      btn.classList.toggle('is-locked',blocked);
      btn.setAttribute('aria-disabled',String(blocked));
    }
  };

  const remindConsent=()=>{
    if(consentBox){
      consentBox.classList.remove('is-attention');
      void consentBox.offsetWidth;
      consentBox.classList.add('is-attention');
      consentBox.scrollIntoView?.({behavior:'smooth',block:'center'});
      consentBox.querySelector('input')?.focus?.();
    }
    notify('Marque a caixa de autorização de imagem (LGPD) logo acima para liberar o download e o compartilhamento.',true);
  };

  const redraw=(exportMode=false)=>{
    if(disposed)return;
    const effectiveFormat=draft.mode==='storytelling'?'story':draft.format;
    const fmt=FORMATS[effectiveFormat]||FORMATS.feed;
    const dimEl=studio.querySelector('[data-ig-dimensions]');
    if(dimEl){
      if(draft.mode==='storytelling'){
        const detail=draft.storySubmode==='video_overlay'
          ?'Fundo 100% transparente para o Edits / Stories'
          :draft.storySubmode==='reels_cover'
            ?(assets.reelsPhoto?'Arraste a foto · grade 4:5 protegida':'Grade 4:5 do perfil protegida')
            :`Lâmina 0${draft.storySlide} de 04${draft.storySlide===3&&assets.storyPhoto?' · Arraste a foto para enquadrar':''}`;
        dimEl.textContent=`${fmt.w} × ${fmt.h} px · ${detail}`;
      }else{
        dimEl.textContent=`${fmt.w} × ${fmt.h} px · ${draft.mode==='before_after'?'Arraste p/ mover · Roda/pinça p/ zoom · 2× clique centraliza':'PNG em alta resolução'}`;
      }
    }
    const hintEl=studio.querySelector('[data-ig-format-hint]');
    if(hintEl){
      hintEl.textContent=draft.mode==='storytelling'
        ?(draft.storySubmode==='video_overlay'
          ?'1080 × 1920 (9:16) · PNG 100% transparente para sobrepor ao vídeo no Edits ou Stories'
          :'1080 × 1920 (9:16) · Proporção vertical nativa para Stories, Reels e Edits')
        :fmt.hint;
    }
    const guidesActive=!exportMode&&draft.showGuides&&(
      draft.mode==='before_after'||
      (draft.mode==='storytelling'&&(draft.storySubmode==='reels_cover'||draft.storySubmode==='video_overlay'))
    );
    const curState=getState?.()||null;
    const brandMeta=resolveStudioBrand(curState,draft.brandId);
    const opacityWrap=studio.querySelector('[data-ig-logo-opacity-wrap]');
    if(opacityWrap)opacityWrap.hidden=brandMeta.isClean;
    lastBoxes=paintCanvas(canvas,draft,assets,{showGuides:guidesActive,state:curState});
    if(!captionTouched&&captionEl)captionEl.value=captionFor(draft,curState);
    if(!scriptTouched&&scriptEl)scriptEl.value=spokenScriptFor(draft);
    syncStoryUi();
    syncButtons();
  };

  const logoSrc=new URL('./assets/logo.png',import.meta.url).href;
  const rayaneLogoSrc=new URL('./assets/logo-rayane.png',import.meta.url).href;
  loadImage(logoSrc).then(img=>{
    if(disposed)return;
    assets.logoTrimmed=buildTrimmedLogo(img);
    redraw();
  }).catch(()=>{});
  loadImage(rayaneLogoSrc).then(img=>{
    if(disposed)return;
    assets.rayaneLogoTrimmed=buildTrimmedLogo(img);
    redraw();
  }).catch(()=>{});
  if(document.fonts?.ready)document.fonts.ready.then(()=>{if(!disposed)redraw();});

  async function renderChartPhotos(patientId){
    if(!chartPhotosEl)return;
    const items=patientPhotos(getState?.(),patientId);
    if(!patientId||!items.length){
      chartPhotosEl.hidden=true;
      chartPhotosEl.replaceChildren();
      return;
    }
    chartPhotosEl.hidden=false;
    chartPhotosEl.innerHTML=`<p class="small-label">Fotos do prontuário — toque para encaixar em Antes ou Depois:</p><div class="ig-chart-grid">${items.map((item,idx)=>`<article class="ig-chart-thumb"><img data-ig-thumb="${idx}" alt="${esc(item.photo.label||'Foto clínica')}"><small>${esc(item.photo.label||'Foto')} · ${esc(item.date.split('-').reverse().join('/'))}</small><div class="ig-thumb-actions"><button type="button" class="subtle" data-ig-pick="before" data-ig-idx="${idx}">Antes</button><button type="button" class="subtle" data-ig-pick="after" data-ig-idx="${idx}">Depois</button></div></article>`).join('')}</div>`;
    for(const [idx,item] of items.entries()){
      if(disposed)return;
      try{
        const url=typeof readPhoto==='function'?await readPhoto(item):item.photo.src;
        if(disposed||!url)continue;
        const imgEl=chartPhotosEl.querySelector(`[data-ig-thumb="${idx}"]`);
        if(imgEl)imgEl.src=url;
      }catch{}
    }
  }

  const initialPatient=studio.dataset.initialPatient;
  if(initialPatient)void renderChartPhotos(initialPatient);

  // Arrastar diretamente no canvas para ajustar enquadramento com precisão!
  function canvasCoords(event){
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    return{
      x:(event.clientX-rect.left)*(canvas.width/rect.width),
      y:(event.clientY-rect.top)*(canvas.height/rect.height),
      scaleX:canvas.width/rect.width,
      scaleY:canvas.height/rect.height,
    };
  }
  const slotAtEvent=event=>{
    if(!lastBoxes)return null;
    const pt=canvasCoords(event);
    if(!pt)return null;
    for(const key of ['before','after','single','storyPhoto','reelsPhoto']){
      const b=lastBoxes[key];
      if(b&&pt.x>=b.x&&pt.x<=b.x+b.w&&pt.y>=b.y&&pt.y<=b.y+b.h&&assets[key])return{slot:key,pt};
    }
    return null;
  };
  const onPointerDown=event=>{
    if(!lastBoxes||event.button>0)return;
    const hit=slotAtEvent(event);
    if(!hit)return;
    const {slot,pt}=hit;
    event.preventDefault();
    if(draft[slot].zoom<1.12){draft[slot].zoom=1.18;syncFrameSliders();}
    drag={slot,startX:event.clientX,startY:event.clientY,baseX:draft[slot].offsetX,baseY:draft[slot].offsetY,scaleX:pt.scaleX,scaleY:pt.scaleY};
    canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add('is-dragging');
  };
  const onWheel=event=>{
    const hit=slotAtEvent(event);
    if(!hit)return;
    event.preventDefault();
    const {slot}=hit;
    const step=event.ctrlKey?-event.deltaY*0.012:-Math.sign(event.deltaY)*0.08;
    const next=Math.max(1,Math.min(2.5,Number((draft[slot].zoom+step).toFixed(2))));
    if(next===draft[slot].zoom)return;
    draft[slot].zoom=next;
    if(next===1){draft[slot].offsetX=0;draft[slot].offsetY=0;}
    syncFrameSliders();
    redraw();
  };
  const onDblClick=event=>{
    const hit=slotAtEvent(event);
    if(!hit)return;
    event.preventDefault();
    draft[hit.slot]={zoom:1,offsetX:0,offsetY:0};
    syncFrameSliders();
    redraw();
    notify('Enquadramento centralizado.');
  };
  const onPointerMove=event=>{
    if(!drag)return;
    const dx=(event.clientX-drag.startX)*drag.scaleX;
    const dy=(event.clientY-drag.startY)*drag.scaleY;
    draft[drag.slot].offsetX=Math.max(-100,Math.min(100,Math.round(drag.baseX+dx*0.35)));
    draft[drag.slot].offsetY=Math.max(-100,Math.min(100,Math.round(drag.baseY+dy*0.35)));
    syncFrameSliders();
    redraw();
  };
  const onPointerUp=event=>{
    if(!drag)return;
    canvas.releasePointerCapture?.(event.pointerId);
    canvas.classList.remove('is-dragging');
    drag=null;
  };

  async function exportBlob(targetDraft=draft){
    // Renderiza SEMPRE sem linhas guia antes de exportar o PNG final!
    paintCanvas(canvas,targetDraft,assets,{showGuides:false,state:getState?.()||null});
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png',1));
    redraw();
    if(!blob)throw Error('Não foi possível gerar a imagem agora. Tente novamente.');
    return blob;
  }

  const triggerDownload=(blob,name)=>{
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  };

  const fileName=()=>{
    const slug=resolveStudioBrand(getState?.(),draft.brandId).fileSlug;
    if(draft.mode==='storytelling'){
      if(draft.storySubmode==='reels_cover')return `${slug}-capa-reels-grade-4x5.png`;
      if(draft.storySubmode==='video_overlay')return `${slug}-moldura-transparente-edits.png`;
      return `${slug}-historia-real-lamina-0${draft.storySlide}.png`;
    }
    return `${slug}-${draft.mode.replace('_','-')}-${draft.format}.png`;
  };

  const applyStoryPreset=presetId=>{
    const p=STORY_PRESETS[presetId];
    if(!p)return;
    draft.storyPreset=presetId;
    draft.storySeriesTag=p.seriesTag;
    draft.storySlide1=p.slide1;
    draft.storySlide2=p.slide2;
    draft.storySlide3=p.slide3;
    draft.storySlide4=p.slide4;
    draft.reelsHeadline=p.reelsHeadline;
    draft.reelsSubtitle=p.reelsSubtitle;
    draft.overlayTitle=p.overlayTitle;
    const fields={
      storySeriesTag:p.seriesTag,
      storySlide1:p.slide1,
      storySlide2:p.slide2,
      storySlide3:p.slide3,
      storySlide4:p.slide4,
      reelsHeadline:p.reelsHeadline,
      reelsSubtitle:p.reelsSubtitle,
      overlayTitle:p.overlayTitle,
    };
    for(const [k,val] of Object.entries(fields)){
      studio.querySelectorAll(`[data-ig-input="${k}"]`).forEach(el=>{el.value=val;});
    }
    captionTouched=false;
    scriptTouched=false;
    redraw();
  };

  const onClick=async event=>{
    const modeBtn=event.target.closest('[data-ig-mode]');
    if(modeBtn){
      draft.mode=modeBtn.dataset.igMode;
      draft.format=(draft.mode==='slots'||draft.mode==='storytelling')?'story':'feed';
      if(draft.mode==='before_after'&&draft.composition==='cinema')draft.composition='fullbleed';
      studio.querySelectorAll('[data-ig-mode]').forEach(b=>{const on=b.dataset.igMode===draft.mode;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
      studio.querySelectorAll('[data-ig-panel]').forEach(p=>{p.hidden=p.dataset.igPanel!==draft.mode;});
      studio.querySelectorAll('[data-ig-format]').forEach(b=>{const on=b.dataset.igFormat===draft.format;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      studio.querySelectorAll('[data-ig-comp]').forEach(b=>{const on=b.dataset.igComp===draft.composition;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      captionTouched=false;
      redraw();
      return;
    }
    const submodeBtn=event.target.closest('[data-ig-story-submode]');
    if(submodeBtn){
      draft.storySubmode=submodeBtn.dataset.igStorySubmode;
      captionTouched=false;
      redraw();
      return;
    }
    const slideBtn=event.target.closest('[data-ig-slide]');
    if(slideBtn){
      draft.storySlide=Math.max(1,Math.min(4,Number(slideBtn.dataset.igSlide)||1));
      redraw();
      return;
    }
    const fmtBtn=event.target.closest('[data-ig-format]');
    if(fmtBtn){
      if(fmtBtn.disabled||draft.mode==='storytelling')return;
      draft.format=fmtBtn.dataset.igFormat;
      if(draft.mode==='before_after'){
        draft.composition=draft.format==='story'?'cinema':'fullbleed';
        studio.querySelectorAll('[data-ig-comp]').forEach(b=>{const on=b.dataset.igComp===draft.composition;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      }
      studio.querySelectorAll('[data-ig-format]').forEach(b=>{const on=b.dataset.igFormat===draft.format;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      redraw();
      return;
    }
    const compBtn=event.target.closest('[data-ig-comp]');
    if(compBtn){
      draft.composition=compBtn.dataset.igComp;
      studio.querySelectorAll('[data-ig-comp]').forEach(b=>{const on=b.dataset.igComp===draft.composition;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      redraw();
      return;
    }
    const brandBtn=event.target.closest('[data-ig-brand]');
    if(brandBtn){
      draft.brandId=brandBtn.dataset.igBrand;
      const curState=getState?.()||null;
      const brandMeta=resolveStudioBrand(curState,draft.brandId);
      studio.querySelectorAll('[data-ig-brand]').forEach(b=>{const on=b.dataset.igBrand===draft.brandId;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      if(!themeTouched&&!brandMeta.isClean&&THEMES[brandMeta.defaultTheme]){
        draft.theme=brandMeta.defaultTheme;
        studio.querySelectorAll('[data-ig-theme]').forEach(b=>{const on=b.dataset.igTheme===draft.theme;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      }
      if(!authorTouched){
        draft.quoteAuthor=brandMeta.authorName||'';
        const authorInp=studio.querySelector('[data-ig-input="quoteAuthor"]');
        if(authorInp)authorInp.value=draft.quoteAuthor;
      }
      const freshSlots=nextAvailableDaysText(curState,brandMeta.professionalId);
      draft.slotsText=freshSlots;
      const slotsArea=studio.querySelector('[data-ig-input="slotsText"]');
      if(slotsArea)slotsArea.value=freshSlots;
      captionTouched=false;
      redraw();
      return;
    }
    const themeBtn=event.target.closest('[data-ig-theme]');
    if(themeBtn){
      themeTouched=true;
      draft.theme=themeBtn.dataset.igTheme;
      studio.querySelectorAll('[data-ig-theme]').forEach(b=>{const on=b.dataset.igTheme===draft.theme;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      redraw();
      return;
    }
    const pickBtn=event.target.closest('[data-ig-pick]');
    if(pickBtn){
      const pid=studio.querySelector('[data-ig-patient]')?.value;
      const items=patientPhotos(getState?.(),pid);
      const item=items[Number(pickBtn.dataset.igIdx)];
      if(!item)return;
      try{
        const url=typeof readPhoto==='function'?await readPhoto(item):item.photo.src;
        if(!url)throw Error('Fotografia indisponível.');
        const img=await loadImage(url);
        if(disposed)return;
        assets[pickBtn.dataset.igPick]=img;
        redraw();
        notify(pickBtn.dataset.igPick==='before'?'Foto encaixada em Antes.':'Foto encaixada em Depois.');
      }catch(error){notify(error.message,true);}
      return;
    }
    const actionBtn=event.target.closest('[data-ig-action]');
    if(!actionBtn)return;
    const action=actionBtn.dataset.igAction;
    if(action==='copy-caption'||action==='copy-script'||action==='refresh-script')event.preventDefault();
    try{
      if(action==='jump-preview'){
        stageEl?.scrollIntoView?.({behavior:'smooth',block:'center'});
      }else if(action==='swap'){
        [assets.before,assets.after]=[assets.after,assets.before];
        [draft.before,draft.after]=[draft.after,draft.before];
        syncFrameSliders();
        redraw();
      }else if(action==='sync-zoom'){
        draft.after.zoom=draft.before.zoom;
        syncFrameSliders();
        redraw();
        notify('Zoom das duas fotos igualado.');
      }else if(action==='reset-frame'){
        draft.before={zoom:1,offsetX:0,offsetY:0};
        draft.after={zoom:1,offsetX:0,offsetY:0};
        draft.single={zoom:1,offsetX:0,offsetY:0};
        syncFrameSliders();
        redraw();
      }else if(action==='reset-reels-frame'){
        draft.reelsPhoto={zoom:1,offsetX:0,offsetY:0};
        syncFrameSliders();
        redraw();
      }else if(action==='clear-single'){
        assets.single=null;
        redraw();
      }else if(action==='clear-story-photo'){
        assets.storyPhoto=null;
        draft.storyPhoto={zoom:1,offsetX:0,offsetY:0};
        syncFrameSliders();
        redraw();
        notify('Foto removida da Lâmina 3.');
      }else if(action==='clear-reels-photo'){
        assets.reelsPhoto=null;
        draft.reelsPhoto={zoom:1,offsetX:0,offsetY:0};
        syncFrameSliders();
        redraw();
        notify('Foto de capa removida.');
      }else if(action==='refresh-slots'){
        const curState=getState?.()||null;
        const brandMeta=resolveStudioBrand(curState,draft.brandId);
        const fresh=nextAvailableDaysText(curState,brandMeta.professionalId);
        draft.slotsText=fresh;
        const area=studio.querySelector('[data-ig-input="slotsText"]');
        if(area)area.value=fresh;
        redraw();
        notify('Horários livres atualizados pela Agenda.');
      }else if(action==='copy-caption'){
        const text=captionEl?.value||captionFor(draft,getState?.()||null);
        await navigator.clipboard.writeText(text);
        notify('Legenda copiada!');
      }else if(action==='copy-script'){
        const text=scriptEl?.value||spokenScriptFor(draft);
        await navigator.clipboard.writeText(text);
        notify('Roteiro falado copiado!');
      }else if(action==='refresh-script'){
        scriptTouched=false;
        if(scriptEl)scriptEl.value=spokenScriptFor(draft);
        notify('Roteiro atualizado a partir dos textos das 4 lâminas.');
      }else if(action==='download-sequence'){
        if(needsConsent()&&!draft.authorized){remindConsent();return;}
        const slug=resolveStudioBrand(getState?.(),draft.brandId).fileSlug;
        for(const slideNum of [1,2,3,4]){
          const blob=await exportBlob({...draft,storySlide:slideNum});
          triggerDownload(blob,`${slug}-historia-real-lamina-0${slideNum}.png`);
          if(slideNum<4)await new Promise(resolve=>setTimeout(resolve,260));
        }
        redraw();
        notify('As 4 lâminas foram baixadas em sequência (PNG em alta resolução).');
      }else if(action==='download'){
        if(needsConsent()&&!draft.authorized){remindConsent();return;}
        const blob=await exportBlob();
        triggerDownload(blob,fileName());
        notify(draft.mode==='storytelling'&&draft.storySubmode==='video_overlay'
          ?'Moldura PNG com fundo 100% transparente baixada!'
          :'Arte baixada em alta resolução (PNG).');
      }else if(action==='share'){
        if(needsConsent()&&!draft.authorized){remindConsent();return;}
        const blob=await exportBlob();
        const file=new File([blob],fileName(),{type:'image/png'});
        const shareTitle=`Arte · ${resolveStudioBrand(getState?.(),draft.brandId).displayName}`;
        if(navigator.canShare?.({files:[file]})&&navigator.share){
          await navigator.share({files:[file],title:shareTitle,text:captionEl?.value||''});
          notify('Pronto! Escolha Edits, Instagram, AirDrop ou Salvar imagem.');
        }else{
          triggerDownload(blob,fileName());
          notify('Imagem baixada em PNG. No iPhone ou Android, este botão envia direto para o Edits e o Instagram.');
        }
      }
    }catch(error){
      if(error?.name!=='AbortError')notify(error.message||'Não foi possível concluir a ação.',true);
    }
  };

  const onFocusIn=event=>{
    const slideAttr=event.target?.dataset?.igFocusSlide;
    if(slideAttr&&draft.mode==='storytelling'&&draft.storySubmode==='sequence'){
      const targetSlide=Number(slideAttr);
      if(targetSlide>=1&&targetSlide<=4&&draft.storySlide!==targetSlide){
        draft.storySlide=targetSlide;
        redraw();
      }
    }
  };

  const onInput=event=>{
    const el=event.target;
    if(el===captionEl){captionTouched=true;return;}
    if(el===scriptEl){scriptTouched=true;return;}
    if(el.dataset.igInput){
      const key=el.dataset.igInput;
      draft[key]=el.value;
      if(key==='quoteAuthor')authorTouched=true;
      if(key==='storySeriesTag'){
        studio.querySelectorAll('[data-ig-input="storySeriesTag"]').forEach(inp=>{if(inp!==el)inp.value=el.value;});
      }
      if(/^storySlide[1-4]$/.test(key)){
        const presetSel=studio.querySelector('[data-ig-story-preset]');
        if(presetSel&&presetSel.value!=='custom')presetSel.value='custom';
        draft.storyPreset='custom';
      }
      redraw();
    }else if(el.dataset.igFrame){
      const [slot,prop]=el.dataset.igFrame.split('.');
      draft[slot][prop]=Number(el.value);
      redraw();
    }
  };

  const onChange=async event=>{
    const el=event.target;
    if(el.matches('[data-ig-story-preset]')){
      if(el.value!=='custom')applyStoryPreset(el.value);
      else draft.storyPreset='custom';
      return;
    }
    if(el.matches('[data-ig-select]')){
      const key=el.dataset.igSelect;
      draft[key]=key==='logoOpacity'?Number(el.value):el.value;
      redraw();
      return;
    }
    if(el.matches('[data-ig-check]')){
      const key=el.dataset.igCheck;
      draft[key]=el.checked;
      if(key==='showGuides'){
        studio.querySelectorAll('[data-ig-check="showGuides"]').forEach(chk=>{if(chk!==el)chk.checked=el.checked;});
      }
      redraw();
      return;
    }
    if(el.matches('[data-ig-patient]')){
      void renderChartPhotos(el.value);
      return;
    }
    if(el.matches('[data-ig-proc-select]')){
      const proc=(getState?.()?.procedures||[]).find(p=>p.id===el.value);
      if(proc){
        const brandMeta=resolveStudioBrand(getState?.(),draft.brandId);
        draft.title=proc.name;
        draft.procCategory=(proc.category||brandMeta.specialtyUpper||'ESTÉTICA AVANÇADA').toUpperCase();
        draft.bullet2=proc.duration?`Duração média em consultório: ${proc.duration} minutos.`:'Protocolo individualizado realizado em consultório com materiais certificados.';
        const t=studio.querySelector('[data-ig-panel="procedure"] [data-ig-input="title"]');
        const c=studio.querySelector('[data-ig-panel="procedure"] [data-ig-input="procCategory"]');
        const b2=studio.querySelector('[data-ig-panel="procedure"] [data-ig-input="bullet2"]');
        if(t)t.value=draft.title;
        if(c)c.value=draft.procCategory;
        if(b2)b2.value=draft.bullet2;
        captionTouched=false;
        redraw();
      }
      return;
    }
    if(el.matches('[data-ig-upload]')){
      const file=el.files?.[0];
      if(!file)return;
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){
        notify('Escolha uma imagem JPEG, PNG ou WebP de até 15 MB.',true);
        el.value='';
        return;
      }
      const url=URL.createObjectURL(file);
      tempUrls.add(url);
      try{
        const img=await loadImage(url);
        if(disposed)return;
        const slot=el.dataset.igUpload;
        assets[slot]=img;
        if(slot==='storyPhoto'&&draft.mode==='storytelling'&&draft.storySubmode==='sequence'){
          draft.storySlide=3;
        }
        redraw();
        notify(slot==='storyPhoto'
          ?'Foto encaixada na Lâmina 3 · marque a autorização LGPD antes de baixar.'
          :'Fotografia encaixada na prévia.');
      }catch(error){notify(error.message,true);}
      el.value='';
    }
  };

  canvas.addEventListener('pointerdown',onPointerDown);
  canvas.addEventListener('wheel',onWheel,{passive:false});
  canvas.addEventListener('dblclick',onDblClick);
  window.addEventListener('pointermove',onPointerMove);
  window.addEventListener('pointerup',onPointerUp);
  studio.addEventListener('click',onClick);
  studio.addEventListener('focusin',onFocusIn);
  studio.addEventListener('input',onInput);
  studio.addEventListener('change',onChange);
  redraw();

  return{
    dispose(){
      disposed=true;
      canvas.removeEventListener('pointerdown',onPointerDown);
      canvas.removeEventListener('wheel',onWheel);
      canvas.removeEventListener('dblclick',onDblClick);
      window.removeEventListener('pointermove',onPointerMove);
      window.removeEventListener('pointerup',onPointerUp);
      studio.removeEventListener('click',onClick);
      studio.removeEventListener('focusin',onFocusIn);
      studio.removeEventListener('input',onInput);
      studio.removeEventListener('change',onChange);
      for(const url of tempUrls)URL.revokeObjectURL(url);
      tempUrls.clear();
    },
  };
}
