const test=require('node:test');
const assert=require('node:assert/strict');
const M=global.Mahjong=require('../src/engine.js');
const Lessons=require('../src/lessons.js');
const Kong=require('../src/kong.js');

test('each difficulty has the agreed mixed round size and covers all kong decision categories',()=>{
  assert.deepEqual(Lessons.counts,[30,130,600]);
  for(let level=0;level<3;level++){
    const kinds=new Set();
    for(let row=0;row<Lessons.counts[level];row++){
      const q=Lessons.make(Lessons.starts[level]+row);
      if(q.kind==='kong')kinds.add(q.type==='retain'?'retain':q.type==='darkWin'||q.type==='darkLast'?'darkkong':q.type==='dark'?'darkkong':q.type==='ming'?'mingkong':'addedkong');
    }
    for(const required of ['darkkong','mingkong','addedkong','retain'])assert.ok(kinds.has(required),`${level}: ${required}`);
    const added=[10,30,100][level];
    const sceneKeys=Array.from({length:added},(_,i)=>Lessons.make(Lessons.starts[level]+[20,100,500][level]+i))
      .map(q=>JSON.stringify([q.type,q.hand,q.tile,q.stage,q.wallLeft,q.pending,q.melds,q.lastDraw]));
    assert.equal(new Set(sceneKeys).size,added,`${level}: no duplicate kong scenarios in the round`);
  }
});

test('all kong scene variants preserve physical counts and legal decision context',()=>{
  for(let level=0;level<3;level++)for(let row=0;row<[10,30,100][level];row++)for(let variant=0;variant<48;variant++){
    const q=Kong.make(level,row,variant),counts=M.count(q.hand);
    assert.equal(q.wallLeft,Kong.stages[level][row%10]);
    assert.ok(['早期','中期','尾局'].includes(q.stage));
    assert.ok(q.hand.every(t=>Number.isInteger(t)&&t>=0&&t<=27));
    assert.ok(Math.max(...counts)<=4);
    if(q.type==='dark'||q.type==='darkWin'||q.type==='darkLast'){
      assert.equal(q.hand.length,14);assert.equal(counts[q.tile],4);
      if(q.type==='darkWin'){
        assert.ok(M.canWin(q.hand));
        assert.deepEqual(q.bestActions,[{kind:'win',tile:q.tile}]);
        assert.equal(Kong.evaluate(q,{kind:'darkkong',tile:q.tile}).correct,false);
      }
      if(q.type==='darkLast'){
        assert.equal(q.wallLeft,1);assert.equal(q.stage,'尾局');
        const after=q.hand.slice();for(let i=0;i<4;i++)after.splice(after.indexOf(q.tile),1);
        assert.ok(M.canWin([...after,q.kongDraw],1));
        assert.match(q.text,/末张/);
      }
      if(q.type==='dark'&&M.canWin(q.hand))assert.equal(q.bestActions[0].kind,'win');
    }else if(q.type==='ming'){
      assert.equal(q.hand.length,13);assert.equal(counts[q.tile],3);
      assert.equal(q.pending.tile,q.tile);assert.deepEqual(q.choices.map(a=>a.kind),['mingkong','pong','pass']);
      assert.equal(q.bestActions[0].kind,'mingkong');
    }else if(q.type==='added'){
      assert.equal(q.hand.length,11);assert.equal(counts[q.tile],1);
      assert.equal(q.melds[0].tiles.length,3);
      if(M.canWin(q.hand,1))assert.equal(q.bestActions[0].kind,'win');
      else assert.equal(q.bestActions[0].kind,'addedkong');
    }else{
      assert.equal(q.type,'retain');assert.equal(q.hand.length,14);assert.equal(counts[q.holdTile],3);
      assert.ok(q.options.every(o=>typeof o.kongWait==='boolean'&&typeof o.kongAcceptable==='boolean'));
    }
  }
});

test('confirmed kong money and close-retention answers are represented without made-up probabilities',()=>{
  assert.deepEqual(Kong.money,{darkkong:60,mingkong:15,addedkong:15,win:30});
  const early=Kong.make(0,5,0),late=Kong.make(2,6,0);
  assert.equal(early.stage,'早期');assert.equal(early.holdAccepted,true);
  const hold=early.acceptableActions.find(a=>!early.bestActions.some(b=>b.tile===a.tile));
  assert.ok(hold);assert.equal(Kong.evaluate(early,hold).correct,true);
  assert.equal(Kong.evaluate(late,late.bestActions[0]).correct,true);
  assert.equal(late.stage,'尾局');
  const expertTail=Kong.make(2,8,0);
  assert.equal(expertTail.wallLeft,1);assert.equal(expertTail.type,'darkLast');
  assert.match(early.text,/第四张尚未见到/);
});

test('stage thresholds preserve early/middle and middle/late boundaries',()=>{
  const expected=[
    [40,'早期'],[39,'中期'],[20,'中期'],[19,'尾局']
  ];
  for(const [wall,stage] of expected){
    const oldScene=Array.from({length:Lessons.counts[2]},(_,i)=>Lessons.make(Lessons.starts[2]+i))
      .find(q=>q.kind!=='kong'&&q.wallLeft===wall);
    assert.ok(oldScene,`original expert question at ${wall}`);assert.equal(oldScene.stage,stage);
    const newScene=Array.from({length:100},(_,i)=>Kong.make(2,i))
      .find(q=>q.wallLeft===wall);
    assert.ok(newScene,`kong expert question at ${wall}`);assert.equal(newScene.stage,stage);
  }
});

test('original questions expose phase-aware unseen fourth-card opportunities only when still unseen',()=>{
  let candidate=null,seenFourth=null;
  for(let level=0;level<3;level++)for(let row=0;row<[30,130,600][level];row++){
    const q=Lessons.make(Lessons.starts[level]+row);
    if(q.kind==='kong')continue;
    for(const option of q.options){
      if(option.kongWait&&q.wallLeft>=20)candidate??={q,option};
      if(!option.kongWaitTiles?.length&&q.river.length){
        const c=M.count(q.hand);
        const t=c.findIndex((n,t)=>t<27&&n===3&&M.count([...q.hand,...q.river])[t]===4);
        if(t>=0)seenFourth??={q,option,t};
      }
    }
  }
  assert.ok(candidate,'expected at least one live wait-to-kong route');
  assert.ok(candidate.option.kongWaitTiles?.length>0);
  assert.ok(seenFourth,'expected a visible fourth card in expert rivers');
  assert.equal(seenFourth.option.kongWait,false);
});
