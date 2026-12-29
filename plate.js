'use strict';
const silhouettes=['方整','团圆','八角','八瓣','裁片'];
const brocades=['素面','莲瓣','如意云头','联珠','菱锦'];
const plainPlate=()=>({cut:0,print:0,ink:'#9a83c7',scale:13,marks:{}});
function plateCell(d,x,y){
 let cut=d.design?.cut;
 if(cut===4){
  if(d.design.trim?.[x+','+y])return false;
  cut=d.design.basis
 }
 if(!cut)return true;
 const w=d.size,h=nRows(d),u=(x+(w%2?0:.5))*2/w,v=(y-(h%2?0:.5))*2/h;
 const a=Math.abs(u),b=Math.abs(v);
 if(cut===1)return u*u+v*v<=1.00001;
 if(cut===2)return a+b<=1.42;
 if(a<=1/w||b<=1/h)return true;
 return Math.hypot(u,v)<=.891+.109*Math.cos(8*Math.atan2(v,u))
}
function closedCell(d,x,y){return d.design?.closed?.[x+','+y]===1}
function customLayout(d){return d.design?.closed&&Object.keys(d.design.closed).length>0}
function availableCount(d){
 if(!d.design?.cut&&!customLayout(d))return d.size*nRows(d);
 let n=0;const {l,r,b,t}=boardBounds(d);
 for(let x=l;x<=r;x++)for(let y=b;y<=t;y++)if(plateCell(d,x,y)&&!closedCell(d,x,y))n++;
 return n
}
function plateAnchors(parts){
 const points=[];
 for(const q of parts){
  if(q.k>=7)points.push(...axis.map(v=>add(q.a,v)));
  else {if(q.a.length===2)points.push(q.a);if(!isPort(q.b))points.push(q.b)}
 }
 return points
}
function fitShape(d){
 if(!d.design?.cut&&!customLayout(d))return true;
 const marks=plateAnchors(d.parts);
 const works=(dx,dy)=>marks.every(([x,y])=>fitsPanel(d,[x+dx,y+dy]));
 if(works(0,0))return true;
 const a=mountBounds(d.parts),g=boardBounds(d),options=[];
 for(let x=g.l-a.l;x<=g.r-a.r;x++)for(let y=g.b-a.b;y<=g.t-a.t;y++)options.push([x,y]);
 options.sort(([x,y],[u,v])=>x*x+y*y-u*u-v*v);
 const shift=options.find(v=>works(...v));if(!shift)return false;
 slide(d.parts,...shift);return true
}
function expandForArt(d){
 const a=mountBounds(d.parts);d.size=Math.max(a.w,d.size);d.rows=Math.max(a.h,nRows(d));
 while(!fitToBoard(d)){
  if(d.size===75&&d.rows===75)return false;
  d.size=Math.min(75,d.size+2);d.rows=Math.min(75,d.rows+2)
 }
 return true
}
function plateTint(d,x,y){
 const design=d.design?.tpu?d.design.layers:d.design;if(!design)return false;
 const mark=design.marks?.[x+','+y];if(mark!=null)return !!mark;
 const {print,scale:s}=design;if(!print)return false;
 const pos=(n,width)=>Math.abs(((n+(width%2?0:.5)+s*80+s/2)%s)-s/2);
 const a=pos(x,d.size),b=pos(-y,nRows(d)),u=a*2/s,v=b*2/s;
 if(print===5){
  const r=Math.hypot(u,v),theta=Math.atan2(v,u);
  const lobes=Math.cos(8*theta),petal=Math.cos(4*theta);
  return r<.135||r>.22&&r<.40+.075*petal||r>.55+.035*petal&&r<.84+.14*lobes&&lobes>-.75
 }
 if(print===1){
  const rad=Math.hypot(u,v),t=Math.atan2(v,u);
  return rad<.18||rad>.30&&rad<.76+.21*Math.cos(8*t)&&Math.abs(Math.cos(4*t))>.4||rad>1.19
 }
 if(print===2){
  const i=(y+100*s)%s;
  const k=i>=s/2?s/2:0,px=pos(x+k,d.size)*2/s,py=(i-k)*2/s;
  const wave=.38-.22*Math.cos(Math.PI*px)-.095*Math.cos(3*Math.PI*px);
  return py>=wave&&py<wave+.29||Math.hypot(px-.78,py-.38)<.16
 }
 if(print===3){
  const a=Math.min(u,v),b=Math.max(u,v),r=Math.hypot(a,b);
  const t=Math.round(Math.atan2(a,b)*6/Math.PI)*Math.PI/6;
  return Math.hypot(a-.77*Math.sin(t),b-.77*Math.cos(t))<.184||r<.245||r>1.24
 }
 return Math.abs(1-u-v)<.19||u+v<.32||u+v>1.68
}
function embellish(c,d,path){
 if(d.design?.tpu?!hasRelief(d.design.layers):!d.design?.print&&!Object.keys(d.design?.marks||{}).length)return;
 const {l,r,b,t}=boardBounds(d),accents=new Path2D();
 for(let y=b;y<=t;y++)for(let x=l;x<=r;x++)if(plateTint(d,x,y))
   accents.rect(x-(x===l?.57:.5),-y-(y===t?.57:.5),x===l||x===r?1.07:1,y===t||y===b?1.07:1);
 c.save();c.clip(path,'evenodd');c.fillStyle=reliefInk(d);c.fill(accents);c.restore()
}
// One contour shared by the flat board, the drawing pad and the cut walls in 3D.
const portNames=['收紧','圆孔','菱花','八瓣','手绘'];
const portSteps=32,portGauges=[3.4,3.8,4.2];
function portShape(a){
 const kind=a.profile||0;

 return Array.from({length:portSteps},(_,j)=>{
  const t=j*2*Math.PI/portSteps;
  const r=!kind?((a.gauge||3.8)/2+.06*(1-Math.cos(4*t)))/PITCH:kind===1?.375:kind===2?.355+.07*Math.cos(4*t):kind===3?.374+.053*Math.cos(8*t):a.radii?.[j]??.375;
  return [r*Math.cos(t),r*Math.sin(t)]
 })
}
function portMesh(a){
 const shape=portShape(a),vs=[],tri=[],edges=[];
 shape.forEach(([x,y],i)=>{
  const f=.5/Math.max(Math.abs(x),Math.abs(y)),j=2*i,k=(j+2)%(2*shape.length);
  vs.push(x*1e4,y*1e4,x*f*1e4,y*f*1e4);
  tri.push(j,j+1,k+1,j,k+1,k);edges.push(j,k)
 });
 return [vs,tri,edges]
}
function portRadii(a){
 const pts=portShape(a);
 if(pts.length===portSteps)return pts.map(p=>Math.hypot(...p));
 return Array.from({length:portSteps},(_,i)=>{
  const t=i*Math.PI*2/portSteps,c=Math.cos(t),s=Math.sin(t);
  for(let j=0;j<pts.length;j++){
   const [x,y]=pts[j],[u,v]=pts[(j+1)%pts.length],p=y*c-x*s,q=v*c-u*s;
   if(p<=1e-7&&q>=-1e-7&&(x*c+y*s)>0)return Math.hypot(x+(u-x)*p/(p-q),y+(v-y)*p/(p-q))
  }
  return .375
 })
}
function plateMenu(advice=null,openLayers=false){
 const d={...doc,design:copy(doc.design||plainPlate())},a=d.design;
 if(advice)Object.assign(a,advice,{cut:4});
 a.closed??={};a.profile??=0;a.gauge??=3.8;a.tpu=openLayers||(advice?.tpu??!mountType(doc));a.layers??=plainLayers();
 const opts=(list,key)=>list.map((s,i)=>'<button data-'+key+'="'+i+'">'+s+'</button>').join('');
 dialog('底板设计','<div class="arrange plate"><div class="sample"><canvas id="cloth" width="980" height="980" aria-label="底板与孔位预览"></canvas>'+
 '<div id="mapZoom" hidden><button id="mapMinus" aria-label="缩小底板">'+ico('Minus')+'</button><button id="mapFit">100%</button><button id="mapPlus" aria-label="放大底板">'+ico('Plus')+'</button></div><p id="plateInfo"></p></div>'+
 '<div class="plateOpts"><div class="molds plateTabs">'+opts(['外形与颜色','设计孔形','绘制孔位','暗花层数'],'platepage')+'</div>'+
 '<section id="plateStyle"><h3>底板材质</h3><div class="molds platePair">'+opts(['面料激光开孔','3D 打印 TPU'],'material')+'</div>'+
 '<h3>底板外形</h3><div class="molds depth">'+opts(silhouettes.slice(0,a.trim?5:4),'cut')+'</div>'+
 '<button id="toLayers" class="outlined"></button>'+
 '<div id="inkPattern"><h3>底板纹样</h3><div class="molds weaving">'+opts(brocades,'print')+'</div></div>'+
 '<div class="weaveColors"><label>底色<input type="color" id="ground"></label><label id="otherInk">纹样色<input type="color" id="accentInk"></label><button id="inkSwap" class="text">'+ico('RefreshCcw')+'对调</button><small id="tpuHint">仅底板用单色，插片可自由配色</small></div>'+
 '<div class="repeatSize"><label for="repeatScale">纹样大小</label><input type="range" id="repeatScale" min="7" max="29" step="2"><output id="pitchInk"></output></div>'+
 '<div class="weaveTools"><label><input type="checkbox" id="seeFlowers" checked>显示插片</label><label id="drawInk"><input type="checkbox" id="weaveDraw">手绘纹样</label><button id="clearInk" class="text">清除手绘</button></div></section>'+
 reliefMarkup()+
 '<section id="portPanel" hidden><h3>整板孔形</h3><div class="molds portTypes">'+opts(portNames,'profile')+'</div>'+
 '<div id="gauges" class="molds plateTabs">'+opts(portGauges.map(v=>v+" mm"),"gauge")+'</div>'+
 '<div class="portAdjust"><canvas id="portPad" width="440" height="440" aria-label="拖动绘制单孔轮廓"></canvas><div><b id="portTitle"></b><output id="portMM"></output>'+
 '<label><input type="checkbox" id="portSym" checked>四向对称</label><button class="text" id="portBack">撤销描画</button></div></div><p class="portTip">沿紫色轮廓拖动，向外扩大、向内收小。改孔形后需先试扣。</p></section>'+
 '<section id="portMap" hidden><h3>在预览上点按或拖动</h3><div class="molds depth">'+opts(['切换','开孔','封孔','移动'],'holebrush')+'</div>'+
 '<h3>同步绘制</h3><div class="molds plateTabs">'+opts(['自由','左右对称','四向对称'],'mirrors')+'</div>'+
 '<div class="mapActions"><button id="backMap" class="text">撤销一笔</button><button id="blankMap" class="text">封全部空孔</button><button id="allMap" class="text">恢复全孔</button></div>'+
 '<p class="portTip"><i></i>豆沙粉为已占孔，绘制时自动保留。点「移动」拖动放大后的底板。</p></section>'+
 '<p id="cutNote" role="status"></p><div class="actions"><button class="outlined" data-act="close">取消</button><button class="primary" id="plateApply">使用底板</button></div></div></div>',true);
 const canvas=$('#cloth'),ctx=canvas.getContext('2d'),show=$('#seeFlowers'),hand=$('#weaveDraw'),pad=$('#portPad');
 let lastView,brush=null,last=null,tab=openLayers?3:0,which=0,mirror=0,factor=1,offset=[0,0],drag=null,padLast=null,locked=false;
 const anchors=plateAnchors(d.parts),busy=new Set(anchors.map(p=>p.join())),bb=boardBounds(d),mapSteps=[],padSteps=[];
 const setOn=(key,n)=>all('[data-'+key+']').forEach(b=>{const on=+b.dataset[key]===n;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
 const layers=layerEditor(d,refresh);
 $('#toLayers').onclick=()=>{tab=3;refresh()};
 function paintPad(){
  const c=pad.getContext('2d'),shape=portShape(a),path=poly(new Path2D(),shape);
  c.setTransform(400,0,0,400,220,220);c.fillStyle='#efebf6';c.fillRect(-.55,-.55,1.1,1.1);
  c.fillStyle='#fff';c.fill(path);c.lineWidth=.004;c.strokeStyle='#dcd6e7';c.beginPath();c.moveTo(-.55,0);c.lineTo(.55,0);c.moveTo(0,-.55);c.lineTo(0,.55);c.stroke();
  c.strokeStyle='#74509e';c.lineWidth=.011;c.stroke(path);c.fillStyle='#74509e';
  const radii=portRadii(a);for(let i=0;i<portSteps;i+=2){
   const t=i*Math.PI*2/portSteps;c.beginPath();c.arc(Math.cos(t)*radii[i],Math.sin(t)*radii[i],.018,0,Math.PI*2);c.fill()
  }
  const span=axis=>{const v=shape.map(p=>p[axis]);return ((Math.max(...v)-Math.min(...v))*PITCH).toFixed(2)};
  $('#portTitle').textContent=portNames[a.profile]+' · 宽 × 高';$('#portMM').textContent=span(0)+' × '+span(1)+' mm';$('#portBack').disabled=!padSteps.length
 }
 function refresh(){
  const missing=anchors.filter(p=>!fitsPanel(d,p)),count=availableCount(d),map=tab===2,dark=tab===3,ink=dark?layers.draw.checked:!tab&&!a.tpu&&hand.checked;
  $('[data-platepage="3"]').hidden=$('#toLayers').hidden=!a.tpu;
  $('#toLayers').textContent='暗花层数 · '+layerSummary(d)+'　调整 ›';
  $('#reliefPanel').hidden=!dark;
  if(dark)layers.sync();
  for(const [key,n] of Object.entries({print:a.print,cut:a.cut,material:+a.tpu,profile:a.profile,platepage:tab,holebrush:which,mirrors:mirror}))setOn(key,n);
  setOn('gauge',portGauges.indexOf(a.gauge));$('#gauges').hidden=!!a.profile;
  $('#plateStyle').hidden=tab!==0;$('#portPanel').hidden=tab!==1;$('#portMap').hidden=$('#mapZoom').hidden=!map;
  for(const sel of ['#inkPattern','#otherInk','#inkSwap','.repeatSize','#drawInk','#clearInk'])$(sel).hidden=a.tpu;
  $('#tpuHint').hidden=!a.tpu;$('#tpuHint').textContent=mountNote(d,0);
  $('#ground').value=d.board;$('#accentInk').value=a.ink;$('#repeatScale').value=a.scale;
  $('#repeatScale').disabled=!a.print;$('#pitchInk').textContent=a.print?(a.scale*PITCH).toFixed(1)+' mm':'—';
  $('#plateInfo').textContent=measure(d)+' · '+count+' 孔'+(a.tpu?' · '+layerSummary(d):'');
  $('#plateApply').disabled=!!missing.length||!count;
  if(advice)$('#plateApply').textContent=a.cut===4?'应用修边，可撤销':'应用底板';
  $('#cutNote').classList.toggle('warn',!!missing.length||!count||locked);
  $('#clearInk').disabled=!Object.keys(a.marks).length;
  $('#backMap').disabled=!mapSteps.length;$('#allMap').disabled=!customLayout(d);
  $('#mapFit').textContent=Math.round(100*factor)+'%';$('#mapMinus').disabled=factor<=1;$('#mapPlus').disabled=factor>=12;
  $('#cutNote').textContent=missing.length?'红圈处有 '+missing.length+' 个扣孔超出外形，请换外形或先移位。':!count?'请先开孔，再使用底板。':locked?'已占孔不能封闭，请先移走插片。':map?('空闲 '+(count-busy.size)+' 孔 · 已占 '+busy.size+' 孔'+(factor===1&&bb.w>18?' · 可放大后绘制':'')):dark?(ink?'在预览上拖动切换底面和花纹，孔位不变。':'层数含首层，同色 TPU 越厚预览越深。实物深浅随耗材变化，改厚后请试扣。'):tab===1?'孔距 '+PITCH.toFixed(2)+' mm'+(a.tpu?' · 板厚 '+layerSummary(d):''):ink?'点按或拖动上色，再点一次擦除。':a.tpu?'可在「设计孔形」调整轮廓，在「绘制孔位」排出花纹。':'沿整孔裁边，保留的孔都能选。';
  canvas.classList.toggle('brush',ink||map);canvas.style.cursor=map&&which===3?'grab':'';
  lastView=render(canvas,{...d,parts:(dark?layers.preview.checked:!tab&&show.checked)?doc.parts:[]},{base:true,fit:.93,zoom:map?factor:1,pan:map?offset:[0,0],fine:doc.parts.length<90});
  const {unit,dx,dy}=lastView;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.lineWidth=5;ctx.strokeStyle='#c92e46';
  for(const [x,y] of missing){ctx.beginPath();ctx.arc(dx+x*unit,dy-y*unit,Math.max(7,unit*.53),0,2*Math.PI);ctx.stroke()}
  if(map){
   ctx.fillStyle=holeInk.busy;ctx.strokeStyle='white';ctx.lineWidth=unit*.056;
   for(const [x,y] of anchors){
    const px=dx+x*unit,py=dy-y*unit;
    ctx.beginPath();ctx.arc(px,py,unit*.245,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(px-unit*.14,py);ctx.lineTo(px+unit*.14,py);ctx.stroke()
   }
   ctx.fillStyle='rgba(60,47,90,.32)';
   for(const key in a.closed){const [x,y]=key.split(',').map(Number);if(!withinPlate(d,[x,y]))continue;
    ctx.beginPath();ctx.arc(dx+x*unit,dy-y*unit,unit*.046,0,2*Math.PI);ctx.fill()}
  }
  ctx.restore();if(tab===1)paintPad()
 }
 function buttons(key,fn){for(const b of all('[data-'+key+']'))b.onclick=()=>{locked=false;fn(+b.dataset[key]);refresh()}}
 for(const field of ['print','cut'])buttons(field,n=>a[field]=n);
 buttons('material',n=>{a.tpu=!!n;hand.checked=false});
 buttons('platepage',n=>tab=n);buttons('holebrush',n=>which=n);buttons('mirrors',n=>mirror=n);
 const savePad=()=>{padSteps.push([a.profile,a.radii?.slice(),a.gauge]);if(padSteps.length>40)padSteps.shift()};
 buttons('gauge',i=>{savePad();a.gauge=portGauges[i];a.profile=0});
 buttons('profile',n=>{if(n===a.profile)return;savePad();if(n===4&&!a.radii)a.radii=portRadii(a);a.profile=n});
 $('#portBack').onclick=()=>{if(padSteps.length){[a.profile,a.radii,a.gauge]=padSteps.pop();refresh()}};
 function shapeStroke(e){
  const box=pad.getBoundingClientRect(),x=((e.clientX-box.left)/box.width-.5)*1.1,y=((e.clientY-box.top)/box.height-.5)*1.1;
  const r=clamp(Math.hypot(x,y),.235,.43),n=portSteps;
  const idx=Math.round(n*Math.atan2(y,x)/(2*Math.PI));
  const step=padLast?((idx-padLast.idx+1.5*n)%n)-n/2:0,steps=Math.max(1,Math.abs(step));
  for(let j=1;j<=steps;j++){
   const i=idx-(steps-j)*Math.sign(step),v=padLast?padLast.r+(r-padLast.r)*j/steps:r;
   for(let k=0;k<($('#portSym').checked?4:1);k++)a.radii[(i+n+k*n/4)%n]=+v.toFixed(4)
  }
  padLast={idx,r};refresh()
 }
 pad.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;pad.setPointerCapture(e.pointerId);savePad();a.radii=portRadii(a);a.profile=4;padLast=null;shapeStroke(e)};
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))shapeStroke(e)};
 $('#ground').oninput=e=>{d.board=e.target.value;refresh()};
 $('#accentInk').oninput=e=>{a.ink=e.target.value;refresh()};
 $('#inkSwap').onclick=()=>{[d.board,a.ink]=[a.ink,d.board];refresh()};
 $('#repeatScale').oninput=e=>{a.scale=+e.target.value;refresh()};
 $('#clearInk').onclick=()=>{a.marks={};refresh()};
 show.onchange=refresh;hand.onchange=()=>{if(hand.checked)show.checked=false;refresh()};
 function saveMap(){mapSteps.push({...a.closed});if(mapSteps.length>32)mapSteps.shift();locked=false}
 $('#backMap').onclick=()=>{if(mapSteps.length){a.closed=mapSteps.pop();locked=false;refresh()}};
 $('#allMap').onclick=()=>{saveMap();a.closed={};refresh()};
 $('#blankMap').onclick=()=>{
  saveMap();for(let x=bb.l;x<=bb.r;x++)for(let y=bb.b;y<=bb.t;y++)if(plateCell(d,x,y)&&!busy.has(x+','+y))a.closed[x+','+y]=1;
  which=1;refresh()
 };
 function panClamp(){
  offset=offset.map((v,j)=>{const lim=490*Math.max(0,.93*factor*(j?bb.h:bb.w)/Math.max(bb.w,bb.h)-.93);return clamp(v,-lim,lim)})
 }
 function scaleMap(z,x=490,y=490){
  const next=clamp(z,1,12);
  offset=offset.map((v,j)=>(v+490-(j?y:x))*next/factor);
  factor=next;panClamp();refresh()
 }
 $('#mapPlus').onclick=()=>scaleMap(factor*1.7);$('#mapMinus').onclick=()=>scaleMap(factor/1.7);$('#mapFit').onclick=()=>scaleMap(1);
 function where(e){const rect=canvas.getBoundingClientRect();return [(e.clientX-rect.left)*980/rect.width,(e.clientY-rect.top)*980/rect.height]}
 function dab(e){
  const {dx,dy,unit}=lastView,[px,py]=where(e);
  if(drag){offset=[px-drag[0],py-drag[1]];panClamp();refresh();return}
  const x=Math.round((px-dx)/unit),y=Math.round((dy-py)/unit),map=tab===2;
  if(!withinPlate(d,[x,y])){last=null;return}
  if(brush===null){
   if(map){saveMap();brush=which===2?1:which===1?0:+!closedCell(d,x,y)}
   else{if(tab===3)layers.save();brush=plateTint(d,x,y)?0:1}
  }
  const n=last?Math.max(Math.abs(x-last[0]),Math.abs(y-last[1])):1;
  if(!n)return;
  for(let i=1;i<=n;i++){
   const p=last?[x,y].map((v,j)=>Math.round(last[j]+(v-last[j])*i/n)):[x,y];
   if(!map){if(withinPlate(d,p))(tab===3?a.layers:a).marks[p.join()]=brush;continue}
   const [u,v]=p,U=bb.l+bb.r-u,V=bb.t+bb.b-v;
   const targets=mirror===2?[[u,v],[U,v],[u,V],[U,V]]:mirror?[[u,v],[U,v]]:[p];
   for(const pos of targets){
    if(!withinPlate(d,pos))continue;
    const key=pos.join();
    if(!brush)delete a.closed[key];else if(busy.has(key))locked=true;else a.closed[key]=1
   }
  }
  last=[x,y];refresh()
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!(tab===2||tab===3&&layers.draw.checked||!tab&&!a.tpu&&hand.checked))return;
  last=brush=drag=null;
  if(tab===2){
   const [x,y]=where(e);
   if(which===3)drag=[x-offset[0],y-offset[1]];
   else if(e.pointerType==='touch'&&lastView.unit*canvas.clientWidth/980<17){scaleMap(factor*22*980/(canvas.clientWidth*lastView.unit),x,y);return}
  }
  canvas.setPointerCapture(e.pointerId);dab(e)
 };
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))dab(e)};
 canvas.onlostpointercapture=()=>{brush=last=drag=null};
 $('#plateApply').onclick=()=>{
  if(!availableCount(d)||anchors.some(p=>!fitsPanel(d,p)))return;
  remember();doc.board=d.board;doc.design=a;modal.close();cancel();base=true;resetView();
  if(!withinPlate(doc,pivot))pivot=[0,0];
  update()
 };
 refresh()
}
// Overlay only in the editor. Exports always use the artwork renderer directly.
function markTaken(ctx,occ){
 const active=occ?moveUI?.plan?.moved||new Set([moving,radialSeed]):new Set();
 const occupied=[],movingHoles=[];
 for(const o of doc.parts){
  const target=active.has(o.id)?movingHoles:occupied;
  target.push(...plateAnchors([o]))
 }
 ctx.save();
 const r=Math.min(.275,Math.max(.205,2.65*devicePixelRatio/layer.unit));
 for(const [list,color] of [[occupied,holeInk.busy],[movingHoles,'#8c58c8']]){
  if(!list.length)continue;
  const discs=new Path2D(),lines=new Path2D();
  for(const [x,y] of list){
   discs.moveTo(x+r,-y);discs.arc(x,-y,r,0,2*Math.PI);
   lines.moveTo(x-.54*r,-y);lines.lineTo(x+.54*r,-y)
  }
  ctx.fillStyle=color;ctx.fill(discs);ctx.lineWidth=r*.20;ctx.strokeStyle='#fff';ctx.stroke(discs);ctx.lineWidth=r*.29;ctx.stroke(lines)
 }
 if(occ&&slotMode){
  for(const o of doc.parts)if(!active.has(o.id))for(const ref of supports(o)){
   const q=resolveMount(ref,stage.gs);
   ctx.lineWidth=r*.20;ctx.strokeStyle='#fff';ctx.fillStyle=holeInk.busy;ctx.beginPath();ctx.arc(q[0],-q[1],r,0,2*Math.PI);ctx.fill();ctx.stroke()
  }
 }
 ctx.restore()
}
