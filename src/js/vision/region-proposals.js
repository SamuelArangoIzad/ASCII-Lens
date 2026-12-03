// Region classification is not an object detector: boxes are approximate proposals.
const allowed=/^(?:water bottle|water jug|vacuum flask|thermos|bottle|coffee mug|cup|baseball cap|cap|bonnet|cowboy hat|sombrero|hat|sweatshirt|jersey|cardigan|trench coat|lab coat|suit|jean|running shoe|sandal|backpack|purse|wallet|sunglasses|sunglass|umbrella|cellular telephone|remote control|computer keyboard|mouse|laptop|notebook|digital watch|analog clock|scissors|hammer)$/i;
export function proposals(detections,w,h,step){
  const people=detections.filter(d=>d.class==='person').sort((a,b)=>b.score-a.score);
  const regions=[];
  for(const {bbox:[x,y,bw,bh]} of people.slice(0,2)){
    regions.push([x+bw*.15,y,bw*.7,bh*.24],[x+bw*.1,y+bh*.23,bw*.8,bh*.42]);
  }
  // Overlapping tiles cover objects missed by the primary detector.
  for(let y=0;y<2;y++)for(let x=0;x<3;x++)regions.push([x*w*.25,y*h*.35,w*.5,h*.65]);
  return [regions[step%regions.length],regions[(step+1)%regions.length]];
}
export function regionalDetection(detail,bbox){
  if(!detail||detail.detailScore<.82||!allowed.test(detail.detail.trim()))return null;
  return {class:detail.detail.trim().toLowerCase(),score:detail.detailScore,bbox,approximate:true};
}
export function overlapsExisting(a,b){
  const [x,y,w,h]=a.bbox,[u,v,p,q]=b.bbox;
  const area=Math.max(0,Math.min(x+w,u+p)-Math.max(x,u))*Math.max(0,Math.min(y+h,v+q)-Math.max(y,v));
  return area/Math.max(1,Math.min(w*h,p*q))>.65;
}
