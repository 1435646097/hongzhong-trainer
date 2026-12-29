const Flexible = (() => {
  const RED = Mahjong.RED;
  const groupKey = group => `${group.kind}:${group.tiles.map(x=>`${x.tile}/${x.as}`).sort().join(',')}`;
  const layoutKey = groups => groups.map(groupKey).sort().join('|');
  function layouts(hand, limit=240) {
    if(hand.length!==14 || hand.some(t=>!Number.isInteger(t)||t<0||t>RED))return [];
    const counts=Mahjong.count(hand), out=new Map();
    function save(groups){if(out.size<limit)out.set(layoutKey(groups),groups.map(g=>({kind:g.kind,tiles:g.tiles.map(x=>({...x}))})));}
    function sevenPairs(c,reds,groups=[]){
      if(out.size>=limit)return;
      const first=c.findIndex(n=>n>0);
      if(first<0){
        if(reds%2)return;
        const rest=groups.slice();
        while(reds){rest.push({kind:'七对',tiles:[{tile:RED,as:RED},{tile:RED,as:RED}]});reds-=2;}
        if(rest.length===7)save(rest);
        return;
      }
      if(groups.length>=7)return;
      if(c[first]>=2){c[first]-=2;sevenPairs(c,reds,[...groups,{kind:'七对',tiles:[{tile:first,as:first},{tile:first,as:first}]}]);c[first]+=2;}
      if(reds){c[first]--;sevenPairs(c,reds-1,[...groups,{kind:'七对',tiles:[{tile:first,as:first},{tile:RED,as:first}]}]);c[first]++;}
    }
    sevenPairs(counts.slice(0,RED),counts[RED]);
    const c=counts.slice(0,RED);let reds=counts[RED];
    function walk(pairNeeded,groups){
      if(out.size>=limit)return;
      const first=c.findIndex(n=>n>0);
      if(first<0){
        if(pairNeeded){
          if(reds>=2){const rest=[...groups,{kind:'将',tiles:[{tile:RED,as:RED},{tile:RED,as:RED}]}];reds-=2;walk(false,rest);reds+=2;}
          return;
        }
        const used=groups.filter(g=>g.kind!=='将').length;
        if(used>4)return;
        const missing=4-used;
        if(reds===missing*3){const rest=groups.slice();for(let i=0;i<missing;i++)rest.push({kind:'刻子',tiles:Array.from({length:3},()=>({tile:RED,as:RED}))});save(rest);}
        return;
      }
      if(groups.length>=5)return;
      const options=[];
      if(pairNeeded){
        if(reds>=2)options.push({kind:'将',targets:[RED,RED],take:{},wild:2});
        for(let natural=1;natural<=Math.min(2,c[first]);natural++){
          const wild=2-natural;if(wild<=reds)options.push({kind:'将',targets:[first,first],take:{[first]:natural},wild});
        }
      }
      for(let start=Math.floor(first/9)*9;start<=Math.floor(first/9)*9+6;start++){
        const targets=[start,start+1,start+2];if(!targets.includes(first))continue;
        const make=(i,take,wild,hasFirst)=>{
          if(i===targets.length){if(hasFirst&&wild<=reds)options.push({kind:'顺子',targets:targets.slice(),take:{...take},wild});return;}
          const t=targets[i],max=Math.min(1,c[t]);
          for(let n=0;n<=max;n++){
            if(t===first&&n===0)continue;
            take[t]=(take[t]||0)+n;make(i+1,take,wild+1-n,hasFirst||n>0);take[t]-=n;if(!take[t])delete take[t];
          }
        };
        make(0,{},0,false);
      }
      for(let natural=1;natural<=Math.min(3,c[first]);natural++){
        const wild=3-natural;if(wild<=reds)options.push({kind:'刻子',targets:[first,first,first],take:{[first]:natural},wild});
      }
      for(const option of options){
        for(const [t,n] of Object.entries(option.take))c[+t]-=n;
        reds-=option.wild;
        const remaining={...option.take}, physical=[];
        for(const t of option.targets){
          if(remaining[t]){physical.push({tile:t,as:t});remaining[t]--;}
          else physical.push({tile:RED,as:t});
        }
        walk(pairNeeded&&option.kind!=='将',[...groups,{kind:option.kind,tiles:physical}]);
        reds+=option.wild;
        for(const [t,n] of Object.entries(option.take))c[+t]+=n;
      }
    }
    walk(true,[]);
    return [...out.values()];
  }
  function winTiles(hand,river=[]){
    if(hand.length!==13)return [];
    const seen=Mahjong.count([...hand,...river]), wins=[];
    for(let t=0;t<=RED;t++)if(seen[t]<4&&Mahjong.canWin([...hand,t]))wins.push({tile:t,left:4-seen[t]});
    return wins;
  }
  function groupOptions(tiles){
    if(!Array.isArray(tiles)||![2,3].includes(tiles.length))return [];
    const reds=tiles.filter(t=>t===RED).length,natural=tiles.filter(t=>t!==RED),out=[];
    if(tiles.length===2){
      const t=natural[0];
      if(reds===2)out.push({kind:'将',targets:[RED,RED]});
      else if(reds===1&&natural.length===1)out.push({kind:'将',targets:[t,t]});
      else if(!reds&&natural[0]===natural[1])out.push({kind:'将',targets:[natural[0],natural[0]]});
    }else{
      if(reds===3)out.push({kind:'刻子',targets:[RED,RED,RED]});
      for(let t=0;t<RED;t++)if(natural.length+reds===3&&natural.every(x=>x===t))out.push({kind:'刻子',targets:[t,t,t]});
      for(let s=0;s<27;s++)if(s%9<=6){
        const target=[s,s+1,s+2],remain=target.slice();let valid=true;
        for(const t of natural){const i=remain.indexOf(t);if(i<0){valid=false;break;}remain.splice(i,1);}
        if(valid&&remain.length===reds)out.push({kind:'顺子',targets:target});
      }
    }
    return [...new Map(out.map(x=>[`${x.kind}:${x.targets.join(',')}`,x])).values()];
  }
  return {layouts,winTiles,groupOptions};
})();
if(typeof module!=='undefined')module.exports=Flexible;
