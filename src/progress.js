// Shared by the portable page and the LAN save service.
const Progress=(()=>{
  const L=typeof module!=='undefined'?require('./lessons.js'):Lessons;
  const T=typeof module!=='undefined'?require('./table.js'):Table;
  const validId=id=>Number.isInteger(id)&&id>=0&&id<L.size;
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const ids=list=>Array.isArray(list)&&list.every(validId);
  function validBatch(s){
    return object(s)&&ids(s.batch)&&s.batch.length>0&&s.batch.length<=5&&
      Array.isArray(s.answers)&&s.answers.length<=s.batch.length&&
      s.answers.every(a=>object(a)&&Number.isInteger(a.t)&&a.t>=0&&a.t<27&&typeof a.correct==='boolean');
  }
  function validRound(s,level){
    const batch=s.review?s.saved?.batch:s.batch;
    if(!validBatch(s)||s.review&&!validBatch(s.saved)||batch.length!==5||s.start!==batch[0]||
      !ids(s.deck)||s.deck.length%5!==0)return false;
    const round=batch.concat(s.deck);
    return round.every(id=>L.levelOf(id)===level)&&
      new Set(round.map(id=>id%L.counts[level])).size===round.length;
  }
  function valid(s){
    if(!object(s)||s.format!==2||!validId(s.start)||!object(s.paused)||typeof s.review!=='boolean'||
      !ids(s.misses)||new Set(s.misses).size!==s.misses.length)return false;
    if(s.mode!==undefined&&s.mode!==null&&!T.modes.includes(s.mode))return false;
    if(s.modes!==undefined&&!T.validModes(s.modes))return false;
    const active=L.levelOf(s.start);
    return validRound(s,active)&&Object.entries(s.paused).every(([key,p])=>
      ['0','1','2'].includes(key)&&+key!==active&&object(p)&&!p.review&&validRound(p,+key));
  }
  function deal(level,deck){
    if(!deck?.length)deck=L.shuffle(level);
    const batch=deck.splice(0,5);
    return {start:batch[0],batch,answers:[],deck};
  }
  const fresh=()=>({format:2,...deal(2),misses:[],review:false,paused:{},mode:null,modes:T.emptyModes()});
  function restore(s){
    if(s.format===undefined){
      // Older saves had no per-level decks. A save without paused sessions
      // also needs a fresh expert session around the one saved session.
      const hadPaused=object(s.paused);
      s.paused??={};
      s.review??=false;
      if(s.deck===undefined)L.upgrade(s);
      const expertDeck=s.deck;
      if(!hadPaused){
        const normal=s.review?s.saved:s;
        const level=L.levelOf(normal.start);
        const nextBase=(normal.start-L.starts[level])%L.counts[level]+5;
        const deck=level===2?expertDeck:nextBase<L.counts[level]?L.shuffle(level,nextBase):[];
        if(s.review){
          s.start=normal.start;s.deck=deck;s.saved.deck=deck;
        }else if(level!==2){
          s.paused[level]={start:normal.start,batch:normal.batch,answers:normal.answers,deck};
          Object.assign(s,Progress.deal(2,expertDeck));
        }
      }else{
        for(const session of [s,...Object.values(s.paused)]){
          const level=L.levelOf(session.start);
          const nextBase=(session.start-L.starts[level])%L.counts[level]+5;
          session.deck=level===2?expertDeck:nextBase<L.counts[level]?L.shuffle(level,nextBase):[];
          if(session.review)session.saved.deck=session.deck;
        }
      }
      s.format=2;
    }
    s.mode??=null;
    s.modes??=T.emptyModes();
    if(!valid(s))throw Error('Invalid practice progress');
    return s;
  }
  return {valid,deal,fresh,restore};
})();
if(typeof module!=='undefined')module.exports=Progress;
