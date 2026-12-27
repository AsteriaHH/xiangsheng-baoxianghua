'use strict';
let moveUI=null;
const isSetMove=()=>!!(moving&&moveUI&&group&&moveUI.count>1);
function movePlan(seed,parallel,detach=false){
 const peers=doc.parts.filter(o=>o.group===seed.group),ids=new Set(peers.map(o=>o.id)),geo=geometry(doc.parts);
 const follows=new Set(ids);
 for(const o of doc.parts)if(supports(o).some(([id])=>follows.has(id)))follows.add(o.id);
 const moved=parallel?follows:ids;
 const relevant=new Set(follows);
 for(const o of doc.parts.slice().reverse())if(relevant.has(o.id))for(const [id] of supports(o))relevant.add(id);
 const checkParts=doc.parts.filter(o=>relevant.has(o.id));
 const rest=doc.parts.filter(o=>!moved.has(o.id)),occ=taken(rest);
 const vector=o=>{const {start:s,end}=geo.get(o.id);return Math.atan2(end[1]-s[1],end[0]-s[0])};
 const members=doc.parts.filter(o=>moved.has(o.id)).map(o=>{
  const angle=parallel?0:vector(o)-vector(seed),c=Math.cos(angle),s=Math.sin(angle);
  const round=x=>Math.sign(x)*Math.floor(Math.abs(x)+.50000001);
  return {o,transform:([x,y])=>[round(x*c-y*s),round(x*s+y*c)]}
 });
 const fixed=seed.a.length===3&&!detach;
 const delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 function proposal(first,last,check=true){
  const startsOnly=!parallel&&!last;
  const changes=new Map(),marks=[],used=new Set();let error='';
  const startShift=fixed?null:delta(first,detach?geo.get(seed.id).start:seed.a);
  const endShift=startsOnly?null:parallel?(fixed?delta(last,seed.b):startShift):delta(last,seed.b);
  function mark(p){
   const key=p.join();
   if(!fitsPanel(doc,p))error||=withinPlate(doc,p)?'落在封孔处':'超出底板';
   else if(occ.has(key))error||='目标孔已被占用';
   else if(used.has(key))error||='同组孔位重合';
   used.add(key);marks.push(p)
  }
  for(const {o,transform} of members){
   let a=o.a;
   if(o.a.length===2&&!fixed)a=add(o.a,transform(startShift));
   if(detach&&ids.has(o.id)&&o.a.length===3){
    const start=geo.get(o.id).start,d=transform(startShift);
    a=add(start,d).map(Math.round)
   }
   const b=isPort(o.b)?o.b:endShift?add(o.b,transform(endShift)):o.b;
   if(a.length===2)mark(a);
   if(!startsOnly&&!isPort(b)){
    mark(b);
    if(a.length===2&&(dist(a,b)<.25||dist(a,b)>pieceLength(o)+.000001))error||='超出片长'
   }
   const p={...o,a,b};
   if(detach){delete p.order;delete p.lift}
   changes.set(o.id,p)
  }
  let preview=null;
  if(!error&&!startsOnly&&check){
   preview=geometry(checkParts.map(o=>changes.get(o.id)||o));
   for(const o of preview.values())if(o.k<7&&(!Number.isFinite(o.span)||o.len<.25||o.span>pieceLength(o)+.000001)){
    error=ids.has(o.id)?'超出片长':'关联上片够不到，请换孔';break
   }
  }
  return {error,changes,marks,preview,startsOnly}
 }
 return {proposal,seed,parallel,detach,fixed,moved,follows,ids,occ,geo}
}
function moveScope(whole,parallel=false){
 const q=find(moving);
 if(!q)return;
 const initial=moveUI.direct;
 group=whole&&moveUI.count>1;moveUI.end=null;moveUI.direct=null;
 if(initial){flip=q.inv;tool=q.k}
 anchor=null;slotMode=false;portFilter='both';hover=null;stage=null;sym=1;
 if(!moveUI.detach&&q.a.length===3){slotMode=true;anchor=q.a}
 moveUI.plan=group?movePlan(q,parallel&&!moveUI.detach,moveUI.detach):null;
 if(group&&!parallel&&initial?.end==='b')anchor=q.a;
 if(group){tool=q.k;flip=q.inv;paint=q.color;inkAlpha=q.alpha??doc.alpha??1}
 resetView();
 if(group&&!parallel){
  const g=moveUI.plan.geo,targets=[...moveUI.plan.follows].flatMap(id=>{const q=g.get(id);return [q.start,q.end]});
  const xs=targets.map(p=>p[0]),ys=targets.map(p=>p[1]);
  const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
  const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))+7;
  zoom=clamp(Math.max(doc.size,nRows(doc))/span,1,4.5);
  if(zoom>1){update(false);draw();pan=[-cx*layer.unit,cy*layer.unit]}
 }
 update(false);
 if(!group&&Math.max(doc.size,nRows(doc))>13){
  zoom=1.85;draw();
  const [x,y]=geometry(doc.parts).get(q.id).start;
  pan=[-x*layer.unit,y*layer.unit];redraw()
 }
}
function moveDock(btn){
 const {count,plan,detach}=moveUI;
 let html='';
 if(count>1)html=btn('moveOne','单片','',!group?'on':'')+btn('moveAll','整组 ×'+count,'',group?'on':'')+'<i></i>';
 if(moveUI.direct&&tool<7)html+=btn('moveBoth','重选两端');
 if(!moveUI.direct&&anchor&&!isSetMove()&&isPort(anchor))html+=btn('reselect','重选起孔');
 if(isSetMove()&&!detach)html+=btn('moveSync','同步改孔','',!plan.parallel?'on':'')+btn('moveShift',plan.fixed?'同向移孔':'平移','',plan.parallel?'on':'')+'<i></i>';
 if(isSetMove()&&!plan.parallel&&!plan.fixed)html+=btn('moveStart',anchor?'重选':'沿用起孔','','',anchor?'重新选择起孔':'保留这组原有起孔，只改末端');
 html+=btn('cancelMove','取消');
 if(isSetMove())html+=btn('moveApply','确认','','on','确认整组改孔');
 return html
}
function groupTest(p,check=true){
 const m=moveUI.plan;
 if(m.fixed)return m.proposal(null,p,check);
 if(m.parallel||!anchor)return m.proposal(p,null,check);
 return m.proposal(anchor,p,check)
}
function groupChoices(){
 const {occ,geo,fixed,parallel,seed}=moveUI.plan,box=boardBounds(doc),points=[];
 const a=fixed?geo.get(seed.id).start:anchor;
 const cache=moveUI.points;
 if(cache&&cache.anchor===anchor&&cache.plan===moveUI.plan)return cache.result;
 for(let y=box.b;y<=box.t;y++)for(let x=box.l;x<=box.r;x++){
  const p=[x,y];if(!fitsPanel(doc,p))continue;const occupied=occ.has(p.join());
  let issue=occupied?'这个孔已占用':'';
  if(!issue&&a&&!parallel&&dist(p,a)>pieceLength(seed)+.000001)issue='超出片长';
  if(!issue)issue=groupTest(p,!parallel||fixed).error;
  points.push({p,valid:!issue,issue,occupied})
 }
 const result={points,slots:[],gs:geo,a,occ};moveUI.points={plan:moveUI.plan,anchor,result};return result
}
function setMoveTarget(p){
 const target=p.map(Math.round),trial=groupTest(target);
 hover=null;
 if(trial.error){moveUI.end=null;msg(trial.error);redraw();return}
 if(trial.startsOnly){anchor=target;stage=null;update(false)}
 else{moveUI.end=target;redraw()}
}
function drawSetMove(ctx,dot){
 const m=moveUI.plan,ref=m.seed,focus=m.fixed?ref.b:ref.a;
 const pt=moveUI.end||hover?.map(Math.round),v=pt&&groupTest(pt);
 const xy=focus.length===3?m.geo.get(ref.id).start:focus;
 ctx.save();
 for(const id of m.ids){
  const item=m.geo.get(id);ctx.lineWidth=id===ref.id?.105:.06;
  ctx.strokeStyle=id===ref.id?'#703daf':'#9e7dc7';ctx.stroke(piecePath(item,projection(false)).p)
 }
 if(!anchor&&!m.fixed)dot(xy,.34,'#8951bb');
 if(anchor&&!m.fixed)for(const q of m.proposal(anchor,null).marks)dot(q,.29,'#9b63cc');
 if(m.fixed)for(const id of m.ids)dot(m.geo.get(id).start,.3,'#9b63cc');
 if(v){
  if(v.preview&&!v.error){
   for(const o of paintStack(v.preview)){
    if(!m.follows.has(o.id))continue;
    const path=piecePath(o,projection(false)).p;
    ctx.fillStyle=o.color;ctx.globalAlpha=.93*(o.alpha??doc.alpha??1);ctx.fill(path,'evenodd');
    ctx.globalAlpha=1;ctx.lineWidth=.049;ctx.strokeStyle='#5c466d';ctx.stroke(path)
   }
  }
  for(const q of v.marks)dot(q,.26,v.error?'#d8475c':holeInk.focus);
  dot(pt,.32,v.error?'#d8475c':'#e99f31')
 }
 ctx.restore();ctx.setTransform(1,0,0,1,0,0);
 const ok=!!(moveUI.end&&v&&!v.error);
 el('moveApply').disabled=!ok;
 let hint=m.parallel?(m.fixed?'点一个新落孔，整组末端同向移动':'点紫色起孔的新位置，连同上片一起平移'):
 m.fixed?'保留下片连接，点雾蓝孔同步改末端':anchor?'点雾蓝孔，预览整组末端':'选一片的起孔，其他花瓣按各自朝向同步';
 if(v?.error&&moveUI.end)hint=v.error+'，请换孔';
 if(ok)hint='预览 '+m.ids.size+' 片 · 可继续点孔调整，或确认';
 $('#hint').textContent=hint
}
function acceptSetMove(){
 if(!isSetMove()||!moveUI.end)return;
 const trial=groupTest(moveUI.end);
 if(trial.error||trial.startsOnly){msg(trial.error||'请先选孔');return}
 const next=doc.parts.map(o=>trial.changes.get(o.id)||o);
 if(!validArt(next)){msg('有孔位冲突，保留原位置');return}
 const n=moveUI.count;
 if(moveUI.back){finishDirect(next);msg('已更新整组 '+n+' 片');return}
 mode='view';remember();doc.parts=next;doc.form=null;cancel();resetView();pick(find(selected));group=true;flash();update();
 msg('已更新整组 '+n+' 片')
}
function dragTogether(o){
 return group&&!isPort(o.b)&&o.k<7&&o.group===current()?.group&&doc.parts.some(t=>t.id!==o.id&&t.group===o.group)
}
function dragSet(o,delta,commit){
 const vec=[Math.round(delta[0]/layer.unit),-Math.round(delta[1]/layer.unit)];
 const m=movePlan(o,true),res=m.fixed?m.proposal(null,add(o.b,vec)):m.proposal(add(o.a,vec),null);
 if(!commit){
  const c=cv.getContext('2d');c.save();c.setTransform(layer.unit,0,0,layer.unit,layer.dx,layer.dy);
  for(const id of m.moved){
   const piece=res.preview?.get(id)||m.geo.get(id);
   c.save();if(!res.preview)c.translate(vec[0],-vec[1]);
   const path=piecePath(piece,projection(false)).p;
   c.globalAlpha=.87;c.fillStyle=res.error?'#ec7287':piece.color;c.fill(path,'evenodd');
   c.lineWidth=.05;c.strokeStyle=res.error?'#c63147':'#8c63ac';c.stroke(path);c.restore()
  }
  c.restore();return
 }
 if(res.error){msg(res.error+'，整组未移动');return}
 if(vec.every(t=>t===0))return;
 const next=doc.parts.map(t=>res.changes.get(t.id)||t);
 if(!validArt(next)){msg('有孔位冲突，整组未移动');return}
 remember();doc.parts=next;doc.form=null;pick(find(o.id));group=true;flash();update()
}

// Clicking an existing attachment edits its owner, not the petal below it.
function mountOwner(ref){
 if(!ref)return;
 const key=ref.join();
 for(const o of doc.parts){
  if(o.k>=7){
   if(!isPort(ref)&&ref[1]===o.a[1]&&Math.abs(ref[0]-o.a[0])===1)
    return {o,offset:o.a[0]-ref[0],end:'heart'}
  }else for(const end of ['a','b'])if(o[end].join()===key)return {o,end}
 }
}
function readyToEdit(){
 return !moving&&!anchor&&!pendingEnd&&!pickingCenter&&!radialSeed&&sym===1
}
function startDirect(ref){
 const owner=mountOwner(ref);
 if(!owner)return;
 const {o,end,offset}=owner,grid=mode==='grid';
 const back={grid,zoom,pan:pan.slice(),tool,flip,selected,inkAlpha,paint,group,libraryUnit,tilt,portFilter};
 cancel();mode='grid';sym=1;pick(o);moving=o.id;group=false;
 moveUI={back,count:o.k<7&&!isPort(o.b)?doc.parts.filter(q=>q.group===o.group).length:1,
  direct:{end,offset,ref}};
 anchor=end==='heart'?null:o[end==='a'?'b':'a'];
 slotMode=isPort(anchor);flip=end==='a'?!o.inv:o.inv;
 if(!grid)resetView();
 update(false);draw();
 if(!grid||holePitch()<17)focusHoles(resolveMount(ref,stage.gs),true)
}
function finishDirect(next=null){
 const state=moveUI.back;
 if(next){
  const old=selected;
  selected=state.selected;group=state.group;mode=state.grid?'grid':'view';remember();selected=old;
  doc.parts=next;doc.form=null
 }
 cancel();mode=state.grid?'grid':'view';group=state.group;
 tilt=state.tilt;zoom=state.zoom;pan=state.pan;
 if(state.grid){
  selected=state.selected;tool=state.tool;flip=state.flip;inkAlpha=state.inkAlpha;
  paint=state.paint;libraryUnit=state.libraryUnit;portFilter=state.portFilter
 }else pick(find(selected));
 update(!!next)
}
function directTarget(p){
 const {end,offset,ref}=moveUI.direct,o=find(moving);
 if(ref.join()===p.join()){finishDirect();return}
 const changed={...o};
 if(end==='heart')changed.a=add(p,[offset,0]);
 else changed[end]=p;
 // The file format stores a single petal mount as the first endpoint.
 const reverse=end!=='heart'&&!isPort(changed.a)&&isPort(changed.b);
 if(reverse){[changed.a,changed.b]=[changed.b,changed.a];changed.inv=!o.inv}
 if(supports(changed).length!==supports(o).length){delete changed.order;delete changed.lift;changed.group=newGroup()}
 const swapIndex=r=>isPort(r)&&r[0]===o.id?[r[0],namedHoles(o.k)?r[1]:F[o.k].length-1-r[1],1]:r;
 const next=dependencyOrder(doc.parts.map(q=>q===o?changed:reverse&&onPetal(q,o.id)?
  {...q,a:swapIndex(q.a),b:swapIndex(q.b)}:q));
 if(!next||!validArt(next)||!plateAnchors([changed]).every(boardRange)){
  msg('相连的插片无法扣到这里，请换一个孔');return
 }
 finishDirect(next)
}
function cancelMoving(){
 if(moveUI?.back)finishDirect();
 else go('view')
}
