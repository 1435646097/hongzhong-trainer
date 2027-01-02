// Classic practice scenarios that make kong choices explicit.
const KongLessons=(()=>{
  const M=typeof module!=='undefined'?require('./engine.js'):Mahjong;
  const RED=M.RED;
  const base=[
    {type:'dark',code:'11118899/234/567',tile:0,title:'暗杠先收一笔',text:'还不能自摸时，暗杠会收三家各 20；即使补摸后仍要继续做牌，通常也值得保留这笔杠钱。'},
    {type:'dark',code:'22229911/345/678',tile:1,title:'四张同牌别急着拆',text:'四张同牌已经满足暗杠条件。比较拆牌的进张和暗杠后补摸，但本题还不能自摸，通常优先暗杠。'},
    {type:'darkWin',code:'111123/23488/567',tile:0,title:'能胡时先兑现',text:'这张牌既让手牌成胡，也能组成暗杠。虽然暗杠收得更多，本题按规则优先直接自摸。'},
    {type:'ming',code:'111234/567/8899',tile:0,title:'明杠收款与继续做牌',text:'对手刚打出第四张同牌。明杠由放杠者独付 15；本题通常先杠，再从牌墙尾补摸。'},
    {type:'added',code:'3458/678/1122',tile:7,title:'补杠再补一张',text:'已碰出的三张牌又摸到第四张。补杠由三家各付 5；若这张牌同时能自摸，则应优先自摸。'},
    {type:'retain',code:'111223889/55779',tile:0,title:'三张同牌先留着',text:'第四张尚未见到。早期和中期只要不增加胡牌距离，可以少几张进张保留三张同牌，等待暗杠或明杠。'},
    {type:'retain',code:'222345/6678/9911',tile:1,title:'阶段决定留不留杠',text:'同样是三张同牌，尾局剩余摸牌机会很少。除非题面明确给出杠后末张能胡，尾局优先胡牌效率。'},
    {type:'dark',code:'33331122/456/789',tile:2,title:'暗杠不只看听牌',text:'暗杠后会从牌墙尾补摸。杠钱与牌效一起比较，不能只因为暂时离听牌远就拆掉四张同牌。'},
    {type:'darkLast',code:'1111234/1288/567',tile:0,lastDraw:11,title:'末张补摸也可能胡',text:'题面明确给出牌墙末张是三筒。暗杠后从尾补摸三筒可以自摸；这是尾局允许先杠的明确例外。'},
    {type:'added',code:'1238/456/7799',tile:7,title:'补杠不翻倍',text:'补杠收三家各 5，杠上自摸仍按普通自摸结算，不额外翻倍。'},
  ];
  const stages={
    0:[59,52,45,39,30,59,45,39,30,20],
    1:[59,45,39,30,20,59,45,39,30,20],
    2:[59,45,40,39,30,20,19,10,1,1]
  };
  const money={darkkong:60,mingkong:15,addedkong:15,win:30};
  const names={darkkong:'暗杠',mingkong:'明杠',addedkong:'补杠',win:'自摸',pong:'碰',pass:'过',discard:'出牌'};
  const stageName=remaining=>remaining>=40?'早期':remaining>=20?'中期':'尾局';
  function transformTile(tile,cycle){
    if(tile===RED)return RED;
    const suit=Math.floor(tile/9),rank=tile%9,order=['012','120','201','021','210','102'][cycle%6];
    const flip=Math.floor(cycle/6)%8;
    return 9*Number(order[suit])+((flip&(1<<suit))?8-rank:rank);
  }
  const transform=(list,cycle)=>list.map(t=>transformTile(t,cycle)).sort((a,b)=>a-b);
  const action=(kind,tile)=>tile===undefined?{kind}:{kind,tile};
  function make(level,index,cycle=0){
    const slot=index%base.length,source=base[slot],type=source.type==='darkLast'&&level<2?'dark':source.type,remaining=stages[level][slot];
    const transformCycle=(cycle+Math.floor(index/base.length))%48;
    const hand=transform(M.parse(source.code),transformCycle),tile=transformTile(source.tile,transformCycle);
    const q={kind:'kong',type,hand,tile,title:type==='dark'&&source.type==='darkLast'?'暗杠后继续做牌':source.title,text:type==='dark'&&source.type==='darkLast'?'还不能自摸时，暗杠收三家各 20，共 60；如果杠后补摸不能自摸，仍要继续做牌。':source.text,wallLeft:remaining,
      stage:stageName(remaining),money:type.includes('dark')?60:type==='ming'?15:type==='added'?15:0,
      river:[],melds:[],pending:null,bestActions:[],acceptableActions:[],risk:false};
    if(type==='ming'){
      q.pending={tile,from:'对手'};q.river=[tile];q.hand=hand;
      q.choices=[action('mingkong',tile),action('pong',tile),action('pass',tile)];
      q.bestActions=[action('mingkong',tile)];q.acceptableActions=[...q.bestActions];q.risk=true;
    }else if(type==='added'){
      q.melds=[{kind:'碰',tiles:[tile,tile,tile]}];
      q.choices=[action('addedkong',tile),action('discard')];
      q.bestActions=[action('addedkong',tile)];q.acceptableActions=[...q.bestActions];
      q.money=15;
      if(M.canWin(hand,1)){
        q.choices=[action('win',tile),action('addedkong',tile)];q.bestActions=[action('win',tile)];q.acceptableActions=[...q.bestActions];
      }
    }else if(type==='darkWin'){
      q.choices=[action('win',tile),action('darkkong',tile)];
      q.bestActions=[action('win',tile)];q.acceptableActions=[...q.bestActions];q.money=60;
    }else if(type==='darkLast'){
      const lastDraw=transformTile(source.lastDraw,transformCycle);
      q.lastDraw=lastDraw;q.choices=[action('darkkong',tile),action('discard')];
      q.bestActions=[action('darkkong',tile)];q.acceptableActions=[...q.bestActions];q.money=60;
      q.text=`题面明确给出牌墙末张是${M.name(lastDraw)}。暗杠后从尾补摸这张牌可以自摸；这是尾局允许先杠的明确例外。`;
      q.kongDraw=lastDraw;
    }else if(type==='dark'){
      q.choices=[action('darkkong',tile),action('discard')];
      q.bestActions=[action('darkkong',tile)];q.acceptableActions=[...q.bestActions];q.money=60;
      if(M.canWin(hand)){
        q.choices=[action('win',tile),action('darkkong',tile)];
        q.bestActions=[action('win',tile)];q.acceptableActions=[...q.bestActions];
        q.text='这手已经能自摸。即使暗杠收入更高，本题按规则只推荐直接自摸。';
      }
    }else{
      const options=M.analyze(hand,[]),best=options[0],keep=options.find(o=>o.tile!==tile);
      q.type='retain';q.money=0;q.holdTile=tile;q.options=options;q.choices=options.map(o=>action('discard',o.tile));
      q.bestActions=options.filter(o=>o.best).map(o=>action('discard',o.tile));
      q.acceptableActions=[...q.bestActions];
      const unseen=M.count(hand)[tile]===3;
      if(unseen&&remaining>=20&&keep&&best){
        q.acceptableActions.push(action('discard',keep.tile));
        q.holdAccepted=true;q.ambiguous=keep.left!==best.left;
      }
      for(const option of options){
        option.kongWait=unseen&&option.tile!==tile;
        option.kongWaitTiles=option.kongWait?[tile]:[];
        option.kongAcceptable=q.acceptableActions.some(a=>a.tile===option.tile)&&!option.best;
      }
      q.risk=true;
    }
    q.stage=stageName(q.wallLeft);q.legalActions=q.choices;
    return q;
  }
  function templates(level){return Array.from({length:[10,30,100][level]},(_,index)=>({scenario:true,level,index}));}
  function actionLabel(a){return `${names[a.kind]||a.kind}${a.tile===undefined?'':` ${M.name(a.tile)}`}`;}
  function matches(a,b){return a.kind===b.kind&&(a.tile===undefined||b.tile===undefined||a.tile===b.tile);}
  function evaluate(q,selected){
    const best=q.bestActions.some(a=>matches(a,selected));
    const accepted=q.acceptableActions.some(a=>matches(a,selected));
    return {best,accepted,correct:accepted,close:accepted&&!best};
  }
  return {templates,make,actionLabel,matches,evaluate,money,names,base,stages};
})();
if(typeof module!=='undefined')module.exports=KongLessons;
