// Keep user-enabled detectors available; reduce workload instead of disabling them.
export function modelPolicy(base,{enabled=true,mobileLevel=0,object=false,face=false,extended=false,regional=false}={}){
  const modes={object,face,extended:object&&extended,regional:object&&extended&&regional};
  const models=[...(modes.object?['coco_ssd']:[]),...(modes.face?['blazeface']:[]),...(modes.extended?['mobilenet']:[])];
  const result={...base,models};
  if(!enabled)return result;
  const level=Math.max(base.level,Math.min(2,Math.max(0,Math.floor(mobileLevel)||0)));
  const combined=object&&face;
  result.level=level;
  result.objectInterval=Math.max(base.objectInterval,[350,650,1000][level],combined?550:0);
  result.faceInterval=Math.max(base.faceInterval,[450,650,1000][level],combined?700:0);
  result.detailInterval=Math.max(base.detailInterval,[1800,2800,4000][level],combined?2800:0);
  result.detailBudget=Math.min(base.detailBudget,[4,2,1][level],combined?2:4);
  result.objectSize=Math.min(base.objectSize,[960,768,480][level]);
  result.faceSize=Math.min(base.faceSize,[640,480,384][level]);
  return result;
}
// Alternate the single available crop between object detail and regional proposals.
export function detailSlots(budget,regional,cycle){
  const n=Math.max(0,Math.floor(budget));
  if(!regional)return Math.min(2,n);
  if(n===1)return cycle%2===0?1:0;
  return Math.min(2,Math.floor(n/2));
}
