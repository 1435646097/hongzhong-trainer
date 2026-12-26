// The same shape tests curate the bank and explain the actual, transformed hand.
const Coach = (() => {
  const M=typeof module!=='undefined'?require('./engine.js'):Mahjong;
  const {RED,name,count}=M;
  function shapes(hand){
    const c=count(hand), result=[];
    for(let t=0;t<RED;t++){
      if(!c[t])continue;
      const add=(kind,tiles)=>result.push({kind,tiles});
      const rank=t%9;
      if(rank<8 && c[t+1]){
        const pair=[t,t+1];
        if(rank===0||rank===7)add('edge',pair);else add('open',pair);
        if(c[t]>=3||c[t+1]>=3)add('triple',pair);
        if(rank<=6 && c[t+2]){
          const run=[...pair,t+2];
          if(run.some(x=>c[x]>=2))add('compound',run);
          if(rank<=5 && c[t+3]){
            add('four',[...run,t+3]);
            if(rank<=4 && c[t+4])add('five',[...run,t+3,t+4]);
          }
        }
      }
      if(rank<=6 && !c[t+1] && c[t+2])add('gap',[t,t+2]);
    }
    return result;
  }
  const only=(a,b)=>a.draws.filter(d=>!b.draws.some(x=>x.tile===d.tile));
  function relevant(patterns,a,b){
    const focus=new Set([a.tile,b.tile,...only(a,b).map(d=>d.tile),...only(b,a).map(d=>d.tile)]);
    return patterns.filter(p=>p.tiles.some(t=>focus.has(t)));
  }
  function seven(hand,o){
    if(o.left!==1)return false;
    const c=count(hand);c[o.tile]--;
    const singles=c.slice(0,RED).filter(n=>n%2).length;
    return o.draws.some(({tile})=>tile===RED?singles<=c[RED]+1:singles+(c[tile]%2?-1:1)<=c[RED]);
  }
  const sayings={
    five:'五连先看中间，再看两头能不能接。',
    four:'四连拆一头，剩下三张成顺子。',
    compound:'对子夹在顺里，做将、拆顺都试试。',
    triple:'刻子旁边有连张，抽一张再看顺子。',
    gap:'隔一张，找中间；先看缺口还剩几张。',
    edge:'一二等三，八九等七，边上少一头。',
    open:'两面先看两头，哪头见得多就少算几张。',
    seven:'对子多，先数对；七对、普通胡都看一遍。',
    red:'一张红中别定死，先试补顺，再试配将。',
    double:'双中先分开试，再看合起来能不能做将。',
    river:'先看手牌谁占优，再看牌河扣了谁。',
    fewer:'别数几种，数剩几张。',
    cancel:'同样快，共同的不算，只比不同的。',
    step:'还差两步，先找摸什么能听牌。'
  };
  function hint(q){
    const [a,b]=q.options, c=count(q.hand), patterns=relevant(shapes(q.hand),a,b);
    const find=kind=>patterns.find(p=>p.kind===kind);
    const choices=[];
    if(seven(q.hand,a)||seven(q.hand,b))choices.push('seven');
    for(const k of ['five','compound','triple','four'])if(find(k))choices.push(k);
    if(c[RED])choices.push(c[RED]===2?'double':'red');
    if(q.reversed)choices.push('river');
    if(a.draws.length<b.draws.length)choices.push('fewer');
    for(const k of ['open','gap','edge'])if(find(k))choices.push(k);
    choices.push(a.left===2?'step':'cancel');
    const kind=choices[0]==='seven'?'seven':choices[q.id%choices.length];
    const p=find(kind);
    let clue;
    if(p){
      const [t,u]=p.tiles;
      const run=p.tiles.map(x=>x%9+1).join('')+'万筒条'[Math.floor(t/9)];
      const ends=[t-1,p.tiles.at(-1)+1].filter(x=>Math.floor(x/9)===Math.floor(t/9));
      if(kind==='five')clue=`把 ${run} 单独看，试着接${[...ends,t+2].sort((x,y)=>x-y).map(name).join('、')}，能拆成两组顺子。`;
      if(kind==='four')clue=`看 ${run}，分别盖住第一张和最后一张，看看余下的牌怎么搭。`;
      if(kind==='compound')clue=`看 ${run}，${name(p.tiles.find(x=>c[x]>=2))}有重复，试试把其中一张挪去凑顺子。`;
      if(kind==='triple')clue=`先把三张${name(c[t]>=3?t:u)}拆成一对和一张，看看那张能跟谁连。`;
      if(kind==='gap')clue=`看 ${run}，中间缺${name(t+1)}，数数手上和牌河见了几张。`;
      if(kind==='edge'||kind==='open')clue=`只看 ${run}，接${ends.map(name).join('或')}能成顺子。再扣掉看得见的牌。`;
    }else if(kind==='seven'){
      const pairs=c.slice(0,RED).reduce((n,x)=>n+(x>>1),0);
      clue=`不算红中，手里有 ${pairs} 对。分别试打这两张，看看还缺几对。`;
    }else if(kind==='red'||kind==='double'){
      const e=M.examples(q.hand).find(x=>x.kind==='顺子');
      clue=e?`试让红中当${name(e.as)}，凑${e.tiles.map(x=>name(x===RED?e.as:x)).join('、')}。再试把红中留给别处。`:'把红中分别配给两张单牌做将，看看余下的牌怎么搭。';
    }else{
      const river=new Set(q.river);
      const key=[...only(a,b),...only(b,a)].map(d=>d.tile).filter(t=>river.has(t)).sort((x,y)=>x-y);
      clue=key.length?`重点看牌河里的${key.map(name).join('、')}。想一想，每种牌该从哪边扣？`:'两边都能用的进张先划掉，只数各自多出来的牌。';
    }
    const pair=[a.tile,b.tile].sort((x,y)=>x-y);
    return {kind,pair,saying:sayings[kind],clue:`打${pair.map(name).join('或打')}${a.left===1?'都能听牌':'都还差两步'}。${clue}`};
  }
  // Equal unseen counts can cancel even when the tile names differ.
  function contrast(a,b){
    const common=a.draws.filter(d=>b.draws.some(x=>x.tile===d.tile));
    const right=only(b,a), left=[], equal=[];
    for(const d of only(a,b)){
      const i=right.findIndex(x=>x.n===d.n);
      if(i<0)left.push(d);else equal.push([d,right.splice(i,1)[0]]);
    }
    return {common,equal,left,right};
  }
  function route(q,best){
    const hand=q.hand.slice(), draw=best.draws.find(d=>d.tile!==RED)||best.draws[0];
    hand.splice(hand.indexOf(best.tile),1,draw.tile);
    let prefix=`打${name(best.tile)}，摸${name(draw.tile)}`;
    if(best.left===2){
      const [next]=M.analyze(hand,[...q.river,best.tile]);
      const win=next.draws.find(d=>d.tile!==RED)||next.draws[0];
      prefix+=`后打${name(next.tile)}就能听，再摸${name(win.tile)}`;
      hand.splice(hand.indexOf(next.tile),1,win.tile);
    }
    const groups=M.layout(hand);
    const parts=groups.map(g=>{
      if(g[0].as===RED)return '红中'.repeat(g.length);
      const ranks=g.map(x=>x.tile===RED?`中作${x.as%9+1}`:x.tile%9+1);
      return ranks.map(r=>typeof r==='number'?r:`（${r}）`).join('')+'万筒条'[Math.floor(g[0].as/9)];
    });
    return `${prefix}，就能凑成${groups.length===7?'七对':'四组加一对将'}：${parts.join(' · ')}。`;
  }
  return {shapes,relevant,seven,hint,contrast,route};
})();
if(typeof module!=='undefined')module.exports=Coach;
