import {loadScript} from './object-detector.js';
let loading;
export function loadClassifier(){
  if(!loading){
    loading=(async()=>{
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      await globalThis.tf.ready();
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');
      return globalThis.mobilenet.load({version:2,alpha:1.0});
    })();
    loading.catch(()=>{loading=null;});
  }
  return loading;
}
const crop=document.createElement('canvas');crop.width=224;crop.height=224;
const ctx=crop.getContext('2d');
export async function classifyRegion(model,source,bbox){
  const [x,y,w,h]=bbox;
  const l=Math.max(0,x),t=Math.max(0,y),r=Math.min(source.width,x+w),b=Math.min(source.height,y+h);
  if(r-l<24||b-t<24)return null;
  const scale=Math.min(224/(r-l),224/(b-t)),dw=(r-l)*scale,dh=(b-t)*scale;
  ctx.fillStyle='#808080';ctx.fillRect(0,0,224,224);
  ctx.drawImage(source,l,t,r-l,b-t,(224-dw)/2,(224-dh)/2,dw,dh);
  const [best]=await model.classify(crop,1);
  if(!best||best.probability<0.65)return null;
  return {detail:best.className.split(',')[0],detailScore:best.probability};
}
