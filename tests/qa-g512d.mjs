import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile('src/js/vision/model-policy.js');
const {modelPolicy,detailSlots}=await import('data:text/javascript;base64,'+src.toString('base64'));
const base={level:0,objectInterval:350,faceInterval:450,detailInterval:1800,detailBudget:4,objectSize:960,faceSize:640};
const both={object:true,face:true,extended:true,regional:true};
const p=modelPolicy(base,both);assert.deepEqual(p.models,['coco_ssd','blazeface','mobilenet']);assert.equal(p.detailBudget,2);assert.ok(p.objectInterval>=550&&p.faceInterval>=700);
const economy=modelPolicy(base,{...both,mobileLevel:2});assert.equal(economy.detailBudget,1);assert.equal(economy.objectSize,480);assert.equal(economy.faceSize,384);assert.equal(economy.objectInterval,1000);assert.equal(economy.detailInterval,4000);
const off=modelPolicy(base,{...both,mobileLevel:2,enabled:false});const {models,...rest}=off;assert.deepEqual(rest,base);
assert.deepEqual(modelPolicy(base,{extended:true,face:true}).models,['blazeface']);assert.deepEqual(modelPolicy(base,{}).models,[]);
assert.equal(detailSlots(1,true,0),1);assert.equal(detailSlots(1,true,1),0);assert.equal(detailSlots(1,false,1),1);assert.equal(detailSlots(4,true,0),2);
for(let i=0;i<10000;i++){const v=modelPolicy(base,{...both,mobileLevel:i%3});assert.ok(v.detailBudget>=1&&v.detailBudget<=2);assert.ok(v.objectInterval>=base.objectInterval);assert.ok(v.faceInterval>=base.faceInterval);}
const app=await readFile('src/js/app.js','utf8');assert.ok(app.includes('return modelPolicy(')&&app.includes('detailSlots(b.detailBudget')&&app.includes('modelPolicy:budget()'));
console.log('PASS: adaptive model budgets, opt-out, active model plan, crop fairness, telemetry wiring');
