import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/js/vision/object-catalog.js',import.meta.url));
const {ObjectCatalog}=await import('data:text/javascript;base64,'+source.toString('base64'));
const base=new URL('../data/vision/',import.meta.url);
const make=mutate=>new ObjectCatalog(base,async url=>{const data=JSON.parse(await readFile(url,'utf8'));mutate?.(url.pathname,data);return {ok:true,json:async()=>data};});
const c=await make().load();
const accessories = JSON.parse(
    await readFile(new URL('accessories.json',base),'utf8')
);
const animals = JSON.parse(
    await readFile(new URL('animals.json',base),'utf8')
);

const bags = accessories.filter(r=>r.subcategory==='bags');

assert.ok(bags.length>=46);
assert.ok(animals.length>=332);

assert.deepEqual(
    c.list('accessories','bags').map(r=>r.id).sort(),
    bags.map(r=>r.id).sort()
);

assert.deepEqual(
    c.list('animals').map(r=>r.id).sort(),
    animals.map(r=>r.id).sort()
);
assert.equal(c.list('unknown').length,0);
for(const mutate of [r=>r[0].subcategory='invalid',r=>r[0].id='BAD',r=>r[0].aliases.en='bad',r=>{r[1].name.en=r[0].name.en;},r=>r[0].modelMappings.coco_ssd='bad']){
 const bad=make((path,data)=>{if(path.endsWith('/accessories.json'))mutate(data);});await assert.rejects(bad.load());assert.equal(bad.byId.size,0);assert.equal(bad.ready,false);
}
console.log('PASS: taxonomy, category index, canonical duplicates, invalid records, atomic loading');
