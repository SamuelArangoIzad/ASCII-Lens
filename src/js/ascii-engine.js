const sample = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1,1);
const ctx = sample.getContext('2d', {willReadFrequently:true});
const glyphs = ' .`^,:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$';
let lum = new Float32Array(0);
const paletteCache=new Map();
function cachedColor(mode,r,g,b,l){
  if(mode==='rgb')return paletteColor(mode,r,g,b,l);
  let colors=paletteCache.get(mode);if(!colors){colors=Array.from({length:256},(_,i)=>paletteColor(mode,0,0,0,i));paletteCache.set(mode,colors);}
  return colors[l];
}
const clamp = x => Math.max(0, Math.min(255, x));
// Preserve original modes; new palettes map luminance to colored phosphors.
export function paletteColor(mode,r,g,b,l) {
  const t=clamp(l)/255;
  const rgb=(a,b,c)=>`rgb(${Math.round(clamp(a))},${Math.round(clamp(b))},${Math.round(clamp(c))})`;
  switch(mode) {
    case 'rgb': return rgb(r,g,b);
    case 'matrix': return rgb(30,l,75);
    case 'amber': return rgb(255*t,190*t,65*t);
    case 'tactical': return rgb(145*t,235*t,240*t);
    case 'cyberpunk': {
      const mix=Math.max(0,Math.min(1,(t-.25)/.55));
      return rgb(t*(255-219*mix),t*(50+173*mix),t*(172+83*mix));
    }
    default: return rgb(l,l,l);
  }
}
export const PROFILES = Object.freeze({
  performance: {size:720, fps:20, maxColumns:100},
  balanced: {size:1280, fps:24, maxColumns:180},
  hd: {size:1920, fps:15, maxColumns:240}
});
export function sourceCrop(width,height,zoom=1) {
  const z = Number.isFinite(zoom) ? Math.max(1,Math.min(5,zoom)) : 1;
  const w=width/z,h=height/z;
  return {x:(width-w)/2,y:(height-h)/2,width:w,height:h};
}
// Time-based smoothing keeps adaptation independent of rendering FPS.
export function exposureOffset(mean, previous=0, elapsed=40) {
  const target = Math.max(-65, Math.min(85, (120-mean)*0.85));
  const alpha = 1-Math.exp(-Math.max(0,Math.min(250,elapsed))/650);
  return previous+(target-previous)*alpha;
}
export function render(video, canvas, {columns=100, mode='rgb', brightness=0, contrast=1.3, quality='balanced', edges=0.3, zoom=1, exposure=null}={}, source=video) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) return false;
  const profile = PROFILES[quality] || PROFILES.balanced;
  const scale = profile.size / Math.max(video.videoWidth, video.videoHeight);
  const w = Math.max(1, Math.round(video.videoWidth*scale));
  const h = Math.max(1, Math.round(video.videoHeight*scale));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  columns = Math.max(1, Math.min(profile.maxColumns, Math.round(columns)));
  const cw = w/columns, ch = cw*1.65;
  const rows = Math.max(1, Math.ceil(h/ch));
  if (sample.width !== columns) sample.width = columns;
  if (sample.height !== rows) sample.height = rows;
  const crop = sourceCrop(video.videoWidth, video.videoHeight, zoom);
  ctx.drawImage(source,crop.x,crop.y,crop.width,crop.height,0,0,columns,rows);
  const data = ctx.getImageData(0,0,columns,rows).data;
  if(lum.length!==columns*rows) lum = new Float32Array(columns*rows);
  for(let i=0;i<lum.length;i++) lum[i]=.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2];
  let compensation=0;
  if(exposure) {
    const mean=lum.reduce((sum,v)=>sum+v,0)/lum.length;
    exposure.offset=exposureOffset(mean,exposure.offset,exposure.elapsed);
    compensation=exposure.offset;
  }
  const c = canvas.getContext('2d');
  c.fillStyle='#000'; c.fillRect(0,0,w,h);
  c.font=`${ch}px monospace`; c.textBaseline='top';
  for(let y=0;y<rows;y++) for(let x=0;x<columns;x++) {
    const k=y*columns+x, i=k*4;
    const dx=edges?lum[y*columns+Math.min(columns-1,x+1)]-lum[y*columns+Math.max(0,x-1)]:0;
    const dy=edges?lum[Math.min(rows-1,y+1)*columns+x]-lum[Math.max(0,y-1)*columns+x]:0;
    const boost=Math.min(90,(Math.abs(dx)+Math.abs(dy))*0.5)*edges;
    const r=Math.round(clamp((data[i]-128)*contrast+128+brightness+compensation+boost));
    const g=Math.round(clamp((data[i+1]-128)*contrast+128+brightness+compensation+boost));
    const b=Math.round(clamp((data[i+2]-128)*contrast+128+brightness+compensation+boost));
    const l=Math.round(.2126*r+.7152*g+.0722*b);
    const glyph=glyphs[Math.round(l/255*(glyphs.length-1))];
    if(glyph===' ') continue;
    c.fillStyle=cachedColor(mode,r,g,b,l);
    c.fillText(glyph,x*cw,y*ch,cw);
  }
  return true;
}
