const test=require('node:test');
const assert=require('node:assert/strict');
global.Mahjong=require('../src/engine');
const Flexible=require('../src/flexible');
const {RED,parse,count,canWin}=Mahjong;
const hand=[...parse('23456/8/123789'),RED];

test('the shared 13-tile example exposes all five winning tiles, including red',()=>{
  assert.equal(hand.length,13);
  assert.deepEqual(Flexible.winTiles(hand).map(x=>x.tile),[0,3,6,16,RED]);
  for(const {tile} of Flexible.winTiles(hand)){
    const full=[...hand,tile];
    assert.equal(canWin(full),true);
    const solutions=Flexible.layouts(full);
    assert.ok(solutions.length>0,`no visible winning layout for ${Mahjong.name(tile)}`);
    for(const solution of solutions){
      assert.deepEqual(count(solution.flatMap(group=>group.tiles.map(x=>x.tile))),count(full));
      assert.equal(solution.reduce((n,g)=>n+g.tiles.length,0),14);
      for(const group of solution){
        const targets=group.tiles.map(x=>x.as);
        assert.ok(group.tiles.every(x=>x.tile===RED||x.tile===x.as));
        if(group.kind==='将'||group.kind==='七对'){assert.equal(group.tiles.length,2);assert.equal(targets[0],targets[1]);}
        else if(group.kind==='刻子'){assert.equal(group.tiles.length,3);assert.ok(targets.every(t=>t===targets[0]));}
        else if(group.kind==='顺子'){
          assert.equal(group.tiles.length,3);const sorted=targets.slice().sort((a,b)=>a-b);
          assert.ok(sorted[0]!==RED&&Math.floor(sorted[0]/9)===Math.floor(sorted[2]/9)&&sorted[0]%9+1===sorted[1]%9&&sorted[1]%9+1===sorted[2]%9);
        }else assert.fail(`unexpected group ${group.kind}`);
      }
    }
  }
});

test('drawing one man completes the example hand as a win, not a discard decision',()=>{
  const winning=[...hand,parse('1')[0]];
  assert.equal(winning.length,14);
  assert.equal(canWin(winning),true);
  assert.ok(Flexible.layouts(winning).length>0);
});

test('one hand can retain distinct standard and seven-pairs layouts',()=>{
  const solutions=Flexible.layouts(parse('11223344556677'));
  assert.ok(solutions.some(layout=>layout.every(group=>group.kind==='七对')));
  assert.ok(solutions.some(layout=>layout.some(group=>group.kind==='顺子')));
  assert.ok(solutions.length>1);
});

test('red substitutions stay visible in layouts and never change the physical hand',()=>{
  const redWin=Flexible.layouts([...hand,RED]);
  assert.ok(redWin.length>0);
  assert.ok(redWin.some(layout=>layout.flatMap(group=>group.tiles).some(x=>x.tile===RED&&x.as!==RED)));
  for(const layout of redWin)assert.deepEqual(count(layout.flatMap(group=>group.tiles.map(x=>x.tile))),count([...hand,RED]));
});

test('sandbox only accepts exact pairs or melds and reports alternate red roles',()=>{
  assert.deepEqual(Flexible.groupOptions([0,0]).map(x=>x.kind),['将']);
  assert.deepEqual(Flexible.groupOptions([0,1,2]).map(x=>x.kind),['顺子']);
  assert.ok(Flexible.groupOptions([0,2,RED]).some(x=>x.kind==='顺子'&&x.targets.includes(1)));
  assert.deepEqual(Flexible.groupOptions([0,4,RED]),[]);
  assert.deepEqual(Flexible.groupOptions([RED,RED]).map(x=>x.kind),['将']);
});

test('wait detection is restricted to 13 tiles and does not offer a fifth copy',()=>{
  assert.deepEqual(Flexible.winTiles([...hand,0]),[]);
  const fourOfOne=parse('1111223456789');
  assert.equal(count(fourOfOne)[0],4);
  assert.ok(!Flexible.winTiles(fourOfOne).some(x=>x.tile===0));
});
