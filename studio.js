'use strict';
// Render the actual assembly, retaining the depth and alpha of each insert.
// All image synthesis happens on the device, including the perforated substrate.
// Mounting is a preview choice. Switching substrate does not edit the user's
// plate, change any holes, or change the print material in a saved job.
let mountedChoice;
function mountType(d){
 const key=d.design;
 if(!mountedChoice||mountedChoice.doc!==d||mountedChoice.key!==key)
  mountedChoice={doc:d,key,value:key&&!key.tpu?1:0};
 return mountedChoice.value
}
function mountedArt(d,cloth){
 return !d.design||!!d.design.tpu===!cloth?d:{...d,design:{...d.design,tpu:!cloth}}
}
// The two production routes share the exact same occupied and open holes.
function mountNote(d,laser,repeat=false){
 if(laser)return '按孔位切割 · 请核对布幅与设备幅面';
 const over=d.size>37||nRows(d)>37;
 if(over)return '超出单盘 240 × 240 mm，需缩小或分块';
 return (repeat?'整裙需拼片':'单色 TPU')+' · 单盘可用 240 × 240 mm'
}
function laserSVG(d){
 const {l,r,b,t,w,h}=boardBounds(d),contour=portShape(d.design||{});
 const mmX=panelMM(w).toFixed(5),mmY=panelMM(h).toFixed(5);
 const paths=[];
 for(let y=t;y>=b;y--)for(let x=l;x<=r;x++){
  if(!fitsPanel(d,[x,y]))continue;
  const points=contour.map(([dx,dy])=>((x-l+.57+dx)*PITCH).toFixed(4)+' '+((t-y+.57+dy)*PITCH).toFixed(4));
  paths.push('<path d="M'+points.join('L')+'Z"/>')
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+mmX+'mm" height="'+mmY+'mm" viewBox="0 0 '+mmX+' '+mmY+'"><title>相生 · 1:1 面料孔位</title><g id="holes" fill="none" stroke="black" stroke-width="0.05">\n'+paths.join('\n')+'\n</g></svg>'
}
function saveHoles(){
 if(!availableCount(doc)){msg('没有可导出的孔');return}
 const link=document.createElement('a');
 link.download='相生-面料开孔-'+measure(doc).replaceAll(' ','')+'.svg';
 link.href=URL.createObjectURL(new Blob([laserSVG(doc)],{type:'image/svg+xml;charset=utf-8'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function mountControl(){
 const row=$('#exportMount'),note=$('#mountNote'),save=$('#laserSave');
 function refresh(){
  const laser=mountType(doc);
  row.hidden=!$('#exportBase').checked;
  all('#mountOptions button').forEach((a,i)=>{
   a.classList.toggle('on',i===laser);a.setAttribute('aria-pressed',i===laser)
  });
  note.textContent=laser?'仅导出孔线，不含裁片外轮廓和切缝补偿。请先试切。':mountNote(doc,0);
  note.classList.toggle('over',!laser&&(doc.size>37||nRows(doc)>37));
  save.hidden=!laser;save.disabled=!availableCount(doc);
  $('#printCheck').hidden=!!laser;
  return mountedArt(doc,laser)
 }
 save.onclick=saveHoles;
 return refresh
}

function threads(mem,m,u,dx,dy){
 const {w,owner,img,z}=mem,p=img.data;
 const freq=Math.min(2.67,2*Math.PI*PITCH/(.55*u));
 for(let i=0;i<owner.length;i++){
  if(owner[i]!==0)continue;
  const x=i%w-dx,y=dy-Math.floor(i/w),h=z[i]*u;
  const U=(x*m[0]+y*m[3]+h*m[6])*freq,V=(x*m[1]+y*m[4]+h*m[7])*freq;
  const grain=(Math.imul(i^i>>>6,1597334677)>>>0)/4294967296;
  const tone=10*(Math.cos(U)*Math.sin(V*.5)+Math.cos(V)*Math.cos(U*.5))+17*(grain-.5)+3*Math.sin(.17*U)+2*Math.sin(.09*V);
  for(let k=0;k<3;k++)p[i*4+k]=p[4*i+k]*.977+tone
 }
}
function studioPhoto(canvas,d,opts){
 d=mountedArt(d,opts.cloth);
 const N=canvas.width,model=solidParts(d,true),m=opts.angle===2?orbit:opts.angle===1?identity:rotateView(identity,0,-.72,-.32);
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,ground=Infinity;
 function bound(x,y,z){
  const u=x*m[0]+y*m[1]+z*m[2],v=-(x*m[3]+y*m[4]+z*m[5]);
  l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);ground=Math.min(ground,z)
 }
 for(const {p} of model.pieces)for(let k=0;k<p.length;k+=3)bound(p[k],p[k+1],p[k+2]);
 if(!opts.detail||!model.pieces.length){
  const bb=boardBounds(d);
  for(const x of [bb.l-.57,bb.r+.57])for(const y of [bb.b-.57,bb.t+.57])for(const z of [-.5/PITCH,0])bound(x,y,z)
 }
 const unit=N*.814/Math.max(.1,r-l,b-t),pan=[-(r+l)*unit/2,-(t+b)*unit/2-N*.016];
 renderSpace(canvas,d,{base:true,unit,orbit:m,camera:{center:[0,0,0]},pan,export:true,
  studio:mem=>softbox(mem,m,unit,N/2+pan[0],N/2+pan[1],ground,opts)})
}
function softbox({w,img,z,owner},m,u,dx,dy,floor,opts){
 const data=img.data,n=w*w;
 const [R,G,B]=[250,249,251];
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
  if(owner[i]!==0&&X>=0&&X<w&&Y>=0&&Y<w){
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
  const sparkle=(edge?16:0)+line*(owner[i]===0&&opts.cloth?0:2.8)+noise()*7;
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
 if(opts.cloth)threads({w,owner,img,z},m,u,dx,dy);
 // Shadows fall on the support itself. Keep the perforations open.
 const drop=Math.max(2,Math.round(w*.003));
 for(let i=0;i<n;i++){
  const j=i*4;
  if(owner[i]===0){
   const shadowGain=1-.76*shade[j+3]/255;
   for(let k=0;k<3;k++)data[j+k]*=shadowGain
  }
  if(data[j+3]===255)continue;
  const x=i%w,y=(i/w)|0,s=x/w,t=y/w;
  const v=0,lum=1.01-.032*(s+t)-.025*((s-.5)**2+(t-.5)**2);
  let under=0;
  if(x>drop*2&&y>drop*2)for(let j=1;j<=3;j++){
   const q=Math.round(drop*j*.6);
   if(owner[i-q*w-Math.floor(q*.55)]===0)under+=.044
  }
  const alpha=data[j+3]/255,rest=(1-alpha)*(1-under);
  data[j]=data[j]*alpha+(R*lum+v)*rest;
  data[j+1]=data[j+1]*alpha+(G*lum+v)*rest;
  data[j+2]=data[j+2]*alpha+(B*lum+v)*rest;
  data[j+3]=255
 }
}
function studioPreview(){
 const opts={detail:0,angle:tilt&&mode==='view'?2:0,cloth:mountType(doc)};
 dialog('实物效果图','<div class="studioShot"><canvas id="shot" width="1024" height="1024" aria-label="当前作品的 3D 材质渲染"></canvas>'+
 '<div class="shotTools"><div class="panelhead"><b>拍摄角度</b><button class="text" data-act="export">返回导出</button></div>'+
 '<div class="seg" id="shotView"><button>斜拍</button><button>俯拍</button><button '+(tilt&&mode==='view'?'':'disabled')+'>当前 3D</button></div>'+
 '<b>底板制作方式</b><div class="seg" id="shotFabric"><button>3D 打印 TPU</button><button>面料激光开孔</button></div>'+
 '<small id="shotMeasure"></small><div class="seg" id="shotCrop"><button>整体</button><button '+(doc.parts.length?'':'disabled')+'>花形近景</button></div>'+
 '<button class="primary" id="shotSave">'+ico('Download')+'保存高清 PNG</button><small>2400 × 2400 px · 3D 模拟效果，实际颜色、光泽和拱度以打印样品为准。</small></div></div>',true);
 const c=$('#shot'),save=$('#shotSave'),label=save.innerHTML;
 let request;
 function show(){
  for(const [id,k] of [['shotView','angle'],['shotFabric','cloth'],['shotCrop','detail']])all('#'+id+' button').forEach((button,i)=>{
   button.classList.toggle('on',opts[k]===i);button.setAttribute('aria-pressed',opts[k]===i);
   button.onclick=()=>{opts[k]=i;show()}
  });
  mountedChoice.value=opts.cloth;
  $('#shotMeasure').textContent=measure(doc)+(opts.cloth?'':' · 厚 '+layerSummary(mountedArt(doc,0)))+'\n'+mountNote(doc,opts.cloth);
  cancelAnimationFrame(request);request=requestAnimationFrame(()=>{if(c.isConnected)studioPhoto(c,doc,opts)})
 }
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
     const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='相生-'+(snapshot.cloth?'激光开孔面料':'TPU底板')+'-实物效果图.png';link.click();
     setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    },'image/png')
   }catch{save.disabled=false;save.textContent='保存失败，请重试'}
  },35)
 };
 show()
}
