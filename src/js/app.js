import {Tracker} from './vision/tracking-engine.js';
const objectTracker=new Tracker(), faceTracker=new Tracker();
import {loadFaceDetector} from './vision/face-detector.js';
import {loadDetector} from './vision/object-detector.js';
import {drawDetections} from './vision/detection-overlay.js';
import {openCamera, closeCamera} from './camera.js';
import {render, PROFILES, sourceCrop} from './ascii-engine.js';
const $ = id => document.getElementById(id);
const video = $('video'), canvas = $('output'), toggle = $('toggle');
let active = false, busy = false, facing = 'environment', frame = 0, last = 0, mode = 'rgb', generation = 0;
let zoom = 1;
let aiEnabled=false, aiEpoch=0, inferenceBusy=false, lastScan=-Infinity, detections=[], detectedAt=0;
const scanCanvas=document.createElement('canvas');
const scanContext=scanCanvas.getContext('2d');
function resizeScan(c,w,h,scale){
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  if(c.width!==width)c.width=width;
  if(c.height!==height)c.height=height;
}
function resetScan(){objectTracker.reset();aiEpoch++;detections=[];detectedAt=0;lastScan=-Infinity;}
async function scan(t){
  if(!aiEnabled||!active||inferenceBusy||faceBusy||t-lastScan<350||video.readyState<2||!video.videoWidth) return;
  inferenceBusy=true;lastScan=t;const epoch=aiEpoch;
  try {
    const model=await loadDetector();
    if(epoch!==aiEpoch||!active||!aiEnabled)return;
    const vw=video.videoWidth,vh=video.videoHeight,scale=Math.min(1,640/Math.max(vw,vh));
    resizeScan(scanCanvas,vw,vh,scale);
    scanContext.drawImage(video,0,0,scanCanvas.width,scanCanvas.height);
    const result=await model.detect(scanCanvas,12,0.55);
    if(epoch!==aiEpoch||!active||!aiEnabled||vw!==video.videoWidth||vh!==video.videoHeight)return;
    const sx=vw/scanCanvas.width,sy=vh/scanCanvas.height;
    detections=result.map(d=>({...d,bbox:d.bbox.map((v,i)=>v*(i%2?sy:sx))}));detectedAt=performance.now();objectTracker.update(detections,detectedAt);
    $('ai-scan').textContent=`AI Scan (${detections.length})`;
  } catch(error){if(epoch===aiEpoch){aiEnabled=false;resetScan();$('ai-scan').setAttribute('aria-pressed','false');$('ai-scan').textContent='AI retry';notifyPhoto('AI unavailable — retry scan');}}
  finally{inferenceBusy=false;}
}
$('ai-scan').onclick=()=>{
  aiEnabled=!aiEnabled;resetScan();$('ai-scan').setAttribute('aria-pressed',String(aiEnabled));
  $('ai-scan').textContent=aiEnabled?'AI loading':'AI Scan';
};
let faceEnabled=false, faceEpoch=0, faceBusy=false, faceLast=-Infinity, faces=[], facesAt=0;
const faceCanvas=document.createElement('canvas'), faceContext=faceCanvas.getContext('2d');
function resetFaces(){faceTracker.reset();faceEpoch++;faces=[];facesAt=0;faceLast=-Infinity;}
async function scanFaces(t){
  if(!faceEnabled||!active||faceBusy||inferenceBusy||t-faceLast<450||video.readyState<2||!video.videoWidth)return;
  faceBusy=true;faceLast=t;const epoch=faceEpoch;
  try{
    const model=await loadFaceDetector();
    if(epoch!==faceEpoch||!active||!faceEnabled)return;
    const vw=video.videoWidth,vh=video.videoHeight,scale=Math.min(1,640/Math.max(vw,vh));
    resizeScan(faceCanvas,vw,vh,scale);
    faceContext.drawImage(video,0,0,faceCanvas.width,faceCanvas.height);
    const result=model.detect(faceCanvas);
    if(epoch!==faceEpoch||!active||!faceEnabled)return;
    const sx=vw/faceCanvas.width,sy=vh/faceCanvas.height;
    faces=result.detections.filter(d=>d.boundingBox&&Number.isFinite(d.categories?.[0]?.score)).map(d=>{const b=d.boundingBox;return {class:'face',score:d.categories[0].score,bbox:[b.originX*sx,b.originY*sy,b.width*sx,b.height*sy]};});
    facesAt=performance.now();faceTracker.update(faces,facesAt);$('face-scan').textContent=`Face (${faces.length})`;
  }catch(error){if(epoch===faceEpoch){faceEnabled=false;resetFaces();$('face-scan').setAttribute('aria-pressed','false');$('face-scan').textContent='Face retry';notifyPhoto('Face detector unavailable — retry');}}
  finally{faceBusy=false;}
}
$('face-scan').onclick=()=>{faceEnabled=!faceEnabled;resetFaces();$('face-scan').setAttribute('aria-pressed',String(faceEnabled));$('face-scan').textContent=faceEnabled?'Face loading':'Face Scan';};
const exposure = {offset:0, elapsed:40};
let hasFrame = false, saving = false, messageTimer;
function sync() {
  $('photo').disabled = !active || busy || !hasFrame || saving;
  toggle.setAttribute('aria-label', active ? 'Stop camera' : 'Start camera');
  toggle.setAttribute('aria-pressed', String(active));
  toggle.disabled = busy;
  $('flip').disabled = busy;
  $('placeholder').hidden = active;
}
function tick(t) {
  if (!active) return;
  const quality = $('quality').value;
  if (t-last >= 1000 / PROFILES[quality].fps) {
    exposure.elapsed = last ? t-last : 40;
    const rendered = render(video, canvas, {quality, zoom, exposure:$('auto-exposure').checked ? exposure : null, edges:+$('edges').value, columns:+$('density').value, mode, brightness:+$('brightness').value, contrast:+$('contrast').value});
    if(rendered) drawDetections(canvas,[...(aiEnabled && t-detectedAt<1500?objectTracker.frame(t):[]),...(faceEnabled && t-facesAt<1500?faceTracker.frame(t):[])],sourceCrop(video.videoWidth,video.videoHeight,zoom),t);
    if (!hasFrame && rendered) { hasFrame = true; sync(); }
    if(rendered) $('exposure-value').textContent = $('auto-exposure').checked ? `${exposure.offset >= 0 ? '+' : ''}${Math.round(exposure.offset)}` : 'Off';
    last = t;
  }
  if(aiEnabled && faceEnabled){
    if(lastScan<=faceLast){void scan(t);void scanFaces(t);}
    else {void scanFaces(t);void scan(t);}
  } else {void scan(t);void scanFaces(t); }
  frame = requestAnimationFrame(tick);
}
function stop() {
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
  canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  $('status').textContent = 'Camera off';
  sync();
}
async function start() {
  if (busy) return;
  stop();
  const token = generation;
  busy = true; sync();
  $('status').textContent = 'Waiting for camera permission…';
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera requires HTTPS or localhost.');
    const stream = await openCamera(video, facing);
    if (token !== generation) { stream.getTracks().forEach(t=>t.stop()); closeCamera(video); return; }
    active = true;
    stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(token===generation){stop();$('status').textContent='Camera disconnected';}},{once:true}));
    $('status').textContent = 'Camera active';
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
function setZoom(value) {
  if (!Number.isFinite(value)) return;
  zoom = Math.round(Math.max(1,Math.min(5,value))*10)/10;
  $('zoom').value = String(zoom);
  $('zoom-value').textContent = `${zoom.toFixed(1)}x`;
  document.querySelectorAll('[data-zoom]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.zoom===zoom)));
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
$('flip').onclick = () => { facing = facing === 'environment' ? 'user' : 'environment'; if(active) start(); else $('status').textContent = facing === 'user' ? 'Front camera selected' : 'Rear camera selected'; };
document.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => { mode = button.dataset.mode; document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button))); });
$('settings').onclick = () => { $('panel').hidden = !$('panel').hidden; $('settings').setAttribute('aria-expanded',String(!$('panel').hidden)); };
$('full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if ($('app').requestFullscreen) await $('app').requestFullscreen(); else $('app').classList.toggle('immersive'); } catch { $('app').classList.toggle('immersive'); } };
window.addEventListener('keydown', e => { if(e.key === 'Escape') { $('panel').hidden = true; $('settings').setAttribute('aria-expanded','false'); $('app').classList.remove('immersive'); } });
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||busy))stop();});
sync();
