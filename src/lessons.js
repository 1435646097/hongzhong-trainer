const Lessons = (() => {
  // A lesson and its explanation always undergo the same suit permutation and reflection.
  const bank = [
    ['2349/34566/2378/1','先找孤张','9万离别的万子太远。留着23条和78条，哪边先凑成顺子，红中就去补另一边。'],
    ['234567/33789/245','两头都能接','留45条，摸3条或6条都能成顺子。要是留24条，就只能靠3条或红中来补。'],
    ['112288/3377/5699','认出七对','已经有六对了！56条看着能连起来，拆开却能直接听七对。留下哪张，就等那张或红中。'],
    ['12359/456/2278/11','红中别急着定','5万在中间，比9万更容易搭上新牌。两张红中可以一起帮它凑顺子，也可以分一张给78条。'],
    ['23456/12377/5689','多留一条路','23456万能接1万、4万、7万。留56条还能接4条和7条，比留89条多一头。'],
    ['12389/34566/2349','保住现成的组','89万虽然只等7万或红中，但已经搭上了。9条离234条太远，先放掉它。'],
    ['23489/45677/235/1','两面胜过夹张','留下23条能接1条或4条，留下35条只接4条。红中可以等摸完牌再决定补哪边。'],
    ['1111/3355/226899','四张算两对','没开杠的四张1万可以算两对。这手已经有六对，6条和8条留一张等配对就行。'],
    ['122345/567/3378/1','顺子可以重排','打掉多出的一张2万，12345万就能灵活拆成两组。3万、6万都能帮忙，红中还能照顾78条。'],
    ['111789/2389/4479','保留两面','23筒能接1筒和4筒。89筒只差7筒，79条只差8条，这两搭拆哪一搭都行。'],
    ['2349/34566/46789','看清缺口','留住46条，摸5条就能补成顺子。9万和234万接不上，先打它就能听牌。'],
    ['234567/2245/558/1','对子也能变刻子','留下22筒、55条和45筒。摸到3筒或6筒能接顺子，摸2筒或5条也能变刻子，红中补另一组。'],
    ['112288/3377/569/1','红中凑七对','已经有五对了。三张单牌里留两张，摸到其中任意一张，红中就能和另一张凑成最后一对。'],
    ['123467/2367/22/11','拆开四连张','1234万去掉任一头，剩下三张刚好成顺子。两张红中可以帮另外三搭里的任意两搭。'],
    ['233456/33678/235','先留两头','23条能接1条和4条，35条只能接4条。万子里多出的3万还有用，先别急着拆。'],
    ['2349/34566/23678','先留一对将','66筒正好做将。留23条，摸1条、4条或红中就能胡，不用拆开现成的对子。'],
    ['23456/12377/568/1','五连张的好处','23456万能接1万、4万或7万。条子留下56条，两边都能接，红中可以补任一边。'],
    ['113388/227/569/11','两张红中凑七对','已经有四对。四张单牌留三张，只要摸到其中一张配对，两张红中就能各补一对。'],
    ['2349/44567/2347/1','让红中帮中张','9万在边上，7条能搭的牌更多。留下7条，摸到5条到9条中的任意一张，都能和红中凑一组。'],
    ['234678/3356/2479','别拆好搭子','56筒能接4筒或7筒，24条和79条都只缺中间一张。拆条子中的任一搭，保住56筒。']
  ];
  const harder=typeof module!=='undefined'?require('./challenges.js'):Challenges;
  const Kong=typeof module!=='undefined'?require('./kong.js'):KongLessons;
  const banks=[bank,...harder];
  const oldCounts=banks.map(rows=>rows.length);
  const levels=['入门','进阶','高手'];
  const counts=oldCounts.map((n,level)=>n+Kong.templates(level).length);
  const starts=[0];
  for(const n of counts)starts.push(starts.at(-1)+n*48);
  const levelOf=id=>starts.findIndex(start=>start>id)-1;
  // Shuffle base rows without replacement. Pick one of 48 views per row.
  function shuffle(level,skip=0){
    const n=counts[level];
    const deck=Array.from({length:n-skip},(_,i)=>starts[level]+skip+i+n*Math.floor(Math.random()*48));
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  const orders = ['012','120','201','021','210','102'];
  function make(id) {
    const level=levelOf(id), offset=id-starts[level], cycle=Math.floor(offset/counts[level]), row=offset%counts[level];
    if(row>=oldCounts[level]){const q=Kong.make(level,row-oldCounts[level],cycle);q.id=id;q.level=level;return q;}
    const rows=banks[level],[code,second,reason]=rows[row];
    const phase=[[59,45,39,30,20],[59,45,39,30,20],[59,45,40,39,30,20,19,10,1]][level];
    const wallLeft=phase[(row+cycle)%phase.length],stage=wallLeft>=40?'早期':wallLeft>=20?'中期':'尾局';
    const order=orders[cycle%6], flip=Math.floor(cycle/6)%8;
    const rank=(s,n)=> (flip & (1<<s)) ? 10-n : +n;
    const transform=code=>Mahjong.parse(code).map(t=>{
      const s=Math.floor(t/9);
      return s===3 ? 27 : 9*order[s]+rank(s,t%9+1)-1;
    }).sort((a,b)=>a-b);
    const hand=transform(code), river=level===2?transform(second):[];
    if(level){
      const options=Mahjong.analyze(hand,river), [best,next]=options;
      const raw=river.length?Mahjong.analyze(hand):options;
      const before=raw.find(o=>o.tile===best.tile);
      const title=!before.best?'牌河改变了选择':best.left===2?'摸哪张能听牌':best.draws.length<=next.draws.length?'数张数，别只数种类':'多留几张胡牌机会';
      const describe=o=>`打${Mahjong.name(o.tile)}有 ${o.total} 张`;
      const text=!before.best
        ? `只看手牌，${describe(raw[0])}，${describe(before)}。扣掉牌河里已出的牌，打${Mahjong.name(raw[0].tile)}只剩 ${options.find(o=>o.tile===raw[0].tile).total} 张，${describe(best)}，反而更好。`
        : `有 ${options.filter(o=>o.left===best.left).length} 种打法${best.left===1?'能直接听牌':'最快再摸两张就能胡'}。${describe(best)}${best.left===1?'能胡的牌':'能让你听牌的进张'}，比打${Mahjong.name(next.tile)}多 ${best.total-next.total} 张。`;
      const seen=Mahjong.count([...hand,...river]), handCounts=Mahjong.count(hand);
      for(const option of options){
        const remaining=handCounts.slice();remaining[option.tile]--;
        option.kongWaitTiles=[0,9,18].flatMap(start=>Array.from({length:9},(_,i)=>start+i).filter(t=>remaining[t]>=3&&seen[t]<4));
        option.kongWait=option.kongWaitTiles.length>0;
        option.kongAcceptable=option.kongWait&&wallLeft>=20;
      }
      return {id,level,hand,river,title,text,options,wallLeft,stage,reversed:!before.best};
    }
    const text=reason.replace(/(\d*)(万|筒|条)/g,(_,digits,suit)=>{
      const s='万筒条'.indexOf(suit);
      return [...digits].map(n=>rank(s,n)).sort().map(n=>'〇一二三四五六七八九'[n]).join('')+'万筒条'[order[s]];
    });
    const options=Mahjong.analyze(hand),seen=Mahjong.count(hand),handCounts=Mahjong.count(hand);
    for(const option of options){
      const remaining=handCounts.slice();remaining[option.tile]--;
      option.kongWaitTiles=[0,9,18].flatMap(start=>Array.from({length:9},(_,i)=>start+i).filter(t=>remaining[t]>=3&&seen[t]<4));
      option.kongWait=option.kongWaitTiles.length>0;
      option.kongAcceptable=option.kongWait&&wallLeft>=20;
    }
    return {id,level,hand,river,title:second,text,options,wallLeft,stage};
  }
  return {make,levels,starts,counts,shuffle,levelOf,size:starts.at(-1)};
})();
if (typeof module!=='undefined') module.exports=Lessons;
