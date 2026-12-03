const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
export function placeLabel(l,t,b,width,height,w,h,used){
  const candidates=[t-height-3,b+3,t+3,b-height-3].map(y=>({x:clamp(l,0,Math.max(0,w-width)),y:clamp(y,0,Math.max(0,h-height)),w:width,h:height}));
  return candidates.reduce((best,c)=>used.reduce((s,a)=>s+overlap(a,c),0)<used.reduce((s,a)=>s+overlap(a,best),0)?c:best);
}
// HUD coordinates use the actual visible area of the object-fit: cover canvas.
export function visibleArea(w,h,cw,ch){
  if(!Number.isFinite(cw)||!Number.isFinite(ch)||cw<=0||ch<=0)return {x:0,y:0,w,h};
  const scale=Math.max(cw/w,ch/h),vw=Math.min(w,cw/scale),vh=Math.min(h,ch/scale);
  return {x:(w-vw)/2,y:(h-vh)/2,w:vw,h:vh};
}
export function hudLines(d,now,compact=false){
  const pct=v=>Number.isFinite(v)&&v>=0&&v<=1?`${(v*100).toFixed(1)}%`:'--';
  const name=String(d.class||'object').toUpperCase().slice(0,60);
  const model=d.class==='face'?'BLAZEFACE':d.approximate?'REGIONAL / CLS':'COCO-SSD';
  const title=`#${String(d.id??'?').padStart(3,'0')} ${d.approximate?'~ ':''}${name}`;
  const lines=compact?[`${title} ${pct(d.score)}`]:[title,`${model} · ${pct(d.score)}${d.stale?' · STALE':''}`];
  if(!compact&&d.detail&&Number.isFinite(d.detailAt)&&now>=d.detailAt&&now-d.detailAt<2500)lines.push(`CLS: ${String(d.detail).toUpperCase().slice(0,60)} ${pct(d.detailScore)}`);
  return lines;
}
export function drawDetections(canvas,detections,crop,now=performance.now(),options={}){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(!ctx||!w||!h||!crop||!(crop.width>0&&crop.height>0)||options.mode==='off')return;
  const v=visibleArea(w,h,canvas.clientWidth,canvas.clientHeight), compact=options.mode==='compact'||canvas.clientWidth<420;
  const scale=canvas.clientWidth>0?canvas.clientWidth/v.w:1;
  const font=clamp((compact?11:12)/scale,10,44),pad=font*.38,used=[],limit=compact?6:12;
  ctx.save();
  try{
    ctx.lineWidth=Math.max(1.5,1.4/scale);ctx.font=`bold ${font}px monospace`;ctx.textBaseline='top';
    const ordered=[...detections].sort((a,b)=>Number(!!a.stale)-Number(!!b.stale)||Number(!!a.approximate)-Number(!!b.approximate)||(b.score||0)-(a.score||0));
    for(const d of ordered){
      if(!Array.isArray(d.bbox)||d.bbox.length!==4||!d.bbox.every(Number.isFinite))continue;
      const [x,y,bw,bh]=d.bbox;
      const l=clamp((x-crop.x)*w/crop.width,v.x,v.x+v.w),t=clamp((y-crop.y)*h/crop.height,v.y,v.y+v.h),r=clamp((x+bw-crop.x)*w/crop.width,v.x,v.x+v.w),b=clamp((y+bh-crop.y)*h/crop.height,v.y,v.y+v.h);
      if(r<=l||b<=t)continue;
      const color=d.class==='face'?'#ffd65a':d.approximate?'#e4bf79':'#7ce8df';
      ctx.strokeStyle=color;ctx.globalAlpha=d.stale?.18:.38;ctx.setLineDash(d.approximate||d.stale?[6,4]:[]);ctx.strokeRect(l,t,r-l,b-t);ctx.globalAlpha=d.stale?.45:1;
      const k=Math.min((r-l)/3,(b-t)/3,Math.max(8,14/scale));ctx.beginPath();
      for(const [px,py,dx,dy] of [[l,t,1,1],[r,t,-1,1],[l,b,1,-1],[r,b,-1,-1]]){ctx.moveTo(px+dx*k,py);ctx.lineTo(px,py);ctx.lineTo(px,py+dy*k);}ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
      if(used.length>=limit)continue;
      const lines=hudLines(d,now,compact),width=Math.min(v.w,Math.max(...lines.map(s=>ctx.measureText(s).width))+pad*2),height=lines.length*(font+3)+pad*2;
      if(height>v.h||width<=pad*2)continue;
      const local=placeLabel(l-v.x,t-v.y,b-v.y,width,height,v.w,v.h,used);
      if(used.some(a=>overlap(a,local)>0))continue;
      used.push(local);const p={...local,x:local.x+v.x,y:local.y+v.y};
      ctx.fillStyle='#081619';ctx.globalAlpha=.94;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.globalAlpha=1;ctx.fillStyle=color;ctx.fillRect(p.x,p.y,Math.max(2,1/scale),p.h);
      lines.forEach((s,i)=>{ctx.fillStyle=i?'#d1e5e0':color;ctx.fillText(s,p.x+pad,p.y+pad+i*(font+3),p.w-pad*2);});
    }
  }finally{ctx.restore();}
}
