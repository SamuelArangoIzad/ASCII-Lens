// MobileNet identity lookup. No model weights or full catalog are loaded here.
export class ModelIdentity {
  constructor(url, fetcher=globalThis.fetch.bind(globalThis)) {
    this.url=url; this.fetcher=fetcher; this.rows=null; this.pending=null;
  }
  load(){
    if(this.rows)return Promise.resolve(this);
    if(this.pending)return this.pending;
    this.pending=Promise.resolve().then(async()=>{
      const response=await this.fetcher(this.url);
      if(!response.ok)throw Error('Identity HTTP '+response.status);
      const data=await response.json();
      if(data.model!=='mobilenet'||data.packageVersion!=='2.1.1'||data.count!==1000||!Array.isArray(data.classes)||data.classes.length!==1000)throw Error('Invalid identity index');
      const ids=new Set();
      const rows=data.classes.map((r,i)=>{
        if(r.classIndex!==i||!/^n[0-9]{8}$/.test(r.wnid)||ids.has(r.wnid)||typeof r.label!=='string'||!r.label.trim()||!(r.catalogId===null||/^[A-Z]+-[0-9]{6}$/.test(r.catalogId)))throw Error('Invalid identity entry');
        ids.add(r.wnid);return Object.freeze({...r});
      });
      this.rows=Object.freeze(rows);return this;
    }).finally(()=>{this.pending=null;});
    return this.pending;
  }
  get(index){return Number.isInteger(index)?this.rows?.[index]??null:null;}
}
export function topClass(values){
  if(values.length!==1000)throw Error('Expected 1000 MobileNet logits');
  let index=0,max=-Infinity;
  for(let i=0;i<values.length;i++){
    if(!Number.isFinite(values[i]))throw Error('Invalid MobileNet logit');
    if(values[i]>max){max=values[i];index=i;}
  }
  let sum=0;for(const value of values)sum+=Math.exp(value-max);
  return {classIndex:index,probability:1/sum};
}
export async function classifyIdentity(model,image,identity){
  const logits=model.infer(image,false);
  try{
    const best=topClass(await logits.data());
    const row=identity.get(best.classIndex);
    if(!row)throw Error('Missing class identity');
    if(best.probability<0.65)return null;
    return {detail:row.label,detailScore:best.probability,detailClassIndex:row.classIndex,detailWNID:row.wnid,detailCatalogId:row.catalogId};
  }finally{logits.dispose();}
}
let shared=null;
export function getModelIdentity(){
  if(!shared)shared=new ModelIdentity(new URL('../../../data/vision/mobilenet-class-index.json',import.meta.url));
  return shared;
}
