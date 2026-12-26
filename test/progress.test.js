const test=require('node:test');
const assert=require('node:assert/strict');
process.env.PRACTICE_PASSWORD='test-password';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const Progress=require('../src/progress.js');
const Lessons=require('../src/lessons.js');
const createServer=require('../serve.js');

test('all three difficulties shuffle one whole round without repeating base hands',()=>{
  for(let level=0;level<3;level++){
    const ids=Lessons.shuffle(level),count=Lessons.counts[level];
    assert.equal(ids.length,count);
    assert.equal(new Set(ids.map(id=>id%count)).size,count);
    assert.ok(ids.every(id=>Lessons.levelOf(id)===level));
    const first=Progress.deal(level,ids.slice());
    assert.equal(first.batch.length,5);
    assert.equal(first.deck.length,count-5);
    assert.equal(Progress.valid({format:2,...first,misses:[],review:false,paused:{}}),true);
  }
});

test('legacy progress keeps the current group and review return path while adding per-level decks',()=>{
  const old={start:5,batch:[5,6,7,8,9],answers:[{t:26,correct:true}],misses:[0],review:false};
  const restored=Progress.restore(old);
  assert.equal(restored.start>=Lessons.starts[2],true);
  assert.equal(restored.answers.length,0);
  assert.equal(restored.deck.length,495);
  assert.equal(restored.paused[0].start,5);
  assert.equal(restored.paused[0].answers.length,1);
  assert.equal(restored.paused[0].deck.length,10);
  assert.equal(new Set([...restored.paused[0].batch,...restored.paused[0].deck].map(id=>id%20)).size,15);
  assert.equal(Progress.valid(restored),true);

  const review=Progress.restore({start:Lessons.starts[2],batch:[0,1],answers:[],
    saved:{batch:[Lessons.starts[2],Lessons.starts[2]+1,Lessons.starts[2]+2,Lessons.starts[2]+3,Lessons.starts[2]+4],answers:[{t:2,correct:true}]},
    misses:[0,1],review:true,paused:{1:{start:Lessons.starts[1],batch:[Lessons.starts[1],...Array.from({length:4},(_,i)=>Lessons.starts[1]+i+1)],answers:[]}}});
  assert.equal(review.saved.deck.length,495);
  assert.equal(review.paused[1].deck.length,95);
  assert.equal(Progress.valid(review),true);
});

test('LAN save API creates one save, rejects stale writes, and leaves invalid input untouched',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'hongzhong-progress-'));
  const file=path.join(directory,'data','progress.json');
  const server=createServer(file);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));fs.rmSync(directory,{recursive:true,force:true});});
  const base=`http://127.0.0.1:${server.address().port}`;
  let response=await fetch(`${base}/api/progress`,{cache:'no-store'});
  assert.equal(response.status,401);
  response=await fetch(`${base}/api/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'test-password'})});
  assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie').split(';')[0];
  const headers={'Content-Type':'application/json','Cookie':cookie};
  response=await fetch(`${base}/api/progress`,{headers});
  assert.equal(response.status,200);assert.equal(await response.json(),null);
  const state=Progress.fresh();
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:null,state})});
  assert.equal(response.status,200);
  const first=await response.json();assert.ok(first.revision);assert.equal(Progress.valid(first.state),true);

  const newer=Progress.fresh();newer.answers.push({t:2,correct:true});
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:first.revision,state:newer})});
  assert.equal(response.status,200);const second=await response.json();
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:first.revision,state})});
  assert.equal(response.status,409);assert.equal((await response.json()).revision,second.revision);
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:second.revision,state:{broken:true}})});
  assert.equal(response.status,400);
  response=await fetch(`${base}/api/progress`,{headers});assert.equal((await response.json()).revision,second.revision);
});
