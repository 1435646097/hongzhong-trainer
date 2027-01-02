// Shared by the portable page and the LAN save service.
const Progress=(()=>{
  const L=typeof module!=='undefined'?require('./lessons.js'):Lessons;
  const T=typeof module!=='undefined'?require('./table.js'):Table;
  const validId=id=>Number.isInteger(id)&&id>=0&&id<L.size;
  const oldFormat=2, format=3;
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const ids=list=>Array.isArray(list)&&list.every(validId);
  function validBatch(s){
    return object(s)&&ids(s.batch)&&s.batch.length>0&&s.batch.length<=5&&
      Array.isArray(s.answers)&&s.answers.length<=s.batch.length&&
      s.answers.every(a=>object(a)&&typeof a.correct==='boolean'&&(
        a.kind==='discard'&&Number.isInteger(a.tile)&&a.tile>=0&&a.tile<27||
        ['darkkong','mingkong','addedkong','pong','pass','win'].includes(a.kind)&&
          (a.tile===undefined||Number.isInteger(a.tile)&&a.tile>=0&&a.tile<27)
      ));
  }
  function validRound(s,level){
    const batch=s.review?s.saved?.batch:s.batch;
    if(!validBatch(s)||s.review&&!validBatch(s.saved)||batch.length!==5||s.start!==batch[0]||
      !ids(s.deck)||s.deck.length%5!==0)return false;
    const round=batch.concat(s.deck);
    return round.every(id=>L.levelOf(id)===level)&&
      new Set(round.map(id=>(id-L.starts[level])%L.counts[level])).size===round.length;
  }
  function valid(s){
    if(!object(s)||s.format!==format||!validId(s.start)||!object(s.paused)||typeof s.review!=='boolean'||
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
  const fresh=()=>({format,...deal(2),misses:[],review:false,paused:{},mode:null,modes:T.emptyModes()});
  const isPrevious=s=>object(s)&&(s.format===undefined||Number.isInteger(s.format)&&s.format<format);
  function restore(s){
    if(!object(s)||isPrevious(s))return fresh();
    if(s.format!==format)throw Error('Unsupported practice progress version');
    if(s.mode===undefined)s.mode=null;
    if(s.modes===undefined)s.modes=T.emptyModes();
    if(!valid(s))throw Error('Invalid practice progress');
    return s;
  }
  return {valid,deal,fresh,restore,isPrevious,format,oldFormat};
})();
if(typeof module!=='undefined')module.exports=Progress;
