import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

const source=await readFile(
  'src/js/vision/object-catalog.js'
);

const {ObjectCatalog}=await import(
  'data:text/javascript;base64,'+source.toString('base64')
);

const base=pathToFileURL(
  resolve('data/vision')+'/'
);

const requests=[];

const fetcher=async url=>{
  requests.push(url.pathname.split('/').pop());

  return {
    ok:true,
    status:200,
    json:async()=>JSON.parse(await readFile(url,'utf8'))
  };
};

const catalog=new ObjectCatalog(base,fetcher);

const start=performance.now();

await Promise.all([
  catalog.loadRuntime(),
  catalog.loadRuntime(),
  catalog.loadRuntime()
]);

const runtimeMs=performance.now()-start;

assert.equal(requests.length,1);
assert.equal(requests[0],'runtime-model-index.json');
assert.equal(catalog.runtimeReady,true);
assert.equal(catalog.ready,false);

const index=JSON.parse(
  await readFile('data/vision/runtime-model-index.json','utf8')
);

const matches=[];

for(const record of index.records){
  for(const [model,labels] of Object.entries(record.modelMappings)){
    for(const label of labels){
      matches.push({
        model,
        label,
        id:catalog.match(model,label)?.id??null
      });
    }
  }
}

requests.length=0;

const fullStart=performance.now();

await catalog.load();

const fullMs=performance.now()-fullStart;

assert.equal(catalog.ready,true);
assert.equal(catalog.byId.size,10000);

for(const item of matches){
  assert.equal(
    catalog.match(item.model,item.label)?.id??null,
    item.id
  );
}

assert.equal(catalog.runtimeIds.size,0);
assert.equal(catalog.runtimeModels.size,0);
assert.equal(catalog.match('unknown','unknown'),null);

console.log('Runtime records:',index.count);
console.log('Model labels compared:',matches.length);
console.log('Runtime load ms:',runtimeMs.toFixed(3));
console.log('Full catalog load ms:',fullMs.toFixed(3));
console.log('Full catalog requests:',requests.length);

console.log('PASS: Runtime single-flight loading');
console.log('PASS: Runtime and full model matching parity');
console.log('PASS: Redundant runtime indexes released');
console.log('PASS: Full catalog preserved');
