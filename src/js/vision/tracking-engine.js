function overlap(a,b){
  const w=Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]));
  const h=Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
  return w*h/Math.max(1,a[2]*a[3]+b[2]*b[3]-w*h);
}
let sequence=0;
export class Tracker {
  tracks=[];
  reset(){this.tracks=[];}
  update(detections,now){
    const old=this.tracks.filter(t=>now-t.seen<1500), used=new Set();
    this.tracks=detections.map(d=>{
      let best=null, score=.2;
      for(const t of old){if(used.has(t)||t.class!==d.class)continue;const s=overlap(t.target,d.bbox);if(s>score){best=t;score=s;}}
      if(best){used.add(best);return {...best,target:d.bbox.slice(),score:d.score,seen:now};}
      return {...d,id:++sequence,bbox:d.bbox.slice(),target:d.bbox.slice(),born:now,seen:now};
    });
    return this.tracks;
  }
  frame(now){return this.tracks.filter(t=>now-t.seen<1500).map(t=>{t.bbox=t.bbox.map((v,i)=>v+(t.target[i]-v)*.32);return t;});}
}
