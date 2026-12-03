const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
export function placeLabel(l,t,b,width,height,w,h,used){
  const candidates=[t-height-3,b+3,t+3,b-height-3].map(y=>({x:clamp(l,0,Math.max(0,w-width)),y:clamp(y,0,Math.max(0,h-height)),w:width,h:height}));
  return candidates.reduce((best,c)=>used.reduce((s,a)=>s+overlap(a,c),0)<used.reduce((s,a)=>s+overlap(a,best),0)?c:best);
}
export function drawDetections(canvas,detections,crop,now=performance.now()){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(!ctx||!w||!h||!(crop.width>0&&crop.height>0))return;
  const font=clamp(w/65,12,30),pad=font*.4,used=[];
  ctx.save();
  try{
    ctx.lineWidth=Math.max(1.5,w/640);ctx.font=`bold ${font}px monospace`;ctx.textBaseline='top';
    const ordered=[...detections].sort((a,b)=>Number(a.approximate||false)-Number(b.approximate||false)||(b.score||0)-(a.score||0));
    for(const d of ordered){
      if(!Array.isArray(d.bbox)||d.bbox.length!==4||!d.bbox.every(Number.isFinite))continue;
      const [x,y,bw,bh]=d.bbox;
      const l=clamp((x-crop.x)*w/crop.width,0,w),t=clamp((y-crop.y)*h/crop.height,0,h),r=clamp((x+bw-crop.x)*w/crop.width,0,w),b=clamp((y+bh-crop.y)*h/crop.height,0,h);
      if(r<=l||b<=t)continue;
      const label=String(d.class||'object'),color=label==='face'?'#ffd65a':d.approximate?'#c3b5ff':'#7ce8df';
      ctx.strokeStyle=color;ctx.globalAlpha=.35;ctx.setLineDash(d.approximate?[6,4]:[]);ctx.strokeRect(l,t,r-l,b-t);ctx.globalAlpha=1;
      const k=Math.min((r-l)/3,(b-t)/3,Math.max(10,w/45));ctx.beginPath();
      for(const [px,py,dx,dy] of [[l,t,1,1],[r,t,-1,1],[l,b,1,-1],[r,b,-1,-1]]){ctx.moveTo(px+dx*k,py);ctx.lineTo(px,py);ctx.lineTo(px,py+dy*k);}ctx.stroke();ctx.setLineDash([]);
      const pct=v=>Number.isFinite(v)?`${Math.round(clamp(v,0,1)*100)}%`:'--';
      const lines=[`TGT-${String(d.id??'?').padStart(3,'0')} ${d.approximate?'~ ':''}${label.toUpperCase()} ${pct(d.score)}`];
      if(d.detail&&now-d.detailAt<2500)lines.push(`CLS: ${String(d.detail).toUpperCase()} ${pct(d.detailScore)}`);
      const width=Math.min(w,Math.max(...lines.map(s=>ctx.measureText(s).width))+pad*2),height=Math.min(h,lines.length*(font+3)+pad*2);
      const p=placeLabel(l,t,b,width,height,w,h,used);used.push(p);
      ctx.fillStyle='#081619';ctx.globalAlpha=.92;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.globalAlpha=1;ctx.fillStyle=color;ctx.fillRect(p.x,p.y,2,p.h);
      lines.forEach((s,i)=>{if(p.y+pad+i*(font+3)+font<=p.y+p.h&&p.w>pad*2)ctx.fillText(s,p.x+pad,p.y+pad+i*(font+3),p.w-pad*2);});
    }
  }finally{ctx.restore();}
}
