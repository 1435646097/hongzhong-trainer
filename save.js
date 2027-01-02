// Single-process LAN service. Read/check/replace is synchronous so two pages
// submitting the same revision cannot both win, even on the first save.
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const Progress=require('./src/progress.js');
const {response}=require('./auth.js');

function readSave(file){
  let text;
  try{ text=fs.readFileSync(file,'utf8'); }
  catch(e){ if(e.code==='ENOENT')return null; throw e; }
  const saved=JSON.parse(text);
  if(typeof saved.revision!=='string'||!saved.revision||!Progress.valid(saved.state)&&!Progress.isPrevious(saved.state))throw Error('Invalid save');
  return saved;
}
function replaceSave(file,saved){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  // Keep the last complete file in place until the new one is fully written.
  const temp=file+'.tmp';
  fs.writeFileSync(temp,JSON.stringify(saved),{flush:true});
  fs.renameSync(temp,file);
}
async function progressRequest(req,res,file,guard){
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/api/session')return guard.session(req)?response(res,200,{authenticated:true}):response(res,401,{authenticated:false});
  if(route==='/api/login'){
    if(req.method!=='POST')return response(res,405,{error:'method not allowed'});
    try{
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>8*1024)return response(res,413,{error:'request too large'});chunks.push(chunk);}
      return guard.login(req,res,JSON.parse(Buffer.concat(chunks).toString('utf8')));
    }catch{return response(res,400,{error:'invalid request'});}
  }
  if(!guard.session(req))return response(res,401,{error:'login required'});
  function send(status,data=null){
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(data));
  }
  if(!['GET','PUT'].includes(req.method))return send(405);
  const scheme=req.headers['x-forwarded-proto']||(req.socket.encrypted?'https':'http');
  if(req.headers.origin&&req.headers.origin!==`${scheme}://${req.headers.host}`)return send(403);
  let update;
  if(req.method==='PUT'){
    if(req.headers['content-type']!=='application/json')return send(415);
    try{
      const chunks=[];let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>256*1024)return send(413);
        chunks.push(chunk);
      }
      update=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(!Progress.valid(update.state))return send(400);
    }catch{return send(400);}
  }
  try{
    const saved=readSave(file);
    if(!update)return send(200,saved);
    if(update.revision!==(saved?.revision??null))return send(409,saved);
    const next={revision:randomUUID(),state:update.state};
    replaceSave(file,next);
    return send(200,next);
  }catch(e){
    console.error('无法读写共享存档，请检查文件：',file,e.message);
    return send(503);
  }
}
module.exports=progressRequest;
