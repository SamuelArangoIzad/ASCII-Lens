// Cooperative recovery: never release an active inference lock on timeout.
export class Watchdog {
  constructor({clock=()=>performance.now(),visionTimeout=60000,frameTimeout=5000}={}){Object.assign(this,{clock,visionTimeout,frameTimeout});this.reset();}
  reset(){this.lastFrame=this.clock();this.warned=false;this.frameWarned=false;}
  frame(){this.lastFrame=this.clock();this.frameWarned=false;}
  check({active,visionSince,ready}){
    const now=this.clock(), events=[];
    if(!active){this.reset();return events;}
    if(visionSince==null)this.warned=false;
    else if(!this.warned&&now-visionSince>=this.visionTimeout){this.warned=true;events.push('vision-timeout');}
    if(ready&&!this.frameWarned&&now-this.lastFrame>=this.frameTimeout){this.frameWarned=true;events.push('render-timeout');}
    return events;
  }
}
