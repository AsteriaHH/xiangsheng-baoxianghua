'use strict';
// Coordinates are in the front-view photograph. The crown and ground line
// are at y=26 and y=1496. This is a scale reference, not a drape simulation.
const wearRatio=(1496-26)/1780;
let wearLast=null;
function wearPreview(){
 const withBoard=!!(base||doc.fabric||!doc.parts.length||mode==='grid');
 let cfg=wearLast?.source===doc?wearLast:{source:doc,board:withBoard,x:506,y:393,rotation:0,repeat:false,clip:false,view:0};
 const currentView=tilt&&mode==='view'?orbit:identity;
 if(!cfg.camera||cfg.origin!==currentView.join()){
  cfg.camera=currentView.slice();cfg.origin=currentView.join()
 }
 wearLast=cfg;
 dialog('面料上身预览',
  '<section id="wear"><div class="wearPhoto"><canvas id="wearCanvas" width="1024" height="1536" aria-label="拖动面料，或点击指定位置。方向键可微调" tabindex="0"></canvas>'+
  '<span id="wearLoading" role="status">载入女模…</span><div id="wearRule" aria-hidden="true">10 cm</div></div>'+
  '<div class="wearTools"><div class="wearHead"><strong>女模 · 178/84A</strong><button class="text" id="wearReset">'+ico('RotateCcw')+'复位</button></div>'+
  '<div class="wearMeta">身高 178 cm · 胸围参考 84 cm</div>'+
  '<div class="seg" id="wearViews"><button>全身</button><button>衣身</button><button>局部</button></div>'+
  '<div class="wearSub"><b>面料</b><output id="wearSize"></output></div>'+
  '<div class="seg" id="wearMode"><button>单块摆放</button><button>整裙平铺</button></div>'+
  '<div class="wearChecks"><label><input type="checkbox" id="wearBase" '+(cfg.board||!doc.parts.length?'checked ':'')+(!doc.parts.length?'disabled':'')+'>包含底板</label><label><input type="checkbox" id="wearClip">沿裙身裁切</label></div>'+
  '<div class="wearMotion"><div class="seg"><button id="wearMove">'+ico('Move')+'拖动摆放</button><button id="wearOrbit">'+ico('Orbit')+'3D 旋转</button></div><button id="wearFront" class="text">回正</button></div>'+
  '<div id="wearSpots"><button>肩头</button><button>胸前</button><button>腰侧</button><button>裙摆</button></div>'+
  '<div class="wearAngle"><label for="wearAngle">旋转</label><input id="wearAngle" type="range" min="-180" max="180" step="1"><output id="wearDeg"></output></div>'+
  '<div class="wearOutputs"><button class="outlined" id="wearCut" disabled>裁片建议</button><button class="primary" id="wearSave" disabled>'+ico('Download')+'保存上身图</button></div>'+
  '<small>AI 女模正面比例示意，未模拟面料垂坠。</small></div>'+cutTools()+'</section>',true);
 const c=$('#wearCanvas'),ctx=c.getContext('2d'),pic=new Image(),tile=document.createElement('canvas');
 const clip=$('#wearClip'),board=$('#wearBase'),angle=$('#wearAngle'),save=$('#wearSave');
 const dress=new Path2D('M393 269 Q432 262 452 249 C469 278 546 281 562 250 Q584 264 622 272 Q611 301 617 354 C618 394 600 453 596 482 C586 541 610 553 632 634 C655 729 660 908 686 1069 C641 1096 407 1094 322 1070 C346 944 348 755 376 642 C391 582 420 544 416 497 C415 462 394 412 395 365 Q404 297 393 269Z');
 const spots=[[430,305],[506,393],[550,506],[511,946]];
 let viewport,sw,sh,ready=false,drag=null,pattern,raf,spinning=false,pendingMesh=false,metrics,assess,plan,original,shift;
 function material(){
  const box=boardBounds(doc);
  let l=box.l-.57,r=box.r+.57,t=-box.t-.57,b=-box.b+.57;
  if(!board.checked){
   const proj=projection(false),points=[];
   for(const o of geometry(doc.parts).values())points.push(...piecePath(o,proj).points);
   [l,t,r,b]=bounds(points)
  }
  const width=(r-l)*PITCH,height=(b-t)*PITCH;
  $('#wearSize').textContent=width.toFixed(1)+' × '+height.toFixed(1)+' mm';
  const model=solidParts(doc,board.checked);
  metrics={w:r-l,h:b-t,depth:model.depth,center:[(l+r)/2,-(t+b)/2,model.center[2]]};
  mesh(false)
 }
 // Project the same bent meshes as the main editor. One board pitch always
 // occupies the same physical distance, including at oblique viewing angles.
 function mesh(fast){
  const {w,h,depth,center}=metrics,m=cfg.camera;
  const extent=i=>Math.max(.01,Math.abs(m[i])*w+Math.abs(m[i+1])*h+Math.abs(m[i+2])*depth);
  const across=extent(0),down=extent(3);
  sw=across*PITCH*wearRatio;sh=down*PITCH*wearRatio;
  const unit=Math.min(PITCH*(fast?1.8:5),(fast?460:1440)/Math.max(across,down));
  tile.width=Math.max(1,Math.ceil(across*unit));tile.height=Math.max(1,Math.ceil(down*unit));
  renderSpace(tile,doc,{base:board.checked,camera:{center},orbit:m,unit,fast,export:true});
  pendingMesh=false;
  pattern=ctx.createPattern(tile,'repeat')
 }
 function frame(){
  const width=[1024,620,390][cfg.view],height=width*1.5;
  const x=cfg.view===2?cfg.x:506,y=cfg.view===2?cfg.y:cfg.view===1?clamp(cfg.y,665,900):665;
  viewport={x:clamp(x-width/2,0,1024-width),y:clamp(y-height/2,0,1536-height),width,height};
  $('#wearRule').style.width=100*wearRatio/width*100+'%'
 }
 function paint(){
  if(!ready||!c.isConnected)return;
  if(pendingMesh)mesh(!!drag?.spin);
  const v=viewport,z=c.width/v.width;
  ctx.setTransform(z,0,0,z,-v.x*z,-v.y*z);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(pic,0,0,1024,1536);
  ctx.save();
  if(cfg.repeat||cfg.clip)ctx.clip(dress);
  ctx.translate(cfg.x,cfg.y);ctx.rotate(cfg.rotation*Math.PI/180);
  ctx.translate(-sw/2,-sh/2);ctx.scale(sw/tile.width,sh/tile.height);
  // Composite a single time to preserve transparent colour and cut-outs.
  const lay=()=>{
   if(cfg.repeat){
    const rx=(1900+sw+sh)*tile.width/sw,ry=(1900+sw+sh)*tile.height/sh;
    ctx.fillStyle=pattern;ctx.fillRect(-rx,-ry,rx*2,ry*2)
   }else ctx.drawImage(tile,0,0)
  };
  if(cfg.repeat||cfg.clip)ctx.globalCompositeOperation='multiply';
  if(!cfg.repeat){
   ctx.shadowColor='#36234555';ctx.shadowOffsetX=.65*z;ctx.shadowOffsetY=1.8*z;ctx.shadowBlur=2.5*z
  }
  lay();
  ctx.restore();
  if(original)plan=assess(ctx,cfg,Number($('#cutAllowance').value))
 }
 function redrawWear(){
  cancelAnimationFrame(raf);raf=requestAnimationFrame(paint)
 }
 function sync(){
  for(const [name,idx] of [['wearViews',cfg.view],['wearMode',+cfg.repeat]]){
   all('#'+name+' button').forEach((b,i)=>{b.classList.toggle('on',idx===i);b.setAttribute('aria-pressed',idx===i)})
  }
  clip.disabled=cfg.repeat;clip.checked=cfg.repeat||cfg.clip;
  angle.value=cfg.rotation;$('#wearDeg').textContent=cfg.rotation+'°';
  redrawWear()
 }
 function at(e){
  const r=c.getBoundingClientRect();
  return [viewport.x+(e.clientX-r.left)/r.width*viewport.width,viewport.y+(e.clientY-r.top)/r.height*viewport.height]
 }
 function place(x,y){
  if(cfg.repeat){
   // Keep moving the repeat even after the first tile leaves the viewport.
   const a=cfg.rotation*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
   const dx=x-506,dy=y-648;
   const col=Math.round((dx*cs+dy*sn)/sw),row=Math.round((dy*cs-dx*sn)/sh);
   cfg.x=x-col*sw*cs+row*sh*sn;cfg.y=y-col*sw*sn-row*sh*cs
  }else{
   cfg.x=clamp(x,viewport.x,viewport.x+viewport.width);
   cfg.y=clamp(y,viewport.y,viewport.y+viewport.height)
  }
  redrawWear()
 }
 c.onpointerdown=e=>{
  if(e.button!==0||drag||!ready)return;
  c.setPointerCapture(e.pointerId);
  if(spinning){
   drag={id:e.pointerId,spin:true,x:e.clientX,y:e.clientY,origin:cfg.camera};
   c.classList.add('held');return
  }
  const [x,y]=at(e),a=-cfg.rotation*Math.PI/180,dx=x-cfg.x,dy=y-cfg.y;
  const inside=cfg.repeat||Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=sw/2&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=sh/2;
  drag={id:e.pointerId,x,y,dx:inside?dx:0,dy:inside?dy:0,moved:false};
  c.classList.add('held')
 };
 function rotateFabric(e){
  const rate=Math.PI/c.clientWidth;
  cfg.camera=rotateView(drag.origin,(e.clientX-drag.x)*rate,(e.clientY-drag.y)*rate);
  pendingMesh=true;redrawWear()
 }
 c.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  if(drag.spin){rotateFabric(e);return}
  const [x,y]=at(e);
  if(!drag.moved&&Math.hypot(x-drag.x,y-drag.y)<2)return;
  drag.moved=true;place(x-drag.dx,y-drag.dy)
 };
 c.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  if(drag.spin){rotateFabric(e);drag=null;c.classList.remove('held');return}
  const [x,y]=at(e);
  if(!drag.moved){cfg.x=x;cfg.y=y;redrawWear()}else place(x-drag.dx,y-drag.dy);
  drag=null;c.classList.remove('held')
 };
 c.onlostpointercapture=c.onpointercancel=e=>{if(drag?.id===e.pointerId){if(drag.spin){pendingMesh=true;redrawWear()}drag=null;c.classList.remove('held')}};
 c.onkeydown=e=>{
  const offset={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!offset)return;
  e.preventDefault();const step=wearRatio*(e.shiftKey?10:1);
  place(cfg.x+offset[0]*step,cfg.y+offset[1]*step)
 };
 function gesture(on){
  spinning=on;
  for(const [selector,active] of [['#wearMove',!on],['#wearOrbit',on]]){
   $(selector).classList.toggle('on',active);$(selector).setAttribute('aria-pressed',active)
  }
  c.setAttribute('aria-label',on?'拖动旋转面料的三维视角':'点按或拖动摆放面料，方向键微调')
 }
 $('#wearMove').onclick=()=>gesture(false);
 $('#wearOrbit').onclick=()=>gesture(true);
 $('#wearFront').onclick=()=>{cfg.camera=identity.slice();cfg.rotation=0;pendingMesh=true;gesture(false);sync()};
 gesture(false);
 all('#wearSpots button').forEach((b,i)=>b.onclick=()=>{[cfg.x,cfg.y]=spots[i];frame();redrawWear()});
 all('#wearViews button').forEach((b,i)=>b.onclick=()=>{cfg.view=i;frame();sync()});
 all('#wearMode button').forEach((b,i)=>b.onclick=()=>{cfg.repeat=!!i;sync()});
 angle.oninput=()=>{cfg.rotation=Number(angle.value);$('#wearDeg').textContent=cfg.rotation+'°';redrawWear()};
 board.onchange=()=>{cfg.board=board.checked;material();redrawWear()};clip.onchange=()=>{cfg.clip=clip.checked;redrawWear()};
 $('#wearReset').onclick=()=>{
  Object.assign(cfg,{x:506,y:393,rotation:0,view:0,repeat:false,clip:false});
  cfg.camera=identity.slice();gesture(false);
  cfg.board=board.checked=withBoard;material();frame();sync()
 };
 const cuts=$('#wearCut'),allowance=$('#cutAllowance');
 function showCutView(index){
  cfg.view=index;
  all('#cutViews button').forEach((button,i)=>button.classList.toggle('on',i===index));
  frame();redrawWear()
 }
 all('#cutViews button').forEach((button,i)=>button.onclick=()=>showCutView(i));
 cuts.onclick=()=>{
  original={cfg,spinning,board:board.checked};
  assess??=panelAdvisor(doc,dress);
  const before=metrics.center;
  cfg={...cfg,repeat:false,clip:false,camera:identity.slice()};
  board.checked=true;gesture(false);material();
  const radians=cfg.rotation*Math.PI/180,cs=Math.cos(radians),sn=Math.sin(radians);
  const dx=metrics.center[0]-before[0],dy=before[1]-metrics.center[1];
  shift=[(dx*cs-dy*sn)*PITCH*wearRatio,(dy*cs+dx*sn)*PITCH*wearRatio];
  cfg.x+=shift[0];cfg.y+=shift[1];
  $('#wear').classList.add('cutView');showCutView(cfg.view===0?1:cfg.view);paint()
 };
 allowance.oninput=()=>{$('#cutMM').textContent=allowance.value+' mm';redrawWear()};
 $('#cutBack').onclick=()=>{
  const {x,y}=cfg;
  cfg=original.cfg;cfg.x=x-shift[0];cfg.y=y-shift[1];
  board.checked=original.board;gesture(original.spinning);original=null;
  $('#wear').classList.remove('cutView');material();frame();sync()
 };
 $('#cutResize').onclick=()=>boardSizes();
 $('#cutMove').onclick=()=>{modal.close();go('grid');msg('点击已占孔，移开靠边的插片')};
 $('#cutApply').onclick=()=>{paint();if(plan&&!$('#cutApply').disabled)plateMenu(plan)};
 save.onclick=()=>{
  paint();const a=document.createElement('a');a.download='相生-面料上身-178-84A.png';
  a.href=c.toDataURL('image/png');a.click()
 };
 pic.onload=()=>{
  if(!c.isConnected)return;
  ready=true;$('#wearLoading').hidden=true;cuts.disabled=save.disabled=false;paint()
 };
 pic.onerror=()=>{if(c.isConnected)$('#wearLoading').textContent='未能加载女模，请刷新后重试'};
 material();frame();sync();pic.src='model.webp'
}
