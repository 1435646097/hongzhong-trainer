const {randomUUID,timingSafeEqual}=require('node:crypto');
const sessions=new Map();
const cookieName='practice_session';
const sessionAge=30*24*60*60;
function parseCookies(header=''){
  return Object.fromEntries(header.split(';').map(part=>part.trim().split('='))
    .filter(([key,value])=>key&&value).map(([key,...value])=>[key,value.join('=')]));
}
function sameSecret(actual,expected){
  const a=Buffer.from(actual||''),b=Buffer.from(expected||'');
  return a.length===b.length&&timingSafeEqual(a,b);
}
function secureRequest(req){return req.headers['x-forwarded-proto']==='https'||req.socket.encrypted;}
function auth(){
  const password=process.env.PRACTICE_PASSWORD;
  if(!password)throw Error('PRACTICE_PASSWORD is not configured');
  const failures=new Map();
  function session(req){
    const token=parseCookies(req.headers.cookie)[cookieName];
    const expires=sessions.get(token);
    if(!expires||expires<Date.now()){sessions.delete(token);return false;}
    sessions.set(token,Date.now()+sessionAge*1000);
    return true;
  }
  function login(req,res,body){
    const ip=req.socket.remoteAddress||'unknown',now=Date.now();
    const previous=failures.get(ip)||{count:0,until:0};
    if(previous.until>now)return response(res,429,{error:'too many attempts'});
    if(!body||typeof body.password!=='string'||!sameSecret(body.password,password)){
      previous.count++;
      if(previous.count>=5){previous.count=0;previous.until=now+60_000;}
      failures.set(ip,previous);
      return response(res,401,{error:'invalid password'});
    }
    failures.delete(ip);
    const token=randomUUID();sessions.set(token,now+sessionAge*1000);
    const flags=`HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionAge}${secureRequest(req)?'; Secure':''}`;
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store','Set-Cookie':`${cookieName}=${token}; ${flags}`});
    res.end(JSON.stringify({authenticated:true}));
  }
  return {session,login};
}
function response(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
module.exports={auth,response};
