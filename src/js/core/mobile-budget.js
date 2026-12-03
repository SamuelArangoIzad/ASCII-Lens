// Conservative session-local pressure policy; hardware hints are optional.
export class MobileBudget {
  constructor({cores, memory, coarse=false}={}) {
    this.floor=coarse && ((cores>0&&cores<=4)||(memory>0&&memory<=4))?1:0;
    this.reset();
  }
  reset(){this.level=this.floor;this.slow=0;this.fast=0;}
  observe(gap){
    if(!Number.isFinite(gap)||gap<=0)return;
    if(gap>80){this.fast=0;if(++this.slow>=4){this.level=Math.min(2,this.level+1);this.slow=0;}}
    else if(gap<35){this.slow=0;if(++this.fast>=180){this.level=Math.max(this.floor,this.level-1);this.fast=0;}}
    else {this.slow=0;this.fast=0;}
  }
  settings(quality,pressure=0){
    const level=Math.max(this.level,pressure);
    return {level,quality:level===2?'performance':level===1&&quality==='hd'?'balanced':quality,fpsCap:[Infinity,18,12][level]};
  }
}
