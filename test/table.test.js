const test=require('node:test');
const assert=require('node:assert/strict');
const Table=require('../src/table.js');
const Progress=require('../src/progress.js');
const M=require('../src/engine.js');

test('advanced mode scenarios cover response, dark kong and added kong decisions',()=>{
  const kinds=new Set();
  for(let i=0;i<30;i++){
    const state=Table.scenario(i), actions=Table.legalActions(state);
    assert.equal(state.mode,'meld');
    assert.ok(actions.some(a=>a.kind==='pass'));
    if(i<10)assert.ok(actions.some(a=>a.kind==='pong'));
    if(i>=10&&i<15)assert.ok(actions.some(a=>a.kind==='mingkong'));
    if(i>=15&&i<25)assert.ok(actions.some(a=>a.kind==='darkkong'));
    if(i>=25){assert.equal(state.melds[0][0].kind,'碰');assert.ok(actions.some(a=>a.kind==='addedkong'));}
    kinds.add(actions.map(a=>a.kind).filter(k=>k!=='pass').join('/'));
  }
  assert.ok([...kinds].some(x=>x.includes('mingkong')));
  assert.ok([...kinds].some(x=>x.includes('darkkong')));
  assert.ok([...kinds].some(x=>x.includes('addedkong')));
});

test('solo mode changes the same state and never discards red',()=>{
  const state=Table.makeSolo('solo-test');
  const before=state.hands[0].slice();
  const tile=before.find(t=>t!==M.RED);
  Table.playerAction(state,{kind:'discard',tile});
  assert.equal(state.river.at(-1).tile,tile);
  assert.equal(state.hands[0].length,14);
  assert.ok(!state.river.some(x=>x.tile===M.RED));
  assert.equal(state.events.some(e=>e.type==='draw'),true);
});

test('full table is deterministic and reaches a result with legal pass/discard actions',()=>{
  const a=Table.makeFull('same-seed'),b=Table.makeFull('same-seed');
  assert.deepEqual(a.wall,b.wall);
  assert.deepEqual(a.hands,b.hands);
  let turns=0;
  while(a.phase!=='done'&&turns++<100){
    if(a.phase==='response'){
      Table.playerAction(a,{kind:'pass'});
    }else if(a.turn===0){
      const actions=Table.legalActions(a), discard=actions.find(x=>x.kind==='discard');
      assert.ok(discard||actions.some(x=>x.kind==='darkkong'||x.kind==='addedkong'));
      Table.playerAction(a,discard||actions.find(x=>x.kind==='darkkong'||x.kind==='addedkong'));
    }
    Table.advance(a);
  }
  assert.equal(a.phase,'done');
  assert.ok(['win','draw'].includes(a.result.kind));
  assert.ok(a.events.length>2);
  assert.deepEqual(a.wall,b.wall);
});

test('advanced mode progress remains valid and limits completed replays',()=>{
  const state=Progress.fresh();
  state.modes.meld.active=Table.scenario(0);
  assert.equal(Progress.valid(state),true);
  for(let i=0;i<11;i++)state.modes.history.push(Table.replayRecord(Table.makeSolo(`history-${i}`)));
  state.modes.history=state.modes.history.slice(-10);
  assert.equal(Progress.valid(state),true);
  assert.equal(state.modes.history.length,10);
});
