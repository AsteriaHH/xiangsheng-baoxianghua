'use strict';
// Render the actual assembly, retaining the depth and alpha of each insert.
// All image synthesis happens on the device, including the linen backdrop.
function studioPhoto(canvas,d,opts){
 const N=canvas.width,model=solidParts(d,opts.board),m=opts.angle===2?orbit:opts.angle===1?identity:rotateView(identity,0,-.72,-.32);
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,ground=Infinity;
 function bound(x,y,z){
  const u=x*m[0]+y*m[1]+z*m[2],v=-(x*m[3]+y*m[4]+z*m[5]);
  l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);ground=Math.min(ground,z)
 }
 for(const {p} of model.pieces)for(let k=0;k<p.length;k+=3)bound(p[k],p[k+1],p[k+2]);
 if(opts.board){
  const bb=boardBounds(d);
  for(const x of [bb.l-.57,bb.r+.57])for(const y of [bb.b-.57,bb.t+.57])for(const z of [-.5/PITCH,0])bound(x,y,z)
 }
 const unit=N*.814/Math.max(.1,r-l,b-t),pan=[-(r+l)*unit/2,-(t+b)*unit/2-N*.016];
 renderSpace(canvas,d,{base:opts.board,unit,orbit:m,camera:{center:[0,0,0]},pan,export:true,
  studio:mem=>softbox(mem,m,unit,N/2+pan[0],N/2+pan[1],ground,opts)})
}
function softbox({w,img,z,owner},m,u,dx,dy,floor,opts){
 const data=img.data,n=w*w,grain=opts.cloth!==2;
 const [R,G,B]=[[241,235,225],[91,87,105],[255,255,255]][opts.cloth];
 const az=m[2],bz=m[5],cz=m[8],inv=1/u;
 // Displace contact shadows in proportion to the mesh's elevation above the ground.
 const shadow=document.createElement('canvas');shadow.width=shadow.height=w;
 const sc=shadow.getContext('2d'),mask=sc.createImageData(w,w),a=mask.data;
 let seed=18177;
 const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5};
 const steps=[.08,.21,.43,.76,1.23,2.08].map(q=>Math.max(1,Math.round(u*q)));
 for(let i=0;i<n;i++){
  if(owner[i]<0)continue;
  const j=i*4,x=i%w,y=(i/w)|0;
  const h=Math.max(0,(x-dx)*az-(y-dy)*bz+u*(z[i]*cz-floor));
  const X=Math.round(x+(.5-az)*h+u*.034),Y=Math.round(y+(.43+bz)*h+u*.07);
  if(X>=0&&X<w&&Y>=0&&Y<w){
   const idx=(Y*w+X)*4+3;
   a[idx]=Math.max(a[idx],data[j+3]*(cz>.12?.78:.42))
  }
  let occl=0;
  for(const q of steps){
   if(x<=q||y<=q||x>=w-q||y>=w-q)continue;
   const k=i-q*w-q;
   if(z[k]>z[i]+.84*q*inv)occl+=.069;
   if(owner[i-q]!==owner[i]&&z[i-q]>z[i]+q*inv)occl+=.032;
   if(owner[i-q*w]!==owner[i]&&z[i-q*w]>z[i]+q*inv)occl+=.032
  }
  const edge=owner[i-1]!==owner[i]||owner[i-w]!==owner[i];
  const line=Math.cos((x*.7+y*.71)*Math.min(2.5,2*Math.PI*PITCH*inv/.43));
  const sparkle=(edge?16:0)+line*2.8+noise()*7;
  const soft=1.064-.115*(x+y)/w+Math.min(.055,h*inv*.017)-occl*.74;
  for(let k=0;k<3;k++)data[j+k]=data[j+k]*soft+sparkle
 }
 sc.putImageData(mask,0,0);
 const blurred=document.createElement('canvas');blurred.width=blurred.height=w;
 const bc=blurred.getContext('2d');
 for(const [radius,alpha] of [[.085,.28],[.39,.43],[.82,.19]]){
  bc.filter='blur('+Math.max(1,u*radius)+'px)';bc.globalAlpha=alpha;bc.drawImage(shadow,0,0)
 }
 const shade=bc.getImageData(0,0,w,w).data;
 const step=Math.min(2.72,Math.PI*2*330/w);
 for(let i=0;i<n;i++){
  const j=i*4;
  if(data[j+3]===255)continue;
  const x=i%w,y=(i/w)|0,s=x/w,t=y/w;
  let lum=1,v=0;
  if(grain){
   const U=(x+y*.13)*step,V=(y-x*.13)*step;
   const weave=Math.cos(U)*Math.sin(V*.5)+Math.cos(V)*Math.cos(U*.5);
   const stripe=.45*Math.sin(V*.11)+.45*Math.sin(U*.18);
   v=5*weave+noise()*13+stripe*2.6;
   lum=1.06-.088*(s+t)-.07*((s-.45)**2+(t-.35)**2)
  }
  const alpha=data[j+3]/255,rest=(1-alpha)*(1-shade[j+3]/302);
  data[j]=data[j]*alpha+(R*lum+v)*rest;
  data[j+1]=data[j+1]*alpha+(G*lum+v)*rest;
  data[j+2]=data[j+2]*alpha+(B*lum+v)*rest;
  data[j+3]=255
 }
}
function studioPreview(){
 const opts={board:$('#exportBase')?.checked??(base||!doc.parts.length),angle:tilt&&mode==='view'?2:0,cloth:0};
 dialog('实物效果图','<div class="studioShot"><canvas id="shot" width="1024" height="1024" aria-label="当前作品的 3D 材质渲染"></canvas>'+
 '<div class="shotTools"><div class="panelhead"><b>拍摄角度</b><button class="text" data-act="export">返回导出</button></div>'+
 '<div class="seg" id="shotView"><button>斜拍</button><button>俯拍</button><button '+(tilt&&mode==='view'?'':'disabled')+'>当前 3D</button></div>'+
 '<b>背景材质</b><div class="seg" id="shotFabric"><button>米白织物</button><button>灰紫织物</button><button>纯白</button></div>'+
 '<label><input type="checkbox" id="shotBoard" '+(opts.board?'checked ':'')+(doc.parts.length?'':'disabled')+'>包含底板</label>'+
 '<button class="primary" id="shotSave">'+ico('Download')+'保存高清 PNG</button><small>2400 × 2400 px · 3D 模拟效果，实际颜色、光泽和拱度以打印样品为准。</small></div></div>',true);
 const c=$('#shot'),save=$('#shotSave'),label=save.innerHTML;
 let request;
 function show(){
  for(const [id,k] of [['shotView','angle'],['shotFabric','cloth']])all('#'+id+' button').forEach((button,i)=>{
   button.classList.toggle('on',opts[k]===i);button.setAttribute('aria-pressed',opts[k]===i);
   button.onclick=()=>{opts[k]=i;show()}
  });
  cancelAnimationFrame(request);request=requestAnimationFrame(()=>{if(c.isConnected)studioPhoto(c,doc,opts)})
 }
 $('#shotBoard').onchange=e=>{opts.board=e.target.checked;show()};
 save.onclick=()=>{
  const snapshot={...opts};save.disabled=true;save.textContent='正在渲染…';
  setTimeout(()=>{
   if(!save.isConnected||!modal.open)return;
   try{
    const out=document.createElement('canvas');out.width=out.height=2400;
    studioPhoto(out,doc,snapshot);
    out.toBlob(blob=>{
     save.disabled=false;save.innerHTML=label;
     if(!blob){save.textContent='保存失败，请重试';return}
     const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='相生-实物效果图.png';link.click();
     setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    },'image/png')
   }catch{save.disabled=false;save.textContent='保存失败，请重试'}
  },35)
 };
 show()
}
