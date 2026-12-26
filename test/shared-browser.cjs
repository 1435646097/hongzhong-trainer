const assert=require('node:assert/strict');
process.env.PRACTICE_PASSWORD='test-password';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {chromium}=require('playwright-core');
const createServer=require('../serve.js');
const Progress=require('../src/progress.js');
(async()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'hongzhong-shared-browser-'));
  const server=createServer(path.join(directory,'progress.json'));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const url=`http://127.0.0.1:${server.address().port}/`;
    const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const computer=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];phone.on('pageerror',e=>errors.push(e));computer.on('pageerror',e=>errors.push(e));
    await phone.goto(url);
    assert.ok(await phone.evaluate(()=>getComputedStyle(document.body).backgroundImage.includes('radial-gradient')),'shared page should load the full stylesheet');
    await phone.getByRole('dialog').locator('#passwordInput').fill('test-password');
    await phone.getByRole('dialog').getByRole('button',{name:'进入练习室'}).click();
    await phone.getByRole('dialog').getByRole('button',{name:'全新开始'}).click();
    await phone.getByText('共享存档 · 已保存到电脑').waitFor();
    await computer.goto(url);
    await computer.getByRole('dialog').locator('#passwordInput').fill('test-password');
    await computer.getByRole('dialog').getByRole('button',{name:'进入练习室'}).click();
    await computer.getByText('共享存档 · 已保存到电脑').waitFor();
    assert.equal(await computer.evaluate(()=>state.answers.length),0);
    const revisionBefore=await phone.evaluate(()=>revision);
    const index=await phone.evaluate(()=>lesson.hand.indexOf(options.find(o=>o.best).tile));
    await phone.locator('.piece').nth(index).click();await phone.locator('[data-do="submit"]').click();
    await phone.waitForFunction(before=>revision!==before,revisionBefore);
    await computer.waitForFunction(()=>state.answers.length===1,null,{timeout:10000});
    assert.equal(await computer.evaluate(()=>lesson.id),await computer.evaluate(()=>state.batch[1]));
    assert.equal(await computer.evaluate(()=>state.misses.length),await phone.evaluate(()=>state.misses.length));
    assert.deepEqual(errors,[]);
    console.log('Shared browser save and stale-page refresh OK');
    await phone.close();await computer.close();
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
    fs.rmSync(directory,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
