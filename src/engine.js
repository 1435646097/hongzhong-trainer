const Mahjong = (() => {
  const RED = 27;
  const name = t => t === RED ? '红中' : '一二三四五六七八九'[t%9] + '万筒条'[Math.floor(t/9)];
  function parse(code) {
    return code.split('/').flatMap((s,i) => [...s].map(r => i*9 + Number(r)-1));
  }
  function count(hand) {
    const c = Array(28).fill(0);
    for (const t of hand) c[t]++;
    return c;
  }

  // For each suit, find the most natural tiles we can use in m groups and p pairs.
  // State 2*m+p allows up to four groups and one pair. Missing slots can be
  // filled by any future draw or by a joker, including an entirely absent group.
  const memo = new Map([['000000000', [0,-99,-99,-99,-99,-99,-99,-99,-99,-99]]]);
  function suit(c) {
    const key = c.join('');
    if (memo.has(key)) return memo.get(key);
    const i = c.findIndex(n => n > 0);
    c[i]--;
    const rest = suit(c);
    const out = rest.slice(); // leave this tile unused
    function add(prev, n, pair = false) {
      for (let j=0; j<(pair ? 10 : 8); j+=pair ? 2 : 1) {
        const k = j + (pair ? 1 : 2);
        out[k] = Math.max(out[k], prev[j]+n);
      }
    }
    add(rest,1); add(rest,1,true);
    if (c[i]) {
      c[i]--;
      const two = suit(c);
      add(two,2); add(two,2,true);
      if (c[i]) { c[i]--; add(suit(c),3); c[i]++; }
      c[i]++;
    }
    for (const j of [i+1,i+2]) {
      if (!c[j]) continue;
      c[j]--; add(suit(c),2);
      if (j===i+1 && c[i+2]) { c[i+2]--; add(suit(c),3); c[i+2]++; }
      c[j]++;
    }
    c[i]++;
    memo.set(key, out);
    return out;
  }
  function distance(c,fixedGroups=0) {
    let pairs = 0, singles = 0;
    for (let i=0; i<RED; i++) { pairs += c[i]>>1; singles += c[i]%2; }
    const seven = fixedGroups ? -99 : 2*pairs + Math.min(7-pairs, singles);
    let prev = suit(c.slice(0,9));
    for (let s=9; s<=18; s+=9) {
      const part = suit(c.slice(s,s+9)), next = Array(10).fill(-99);
      for (let i=0; i<10; i++) for (let j=0; j+i<10; j++) {
        if (i & j & 1) continue;
        next[i+j] = Math.max(next[i+j], prev[i]+part[j]);
      }
      prev = next;
    }
    return Math.max(0,14 - fixedGroups*3 - Math.max(seven,...prev) - c[RED]);
  }
  function analyze(hand, river=[], fixed=[]) {
    // Discards reduce the unseen pool but cannot be used to complete a group.
    // Fixed groups may be passed as a count (for a synthetic state) or as the
    // actual exposed meld arrays, whose tiles also count as seen.
    const fixedTiles=Array.isArray(fixed)?fixed.flatMap(group=>Array.isArray(group)?group:[]):[];
    const fixedGroups=Array.isArray(fixed)?fixed.length:fixed||0;
    const seen = count([...hand,...river,...fixedTiles]), c = count(hand), options = [];
    for (let t=0; t<RED; t++) {
      if (!c[t]) continue;
      c[t]--;
      const left=distance(c,fixedGroups), draws=[];
      let total=0;
      for (let d=0; d<=RED; d++) {
        if (seen[d]===4) continue;
        c[d]++;
        if (distance(c,fixedGroups)<left) {
          draws.push({tile:d,n:4-seen[d]});
          total+=4-seen[d];
        }
        c[d]--;
      }
      options.push({tile:t,left,draws,total});
      c[t]++;
    }
    options.sort((a,b) => a.left-b.left || b.total-a.total || a.tile-b.tile);
    for(const o of options) o.best = options.length>0 && o.left===options[0].left && o.total===options[0].total;
    return options;
  }
  function canWin(hand,fixedGroups=0) {
    return distance(count(hand),fixedGroups)===0;
  }
  // Enumerate real examples from this hand only. The joker can be reassigned later.
  function examples(hand) {
    const c=count(hand), result=[];
    for(let i=0; i<RED; i++) {
      if (c[i]>=2) result.push({kind:'刻子',tiles:[i,i,RED],as:i});
      if (i%9<=6) for(let j=i; j<=i+2; j++) {
        const natural=[i,i+1,i+2].filter(t=>t!==j);
        if(natural.every(t=>c[t])) result.push({kind:'顺子',tiles:[i,i+1,i+2].map(t=>t===j ? RED:t),as:j});
      }
      if (c[i]) result.push({kind:'将',tiles:[i,RED],as:i});
    }
    return result;
  }
  // Produce one complete layout for the player to inspect, including each joker's role.
  function layout(hand) {
    const c=count(hand), pairs=[];
    for (let t=0;t<RED;t++) {
      for(let i=0;i+1<c[t];i+=2)pairs.push([t,t]);
      if(c[t]%2)pairs.push([t,RED]);
    }
    if(pairs.length<=7){
      while(pairs.length<7)pairs.push([RED,RED]);
      return pairs.map(([t,u])=>[{tile:t,as:t},{tile:u,as:t}]);
    }
    function form(needsPair){
      const t=c.findIndex((n,i)=>i<RED&&n>0);
      if(t<0){
        const groups=[];
        const wild=()=>({tile:RED,as:RED});
        for(let j=needsPair?2:0;j<c[RED];j+=3)groups.push([wild(),wild(),wild()]);
        if(needsPair)groups.push([wild(),wild()]);
        return groups;
      }
      const possibilities=[];
      if(needsPair)possibilities.push([t,t]);
      possibilities.push([t,t,t]);
      for(let i=t-2;i<=t;i++)if(i>=0&&i%9<=6)possibilities.push([i,i+1,i+2]);
      for(const target of possibilities){
        const part=target.map(as=>{
          const tile=c[as]>0?as:RED;
          c[tile]--;return {tile,as};
        });
        const pair=target.length===2;
        const rest=c[RED]>=0 ? form(needsPair&&!pair) : null;
        for(const x of part)c[x.tile]++;
        if(rest)return pair?[...rest,part]:[part,...rest];
      }
      return null;
    }
    return form(true);
  }
  return {RED,name,parse,count,distance,analyze,canWin,examples,layout};
})();
if (typeof module!=='undefined') module.exports=Mahjong;
