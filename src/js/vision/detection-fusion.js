// Conservative live fusion: scores from different models are never averaged.
import {iou} from './detection-precision.js';
const norm=s=>typeof s==='string'?s.trim().toLowerCase():'';
const catalogId=s=>typeof s==='string'&&/^[A-Z]+-[0-9]{6}$/.test(s)?s:null;
const scoreOk=(s,min)=>Number.isFinite(s)&&s>=min&&s<=1;
const detailKeys=['detail','detailScore','detailClassIndex','detailWNID','detailCatalogId','detailAt'];
const compatible=Object.freeze({
 bottle:['water bottle','water jug','vacuum flask','thermos','bottle'],
 cup:['coffee mug','cup'], backpack:['backpack'], handbag:['purse','handbag'],
 'cell phone':['cellular telephone','smartphone','cell phone'],
 laptop:['laptop','notebook'], keyboard:['computer keyboard','keyboard'],
 mouse:['mouse','computer mouse'], remote:['remote control'],
 clock:['analog clock','digital clock'], scissors:['scissors'],
 umbrella:['umbrella'], tie:['bow tie','tie'],
 dog:['dog'], cat:['cat']
});
export function compatibleDetail(d){
 if(!scoreOk(d.detailScore,.65)||!Number.isInteger(d.detailClassIndex)||d.detailClassIndex<0||d.detailClassIndex>=1000||!/^n[0-9]{8}$/.test(d.detailWNID??'')||!norm(d.detail))return false;
 if(d.detailClassIndex===264 && norm(d.class)!=='dog')return false;
 const primary=catalogId(d.catalogId),detail=catalogId(d.detailCatalogId);
 // Exact identifiers or explicitly reviewed refinements only. A shared category is not enough.
 return !!(primary&&primary===detail)||norm(d.class)===norm(d.detail)||(compatible[norm(d.class)]??[]).includes(norm(d.detail));
}
export function normalizeDetection(d,w,h){
 if(!d||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||!Array.isArray(d.bbox)||d.bbox.length!==4||!d.bbox.every(Number.isFinite))return null;
 const approximate=d.approximate===true;
 if(d.identityModel!==(approximate?'mobilenet':'coco_ssd')||!scoreOk(d.score,approximate?.82:.55)||!norm(d.class))return null;
 if(approximate&&(!Number.isInteger(d.detailClassIndex)||d.detailClassIndex<0||d.detailClassIndex>=1000||!/^n[0-9]{8}$/.test(d.detailWNID??'')||d.detailClassIndex===264||d.identityId!=='IMAGENET-'+String(d.detailClassIndex).padStart(4,'0')))return null;
 if(!approximate&&!/^COCO-[0-9]{3}$/.test(d.identityId??''))return null;
 const [x,y,bw,bh]=d.bbox,l=Math.max(0,x),t=Math.max(0,y),r=Math.min(w,x+bw),b=Math.min(h,y+bh);
 if(r-l<8||b-t<8)return null;
 const out={...d,bbox:[l,t,r-l,b-t],approximate,catalogId:catalogId(d.catalogId)};
 if(!approximate&&d.detail&&!compatibleDetail(out)){
  for(const key of detailKeys)delete out[key];
  out.detailConflict=true;
 }
 return out;
}
function same(a,b){return a.identityId===b.identityId||(a.catalogId!==null&&a.catalogId===b.catalogId)||(!a.approximate&&!b.approximate&&norm(a.class)===norm(b.class));}
export function fuseDetections(rows,w,h){
 const valid=rows.map(d=>normalizeDetection(d,w,h)).filter(Boolean);
 // Rank only within a model/provenance tier. Exact detections take precedence over crop guesses.
 valid.sort((a,b)=>Number(a.approximate)-Number(b.approximate)||b.score-a.score);
 const kept=[];
 for(const d of valid){
  if(kept.some(p=>{const overlap=iou(p.bbox,d.bbox);
    return (same(p,d)&&overlap>.5)||(d.approximate&&overlap>.75);
  }))continue;
  kept.push(d);
 }
 return kept;
}
