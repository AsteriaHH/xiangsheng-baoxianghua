'use strict';
// Use the same cross-sections, vertex displacement and UV origin as the dress renderer.
function garmentFront(form,garment=0){
 const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const rows=[];
 for(let y=245;y<=1082;y++){
  const [,,w,h]=form.at(y),radius=(w+h)*.5;
  const maxA=garment>=5||y<273?Math.PI/2:y<395?Math.PI/2-.45*Math.sin(Math.PI*(y-273)/122):Math.PI/2;
  const limit=radius*maxA,arc=[0],points=[];
  for(let u=0;u<=Math.ceil(limit);u++){
   const p=form.surface(y,u/radius);
   points.push(p);if(u)arc[u]=arc[u-1]+dist3(p,points[u-1])
  }
  const princess=y<375?47+62*Math.pow((375-y)/60,2):y<510?47-(y-375)*.068:38+(y-510)*.069;
  rows[y]={limit,arc,points,princess,radius}
 }
 function section(u,y){
  const row=rows[Math.round(y)];
  if(!row||Math.abs(u)>row.limit)return null;
  const j=Math.round(Math.abs(u)),p=row.points[j];
  return {s:Math.sign(u)*row.arc[j],p:[Math.sign(u)*p[0],p[1],p[2]]}
 }
 function issue(u,v,n,style){
  const y=Math.round(v),a=Math.abs(u),row=rows[y];
  if(garment===3&&v<467+n)return '裙腰';
  if(garment===1&&v>536-n)return '马甲下摆';
  if(garment>=5&&row){
   if(styleEdge(garment,u/row.radius,v,false)<n)return v>(garment===5?560:405)?'外套下摆':garment===5?'西装领口':'领口';
   if(garment===5&&v>450&&Math.abs(u-8)<n+4)return '门襟';
   if(garment===7&&v>400&&v<585&&Math.abs(a/row.radius*123-106)<n+5)return '手臂开口'
  }
  const top=245+27*Math.cos(Math.min(Math.PI/2,a/46.5))**3;
  if(v<top+n)return a<72?'领口':'肩线';
  if(v>1082-n)return '下摆';
  if(garment&&row&&styleEdge(garment,u/row.radius,v,false)<n){
   return v<(garment===1?440:600)?'领口或肩带':'衣片下摆'
  }
  if(!row||a>row.limit||row.arc[Math.floor(row.limit)]-row.arc[Math.round(a)]<n)return y<395?'袖窿':'侧缝';
  if(style===1&&Math.abs(v-509)<=Math.max(.5,n))return '腰节缝';
  if(style===2&&y>=313&&row.princess<=row.limit&&Math.abs(row.arc[Math.round(a)]-row.arc[Math.round(row.princess)])<=n)return '公主线';
  return ''
 }
 function lines(c,style,guidesOnly=false){
  c.save();c.lineWidth=1.5;c.strokeStyle='#74509c';c.setLineDash([5,4]);
  c.beginPath();
  for(const sign of [-1,1]){
   if(!guidesOnly&&!garment){
   c.moveTo(0,272);
   for(let u=1;u<74;u++)c.lineTo(sign*u,245+27*Math.cos(u/46.5)**3);
   for(let y=245;y<=1082;y+=2)c.lineTo(sign*rows[y].limit,y);
   c.lineTo(0,1082);
   }
   if(style===2){
    c.moveTo(sign*rows[313].limit,313);
    for(let y=313;y<=1082;y+=2)c.lineTo(sign*Math.min(rows[y].limit,rows[y].princess),y)
   }
  }
  if(garment&&!guidesOnly){
   // Trace both hems along meridians, including the two separate straps.
   for(const direction of [-1,1]){
    let start=true;
    for(let i=-180;i<=180;i++){
     const angle=i*Math.PI/360;
     let y=direction<0?1082:245;
     while(rows[y]&&(styleEdge(garment,angle,y,false)<0||y<245+27*Math.cos(angle)**3))y+=direction;
     if(!rows[y]){start=true;continue}
     const u=clamp(angle*rows[y].radius,-rows[y].limit,rows[y].limit);
     if(start)c.moveTo(u,y);else c.lineTo(u,y);start=false
    }
   }
   for(const sign of [-1,1]){
    let start=true;
    for(let y=245;y<=1082;y+=2){
     const u=sign*rows[y].limit;
     if(styleEdge(garment,u/rows[y].radius,y,false)<0){start=true;continue}
     if(start)c.moveTo(u,y);else c.lineTo(u,y);start=false
    }
   }
  }
  if(style===1){c.moveTo(-rows[509].limit,509);c.lineTo(rows[509].limit,509)}
  c.stroke();c.restore()
 }
 function measure(spans){
  let best=0,extra=0;
  for(const [y,[a,b]] of spans){
   const A=section(a,y),B=section(b,y);
   if(!A||!B)continue;
   const arc=B.s-A.s;
   if(arc>best){best=arc;extra=Math.max(0,best-dist3(A.p,B.p))}
  }
  return best?'横弧约 '+Math.round(best/wearRatio)+' mm，比弦长多 '+(extra/wearRatio).toFixed(1)+' mm':''
 }
 return {issue,lines,measure,origin:form.origin}
}


function panelAdvisor(d,dress,form,garment=0){
 const surf=garmentFront(form,garment),suggest=flowerAdvisor(d,surf);
 const {l,r,t,b}=boardBounds(d),anchors=new Set(plateAnchors(d.parts).map(p=>p.join()));
 const cells=[],pitch=PITCH*wearRatio;
 for(let x=l;x<=r;x++)for(let y=b;y<=t;y++)if(plateCell(d,x,y)){
  cells.push({x,y,u:x-(l+r)/2,v:(t+b)/2-y,key:x+','+y})
 }
 function connected(kept){
  if(!kept.size)return false;
  const keys=new Set(kept),q=[keys.values().next().value];
  keys.delete(q[0]);
  while(q.length){
   const [x,y]=q.pop().split(',').map(Number);
   for(const k of [(x-1)+','+y,(x+1)+','+y,x+','+(y-1),x+','+(y+1)])if(keys.delete(k))q.push(k)
  }
  return !keys.size
 }
 function advise(c,cfg,n,three=false){
  const style=+$('#cutStyle').value,center=surf.origin(cfg),spans=new Map();
  const track=(u,v)=>{
   const y=Math.round(v/4)*4;
   const span=spans.get(y)||[Infinity,-Infinity];
   span[0]=Math.min(span[0],u);span[1]=Math.max(span[1],u);spans.set(y,span)
  };
  const rad=cfg.rotation*Math.PI/180,cs=Math.cos(rad)*pitch,sn=Math.sin(rad)*pitch;
  const kept=new Set(),trim={},bad=[],risks=[],edges=new Set();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const cell of cells){
   const {u,v,x,y,key}=cell;
   let inside=true;
   const U=center+u*cs-v*sn,V=cfg.y+u*sn+v*cs;
   for(const h of [-.57,0,.57])for(const k of [-.57,0,.57]){
    const hit=surf.issue(U+h*cs-k*sn,V+h*sn+k*cs,n*wearRatio,+style);
    if(hit){inside=false;edges.add(hit)}
   }
   if(inside){
    track(U-pitch*.5,V);track(U+pitch*.5,V);
    kept.add(key);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
   }else{
    trim[key]=1;bad.push(cell);
    if(anchors.has(key))risks.push(cell)
   }
  }
  c.save();
  if(three)surf.lines(c,style);
  else{
   if(style||garment){c.save();if(garment<5)c.clip(dress);c.translate(cfg.x-center,0);surf.lines(c,style,!garment);c.restore()}
   if(!garment){c.strokeStyle='#805396';c.lineWidth=1.9;c.setLineDash([6,5]);c.stroke(dress);c.setLineDash([])}
  }
  c.translate(three?center:cfg.x,cfg.y);c.rotate(rad);c.scale(pitch,pitch);
  c.fillStyle='rgba(217,86,113,.48)';c.beginPath();
  for(const {u,v} of bad)c.rect(u-.5,v-.5,1,1);
  c.fill();
  c.lineWidth=.32;c.strokeStyle='#976025';c.fillStyle='#ffe6a6';
  for(const {u,v} of risks){c.beginPath();c.arc(u,v,.74,0,2*Math.PI);c.fill();c.stroke()}
  suggest(c,cfg,n,style,center,cs,sn,three);
  c.restore();
  const count=bad.length,ok=connected(kept),over=d.size>37||nRows(d)>37;
  $('#cutHead').textContent=!kept.size?'请将底板移回衣身':!count?'整块位于预留线内':risks.length?'先移开受影响的扣孔':!ok?'建议沿分割线分片':'可沿外缘逐格修边';
  $('#cutHead').classList.toggle('blocked',!ok||!!risks.length);
  $('#cutPlace').textContent=(edges.size?[...edges].join('、')+' · ':'')+'需避让 '+count+' 格';
  $('#cutAnchors').textContent='冲突孔 '+risks.length+' 个'+(risks.length?'，如第 '+(t-risks[0].y+1)+' 行第 '+(risks[0].x-l+1)+' 列':'');
  $('#cutSpan').textContent=kept.size?'保留范围约 '+(+mm(maxX-minX+1)).toFixed(1)+' × '+(+mm(maxY-minY+1)).toFixed(1)+' mm':'请拖动面料重新定位';
  $('#cutLimit').textContent=mountType(d)?'激光开孔需核对实际布幅与加工幅面。':over?'原板超过 240 mm，需先缩小或分块。':'';
  $('#cutCurve').textContent=surf.measure(spans);
  const upper=cfg.y-(Math.abs(cs)*nRows(d)+Math.abs(sn)*d.size)/2,lower=cfg.y*2-upper;
  const sewing=edges.has('公主线')||edges.has('腰节缝')?'沿分割线分片，扣孔避开缝份。':upper<425&&lower>328?'胸部起伏大，避开胸省尖，先试窄片。':upper<535&&lower>480?'腰部收省，留出弯腰活动量。':upper<695&&lower>585?'臀围处先核对坐姿松量。':upper>=695?'裙摆有放量，分片后对齐相邻花位。':'肩部和袖窿需留出抬臂空间。';
  const detail=garment===5?'避开翻驳线、门襟和袋口，肩部另留垫肩余量。':
   garment===6?'避开门襟和袖窿，先核对箱型短外套的下摆折边。':
   garment===7?'沿放摆方向分段排花，留出手臂开口。':
   garment===3?'避开腰头和褶底，先核对褶面展开宽度。':
   garment===1&&edges.has('马甲下摆')?'把花位上移，避开马甲下摆和门襟。':
   garment===4&&edges.has('衣片下摆')?'顺斜摆分段排花，留出折边宽度。':
   garment===2&&edges.has('领口或肩带')?'先核对肩带净宽，较大的花移到领口下方。':sewing;
  $('#cutAdvice').textContent=detail+(mountType(d)?'按布纹方向对花，缝合线内避开孔位。':'先用小块试弯，避免整板跨缝。');
  $('#cutApply').disabled=!count||!ok||!!risks.length;
  return {tpu:!mountType(d),trim:{...(d.design?.cut===4?d.design.trim:{}),...trim},basis:d.design?.cut===4?d.design.basis:d.design?.cut||0}
 }
 return advise
}
function cutTools(){
 return '<div class="cutTools"><div class="wearHead"><strong>裁片建议</strong><button class="text" id="cutBack">返回上身</button></div>'+
 '<div class="wearMeta">单块前片 · 拖动调整位置</div>'+
 '<div class="cutMode"><select id="cutStyle" aria-label="前片结构"><option value="0">连身前片</option><option value="1">腰节拼接</option><option value="2">公主线分片</option></select><button id="turnCut">3D 曲面检查</button></div>'+
 '<div class="seg" id="cutViews"><button>全身</button><button>衣身</button><button>局部</button></div>'+
 '<div class="wearAngle"><label for="cutAllowance">缝线避让</label><input id="cutAllowance" type="range" min="0" max="25" step="1" value="10"><output id="cutMM">10 mm</output></div>'+
 '<section id="fitPanel"><div class="fitTitle"><strong id="fitHead" aria-live="polite"></strong><button id="fitEdit" class="text"></button></div><div id="fitGroup"></div><div id="fitList"></div></section>'+
 '<div class="cutReadout" role="status"><b id="cutHead"></b><span id="cutPlace"></span><span id="cutAnchors"></span><span id="cutCurve"></span><span id="cutSpan"></span><span id="cutLimit"></span></div>'+
 '<p id="cutAdvice"></p><div class="cutKey"><span>建议修掉</span><span>占用孔冲突</span></div>'+
 '<div class="cutLinks"><button class="outlined" id="cutResize">调整板宽高</button><button class="outlined" id="cutMove">修改扣孔</button></div>'+
 '<button id="cutApply" class="primary">预览修边底板</button>'+
 '<small>整花为上身占幅，单瓣为展开净长。紫线标出选中件，建议按单块前片估算，请用纸样复核。</small></div>'
}

// Samples come from the bent outlines, in plate pitches. Cache fixed-hole
// trials between drags. No change is written into the user's arrangement.
function flowerAdvisor(d,surf){
 const {l,r,t,b}=boardBounds(d),midX=(l+r)/2,midY=(t+b)/2;
 const geometryMap=geometry(d.parts),units=new Map(),trials=new Map(),pieces=[];
 const anchors=d.parts.filter(o=>o.k>=7),membership=new Map();
 let lastUnit=Math.max(0,...d.parts.map(o=>o.unitId||0));
 const heartUnits=anchors.map(o=>o.unitId||++lastUnit);
 function contour(g){
  const pts=piecePath(g,projection(false)).points,out=[];
  for(let j=0;j<pts.length;j++){
   const a=pts[j],b=pts[(j+1)%pts.length],n=Math.max(1,Math.ceil(dist(a,b)/.16));
   for(let i=0;i<n;i++)out.push([a[0]+(b[0]-a[0])*i/n-midX,a[1]+(b[1]-a[1])*i/n+midY])
  }
  return out
 }
 for(const [i,o] of d.parts.entries()){
  const g=geometryMap.get(o.id),p=o.k>=7?o.a:g.coord(.5);
  let id=o.unitId||membership.get(supports(o)[0]?.[0]);
  if(!id){
   let best=Infinity;id=1;
   anchors.forEach((a,j)=>{const dd=dist(p,a.a);if(dd<best){id=heartUnits[j];best=dd}})
  }
  membership.set(o.id,id);
  if(!units.has(id))units.set(id,{id,items:[]});
  const item={o,g,no:i+1,id,pts:contour(g),fasteners:plateAnchors([o]).map(([x,y])=>[x-midX,midY-y])};
  units.get(id).items.push(item);pieces.push(item)
 }
 for(const group of units.values()){
  const [x,y,r,b]=bounds(group.items.flatMap(q=>q.pts)),heart=group.items.find(q=>q.o.k>=7);
  group.size=[r-x,b-y];group.center=heart?[heart.o.a[0]-midX,midY-heart.o.a[1]]:[(x+r)/2,(y+b)/2]
 }
 function trial(item,pct){
  const key=item.o.id+':'+pct;
  if(trials.has(key))return trials.get(key);
  const changed=new Set([item.o.id]),gs=new Map(geometryMap),out=[];
  for(const o of d.parts){
   if(!changed.has(o.id)&&!supports(o).some(ref=>changed.has(ref[0])))continue;
   changed.add(o.id);
   geometry([o===item.o?{...o,scale:pct/100}:o],gs);
   const g=gs.get(o.id);
   if(o.k<7&&(g.span>pieceLength(g)+1e-6||g.len<.25)){out.length=0;break}
   out.push(contour(g))
  }
  if(trials.size<1800)trials.set(key,out);
  return out
 }
 const mm=value=>(value*PITCH).toFixed(1);
 const dims=([w,h],s=1)=>mm(w*s)+' × '+mm(h*s);
 let selectedId=null,latest=[],lastPose;
 const panel=$('#fitPanel'),list=$('#fitList');
 list.onclick=e=>{
  const row=e.target.closest('[data-fit]');if(!row)return;
  selectedId=+row.dataset.fit;panel.dispatchEvent(new Event('highlight'))
 };
 $('#fitEdit').onclick=()=>{
  const item=latest.find(q=>q.o.id===selectedId)||latest[0];if(!item)return;
  if(wearLast&&lastPose)Object.assign(wearLast,lastPose);
  modal.close();cancel();mode='view';base=true;tilt=false;group=false;pick(item.o);resetView();hot=[item.o.id];update(false);
  if(item.goal){sizeDialog();$('#scaleValue').value=item.goal;$('#scaleValue').oninput()}else beginMove(item.o)
 };
 return (c,cfg,n,style,center,cs,sn,three)=>{
  const hit=(x,y)=>surf.issue(center+x*cs-y*sn,cfg.y+x*sn+y*cs,n*wearRatio,style);
  const check=pts=>{for(const [x,y] of pts){const reason=hit(x,y);if(reason)return reason}return ''};
  const conflicts=[];
  for(const item of pieces){
   const reason=check(item.pts);
   const caught=item.fasteners.find(p=>hit(...p));
   if(!reason&&!caught)continue;
   const {o}=item,heart=o.k>=7;
   let goal=0;
   if(!caught)for(let p=Math.round(scaleOf(o)*100)-1;p>=(heart?92:85);p--){
    const test=trial(item,p);
    if(!test.length)break;
    if(!test.some(check)){goal=p;break}
   }
   const current=heart?dims(Object.values(dimensionsOf(o.k)),scaleOf(o)):mm(pieceLength(o));
   const target=goal?(heart?dims(Object.values(dimensionsOf(o.k)),goal/100):mm(L[o.k]*goal/100)):'';
   const label='第 '+item.id+' 朵 · '+item.no+' 号 '+names[o.k],why=caught?hit(...caught):reason;
   const advice=goal?current+' → '+target+' mm · 调至 '+goal+'%':
    current+' mm · '+(caught?'移扣孔 '+(Math.round(midY-caught[1])===t?'第 1 行':(t-Math.round(midY-caught[1])+1)+' 行')+' '+(Math.round(midX+caught[0])-l+1)+' 列':'请移位或换短片');
   conflicts.push({...item,goal,label,why,advice})
  }
  conflicts.sort((a,b)=>Number(!!b.goal)-Number(!!a.goal)||a.id-b.id);
  latest=conflicts;lastPose={x:cfg.x,y:cfg.y};
  panel.hidden=!pieces.length;
  const active=conflicts.find(q=>q.o.id===selectedId)||conflicts[0];
  selectedId=active?.o.id??null;
  $('#fitEdit').hidden=!active;
  $('#fitEdit').textContent=active?.goal?'调整这片':'移位改孔';
  const count=new Set(conflicts.map(q=>q.id)).size;
  $('#fitHead').textContent=active?count+' 朵 · '+conflicts.length+' 件需调整':'所有花形均已避开缝线';
  const info=$('#fitGroup');
  info.hidden=!active;
  if(active){
   const unit=units.get(active.id),[cx,cy]=unit.center;
   let fit=0;
   if(!hit(cx,cy)){
    for(let p=99;p>=40;p--){
     const s=p/100;
     if(unit.items.every(item=>item.pts.every(([x,y])=>!hit(cx+(x-cx)*s,cy+(y-cy)*s)))){fit=p;break}
    }
   }
   info.textContent='第 '+unit.id+' 朵 · '+dims(unit.size)+' mm'+(fit?' → '+dims(unit.size,fit/100)+' mm（'+fit+'%，需重新排孔）':' · 请先拖动整花避线');
  }
  const html=conflicts.map(item=>'<button type="button" data-fit="'+item.o.id+'" aria-pressed="'+(item===active)+'"><b>'+item.label+'</b><i>'+item.why+'</i><span>'+item.advice+'</span></button>').join('');
  if(list.innerHTML!==html){let top=list.scrollTop;list.innerHTML=html;list.scrollTop=top}
  list.hidden=!active;
  c.save();
  for(const item of conflicts){
   const path=poly(new Path2D(),item.pts);
   c.lineWidth=item===active?.18:.085;c.strokeStyle=item===active?'#7738bc':'#ba365f';c.stroke(path);
   if(item===active){c.fillStyle='#874eb640';c.fill(path,'evenodd')}
  }
  c.restore()
 }
}

