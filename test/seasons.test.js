const test=require("node:test"),assert=require("node:assert/strict");
const {index,band,camera,coords,project,WIDTH,HEIGHT,codes}=require("../public/assets/js/seasons.js");
test("global north-up grid and antimeridian",()=>{
 assert.equal(index(89.95,-179.95),0);assert.equal(index(-89.95,179.95),WIDTH*HEIGHT-1);
 assert.equal(index(0,180),index(0,-180));assert.equal(index(0,181),index(0,-179));
});
test("two and four season proxies preserve other climate regimes",()=>{
 assert.equal(band(2,-7),0);assert.equal(band(3,12),0);assert.equal(band(1,0),2);
 assert.equal(band(15,51),1);assert.equal(band(26,50),1);assert.equal(band(15,-40),1);
 assert.equal(band(12,10),4);assert.equal(band(12,-23.44),4);assert.equal(band(12,-23.45),1);
 assert.equal(band(16,56),5);assert.equal(band(27,61),5);assert.equal(band(28,70),5);
 assert.equal(band(4,25),3);assert.equal(band(29,-65),6);assert.equal(band(30,-85),6);
 assert.equal(band(0,0),-1);assert.equal(band(31,0),-1);assert.equal(codes[2],"Am");
});
test("every valid source class maps to a category in both hemispheres",()=>{
 for(let v=1;v<=30;v++)for(const lat of [-75,-25,-10,0,10,25,75])assert.ok(band(v,lat)>=0&&band(v,lat)<7);
});
test("inverse sphere geometry",()=>{const cam=camera(112.5*Math.PI/180,-7.5*Math.PI/180);const g=coords(0,0,cam);assert.ok(Math.abs(g[0]+7.5)<1e-9&&Math.abs(g[1]-112.5)<1e-9);const p=project(-8.65,115.2,cam),back=coords(p[0],p[1],cam);assert.ok(Math.abs(back[0]+8.65)<1e-9&&Math.abs(back[1]-115.2)<1e-9);assert.equal(coords(1,1,cam),null);});
