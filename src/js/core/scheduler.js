// Single-flight, fair scheduler. No frame queue and no forced cancellation.
export class VisionScheduler {
  constructor({clock=()=>performance.now(),defer=fn=>setTimeout(fn,0),cooldown=32,onError=()=>{}}={}) {
    Object.assign(this,{clock,defer,cooldown,onError});
    this.startedAt=null;this.busy=false;this.nextAt=-Infinity;this.lastKind=null;this.generation=0;
  }
  invalidate(){this.generation++;}
  dispatch(jobs){
    if(this.busy||this.clock()<this.nextAt)return false;
    const ready=jobs.filter(j=>j.ready());
    if(!ready.length)return false;
    const job=ready.find(j=>j.kind!==this.lastKind)||ready[0];
    const generation=this.generation;this.busy=true;this.startedAt=this.clock();
    this.defer(async()=>{
      try{
        if(generation!==this.generation||!job.ready())return;
        this.lastKind=job.kind;
        await job.run(this.clock());
      }catch(error){this.onError(error);}
      finally{this.nextAt=this.clock()+this.cooldown;this.busy=false;this.startedAt=null;}
    });
    return true;
  }
}
