function overlap(a,b){
  const w=Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]));
  const h=Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
  return w*h/Math.max(1,a[2]*a[3]+b[2]*b[3]-w*h);
}
const TTL=1500;
let sequence=0;
function predict(t,now){const dt=Math.min(500,Math.max(0,now-t.seen));return t.target.map((v,i)=>i<2?v+t.velocity[i]*dt:v);}
function affinity(t,d,now){
  if(t.class!==d.class||Boolean(t.approximate)!==Boolean(d.approximate))return -1;
  const a=predict(t,now),b=d.bbox;
  const dist=Math.hypot(a[0]+a[2]/2-b[0]-b[2]/2,a[1]+a[3]/2-b[1]-b[3]/2)/Math.max(1,Math.hypot(a[2],a[3]));
  const ratio=Math.min(a[2]*a[3],b[2]*b[3])/Math.max(1,a[2]*a[3],b[2]*b[3]);
  const iou=overlap(a,b);
  return ratio>=.4&&(iou>=.15||dist<=.45)? .65*iou+.25*Math.max(0,1-dist)+.1*ratio:-1;
}
export class Tracker {
  tracks=[];
  reset(){this.tracks=[];}
  update(detections,now){
    const old=this.tracks.filter(t=>now-t.seen<TTL), used=new Set(), assigned=new Map(), pairs=[];
    const valid=detections.filter(d=>d.bbox?.length===4&&d.bbox.every(Number.isFinite)&&d.bbox[2]>0&&d.bbox[3]>0);
    valid.forEach((d,i)=>old.forEach(t=>{const score=affinity(t,d,now);if(score>=0)pairs.push({i,t,score});}));
    pairs.sort((a,b)=>b.score-a.score);
    for(const {i,t} of pairs){if(!assigned.has(i)&&!used.has(t)){assigned.set(i,t);used.add(t);}}
    this.tracks=valid.map((d,i)=>{
      const t=assigned.get(i);
      if(!t)return {...d,id:++sequence,bbox:d.bbox.slice(),target:d.bbox.slice(),velocity:[0,0],born:now,seen:now,detailAt:d.detail?now:0,frameAt:now};
      const dt=Math.max(1,now-t.seen), velocity=t.velocity.map((v,j)=>.5*v+.5*(d.bbox[j]-t.target[j])/dt);
      const keep=now-(t.detailAt??0)<2500;
      return {...t,...d,bbox:t.bbox,target:d.bbox.slice(),velocity,score:.35*t.score+.65*d.score,detail:d.detail??(keep?t.detail:undefined),detailScore:d.detail?d.detailScore:keep?t.detailScore:undefined,detailAt:d.detail?now:t.detailAt,seen:now};
    });
    this.tracks.push(...old.filter(t=>!used.has(t)));
    return this.tracks;
  }
  frame(now){
    this.tracks=this.tracks.filter(t=>now-t.seen<TTL);
    return this.tracks.map(t=>{const dt=Math.max(0,Math.min(100,now-t.frameAt));const alpha=1-Math.exp(-dt/75);t.bbox=t.bbox.map((v,i)=>v+(t.target[i]-v)*alpha);t.frameAt=now;return {...t,stale:now-t.seen>650};});
  }
}
