// Serve the portable game and one authenticated shared save. Bind locally
// behind Caddy on a VPS, or to a private LAN address for home use.
const progressRequest=require('./save.js');
const {auth}=require('./auth.js');
const http=require('node:http');
const fs=require('node:fs');
const os=require('node:os');
function createServer(file=`${__dirname}/data/progress.json`){
  const guard=auth();
  return http.createServer((req,res)=>{
    const route=req.url.split('?')[0];
    if(route.startsWith('/api/'))return progressRequest(req,res,file,guard);
    if(!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(route)){res.writeHead(404);res.end();return;}
    const page=fs.readFileSync(`${__dirname}/index.html`,'utf8').replace('<body>','<body data-shared>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','Content-Length':Buffer.byteLength(page)});
    res.end(req.method==='HEAD'?undefined:page);
  });
}
module.exports=createServer;
if(require.main===module)start();
function start(){
const configuredHost=process.env.HOST;
const hosts=Object.entries(os.networkInterfaces()).flatMap(([label,list])=>
  /vmware|virtual|hyper-v|wsl|docker/i.test(label)?[]:list.filter(n=>!n.internal&&n.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)).map(n=>n.address));
const host=configuredHost||hosts.find(x=>x===process.argv[2])||hosts[0];
if(!host){console.error('没有找到局域网地址。请设置 HOST 或连接家里的网络后重试。');process.exit(1);}
const server=createServer(process.env.PROGRESS_FILE||`${__dirname}/data/progress.json`);
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?`端口已在使用。若游戏已经启动，请打开 http://${host}:${port}/` : err.message);process.exitCode=1;});
const port=Number(process.env.PORT||8108);
server.listen(port,host,async()=>{
  const url=`http://${host}:${port}/`;
  console.log(`手机与电脑连同一个局域网，打开 ${url}\n进度自动保存到电脑。局域网内能访问此地址的人都能改动存档，请只在可信网络使用。\n按 Ctrl+C 停止服务。`);
  try{
    const qr=require('qrcode');
    await qr.toFile(`${__dirname}/mobile.png`,url,{margin:4,width:360});
    console.log('扫码入口已保存到 mobile.png');
    console.log(await qr.toString(url,{type:'terminal',small:true}));
  }catch{console.log('请在手机浏览器输入上面的网址。');}
});
}
