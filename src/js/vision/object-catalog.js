export const normalizeLabel = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[\s_-]+/g,' ');
export class ObjectCatalog {
  constructor(base = new URL('../../../data/vision/', import.meta.url), fetcher = globalThis.fetch) {
    this.base = base; this.fetcher = fetcher; this.loading = null; this.ready = false;
    this.byCategory = new Map(); this.taxonomy = null; this.byId = new Map(); this.byName = new Map(); this.byModel = new Map();
    this.runtimeModels = new Map();
    this.runtimeIds = new Map();
    this.runtimeLoading = null;
    this.runtimeReady = false;
  }
  async read(file) {
    if (!/^[a-z][a-z0-9-]*\.json$/.test(file)) throw Error('Invalid catalog path');
    const response = await this.fetcher(new URL(file,this.base));
    if (!response.ok) throw Error(`Catalog HTTP ${response.status}`);
    return response.json();
  }
  // Category views reuse the full validator without mutating global indexes.
  async categoryMetadata(){
    if(!this.categoryMetadataPromise){
      this.categoryMetadataPromise=(async()=>{
        const manifest=await this.read('manifest.json');
        if(manifest.schemaVersion!==1 || !Array.isArray(manifest.shards)) throw Error('Invalid manifest');
        const taxonomy=await this.read(manifest.taxonomy);
        if(taxonomy.schemaVersion!==1 || !taxonomy.categories) throw Error('Invalid taxonomy');
        const shards=new Map(), files=new Set();
        let count=0;
        for(const shard of manifest.shards){
          if(!Object.hasOwn(taxonomy.categories,shard.category)||shards.has(shard.category)||files.has(shard.file)||!Number.isSafeInteger(shard.count)||shard.count<0) throw Error('Invalid category manifest');
          shards.set(shard.category,shard);files.add(shard.file);count+=shard.count;
        }
        if(count!==manifest.count) throw Error('Invalid category total');
        return {manifest,taxonomy,shards};
      })().catch(error=>{this.categoryMetadataPromise=null;throw error;});
    }
    return this.categoryMetadataPromise;
  }
  categoryPolicy(){
    const mobile=globalThis.matchMedia?.('(pointer: coarse)')?.matches===true;
    return this.categoryLimits??{capacity:mobile?2:4,concurrency:mobile?1:2};
  }
  configureCategoryCache(capacity,concurrency){
    if(!Number.isInteger(capacity)||capacity<1||capacity>11||!Number.isInteger(concurrency)||concurrency<1||concurrency>4) throw Error('Invalid cache limits');
    this.categoryLimits={capacity,concurrency};this.trimCategoryCache();this.drainCategoryQueue();
  }
  trimCategoryCache(){
    const cache=this.categoryViews;
    if(cache) while(cache.size>this.categoryPolicy().capacity) cache.delete(cache.keys().next().value);
  }
  clearCategoryCache(){
    this.categoryViews?.clear();
    this.categoryCacheGeneration=(this.categoryCacheGeneration??0)+1;
  }
  categoryCacheStats(){
    return {...this.categoryPolicy(),cached:this.categoryViews?.size??0,pending:this.categoryPending?.size??0,active:this.categoryActive??0,queued:this.categoryQueue?.length??0};
  }
  drainCategoryQueue(){
    this.categoryQueue??=[];
    while((this.categoryActive??0)<this.categoryPolicy().concurrency && this.categoryQueue.length){
      const task=this.categoryQueue.shift();
      this.categoryActive=(this.categoryActive??0)+1;
      Promise.resolve().then(task.run).then(task.resolve,task.reject).finally(()=>{
        this.categoryActive--;this.drainCategoryQueue();
      });
    }
  }
  loadCategory(category){
    if(typeof category!=='string'||!category) return Promise.reject(Error('Invalid category'));
    if(this.ready){
      if(!Object.hasOwn(this.taxonomy.categories,category)) return Promise.reject(Error('Unknown category'));
      return Promise.resolve(this);
    }
    this.categoryViews??=new Map();this.categoryPending??=new Map();this.categoryQueue??=[];
    if(this.categoryViews.has(category)){
      const view=this.categoryViews.get(category);this.categoryViews.delete(category);this.categoryViews.set(category,view);
      return Promise.resolve(view);
    }
    if(this.categoryPending.has(category)) return this.categoryPending.get(category);
    const generation=this.categoryCacheGeneration??0;
    const pending=new Promise((resolve,reject)=>{
      this.categoryQueue.push({resolve,reject,run:async()=>{
        const {manifest,taxonomy,shards}=await this.categoryMetadata();
        const shard=shards.get(category);
        if(!shard) throw Error('Unknown category');
        if(this.ready) return this;
        const view=new ObjectCatalog(this.base,this.fetcher);
        const subset={...manifest,count:shard.count,shards:[shard]};
        view.read=file=>file==='manifest.json'?Promise.resolve(subset):file===manifest.taxonomy?Promise.resolve(taxonomy):this.read(file);
        await view.load();
        if(this.ready) return this;
        if(generation===(this.categoryCacheGeneration??0)){
          this.categoryViews.set(category,view);this.trimCategoryCache();
        }
        return view;
      }});
    }).finally(()=>{if(this.categoryPending.get(category)===pending)this.categoryPending.delete(category);});
    this.categoryPending.set(category,pending);this.drainCategoryQueue();return pending;
  }
  async listCategory(category,subcategory){
    const view=await this.loadCategory(category);
    return view.list(category,subcategory);
  }
  load() {
    if (this.ready) return Promise.resolve(this);
    if (!this.loading) this.loading = this.build().finally(()=>{this.loading=null;});
    return this.loading;
  }
  loadRuntime() {
    if(this.ready || this.runtimeReady)
      return Promise.resolve(this);

    if(!this.runtimeLoading){
      this.runtimeLoading=this.buildRuntime().finally(()=>{
        this.runtimeLoading=null;
      });
    }

    return this.runtimeLoading;
  }

  async buildRuntime(){
    const data=await this.read('runtime-model-index.json');

    if(data.schemaVersion!==1 ||
       !Array.isArray(data.records) ||
       data.records.length!==data.count)
      throw Error('Invalid runtime model index');

    const ids=new Map();
    const models=new Map();

    for(const record of data.records){

      if(typeof record.id!=='string' ||
         !record.id ||
         ids.has(record.id) ||
         !record.name?.en ||
         !record.name?.es)
        throw Error('Invalid runtime record');

      ids.set(record.id,record);

      for(const [model,labels] of Object.entries(
        record.modelMappings??{}
      )){

        if(!Array.isArray(labels))
          throw Error('Invalid runtime model mapping');

        for(const label of labels){

          if(typeof label!=='string')
            throw Error('Invalid runtime label');

          const normalized=normalizeLabel(label);

          if(!normalized)
            throw Error('Invalid runtime label');

          const key=`${model}:${normalized}`;

          if(!models.has(key))
            models.set(key,new Set());

          models.get(key).add(record.id);
        }
      }
    }

    if(!this.ready){
      this.runtimeIds=ids;
      this.runtimeModels=models;
      this.runtimeReady=true;
    }

    return this;
  }

  async build() {
    const manifest=await this.read('manifest.json');
    if(manifest.schemaVersion!==1 || !Array.isArray(manifest.shards)) throw Error('Invalid manifest');
    const taxonomy=await this.read(manifest.taxonomy);
    if(taxonomy.schemaVersion!==1 || !taxonomy.categories) throw Error('Invalid taxonomy');
    const ids=new Map(), names=new Map(), models=new Map(), categories=new Map(), canonical=new Set(), files=new Set();
    const add=(map,key,id)=>{if(!key)return; if(!map.has(key))map.set(key,new Set());map.get(key).add(id);};
    for(const shard of manifest.shards){
      if(files.has(shard.file) || !Object.hasOwn(taxonomy.categories,shard.category)) throw Error('Invalid shard category or duplicate file');
      files.add(shard.file);
      const idPattern = new RegExp(
        '^'+shard.category.toUpperCase()+'-[0-9]{6}$'
      );
      const validSubcategories = new Set(
        taxonomy.categories[shard.category].subcategories
      );
      const rows=await this.read(shard.file);
      if(!Array.isArray(rows)||rows.length!==shard.count)throw Error('Invalid shard count');
      for(const r of rows){
        if(typeof r.id!=='string'||ids.has(r.id)||r.category!==shard.category||!r.name?.en||!r.name?.es)throw Error('Invalid catalog record');
        if(!idPattern.test(r.id) || !validSubcategories.has(r.subcategory)) throw Error('Invalid taxonomy record');
        for(const lang of ['en','es']) {
          const label = r.name[lang];
          const aliases = r.aliases?.[lang];

          if(typeof label!=='string' || !Array.isArray(aliases))
            throw Error('Invalid labels');

          const normalized = normalizeLabel(label);

          if(!normalized) throw Error('Invalid labels');

          const key=`${lang}:${r.category}:${r.subcategory}:${normalized}`;

          if(canonical.has(key)) throw Error('Duplicate canonical name');

          canonical.add(key);
          add(names,normalized,r.id);

          for(const alias of aliases){
            if(typeof alias!=='string') throw Error('Invalid labels');

            const normalizedAlias=normalizeLabel(alias);

            if(!normalizedAlias) throw Error('Invalid labels');

            add(names,normalizedAlias,r.id);
          }
        }
        for(const [model,labels] of Object.entries(r.modelMappings??{})){
          if(!Array.isArray(labels)) throw Error('Invalid model mapping');

          for(const label of labels){
            if(typeof label!=='string') throw Error('Invalid model mapping');

            const normalized=normalizeLabel(label);

            if(!normalized) throw Error('Invalid model mapping');

            add(models,`${model}:${normalized}`,r.id);
          }
        }
        ids.set(r.id,r); add(categories,r.category,r.id); add(categories,`${r.category}/${r.subcategory}`,r.id);
      }
    }
    if(ids.size!==manifest.count)throw Error('Invalid total count');
    this.taxonomy=taxonomy;this.byCategory=categories;this.byId=ids;this.byName=names;this.byModel=models;this.ready=true;
    this.runtimeIds.clear();
    this.runtimeModels.clear();
    this.clearCategoryCache();
    this.categoryMetadataPromise=null;
    return this;
  }
  list(category,subcategory){return [...(this.byCategory.get(subcategory?`${category}/${subcategory}`:category)??[])].map(id=>this.get(id));}
  get(id){return this.byId.get(id)??null;}
  find(label){return [...(this.byName.get(normalizeLabel(label))??[])].map(id=>this.get(id));}
  match(model,label){
    const models=this.ready?this.byModel:this.runtimeModels;
    const records=this.ready?this.byId:this.runtimeIds;
    const ids=models.get(`${model}:${normalizeLabel(label)}`);

    return ids?.size===1
      ? records.get(ids.values().next().value)??null
      : null;
  }
}
