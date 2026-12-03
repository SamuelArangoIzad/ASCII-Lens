export class AdaptivePerformance {
  constructor(){this.reset();}
  reset(){this.level=0;this.average=0;this.samples=0;this.fast=0;}
  observe(ms){
    if(!Number.isFinite(ms)||ms<0)return;
    this.average=this.samples?0.75*this.average+0.25*ms:ms;
    this.samples++;
    if(this.samples<3)return;
    if(this.average>420){this.level=Math.min(2,this.level+1);this.fast=0;}
    else if(this.average<180){if(++this.fast>=6){this.level=Math.max(0,this.level-1);this.fast=0;}}
    else this.fast=0;
  }
  settings(quality,enabled=true){
    const level=enabled?this.level:0;
    return {level,objectInterval:[350,650,1000][level],faceInterval:[450,650,1000][level],detailInterval:[1800,2800,4000][level],objectSize:Math.round((quality==='hd'?960:quality==='performance'?480:640)*[1,.8,.65][level]),faceSize:[640,480,384][level],detailBudget:[4,2,1][level]};
  }
}
