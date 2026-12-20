// Run against the real built raster, in Chrome on the Pages PR runner.
const { chromium }=require("playwright-core"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process"),{once}=require("node:events");
(async()=>{
 const server=spawn("python3",["-m","http.server","8765","--bind","127.0.0.1","--directory","public"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch("http://127.0.0.1:8765/curah-hujan.html")).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--no-sandbox"],headless:true});
  for(const [width,height] of [[1366,650],[390,844],[844,390],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto("http://127.0.0.1:8765/curah-hujan.html");
   await page.waitForFunction(()=>document.getElementById("rain-status").textContent.includes("0,1°"),{},{timeout:30000});
   await page.waitForFunction(()=>{const c=document.getElementById("rain-canvas");return c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3]===255;});
   const canvas=page.locator("#rain-canvas"),box=await canvas.boundingBox();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"horizontal overflow");
   assert(box.y+box.height<=height+1,"globe outside viewport");
   const viewer=await page.locator(".rain-viewer").boundingBox();assert(viewer.y+viewer.height<=height+1,"viewer outside viewport");
   await page.locator("#rain-region").selectOption("indonesia");await page.waitForTimeout(250);
   await canvas.click({position:{x:box.width/2,y:box.height/2}});assert.notEqual(await page.locator("#rain-value").innerText(),"—");
   await page.waitForTimeout(100);const before=await canvas.evaluate(c=>c.toDataURL());
   await page.locator("#rain-grid").check();await page.waitForTimeout(250);assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,"grid did not render");
   await page.locator("#rain-minus").click();await page.locator("#rain-reset").click();assert.equal(await page.locator("#rain-value").innerText(),"—");
   if(await page.locator(".nav-toggle").isVisible()){await page.locator(".nav-toggle").click();assert(await page.getByRole("link",{name:"Curah Hujan 3D"}).isVisible());await page.locator(".nav-toggle").click();}
   await page.locator("#theme-toggle").click();assert.equal(errors.length,0,errors.join("\n"));
   console.log(width+"×"+height+": real raster, viewport, selection, grid, reset, menu, theme OK");
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
