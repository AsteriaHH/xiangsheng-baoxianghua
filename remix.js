'use strict';
// Preserve centre coordinates, board and unit identifiers across replacements.
function textileUnits(){
 const byId=new Map();
 for(const o of doc.parts)if(o.unitId){
  if(!byId.has(o.unitId))byId.set(o.unitId,[]);
  byId.get(o.unitId).push(o)
 }
 return [...byId.entries()].sort(([a],[b])=>a-b).map(([id,items])=>{
  const center=items.find(o=>o.k>=7)?.a||doc.coords?.[id-1];
  return {id,items,center}
 }).filter(q=>q.center)
}
function remixAtCenters(units,opts){
 const chosen=units.filter(q=>opts.scope!==1||q.id===opts.target);
 const ids=new Set(chosen.map(q=>q.id)),untouched=doc.parts.filter(o=>!ids.has(o.unitId)),used=taken(untouched);
 const owner=new Map(doc.parts.map(o=>[o.id,o.unitId]));
 if(doc.parts.some(o=>supports(o).some(([id])=>owner.get(id)!==o.unitId&&(ids.has(o.unitId)||ids.has(owner.get(id))))))
  return {error:'有跨花叠插，先将相连的上下片分开再换花。'};
 let nextId=Math.max(...doc.parts.map(o=>o.id))+1,nextGroup=Math.max(...doc.parts.map(o=>o.group))+1;
 const replacements=new Map(),board=boardBounds(doc),signatures=new Set();
 function room(unit){
  const [x,y]=unit.center;
  const d=Math.min(x-board.l,board.r-x,y-board.b,board.t-y);
  const nearest=Math.min(22,...units.filter(q=>q.id!==unit.id).map(q=>dist(unit.center,q.center)));
  return Math.max(9,Math.min(21,2*d+1,Math.round(nearest)+1))
 }
 function fits(sample,unit,occ){
  for(const p of plateAnchors(sample.parts)){
   const xy=add(p,unit.center),key=xy.join();
   if(!fitsPanel(doc,xy)||occ.has(key))return false;
   occ.add(key)
  }
  return true
 }
 function transplant(sample,unit){
  const map=new Map(),groups=new Map(),prev=unit.items,hearts=prev.filter(p=>p.k>=7),leaves=prev.filter(p=>p.k<7);
  const distinct=leaves.filter((o,i)=>leaves.findIndex(q=>q.color===o.color)===i);
  const all=sample.parts.map(o=>{
   const id=nextId++;
   map.set(o.id,id);
   if(!groups.has(o.group))groups.set(o.group,nextGroup++);
   let a=o.a.length===3?[map.get(o.a[0]),o.a[1],1]:add(o.a,unit.center);
   const b=offsetMount(o.b,unit.center,map);
   const p={...o,unitId:unit.id,id,group:groups.get(o.group),a,b};
   if(opts.keep){
    const analog=o.k>=7?hearts[0]:leaves.find(item=>item.role===o.role)||distinct[(o.role-1)%distinct.length];
    const old=analog||prev[0];p.color=old.color;
    if(old.alpha!==undefined)p.alpha=old.alpha
   }
   return p
  });replacements.set(unit.id,all)
 }
 const batches=opts.scope===2?[chosen]:chosen.map(u=>[u]);
 for(const batch of batches){
  const space=Math.min(...batch.map(room)),color=choose([0,1,2,3,4,5]);let success=false;
  for(let attempt=0;attempt<32;attempt++){
   const n=Math.max(9,space-2*Math.floor(attempt/5));
   const d=opts.kind||opts.levels?assembleBloom(opts.kind||choose([1,2,3,4]),opts.levels||choose([1,2,3]),n,n,color,opts.fullness??roundLevel,true):newBloom(n,n,color,-1,opts.fullness??roundLevel);
   if(!d||!validArt(d.parts))continue;
   const center=d.parts.find(o=>o.k>=7).a;slide(d.parts,-center[0],-center[1]);
   if(batch.some(u=>u.items.length===d.parts.length&&u.items.every((o,i)=>o.k===d.parts[i].k&&o.inv===d.parts[i].inv)))continue;
   const signature=d.parts.map(o=>o.k).join();
   if(attempt<6&&signatures.has(signature))continue;
   const occ=new Set(used);
   if(!batch.every(u=>fits(d,u,occ)))continue;
   signatures.add(signature);
   for(const u of batch)transplant(d,u);
   for(const key of occ)used.add(key);
   success=true;break
  }
  if(!success)return {error:'当前间距下未找到可用花形，试试减少层数或换一版。'}
 }
 const parts=[],done=new Set();
 for(const old of doc.parts){
  const q=replacements.get(old.unitId);
  if(!q)parts.push(old);
  else if(!done.has(old.unitId)){parts.push(...q);done.add(old.unitId)}
 }
 if(!validArt(parts))return {error:'新花的孔位有冲突，试试换一版。'};
 return {next:{...doc,parts,styleInks:opts.keep?doc.styleInks:undefined,pal:opts.keep?doc.pal:-1},count:chosen.length}
}
function switchFlowers(){
 const units=textileUnits();
 if(!units.length){rollFlower();return}
 const opts={scope:0,fullness:roundLevel,target:current()?.unitId||units[0].id,keep:true,kind:bloomPrefs.kind,levels:bloomPrefs.levels};
 if(!units.some(q=>q.id===opts.target))opts.target=units[0].id;
 const list=(key,choices)=>choices.map((t,i)=>'<button data-'+key+'="'+i+'">'+t+'</button>').join('');
 dialog('面料 · 随机换花','<div class="arrange bloom remix"><div class="sample"><canvas id="remixBoard" width="940" height="940" aria-label="面料预览，点一朵花单独替换"></canvas><p id="fabricStatus"></p></div>'+
 '<div class="bloomOpts"><h3>更换范围</h3><div class="molds scope">'+list('scope',['每朵随机','只换一朵','全部同款'])+'</div>'+
 '<h3>圆满度</h3>'+roundButtons(opts.fullness,'fullness')+'<h3>成型方式</h3><div class="molds">'+list('kind',formations)+'</div><h3>花瓣层数</h3><div class="molds depth">'+list('levels',layerNames)+'</div>'+
 '<p id="remixHint" role="status"></p><label><input id="preserveColor" type="checkbox" checked>沿用各朵配色</label>'+
 '<div class="actions"><button class="text" id="reshuffle">'+ico('Dices')+'换一版</button><button data-act="close" class="outlined">取消</button><button class="primary" id="takeRemix">应用换花</button></div></div></div>',true);
 const canvas=$('#remixBoard');let result,view;
 function change(){
  for(const key of ['scope','kind','levels','fullness'])for(const b of all('[data-'+key+']')){
   const on=opts[key]===+b.dataset[key];b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
   b.onclick=()=>{opts[key]=+b.dataset[key];change()}
  }
  result=remixAtCenters(units,opts);
  const d=result.next||doc;
  view=render(canvas,d,{base:true,fit:.93,fine:d.parts.length<120});
  if(opts.scope===1){
   const [x,y]=units.find(q=>q.id===opts.target).center;
   const ctx=canvas.getContext('2d');ctx.save();ctx.beginPath();ctx.arc(view.dx+x*view.unit,view.dy-y*view.unit,Math.max(12,view.unit*2.5),0,2*Math.PI);
   ctx.strokeStyle='white';ctx.lineWidth=8;ctx.stroke();ctx.lineWidth=4;ctx.strokeStyle='#7145b3';ctx.stroke();ctx.restore()
  }
  $('#takeRemix').disabled=!result.next;
  $('#fabricStatus').textContent=layouts[doc.fabric.options.kind]+' · '+units.length+' 朵 · '+(opts.scope===1?'第 '+opts.target+' 朵':'位置不变');
  $('#remixHint').textContent=result.error||'点预览中的花可单独替换，花心位置保持不变。';
  $('#remixHint').classList.toggle('warn',!!result.error)
 }
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect();
  const point=[((e.clientX-r.left)*canvas.width/r.width-view.dx)/view.unit,(view.dy-(e.clientY-r.top)*canvas.height/r.height)/view.unit];
  opts.target=units.slice().sort((a,b)=>dist(a.center,point)-dist(b.center,point))[0].id;opts.scope=1;change()
 };
 $('#preserveColor').onchange=e=>{opts.keep=e.target.checked;change()};
 $('#reshuffle').onclick=change;
 $('#takeRemix').onclick=()=>{
  if(!result.next)return;
  setRoundLevel(opts.fullness);modal.close();setArtwork(result.next,true);
  if(opts.scope===1){pick(doc.parts.find(o=>o.unitId===opts.target));update(false)}
  msg('已更换 '+result.count+' 朵，花心位置不变')
 };
 change()
}
