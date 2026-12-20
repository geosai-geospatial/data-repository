// Run against the real built raster, in Chrome on the Pages PR runner.
const { chromium }=require("playwright-core"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process"),{once}=require("node:events");
(async()=>{
 const server=spawn("python3",["-m","http.server","8766","--bind","127.0.0.1","--directory","public"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch("http://127.0.0.1:8766/musim.html")).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--no-sandbox"],headless:true});
  for(const [width,height] of [[1366,650],[390,844],[844,390],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto("http://127.0.0.1:8766/musim.html");
   await page.waitForFunction(()=>document.getElementById("season-status").textContent.includes("0,1°"),{},{timeout:30000});
   await page.waitForFunction(()=>{const c=document.getElementById("season-canvas");return c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3]===255;});
   const canvas=page.locator("#season-canvas"),box=await canvas.boundingBox();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"horizontal overflow");
   assert(box.y+box.height<=height+1,"globe outside viewport");
   assert(await page.locator("#season-legend div").count()===7,"missing class legend");
   const viewer=await page.locator(".season-viewer").boundingBox();assert(viewer.y+viewer.height<=height+1,"viewer outside viewport");
   await page.locator("#season-region").selectOption("indonesia");await page.waitForTimeout(250);
   await canvas.click({position:{x:box.width/2,y:box.height/2}});assert.equal(await page.locator("#season-value").innerText(),"2 musim");
   await page.locator("#season-region").selectOption("europe");await page.waitForTimeout(300);
   const euBox=await canvas.boundingBox();await canvas.click({position:{x:euBox.width/2,y:euBox.height/2}});assert.equal(await page.locator("#season-value").innerText(),"4 musim*");
   await page.waitForTimeout(100);const before=await canvas.evaluate(c=>c.toDataURL());
   await page.locator("#season-grid").check();await page.waitForTimeout(250);assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,"grid did not render");
   await page.locator("#season-minus").click();await page.waitForTimeout(180);
   const rotated=await canvas.evaluate(c=>c.toDataURL());await canvas.focus();await page.keyboard.press("ArrowLeft");await page.waitForTimeout(250);assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),rotated,"rotation did not render");
   await page.locator("#season-reset").click();assert.equal(await page.locator("#season-value").innerText(),"—");
   if(await page.locator(".nav-toggle").isVisible()){await page.locator(".nav-toggle").click();assert(await page.getByRole("link",{name:"Musim Dunia 3D"}).isVisible());await page.locator(".nav-toggle").click();}
   await page.locator("#theme-toggle").click();assert.equal(errors.length,0,errors.join("\n"));
   console.log(width+"×"+height+": real raster, viewport, selection, grid, reset, menu, theme OK");
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});

