self.onmessage=async({data:{image,labels}})=>{
 let model;
 try{
  self.postMessage({type:'progress',message:'Loading experimental model…'});
  const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
  env.allowLocalModels=false;env.useBrowserCache=true;env.backends.onnx.wasm.numThreads=1;
  model=await pipeline('zero-shot-object-detection','onnx-community/owlvit-base-patch32-ONNX',{revision:'4cba1467c378f89779ae66c7eff8f0f64985a0e3',device:'wasm',dtype:'q8',progress_callback:e=>{if(Number.isFinite(e.progress))self.postMessage({type:'progress',message:`Loading ${Math.round(e.progress)}%`});}});
  self.postMessage({type:'progress',message:'Analyzing snapshot…'});
  const rows=await model(image,labels,{threshold:0.1,top_k:10,percentage:false});
  await model.dispose();model=null;
  self.postMessage({type:'result',rows});
 }catch(e){self.postMessage({type:'error',message:String(e?.message??e)});}
 finally{if(model)try{await model.dispose();}catch{}}
};
