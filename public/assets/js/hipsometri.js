(function(){
"use strict";
const q=id=>document.getElementById(id), canvas=q("hyp-canvas"), status=q("hyp-status");
const ctx=canvas.getContext("2d"), source="https://tiles.arcgis.com/tiles/C8EMgrsFcRFL6LrL/arcgis/rest/services/ETOPO_hillshade_wgs84/MapServer/export?bbox=-180,-89.999,180,89.999&bboxSR=4326&size=2048,1024&imageSR=4326&format=png&f=image&transparent=false";
if(!ctx){status.textContent="Canvas tidak tersedia.";return}
let image=null, texture=null, yaw=-1.0, pitch=-0.16, zoom=1, scale=1, spin=false, grid=true, frame=0,last=0;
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
  catch(e){status.textContent="Tile ETOPO tidak dapat dibaca oleh browser.";return}
  status.textContent="ETOPO 2022 · NOAA/NCEI · 32 tile WGS84";
  requestDraw();
 }).catch(function(){status.textContent="Tile ETOPO gagal dimuat. Muat ulang halaman."});
}
function requestDraw(){if(!frame)frame=requestAnimationFrame(render)}
function render(t){
 frame=0;if(spin&&last)yaw+=Math.min(t-last,50)*.00025;last=t;
 const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=box.width,h=box.height;
 if(w<=0||h<=0){if(spin)requestDraw();return}
 const pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
 ctx.setTransform(dpr,0,0,dpr,0,0);paint(w,h);if(spin)requestDraw()
}
function sample(lon,lat){
 const x=clamp(Math.floor(((lon/(2*Math.PI)+.5)*texture.width)),0,texture.width-1);
 const y=clamp(Math.floor(((.5-lat/Math.PI)*texture.height)),0,texture.height-1);
 const i=(y*texture.width+x)*4;return [texture.data[i],texture.data[i+1],texture.data[i+2]]
}
function paint(w,h){
 ctx.clearRect(0,0,w,h); if(!texture){ctx.fillStyle="#9bb7c5";ctx.font="14px system-ui";ctx.textAlign="center";ctx.fillText("Memuat raster relief ETOPO…",w/2,h/2);return}
 const r=Math.min(w*.44,h*.44)*zoom, cx=w/2, cy=h/2;
 const img=ctx.createImageData(Math.ceil(r*2),Math.ceil(r*2)), iw=img.width;
 for(let py=0;py<iw;py++)for(let px=0;px<iw;px++){
  const nx=(px+.5-r)/r, ny=(py+.5-r)/r, rr=nx*nx+ny*ny, ii=(py*iw+px)*4;
  if(rr>1){img.data[ii+3]=0;continue}
  const nz=Math.sqrt(1-rr), x=nx, y=-ny, z=nz;
  const cyaw=Math.cos(yaw),syaw=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const x1=cyaw*x-syaw*z,z1=syaw*x+cyaw*z,y1=cp*y-sp*z1,z2=sp*y+cp*z1;
  const lat=Math.asin(clamp(y1,-1,1)),lon=Math.atan2(x1,z2),col=sample(lon,lat);
  const light=clamp((.62+.38*(.45*x+.6*y+.85*nz))*scale,.18,1);
  img.data[ii]=Math.round(col[0]*light);img.data[ii+1]=Math.round(col[1]*light);img.data[ii+2]=Math.round(col[2]*light);img.data[ii+3]=255;
 }
 ctx.putImageData(img,Math.round(cx-r),Math.round(cy-r));
 if(grid)drawGrid(cx,cy,r);
}
function drawGrid(cx,cy,r){
 ctx.save();ctx.strokeStyle="rgba(220,245,255,.32)";ctx.lineWidth=.7;
 for(let lat=-60;lat<=60;lat+=30)lineLat(lat,cx,cy,r);
 for(let lon=-150;lon<=180;lon+=30)lineLon(lon,cx,cy,r);ctx.restore();
 function lineLat(deg){
  ctx.beginPath();let pen=false;for(let d=-180;d<=180;d+=2){const a=d*Math.PI/180,b=deg*Math.PI/180,p=project(a,b);if(p&&p[2]>0){pen?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);pen=true}else pen=false}ctx.stroke()
 }
 function lineLon(deg){
  ctx.beginPath();let pen=false;for(let d=-90;d<=90;d+=2){const a=deg*Math.PI/180,b=d*Math.PI/180,p=project(a,b);if(p&&p[2]>0){pen?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);pen=true}else pen=false}ctx.stroke()
 }
 function project(lon,lat){const x=Math.cos(lat)*Math.sin(lon),y=Math.sin(lat),z=Math.cos(lat)*Math.cos(lon),cyaw=Math.cos(yaw),syaw=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),x1=cyaw*x-syaw*z,z1=syaw*x+cyaw*z;return [cx+r*x1,cy-r*(cp*y-sp*z1),sp*y+cp*z1]}
}
canvas.addEventListener("pointerdown",e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{const old=pointers.get(e.pointerId);if(!old)return;const other=[...pointers].find(([id])=>id!==e.pointerId);if(!other){yaw+=(e.clientX-old.x)*.012;pitch=clamp(pitch+(e.clientY-old.y)*.012,-1.45,1.45)}else{const p=other[1],before=Math.hypot(old.x-p.x,old.y-p.y),after=Math.hypot(e.clientX-p.x,e.clientY-p.y);if(before)zoom=clamp(zoom*after/before,.72,1.35)}pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});requestDraw()});
["pointerup","pointercancel","lostpointercapture"].forEach(t=>canvas.addEventListener(t,e=>pointers.delete(e.pointerId)));
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.72,1.35);requestDraw()},{passive:false});
canvas.addEventListener("keydown",e=>{const a={ArrowLeft:()=>yaw-=.12,ArrowRight:()=>yaw+=.12,ArrowUp:()=>pitch=clamp(pitch-.12,-1.45,1.45),ArrowDown:()=>pitch=clamp(pitch+.12,-1.45,1.45),"+":()=>zoom=clamp(zoom*1.1,.72,1.35),"-":()=>zoom=clamp(zoom/1.1,.72,1.35)};if(a[e.key]){e.preventDefault();a[e.key]();requestDraw()}});
q("scale").oninput=function(){scale=+this.value;q("scale-out").textContent=scale.toFixed(1).replace(".",",")+"×";requestDraw()};
q("spin").onchange=function(){spin=this.checked;last=0;requestDraw()};
q("grid").onchange=function(){grid=this.checked;requestDraw()};
q("reset-view").onclick=function(){yaw=-1.0;pitch=-.16;zoom=1;scale=1;q("scale").value="1";q("scale").oninput();requestDraw()};
q("side-view").onclick=function(){yaw=Math.PI/2;pitch=0;zoom=1;requestDraw()};
if(window.ResizeObserver)new ResizeObserver(requestDraw).observe(canvas);else window.addEventListener("resize",requestDraw);
load();
})();