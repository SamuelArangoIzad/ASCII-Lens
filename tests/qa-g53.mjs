import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/js/core/scheduler.js',import.meta.url),'utf8');
const {VisionScheduler}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
let now=0, queue=[], calls=[], release;
const s=new VisionScheduler({clock:()=>now,defer:f=>queue.push(f),cooldown:32});
const jobs=[{kind:'object',ready:()=>true,run:()=>{calls.push('object');return new Promise(r=>release=r);}},{kind:'face',ready:()=>true,run:()=>calls.push('face')}];
assert(s.dispatch(jobs));assert(!s.dispatch(jobs));const pending=queue.shift()();assert(!s.dispatch(jobs));release();await pending;assert(!s.dispatch(jobs));now=32;assert(s.dispatch(jobs));await queue.shift()();assert.deepEqual(calls,['object','face']);now=64;assert(s.dispatch(jobs));s.invalidate();await queue.shift()();assert.equal(calls.length,2);assert.equal(s.busy,false);now=96;assert(s.dispatch([{kind:'error',ready:()=>true,run:()=>{throw Error('test');}}]));await queue.shift()();assert.equal(s.busy,false);console.log('PASS: single flight, fairness, cooldown, invalidation, error recovery');
