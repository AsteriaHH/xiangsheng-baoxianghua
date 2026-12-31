'use strict';
// Board coordinates keep integer mounting positions even on even-sized boards.
const nRows=d=>d.rows||d.size;
const panelMM=n=>(n+.14)*PITCH;
const mm=n=>panelMM(n).toFixed(2);
const measure=d=>mm(d.size)+' × '+mm(nRows(d))+' mm';
function boardBounds(d){
 const w=d.size,h=nRows(d),l=-Math.floor(w/2),t=Math.floor(h/2);
 return {l,r:l+w-1,b:t-h+1,t,w,h}
}
function fitsPanel(d,p){return withinPlate(d,p)&&!closedCell(d,p[0],p[1])}
function withinPlate(d,p){
 const {l,r,b,t}=boardBounds(d);
 return p[0]>=l&&p[0]<=r&&p[1]>=b&&p[1]<=t&&plateCell(d,p[0],p[1])
}
function mountBounds(parts){
 let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
 for(const o of parts){
  for(let [x,y] of o.k>=7?axis.map(v=>add(o.a,v)):[o.a,o.b].filter(p=>!isPort(p))){
   l=Math.min(x,l);r=Math.max(x,r);b=Math.min(y,b);t=Math.max(y,t)
  }
 }
 return {l,r,t,b,w:r-l+1,h:t-b+1}
}
function slide(parts,x,y){
 if(!x&&!y)return;
 for(const o of parts){
  if(o.a.length===2)o.a=add(o.a,[x,y]);
  if(o.b&&!isPort(o.b))o.b=add(o.b,[x,y])
 }
}
function fitToBoard(d){
 if(!d.parts.length)return true;
 const a=mountBounds(d.parts),g=boardBounds(d);
 if(a.w>g.w||a.h>g.h)return false;
 slide(d.parts,clamp(0,g.l-a.l,g.r-a.r),clamp(0,g.b-a.b,g.t-a.t));return fitShape(d)
}
function dimensions(ctx,d,view,width,height,scale=1){
 const {unit,dx,dy}=view,{l,r,b,t,w,h}=boardBounds(d);
 ctx.save();ctx.setTransform(scale,0,0,scale,0,0);
 const x=(dx+(l-.57)*unit)/scale,y=(dy-(t+.57)*unit)/scale,U=(w+.14)*unit/scale,V=(h+.14)*unit/scale;
 ctx.font='500 13px "PingFang SC","Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 function rule(len,label){
  const gap=ctx.measureText(label).width/2+7;
  ctx.lineWidth=1;ctx.strokeStyle='#9787aa';ctx.fillStyle='#68597d';
  ctx.beginPath();
  for(let p of [0,len]){ctx.moveTo(p,-5);ctx.lineTo(p,5)}
  if(len>gap*2+12){
   ctx.moveTo(0,0);ctx.lineTo(len/2-gap,0);ctx.moveTo(len/2+gap,0);ctx.lineTo(len,0)
  }
  ctx.stroke();ctx.fillText(label,len/2,0)
 }
 ctx.translate(x,y);ctx.save();ctx.translate(0,-15);rule(U,mm(w)+' mm');ctx.restore();
 ctx.translate(-16,V);ctx.rotate(-Math.PI/2);rule(V,mm(h)+' mm');ctx.restore()
}
function boardSizes(fresh=false){
 const choices=[[9,9,'试扣'],[13,13,'小样'],[37,37,'整板'],[37,25,'横幅'],[25,37,'竖幅'],[55,55,'大样']];
 dialog(fresh?'新建底板':'调整底板大小',
 '<div class="measureHead"><b id="actual"></b><span id="holesTotal"></span></div>'+
 '<div class="sizes">'+choices.map(([w,h,name])=>'<button data-rect="'+w+','+h+'"><b>'+name+' · '+w+' × '+h+'</b><span>'+mm(w)+' × '+mm(h)+' mm</span></button>').join('')+'</div>'+
 '<div class="sizeFields"><b>自定义</b><span>孔数</span><span>外沿尺寸 / mm</span>'+
 ['宽度','高度'].map((label,i)=>'<label for="holes'+i+'">'+label+'</label><input type="number" inputmode="numeric" aria-label="'+label+'孔数" id="holes'+i+'" step="1" min="9" max="75"><input type="number" id="mm'+i+'" aria-label="'+label+'毫米" inputmode="decimal" step=".01" min="59.06" max="'+mm(75)+'">').join('')+'</div>'+
 '<p class="fineprint">孔距 '+PITCH.toFixed(3)+' mm，板厚 '+layerSummary(doc)+'。宽高各支持 9–75 孔，输入毫米会匹配最近的整孔尺寸。</p>'+
 '<div id="sizeWarning"></div><div class="actions"><button data-act="close" class="outlined">取消</button><button class="primary" id="changeBoard"></button></div>');
 let ns=[doc.size,nRows(doc)],result=null;
 const out=$('#changeBoard');
 function show(active){
  const [w,h]=ns,trial={size:w,rows:h,design:doc.design,parts:fresh?[]:copy(doc.parts)};
  const auto=!fresh&&!!doc.fabric&&(w!==doc.size||h!==nRows(doc))&&!fitToBoard(trial);
  const fits=auto||fitToBoard(trial);
  result={trial,fits,auto};
  for(let i=0;i<2;i++){
   if(active!=='holes'+i)$('#holes'+i).value=ns[i];
   if(active!=='mm'+i)$('#mm'+i).value=mm(ns[i])
  }
  $('#actual').textContent=measure(trial);$('#holesTotal').textContent=silhouettes[doc.design?.cut||0]+' · '+availableCount(trial)+' 孔';
  all('[data-rect]').forEach(q=>q.classList.toggle('on',q.dataset.rect===ns.join()));
  let txt=(!fits?'作品放不下，继续会另开一块空板，可撤销。':auto?'应用后将按新尺寸重排面料，可撤销。':fresh?'新建后可撤销并恢复原作品。':'保留现有插片，必要时整体平移到板内。');
  if(w>37||h>37)txt+=' 超过原整板的 240 mm，适合面料预览。';
  $('#sizeWarning').textContent=txt;out.textContent=fresh||!fits?'新建空板':auto?'调整并重排':'应用尺寸';out.disabled=false
 }
 all('[data-rect]').forEach(b=>b.onclick=()=>{ns=b.dataset.rect.split(',').map(Number);show()});
 for(let i=0;i<2;i++)for(let field of ['holes','mm']){
  const input=$('#'+field+i);
  input.oninput=()=>{
   if(!input.value||input.valueAsNumber<=0){out.disabled=true;return}
   ns[i]=clamp(Math.round(field==='holes'?input.valueAsNumber:input.valueAsNumber/PITCH-.14),9,75);show(input.id)
  };
  input.onblur=()=>show();
  input.onkeydown=e=>{if(e.key==='Enter'&&!out.disabled)out.click()}
 }
 out.onclick=()=>{
  const {trial,fits,auto}=result;let [w,h]=ns;modal.close();
  if(fresh||!fits){blank(w,h);return}
  if(auto){tilePattern({size:w,rows:h});return}
  remember();doc.size=w;doc.rows=h;doc.parts=trial.parts;cancel();resetView();tilt=false;base=true;
  if(!boardRange(pivot))pivot=[0,0];update()
 };
 show()
}
const choose=arr=>arr[Math.floor(Math.random()*arr.length)];
function shuffle(arr){
 let out=arr.slice();
 for(let k=out.length-1;k>0;k--){let n=Math.floor(Math.random()*(k+1));[out[k],out[n]]=[out[n],out[k]]}
 return out
}
function validArt(parts){
 const keys=new Set(),ids=new Map();
 for(let o of parts){
  if(ids.has(o.id)||supports(o).some(([id,j,tag])=>!(ids.get(id)?.k<7)||!Number.isInteger(j)||!F[ids.get(id).k]?.[j]||tag!==1))return false;
  if(o.k>=7?isPort(o.a)||o.b:!o.b||isPort(o.b)&&!isPort(o.a))return false;
  ids.set(o.id,o);
  for(let q of o.k>=7?axis.map(v=>add(o.a,v)):[o.a,o.b]){
   const id=q.join();if(keys.has(id))return false;keys.add(id)
  }
 }
 for(const o of geometry(parts).values())if(o.k<7&&(!Number.isFinite(o.span)||o.len<.25||o.span>pieceLength(o)+1e-6))return false;
 return true
}
function flowerBounds(parts){
 const boxes=mountBounds(parts),g=geometry(parts);
 let l=boxes.l,r=boxes.r,b=boxes.b,t=boxes.t;
 for(let o of g.values()){
  const [x0,y0,x1,y1]=bounds(piecePath(o,projection(false)).points);
  l=Math.min(l,Math.round(x0));r=Math.max(r,Math.round(x1));b=Math.min(b,Math.round(-y1));t=Math.max(t,Math.round(-y0))
 }
 return {l,r,b,t,w:r-l+1,h:t-b+1}
}
// Compact flowers use short blades with two independent endpoints per ray.
function smallBloom(rad,pal,rich=false){
 const d={parts:[],pal,form:null,alpha:1},roles=shuffle([1,2]),rings=rich||Math.random()<.55?2:1;
 let straight=Math.random()<.65;
 for(let ring=0;ring<rings;ring++){
  const diag=ring===0?!straight:straight;
  const end=diag?Math.min(5,rad-1):Math.min(6,rad),a=diag?[2,2]:[0,2],b=diag?[end,end]:[0,end];
  if(rad===4){a[0]=diag?1:0;a[1]=diag?1:2;if(!diag)b[0]=2}
  if(rad===5&&diag)a[0]=a[1]=1;
  const k=choose([2,4,6].filter(k=>L[k]>=dist(a,b)&&dist(a,b)>=L[k]*.64)),inv=Math.random()<.46;
  let role=roles[ring];
  for(let j=0;j<4;j++){
   d.parts.push({k,inv,id:d.parts.length+1,group:ring+1,a:turn(a,j),b:turn(b,j),color:palettes[pal][role],role})
  }
 }
 d.parts.push({k:choose([7,8,9,10]),id:d.parts.length+1,group:rings+1,a:[0,0],b:null,inv:false,role:3,color:palettes[pal][3]});
 return d
}
function variantBloom(w,h,pal,avoid,strength){
 const ids=shuffle(forms.map((f,i)=>i).filter(i=>i!==avoid));
 for(const i of ids){
  const d=template(i,pal,strength),box=mountBounds(d.parts);
  if(box.w>w||box.h>h)continue;
  const groups=[...new Set(d.parts.filter(o=>o.k<7).map(o=>o.group))];
  for(const group of shuffle(groups).slice(0,2)){
   const batch=d.parts.filter(q=>q.group===group),old=batch[0].k;
   if(Math.random()<.28)continue;
   for(let k of shuffle([0,1,2,3,4,5,6].filter(k=>k!==old&&Math.abs(L[k]-L[old])<1.95))){
    batch.forEach(o=>o.k=k);
    if(validArt(d.parts)&&(!strength||[...geometry(d.parts).values()].every(o=>o.k>=7||o.span>=.64*pieceLength(o))))break;
    batch.forEach(o=>o.k=old)
   }
  }
  const heart=d.parts.at(-1);heart.k=choose([7,8,9,10]);
  const area=flowerBounds(d.parts);if(area.w>w||area.h>h)continue;
  d.sourceForm=i;d.form=null;return d
 }
 const radius=Math.floor((Math.min(w,h)-1)/2);
 for(let j=0;j<12;j++){
  const d=smallBloom(clamp(radius,4,6),pal,strength>=2);
  const area=flowerBounds(d.parts);if(area.w<=w&&area.h<=h&&validArt(d.parts))return d
 }
 return smallBloom(4,pal,strength>=2)
}
function setArtwork(next,onBoard=false){
 if(!next.join&&doc.join)next.join=copy(doc.join);
 remember();doc=next;mode='view';sym=1;pivot=[0,0];cancel();resetView();resetCamera();tilt=false;base=onBoard;
 group=!doc.fabric;pick(doc.parts[0]);pset=Math.max(0,Math.floor(doc.pal/3));update()
}
const layouts=['行列','错行','环形','散点'];
const defaultLayout=()=>({kind:0,rows:2,cols:2,count:4,variant:0,pitch:16});
function solo(d){
 let m=d.fabric?copy(d.fabric.source):copy(d);
 m.size=d.size;m.rows=nRows(d);m.board=d.board;
 if(!m.parts.length)m=newBloom(d.size,nRows(d),choose([0,1,2,3,4,5]));
 m.size=d.size;m.rows=nRows(d);m.board=d.board;m.design=d.design;
 const box=mountBounds(m.parts);
 slide(m.parts,-Math.round((box.l+box.r)/2),-Math.round((box.b+box.t)/2));
 return m
}
function motif(d){
 const a=flowerBounds(d.parts);
 return {d,...a,marks:[...taken(d.parts)].map(v=>v.split(',').map(Number)).filter(p=>p.length===2)}
}
function stamp(m,x,y,parts,j){
 const ids=new Map(),groups=new Map(),offset=parts.length;
 for(const o of m.d.parts){
  let id=parts.length+1;ids.set(o.id,id);
  if(!groups.has(o.group))groups.set(o.group,offset+groups.size+1);
  const a=o.a.length===2?add(o.a,[x,y]):[ids.get(o.a[0]),o.a[1],1];
  parts.push({...o,id,a,b:offsetMount(o.b,[x,y],ids),group:groups.get(o.group),unitId:j+1})
 }
}
function arranged(d,options,all,fast=false,pass=0){
 const {kind,cols,rows,count,pitch}=options,lim=boardBounds(d),coords=[],hits=new Set();
 const fail=why=>({why});
 const positions=kind<2?cols*rows:count;
 if(positions===0||positions>64)return fail('每组最多 64 朵');
 if(all.reduce((sum,m)=>sum+m.marks.length,0)>availableCount(d))return fail('底板可用孔数不足');
 let maxW=Math.max(...all.map(m=>m.w)),maxH=Math.max(...all.map(m=>m.h));
 if(positions>1&&pitch<Math.min(maxW,maxH)*.56)return fail('花距过小');
 if(kind===3&&positions>1&&Math.hypot(lim.w-Math.min(...all.map(m=>m.w)),lim.h-Math.min(...all.map(m=>m.h)))<pitch)return fail('散点间距不够');
 if(kind<2){
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const shift=kind===1&&(j%2)?Math.max(2,Math.min(Math.round(pitch*.50),lim.w-maxW-(cols-1)*pitch)):0;
   coords.push([i*pitch+shift,-j*pitch])
  }
 }else if(kind===2){
  const radius=pitch/(2*Math.sin(Math.PI/count));
  for(let i=0;i<count;i++){
   const theta=2*i*Math.PI/count+pass*Math.PI/(count*8);
   coords.push([Math.round(radius*Math.sin(theta)),Math.round(radius*Math.cos(theta))])
  }
 }
 function free(m,x,y){return m.marks.every(v=>fitsPanel(d,[v[0]+x,v[1]+y])&&!hits.has((v[0]+x)+','+(v[1]+y)))}
 function occupy(m,x,y){for(let [a,b] of m.marks)hits.add((x+a)+','+(y+b))}
 if(kind===3){
  for(let i=0;i<positions;i++){
   let m=all[i],cand=null,best=-1;
   let x0=lim.l-m.l,x1=lim.r-m.r,y0=lim.b-m.b,y1=lim.t-m.t;
   if(x1<x0||y1<y0)return fail('花形大于底板');
   for(let k=0;k<220;k++){
    let x=x0+Math.floor(Math.random()*(x1-x0+1)),y=y0+Math.floor(Math.random()*(y1-y0+1));
    if(positions>=4&&!i&&k===0){x=choose([x0,x1]);y=choose([y0,y1])}
    if(k>0&&k<=4){x=k<3?x0:x1;y=k%2?y0:y1}
    const gap=coords.length?Math.min(...coords.map(c=>dist([x,y],c))):0;
    if(coords.length&&gap<pitch||gap<=best||!free(m,x,y))continue;
    cand=[x,y];best=gap;
    if(k>=20||i===0)break
   }
   if(!cand)return pass<3?arranged(d,options,all,fast,pass+1):fail('散点间距不够');
   occupy(m,...cand);coords.push(cand)
  }
 }else{
  let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity;
  coords.forEach(([x,y],i)=>{let m=all[i];l=Math.min(l,x+m.l);r=Math.max(r,x+m.r);t=Math.max(t,y+m.t);b=Math.min(b,y+m.b)});
  if(r-l+1>lim.w||t-b+1>lim.h)return kind===2&&pass<7?arranged(d,options,all,fast,pass+1):fail('超出底板');
  const dx=lim.l-l+Math.floor((lim.w-r+l-1)/2),dy=lim.t-t-Math.floor((lim.h-t+b-1)/2);
  for(let i=0;i<coords.length;i++){
   let m=all[i],p=coords[i]=add(coords[i],[dx,dy]);
   if(!free(m,...p))return kind===2&&pass<7?arranged(d,options,all,fast,pass+1):fail(customLayout(d)?'花形落在封孔或重合处，请调整间距':d.design?.cut?'超出外形或孔位重合':'有扣头占用同一个孔');occupy(m,...p)
  }
 }
 if(fast)return {coords};
 const parts=[];coords.forEach((p,i)=>stamp(all[i],p[0],p[1],parts,i));
 return {size:d.size,rows:nRows(d),board:d.board,design:d.design,styleInks:options.variant===2?undefined:d.styleInks,alpha:d.alpha??1,pal:d.pal,form:null,parts,coords}
}
function tilePattern(settings={}){
 const origin=solo(doc),o={...defaultLayout(),...(doc.fabric?.options||{})};
 origin.size=settings.size??doc.size;origin.rows=settings.rows??nRows(doc);
 const pickPal=()=>origin.pal>=0?origin.pal:choose([0,1,2,3,4,5]);
 const first=motif(origin);
 if(!doc.fabric){
  if(origin.size<first.w*1.56)o.cols=1;
  if(origin.rows<first.h*1.56)o.rows=1;
  if(o.cols===1&&o.rows===1&&origin.size>=18&&origin.rows>=18){o.variant=2;o.cols=o.rows=2}
 }
 let result=null,items=[],auto=true;
 dialog('面料排花','<div class="arrange"><div class="sample"><canvas id="tilePreview" width="960" height="960" aria-label="排花预览"></canvas><p id="planScale"></p></div>'+
 '<div class="tileSettings"><div class="fillHead"><h3>排列方式</h3><button id="autoCover" class="text">当前花一键满铺</button></div><div class="methods">'+layouts.map((name,i)=>'<button data-method="'+i+'">'+diagram(i)+name+'</button>').join('')+'</div>'+
 '<h3>花形搭配</h3><div class="seg variation">'+['当前花','同花换色','随机混搭'].map((v,i)=>'<button data-var="'+i+'">'+v+'</button>').join('')+'</div>'+
 '<div id="numbers"></div><div class="distance"><label for="pitch">相邻花心间距</label><output id="pitchLabel"></output></div><input id="pitch" type="range" min="5" max="60" step="1">'+
 '<div class="spacingInfo"><label><input type="checkbox" id="autoPitch" checked>自动找间距</label><button data-action="remix" class="text">'+ico('RefreshCcw')+'换一版</button></div>'+
 '<p id="planNote" role="status"></p><button id="fitHint" class="text" hidden>调整底板大小</button><div class="actions"><button class="outlined" data-act="close">取消</button><button id="applyTiles" class="primary">应用排花</button></div></div></div>',true);
 function diagram(i){
  let dots=[[[8,8],[22,8],[36,8],[8,21],[22,21],[36,21]],[[5,8],[18,8],[31,8],[12,21],[25,21],[38,21]],[[22,4],[32,9],[32,20],[22,25],[12,20],[12,9]],[[5,7],[23,11],[37,5],[12,22],[34,23]]][i];
  return '<svg viewBox="0 0 44 30" width="44" height="30" fill="currentColor">'+dots.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.4"/>').join('')+'</svg>'
 }
 function numbers(){
  const knobs=o.kind<2?[['rows','行数',1,8],['cols','列数',1,8]]:[['count','花朵数量',o.kind===2?3:1,32]];
  $('#numbers').innerHTML=knobs.map(([key,name,min,max])=>'<div class="nudge"><b>'+name+'</b><button data-step="-1" aria-label="减少'+name+'">'+ico('Minus')+'</button><input type="number" aria-label="'+name+'" data-n="'+key+'" min="'+min+'" max="'+max+'" value="'+o[key]+'"><button data-step="1" aria-label="增加'+name+'">'+ico('Plus')+'</button></div>').join('');
  for(const input of all('[data-n]')){
   function change(){
    o[input.dataset.n]=clamp(Math.round(input.valueAsNumber||1),+input.min,+input.max);input.value=o[input.dataset.n];refresh(true)
   }
   input.onchange=change;
   for(let b of input.parentNode.querySelectorAll('button'))b.onclick=()=>{input.value=+input.value + +b.dataset.step;change()}
  }
 }
 function fillItems(factor=1){
  const n=o.kind<2?o.rows*o.cols:o.count;
  items=[];
  const target=Math.min(19,Math.floor(factor*Math.min(origin.size/(o.kind<2?o.cols:Math.sqrt(n)),origin.rows/(o.kind<2?o.rows:Math.sqrt(n)))));
  const pal=pickPal(),set=o.variant===2?Array.from({length:Math.min(n,3)},()=>motif(newBloom(Math.max(9,target),Math.max(9,target),pal))):[];
  const p=shuffle([0,1,2,3,4,5].filter(a=>a!==origin.pal));
  for(let i=0;i<n;i++){
   let index=o.kind<2?i%o.cols+Math.floor(i/o.cols):i;
   if(o.variant===2){items.push(set[index%set.length]);continue}
   if(o.variant===0||index%2===0){items.push(first);continue}
   const d=copy(origin);d.pal=p[0];d.parts.forEach(q=>q.color=palettes[d.pal][q.role]);items.push(motif(d))
  }
 }
 function renderPlan(){
  const preview=$('#tilePreview');
  const s=result?.parts?result:{...origin,parts:[]};
  const view=render(preview,s,{base:true,fit:.835,fine:s.parts.length<180});
  dimensions(preview.getContext('2d'),s,view,960,960,2.3);
  if(!result?.parts){
   const c=preview.getContext('2d');c.save();c.fillStyle='#fffffff5';c.fillRect(176,398,608,164);c.textAlign='center';c.fillStyle='#67537f';c.font='500 37px sans-serif';c.fillText(result?.why||'空间不足',480,463);c.font='30px sans-serif';c.fillText('请调整数量、间距或底板',480,522);c.restore()
  }
  $('#planScale').textContent=measure(origin)+'  ·  '+availableCount(origin)+' 孔';
  const ok=!!result?.parts;
  $('#applyTiles').disabled=!ok;$('#fitHint').hidden=ok;
  $('#planNote').classList.toggle('error',!ok);
  if(ok&&items.length>1&&(o.kind===2||o.kind===3)){
   const spans=[];
   result.coords.forEach((p,i)=>{
    if(o.kind===2)spans.push(dist(p,result.coords[(i+1)%items.length]));
    else for(let j=0;j<i;j++)spans.push(dist(p,result.coords[j]))
   });
   const lo=Math.min(...spans),hi=Math.max(...spans);
   $('#pitchLabel').textContent=(o.kind===3?'实际最小 ': '')+(lo*PITCH).toFixed(2)+(o.kind===2&&hi-lo>.005?'–'+(hi*PITCH).toFixed(2):'')+' mm'
  }
  $('#planNote').textContent=ok?items.length+' 朵 · '+result.parts.length+' 件插片 · '+[...taken(result.parts)].filter(q=>q.split(',').length===2).length+' 个底板孔':(result?.why||'空间不足')+(o.variant===2?'。可减少朵数或调大底板。':'。可减少朵数、改用随机混搭或调大底板。');
 }
 function refresh(regen=false){
  all('[data-method]').forEach(b=>b.classList.toggle('on',+b.dataset.method===o.kind));all('[data-var]').forEach(b=>b.classList.toggle('on',+b.dataset.var===o.variant));
  if(regen)fillItems();
  let limit=Math.max(origin.size,origin.rows)-1;
  let ideal=Math.max(...items.map(m=>Math.max(m.w,m.h)))+(o.kind===3?-3:1);
  const candidates=Array.from({length:limit-4},(_,i)=>i+5).sort((a,b)=>Math.abs(a-ideal)-Math.abs(b-ideal));
  if(auto){
   let best=candidates.find(p=>arranged(origin,{...o,pitch:p},items,true).coords);
   if(o.variant===2&&!best){
    for(let factor of [.8,.62,.45]){
     fillItems(factor);
     ideal=Math.max(...items.map(m=>Math.max(m.w,m.h)))+(o.kind===3?-3:1);
     candidates.sort((a,b)=>Math.abs(a-ideal)-Math.abs(b-ideal));
     best=candidates.find(p=>arranged(origin,{...o,pitch:p},items,true).coords);
     if(best)break
    }
   }
   o.pitch=best??clamp(ideal,5,limit)
  }
  o.pitch=Math.min(o.pitch,limit);
  $('#pitch').max=limit;$('#pitch').value=o.pitch;
  const solo=items.length===1;
  $('#pitch').disabled=solo;$('#autoPitch').disabled=solo;
  $('#pitchLabel').textContent=solo?'单朵':(o.kind===3?'至少 ':o.kind===2?'约 ':'')+o.pitch+' 格 · '+(o.pitch*PITCH).toFixed(2)+' mm';
  $('label[for="pitch"]').textContent=o.kind===3?'最小中心距':'相邻花心间距';
  result=arranged(origin,o,items);
  if(auto&&o.kind===3&&!result.parts){
   for(let p=o.pitch;p>=5&&!result.parts;p--){
    const test=arranged(origin,{...o,pitch:p},items);
    if(test.parts){o.pitch=p;result=test;$('#pitch').value=p;$('#pitchLabel').textContent='至少 '+p+' 格 · '+(p*PITCH).toFixed(2)+' mm'}
   }
  }
  const reshuffle=$('[data-action="remix"]');reshuffle.hidden=o.kind!==3&&o.variant===0;
  renderPlan()
 }
 all('[data-method]').forEach(b=>b.onclick=()=>{o.kind=+b.dataset.method;if(o.kind===2)o.count=Math.max(3,o.count);numbers();refresh(true)});
 all('[data-var]').forEach(b=>b.onclick=()=>{o.variant=+b.dataset.var;refresh(true)});
 $('#pitch').oninput=e=>{o.pitch=+e.target.value;auto=false;$('#autoPitch').checked=false;refresh()};
 $('#autoPitch').onchange=e=>{auto=e.target.checked;refresh()};
 $('[data-action="remix"]').onclick=()=>refresh(true);
 $('#autoCover').onclick=()=>{
  // Fit the current motif at its actual size. Test the unchanged hole map
  // before presenting a new grid, including clipped outlines and closed holes.
  const candidates=[];
  for(let rows=1;rows<=8;rows++)for(let cols=1;cols<=8;cols++){
   const pitch=Math.max(5,Math.ceil(.78*Math.max(cols>1?first.w:0,rows>1?first.h:0)));
   const limit=Math.min(cols>1?Math.floor((origin.size-first.w)/(cols-1)):75,rows>1?Math.floor((origin.rows-first.h)/(rows-1)):75);
   if(limit>=pitch)candidates.push({rows,cols,pitch,limit})
  }
  candidates.sort((a,b)=>b.cols*b.rows-a.cols*a.rows||Math.abs(a.cols-a.rows)-Math.abs(b.cols-b.rows));
  for(const {rows,cols,pitch,limit} of candidates){
   const options={kind:0,rows,cols,variant:0},flowers=Array(rows*cols).fill(first);
   for(let gap=Math.min(limit,Math.max(first.w,first.h)+1);gap>=pitch;gap--){
    if(!arranged(origin,{...options,pitch:gap},flowers,true).coords)continue;
    Object.assign(o,options,{pitch:gap});auto=false;$('#autoPitch').checked=false;
    numbers();refresh(true);
    if(cols>1&&gap<first.w||rows>1&&gap<first.h)$('#planNote').textContent+='，边瓣可能交叠';
    if(rows*cols===1)$('#planNote').textContent='当前尺寸只排得下一朵。可扩大底板，或在上身预览中选「花形满铺」。';
    return
   }
  }
  $('#planNote').textContent='当前花形与可用孔位不匹配，请检查封孔或调整底板大小。'
 };
 $('#fitHint').onclick=()=>boardSizes(false);
 $('#applyTiles').onclick=()=>{
  if(!result?.parts)return;
  result.fabric={options:{...o},source:origin};modal.close();setArtwork(result,true)
 };
 numbers();refresh(true)
}
function isolateFlower(){
 if(!doc.fabric)return;
 let d=solo(doc);
 if(!fitToBoard(d)){
  if(!expandForArt(d)){msg("当前底板外形容纳不下单花");return}
 }
 setArtwork(d,false)
}
function syncFabric(){
 const f=doc.fabric;
 $('#measure').textContent=measure(doc);el('design').classList.toggle('on',!!doc.design);el('design').title=silhouettes[doc.design?.cut||0]+' · '+(doc.design?.tpu?'TPU 单色':brocades[doc.design?.print||0])+' · '+availableCount(doc)+' 个扣孔';
 el('arrange').classList.toggle('on',!!f);
 el('remix').hidden=!f;
 syncBloomControls();
 if(f)el('roll').title+=' · 切回单花，可撤销恢复排布';
 el('solo').hidden=!f;
 $('#credit').title='作者：hhasteria';
 $('#title').textContent=f?layouts[f.options.kind]+' · '+new Set(doc.parts.map(o=>o.unitId).filter(Boolean)).size+' 朵':doc.random&&doc.parts.some(p=>p.k<7)?rollTitle(doc):doc.form==null?'自由创作':forms[doc.form].id;
}
