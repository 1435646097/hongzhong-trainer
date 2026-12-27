// The same shape tests curate the bank and explain the actual, transformed hand.
const Coach = (() => {
  const M=typeof module!=='undefined'?require('./engine.js'):Mahjong;
  const {RED,name,count}=M;
  const catalog=[
    {kind:'open',name:'两面搭子',example:[1,2],recognize:'同花色相邻两张，避开一二和八九这两种边张。',use:'例如二三万可以摸一万或四万，补成顺子。',tradeoff:'自然补牌有两头，通常比夹张多一类机会。',caution:'两头剩余张数未必相同；别只数牌的种类。'},
    {kind:'edge',name:'边张搭子',example:[0,1],recognize:'一二或八九这样的同花色相邻两张。',use:'一二只等三，八九只等七，补成顺子。',tradeoff:'可接的点数比两面少一头，其他牌形相近时常先比较它。',caution:'红中和整手里已有的组合都可能补足它，不能只凭边张就拆。'},
    {kind:'gap',name:'夹张（隔张）',example:[2,4],recognize:'同花色两张中间隔一个点数，例如三、五。',use:'摸到中间的四，可以补成顺子。',tradeoff:'自然补牌通常只有中间一种；同速时再和其他打法比剩余张数。',caution:'中间牌若已见，实际机会会减少；整手也可能有其他组法。'},
    {kind:'run3',name:'三连张',example:[1,2,3],recognize:'同花色连续三个点数，例如二三四。',use:'本身已经能组成一组顺子，也可能和邻近牌重叠成其他拆法。',tradeoff:'先看能否完整保留为一组，再看相邻牌是否形成更有用的搭配。',caution:'重叠拆法会占用不同张数，不能把同一张牌重复算成两组。'},
    {kind:'four',name:'四连张',example:[0,1,2,3],recognize:'同花色连续四个点数。',use:'去掉一头会留下三张连续牌，能组成顺子。',tradeoff:'比较去掉哪一头后，剩下的牌能否和整手其他牌衔接。',caution:'不能把两种重叠顺子同时当成两组；它们共享牌。'},
    {kind:'five',name:'五连张',example:[1,2,3,4,5],recognize:'同花色连续五个点数。',use:'摸入合适的一张后，可能拆成两组顺子。',tradeoff:'先找能组成两组的进张，再与整手其他路线比较。',caution:'两组顺子必须各有实际牌张，重叠位置不能复用。'},
    {kind:'pair',name:'对子',example:[1,1],recognize:'同一点数有两张。',use:'可作普通胡的一对将；摸到第三张时也能组成刻子。',tradeoff:'留作将还是拆一张参与顺子，要看整手还缺什么组。',caution:'对子有用途但不是必须保留；整手牌和七对路线可能改变取舍。'},
    {kind:'pairLink',name:'对子旁连张',example:[1,1,2],recognize:'对子旁边还有同花色相邻牌，例如二二三。',use:'一张二可和三连成搭子，另一张仍可保留作对子。',tradeoff:'比较保留对子和把多余牌转成顺子搭子的两种可能。',caution:'不要把同一张牌同时算进对子和顺子。'},
    {kind:'compound',name:'对子叠在连张里',example:[1,2,2,3],recognize:'连续三张中有一个点数重复，例如二二三四。',use:'重复牌可以保留作将，或拆一张参与顺子；摸进第三张时也可考虑刻子。',tradeoff:'先分别试拆，再比较整手离胡距离和进张。',caution:'拆法之间会争用同一张牌，不能把各自的好处简单相加。'},
    {kind:'triple',name:'刻子旁边有连张',example:[1,1,1,2],recognize:'三张相同牌旁边还有相邻点数。',use:'刻子可保留，也可测试拆出一张与邻牌组成顺子搭子。',tradeoff:'比较保住刻子与拆分后多出的整手路线。',caution:'拆刻子会失去原有完整组，只有整手比较更好时才值得。'}
  ];
  const guides=Object.fromEntries(catalog.map(x=>[x.kind,x]));
  function guide(kind,level=0,pattern=null,river=[]){
    const item=guides[kind];
    if(!item)return null;
    const depth=level===2?'先比较整手离胡距离；同速再数进张的未见张数，并扣掉牌河中已见的牌。':level===1?'先比较整手离胡距离；同速时再比不同进张的剩余张数。':'把它当成找候选的线索，再看整手还缺什么。';
    let caution=item.caution;
    if(level===2&&pattern&&river.length){
      const t=pattern.tiles[0],u=pattern.tiles[1];
      const candidates=kind==='open'?[t-1,u+1]:kind==='edge'?(t%9===0?[t+2]:[t-1]):kind==='gap'?[t+1]:[];
      const seen=candidates.filter(x=>x>=0&&x<RED&&Math.floor(x/9)===Math.floor(t/9)&&river.includes(x));
      if(seen.length)caution+=` 本手牌河已见${seen.map(name).join('、')}，比较时要扣除。`;
    }
    return {...item,tradeoff:`${item.tradeoff} ${depth}`,caution};
  }
  function shapes(hand){
    const c=count(hand), result=[];
    for(let t=0;t<RED;t++){
      if(!c[t])continue;
      const add=(kind,tiles)=>result.push({kind,tiles});
      const rank=t%9;
      if(c[t]>=2)add('pair',[t,t]);
      if(rank<8&&c[t+1]){
        const pair=[t,t+1];
        if(rank===0||rank===7)add('edge',pair);else add('open',pair);
        if(c[t]>=2)add('pairLink',[t,t,t+1]);
        if(c[t+1]>=2)add('pairLink',[t,t+1,t+1]);
        if(c[t]>=3)add('triple',[t,t,t,t+1]);
        if(c[t+1]>=3)add('triple',[t,t+1,t+1,t+1]);
        if(rank<=6&&c[t+2]){
          const run=[...pair,t+2];
          add('run3',run);
          if(run.some(x=>c[x]>=2))add('compound',[...run,run.find(x=>c[x]>=2)]);
          if(rank<=5&&c[t+3]){
            add('four',[...run,t+3]);
            if(rank<=4&&c[t+4])add('five',[...run,t+3,t+4]);
          }
        }
      }
      if(rank<=6&&!c[t+1]&&c[t+2])add('gap',[t,t+2]);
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
  return {catalog,guide,shapes,relevant,seven,hint,contrast,route};
})();
if(typeof module!=='undefined')module.exports=Coach;
