import {modelRegistry} from './model-registry.js';
export function prompts(text){
 const labels=[...new Set(text.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];
 if(labels.length<1||labels.length>4||labels.some(x=>x.length>80))throw Error('Enter 1–4 English object names, max 80 characters each');
 return labels.map(x=>`a photo of a ${x}`);
}
export function cleanDeep(rows,labels,w,h){
 if(!Array.isArray(rows))throw Error('Invalid detection response');
 const valid=[];
 for(const r of rows){
  if(!labels.includes(r.label)||!Number.isFinite(r.score)||r.score<0.1||r.score>1)continue;
  const b=r.box;if(!b||![b.xmin,b.ymin,b.xmax,b.ymax].every(Number.isFinite))continue;
  const x=Math.max(0,b.xmin),y=Math.max(0,b.ymin),right=Math.min(w,b.xmax),bottom=Math.min(h,b.ymax);
  if(right<=x||bottom<=y)continue;
  valid.push({label:r.label,score:r.score,bbox:[x,y,right-x,bottom-y],identityModel:'owlvit',catalogId:null});
 }
 return valid.sort((a,b)=>b.score-a.score).slice(0,10);
}
export class DeepWorker {
 constructor(factory=()=>new Worker(new URL('../workers/deep-scan-worker.js',import.meta.url),{type:'module'})){this.factory=factory;this.worker=null;this.pending=null;}
 run(image,labels,progress=()=>{}){
  if(this.pending)return Promise.reject(Error('Deep Scan busy'));
  return new Promise((resolve,reject)=>{
   let worker;
   try{worker=this.factory();this.worker=worker;}catch(e){reject(e);return;}
   const finish=(error,value)=>{if(!this.pending)return;clearTimeout(this.pending.timer);this.pending=null;this.worker=null;worker.terminate();error?reject(error):resolve(value);};
   this.pending={finish,timer:setTimeout(()=>finish(Error('Deep Scan timed out')),180000)};
   worker.onmessage=({data})=>{if(data.type==='progress')progress(data.message);else if(data.type==='result')finish(null,data.rows);else if(data.type==='error')finish(Error(data.message));};
   worker.onerror=e=>finish(Error(e.message||'Worker failed'));
   worker.onmessageerror=()=>finish(Error('Invalid worker message'));
   try{worker.postMessage({image,labels});}catch(e){finish(e);}
  });
 }
 cancel(){this.pending?.finish(Error('Deep Scan cancelled'));}
 dispose(){this.cancel();}
}
modelRegistry.register('owlvit',{packageVersion:'3.8.1',architecture:'owlvit-base-patch32',kind:'experimental',capabilities:['open-vocabulary-detection'],weightTerms:'pending',experimental:true},async()=>new DeepWorker());
