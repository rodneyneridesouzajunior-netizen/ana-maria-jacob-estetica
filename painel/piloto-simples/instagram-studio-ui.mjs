// Estúdio Instagram · Ana Maria Jacob Estética Avançada.
// Ferramenta 100% local no navegador (Canvas): não altera o banco da clínica,
// nunca inclui nome de paciente nas artes e exige confirmação de autorização de imagem
// antes de exportar ou compartilhar composições de Antes e Depois (LGPD).
import {dateKey} from './domain.mjs';
import {attendingProfessionals,clinicConfig,getAvailableSlots,DEFAULT_PROFESSIONAL_ID} from './clinic-domain.mjs';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FORMATS={
  feed:{label:'Feed (4:5)',hint:'1080 × 1350 · Ideal para feed',w:1080,h:1350},
  story:{label:'Stories / Reels / Edits (9:16)',hint:'1080 × 1920 · Pronto para o app Edits',w:1080,h:1920},
  square:{label:'Quadrado (1:1)',hint:'1080 × 1080 · Clássico',w:1080,h:1080},
};
const THEMES={
  creme:{label:'Editorial Creme',bg:'#FAF7F2',bg2:'#F3ECE1',card:'#FFFDF9',ink:'#32251F',muted:'#6E5E55',accent:'#B9934C',accentSoft:'rgba(197,160,89,.18)',pillBg:'rgba(50,37,31,.82)',pillInk:'#FAF7F2',line:'#E4D7C5',invertLogo:false},
  noir:{label:'Noir Champanhe',bg:'#1C1614',bg2:'#281F1C',card:'#241C19',ink:'#F8F3EC',muted:'#CBBDB0',accent:'#D4B06A',accentSoft:'rgba(212,176,106,.2)',pillBg:'rgba(250,247,242,.92)',pillInk:'#231B18',line:'rgba(212,176,106,.34)',invertLogo:true},
  rose:{label:'Marfim Rosé',bg:'#FCF7F5',bg2:'#F5E8E6',card:'#FFFDFC',ink:'#332227',muted:'#755B63',accent:'#7A344B',accentSoft:'rgba(122,52,75,.14)',pillBg:'rgba(122,52,75,.86)',pillInk:'#FFFDFC',line:'#E8D5DA',invertLogo:false},
};
const MODES=[
  {id:'before_after',label:'Antes e Depois',hint:'2 fotos com moldura da clínica'},
  {id:'slots',label:'Horários livres',hint:'Puxado da Agenda, sem nomes'},
  {id:'procedure',label:'Vitrine de procedimento',hint:'Card educativo do Catálogo'},
  {id:'quote',label:'Bastidores / Depoimento',hint:'Frase ou foto com moldura'},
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
    const title=draft.title.trim()||'Harmonização e Estética Avançada';
    return `${title} — naturalidade, técnica e cuidado em cada detalhe.\n\nCada rosto é único e todo protocolo começa com uma avaliação personalizada em consultório.\n\n• Agende sua avaliação pelo link na bio ou WhatsApp.\n• Betim/MG · Clínica Ana Maria Jacob\n\n*Resultados individuais variam conforme avaliação clínica. Imagem publicada com autorização expressa da paciente.*\n\n${handle} #esteticaavancada #naturalidade #betim`;
  }
  if(draft.mode==='slots'){
    return `Agenda da semana aberta na Clínica Ana Maria Jacob ✨\n\nSeparamos os horários disponíveis para avaliação e procedimentos. Escolha o melhor momento para cuidar de você.\n\n• Reserve seu horário pelo link na bio ou envie uma mensagem no WhatsApp.\n• Betim/MG · ${handle}\n\n#agendadasemana #esteticaavancada #betim`;
  }
  if(draft.mode==='procedure'){
    const title=draft.title.trim()||'Cuidado Personalizado';
    return `${title} ✨\n\n${draft.bullet1?`• ${draft.bullet1}\n`:''}${draft.bullet2?`• ${draft.bullet2}\n`:''}${draft.bullet3?`• ${draft.bullet3}\n`:''}\nQuer saber se este cuidado é indicado para você? Agende sua avaliação personalizada pelo link na bio.\n\nBetim/MG · ${handle} #esteticaavancada #autocuidado`;
  }
  return `${draft.quoteText.trim()||'Cuidado técnico, ambiente acolhedor e resultados naturais.'}\n\nNa Clínica Ana Maria Jacob, cada atendimento é pensado com calma e precisão para valorizar a sua beleza natural.\n\n• Agende sua avaliação pelo link na bio.\n• Betim/MG · ${handle}`;
}

function wrapLines(ctx,text,maxWidth,maxLines=6){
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

function roundRectPath(ctx,x,y,w,h,r){
  const radius=Math.min(r,w/2,h/2);
  ctx.beginPath();
  ctx.moveTo(x+radius,y);
  ctx.arcTo(x+w,y,x+w,y+h,radius);
  ctx.arcTo(x+w,y+h,x,y+h,radius);
  ctx.arcTo(x,y+h,x,y,radius);
  ctx.arcTo(x,y,x+w,y,radius);
  ctx.closePath();
}

function drawCoverImage(ctx,img,x,y,w,h,{zoom=1,offsetX=0,offsetY=0,radius=20}={}){
  ctx.save();
  roundRectPath(ctx,x,y,w,h,radius);
  ctx.clip();
  ctx.fillStyle='#EDE6DC';
  ctx.fillRect(x,y,w,h);
  if(img&&img.naturalWidth&&img.naturalHeight){
    const baseScale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const scale=baseScale*Math.max(1,Math.min(2.4,zoom));
    const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
    const maxShiftX=Math.max(0,(dw-w)/2),maxShiftY=Math.max(0,(dh-h)/2);
    const dx=x+(w-dw)/2+(offsetX/100)*maxShiftX;
    const dy=y+(h-dh)/2+(offsetY/100)*maxShiftY;
    ctx.drawImage(img,dx,dy,dw,dh);
  }else{
    ctx.fillStyle='rgba(50,37,31,0.06)';
    ctx.fillRect(x,y,w,h);
    ctx.fillStyle='#8D7D72';
    ctx.font='500 28px Poppins, sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText('Selecione uma fotografia',x+w/2,y+h/2);
  }
  ctx.restore();
}

function drawBrandLogo(ctx,logoImg,cx,topY,targetW,invert=false){
  if(logoImg&&logoImg.naturalWidth&&logoImg.naturalHeight){
    const h=targetW*(logoImg.naturalHeight/logoImg.naturalWidth);
    ctx.save();
    if(invert)ctx.filter='brightness(0) invert(1) opacity(0.92)';
    ctx.drawImage(logoImg,cx-targetW/2,topY,targetW,h);
    ctx.restore();
    return h;
  }
  ctx.save();
  ctx.fillStyle=invert?'#F8F3EC':'#32251F';
  ctx.textAlign='center';
  ctx.textBaseline='top';
  ctx.font='500 42px Cormorant, Georgia, serif';
  ctx.fillText('ANA MARIA JACOB',cx,topY);
  ctx.restore();
  return 50;
}

function paintCanvas(canvas,draft,assets){
  const fmt=FORMATS[draft.format]||FORMATS.feed;
  const theme=THEMES[draft.theme]||THEMES.creme;
  canvas.width=fmt.w;
  canvas.height=fmt.h;
  const ctx=canvas.getContext('2d');
  const W=fmt.w,H=fmt.h,pad=Math.round(W*0.065);

  // Fundo editorial suave com gradiente quente
  const grad=ctx.createLinearGradient(0,0,W,H);
  grad.addColorStop(0,theme.bg);
  grad.addColorStop(1,theme.bg2);
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,W,H);

  // Moldura fina dourada interna
  const inset=Math.round(W*0.03);
  ctx.strokeStyle=theme.line;
  ctx.lineWidth=2;
  roundRectPath(ctx,inset,inset,W-inset*2,H-inset*2,28);
  ctx.stroke();

  // Filete superior dourado
  ctx.fillStyle=theme.accent;
  ctx.fillRect(W/2-70,inset,140,4);

  // Cabeçalho com logo da clínica
  const logoTop=inset+Math.round(H*0.025);
  const logoW=draft.format==='story'?330:290;
  const logoH=drawBrandLogo(ctx,assets.logo,W/2,logoTop,logoW,theme.invertLogo);
  let cursorY=logoTop+logoH+Math.round(H*0.014);

  if(draft.mode==='before_after'){
    // Título + subtítulo
    if(draft.title.trim()){
      ctx.fillStyle=theme.ink;
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font=`500 ${draft.format==='story'?58:52}px Cormorant, Georgia, serif`;
      const lines=wrapLines(ctx,draft.title.trim(),W-pad*2,2);
      for(const l of lines){ctx.fillText(l,W/2,cursorY);cursorY+=draft.format==='story'?64:56;}
    }
    if(draft.subtitle.trim()){
      ctx.fillStyle=theme.muted;
      ctx.textAlign='center';
      ctx.textBaseline='top';
      ctx.font='400 24px Poppins, sans-serif';
      ctx.fillText(draft.subtitle.trim().slice(0,70),W/2,cursorY+4);
      cursorY+=42;
    }
    cursorY+=14;

    const footerReserve=draft.showDisclaimer?136:92;
    const areaH=Math.max(360,H-cursorY-inset-footerReserve);
    const areaW=W-pad*2;
    const gap=22;
    const stacked=draft.layout==='stacked';

    const boxes=stacked
      ?[{x:pad,y:cursorY,w:areaW,h:(areaH-gap)/2,img:assets.before,tag:draft.beforeLabel||'ANTES',frame:draft.before},{x:pad,y:cursorY+(areaH-gap)/2+gap,w:areaW,h:(areaH-gap)/2,img:assets.after,tag:draft.afterLabel||'DEPOIS',frame:draft.after}]
      :[{x:pad,y:cursorY,w:(areaW-gap)/2,h:areaH,img:assets.before,tag:draft.beforeLabel||'ANTES',frame:draft.before},{x:pad+(areaW-gap)/2+gap,y:cursorY,w:(areaW-gap)/2,h:areaH,img:assets.after,tag:draft.afterLabel||'DEPOIS',frame:draft.after}];

    for(const box of boxes){
      drawCoverImage(ctx,box.img,box.x,box.y,box.w,box.h,{...box.frame,radius:22});
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=2;
      roundRectPath(ctx,box.x,box.y,box.w,box.h,22);
      ctx.stroke();

      // Selo editorial discreto
      if(box.tag){
        ctx.save();
        ctx.font='600 19px Poppins, sans-serif';
        const label=box.tag.toUpperCase();
        const tw=ctx.measureText(label).width;
        const pw=tw+36,ph=42,px=box.x+18,py=box.y+box.h-ph-18;
        ctx.fillStyle=theme.pillBg;
        roundRectPath(ctx,px,py,pw,ph,999);
        ctx.fill();
        ctx.fillStyle=theme.pillInk;
        ctx.textAlign='center';
        ctx.textBaseline='middle';
        ctx.fillText(label,px+pw/2,py+ph/2+1);
        ctx.restore();
      }
    }
  }else if(draft.mode==='slots'){
    cursorY+=Math.round(H*0.025);
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.fillStyle=theme.accent;
    ctx.font='600 20px Poppins, sans-serif';
    ctx.fillText('AGENDA DA SEMANA',W/2,cursorY);
    cursorY+=42;

    ctx.fillStyle=theme.ink;
    ctx.font=`500 ${draft.format==='story'?74:64}px Cormorant, Georgia, serif`;
    const titleLines=wrapLines(ctx,draft.slotsTitle||'Horários disponíveis',W-pad*2,2);
    for(const l of titleLines){ctx.fillText(l,W/2,cursorY);cursorY+=draft.format==='story'?80:70;}

    ctx.fillStyle=theme.muted;
    ctx.font='400 24px Poppins, sans-serif';
    ctx.fillText(draft.slotsSubtitle||'Reserve seu momento de cuidado em Betim/MG',W/2,cursorY+8);
    cursorY+=72;

    const lines=String(draft.slotsText||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(0,6);
    const cardW=W-pad*2;
    const rowH=draft.format==='story'?124:98;
    const rowGap=20;
    for(const row of lines){
      const [dayPart,...rest]=row.split('·');
      const timesPart=rest.join('·').trim();
      ctx.fillStyle=theme.card;
      roundRectPath(ctx,pad,cursorY,cardW,rowH,22);
      ctx.fill();
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=2;
      ctx.stroke();

      ctx.fillStyle=theme.accent;
      ctx.fillRect(pad,cursorY+22,6,rowH-44);

      ctx.textAlign='left';
      ctx.textBaseline='middle';
      ctx.fillStyle=theme.ink;
      ctx.font='600 28px Poppins, sans-serif';
      ctx.fillText((dayPart||row).trim().slice(0,26),pad+34,cursorY+rowH*(timesPart?0.35:0.5));
      if(timesPart){
        ctx.fillStyle=theme.muted;
        ctx.font='500 26px Poppins, sans-serif';
        ctx.fillText(timesPart.slice(0,48),pad+34,cursorY+rowH*0.7);
      }
      cursorY+=rowH+rowGap;
    }

    // Selo CTA
    const ctaY=Math.min(H-inset-168,cursorY+26);
    ctx.fillStyle=theme.accentSoft;
    roundRectPath(ctx,pad+40,ctaY,W-(pad+40)*2,76,999);
    ctx.fill();
    ctx.fillStyle=theme.ink;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='600 24px Poppins, sans-serif';
    ctx.fillText('Agende pelo WhatsApp ou link na bio',W/2,ctaY+38);
  }else if(draft.mode==='procedure'){
    cursorY+=Math.round(H*0.02);
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.fillStyle=theme.accent;
    ctx.font='600 19px Poppins, sans-serif';
    ctx.fillText((draft.procCategory||'ESTÉTICA AVANÇADA').toUpperCase(),W/2,cursorY);
    cursorY+=38;

    ctx.fillStyle=theme.ink;
    ctx.font=`500 ${draft.format==='story'?72:62}px Cormorant, Georgia, serif`;
    const headLines=wrapLines(ctx,draft.title||'Procedimento Personalizado',W-pad*2,2);
    for(const l of headLines){ctx.fillText(l,W/2,cursorY);cursorY+=draft.format==='story'?76:66;}
    cursorY+=22;

    if(assets.single){
      const imgH=draft.format==='story'?460:320;
      drawCoverImage(ctx,assets.single,pad,cursorY,W-pad*2,imgH,{zoom:1,radius:24});
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=2;
      roundRectPath(ctx,pad,cursorY,W-pad*2,imgH,24);
      ctx.stroke();
      cursorY+=imgH+34;
    }

    const bullets=[draft.bullet1,draft.bullet2,draft.bullet3].map(s=>String(s||'').trim()).filter(Boolean);
    const boxW=W-pad*2;
    const itemH=assets.single?116:156;
    for(const [idx,text] of bullets.entries()){
      ctx.fillStyle=theme.card;
      roundRectPath(ctx,pad,cursorY,boxW,itemH,22);
      ctx.fill();
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=2;
      ctx.stroke();

      ctx.fillStyle=theme.accent;
      ctx.font='600 32px Cormorant, Georgia, serif';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillText(`0${idx+1}`,pad+44,cursorY+itemH/2);

      ctx.fillStyle=theme.ink;
      ctx.textAlign='left';
      ctx.textBaseline='top';
      ctx.font='400 25px Poppins, sans-serif';
      const wrapped=wrapLines(ctx,text,boxW-116,3);
      const startTextY=cursorY+(itemH-wrapped.length*34)/2;
      wrapped.forEach((line,i)=>ctx.fillText(line,pad+90,startTextY+i*34));
      cursorY+=itemH+20;
    }
  }else{
    // Bastidores / Depoimento
    cursorY+=Math.round(H*0.02);
    if(assets.single){
      const imgH=Math.round(H*(draft.format==='story'?0.44:0.42));
      drawCoverImage(ctx,assets.single,pad,cursorY,W-pad*2,imgH,{zoom:draft.singleZoom||1,radius:26});
      ctx.strokeStyle=theme.line;
      ctx.lineWidth=2;
      roundRectPath(ctx,pad,cursorY,W-pad*2,imgH,26);
      ctx.stroke();
      cursorY+=imgH+38;
    }else{
      cursorY+=Math.round(H*0.07);
    }

    ctx.fillStyle=theme.accent;
    ctx.textAlign='center';
    ctx.textBaseline='top';
    ctx.font='400 120px Cormorant, Georgia, serif';
    ctx.fillText('“',W/2,cursorY-24);
    cursorY+=64;

    ctx.fillStyle=theme.ink;
    ctx.font=`500 ${assets.single?46:58}px Cormorant, Georgia, serif`;
    const qLines=wrapLines(ctx,draft.quoteText||'Beleza natural se constrói com técnica, calma e olhar individual.',W-pad*2-40,5);
    const step=assets.single?58:72;
    for(const l of qLines){ctx.fillText(l,W/2,cursorY);cursorY+=step;}

    if(draft.quoteAuthor.trim()){
      cursorY+=24;
      ctx.fillStyle=theme.accent;
      ctx.fillRect(W/2-40,cursorY,80,2);
      cursorY+=22;
      ctx.fillStyle=theme.muted;
      ctx.font='500 22px Poppins, sans-serif';
      ctx.fillText(draft.quoteAuthor.trim().toUpperCase(),W/2,cursorY);
    }
  }

  // Rodapé institucional e aviso ético
  const footerY=H-inset-44;
  ctx.textAlign='center';
  ctx.textBaseline='bottom';
  if(draft.showDisclaimer&&draft.mode==='before_after'){
    ctx.fillStyle=theme.muted;
    ctx.font='400 18px Poppins, sans-serif';
    ctx.fillText('Resultados variam conforme avaliação individual · Publicação autorizada',W/2,footerY-34);
  }
  ctx.fillStyle=theme.accent;
  ctx.font='600 21px Poppins, sans-serif';
  ctx.fillText('ANA MARIA JACOB  ·  @anamariajacob  ·  Betim/MG',W/2,footerY);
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

export function renderInstagramStudio(state,{patientId=''}={}){
  const patients=sortedPatients(state);
  const procedures=sortedProcedures(state);
  const validPatient=patients.some(p=>p.id===patientId)?patientId:'';
  return `<section class="ig-studio" data-ig-studio data-initial-patient="${esc(validPatient)}">
    <div class="page-heading">
      <div>
        <p class="eyebrow">CONTEÚDO &amp; MARCA</p>
        <h1>Estúdio Instagram</h1>
        <p class="subtitle">Crie artes de Antes e Depois, horários livres e cards educativos no visual da clínica — prontos para o Instagram e para o app Edits.</p>
      </div>
      <div class="ig-head-badges">
        <span class="badge gold">1080 px · Alta resolução</span>
        <span class="badge">LGPD · Sem nomes na arte</span>
      </div>
    </div>

    <nav class="ig-mode-tabs" role="tablist" aria-label="Tipo de arte para Instagram">
      ${MODES.map((m,i)=>`<button type="button" role="tab" class="ig-mode-tab ${i===0?'active':''}" data-ig-mode="${m.id}" aria-selected="${i===0}"><strong>${esc(m.label)}</strong><small>${esc(m.hint)}</small></button>`).join('')}
    </nav>

    <div class="ig-workspace">
      <div class="card ig-controls">
        <div class="ig-control-group">
          <h2>Formato e estilo</h2>
          <div class="ig-pill-row" role="group" aria-label="Formato da imagem">
            ${Object.entries(FORMATS).map(([id,f])=>`<button type="button" class="ig-pill ${id==='feed'?'active':''}" data-ig-format="${id}" aria-pressed="${id==='feed'}">${esc(f.label)}</button>`).join('')}
          </div>
          <p class="small-label" data-ig-format-hint>${esc(FORMATS.feed.hint)}</p>
          <div class="ig-theme-row" role="group" aria-label="Paleta visual">
            ${Object.entries(THEMES).map(([id,t])=>`<button type="button" class="ig-theme-chip ${id==='creme'?'active':''}" data-ig-theme="${id}" aria-pressed="${id==='creme'}"><span class="ig-swatch" style="background:${t.bg};border-color:${t.accent}"></span>${esc(t.label)}</button>`).join('')}
          </div>
        </div>

        <div class="ig-panel" data-ig-panel="before_after">
          <h2>Fotografias (Antes e Depois)</h2>
          <div class="ig-field">
            <label for="ig-patient">Puxar fotos de um prontuário (opcional)</label>
            <select id="ig-patient" data-ig-patient>
              <option value="">Escolher fotos do aparelho ou selecione a paciente…</option>
              ${patients.map(p=>`<option value="${esc(p.id)}" ${p.id===validPatient?'selected':''}>${esc(p.name)}</option>`).join('')}
            </select>
            <p class="small-label">O nome da paciente nunca aparece na arte exportada.</p>
          </div>
          <div class="ig-photo-selectors" data-ig-chart-photos hidden></div>

          <div class="ig-upload-grid">
            <div class="ig-upload-box">
              <strong>Foto 1 · Antes</strong>
              <label class="secondary ig-file-btn">Escolher do aparelho<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="before"></label>
              <div class="ig-sliders">
                <label><span>Zoom</span><input type="range" min="1" max="2.2" step="0.05" value="1" data-ig-frame="before.zoom"></label>
                <label><span>Horizontal</span><input type="range" min="-100" max="100" step="2" value="0" data-ig-frame="before.offsetX"></label>
                <label><span>Vertical</span><input type="range" min="-100" max="100" step="2" value="0" data-ig-frame="before.offsetY"></label>
              </div>
            </div>
            <div class="ig-upload-box">
              <strong>Foto 2 · Depois</strong>
              <label class="secondary ig-file-btn">Escolher do aparelho<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="after"></label>
              <div class="ig-sliders">
                <label><span>Zoom</span><input type="range" min="1" max="2.2" step="0.05" value="1" data-ig-frame="after.zoom"></label>
                <label><span>Horizontal</span><input type="range" min="-100" max="100" step="2" value="0" data-ig-frame="after.offsetX"></label>
                <label><span>Vertical</span><input type="range" min="-100" max="100" step="2" value="0" data-ig-frame="after.offsetY"></label>
              </div>
            </div>
          </div>

          <div class="ig-inline-actions">
            <button type="button" class="subtle" data-ig-action="swap">⇄ Inverter Antes / Depois</button>
            <button type="button" class="subtle" data-ig-action="toggle-layout" data-ig-layout-btn>Disposição: Lado a lado</button>
          </div>

          <div class="ig-field-grid">
            <label class="ig-field"><span>Título da arte</span><input type="text" maxlength="60" data-ig-input="title" value="Harmonização Facial" list="ig-proc-list" placeholder="Ex.: Preenchimento Labial"></label>
            <label class="ig-field"><span>Subtítulo discreto</span><input type="text" maxlength="70" data-ig-input="subtitle" value="Naturalidade e equilíbrio · Betim/MG"></label>
          </div>
          <datalist id="ig-proc-list">${procedures.map(p=>`<option value="${esc(p.name)}"></option>`).join('')}</datalist>

          <label class="ig-check"><input type="checkbox" data-ig-check="showDisclaimer" checked> <span>Incluir aviso ético discreto no rodapé</span></label>
          <label class="ig-check ig-consent-check"><input type="checkbox" data-ig-check="authorized"> <span><strong>Confirmação obrigatória (LGPD):</strong> a paciente assinou autorização de uso de imagem para esta divulgação.</span></label>
        </div>

        <div class="ig-panel" data-ig-panel="slots" hidden>
          <h2>Horários disponíveis da semana</h2>
          <p class="small-label">Calculados automaticamente pela sua Agenda e expediente, sem exibir o nome de nenhuma paciente. Você pode editar livremente antes de baixar.</p>
          <div class="ig-field-grid">
            <label class="ig-field"><span>Título</span><input type="text" maxlength="48" data-ig-input="slotsTitle" value="Horários disponíveis"></label>
            <label class="ig-field"><span>Subtítulo</span><input type="text" maxlength="70" data-ig-input="slotsSubtitle" value="Reserve seu momento de cuidado em Betim/MG"></label>
          </div>
          <label class="ig-field"><span>Dias e horários (um dia por linha)</span><textarea rows="5" maxlength="500" data-ig-input="slotsText">${esc(nextAvailableDaysText(state))}</textarea></label>
          <button type="button" class="subtle" data-ig-action="refresh-slots">↻ Recarregar horários livres da Agenda</button>
        </div>

        <div class="ig-panel" data-ig-panel="procedure" hidden>
          <h2>Card educativo de procedimento</h2>
          <label class="ig-field"><span>Escolher do Catálogo</span><select data-ig-proc-select><option value="">Personalizado…</option>${procedures.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.duration?` (${p.duration} min)`:''}</option>`).join('')}</select></label>
          <div class="ig-field-grid">
            <label class="ig-field"><span>Categoria / selo</span><input type="text" maxlength="40" data-ig-input="procCategory" value="ESTÉTICA AVANÇADA"></label>
            <label class="ig-field"><span>Nome do procedimento</span><input type="text" maxlength="60" data-ig-input="title" value="${esc(procedures[0]?.name||'Bioestimulador de Colágeno')}"></label>
          </div>
          <label class="ig-field"><span>Destaque 1</span><input type="text" maxlength="110" data-ig-input="bullet1" value="Avaliação individualizada respeitando a anatomia e a naturalidade."></label>
          <label class="ig-field"><span>Destaque 2</span><input type="text" maxlength="110" data-ig-input="bullet2" value="Sessão confortável em consultório com produtos certificados."></label>
          <label class="ig-field"><span>Destaque 3</span><input type="text" maxlength="110" data-ig-input="bullet3" value="Orientações completas de pós-atendimento e acompanhamento."></label>
          <div class="ig-inline-actions">
            <label class="secondary ig-file-btn">Adicionar foto de fundo (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="single"></label>
            <button type="button" class="subtle" data-ig-action="clear-single">Remover foto</button>
          </div>
        </div>

        <div class="ig-panel" data-ig-panel="quote" hidden>
          <h2>Bastidores ou Depoimento</h2>
          <p class="small-label">Use frases autorizadas sem dados privados, ou adicione uma foto do consultório para emoldurar com a marca da clínica.</p>
          <label class="ig-field"><span>Frase ou depoimento</span><textarea rows="4" maxlength="240" data-ig-input="quoteText">Beleza natural se constrói com técnica, calma e olhar individual em cada detalhe.</textarea></label>
          <label class="ig-field"><span>Assinatura discreta (opcional)</span><input type="text" maxlength="50" data-ig-input="quoteAuthor" value="Clínica Ana Maria Jacob"></label>
          <div class="ig-inline-actions">
            <label class="secondary ig-file-btn">Adicionar foto de bastidores (opcional)<input type="file" accept="image/jpeg,image/png,image/webp" data-ig-upload="single"></label>
            <button type="button" class="subtle" data-ig-action="clear-single">Remover foto</button>
          </div>
        </div>
      </div>

      <div class="ig-preview-col">
        <section class="card ig-preview-card">
          <div class="ig-preview-head">
            <div>
              <strong>Prévia em tempo real</strong>
              <small data-ig-dimensions>1080 × 1350 px · PNG</small>
            </div>
            <span class="ig-live-pill">Identidade AMJ</span>
          </div>
          <div class="ig-canvas-stage">
            <canvas data-ig-canvas aria-label="Prévia da arte para Instagram"></canvas>
          </div>
          <p class="ig-guard-note" data-ig-guard hidden>Marque a confirmação de autorização de imagem acima para liberar o download e o compartilhamento.</p>
          <div class="ig-export-actions">
            <button type="button" class="primary" data-ig-action="share">Compartilhar no celular (Edits / Instagram)</button>
            <button type="button" class="secondary" data-ig-action="download">Baixar PNG em alta resolução</button>
          </div>
          <p class="small-label ig-edits-tip"><strong>Dica para o app Edits:</strong> escolha o formato <strong>Stories / Reels / Edits (9:16)</strong> e toque em <em>Compartilhar no celular</em> para enviar direto para o Edits ou para a galeria do iPhone/Android.</p>
        </section>

        <section class="card ig-caption-card">
          <div class="ig-preview-head">
            <strong>Sugestão de legenda</strong>
            <button type="button" class="secondary" data-ig-action="copy-caption">Copiar legenda</button>
          </div>
          <textarea rows="6" data-ig-caption aria-label="Legenda sugerida para Instagram"></textarea>
        </section>
      </div>
    </div>
  </section>`;
}

export function mountInstagramStudio(root,{getState,readPhoto,notify=()=>{}}={}){
  const studio=root?.querySelector?.('[data-ig-studio]');
  if(!studio)return{dispose(){}};
  const canvas=studio.querySelector('[data-ig-canvas]');
  const captionEl=studio.querySelector('[data-ig-caption]');
  const guardEl=studio.querySelector('[data-ig-guard]');
  const shareBtn=studio.querySelector('[data-ig-action="share"]');
  const downloadBtn=studio.querySelector('[data-ig-action="download"]');
  const chartPhotosEl=studio.querySelector('[data-ig-chart-photos]');

  const draft={
    mode:'before_after',
    format:'feed',
    theme:'creme',
    layout:'side',
    title:'Harmonização Facial',
    subtitle:'Naturalidade e equilíbrio · Betim/MG',
    beforeLabel:'ANTES',
    afterLabel:'DEPOIS',
    showDisclaimer:true,
    authorized:false,
    before:{zoom:1,offsetX:0,offsetY:0},
    after:{zoom:1,offsetX:0,offsetY:0},
    slotsTitle:'Horários disponíveis',
    slotsSubtitle:'Reserve seu momento de cuidado em Betim/MG',
    slotsText:studio.querySelector('[data-ig-input="slotsText"]')?.value||'',
    procCategory:'ESTÉTICA AVANÇADA',
    bullet1:studio.querySelector('[data-ig-input="bullet1"]')?.value||'',
    bullet2:studio.querySelector('[data-ig-input="bullet2"]')?.value||'',
    bullet3:studio.querySelector('[data-ig-input="bullet3"]')?.value||'',
    quoteText:studio.querySelector('[data-ig-input="quoteText"]')?.value||'',
    quoteAuthor:studio.querySelector('[data-ig-input="quoteAuthor"]')?.value||'',
    singleZoom:1,
  };
  const assets={logo:null,before:null,after:null,single:null};
  const tempUrls=new Set();
  let disposed=false,captionTouched=false;

  const syncButtons=()=>{
    const blocked=draft.mode==='before_after'&&!draft.authorized;
    if(guardEl)guardEl.hidden=!blocked;
    if(shareBtn)shareBtn.disabled=blocked;
    if(downloadBtn)downloadBtn.disabled=blocked;
  };
  const redraw=()=>{
    if(disposed)return;
    const fmt=FORMATS[draft.format]||FORMATS.feed;
    const dimEl=studio.querySelector('[data-ig-dimensions]');
    if(dimEl)dimEl.textContent=`${fmt.w} × ${fmt.h} px · PNG`;
    const hintEl=studio.querySelector('[data-ig-format-hint]');
    if(hintEl)hintEl.textContent=fmt.hint;
    paintCanvas(canvas,draft,assets);
    if(!captionTouched&&captionEl)captionEl.value=captionFor(draft);
    syncButtons();
  };

  // Carrega logo oficial da clínica para aplicar na arte
  const logoSrc=new URL('./assets/logo.png',import.meta.url).href;
  loadImage(logoSrc).then(img=>{if(!disposed){assets.logo=img;redraw();}}).catch(()=>{});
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
    chartPhotosEl.innerHTML=`<p class="small-label">Toque para definir qual foto entra em <strong>Antes</strong> ou <strong>Depois</strong>:</p><div class="ig-chart-grid">${items.map((item,idx)=>`<article class="ig-chart-thumb"><img data-ig-thumb="${idx}" alt="${esc(item.photo.label||'Foto clínica')}"><small>${esc(item.photo.label||'Foto')} · ${esc(item.date.split('-').reverse().join('/'))}</small><div class="ig-thumb-actions"><button type="button" class="subtle" data-ig-pick="before" data-ig-idx="${idx}">Usar Antes</button><button type="button" class="subtle" data-ig-pick="after" data-ig-idx="${idx}">Usar Depois</button></div></article>`).join('')}</div>`;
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

  async function exportBlob(){
    paintCanvas(canvas,draft,assets);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png',0.98));
    if(!blob)throw Error('Não foi possível gerar a imagem agora. Tente novamente.');
    return blob;
  }

  const fileName=()=>`ana-maria-jacob-${draft.mode.replace('_','-')}-${draft.format}.png`;

  const onClick=async event=>{
    const modeBtn=event.target.closest('[data-ig-mode]');
    if(modeBtn){
      draft.mode=modeBtn.dataset.igMode;
      draft.format=draft.mode==='slots'?'story':'feed';
      if(draft.mode==='before_after')draft.layout='side';
      const lBtn=studio.querySelector('[data-ig-layout-btn]');
      if(lBtn)lBtn.textContent='Disposição: '+(draft.layout==='stacked'?'Empilhado':'Lado a lado');
      studio.querySelectorAll('[data-ig-mode]').forEach(b=>{const on=b.dataset.igMode===draft.mode;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
      studio.querySelectorAll('[data-ig-panel]').forEach(p=>{p.hidden=p.dataset.igPanel!==draft.mode;});
      studio.querySelectorAll('[data-ig-format]').forEach(b=>{const on=b.dataset.igFormat===draft.format;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      captionTouched=false;
      redraw();
      return;
    }
    const fmtBtn=event.target.closest('[data-ig-format]');
    if(fmtBtn){
      draft.format=fmtBtn.dataset.igFormat;
      if(draft.format==='story'&&draft.mode==='before_after')draft.layout='stacked';
      else if(draft.format!=='story'&&draft.mode==='before_after')draft.layout='side';
      const lBtn=studio.querySelector('[data-ig-layout-btn]');
      if(lBtn)lBtn.textContent='Disposição: '+(draft.layout==='stacked'?'Empilhado':'Lado a lado');
      studio.querySelectorAll('[data-ig-format]').forEach(b=>{const on=b.dataset.igFormat===draft.format;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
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
        notify(pickBtn.dataset.igPick==='before'?'Foto definida como Antes.':'Foto definida como Depois.');
      }catch(error){notify(error.message,true);}
      return;
    }
    const actionBtn=event.target.closest('[data-ig-action]');
    if(!actionBtn)return;
    const action=actionBtn.dataset.igAction;
    try{
      if(action==='swap'){
        [assets.before,assets.after]=[assets.after,assets.before];
        [draft.before,draft.after]=[draft.after,draft.before];
        redraw();
      }else if(action==='toggle-layout'){
        draft.layout=draft.layout==='side'?'stacked':'side';
        actionBtn.textContent='Disposição: '+(draft.layout==='stacked'?'Empilhado':'Lado a lado');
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
        notify('Horários livres atualizados a partir da Agenda.');
      }else if(action==='copy-caption'){
        const text=captionEl?.value||captionFor(draft);
        await navigator.clipboard.writeText(text);
        notify('Legenda copiada! Basta colar no Instagram ou no Edits.');
      }else if(action==='download'){
        if(draft.mode==='before_after'&&!draft.authorized)throw Error('Confirme a autorização de imagem da paciente antes de baixar.');
        const blob=await exportBlob();
        const url=URL.createObjectURL(blob);
        const a=document.createElement('a');
        a.href=url;a.download=fileName();a.click();
        setTimeout(()=>URL.revokeObjectURL(url),8000);
        notify('Arte salva em alta resolução (PNG).');
      }else if(action==='share'){
        if(draft.mode==='before_after'&&!draft.authorized)throw Error('Confirme a autorização de imagem da paciente antes de compartilhar.');
        const blob=await exportBlob();
        const file=new File([blob],fileName(),{type:'image/png'});
        if(navigator.canShare?.({files:[file]})&&navigator.share){
          await navigator.share({files:[file],title:'Arte · Clínica Ana Maria Jacob',text:captionEl?.value||''});
          notify('Compartilhado! Escolha Edits, Instagram ou Salvar imagem.');
        }else{
          const url=URL.createObjectURL(blob);
          const a=document.createElement('a');
          a.href=url;a.download=fileName();a.click();
          setTimeout(()=>URL.revokeObjectURL(url),8000);
          notify('Neste navegador a imagem foi baixada em PNG. No celular, o botão abre o menu direto para Edits e Instagram.');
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
        notify('Fotografia carregada na prévia.');
      }catch(error){notify(error.message,true);}
      el.value='';
    }
  };

  studio.addEventListener('click',onClick);
  studio.addEventListener('input',onInput);
  studio.addEventListener('change',onChange);
  redraw();

  return{
    dispose(){
      disposed=true;
      studio.removeEventListener('click',onClick);
      studio.removeEventListener('input',onInput);
      studio.removeEventListener('change',onChange);
      for(const url of tempUrls)URL.revokeObjectURL(url);
      tempUrls.clear();
    },
  };
}
