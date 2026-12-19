(function(){
"use strict";
const q=id=>document.getElementById(id), canvas=q("hyp-canvas"), status=q("hyp-status");
const ctx=canvas.getContext("2d");
const globe=document.createElement("canvas"), globeCtx=globe.getContext("2d");
if(!ctx||!globeCtx){status.textContent="Canvas tidak tersedia.";return}
let texture=null, yaw=-1.0, pitch=-0.16, zoom=1, scale=1, spin=false, grid=true, frame=0,last=0;
const MIN_ZOOM=.72, MAX_ZOOM=1.09;
const pointers=new Map(), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function load(){
 const base="https://tiles.arcgis.com/tiles/C8EMgrsFcRFL6LrL/arcgis/rest/services/ETOPO_hillshade_wgs84/MapServer/tile/2/";
 const cols=8,rows=4,size=256;
 const mosaic=document.createElement("canvas");mosaic.width=cols*size;mosaic.height=rows*size;
 const mx=mosaic.getContext("2d");
 const tasks=[];
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++)tasks.push(new Promise((resolve,reject)=>{
  const img=new Image();img.crossOrigin="anonymous";
  img.onload=()=>{mx.drawImage(img,col*size,row*size);resolve()};
  img.onerror=()=>reject(new Error("tile "+row+"/"+col));
  img.src=base+row+"/"+col;
 }));
 Promise.all(tasks).then(function(){
  try{texture=mx.getImageData(0,0,mosaic.width,mosaic.height)}
  catch(e){status.textContent="Tile ETOPO tidak dapat dibaca oleh browser.";requestDraw();return}
  status.textContent="ETOPO 2022 · NOAA/NCEI · 32 tile WGS84";
  requestDraw();
 }).catch(function(){status.textContent="Tile ETOPO gagal dimuat. Muat ulang halaman.";requestDraw()});
}
function requestDraw(){if(!frame)frame=requestAnimationFrame(render)}
function render(t){
 frame=0;if(spin&&last)yaw+=Math.min(t-last,50)*.00025;last=t;
 const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=box.width,h=box.height;
 if(w<=0||h<=0){if(spin)requestDraw();return}
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
 ctx.setTransform(pw/w,0,0,ph/h,0,0);paint(w,h,dpr);if(spin)requestDraw()
}
// yaw/pitch represent the longitude/latitude at the centre of the view.
// The raster sampler and the grid use the same orthonormal camera basis.
function camera(){
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 return {east:[cy,0,-sy],north:[-sp*sy,cp,-sp*cy],front:[cp*sy,sp,cp*cy]};
}
function paint(w,h,dpr){
 ctx.clearRect(0,0,w,h);
 if(!texture){
  ctx.fillStyle="#9bb7c5";ctx.font="14px system-ui";ctx.textAlign="center";
  ctx.fillText(status.textContent,w/2,h/2,Math.max(1,w-16));return;
 }
 const r=Math.min(w,h)*.44*zoom, cx=w/2, cy=h/2;
 // Render in an independent pixel buffer; putImageData ignores canvas transforms.
 // drawImage then composites in CSS coordinates, exactly like the graticule.
 const size=Math.max(1,Math.min(1024,Math.ceil(2*r*dpr)));
 if(globe.width!==size||globe.height!==size){globe.width=size;globe.height=size}
 const img=globeCtx.createImageData(size,size), half=size/2;
 const {east,north,front}=camera(), tw=texture.width,th=texture.height,src=texture.data;
 for(let py=0;py<size;py++){
  const y=1-(py+.5)/half;
  for(let px=0;px<size;px++){
   const x=(px+.5)/half-1, rr=x*x+y*y;
   if(rr>1)continue;
   const z=Math.sqrt(1-rr), ii=(py*size+px)*4;
   const wx=east[0]*x+north[0]*y+front[0]*z;
   const wy=north[1]*y+front[1]*z;
   const wz=east[2]*x+north[2]*y+front[2]*z;
   const lat=Math.asin(clamp(wy,-1,1)),lon=Math.atan2(wx,wz);
   const tx=clamp(Math.floor((lon/(2*Math.PI)+.5)*tw),0,tw-1);
   const ty=clamp(Math.floor((.5-lat/Math.PI)*th),0,th-1);
   const i=(ty*tw+tx)*4, light=clamp((.62+.38*(.45*x+.6*y+.85*z))*scale,.18,1);
   img.data[ii]=Math.round(src[i]*light);img.data[ii+1]=Math.round(src[i+1]*light);
   img.data[ii+2]=Math.round(src[i+2]*light);img.data[ii+3]=255;
  }
 }
 globeCtx.putImageData(img,0,0);
 ctx.drawImage(globe,cx-r,cy-r,2*r,2*r);
 if(grid)drawGrid(cx,cy,r,{east,north,front});
}
function drawGrid(cx,cy,r,{east,north,front}){
 ctx.save();ctx.strokeStyle="rgba(220,245,255,.32)";ctx.lineWidth=.7;
 for(let lat=-60;lat<=60;lat+=30)lineLat(lat);
 for(let lon=-150;lon<=180;lon+=30)lineLon(lon);ctx.restore();
 function lineLat(deg){
  ctx.beginPath();let pen=false;for(let d=-180;d<=180;d+=2){const p=project(d*Math.PI/180,deg*Math.PI/180);if(p[2]>=0){pen?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);pen=true}else pen=false}ctx.stroke()
 }
 function lineLon(deg){
  ctx.beginPath();let pen=false;for(let d=-90;d<=90;d+=2){const p=project(deg*Math.PI/180,d*Math.PI/180);if(p[2]>=0){pen?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);pen=true}else pen=false}ctx.stroke()
 }
 function project(lon,lat){
  const x=Math.cos(lat)*Math.sin(lon),y=Math.sin(lat),z=Math.cos(lat)*Math.cos(lon);
  const dot=v=>v[0]*x+v[1]*y+v[2]*z;
  return [cx+r*dot(east),cy-r*dot(north),dot(front)];
 }
}
canvas.addEventListener("pointerdown",e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{const old=pointers.get(e.pointerId);if(!old)return;const other=[...pointers].find(([id])=>id!==e.pointerId);if(!other){yaw-=(e.clientX-old.x)*.012;pitch=clamp(pitch+(e.clientY-old.y)*.012,-1.45,1.45)}else{const p=other[1],before=Math.hypot(old.x-p.x,old.y-p.y),after=Math.hypot(e.clientX-p.x,e.clientY-p.y);if(before)zoom=clamp(zoom*after/before,MIN_ZOOM,MAX_ZOOM)}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});requestDraw()});
["pointerup","pointercancel","lostpointercapture"].forEach(t=>canvas.addEventListener(t,e=>pointers.delete(e.pointerId)));
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),MIN_ZOOM,MAX_ZOOM);requestDraw()},{passive:false});
canvas.addEventListener("keydown",e=>{const a={ArrowLeft:()=>yaw-=.12,ArrowRight:()=>yaw+=.12,ArrowUp:()=>pitch=clamp(pitch+.12,-1.45,1.45),ArrowDown:()=>pitch=clamp(pitch-.12,-1.45,1.45),"+":()=>zoom=clamp(zoom*1.1,MIN_ZOOM,MAX_ZOOM),"-":()=>zoom=clamp(zoom/1.1,MIN_ZOOM,MAX_ZOOM)};if(a[e.key]){e.preventDefault();a[e.key]();requestDraw()}});
q("scale").oninput=function(){scale=+this.value;q("scale-out").textContent=scale.toFixed(1).replace(".",",")+"×";requestDraw()};
q("spin").onchange=function(){spin=this.checked;last=0;requestDraw()};
q("grid").onchange=function(){grid=this.checked;requestDraw()};
q("reset-view").onclick=function(){yaw=-1.0;pitch=-.16;zoom=1;scale=1;q("scale").value="1";q("scale").oninput();requestDraw()};
q("side-view").onclick=function(){yaw=Math.PI/2;pitch=0;zoom=1;requestDraw()};
if(window.ResizeObserver)new ResizeObserver(requestDraw).observe(canvas);else window.addEventListener("resize",requestDraw);
requestDraw();
load();
})();