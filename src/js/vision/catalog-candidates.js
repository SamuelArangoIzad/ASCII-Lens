import {normalizeLabel} from './object-catalog.js';
import {selectCandidates} from './semantic-candidates.js';
const norm=normalizeLabel;
const usable=s=>typeof s==='string'&&s.trim().length>0&&s.length<=80&&!s.includes(',');
const tokens=s=>new Set(norm(s).split(' ').filter(x=>x.length>2));
export async function searchCategory(catalog,category,query){
 const q=norm(query); if(q.length<2)return [];
 const rows=await catalog.listCategory(category);
 return rows.map(r=>{const names=[r.name.en,r.name.es,...r.aliases.en,...r.aliases.es].map(norm);return {record:r,rank:names.includes(q)?3:names.some(n=>n.startsWith(q))?2:names.some(n=>n.includes(q))?1:0};}).filter(x=>x.rank&&usable(x.record.name.en)).sort((a,b)=>b.rank-a.rank||a.record.id.localeCompare(b.record.id)).slice(0,12).map(x=>x.record);
}
// Scores are ordinal relevance, never visual probabilities.
export function rankCandidates(entries,limit=4){
 const unique=new Map();
 for(const e of entries){
  if(!usable(e.label)||!Number.isFinite(e.rank))continue;
  const key=norm(e.label),previous=unique.get(key);
  if(!previous||e.rank>previous.rank)unique.set(key,e);
 }
 return [...unique.values()].sort((a,b)=>b.rank-a.rank||a.label.localeCompare(b.label,'en')).slice(0,Math.max(0,Math.min(4,limit)));
}
export async function suggestCatalog(catalog,detections,age){
 const base=selectCandidates(detections,age);if(!base.length)return base;
 const entries=base.map((label,i)=>({label,rank:100-i,source:'context'}));
 const {shards}=await catalog.categoryMetadata();
 const seeds=new Map();
 const add=(id,score)=>{if(typeof id==='string'&&/^[A-Z]+-[0-9]{6}$/.test(id))seeds.set(id,Math.max(score,seeds.get(id)??0));};
 for(const d of detections){
  if(!Number.isFinite(d.score)||d.score<.55||d.score>1)continue;
  if(d.identityModel==='coco_ssd'&&!d.approximate)add(d.catalogId,d.score);
  if(Number.isInteger(d.detailClassIndex)&&d.detailClassIndex>=0&&d.detailClassIndex<1000&&/^n[0-9]{8}$/.test(d.detailWNID??'')&&Number.isFinite(d.detailScore)&&d.detailScore>=.65&&d.detailScore<=1)add(d.detailCatalogId,d.detailScore);
 }
 const categories=new Set();
 for(const [id,confidence] of [...seeds].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,4)){
  const category=id.split('-')[0].toLowerCase();
  if(!shards.has(category)||(!categories.has(category)&&categories.size>=2))continue;
  categories.add(category);
  const view=await catalog.loadCategory(category),seed=view.get(id);if(!seed)continue;
  const words=tokens(seed.name.en),aliases=new Set((seed.aliases?.en??[]).map(norm));
  for(const r of view.list(category,seed.subcategory)){
   if(r.id===id||!usable(r.name.en))continue;
   const canonical=[...tokens(r.name.en)].filter(t=>words.has(t)).length;
   const aliasOverlap=(r.aliases?.en??[]).some(a=>norm(a)===norm(seed.name.en)||aliases.has(norm(a)))||aliases.has(norm(r.name.en));
   if(!canonical&&!aliasOverlap)continue;
   // Do not treat shared aliases as equivalence; they only rank hypotheses.
   entries.push({label:r.name.en,rank:10+Math.min(canonical,5)*3+(aliasOverlap?2:0)+confidence,source:'subcategory'});
  }
 }
 return rankCandidates(entries).map(e=>e.label);
}
