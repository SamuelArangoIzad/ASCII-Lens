import {normalizeLabel} from './object-catalog.js';
// Profiles propose prompts; they never establish a visual detection.
const presets= {"clothing":[{"id":"CLOTHING-000001","label":"shirt"},{"id":"CLOTHING-000016","label":"jacket"},{"id":"CLOTHING-000010","label":"jeans"},{"id":"CLOTHING-000022","label":"sneakers"}],"accessories":[{"id":"ACCESSORIES-000001","label":"backpack"},{"id":"ACCESSORIES-000002","label":"handbag"},{"id":"ACCESSORIES-000037","label":"wallet"},{"id":"ACCESSORIES-000004","label":"cap"}],"containers":[{"id":"ACCESSORIES-000005","label":"thermos"},{"id":"HOUSEHOLD-000001","label":"bottle"},{"id":"HOUSEHOLD-000002","label":"cup"},{"id":"ACCESSORIES-000025","label":"travel mug"}],"electronics":[{"id":"ELECTRONICS-000001","label":"cell phone"},{"id":"ELECTRONICS-000002","label":"laptop"},{"id":"ELECTRONICS-000006","label":"headphones"},{"id":"ELECTRONICS-000027","label":"computer mouse"}],"animals":[{"id":"ANIMALS-000001","label":"dog"},{"id":"ANIMALS-000002","label":"cat"},{"id":"ANIMALS-000024","label":"rabbit"},{"id":"ANIMALS-000003","label":"horse"}],"food":[{"id":"FOOD-000002","label":"apple"},{"id":"FOOD-000001","label":"banana"},{"id":"FOOD-000075","label":"sandwich"},{"id":"FOOD-000072","label":"pizza"}],"tools":[{"id":"TOOLS-000001","label":"hammer"},{"id":"TOOLS-000002","label":"screwdriver"},{"id":"TOOLS-000003","label":"pliers"},{"id":"TOOLS-000004","label":"wrench"}],"vehicles":[{"id":"VEHICLES-000001","label":"car"},{"id":"VEHICLES-000004","label":"motorcycle"},{"id":"VEHICLES-000025","label":"bicycle"},{"id":"VEHICLES-000003","label":"truck"}],"household":[{"id":"HOUSEHOLD-000003","label":"chair"},{"id":"HOUSEHOLD-000004","label":"table"},{"id":"HOUSEHOLD-000035","label":"refrigerator"},{"id":"HOUSEHOLD-000036","label":"microwave"}],"plants":[{"id":"PLANTS-000009","label":"rose"},{"id":"PLANTS-000011","label":"orchid"},{"id":"PLANTS-000007","label":"palm tree"},{"id":"PLANTS-000012","label":"sunflower"}],"sports":[{"id":"SPORTS-000001","label":"soccer ball"},{"id":"SPORTS-000002","label":"basketball"},{"id":"SPORTS-000003","label":"tennis racket"},{"id":"SPORTS-000009","label":"dumbbell"}]};
export const profileNames=Object.freeze(Object.keys(presets));
export function profileDefaults(profile){return (presets[profile]??[]).map(r=>r.label);}
function allowed(profile,r){
 if(!r)return false;
 if(profile==='containers')return (r.category==='accessories'&&r.subcategory==='drinkware')||(r.category==='household'&&(r.subcategory==='containers'||r.id==='HOUSEHOLD-000002'||r.id==='HOUSEHOLD-000017'));
 if(profile==='accessories')return r.category==='accessories'&&r.subcategory!=='drinkware';
 if(profile==='sports')return r.category==='sports'&&r.subcategory==='equipment';
 return r.category===profile;
}
export async function specialize(catalog,profile,detections,age){
 if(!profileNames.includes(profile))throw Error('Unknown recognition profile');
 const candidates=new Map();
 const add=(label,rank)=>{if(typeof label!=='string'||!label.trim()||label.length>80||label.includes(','))return;const key=normalizeLabel(label);if(!key)return;if(!candidates.has(key)||candidates.get(key).rank<rank)candidates.set(key,{label,rank});};
 presets[profile].forEach((r,i)=>add(r.label,4-i));
 if(!Array.isArray(detections)||!Number.isFinite(age)||age<0||age>1500)return profileDefaults(profile);
 const seed=new Map();
 const offer=(id,rank)=>{if(typeof id==='string'&&/^[A-Z]+-[0-9]{6}$/.test(id))seed.set(id,Math.max(rank,seed.get(id)??0));};
 for(const d of detections){
  if(!Number.isFinite(d.score)||d.score<.55||d.score>1)continue;
  if(d.identityModel==='coco_ssd'&&!d.approximate)offer(d.catalogId,100+d.score);
  if(!d.detailConflict&&Number.isInteger(d.detailClassIndex)&&d.detailClassIndex>=0&&d.detailClassIndex<1000&&/^n[0-9]{8}$/.test(d.detailWNID??'')&&Number.isFinite(d.detailScore)&&d.detailScore>=.65&&d.detailScore<=1)offer(d.detailCatalogId,90+d.detailScore);
 }
 const permitted=profile==='containers'?['accessories','household']:[profile];
 const views=new Map();
 for(const [id,rank] of [...seed].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,20)){
  const category=id.split('-')[0].toLowerCase();if(!permitted.includes(category))continue;
  if(!views.has(category))views.set(category,await catalog.loadCategory(category));
  const r=views.get(category).get(id);if(!allowed(profile,r))continue;
  add(r.name.en,rank);
 }
 return [...candidates.values()].sort((a,b)=>b.rank-a.rank||a.label.localeCompare(b.label,'en')).slice(0,4).map(r=>r.label);
}
