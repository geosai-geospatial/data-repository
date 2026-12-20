(function(root){
"use strict";
const WIDTH=7200,HEIGHT=3600,NODATA=255,RAD=Math.PI/180;
const ZOOM_MIN=.5,ZOOM_MAX=16,ZOOM_STEP=1.4,MAX_RASTER_PIXELS=850*850;
const classes=[
 [0,0.5,"#eee6d4","0"],[0.5,10,"#e5dca0","0,5–<10"],[10,25,"#bad294","10–<25"],[25,50,"#73b77a","25–<50"],[50,75,"#328b63","50–<75"],[75,100.1,"#145541","75–100"]
];
const rgb=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16));
const colors=classes.map(c=>rgb(c[2])),missing=rgb("#84919e");
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const wrap=n=>((n+180)%360+360)%360-180;
const limitZoom=n=>clamp(n,ZOOM_MIN,ZOOM_MAX);
// Rasterize only the visible intersection of the sphere and viewport.
// At regional zoom, sample new source cells at screen resolution instead of
// enlarging a fixed, low-resolution image of the entire globe.
function viewportRaster(w,h,r,dpr){
 const left=Math.max(0,w/2-r),top=Math.max(0,h/2-r);
 const right=Math.min(w,w/2+r),bottom=Math.min(h,h/2+r);
 const width=right-left,height=bottom-top;
 const scale=Math.min(dpr,1100/Math.max(width,height),Math.sqrt(MAX_RASTER_PIXELS/(width*height)));
 return {left,top,width,height,nx:Math.max(1,Math.round(width*scale)),ny:Math.max(1,Math.round(height*scale))};
}
function index(lat,lon){
 return clamp(Math.floor((90-lat)*20),0,HEIGHT-1)*WIDTH+clamp(Math.floor((wrap(lon)+180)*20),0,WIDTH-1);
}
function band(value){
 if(value===NODATA)return -1;
 return classes.findIndex(c=>value/2<c[1]);
}
function decode(bytes){
 if(bytes.byteLength!==WIDTH*HEIGHT)throw Error("Ukuran raster salah");
 return new Uint8Array(bytes);
}
function camera(lon,lat){
 const sy=Math.sin(lon),cy=Math.cos(lon),sp=Math.sin(lat),cp=Math.cos(lat);
 return {east:[cy,0,-sy],north:[-sp*sy,cp,-sp*cy],front:[cp*sy,sp,cp*cy]};
}
function coords(x,y,basis){
 const rr=x*x+y*y;if(rr>1)return null;
 const z=Math.sqrt(Math.max(0,1-rr)),{east,north,front}=basis;
 return [Math.asin(clamp(north[1]*y+front[1]*z,-1,1))/RAD,
 Math.atan2(east[0]*x+north[0]*y+front[0]*z,east[2]*x+north[2]*y+front[2]*z)/RAD];
}
function project(lat,lon,basis){
 const p=[Math.cos(lat*RAD)*Math.sin(lon*RAD),Math.sin(lat*RAD),Math.cos(lat*RAD)*Math.cos(lon*RAD)];
 const dot=v=>v[0]*p[0]+v[1]*p[1]+v[2]*p[2];
 return [dot(basis.east),dot(basis.north),dot(basis.front)];
}
if(typeof module==="object"&&module.exports){module.exports={index,band,decode,camera,coords,project,viewportRaster,limitZoom,classes,WIDTH,HEIGHT,NODATA,ZOOM_MIN,ZOOM_MAX};return;}
const q=id=>document.getElementById(id),canvas=q("restoration-canvas"),status=q("restoration-status"),error=q("restoration-error");
const ctx=canvas.getContext("2d"),buffer=document.createElement("canvas"),bc=buffer.getContext("2d");
function fail(message){status.textContent=message;error.textContent=message;error.hidden=false;}
if(!ctx||!bc){fail("Canvas tidak tersedia.");return;}
const header=q("site-header"),page=document.querySelector(".restoration-page");
function fit(){page.style.setProperty("--restoration-header",Math.ceil(header.getBoundingClientRect().height)+"px");requestDraw();}
const fmt=new Intl.NumberFormat("id-ID"),fmtCoord=new Intl.NumberFormat("id-ID",{maximumFractionDigits:2,minimumFractionDigits:2});
const legend=q("restoration-legend");
for(const c of classes){const entry=document.createElement("div"),swatch=document.createElement("i");swatch.style.background=c[2];entry.append(swatch,document.createTextNode(c[3]));legend.append(entry);}
const regions={global:[105,0],indonesia:[110.35,-7.65],africa:[20,0],asia:[85,32],europe:[15,50],northAmerica:[-100,40],southAmerica:[-60,-12],oceania:[147,-25],antarctica:[0,-85]};
let yaw=105*RAD,pitch=0,zoom=1,grid=false,coast=true,spin=false,frame=0,last=0,selected=null,data=null,geometry=null;
const coastlines=[];
try{
 const encoded=root.GEOSAI_GEOID_DATA.coast,bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),dv=new DataView(bytes.buffer);
 let offset=0;while(offset<bytes.length){const n=dv.getInt16(offset,true);offset+=2;const line=[];for(let i=0;i<n;i++){const lon=dv.getInt16(offset,true)/100,lat=dv.getInt16(offset+2,true)/100;offset+=4;line.push([lat,lon]);}coastlines.push(line);}
}catch(e){q("restoration-coast").checked=false;q("restoration-coast").disabled=true;coast=false;}
const pointers=new Map();let moved=false;
function requestDraw(){if(!frame)frame=requestAnimationFrame(render);}
function render(t){
 frame=0;if(spin&&last)yaw+=Math.min(t-last,60)*.0002;last=t;
 const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(devicePixelRatio||1,2);
 if(w<1||h<1)return;
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
 const r=Math.min(w,h)*.45*zoom,cx=w/2,cy=h/2,basis=camera(yaw,pitch);geometry={r,cx,cy,basis};
 ctx.clearRect(0,0,w,h);
 if(!data){ctx.fillStyle="#a9bfce";ctx.font="13px system-ui";ctx.textAlign="center";ctx.fillText(error.hidden?"Memuat data restorasi…":"",cx,cy);return;}
 const {left,top,width,height,nx,ny}=viewportRaster(w,h,r,dpr);
 if(buffer.width!==nx||buffer.height!==ny){buffer.width=nx;buffer.height=ny;}
 const pixels=bc.createImageData(nx,ny);
 for(let py=0;py<ny;py++){
  const y=(cy-top-(py+.5)*height/ny)/r;
  for(let px=0;px<nx;px++){
   const x=(left+(px+.5)*width/nx-cx)/r,geo=coords(x,y,basis);if(!geo)continue;
   const val=data[index(geo[0],geo[1])],b=band(val);
   const color=b<0?missing:colors[b],i=(py*nx+px)*4;
   pixels.data[i]=color[0];pixels.data[i+1]=color[1];pixels.data[i+2]=color[2];pixels.data[i+3]=255;
  }
 }
 bc.putImageData(pixels,0,0);
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(buffer,left,top,width,height);
 function path(points){ctx.beginPath();let pen=false;for(const [lat,lon] of points){const p=project(lat,lon,basis);if(p[2]>=0){pen?ctx.lineTo(cx+r*p[0],cy-r*p[1]):ctx.moveTo(cx+r*p[0],cy-r*p[1]);pen=true;}else pen=false;}ctx.stroke();}
 if(grid){ctx.strokeStyle="rgba(10,30,48,.30)";ctx.lineWidth=.6;for(let lat=-60;lat<=60;lat+=30)path(Array.from({length:181},(_,i)=>[lat,i*2-180]));for(let lon=-180;lon<180;lon+=30)path(Array.from({length:91},(_,i)=>[i*2-90,lon]));}
 if(coast){ctx.strokeStyle="rgba(13,34,47,.85)";ctx.lineWidth=.85;for(const line of coastlines)path(line);}
 ctx.strokeStyle="rgba(224,242,250,.7)";ctx.lineWidth=.8;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
 if(selected){const p=project(selected[0],selected[1],basis);if(p[2]>0){ctx.beginPath();ctx.arc(cx+r*p[0],cy-r*p[1],5,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#152539";ctx.lineWidth=2;ctx.stroke();}}
 if(spin)requestDraw();
}
function select(geo){
 if(!data||!geo)return;
 selected=geo;const [lat,lon]=geo,val=data[index(lat,lon)],b=band(val);
 const display=fmtCoord.format(Math.abs(lat))+"° "+(lat>=0?"LU":"LS")+" · "+fmtCoord.format(Math.abs(lon))+"° "+(lon>=0?"BT":"BB");
 const value=b<0?"Tanpa data":fmt.format(val/2)+"%";
 q("restoration-coordinates").textContent=display;q("restoration-value").textContent=value;
 q("restoration-class").textContent=b<0?"Tidak ada estimasi":"Potensi tambahan tutupan pohon";
 q("restoration-mobile-value").textContent=display+" · "+value;requestDraw();
}
function clearSelection(){
 selected=null;q("restoration-coordinates").textContent="Ketuk lokasi pada globe.";q("restoration-value").textContent="—";
 q("restoration-class").textContent="Potensi tambahan tutupan pohon (%)";q("restoration-mobile-value").textContent="Ketuk globe untuk melihat nilai.";
}
function hit(e){if(!geometry)return null;const box=canvas.getBoundingClientRect(),g=geometry;return coords((e.clientX-box.left-g.cx)/g.r,(g.cy-e.clientY+box.top)/g.r,g.basis);}
const zoomFmt=new Intl.NumberFormat("id-ID",{maximumFractionDigits:2});
function setZoom(value){
 zoom=limitZoom(value);
 q("restoration-zoom-level").textContent=zoomFmt.format(zoom)+"×";
 q("restoration-minus").disabled=zoom<=ZOOM_MIN;
 q("restoration-plus").disabled=zoom>=ZOOM_MAX;
 requestDraw();
}
function changeZoom(f){setZoom(zoom*f);}
function rotate(dx,dy){yaw+=dx/zoom;pitch=clamp(pitch+dy/zoom,-Math.PI/2,Math.PI/2);q("restoration-region").value="global";requestDraw();}
canvas.addEventListener("pointerdown",e=>{if(!pointers.size)moved=false;else moved=true;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{const old=pointers.get(e.pointerId);if(!old)return;if(Math.hypot(e.clientX-old.startX,e.clientY-old.startY)>5)moved=true;const other=[...pointers].find(([id])=>id!==e.pointerId);if(other){const p=other[1],before=Math.hypot(old.x-p.x,old.y-p.y);if(before)changeZoom(Math.hypot(e.clientX-p.x,e.clientY-p.y)/before);}else if(moved)rotate(-(e.clientX-old.x)*.009,(e.clientY-old.y)*.009);pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});});
canvas.addEventListener("pointerup",e=>{if(!moved&&pointers.size===1)select(hit(e));pointers.delete(e.pointerId);});
for(const name of ["pointercancel","lostpointercapture"])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
canvas.addEventListener("wheel",e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.001));},{passive:false});
canvas.addEventListener("keydown",e=>{const commands={ArrowLeft:()=>rotate(-.15,0),ArrowRight:()=>rotate(.15,0),ArrowUp:()=>rotate(0,.15),ArrowDown:()=>rotate(0,-.15),"+":()=>changeZoom(ZOOM_STEP),"=":()=>changeZoom(ZOOM_STEP),"-":()=>changeZoom(1/ZOOM_STEP),Enter:()=>select(coords(0,0,camera(yaw,pitch)))};if(commands[e.key]){e.preventDefault();commands[e.key]();}});
q("restoration-region").onchange=function(){const p=regions[this.value];yaw=p[0]*RAD;pitch=p[1]*RAD;setZoom(1);};
q("restoration-reset").onclick=()=>{q("restoration-region").value="global";q("restoration-region").onchange();spin=false;grid=false;coast=!q("restoration-coast").disabled;q("restoration-spin").checked=false;q("restoration-grid").checked=false;q("restoration-coast").checked=coast;clearSelection();requestDraw();};
q("restoration-spin").onchange=function(){spin=this.checked;last=0;requestDraw();};q("restoration-grid").onchange=function(){grid=this.checked;requestDraw();};q("restoration-coast").onchange=function(){coast=this.checked;requestDraw();};
q("restoration-plus").onclick=()=>changeZoom(ZOOM_STEP);q("restoration-minus").onclick=()=>changeZoom(1/ZOOM_STEP);
setZoom(1);
if(root.ResizeObserver){const ro=new ResizeObserver(fit);ro.observe(header);ro.observe(canvas);}else root.addEventListener("resize",fit);
fit();
(async function(){
 try{
   const response=await fetch("assets/data/bastin-restoration-2019.bin.gz");
   if(!response.ok)throw Error("HTTP "+response.status);
   const compressed=await response.arrayBuffer();let bytes=compressed;
   if(new Uint8Array(compressed)[0]===31&&new Uint8Array(compressed)[1]===139){
    if(!root.DecompressionStream)throw Error("Browser tidak mendukung gzip");
    bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
   }
   data=decode(bytes);status.textContent="Bastin et al. (2019) · 0,05° · edukasi nonkomersial";requestDraw();
 }catch(e){fail("Data restorasi gagal dimuat. Muat ulang halaman atau buka sumber asli.");requestDraw();}
})();
})(typeof window !== "undefined"?window:globalThis);
