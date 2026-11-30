const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const wk=process.argv[2]==='webkit', engine=wk?webkit:chromium;
 const browser=await engine.launch(wk?{headless:true}:{args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,locale:'ru-RU'});
 const page=await context.newPage(); page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const url=process.argv[3]||'http://127.0.0.1:8372/';
 await page.goto(url);await page.getByRole('button',{name:'Продолжить',exact:true}).click();await page.locator('[data-action=new]').first().click();
 await page.locator('[data-field=name]').fill('Тест браузера');await page.locator('[data-cmd=save]').last().click();
 const storage=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('habitkit.web.v1')));
 assert.equal((await storage()).habits.length,1);
 await page.locator('[data-action=check]').click();assert.equal(Object.values((await storage()).habits[0].logs)[0].value,1);
 await page.locator('[data-action=view-compact]').click();assert.equal(await page.locator('.hk-mini').count(),5);
 await page.locator('[data-action=compact-settings]').click();await page.locator('[data-sheet=days][data-id="7"]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('.hk-mini').count(),7);
 await page.locator('[data-action=compact-settings]').click();
 const sheet=page.locator('#sheets .hk-sheet');
 await page.waitForFunction(()=>document.querySelector('#sheets .hk-sheet')?.getAnimations().length===0);
 const handle=await sheet.locator('.hk-handle').boundingBox();
 const x=handle.x+handle.width/2,y=handle.y+handle.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+12);
 assert.equal(await sheet.evaluate(el=>Math.round(new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)),12);
 await page.mouse.up();
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#sheets .hk-sheet')).transform==='none');
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+170,{steps:6});await page.mouse.up();
 await sheet.waitFor({state:'detached'});
 await page.locator('[data-action=view-month]').click();await page.locator('[data-action=month]').click();await page.locator('#choose-year').selectOption('2025');await page.locator('#choose-month').selectOption('04');await page.locator('[data-sheet=month]').click();assert.equal(await page.locator('.hk-monthcard [data-cell]').count(),30);
 await page.locator('[data-action=view-cards]').click();await page.locator('.hk-cardhead strong').click();assert.ok(await page.locator('.hd-layer').count());await page.locator('.hd-layer header button').first().click();
 await page.locator('[data-action=settings]').click();await page.locator('[data-act=page][data-val=theme]').click();
 await page.getByRole('button',{name:'Светлая',exact:true}).click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');await page.keyboard.press('Escape');await page.keyboard.press('Escape');
 await page.locator('[data-action=stats]').click();assert.ok(await page.locator('.hd-layer').count());await page.locator('.hd-layer header button').first().click();
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.locator('.hk-card').waitFor();
 const install=await page.evaluate(async()=>({manifest:await(await fetch('./manifest.webmanifest')).json(),cache:await caches.keys(),controls:!!navigator.serviceWorker.controller}));assert.equal(install.manifest.display,'standalone');assert.ok(install.controls);
 await context.setOffline(true);await page.reload();await page.locator('.hk-card').waitFor();
 await page.locator('[data-action=new]').first().click();await page.locator('[data-field=name]').fill('Автономно');await page.locator('[data-cmd=save]').last().click();assert.equal((await storage()).habits.length,2);
 
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);console.log('PASS',engine.name(),url,'CRUD, three dashboards, detail, statistics, settings, standalone manifest, offline cold reload and save.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
