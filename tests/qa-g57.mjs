import {readFileSync as readCatalogManifest} from 'node:fs';
const expectedCatalogCount = JSON.parse(
    readCatalogManifest(
        new URL('../data/vision/manifest.json', import.meta.url),
        'utf8'
    )
).count;

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/js/vision/object-catalog.js',import.meta.url));
const {ObjectCatalog}=await import('data:text/javascript;base64,'+source.toString('base64'));
const base=new URL('../data/vision/',import.meta.url);
let reads=0;
const fetcher=async url=>{reads++;return {ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))};};
const c=new ObjectCatalog(base,fetcher);
await Promise.all([c.load(),c.load()]);assert.equal(reads,13);assert.equal(c.byId.size,expectedCatalogCount);
assert.equal(c.find('MORRAL')[0].name.en,'backpack');assert.equal(c.find('telefono móvil')[0].name.en,'cell phone');
assert.equal(c.match('coco_ssd','handbag').name.es,'bolso');assert.equal(c.match('coco_ssd','thermos'),null);assert.equal(c.match('coco_ssd','unknown'),null);
await c.load();assert.equal(reads,13);
let fail=true;const retry=new ObjectCatalog(base,async url=>{if(fail)throw Error('offline');return fetcher(url);});await assert.rejects(retry.load());assert.equal(retry.ready,false);fail=false;await retry.load();assert.equal(retry.byId.size,expectedCatalogCount);
console.log('PASS: catalog loading, indexing, aliases, model mapping, retry');
