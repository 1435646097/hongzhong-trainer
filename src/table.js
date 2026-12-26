// Deterministic table and dynamic-training engine for the three advanced modes.
const Table = (() => {
  const M=typeof module!=='undefined'?require('./engine.js'):Mahjong;
  const RED=M.RED, TILE_COUNT=28, SEATS=4;
  const personalities=['快听','均衡','宽进'];
  const modes=['meld','flow','table'];
  const clone=value=>JSON.parse(JSON.stringify(value));
  const sort=hand=>hand.slice().sort((a,b)=>a-b);
  const nextSeat=seat=>(seat+1)%SEATS;
  const seatOrder=(from)=>Array.from({length:SEATS-1},(_,i)=>(from+i+1)%SEATS);
  const typeName={pong:'碰',mingkong:'明杠',darkkong:'暗杠',addedkong:'补杠',pass:'过',discard:'出牌',win:'自摸'};

  function seedNumber(seed) {
    let n=0;
    for(const ch of String(seed??'hongzhong'))n=(n*31+ch.charCodeAt(0))%2147483647;
    return n||1;
  }
  function random(seed) {
    let n=seedNumber(seed);
    return ()=>{n=n*16807%2147483647;return (n-1)/2147483646;};
  }
  function fullWall(seed) {
    const tiles=[];
    for(let t=0;t<TILE_COUNT;t++)for(let i=0;i<4;i++)tiles.push(t);
    const rand=random(seed);
    for(let i=tiles.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}
    return tiles;
  }
  function uniqueSeed(prefix,index) {
    return `${prefix}-${index+1}-hongzhong`;
  }
  function flatMelds(melds=[]) { return melds.flatMap(m=>m.tiles||m); }
  function fixedTiles(state,seat) { return flatMelds(state.melds?.[seat]||[]); }
  function meldCount(state,seat) { return (state.melds?.[seat]||[]).length; }
  function scoreFor(hand,river,melds) {
    const fixed=melds||[];
    const options=hand.length+fixed.length*3>=14 ? M.analyze(hand,river,fixed) : [];
    if(options.length)return {left:options[0].left,total:options[0].total,draws:options[0].draws,discard:options[0].tile};
    return {left:M.distance(M.count(hand),fixed.length),total:0,draws:[],discard:null};
  }
  function visibleRiver(state) { return (state.river||[]).map(x=>typeof x==='number'?x:x.tile); }
  function publicRiverFor(state,seat) {
    return visibleRiver(state).concat(fixedTiles(state,seat));
  }
  function win(state,seat) {
    return M.canWin(state.hands[seat],meldCount(state,seat));
  }
  function event(state,type,data={}) {
    state.events.push({type,seat:state.turn??0,...clone(data)});
  }
  function finish(state,result) {
    state.result=result;state.phase='done';state.pending=null;
    event(state,'finish',result);
    return state;
  }
  function freshMeta(mode,seed,scenarioId=null) {
    return {version:1,mode,seed:String(seed),scenarioId,events:[],phase:'active',result:null,pending:null};
  }

  function makeFull(seed=Date.now()) {
    const tiles=fullWall(seed), hands=[tiles.slice(0,14),tiles.slice(14,27),tiles.slice(27,40),tiles.slice(40,53)].map(sort);
    const state={...freshMeta('table',seed),wall:tiles,initialHands:clone(hands),head:53,tail:tiles.length-1,
      hands,melds:[[],[],[],[]],river:[],turn:0,lastDraw:null};
    if(win(state,0))return finish(state,{kind:'win',winner:0,reason:'起手胡'});
    event(state,'deal',{hands:clone(hands)});state.phase='discard';
    return state;
  }

  function makeSolo(seed=Date.now(),scenarioId=null) {
    const tiles=fullWall(seed), hand=sort(tiles.slice(0,14));
    const state={...freshMeta('flow',seed,scenarioId),wall:tiles,initialHands:[clone(hand)],head:14,tail:tiles.length-1,
      hands:[hand],melds:[[]],river:[],turn:0,lastDraw:null};
    if(win(state,0))return finish(state,{kind:'win',winner:0,reason:'起手胡'});
    event(state,'deal',{hands:[clone(hand)]});state.phase='discard';
    return state;
  }

  const scenarioCodes=[
    '123456/789/55/19','234567/123/44/68','345678/234/77/19','456789/345/22/17',
    '112345/678/99/47','223456/789/11/68','334567/123/88/29','445678/234/33/19',
    '556789/345/22/17','667891/456/44/28','778912/567/55/39','889123/678/66/47',
    '991234/789/77/58','123789/456/33/19','234891/567/44/28'
  ];
  const kongCodes=['1111/234567/8899','2222/345678/9911','3333/456789/1122','4444/567891/2233','5555/678912/3344',
    '6666/789123/4455','7777/891234/5566','8888/912345/6677','9999/123456/7788','1111/345678/2299',
    '2222/456789/3311','3333/567891/4422','4444/678912/5533','5555/789123/6644','6666/891234/7755'];
  const addedCodes=['123456/789/112','234567/891/223','345678/912/334','456789/123/445','567891/234/556'];
  function rotateTile(tile,shift,flip) {
    if(tile===RED)return RED;
    const suit=Math.floor(tile/9),rank=tile%9;
    return ((suit+shift)%3)*9+(flip?8-rank:rank);
  }
  function transform(hand,index) {
    const shift=index%3,flip=Math.floor(index/3)%2;
    return sort(hand.map(t=>rotateTile(t,shift,flip)));
  }
  function scenario(index) {
    const i=index%30;
    if(i<15){
      const base=M.parse(i<10?scenarioCodes[i]:kongCodes[i-10]), hand=transform(base,i);
      if(i>=10){
        const counts=M.count(hand), removeTile=hand.find(t=>t!==RED&&counts[t]>=3);
        hand.splice(hand.indexOf(removeTile),1);
      }
      const candidates=hand.filter(t=>t!==RED), counts=M.count(hand);
      // The first ten scenarios are pong choices; the next five deliberately
      // expose a three-of-a-kind for the mingkong alternative.
      const tile=candidates.find(t=>counts[t]>=(i<10?2:3))||candidates[0];
      const state={...freshMeta('meld',`meld-${i+1}`,i),wall:[RED],initialHands:[clone(hand)],head:0,tail:0,
        hands:[hand],melds:[[]],river:[{tile,seat:1}],turn:0,lastDraw:null,
        pending:{from:1,tile,order:[0],index:0}};
      event(state,'scenario',{kind:i<10?'response-pong':'response-mingkong',tile});
      return state;
    }
    const source=i<25?kongCodes[i-15]:addedCodes[i-25], hand=transform(M.parse(source),i);
    if(i>=25){
      const counts=M.count(hand), tile=hand.find(t=>t!==RED&&counts[t]>=2);
      const concealed=hand.slice();concealed.splice(concealed.indexOf(tile),1);
      const state={...freshMeta('meld',`meld-${i+1}`,i),wall:[RED],initialHands:[clone(concealed)],head:0,tail:0,
        hands:[concealed],melds:[[{kind:'碰',tiles:[tile,tile,tile],from:1}]],river:[],turn:0,lastDraw:null,pending:null};
      event(state,'scenario',{kind:'addedkong',tile});
      return state;
    }
    const state={...freshMeta('meld',`meld-${i+1}`,i),wall:[RED],initialHands:[clone(hand)],head:0,tail:0,
      hands:[hand],melds:[[]],river:[],turn:0,lastDraw:null,pending:null};
    event(state,'scenario',{kind:'darkkong'});
    return state;
  }

  function emptyModes() {
    return {
      meld:{active:null,misses:[],completed:0},
      flow:{active:null,misses:[],completed:0},
      table:{active:null,misses:[],completed:0},
      history:[]
    };
  }
  function validModes(value) {
    if(!value||typeof value!=='object'||Array.isArray(value))return false;
    for(const mode of modes){
      const x=value[mode];
      if(!x||typeof x!=='object'||!Array.isArray(x.misses)||x.misses.some(n=>!Number.isInteger(n)||n<0)||!Number.isInteger(x.completed)||x.completed<0)return false;
      if(x.active!==null&&(!x.active||typeof x.active!=='object'||x.active.mode!==mode))return false;
    }
    return Array.isArray(value.history)&&value.history.length<=10&&value.history.every(x=>x&&typeof x==='object'&&modes.includes(x.mode));
  }

  function remove(hand,tile,count=1) {
    const out=hand.slice();
    for(let i=0;i<count;i++){const at=out.indexOf(tile);if(at<0)throw Error(`missing tile ${tile}`);out.splice(at,1);}
    return sort(out);
  }
  function addRiver(state,tile,seat) { state.river.push({tile,seat}); }
  function removeLastRiver(state,tile) {
    for(let i=state.river.length-1;i>=0;i--)if(state.river[i].tile===tile){state.river.splice(i,1);return true;}
    return false;
  }
  function canPong(state,seat,tile) { return M.count(state.hands[seat])[tile]>=2; }
  function canMingKong(state,seat,tile) { return M.count(state.hands[seat])[tile]>=3; }
  function canDarkKong(state,seat,tile) { return M.count(state.hands[seat])[tile]>=4; }
  function canAddedKong(state,seat,tile) { return (state.melds[seat]||[]).some(m=>m.kind==='碰'&&m.tiles[0]===tile)&&M.count(state.hands[seat])[tile]>=1; }
  function availableKongs(state,seat) {
    const c=M.count(state.hands[seat]),out=[];
    for(let t=0;t<RED;t++)if(c[t]>=4)out.push({kind:'darkkong',tile:t});
    for(const m of state.melds[seat]||[])if(m.kind==='碰'&&c[m.tiles[0]]>=1)out.push({kind:'addedkong',tile:m.tiles[0]});
    return out;
  }
  function applyClaim(state,seat,kind,tile,from) {
    if(kind==='pong'){
      state.hands[seat]=remove(state.hands[seat],tile,2);
      state.melds[seat].push({kind:'碰',tiles:[tile,tile,tile],from});
    }else if(kind==='mingkong'){
      state.hands[seat]=remove(state.hands[seat],tile,3);
      state.melds[seat].push({kind:'杠',tiles:[tile,tile,tile,tile],from});
    }else throw Error('not a claim');
    removeLastRiver(state,tile);state.turn=seat;state.pending=null;
    event(state,kind,{tile,from});
    if(kind==='mingkong'){
      const drawn=draw(state,seat,'kong');
      if(drawn===null){finish(state,{kind:'draw',reason:'流局'});return;}
      if(win(state,seat)){finish(state,{kind:'win',winner:seat,reason:'杠上自摸'});return;}
    }
    state.phase='discard';
  }
  function applyOwnKong(state,seat,kind,tile) {
    if(kind==='darkkong'){
      state.hands[seat]=remove(state.hands[seat],tile,4);
      state.melds[seat].push({kind:'暗杠',tiles:[tile,tile,tile,tile],from:seat});
    }else if(kind==='addedkong'){
      state.hands[seat]=remove(state.hands[seat],tile,1);
      const meld=state.melds[seat].find(m=>m.kind==='碰'&&m.tiles[0]===tile);
      if(!meld)throw Error('not an added kong');
      meld.kind='补杠';meld.tiles=[tile,tile,tile,tile];
    }else throw Error('not an own kong');
    event(state,kind,{tile});
  }
  function draw(state,seat,kind='normal') {
    if(state.head>state.tail)return null;
    const at=kind==='kong'?state.tail--:state.head++;
    if(at<0||at>=state.wall.length)return null;
    const tile=state.wall[at];state.hands[seat]=sort([...state.hands[seat],tile]);state.lastDraw={seat,tile,kind};
    event(state,'draw',{tile,kind});return tile;
  }
  function callScore(state,seat,kind,tile) {
    const copy=clone(state);
    if(kind==='pass')return scoreFor(copy.hands[seat],visibleRiver(copy),copy.melds[seat]);
    applyClaim(copy,seat,kind,tile,copy.pending?.from??1);
    return scoreFor(copy.hands[seat],visibleRiver(copy),copy.melds[seat]);
  }
  function claimChoices(state,seat,tile) {
    const out=[];
    if(canPong(state,seat,tile))out.push({kind:'pong',tile});
    if(canMingKong(state,seat,tile))out.push({kind:'mingkong',tile});
    out.push({kind:'pass',tile});return out;
  }
  function bestCall(state,seat,tile,personality) {
    const choices=claimChoices(state,seat,tile).filter(x=>x.kind!=='pass');
    if(!choices.length)return null;
    const base=callScore(state,seat,'pass',tile);
    const scored=choices.map(action=>({action,score:callScore(state,seat,action.kind,tile)}));
    const improves=x=>x.score.left<base.left||(x.score.left===base.left&&x.score.total>base.total);
    const useful=scored.filter(x=>improves(x));
    if(!useful.length)return null;
    const rank=x=>x.action.kind==='mingkong'?1:0;
    useful.sort((a,b)=>{
      if(a.score.left!==b.score.left)return a.score.left-b.score.left;
      if(personality==='快听')return rank(b)-rank(a);
      if(personality==='宽进')return b.score.total-a.score.total||rank(b)-rank(a);
      return b.score.total-a.score.total||rank(b)-rank(a);
    });
    return useful[0].action;
  }
  function aiDiscard(state,seat,personality) {
    const options=M.analyze(state.hands[seat],publicRiverFor(state,seat),state.melds[seat]);
    if(!options.length)return null;
    const candidates=options.slice().sort((a,b)=>{
      if(a.left!==b.left)return a.left-b.left;
      if(personality==='快听')return a.total-b.total||a.tile-b.tile;
      if(personality==='宽进')return b.total-a.total||b.draws.length-a.draws.length||a.tile-b.tile;
      return b.total-a.total||a.tile-b.tile;
    });
    return candidates[0].tile;
  }
  function aiKong(state,seat,personality) {
    const choices=availableKongs(state,seat);
    if(!choices.length)return null;
    const before=scoreFor(state.hands[seat],visibleRiver(state),state.melds[seat]);
    const useful=[];
    for(const action of choices){
      const copy=clone(state);applyOwnKong(copy,seat,action.kind,action.tile);
      const after=scoreFor(copy.hands[seat],visibleRiver(copy),copy.melds[seat]);
      if(after.left<before.left||(after.left===before.left&&after.total>=before.total))useful.push({action,after});
    }
    if(!useful.length)return null;
    useful.sort((a,b)=>a.after.left-b.after.left||b.after.total-a.after.total||a.action.tile-b.action.tile);
    return useful[0].action;
  }
  function startNext(state,seat) {
    state.turn=seat;
    const tile=draw(state,seat,'normal');
    if(tile===null)return finish(state,{kind:'draw',reason:'流局'});
    if(win(state,seat))return finish(state,{kind:'win',winner:seat,reason:'自摸'});
    state.phase=seat===0?'discard':'ai';return state;
  }
  function processResponses(state,from,tile,order=seatOrder(from),index=0) {
    for(let i=index;i<order.length;i++){
      const seat=order[i];
      if(seat===0){
        const choices=claimChoices(state,0,tile);
        if(choices.length>1){state.pending={from,tile,order,index:i,choices};state.phase='response';return state;}
        event(state,'pass',{tile,from,seat:0});continue;
      }
      const personality=personalities[seat-1];
      const action=bestCall(state,seat,tile,personality);
      if(action){applyClaim(state,seat,action.kind,tile,from);return runAI(state,seat);}
      event(state,'pass',{tile,from,seat});
    }
    return startNext(state,nextSeat(from));
  }
  function assessDiscard(state,seat,tile) {
    const options=M.analyze(state.hands[seat],publicRiverFor(state,seat),state.melds[seat]);
    const chosen=options.find(o=>o.tile===tile), best=options[0];
    if(!chosen||!best)return;
    const close=chosen.left===best.left&&best.total-chosen.total<=2;
    event(state,'decision',{action:'discard',chosenTile:tile,bestTile:best.tile,chosenLeft:chosen.left,bestLeft:best.left,gap:best.total-chosen.total,close});
    if(!chosen.best&&!close)state.badDecision=true;
  }
  function processDiscard(state,seat,tile) {
    addRiver(state,tile,seat);event(state,'discard',{tile});
    return processResponses(state,seat,tile);
  }
  function runAI(state,seat) {
    if(state.phase==='done')return state;
    state.turn=seat;state.phase='ai';
    if(state.hands[seat].length+meldCount(state,seat)*3===13){
      const tile=draw(state,seat,'normal');
      if(tile===null)return finish(state,{kind:'draw',reason:'流局'});
      if(win(state,seat))return finish(state,{kind:'win',winner:seat,reason:'自摸'});
    }
    for(let guard=0;guard<4;guard++){
      const action=aiKong(state,seat,personalities[seat-1]);
      if(!action)break;
      applyOwnKong(state,seat,action.kind,action.tile);
      const tile=draw(state,seat,'kong');
      if(tile===null)return finish(state,{kind:'draw',reason:'流局'});
      if(win(state,seat))return finish(state,{kind:'win',winner:seat,reason:'杠上自摸'});
    }
    const tile=aiDiscard(state,seat,personalities[seat-1]);
    if(tile===null)return finish(state,{kind:'draw',reason:'无可出牌'});
    state.hands[seat]=remove(state.hands[seat],tile);return processDiscard(state,seat,tile);
  }
  function advance(state) {
    while(state.phase!=='done'&&state.phase!=='response'){
      if(state.mode==='table'&&state.turn!==0){runAI(state,state.turn);continue;}
      break;
    }
    return state;
  }
  function playerResponse(state,kind) {
    if(state.mode!=='table'||state.phase!=='response'||!state.pending)throw Error('not waiting for response');
    const p=state.pending;
    const choices=[...p.choices], scored=choices.map(action=>({action,score:callScore(state,0,action.kind,p.tile)}));
    scored.sort((a,b)=>a.score.left-b.score.left||b.score.total-a.score.total);
    const chosen=choices.find(x=>x.kind===kind), best=scored[0];
    if(!chosen)throw Error('illegal response');
    const chosenScore=scored.find(x=>x.action.kind===kind).score;
    const close=chosenScore.left===best.score.left&&best.score.total-chosenScore.total<=2;
    event(state,'decision',{action:'response',kind,tile:p.tile,bestKind:best.action.kind,close,gap:best.score.total-chosenScore.total});
    if(!close)state.badDecision=true;
    if(kind==='pong'||kind==='mingkong'){
      applyClaim(state,0,kind,p.tile,p.from);return state;
    }
    event(state,'pass',{tile:p.tile,from:p.from,seat:0});
    state.pending=null;state.phase='ai';return processResponses(state,p.from,p.tile,p.order,p.index+1);
  }
  function playerTableAction(state,action) {
    if(state.phase==='done')return state;
    if(state.phase==='response')return playerResponse(state,action.kind);
    if(state.turn!==0)throw Error('not player turn');
    if(action.kind==='discard'){
      if(action.tile===RED||!state.hands[0].includes(action.tile))throw Error('illegal discard');
      assessDiscard(state,0,action.tile);
      state.hands[0]=remove(state.hands[0],action.tile);return processDiscard(state,0,action.tile);
    }
    if(action.kind==='darkkong'||action.kind==='addedkong'){
      if(!availableKongs(state,0).some(x=>x.kind===action.kind&&x.tile===action.tile))throw Error('illegal kong');
      applyOwnKong(state,0,action.kind,action.tile);
      const tile=draw(state,0,'kong');
      if(tile===null)return finish(state,{kind:'draw',reason:'流局'});
      if(win(state,0))return finish(state,{kind:'win',winner:0,reason:'杠上自摸'});
      state.phase='discard';return state;
    }
    throw Error('unknown table action');
  }

  function soloAction(state,action) {
    if(state.phase==='done')return state;
    if(action.kind==='discard'){
      if(state.hands[0].length===13||action.tile===RED||!state.hands[0].includes(action.tile))throw Error('illegal discard');
      assessDiscard(state,0,action.tile);
      state.hands[0]=remove(state.hands[0],action.tile);state.river.push({tile:action.tile,seat:0});event(state,'discard',{tile:action.tile});
      const tile=draw(state,0,'normal');
      if(tile===null)return finish(state,{kind:'draw',reason:'流局'});
      if(win(state,0))return finish(state,{kind:'win',winner:0,reason:'自摸'});
      state.phase='discard';return state;
    }
    if(action.kind==='darkkong'||action.kind==='addedkong'){
      if(!availableKongs(state,0).some(x=>x.kind===action.kind&&x.tile===action.tile))throw Error('illegal kong');
      applyOwnKong(state,0,action.kind,action.tile);
      const tile=draw(state,0,'kong');
      if(tile===null)return finish(state,{kind:'draw',reason:'流局'});
      if(win(state,0))return finish(state,{kind:'win',winner:0,reason:'杠上自摸'});
      state.phase='discard';return state;
    }
    throw Error('unknown solo action');
  }

  function scenarioScore(state,action) {
    const choices=claimChoices(state,0,state.pending?.tile).filter(x=>x.kind!=='pass');
    if(state.pending){
      const all=[{kind:'pass',tile:state.pending.tile},...choices];
      const scored=all.map(x=>({action:x,score:callScore(state,0,x.kind,x.tile)}));
      scored.sort((a,b)=>a.score.left-b.score.left||b.score.total-a.score.total);
      return {chosen:action,best:scored[0].action,all:scored};
    }
    const all=[...availableKongs(state,0),{kind:'pass'}];
    const scored=all.map(x=>{
      if(x.kind==='pass')return {action:x,score:scoreFor(state.hands[0],[],state.melds[0])};
      const copy=clone(state);applyOwnKong(copy,0,x.kind,x.tile);draw(copy,0,'kong');return {action:x,score:scoreFor(copy.hands[0],[],copy.melds[0])};
    });
    scored.sort((a,b)=>a.score.left-b.score.left||b.score.total-a.score.total);
    return {chosen:action,best:scored[0].action,all:scored};
  }
  function meldAction(state,action) {
    if(state.phase==='done')return state;
    const result=scenarioScore(state,action);
    event(state,'decision',action);
    state.result={kind:'decision',chosen:action,best:result.best,scored:result.all.map(x=>({action:x.action,score:x.score})),
      close:result.all.length>1&&Math.abs(result.all[0].score.total-result.all[1].score.total)<=2};
    state.phase='done';return state;
  }
  function playerAction(state,action) {
    if(state.mode==='table')return playerTableAction(state,action);
    if(state.mode==='flow')return soloAction(state,action);
    if(state.mode==='meld')return meldAction(state,action);
    throw Error('unknown table mode');
  }
  function legalActions(state) {
    if(state.phase==='done')return [];
    if(state.mode==='meld'){
      if(state.pending)return claimChoices(state,0,state.pending.tile);
      return [...availableKongs(state,0),{kind:'pass'}];
    }
    if(state.mode==='table'&&state.phase==='response')return state.pending.choices;
    if(state.turn!==0)return [];
    const out=[];
    if(win(state,0))out.push({kind:'win'});
    if(state.phase==='discard'){
      out.push(...availableKongs(state,0));
      for(const tile of new Set(state.hands[0]))if(tile!==RED)out.push({kind:'discard',tile});
    }
    return out;
  }
  function display(state) {
    return {
      mode:state.mode,seed:state.seed,phase:state.phase,hands:clone(state.hands[0]),melds:clone(state.melds[0]),
      river:visibleRiver(state),turn:state.turn,pending:clone(state.pending),lastDraw:clone(state.lastDraw),result:clone(state.result),
      head:state.head,tail:state.tail,events:state.events.length
    };
  }
  function replayRecord(state) {
    return {mode:state.mode,seed:state.seed,scenarioId:state.scenarioId,wall:clone(state.wall),
      initialHands:clone(state.initialHands),finalHands:clone(state.hands),finalMelds:clone(state.melds),
      events:clone(state.events),result:clone(state.result),finishedAt:Date.now()};
  }
  function create(mode,index=0) {
    if(mode==='meld')return scenario(index);
    if(mode==='flow')return makeSolo(uniqueSeed('flow',index),index);
    if(mode==='table')return makeFull(`table-${Date.now()}-${Math.random()}`);
    throw Error('unknown mode');
  }
  return {modes,personalities,emptyModes,validModes,fullWall,random,makeFull,makeSolo,scenario,create,playerAction,legalActions,display,replayRecord,advance,visibleRiver,claimChoices,availableKongs,win,typeName,clone};
})();
if(typeof module!=='undefined')module.exports=Table;
