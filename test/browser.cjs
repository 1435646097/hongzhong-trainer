// Run with playwright-core and Chrome installed.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for (const [width,height] of [[390,844],[320,650],[768,960],[1024,768],[1440,900]]){
      const p=await browser.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900});
      p.setDefaultTimeout(3000);
      const errors=[];p.on('pageerror',e=>errors.push(e));
      const act=key=>p.locator(`[data-do="${key}"]`).first().click();
      const shot=async key=>{if(process.env.SHOTS&&width===390)await p.screenshot({path:`${process.env.SHOTS}/${key}.png`,fullPage:true});};
      const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow at ${width}`);
      const answer=async best=>{
        const i=await p.evaluate(best=>lesson.hand.indexOf(options.find(o=>o.best===best).tile),best);
        await p.locator('.piece').nth(i).click();await act('submit');await fits();
        assert.equal(await p.locator('.shapeFeedback').count(),1);
      };
      await p.goto(url);await fits();
      assert.equal(await p.evaluate(()=>getComputedStyle(document.body).backgroundImage.includes('radial-gradient')),true,'felt background CSS should load');
      assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.hand')).display),'grid','hand layout CSS should load');
      await act('shapes');assert.equal(await p.locator('#dialogTitle').innerText(),'看本手牌形');assert.ok(await p.locator('.shapeCard').count()>0);await fits();
      const shapeButton=await p.locator('.shapeActions [data-do="shapes"]').evaluate(el=>({height:el.getBoundingClientRect().height,border:parseFloat(getComputedStyle(el).borderTopWidth),label:el.innerText}));
      assert.ok(shapeButton.height>=40,`shape button height at ${width}: ${shapeButton.height}`);assert.ok(shapeButton.border>=1);assert.equal(shapeButton.label,'看牌形');
      await p.locator('dialog [data-do="shapeIndex"]').click();assert.equal(await p.locator('#dialogTitle').innerText(),'局部牌形索引');assert.equal(await p.locator('.shapeCard').count(),10);await fits();
      await p.locator('dialog [data-do="shapes"]').click();await act('close');
      const level=i=>p.locator(`[data-level="${i}"]`).click();
      assert.equal(await p.locator('.riverTiles .tile').count(),12);
      const round=await p.evaluate(()=>[...state.batch,...state.deck]);
      assert.equal(round.length,500);assert.equal(new Set(round.map(id=>id%500)).size,500);
      await p.reload();assert.deepEqual(await p.evaluate(()=>[...state.batch,...state.deck]),round);
      await act('hint');assert.equal(await p.locator('.candidate').count(),2);
      assert.ok(await p.locator('.clue').innerText());await fits();await shot('hint');
      await act('hint');assert.equal(await p.locator('.candidate').count(),0);
      await act('hint');await answer(true);
      assert.equal(await p.evaluate(()=>state.answers[0].correct),true);
      assert.equal(await p.locator('.candidate').count(),0);
      assert.equal(await p.locator('.mathRow').count(),2);
      await act('retry');assert.equal(await p.locator('.candidate').count(),0);
      if(width===390){
        // Exercise the batch transition, including the boundary between rounds.
        const [unique,remaining]=await p.evaluate(()=>{
          const ids=[...state.batch];
          while(state.deck.length){actions.new();ids.push(...state.batch);}
          actions.new();
          return [new Set(ids.map(id=>id%Lessons.counts[2])).size,state.deck.length];
        });
        assert.equal(unique,500);assert.equal(remaining,495);
      }
      // Load a pre-expansion session with a known listening and two-step hand.
      await p.evaluate(()=>localStorage.setItem(storageKey,JSON.stringify({start:5760,batch:[5760,5761,5762,5763,5764],answers:[],paused:{},misses:[],review:false})));
      await p.reload();assert.equal(await p.evaluate(()=>state.deck.length),495);
      await shot('expert');await level(1);
      await act('shapes');assert.equal(await p.locator('#dialogTitle').innerText(),'看本手牌形');await act('close');
      await answer(true);await act('next');
      await level(2);assert.equal(await p.evaluate(()=>state.answers.length),0);
      assert.equal(await p.locator('.piece').count(),14);
      assert.ok(await p.locator('[data-do=submit]').isDisabled());
      await act('rules');await act('close');await act('misses');await act('close');
      await p.locator('.piece').last().click();await shot('red');await act('close');
      await act('hint');
      const slower=await p.evaluate(()=>lesson.hand.indexOf(options.find(o=>o.left>options[0].left).tile));
      await p.locator('.piece').nth(slower).click();await act('submit');
      assert.match(await p.locator('.feedback').innerText(),/试着这样拆/);await act('retry');
      await answer(false);await shot('wrong');
      assert.equal(await p.locator('.detail[open]').count(),0);
      await p.locator('.shapeFeedback [data-do="shapes"]').click();assert.equal(await p.locator('#dialogTitle').innerText(),'看本手牌形');await p.locator('dialog .dialogHead [data-do="close"]').click();
      assert.deepEqual(await p.locator('.mathRow b').allTextContents(),['3 张','2 张']);
      await p.locator('.detail summary').first().click();await p.locator('[data-win]').first().click();await shot('layout');await act('close');await act('next');
      await act('misses');await act('review');await act('hint');await answer(true);await act('next');await act('resume');
      assert.equal(await p.evaluate(()=>state.answers.length),1);
      assert.equal(await p.evaluate(()=>state.misses.length),0);
      await answer(false);await act('retry');await answer(true);
      await p.locator('.detail summary').first().click();
      await p.locator('[data-step]').first().click();await p.locator('dialog [data-win]').first().click();
      await p.locator('dialog [data-step]').click();await act('close');await act('next');
      await p.reload();assert.equal(await p.evaluate(()=>state.answers.length),2);
      await answer(true);await shot('ties');await act('next');
      await answer(true);await act('next');await answer(true);await act('next');
      await fits();await shot('summary');
      assert.equal(await p.locator('main h1').innerText(),'答对 4 / 5 题');
      const upcoming=await p.evaluate(()=>state.deck.slice(0,5));
      await act('new');assert.deepEqual(await p.evaluate(()=>state.batch),upcoming);
      assert.equal(await p.evaluate(()=>state.deck.length),490);
      await level(1);assert.equal(await p.evaluate(()=>state.answers.length),1);
      await level(0);assert.equal(await p.evaluate(()=>lesson.level),0);
      await act('shapes');assert.equal(await p.locator('#dialogTitle').innerText(),'看本手牌形');await act('close');
      assert.equal(await p.evaluate(()=>state.answers.length),0);
      assert.ok(await p.evaluate(()=>state.batch.every(id=>Lessons.levelOf(id)===0)));
      await p.evaluate(()=>localStorage.setItem(storageKey,JSON.stringify({start:5,batch:[5,6,7,8,9],answers:[{t:26,correct:true}],misses:[0],review:false})));
      await p.reload();assert.equal(await p.evaluate(()=>lesson.level),2);
      await level(0);assert.equal(await p.evaluate(()=>lesson.id),6);
      assert.equal(await p.evaluate(()=>state.misses.length),1);
      assert.deepEqual(errors,[]);await p.close();console.log(width,'OK');
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
