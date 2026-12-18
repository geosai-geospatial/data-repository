const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = name => fs.readFileSync(path.join(__dirname,"../public/assets/js",name),"utf8");

function viewer(width,height,captionHeight) {
  const events={}, elements={}, frames=[];
  let bounds;
  function point(x,y) {
    assert.ok(Number.isFinite(x)&&Number.isFinite(y),"finite projection");
    bounds.left=Math.min(bounds.left,x);bounds.right=Math.max(bounds.right,x);
    bounds.top=Math.min(bounds.top,y);bounds.bottom=Math.max(bounds.bottom,y);
  }
  const ctx={
    clearRect(){bounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};},
    moveTo:point,lineTo:point,ellipse(x,y,rx,ry){point(x-rx,y-ry);point(x+rx,y+ry);},
    setTransform(){},beginPath(){},closePath(){},stroke(){},fill(){}
  };
  const status={getBoundingClientRect:()=>({bottom:100+55})};
  const caption={getBoundingClientRect:()=>({top:100+height-captionHeight})};
  const canvas={getBoundingClientRect:()=>({width,height,top:100}),getContext:()=>ctx,
    addEventListener:(name,fn)=>{events[name]=fn;},setPointerCapture(){}};
  const document={getElementById(id){
    if(id==="geoid-canvas")return canvas;if(id==="geoid-status")return status;
    return elements[id]??={};
  },querySelector:()=>caption};
  let next=0;
  const sandbox={document,window:{addEventListener(){}},atob,
    requestAnimationFrame(fn){frames.push(fn);return ++next;}};
  vm.createContext(sandbox);
  vm.runInContext(source("geoiddata.js"),sandbox);
  vm.runInContext(source("geoid.js"),sandbox);
  function draw(){assert.ok(frames.length);frames.shift()(next*16);
    assert.ok(bounds.right>bounds.left&&bounds.bottom>bounds.top,"nonblank geometry");
    const pad=Math.min(16,width*.05,height*.05);
    assert.ok(bounds.left>=pad-1e-6&&bounds.right<=width-pad+1e-6,"horizontal padding");
    assert.ok(bounds.top>=55+pad-1e-6&&bounds.bottom<=height-captionHeight-pad+1e-6,"vertical padding");
    return bounds.right-bounds.left;
  }
  function input(id,value){elements[id].value=value;elements[id].oninput();}
  function toggle(id,checked){elements[id].checked=checked;elements[id].onchange();}
  function fire(name,props){events[name]({preventDefault(){},...props});}
  return {draw,input,toggle,fire,resize(w,h,c){width=w;height=h;captionHeight=c;}};
}
for(const [width,height,caption] of [[820,710,60],[320,380,105]]) {
  test(`geoid stays inside drawable area at ${width}×${height}`,()=>{
    const v=viewer(width,height,caption);
    const initial=v.draw();
    v.fire("wheel",{deltaY:-10000});
    assert.ok(v.draw()>initial,"wheel increases visible size");
    for(const n of [20000,0,12000]){v.input("exaggeration",n);v.draw();}
    v.toggle("show-ellipsoid",false);v.draw();
    v.toggle("show-ellipsoid",true);v.toggle("show-geoid",false);v.draw();
    v.toggle("show-geoid",true);v.input("exaggeration",20000);v.draw();
    v.fire("pointerdown",{pointerId:1,clientX:20,clientY:20});
    v.fire("pointermove",{pointerId:1,clientX:180,clientY:100});v.draw();
    v.fire("pointerdown",{pointerId:2,clientX:250,clientY:140});
    v.fire("pointermove",{pointerId:2,clientX:1000,clientY:800});v.draw();
    v.fire("pointerup",{pointerId:1});v.fire("pointerup",{pointerId:2});
    v.fire("keydown",{key:"-"});const smaller=v.draw();
    v.fire("keydown",{key:"+"});assert.ok(v.draw()>smaller,"keyboard zoom increases size");
    v.resize(360,440,100);v.fire("wheel",{deltaY:-10000});v.draw();
  });
}
