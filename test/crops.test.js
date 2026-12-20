const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
const {index,band,category,camera,coords,project,decode,viewportRaster,limitZoom,crops,WIDTH,HEIGHT,NODATA,TRACE,ZOOM_MIN,ZOOM_MAX}=require("../public/assets/js/crops.js");
test("grid north-up, poles, seam and inverse projection",()=>{
 assert.equal(index(89.99,-179.99),0);assert.equal(index(-89.99,179.99),WIDTH*HEIGHT-1);
 assert.equal(index(0,180),index(0,-180));assert.equal(index(0,181),index(0,-179));
 const basis=camera(110.35*Math.PI/180,-7.65*Math.PI/180),p=project(-7.65,110.35,basis),g=coords(p[0],p[1],basis);
 assert(Math.abs(g[0]+7.65)<1e-9&&Math.abs(g[1]-110.35)<1e-9);
 assert.equal(coords(1,1,basis),null);
});
test("regional zoom clamps and samples the visible viewport rather than enlarging the globe buffer",()=>{
 assert.equal(limitZoom(0),ZOOM_MIN);assert.equal(limitZoom(1),1);assert.equal(limitZoom(100),ZOOM_MAX);
 const initial=viewportRaster(1000,400,180,2);
 assert.deepEqual(initial,{left:320,top:20,width:360,height:360,nx:720,ny:720});
 const regional=viewportRaster(1000,400,180*ZOOM_MAX,2);
 assert.equal(regional.left,0);assert.equal(regional.top,0);
 assert.equal(regional.width,1000);assert.equal(regional.height,400);
 assert(regional.nx>=1000&&regional.ny>=400,"regional view retains screen resolution");
 assert(regional.nx*regional.ny<=851*851,"pixel budget is bounded");
 const basis=camera(110.35*Math.PI/180,-7.65*Math.PI/180);
 const center=coords(0,0,basis),near=coords(200/(180*ZOOM_MAX),0,basis);
 assert(index(...center)!==index(...near),"regional screen samples distinct source cells");
 assert(Math.abs(near[1]-center[1])<5,"regional screen covers a smaller longitude span");
});
test("46 source codes, dominant categories and no-data classes",()=>{
 assert.equal(crops.length,46);assert.equal(new Set(crops.map(c=>c[0])).size,46);
 assert.equal(category(1),0);assert.equal(category(23),3);assert.equal(category(45),10);
 assert.equal(category(0),-2);assert.equal(category(255),-1);
 assert.equal(band(NODATA),-1);assert.equal(band(0),0);assert.equal(band(TRACE),1);assert.equal(band(10),2);assert.equal(band(3000),6);
 assert.throws(()=>decode(new ArrayBuffer(2),true),/Ukuran/);
});
test("actual packaged COG crop values when generated", {skip:!fs.existsSync(path.join(__dirname,"../public/assets/data/mapspam2020/dominant.bin.gz"))},()=>{
 const root=path.join(__dirname,"../public/assets/data/mapspam2020");
 const load=(name,d)=>{const b=zlib.gunzipSync(fs.readFileSync(path.join(root,name+".bin.gz")));return decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),d);};
 for(const [code] of crops)assert(fs.statSync(path.join(root,"crop-"+code+".bin.gz")).size>100);
 const d=load("dominant",true),rice=load("crop-rice",false),java=index(-7.65,110.35);
 assert.equal(d.ids[java],44);assert.equal(d.values[java],2716);assert.equal(rice.values[java],1212);
 assert.equal(load("crop-whea",false).values[index(67.70833333333333,24.875)],TRACE,"positive 0.5 ha must not become zero");
 assert.equal(d.ids[index(0,-140)],255);assert.equal(rice.values[index(0,-140)],NODATA);
});
