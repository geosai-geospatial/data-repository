const {chromium}=require("playwright-core"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
(async()=>{
 const server=spawn("python3",["-m","http.server","8768","--bind","127.0.0.1","--directory","public"],{stdio:"ignore"});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch("http://127.0.0.1:8768/restorasi-pohon.html")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:["--no-sandbox"],headless:true});
  for(const [width,height] of [[1366,650],[390,844],[844,390]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width===390}),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto("http://127.0.0.1:8768/restorasi-pohon.html");
   await page.waitForFunction(()=>document.getElementById("restoration-status").textContent.includes("0,05°"),{},{timeout:60000});
   const c=page.locator("#restoration-canvas"),zoom=page.locator("#restoration-zoom-level");
   await page.waitForFunction(()=>{const c=document.getElementById("restoration-canvas");return c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[3]===255;});
   const box=await c.boundingBox(),viewer=await page.locator(".restoration-viewer").boundingBox();
   assert(box.height>120&&box.width>100);assert(viewer.y+viewer.height<=height+1);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.equal(await zoom.innerText(),"1×");
   if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"x"+height+"-initial.png"});
   const colors=await c.evaluate(c=>{const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<d.length;i+=64)if(d[i+3]===255)s.add(d[i]+","+d[i+1]+","+d[i+2]);return s.size;});
   assert(colors>3,"actual globe should contain multiple colors");
   await page.locator("#restoration-region").selectOption("indonesia");
   await c.focus();await page.keyboard.press("Enter");assert.match(await page.locator("#restoration-value").innerText(),/%|Tanpa data/);
   await page.locator("#restoration-plus").click();assert.equal(await zoom.innerText(),"1,4×");
   await c.hover();await page.mouse.wheel(0,-5000);
   await page.waitForFunction(()=>document.getElementById("restoration-zoom-level").textContent==="16×");
   assert(await page.locator("#restoration-plus").isDisabled());
   if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"x"+height+"-zoom16.png"});
   await c.hover();await page.mouse.wheel(0,10000);
   await page.waitForFunction(()=>document.getElementById("restoration-zoom-level").textContent==="0,5×");
   assert(await page.locator("#restoration-minus").isDisabled());
   if(width===390){const b=await c.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2,cdp=await page.context().newCDPSession(page),points=d=>[{x:x-d,y,id:1},{x:x+d,y,id:2}];await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points(25)});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:points(85)});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await page.waitForFunction(()=>parseFloat(document.getElementById("restoration-zoom-level").textContent.replace(",","."))>.5);await cdp.detach();}
   await page.locator("#restoration-reset").click();assert.equal(await zoom.innerText(),"1×");
   const theme=await page.locator("html").getAttribute("data-theme");await page.locator("#theme-toggle").click();assert.notEqual(await page.locator("html").getAttribute("data-theme"),theme);
   if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"x"+height+"-theme.png"});
   assert.equal(errors.length,0,errors.join("\n"));await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
