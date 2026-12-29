'use strict';
// Coordinates are in the front-view photograph. The crown and ground line
// are at y=26 and y=1496. This is a scale reference, not a drape simulation.
const wearRatio=(1496-26)/1780;
let wearLast=null;
function wearPreview(){
 const cloth=mountType(doc);
 let cfg=wearLast?.source===doc?wearLast:{source:doc,x:506,y:393,rotation:0,repeat:false,clip:false,view:0};
 cfg.yaw??=0;
 cfg.garment??=0;cfg.mix??=false;
 cfg.ease??=10;cfg.sleeves??=false;
 wearLast=cfg;
 dialog('面料上身预览',
  '<section id="wear"><div class="wearPhoto"><canvas id="wearCanvas" width="1024" height="1536" aria-label="拖动面料，或点击指定位置。方向键可微调" tabindex="0"></canvas><output id="wearYaw" hidden></output>'+
  '<span id="wearLoading" role="status">载入女模…</span><div id="wearRule" aria-hidden="true">10 cm</div></div>'+
  '<div class="wearTools"><div class="wearHead"><strong>女模 · 178/84A</strong><button class="text" id="wearReset">'+ico('RotateCcw')+'复位</button></div>'+
  '<div class="wearMeta">身高 178 cm · 胸围参考 84 cm</div>'+stylePicker()+
  '<div class="seg" id="wearViews"><button>全身</button><button>衣身</button><button>局部</button></div>'+
  '<div class="wearSub"><b id="wearKind">底板</b><output id="wearSize"></output></div>'+
  '<div class="seg" id="wearMode"><button>不满铺</button><button '+(doc.parts.length?'':'disabled')+'>花形满铺</button><button>整板满铺</button></div>'+
  '<div class="wearChecks"><select id="wearBase" aria-label="底板制作方式"><option value="0">3D 打印 TPU</option><option value="1">面料激光开孔</option></select><label><input type="checkbox" id="wearClip">沿衣片裁切</label><span id="turnTip" hidden>左右拖动模特</span></div><span id="wearLimit"></span>'+wearBudget()+
  '<div class="wearMotion"><div class="seg"><button id="wearMove">'+ico('Move')+'拖动摆放</button><button id="wearOrbit">'+ico('Orbit')+'模特 3D</button></div><button id="wearFront" class="text">回正</button></div>'+
  '<div id="wearPoses" hidden><button>正面</button><button>侧面</button><button>背面</button><button>另一侧</button></div>'+
  '<div id="wearSpots"><button>肩头</button><button>胸前</button><button>腰侧</button><button>裙摆</button></div>'+
  '<div class="wearAngle"><label for="wearAngle">排花方向</label><input id="wearAngle" type="range" min="-180" max="180" step="1"><output id="wearDeg"></output></div>'+
  '<div class="wearOutputs"><button class="outlined" id="wearCut" disabled>裁片建议</button><button class="primary" id="wearSave" disabled>'+ico('Download')+'保存上身图</button></div>'+
  '<small>AI 女模 · 白色内搭 · 16 个转身视角<br> 仅供比例参考，未模拟面料垂坠。</small></div>'+cutTools()+'</section>',true);
 const c=$('#wearCanvas'),ctx=c.getContext('2d'),pic=new Image(),poses=new Image(),ground=document.createElement('canvas'),tile=document.createElement('canvas');
 const clip=$('#wearClip'),board=$('#wearBase'),angle=$('#wearAngle'),save=$('#wearSave');
 board.value=String(cloth);
 $('#wearKind').style.setProperty('--board-ink',doc.board);
 if(!doc.parts.length)cfg.compact=false;
 const dress=new Path2D('M393 269 Q432 262 452 249 C469 278 546 281 562 250 Q584 264 622 272 Q611 301 617 354 C618 394 600 453 596 482 C586 541 610 553 632 634 C655 729 660 908 686 1069 C641 1096 407 1094 322 1070 C346 944 348 755 376 642 C391 582 420 544 416 497 C415 462 394 412 395 365 Q404 297 393 269Z');
 let form=wearShell(cfg.garment,cfg.ease),estimate=wearPlanner(doc,form);
 function changeShell(){
  form=wearShell(cfg.garment,cfg.ease);
  estimate=wearPlanner(doc,form);
  viewer=assess=cutKey=budgetKey=null
 }
 let cutLayer,cutKey,materialCenter,swatch,budgetKey;
 let viewport,sw,sh,ready=false,drag=null,raf,spinning=false,viewer,assess,plan,original;
 function updateBudget(){
  if(original||!swatch)return;
  const key=[cfg.garment,cfg.repeat,cfg.compact,cfg.mix,cfg.sleeves,cfg.ease,board.value,...(cfg.repeat?[cfg.x,cfg.y,cfg.rotation]:[])].join();
  if(key===budgetKey)return;
  const laser=+board.value;
  showWearBudget(estimate(cfg,swatch,sw,sh,laser,cfg.mix),cfg,laser);
  budgetKey=key
 }
 function material(){
  const box=boardBounds(doc),compact=cfg.repeat&&cfg.compact&&doc.parts.length;
  // Keep the real mounts, custom apertures and colour. Crop empty margins
  // on cell boundaries only in the repeating flower swatch.
  if(compact){
   const flower=flowerBounds(doc.parts);
   box.l=Math.max(box.l,flower.l-1);box.r=Math.min(box.r,flower.r+1);
   box.b=Math.max(box.b,flower.b-1);box.t=Math.min(box.t,flower.t+1);
   box.w=box.r-box.l+1;box.h=box.t-box.b+1
  }
  const width=compact?box.w*PITCH:panelMM(box.w),height=compact?box.h*PITCH:panelMM(box.h);
  $('#wearKind').textContent=compact?'花形循环':'底板';
  const note=$('#wearLimit');
  swatch=box;
  note.textContent=mountNote({...doc,size:box.w,rows:box.h},+board.value,cfg.repeat).replace('整裙','满铺');
  note.classList.toggle('over',!+board.value&&(box.w>37||box.h>37));
  $('#wearSize').textContent=width.toFixed(1)+' × '+height.toFixed(1)+' mm';
  sw=width*wearRatio;sh=height*wearRatio;
  const unit=Math.min(PITCH*5,1440/Math.max(box.w+.14,box.h+.14));
  tile.width=Math.ceil(width/PITCH*unit);tile.height=Math.ceil(height/PITCH*unit);
  const textile=+board.value,center=[(box.l+box.r)/2,(box.t+box.b)/2,0];
  renderSpace(tile,mountedArt(doc,textile),{base:true,camera:{center},orbit:identity,unit,export:true,
   studio:mem=>{
    if(textile)threads(mem,identity,unit,tile.width/2,tile.height/2);
    const {owner,img,z,w}=mem,near=Math.max(1,Math.round(unit*.1));
    for(let i=near*(w+1);i<owner.length;i++){
     if(owner[i]!==0)continue;
     let gain=.98;
     for(let k=1;k<=4;k++){
      const j=i-Math.floor(near*k*(w+.55));
      if(owner[j]>0&&z[j]>.09*k)gain-=.071
     }
     for(let k=0;k<3;k++)img.data[i*4+k]*=gain
    }
   }});
  ground.width=tile.width;ground.height=tile.height;
  renderSpace(ground,{...mountedArt(doc,textile),parts:[]},{base:true,camera:{center},orbit:identity,unit,export:true,
   studio:mem=>{if(textile)threads(mem,identity,unit,ground.width/2,ground.height/2)}});
  materialCenter=center;cutKey=null;
  if(viewer)viewer.update(ground,solidParts(doc,false),center)
 }
 function frame(){
  const width=[1024,620,320][cfg.view],height=width*1.5;
  const x=cfg.view===2&&!spinning?cfg.x:506,y=cfg.view===2?cfg.y:cfg.garment>=5?572:665;
  viewport={x:clamp(x-width/2,0,1024-width),y:clamp(y-height/2,0,1536-height),width,height};
  $('#wearRule').style.width=100*wearRatio/width*100+'%'
 }
 function paint(){
  if(!ready||!c.isConnected)return;
  updateBudget();
  const curved=spinning||!original&&(cfg.repeat||cfg.clip);
  if((curved||cfg.garment)&&!viewer){viewer=formViewer(form,pic,poses,dress);viewer.update(ground,solidParts(doc,false),materialCenter)}
  if(curved){
   if(spinning&&dressStep(cfg.yaw)&&!poses.naturalWidth){
    $('#wearLoading').hidden=false;save.disabled=true;return
   }
   $('#wearLoading').hidden=true;save.disabled=false;
   if(original){
    const key=[cfg.x,cfg.y,cfg.rotation,allowance.value,$('#cutStyle').value].join();
    if(cutKey!==key){
     cutLayer??=document.createElement('canvas');cutLayer.width=1200;cutLayer.height=1800;
     const g=cutLayer.getContext('2d');g.setTransform(2,0,0,2,600,-410);
     plan=assess(g,cfg,+allowance.value,true);viewer.marks(cutLayer);cutKey=key
    }
   }
   viewer.draw(ctx,viewport,spinning?cfg:{...cfg,yaw:0},sw,sh);
   if(!spinning)return;
   const deg=dressStep(cfg.yaw)*22.5;
   $('#wearYaw').textContent='转身 '+deg+'°';
   all('#wearPoses button').forEach((b,i)=>{b.classList.toggle('activePose',i*90===deg);b.setAttribute('aria-pressed',i*90===deg)});
   return
  }
  const v=viewport,z=c.width/v.width;
  if(cfg.garment)viewer.draw(ctx,v,{...cfg,yaw:0,baseOnly:true},sw,sh);
  ctx.setTransform(z,0,0,z,-v.x*z,-v.y*z);
  ctx.imageSmoothingQuality='high';
  if(!cfg.garment)ctx.drawImage(pic,0,0,1024,1536);
  viewer?.invalidate();
  ctx.save();
  ctx.translate(cfg.x,cfg.y);ctx.rotate(cfg.rotation*Math.PI/180);
  ctx.translate(-sw/2,-sh/2);ctx.scale(sw/tile.width,sh/tile.height);
  ctx.shadowColor='#36234555';ctx.shadowOffsetX=.65*z;ctx.shadowOffsetY=1.8*z;ctx.shadowBlur=2.5*z;
  ctx.drawImage(tile,0,0);
  ctx.restore();
  if(original)plan=assess(ctx,cfg,Number($('#cutAllowance').value))
 }
 function redrawWear(){
  cancelAnimationFrame(raf);raf=requestAnimationFrame(paint)
 }
 function sync(){
  for(const [name,idx] of [['wearViews',cfg.view],['wearStyles',cfg.garment],['wearInks',+cfg.mix],['wearMode',cfg.repeat?cfg.compact?1:2:0]]){
   all('#'+name+' button').forEach((b,i)=>{b.classList.toggle('on',idx===i);b.setAttribute('aria-pressed',idx===i)})
  }
  all('#wearSpots button').forEach((b,i)=>b.textContent=wearStyles[cfg.garment].spots[i]);
  $('#outerFit').hidden=cfg.garment<5;
  $('#coatEase').value=cfg.ease;$('#coatMM').textContent=cfg.ease+' mm';
  $('#coatSleeve').hidden=!wearStyles[cfg.garment].sleeve;
  $('#sleeveFill').checked=cfg.sleeves;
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
  if(original&&spinning){
   const start=clothPoint(e);
   if(start&&Math.abs(start[0]-form.origin(cfg))<Math.hypot(sw,sh)/2&&Math.abs(start[1]-cfg.y)<Math.hypot(sw,sh)/2){
    drag={id:e.pointerId,cloth:true,du:start[0]-form.origin(cfg),dv:start[1]-cfg.y};
    c.classList.add('held');return
   }
  }
  if(spinning){
   drag={id:e.pointerId,spin:true,x:e.clientX,y:e.clientY,origin:cfg.yaw};
   c.classList.add('held');return
  }
  const [x,y]=at(e),a=-cfg.rotation*Math.PI/180,dx=x-cfg.x,dy=y-cfg.y;
  const inside=cfg.repeat||Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=sw/2&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=sh/2;
  drag={id:e.pointerId,x,y,dx:inside?dx:0,dy:inside?dy:0,moved:false};
  c.classList.add('held')
 };
 function clothPoint(e){
  const [x,y]=at(e);return viewer?.unproject(x,y)
 }
 function fitDrag(e){
  const p=clothPoint(e);if(!p)return;
  const v=clamp(p[1]-drag.dv,245,1082),u=p[0]-drag.du;
  const [,,w,h]=form.at(v);
  place(506+w*Math.sin(clamp(2*u/(w+h),-Math.PI/2,Math.PI/2)),v)
 }
 function turnModel(e){
  cfg.yaw=drag.origin+(e.clientX-drag.x)*Math.PI*1.5/c.clientWidth;
  redrawWear()
 }
 c.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  if(drag.cloth){fitDrag(e);return}
  if(drag.spin){turnModel(e);return}
  const [x,y]=at(e);
  if(!drag.moved&&Math.hypot(x-drag.x,y-drag.y)<2)return;
  drag.moved=true;place(x-drag.dx,y-drag.dy)
 };
 c.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  if(drag.cloth||drag.spin){if(drag.spin)turnModel(e);else fitDrag(e);drag=null;c.classList.remove('held');return}
  const [x,y]=at(e);
  if(!drag.moved){cfg.x=x;cfg.y=y;redrawWear()}else place(x-drag.dx,y-drag.dy);
  drag=null;c.classList.remove('held')
 };
 c.onlostpointercapture=c.onpointercancel=e=>{if(drag?.id===e.pointerId){if(drag.spin){redrawWear()}drag=null;c.classList.remove('held')}};
 c.onkeydown=e=>{
  const offset={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!offset)return;
  e.preventDefault();const step=wearRatio*(e.shiftKey?10:1);
  if(spinning){cfg.yaw+=(offset[0]||offset[1])*Math.PI/(e.shiftKey?2:8);redrawWear();return}
  place(cfg.x+offset[0]*step,cfg.y+offset[1]*step)
 };
 function gesture(on){
  spinning=on;
  if(ready&&!on){save.disabled=false;$('#wearLoading').hidden=true}
  $('#wearYaw').hidden=!on;$('#wearFront').textContent=on?'回正':'复位角度';
  $('#wearSpots').hidden=on;$('#wearPoses').hidden=!on;
  $('#wearClip').parentElement.hidden=on;
  $('#turnTip').hidden=!on;
  for(const [selector,active] of [['#wearMove',!on],['#wearOrbit',on]]){
   $(selector).classList.toggle('on',active);$(selector).setAttribute('aria-pressed',active)
  }
  frame();redrawWear();
  c.setAttribute('aria-label',on?'左右拖动旋转女模和衣服，方向键微调':'点按或拖动摆放面料，方向键微调')
 }
 $('#wearMove').onclick=()=>gesture(false);
 $('#wearOrbit').onclick=()=>gesture(true);
 $('#wearFront').onclick=()=>{if(spinning)cfg.yaw=0;else cfg.rotation=0;sync()};
 all('#wearPoses button').forEach((b,i)=>b.onclick=()=>{cfg.yaw=i*Math.PI/2;redrawWear()});
 gesture(false);
 all('#wearSpots button').forEach((b,i)=>b.onclick=()=>{[cfg.x,cfg.y]=wearStyles[cfg.garment].xy[i];frame();redrawWear()});
 function seatOnStyle(){
  const i=cfg.garment;
  const [,,w]=form.at(cfg.y),a=Math.asin(clamp((cfg.x-506)/w,-1,1));
  if(Math.abs(cfg.x-506)>w||styleEdge(i,a,cfg.y,false)<16){
   [cfg.x,cfg.y]=wearStyles[i].xy[i===3?2:1]
  }
 }
 all('#wearStyles button').forEach((b,i)=>b.onclick=()=>{
  if(i===cfg.garment)return;
  cfg.garment=i;changeShell();
  if(!cfg.repeat)seatOnStyle();
  cfg.clip=true;frame();sync()
 });
 $('#coatEase').oninput=e=>{cfg.ease=+e.target.value;changeShell();sync()};
 $('#sleeveFill').onchange=e=>{cfg.sleeves=e.target.checked;viewer?.invalidate();sync()};
 all('#wearInks button').forEach((b,i)=>b.onclick=()=>{cfg.mix=!!i;sync()});
 all('#wearViews button').forEach((b,i)=>b.onclick=()=>{cfg.view=i;frame();sync()});
 all('#wearMode button').forEach((b,i)=>b.onclick=()=>{
  if(!i&&cfg.repeat)seatOnStyle();
  cfg.repeat=!!i;cfg.compact=i===1;frame();material();sync()
 });
 angle.oninput=()=>{cfg.rotation=Number(angle.value);$('#wearDeg').textContent=cfg.rotation+'°';redrawWear()};
 board.onchange=()=>{mountedChoice.value=+board.value;material();redrawWear()};clip.onchange=()=>{cfg.clip=clip.checked;redrawWear()};
 $('#wearReset').onclick=()=>{
  $('#cutStyle').value='0';$('#cutAllowance').value='10';$('#cutMM').textContent='10 mm';
  Object.assign(cfg,{garment:0,mix:false,seam:'0',margin:'10',x:506,y:393,rotation:0,view:0,repeat:false,compact:false,clip:false});
  cfg.ease=10;cfg.sleeves=false;changeShell();$('#wearBudget').open=false;
  cfg.yaw=0;gesture(false);
  material();frame();sync()
 };
 $('#fitPanel').addEventListener('highlight',()=>{cutKey=null;redrawWear()});
 const cuts=$('#wearCut'),allowance=$('#cutAllowance');
 $('#cutStyle').value=cfg.seam??'0';allowance.value=cfg.margin??'10';$('#cutMM').textContent=allowance.value+' mm';
 function showCutView(index){
  cfg.view=index;
  all('#cutViews button').forEach((button,i)=>button.classList.toggle('on',i===index));
  frame();redrawWear()
 }
 all('#cutViews button').forEach((button,i)=>button.onclick=()=>showCutView(i));
 function cutTurn(on){
  cutKey=null;gesture(on);
  $('#turnCut').textContent=on?'返回摆放':'3D 曲面检查';
  $('.cutTools .wearMeta').textContent=wearStyles[cfg.garment].name+' · '+(on?'拖面料调位置，拖空白转身':'拖动面料查看缩放建议');
  paint()
 }
 $('#turnCut').onclick=()=>{if(!spinning)cfg.yaw=cfg.x>506?-.54:.54;cutTurn(!spinning)};
 $('#cutStyle').onchange=()=>{original.cfg.seam=$('#cutStyle').value;cutKey=null;redrawWear()};
 cuts.onclick=()=>{
  original={cfg,spinning};
  assess??=panelAdvisor(doc,dress,form,cfg.garment);
  cfg={...cfg,repeat:false,clip:false};
  if(original.cfg.repeat)seatOnStyle();
  original.x=cfg.x;original.y=cfg.y;
  const structure=$('#cutStyle');
  structure.options[0].textContent=['连身前片','马甲前片','吊带裙前片','半裙前片','斜肩裙前片','西装前片','外套前片','斗篷前片'][cfg.garment];
  structure.disabled=cfg.garment===3||cfg.garment>=5;
  structure.value=structure.disabled?'0':cfg.seam??'0';
  gesture(false);material();
  $('#wear').classList.add('cutView');showCutView(cfg.view===0?1:cfg.view);if(original.spinning&&Math.cos(cfg.yaw)<.15)cfg.yaw=.54;cutTurn(original.spinning)
 };
 allowance.oninput=()=>{original.cfg.margin=allowance.value;$('#cutMM').textContent=allowance.value+' mm';redrawWear()};
 $('#cutBack').onclick=()=>{
  const {x,y}=cfg;
  cfg=original.cfg;
  if(x!==original.x||y!==original.y){cfg.x=x;cfg.y=y}
  gesture(original.spinning);original=null;
  $('#wear').classList.remove('cutView');material();frame();sync()
 };
 $('#cutResize').onclick=()=>boardSizes();
 $('#cutMove').onclick=()=>{modal.close();go('grid');msg('点击已占孔，移开靠边的插片')};
 $('#cutApply').onclick=()=>{paint();if(plan&&!$('#cutApply').disabled)plateMenu(plan)};
 save.onclick=()=>{
  paint();const a=document.createElement('a');a.download='相生-面料上身-'+wearStyles[cfg.garment].name+'-178-84A.png';
  try{a.href=c.toDataURL('image/png');a.click()}
  catch{msg('请用网站或离线单文件版保存上身图')}
 };
 pic.onload=()=>{
  if(!c.isConnected)return;
  ready=true;$('#wearLoading').hidden=true;cuts.disabled=save.disabled=false;paint()
 };
 pic.onerror=()=>{if(c.isConnected)$('#wearLoading').textContent='未能加载女模，请刷新后重试'};
 poses.onload=()=>{if(spinning)redrawWear()};
 poses.onerror=()=>{if(c.isConnected)$('#wearLoading').textContent='转身视角未载入，请刷新后重试'};
 material();frame();sync();pic.src='model.webp';poses.src='turns.webp'
}
