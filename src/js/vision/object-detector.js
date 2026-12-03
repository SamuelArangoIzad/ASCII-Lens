import {modelRegistry} from './model-registry.js';
const scripts = new Map();
export function loadScript(url) {
  if (!scripts.has(url)) {
    const promise = new Promise((resolve,reject)=>{
      const script=document.createElement('script'); script.src=url; script.async=true;
      const timer=setTimeout(()=>{script.remove();reject(new Error('Model library timeout'));},30000);
      script.onload=()=>{clearTimeout(timer);resolve();};
      script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('Model library unavailable'));};
      document.head.append(script);
    });
    scripts.set(url,promise); promise.catch(()=>scripts.delete(url));
  }
  return scripts.get(url);
}
modelRegistry.register('coco_ssd',{"packageVersion":"2.2.3","architecture":"lite_mobilenet_v2","kind":"object-detection","package":"@tensorflow-models/coco-ssd","runtime":"tensorflow-js","capabilities":["object-detection","bounding-boxes"],"vocabulary":"COCO","classCount":80,"inputMode":"frame","resourceTier":"standard","weightTerms":"pending"},async()=>{
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      await globalThis.tf.ready();
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      return globalThis.cocoSsd.load({base:'lite_mobilenet_v2'});
});
export function loadDetector(){return modelRegistry.load('coco_ssd');}
