// A layered ink landscape at the edges of the table, drawn once per viewport size.
function paintLandscape() {
  const canvas=document.getElementById('landscape');
  const w=canvas.clientWidth,h=canvas.clientHeight, d=Math.min(devicePixelRatio||1,2);
  canvas.width=w*d; canvas.height=h*d;
  const ctx=canvas.getContext('2d'); ctx.scale(d,d);
  let seed=568;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  function path(points,color,stroke=false,line=1) {
    ctx.beginPath(); points.forEach(([x,y],i)=>i ? ctx.lineTo(x,y):ctx.moveTo(x,y));
    if(stroke) {ctx.strokeStyle=color;ctx.lineWidth=line;ctx.stroke();}
    else {ctx.fillStyle=color;ctx.fill();}
  }
  const mobile=w<700;
  const base=Math.min(h*.75,mobile?480:660), unit=Math.min(w/1300,base/600);
  // Distant sun, hazy gold.
  const x=w*.831, y=base*.35, r=Math.max(24,unit*47);
  const glow=ctx.createRadialGradient(x,y,0,x,y,3*r);
  glow.addColorStop(0,'#fdd99524');glow.addColorStop(1,'#ffcf9000');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
  const sun=ctx.createLinearGradient(0,y-r,0,y+r);
  sun.addColorStop(0,'#ffe0a45e');sun.addColorStop(1,'#ffdb9611');ctx.fillStyle=sun;ctx.fill();
  for(let i=0;i<8;i++){
    const px=(.095+random()*.14)*w,py=(.23+random()*.13)*base,s=unit*(4+random()*7);
    path([[px-s,py-3*unit],[px,py],[px+s*.67,py-s*.61],[px,py+2*unit]],'#eed4a780');
  }
  function pine(x,y,s,color){
    path([[x-s*.03,y],[x,y-s],[x+s*.03,y]],color);
    for(let j=0;j<7;j++){
      const a=y-s*(.99-j*.112), b=s*(.08+j*.03);
      path([[x,a],[x-b,a+s*.2],[x,a+s*.15],[x+b*.77,a+s*.19]],color);
    }
  }
  function pagoda(x,y,s,col){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    for(let j=0;j<4;j++){
      const a=-20-j*17,b=27-j*3;
      ctx.fillStyle=col;ctx.fillRect(-b*.5,a,b,22);
      path([[-b*1.26,a-7],[-b*.93,a-5],[-b*.5,a-10],[0,a-20],[b*.52,a-10],[b*.96,a-5],[b*1.26,a-7],[b*.89,a],[0,a+3],[-b*.89,a]],col);
      for(let k=-1;k<2;k++){ctx.fillStyle='#e8d29844';ctx.fillRect(k*b*.31-1.8,a+4,3.6,5);}
    }
    path([[-2,-88],[0,-108],[2,-88]],col);ctx.restore();
  }
  const layers=[
    [[0,.35],[.08,.45],[.14,.37],[.17,.44],[.23,.39],[.34,.58],[.5,.75],[.7,.55],[.78,.4],[.81,.47],[.9,.32],[.95,.4],[1,.25]],
    [[0,.5],[.07,.39],[.16,.58],[.21,.52],[.29,.66],[.5,.78],[.73,.64],[.84,.45],[.88,.5],[.94,.38],[1,.43]],
    [[0,.39],[.08,.49],[.12,.6],[.2,.62],[.3,.76],[.5,.85],[.72,.7],[.85,.58],[.918,.51],[.94,.52],[1,.4]],
    [[0,.54],[.07,.61],[.16,.74],[.4,.84],[.61,.88],[.86,.77],[.94,.63],[1,.58]]
  ];
  layers.forEach((points,index)=>{
    const color=['#96c5ae2b','#59978c6b','#103f3df0','#062d2f'][index];
    const ridge=[];
    function split(x,y,X,Y,noise) {
      if (X-x<2) {ridge.push([x,y]);return;}
      const mx=(x+X)/2,my=(y+Y)/2+(random()-.5)*noise;
      split(x,y,mx,my,noise*.59);split(mx,my,X,Y,noise*.59);
    }
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1],[A,B]=points[j];
      split(w*a,base*b,w*A,base*B,Math.min(w*(A-a)*.44,base*.085));
    }
    ridge.push([w,points.at(-1)[1]*base]);
    const g=ctx.createLinearGradient(0,base*.46,0,base*.86);
    g.addColorStop(0,color);g.addColorStop(1,'#0d393900');
    path([...ridge,[w,h],[0,h]],g);
    if(index>=2)for(const [x,y] of ridge) if((x<w*.2 || x>w*.8)&&random()<.39)pine(x,y+2,(5+random()*23)*unit,color);
    if(index===2)pagoda(.918*w,base*.516,unit*.84,'#103f3d');
    if(index===0||index===3)path(ridge,'#edce8a32',true,.8);
  });
}
let previousWidth=0;
function repaint(){if(previousWidth!==innerWidth){previousWidth=innerWidth;paintLandscape();}}
window.addEventListener('resize',repaint);repaint();
