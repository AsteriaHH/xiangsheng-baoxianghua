'use strict';
// Evaluate a single, unforeshortened board against the visible front panel.
// The clearance is a design input. This is not a production sewing pattern.
function panelAdvisor(d,dress){
 const panel=document.createElement('canvas');
 panel.width=1024;panel.height=1536;
 const ctx=panel.getContext('2d',{willReadFrequently:true});
 const {l,r,t,b}=boardBounds(d),anchors=new Set(plateAnchors(d.parts).map(p=>p.join()));
 const cells=[],pitch=PITCH*wearRatio;
 for(let x=l;x<=r;x++)for(let y=b;y<=t;y++)if(plateCell(d,x,y)){
  cells.push({x,y,u:x-(l+r)/2,v:(t+b)/2-y,key:x+','+y})
 }
 let mask,offset;
 function raster(n){
  if(n===offset)return;
  offset=n;ctx.clearRect(0,0,1024,1536);
  ctx.fillStyle='#fff';ctx.fill(dress);
  if(n){
   ctx.lineJoin='round';ctx.lineWidth=2*n*wearRatio;
   ctx.globalCompositeOperation='destination-out';ctx.stroke(dress);ctx.globalCompositeOperation='source-over'
  }
  mask=ctx.getImageData(0,0,1024,1536).data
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
 function area(x,y){
  if(y<278&&Math.abs(x-507)<58)return '领口';
  if(y<273)return '肩线';
  if(y<414)return '袖窿';
  return y>1060?'下摆':'侧缝'
 }
 function advise(c,cfg,n){
  raster(n);
  const rad=cfg.rotation*Math.PI/180,cs=Math.cos(rad)*pitch,sn=Math.sin(rad)*pitch;
  const kept=new Set(),trim={},bad=[],risks=[],edges=new Set();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const cell of cells){
   const {u,v,x,y,key}=cell;
   let inside=true;
   for(const h of [-.57,.57])for(const k of [-.57,.57]){
    const a=Math.floor(cfg.x+(u+h)*cs-(v+k)*sn),b=Math.floor(cfg.y+(u+h)*sn+(v+k)*cs);
    if(a<0||a>=1024||b<0||b>=1536||mask[4*(b*1024+a)+3]<240){inside=false;edges.add(area(a,b))}
   }
   if(inside){
    kept.add(key);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
   }else{
    trim[key]=1;bad.push(cell);
    if(anchors.has(key))risks.push(cell)
   }
  }
  c.save();
  c.strokeStyle='#805396';c.lineWidth=1.9;c.setLineDash([6,5]);c.stroke(dress);c.setLineDash([]);
  c.translate(cfg.x,cfg.y);c.rotate(rad);c.scale(pitch,pitch);
  c.fillStyle='rgba(217,86,113,.48)';c.beginPath();
  for(const {u,v} of bad)c.rect(u-.5,v-.5,1,1);
  c.fill();
  c.lineWidth=.32;c.strokeStyle='#976025';c.fillStyle='#ffe6a6';
  for(const {u,v} of risks){c.beginPath();c.arc(u,v,.74,0,2*Math.PI);c.fill();c.stroke()}
  c.restore();
  const count=bad.length,ok=connected(kept),over=d.size>37||nRows(d)>37;
  $('#cutHead').textContent=!kept.size?'请将底板移回衣身':!count?'整块位于预留线内':risks.length?'先移开受影响的扣孔':!ok?'修边后底板会分离':'可沿外缘逐格修边';
  $('#cutHead').classList.toggle('blocked',!ok||!!risks.length);
  $('#cutPlace').textContent=(edges.size?[...edges].join('、')+' · ':'')+'建议去掉 '+count+' 格';
  $('#cutAnchors').textContent='受影响的已占孔 '+risks.length+' 个'+(risks.length?'，如第 '+(t-risks[0].y+1)+' 行第 '+(risks[0].x-l+1)+' 列':'');
  $('#cutSpan').textContent=kept.size?'保留范围约 '+(+mm(maxX-minX+1)).toFixed(1)+' × '+(+mm(maxY-minY+1)).toFixed(1)+' mm':'请拖动面料重新定位';
  $('#cutLimit').textContent=over?'原板超过 240 mm，需先缩小或分块。':'';
  $('#cutApply').disabled=!count||!ok||!!risks.length;
  return {trim:{...(d.design?.cut===4?d.design.trim:{}),...trim},basis:d.design?.cut===4?d.design.basis:d.design?.cut||0}
 }
 return advise
}
function cutTools(){
 return '<div class="cutTools"><div class="wearHead"><strong>裁片建议</strong><button class="text" id="cutBack">返回上身</button></div>'+
 '<div class="wearMeta">单块底板 · 正面展开 · 拖动调整位置</div>'+
 '<div class="seg" id="cutViews"><button>全身</button><button>衣身</button><button>局部</button></div>'+
 '<div class="wearAngle"><label for="cutAllowance">边缘预留</label><input id="cutAllowance" type="range" min="0" max="25" step="1" value="10"><output id="cutMM">10 mm</output></div>'+
 '<div class="cutReadout" role="status"><b id="cutHead"></b><span id="cutPlace"></span><span id="cutAnchors"></span><span id="cutSpan"></span><span id="cutLimit"></span></div>'+
 '<div class="cutKey"><span>建议修掉</span><span>占用孔冲突</span></div>'+
 '<div class="cutLinks"><button class="outlined" id="cutResize">调整板宽高</button><button class="outlined" id="cutMove">修改扣孔</button></div>'+
 '<button id="cutApply" class="primary">预览修边底板</button>'+
 '<small>按女模正面轮廓估算，不含省道和背片。请用实际纸样核对缝份、花瓣外缘和活动量。</small></div>'
}
