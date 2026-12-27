'use strict';
// A board hole can be free but still be out of reach or block a reflected copy.
function inspectHole(p,a,occ,centers,parent){
 if(pickingCenter)return '';
 if(slotMode&&!anchor)return '先选花瓣上的金色叠插孔';
 if(tool>=7){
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
  if(span>L[tool]+.000001)return '距离 '+(span*PITCH).toFixed(1)+' mm，片长 '+(L[tool]*PITCH).toFixed(1)+' mm'
 }
 if(parent||sym===1)return '';
 const problem=pointStatus(p,a,tool,sym,occ,!!parent).bad[0];
 if(!problem)return '';
 if(problem.issue==='孔位重合')return occ.has(problem.p.join())?'放射后'+positionName(problem.p)+'已占用':'放射后孔位重合';
 return '放射后'+problem.issue
}
function slotNear(p){
 return stage.slots.filter(s=>dist(p,s.p)<.48).sort((a,b)=>dist(a.p,p)-dist(b.p,p))[0]
}
function holeResult(p){
 const q=p.map(Math.round);
 if(slotMode&&!anchor){
  const s=slotNear(p);
  if(s)return {at:s.p,ok:true,tip:'可用 · '+names[stage.gs.get(s.id).k]+(s.ref[1]?'远孔':'近孔')};
  const used=[...stage.gs.values()].some(o=>o.k<7&&o.holes.some((h,j)=>dist(p,h)<.42&&stage.occ.has([o.id,j,1].join())));
  return {at:p,ok:false,tip:used?'这个叠插孔已占用':!stage.slots.length?'没有空闲叠插孔，先插一片花瓣':'请点花瓣上金色的 ＋'}
 }
 const item=stage.index.get(q.join());
 if(!item)return {at:q,ok:false,tip:withinPlate(doc,q)?'这里已封孔，可在底板设计中开孔':'底板外没有扣孔'};
 if(radialSeed&&!pickingCenter)return {at:q,ok:false,tip:'已有首片，可调整放射中心或瓣数'};
 const startHere=!pickingCenter&&anchor?.length===2&&!isSetMove()&&dist(anchor,q)<.1;
 if(startHere)return {at:q,ok:false,neutral:true,tip:'已选起孔 · 点此重选'};
 const note=item.issue||(isSetMove()&&!item.valid?groupTest(q).error:'');
 const role=pickingCenter?'放射中心':tool>=7?'花心中心':isSetMove()&&moveUI.plan.parallel?'平移到这里':stage.a?'落孔':'起孔';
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
 ctx.lineWidth=2.1*cv.width/cv.clientWidth;ctx.strokeStyle=r.neutral?'#7550a5':r.ok?'#00816f':'#ce3c4c';ctx.stroke();ctx.restore();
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
 if(slotMode&&!anchor&&selectBase)return n?'① 点下片的金色 ＋ 或选近孔、远孔':'这片的两孔已占，换一片花瓣';
 if(n&&matchMedia('(pointer:coarse)').matches&&holePitch()<18&&!radialSeed)return '先点一下放大，再点'+(slotMode&&!anchor?'金色叠插孔':pickingCenter?'放射中心':'绿色孔');
 if(pickingCenter)return '选择放射中心 · 中心不占孔';
 if(slotMode&&!anchor)return n?'① 点金色 ＋ 或从列表选择下片':'所有叠插孔已占，请换扣底板';
 if(slotMode&&anchor&&n)return '② 选绿色底板孔固定另一端 · '+n+' 孔';
 if(!n)return stage.a?'没有可用落孔，请重选起孔或换长片':'没有合适的孔，请调整插片或底板';
 if(tool>=7)return '点绿色中心放花心 · 占用左右两孔';
 if(!stage.a)return (sym>1?sym+' 瓣放射 · ':'')+'① 选起孔 · 点绿色孔开始';
 return (slotMode?'叠插 · ':'')+'② 选落孔 · '+n+' 个绿色孔可选'
}
function gridLegend(){
 const n=stage.validCount,onlySlots=slotMode&&!anchor;
 $('#freeKey').hidden=onlySlots;
 $('#freeKey').textContent=(tool>=7?'可放中心':'可选')+' '+n;
 $('#slotKey').textContent='可叠插 '+n;
 $('#blockedKey').hidden=onlySlots||!stage.points.some(t=>!t.valid&&!t.occupied&&(!anchor||anchor.length===3||dist(t.p,anchor)>.1));
 $('#editKey').textContent=stage.a?'起孔':'原位';
 const zoomed=zoom>1.03&&holePitch()>=18;
 el('detail').textContent=zoomed?'看全板':'放大选孔';
 el('detail').classList.toggle('on',zoomed);
 $('#hint').classList.toggle('emptyOptions',!n)
}
function paintHoles(ctx){
 const {points,a}=stage,slot=slotMode&&!anchor,pitch=holePitch();
 const large=pitch>=16,first=!a&&tool<7&&!pickingCenter;
 const usable=new Path2D(),takenPath=new Path2D(),muted=new Path2D(),checks=new Path2D(),bars=new Path2D(),crosses=new Path2D();
 const {dx,dy,unit}=layer;
 const circle=(path,x,y,r)=>{path.moveTo(x+r,y);path.arc(x,y,r,0,2*Math.PI)};
 for(const item of points){
  const x=item.p[0],y=-item.p[1];
  if(x*unit+dx< -unit||x*unit+dx>cv.width+unit||y*unit+dy< -unit||y*unit+dy>cv.height+unit)continue;
  if(item.valid){
   const r=first?(large?.25:.185):(large?.30:.34);
   circle(usable,x,y,r);
   if(large){checks.moveTo(x-r*.50,y);checks.lineTo(x-r*.13,y+r*.34);checks.lineTo(x+r*.49,y-r*.39)}
  }else if(item.occupied){
   circle(takenPath,x,y,large?.30:.375);
   bars.moveTo(x-.175,y);bars.lineTo(x+.175,y)
  }else if(!slot){
   if(large){
    crosses.moveTo(x-.095,y-.095);crosses.lineTo(x+.095,y+.095);
    crosses.moveTo(x-.095,y+.095);crosses.lineTo(x+.095,y-.095)
   }else circle(muted,x,y,.09)
  }
 }
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 ctx.fillStyle='#9691a3';ctx.fill(muted);
 ctx.strokeStyle='#aba6b5';ctx.lineWidth=.063;ctx.stroke(crosses);
 for(const [path,fill,sign] of [[usable,first?'#199d8c':'#038b74',checks],[takenPath,'#e34c5d',bars]]){
  ctx.fillStyle=fill;ctx.fill(path);ctx.strokeStyle='#fff';ctx.lineWidth=large?.05:.043;ctx.stroke(path);
  ctx.lineWidth=large?.075:.09;ctx.stroke(sign)
 }
 if(slot)for(const o of stage.gs.values())if(o.k<7&&(!selectBase||o.id===selectBase))o.holes.forEach((pt,j)=>{
  if(!stage.occ.has([o.id,j,1].join()))return;
  ctx.fillStyle='#e34c5d';ctx.beginPath();ctx.arc(pt[0],-pt[1],.35,0,2*Math.PI);ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff';ctx.fillRect(pt[0]-.16,-pt[1]-.045,.32,.09)
 });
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
 s.validCount=slotMode&&!anchor?s.slots.length:s.points.filter(item=>item.valid).length;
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
