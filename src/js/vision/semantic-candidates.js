// Context-based proposals, not confirmed detections.
const related=Object.freeze({bottle:['thermos','water bottle'],cup:['coffee mug','glass'],backpack:['handbag','duffel bag'],handbag:['wallet','shoulder bag'],person:['shirt','jacket','baseball cap'], 'cell phone':['smartphone'],laptop:['keyboard','computer mouse'],dog:['dog'],cat:['cat']});
const label=v=>typeof v==='string'?v.trim().toLowerCase():'';
export function selectCandidates(detections, ageMs){
 if(!Number.isFinite(ageMs)||ageMs<0||ageMs>1500||!Array.isArray(detections))return [];
 const candidates=new Map();
 const add=(name,rank)=>{name=label(name);if(!name||name.length>80||name.includes(','))return;candidates.set(name,Math.max(rank,candidates.get(name)??-Infinity));};
 for(const d of detections){
  if(!Number.isFinite(d.score)||d.score<0.55||d.score>1)continue;
  const name=label(d.class);
  if(!d.approximate&&d.identityModel==='coco_ssd'){
   add(name,3+d.score);
   for(const x of related[name]??[])add(x,1+d.score);
  }
  if(Number.isInteger(d.detailClassIndex)&&d.detailClassIndex>=0&&d.detailClassIndex<1000&&/^n[0-9]{8}$/.test(d.detailWNID??'')&&Number.isFinite(d.detailScore)&&d.detailScore>=0.65&&d.detailScore<=1)add(d.detail,2+d.detailScore);
 }
 return [...candidates].sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]);
}
