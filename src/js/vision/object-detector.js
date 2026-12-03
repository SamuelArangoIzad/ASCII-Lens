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
let loading;
export function loadDetector() {
  if (!loading) {
    loading=(async()=>{
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      await globalThis.tf.ready();
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      return globalThis.cocoSsd.load({base:'lite_mobilenet_v2'});
    })();
    loading.catch(()=>{loading=null;});
  }
  return loading;
}
