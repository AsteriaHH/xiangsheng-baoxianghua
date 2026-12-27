'use strict';
const unitLabels=['花心','主瓣单元','辅饰单元'];
const unitOf=o=>o.k>=7?0:o.unitRole??(o.a.length===3?2:1);
let libraryUnit=1;
function chooseUnit(u){
 if((isCenter(tool)?0:libraryUnit)===u)return;
 const keep=mode==='grid'&&tool<7&&u>0&&!moving&&!radialSeed;
 if(!keep)cancel();
 if(mode==='view'){
  const other=doc.parts.find(o=>unitOf(o)===u);
  if(other){pick(other);flash();update(false);return}
 }
 libraryUnit=u;
 if(!keep){tool=[7,0,1][u];flip=false}
 go('grid')
}
function unitsMenu(){
 const trial=copy(doc);
 let index=current()?unitOf(current()):1,dirty=false;
 dialog('花形拆分','<div class="unitCards">'+unitLabels.map((label,i)=>'<button data-unit="'+i+'"><canvas width="352" height="352"></canvas><b>'+label+'</b><span></span></button>').join('')+'</div>'+
 '<div class="unitTools"><b id="unitName"></b><label class="custom" id="unitInks"><input type="color" id="unitInk"><span class="wheel"></span>整类换色</label></div>'+
 '<div id="unitRows"></div><p class="note" id="unitNote"></p><div class="actions"><button data-act="close" class="outlined">取消</button><button class="primary" id="unitSave">完成</button></div>');
 function sync(){
  const list=trial.parts.filter(o=>unitOf(o)===index);
  all('[data-unit]').forEach((b,i)=>{
   b.classList.toggle('on',index===i);b.setAttribute('aria-pressed',String(index===i));
   const n=trial.parts.filter(o=>unitOf(o)===i).length;
   b.querySelector('span').textContent=n+(i?' 片':' 枚');
   render(b.querySelector('canvas'),trial,{onlyUnit:i,fit:.92,fine:trial.parts.length<80})
  });
  $('#unitName').textContent=unitLabels[index];$('#unitInks').hidden=!list.length;
  $('#unitInk').value=list[0]?.color||'#ffffff';
  const rows=new Map();
  for(const o of list){
   const k=o.group+'/'+o.k;
   if(!rows.has(k))rows.set(k,[]);
   rows.get(k).push(o)
  }
  const groups=[...rows.values()];
  $('#unitRows').innerHTML=groups.map(([o,...rest],i)=>'<div><button data-usegroup="'+i+'"><span class="dot" style="background:'+o.color+'"></span>'+names[o.k]+' × '+(1+rest.length)+'</button>'+(index?'<button class="text" data-reclass="'+i+'">改为'+(index===1?'辅饰':'主瓣')+'</button>':'')+'</div>').join('');
  $('#unitNote').textContent=list.length?(index?'按组归类，不改变扣孔或压叠。点名称回到画布选中这组。':'花心可用作放射中心。点名称回到画布选中花心。'):'还没有'+unitLabels[index]+'，可从插片库添加。';
  all('[data-reclass]').forEach(b=>b.onclick=()=>{for(const item of groups[+b.dataset.reclass])item.unitRole=3-index;dirty=true;sync()});
  all('[data-usegroup]').forEach(b=>b.onclick=()=>apply(groups[+b.dataset.usegroup][0].id))
 }
 function apply(id){
  modal.close();
  if(dirty){remember();doc=trial}
  if(id){cancel();mode='view';group=true;resetView();pick(find(id));flash()}
  else if(mode==='view')pick(current());
  update(dirty)
 }
 $('#unitInk').oninput=e=>{
  for(const o of trial.parts)if(unitOf(o)===index)o.color=e.target.value;
  trial.pal=-1;dirty=true;sync()
 };
 all('[data-unit]').forEach(b=>b.onclick=()=>{index=+b.dataset.unit;sync()});
 $('#unitSave').onclick=()=>apply();sync()
}
// Work in the local coordinate system of each flower. Preserve the direction of
// the two fasteners and never release an overlay from the slot of its parent.
function tidyFlowers(options){
 const out=copy(doc),allParts=out.parts,baseGeo=geometry(doc.parts),byId=new Map(allParts.map(o=>[o.id,o]));
 const hearts=allParts.filter(o=>isCenter(o.k)),links=new Map(),rootMap=new Map(),sets=new Map();
 const occ=taken(allParts),twoPi=2*Math.PI;
 const median=a=>{a.sort((x,y)=>x-y);return (a[(a.length-1)>>1]+a[a.length>>1])/2};
 const normalize=t=>Math.atan2(Math.sin(t),Math.cos(t));
 const bearing=(p,c)=>Math.atan2(p[1]-c[1],p[0]-c[0]);
 const at=(c,t,r)=>[c[0]+Math.cos(t)*r,c[1]+Math.sin(t)*r];
 const medianAngle=(a,step=twoPi)=>{
  const wrap=t=>normalize(t*twoPi/step)*step/twoPi;
  let top=a[0],score=Infinity;
  for(const t of a){
   const err=a.reduce((s,v)=>s+Math.abs(wrap(v-t)),0);
   if(err<score){top=t;score=err}
  }
  return top+median(a.map(t=>wrap(t-top)))
 };
 for(const o of allParts){
  if(isCenter(o.k)){rootMap.set(o.id,o);continue}
  const g=baseGeo.get(o.id),mid=[(g.start[0]+o.b[0])/2,(g.start[1]+o.b[1])/2];
  let h;
  if(o.a.length===3){
   const id=o.a[0];if(!links.has(id))links.set(id,[]);links.get(id).push(o);h=rootMap.get(id)
  }else{
   if(o.unitId)h=hearts.find(v=>v.unitId===o.unitId);
   if(!h)for(const q of hearts)if(!h||dist(q.a,mid)<dist(h.a,mid))h=q
  }
  rootMap.set(o.id,h)
 }
 const seed=current(),focus=rootMap.get(seed?.id);
 for(const o of allParts){
  if(isCenter(o.k))continue;
  const h=rootMap.get(o.id),g=baseGeo.get(o.id);
  if(options.scope===0&&o.group!==seed?.group)continue;
  if(options.scope===1&&(!seed||seed.k!==o.k||unitOf(o)!==unitOf(seed)))continue;
  if(options.scope===2&&focus!==h)continue;
  const c=h?.a||out.coords?.[o.unitId-1]||(sym>1?pivot:[0,0]);
  const ra=dist(c,g.start),rb=dist(c,o.b),rev=ra>rb;
  const key=[h?.id??o.unitId??0,o.k,unitOf(o),g.level].join('/');
  if(!sets.has(key))sets.set(key,[]);
  sets.get(key).push({o,g,c,rev,ri:Math.min(ra,rb),ro:Math.max(ra,rb),a:bearing(g.start,c),b:bearing(o.b,c),theta:bearing(rev?g.start:o.b,c)})
 }
 // Limit each adjustment to nearby, open and unused grid points.
 function around(target,old){
  const list=[old];
  for(let x=Math.round(target[0])-1;x<=Math.round(target[0])+1;x++)for(let y=Math.round(target[1])-1;y<=Math.round(target[1])+1;y++){
   const p=[x,y];if(dist(p,old)<.1||occ.has(p.join())||!fitsPanel(out,p))continue;
   if(dist(target,p)<1.52)list.push(p)
  }
  return list
 }
 function family(o){
  const up=[];let parent=o;
  while(parent.a.length===3){parent=byId.get(parent.a[0]);up.unshift(parent)}
  const list=[o];for(const q of list)if(links.has(q.id))list.push(...links.get(q.id));
  return up.concat(list)
 }
 let count=0,blocked=0,items=0;
 for(const set of [...sets.values()].sort((a,b)=>a[0].g.level-b[0].g.level)){
  const n=set.length,step=twoPi/n,phase=medianAngle(set.map(v=>v.theta),step);
  const slots=set.map(v=>Math.round((v.theta-phase)/step));
  const balanced=n>=2&&new Set(slots.map(q=>(q%n+n)%n)).size===n&&set.every((v,i)=>Math.abs(normalize(v.theta-phase-step*slots[i]))<Math.min(.57,.47*step));
  const inner=median(set.map(v=>v.ri)),outer=median(set.map(v=>v.ro)),span=median(set.map(v=>v.g.len));
  const lean=medianAngle(set.map(v=>normalize((v.rev?v.b:v.a)-v.theta)));
  for(const [i,v] of set.entries()){
   const {o,g,c,rev}=v,attached=o.a.length===3,oldA=o.a,oldB=o.b;
   const deps=family(o),start=attached?geometry(deps).get(o.id).start:oldA;
   const end=o.b,aa=options.direction&&balanced?phase+slots[i]*step:v.theta;
   const targetAngle=options.direction?aa+(Math.abs(lean)>.105&&n>=3?lean:0):rev?v.b:v.a;
   const near=at(c,targetAngle,options.length?inner:v.ri),far=at(c,aa,options.length?outer:v.ro);
   let ta=rev?far:near,tb=rev?near:far;
   if(attached){
    ta=start;
    const aim=options.direction?bearing(tb,start):bearing(end,start);
    tb=at(start,aim,options.length?span:dist(start,end))
   }
   if(!attached)occ.delete(oldA.join());
   occ.delete(end.join());items++;
   const choices=[];
   for(const a of attached?[start]:around(ta,start))for(const b of around(tb,end)){
    const len=dist(a,b),reach=Math.hypot(len,(a[2]??.12)-.12);
    if(len<.25||reach>L[o.k]+1e-6)continue;
    const score=dist(ta,a)**2+dist(tb,b)**2+(options.length?.65*(len-span)**2:0)+.025*(dist(start,a)**2+dist(end,b)**2);
    choices.push({a,b,score})
   }
   choices.sort((a,b)=>a.score-b.score);
   let placed=false;
   for(const candidate of choices){
    o.a=attached?oldA:candidate.a;o.b=candidate.b;
    if(!links.has(o.id)||validArt(deps)){placed=true;break}
   }
   if(!placed){o.a=oldA;o.b=oldB}
   if(!attached)occ.add(o.a.join());occ.add(o.b.join());
   if(dist(oldA,o.a)>.01||dist(oldB,o.b)>.01)count++;
   else if(dist(tb,end)>1||!attached&&dist(ta,start)>1)blocked++
  }
 }
 if(!validArt(allParts)||plateAnchors(allParts).some(p=>!fitsPanel(out,p)))return {out:doc,count:0,items,invalid:true};
 if(count)out.form=null;
 return {out,count,items,blocked}
}
function tidyMenu(){
 const seed=current(),petal=seed&&seed.k<7;
 const opts={scope:petal?1:2,length:true,direction:true};
 let result,original=false;
 const scopes=['选中组','同款','这一朵','全部花'];
 if(!seed)opts.scope=3;
 const many=doc.parts.filter(o=>o.k>=7).length>1;
 dialog('规整花瓣','<div class="arrange regular"><div class="sample"><canvas width="880" height="880" id="tidyPreview"></canvas><div class="seg compare"><button id="seeOriginal">原样</button><button id="seeNew">规整后</button></div></div>'+
 '<div class="tighten"><h3>调整范围</h3><div class="molds '+(many?'depth':'plateTabs')+'">'+scopes.map((s,i)=>!many&&i===3&&seed?'':'<button data-tidy="'+i+'">'+s+'</button>').join('')+'</div><p id="tidyScope"></p>'+
 '<label><input type="checkbox" id="fixAngle" checked>对齐朝向与间距</label><label><input type="checkbox" id="fixSpan" checked>统一同款花瓣的跨度</label>'+
 '<p class="note">以各自的花心为中心，分开调整主瓣、辅饰和叠插层。保留原片型、颜色与上下关系。</p>'+
 '<p id="tidyResult" role="status"></p><div class="actions"><button class="outlined" data-act="close">取消</button><button class="primary" id="applyTidy">应用规整</button></div></div></div>',true);
 function preview(){
  $('#seeOriginal').classList.toggle('on',original);$('#seeNew').classList.toggle('on',!original);
  render($('#tidyPreview'),original?doc:result.out,{fit:.91,base:!!doc.fabric,fine:doc.parts.length<80})
 }
 function refresh(){
  for(const b of all('[data-tidy]')){
   const i=+b.dataset.tidy;b.disabled=i<=1&&!petal||i===2&&!seed;b.classList.toggle('on',i===opts.scope);
  }
  $('#tidyScope').textContent=opts.scope<2?names[seed.k]+' · '+unitLabels[unitOf(seed)]+(many&&opts.scope===1?' · 整幅面料':''):opts.scope===2&&many?'仅调整选中插片所在的花':'按同款分别调整';
  opts.direction=$('#fixAngle').checked;opts.length=$('#fixSpan').checked;original=false;
  result=opts.length||opts.direction?tidyFlowers(opts):{out:doc,count:0,items:0};
  $('#applyTidy').disabled=!result.count;
  $('#tidyResult').textContent=!opts.direction&&!opts.length?'请选择调整方式':result.invalid?'存在孔位冲突，已保留原作。':!result.items?'这个范围内没有花瓣。':result.count?'共 '+result.items+' 片，调整 '+result.count+' 片'+(result.blocked?'，另有 '+result.blocked+' 片没有合适的孔':''):result.blocked?'没有更合适的空孔，已保留原位。':'当前孔位已经规整';
  preview()
 }
 all('[data-tidy]').forEach(b=>b.onclick=()=>{opts.scope=+b.dataset.tidy;refresh()});
 $('#fixAngle').onchange=$('#fixSpan').onchange=refresh;
 $('#seeOriginal').onclick=()=>{original=true;preview()};$('#seeNew').onclick=()=>{original=false;preview()};
 $('#applyTidy').onclick=()=>{if(!result.count)return;remember();doc=result.out;cancel();mode='view';resetView();pick(current());modal.close();update();msg('已规整 '+result.count+' 片花瓣，可撤销')};
 refresh()
}

function stackFrom(o){
 if(!o||isCenter(o.k))return;
 cancel();resetView();mode='grid';activeTab='parts';sym=1;
 selectBase=o.id;slotMode=true;libraryUnit=2;tool=1;flip=false;
 if(o.k===1)tool=3;
 update(false)
}
function syncPorts(){
 const picker=$('#slotPicker'),select=$('#slotSource');
 picker.hidden=!(mode==='grid'&&slotMode&&!moving);
 if(picker.hidden)return;
 const occupied=taken(doc.parts);
 const list=doc.parts.filter(q=>q.k<7);
 const chosen=anchor?.length===3?anchor[0]:selectBase;
 const free=(q,j)=>!occupied.has([q.id,j,1].join());
 const pos=new Map(doc.parts.map((o,i)=>[o.id,i+1]));
 select.innerHTML='<option value="">全部花瓣 · 选下片</option>'+list.map(q=>'<option value="'+q.id+'">'+pos.get(q.id)+' · '+names[q.k]+' · '+(+free(q,0)+free(q,1))+' 孔可用</option>').join('');
 select.value=chosen||'';
 select.onchange=()=>{anchor=null;hover=null;selectBase=+select.value||null;resetView();update(false)};
 const parent=find(chosen);
 for(const [j,id] of ['#useNear','#useFar'].entries()){
  const b=$(id),locked=parent&&!free(parent,j);
  b.disabled=!parent||locked;b.hidden=!parent;
  b.textContent=(j?'远孔':'近孔')+(locked?' 已占':'');
  b.classList.toggle('on',anchor?.[1]===j);b.setAttribute('aria-pressed',String(anchor?.[1]===j));
  b.onclick=()=>{if(!parent||locked)return;selectBase=parent.id;anchor=[parent.id,j,1];hover=null;resetView();update(false)}
 }
}

// Atomic ring completion. Occupied holes are never freed or reassigned.
function centerForSeed(seed,gs){
 const hearts=doc.parts.filter(o=>isCenter(o.k));
 if(sym>1&&pivotKind!==2)return pivot;
 const chosen=sym>1&&pivotKind===2&&hearts.find(q=>q.id===pivotHeart);
 const start=gs.get(seed.id).start,mid=add(start,seed.b).map(n=>n/2);
 const closest=chosen||hearts.find(o=>o.unitId&&o.unitId===seed.unitId)||
  hearts.sort((a,b)=>dist(a.a,mid)-dist(b.a,mid))[0];
 return closest?.a||doc.coords?.[seed.unitId-1]||[0,0]
}
function fillCircle(seed,n,c,gs,occupied){
 const extra=[],matched=new Set([seed.id]),busy=new Set(occupied),peers=doc.parts.filter(o=>o.k===seed.k);
 const stacked=seed.a.length===3,source=stacked&&gs.get(seed.a[0]);
 const reference=gs.get(seed.id),nextId=Math.max(...doc.parts.map(o=>o.id))+1;
 const fail=why=>({why});
 const parents=stacked?[...gs.values()].filter(o=>o.k<7&&o.level===source.level&&o.id!==source.id&&(!seed.unitId||seed.unitId===o.unitId)):[];
 for(let i=1;i<n;i++){
  const t=i*2*Math.PI/n,s=Math.sin(t),k=Math.cos(t);
  const rotate=p=>[c[0]+k*(p[0]-c[0])-s*(p[1]-c[1]),c[1]+s*(p[0]-c[0])+k*(p[1]-c[1])];
  const start=rotate(reference.start);
  const b=repeated(seed.b,i,n,c);let a=stacked?null:repeated(seed.a,i,n,c);
  if(stacked){
   const j=seed.a[1];let best=.78;
   for(const p of parents){
    const err=dist(p.holes[j],start);
    if(err<best){best=err;a=[p.id,j,1]}
   }
   if(!a)return fail('缺少对应的下片叠插孔')
  }
  const match=peers.find(o=>o.a.join()===a.join()&&o.b.join()===b.join()&&!matched.has(o.id));
  if(match){matched.add(match.id);continue}
  if(busy.has(a.join())||busy.has(b.join()))return fail('有孔已占用');
  if((!stacked&&!fitsPanel(doc,a))||!fitsPanel(doc,b))return fail('遇到封孔或板边');
  const real=stacked?gs.get(a[0]).holes[a[1]]:a;
  if(dist(real,b)<.25)return fail('起孔与落孔重合');
  if(Math.hypot(dist(real,b),(real[2]??.12)-.12)>L[seed.k]+1e-6)return fail('旋转后超出片长');
  busy.add(a.join());busy.add(b.join());
  extra.push({...seed,id:nextId+extra.length,a,b})
 }
 return {extra,matched,n}
}
function quickRadial(n=null){
 const seed=current();if(!seed||seed.k>=7){msg('请先选中一片花瓣');return}
 const gs=geometry(doc.parts),occupied=taken(doc.parts),center=centerForSeed(seed,gs);
 const same=doc.parts.filter(o=>o.k===seed.k&&o.group===seed.group);
 if(!n&&same.length>=3&&same.length<=16){
  const groupRing=fillCircle(seed,same.length,center,gs,occupied);
  if(groupRing.extra?.length===0&&same.every(o=>groupRing.matched.has(o.id))){msg('这圈已有 '+same.length+' 瓣，点旁边的箭头可改设置');return}
 }
 const tests=n?[n]:[...new Set([lastRepeat,4,8,6,5,3,12,10,2])];
 let reason='',plan=null;
 for(const count of tests){
  const v=fillCircle(seed,count,center,gs,occupied);
  if(v.why){reason||=v.why;continue}
  if(!v.extra.length){msg('这圈已有 '+count+' 瓣，无需重复放射');return}
  plan=v;break
 }
 if(!plan){msg(reason+'，已保留原作。可换瓣数或移位');return}
 const gid=newGroup(),changed=doc.parts.map(o=>plan.matched.has(o.id)?{...o,group:gid}:o);
 for(const item of plan.extra)changed.push({...item,group:gid});
 if(!validArt(changed)){msg('插片跨度或孔位冲突，已保留原作');return}
 remember();doc.parts=changed;doc.form=null;cancel();mode='view';group=true;pick(find(seed.id));resetView();flash();update();
 msg('已排成 '+plan.n+' 瓣 · 新增 '+plan.extra.length+' 片，可撤销')
}
function stackedOptions(){
 const seed=current(),gs=geometry(doc.parts),occupied=taken(doc.parts),center=centerForSeed(seed,gs);
 dialog('叠插放射','<p class="note">将上片扣到四周下片的同侧孔，另一端扣进底板。灰色瓣数缺少对应的空孔。</p><div class="repeatOpts">'+[2,3,4,5,6,7,8,9,10,12,14,16].map(n=>{
  const plan=fillCircle(seed,n,center,gs,occupied);
  return '<button data-upperring="'+n+'"'+(plan.extra?.length?'':' disabled')+'>'+n+' 瓣</button>'
 }).join('')+'</div><p class="note">可先将下片放射成圈，再为其中一片加上片。</p>');
 all('[data-upperring]').forEach(b=>b.onclick=()=>{modal.close();lastRepeat=+b.dataset.upperring;quickRadial(lastRepeat)})
}
