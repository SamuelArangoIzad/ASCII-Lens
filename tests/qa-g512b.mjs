import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile('src/js/vision/model-registry.js');
const {ModelRegistry}=await import('data:text/javascript;base64,'+src.toString('base64'));
const r=new ModelRegistry();let calls=0;
const expected=[['object-detector','coco_ssd',80,'object-detection'],['extended-classifier','mobilenet',1000,'region-classification'],['face-detector','blazeface',1,'face-detection']];
for(const [file,id,count,cap] of expected){
 const code=await readFile(`src/js/vision/${file}.js`,'utf8');const prefix=`modelRegistry.register('${id}',`;const a=code.indexOf(prefix)+prefix.length;const b=code.indexOf(',async()=>',a);const meta=JSON.parse(code.slice(a,b));assert.equal(meta.classCount,count);assert.ok(meta.capabilities.includes(cap));assert.equal(meta.weightTerms,'pending');r.register(id,meta,()=>{calls++;return {};});meta.capabilities.push('fake');assert.equal(r.candidates('fake').length,0);assert.equal(r.describe(id).id,id);
}
assert.equal(r.candidates('bounding-boxes').length,2);assert.equal(r.candidates('unknown').length,0);assert.equal(r.describe('unknown'),null);assert.equal(calls,0);assert.ok(r.snapshot().every(x=>x.state==='idle'));assert.throws(()=>r.describe('coco_ssd').capabilities.push('fake'),TypeError);await r.load('coco_ssd');assert.equal(calls,1);console.log('PASS: model metadata, capability lookup, immutable capabilities, lazy selection');
