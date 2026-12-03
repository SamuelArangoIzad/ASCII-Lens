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
const c=await new ObjectCatalog(base,async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))})).load();
assert.equal(c.byId.size,expectedCatalogCount);assert.ok(c.list('accessories','bags').length>=46);assert.equal(c.find('pañalera')[0].name.en,'diaper bag');assert.equal(c.match('coco_ssd','handbag').id,'ACCESSORIES-000002');assert.equal(c.match('coco_ssd','diaper bag'),null);assert.equal(c.taxonomy.categories.tools.subcategories.includes('hand-tools'),true);
console.log(`PASS: ${expectedCatalogCount} records, bags, stable IDs, model mappings`);
