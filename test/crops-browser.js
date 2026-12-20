const {chromium}=require("playwright-core"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
(async()=>{
 const server=spawn("python3",["-m","http.server","8767","--bind","127.0.0.1","--directory","public"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch("http://127.0.0.1:8767/komoditas.html")).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--no-sandbox"],headless:true});
  for(const [width,height] of [[1366,650],[390,844],[844,390],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto("http://127.0.0.1:8767/komoditas.html");
   await page.waitForFunction(()=>document.getElementById("crop-status").textContent.includes("46 tanaman"),{},{timeout:30000});
   const canvas=page.locator("#crop-canvas");
   await page.waitForFunction(()=>{const c=document.getElementById("crop-canvas");return c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3]===255;});
   const box=await canvas.boundingBox(),viewer=await page.locator(".crop-viewer").boundingBox();
   console.log(width+"×"+height+" canvas: "+Math.round(box.width)+"×"+Math.round(box.height));
   if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"x"+height+"-initial.png"});
   assert(box.height>120&&box.width>100,"globe too small");
   if(width===1366)assert(box.height>330,"desktop toolbar and legend leave too little space");
   if(width===390)assert(box.height>350,"mobile toolbar and legend leave too little space");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"horizontal overflow");
   assert(viewer.y+viewer.height<=height+1,"viewer outside viewport");
   assert.equal(await page.locator("#crop-layer option").count(),47);
   assert.equal(await page.locator("#crop-legend div").count(),13);
   await page.locator("#crop-region").selectOption("indonesia");
   await page.waitForTimeout(200);await canvas.click({position:{x:box.width/2,y:box.height/2}});assert.equal(await page.locator("#crop-value").innerText(),"Sayuran lain");
   await page.locator("#crop-layer").selectOption("rice");
   await page.waitForFunction(()=>document.getElementById("crop-status").textContent.includes("Padi"));
   await canvas.focus();await page.keyboard.press("Enter");
   assert.equal(await page.locator("#crop-value").innerText(),"Padi");assert.match(await page.locator("#crop-class").innerText(),/1\.212 ha/);
   assert.equal(await page.locator("#crop-legend div").count(),7);
   await page.waitForTimeout(200);
   const before=await canvas.evaluate(c=>c.toDataURL());
   await page.locator("#crop-grid").check();await page.waitForTimeout(250);
   assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,"grid did not render");
   const prior=await canvas.evaluate(c=>c.toDataURL());await canvas.focus();await page.keyboard.press("ArrowLeft");await page.waitForTimeout(250);
   assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),prior,"rotation did not render");
   const keyboard=await canvas.evaluate(c=>c.toDataURL());
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+45,box.y+box.height/2+12,{steps:5});await page.mouse.up();await page.waitForTimeout(200);
   assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),keyboard,"drag did not render");
   const rotated=await canvas.evaluate(c=>c.toDataURL());await page.locator("#crop-minus").click();await page.waitForTimeout(200);
   assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),rotated,"zoom did not render");
   await page.locator("#crop-reset").click();await page.waitForFunction(()=>document.getElementById("crop-status").textContent.includes("46 tanaman"));
   assert.equal(await page.locator("#crop-value").innerText(),"—");
   if(await page.locator(".nav-toggle").isVisible()){await page.locator(".nav-toggle").click();assert(await page.getByRole("link",{name:"Komoditas 3D",exact:true}).isVisible());await page.locator(".nav-toggle").click();}
   await page.waitForTimeout(200);
   if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"x"+height+"-light.png"});
   const theme=await page.locator("html").getAttribute("data-theme");await page.locator("#theme-toggle").click();assert.notEqual(await page.locator("html").getAttribute("data-theme"),theme);assert.equal(errors.length,0,errors.join("\n"));
   await page.waitForTimeout(200);
   if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"x"+height+"-dark.png"});
   console.log(width+"×"+height+": actual MapSPAM raster, viewport, selection, layer, grid, rotation, zoom, reset, menu, theme OK");
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
