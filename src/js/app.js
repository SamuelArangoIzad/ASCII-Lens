import {profileDefaults,specialize} from './vision/recognition-profiles.js';
import {fuseDetections} from './vision/detection-fusion.js';
import {ObjectCatalog} from './vision/object-catalog.js';
import {searchCategory,suggestCatalog} from './vision/catalog-candidates.js';
import {selectCandidates} from './vision/semantic-candidates.js';
import {prompts,cleanDeep} from './vision/deep-scan.js';
import {modelRegistry} from './vision/model-registry.js';
import {annotateDetection,regionalIdentity} from './vision/coco-identity.js';
import {MobileBudget} from './core/mobile-budget.js';
const mobileBudget=new MobileBudget({cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,coarse:globalThis.matchMedia?.('(pointer: coarse)').matches});
let lastRaf=0;
import {Watchdog} from './core/watchdog.js';
const watchdog=new Watchdog();
let watchdogEvents=0;
import {AsciiWorkerClient} from './core/ascii-worker-client.js';
const asciiWorker=new AsciiWorkerClient();
import {VisionScheduler} from './core/scheduler.js';
import {Profiler} from './core/profiler.js';
import {AdaptivePerformance} from './vision/adaptive-performance.js';
import {modelPolicy,detailSlots} from './vision/model-policy.js';
import {cleanDetections,DetailConfirmation} from './vision/detection-precision.js';
const confirmation=new DetailConfirmation();
import {proposals,regionalDetection,overlapsExisting} from './vision/region-proposals.js';
import {loadClassifier,classifyRegion} from './vision/extended-classifier.js';
import {Tracker} from './vision/tracking-engine.js';
const objectTracker=new Tracker(), faceTracker=new Tracker();
import {loadFaceDetector} from './vision/face-detector.js';
import {loadDetector} from './vision/object-detector.js';
import {drawDetections} from './vision/detection-overlay.js';
import {openCamera, closeCamera, inspectCamera} from './camera.js';
import {render, PROFILES, sourceCrop} from './ascii-engine.js';
const elements=new Map();
const $ = id => {if(!elements.has(id))elements.set(id,document.getElementById(id));return elements.get(id);};
const profiler=new Profiler();
const scheduler=new VisionScheduler({onError:error=>console.error("Vision scheduler",error)});
let profiling=false, previousFrame=0, previousRender=0, observer=null, heartbeat=0, lastBeat=0;
const metric=(name,start)=>{if(profiling)profiler.sample(name,performance.now()-start);};
const video = $('video'), canvas = $('output'), toggle = $('toggle');
let hudFrames=0,hudStart=0;
let renderAverage=0, renderSamples=0, renderPressure=0, recovery=0, lastVideoTime=-1, lastExposureUpdate=0;
let active = false, busy = false, facing = 'environment', frame = 0, last = 0, mode = 'rgb', generation = 0;
let zoom = 1, selectedDevice = "";
let cameraInfo = null, wide = false, normalDevice = "", nativeWide = false;
const wideButton = document.querySelector('[data-zoom="0.5"]');
const wideDevice = () => cameraInfo?.devices.find(d => d.deviceId && d.deviceId!==cameraInfo.deviceId && /ultra[ -]?wide|ultra[ -]?gran angular|0[.,]5x/i.test(d.label));
function canWide(){return !!(cameraInfo && (cameraInfo.facing || facing)!=='user' && (cameraInfo.zoom?.min <= 0.5 && cameraInfo.zoom?.max >= 0.5 || wideDevice()));}
function showZoom(){
  $('zoom-value').textContent = wide ? "0.5x" : `${zoom.toFixed(1)}x`;
  document.querySelectorAll('[data-zoom]').forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.zoom === (wide ? 0.5 : zoom))));
}
let aiEnabled=false, aiEpoch=0, inferenceBusy=false, lastScan=-Infinity, detections=[], detectedAt=0;
let lastDetail=-Infinity, detailEpoch=0, regionStep=0, regional=[], detailCycle=0;
$('extended-ai').onchange=()=>{if(!$('extended-ai').checked)$('regional-ai').checked=false;detailEpoch++;lastDetail=-Infinity;resetScan();$('extended-status').textContent=$('extended-ai').checked?'Extended AI ready — enable AI Scan':'Extended AI off';};
$('regional-ai').onchange=()=>{detailEpoch++;resetScan();if($('regional-ai').checked){$('extended-ai').checked=true;$('extended-status').textContent='Extended AI ready — enable AI Scan';}};
const adaptive=new AdaptivePerformance();
const budget=()=>{
  const mobile=mobileBudget.settings($('quality').value,renderPressure);
  const enabled=$('adaptive-ai').checked;
  return modelPolicy(adaptive.settings(mobile.quality,enabled),{
    enabled,mobileLevel:mobile.level,object:aiEnabled,face:faceEnabled,
    extended:$('extended-ai').checked,regional:$('regional-ai').checked
  });
};
function reportBudget(){const b=budget();$('adaptive-status').textContent=`${['Full','Reduced','Economy'][b.level]} · ${b.objectSize}px · ${b.objectInterval}ms`;}
$('adaptive-ai').onchange=()=>{adaptive.reset();reportBudget();};
const scanCanvas=document.createElement('canvas');
const scanContext=scanCanvas.getContext('2d');
function resizeScan(c,w,h,scale){
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  if(c.width!==width)c.width=width;
  if(c.height!==height)c.height=height;
}
function resetScan(){scheduler.invalidate();confirmation.reset();regional=[];regionStep=0;detailCycle=0;lastDetail=-Infinity;objectTracker.reset();aiEpoch++;detections=[];detectedAt=0;lastScan=-Infinity;}
const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0));
async function scan(t){
  if(!aiEnabled||!active||inferenceBusy||faceBusy||t-lastScan<budget().objectInterval||video.readyState<2||!video.videoWidth) return;
  inferenceBusy=true;lastScan=t;const epoch=aiEpoch;const b=budget();let measured,objectLease,classifierLease;
  try {
    const loadAt=performance.now(); objectLease=await modelRegistry.acquire('coco_ssd'); const model=objectLease.model; metric('objectLoad',loadAt);
    if(epoch!==aiEpoch||!active||!aiEnabled)return;
    measured=performance.now();
    const vw=video.videoWidth,vh=video.videoHeight,scale=Math.min(1,b.objectSize/Math.max(vw,vh));
    const previousSize=`${scanCanvas.width}x${scanCanvas.height}`;
    resizeScan(scanCanvas,vw,vh,scale);
    if(previousSize!==`${scanCanvas.width}x${scanCanvas.height}`){confirmation.reset();regional=[];}
    scanContext.drawImage(video,0,0,scanCanvas.width,scanCanvas.height);
    const detectAt=performance.now(); const result=cleanDetections(await model.detect(scanCanvas,20,0.55),scanCanvas.width,scanCanvas.height); metric('objectDetect',detectAt);
    if(epoch!==aiEpoch||!active||!aiEnabled)return;
    await yieldUI();
    if($('extended-ai').checked && t-lastDetail>=b.detailInterval && epoch===aiEpoch){
      lastDetail=t;const de=detailEpoch;
      try{
        $('extended-status').textContent='Extended AI loading / scanning';
        const loadAt=performance.now(); classifierLease=await modelRegistry.acquire('mobilenet'); const classifier=classifierLease.model; metric('classifierLoad',loadAt);
        if(epoch!==aiEpoch||de!==detailEpoch||!active)return;
        const candidates=result.filter(d=>d.class!=='person').sort((a,b)=>b.score-a.score).slice(0,detailSlots(b.detailBudget,$('regional-ai').checked,detailCycle++));
        for(const d of candidates){
          await yieldUI();
          if(epoch!==aiEpoch||de!==detailEpoch||!active)return;
          const classifyAt=performance.now(); const detail=await classifyRegion(classifier,scanCanvas,d.bbox); metric('classification',classifyAt);
          if(epoch!==aiEpoch||de!==detailEpoch||!active)return;
          if(detail&&confirmation.observe({...d,...detail},performance.now()))Object.assign(d,detail);
        }
        if($('regional-ai').checked&&b.detailBudget>candidates.length){
          const found=[];
          for(const bbox of proposals(result,scanCanvas.width,scanCanvas.height,regionStep).slice(0,Math.max(0,b.detailBudget-candidates.length))){
            await yieldUI();
          if(epoch!==aiEpoch||de!==detailEpoch||!active)return;
          const classifyAt=performance.now(); const detail=await classifyRegion(classifier,scanCanvas,bbox); metric('classification',classifyAt);
            if(epoch!==aiEpoch||de!==detailEpoch||!active)return;
            const identity=regionalIdentity(detail);
            const candidate=identity?regionalDetection(detail,bbox):null;
            const d=candidate?{...candidate,...identity}:null;
            if(d&&confirmation.observe(d,performance.now()))found.push(d);
          }
          regionStep+=2;
          regional=found.map(d=>({...d,until:performance.now()+2400}));
        }
        $('extended-status').textContent='Extended AI active';
      }catch(error){if(de===detailEpoch&&epoch===aiEpoch){$('extended-ai').checked=false;$('regional-ai').checked=false;regional=[];$('extended-status').textContent='Extended AI unavailable — enable to retry';}}
    }
    if(epoch!==aiEpoch||!active||!aiEnabled||vw!==video.videoWidth||vh!==video.videoHeight)return;
    if($('extended-ai').checked&&$('regional-ai').checked)result.push(...regional.filter(d=>d.until>performance.now()));
    const sx=vw/scanCanvas.width,sy=vh/scanCanvas.height;
    detections=fuseDetections(result.map(d=>({...annotateDetection(d),bbox:d.bbox.map((v,i)=>v*(i%2?sy:sx))})),vw,vh);detectedAt=performance.now();objectTracker.update(detections,detectedAt);
    $('ai-scan').textContent=`AI Scan (${detections.length})`;
  } catch(error){if(epoch===aiEpoch){aiEnabled=false;resetScan();$('ai-scan').setAttribute('aria-pressed','false');$('ai-scan').textContent='AI retry';notifyPhoto('AI unavailable — retry scan');}}
  finally{classifierLease?.release();objectLease?.release();if(document.hidden)void modelRegistry.releaseIdle();if(measured!==undefined&&epoch===aiEpoch){adaptive.observe(performance.now()-measured);reportBudget();}if(epoch===aiEpoch)lastScan=performance.now();inferenceBusy=false;if(!active){scanCanvas.width=1;scanCanvas.height=1;}}
}
$('ai-scan').onclick=()=>{
  aiEnabled=!aiEnabled;resetScan();
  $('ai-scan').setAttribute('aria-pressed',String(aiEnabled));
  $('ai-scan').textContent=aiEnabled?'AI loading':'AI Scan';
};
let faceEnabled=false, faceEpoch=0, faceBusy=false, faceLast=-Infinity, faces=[], facesAt=0;
const faceCanvas=document.createElement('canvas'), faceContext=faceCanvas.getContext('2d');
function resetFaces(){scheduler.invalidate();faceTracker.reset();faceEpoch++;faces=[];facesAt=0;faceLast=-Infinity;}
async function scanFaces(t){
  if(!faceEnabled||!active||faceBusy||inferenceBusy||t-faceLast<budget().faceInterval||video.readyState<2||!video.videoWidth)return;
  faceBusy=true;faceLast=t;const epoch=faceEpoch;let measured,faceLease;
  try{
    const loadAt=performance.now(); faceLease=await modelRegistry.acquire('blazeface'); const model=faceLease.model; metric('faceLoad',loadAt);
    if(epoch!==faceEpoch||!active||!faceEnabled)return;
    const vw=video.videoWidth,vh=video.videoHeight,scale=Math.min(1,budget().faceSize/Math.max(vw,vh));
    resizeScan(faceCanvas,vw,vh,scale);
    faceContext.drawImage(video,0,0,faceCanvas.width,faceCanvas.height);
    const detectAt=performance.now(); measured=detectAt; const result=model.detect(faceCanvas); metric('faceDetect',detectAt);
    if(epoch!==faceEpoch||!active||!faceEnabled)return;
    const sx=vw/faceCanvas.width,sy=vh/faceCanvas.height;
    faces=result.detections.filter(d=>d.boundingBox&&Number.isFinite(d.categories?.[0]?.score)).map(d=>{const b=d.boundingBox;return {class:'face',score:d.categories[0].score,bbox:[b.originX*sx,b.originY*sy,b.width*sx,b.height*sy]};});
    facesAt=performance.now();faceTracker.update(faces,facesAt);$('face-scan').textContent=`Face (${faces.length})`;
  }catch(error){if(epoch===faceEpoch){faceEnabled=false;resetFaces();$('face-scan').setAttribute('aria-pressed','false');$('face-scan').textContent='Face retry';notifyPhoto('Face detector unavailable — retry');}}
  finally{faceLease?.release();if(document.hidden)void modelRegistry.releaseIdle();if(epoch===faceEpoch&&measured!==undefined){adaptive.observe(performance.now()-measured);reportBudget();}if(epoch===faceEpoch)faceLast=performance.now();faceBusy=false;if(!active){faceCanvas.width=1;faceCanvas.height=1;}}
}
$('face-scan').onclick=()=>{faceEnabled=!faceEnabled;resetFaces();$('face-scan').setAttribute('aria-pressed',String(faceEnabled));$('face-scan').textContent=faceEnabled?'Face loading':'Face Scan';};
const exposure = {offset:0, elapsed:40};
let hasFrame = false, saving = false, messageTimer;
function sync() {
  deepSync();
  $('photo').disabled = !active || busy || !hasFrame || saving;
  toggle.setAttribute('aria-label', active ? 'Stop camera' : 'Start camera');
  toggle.setAttribute('aria-pressed', String(active));
  toggle.disabled = busy;
  $('flip').disabled = busy;
  $('camera-device').disabled = busy || !active;
  $('placeholder').hidden = active;
  wideButton.disabled = busy || !active || (!wide && !canWide());
  wideButton.title = wideButton.disabled ? 'Ultra wide unavailable' : 'Ultra wide camera';
}
let deepRequest=null,deepRunning=false,deepEpoch=0,deepModel=null;
function deepSync(){ $('deep-run').disabled=!active||busy||deepRunning||!!deepRequest||!hasFrame; $('deep-cancel').disabled=!deepRequest&&!deepRunning&&$('deep-preview').hidden; }
function clearDeep(){deepEpoch++;deepRequest=null;deepModel?.cancel();$('deep-preview').hidden=true;$('deep-preview').width=1;$('deep-preview').height=1;$('deep-results').textContent='';$('deep-status').textContent='Experimental — off';deepSync();}
$('deep-cancel').onclick=clearDeep;
const semanticCatalog=new ObjectCatalog();
let semanticEpoch=0,semanticMatches=[];
function invalidateSemantic(){semanticEpoch++;semanticMatches=[];$('semantic-results').replaceChildren();$('semantic-add').disabled=true;}
$('semantic-category').onchange=invalidateSemantic;
$('semantic-query').oninput=invalidateSemantic;
$('semantic-search').onclick=async()=>{
 invalidateSemantic();const token=semanticEpoch;
 $('semantic-status').textContent='Searching catalog…';
 try{const rows=await searchCategory(semanticCatalog,$('semantic-category').value,$('semantic-query').value);if(token!==semanticEpoch)return;semanticMatches=rows;
 $('semantic-results').replaceChildren(...rows.map((r,i)=>new Option(`${r.name.en} / ${r.name.es} · ${r.id}`,String(i))));
 $('semantic-add').disabled=!rows.length;$('semantic-status').textContent=`${rows.length} matches — review meaning before use`;
 }catch(e){if(token===semanticEpoch)$('semantic-status').textContent='Catalog unavailable — retry';}
};
$('semantic-add').onclick=()=>{const r=semanticMatches[Number($('semantic-results').value)];if(!r)return;const names=[...new Set($('deep-labels').value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];const name=r.name.en.trim().toLowerCase();if(!names.includes(name))names.push(name);if(names.length>4){$('semantic-status').textContent='Remove an existing name first (maximum 4)';return;}$('deep-labels').value=names.join(', ');$('semantic-status').textContent='Candidate added — not a detection';};
$('deep-profile').onchange=()=>{semanticEpoch++;$('deep-status').textContent='Profile selected — apply or suggest candidates';};
$('deep-labels').addEventListener('input',()=>{semanticEpoch++;});
$('deep-profile-apply').onclick=()=>{
 semanticEpoch++;const profile=$('deep-profile').value;
 if(profile==='automatic'){void $('deep-suggest').onclick();return;}
 $('deep-labels').value=profileDefaults(profile).join(', ');
 $('deep-status').textContent='Profile hypotheses — review before analysis';
};
$('deep-suggest').onclick=async()=>{
 const profile=$('deep-profile').value;
 if(profile!=='automatic'){
  const token=++semanticEpoch,epoch=aiEpoch,stamp=detectedAt,original=$('deep-labels').value;
  const recent=active&&aiEnabled?detections:[];
  let labels=profileDefaults(profile);
  try{labels=await specialize(semanticCatalog,profile,recent,performance.now()-stamp);}catch(e){console.warn('Profile context unavailable',e);}
  if(token!==semanticEpoch||epoch!==aiEpoch||$('deep-profile').value!==profile||$('deep-labels').value!==original)return;
  if(performance.now()-stamp>1500)labels=profileDefaults(profile);
  $('deep-labels').value=labels.join(', ');$('deep-status').textContent='Profile hypotheses — review before analysis';return;
 }

 const token=++semanticEpoch,epoch=aiEpoch,stamp=detectedAt,original=$('deep-labels').value;
 const base=selectCandidates(detections,performance.now()-stamp);
 if(!active||!aiEnabled||!base.length){$('deep-status').textContent='No recent AI detections — use manual names or enable AI Scan';return;}
 let suggestions=base;try{suggestions=await suggestCatalog(semanticCatalog,detections,performance.now()-stamp);}catch(e){console.warn('Catalog suggestions unavailable',e);}
 if(token!==semanticEpoch||epoch!==aiEpoch||!active||!aiEnabled||$('deep-labels').value!==original||performance.now()-stamp>1500)return;
 $('deep-labels').value=suggestions.join(', ');$('deep-status').textContent='Suggested candidates — review before analysis';
};
$('deep-run').onclick=()=>{
 if(!active||busy||deepRunning||deepRequest||!hasFrame)return;
 try{
  const labels=prompts($('deep-labels').value);
  const c=$('deep-preview');resizeScan(c,video.videoWidth,video.videoHeight,Math.min(1,960/Math.max(video.videoWidth,video.videoHeight)));
  c.getContext('2d').drawImage(video,0,0,c.width,c.height);c.hidden=false;
  deepRequest={image:c.toDataURL('image/jpeg',0.9),labels,w:c.width,h:c.height,epoch:++deepEpoch};
  $('deep-results').textContent='';$('deep-status').textContent='Waiting for current inference…';deepSync();
 }catch(e){$('deep-status').textContent=String(e.message??e);}
};
async function runDeep(){
 const req=deepRequest;if(!req||!active)return;deepRequest=null;deepRunning=true;deepSync();let lease;
 try{
  lease=await modelRegistry.acquire('owlvit');deepModel=lease.model;
  if(req.epoch!==deepEpoch||!active)return;
  const start=performance.now();
  const rows=await deepModel.run(req.image,req.labels,m=>{if(req.epoch===deepEpoch)$('deep-status').textContent=m;});
  metric('deepScan',start);
  if(req.epoch!==deepEpoch||!active)return;
  const results=cleanDeep(rows,req.labels,req.w,req.h),ctx=$('deep-preview').getContext('2d');
  ctx.strokeStyle='#52d698';ctx.fillStyle='#52d698';ctx.lineWidth=3;ctx.font='16px sans-serif';
  for(const r of results){const [x,y,w,h]=r.bbox;ctx.strokeRect(x,y,w,h);ctx.fillText(r.label, x,Math.max(16,y));}
  $('deep-results').textContent=results.map(r=>`${r.label}: ${(r.score*100).toFixed(1)}%`).join('\n');
  $('deep-status').textContent=`${results.length} candidates · ${((performance.now()-start)/1000).toFixed(1)} s · experimental`;
 }catch(e){if(req.epoch===deepEpoch)$('deep-status').textContent='Deep Scan failed: '+String(e.message??e);}
 finally{deepModel=null;lease?.release();await modelRegistry.release('owlvit');deepRunning=false;deepSync();}
}
const visionReady=()=>active&&!busy&&!inferenceBusy&&!faceBusy&&video.readyState>=2&&video.videoWidth>0;
const visionJobs=[
  {kind:'deep',ready:()=>visionReady()&&!!deepRequest,run:runDeep},
  {kind:'object',ready:()=>visionReady()&&!deepRequest&&aiEnabled&&performance.now()-lastScan>=budget().objectInterval,run:scan},
  {kind:'face',ready:()=>visionReady()&&!deepRequest&&faceEnabled&&performance.now()-faceLast>=budget().faceInterval,run:scanFaces}
];
function tick(t) {
  if (!active) return;
  frame = requestAnimationFrame(tick);
  try {
  if(profiling){if(previousFrame)profiler.sample('rafGap',t-previousFrame);previousFrame=t;}
  if(lastRaf)mobileBudget.observe(t-lastRaf);lastRaf=t;
  const effective=mobileBudget.settings($('quality').value,renderPressure);
  const quality=effective.quality;
  const targetFps=Math.min(effective.fpsCap,Math.max(10,PROFILES[quality].fps-renderPressure*5));
  if (t-last >= 1000 / targetFps && video.currentTime!==lastVideoTime) {
    lastVideoTime=video.currentTime;
    exposure.elapsed = last ? t-last : 40;
    const renderAt=performance.now(), token=generation;
    const options={quality, zoom, exposure:$('auto-exposure').checked ? exposure : null, edges:+$('edges').value, columns:Math.max(1,Math.round(+$('density').value*[1,.8,.6][renderPressure])), mode, brightness:+$('brightness').value, contrast:+$('contrast').value};
    const crop=sourceCrop(video.videoWidth,video.videoHeight,zoom);
    const finish=(rendered,workerCost)=>{
      if(!active||token!==generation)return;
    if(profiling)profiler.sample('asciiRender',workerCost ?? (performance.now()-renderAt)); const hudAt=performance.now();
    if(rendered) watchdog.frame();
    if(rendered){
      const now=performance.now(),objects=aiEnabled&&now-detectedAt<1500?objectTracker.frame(now):[],visibleFaces=faceEnabled&&now-facesAt<1500?faceTracker.frame(now):[];
      const hudMode=$('hud-mode').value;
      drawDetections(canvas,[...objects,...visibleFaces],crop,now,{mode:hudMode});
      const out=$('hud-telemetry');out.hidden=hudMode==='off'||!(aiEnabled||faceEnabled);
      if(!hudStart)hudStart=now;hudFrames++;
      if(now-hudStart>=500){const fps=hudFrames*1000/(now-hudStart);out.textContent=`OBJ ${objects.length} · FACE ${visibleFaces.length} · ${fps.toFixed(0)} FPS`;hudFrames=0;hudStart=now;}
    }
    metric('hud',hudAt); if(profiling&&rendered){if(previousRender)profiler.sample('renderGap',t-previousRender);previousRender=t;}
    if (!hasFrame && rendered) { hasFrame = true; sync(); }
    if(rendered && t-lastExposureUpdate>=250) {lastExposureUpdate=t; $('exposure-value').textContent = $('auto-exposure').checked ? `${exposure.offset >= 0 ? '+' : ''}${Math.round(exposure.offset)}` : 'Off';}
    const cost=workerCost ?? (performance.now()-renderAt);renderAverage=renderSamples?renderAverage*.85+cost*.15:cost;renderSamples++;
    if(renderSamples>=8 && renderAverage>45 && renderPressure<2){renderPressure++;renderSamples=0;recovery=0;}
    else if(renderAverage<18){if(++recovery>=90&&renderPressure>0){renderPressure--;recovery=0;renderSamples=0;}}else recovery=0;
    };
    asciiWorker.check();
    if(!asciiWorker.submit(video,{...options,exposure:options.exposure?{...options.exposure}:null},data=>{
      if(!active||token!==generation)return;
      if(canvas.width!==data.image.width)canvas.width=data.image.width;
      if(canvas.height!==data.image.height)canvas.height=data.image.height;
      canvas.getContext('2d').drawImage(data.image,0,0);
      if(options.exposure&&data.exposure&&$('auto-exposure').checked)exposure.offset=data.exposure.offset;
      finish(true,data.cost);
    }))finish(render(video,canvas,options));
    last = t;
  }
  if(!busy && (aiEnabled||faceEnabled||deepRequest) && video.readyState>=2 && video.videoWidth){
    scheduler.dispatch(visionJobs);
  }
  } catch(error) { console.error("Render failure",error); asciiWorker.fail(); }
}
function stop(preserveWide = false) {
  clearDeep();
  hudFrames=hudStart=0;$('hud-telemetry').hidden=true;$('hud-telemetry').textContent='';
  watchdog.reset();
  mobileBudget.reset();lastRaf=0;
  asciiWorker.reset();
  previousFrame=previousRender=0;renderAverage=renderSamples=renderPressure=recovery=lastExposureUpdate=0;lastVideoTime=-1;
  cameraInfo = null;
  adaptive.reset();reportBudget();
  if(!preserveWide){ if(wide) selectedDevice=normalDevice; wide=false; nativeWide=false; showZoom(); }
  generation++;
  resetScan();
  resetFaces();
  if(faceEnabled) $('face-scan').textContent='Face waiting';
  if(aiEnabled) $('ai-scan').textContent='AI waiting';
  exposure.offset = 0;
  last = 0;
  $('exposure-value').textContent = '—';
  active = false;
  hasFrame = false;
  cancelAnimationFrame(frame);
  closeCamera(video);
  canvas.width=1;canvas.height=1;
  if(!inferenceBusy){scanCanvas.width=1;scanCanvas.height=1;}
  if(!faceBusy){faceCanvas.width=1;faceCanvas.height=1;}
  $('status').textContent = 'Camera off';
  $('camera-capabilities').textContent = 'Start camera to inspect capabilities';
  sync();
}
async function start(preserveWide = false) {
  if (busy) return;
  stop(preserveWide);
  const token = generation;
  busy = true; sync();
  $('status').textContent = 'Waiting for camera permission…';
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera requires HTTPS or localhost.');
    const stream = await openCamera(video, facing, selectedDevice);
    if (token !== generation) { stream.getTracks().forEach(t=>t.stop()); closeCamera(video); return; }
    active = true; watchdog.reset();
    stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(token===generation){stop();$('status').textContent='Camera disconnected';}},{once:true}));
    $('status').textContent = 'Camera active';
    void refreshDevices(stream, token);
    frame = requestAnimationFrame(tick);
  } catch (e) { stop(); $('status').textContent = e.message; }
  finally { busy = false; sync(); }
}
function notifyPhoto(message) {
  const notice = $('photo-message');
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { notice.hidden = true; }, 2500);
}
$('photo').onclick = async () => {
  if (!active || !hasFrame || saving) return;
  saving = true; sync();
  try {
    const snapshot = document.createElement('canvas');
    snapshot.width = canvas.width;
    snapshot.height = canvas.height;
    snapshot.getContext('2d').drawImage(canvas, 0, 0);
    const blob = await new Promise((resolve, reject) => snapshot.toBlob(b => b ? resolve(b) : reject(new Error('PNG export failed')), 'image/png'));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ascii-lens-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    const flash = $('photo-flash');
    flash.classList.remove('flash');
    void flash.offsetWidth;
    flash.classList.add('flash');
    notifyPhoto('PNG ready — check downloads');
  } catch (error) { notifyPhoto(error.message || 'Photo export failed'); }
  finally { saving = false; sync(); }
};
async function selectWide(){
  if(busy || !active || wide || !canWide()) return;
  const device=wideDevice(), track=video.srcObject?.getVideoTracks()[0];
  normalDevice=selectedDevice || cameraInfo.deviceId || "";
  if(cameraInfo.zoom?.min <= 0.5 && track){
    busy=true; sync(); const token=generation;
    try { await track.applyConstraints({advanced:[{zoom:0.5}]});
      if(token!==generation)return;
      if(Math.abs((track.getSettings().zoom ?? 1)-0.5)>0.05) throw Error("Zoom not applied");
      wide=true; nativeWide=true; zoom=1; $('zoom').value='1'; resetScan(); resetFaces(); showZoom();
    } catch { notifyPhoto("Native ultra wide unavailable"); } finally {busy=false;sync();}
    if(wide || !device || token!==generation)return;
  }
  if(device){wide=true; nativeWide=false; zoom=1; $('zoom').value='1'; selectedDevice=device.deviceId; showZoom(); await start(true);}
}
async function leaveWide(value){
  if(busy)return;
  wide=false; nativeWide=false; selectedDevice=normalDevice;
  setZoom(value); await start();
}
function setZoom(value) {
  if(busy)return;
  if(value===0.5){void selectWide();return;}
  if(wide){void leaveWide(value);return;}
  if (!Number.isFinite(value)) return;
  zoom = Math.round(Math.max(1,Math.min(5,value))*10)/10;
  $('zoom').value = String(zoom);
  showZoom();
}
$('zoom').addEventListener('input',e=>setZoom(+e.target.value));
document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>setZoom(+b.dataset.zoom));
const viewer=document.querySelector('.viewer'), pointers=new Map();
let pinch=null;
const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);};
viewer.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch') return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  viewer.setPointerCapture(e.pointerId);
  if(pointers.size===2) pinch={distance:Math.max(1,distance()),zoom};
});
viewer.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2 && pinch) setZoom(pinch.zoom*distance()/pinch.distance);
});
function releasePointer(e){pointers.delete(e.pointerId);pinch=pointers.size===2?{distance:Math.max(1,distance()),zoom}:null;}
for(const event of ['pointerup','pointercancel','lostpointercapture']) viewer.addEventListener(event,releasePointer);
viewer.addEventListener('wheel',e=>{if(!active||e.ctrlKey)return;e.preventDefault();setZoom(zoom+(e.deltaY<0?.1:-.1));},{passive:false});
$('auto-exposure').addEventListener('change',()=>{exposure.offset=0; $('exposure-value').textContent=$('auto-exposure').checked?'—':'Off';});
setZoom(1);
toggle.onclick = () => active ? stop() : start();
$('flip').onclick = () => { wide=false; nativeWide=false; showZoom(); selectedDevice = ''; facing = facing === 'environment' ? 'user' : 'environment'; if(active) start(); else $('status').textContent = facing === 'user' ? 'Front camera selected' : 'Rear camera selected'; };
document.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => { mode = button.dataset.mode; document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button))); });
$('settings').onclick = () => { $('panel').hidden = !$('panel').hidden; $('settings').setAttribute('aria-expanded',String(!$('panel').hidden)); };
$('full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if ($('app').requestFullscreen) await $('app').requestFullscreen(); else $('app').classList.toggle('immersive'); } catch { $('app').classList.toggle('immersive'); } };
window.addEventListener('keydown', e => { if(e.key === 'Escape') { $('panel').hidden = true; $('settings').setAttribute('aria-expanded','false'); $('app').classList.remove('immersive'); } });
window.addEventListener('pagehide', ()=>stop());
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(active||busy)stop();void modelRegistry.releaseIdle();}});
sync();reportBudget();
$('quality').addEventListener('change',reportBudget);

async function refreshDevices(stream, token) {
  try {
    const info = await inspectCamera(stream);
    if (token !== generation || !active) return;
    cameraInfo=info;
    sync();
    const select = $('camera-device');
    select.replaceChildren(new Option('Automatic', ''));
    info.devices.forEach((d,i) => { if(d.deviceId) select.add(new Option(d.label || `Camera ${i+1}`, d.deviceId)); });
    select.value = info.deviceId || '';
    $('camera-capabilities').textContent = `${info.devices.length} video devices · ${info.width || '?'} × ${info.height || '?'} · Native zoom: ${info.zoom ? `${info.zoom.min}–${info.zoom.max}` : 'not exposed'}`;
  } catch { if(token === generation) $('camera-capabilities').textContent = 'Camera capabilities unavailable'; }
}
$('camera-device').onchange = () => { wide=false; nativeWide=false; showZoom(); selectedDevice = $('camera-device').value; if(active) void start(); };

function profileSnapshot(){
  let memory=null;try{memory=globalThis.tf?.memory?.()??null;}catch{}
  const settings=video.srcObject?.getVideoTracks?.()[0]?.getSettings?.()??{};
  return {...profiler.report(),models:modelRegistry.snapshot(),modelPolicy:budget(),watchdogEvents,mobileBudget:mobileBudget.settings($('quality').value,renderPressure),camera:{width:settings.width,height:settings.height,frameRate:settings.frameRate},renderPressure,renderAverage,configuration:{deepRunning,deepPending:!!deepRequest,quality:$('quality').value,density:+$('density').value,mode,zoom,aiEnabled,faceEnabled,extended:$('extended-ai').checked,regional:$('regional-ai').checked,adaptive:$('adaptive-ai').checked,inferenceBusy,faceBusy},tensorflow:memory,longTaskSupported:!!observer};
}
$('profile-enable').onchange=()=>{
  profiling=$('profile-enable').checked;
  if(profiling){profiler.reset();previousFrame=previousRender=0;lastBeat=performance.now();
    try{if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){observer=new PerformanceObserver(list=>{for(const e of list.getEntries())profiler.sample('longTask',e.duration);});observer.observe({entryTypes:['longtask']});}}catch{observer=null;}
    heartbeat=setInterval(()=>{const now=performance.now();if(!document.hidden)profiler.sample('eventLoopDelay',Math.max(0,now-lastBeat-500));lastBeat=now;const r=profileSnapshot();const gap=r.metrics.renderGap?.meanMs;$('profile-status').textContent=`${gap?(1000/gap).toFixed(1):'—'} FPS · lag max ${r.metrics.eventLoopDelay?.maxMs??0} ms · tensors ${r.tensorflow?.numTensors??'—'}`;},500);
  }else{clearInterval(heartbeat);observer?.disconnect();observer=null;$('profile-status').textContent='Profiling paused — export available';}
};
$('panel').addEventListener('change',e=>{if(profiling&&e.target.id!=='profile-enable')profiler.event(e.target.id,e.target.type==='checkbox'?e.target.checked:e.target.value);});
for(const id of ['ai-scan','face-scan','flip','toggle'])$(id).addEventListener('click',()=>{if(profiling)profiler.event(id,{aiEnabled,faceEnabled,active});});
$('profile-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(profileSnapshot(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ASCII-Lens-profile.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

// Independent heartbeat while the page can still execute JavaScript.
setInterval(()=>{
  if(!active||document.hidden)return;
  asciiWorker.check();
  for(const event of watchdog.check({active,visionSince:deepRunning?null:scheduler.startedAt,ready:video.readyState>=2&&video.videoWidth>0})){
    watchdogEvents++;
    if(profiling)profiler.event('watchdog',event);
    if(event==='vision-timeout'){
      aiEnabled=false;faceEnabled=false;resetScan();resetFaces();
      for(const id of ['ai-scan','face-scan']){$(id).setAttribute('aria-pressed','false');$(id).textContent=id==='ai-scan'?'AI Scan':'Face Scan';}
      $('status').textContent='Vision stalled — reload if scan cannot restart';
    }else{
      asciiWorker.fail();lastVideoTime=-1;renderPressure=2;
      $('status').textContent='Render recovery — compatibility mode';
    }
  }
},1000);
