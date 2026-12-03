import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ObjectCatalog} from '../src/js/vision/object-catalog.js';
import {profileNames,profileDefaults,specialize} from '../src/js/vision/recognition-profiles.js';
const catalog=new ObjectCatalog(new URL('../data/vision/',import.meta.url),async u=>({ok:true,json:async()=>JSON.parse(await readFile(u,'utf8'))}));
assert.equal(profileNames.length,11);
const full=await new ObjectCatalog(new URL('../data/vision/',import.meta.url),catalog.fetcher).load();
for(const p of profileNames){const names=profileDefaults(p);assert.equal(names.length,4);assert.equal(new Set(names).size,4);for(const n of names)assert.ok(full.find(n).length,n);assert.deepEqual(await specialize(catalog,p,[],0),names);}
const d={class:'bottle',identityModel:'coco_ssd',score:.9,catalogId:'HOUSEHOLD-000001'};
assert.equal((await specialize(catalog,'containers',[d],0))[0],'bottle');
assert.deepEqual(await specialize(catalog,'animals',[d],0),profileDefaults('animals'));
assert.deepEqual(await specialize(catalog,'containers',[d],1501),profileDefaults('containers'));
assert.deepEqual(await specialize(catalog,'containers',[{...d,score:NaN}],0),profileDefaults('containers'));
assert.equal((await specialize(catalog,'accessories',[{...d,class:'suitcase',catalogId:'ACCESSORIES-000003'}],0))[0],'suitcase');
assert.ok(catalog.categoryCacheStats().cached<=4);assert.equal(catalog.ready,false);
await assert.rejects(specialize(catalog,'bad',[],0));
console.log('PASS: 11 profiles, catalog-backed defaults, scoped context, stale rejection, bounded candidates');
