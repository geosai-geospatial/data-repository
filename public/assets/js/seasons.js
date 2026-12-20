(function(root){
"use strict";
const WIDTH=3600,HEIGHT=1800,NODATA=0,RAD=Math.PI/180;
// Group the original Köppen–Geiger class IDs for this educational map.
const classes=[
 {label:"2 musim",color:"#36bc91"},
 {label:"4 musim*",color:"#6776d9"},
 {label:"Tropis basah",color:"#23744d"},
 {label:"Iklim kering",color:"#edba73"},
 {label:"C/D tropis",color:"#d78fac"},
 {label:"Subpolar / dingin",color:"#9bcfe0"},
 {label:"Kutub",color:"#e3edf5"}
];
const codes=["","Af","Am","Aw","BWh","BWk","BSh","BSk","Csa","Csb","Csc","Cwa","Cwb","Cwc","Cfa","Cfb","Cfc","Dsa","Dsb","Dsc","Dsd","Dwa","Dwb","Dwc","Dwd","Dfa","Dfb","Dfc","Dfd","ET","EF"];
const colors=classes.map(c=>c.color.slice(1).match(/../g).map(x=>parseInt(x,16)));
const sea=[23,59,88];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const wrap=n=>((n+180)%360+360)%360-180;
function index(lat,lon){
 return clamp(Math.floor((90-lat)*10),0,HEIGHT-1)*WIDTH+clamp(Math.floor((wrap(lon)+180)*10),0,WIDTH-1);
}
function band(value,lat){
 if(value===NODATA||!Number.isInteger(value)||value<1||value>30)return -1;
 if(value===2||value===3)return 0;
 if(value===1)return 2;
 if(value<=7)return 3;
 if(value>=29)return 6;
 // C/D inside the geographic tropics are not assumed to have four thermal seasons.
 if(Math.abs(lat)<=23.44)return 4;
 return /[cd]$/.test(codes[value])?5:1;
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
if(typeof module==="object"&&module.exports){module.exports={index,band,camera,coords,project,classes,codes,WIDTH,HEIGHT,NODATA};return;}
const q=id=>document.getElementById(id),canvas=q("season-canvas"),status=q("season-status"),error=q("season-error");
const ctx=canvas.getContext("2d"),buffer=document.createElement("canvas"),bc=buffer.getContext("2d");
function fail(message){status.textContent=message;error.textContent=message;error.hidden=false;}
if(!ctx||!bc){fail("Canvas tidak tersedia.");return;}
const header=q("site-header"),page=document.querySelector(".season-page");
function fit(){page.style.setProperty("--season-header",Math.ceil(header.getBoundingClientRect().height)+"px");requestDraw();}
const fmtCoord=new Intl.NumberFormat("id-ID",{maximumFractionDigits:2,minimumFractionDigits:2});
for(const c of classes){const entry=document.createElement("div"),swatch=document.createElement("i");swatch.style.background=c.color;entry.append(swatch,document.createTextNode(c.label));q("season-legend").append(entry);}
const regions={global:[20,10],indonesia:[112.5,-7.5],africa:[20,0],asia:[85,32],europe:[15,50],northAmerica:[-100,40],southAmerica:[-60,-12],oceania:[147,-25],antarctica:[0,-85]};
let yaw=20*RAD,pitch=10*RAD,zoom=1,grid=false,coast=true,spin=false,frame=0,last=0,selected=null,data=null,geometry=null;
const coastlines=[];
try{
 const encoded=root.GEOSAI_GEOID_DATA.coast,bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),dv=new DataView(bytes.buffer);
 let offset=0;while(offset<bytes.length){const n=dv.getInt16(offset,true);offset+=2;const line=[];for(let i=0;i<n;i++){const lon=dv.getInt16(offset,true)/100,lat=dv.getInt16(offset+2,true)/100;offset+=4;line.push([lat,lon]);}coastlines.push(line);}
}catch(e){q("season-coast").checked=false;q("season-coast").disabled=true;coast=false;}
const pointers=new Map();let moved=false;
function requestDraw(){if(!frame)frame=requestAnimationFrame(render);}
function render(t){
 frame=0;if(spin&&last)yaw+=Math.min(t-last,60)*.0002;last=t;
 const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(devicePixelRatio||1,2);
 if(w<1||h<1)return;
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
 const r=Math.min(w,h)*.45*zoom,cx=w/2,cy=h/2,basis=camera(yaw,pitch);geometry={r,cx,cy,basis};
 ctx.clearRect(0,0,w,h);
 if(!data){ctx.fillStyle="#a9bfce";ctx.font="13px system-ui";ctx.textAlign="center";ctx.fillText(error.hidden?"Memuat data klimatologi…":"",cx,cy);return;}
 const n=Math.max(1,Math.min(850,Math.ceil(2*r*dpr))),half=n/2;
 if(buffer.width!==n||buffer.height!==n){buffer.width=n;buffer.height=n;}
 const pixels=bc.createImageData(n,n);
 for(let py=0;py<n;py++){
  const y=1-(py+.5)/half;
  for(let px=0;px<n;px++){
   const x=(px+.5)/half-1,geo=coords(x,y,basis);if(!geo)continue;
   const val=data[index(geo[0],geo[1])],b=band(val,geo[0]),color=b<0?sea:colors[b],i=(py*n+px)*4;
   pixels.data[i]=color[0];pixels.data[i+1]=color[1];pixels.data[i+2]=color[2];pixels.data[i+3]=255;
  }
 }
 bc.putImageData(pixels,0,0);
 ctx.drawImage(buffer,cx-r,cy-r,2*r,2*r);
 function path(points){ctx.beginPath();let pen=false;for(const [lat,lon] of points){const p=project(lat,lon,basis);if(p[2]>=0){pen?ctx.lineTo(cx+r*p[0],cy-r*p[1]):ctx.moveTo(cx+r*p[0],cy-r*p[1]);pen=true;}else pen=false;}ctx.stroke();}
 if(grid){ctx.strokeStyle="rgba(10,30,48,.30)";ctx.lineWidth=.6;for(let lat=-60;lat<=60;lat+=30)path(Array.from({length:181},(_,i)=>[lat,i*2-180]));for(let lon=-180;lon<180;lon+=30)path(Array.from({length:91},(_,i)=>[i*2-90,lon]));}
 if(coast){ctx.strokeStyle="rgba(13,34,47,.85)";ctx.lineWidth=.85;for(const line of coastlines)path(line);}
 ctx.strokeStyle="rgba(224,242,250,.7)";ctx.lineWidth=.8;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
 if(selected){const p=project(selected[0],selected[1],basis);if(p[2]>0){ctx.beginPath();ctx.arc(cx+r*p[0],cy-r*p[1],5,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#152539";ctx.lineWidth=2;ctx.stroke();}}
 if(spin)requestDraw();
}
function select(geo){
 if(!data||!geo)return;
 selected=geo;const [lat,lon]=geo,val=data[index(lat,lon)],b=band(val,lat);
 const display=fmtCoord.format(Math.abs(lat))+"° "+(lat>=0?"LU":"LS")+" · "+fmtCoord.format(Math.abs(lon))+"° "+(lon>=0?"BT":"BB");
 q("season-coordinates").textContent=display;q("season-value").textContent=b<0?"Laut / tanpa data":classes[b].label;
 q("season-class").textContent=b<0?"Klasifikasi daratan saja":"Köppen–Geiger: "+codes[val];
 q("season-mobile-value").textContent=display+" · "+(b<0?"Laut / tanpa data":classes[b].label+" · "+codes[val]);requestDraw();
}
function hit(e){if(!geometry)return null;const box=canvas.getBoundingClientRect(),g=geometry;return coords((e.clientX-box.left-g.cx)/g.r,(g.cy-e.clientY+box.top)/g.r,g.basis);}
function changeZoom(f){zoom=clamp(zoom*f,.65,1.07);requestDraw();}
function rotate(dx,dy){yaw+=dx;pitch=clamp(pitch+dy,-Math.PI/2,Math.PI/2);q("season-region").value="global";requestDraw();}
canvas.addEventListener("pointerdown",e=>{if(!pointers.size)moved=false;else moved=true;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{const old=pointers.get(e.pointerId);if(!old)return;if(Math.hypot(e.clientX-old.startX,e.clientY-old.startY)>5)moved=true;const other=[...pointers].find(([id])=>id!==e.pointerId);if(other){const p=other[1],before=Math.hypot(old.x-p.x,old.y-p.y);if(before)changeZoom(Math.hypot(e.clientX-p.x,e.clientY-p.y)/before);}else if(moved)rotate(-(e.clientX-old.x)*.009,(e.clientY-old.y)*.009);pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});});
canvas.addEventListener("pointerup",e=>{if(!moved&&pointers.size===1)select(hit(e));pointers.delete(e.pointerId);});
for(const name of ["pointercancel","lostpointercapture"])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
canvas.addEventListener("wheel",e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.001));},{passive:false});
canvas.addEventListener("keydown",e=>{const commands={ArrowLeft:()=>rotate(-.15,0),ArrowRight:()=>rotate(.15,0),ArrowUp:()=>rotate(0,.15),ArrowDown:()=>rotate(0,-.15),"+":()=>changeZoom(1.15),"-":()=>changeZoom(1/1.15),Enter:()=>select(coords(0,0,camera(yaw,pitch)))};if(commands[e.key]){e.preventDefault();commands[e.key]();}});
q("season-region").onchange=function(){const p=regions[this.value];yaw=p[0]*RAD;pitch=p[1]*RAD;zoom=1;requestDraw();};
q("season-reset").onclick=()=>{q("season-region").value="global";q("season-region").onchange();spin=false;grid=false;coast=!q("season-coast").disabled;q("season-spin").checked=false;q("season-grid").checked=false;q("season-coast").checked=coast;selected=null;q("season-coordinates").textContent="Ketuk lokasi pada globe.";q("season-value").textContent="—";q("season-class").textContent="Kelas iklim";q("season-mobile-value").textContent="Ketuk globe untuk melihat nilai lokasi.";requestDraw();};
q("season-spin").onchange=function(){spin=this.checked;last=0;requestDraw();};q("season-grid").onchange=function(){grid=this.checked;requestDraw();};q("season-coast").onchange=function(){coast=this.checked;requestDraw();};
q("season-plus").onclick=()=>changeZoom(1.12);q("season-minus").onclick=()=>changeZoom(1/1.12);
if(root.ResizeObserver){const ro=new ResizeObserver(fit);ro.observe(header);ro.observe(canvas);}else root.addEventListener("resize",fit);
fit();
(async function(){
 try{
  const response=await fetch("assets/data/koppen-seasons-1991-2020.bin.gz");if(!response.ok)throw Error("HTTP "+response.status);
  const compressed=await response.arrayBuffer();
  // Some static hosts may already decode the gzip transport.
  let bytes=compressed;
  if(new Uint8Array(compressed)[0]===31&&new Uint8Array(compressed)[1]===139){
   if(!root.DecompressionStream)throw Error("Browser tidak mendukung gzip");
   bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  if(bytes.byteLength!==WIDTH*HEIGHT)throw Error("Ukuran raster salah");
  const raster=new Uint8Array(bytes);if(raster.some(v=>v>30))throw Error("Kode iklim tidak valid");data=raster;
  status.textContent="Köppen–Geiger · 0,1° · 1991–2020";requestDraw();
 }catch(e){fail("Data Köppen–Geiger gagal dimuat. Muat ulang halaman atau buka dengan browser terbaru.");requestDraw();}
})();
})(typeof window !== "undefined"?window:globalThis);

