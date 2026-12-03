export class Profiler {
  constructor(){this.reset();}
  reset(){this.metrics={};this.events=[];this.started=new Date().toISOString();}
  sample(name,ms){if(!Number.isFinite(ms)||ms<0)return;const m=this.metrics[name]??={count:0,sum:0,max:0,recent:[]};m.count++;m.sum+=ms;m.max=Math.max(m.max,ms);m.recent.push(ms);if(m.recent.length>120)m.recent.shift();}
  event(name,value){this.events.push({at:new Date().toISOString(),name,value});if(this.events.length>100)this.events.shift();}
  report(){return {started:this.started,metrics:Object.fromEntries(Object.entries(this.metrics).map(([k,m])=>{const a=[...m.recent].sort((x,y)=>x-y);return [k,{count:m.count,meanMs:+(m.sum/m.count).toFixed(2),maxMs:+m.max.toFixed(2),recentP95Ms:+a[Math.ceil(a.length*.95)-1].toFixed(2)}];})),events:[...this.events]};}
}
