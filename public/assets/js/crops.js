(function(root){
"use strict";
const WIDTH=4320,HEIGHT=2160,NODATA=65535,TRACE=65534,RAD=Math.PI/180;
const ZOOM_MIN=.5,ZOOM_MAX=16,ZOOM_STEP=1.4,MAX_RASTER_PIXELS=850*850;
const groups=[
 ["Serealia","#e1b94d"],["Umbi","#be8aef"],["Kacang","#e77b91"],
 ["Minyak","#45b596"],["Gula","#e79042"],["Serat","#8caedb"],
 ["Minuman","#a87147"],["Tembakau","#f3d4b3"],["Buah","#e45772"],
 ["Sayur","#b7d864"],["Karet","#5996bc"],["Lainnya","#b7b0a2"]
];
const crops=[
 ["whea","Gandum",0],["rice","Padi",0],["maiz","Jagung",0],["barl","Barli",0],["mill","Millet kecil",0],["pmil","Millet mutiara",0],["sorg","Sorgum",0],["ocer","Serealia lain",0],
 ["pota","Kentang",1],["swpo","Ubi jalar",1],["yams","Uwi",1],["cass","Singkong",1],["orts","Umbi lain",1],
 ["bean","Kacang buncis/kacang kering",2],["chic","Kacang arab",2],["cowp","Kacang tunggak",2],["pige","Kacang gude",2],["lent","Lentil",2],["opul","Kacang polong lain",2],
 ["soyb","Kedelai",3],["grou","Kacang tanah",3],["cnut","Kelapa",3],["oilp","Kelapa sawit",3],["sunf","Bunga matahari",3],["rape","Rapeseed",3],["sesa","Wijen",3],["ooil","Tanaman minyak lain",3],
 ["sugc","Tebu",4],["sugb","Bit gula",4],["cott","Kapas",5],["ofib","Tanaman serat lain",5],
 ["coff","Kopi arabika",6],["rcof","Kopi robusta",6],["coco","Kakao",6],["teas","Teh",6],["toba","Tembakau",7],
 ["bana","Pisang",8],["plnt","Pisang olah",8],["citr","Jeruk",8],["trof","Buah tropis lain",8],["temf","Buah iklim sedang",8],
 ["toma","Tomat",9],["onio","Bawang",9],["vege","Sayuran lain",9],["rubb","Karet",10],["rest","Tanaman lain (agregat)",11]
];
const classes=[
 [0,1,"#e4dfd0","0"],[0,10,"#f0e1a2","<10"],[10,100,"#b9d478","10–<100"],[100,500,"#78bd64","100–<500"],
 [500,1500,"#37a478","500–<1.500"],[1500,3000,"#17796c","1.500–<3.000"],[3000,Infinity,"#164a50","≥3.000"]
];
const rgb=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16));
const colors=classes.map(c=>rgb(c[2])),groupColors=groups.map(g=>rgb(g[1])),missing=rgb("#84919e"),zero=colors[0];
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
 return clamp(Math.floor((90-lat)*12),0,HEIGHT-1)*WIDTH+clamp(Math.floor((wrap(lon)+180)*12),0,WIDTH-1);
}
function band(value){
 if(value===NODATA)return -1;
 if(value===0)return 0;
 if(value===TRACE)return 1;
 return classes.findIndex((c,i)=>i>0&&value<c[1]);
}
function category(id){return id===255?-1:id===0?-2:crops[id-1]?.[2]??-1;}
function decode(bytes,dominant){
 const n=WIDTH*HEIGHT,offset=dominant?n:0;
 if(bytes.byteLength!==offset+n*2)throw Error("Ukuran raster salah");
 const raw=new DataView(bytes),values=new Uint16Array(n);
 for(let i=0;i<n;i++)values[i]=raw.getUint16(offset+i*2,true);
 return {ids:dominant?new Uint8Array(bytes,0,n):null,values};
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
if(typeof module==="object"&&module.exports){module.exports={index,band,category,decode,camera,coords,project,viewportRaster,limitZoom,crops,groups,WIDTH,HEIGHT,NODATA,TRACE,ZOOM_MIN,ZOOM_MAX};return;}
const q=id=>document.getElementById(id),canvas=q("crop-canvas"),status=q("crop-status"),error=q("crop-error");
const ctx=canvas.getContext("2d"),buffer=document.createElement("canvas"),bc=buffer.getContext("2d");
function fail(message){status.textContent=message;error.textContent=message;error.hidden=false;}
if(!ctx||!bc){fail("Canvas tidak tersedia.");return;}
const header=q("site-header"),page=document.querySelector(".crop-page");
function fit(){page.style.setProperty("--crop-header",Math.ceil(header.getBoundingClientRect().height)+"px");requestDraw();}
const fmt=new Intl.NumberFormat("id-ID"),fmtCoord=new Intl.NumberFormat("id-ID",{maximumFractionDigits:2,minimumFractionDigits:2});
const layerInput=q("crop-layer"),legend=q("crop-legend");
for(const [code,name] of crops){const option=document.createElement("option");option.value=code;option.textContent=name;layerInput.append(option);}
function updateLegend(){
 const dominant=layerInput.value==="dominant";
 legend.dataset.mode=dominant?"dominant":"single";
 q("crop-legend-title").textContent=dominant?"Kelompok tanaman dominan":"Luas fisik tanaman (ha/sel)";
 legend.replaceChildren();
 const entries=dominant?[...groups,["Nol",classes[0][2]]]:classes.map(c=>[c[3],c[2]]);
 for(const [name,color] of entries){const entry=document.createElement("div"),swatch=document.createElement("i");swatch.style.background=color;entry.append(swatch,document.createTextNode(name));legend.append(entry);}
}
updateLegend();
const regions={global:[105,0],indonesia:[110.35,-7.65],africa:[20,0],asia:[85,32],europe:[15,50],northAmerica:[-100,40],southAmerica:[-60,-12],oceania:[147,-25],antarctica:[0,-85]};
let yaw=105*RAD,pitch=0,zoom=1,grid=false,coast=true,spin=false,frame=0,last=0,selected=null,data=null,geometry=null,token=0,dominantCache=null;
const coastlines=[];
try{
 const encoded=root.GEOSAI_GEOID_DATA.coast,bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),dv=new DataView(bytes.buffer);
 let offset=0;while(offset<bytes.length){const n=dv.getInt16(offset,true);offset+=2;const line=[];for(let i=0;i<n;i++){const lon=dv.getInt16(offset,true)/100,lat=dv.getInt16(offset+2,true)/100;offset+=4;line.push([lat,lon]);}coastlines.push(line);}
}catch(e){q("crop-coast").checked=false;q("crop-coast").disabled=true;coast=false;}
const pointers=new Map();let moved=false;
function requestDraw(){if(!frame)frame=requestAnimationFrame(render);}
function render(t){
 frame=0;if(spin&&last)yaw+=Math.min(t-last,60)*.0002;last=t;
 const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(devicePixelRatio||1,2);
 if(w<1||h<1)return;
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
 const r=Math.min(w,h)*.45*zoom,cx=w/2,cy=h/2,basis=camera(yaw,pitch);geometry={r,cx,cy,basis};
 ctx.clearRect(0,0,w,h);
 if(!data){ctx.fillStyle="#a9bfce";ctx.font="13px system-ui";ctx.textAlign="center";ctx.fillText(error.hidden?"Memuat data komoditas…":"",cx,cy);return;}
 const {left,top,width,height,nx,ny}=viewportRaster(w,h,r,dpr);
 if(buffer.width!==nx||buffer.height!==ny){buffer.width=nx;buffer.height=ny;}
 const pixels=bc.createImageData(nx,ny);
 for(let py=0;py<ny;py++){
  const y=(cy-top-(py+.5)*height/ny)/r;
  for(let px=0;px<nx;px++){
   const x=(left+(px+.5)*width/nx-cx)/r,geo=coords(x,y,basis);if(!geo)continue;
   const cell=index(geo[0],geo[1]),val=data.values[cell],b=band(val),id=data.ids?category(data.ids[cell]):null;
   const color=data.ids?(id===-1?missing:id===-2?zero:groupColors[id]):b<0?missing:colors[b],i=(py*nx+px)*4;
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
 selected=geo;const [lat,lon]=geo,cell=index(lat,lon),val=data.values[cell],id=data.ids?data.ids[cell]:null;
 const display=fmtCoord.format(Math.abs(lat))+"° "+(lat>=0?"LU":"LS")+" · "+fmtCoord.format(Math.abs(lon))+"° "+(lon>=0?"BT":"BB");
 const name=data.ids?(id===255?"Tanpa estimasi":id===0?"Tidak ada luas positif":crops[id-1]?.[1]||"Tanpa estimasi"):crops.find(c=>c[0]===layerInput.value)?.[1];
 const area=val===NODATA?"Tanpa estimasi":val===TRACE?"<1 ha":fmt.format(val)+" ha";
 q("crop-coordinates").textContent=display;q("crop-value").textContent=name;
 q("crop-class").textContent=area+(val===NODATA?"":" / sel");
 q("crop-mobile-value").textContent=name+" · "+area;requestDraw();
}
function clearSelection(){
 selected=null;q("crop-coordinates").textContent="Ketuk lokasi pada globe.";q("crop-value").textContent="—";
 q("crop-class").textContent="Luas fisik tanaman (ha/sel)";q("crop-mobile-value").textContent="Ketuk globe untuk melihat komoditas.";
}
function hit(e){if(!geometry)return null;const box=canvas.getBoundingClientRect(),g=geometry;return coords((e.clientX-box.left-g.cx)/g.r,(g.cy-e.clientY+box.top)/g.r,g.basis);}
const zoomFmt=new Intl.NumberFormat("id-ID",{maximumFractionDigits:2});
function setZoom(value){
 zoom=limitZoom(value);
 q("crop-zoom-level").textContent=zoomFmt.format(zoom)+"×";
 q("crop-minus").disabled=zoom<=ZOOM_MIN;
 q("crop-plus").disabled=zoom>=ZOOM_MAX;
 requestDraw();
}
function changeZoom(f){setZoom(zoom*f);}
function rotate(dx,dy){yaw+=dx/zoom;pitch=clamp(pitch+dy/zoom,-Math.PI/2,Math.PI/2);q("crop-region").value="global";requestDraw();}
canvas.addEventListener("pointerdown",e=>{if(!pointers.size)moved=false;else moved=true;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{const old=pointers.get(e.pointerId);if(!old)return;if(Math.hypot(e.clientX-old.startX,e.clientY-old.startY)>5)moved=true;const other=[...pointers].find(([id])=>id!==e.pointerId);if(other){const p=other[1],before=Math.hypot(old.x-p.x,old.y-p.y);if(before)changeZoom(Math.hypot(e.clientX-p.x,e.clientY-p.y)/before);}else if(moved)rotate(-(e.clientX-old.x)*.009,(e.clientY-old.y)*.009);pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});});
canvas.addEventListener("pointerup",e=>{if(!moved&&pointers.size===1)select(hit(e));pointers.delete(e.pointerId);});
for(const name of ["pointercancel","lostpointercapture"])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
canvas.addEventListener("wheel",e=>{e.preventDefault();changeZoom(Math.exp(-e.deltaY*.001));},{passive:false});
canvas.addEventListener("keydown",e=>{const commands={ArrowLeft:()=>rotate(-.15,0),ArrowRight:()=>rotate(.15,0),ArrowUp:()=>rotate(0,.15),ArrowDown:()=>rotate(0,-.15),"+":()=>changeZoom(ZOOM_STEP),"=":()=>changeZoom(ZOOM_STEP),"-":()=>changeZoom(1/ZOOM_STEP),Enter:()=>select(coords(0,0,camera(yaw,pitch)))};if(commands[e.key]){e.preventDefault();commands[e.key]();}});
q("crop-region").onchange=function(){const p=regions[this.value];yaw=p[0]*RAD;pitch=p[1]*RAD;setZoom(1);};
q("crop-reset").onclick=()=>{q("crop-region").value="global";q("crop-region").onchange();spin=false;grid=false;coast=!q("crop-coast").disabled;q("crop-spin").checked=false;q("crop-grid").checked=false;q("crop-coast").checked=coast;clearSelection();layerInput.value="dominant";loadLayer();requestDraw();};
q("crop-spin").onchange=function(){spin=this.checked;last=0;requestDraw();};q("crop-grid").onchange=function(){grid=this.checked;requestDraw();};q("crop-coast").onchange=function(){coast=this.checked;requestDraw();};
q("crop-plus").onclick=()=>changeZoom(ZOOM_STEP);q("crop-minus").onclick=()=>changeZoom(1/ZOOM_STEP);
setZoom(1);
if(root.ResizeObserver){const ro=new ResizeObserver(fit);ro.observe(header);ro.observe(canvas);}else root.addEventListener("resize",fit);
fit();
async function loadLayer(){
 const my=++token,code=layerInput.value,dominant=code==="dominant";
 updateLegend();clearSelection();data=null;error.hidden=true;status.textContent="Memuat MapSPAM 2020…";requestDraw();
 try{
  let layer=dominant?dominantCache:null;
  if(!layer){
   const filename=dominant?"dominant.bin.gz":"crop-"+code+".bin.gz";
   const response=await fetch("assets/data/mapspam2020/"+filename);if(!response.ok)throw Error("HTTP "+response.status);
   const compressed=await response.arrayBuffer();let bytes=compressed;
   if(new Uint8Array(compressed)[0]===31&&new Uint8Array(compressed)[1]===139){
    if(!root.DecompressionStream)throw Error("Browser tidak mendukung gzip");
    bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
   }
   if(my!==token)return;
   layer=decode(bytes,dominant);if(dominant)dominantCache=layer;
  }
  if(my!==token)return;
  data=layer;status.textContent="MapSPAM 2020 · 5′ · "+(dominant?"46 tanaman/kelompok":crops.find(c=>c[0]===code)[1]);requestDraw();
 }catch(e){if(my===token){fail("Data MapSPAM gagal dimuat. Pilih lapisan lagi atau atur ulang.");requestDraw();}}
}
layerInput.disabled=false;layerInput.onchange=loadLayer;loadLayer();
})(typeof window !== "undefined"?window:globalThis);
