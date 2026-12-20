const test=require("node:test"),assert=require("node:assert/strict");
const {index,band,decode,camera,coords,project,viewportRaster,limitZoom,WIDTH,HEIGHT,NODATA}=require("../public/assets/js/restoration.js");
test("global grid indexing and percentage classes",()=>{
 assert.equal(index(90,-180),0);assert.equal(index(-90,179.999),WIDTH*HEIGHT-1);
 assert.equal(index(0,180),index(0,-180));assert.equal(band(NODATA),-1);
 assert.equal(band(0),0);assert.equal(band(1),1);assert.equal(band(20),2);assert.equal(band(100),4);assert.equal(band(200),5);
 assert.throws(()=>decode(new ArrayBuffer(3)));assert.equal(decode(new ArrayBuffer(WIDTH*HEIGHT)).length,WIDTH*HEIGHT);
});
test("sphere projection inverses and zoom",()=>{
 const b=camera(105*Math.PI/180,0),p=project(15,110,b),g=coords(p[0],p[1],b);
 assert(Math.abs(g[0]-15)<1e-8&&Math.abs(g[1]-110)<1e-8);
 assert.equal(coords(1,1,b),null);assert.equal(limitZoom(.01),.5);assert.equal(limitZoom(200),16);
 const v=viewportRaster(900,500,5000,2);assert.equal(v.width,900);assert.equal(v.height,500);assert(v.nx*v.ny<=850*850+1100);
});
