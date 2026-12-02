import {openCamera, closeCamera} from './camera.js';
import {render} from './ascii-engine.js';
const $ = id => document.getElementById(id);
const video = $('video'), canvas = $('output'), toggle = $('toggle');
let active = false, busy = false, facing = 'environment', frame = 0, last = 0, mode = 'rgb', generation = 0;
function sync() {
  toggle.setAttribute('aria-label', active ? 'Stop camera' : 'Start camera');
  toggle.setAttribute('aria-pressed', String(active));
  toggle.disabled = busy;
  $('flip').disabled = busy;
  $('placeholder').hidden = active;
}
function tick(t) {
  if (!active) return;
  if (t-last >= 33) {
    render(video, canvas, {columns:+$('density').value, mode, brightness:+$('brightness').value, contrast:+$('contrast').value});
    last = t;
  }
  frame = requestAnimationFrame(tick);
}
function stop() {
  generation++;
  active = false;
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
    $('status').textContent = 'Camera active';
    frame = requestAnimationFrame(tick);
  } catch (e) { stop(); $('status').textContent = e.message; }
  finally { busy = false; sync(); }
}
toggle.onclick = () => active ? stop() : start();
$('flip').onclick = () => { facing = facing === 'environment' ? 'user' : 'environment'; if(active) start(); else $('status').textContent = facing === 'user' ? 'Front camera selected' : 'Rear camera selected'; };
document.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => { mode = button.dataset.mode; document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button))); });
$('settings').onclick = () => { $('panel').hidden = !$('panel').hidden; $('settings').setAttribute('aria-expanded',String(!$('panel').hidden)); };
$('full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if ($('app').requestFullscreen) await $('app').requestFullscreen(); else $('app').classList.toggle('immersive'); } catch { $('app').classList.toggle('immersive'); } };
window.addEventListener('keydown', e => { if(e.key === 'Escape') { $('panel').hidden = true; $('settings').setAttribute('aria-expanded','false'); $('app').classList.remove('immersive'); } });
window.addEventListener('pagehide', stop);
sync();
