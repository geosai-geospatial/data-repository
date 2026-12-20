const test=require("node:test"),assert=require("node:assert/strict");
const {index,band,camera,coords,project,WIDTH,HEIGHT,NODATA}=require("../public/assets/js/rainfall.js");
test("north-up 0.1° grid and longitude seam",()=>{
 assert.equal(index(89.95,-179.95),0);assert.equal(index(-89.95,179.95),WIDTH*HEIGHT-1);
 assert.equal(index(0,180),index(0,-180));assert.equal(index(0,181),index(0,-179));
});
test("class boundaries and no data",()=>{assert.equal(band(0),0);assert.equal(band(249),0);assert.equal(band(250),1);assert.equal(band(5000),6);assert.equal(band(NODATA),-1);});
test("sphere inverse and projection agree",()=>{const cam=camera(118*Math.PI/180,-3.5*Math.PI/180);const g=coords(0,0,cam);assert.ok(Math.abs(g[0]+3.5)<1e-9&&Math.abs(g[1]-118)<1e-9);const p=project(-8.65,115.2,cam),back=coords(p[0],p[1],cam);assert.ok(Math.abs(back[0]+8.65)<1e-9&&Math.abs(back[1]-115.2)<1e-9);assert.equal(coords(1,1,cam),null);});
