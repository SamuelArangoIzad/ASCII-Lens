import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const source=await readFile('src/js/vision/object-catalog.js');
const {ObjectCatalog}=await import('data:text/javascript;base64,'+source.toString('base64'));
const base=pathToFileURL(resolve('data/vision')+'/');
const requests=[]; let fail=false;
const fetcher=async url=>{
  const file=url.pathname.split('/').pop();requests.push(file);
  if(fail&&file==='animals.json'){fail=false;throw Error('simulated failure');}
  return {ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))};
};
const c=new ObjectCatalog(base,fetcher);
const manifest=JSON.parse(await readFile('data/vision/manifest.json','utf8'));
const expected=JSON.parse(await readFile('data/vision/accessories.json','utf8'));
const [a,b]=await Promise.all([c.listCategory('accessories'),c.listCategory('accessories')]);
assert.deepEqual(a,expected);assert.deepEqual(b,expected);
assert.equal(requests.length,3);assert.equal(c.ready,false);assert.equal(c.byId.size,0);
await c.listCategory('accessories','bags');assert.equal(requests.length,3);
await assert.rejects(c.listCategory('invalid-category'),/Unknown category/);
assert.equal(requests.length,3);
fail=true;await assert.rejects(c.listCategory('animals'),/simulated failure/);
const animals=await c.listCategory('animals');assert.equal(animals.length,manifest.shards.find(s=>s.category==='animals').count);
assert.equal(requests.filter(x=>x==='animals.json').length,2);
assert.equal(c.ready,false);await c.load();assert.equal(c.byId.size,manifest.count);
assert.deepEqual(await c.listCategory('accessories'),expected);assert.equal(c.categoryViews.size,0);
console.log('PASS: category isolation, single-flight, cache reuse, failure retry, full parity and cleanup');
