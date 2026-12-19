(function () {
  "use strict";
  const q = id => document.getElementById(id);
  const canvas = q("geoid-canvas"), status = q("geoid-status");
  const caption = document.querySelector(".geoid-caption");
  const ctx = canvas.getContext("2d");
  if (!ctx) { status.textContent = "Canvas tidak tersedia."; return; }
  const A = 6378137, B = 6356752.314245, E2 = 1 - (B/A)**2;
  const data = window.GEOSAI_GEOID_DATA;
  if (!data || data.model !== "EGM96" || data.rows !== 91 || data.cols !== 180) {
    status.textContent = "Data EGM96 gagal dimuat. Muat ulang halaman."; return;
  }
  function unpack(encoded) {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    return Array.from({length: bytes.length/2}, (_, i) => view.getInt16(i*2,true));
  }
  const heights = unpack(data.heights);
  if (heights.length !== data.rows*data.cols) {
    status.textContent = "Data EGM96 tidak lengkap."; return;
  }
  const rows = canvas.getBoundingClientRect().width < 600 ? 60 : 90, cols = rows*2;
  const points = [], faces = [];
  // Bilinear interpolation on the bundled 2° grid (centimetres → metres).
  function undulation(lat, lon) {
    const y = Math.max(0, Math.min(data.rows-1,(lat*180/Math.PI+90)/data.step));
    const x = ((lon*180/Math.PI+180)%360+360)%360/data.step;
    const j=Math.floor(y), i=Math.floor(x)%data.cols, j2=Math.min(j+1,data.rows-1), i2=(i+1)%data.cols;
    const tx=x-Math.floor(x),ty=y-j;
    return ((1-ty)*((1-tx)*heights[j*data.cols+i]+tx*heights[j*data.cols+i2])+
      ty*((1-tx)*heights[j2*data.cols+i]+tx*heights[j2*data.cols+i2]))/100;
  }
  function geographicPoint(lat,lon) {
    const c=Math.cos(lat),s=Math.sin(lat),normal=[c*Math.cos(lon),s,c*Math.sin(lon)];
    const radius=1/Math.sqrt(1-E2*s*s);
    return {base:[radius*normal[0],radius*(1-E2)*s,radius*normal[2]],normal,n:undulation(lat,lon)};
  }
  for (let j=0;j<=rows;j++) {
    const lat = -Math.PI/2 + j*Math.PI/rows;
    for (let i=0;i<=cols;i++) {
      const lon = -Math.PI + i*2*Math.PI/cols;
      points.push(geographicPoint(lat,lon));
    }
  }
  for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
    const k=j*(cols+1)+i;
    faces.push([k,k+1,k+cols+2,k+cols+1]);
  }
  const coastLines=[], packed=unpack(data.coast);
  for(let i=0;i<packed.length;){
    const count=packed[i++],line=[];
    for(let j=0;j<count;j++){
      const lon=packed[i++]*Math.PI/18000,lat=packed[i++]*Math.PI/18000;
      line.push(geographicPoint(lat,lon));
    }
    coastLines.push(line);
  }
  // Start centered over Africa/Europe and the Indian Ocean low.
  const DEFAULT_ZOOM=1.4;
  let yaw=-1.05, pitch=-.24, zoom=DEFAULT_ZOOM, exaggeration=12000, opacity=.15;
  let showE=true, showG=true, showCoast=true, spin=false, frame=0, lastTime=0;
  const pointers=new Map();
  const MIN_ZOOM=.65, MAX_ZOOM=1.55;
  const maxUndulation=Math.max(Math.abs(data.min),Math.abs(data.max));
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const ramp=[[-110,[23,49,139]],[-60,[14,153,202]],[-15,[53,185,133]],[0,[181,211,66]],[40,[249,182,36]],[90,[221,51,38]]];
  function geoidColor(n) {
    for(let i=1;i<ramp.length;i++)if(n<=ramp[i][0]){
      const [a,c]=ramp[i-1],[b,d]=ramp[i],t=clamp((n-a)/(b-a),0,1);
      return c.map((v,k)=>v+(d[k]-v)*t);
    }
    return ramp[ramp.length-1][1];
  }
  const faceColors=faces.map(ids=>geoidColor(ids.reduce((n,id)=>n+points[id].n,0)/ids.length));
  function transform(p, factor) {
    const d=p.n*factor/A;
    const x=p.base[0]+p.normal[0]*d, y=p.base[1]+p.normal[1]*d, z=p.base[2]+p.normal[2]*d;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    const u=cy*x+sy*z, v=-sy*x+cy*z;
    return [u,cx*y-sx*v,sx*y+cx*v];
  }
  function projected(factor, w, centerY, r) {
    return points.map(p=>{
      const v=transform(p,factor);
      return {x:w/2-r*v[0],y:centerY-r*v[1],z:v[2],v};
    });
  }
  function shape(path, vertices) {
    ctx.beginPath();
    path.forEach((id,i)=>{const p=vertices[id]; if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
    ctx.closePath();
  }
  function drawSurface(vertices, geoid) {
    const visible=[];
    for (let index=0;index<faces.length;index++) {
      const ids=faces[index];
      const p=vertices[ids[0]].v, a=vertices[ids[2]].v, b=vertices[ids[index>=faces.length-cols?1:3]].v;
      const u=a.map((v,i)=>v-p[i]), v=b.map((v,i)=>v-p[i]);
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const len=Math.hypot(...n);
      if(len<1e-10)continue;
      const center=ids.map(id=>vertices[id].v).reduce((out,p)=>out.map((v,i)=>v+p[i]/4),[0,0,0]);
      if(n.reduce((s,v,i)=>s+v*center[i],0)<0)n=n.map(v=>-v);
      n=n.map(v=>v/len);
      if(n[2]<=0)continue;
      const light=clamp(.36+.64*(n[0]*.35+n[1]*.45+n[2]*.82),.23,1);
      visible.push({ids,z:center[2],light,index});
    }
    visible.sort((a,b)=>a.z-b.z);
    for(const face of visible){
      shape(face.ids,vertices);
      const color=geoid?faceColors[face.index]:[70,161,218];
      ctx.fillStyle="rgb("+color.map(v=>Math.round(v*face.light)).join(",")+")";
      ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.65;ctx.fill();ctx.stroke();
    }
  }
  function drawGrid(vertices) {
    // Reference wireframe remains visible in comparison mode (x-ray overlay).
    ctx.strokeStyle="rgba(154,220,255,.86)";ctx.lineWidth=.8;
    function line(ids){
      ctx.beginPath();let pen=false;
      for(const id of ids){const p=vertices[id];if(p.z>=0){if(pen)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);pen=true;}else pen=false;}
      ctx.stroke();
    }
    for(let j=rows/6;j<rows;j+=rows/6)line(Array.from({length:cols+1},(_,i)=>j*(cols+1)+i));
    for(let i=0;i<cols;i+=cols/12)line(Array.from({length:rows+1},(_,j)=>j*(cols+1)+i));
    // Silhouette from the projected ellipsoid analytic covariance.
    const yRadius=Math.hypot(Math.cos(pitch)*B/A,Math.sin(pitch))*lastRadius;
    ctx.beginPath();ctx.ellipse(lastWidth/2,lastCenterY,lastRadius,yRadius,0,0,2*Math.PI);ctx.stroke();
  }
  let lastRadius=0,lastWidth=0,lastCenterY=0;
  function drawCoast(factor,w,centerY,r) {
    ctx.beginPath();
    for(const line of coastLines){
      let pen=false;
      for(const p of line){
        const [x,y,z]=transform(p,factor);
        if(z<.035){pen=false;continue;}
        const px=w/2-r*x,py=centerY-r*y;
        if(pen)ctx.lineTo(px,py);else ctx.moveTo(px,py);
        pen=true;
      }
    }
    ctx.strokeStyle="rgba(7,24,31,.88)";ctx.lineWidth=1.05;ctx.lineJoin="round";ctx.stroke();
  }
  function paint(w,h,box) {
    // Fit the entire globe inside the usable viewport, clear of the text overlays.
    const pad=Math.min(16,w*.05,h*.05);
    const top=Math.max(pad,status.getBoundingClientRect().bottom-box.top+pad);
    const bottom=Math.min(h-pad,caption.getBoundingClientRect().top-box.top-pad);
    const centerY=(top+bottom)/2;
    // Bound the deformed radius for every rotation, including interpolated coastlines.
    const outerScale=1+(showG?maxUndulation*Math.abs(exaggeration)/A:0);
    const fit=Math.max(0,Math.min(w/2-pad,(bottom-top)/2))/outerScale;
    const r=fit*zoom/MAX_ZOOM;
    lastRadius=r;lastWidth=w;lastCenterY=centerY;
    ctx.clearRect(0,0,w,h);
    if(r<=0)return;
    if(showG)drawSurface(projected(exaggeration,w,centerY,r),true);
    if(showE){
      const ellipse=projected(0,w,centerY,r);
      if(!showG)drawSurface(ellipse,false);
      else {
        // Tint the whole reference ellipsoid uniformly, then show its grid.
        const yRadius=Math.hypot(Math.cos(pitch)*B/A,Math.sin(pitch))*r;
        ctx.beginPath();ctx.ellipse(w/2,centerY,r,yRadius,0,0,2*Math.PI);
        ctx.fillStyle="rgba(67,161,221,"+(opacity*.65)+")";ctx.fill();
      }
      drawGrid(ellipse);
    }
    if(showCoast&&(showG||showE))drawCoast(showG?exaggeration:0,w,centerY,r);
  }
  function render(time) {
    frame=0;
    if(spin && pointers.size===0 && lastTime)yaw+=Math.min(time-lastTime,50)*.00032;
    lastTime=time;
    const box=canvas.getBoundingClientRect(), dpr=Math.min(window.devicePixelRatio||1,2);
    const w=box.width,h=box.height;
    if(w>0&&h>0){
      const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
      if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      ctx.setTransform(dpr,0,0,dpr,0,0);paint(w,h,box);
    }
    if(spin)requestDraw();
  }
  function requestDraw(){if(!frame)frame=requestAnimationFrame(render);}
  canvas.addEventListener("pointerdown",e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const other=[...pointers].find(([id])=>id!==e.pointerId);
    if(other){
      const p=other[1],before=Math.hypot(old.x-p.x,old.y-p.y),after=Math.hypot(e.clientX-p.x,e.clientY-p.y);
      if(before>0)zoom=clamp(zoom*after/before,MIN_ZOOM,MAX_ZOOM);
    }else{yaw+=(e.clientX-old.x)*.012;pitch=clamp(pitch+(e.clientY-old.y)*.012,-1.55,1.55);}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});requestDraw();
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),MIN_ZOOM,MAX_ZOOM);requestDraw();},{passive:false});
  canvas.addEventListener("keydown",e=>{
    const actions={ArrowLeft:()=>yaw-=.12,ArrowRight:()=>yaw+=.12,ArrowUp:()=>pitch=clamp(pitch-.12,-1.55,1.55),ArrowDown:()=>pitch=clamp(pitch+.12,-1.55,1.55),"+":()=>zoom=clamp(zoom*1.1,MIN_ZOOM,MAX_ZOOM),"-":()=>zoom=clamp(zoom/1.1,MIN_ZOOM,MAX_ZOOM)};
    if(actions[e.key]){e.preventDefault();actions[e.key]();requestDraw();}
  });
  q("exaggeration").oninput=function(){exaggeration=+this.value;q("exaggeration-out").textContent=exaggeration.toLocaleString("id-ID")+"×";requestDraw();};
  q("ellipsoid-opacity").oninput=function(){opacity=+this.value/100;q("ellipsoid-opacity-out").textContent=this.value+"%";requestDraw();};
  q("show-ellipsoid").onchange=function(){showE=this.checked;requestDraw();};
  q("show-geoid").onchange=function(){showG=this.checked;requestDraw();};
  q("show-coast").onchange=function(){showCoast=this.checked;requestDraw();};
  q("true-scale").onclick=function(){
    q("exaggeration").value="1";q("exaggeration").oninput();
  };
  q("spin").onchange=function(){spin=this.checked;lastTime=0;requestDraw();};
  q("reset-view").onclick=function(){yaw=-1.05;pitch=-.24;zoom=DEFAULT_ZOOM;requestDraw();};
  q("side-view").onclick=function(){yaw=Math.PI/2;pitch=0;zoom=DEFAULT_ZOOM;requestDraw();};
  if(window.ResizeObserver){
    const observer=new ResizeObserver(requestDraw);
    for(const element of [canvas,status,caption])observer.observe(element);
  }
  else window.addEventListener("resize",requestDraw);
  status.textContent="EGM96 · data NGA · grid 2°";
  requestDraw();
})();

