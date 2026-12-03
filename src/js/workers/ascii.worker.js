import {render} from '../ascii-engine.js';
const output=new OffscreenCanvas(1,1);
self.onmessage=({data:{bitmap,options,id}})=>{
  try {
    const start=performance.now();
    render({videoWidth:bitmap.width,videoHeight:bitmap.height,readyState:2, /* source supplied separately */},output,options,bitmap);
    const image=output.transferToImageBitmap();
    self.postMessage({id,image,exposure:options.exposure,cost:performance.now()-start},[image]);
  } catch(error){self.postMessage({id,error:String(error)});}
  finally{bitmap.close();}
};
