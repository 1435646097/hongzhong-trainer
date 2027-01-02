const {icon,tile}=Art, {RED,name:tileName,analyze}=Mahjong;
const $=selector=>document.querySelector(selector);
const game=$('#game'), modal=$('dialog');
const storageKey='hongzhong-practice-v2';
const tips=[
  '先找找有没有落单的牌。离同花色的牌越远，越难凑成顺子。',
  '二三万能接一万、四万。要是只留一二万，就只能等三万或红中。',
  '对子多时数一数，有六对就别忘了看七对。',
  '红中不用急着定成哪张牌。等下一张摸进来，再看补哪里最合算。',
  '同样快能听牌，优先留能接住更多张牌的打法。',
  '算还有几张能胡，自己手里的牌和刚打出去的牌都要扣掉。'
];
let state, selected=-1, options, lesson, tipIndex=0, modeSelected=null, flexibleSession=null;
function setLevel(level){
  const current=Lessons.levelOf(state.start);
  if(state.review||current===level)return;
  const {start,batch,answers,deck}=state;
  state.paused[current]={start,batch,answers,deck};
  Object.assign(state,state.paused[level]||Progress.deal(level));
  delete state.paused[level];persist();render();
}
function levelTabs(){
  if(state.review)return '';
  return `<div class="levels" role="group" aria-label="练习难度">${Lessons.levels.map((label,i)=>`<button data-level="${i}" aria-pressed="${i===Lessons.levelOf(state.start)}">${label}</button>`).join('')}</div>`;
}
function riverView(q){
  if(!q.river.length)return '';
  const names=q.river.map(tileName).join('、');
  return `<div class="river"><span>牌河 · 已打出</span><div class="riverTiles" role="img" aria-label="${names}" title="${names}">${q.river.map(tile).join('')}</div></div>`;
}
const countCorrect=()=>state.answers.filter(a=>a.correct).length;
const btn=(key,text,cls='')=>`<button class="${cls}" data-do="${key}">${text}</button>`;
const badge=()=>state.misses.length?`<b class="badge">${state.misses.length}</b>`:'';
function nav(){
  $('nav').innerHTML=(state.mode?btn('classic',icon('back')+'经典题库'):btn('modes',icon('star')+'新训练'))+
    btn('misses',icon('notes')+'错题本'+badge())+btn('rules',icon('book')+'玩法说明');
}
const logo=$('.logo'); logo.innerHTML=tile(RED);
function showDialog(title,body){
  $('#popup').innerHTML=`<div class="dialogHead"><h2 id="dialogTitle">${title}</h2><button aria-label="关闭" data-do="close">${icon('close')}</button></div><div class="dialogBody">${body}</div>`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function showRules(){
  showDialog('玩法说明',`<h3>一组五题，先选再看</h3><p>普通题摸完 14 张后，选一张万、筒或条打出；红中仍用于查看配法。杠场景题按牌面选择暗杠、明杠、补杠、过、自摸或继续出牌。选错的题会进错题本，重练答对后移除。</p>
  <h3>三档难度</h3><p>入门 30 题、进阶 130 题、高手 600 题；包含原有出牌题和新增杠题。每组五题，整轮随机且独立牌例不重复。进阶和高手练同样快时的进张比较，高手还要看牌河；提示不扣分。</p>
  <h3>经典练习的牌墙阶段</h3><p>早期剩 40–59 张，中期剩 20–39 张，尾局剩 1–19 张。场景题会显示剩余牌墙；已见的第四张不再算留杠机会。</p>
  <h3>杠钱怎么付</h3><p>自摸基准固定每家 10。暗杠三家各付 20，共 60；补杠三家各付 5，共 15；明杠由打出第四张的人独付 15。杠上自摸不额外翻倍，同局每笔杠钱独立累加；任何一家自摸后保留杠钱，流局则全部退还。牌墙最后一张仍可杠。</p>
  <h3>什么时候杠？</h3><p>还不能自摸时通常优先开杠；同一张牌已经能胡、也能暗杠或补杠时选自摸。早中局保留三张同牌、不增加胡牌距离时，少几张进张也可能算对；如果估算不稳定，会说明两种取舍。尾局优先胡牌效率，除非题面明确给出杠后末张可胡。打出的牌可能被别人明杠，但看不到对手手牌，所以只提示放杠风险、不据此判错。</p>
  <h3>湖南红中麻将 · 112 张</h3><p>万、筒、条各 36 张，加 4 张红中。普通胡只自摸；七对也能胡。红中可以代替任意牌，但不能打、碰或杠。</p>
  <h3>三个牌局训练入口</h3><p>碰杠专项、连续摸打和四人实战各自保存牌局或回放；这些新模式仍以牌效训练为主，不使用本页经典练习的杠钱判题。</p>
  <h3>怎么比较普通出牌？</h3><p>先比离胡距离，再比进张有多少张。同样好的打法都算对；保留三张同牌的留杠机会也会按牌墙阶段纳入考虑。未见牌可能在别人手里，界面不展示没有可靠依据的精确收益概率。</p>`);
}
function shapeCard(pattern,level,river=[],example=false){
  const item=Coach.guide(pattern.kind,level,pattern,river);
  if(!item)return '';
  return `<article class="shapeCard"><div class="shapeTitle"><strong>${item.name}</strong><span>${example?'牌例':'本手'}</span></div><div class="shapeTiles">${pattern.tiles.map(tile).join('')}</div>
    <p><b>怎么认</b>${item.recognize}</p><p><b>有什么用</b>${item.use}</p><p><b>常见取舍</b>${item.tradeoff}</p><p><b>注意</b>${item.caution}</p></article>`;
}
function showShapes(){
  let [first,second]=lesson.options;
  if(game.classList.contains('answered')){
    const chosen=lesson.options.find(o=>o.tile===state.answers.at(-1)?.t);
    if(chosen){first=chosen.best?chosen:lesson.options.find(o=>o.best)||chosen;second=chosen.best?lesson.options.find(o=>!o.best)||lesson.options.find(o=>o!==chosen):chosen;}
  }
  const patterns=Coach.relevant(Coach.shapes(lesson.hand),first,second);
  const current=patterns.length?shapeCard(patterns[0],lesson.level,lesson.river)+
    (patterns.length>1?`<details class="shapeMore"><summary>展开本手其他 ${patterns.length-1} 种相关组合</summary>${patterns.slice(1).map(p=>shapeCard(p,lesson.level,lesson.river)).join('')}</details>`:''):
    '<p>这两种候选出牌没有明显对应的局部牌形。可以看完整目录，或继续按整手牌比较。</p>';
  showDialog('看本手牌形',`<p>这些局部结构可以帮你找候选路线；最终仍要比较整手牌。${lesson.level===2?'高手题还要扣掉牌河里已见的牌。':''}</p>${current}${btn('shapeIndex','查看完整牌形索引','secondary wide')}${btn('close','回到手牌','primary wide')}`);
}
function showShapeIndex(){
  const cards=Coach.catalog.map(item=>shapeCard({kind:item.kind,tiles:item.example},lesson.level,[],true)).join('');
  showDialog('局部牌形索引',`<p>先认识常见结构，再把它放回整手牌比较。例子只展示局部形状，不保证它在每手牌里都应保留。</p>${cards}${btn('shapes','回看本手相关牌形','secondary wide')}${btn('close','回到手牌','primary wide')}`);
}
function shapeFeedback(best,other){
  const patterns=Coach.relevant(Coach.shapes(lesson.hand),best,other), pattern=patterns[0];
  if(!pattern)return `<aside class="shapeFeedback"><strong>整手复盘</strong><p>本手没有明显局部口诀可直接套用；按整手离胡距离和进张比较。</p>${btn('shapes','查看本手牌形','link')}</aside>`;
  const item=Coach.guide(pattern.kind,lesson.level,pattern,lesson.river);
  const result=best.left<other.left
    ?`整手比较后，打${tileName(best.tile)}更快，${leftText(best)}。`
    :`两种都${best.left===1?'能听牌':'离胡一样近'}；打${tileName(best.tile)}有 ${best.total} 张进张，打${tileName(other.tile)}有 ${other.total} 张。`;
  return `<aside class="shapeFeedback"><strong>这手的局部线索：${item.name}</strong><p>${item.use} ${result}局部口诀只帮忙找路线，不能代替整手比较。</p>${btn('shapes','展开本手牌形说明','link')}</aside>`;
}
function showRed(){
  const data=Mahjong.examples(lesson.hand);
  const groups=['顺子','刻子','将'].map(kind=>data.filter(x=>x.kind===kind));
  const simple=groups[0].filter(e=>e.tiles.filter(t=>t!==RED).every(t=>!groups[0].some(f=>f.tiles.includes(t)&&lesson.hand.includes(f.as))));
  const examples=[...new Set([...simple.slice(0,3),...groups.map(g=>g[0]),...groups.flat()].filter(Boolean))].slice(0,6);
  showDialog('这张红中怎么用？',`<p>红中是赖子，能当任意一张牌。下面每行都是一种单独的配法，可以等摸进新牌再决定。</p>`+
  examples.map(e=>`<div class="example"><div class="mini">${e.tiles.map(tile).join('')}</div><span>当${tileName(e.as)}</span><b>凑${e.kind}</b></div>`).join('')+
  (lesson.hand.filter(t=>t===RED).length===2?'<p>两张红中也能直接配成一对将，或各补一组。</p>':'')+btn('close','继续选牌','primary wide'));
}
function showMisses(){
  const ids=state.misses;
  showDialog('错题本',ids.length?`<p>共 ${ids.length} 道，重练答对后自动移除。每次最多练 5 道，练完能回到当前进度。</p>`+
    (state.review?btn('resume','回到原练习','secondary wide'):btn('review','重练错题 '+icon('repeat'),'primary wide'))+
    ids.map(id=>{const q=Lessons.make(id);return `<div class="entry"><strong>${Lessons.levels[q.level]} · ${q.title}</strong>${phaseView(q)}<div class="mini">${q.hand.map(tile).join('')}</div>${q.pending?`<div class="discardPrompt">对手刚打出 <b>${tileName(q.pending.tile)}</b></div>`:''}${q.melds?.length?modeMelds(q.melds):''}${q.lastDraw!==undefined?`<div class="lastDrawNote">题面末张：<b>${tileName(q.lastDraw)}</b></div>`:''}${q.pending?'':riverView(q)}<p>${q.text}</p></div>`;}).join(''):
    `<div class="empty">${icon('check')}<h3>目前没有错题</h3><p>答错的手牌会自动收在这里。</p></div>`);
}
function progress(index){
  const total=state.batch.length;
  return `<div class="progress"><div>${state.review?'错题重练':'第'} <strong>${index+1}</strong> / ${total} 题</div>
  <div class="bars">${state.batch.map((_,i)=>`<i class="${i<index?(state.answers[i].correct?'pass':'fail'):i===index?'active':''}"></i>`).join('')}</div>
  <div class="score">${icon('check')} 答对 <strong>${countCorrect()}</strong> 题</div></div>`;
}
function drawHand(selectable=true){
  return `<div class="hand" aria-label="你的手牌">${lesson.hand.map((t,i)=>`<button class="piece" data-index="${i}" aria-label="${tileName(t)}${t===RED?'，查看配法':''}" ${selectable&&t!==RED?'aria-pressed="false"':''} ${selectable?'':'disabled'}>${tile(t)}<span>${tileName(t)}</span></button>`).join('')}</div>`;
}
function phaseView(q){
  return `<div class="phaseView"><strong>${q.stage}</strong><span>牌墙剩 ${q.wallLeft} 张</span><span>自摸基准：每家 10</span></div>`;
}
function sceneChoices(q){
  const buttons=q.choices.filter(a=>a.kind!=='discard').map(a=>{
    const note=a.kind==='win'?' · 三家各付 10，共 30':a.kind==='darkkong'?' · 三家各付 20，共 60':a.kind==='addedkong'?' · 三家各付 5，共 15':a.kind==='mingkong'?' · 出牌者独付 15':'';
    return `<button class="primary wide sceneChoice" data-scene-kind="${a.kind}"${a.tile===undefined?'':` data-scene-tile="${a.tile}"`}>${KongLessons.names[a.kind]||a.kind}${note}</button>`;
  }).join('');
  const discard=q.choices.some(a=>a.kind==='discard')?`<button class="secondary wide sceneChoice" data-scene-kind="discard" ${selected<0?'disabled':''}>选牌后继续出牌</button>`:'';
  return `<div class="sceneChoices">${buttons}${discard}</div>`;
}
function sceneFeedback(q,choice,result){
  const best=q.bestActions[0], chosen=KongLessons.actionLabel(choice), recommendation=KongLessons.actionLabel(best);
  let money='这次选择没有杠钱收付。';
  if(choice.kind==='win')money='自摸：三家各付 10，共 30；不额外翻倍。';
  else if(choice.kind==='darkkong')money='暗杠：三家各付 20，共 60。';
  else if(choice.kind==='addedkong')money='补杠：三家各付 5，共 15。';
  else if(choice.kind==='mingkong')money='明杠：打出第四张的人独付 15。';
  const flow=q.wallLeft===1&&choice.kind.endsWith('kong')?'补摸末张若未胡牌就流局，本局杠钱全部退还。':'若之后流局，本局杠钱全部退还；若任何一家自摸，则保留已收杠钱。';
  const resultText=result.correct?result.close?'这是可接受的另一种取舍。':'这次选择符合本题推荐。':`本题推荐：${recommendation}。`;
  return `<section class="feedback sceneFeedback" aria-live="polite"><h3>${result.correct?'选择合理':'还有更合适的选择'}</h3><p>你的选择：<b>${chosen}</b>。${resultText}</p><p>${q.text}</p><div class="kongMoney"><strong>${money}</strong><span>${flow}</span></div><p>当前${q.stage}，牌墙剩 ${q.wallLeft} 张。</p></section>`;
}
function updateSelection(){
  document.querySelectorAll('.piece[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.index===selected)));
  const go=$('[data-do="submit"]');if(go)go.disabled=selected<0;
  const cue=$('.cue');if(cue)cue.innerHTML=selected===-1?(lesson.hand.includes(RED)?btn('red',`<span class="seal">中</span> 点红中，看看它能怎么配 ${icon('chevron')}`,'link'):'点一张手牌选中，再点一次可以取消'):`已选 <b>${tileName(lesson.hand[selected])}</b> · 再点一次可取消`;
  const discard=$('[data-scene-kind="discard"]');if(discard)discard.disabled=selected<0;
}
function showTip(){
  $('.tip').innerHTML=`${icon('light')}<div><b>牌桌小窍门</b><span>${tips[tipIndex]}</span></div><button aria-label="换一条窍门" data-do="tip">${icon('repeat')}</button>`;
}
function expertTip(){
  return `<div class="coach"><strong>${icon('light')}${Coach.hint(lesson).saying}</strong>${btn('hint','再提示一步','hintBtn')}</div><div class="clue" aria-live="polite"></div>`;
}
function toggleHint(){
  const clue=$('.clue'), on=!clue.textContent;
  const {pair,clue:text}=Coach.hint(lesson);
  clue.textContent=on?text:'';
  $('[data-do=hint]').textContent=on?'收起提示':'再提示一步';
  document.querySelectorAll('.piece').forEach((b,i)=>{
    const t=lesson.hand[i], marked=on&&pair.includes(t)&&lesson.hand.indexOf(t)===i;
    b.classList.toggle('candidate',marked);
    if(pair.includes(t))b.setAttribute('aria-label',tileName(t)+(marked?'，候选出牌':''));
  });
}
const modeNames={meld:'碰杠专项',flow:'连续摸打',table:'四人实战'};
const modeDescriptions={
  meld:'一次只判断碰、明杠、暗杠、补杠或过。',
  flow:'从一手牌开始，连续摸牌、出牌并观察牌型怎样变化。',
  table:'和三家电脑打一手完整牌局，结束后逐手复盘。'
};
const actionNames={pong:'碰',mingkong:'明杠',darkkong:'暗杠',addedkong:'补杠',pass:'过',discard:'出牌'};
function modeSlot(mode){return state.modes[mode];}
function modeStatus(mode){
  const slot=modeSlot(mode);
  if(!slot.active)return '尚未开始';
  return slot.active.phase==='done'?'上一局已完成':'有一局未完成';
}
function showModes(){
  const cards=Table.modes.map(mode=>{
    const slot=modeSlot(mode), active=slot.active;
    const primary=active?(active.phase==='done'?'查看结果':'继续训练'):'开始训练';
    return `<section class="modeCard"><div><h3>${modeNames[mode]}</h3><p>${modeDescriptions[mode]}</p><small>${modeStatus(mode)} · 已完成 ${slot.completed} 局 · 待重练 ${slot.misses.length} 题</small></div>
      <button class="primary wide" data-do="enterMode" data-mode="${mode}">${primary}</button>
      ${slot.misses.length?`<button class="secondary wide" data-do="reviewMode" data-mode="${mode}">重练待重练（${slot.misses.length}）</button>`:''}
      ${active?`<button class="link" data-do="newMode" data-mode="${mode}">开始新局</button>`:''}</section>`;
  }).join('');
  showDialog('新增训练',`<p>三个牌局入口各自保存未完成牌局、待重练和回放。牌型变化训练不改动经典进度。</p>${cards}<section class="flexEntry"><h3>牌型变化训练</h3><p>同一手牌，尝试不同拆法、找出遗漏听牌、换摸牌重组，或自己摆牌探索。</p><button class="primary wide" data-do="flexMenu">开始探索</button></section>${btn('history',icon('notes')+'查看最近回放','secondary wide')}`);
}
function showFlexibleMenu(){
  if(!flexibleSession){
    const base=[...Mahjong.parse('23456/8/123789'),RED];
    flexibleSession={base,multiHand:[...base,16],mode:'menu',selectedWaits:[],waitResult:null,explainTile:null,drawTile:null,discardTile:null,explainDraw:null,layoutPage:0,
      sandbox:{hand:[...base,16].map((tile,id)=>({id,tile})),groups:[],selected:[],nextId:14,nextGroup:1,undo:[],discard:null}};
  }
  flexibleSession.mode='menu';renderFlexible();
}
function flexTabs(){
  const modes=[['multi','一牌多解'],['hidden','隐藏听牌'],['dynamic','动态重组'],['sandbox','自由沙盘']];
  return `<div class="flexTabs">${modes.map(([key,label])=>`<button class="${flexibleSession.mode===key?'active':''}" data-fx="mode" data-value="${key}">${label}</button>`).join('')}<button class="flexBack" data-fx="exit">返回</button></div>`;
}
function flexHand(hand,cls=''){
  return `<div class="flexHand ${cls}">${hand.map((t,i)=>`<span class="flexHandTile" title="${tileName(t)}">${tile(t)}<small>${tileName(t)}</small></span>`).join('')}</div>`;
}
function flexChoices(hand,selected=[],disabled=[]){
  const counts=Mahjong.count(hand);
  return `<div class="flexChoices">${Array.from({length:28},(_,t)=>`<button class="flexChoice ${selected.includes(t)?'chosen':''}" data-fx="wait" data-tile="${t}" ${counts[t]>=4||disabled.includes(t)?'disabled':''} aria-label="${tileName(t)}" aria-pressed="${selected.includes(t)}"><span>${tile(t)}</span><small>${tileName(t)}</small></button>`).join('')}</div>`;
}
function flexLayoutCards(layouts,selected=0){
  if(!layouts.length)return '<p class="flexNote">还没有找到完整胡牌分组；可以换一种牌试试。</p>';
  const start=flexibleSession.layoutPage*6, shown=layouts.slice(start,start+6);
  return `<div class="flexLayouts">${shown.map((groups,i)=>`<button class="flexLayout ${start+i===selected?'selected':''}" data-fx="layout" data-index="${start+i}"><strong>拆法 ${start+i+1}</strong>${groups.map(group=>`<span class="flexGroup"><b>${group.kind}</b><span class="flexGroupTiles">${group.tiles.map(x=>tile(x.tile)).join('')}</span>${group.tiles.some(x=>x.tile===RED)?`<small>红中：${group.tiles.filter(x=>x.tile===RED).map(x=>x.as===RED?'暂不固定':tileName(x.as)).join('、')}</small>`:''}</span>`).join('')}</button>`).join('')}</div>${layouts.length>6?`<button class="secondary wide" data-fx="layoutPage">换一批拆法（${layouts.length} 种）</button>`:''}`;
}
function flexRoleText(group,option,hand){
  const actual=group.ids.map(id=>hand.find(x=>x.id===id)?.tile).filter(t=>t!==undefined&&t!==RED), target=option.targets.filter(t=>t!==RED), actualCounts=Mahjong.count(actual), targetCounts=Mahjong.count(target), roles=[];
  for(let t=0;t<RED;t++)for(let n=Math.max(0,targetCounts[t]-actualCounts[t]);n>0;n--)roles.push(tileName(t));
  if(option.targets.includes(RED))roles.push('暂不固定');
  return roles.length?`红中：${roles.join('、')}`:'';
}
function flexRemoveOne(hand,t){const copy=hand.slice(),i=copy.indexOf(t);if(i>=0)copy.splice(i,1);return copy;}
function renderFlexible(){
  if(!flexibleSession)return;
  const f=flexibleSession, mode=f.mode;
  let body='';
  if(mode==='menu'){
    body=`<p>同一副牌可以有多种拆法。选四种方式中的一种开始；切换时保留这副手牌，所有操作都只在本页临时进行。</p><div class="flexMenu">${[['multi','🧩','一牌多解','同一手牌，主动找不同的合法拆法。'],['hidden','🔍','隐藏听牌','找出所有能胡的牌，再查看漏掉的重组路径。'],['dynamic','🔄','动态重组','固定起手，分别试不同摸牌并比较后续路线。'],['sandbox','🀄','自由沙盘','自己加减牌、分组、拆组、换红中配法和试摸。']].map(([key,emoji,title,desc])=>`<button data-fx="mode" data-value="${key}"><b>${emoji} ${title}</b><span>${desc}</span></button>`).join('')}</div><p class="flexNote">示例起手：二三四五六万、八筒、一二三七八九条、红中。它有多种听牌和红中重组机会。</p>`;
  }else if(mode==='multi'){
    const hand=f.multiHand,layouts=Flexible.layouts(hand);
    body=`<p>查看这副14张手牌当前能成立的完整分组。若还未胡牌，可以回沙盘调整，或从隐藏听牌带入一个实际胡牌结果。</p>${flexHand(hand)}<p class="flexCount">找到 ${layouts.length} 种不同的分组方式；点击任一种查看组成。</p>${flexLayoutCards(layouts,f.layoutPick||0)}<button class="secondary wide" data-fx="toSandbox">把这14张牌带到自由沙盘继续拆</button>`;
  }else if(mode==='hidden'){
    const wins=Flexible.winTiles(f.base), correct=wins.map(x=>x.tile), result=f.waitResult;
    body=`<p>先独立选出这手13张牌所有能胡的牌；提交前不会标出正误。红中可重新分配，不要先指定用途。</p>${flexHand(f.base)}${flexChoices(f.base,f.selectedWaits)}<button class="primary wide" data-fx="checkWait">核对我的答案</button>${result?`<div class="flexResult"><strong>${result.correct?'找齐了':'已核对，看看遗漏的路线'}</strong><p>你选中 ${f.selectedWaits.length} 种；能胡 ${correct.length} 种。绿色是找对的，金色是漏选，红色是误选。</p><div class="flexResultTiles">${Array.from({length:28},(_,t)=>{const good=correct.includes(t),picked=f.selectedWaits.includes(t);return good||picked?`<button class="${good&&picked?'right':good?'missed':'wrong'}" data-fx="explain" data-tile="${t}">${tile(t)}<small>${tileName(t)}${good&&picked?' · 找到':good?' · 漏选':' · 不听'}</small></button>`:''}).join('')}</div>${f.explainTile!==null?`<h3>摸${tileName(f.explainTile)}后的一种重组</h3>${flexLayoutCards(Flexible.layouts([...f.base,f.explainTile]),0)}${correct.includes(f.explainTile)?`<button class="secondary wide" data-fx="toMulti" data-tile="${f.explainTile}">把这副胡牌带到一牌多解</button>`:''}`:''}</div>`:''}`;
  }else if(mode==='dynamic'){
    if(f.drawTile===null){body=`<p>每次都从同一副13张起手独立试摸，不会把上一种试摸加到下一种里。</p>${flexHand(f.base)}<h3>选择一种摸牌</h3>${flexChoices(f.base)}`;}
    else{
      const drawn=[...f.base,f.drawTile];
      if(Mahjong.canWin(drawn)){
        body=`<p>摸入 ${tileName(f.drawTile)} 后这手牌已经满足自摸胡牌条件，不需要再打牌。</p>${flexHand(drawn)}<div class="flexResult flexWon"><strong>🎉 本次试摸直接胡牌</strong><p>下面显示合法的完整分组。你也可以把这副胡牌带去「一牌多解」继续比较拆法。</p>${flexLayoutCards(Flexible.layouts(drawn),0)}</div><button class="secondary wide" data-fx="toMulti" data-tile="${f.drawTile}">把这副胡牌带到一牌多解</button><button class="secondary wide" data-fx="resetDraw">换一种摸牌（回到同一手起手牌）</button>`;
      }else{
        const options=Mahjong.analyze(drawn), chosen=options.find(x=>x.tile===f.discardTile), remaining=f.discardTile===null?null:flexRemoveOne(drawn,f.discardTile);
        body=`<p>本次摸入 ${tileName(f.drawTile)}。下面逐张比较打出后的听牌；换另一个摸牌结果仍会从原来的13张起手重新开始。</p>${flexHand(drawn)}<div class="flexDiscardList">${options.map(o=>{const hand=flexRemoveOne(drawn,o.tile),waits=Flexible.winTiles(hand),best=o.best?' best':'';return `<button class="flexDiscard${best}${f.discardTile===o.tile?' selected':''}" data-fx="discard" data-tile="${o.tile}"><b>打${tileName(o.tile)}${o.best?' · 牌效较好':''}</b><span>${waits.length?`听 ${waits.map(w=>tileName(w.tile)).join('、')}（手中未见，最多 ${waits.reduce((n,w)=>n+w.left,0)} 张）`:'暂未听牌'}</span></button>`}).join('')}</div>${chosen&&remaining?`<h3>打${tileName(f.discardTile)}后，可以胡什么？</h3><div class="flexResultTiles">${Flexible.winTiles(remaining).map(w=>`<button data-fx="explainDraw" data-tile="${w.tile}">${tile(w.tile)}<small>${tileName(w.tile)}</small></button>`).join('')||'<p class="flexNote">这张摸牌后的选择还没有直接听牌。</p>'}</div>${f.explainDraw!==null?flexLayoutCards(Flexible.layouts([...remaining,f.explainDraw]),0):''}<button class="secondary wide" data-fx="toHidden">把这13张牌带到隐藏听牌</button>`:''}<button class="secondary wide" data-fx="resetDraw">换一种摸牌（回到同一手起手牌）</button>`;
      }
    }
  }else{
    const s=f.sandbox, grouped=new Set(s.groups.flatMap(g=>g.ids)), counts=Mahjong.count(s.hand.map(x=>x.tile));
    const groups=s.groups.map(g=>{const option=g.options[g.choice],role=flexRoleText(g,option,s.hand);return `<section class="sandboxGroup"><div><strong>${option.kind}</strong><span>${g.ids.map(id=>tile(s.hand.find(x=>x.id===id)?.tile??RED)).join('')}</span><small>${role|| (g.options.length>1?`${g.options.length}种拆法`:'')}</small></div><button data-fx="cycleGroup" data-gid="${g.id}" ${g.options.length<2?'disabled':''}>换一种配法</button><button data-fx="ungroup" data-gid="${g.id}">拆开</button></section>`}).join('');
    const discardable=s.hand;
    body=`<p>每张牌都可重新安排。点选任意2～3张牌（已分组的也可重新选），再点「组成一组」；红中配法可切换。分组只是观察标记，不会锁住手牌。</p><div class="sandboxHand">${s.hand.map(x=>`<button class="sandboxTile ${s.selected.includes(x.id)?'selected':''} ${grouped.has(x.id)?'grouped':''}" data-fx="sandboxSelect" data-id="${x.id}">${tile(x.tile)}<small>${tileName(x.tile)}</small></button>`).join('')}</div><div class="sandboxActions"><button class="secondary" data-fx="makeGroup" ${s.selected.length<2||s.selected.length>3?'disabled':''}>组成一组（选中 ${s.selected.length} 张）</button><button class="link" data-fx="undo" ${s.undo.length?'':'disabled'}>撤销上一步</button><button class="link" data-fx="resetSandbox">重置示例</button></div><button class="secondary wide" data-fx="sandboxToHidden" ${s.discard===null?'disabled':''}>把打出所选牌后的13张带到隐藏听牌</button>${groups||'<p class="flexNote">还没有分组；可以先组合，也可直接试摸。</p>'}<h3>调整手牌（${s.hand.length}/14张；单种牌最多4张）</h3><div class="sandboxPalette">${Array.from({length:28},(_,t)=>`<div class="paletteItem"><span>${tile(t)}<small>${tileName(t)} ×${counts[t]}</small></span><button data-fx="sandboxAdd" data-tile="${t}" ${s.hand.length>=14||counts[t]>=4?'disabled':''}>＋</button><button data-fx="sandboxRemove" data-tile="${t}" ${!counts[t]?'disabled':''}>−</button></div>`).join('')}</div><h3>模拟摸牌</h3><p>先在上方点一张要打出的普通牌，再选一张目前未满4张的牌摸入。</p><div class="sandboxHand">${discardable.map(x=>`<button class="sandboxTile discardPick ${s.discard===x.id?'selected':''}" data-fx="sandboxDiscard" data-id="${x.id}" ${x.tile===RED?'disabled':''}>${tile(x.tile)}<small>打${tileName(x.tile)}</small></button>`).join('')}</div><div class="sandboxDraws">${Array.from({length:28},(_,t)=>`<button data-fx="sandboxDraw" data-tile="${t}" ${s.discard===null||counts[t]-(s.hand.find(x=>x.id===s.discard)?.tile===t?1:0)>=4?'disabled':''}>摸${tileName(t)}</button>`).join('')}</div>${(()=>{const hand=s.hand.map(x=>x.tile),waits=Flexible.winTiles(hand),win=hand.length===14&&Mahjong.canWin(hand);return waits.length?`<p class="flexNote">这13张牌正在听：${waits.map(w=>tileName(w.tile)).join('、')}。</p>`:win?`<p class="flexNote">这14张牌可以胡；可看一种分组：</p>${flexLayoutCards(Flexible.layouts(hand),0)}`:''})()}`;
  }
  showDialog('牌型变化训练',`${flexTabs()}<section class="flexPanel"><h2>${mode==='menu'?'先选一种练法':({multi:'一牌多解',hidden:'隐藏听牌',dynamic:'动态重组',sandbox:'自由沙盘'}[mode])}</h2>${body}</section>`);
}
function flexSnapshot(){const s=flexibleSession.sandbox;s.undo.push({hand:s.hand.map(x=>({...x})),groups:s.groups.map(g=>({...g,ids:g.ids.slice(),options:g.options.map(o=>({...o,targets:o.targets.slice()}))})),selected:s.selected.slice(),nextId:s.nextId,nextGroup:s.nextGroup,discard:s.discard});if(s.undo.length>30)s.undo.shift();}
function handleFlexible(action,b){
  const f=flexibleSession;if(!f)return;
  const t=Number(b.dataset.tile),i=Number(b.dataset.index),mode=b.dataset.value;
  if(action==='exit')return showModes();
  if(action==='mode'){f.mode=mode;f.layoutPage=0;return renderFlexible();}
  if(action==='wait'){
    if(f.mode==='hidden'){f.waitResult=null;f.explainTile=null;f.selectedWaits=f.selectedWaits.includes(t)?f.selectedWaits.filter(x=>x!==t):[...f.selectedWaits,t];}
    else if(f.mode==='dynamic'){f.drawTile=t;f.discardTile=null;f.explainDraw=null;}
    return renderFlexible();
  }
  if(action==='checkWait'){const correct=Flexible.winTiles(f.base).map(x=>x.tile);f.waitResult={correct:correct.length===f.selectedWaits.length&&correct.every(x=>f.selectedWaits.includes(x))};return renderFlexible();}
  if(action==='explain'){f.explainTile=t;f.layoutPage=0;return renderFlexible();}
  if(action==='discard'){f.discardTile=t;f.explainDraw=null;return renderFlexible();}
  if(action==='explainDraw'){f.explainDraw=t;f.layoutPage=0;return renderFlexible();}
  if(action==='resetDraw'){f.drawTile=null;f.discardTile=null;f.explainDraw=null;return renderFlexible();}
  if(action==='toMulti'){const hand=[...f.base,t];if(Mahjong.canWin(hand))f.multiHand=hand;f.mode='multi';f.layoutPage=0;return renderFlexible();}
  if(action==='toSandbox'){const s=f.sandbox;s.hand=f.multiHand.map((tile,id)=>({id,tile}));s.groups=[];s.selected=[];s.nextId=s.hand.length;s.nextGroup=1;s.undo=[];s.discard=null;f.mode='sandbox';return renderFlexible();}
  if(action==='toHidden'){
    const drawn=[...f.base,f.drawTile],hand=f.discardTile===null?f.base.slice():flexRemoveOne(drawn,f.discardTile);
    if(hand.length===13){f.base=hand;f.multiHand=drawn;f.selectedWaits=[];f.waitResult=null;f.explainTile=null;f.mode='hidden';f.layoutPage=0;}return renderFlexible();
  }
  if(action==='sandboxToHidden'){
    const s=f.sandbox,discard=s.hand.find(x=>x.id===s.discard);if(discard){f.multiHand=s.hand.map(x=>x.tile);f.base=flexRemoveOne(f.multiHand,discard.tile);f.selectedWaits=[];f.waitResult=null;f.explainTile=null;f.mode='hidden';f.layoutPage=0;}return renderFlexible();
  }
  if(action==='layout'){f.layoutPick=i;return renderFlexible();}
  if(action==='layoutPage'){const hand=f.mode==='multi'?f.multiHand:f.explainTile!==null?[...f.base,f.explainTile]:f.explainDraw!==null&&f.discardTile!==null?[...flexRemoveOne([...f.base,f.drawTile],f.discardTile),f.explainDraw]:f.sandbox.hand.map(x=>x.tile);const total=Flexible.layouts(hand).length;f.layoutPage=(f.layoutPage+1)%Math.max(1,Math.ceil(total/6));return renderFlexible();}
  const s=f.sandbox;
  if(action==='sandboxSelect'){const id=Number(b.dataset.id);s.selected=s.selected.includes(id)?s.selected.filter(x=>x!==id):[...s.selected,id];return renderFlexible();}
  if(action==='makeGroup'){
    const items=s.hand.filter(x=>s.selected.includes(x.id)),options=Flexible.groupOptions(items.map(x=>x.tile));if(options.length){flexSnapshot();const picked=new Set(s.selected);s.groups=s.groups.filter(g=>!g.ids.some(id=>picked.has(id)));s.groups.push({id:s.nextGroup++,ids:items.map(x=>x.id),options,choice:0});s.selected=[];}return renderFlexible();
  }
  if(action==='ungroup'){flexSnapshot();s.groups=s.groups.filter(g=>g.id!==Number(b.dataset.gid));s.selected=[];return renderFlexible();}
  if(action==='cycleGroup'){const g=s.groups.find(x=>x.id===Number(b.dataset.gid));if(g&&g.options.length>1){flexSnapshot();g.choice=(g.choice+1)%g.options.length;}return renderFlexible();}
  if(action==='sandboxAdd'){
    const counts=Mahjong.count(s.hand.map(x=>x.tile));if(s.hand.length<14&&counts[t]<4){flexSnapshot();s.hand.push({id:s.nextId++,tile:t});s.discard=null;}return renderFlexible();
  }
  if(action==='sandboxRemove'){
    const item=s.hand.find(x=>x.tile===t);if(item){flexSnapshot();s.groups=s.groups.filter(g=>!g.ids.includes(item.id));s.selected=s.selected.filter(id=>id!==item.id);s.hand=s.hand.filter(x=>x.id!==item.id);if(s.discard===item.id)s.discard=null;}return renderFlexible();
  }
  if(action==='sandboxDiscard'){s.discard=Number(b.dataset.id);return renderFlexible();}
  if(action==='sandboxDraw'){
    if(s.discard===null)return renderFlexible();const index=s.hand.findIndex(x=>x.id===s.discard);if(index<0)return renderFlexible();const hand=s.hand.filter(x=>x.id!==s.discard),counts=Mahjong.count(hand.map(x=>x.tile));if(counts[t]>=4)return renderFlexible();flexSnapshot();s.hand=[...hand,{id:s.nextId++,tile:t}];s.groups=s.groups.filter(g=>!g.ids.includes(s.discard));s.selected=s.selected.filter(id=>id!==s.discard);s.discard=null;return renderFlexible();
  }
  if(action==='undo'){const prev=s.undo.pop();if(prev){const stack=s.undo.slice();Object.assign(s,prev);s.undo=stack;}return renderFlexible();}
  if(action==='resetSandbox'){flexSnapshot();s.hand=[...f.base,16].map((tile,id)=>({id,tile}));s.groups=[];s.selected=[];s.nextId=14;s.nextGroup=1;s.discard=null;return renderFlexible();}
}
function startMode(mode){
  const slot=modeSlot(mode);
  if(!slot.active)slot.active=Table.create(mode,slot.completed%30);
  state.mode=mode;modeSelected=null;persist();render();
}
function reviewMode(mode){
  const slot=modeSlot(mode), index=slot.misses[0];
  if(index===undefined)return startMode(mode);
  slot.active=Table.create(mode,index);
  slot.active.retraining=true;
  state.mode=mode;modeSelected=null;persist();render();
}
function askNewMode(mode){
  const slot=modeSlot(mode);
  if(!slot.active)return startMode(mode);
  showDialog('开始新局',`<p>${modeNames[mode]}还有一局${slot.active.phase==='done'?'已完成':'未完成'}牌局。开始新局会替换它，已完成的回放不会删除。</p><button class="primary wide" data-do="confirmNewMode" data-mode="${mode}">确认开始新局</button>${btn('close','先不替换','secondary wide')}`);
}
function confirmNewMode(mode){
  const slot=modeSlot(mode);slot.active=Table.create(mode,slot.completed%30);state.mode=mode;modeSelected=null;persist();render();
}
function leaveMode(){
  state.mode=null;modeSelected=null;persist();render();
}
function completeMode(mode,session){
  const slot=modeSlot(mode);
  if(session.savedReplay)return;
  if(session.result?.kind==='decision'){
    const same=session.result.chosen?.kind===session.result.best?.kind&&session.result.chosen?.tile===session.result.best?.tile;
    const id=session.scenarioId;
    if(!same&&!session.result.close&&!slot.misses.includes(id))slot.misses.push(id);
    if(same||session.result.close)slot.misses=slot.misses.filter(x=>x!==id);
  }
  if(session.mode==='flow'&&Number.isInteger(session.scenarioId)){
    if(session.badDecision&&!slot.misses.includes(session.scenarioId))slot.misses.push(session.scenarioId);
    if(!session.badDecision)slot.misses=slot.misses.filter(x=>x!==session.scenarioId);
  }
  state.modes.history.unshift(Table.replayRecord(session));
  state.modes.history=state.modes.history.slice(0,10);
  if(!session.retraining)slot.completed++;
  session.savedReplay=true;
}
function modeTileButton(tileValue,index,selectable=true){
  const active=selectable&&tileValue!==Mahjong.RED&&tileValue===modeSelected;
  return `<button class="piece" data-mtile="${tileValue}" aria-pressed="${active}" ${selectable?'':'disabled'} aria-label="${tileName(tileValue)}">${tile(tileValue)}<span>${tileName(tileValue)}</span></button>`;
}
function modeHand(hand,selectable=true){
  return `<div class="hand modeHand" aria-label="你的手牌">${hand.map((t,i)=>modeTileButton(t,i,selectable)).join('')}</div>`;
}
function modeMelds(melds=[]){
  if(!melds.length)return '';
  return `<div class="meldRow"><span>已亮牌</span>${melds.map(m=>`<div class="meldGroup" title="${m.kind}">${m.tiles.map(tile).join('')}<small>${m.kind}</small></div>`).join('')}</div>`;
}
function modeRiver(tiles){
  if(!tiles?.length)return '';
  const names=tiles.map(tileName).join('、');
  return `<div class="river modeRiver"><span>牌河 · ${names}</span><div class="riverTiles" aria-label="${names}">${tiles.map(tile).join('')}</div></div>`;
}
function modeActionButton(kind,label=actionNames[kind],tileValue){
  const data=tileValue===undefined?'':` data-action-tile="${tileValue}"`;
  return `<button class="primary modeAction" data-maction="${kind}"${data}>${label}</button>`;
}
function modeActions(session){
  if(session.phase==='done')return '';
  if(session.mode==='meld'){
    const actions=Table.legalActions(session);
    return `<div class="modeChoices">${actions.map(a=>modeActionButton(a.kind,a.kind==='pass'?'过':actionNames[a.kind],a.tile)).join('')}</div>`;
  }
  if(session.mode==='table'&&session.phase==='response'){
    return `<div class="responseHint">电脑刚打出${tileName(session.pending.tile)}，请决定是否响应。</div><div class="modeChoices">${session.pending.choices.map(a=>modeActionButton(a.kind,a.kind==='pass'?'过':actionNames[a.kind],a.tile)).join('')}</div>`;
  }
  const kongs=Table.availableKongs(session,0);
  const kongButtons=kongs.map(a=>modeActionButton(a.kind,`${actionNames[a.kind]}${tileName(a.tile)}`,a.tile)).join('');
  return `<div class="modeCue">${modeSelected===null?'选择一张普通牌出掉':'已选 '+tileName(modeSelected)+'，确认后继续'}</div>
    <div class="modeChoices">${kongButtons}${modeActionButton('discard','确认出牌')}</div>`;
}
function modeDescription(session){
  if(session.mode==='meld')return session.pending?`对手刚打出${tileName(session.pending.tile)}，选择是否响应。`:'发现了杠牌机会，选择要不要声明。';
  if(session.mode==='flow')return '每次选择都会进入下一巡，红中始终留在手中。';
  if(session.phase==='response')return '这是牌桌上唯一暂停等待你的响应时刻。';
  return `轮到${session.turn===0?'你':'电脑'}行动。牌墙还剩约 ${Math.max(0,session.tail-session.head+1)} 张。`;
}
function replayEventText(e){
  const who=e.seat===0?'你':`电脑${e.seat}`;
  if(e.type==='deal')return '完成发牌';
  if(e.type==='draw')return `${who}摸${tileName(e.tile)}${e.kind==='kong'?'（杠后补摸）':''}`;
  if(e.type==='discard')return `${who}打出${tileName(e.tile)}`;
  if(e.type==='pass')return `${who}对${tileName(e.tile)}选择过`;
  if(e.type==='pong')return `${who}碰${tileName(e.tile)}`;
  if(e.type==='mingkong')return `${who}明杠${tileName(e.tile)}`;
  if(e.type==='darkkong')return `${who}暗杠${tileName(e.tile)}`;
  if(e.type==='addedkong')return `${who}补杠${tileName(e.tile)}`;
  if(e.type==='decision'){
    if(e.action==='discard')return `${who}打出${tileName(e.chosenTile)}（当时推荐${tileName(e.bestTile)}）`;
    if(e.action==='response')return `${who}对${tileName(e.tile)}选择${actionNames[e.kind]||e.kind}（推荐${actionNames[e.bestKind]||e.bestKind}）`;
    return `${who}选择${actionNames[e.kind]||e.kind}${e.tile===undefined?'':tileName(e.tile)}`;
  }
  if(e.type==='finish')return e.kind==='win'?`${e.winner===0?'你':`电脑${e.winner}`}自摸胡（${e.reason}）`:`牌墙耗尽，流局`;
  if(e.type==='scenario')return '载入专项训练场景';
  return e.type;
}
function replayBody(record,reveal=false){
  const events=(record.events||[]).map((e,i)=>`<div class="replayEvent"><b>${i+1}</b><span>${replayEventText(e)}</span></div>`).join('');
  const hidden=reveal?`<h3>揭示全局</h3><p>以下信息只用于研究事后牌墙，不参与任何推荐。</p><div class="revealHands">${(record.finalHands||record.initialHands||[]).map((h,i)=>`<div><b>${i===0?'你':`电脑${i}`}</b><div class="mini">${h.map(tile).join('')}</div></div>`).join('')}</div><p>完整牌墙</p><div class="mini revealWall">${(record.wall||[]).map(tile).join('')}</div>`:'';
  return `<p>${modeNames[record.mode]} · ${record.result?.kind==='win'?'已胡牌':'已结束'} · ${events.length?record.events.length:0} 个事件</p><div class="replayEvents">${events||'<p>没有可回放的事件。</p>'}</div>${hidden}<button class="secondary wide" data-do="revealReplay" data-replay-index="${state.modes.history.indexOf(record)}" data-reveal="${!reveal}">${reveal?'收起全局信息':'揭示全局'}</button>`;
}
function showReplay(index,reveal=false){
  const record=state.modes.history[index];if(!record)return;
  showDialog('牌局回放',replayBody(record,reveal));
}
function showHistory(){
  const rows=state.modes.history.map((record,i)=>`<button class="historyRow" data-do="showReplay" data-replay-index="${i}"><strong>${modeNames[record.mode]}</strong><span>${record.result?.kind==='win'?'胡牌':'完成'} · ${record.events?.length||0} 个事件</span>${icon('chevron')}</button>`).join('');
  showDialog('最近回放',rows||'<div class="empty"><h3>还没有完成的牌局</h3><p>完成一次新训练后会出现在这里。</p></div>');
}
function modeResultText(session){
  const result=session.result||{};
  if(result.kind==='decision'){
    const chosen=actionNames[result.chosen?.kind]||'过',best=actionNames[result.best?.kind]||'过';
    return `<h3>${chosen===best?'这次选择合理':'还有更好的选择'}</h3><p>你的选择：<b>${chosen}</b>。当时可见信息下推荐：<b>${best}</b>。</p><p>同样快、差距不超过两张时，会标为接近，不会进入待重练。</p>`;
  }
  if(result.kind==='win')return `<h3>${result.winner===0?'你自摸胡了！':`电脑${result.winner}自摸胡了`}</h3><p>${result.reason}。可以打开逐手回放，按当时可见的牌检查自己的选择。</p>`;
  return `<h3>本局流局</h3><p>牌墙已经用尽，没有一方自摸胡。可以打开逐手回放复盘每次选择。</p>`;
}
function renderModeResult(){
  const session=modeSlot(state.mode).active;completeMode(state.mode,session);persist();nav();
  game.className=`modePage modeResult mode-${state.mode}`;
  game.innerHTML=`<div class="eyebrow"><i></i>${modeNames[state.mode]}<i></i></div><h1>${session.mode==='meld'?'专项完成':'牌局结束'}</h1><section class="feedback modeFeedback">${modeResultText(session)}<p>本局共记录 ${session.events.length} 个动作事件。</p></section><div class="after">${btn('modeReplay','查看逐手复盘','secondary')}<button class="primary" data-do="newMode" data-mode="${state.mode}">再来一局 ${icon('next')}</button></div>${btn('modes','返回训练入口','link')}`;
  window.scrollTo(0,0);
}
function renderMode(){
  modal.close();nav();
  const mode=state.mode,slot=modeSlot(mode);
  if(!slot.active)slot.active=Table.create(mode,slot.completed%30);
  const session=slot.active;
  if(session.phase==='done')return renderModeResult();
  modeSelected=null;
  const view=Table.display(session), hand=view.hands, tiles=view.river;
  game.className=`modePage mode-${mode}`;
  const pending=session.pending?.tile;
  game.innerHTML=`<div class="modeTop"><div class="eyebrow"><i></i>${modeNames[mode]}<i></i></div><p class="modeSubtitle">${modeDescription(session)}</p></div>
    ${mode==='table'?`<div class="seats"><b>你 · 庄家</b><span>电脑一</span><span>电脑二</span><span>电脑三</span></div>`:''}
    ${pending!==undefined?`<div class="discardPrompt">对手刚打出 <b>${tileName(pending)}</b></div>`:''}
    ${modeRiver(tiles)}${modeMelds(view.melds)}${modeHand(hand,true)}<div id="modeActions">${modeActions(session)}</div>
    <div class="modeFooter">${btn('modes','切换训练','link')} ${btn('rules','查看玩法','link')}</div>`;
  window.scrollTo(0,0);
}
function modeSelectTile(tileValue){
  if(tileValue===Mahjong.RED)return;
  modeSelected=modeSelected===tileValue?null:tileValue;
  document.querySelectorAll('[data-mtile]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.mtile===modeSelected)));
  const cue=$('.modeCue');if(cue)cue.textContent=modeSelected===null?'选择一张普通牌出掉':'已选 '+tileName(modeSelected)+'，确认后继续';
}
function modeAction(kind,tileValue){
  const session=modeSlot(state.mode).active;
  if(!session)return;
  const action={kind};
  if(tileValue!==undefined)action.tile=+tileValue;
  if(kind==='discard'){
    if(modeSelected===null){showDialog('还没有选牌','<p>请先选择一张普通牌，再确认出牌。</p>'+btn('close','知道了','primary wide'));return;}
    action.tile=modeSelected;
  }
  try{
    Table.playerAction(session,action);
    if(state.mode==='table')Table.advance(session);
    if(session.phase==='done')completeMode(state.mode,session);
    modeSelected=null;persist();render();
  }catch(error){showDialog('这个动作不能执行',`<p>${error.message||'请重新选择。'}</p>${btn('close','返回','primary wide')}`);}
}
function render(){
  if(state.mode)return renderMode();
  modal.close();nav();selected=-1;
  const index=state.answers.length;
  if (index===state.batch.length) return summary();
  lesson=Lessons.make(state.batch[index]);options=lesson.options;
  tipIndex=index%tips.length;
  game.className='practice';
  const isScene=lesson.kind==='kong'&&lesson.type!=='retain';
  const canDiscard=isScene&&lesson.choices.some(a=>a.kind==='discard');
  const instruction=['选一张牌打出，尽快听牌或胡牌','同样快能胡，哪种打法进张最多？'][lesson.level];
  const prompt=isScene?'这时怎么选？':'这手牌，打哪张？';
  const intro=isScene?'按当时可见的信息比较杠钱与胡牌机会。':lesson.level===2?expertTip():`<p>${instruction}</p>`;
  game.innerHTML=`${levelTabs()}${progress(index)}<section class="question"><h1>${prompt}</h1>${intro}</section>${phaseView(lesson)}${lesson.pending?`<div class="discardPrompt">对手刚打出 <b>${tileName(lesson.pending.tile)}</b></div>`:''}${lesson.lastDraw!==undefined?`<div class="lastDrawNote">题面给出末张：<b>${tileName(lesson.lastDraw)}</b></div>`:''}${lesson.melds?.length?modeMelds(lesson.melds):''}${!lesson.pending?riverView(lesson):''}
    ${drawHand(isScene?canDiscard:true)}${isScene?sceneChoices(lesson):`<div class="shapeActions">${btn('shapes',icon('book')+'看牌形','link')}${btn('shapeIndex','牌形索引','link')}</div><div id="actions"><div class="cue" aria-live="polite"></div>${btn('submit','确认出牌 '+icon('next'),'primary')}</div>`}
    ${!isScene&&lesson.level===0?'<aside class="tip"></aside>':''}${!isScene?'<p class="kongRiskNote">打出的牌如果让别人开明杠，放杠者可能独付 15；因看不到对手手牌，此风险只提示、不据此判错。</p>':''}${state.review?btn('resume','返回原练习','link'):''}`;
  if(!isScene){updateSelection();if(lesson.level===0)showTip();}
  window.scrollTo(0,0);
}
const leftText=o=>o.left===1?'已听牌':`最快再摸 ${o.left} 张胡`;
function compareDraws(best,other){
  const extra=(a,b)=>a.draws.filter(d=>!b.draws.some(x=>x.tile===d.tile)).map(d=>`${tileName(d.tile)}×${d.n}`).join('、');
  const gain=extra(best,other),loss=extra(other,best);
  return `比起打${tileName(other.tile)}，打${tileName(best.tile)}多了${gain}${loss?'，少了'+loss:''}，合计多 ${best.total-other.total} 张。`;
}
function replaceTile(hand,discard,draw){
  const result=hand.slice();result.splice(result.indexOf(discard),1);result.push(draw);
  return result.sort((a,b)=>a-b);
}
function showNext(discard,draw){
  const hand=replaceTile(lesson.hand,discard,draw);
  const opts=analyze(hand,[...lesson.river,discard]);
  const best=opts[0];
  const ties=opts.filter(o=>o.best&&o!==best).map(o=>tileName(o.tile));
  showDialog(`摸${tileName(draw)}后怎么打？`,`<p>先打${tileName(discard)}，再摸到${tileName(draw)}，手牌变成这样。</p>
    <div class="entry"><div class="mini">${hand.map(tile).join('')}</div></div>
    <p>现在打${tileName(best.tile)}就能听牌${ties.length?'，打'+ties.join('、')+'也一样好':''}。已扣掉前面打出的${tileName(discard)}。</p>
    ${detail(best,'下一手',true,[discard,draw])}${btn('close','回到讲解','primary wide')}`);
}
function showLayout(discard,draw,first,second){
  const start=first===undefined?lesson.hand:replaceTile(lesson.hand,first,second);
  const hand=replaceTile(start,discard,draw);
  const groups=Mahjong.layout(hand);
  const seven=groups.length===7;
  const rows=groups.map(g=>{
    const kind=seven?'对子':g.length===2?'将':g[0].as===g[1].as?'刻子':'顺子';
    const as=g.filter(x=>x.tile===RED&&x.as!==RED).map(x=>tileName(x.as));
    const note=as.length?'红中当'+as.join('、'):g[0].tile===RED?'红中搭在一起':'';
    return `<div class="example"><div class="mini">${g.map(x=>tile(x.tile)).join('')}</div><span>${note}</span><b>${kind}</b></div>`;
  });
  const back=first===undefined?btn('close','回到讲解','primary wide'):`<button data-step="${first},${second}" class="primary wide">回到上一步</button>`;
  showDialog(`摸${tileName(draw)}，怎么胡？`,`<p>打掉${tileName(discard)}，再摸${tileName(draw)}，就能凑成${seven?'七对':'四组加一对将'}。下面是一种配法。</p>${rows.join('')}${back}`);
}
function detail(o,label,open,previous=[]){
  const help=['','点上面的牌看怎么胡。','点上面的牌看下一步怎么听牌。'][o.left]||'这些牌能让你离胡牌更近一步。';
  return `<details ${open?'open':''} class="detail"><summary><strong>${label} · 打${tileName(o.tile)}</strong><span>${leftText(o)}</span><b>${o.draws.length} 种 ${o.total} 张</b>${icon('chevron')}</summary><div class="draws">${o.draws.map(d=>`<button ${o.left===1?`data-win="${[o.tile,d.tile,...previous].join(',')}"`:o.left===2?`data-step="${o.tile},${d.tile}"`:'disabled'} aria-label="${tileName(d.tile)}未见${d.n}张">${tile(d.tile)}<small>${tileName(d.tile)} ×${d.n}</small></button>`).join('')}</div><p>${help}已扣除手牌${lesson.river.length?'、牌河':''}和打出的牌。</p></details>`;
}
function expertReview(best,other){
  const name=tileName;
  const head=t=>`<h3>${icon('light')}${t}</h3>`;
  if(best.left<other.left){
    return head('先比快慢，再数进张')+`<p>打${name(other.tile)}最快还要摸 ${other.left} 张，打${name(best.tile)}${best.left===1?'就能听牌':'只需再摸两张就有机会胡'}。</p><p>试着这样拆：${Coach.route(lesson,best)}</p>`;
  }
  const {common,equal,left,right}=Coach.contrast(best,other);
  const names=ds=>ds.map(d=>name(d.tile)).join('、');
  const gap=best.total-other.total;
  const row=(o,items)=>{
    const n=items.reduce((s,d)=>s+d.n,0);
    const sum=items.map(d=>d.n).join('＋');
    return `<div class="mathRow"><strong>打${name(o.tile)}</strong><span>${names(items)||'没有多出的牌'}</span><b>${items.length>1?sum+'＝':''}${n} 张</b></div>`;
  };
  const shared=common.length>4?`先划掉两边共有的 ${common.length} 种进张。`:common.length?`两边都有${names(common)}，先划掉。`:'';
  const paired=equal.length?`再抵掉两边各 ${equal.length} 组相同张数的牌。`:'';
  const crossed=equal.map(([a,b])=>`${name(a.tile)}和${name(b.tile)}各 ${a.n} 张`).join('，');
  let note='';
  if(lesson.reversed){
    const before=analyze(lesson.hand);
    const raw=o=>before.find(x=>x.tile===o.tile).total;
    if(raw(other)>raw(best))note=`原本打${name(other.tile)}多 ${raw(other)-raw(best)} 张，牌河扣了 ${raw(other)-other.total} 张，打${name(best.tile)}只扣 ${raw(best)-best.total} 张。`;
  }
  let title='同样快，只比不同的';
  if(note)title='牌河一扣，优劣反过来';
  else if(!right.length&&!equal.length)title='两边共有的不用算，只看多了什么';
  else if(best.draws.length<other.draws.length)title='别数几种，数剩几张';
  return head(title)+`<p>${best.left===1?'两种都能听牌':'两种都差两步'}。${shared}${paired}</p>
    ${crossed?`<small class="crossed">${crossed}</small>`:''}
    <div class="math">${row(best,left)}${row(other,right)}</div>
    <p>${note}打${name(best.tile)}多 ${gap} 张${best.left===1?'能胡的牌':'能让你听牌的进张'}。</p>`;
}
function answerScene(kind,tileValue){
  if(lesson.kind!=='kong'||lesson.type==='retain')return;
  if(kind==='discard'){
    if(selected<0)return showDialog('还没有选牌','<p>先选一张普通牌，再继续出牌。</p>'+btn('close','知道了','primary wide'));
    tileValue=lesson.hand[selected];
  }
  const choice=tileValue===undefined?{kind}:{kind,tile:+tileValue};
  const result=KongLessons.evaluate(lesson,choice), answer={...choice,correct:result.correct};
  if(!result.correct&&!state.misses.includes(lesson.id))state.misses.push(lesson.id);
  if(result.correct)state.misses=state.misses.filter(id=>id!==lesson.id);
  state.answers.push(answer);persist();nav();game.className='answered';
  document.querySelectorAll('.piece,.sceneChoice').forEach(b=>b.disabled=true);
  $('.score strong').textContent=countCorrect();
  $('.question').innerHTML=`<h1>${result.correct?'选择合理':'还有更合适的选择'}</h1>`;
  $('.sceneChoices').outerHTML=sceneFeedback(lesson,choice,result)+`<div class="after">${btn('retry',icon('repeat')+' 再试一次','secondary')}${btn('next',(state.answers.length===state.batch.length?'本组小结':'下一题')+' '+icon('next'),'primary')}</div>`;
  window.scrollTo(0,0);
}
function submit(){
  if(selected<0||!$('#actions'))return;
  const t=lesson.hand[selected],chosen=options.find(o=>o.tile===t);if(!chosen)return;
  const best=options[0], correct=chosen.best||chosen.kongAcceptable;
  const other=chosen.best?options.find(o=>!o.best)||chosen:chosen;
  const ties=options.filter(o=>o.best&&o.tile!==best.tile);
  const kongTies=options.filter(o=>o.kongAcceptable&&!o.best&&o.tile!==chosen.tile);
  if(!correct&&!state.misses.includes(lesson.id))state.misses.push(lesson.id);
  if(correct)state.misses=state.misses.filter(id=>id!==lesson.id);
  state.answers.push({kind:'discard',tile:t,t,correct});persist();nav();
  if($('.candidate'))toggleHint();
  game.className='answered';
  document.querySelectorAll('.piece').forEach((b,i)=>{b.disabled=true;if(lesson.hand[i]===best.tile&&(best!==chosen||i===selected))b.classList.add('best');if(i===selected&&chosen.kongAcceptable&&!chosen.best)b.classList.add('kongOk');});
  $('.score strong').textContent=countCorrect();
  $('.question').innerHTML=`<h1>${correct?'选对了！':'试试打'+tileName(best.tile)}</h1>`;
  $('.tip')?.remove();$('.levels')?.remove();
  const why=best.left<chosen.left?`打${tileName(best.tile)}${best.left===1?'现在就能听牌':'离胡更近'}，打${tileName(chosen.tile)}最快还要摸 ${chosen.left} 张才能胡。`:`两种打法${best.left===1?'都能听牌':'离胡一样近'}，打${tileName(best.tile)}多留了 ${best.total-chosen.total} 张${best.left===1?'能胡的牌':'进张'}。`;
  let feedback;
  if(chosen.kongAcceptable&&!chosen.best){
    const held=chosen.kongWaitTiles?.map(tileName).join('、')||tileName(lesson.kind==='kong'?lesson.holdTile:chosen.tile);
    feedback=`<h3>${icon('light')}保留杠机会也算合理</h3><p>打${tileName(chosen.tile)}后保留三张${held}，第四张还可能在牌墙或之后由别人打出；不能可靠预知它会不会出现。</p><p>这条路线${chosen.left===best.left?'没有增加胡牌距离':`胡牌距离慢一步（最佳 ${best.left}，本选择 ${chosen.left}）`}，牌墙剩 ${lesson.wallLeft} 张，因此把留杠与牌效的取舍都接受。打出的牌可能被对手明杠，但因看不到对手手牌只提示，不据此判错。</p>`;
  }else if(lesson.level===2)feedback=expertReview(best,other);
  else feedback=`<h3>${icon('light')}${lesson.title}</h3><p>${lesson.text}</p><p>${lesson.level&&best.left===other.left?compareDraws(best,other):why}${ties.length?` 打${ties.map(o=>tileName(o.tile)).join('、')}也算对。`:''}${kongTies.length?' 其他保留杠机会的出牌也算对。':''}</p>`;
  const chosenDetails=chosen.best?options.find(o=>!o.best):chosen;
  $('#actions').outerHTML=`<section class="feedback" aria-live="polite">${feedback}
  ${shapeFeedback(best,other)}${detail(best,chosen.best?'你的选择':'推荐',lesson.level!==2)}${chosenDetails&&chosenDetails!==best?detail(chosenDetails,chosen.best?'对比':'你的选择',false):''}
  ${ties.length||kongTies.length?`<details class="tied"><summary>查看其他同样好的打法</summary>${[...ties,...kongTies].map(o=>detail(o,'并列',false)).join('')}</details>`:''}</section>
  <div class="after">${btn('retry',icon('repeat')+' 再试一次','secondary')}${btn('next',(state.answers.length===state.batch.length?'本组小结':'下一题')+' '+icon('next'),'primary')}</div>`;
  window.scrollTo(0,0);
}
function summary(){
  game.className='summary';
  game.innerHTML=`${levelTabs()}<div class="eyebrow"><i></i>${state.review?'错题重练':'本组小结'}<i></i></div><h1>答对 ${countCorrect()} / ${state.batch.length} 题</h1><p>${countCorrect()===state.batch.length?'每手都选对了！再来一组，换换牌型。':'看看哪手还能打得更好，趁热再练一遍。'}</p>
    <section class="recap">${state.batch.map((id,i)=>{
      const q=Lessons.make(id),a=state.answers[i];
      const choice=a.kind==='discard'?`打${tileName(a.tile??a.t)}`:KongLessons.actionLabel(a);
      const recommendations=q.kind==='kong'&&q.type!=='retain'?q.bestActions.map(KongLessons.actionLabel):q.options.filter(x=>x.best||x.kongAcceptable).map(x=>`打${tileName(x.tile)}`);
      const context=q.kind==='kong'&&q.type!=='retain'?`${q.pending?`<div class="discardPrompt">对手刚打出 <b>${tileName(q.pending.tile)}</b></div>`:''}${q.melds?.length?modeMelds(q.melds):''}${q.lastDraw!==undefined?`<div class="lastDrawNote">题面末张：<b>${tileName(q.lastDraw)}</b></div>`:''}`:'';
      return `<details><summary>${icon(a.correct?'check':'repeat')}<b>${q.title}</b><span>${choice}</span>${icon('chevron')}</summary><div class="mini">${q.hand.map(tile).join('')}</div>${context}${q.pending?'':riverView(q)}<p>${q.kind==='kong'&&q.type!=='retain'?`建议${recommendations.join('、')}。牌墙剩 ${q.wallLeft} 张；${q.text}`:`牌墙剩 ${q.wallLeft} 张。可以${recommendations.join('、')}。${q.text}`}</p></details>`;
    }).join('')}</section><div class="after">${btn('repeat','重练本组','secondary')}${btn(state.review?'resume':'new',state.review?'返回原练习':'再来一组 '+icon('next'),'primary')}</div>${state.misses.length&&!state.review?btn('review','重练错题（'+state.misses.length+'）','link'):''}`;
  window.scrollTo(0,0);
}
function begin(ids){state.batch=ids;state.answers=[];persist();render();}
const actions={
  rules:showRules,misses:showMisses,red:showRed,shapes:showShapes,shapeIndex:showShapeIndex,close:()=>modal.close(),modes:showModes,flexMenu:showFlexibleMenu,classic:leaveMode,history:showHistory,reviewMode:mode=>reviewMode(mode),
  modeReplay:()=>{
    const session=modeSlot(state.mode)?.active;
    const index=session?state.modes.history.findIndex(r=>r.seed===session.seed):-1;
    if(index>=0)showReplay(index);
  },
  hint:toggleHint,tip:()=>{tipIndex=(tipIndex+1)%tips.length;showTip();},submit,next:render,
  retry:()=>{state.answers.pop();persist();render();},repeat:()=>begin(state.batch),
  new:()=>{
    Object.assign(state,Progress.deal(Lessons.levelOf(state.start),state.deck));persist();render();
  },
  review:()=>{state.saved={batch:state.batch,answers:state.answers};state.review=true;begin(state.misses.slice(0,5));},
  resume:()=>{Object.assign(state,state.saved);delete state.saved;state.review=false;persist();render();}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b || b.disabled)return;
  if(b.dataset.fx)return handleFlexible(b.dataset.fx,b);
  if(b.dataset.level!==undefined)return setLevel(+b.dataset.level);
  if(b.dataset.mtile!==undefined)return modeSelectTile(+b.dataset.mtile);
  if(b.dataset.maction)return modeAction(b.dataset.maction,b.dataset.actionTile);
  if(b.dataset.do==='enterMode')return startMode(b.dataset.mode);
  if(b.dataset.do==='reviewMode')return reviewMode(b.dataset.mode);
  if(b.dataset.do==='newMode')return askNewMode(b.dataset.mode);
  if(b.dataset.do==='confirmNewMode')return confirmNewMode(b.dataset.mode);
  if(b.dataset.do==='showReplay')return showReplay(+b.dataset.replayIndex);
  if(b.dataset.do==='revealReplay')return showReplay(+b.dataset.replayIndex,b.dataset.reveal==='true');
  if(b.dataset.sceneKind)return answerScene(b.dataset.sceneKind,b.dataset.sceneTile===undefined?undefined:+b.dataset.sceneTile);
  if(b.dataset.step)return showNext(...b.dataset.step.split(',').map(Number));
  if(b.dataset.win)return showLayout(...b.dataset.win.split(',').map(Number));
  if(b.dataset.do) return actions[b.dataset.do]();
  if(b.dataset.index!==undefined){
    const i=+b.dataset.index;
    if(lesson.hand[i]===RED)return showRed();
    selected=i===selected?-1:i;updateSelection();
  }
});
modal.addEventListener('click',e=>{if(e.target===modal)modal.close();});
