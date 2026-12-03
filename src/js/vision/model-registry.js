export class ModelRegistry {
  #entries=new Map();
  register(id,metadata,loader){
    if(typeof id!=='string'||!id||this.#entries.has(id)||typeof loader!=='function')throw Error('Invalid or duplicate model: '+id);
    this.#entries.set(id,{metadata:Object.freeze({...metadata,...(metadata.capabilities?{capabilities:Object.freeze([...metadata.capabilities])}:{})}),loader,state:'idle',attempts:0,failures:0,loadMs:null,error:null,pending:null,model:null,users:0,disposal:null,releases:0,releaseFailures:0});
  }
  load(id){
    const e=this.#entries.get(id);
    if(!e)return Promise.reject(Error('Unknown model: '+id));
    if(e.disposal)return e.disposal.then(()=>this.load(id));
    if(e.state==='ready')return Promise.resolve(e.model);
    if(e.pending)return e.pending;
    e.state='loading';e.attempts++;e.error=null;
    const start=performance.now();
    e.pending=Promise.resolve().then(()=>e.loader()).then(model=>{
      if(!model)throw Error('Empty model: '+id);
      e.model=model;e.state='ready';return model;
    }).catch(error=>{
      e.failures++;e.state='error';e.error=String(error?.message??error);throw error;
    }).finally(()=>{e.loadMs=performance.now()-start;e.pending=null;});
    return e.pending;
  }
  async acquire(id){
    const e=this.#entries.get(id);
    if(!e)throw Error('Unknown model: '+id);
    e.users++;
    try{
      const model=await this.load(id);
      let released=false;
      return {model,release:()=>{if(!released){released=true;e.users--;}}};
    }catch(error){e.users--;throw error;}
  }
  release(id){
    const e=this.#entries.get(id);
    if(!e)return Promise.reject(Error('Unknown model: '+id));
    if(e.users||e.pending)return Promise.resolve('busy');
    if(e.disposal)return e.disposal;
    if(e.state!=='ready')return Promise.resolve('idle');
    const model=e.model;
    const disposer=typeof model.close==='function'?model.close:typeof model.dispose==='function'?model.dispose:null;
    if(!disposer)return Promise.resolve('unsupported');
    e.state='disposing';
    e.disposal=Promise.resolve().then(()=>disposer.call(model)).then(()=>{
      e.model=null;e.state='idle';e.releases++;return 'released';
    }).catch(error=>{
      // A failed disposal can leave the instance unusable. Never reuse it.
      e.model=null;e.state='error';e.releaseFailures++;e.error=String(error?.message??error);return 'failed';
    }).finally(()=>{e.disposal=null;});
    return e.disposal;
  }
  releaseIdle(){return Promise.all(Array.from(this.#entries.keys(),async id=>({id,result:await this.release(id)})));}
  describe(id){const e=this.#entries.get(id);return e?{id,...e.metadata}:null;}
  candidates(capability){return Array.from(this.#entries,([id,e])=>({id,...e.metadata})).filter(e=>e.capabilities?.includes(capability));}
  snapshot(){return Array.from(this.#entries,([id,e])=>({id,...e.metadata,state:e.state,attempts:e.attempts,failures:e.failures,loadMs:e.loadMs,error:e.error,users:e.users,releases:e.releases,releaseFailures:e.releaseFailures}));}
}
export const modelRegistry=new ModelRegistry();
