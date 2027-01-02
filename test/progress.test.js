const test=require('node:test');
const assert=require('node:assert/strict');
process.env.PRACTICE_PASSWORD='test-password';
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
global.Mahjong=require('../src/engine.js');
const Progress=require('../src/progress.js');
const Lessons=require('../src/lessons.js');
const createServer=require('../serve.js');

test('all three difficulties mix original and kong questions into one shuffled round',()=>{
  assert.deepEqual(Lessons.counts,[30,130,600]);
  for(let level=0;level<3;level++){
    const start=Lessons.starts[level],count=Lessons.counts[level],ids=Lessons.shuffle(level);
    assert.equal(ids.length,count);
    assert.equal(new Set(ids.map(id=>(id-start)%count)).size,count);
    assert.ok(ids.every(id=>Lessons.levelOf(id)===level));
    assert.ok(ids.some(id=>Lessons.make(id).kind==='kong'));
    assert.ok(ids.some(id=>Lessons.make(id).kind!=='kong'));
    const first=Progress.deal(level,ids.slice());
    assert.equal(first.batch.length,5);assert.equal(first.deck.length,count-5);
    assert.equal(Progress.valid({format:Progress.format,...first,misses:[],review:false,paused:{}}),true);
  }
});

test('previous progress is reset completely when the new format is restored',()=>{
  const old={format:Progress.oldFormat,start:5,batch:[5,6,7,8,9],answers:[{t:26,correct:true}],deck:[10],
    misses:[0],review:false,paused:{1:{start:960,batch:[960,961,962,963,964],answers:[],deck:[]}},mode:'table',
    modes:{history:[{mode:'table'}]}};
  assert.equal(Progress.isPrevious(old),true);assert.equal(Progress.valid(old),false);
  const restored=Progress.restore(old);
  assert.equal(restored.format,Progress.format);assert.equal(restored.answers.length,0);
  assert.deepEqual(restored.misses,[]);assert.deepEqual(restored.paused,{});assert.equal(restored.mode,null);
  assert.deepEqual(restored.modes.history,[]);assert.equal(Progress.valid(restored),true);
  assert.throws(()=>Progress.restore({format:Progress.format+1}),/Unsupported practice progress version/);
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

  const newer=Progress.fresh();newer.answers.push({kind:'discard',tile:2,correct:true});
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:first.revision,state:newer})});
  assert.equal(response.status,200);const second=await response.json();
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:first.revision,state})});
  assert.equal(response.status,409);assert.equal((await response.json()).revision,second.revision);
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:second.revision,state:{broken:true}})});
  assert.equal(response.status,400);
  response=await fetch(`${base}/api/progress`,{headers});assert.equal((await response.json()).revision,second.revision);
});

test('LAN API exposes a prior-format save for one revision-matched reset write',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'hongzhong-legacy-progress-'));
  const file=path.join(directory,'progress.json');
  const previous={revision:'previous-revision',state:{format:Progress.oldFormat,start:0,batch:[0,1,2,3,4],answers:[{t:2,correct:true}],
    deck:[],misses:[1],review:false,paused:{},mode:'table',modes:{history:[{mode:'table'}]}}};
  fs.writeFileSync(file,JSON.stringify(previous));
  const server=createServer(file);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));fs.rmSync(directory,{recursive:true,force:true});});
  const base=`http://127.0.0.1:${server.address().port}`;
  let response=await fetch(`${base}/api/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'test-password'})});
  const cookie=response.headers.get('set-cookie').split(';')[0],headers={'Content-Type':'application/json','Cookie':cookie};
  response=await fetch(`${base}/api/progress`,{headers});
  assert.equal(response.status,200);assert.equal((await response.json()).revision,previous.revision);
  const fresh=Progress.fresh();
  response=await fetch(`${base}/api/progress`,{method:'PUT',headers,body:JSON.stringify({revision:previous.revision,state:fresh})});
  assert.equal(response.status,200);const replaced=await response.json();
  assert.notEqual(replaced.revision,previous.revision);assert.equal(Progress.valid(replaced.state),true);
  assert.equal(replaced.state.mode,null);assert.deepEqual(replaced.state.misses,[]);assert.deepEqual(replaced.state.modes.history,[]);
});
