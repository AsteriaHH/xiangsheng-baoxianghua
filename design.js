'use strict';
let pivot=[0,0],pickingCenter=false,pendingEnd=null,radialSeed=null,lastRepeat=6,selectBase=null;
function repeated(p,j,n=sym,center=pivot){
 if(!j||n===1)return p.slice(0,2);
 const rad=2*Math.PI*j/n,c=Math.cos(rad),s=Math.sin(rad),x=p[0]-center[0],y=p[1]-center[1];
 const round=t=>Math.sign(t)*Math.floor(Math.abs(t)+.50000001);
 return [center[0]+round(x*c-y*s),center[1]+round(x*s+y*c)]
}
function pointStatus(p,a,k,n,occ,upper=false,seed=false){
 let temp=new Set(),bad=[],pairs=[];
 for(let j=0;j<n;j++){
  const b=repeated(p,j,n),h=a?(upper?a:repeated(a,j,n)):null;let issue='';
  const tested=h&&!upper?[h,b]:[b];
  for(const q of tested){
   if(!boardRange(q))issue=withinPlate(doc,q)?'落在封孔处':'超出底板';
   else if(temp.has(q.join())||occ.has(q.join()))issue='孔位重合';
   temp.add(q.join())
  }
  if(h){
   let d=dist(h,b);if(d<.25)issue='两端重合';
   else if(Math.hypot(d,(h[2]??.12)-.12)>activeLength(k)+1e-6)issue='超出片长'
  }
  if(issue)bad.push({p:b,issue});pairs.push({a:h,b,issue})
 }
 return {ok:!bad.length,bad,pairs}
}
function clearPattern(){pendingEnd=null;radialSeed=null;pickingCenter=false;selectBase=null}
let pivotKind=0,pivotHeart=null;
function syncPivot(){
 if(sym<=1||pivotKind!==2)return;
 const focus=doc.parts.find(o=>o.k>=7&&o.id===pivotHeart);
 if(focus)pivot=focus.a.slice();
 else{sym=1;pivotKind=0;pivot=[0,0];pivotHeart=null;clearPattern();anchor=null}
}
function openRepeat(useExisting=false){
 const o=useExisting?current():null;
 if(o&&(o.k>=7||o.a.length!==2)){msg('请选择一片直接扣在底板上的花瓣');return}
 const hearts=doc.parts.filter(o=>o.k>=7),ref=o||current();
 let n=useExisting?lastRepeat:sym,kind=sym>1?pivotKind:0;
 let choice=hearts.find(c=>c.id===pivotHeart&&kind===2)||hearts.find(c=>c.id===ref?.id)||
   hearts.find(c=>c.unitId&&c.unitId===ref?.unitId)||hearts.slice().sort((a,b)=>dist(a.a,ref?.b||[0,0])-dist(b.a,ref?.b||[0,0]))[0];
 if(!choice&&kind===2)kind=0;
 const nums=[1,2,3,4,5,6,7,8,9,10,12,14,16];
 dialog('放射排列','<p class="descrip">'+(o?'用「'+names[o.k]+'」作第一片，保留颜色、朝向和长度。':'选好瓣数和中心后，给第一片点两个孔，预览整圈。')+'</p>'+
 '<div class="repeatOpts">'+nums.map(v=>'<button data-num="'+v+'">'+(v===1?'单片':v+' 瓣')+'</button>').join('')+'</div>'+
 '<div class="centerChoices"><b>放射中心</b><div class="pivotRow"><button data-center="0">板中心</button><button data-center="1">自选中心</button><button data-center="2">花心为中心</button></div>'+
 '<p id="centerDescription"></p><div id="heartMap" hidden><canvas width="700" height="700" aria-label="点选作为放射中心的花心"></canvas><select id="selectHeart" aria-label="选择花心">'+hearts.map((c,i)=>'<option value="'+c.id+'">第 '+(i+1)+' 枚 · '+names[c.k]+' · '+positionName(c.a)+'</option>').join('')+'</select></div></div>'+
 '<p id="repeatSummary"></p><div class="actions"><button class="outlined" data-act="close">取消</button><button id="repeatGo" class="primary"></button></div>');
 let map=null;
 const canvas=$('#heartMap canvas');
 function upd(){
  all('[data-num]').forEach(b=>{b.classList.toggle('on',n===+b.dataset.num);b.setAttribute('aria-pressed',String(n===+b.dataset.num))});
  all('[data-center]').forEach(b=>{
   const i=+b.dataset.center;
   b.disabled=i===2&&!choice;
   b.classList.toggle('on',kind===i&&n>1);b.setAttribute('aria-pressed',String(kind===i&&n>1))
  });
  $('#heartMap').hidden=kind!==2||hearts.length<2||n===1;
  if(!$('#heartMap').hidden){
   $('#selectHeart').value=choice.id;
   map=render(canvas,doc,{base:true,fit:.92,fine:false});
   const c=canvas.getContext('2d');
   for(const h of hearts){
    const on=h===choice,r=clamp(map.unit*1.7,10,34),x=map.dx+map.unit*h.a[0],y=map.dy-map.unit*h.a[1];
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=on?'#7447aa':'#ffffffea';c.fill();
    c.lineWidth=4;c.strokeStyle=on?'#fff':'#754fa0';c.stroke();
    if(on){c.strokeStyle='#754fa0';c.lineWidth=4;c.beginPath();c.arc(x,y,r+6,0,2*Math.PI);c.stroke()}
    c.font='bold '+Math.round(r*1.2)+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=on?'white':'#684290';c.fillText(hearts.indexOf(h)+1,x,y)
   }
  }
  $('#centerDescription').textContent=kind===2&&n>1?(hearts.length>1?'点选一枚花心，紫圈标出当前中心。':'已选「'+names[choice.k]+'」 · '+positionName(choice.a)):kind===1&&n>1?'接下来点一个孔作为中心，不占用该孔。':!choice?'放入花心后，可直接选它作为中心。':'';
  $('#repeatGo').textContent=n===1?'使用单片':kind===1?'去点中心':o?'预览整圈':'开始选孔';
  $('#repeatSummary').textContent=n===1?'当前为单片。选择中心时默认使用 '+lastRepeat+' 瓣，瓣数可再改。':('每隔 '+Number((360/n).toFixed(1))+'° 排列，按最近的孔位对齐。')
 }
 all('[data-num]').forEach(b=>b.onclick=()=>{n=+b.dataset.num;upd()});
 all('[data-center]').forEach(b=>b.onclick=()=>{kind=+b.dataset.center;if(n===1)n=lastRepeat;upd()});
 $('#selectHeart').onchange=e=>{choice=hearts.find(c=>c.id===+e.target.value);upd()};
 canvas.onclick=e=>{
  const box=canvas.getBoundingClientRect();
  const p=[((e.clientX-box.left)*canvas.width/box.width-map.dx)/map.unit,(map.dy-(e.clientY-box.top)*canvas.height/box.height)/map.unit];
  choice=hearts.slice().sort((a,b)=>dist(a.a,p)-dist(b.a,p))[0];upd()
 };
 $('#repeatGo').onclick=()=>{
  modal.close();cancel();sym=n;resetView();
  if(n>1)lastRepeat=n;
  pivotKind=n===1?0:kind;pivotHeart=pivotKind===2?choice.id:null;
  pivot=pivotKind===2?choice.a.slice():[0,0];
  if(n===1&&o){go('view');return}
  mode='grid';pickingCenter=n>1&&kind===1;
  if(o){radialSeed=o.id;anchor=o.a.slice();pendingEnd=o.b.slice();pick(o)}
  update(false)
 };upd()
}
function confirmRing(){
 if(!pendingEnd||!anchor||pickingCenter)return;
 let q=pendingEnd;
 let opts=layoutChoices(),pt=opts.points.find(v=>v.p.join()===q.join());
 if(!pt?.valid){msg('还有冲突，换一个落点或放射中心');return}
 place(q,true)
}
function beginMove(o,detach=false,whole=group&&o?.group===current()?.group){
 if(!o)return;
 cancel();resetView();pick(o);mode='grid';sym=1;moving=o.id;
 moveUI={detach,count:o.k<7&&!isPort(o.b)?doc.parts.filter(q=>q.group===o.group).length:1};
 moveScope(whole)
}
function chooseLayer(){
 const o=current();if(!o||o.k>=7)return;
 const mount=supports(o)[0],lower=mount?find(mount[0]):null;
 let children=doc.parts.filter(q=>onPetal(q,o.id));
 let other=lower||children[0]||doc.parts.find(q=>q.k<7&&q.id!==o.id),top=!!lower,slot=mount?.[1]??(children.length?supports(children[0]).find(p=>p[0]===o.id)[1]:0);
 const idx=q=>doc.parts.indexOf(q)+1;
 const part=q=>'<span class="chip" style="background:'+q.color+'"></span>'+idx(q)+' · '+names[q.k];
 dialog('上下组合','<div class="chosenLayer">'+part(o)+'</div><div class="seg sortmode"><button id="lower">作为下片</button><button id="upper">作为上片</button></div><h3 id="partner"></h3><div class="partners">'+doc.parts.filter(q=>q.id!==o.id&&q.k<7).map(q=>'<button data-partner="'+q.id+'">'+part(q)+'</button>').join('')+'</div><div id="anchorChoice" class="seg"><button id="near">下片近孔</button><button id="far">下片远孔</button></div><div id="explain"></div><div class="actions pairActions"><button id="detach" class="outlined">改扣底板</button><button id="swap" class="outlined">互换上下</button><button id="bond" class="primary">组合</button></div><button id="newTop" class="outlined">添加一片新的上片</button>');
 const isLinked=(a,b)=>a&&b&&onPetal(a,b.id);
 function isAbove(a,b){const dep=new Set([b.id]);for(const p of doc.parts)if(supports(p).some(([id])=>dep.has(id)))dep.add(p.id);return dep.has(a.id)}
 function refresh(){
  $('#upper').classList.toggle('on',top);$('#lower').classList.toggle('on',!top);
  $('#partner').textContent=top?'选择下片':'选择上片';
  $('#detach').hidden=!lower;$('#newTop').disabled=F[o.k].every((_,j)=>taken(doc.parts).has([o.id,j,1].join()));
  const [hi,lo]=top?[o,other]:[other,o];
  const buttons=$('#anchorChoice');buttons.replaceChildren();
  if(lo){
   if(slot>=F[lo.k].length)slot=0;
   F[lo.k].forEach((_,j)=>{
    const b=document.createElement('button');b.id=['near','far'][j]||'mount'+j;
    b.textContent='下片'+portName(j,lo.k);b.classList.toggle('on',slot===j);b.onclick=()=>{slot=j;refresh()};buttons.append(b)
   })
  }
  all('[data-partner]').forEach(b=>b.classList.toggle('on',+b.dataset.partner===other?.id));
  $('#anchorChoice').hidden=!other;$('#bond').hidden=!other;
  $('#swap').hidden=!(isLinked(hi,lo)||isLinked(lo,hi));
  let note='先添加另一片花瓣，或直接加一片新的上片。',disabled=false;
  if(other){
   const end=isPort(hi.b)&&hi.b[0]===lo.id&&hi.a[0]!==lo.id?'b':'a';
   let busy=doc.parts.some(q=>supports(q).some(r=>(q!==hi||r!==hi[end])&&r[0]===lo.id&&r[1]===slot));
   if(isAbove(lo,hi)){note=isLinked(lo,hi)?'这两片目前顺序相反，点「互换上下」即可交换。':'请选择另一片，避免首尾相扣。';disabled=true}
   else if(busy){note='这个叠插孔已用，请换一个孔或另一片花瓣。';disabled=true}
   else note=idx(hi)+' 号在上，'+idx(lo)+' 号在下。上片一端扣下片，另一端保留原孔。'
  }
  $('#explain').textContent=note;$('#bond').disabled=disabled
 }
 $('#upper').onclick=()=>{top=true;refresh()};$('#lower').onclick=()=>{top=false;refresh()};
 all('[data-partner]').forEach(b=>b.onclick=()=>{other=find(+b.dataset.partner);refresh()});
 $('#detach').onclick=()=>{modal.close();beginMove(o,true)};
 $('#newTop').onclick=()=>{modal.close();stackFrom(o)};
 $('#swap').onclick=()=>{
  modal.close();exchange(o,other)
 };
 $('#bond').onclick=()=>{
  const [hi,lo]=top?[o,other]:[other,o];
  const end=hi.b?.[0]===lo.id&&isPort(hi.b)&&hi.a[0]!==lo.id?'b':'a';
  modal.close();remember();
  hi[end]=[lo.id,slot,1];hi.group=newGroup();doc.form=null;
  const done=new Set(),sorted=[];
  while(sorted.length<doc.parts.length){
   let q=doc.parts.find(u=>!done.has(u.id)&&(supports(u).every(([id])=>done.has(id))));
   if(!q){doc=stack.pop().doc;msg('组合有冲突，保留现有花形');return}
   done.add(q.id);sorted.push(q)
  }
  doc.parts=sorted;hi.order=Math.max(...paintStack(geometry(sorted)).map(q=>q.order??q.level))+.01;hi.lift=0;group=false;repair();pick(find(hi.id));flash();update()
 };
 refresh();
 const active=$('.partners .on');if(active)active.parentElement.scrollTop=active.offsetTop-active.parentElement.offsetTop
}
function newGroup(){return Math.max(0,...doc.parts.map(o=>o.group))+1}
function poseMove(o,delta){
 if(isPort(o.b)){msg('两端都扣在花瓣上，请点「移位」重新选孔');return}
 if(dragTogether(o)){dragSet(o,delta,true);return}
 const x=Math.round(delta[0]/layer.unit),y=-Math.round(delta[1]/layer.unit);
 if(x===0&&y===0)return;
 const vec=[x,y],a=o.a.length===3?o.a:add(o.a,vec),b=o.b?add(o.b,vec):null;
 let free=doc.parts.filter(q=>q.id!==o.id),occ=taken(free);
 const pts=b?[b,...(a.length===3?[]:[a])]:axis.map(d=>add(a,d));
 if(pts.some(p=>!boardRange(p)||occ.has(p.join()))||!b&&free.some(q=>q.k>=7&&dist(q.a,a)<.01)){msg('落点已用或超出底板，换个位置试试');return}
 if(a.length===3){
  let h=layer.geo.get(a[0]).holes[a[1]];
  if(dist(h,b)<.25||Math.hypot(dist(h,b),h[2]-.12)>pieceLength(o)+1e-6){msg('上片仍扣在下片上，请在片长内移动');return}
 }
 remember();o.a=a;o.b=b;doc.form=null;pick(o);group=false;repair();flash();update()
}
// Respect manual layer ordering except where a real attachment fixes the order.
function paintStack(geo){
 const sorted=[...geo.values()].sort((a,b)=>(a.order??a.level)-(b.order??b.level)||a.id-b.id);
 const placed=new Set(),result=[];
 function insert(o){
  if(placed.has(o.id))return;
  placed.add(o.id);
  for(const [id] of supports(o))insert(geo.get(id));
  result.push(o)
 }
 sorted.forEach(insert);return result
}
function touching(geo,selected){
 const o=geo.get(selected);if(!o)return [];
 const project=projection(false),baseShape=piecePath(o,project),[x,y,u,v]=bounds(baseShape.points);
 const c=document.createElement('canvas');c.width=c.height=86;
 const ctx=c.getContext('2d',{willReadFrequently:true}),zoom=80/Math.max(u-x,v-y,.01);
 ctx.setTransform(zoom,0,0,zoom,2-x*zoom,2-y*zoom);
 ctx.fill(baseShape.p,'evenodd');
 const left=ctx.getImageData(0,0,86,86).data;
 return paintStack(geo).filter(q=>{
  if(q.id===o.id||onPetal(q,o.id)||onPetal(o,q.id))return true;
  const info=piecePath(q,project),[l,t,r,b]=bounds(info.points);
  if(l>u||t>v||r<x||b<y)return false;
  ctx.clearRect(x-5,y-5,u-x+10,v-y+10);ctx.fill(info.p,'evenodd');
  const right=ctx.getImageData(0,0,86,86).data;
  let hit=0;for(let i=3;i<left.length;i+=4)if(left[i]>100&&right[i]>90&&++hit>3)return true;
  return false
 }).reverse()
}
let pileIds=[],pileKey='';
function mateOf(o){
 if(!o||o.k>=7)return null;
 const mount=supports(o)[0];
 return mount?find(mount[0]):doc.parts.find(q=>onPetal(q,o.id))
}
// Swap the pieces in their mounting seats atomically. Port references belong to
// the seat, never to the old silhouette. Recompute all downstream arcs first.
function exchange(a,b,whole=false){
 if(!a||!b)return;
 const pairs=whole?affected().map(o=>[o,mateOf(o)]):[[a,b]];
 const next=copy(doc.parts),byId=new Map(next.map(o=>[o.id,o])),used=new Set();
 let gid=newGroup();
 for(const [p,q] of pairs){
  if(!q||used.has(p.id)||used.has(q.id))continue;
  const x=byId.get(p.id),y=byId.get(q.id);
  if(!onPetal(x,y.id)&&!onPetal(y,x.id))continue;
  for(const key of ['k','inv','color','role','alpha','scale','unitRole']){
   const v=x[key];x[key]=y[key];y[key]=v
  }
  for(const o of [x,y]){
   used.add(o.id);delete o.lift;delete o.order;
   if(!whole)o.group=gid++
  }
 }
 if(!used.size)return;
 // Preserve the chosen slit even when the short piece now needs a nearer board hole.
 if(next.some(o=>supports(o).some(([id,j])=>!F[byId.get(id).k]?.[j]))){msg('对调后缺少正在使用的插孔，已保留原组合');return}
 const blocked=taken(next);let moved=0;
 const posed=new Map();
 for(const o of next){
  geometry([o],posed);
  if(o.k>=7)continue;
  if(!used.has(o.id)&&!supports(o).some(([id])=>used.has(id)))continue;
  used.add(o.id);
  const g=posed.get(o.id),length=pieceLength(o);
  if(g.span<=length+1e-6&&g.len>=.25)continue;
  let best=null,score=Infinity;
  if(!isPort(o.b)){
   const from=g.coord(0),r=Math.ceil(length);
   for(let x=Math.round(from[0])-r;x<=Math.round(from[0])+r;x++)for(let y=Math.round(from[1])-r;y<=Math.round(from[1])+r;y++){
    const p=[x,y],d=dist(from,p);
    if(d<.25||Math.hypot(d,from[2]-.12)>length+1e-6||blocked.has(p.join())||!boardRange(p))continue;
    const cos=((x-from[0])*(o.b[0]-from[0])+(y-from[1])*(o.b[1]-from[1]))/(d*g.len);
    const cost=dist(p,o.b)+2*(1-cos);
    if(cost<score){best=p;score=cost}
   }
  }
  if(!best){msg('对调后够不到原孔，已保留原搭配。请先移位');return}
  blocked.delete(o.b.join());o.b=best;blocked.add(best.join());geometry([o],posed);moved++
 }
 if(!validArt(next)){msg('对调会使连接失效，已保留原搭配');return}
 remember();doc.parts=next;group=whole;doc.form=null;pick(find(b.id));flash();update();
 if(moved)msg('已保留花瓣孔，就近调整了 '+moved+' 个底板落点')
}
function quickSwap(){
 const one=current(),other=mateOf(one);
 if(other)exchange(one,other,group)
}
function stackStrip(){
 const strip=$('#pile');strip.hidden=mode==='grid'||!current()||doc.parts.length<2;
 if(strip.hidden){pileKey='';return}
 let key=selected+'_'+group+JSON.stringify(doc.parts);
 if(key===pileKey)return;
 pileKey=key;
 const geo=geometry(doc.parts);
 const peers=touching(geo,selected);
 pileIds=peers.map(q=>q.id);
 let body='<button data-act="raise" title="将所选移到最上层">压到上面</button><i></i>';
 if(peers.length>1)body+='<small>上</small><div class="overlaps">'+peers.map(o=>'<button data-overlap="'+o.id+'" class="'+(o.id===selected?'active':'')+'" title="'+names[o.k]+' · 点选或拖动换层" aria-label="选择'+names[o.k]+' '+o.id+'"><canvas width="70" height="70"></canvas></button>').join('')+'</div><small>下</small>';
 else body+='<small>当前无重叠</small>';
 body+='<i></i><button data-act="lower" title="将所选移到最下层">移到下面</button>';
 if(mateOf(current()))body+='<i></i><button data-act="quickSwap" title="交换叠插的两片">对调</button>';
 strip.innerHTML=body;
 let set=new Set(affected().map(q=>q.id));
 el('raise').disabled=peers.length===1||set.has(peers[0].id);
 el('lower').disabled=peers.length===1||set.has(peers.at(-1).id);
 for(let btn of strip.querySelectorAll('[data-overlap]')){
  const o=geo.get(+btn.dataset.overlap),cv=btn.querySelector('canvas'),c=cv.getContext('2d');
  const {p,points}=piecePath(o,projection(false)),[x,y,u,v]=bounds(points);
  c.translate(35,35);let z=60/Math.max(.2,u-x,v-y);c.scale(z,z);c.translate(-(u+x)/2,-(v+y)/2);
  c.fillStyle=o.color;c.strokeStyle=tint(o.color,.73);c.lineWidth=1.5/z;c.stroke(p);c.fill(p,'evenodd');
  btn.onclick=e=>{if(!e.detail){pick(find(o.id));group=false;flash();update(false)}};btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);btn.classList.add('dragging')};
  btn.onpointerup=e=>{
   btn.classList.remove('dragging');
   let peer=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-overlap]');
   pick(find(o.id));group=false;
   if(peer&&peer!==btn){reorder('at',+peer.dataset.overlap);return}
   flash();update(false)
  };
  btn.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){pick(find(o.id));group=false;flash();update(false)}}
 }
 const bar=strip.querySelector('.overlaps');if(bar)bar.scrollLeft=Math.max(0,bar.querySelector('.active').offsetLeft-bar.clientWidth/2+18)
}
function reorder(where,target){
 if(!current())return;
 const geo=geometry(doc.parts),ids=paintStack(geo).map(o=>o.id);
 const sel=new Set(affected().map(q=>q.id)),picked=ids.filter(id=>sel.has(id)),rest=ids.filter(id=>!sel.has(id));
 let order;
 if(where==='at'){
  let i=ids.indexOf(target);
  order=rest.slice();order.splice(i,0,...picked)
 }else order=where==='raise'?rest.concat(picked):picked.concat(rest);
 // A cosmetic reorder must never put the supporting petal on top of its insert.
 const pos=new Map(order.map((id,i)=>[id,i]));
 for(const o of doc.parts)for(const [id] of supports(o))if(pos.get(id)>pos.get(o.id)){
  const q=sel.has(id)?find(id):o,other=q===o?find(id):o;
  if(group&&mateOf(q)===other&&mateOf(current())&&onPetal(current(),mateOf(current()).id)===onPetal(q,other.id))quickSwap();
  else if(!group&&q===current())exchange(q,other);
  else{msg('这两层已相扣，请选中相连的花瓣后点「对调」');update(false)}
  return
 }
 remember();
 order.forEach((id,i)=>{find(id).order=(i+1)*.001});
 // Preserve the two attachment points. Only the visual clearance over the span changes.
 for(const id of picked){
  const o=find(id),up=where==='raise'||(where==='at'&&order.indexOf(id)>ids.indexOf(id));
  o.lift=up?.74:-.5
 }
 hot=[];update()
}
