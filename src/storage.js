// Direct files stay standalone. Only serve.js marks a page as shared.
const shared=document.body.hasAttribute('data-shared')&&['http:','https:'].includes(location.protocol);
const savePanel=$('#savePanel'),saveStatus=$('#saveStatus');
let revision=null,busy=false,pending=false,authenticated=false;
try{localStorage.removeItem('hongzhong-practice-v1');}catch{}
function readLocal(){
  const raw=localStorage.getItem(storageKey);
  return raw===null?null:Progress.restore(JSON.parse(raw));
}
function lockPage(locked){
  busy=locked;
  game.inert=locked;
  $('header').inert=locked;
  modal.inert=locked;
}
function promptSave(title,message,choices){
  savePanel.innerHTML=`<div class="dialogBody"><h2 id="saveTitle">${title}</h2><p>${message}</p></div>`;
  for(const [label,run] of choices){
    const button=document.createElement('button');
    button.className=savePanel.querySelector('button')?'secondary wide':'primary wide';
    button.textContent=label;
    button.onclick=()=>{savePanel.close();run();};
    savePanel.firstChild.append(button);
  }
  if(!savePanel.open)savePanel.showModal();
}
savePanel.addEventListener('cancel',event=>event.preventDefault());
function login(){
  savePanel.innerHTML=`<div class="dialogBody"><h2 id="saveTitle">进入红中练习室</h2><p>这是私人练习存档，请输入访问密码。</p><form id="loginForm"><input id="passwordInput" type="password" autocomplete="current-password" placeholder="访问密码" required><p class="loginError" aria-live="polite"></p><button class="primary wide" type="submit">进入练习室</button></form></div>`;
  savePanel.showModal();
  $('#passwordInput').focus();
  $('#loginForm').addEventListener('submit',async event=>{
    event.preventDefault();
    const button=event.currentTarget.querySelector('button');button.disabled=true;
    try{
      const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:$('#passwordInput').value})});
      if(!response.ok)throw Error('密码不正确');
      authenticated=true;savePanel.close();sync();
    }catch(error){
      const message=$('.loginError');message.textContent=error.message==='密码不正确'?'密码不正确，请重试。':'登录失败，请检查网络。';button.disabled=false;$('#passwordInput').select();
    }
  });
}
async function session(){
  const response=await fetch('/api/session',{cache:'no-store'});
  if(response.ok){authenticated=true;return true;}
  if(response.status===401)return false;
  throw Error('session unavailable');
}
function chooseStart(){
  let old,description;
  try{
    old=readLocal();
    description=old?`本机记录：${Lessons.levels[Lessons.levelOf(old.start)]}，本组已答 ${old.answers.length} 题，错题 ${old.misses.length} 道。`:
      '当前浏览器在这个网址没有旧进度。';
  }catch{description='本机记录无法读取，原记录未改动。';}
  const start=progress=>{state=progress;persist();render();};
  const choices=[];
  if(old)choices.push(['沿用本机进度',()=>start(old)]);
  choices.push(['全新开始',()=>start(Progress.fresh())],['重新检查共享存档',()=>sync()]);
  promptSave('建立共享存档',description+' 想沿用另一台设备的进度？请先在那台设备打开同一网址建立存档，再回来重新检查。',choices);
}
async function requestSave(write){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6000);
  try{
    const response=await fetch('/api/progress',{
      signal:controller.signal,cache:'no-store',
      ...(write?{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,state}),keepalive:true}:{})
    });
    if(response.status===401){const error=Error('login required');error.login=true;throw error;}
    if(!response.ok&&response.status!==409)throw Error('Save unavailable');
    const saved=await response.json();
    if(saved===null&&!write&&revision===null)return null;
    if(!saved?.revision)throw Error('Invalid shared save');
    if(Progress.isPrevious(saved.state))return {saved,reset:true};
    if(!Progress.valid(saved.state))throw Error('Invalid shared save');
    return {saved,conflict:response.status===409};
  }finally{clearTimeout(timer);}
}
async function sync(write=false,background=false){
  if(busy)return;
  lockPage(true);
  if(!background)saveStatus.textContent=write?'正在保存到电脑…':'正在检查共享存档…';
  try{
    const result=await requestSave(write);
    if(!result){
      saveStatus.textContent='尚未建立共享存档';
      if(!background)chooseStart();
      return;
    }
    const {saved,conflict,reset}=result;
    if(reset){
      state=Progress.fresh();revision=saved.revision;pending=true;
      const replaced=await requestSave(true);
      if(replaced.reset||replaced.conflict||!Progress.valid(replaced.saved?.state))throw Error('Shared save changed during reset');
      revision=replaced.saved.revision;pending=false;
      saveStatus.textContent='版本已更新 · 旧进度已重置';render();
      return;
    }
    // A successful write keeps the explanation on screen. Only replace
    // the current view if a different page advanced the shared session.
    if(conflict||(!write&&saved.revision!==revision)){
      // Valid pre-training saves still need the same mode defaults as offline saves.
      state=Progress.restore(saved.state);
      savePanel.close();
      render();
    }
    revision=saved.revision;
    pending=false;
    saveStatus.textContent=conflict?'已载入其他设备的最新进度':'共享存档 · 已保存到电脑';
  }catch(error){
    if(error.login){authenticated=false;login();return;}
    saveStatus.textContent=write?'尚未确认保存':background?'同步暂不可用 · 最近存档仍在电脑':'无法读取共享存档';
    if(!background)promptSave(write?'请先保存进度':'无法读取共享存档',
      (write?'暂时无法确认本次操作已保存，请不要关闭或刷新页面。':'没有新建或覆盖存档。')+
      '请检查电脑上的「手机练习」窗口、网络和存档文件，然后重试。',
      [['重试',()=>sync(write)]]);
  }finally{lockPage(false);}
}
function persist(){
  if(shared){pending=true;return sync(true);}
  try{
    localStorage.setItem(storageKey,JSON.stringify(state));
    saveStatus.textContent='离线练习 · 仅保存在此浏览器';
  }catch{saveStatus.textContent='未能保存到此浏览器，关闭页面会丢失进度';}
}
setInterval(()=>{
  if(shared&&!document.hidden&&!pending&&!savePanel.open)sync(false,true);
},3000);
if(shared){
  const refresh=()=>{
    if(!document.hidden&&!pending&&!savePanel.open)sync();
  };
  window.addEventListener('focus',refresh);
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
  document.addEventListener('visibilitychange',refresh);
  (async()=>{
    try{if(await session())sync();else login();}
    catch{saveStatus.textContent='无法连接服务器';login();}
  })();
}else{
  try{
    state=readLocal()||Progress.fresh();
    persist();render();
  }catch{
    promptSave('无法读取本机存档','原记录未改动。请检查浏览器的存储权限或站点数据。',[
      ['重试',()=>location.reload()],['仅临时练习',()=>{
        state=Progress.fresh();
        saveStatus.textContent='临时练习 · 不保存进度';
        persist=()=>{};
        render();
      }]
    ]);
  }
}
