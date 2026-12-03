export function drawDetections(canvas, detections, crop, now=performance.now()) {
  const ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
  ctx.save(); ctx.lineWidth=Math.max(2,w/640); ctx.font=`bold ${Math.max(14,w/65)}px monospace`; ctx.textBaseline='top';
  for(const {bbox,class:label,score,id,born} of detections) {
    const [x,y,bw,bh]=bbox;
    const l=Math.max(0,(x-crop.x)*w/crop.width), t=Math.max(0,(y-crop.y)*h/crop.height);
    const r=Math.min(w,(x+bw-crop.x)*w/crop.width), b=Math.min(h,(y+bh-crop.y)*h/crop.height);
    if(r<=l||b<=t) continue;
    const color=label==='face'?'#ffd65a':'#7ce8df';
    ctx.strokeStyle=color;ctx.globalAlpha=.35;ctx.strokeRect(l,t,r-l,b-t);ctx.globalAlpha=1;
    const k=Math.min((r-l)/3,(b-t)/3,Math.max(12,w/45));
    ctx.beginPath();
    for(const [px,py,dx,dy] of [[l,t,1,1],[r,t,-1,1],[l,b,1,-1],[r,b,-1,-1]]){ctx.moveTo(px+dx*k,py);ctx.lineTo(px,py);ctx.lineTo(px,py+dy*k);}
    ctx.stroke();
    if(now-born<450){ctx.globalAlpha=.5*(1-(now-born)/450);ctx.strokeRect(l,t,r-l,b-t);ctx.globalAlpha=1;}
    const text=`TGT-${String(id).padStart(3,'0')} ${label.toUpperCase()} ${Math.round(score*100)}%`, height=Math.max(20,w/50), width=Math.min(w,ctx.measureText(text).width+12);
    const tx=Math.min(l,w-width), ty=Math.max(0,t-height);
    ctx.fillStyle='#081619';ctx.fillRect(tx,ty,width,height);ctx.fillStyle=color;ctx.fillText(text,tx+5,ty+3,width-10);
  }
  ctx.restore();
}
