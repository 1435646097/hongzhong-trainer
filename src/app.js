const {icon,tile}=Art, {RED,name:tileName,analyze}=Mahjong;
const $=selector=>document.querySelector(selector);
const game=$('#game'), modal=$('dialog');
const storageKey='hongzhong-practice-v1';
const tips=[
  '先找找有没有落单的牌。离同花色的牌越远，越难凑成顺子。',
  '二三万能接一万、四万。要是只留一二万，就只能等三万或红中。',
  '对子多时数一数，有六对就别忘了看七对。',
  '红中不用急着定成哪张牌。等下一张摸进来，再看补哪里最合算。',
  '同样快能听牌，优先留能接住更多张牌的打法。',
  '算还有几张能胡，自己手里的牌和刚打出去的牌都要扣掉。'
];
let state, selected=-1, options, lesson, tipIndex=0, modeSelected=null;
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
  showDialog('玩法说明',`<h3>一组五题，先选再看</h3><p>摸完牌有 14 张。点一张万、筒或条，再点「确认出牌」。点红中可以看它在这手牌里能怎么配。选错的题会进错题本，重练答对后移除。</p>
  <h3>三档难度</h3><p>入门练基本牌型。进阶要在多种同样快的打法里比较进张。高手还要看牌河，扣掉四家已打出的 12 张牌。牌河按花色整理，不能拿来组牌。每档单独保留练习进度，共用错题本；同一轮随机排列该档全部独立牌例，不重复花色或点数方向的变体。</p>
  <h3>每档怎么练？</h3><p>入门 20 手、进阶 100 手、高手 500 手，每组五题。做完一轮再开始下一轮。重练本组和错题不消耗本轮的新题。高手练习还可按口诀看牌，卡住再点「再提示一步」：圈出的两种打法里有最佳选择，仍可自由选牌。看提示不扣分。答完先看差别，展开下方的出牌就能看完整进张。</p>
  <h3>湖南红中麻将 · 112 张</h3><p>四个人打，万、筒、条各 36 张，加 4 张红中。能碰能杠、不能吃，普通胡只自摸。经典题库只练闭手牌；新增训练里还可以练碰杠、连续摸打和四人实战。不计分、不买马。</p>
  <h3>三个新训练</h3><p>碰杠专项一次只判断碰、明杠、暗杠、补杠或过；连续摸打会让你的每次选择影响下一巡；四人实战和三家电脑打一手完整牌局，牌局中不显示推荐，结束后可以逐手复盘。每个入口各自保存一局未完成牌局，最近十局回放可以揭示全局信息。</p>
  <h3>怎么胡牌？</h3><p>普通胡要四组加一对将。三张同花色连号是顺子，三张一样是刻子，任意一对都能做将。七对也能胡，未声明碰或杠的四张相同牌算两对。红中可以变成任意牌，但始终留在手中，不能打、碰或杠。</p>
  <h3>怎么判对错？</h3><p>先比最快还要摸几张才能胡，再比能让你离胡牌更近的牌（进张）有多少张。能直接听牌优先，同样好的打法都算对。</p><p>例如留二三万，能接一万、四万和红中。每种 4 张，减去手上、刚打出和牌河里的牌，就是未见张数。别人手里也可能有这些牌。</p><p>只看快听快胡，不算特殊胡法、得分或对手打法。</p>`);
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
    ids.map(id=>{const q=Lessons.make(id);return `<div class="entry"><strong>${Lessons.levels[q.level]} · ${q.title}</strong><div class="mini">${q.hand.map(tile).join('')}</div>${riverView(q)}</div>`;}).join(''):
    `<div class="empty">${icon('check')}<h3>目前没有错题</h3><p>答错的手牌会自动收在这里。</p></div>`);
}
function progress(index){
  const total=state.batch.length;
  return `<div class="progress"><div>${state.review?'错题重练':'第'} <strong>${index+1}</strong> / ${total} 题</div>
  <div class="bars">${state.batch.map((_,i)=>`<i class="${i<index?(state.answers[i].correct?'pass':'fail'):i===index?'active':''}"></i>`).join('')}</div>
  <div class="score">${icon('check')} 答对 <strong>${countCorrect()}</strong> 题</div></div>`;
}
function drawHand(){
  return `<div class="hand" aria-label="你的手牌">${lesson.hand.map((t,i)=>`<button class="piece" data-index="${i}" aria-label="${tileName(t)}${t===RED?'，查看配法':''}" ${t===RED?'':'aria-pressed="false"'}>${tile(t)}<span>${tileName(t)}</span></button>`).join('')}</div>`;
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
    // Duplicate copies are equivalent: mark a single representative per discard.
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
  showDialog('新增训练',`<p>三个入口各自保存未完成牌局、待重练和回放。</p>${cards}${btn('history',icon('notes')+'查看最近回放','secondary wide')}`);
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
  const instruction=['选一张牌打出，尽快听牌或胡牌','同样快能胡，哪种打法进张最多？'][lesson.level];
  game.innerHTML=`${levelTabs()}${progress(index)}<section class="question"><h1>这手牌，打哪张？</h1>${lesson.level===2?expertTip():`<p>${instruction}</p>`}</section>${riverView(lesson)}
    ${drawHand()}<div class="shapeActions">${btn('shapes',icon('book')+'看牌形','link')}${btn('shapeIndex','牌形索引','link')}</div><div id="actions"><div class="cue" aria-live="polite"></div>${btn('submit','确认出牌 '+icon('next'),'primary')}</div>
    ${lesson.level===0?'<aside class="tip"></aside>':''}${state.review?btn('resume','返回原练习','link'):''}`;
  updateSelection();if(lesson.level===0)showTip();window.scrollTo(0,0);
}
function updateSelection(){
  document.querySelectorAll('.piece[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.index===selected)));
  const go=$('[data-do="submit"]');go.disabled=selected<0;
  $('.cue').innerHTML=selected===-1?(lesson.hand.includes(RED)?btn('red',`<span class="seal">中</span> 点红中，看看它能怎么配 ${icon('chevron')}`,'link'):'点一张手牌选中，再点一次可以取消'):`已选 <b>${tileName(lesson.hand[selected])}</b> · 再点一次可取消`;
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
function submit(){
  if(selected<0 || !$('#actions'))return;
  const t=lesson.hand[selected], chosen=options.find(o=>o.tile===t), best=chosen.best?chosen:options[0];
  const other=chosen.best ? options.find(o=>!o.best) : chosen;
  const ties=options.filter(o=>o.best && o.tile!==best.tile);
  if(!chosen.best && !state.misses.includes(lesson.id))state.misses.push(lesson.id);
  if(chosen.best)state.misses=state.misses.filter(id=>id!==lesson.id);
  state.answers.push({t,correct:chosen.best});persist();nav();
  if($('.candidate'))toggleHint();
  game.className='answered';
  document.querySelectorAll('.piece').forEach((b,i)=>{b.disabled=true;if(lesson.hand[i]===best.tile && (best!==chosen||i===selected)) b.classList.add('best');});
  $('.score strong').textContent=countCorrect();
  $('.question').innerHTML=`<h1>${chosen.best?'选对了！':'试试打'+tileName(best.tile)}</h1>`;
  $('.tip')?.remove();$('.levels')?.remove();
  const why=best.left<other.left ? `打${tileName(best.tile)}${best.left===1?'现在就能听牌':'离胡更近'}，打${tileName(other.tile)}最快还要摸 ${other.left} 张才能胡。` : `两种打法${best.left===1?'都能听牌':'离胡一样近'}，打${tileName(best.tile)}多留了 ${best.total-other.total} 张${best.left===1?'能胡的牌':'进张'}。`;
  const feedback=lesson.level===2?expertReview(best,other):`<h3>${icon('light')}${lesson.title}</h3><p>${lesson.text}</p><p>${lesson.level&&best.left===other.left?compareDraws(best,other):why}${ties.length?` 打${ties.map(o=>tileName(o.tile)).join('、')}也算对。`:''}</p>`;
  $('#actions').outerHTML=`<section class="feedback" aria-live="polite">${feedback}
  ${shapeFeedback(best,other)}${detail(best,chosen.best?'你的选择':'推荐',lesson.level!==2)}${detail(other,chosen.best?'对比':'你的选择',false)}
  ${ties.length?`<details class="tied"><summary>查看其他同样好的打法</summary>${ties.map(o=>detail(o,'并列',false)).join('')}</details>`:''}</section>
  <div class="after">${btn('retry',icon('repeat')+' 再试一次','secondary')}${btn('next',(state.answers.length===state.batch.length?'本组小结':'下一题')+' '+icon('next'),'primary')}</div>`;
  window.scrollTo(0,0);
}
function summary(){
  game.className='summary';
  game.innerHTML=`${levelTabs()}<div class="eyebrow"><i></i>${state.review?'错题重练':'本组小结'}<i></i></div><h1>答对 ${countCorrect()} / ${state.batch.length} 题</h1><p>${countCorrect()===state.batch.length?'每手都选对了！再来一组，换换牌型。':'看看哪手还能打得更好，趁热再练一遍。'}</p>
    <section class="recap">${state.batch.map((id,i)=>{
      const q=Lessons.make(id),a=state.answers[i],o=q.options;
      return `<details><summary>${icon(a.correct?'check':'repeat')}<b>${q.title}</b><span>你打了${tileName(a.t)}</span>${icon('chevron')}</summary><div class="mini">${q.hand.map(tile).join('')}</div>${riverView(q)}<p>可以打${o.filter(x=>x.best).map(x=>tileName(x.tile)).join('、')}。${q.text}</p></details>`;
    }).join('')}</section><div class="after">${btn('repeat','重练本组','secondary')}${btn(state.review?'resume':'new',state.review?'返回原练习':'再来一组 '+icon('next'),'primary')}</div>${state.misses.length&&!state.review?btn('review','重练错题（'+state.misses.length+'）','link'):''}`;
  window.scrollTo(0,0);
}
function begin(ids){state.batch=ids;state.answers=[];persist();render();}
const actions={
  rules:showRules,misses:showMisses,red:showRed,shapes:showShapes,shapeIndex:showShapeIndex,close:()=>modal.close(),modes:showModes,classic:leaveMode,history:showHistory,reviewMode:mode=>reviewMode(mode),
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
  if(b.dataset.level!==undefined)return setLevel(+b.dataset.level);
  if(b.dataset.mtile!==undefined)return modeSelectTile(+b.dataset.mtile);
  if(b.dataset.maction)return modeAction(b.dataset.maction,b.dataset.actionTile);
  if(b.dataset.do==='enterMode')return startMode(b.dataset.mode);
  if(b.dataset.do==='reviewMode')return reviewMode(b.dataset.mode);
  if(b.dataset.do==='newMode')return askNewMode(b.dataset.mode);
  if(b.dataset.do==='confirmNewMode')return confirmNewMode(b.dataset.mode);
  if(b.dataset.do==='showReplay')return showReplay(+b.dataset.replayIndex);
  if(b.dataset.do==='revealReplay')return showReplay(+b.dataset.replayIndex,b.dataset.reveal==='true');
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
