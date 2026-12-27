'use strict';
// Use the same cross-sections, vertex displacement and UV origin as the dress renderer.
function garmentFront(form){
 const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const rows=[];
 for(let y=245;y<=1082;y++){
  const [,,w,h]=form.at(y),radius=(w+h)*.5;
  const maxA=y<273?Math.PI/2:y<395?Math.PI/2-.45*Math.sin(Math.PI*(y-273)/122):Math.PI/2;
  const limit=radius*maxA,arc=[0],points=[];
  for(let u=0;u<=Math.ceil(limit);u++){
   const p=form.surface(y,u/radius);
   points.push(p);if(u)arc[u]=arc[u-1]+dist3(p,points[u-1])
  }
  const princess=y<375?47+62*Math.pow((375-y)/60,2):y<510?47-(y-375)*.068:38+(y-510)*.069;
  rows[y]={limit,arc,points,princess}
 }
 function section(u,y){
  const row=rows[Math.round(y)];
  if(!row||Math.abs(u)>row.limit)return null;
  const j=Math.round(Math.abs(u)),p=row.points[j];
  return {s:Math.sign(u)*row.arc[j],p:[Math.sign(u)*p[0],p[1],p[2]]}
 }
 function issue(u,v,n,style){
  const y=Math.round(v),a=Math.abs(u),row=rows[y];
  const top=245+27*Math.cos(Math.min(Math.PI/2,a/46.5))**3;
  if(v<top+n)return a<72?'领口':'肩线';
  if(v>1082-n)return '下摆';
  if(!row||a>row.limit||row.arc[Math.floor(row.limit)]-row.arc[Math.round(a)]<n)return y<395?'袖窿':'侧缝';
  if(style===1&&Math.abs(v-509)<=n)return '腰节缝';
  if(style===2&&y>=313&&row.princess<=row.limit&&Math.abs(row.arc[Math.round(a)]-row.arc[Math.round(row.princess)])<=n)return '公主线';
  return ''
 }
 function lines(c,style){
  c.save();c.lineWidth=1.5;c.strokeStyle='#74509c';c.setLineDash([5,4]);
  c.beginPath();
  for(const sign of [-1,1]){
   c.moveTo(0,272);
   for(let u=1;u<74;u++)c.lineTo(sign*u,245+27*Math.cos(u/46.5)**3);
   for(let y=245;y<=1082;y+=2)c.lineTo(sign*rows[y].limit,y);
   c.lineTo(0,1082);
   if(style===2){
    c.moveTo(sign*rows[313].limit,313);
    for(let y=313;y<=1082;y+=2)c.lineTo(sign*Math.min(rows[y].limit,rows[y].princess),y)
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


function panelAdvisor(d,dress,form){
 const surf=garmentFront(form);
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
  else{c.strokeStyle='#805396';c.lineWidth=1.9;c.setLineDash([6,5]);c.stroke(dress);c.setLineDash([])}
  c.translate(three?center:cfg.x,cfg.y);c.rotate(rad);c.scale(pitch,pitch);
  c.fillStyle='rgba(217,86,113,.48)';c.beginPath();
  for(const {u,v} of bad)c.rect(u-.5,v-.5,1,1);
  c.fill();
  c.lineWidth=.32;c.strokeStyle='#976025';c.fillStyle='#ffe6a6';
  for(const {u,v} of risks){c.beginPath();c.arc(u,v,.74,0,2*Math.PI);c.fill();c.stroke()}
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
  $('#cutAdvice').textContent=sewing+(mountType(d)?'按布纹方向对花，缝合线内避开孔位。':'先用小块试弯，避免整板跨缝。');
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
 '<div class="cutReadout" role="status"><b id="cutHead"></b><span id="cutPlace"></span><span id="cutAnchors"></span><span id="cutCurve"></span><span id="cutSpan"></span><span id="cutLimit"></span></div>'+
 '<p id="cutAdvice"></p><div class="cutKey"><span>建议修掉</span><span>占用孔冲突</span></div>'+
 '<div class="cutLinks"><button class="outlined" id="cutResize">调整板宽高</button><button class="outlined" id="cutMove">修改扣孔</button></div>'+
 '<button id="cutApply" class="primary">预览修边底板</button>'+
 '<small>按 3D 人台前片估算。弧长差不等于省量，请用纸样核对省道、缝份及花瓣外缘。</small></div>'
}
