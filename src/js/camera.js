export async function openCamera(video, facing, deviceId = '') {
  const constraints = {width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}};
  if(deviceId) constraints.deviceId = {exact:deviceId};
  else constraints.facingMode = {ideal:facing};
  const stream = await navigator.mediaDevices.getUserMedia({audio:false,video:constraints});
  try { video.srcObject=stream; await video.play(); return stream; }
  catch(error) { stream.getTracks().forEach(t=>t.stop()); if(video.srcObject===stream) video.srcObject=null; throw error; }
}
export function closeCamera(video) {
  video.srcObject?.getTracks().forEach(t=>t.stop()); video.srcObject=null;
}
export async function inspectCamera(stream) {
  const track=stream.getVideoTracks()[0];
  const settings=track?.getSettings?.() || {};
  const caps=track?.getCapabilities?.() || {};
  const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
  const z=caps.zoom;
  return {devices,deviceId:settings.deviceId,width:settings.width,height:settings.height,facing:settings.facingMode,zoom:z && Number.isFinite(z.min) && Number.isFinite(z.max)?{min:z.min,max:z.max,step:z.step}:null};
}
