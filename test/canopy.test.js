const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),zlib=require("node:zlib");
const {index,sourceKey,band,decode,camera,coords,project,viewportRaster,limitZoom,WIDTH,HEIGHT,NODATA}=require("../public/assets/js/canopy.js");
test("Web Mercator indexing, missing cells and height classes",()=>{
 assert.equal(index(85.0511287798066,-180),0);
 assert.equal(index(-85.0511287798066,179.999),WIDTH*HEIGHT-1);
 assert.equal(index(86,0),-1);assert.equal(index(-86,0),-1);
 assert.equal(sourceKey(0),"000000000");assert.equal(sourceKey(WIDTH*HEIGHT-1),"333333333");assert.equal(sourceKey(-1),null);
 assert.equal(index(0,180),index(0,-180));assert.equal(index(0,0),256*512+256);
 assert.equal(band(NODATA),-1);assert.equal(band(undefined),-1);
 assert.equal(band(0),0);assert.equal(band(1),1);assert.equal(band(50),2);assert.equal(band(100),3);assert.equal(band(200),4);assert.equal(band(300),5);
 assert.throws(()=>decode(new ArrayBuffer(3)));const bytes=new ArrayBuffer(WIDTH*HEIGHT*2);
 new DataView(bytes).setUint16(0,65535,true);new DataView(bytes).setUint16(2,145,true);
 const grid=decode(bytes);assert.equal(grid[0],NODATA);assert.equal(grid[1],145);
});
test("sphere projection inverses and zoom",()=>{
 const b=camera(105*Math.PI/180,0),p=project(15,110,b),g=coords(p[0],p[1],b);
 assert(Math.abs(g[0]-15)<1e-8&&Math.abs(g[1]-110)<1e-8);
 assert.equal(coords(1,1,b),null);assert.equal(limitZoom(.01),.5);assert.equal(limitZoom(200),16);
 const v=viewportRaster(900,500,5000,2);assert.equal(v.width,900);assert.equal(v.height,500);assert(v.nx*v.ny<=850*850+1100);
});
const file="public/assets/data/meta-canopy-v1-sampled.bin.gz";
test("actual build grid retains indexed source coverage", {skip:!fs.existsSync(file)},()=>{
 const b=zlib.gunzipSync(fs.readFileSync(file));const grid=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 const valid=Array.from(grid).filter(x=>x!==NODATA);
 assert(valid.length>50000&&valid.length<60000);assert(Math.min(...valid)===0);assert(Math.max(...valid)>50);
 assert.equal(grid[index(0,-150)],NODATA,"central Pacific");
 for(let y=0;y<HEIGHT;y+=4)for(let x=0;x<WIDTH;x+=4){
  let v=null;for(let dy=0;dy<4;dy++)for(let dx=0;dx<4;dx++){
   const n=grid[(y+dy)*WIDTH+x+dx];if(n===NODATA)continue;
   if(v===null)v=n;else assert.equal(n,v,"consistent parent sample");
  }
 }
});
