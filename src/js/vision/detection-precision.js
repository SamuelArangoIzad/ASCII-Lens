export function iou(a,b){
  const [x,y,w,h]=a,[u,v,p,q]=b;
  const area=Math.max(0,Math.min(x+w,u+p)-Math.max(x,u))*Math.max(0,Math.min(y+h,v+q)-Math.max(y,v));
  return area/Math.max(1,w*h+p*q-area);
}
export function cleanDetections(items,w,h){
  const valid=[];
  for(const d of items){
    if(!Array.isArray(d.bbox)||d.bbox.length!==4||!d.bbox.every(Number.isFinite)||!Number.isFinite(d.score)||d.score<.55)continue;
    const [x,y,bw,bh]=d.bbox,l=Math.max(0,x),t=Math.max(0,y),r=Math.min(w,x+bw),b=Math.min(h,y+bh);
    if(r-l<8||b-t<8)continue;
    valid.push({...d,bbox:[l,t,r-l,b-t]});
  }
  const out=[];
  for(const d of valid.sort((a,b)=>b.score-a.score)){
    if(!out.some(p=>p.class===d.class&&iou(p.bbox,d.bbox)>.5))out.push(d);
  }
  return out;
}
export class DetailConfirmation {
  entries=[];
  reset(){this.entries=[];}
  observe(d,now){
    this.entries=this.entries.filter(e=>now-e.time<9000);
    const label=d.detail??d.class, kind=d.approximate?'region':d.class;
    const match=this.entries.find(e=>e.kind===kind&&iou(e.box,d.bbox)>.45);
    const count=match&&match.label===label?match.count+1:1;
    if(match)this.entries.splice(this.entries.indexOf(match),1);
    this.entries.push({kind,label,box:d.bbox.slice(),time:now,count});
    return count>=2;
  }
}
