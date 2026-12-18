"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../public/assets/js/geoiddata.js"),"utf8"),{window});
const d = window.GEOSAI_GEOID_DATA;
const buf = Buffer.from(d.heights,"base64");
const sample = (lat,lon) => buf.readInt16LE(2*(((lat+90)/2)*180+(((lon+180)%360+360)%360)/2))/100;
test("EGM96 sample grid geometry and NGA control values",()=>{
  assert.equal(d.model,"EGM96");
  assert.equal(d.step,2);
  assert.equal(d.rows,91);
  assert.equal(d.cols,180);
  assert.equal(buf.length,91*180*2);
  // Control samples from the 15-minute GTX, rounded to centimetres.
  assert.equal(sample(0,0),17.16);
  assert.equal(sample(-8,114),33.20);
  assert.equal(sample(4,80),-105.70);
  assert.equal(sample(60,-20),60.66);
  assert.equal(sample(90,0),13.61);
  assert.equal(sample(-90,0),-29.53);
  assert.equal(sample(0,-180),sample(0,180));
  const heights=Array.from({length:d.rows*d.cols},(_,i)=>buf.readInt16LE(i*2)/100);
  assert.equal(Math.min(...heights),d.min);
  assert.equal(Math.max(...heights),d.max);
});
test("Natural Earth coastline data is complete and bounded",()=>{
  const coast=Buffer.from(d.coast,"base64");
  let offset=0,count=0;
  while(offset<coast.length){
    const n=coast.readInt16LE(offset);offset+=2;
    assert.ok(n>=2);
    for(let i=0;i<n;i++){
      assert.ok(Math.abs(coast.readInt16LE(offset))<=18000);
      assert.ok(Math.abs(coast.readInt16LE(offset+2))<=9000);
      offset+=4;
    }
    count++;
  }
  assert.equal(offset,coast.length);
  assert.equal(count,134);
});
