export class AsciiWorkerClient {
  constructor(){this.worker=null;this.pending=null;this.disabled=false;this.id=0;}
  reset(){this.worker?.terminate();this.worker=null;this.pending=null;this.id++;}
  fail(){this.reset();this.disabled=true;}
  submit(video,options,done){
    if(this.disabled||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap!=='function')return false;
    if(this.pending)return true;
    try{
      if(!this.worker){this.worker=new Worker(new URL('../workers/ascii.worker.js',import.meta.url),{type:'module'});this.worker.onerror=()=>this.fail();this.worker.onmessageerror=()=>this.fail();}
      const id=++this.id, worker=this.worker;
      this.pending={id,at:performance.now()};
      worker.onmessage=({data})=>{
        if(this.pending?.id!==data.id){data.image?.close();return;}
        this.pending=null;
        if(data.error){this.fail();return;}
        try{done(data);}catch(error){this.fail();}finally{data.image?.close();}
      };
      createImageBitmap(video).then(bitmap=>{
        if(this.pending?.id!==id||this.worker!==worker){bitmap.close();return;}
        try{worker.postMessage({id,bitmap,options},[bitmap]);}catch(error){bitmap.close();this.fail();}
      },()=>{if(this.pending?.id===id)this.fail();});
      return true;
    }catch(error){this.fail();return false;}
  }
  check(){if(this.pending&&performance.now()-this.pending.at>3000)this.fail();}
}
