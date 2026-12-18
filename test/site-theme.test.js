const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const root=path.join(__dirname,"../public");
const source=fs.readFileSync(path.join(root,"assets/js/theme.js"),"utf8");
function boot(saved,systemDark,blocked=false){
 const store=new Map(saved?[["geosai.theme",saved]]:[]), events={}, attrs={}, dataset={}, meta={};
 const media={matches:systemDark,addEventListener(n,f){events.media=f;}};
 const button={setAttribute(k,v){attrs[k]=v;}};
 const document={documentElement:{dataset},querySelector(){return meta;},getElementById(){return button;},addEventListener(n,f){events[n]=f;}};
 const window={matchMedia(){return media;},addEventListener(n,f){events[n]=f;}};
 const localStorage={getItem(k){if(blocked)throw Error();return store.get(k);},setItem(k,v){if(blocked)throw Error();store.set(k,v);}};
 vm.runInNewContext(source,{window,document,localStorage});
 return {window,dataset,attrs,store,media,events,meta};
}
test("theme follows system until explicitly selected and persists between pages",()=>{
 const a=boot(null,true);
 assert.equal(a.dataset.theme,"dark");assert.equal(a.attrs["aria-pressed"],"true");
 a.media.matches=false;a.events.media();assert.equal(a.dataset.theme,"light");
 a.window.GeoSAITheme.toggle();assert.equal(a.store.get("geosai.theme"),"dark");
 const b=boot(a.store.get("geosai.theme"),false);
 assert.equal(b.dataset.theme,"dark");assert.equal(b.meta.content,"#090e19");
 b.window.GeoSAITheme.toggle();assert.equal(b.dataset.theme,"light");
 b.events.storage({key:"geosai.theme",newValue:"dark"});assert.equal(b.dataset.theme,"dark");
});
test("theme still works when storage is unavailable",()=>{
 const a=boot(null,false,true);a.window.GeoSAITheme.toggle();assert.equal(a.dataset.theme,"dark");
});
test("public pages load theme before shared styles; orbit uses shared navigation",()=>{
 const pages=fs.readdirSync(root).filter(p=>p.endsWith(".html")&&!p.startsWith("m-"));
 for(const p of pages){
   const html=fs.readFileSync(path.join(root,p),"utf8");
   const theme=html.indexOf('src="assets/js/theme.js"'), css=html.indexOf('href="assets/css/style.css"');
   assert.ok(theme>=0&&css>theme,p);
   assert.ok(html.includes('id="site-header"'),p);
 }
 const orbit=fs.readFileSync(path.join(root,"orbit-landsat.html"),"utf8");
 for(const id of ["scene","mode","speed","spin","day-night","track","play","reset","orbit-status","site-footer"])assert.ok(orbit.includes('id="'+id+'"'),id);
 assert.ok(orbit.includes('data-page="orbit-landsat"'));
 assert.ok(orbit.includes('src="assets/js/app.js"'));
});

test("GeoSAI navigation uses deployment revision for the Geoid page",()=>{
 const app=fs.readFileSync(path.join(root,"assets/js/app.js"),"utf8");
 function navigate(revision){
   const handlers={}, links=[{href:"geoid-ellipsoid.html"},{href:"geoid-ellipsoid.html"}];
   const document={
     currentScript:{src:"https://geosai.my.id/assets/js/app.js"+revision},
     baseURI:"https://geosai.my.id/orbit-landsat.html",
     body:{getAttribute(){return "orbit-landsat";}},
     getElementById(){return null;},
     addEventListener(event,callback){handlers[event]=callback;},
     querySelectorAll(selector){return selector==='a[href="geoid-ellipsoid.html"]'?
       links.map(link=>({setAttribute(key,value){link[key]=value;}})):[];}
   };
   vm.runInNewContext(app,{document,window:{SITE:{}},URL});
   handlers.DOMContentLoaded();
   return links.map(link=>link.href);
 }
 assert.deepEqual(navigate("?v=06f027d6"),["geoid-ellipsoid.html?v=06f027d6","geoid-ellipsoid.html?v=06f027d6"]);
 assert.deepEqual(navigate(""),["geoid-ellipsoid.html","geoid-ellipsoid.html"]);
 assert.deepEqual(navigate("?v=invalid"),["geoid-ellipsoid.html","geoid-ellipsoid.html"]);
});
