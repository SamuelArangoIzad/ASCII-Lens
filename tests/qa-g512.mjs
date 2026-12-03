import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const s=await readFile('src/js/vision/model-registry.js');
const {ModelRegistry}=await import('data:text/javascript;base64,'+s.toString('base64'));
const r=new ModelRegistry();let calls=0;const model={};
r.register('test',{kind:'mock'},async()=>{calls++;return model;});
assert.equal(calls,0);assert.equal(r.snapshot()[0].state,'idle');
const a=r.load('test'),b=r.load('test');assert.equal(a,b);assert.equal(r.snapshot()[0].state,'loading');assert.equal(await a,model);assert.equal(await r.load('test'),model);assert.equal(calls,1);
let tries=0;r.register('retry',{},()=>{if(++tries===1)throw Error('offline');return {};});
await assert.rejects(r.load('retry'),/offline/);assert.equal(r.snapshot()[1].state,'error');await r.load('retry');assert.equal(r.snapshot()[1].state,'ready');assert.equal(r.snapshot()[1].failures,1);
await assert.rejects(r.load('unknown'),/Unknown/);assert.throws(()=>r.register('test',{},()=>{}),/duplicate/);
r.register('empty',{},()=>null);await assert.rejects(r.load('empty'),/Empty/);
for(const [f,id] of [['object-detector','coco_ssd'],['extended-classifier','mobilenet'],['face-detector','blazeface']]){const code=await readFile(`src/js/vision/${f}.js`,'utf8');assert.ok(code.includes(`modelRegistry.register('${id}'`));assert.ok(code.includes(`modelRegistry.load('${id}')`));}
console.log('PASS: lazy registration, single flight, cached model, retry, telemetry, loader wiring');
