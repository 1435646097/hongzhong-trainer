const test=require('node:test');
const assert=require('node:assert/strict');
const M=global.Mahjong=require('../src/engine.js');
const L=require('../src/lessons.js');
const Coach=require('../src/coach.js');

// Independent win oracle. Actually remove every possible group containing the
// lowest remaining tile, trying a joker even when a natural tile is available.
function canWin(hand){
  const c=M.count(hand), red=c.pop();
  if(c.reduce((n,v)=>n+(v%2),0)<=red)return true;
  function search(jokers,needPair){
    const t=c.findIndex(n=>n>0);
    if(t===-1)return jokers%3===(needPair?2:0);
    c[t]--;
    function fill(group,j,pair){
      if(!group.length)return search(j,pair);
      const [x,...tail]=group;
      if(c[x]){
        c[x]--; const ok=fill(tail,j,pair);c[x]++;
        if(ok)return true;
      }
      return j>0 && fill(tail,j-1,pair);
    }
    let win=(needPair && fill([t],jokers,false))||fill([t,t],jokers,needPair);
    for(let i=t-2;i<=t&&!win;i++){
      if(i<0 || i%9>6)continue;
      win=fill([i,i+1,i+2].filter(x=>x!==t),jokers,needPair);
    }
    c[t]++;
    return win;
  }
  return search(red,true);
}
test('arbitrary pair, wild pair and sequence, four copies in seven pairs',()=>{
  for(const code of ['123456/789/55599','123456/789/5559/1','123456/789/555/11','1111/3355/226699','1111/3355/22669/1','1111/3355/2269/11','234567/333/2377/1']){
    const hand=M.parse(code);
    assert.equal(hand.length,14,code);
    assert.ok(canWin(hand),code);
    assert.equal(M.distance(M.count(hand)),0,code);
  }
  const e=M.examples(M.parse('23///1'));
  assert.deepEqual(e.filter(x=>x.kind==='顺子').map(x=>x.as),[0,3]);
});
test('all base hands and every possible draw checked against independent win oracle',()=>{
  for(const [level,start] of L.starts.slice(0,-1).entries())for(let id=start; id<start+L.counts[level]; id++){
    const {hand,river,options:opts}=L.make(id), seen=M.count([...hand,...river]);
    assert.ok(!canWin(hand));
    assert.equal(opts.length,new Set(hand.filter(t=>t!==27)).size);
    assert.ok(opts.some(o=>!o.best));
    for(const o of opts){
      assert.notEqual(o.tile,27);
      const remaining=hand.slice();remaining.splice(remaining.indexOf(o.tile),1);
      const wins=[];
      for(let t=0;t<28;t++)if(seen[t]<4 && canWin([...remaining,t]))wins.push(t);
      assert.equal(o.left===1,wins.length>0,`${id} discard ${o.tile}`);
      if(o.left===1)assert.deepEqual(o.draws.map(d=>d.tile),wins);
      for(const d of wins){
        const h=[...remaining,d];
        const layout=M.layout(h);
        assert.deepEqual(M.count(layout.flat().map(x=>x.tile)),M.count(h));
        assert.ok([5,7].includes(layout.length));
        for(const g of layout){
          const a=g.map(x=>x.as);
          assert.ok(g.every(x=>x.tile===27 || x.as===x.tile));
          assert.ok(a.every(x=>x===a[0]) || (a.length===3 && a[0]%9<=6 && a[0]+1===a[1]&&a[1]+1===a[2]));
        }
      }
      assert.equal(o.total,o.draws.reduce((n,d)=>n+4-seen[d.tile],0));
      assert.equal(o.best,o.left===opts[0].left&&o.total===opts[0].total);
    }
  }
});
test('compare one step before listening by trying two draws and a discard',()=>{
  for(const id of [4,9,14,19,L.starts[1]+1,L.starts[2]+1,L.starts[2]+3]){
    const {hand,river,options}=L.make(id),seen=M.count([...hand,...river]);
    for(const o of options.filter(o=>o.left===2)){
      const base=hand.slice();base.splice(base.indexOf(o.tile),1);
      const useful=[];
      for(let t=0;t<28;t++){
        if(seen[t]>=4)continue;
        const drawn=[...base,t];
        outer:for(const discard of new Set(drawn)){
          if(discard===27)continue;
          const next=drawn.slice();next.splice(next.indexOf(discard),1);
          for(let d=0;d<28;d++){
            if(seen[d]+Number(t===d)<4 && canWin([...next,d])){useful.push(t);break outer;}
          }
        }
      }
      assert.deepEqual(o.draws.map(d=>d.tile),useful);
    }
  }
});
test('suit and number changes preserve distance, ranking and visible counts in every level',()=>{
  const canonical=[];
  for(let i=0;i<L.size;i++){
    const q=L.make(i),seen=M.count([...q.hand,...q.river]);
    assert.equal(q.hand.length,14);assert.ok(seen[27]<=2&&Math.max(...seen)<=4);
    assert.equal(q.river.length,q.level===2?12:0);
    assert.ok(!q.text.includes('undefined'));
    const ranks=q.options.map(x=>[x.left,x.total,x.draws.length,x.best]).sort();
    const start=L.starts[q.level],base=start+(i-start)%L.counts[q.level];
    if(q.level===2){
      const hint=Coach.hint(q);
      assert.deepEqual(hint.pair,q.options.slice(0,2).map(o=>o.tile).sort((a,b)=>a-b));
      assert.ok(hint.saying && hint.clue && !hint.clue.includes('undefined'));
    }
    if(i===base)canonical[i]=ranks;else assert.deepEqual(ranks,canonical[base]);
  }
});
test('hard hands require a close choice, with 300 genuine changes of answer in expert mode',()=>{
  const hands=new Set(); let changed=0;
  for(const level of [1,2]){
    const start=L.starts[level];
    assert.equal(new Set(L.shuffle(level).map(id=>(id-start)%L.counts[level])).size,L.counts[level]);
    for(let id=start;id<start+L.counts[level];id++){
      const {hand,river,options}=L.make(id), [first,second,third]=options;
      hands.add(hand.join(','));
      assert.equal(first.left,third.left);
      assert.ok(first.total>second.total && first.total-second.total<=(level===2?2:3));
      assert.ok(first.left<=2);
      if(!M.analyze(hand).find(o=>o.tile===first.tile).best)changed++;
      for(const o of options){
        assert.ok(o.total>0);
        for(const draw of o.draws)assert.equal(draw.n,4-M.count([...hand,...river])[draw.tile]);
      }
      if(first.left===2)for(const d of first.draws){
        const next=hand.slice();next.splice(next.indexOf(first.tile),1,d.tile);
        const [follow]=M.analyze(next,[...river,first.tile]);
        assert.equal(follow.left,1);assert.ok(follow.total>0);
      }
    }
  }
  assert.equal(hands.size,600);assert.equal(changed,300);
});
test('500 independent expert hands cover classic shapes, hints and exact shortcuts',()=>{
  assert.deepEqual(L.counts,[20,100,500]);
  const keys=new Set(),coverage={},sayings=new Set();
  const total=draws=>draws.reduce((n,d)=>n+d.n,0);
  for(let i=0;i<L.counts[2];i++){
    const q=L.make(L.starts[2]+i), [best,next]=q.options;
    const c=M.count(q.hand);
    const suits=[0,9,18].map(t=>{
      const suit=c.slice(t,t+9);
      return [suit.join(''),suit.reverse().join('')].sort()[0];
    });
    keys.add(suits.sort().join('/'));
    const kinds=new Set(Coach.relevant(Coach.shapes(q.hand),best,next).map(p=>p.kind));
    if(Coach.seven(q.hand,best))kinds.add('seven');
    for(const kind of kinds)coverage[kind]=(coverage[kind]||0)+1;
    sayings.add(Coach.hint(q).kind);
    assert.ok(!Coach.route(q,best).includes('undefined'));
    for(const o of q.options.slice(1).filter(o=>o.left===best.left)){
      const {common,equal,left,right}=Coach.contrast(best,o);
      assert.ok(equal.every(([a,b])=>a.n===b.n));
      assert.equal(total(left)-total(right),best.total-o.total);
      assert.equal(total(common)+total(equal.map(pair=>pair[0]))+total(left),best.total);
      assert.ok(!right.some(r=>left.some(l=>l.n===r.n)));
    }
  }
  assert.equal(keys.size,500);
  for(const kind of ['five','four','open','gap','edge','compound','triple','seven'])assert.ok(coverage[kind]>=40,kind);
  assert.equal(sayings.size,14);
  const {left,right}=Coach.contrast(...L.make(L.starts[2]).options);
  assert.deepEqual(left.map(d=>d.n),[3]);assert.deepEqual(right.map(d=>d.n),[2]);
});
test('shuffle draws a whole round without repeating base hands and upgrades saved views',()=>{
  const start=L.starts[2];
  const base=id=>(id-start)%500;
  for(let k=0;k<5;k++){
    const deck=L.shuffle(2);
    assert.equal(deck.length,500);assert.equal(new Set(deck.map(base)).size,500);
    assert.ok(deck.every(id=>L.levelOf(id)===2));
  }
  for(const level of [0,1]){
    const deck=L.shuffle(level),count=L.counts[level];
    assert.equal(deck.length,count);assert.equal(new Set(deck.map(id=>id%count)).size,count);
  }
  const old=start+4700+25, updated=start+47*500+25;
  const save={start:old,review:true,batch:[old+1,0],saved:{batch:[old,old+1]},paused:{1:{start:960,batch:[960]}},misses:[old,1]};
  L.upgrade(save);L.upgrade(save);
  assert.equal(save.start,updated);assert.deepEqual(save.batch,[updated+1,0]);
  assert.deepEqual(save.saved.batch,[updated,updated+1]);assert.deepEqual(save.misses,[updated,1]);
  assert.equal(save.deck.length,470);assert.ok(save.deck.every(id=>base(id)>=30));
  const paused={start:0,batch:[0],paused:{2:{start:old,batch:[old]}},misses:[old]};
  L.upgrade(paused);assert.equal(paused.paused[2].start,updated);assert.equal(paused.deck.length,470);
});
test('local shape guidance catalog covers base forms and transforms',()=>{
  const examples=[
    ['23/','open'],['12/','edge'],['13/','gap'],['234/','run3'],['1234/','four'],
    ['23456/','five'],['22/','pair'],['223/','pairLink'],['2234/','compound'],['2223/','triple']
  ];
  for(const [code,kind] of examples)assert.ok(Coach.shapes(M.parse(code)).some(p=>p.kind===kind),`${code} -> ${kind}`);
  assert.equal(Coach.catalog.length,10);
  for(const item of Coach.catalog){
    assert.ok(item.name&&item.recognize&&item.use&&item.tradeoff&&item.caution,item.kind);
    assert.ok(item.example.length>=2,item.kind);
  }
  for(let level=0;level<3;level++)for(let offset=0;offset<L.counts[level];offset++)for(const cycle of [0,1,6,18,42]){
    const id=L.starts[level]+offset+cycle*L.counts[level],q=L.make(id),patterns=Coach.shapes(q.hand);
    for(const p of patterns){
      const info=Coach.guide(p.kind,q.level,p,q.river);
      assert.ok(info?.recognize&&info.use&&info.tradeoff&&info.caution,`${id}: ${p.kind}`);
    }
  }
  const expert=L.make(L.starts[2]);
  const open=Coach.guide('open',2,{kind:'open',tiles:[10,11]},[9]);
  assert.match(open.caution,/本手牌河已见/);
  assert.match(Coach.guide('open',0).tradeoff,/找候选/);
  assert.match(Coach.guide('open',1).tradeoff,/进张/);
  assert.ok(expert.options.length>1);
});
test('examples and known ties',()=>{
  const [first]=M.analyze(L.make(0).hand);
  assert.equal(first.total,19);assert.equal(first.tile,8);
  assert.deepEqual(first.draws.map(x=>M.name(x.tile)),['一条','四条','六条','九条','红中']);
  const ties=M.analyze(L.make(2).hand).filter(x=>x.best);
  assert.deepEqual(ties.map(x=>M.name(x.tile)),['五条','六条']);
});
