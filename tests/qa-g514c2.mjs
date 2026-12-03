import assert from 'node:assert/strict';
import {prompts,cleanDeep,DeepWorker} from '../src/js/vision/deep-scan.js';
const labels=prompts('dog, cat, dog');assert.equal(labels.length,2);assert.throws(()=>prompts('a,b,c,d,e'));
assert.equal(cleanDeep([{label:labels[0],score:.8,box:{xmin:-1,ymin:2,xmax:30,ymax:40}},{label:'bad',score:1,box:{}},{label:labels[0],score:.01,box:{xmin:0,ymin:0,xmax:20,ymax:20}}],labels,25,25).length,1);
let worker,terminated=0;const client=new DeepWorker(()=>worker={postMessage(){},terminate(){terminated++;}});
const first=client.run('image',labels);await assert.rejects(client.run('image',labels));worker.onmessage({data:{type:'result',rows:[]}});assert.deepEqual(await first,[]);
const second=client.run('image',labels);client.cancel();await assert.rejects(second,/cancelled/);assert.equal(terminated,2);
console.log('PASS: Deep Scan labels, bounds, single flight, cancellation and worker cleanup');
