// Estúdio Instagram · Ana Maria Jacob Estética Avançada (Edição Editorial de Luxo)
// 100% local no navegador (HTML5 Canvas em alta resolução): não altera o banco da clínica,
// nunca inclui nome de paciente nas artes e exige confirmação de autorização de imagem (LGPD)
// antes de baixar ou compartilhar composições de Antes e Depois.
import {dateKey} from './domain.mjs';
import {attendingProfessionals,getAvailableSlots,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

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
];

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

function nextAvailableDaysText(state){
  const today=dateKey();
  const base=new Date(today+'T12:00:00');
  const prof=attendingProfessionals(state)[0]?.id||DEFAULT_PROFESSIONAL_ID;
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
    return 'Terça · 09:30 · 14:00 · 16:30\nQuarta · 10:00 · 15:00\nQuinta · 09:00 · 13:30 · 17:00\nSexta · 10:30 · 14:30';
  }
  return lines.join('\n');
}

function captionFor(draft){
  const handle='@anamariajacob';
  if(draft.mode==='before_after'){
    const title=draft.title.trim()||'Estética Avançada';
    return `${title} — naturalidade, técnica e cuidado em cada detalhe.\n\nCada rosto é único e todo protocolo começa por uma avaliação individualizada em consultório.\n\n• Agende sua avaliação pelo link na bio ou WhatsApp.\n• Betim/MG · Ana Maria Jacob\n\n*Resultados individuais variam conforme avaliação clínica. Imagem publicada com autorização expressa da paciente.*\n\n${handle} #esteticaavancada #naturalidade #betim`;
  }
  if(draft.mode==='slots'){
    return `Agenda da semana aberta ✨\n\nSeparamos os horários disponíveis para avaliação e atendimento na clínica. Escolha o melhor momento para cuidar de você.\n\n• Reserve seu horário pelo link na bio ou WhatsApp.\n• Betim/MG · ${handle}\n\n#agendadasemana #esteticaavancada #betim`;
  }
  if(draft.mode==='procedure'){
    const title=draft.title.trim()||'Cuidado Personalizado';
    return `${title} ✨\n\n${draft.bullet1?`• ${draft.bullet1}\n`:''}${draft.bullet2?`• ${draft.bullet2}\n`:''}${draft.bullet3?`• ${draft.bullet3}\n`:''}\nAgende sua avaliação individual pelo link na bio para entender o que faz sentido para você.\n\nBetim/MG · ${handle} #esteticaavancada`;
  }
  return `${draft.quoteText.trim()||'Beleza natural se constrói com técnica, calma e olhar individual.'}\n\n• Agende sua avaliação pelo link na bio.\n• Betim/MG · ${handle}`;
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

function drawCroppedLogo(ctx,trimmed,cx,topY,targetH,{tint='original',opacity=1,shadow=false}={}){
  if(!trimmed){
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.fillStyle=tint==='original'?'#8B6420':tint;
    ctx.font='500 40px Cormorant, Georgia, serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'ANA MARIA JACOB',cx,topY,6,'center');
    ctx.restore();
    return 44;
  }
  const src=getTintedLogo(trimmed,tint);
  const w=targetH*(trimmed.w/trimmed.h);
  ctx.save();
  ctx.globalAlpha=opacity;
  if(shadow){
    ctx.shadowColor='rgba(12,8,6,.48)';
    ctx.shadowBlur=18;
    ctx.shadowOffsetY=3;
  }
  ctx.drawImage(src,cx-w/2,topY,w,targetH);
  ctx.restore();
  return targetH;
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

function paintCanvas(canvas,draft,assets,{showGuides=false}={}){
  const fmt=FORMATS[draft.format]||FORMATS.feed;
  const theme=THEMES[draft.theme]||THEMES.champagne;
  canvas.width=fmt.w;
  canvas.height=fmt.h;
  const ctx=canvas.getContext('2d');
  const W=fmt.w,H=fmt.h;
  const isStory=draft.format==='story';
  const isSquare=draft.format==='square';

  // Fundo editorial base
  const bgGrad=ctx.createLinearGradient(0,0,W*0.4,H);
  bgGrad.addColorStop(0,theme.bg);
  bgGrad.addColorStop(1,theme.bg2);
  ctx.fillStyle=bgGrad;
  ctx.fillRect(0,0,W,H);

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
      drawCroppedLogo(ctx,assets.logoTrimmed,W/2,Math.max(30,logoY),logoH,{tint:theme.logoTint,opacity:draft.logoOpacity});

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
      ctx.fillStyle=theme.accent;
      ctx.fillRect(W/2-34,handleY-22,68,1.5);
      ctx.fillStyle=theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      ctx.textBaseline='top';
      drawTrackedText(ctx,'@ANAMARIAJACOB',W/2,handleY,5,'center');
      if(draft.showDisclaimer){
        ctx.fillStyle=theme.muted;
        ctx.globalAlpha=0.72;
        ctx.font='400 14px Poppins, sans-serif';
        ctx.textAlign='center';
        ctx.fillText('Resultados variam conforme avaliação individual · Publicação autorizada',W/2,handleY+28);
        ctx.globalAlpha=1;
      }
    }else if(comp==='cinema'){
      // VERTICAL EDITORIAL: cabeçalho + rodapé no papel da clínica, fotos 100% de ponta a ponta no centro!
      applyPaperTexture(ctx,W,H,draft.texture);

      // Assinatura AMJ grande e nítida no cabeçalho (NUNCA sobrepõe o rosto!)
      const logoH=isStory?148:isSquare?108:132;
      const logoY=isStory?Math.round(boxes.headerH-logoH-28):Math.round((boxes.headerH-logoH)/2);
      drawCroppedLogo(ctx,assets.logoTrimmed,W/2,Math.max(24,logoY),logoH,{tint:theme.logoTint,opacity:draft.logoOpacity});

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
      ctx.fillStyle=theme.accent;
      ctx.fillRect(W/2-34,handleY-18,68,1.5);
      ctx.fillStyle=theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      ctx.textBaseline='top';
      drawTrackedText(ctx,'@ANAMARIAJACOB',W/2,handleY,5,'center');
      if(draft.showDisclaimer){
        ctx.fillStyle=theme.muted;
        ctx.globalAlpha=0.72;
        ctx.font='400 14px Poppins, sans-serif';
        ctx.textAlign='center';
        ctx.fillText('Resultados individuais variam conforme avaliação · Publicação autorizada',W/2,handleY+28);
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

      // Assinatura AMJ flutuando no topo com nitidez (sem nenhuma linha cortando por trás!)
      const topLogoY=isStory?Math.round(H*0.072):Math.round(H*0.032);
      const topLogoH=isStory?152:isSquare?118:136;

      // Filete dourado ultrafino dividindo Antes e Depois — começa ABAIXO da logo e termina ACIMA do rodapé!
      if(boxes.divider){
        const lineStart=topLogoY+topLogoH+24;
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

      drawCroppedLogo(ctx,assets.logoTrimmed,W/2,topLogoY,topLogoH,{
        tint:(hasBoth||theme.isDark)?theme.fullbleedLogoTint:theme.logoTint,
        opacity:draft.logoOpacity,
        shadow:hasBoth||theme.isDark,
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
      ctx.fillStyle=theme.accentBright;
      ctx.fillRect(W/2-36,bottomBase-24,72,1.5);
      ctx.fillStyle=useLightFooter?'rgba(250,245,236,0.92)':theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      ctx.textBaseline='top';
      drawTrackedText(ctx,'@ANAMARIAJACOB',W/2,bottomBase-10,6,'center');
      if(draft.showDisclaimer){
        ctx.fillStyle=useLightFooter?'rgba(250,245,236,0.66)':theme.muted;
        ctx.font='400 14px Poppins, sans-serif';
        ctx.textAlign='center';
        ctx.fillText('Resultados individuais variam conforme avaliação · Publicação autorizada',W/2,bottomBase+18);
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
    const logoH=drawCroppedLogo(ctx,assets.logoTrimmed,W/2,topY,isStory?172:146,{tint:theme.logoTint,opacity:draft.logoOpacity});
    let cy=topY+logoH+(isStory?56:40);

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
    ctx.fillStyle=theme.muted;
    ctx.font='400 17px Poppins, sans-serif';
    drawTrackedText(ctx,'@ANAMARIAJACOB · BETIM / MG',W/2,ctaY+38,5,'center');
  }else if(draft.mode==='procedure'){
    applyPaperTexture(ctx,W,H,draft.texture);
    const pad=Math.round(W*0.09);
    const m=Math.round(W*0.045);
    ctx.strokeStyle=theme.line;
    ctx.lineWidth=1.5;
    ctx.strokeRect(m,m,W-m*2,H-m*2);

    const topY=isStory?Math.round(H*0.09):Math.round(H*0.056);
    const logoH=drawCroppedLogo(ctx,assets.logoTrimmed,W/2,topY,isStory?162:136,{tint:theme.logoTint,opacity:draft.logoOpacity});
    let cy=topY+logoH+(isStory?44:30);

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

    const footY=H-(isStory?155:76);
    ctx.fillStyle=theme.muted;
    ctx.font='500 17px Poppins, sans-serif';
    ctx.textBaseline='top';
    drawTrackedText(ctx,'@ANAMARIAJACOB · ESTÉTICA AVANÇADA',W/2,footY,5,'center');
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
      drawCroppedLogo(ctx,assets.logoTrimmed,W/2,topY,isStory?154:134,{tint:'#FAF2E4',opacity:draft.logoOpacity,shadow:true});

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
      if(draft.quoteAuthor.trim()){
        ctx.fillStyle='#E8C988';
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
      drawCroppedLogo(ctx,assets.logoTrimmed,W/2,topY,isStory?174:152,{tint:theme.logoTint,opacity:draft.logoOpacity});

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
      if(draft.quoteAuthor.trim()){
        ctx.fillStyle=theme.accent;
        ctx.fillRect(W/2-40,qy+24,80,1.5);
        ctx.fillStyle=theme.muted;
        ctx.font='500 18px Poppins, sans-serif';
        drawTrackedText(ctx,draft.quoteAuthor.trim().toUpperCase(),W/2,qy+46,6,'center');
      }
      ctx.fillStyle=theme.muted;
      ctx.font='500 17px Poppins, sans-serif';
      drawTrackedText(ctx,'@ANAMARIAJACOB',W/2,H-(isStory?150:72),6,'center');
    }
  }

  return interactiveBoxes;
}

export function renderInstagramStudio(state,{patientId=''}={}){
  const patients=sortedPatients(state);
  const procedures=sortedProcedures(state);
  const validPatient=patients.some(p=>p.id===patientId)?patientId:'';
  return `<section class="ig-studio" data-ig-studio data-initial-patient="${esc(validPatient)}">
    <div class="page-heading">
      <div>
        <p class="eyebrow">ESTÚDIO EDITORIAL</p>
        <h1>Estúdio Instagram</h1>
        <p class="subtitle">Crie artes de alto padrão com a assinatura da clínica — arraste as fotos direto na prévia para alinhar o rosto e baixe em 1080 px.</p>
      </div>
    </div>

    <nav class="ig-mode-tabs" role="tablist" aria-label="Tipo de arte para Instagram">
      ${MODES.map((m,i)=>`<button type="button" role="tab" class="ig-mode-tab ${i===0?'active':''}" data-ig-mode="${m.id}" aria-selected="${i===0}"><strong>${esc(m.label)}</strong><small>${esc(m.hint)}</small></button>`).join('')}
    </nav>

    <div class="ig-workspace">
      <div class="card ig-controls">
        <div class="ig-control-group">
          <h2>1. Formato e acabamento</h2>
          <div class="ig-pill-row" role="group" aria-label="Formato da imagem">
            ${Object.entries(FORMATS).map(([id,f])=>`<button type="button" class="ig-pill ${id==='feed'?'active':''}" data-ig-format="${id}" aria-pressed="${id==='feed'}">${esc(f.label)}</button>`).join('')}
          </div>
          <p class="small-label" data-ig-format-hint>${esc(FORMATS.feed.hint)}</p>
          <div class="ig-theme-row" role="group" aria-label="Paleta visual">
            ${Object.entries(THEMES).map(([id,t])=>`<button type="button" class="ig-theme-chip ${id==='champagne'?'active':''}" data-ig-theme="${id}" aria-pressed="${id==='champagne'}"><span class="ig-swatch" style="background:${t.swatch};border-color:${t.swatchEdge}"></span>${esc(t.label)}</button>`).join('')}
          </div>
          <div class="ig-inline-row">
            <label class="ig-field"><span>Textura editorial</span>
              <select data-ig-select="texture">
                ${Object.entries(TEXTURES).map(([id,t])=>`<option value="${id}" ${id==='paper'?'selected':''}>${esc(t.label)}</option>`).join('')}
              </select>
            </label>
            <label class="ig-field"><span>Assinatura AMJ</span>
              <select data-ig-select="logoOpacity">
                <option value="0.95" selected>Destaque suave (95%)</option>
                <option value="0.65">Discreta (65%)</option>
                <option value="0.35">Marca d’água (35%)</option>
              </select>
            </label>
          </div>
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
              <div class="ig-sliders">
                <label><span>Zoom</span><input type="range" min="1" max="2.5" step="0.02" value="1" data-ig-frame="before.zoom"></label>
                <label><span>Horiz.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="before.offsetX"></label>
                <label><span>Vert.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="before.offsetY"></label>
              </div>
            </div>
            <div class="ig-upload-box">
              <div class="ig-box-head"><strong>Depois</strong><label class="secondary ig-file-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="after"></label></div>
              <div class="ig-sliders">
                <label><span>Zoom</span><input type="range" min="1" max="2.5" step="0.02" value="1" data-ig-frame="after.zoom"></label>
                <label><span>Horiz.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="after.offsetX"></label>
                <label><span>Vert.</span><input type="range" min="-100" max="100" step="1" value="0" data-ig-frame="after.offsetY"></label>
              </div>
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
          <label class="ig-field"><span>Dias e horários (um por linha)</span><textarea rows="5" maxlength="500" data-ig-input="slotsText">${esc(nextAvailableDaysText(state))}</textarea></label>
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
          <label class="ig-field"><span>Assinatura discreta</span><input type="text" maxlength="45" data-ig-input="quoteAuthor" value="Ana Maria Jacob"></label>
          <div class="ig-inline-actions">
            <label class="secondary ig-file-btn">Foto de bastidores (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="single"></label>
            <button type="button" class="subtle" data-ig-action="clear-single">Remover foto</button>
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
            <span class="ig-live-pill">Alta resolução</span>
          </div>

          <div class="ig-canvas-stage" data-ig-stage>
            <canvas data-ig-canvas aria-label="Prévia da arte para Instagram"></canvas>
          </div>

          <label class="ig-check ig-consent-check" data-ig-consent-box>
            <input type="checkbox" data-ig-check="authorized">
            <span><strong>Confirmação de imagem (LGPD):</strong> confirmo que a paciente assinou autorização para divulgação. <em data-ig-consent-state>Marque para liberar o download.</em></span>
          </label>

          <div class="ig-export-actions">
            <button type="button" class="primary" data-ig-action="download">Baixar imagem PNG (alta resolução)</button>
            <button type="button" class="secondary" data-ig-action="share">Compartilhar (iPhone / Edits / Instagram)</button>
          </div>
          <p class="small-label ig-edits-tip">No celular, toque em <strong>Compartilhar</strong> para mandar direto para o <strong>Edits</strong> ou <strong>Instagram</strong>. No Mac, você pode baixar o PNG ou enviar por AirDrop.</p>
        </section>

        <details class="card ig-caption-card">
          <summary class="ig-caption-summary"><span>Sugestão de legenda pronta</span><button type="button" class="secondary" data-ig-action="copy-caption">Copiar legenda</button></summary>
          <textarea rows="5" data-ig-caption aria-label="Legenda sugerida para Instagram"></textarea>
        </details>
      </div>
    </div>
  </section>`;
}

export function mountInstagramStudio(root,{getState,readPhoto,notify=()=>{}}={}){
  const studio=root?.querySelector?.('[data-ig-studio]');
  if(!studio)return{dispose(){}};
  const canvas=studio.querySelector('[data-ig-canvas]');
  const captionEl=studio.querySelector('[data-ig-caption]');
  const consentBox=studio.querySelector('[data-ig-consent-box]');
  const consentState=studio.querySelector('[data-ig-consent-state]');
  const shareBtn=studio.querySelector('[data-ig-action="share"]');
  const downloadBtn=studio.querySelector('[data-ig-action="download"]');
  const chartPhotosEl=studio.querySelector('[data-ig-chart-photos]');

  const draft={
    mode:'before_after',
    format:'feed',
    composition:'fullbleed',
    theme:'champagne',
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
    slotsTitle:'Horários disponíveis',
    slotsSubtitle:'Atendimento individualizado · Betim/MG',
    slotsText:studio.querySelector('[data-ig-input="slotsText"]')?.value||'',
    procCategory:'ESTÉTICA AVANÇADA',
    bullet1:studio.querySelector('[data-ig-input="bullet1"]')?.value||'',
    bullet2:studio.querySelector('[data-ig-input="bullet2"]')?.value||'',
    bullet3:studio.querySelector('[data-ig-input="bullet3"]')?.value||'',
    quoteText:studio.querySelector('[data-ig-input="quoteText"]')?.value||'',
    quoteAuthor:studio.querySelector('[data-ig-input="quoteAuthor"]')?.value||'',
  };
  const assets={logoTrimmed:null,before:null,after:null,single:null};
  const tempUrls=new Set();
  let disposed=false,captionTouched=false,lastBoxes=null,drag=null;

  const syncFrameSliders=()=>{
    for(const slot of ['before','after']){
      for(const prop of ['zoom','offsetX','offsetY']){
        const el=studio.querySelector(`[data-ig-frame="${slot}.${prop}"]`);
        if(el)el.value=String(draft[slot][prop]);
      }
    }
  };

  const syncButtons=()=>{
    const needsAuth=draft.mode==='before_after';
    if(consentBox)consentBox.hidden=!needsAuth;
    const blocked=needsAuth&&!draft.authorized;
    if(consentBox){
      consentBox.classList.toggle('is-confirmed',!blocked);
      if(!blocked)consentBox.classList.remove('is-attention');
    }
    if(consentState)consentState.textContent=blocked?'Marque esta caixa para liberar o envio e o salvamento da imagem.':'Autorização confirmada · pronto para baixar ou compartilhar.';
    if(shareBtn){
      shareBtn.classList.toggle('is-locked',blocked);
      shareBtn.setAttribute('aria-disabled',String(blocked));
    }
    if(downloadBtn){
      downloadBtn.classList.toggle('is-locked',blocked);
      downloadBtn.setAttribute('aria-disabled',String(blocked));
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
    notify('Marque a caixa de autorização de imagem logo acima para liberar o download e o compartilhamento.',true);
  };

  const redraw=(exportMode=false)=>{
    if(disposed)return;
    const fmt=FORMATS[draft.format]||FORMATS.feed;
    const dimEl=studio.querySelector('[data-ig-dimensions]');
    if(dimEl)dimEl.textContent=`${fmt.w} × ${fmt.h} px · ${draft.mode==='before_after'?'Arraste na foto para enquadrar':'PNG em alta resolução'}`;
    const hintEl=studio.querySelector('[data-ig-format-hint]');
    if(hintEl)hintEl.textContent=fmt.hint;
    lastBoxes=paintCanvas(canvas,draft,assets,{showGuides:!exportMode&&draft.showGuides&&draft.mode==='before_after'});
    if(!captionTouched&&captionEl)captionEl.value=captionFor(draft);
    syncButtons();
  };

  const logoSrc=new URL('./assets/logo.png',import.meta.url).href;
  loadImage(logoSrc).then(img=>{
    if(disposed)return;
    assets.logoTrimmed=buildTrimmedLogo(img);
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
  const onPointerDown=event=>{
    if(!lastBoxes||event.button>0)return;
    const pt=canvasCoords(event);
    if(!pt)return;
    let slot=null;
    for(const key of ['before','after','single']){
      const b=lastBoxes[key];
      if(b&&pt.x>=b.x&&pt.x<=b.x+b.w&&pt.y>=b.y&&pt.y<=b.y+b.h&&assets[key]){slot=key;break;}
    }
    if(!slot)return;
    event.preventDefault();
    if(draft[slot].zoom<1.12){draft[slot].zoom=1.18;syncFrameSliders();}
    drag={slot,startX:event.clientX,startY:event.clientY,baseX:draft[slot].offsetX,baseY:draft[slot].offsetY,scaleX:pt.scaleX,scaleY:pt.scaleY};
    canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add('is-dragging');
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

  async function exportBlob(){
    // Renderiza SEMPRE sem linhas guia antes de exportar o PNG final!
    paintCanvas(canvas,draft,assets,{showGuides:false});
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png',1));
    redraw();
    if(!blob)throw Error('Não foi possível gerar a imagem agora. Tente novamente.');
    return blob;
  }

  const fileName=()=>`ana-maria-jacob-${draft.mode.replace('_','-')}-${draft.format}.png`;

  const onClick=async event=>{
    const modeBtn=event.target.closest('[data-ig-mode]');
    if(modeBtn){
      draft.mode=modeBtn.dataset.igMode;
      draft.format=draft.mode==='slots'?'story':'feed';
      if(draft.mode==='before_after'&&draft.composition==='cinema')draft.composition='fullbleed';
      studio.querySelectorAll('[data-ig-mode]').forEach(b=>{const on=b.dataset.igMode===draft.mode;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
      studio.querySelectorAll('[data-ig-panel]').forEach(p=>{p.hidden=p.dataset.igPanel!==draft.mode;});
      studio.querySelectorAll('[data-ig-format]').forEach(b=>{const on=b.dataset.igFormat===draft.format;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      studio.querySelectorAll('[data-ig-comp]').forEach(b=>{const on=b.dataset.igComp===draft.composition;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      captionTouched=false;
      redraw();
      return;
    }
    const fmtBtn=event.target.closest('[data-ig-format]');
    if(fmtBtn){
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
    const themeBtn=event.target.closest('[data-ig-theme]');
    if(themeBtn){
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
    if(action==='copy-caption')event.preventDefault();
    try{
      if(action==='swap'){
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
      }else if(action==='clear-single'){
        assets.single=null;
        redraw();
      }else if(action==='refresh-slots'){
        const fresh=nextAvailableDaysText(getState?.());
        draft.slotsText=fresh;
        const area=studio.querySelector('[data-ig-input="slotsText"]');
        if(area)area.value=fresh;
        redraw();
        notify('Horários livres atualizados pela Agenda.');
      }else if(action==='copy-caption'){
        const text=captionEl?.value||captionFor(draft);
        await navigator.clipboard.writeText(text);
        notify('Legenda copiada!');
      }else if(action==='download'){
        if(draft.mode==='before_after'&&!draft.authorized){remindConsent();return;}
        const blob=await exportBlob();
        const url=URL.createObjectURL(blob);
        const a=document.createElement('a');
        a.href=url;a.download=fileName();a.click();
        setTimeout(()=>URL.revokeObjectURL(url),10000);
        notify('Arte baixada em alta resolução (PNG).');
      }else if(action==='share'){
        if(draft.mode==='before_after'&&!draft.authorized){remindConsent();return;}
        const blob=await exportBlob();
        const file=new File([blob],fileName(),{type:'image/png'});
        if(navigator.canShare?.({files:[file]})&&navigator.share){
          await navigator.share({files:[file],title:'Arte · Ana Maria Jacob',text:captionEl?.value||''});
          notify('Pronto! Escolha Edits, Instagram, AirDrop ou Salvar imagem.');
        }else{
          const url=URL.createObjectURL(blob);
          const a=document.createElement('a');
          a.href=url;a.download=fileName();a.click();
          setTimeout(()=>URL.revokeObjectURL(url),10000);
          notify('Imagem baixada em PNG. No iPhone ou Android, este botão envia direto para o Edits e o Instagram.');
        }
      }
    }catch(error){
      if(error?.name!=='AbortError')notify(error.message||'Não foi possível concluir a ação.',true);
    }
  };

  const onInput=event=>{
    const el=event.target;
    if(el===captionEl){captionTouched=true;return;}
    if(el.dataset.igInput){
      draft[el.dataset.igInput]=el.value;
      redraw();
    }else if(el.dataset.igFrame){
      const [slot,prop]=el.dataset.igFrame.split('.');
      draft[slot][prop]=Number(el.value);
      redraw();
    }
  };

  const onChange=async event=>{
    const el=event.target;
    if(el.matches('[data-ig-select]')){
      const key=el.dataset.igSelect;
      draft[key]=key==='logoOpacity'?Number(el.value):el.value;
      redraw();
      return;
    }
    if(el.matches('[data-ig-check]')){
      draft[el.dataset.igCheck]=el.checked;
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
        draft.title=proc.name;
        draft.procCategory=(proc.category||'ESTÉTICA AVANÇADA').toUpperCase();
        draft.bullet2=`Duração média em consultório: ${proc.duration||45} minutos.`;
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
        assets[el.dataset.igUpload]=img;
        redraw();
        notify('Fotografia encaixada na prévia.');
      }catch(error){notify(error.message,true);}
      el.value='';
    }
  };

  canvas.addEventListener('pointerdown',onPointerDown);
  window.addEventListener('pointermove',onPointerMove);
  window.addEventListener('pointerup',onPointerUp);
  studio.addEventListener('click',onClick);
  studio.addEventListener('input',onInput);
  studio.addEventListener('change',onChange);
  redraw();

  return{
    dispose(){
      disposed=true;
      canvas.removeEventListener('pointerdown',onPointerDown);
      window.removeEventListener('pointermove',onPointerMove);
      window.removeEventListener('pointerup',onPointerUp);
      studio.removeEventListener('click',onClick);
      studio.removeEventListener('input',onInput);
      studio.removeEventListener('change',onChange);
      for(const url of tempUrls)URL.revokeObjectURL(url);
      tempUrls.clear();
    },
  };
}
