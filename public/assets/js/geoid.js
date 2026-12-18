(function () {
  "use strict";
  const q = id => document.getElementById(id);
  const canvas = q("geoid-canvas"), status = q("geoid-status");
  const ctx = canvas.getContext("2d");
  if (!ctx) { status.textContent = "Canvas tidak tersedia."; return; }
  const A = 6378137, B = 6356752.314245, E2 = 1 - (B/A)**2;
  const rows = 36, cols = 72;
  const points = [], faces = [];
  // Synthetic undulation (metres), smooth and single-valued at the poles.
  function undulation(lat, lon) {
    const c = Math.cos(lat), s = Math.sin(lat);
    return 55 * c*c * Math.sin(2*lon + .6) + 35 * c * s * Math.cos(lon-1) +
      25 * c*c*c * Math.cos(3*lon-2*lat) - 15 * Math.cos(2*lat);
  }
  for (let j=0;j<=rows;j++) {
    const lat = -Math.PI/2 + j*Math.PI/rows;
    for (let i=0;i<=cols;i++) {
      const lon = -Math.PI + i*2*Math.PI/cols;
      const c = Math.cos(lat), s = Math.sin(lat), normal = [c*Math.cos(lon),s,c*Math.sin(lon)];
      const radius = 1 / Math.sqrt(1-E2*s*s);
      points.push({base:[radius*normal[0],radius*(1-E2)*s,radius*normal[2]],normal,n:undulation(lat,lon)});
    }
  }
  for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
    const k=j*(cols+1)+i;
    faces.push([k,k+1,k+cols+2,k+cols+1]);
  }
  let yaw=.65, pitch=-.24, zoom=1, exaggeration=12000, opacity=.36;
  let showE=true, showG=true, spin=false, frame=0, lastTime=0;
  const pointers=new Map();
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function transform(p, factor) {
    const d=p.n*factor/A;
    const x=p.base[0]+p.normal[0]*d, y=p.base[1]+p.normal[1]*d, z=p.base[2]+p.normal[2]*d;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    const u=cy*x+sy*z, v=-sy*x+cy*z;
    return [u,cx*y-sx*v,sx*y+cx*v];
  }
  function projected(factor, w, h, r) {
    return points.map(p=>{
      const v=transform(p,factor);
      return {x:w/2+r*v[0],y:h*.45-r*v[1],z:v[2],v};
    });
  }
  function shape(path, vertices) {
    ctx.beginPath();
    path.forEach((id,i)=>{const p=vertices[id]; if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
    ctx.closePath();
  }
  function drawSurface(vertices, geoid) {
    const visible=[];
    for (const ids of faces) {
      const p=vertices[ids[0]].v, a=vertices[ids[1]].v, b=vertices[ids[3]].v;
      const u=a.map((v,i)=>v-p[i]), v=b.map((v,i)=>v-p[i]);
      let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const len=Math.hypot(...n);
      if(len<1e-10)continue;
      const center=ids.map(id=>vertices[id].v).reduce((out,p)=>out.map((v,i)=>v+p[i]/4),[0,0,0]);
      if(n.reduce((s,v,i)=>s+v*center[i],0)<0)n=n.map(v=>-v);
      n=n.map(v=>v/len);
      if(n[2]<=0)continue;
      const light=clamp(.36+.64*(n[0]*-.35+n[1]*.45+n[2]*.82),.23,1);
      visible.push({ids,z:center[2],light});
    }
    visible.sort((a,b)=>a.z-b.z);
    for(const face of visible){
      shape(face.ids,vertices);
      const color=geoid?[245,164,68]:[70,161,218];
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
    for(let j=3;j<rows;j+=6)line(Array.from({length:cols+1},(_,i)=>j*(cols+1)+i));
    for(let i=0;i<cols;i+=6)line(Array.from({length:rows+1},(_,j)=>j*(cols+1)+i));
    // Silhouette from the projected ellipsoid analytic covariance.
    const yRadius=Math.hypot(Math.cos(pitch)*B/A,Math.sin(pitch))*lastRadius;
    ctx.beginPath();ctx.ellipse(lastWidth/2,lastHeight*.45,lastRadius,yRadius,0,0,2*Math.PI);ctx.stroke();
  }
  let lastRadius=0,lastWidth=0,lastHeight=0;
  function paint(w,h) {
    const r=Math.min(w*.34,h*.32)*zoom;
    lastRadius=r;lastWidth=w;lastHeight=h;
    ctx.clearRect(0,0,w,h);
    if(showG)drawSurface(projected(exaggeration,w,h,r),true);
    if(showE){
      const ellipse=projected(0,w,h,r);
      if(!showG)drawSurface(ellipse,false);
      else {
        // Tint the whole reference ellipsoid uniformly, then show its grid.
        const yRadius=Math.hypot(Math.cos(pitch)*B/A,Math.sin(pitch))*r;
        ctx.beginPath();ctx.ellipse(w/2,h*.45,r,yRadius,0,0,2*Math.PI);
        ctx.fillStyle="rgba(67,161,221,"+(opacity*.65)+")";ctx.fill();
      }
      drawGrid(ellipse);
    }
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
      ctx.setTransform(dpr,0,0,dpr,0,0);paint(w,h);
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
      if(before>0)zoom=clamp(zoom*after/before,.65,1.55);
    }else{yaw+=(e.clientX-old.x)*.012;pitch=clamp(pitch+(e.clientY-old.y)*.012,-1.55,1.55);}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});requestDraw();
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
  canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.65,1.55);requestDraw();},{passive:false});
  canvas.addEventListener("keydown",e=>{
    const actions={ArrowLeft:()=>yaw-=.12,ArrowRight:()=>yaw+=.12,ArrowUp:()=>pitch=clamp(pitch-.12,-1.55,1.55),ArrowDown:()=>pitch=clamp(pitch+.12,-1.55,1.55),"+":()=>zoom=clamp(zoom*1.1,.65,1.55),"-":()=>zoom=clamp(zoom/1.1,.65,1.55)};
    if(actions[e.key]){e.preventDefault();actions[e.key]();requestDraw();}
  });
  q("exaggeration").oninput=function(){exaggeration=+this.value;q("exaggeration-out").textContent=exaggeration.toLocaleString("id-ID")+"×";requestDraw();};
  q("ellipsoid-opacity").oninput=function(){opacity=+this.value/100;q("ellipsoid-opacity-out").textContent=this.value+"%";requestDraw();};
  q("show-ellipsoid").onchange=function(){showE=this.checked;requestDraw();};
  q("show-geoid").onchange=function(){showG=this.checked;requestDraw();};
  q("spin").onchange=function(){spin=this.checked;lastTime=0;requestDraw();};
  q("reset-view").onclick=function(){yaw=.65;pitch=-.24;zoom=1;requestDraw();};
  q("side-view").onclick=function(){yaw=Math.PI/2;pitch=0;zoom=1;requestDraw();};
  if(window.ResizeObserver)new ResizeObserver(requestDraw).observe(canvas);
  else window.addEventListener("resize",requestDraw);
  status.textContent="Model 3D ilustratif · bukan data survei";
  requestDraw();
})();
