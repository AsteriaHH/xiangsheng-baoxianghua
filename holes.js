'use strict';
const holeInk={free:'#719ac2',busy:'#c26080',focus:'#357bc0'};
// A board hole can be free but still be out of reach or block a reflected copy.
function inspectHole(p,a,occ,centers,parent){
 if(pickingCenter)return '';
 if(slotMode&&!anchor)return '先选花瓣上的金色叠插孔';
 if(tool>=7){
  if(moveUI?.direct){
   p=add(p,[moveUI.direct.offset,0]);
   if(!boardRange(p))return '花心中心超出开孔范围'
  }else if(occ.has(p.join()))return '这个孔已占用';
  if(centers.has(p.join()))return '这里已有花心';
  for(const v of axis){
   const q=add(p,v);
   if(!boardRange(q))return '花心左右各需要一个完整孔';
   if(occ.has(q.join()))return '花心需要的'+positionName(q)+'已占用'
  }
  return ''
 }
 if(occ.has(p.join()))return '这个孔已占用';
 if(a){
  const span=Math.hypot(dist(a,p),(a[2]??.12)-.12);
  if(dist(a,p)<.25)return parent?'离叠插孔太近':'这里是起孔，点一下重选';
  if(span>activeLength(tool)+.000001)return '距离 '+(span*PITCH).toFixed(1)+' mm，片长 '+(activeLength(tool)*PITCH).toFixed(1)+' mm'
 }
 if(parent||sym===1)return '';
 const problem=pointStatus(p,a,tool,sym,occ,!!parent).bad[0];
 if(!problem)return '';
 if(problem.issue==='孔位重合')return occ.has(problem.p.join())?'放射后'+positionName(problem.p)+'已占用':'放射后孔位重合';
 return '放射后'+problem.issue
}
function holeResult(p){
 const q=p.map(Math.round),s=portAt(p);
 if(readyToEdit()&&(s?.used||!s&&activeBoard(p)?.occupied)){
  const owner=mountOwner(s?.ref||q);
  if(owner)return {at:s?.p||q,neutral:true,tip:'点击改孔 · '+names[owner.o.k]}
 }
 if(s)return {at:s.p,ok:s.valid,neutral:s.same,tip:s.issue||'花瓣孔 · '+portCaption(s)};
 if(portFilter==='petal'||slotMode&&!anchor)return {at:p,ok:false,tip:'请点花瓣上的金色 ＋'};
 const item=stage.index.get(q.join());
 if(!item)return {at:q,ok:false,tip:withinPlate(doc,q)?'这里已封孔，可在底板设计中开孔':'底板外没有扣孔'};
 if(radialSeed&&!pickingCenter)return {at:q,ok:false,tip:'已有首片，可调整放射中心或瓣数'};
 const startHere=!pickingCenter&&anchor?.length===2&&!isSetMove()&&dist(anchor,q)<.1;
 if(startHere&&moveUI?.direct)return {at:q,neutral:true,tip:'固定端 · 请选择另一孔'};
 if(startHere)return {at:q,ok:false,neutral:true,tip:'已选起孔 · 点此重选'};
 const note=item.issue||(isSetMove()&&!item.valid?groupTest(q).error:'');
 const role=pickingCenter?'放射中心':tool>=7?(moveUI?.direct?'花心扣孔':'花心中心'):isSetMove()&&moveUI.plan.parallel?'平移到这里':stage.a?'落孔':'起孔';
 return {at:q,ok:item.valid,tip:item.valid?'可选'+role+' · '+positionName(q):(note||'请换一个孔')}
}
function explainHole(p){
 const bubble=$('#holeTip');bubble.hidden=true;
 if(!p||!stage||mode!=='grid'||radialSeed&&!pickingCenter)return;
 const {unit,dx,dy}=layer,r=holeResult(p),[a,b]=r.at;
 const x=(dx+a*unit)*cv.clientWidth/cv.width,y=(dy-b*unit)*cv.clientHeight/cv.height;
 if(x<0||y<0||x>cv.clientWidth||y>cv.clientHeight)return;
 const ctx=cv.getContext('2d'),size=Math.max(unit*.5,8*cv.width/cv.clientWidth);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.arc(dx+a*unit,dy-b*unit,size,0,Math.PI*2);
 ctx.lineWidth=4.3*cv.width/cv.clientWidth;ctx.strokeStyle='white';ctx.stroke();
 ctx.lineWidth=2.1*cv.width/cv.clientWidth;ctx.strokeStyle=r.neutral?'#7550a5':r.ok?holeInk.focus:'#bc7889';ctx.stroke();ctx.restore();
 bubble.dataset.tone=r.neutral?'neutral':r.ok?'good':'bad';
 bubble.textContent=(r.neutral?'':r.ok?'✓  ':'×  不能选 · ')+r.tip;
 bubble.hidden=false;
 const offset=size*cv.clientWidth/cv.width+8;
 bubble.style.left=clamp(x-bubble.offsetWidth/2,3,cv.clientWidth-bubble.offsetWidth-3)+'px';
 bubble.style.top=(y>offset+bubble.offsetHeight+4?y-offset-bubble.offsetHeight:y+offset)+'px'
}
function holePitch(){return layer.unit*cv.clientWidth/cv.width}
function focusHoles(p,exact=false){
 const old=zoom,x=layer.dx+p[0]*layer.unit-cv.width/2,y=layer.dy-p[1]*layer.unit-cv.height/2;
 const pitch=exact?Math.max(34,holePitch()*1.6):Math.max(24,Math.min(35,cv.clientHeight/11));
 zoom=clamp(zoom*pitch/holePitch(),zoom,16);
 pan=[(pan[0]-x)*zoom/old,(pan[1]-y)*zoom/old];
 hover=null;$('#zoom').textContent=Math.round(zoom*100)+'%';draw()
}
function switchDetail(){
 if(!stage)return;
 if(zoom>1.03&&holePitch()>=18){resetView();update(false);return}
 const focus=stage.a||stage.gs.get(moving)?.start||gridCoord([cv.width/2,cv.height/2]);
 focusHoles(focus,true)
}
function gridTap(p,touch){
 if(!stage||!layer)return;
 if(choosePoint(p))return;
 if(readyToEdit()&&activeBoard(p)?.occupied){startDirect(p.map(Math.round));return}
 if(touch&&holePitch()<18&&boardRange(p.map(Math.round))&&!radialSeed){
  focusHoles(p,true);hover=p;draw();return
 }
 const test=holeResult(p);
 if(!test.ok&&!test.neutral&&!radialSeed){
  hover=p;
  if(isSetMove())moveUI.end=null;
  if(pendingEnd){pendingEnd=null;update(false);return}
  if(!withinPlate(doc,p.map(Math.round)))msg('这里没有扣孔，请选底板内的孔');
  redraw();return
 }
 hover=null;place(p)
}
function gridPrompt(){
 const n=stage.validCount;
 if(moveUI?.direct)return names[tool]+(tool>=7?' · 点新孔，左右双孔一起移动':' · 紫色端固定，点新孔改另一端');
 if(pickingCenter)return '选择放射中心 · 中心不占孔';
 if(tool>=7)return '点雾蓝孔放花心 · 点粉色 − 改孔';
 if(!n)return stage.a?'没有够得着的孔，请换长片或重选起孔':'暂无可选孔，可切换孔位类型或调整底板';
 const targets=[stage.portCount?'金色花瓣孔':'',stage.boardCount?'雾蓝底板孔':''].filter(Boolean).join('或');
 if(readyToEdit()&&doc.parts.length&&portFilter==='both'&&!slotMode)return '雾蓝选底板 · 金色 ＋ 叠插 · 粉色 − 改孔';
 const label=sym>1?sym+' 瓣放射':names[tool];
 return label+'　'+(stage.a?'② 扣另一端':'① 选第一端')+' · '+targets
}
function gridLegend(){
 const n=stage.validCount;
 $('#freeKey').textContent=(tool>=7?'花心位置':stage.a?'可落孔':'底板孔')+' '+stage.freeBoard;
 $('#slotKey').textContent='花瓣孔 '+stage.freePorts;
 el('targetSlots').hidden=!stage.slots.length;
 el('targetBoard').hidden=slotMode&&!anchor;
 el('targetBoard').disabled=!stage.slots.length;
 for(const [btn,k] of [['targetBoard','board'],['targetSlots','petal']]){
  el(btn).setAttribute('aria-pressed',String((slotMode&&!anchor?'petal':portFilter)===k));
 }
 $('#blockedKey').hidden=!anchor||!stage.points.some(t=>!t.valid&&!t.occupied);
 $('#editKey').textContent=moveUI?.direct?(stage.a?'固定端':'原位'):stage.a?'已选':'原位';
 const zoomed=zoom>1.03&&holePitch()>=18;
 el('detail').textContent=zoomed?'看全板':'放大选孔';
 el('detail').classList.toggle('on',zoomed);
 $('#hint').classList.toggle('emptyOptions',!n)
}
function paintHoles(ctx){
 const {points,a}=stage,slot=slotMode&&!anchor,pitch=holePitch();
 if(slot||portFilter==='petal')return;
 const large=pitch>=16,first=!a&&tool<7&&!pickingCenter;
 const mixed=stage.slots.length&&portFilter==='both'&&tool<7&&!pickingCenter;
 const showChecks=pitch>=(first?33:13);
 $('#holeKey').classList.toggle('landing',!first);
 const usable=new Path2D(),takenPath=new Path2D(),muted=new Path2D(),checks=new Path2D(),bars=new Path2D(),crosses=new Path2D();
 const {dx,dy,unit}=layer;
 const circle=(path,x,y,r)=>{path.moveTo(x+r,y);path.arc(x,y,r,0,2*Math.PI)};
 for(const item of points){
  const x=item.p[0],y=-item.p[1];
  if(x*unit+dx< -unit||x*unit+dx>cv.width+unit||y*unit+dy< -unit||y*unit+dy>cv.height+unit)continue;
  if(item.valid){
   const r=first?(showChecks?.218:large?.166:.19):large?.278:.31;
   circle(usable,x,y,r);
   if(showChecks){checks.moveTo(x-r*.50,y);checks.lineTo(x-r*.13,y+r*.34);checks.lineTo(x+r*.49,y-r*.39)}
  }else if(item.occupied){
   circle(takenPath,x,y,large?.295:.33);
   bars.moveTo(x-.155,y);bars.lineTo(x+.155,y)
  }else if(!slot){
   if(large&&!mixed){
    crosses.moveTo(x-.095,y-.095);crosses.lineTo(x+.095,y+.095);
    crosses.moveTo(x-.095,y+.095);crosses.lineTo(x+.095,y-.095)
   }else circle(muted,x,y,mixed?.05:.09)
  }
 }
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 ctx.fillStyle='#a198b1';ctx.fill(muted);
 ctx.strokeStyle='#aba6b5';ctx.lineWidth=.063;ctx.stroke(crosses);
 for(const [path,fill,sign] of [[usable,first?holeInk.free:holeInk.focus,checks],[takenPath,holeInk.busy,bars]]){
  ctx.fillStyle=fill;ctx.fill(path);ctx.strokeStyle='#fff';ctx.lineWidth=large?.057:.074;ctx.stroke(path);
  ctx.lineWidth=large?.078:.108;ctx.stroke(sign)
 }
 ctx.restore()
}
function resetMenu(){
 const choices=[
  ['重新选孔','取消当前选孔或移位，回到单片模式和全板视图。已插好的花不动。','Crosshair'],
  ['清空插片','移除花瓣和花心，保留底板尺寸、外形与孔位设计。','Grid3x3'],
  ['恢复初始示例','回到 240 × 240 mm 底板和马卡龙配色的八向重瓣。','Flower2']
 ];
 let index=mode==='grid'?0:1;
 dialog('重置','<div class="resetList">'+choices.map(([label,sub,icon],i)=>'<button data-reset="'+i+'">'+ico(icon)+'<span><b>'+label+'</b><small>'+sub+'</small></span>'+tick+'</button>').join('')+'</div><p class="resetFoot">清空插片或恢复示例后可以撤销。导入的线稿会保留。</p><div class="actions"><button class="outlined" data-act="close">取消</button><button class="primary" id="doReset"></button></div>');
 function select(i){
  index=i;all('[data-reset]').forEach((b,j)=>{b.classList.toggle('on',i===j);b.setAttribute('aria-pressed',String(i===j))});
  $('#doReset').textContent=choices[i][0]
 }
 all('[data-reset]').forEach((b,j)=>b.onclick=()=>select(j));
 $('#doReset').onclick=()=>{
  modal.close();sym=1;pivot=[0,0];showMarks=false;
  if(index===0){
   cancel();resetView();mode='grid';tilt=false;activeTab='parts';colorTarget='pieces';update(false)
  }else if(index===1)blank(doc.size,nRows(doc));
  else{pset=0;activeTab='parts';setArtwork(template(22))}
  msg(index===0?'已取消选孔，原作品保留':index===1?'已清空插片，可撤销':'已恢复初始示例，可撤销')
 };
 select(index)
}

// Keep the board still between pointer moves. Rebuild when the drawing or viewport changes.
let holeCache=null;
function editorBackdrop(canvas,w,h,opt){
 const key=[w,h,zoom,...pan].join();
 if(!holeCache||holeCache.key!==key){
  const page=document.createElement('canvas');
  page.width=w;page.height=h;
  holeCache={page,key,view:render(page,doc,opt),stage:holeCache?.stage}
 }
 const c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);c.drawImage(holeCache.page,0,0);
 return holeCache.view
}
function prepareChoices(){
 const s=layoutChoices();
 s.index=new Map(s.points.map(item=>[item.p.join(),item]));
 s.freeBoard=s.points.filter(item=>item.valid).length;
 s.freePorts=s.slots.filter(t=>t.valid).length;
 s.boardCount=portFilter==='petal'?0:s.freeBoard;
 s.portCount=portFilter==='board'?0:s.freePorts;
 s.validCount=s.boardCount+s.portCount;
 return s
}
function drawPivot(ctx,point,available){
 const r=Math.max(.58,9/holePitch());
 ctx.save();ctx.translate(point[0],-point[1]);
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
 ctx.lineWidth=r*.35;ctx.strokeStyle='#fff';ctx.stroke();
 ctx.strokeStyle='#7848ae';ctx.lineWidth=r*.17;ctx.stroke();
 ctx.beginPath();ctx.arc(0,0,r*.24,0,Math.PI*2);
 ctx.fillStyle='#7848ae';ctx.fill();
 if(!available){
  for(let k=0;k<4;k++){
   ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(0,r*.63);ctx.lineTo(0,r*1.4);ctx.stroke()
  }
 }
 ctx.restore()
}

// Board and petal targets share one picker. The two rounded slots are taken
// from the same arc fractions as the physical perforations, including flips.
let portFilter='both',previewPorts=[],portHover=null,showPorts=false;
const portName=(j,k)=>k<0?('孔 '+(j+1)):j?'远孔':'近孔';
const portKey=(id,j)=>[id,j,1].join();
function portCandidates(gs,occ,start){
 if(tool>=7||pickingCenter||radialSeed||pendingEnd||sym>1||isSetMove()||moveUI?.detach)return [];
 const skip=new Set(moving?[moving]:[]);
 if(moving)for(const o of doc.parts)if(supports(o).some(([id])=>skip.has(id)))skip.add(o.id);
 const allPorts=[];
 for(const o of gs.values())if(o.k<7&&!skip.has(o.id)){
  o.holes.forEach((p,j)=>{
   const ref=[o.id,j,1],key=ref.join(),same=key===anchor?.join(),used=occ.has(key);
   const length=start?Math.hypot(dist(p,start),p[2]-(start[2]??.12)):0;
   const issue=same?'已选起孔，点此重选':used?'花瓣孔已占用':
    start&&dist(p,start)<.25?'两孔太近':length>activeLength(tool)+1e-6?
    '跨距 '+(length*PITCH).toFixed(1)+' mm，片长 '+(activeLength(tool)*PITCH).toFixed(1)+' mm':'';
   allPorts.push({p,ref,id:o.id,j,key,used,same,issue,valid:!issue,k:o.k})
  })
 }
 return allPorts
}
const portVisible=s=>s.same||s.valid||s.used||portFilter==='petal';
function slotNear(p){
 if(!stage?.slots||portFilter==='board')return null;
 const tol=clamp(10/holePitch(),.37,.58);
 return stage.slots.filter(s=>portVisible(s)&&dist(s.p,p)<tol)
  .sort((a,b)=>dist(a.p,p)-dist(b.p,p)||Number(b.valid)-Number(a.valid))[0]
}
function activeBoard(p){return portFilter!=='petal'&&!(slotMode&&!anchor)&&stage.index.get(p.map(Math.round).join())}
function portAt(p){
 const s=slotNear(p);
 if(!s)return null;
 const b=activeBoard(p);
 return b?.valid&&!s.valid&&!s.same&&dist(p,s.p)>.15?null:s
}
function portCaption(s){return names[s.k]+' · '+portName(s.j,s.k)}
function portMenu(options,board,choose){
 const ids=new Map(doc.parts.map((o,i)=>[o.id,i+1]));
 const html=options.map((s,i)=>{
  const petal=find(s.id),edit=(s.used||!s.valid&&mode==='view')&&readyToEdit(),choice=s.valid||s.same||edit;
  return '<button data-port-choice="'+i+'" data-ref="'+s.key+'" '+(choice?'':'disabled')+'><span class="dot" style="--chip:'+petal.color+'"></span><span>第 '+ids.get(s.id)+' 片 · '+portCaption(s)+(edit?' · 改孔':s.issue?' · '+s.issue:'')+'</span>'+(s.valid?'<span class="portBadge"></span>':'')+'</button>'
 }).join('');
 dialog('这里有多个孔','<div class="choice portOptions">'+html+(board?'<button id="boardChoice">'+(board.occupied?'改孔 · '+names[mountOwner(board.p).o.k]:'底板')+' · '+positionName(board.p)+'</button>':'')+'</div>');
 all('[data-port-choice]').forEach((b,i)=>b.onclick=()=>{modal.close();choose(options[i])});
 if(board)$('#boardChoice').onclick=()=>{modal.close();if(board.occupied)startDirect(board.p);else place(board.p)}
}
function selectPort(s){
 if(!s)return;
 if(s.used&&readyToEdit()){startDirect(s.ref);return}
 if(s.same&&moveUI?.direct){msg('紫色标记是保留的一端，请选另一个孔');return}
 if(s.same){anchor=null;hover=null;portFilter='both';update(false);return}
 if(!s.valid){msg(s.issue);return}
 if(!anchor){
  slotMode=true;selectBase=s.id;anchor=s.ref;hover=null;portFilter='both';
  update(false);
  draw();if(holePitch()<20)focusHoles(s.p)
  return
 }
 place(s.p,false,s.ref)
}
function choosePoint(p){
 const s=portAt(p);
 if(!s)return false;
 // When a hole on the plate and one on a petal coincide, ask once.
 const board=activeBoard(p);
 const other=(board?.valid||board?.occupied&&readyToEdit())&&dist(board.p,s.p)*holePitch()<7?board:null;
 const near=stage.slots.filter(t=>portVisible(t)&&dist(t.p,s.p)*holePitch()<9);
 if(near.length>1||other)portMenu(near.sort((a,b)=>dist(a.p,p)-dist(b.p,p)),other,selectPort);else selectPort(s);
 return true
}
function portMark(ctx,x,y,r,status,angle=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.fillStyle=({free:'#cb7506',used:holeInk.busy,same:'#8351b8',far:'#9a9da2'})[status];
 ctx.strokeStyle='#fff';ctx.lineWidth=r*.15;ctx.beginPath();
 ctx.roundRect(-r*1.22,-r*.83,2.44*r,1.66*r,r*.54);ctx.fill();ctx.stroke();
 ctx.rotate(-angle);ctx.lineCap='round';ctx.lineWidth=r*.24;
 ctx.beginPath();ctx.moveTo(-r*.44,0);ctx.lineTo(r*.44,0);
 if(status==='free'){ctx.moveTo(0,-r*.44);ctx.lineTo(0,r*.44)}
 ctx.stroke();ctx.restore()
}
function drawPorts(ctx){
 if(portFilter==='board')return;
 const r=clamp(8.5/holePitch(),.30,.51);
 for(const s of stage.slots){
  if(s.same||!portVisible(s))continue;
  portMark(ctx,s.p[0],-s.p[1],r,s.valid?'free':s.used?'used':'far')
 }
}
function previewHit([x,y],touch=false){
 const r=cv.width/cv.clientWidth;
 return previewPorts.map(s=>({...s,d:Math.hypot(x-s.x,y-s.y)}))
  .filter(s=>s.d<=Math.max((showPorts?(touch?13:9):(touch?7:4))*r,s.size))
  .sort((a,b)=>a.d-b.d||Number(b.valid)-Number(a.valid))[0]
}
function previewTargets(){
 previewPorts=[];
 const occupied=taken(doc.parts),r=cv.width/cv.clientWidth,ctx=cv.getContext('2d');
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 for(const o of layer.geo.values())if(o.k<7){
  o.holes.forEach((p,j)=>{
   const ref=[o.id,j,1],key=ref.join(),valid=!occupied.has(key);
   const [x,y]=layer.portPixel?layer.portPixel(o,j):[layer.dx+p[0]*layer.unit,layer.dy-p[1]*layer.unit];
   if(x<0||x>cv.width||y<0||y>cv.height)return;
   const size=Math.min(layer.unit*.31,12*r);
   previewPorts.push({x,y,size,k:o.k,p,ref,key,id:o.id,j,valid,issue:valid?'':'已占用'});
   if(showPorts||key===portHover)portMark(ctx,x,y,clamp(layer.unit*.25,5*r,9*r),valid?'free':'used')
  })
 }
 ctx.restore()
}
function openPort(s){
 if(!s.valid){startDirect(s.ref);return}
 stackFrom(find(s.id),s.j)
}
function tapPreview(s){
 if(!s)return false;
 const close=previewPorts.filter(t=>Math.hypot(t.x-s.x,t.y-s.y)<(cv.clientWidth<560?11:8)*cv.width/cv.clientWidth);
 if(close.length>1)portMenu(close.sort((a,b)=>Number(b.key===s.key)-Number(a.key===s.key)),null,openPort);else openPort(s);
 return true
}
function togglePortFilter(v){
 const active=slotMode&&!anchor?'petal':portFilter;
 portFilter=active===v?'both':v;
 if(!anchor){slotMode=false;if(portFilter!=='petal')selectBase=null}
 hover=null;update(false)
}
function openStackPicker(o,j){
 if(!o||isCenter(o.k)){msg('请先选中一片花瓣');return}
 cancel();resetView();mode='grid';activeTab='parts';sym=1;
 selectBase=o.id;slotMode=true;libraryUnit=2;tool=o.k===1?3:1;flip=false;
 if(j!=null)anchor=[o.id,j,1];
 update(false);draw();
 const g=stage?.gs.get(o.id);
 if(g)focusHoles(anchor?g.holes[j]:g.coord(.5))
}
function syncPortControls(){
 const visible=mode==='grid'&&(slotMode||portFilter==='petal')&&portFilter!=='board'&&!moving&&tool<7&&sym===1&&!pickingCenter&&!pendingEnd;
 const picker=$('#slotPicker'),select=$('#slotSource');
 picker.hidden=!visible;
 if(!visible)return;
 const occ=taken(doc.parts);
 const petals=doc.parts.filter(o=>o.k<7);
 const ids=new Map(doc.parts.map((o,i)=>[o.id,i+1]));
 const free=(o,j)=>!occ.has(portKey(o.id,j));
 select.innerHTML='<option value="">在画布或列表里选花瓣</option>'+petals.map(o=>'<option value="'+o.id+'">'+ids.get(o.id)+' · '+names[o.k]+' · '+F[o.k].filter((_,j)=>free(o,j)).length+' 孔空闲</option>').join('');
 select.value=selectBase||'';
 function refresh(){
  const target=find(selectBase),gs=anchor&&target?geometry(doc.parts):null;
  const point=gs?resolveMount(anchor,gs):null;
  picker.querySelectorAll('button').forEach(b=>b.remove());
  for(let j=0;j<(target?F[target.k].length:0);j++){
   const b=document.createElement('button');b.id=['useNear','useFar'][j]||'usePort'+j;picker.append(b);
   const locked=target&&!free(target,j),on=target&&isPort(anchor)&&anchor[0]===target.id&&anchor[1]===j;
   const distance=point?resolveMount([target.id,j,1],gs):null;
   const out=point&&!on&&(dist(point,distance)<.25||Math.hypot(dist(point,distance),point[2]-distance[2])>activeLength(tool)+1e-6);
   b.disabled=!target||locked&&!readyToEdit()||!!out;b.hidden=!target;
   b.classList.toggle('out',!!out&&!locked);
   b.textContent=portName(j,target.k)+(locked?(readyToEdit()?' 改孔':' 已占'):on?' 起点':out?' 不可选':'');
   b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',String(!!on));
   b.onclick=()=>{if(!target||locked&&!readyToEdit())return;
    if(!holeCache||!stage)draw();
    const q=stage.slots.find(t=>t.key===portKey(target.id,j));selectPort(q)
   }
  }
 }
 select.onchange=()=>{selectBase=+select.value||null;hover=null;refresh();redraw()};
 refresh()
}
