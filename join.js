'use strict';
// Repeat a physical tile edge-to-edge. The outermost hole is .57 pitches
// from a cut edge, so two edge columns are NOT one pitch apart.
const seamGap=.8,seamPitch=1.14*PITCH+seamGap,seamKinds=['不拼接','背面连接带','交叉穿绳'];
function seamPlan(d,opt){
 const {l,r,b,t,w,h}=boardBounds(d),busy=taken(d.parts);
 const cols=opt.kind?opt.cols:1,rows=opt.kind?opt.rows:1;
 const result={cols,rows,width:cols*panelMM(w)+(cols-1)*seamGap,height:rows*panelMM(h)+(rows-1)*seamGap,edges:[],strips:new Map(),decor:0};
 const open=p=>fitsPanel(d,p)&&!busy.has(p.join());
 const decorUse=new Set();
 for(const vertical of [true,false]){
  const times=vertical?(cols-1)*rows:(rows-1)*cols;
  if(!times)continue;
  const n=vertical?h:w,side=vertical?'左右':'上下';
  const pair=(i,depth=0)=>vertical?[[r-depth,t-i],[l+depth,t-i]]:[[l+i,b+depth],[l+i,t-depth]];
  const runs=[],knots=[],decor=[];
  // Leave corners clear for perpendicular seams. No strip passes under a used peg.
  const margin=cols>1&&rows>1&&opt.kind===1?2:1;
  for(let i=margin;i<n-margin;){
   if(!pair(i).every(open)){i++;continue}
   const at=i;while(i<n-margin&&pair(i).every(open))i++;
   const count=i-at;
   if(count<2)continue;
   runs.push([at,count]);
   for(let p=at;p<i;p++)knots.push(p);
   if(opt.kind===1)result.strips.set(count,(result.strips.get(count)||0)+times);
   if(opt.decor){
    const begin=Math.max(4,at),stop=Math.min(n-4,i);
    for(let k=begin+Math.floor((stop-begin-1)%7/2);k<stop;k+=7){
     if(k<4||k>=n-4)continue;
     const ends=pair(k,2);
     if(!ends.every(p=>open(p)&&!decorUse.has(p.join())))continue;
     ends.forEach(p=>decorUse.add(p.join()));decor.push(k);result.decor+=times
    }
   }
  }
  const longestGap=Math.max(...[...knots,n].map((k,i)=>k-(i?knots[i-1]:-1)-1));
  result.edges.push({side,vertical,times,runs,knots,pair,n,decor,longestGap})
 }
 const warning=result.edges.find(q=>!q.runs.length);
 result.error=!opt.kind?'':cols*rows===1?'请将横向或纵向数量调到 2 块以上。':
  w>37||h>37?'当前单块超过 240 mm 试打范围，请先调小底板。':
  warning?warning.side+'边缘缺少连续两对空孔，请移开边缘插片、打开封孔或改用方整底板。':'';
 return result
}
function seamStrip(n){
 if(!Number.isInteger(n)||n<2||n>35)throw Error('连接带长度超出单盘范围');
 const job={w:2,h:n,grid:'1'.repeat(2*n),pattern:'0'.repeat(2*n),base:4,flower:4,first:20,step:10,
  ring:Array.from({length:32},(_,i)=>[1.7*Math.cos(i*Math.PI/16),1.7*Math.sin(i*Math.PI/16)])};
 const mesh=reliefTriangles(job);
 // Keep holes circular; widen only the solid centre bridge.
 for(const p of mesh.pts)if(Math.abs(p[0])>.0001)p[0]+=Math.sign(p[0])*(seamPitch-PITCH)/2;
 return mesh
}
function drawJoin(c,d,opt,plan,detail){
 const ctx=c.getContext('2d'),W=c.width,H=c.height,b=boardBounds(d),unitX=panelMM(b.w),unitY=panelMM(b.h);
 const ink='#78529a',blue='#467fa6',white='#fffefa';
 ctx.resetTransform();ctx.clearRect(0,0,W,H);ctx.fillStyle='#f7f5fa';ctx.fillRect(0,0,W,H);
 const lines=(points,color,width,close=false)=>{
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  if(close)ctx.closePath();ctx.strokeStyle=color;ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=width;ctx.stroke()
 };
 const dot=(p,r,col)=>{ctx.beginPath();ctx.arc(...p,r,0,rTau);ctx.fillStyle=col;ctx.fill()};
 const label=(txt,x,y,size=24)=>{ctx.fillStyle='#594565';ctx.textAlign='center';ctx.font='500 '+size+'px sans-serif';ctx.fillText(txt,x,y)};
 const edge=plan.edges[detail-1];
 if(edge){
  const len=edge.n,mid=W/2;
  const start=edge.runs[0]?.[0]??1,end=Math.min(len,start+10);
  const unit=Math.min((H-195)/(end-start),W/9),s=unit*seamPitch/PITCH;
  const y=i=>115+(i-start+.5)*unit;
  const gap=unit*seamGap/PITCH/2;
  label(edge.side+'边缘 · '+(opt.kind===1?'背面连接带与穿绳':'两边交叉穿绳'),mid,60,31);
  for(const sign of [-1,1]){
   ctx.fillStyle=d.board;ctx.fillRect(mid+sign*gap,115,sign*3.65*unit,(end-start)*unit);
   for(let k=start;k<end;k++)for(let a=0;a<3;a++){
    const p=edge.pair(k,a)[sign===1?1:0];
    if(fitsPanel(d,p))dot([mid+sign*(s/2+a*unit),y(k)],unit*.275,white)
   }
  }
  if(opt.kind===1)for(const [at,n] of edge.runs){
   if(at>=end)continue;
   ctx.fillStyle='#cab1e4d9';ctx.fillRect(mid-s/2-.57*unit,y(at)-unit*.57,s+1.14*unit,unit*(Math.min(end-at,n)+.14))
  }
  for(const i of edge.knots)if(i>=start&&i<end){
   for(const sign of [-1,1]){
    const p=[mid+sign*s/2,y(i)];
    dot(p,unit*.26,white);dot(p,.13*unit,ink);
    if(edge.knots.includes(i+1)&&i+1<end)lines([p,[mid-sign*s/2,y(i+1)]],sign<0?blue:ink,unit*.075)
   }
  }
  label(edge.side==='左右'?'按行穿绳，绳结留在背面':'示意已转向，沿列穿绳，绳结留在背面',mid,H-48,24);
  return
 }
 const unit=Math.min((W-96)/plan.width,(H-146)/plan.height),ox=(W-plan.width*unit)/2,oy=(H-plan.height*unit)/2;
 const tile=document.createElement('canvas'),px=Math.max(2,Math.min(6,unit*1.4));
 tile.width=Math.ceil((unitX+80)*px);tile.height=Math.ceil((unitY+80)*px);
 render(tile,d,{base:true,fine:false,frame:{dx:(40+(.57-b.l)*PITCH)*px,dy:(40+(.57+b.t)*PITCH)*px,unit:PITCH*px}});
 const pos=(x,y)=>[ox+x*(unitX+seamGap)*unit,oy+y*(unitY+seamGap)*unit];
 for(let j=0;j<plan.rows;j++)for(let i=0;i<plan.cols;i++){
  const [x,y]=pos(i,j);
  ctx.drawImage(tile,x-40*unit,y-40*unit,tile.width*unit/px,tile.height*unit/px)
 }
 for(const edge of plan.edges)for(let j=0;j<plan.rows-(edge.vertical?0:1);j++)for(let i=0;i<plan.cols-(edge.vertical?1:0);i++){
  const [x,y]=pos(i,j);
  const point=(k,z)=>{const a=(k+.57)*PITCH*unit,h=(unitX+seamGap/2)*unit,v=(unitY+seamGap/2)*unit;
   return edge.vertical?[x+h+z*unit,y+a]:[x+a,y+v+z*unit]};
  for(const [start,n] of edge.runs){
   if(opt.kind===1)lines([point(start,0),point(start+n-1,0)],'#a77ac280',unit*seamPitch*1.7);
   for(let k=start;k<start+n;k++){
    for(const side of [-1,1]){
     const p=point(k,side*seamPitch/2);dot(p,unit*1.1,ink);
     if(k<start+n-1)lines([p,point(k+1,-side*seamPitch/2)],side===1?blue:ink,Math.max(1,unit*.7))
    }
   }
  }
  for(const k of edge.decor){
   const here=point(k,0),half=2+seamPitch/PITCH/2;
   const petal={id:1,k:0,a:[0,-half],b:[0,half],inv:false};
   const path=piecePath(geometry([petal]).get(1),projection(false)).p;
   ctx.save();ctx.translate(...here);ctx.scale(PITCH*unit,PITCH*unit);if(edge.vertical)ctx.rotate(Math.PI/2);
   ctx.fillStyle=roundPalette(d,1);ctx.fill(path,'evenodd');ctx.restore()
  }
 }
 label(plan.cols+' × '+plan.rows+' 块　·　'+plan.width.toFixed(1)+' × '+plan.height.toFixed(1)+' mm',W/2,H-23,26)
}
function joinMenu(){
 const opt={kind:1,cols:2,rows:2,decor:false,...doc.join};
 let plan,detail=0;
 dialog('面料拼接','<div class="arrange bloom join"><div class="sample"><canvas id="joinPreview" width="960" height="960" aria-label="拼接及穿绳示意"></canvas><div class="seg" id="joinViews"></div><button class="text" id="joinSave">保存拼接图</button></div>'+
 '<div class="bloomOpts"><h3>拼接方式</h3><div class="molds scope">'+seamKinds.map((s,i)=>'<button data-joinmode="'+i+'">'+s+'</button>').join('')+'</div>'+
 '<div id="joinCounts">'+[['cols','横向'],['rows','纵向']].map(([k,s])=>'<label>'+s+'<select id="join'+k+'">'+[1,2,3,4,5,6].map(n=>'<option value="'+n+'">'+n+' 块</option>').join('')+'</select></label>').join('')+'</div>'+
 '<label id="joinDecor"><input type="checkbox" id="coverSeam">正面加跨缝卷云瓣</label><div id="joinInfo" aria-live="polite"></div><div id="joinFiles"></div>'+
 '<div class="actions"><button class="text" data-act="close">取消</button><button data-act="print" class="outlined">打印单块</button><button class="primary" id="joinApply">保存方案</button></div></div></div>',true);
 const canvas=$('#joinPreview');
 function paint(){
  drawJoin(canvas,doc,opt,plan,detail);
  all('[data-joinview]').forEach(b=>b.classList.toggle('on',+b.dataset.joinview===detail))
 }
 function sync(){
  plan=seamPlan(doc,opt);detail=0;
  all('[data-joinmode]').forEach(b=>b.classList.toggle('on',+b.dataset.joinmode===opt.kind));
  $('#joinCounts').hidden=$('#joinDecor').hidden=!opt.kind;
  $('#joinViews').innerHTML=['整幅',...plan.edges.map(q=>q.side+'接缝')].map((s,i)=>'<button data-joinview="'+i+'">'+s+'</button>').join('');
  all('[data-joinview]').forEach(b=>b.onclick=()=>{detail=+b.dataset.joinview;paint()});
  $('#joinApply').disabled=!!plan.error;$('#joinFiles').replaceChildren();
  let text='<b>'+plan.width.toFixed(1)+' × '+plan.height.toFixed(1)+' mm　·　'+plan.cols*plan.rows+' 块</b>';
  if(!opt.kind)text+='<p>保留当前底板和花形，单块使用。</p>';
  else if(plan.error)text+='<p class="warn">'+plan.error+'</p>';
  else{
   text+='<p>重复打印当前单块，平铺时缝隙留 0.8 mm。'+(opt.kind===1?'先把 0.50 mm 厚的柔性带贴在背面，对齐两列孔。':'两片边孔直接相对。')+'用软绳交叉穿过两侧孔，背面打结，四角留空。</p>';
   for(const e of plan.edges){
    text+='<p>'+e.side+'接缝 × '+e.times+'　用第 '+e.runs.map(([s,n])=>(s+1)+'–'+(s+n)).join('、')+(e.vertical?' 行':' 列')+'。'+(e.longestGap>3?'有长段空缺，请先检查边缘。':'')+'</p>';
   }
   if(opt.decor)text+='<p>'+(plan.decor?'另打卷云抱蕊 '+plan.decor+' 片。两端落在距接缝第三排孔，跨度 '+(seamPitch+4*PITCH).toFixed(2)+' mm。':'没有合适的跨缝孔，保留穿绳。')+'</p>';
   if(opt.kind===1)for(const [n,count] of plan.strips){
    const b=document.createElement('button');b.className='outlined';
    b.textContent='连接带 STL · '+(seamPitch+1.14*PITCH).toFixed(1)+' × '+panelMM(n).toFixed(1)+' mm　印 '+count+' 条';
    b.onclick=()=>downloadRelief(null,'相生-连接带-2x'+n+'孔-0.50mm.stl',seamStrip(n));
    $('#joinFiles').append(b)
   }
   if(plan.decor){
    const b=document.createElement('button');b.className='outlined';b.textContent='跨缝卷云瓣 STL · 单片 × '+plan.decor;
    b.onclick=()=>downloadPlate(flatPages([{k:0,color:roundPalette(doc,1)}])[0],1);
    $('#joinFiles').append(b)
   }
   text+='<p>只用空孔。先试两块的弯折和受力，成衣处避开省尖、腋下等活动位置。拼接预览独立于单块导出。</p>'
  }
  $('#joinInfo').innerHTML=text;paint()
 }
 all('[data-joinmode]').forEach(b=>b.onclick=()=>{opt.kind=+b.dataset.joinmode;sync()});
 for(const key of ['rows','cols']){
  const el=$('#join'+key);el.value=opt[key];el.onchange=()=>{opt[key]=+el.value;sync()}
 }
 $('#coverSeam').checked=opt.decor;$('#coverSeam').onchange=e=>{opt.decor=e.target.checked;sync()};
 $('#joinSave').onclick=()=>{const a=document.createElement('a');a.href=canvas.toDataURL();a.download='相生-'+seamKinds[opt.kind]+'-'+(detail?plan.edges[detail-1].side+'接缝':'整幅')+'.png';a.click()};
 $('#joinApply').onclick=()=>{remember();doc.join={...opt};modal.close();update();msg(opt.kind?'已保存拼接方案 · '+plan.cols*plan.rows+' 块，点拼接再查看':'已切回单块')};
 sync()
}
