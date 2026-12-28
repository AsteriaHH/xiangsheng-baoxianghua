'use strict';
const sketches=[],sketchKey='xiangsheng-sketches-v1';
const sketchId=(q,i)=>q.heart?12+i:-1-i;
const customKeys=()=>sketches.map(sketchId).reverse();
const weights=petalWeights.map(([scale,b64])=>Float32Array.from(atob(b64),v=>scale*(v.charCodeAt(0)<<24>>24)));
function infer(input){
 const [a,b,c,d]=weights,h=b.slice(),out=d.slice();
 for(let j=0;j<input.length;j++)if(input[j])for(let k=0;k<h.length;k++)h[k]+=input[j]*a[j*h.length+k];
 for(let k=0;k<h.length;k++)if(h[k]>0)for(let j=0;j<out.length;j++)out[j]+=h[k]*c[k*out.length+j];
 return out.map(x=>1/(1+Math.exp(-x)))
}
function smooth(src,w,h,steps){
 let a=src;
 for(let k=0;k<steps;k++){
  const b=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   let i=x+y*w;b[i]=(a[i]*4+a[i-1]+a[i+1]+a[i-w]+a[i+w])/8
  }
  a=b
 }
 return a
}
function readArt(image,angle,heart=false){
 let src=document.createElement('canvas');src.width=src.height=640;
 let a=src.getContext('2d',{willReadFrequently:true});
 a.fillStyle='#fff';a.fillRect(0,0,640,640);a.translate(320,320);a.rotate(angle*Math.PI/180);
 const scale=630/Math.hypot(image.width,image.height);a.scale(scale,scale);a.drawImage(image,-image.width/2,-image.height/2);
 const pixels=a.getImageData(0,0,640,640).data;
 let x0=640,y0=640,x1=0,y1=0,n=0;
 for(let i=0;i<pixels.length;i+=4)if(pixels[i]*.3+pixels[i+1]*.59+pixels[i+2]*.11<172){
  let x=i/4%640,y=Math.floor(i/2560);x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);n++
 }
 if(n<30||x1-x0<7||y1-y0<7)throw Error('没有识别到完整线条，请使用白底或透明底深色线稿。');
 const w=heart?144:80,h=144,t=document.createElement('canvas');t.width=w;t.height=h;
 let z=t.getContext('2d');z.fillStyle='white';z.fillRect(0,0,w,h);z.imageSmoothingQuality='high';
 const ratio=(x1-x0+1)/(y1-y0+1),dw=(w-6)*(heart?Math.min(1,ratio):1),dh=(h-6)*(heart?Math.min(1,1/ratio):1);
 z.drawImage(src,x0,y0,x1-x0+1,y1-y0+1,(w-dw)/2,(h-dh)/2,dw,dh);
 let raw=z.getImageData(0,0,w,h).data,dark=new Float32Array(w*h),input=new Float32Array(20*36);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let i=x+y*w,j=i*4;
  dark[i]=clamp((246-.3*raw[j]-.59*raw[j+1]-.11*raw[j+2])/180,0,1);
  if(!heart)input[(x>>2)+20*(y>>2)]+=dark[i]/16
 }
 let prediction=heart?null:infer(input);
 return {dark,prediction,w,h,ratio:(x1-x0)/(y1-y0)}
}
function synthesize(input,length,style,mirror){
 const {w,h,dark,prediction}=input,mask=new Float32Array(w*h);
 function prob(x,y){
  x=clamp(x/4-.375,0,18.999);y=clamp(y/4-.375,0,34.999);
  let i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j,n=i+j*20;
  return (1-t)*((1-s)*prediction[n]+s*prediction[n+1])+t*((1-s)*prediction[n+20]+s*prediction[n+21])
 }
 let stroke=smooth(dark,w,h,3);
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  let i=x+y*w,other=(w-1-x)+y*w;
  let ink=mirror?Math.max(stroke[i],stroke[other]):stroke[i],ai=mirror?(prob(x,y)+prob(w-1-x,y))/2:prob(x,y);
  mask[i]=Math.max(ink*(1.42-style*.67)+ai*.10,ai*(.04+style*.83)+ink*.24)
 }
 let field=smooth(mask,w,h,4),width=clamp(length*input.ratio,2.4,4.5);
 // Keep the unpunched silhouette so holes can be moved without ghost openings.
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const u=Math.abs((x-39.5)*width/74),tip=Math.min(y-2,h-3-y)/(h-5);
  if(tip<.22&&u<.19)field[y*w+x]=1
 }
 return {width,length,w,h,base:encodeSketch(field)}
}
// March each triangle of a continuous scalar field, retaining its exact boundary for the flat pattern.
function traceArt(record){
 const w=record.w||80,h=record.h||144,vs=[],tr=[],edges=[],cross=new Map(),coords=new Map(),next=new Map();
 const field=Float32Array.from(atob(record.values),s=>s.charCodeAt(0)/160-.365);
 let minY=h,maxY=0;
 for(let i=0;i<field.length;i++)if(field[i]>0){minY=Math.min(minY,Math.floor(i/w));maxY=Math.max(maxY,Math.floor(i/w))}
 function v(a,b=a){
  if(a>b)[a,b]=[b,a];
  let key=a*field.length+b;if(coords.has(key))return coords.get(key);
  let t=a===b?0:field[a]/(field[a]-field[b]),i=vs.length/2;
  let x=(a%w)*(1-t)+(b%w)*t,y=Math.floor(a/w)*(1-t)+Math.floor(b/w)*t;
  const f=record.h?(y-2)/(h-5):(y-minY+.5)/(maxY-minY+1);
  vs.push(Math.round(10000*(x-(w-1)/2)*record.width/(w-6)),Math.round(10000*(f-.5)*record.length));coords.set(key,i);
  if(a!==b)cross.set(i,1);return i
 }
 function clip(a,b,c){
  if(field[a]<=0&&field[b]<=0&&field[c]<=0)return;
  let seq=[a,b,c],f=[];
  for(let j=0;j<3;j++){
   let u=seq[j],l=seq[(j+1)%3];
   if(field[u]>0)f.push(v(u));
   if((field[u]>0)!==(field[l]>0))f.push(v(u,l))
  }
  for(let j=1;j<f.length-1;j++)tr.push(f[0],f[j],f[j+1]);
  for(let j=0;j<f.length;j++){
   let x=f[j],y=f[(j+1)%f.length];if(cross.has(x)&&cross.has(y)){edges.push(x,y);next.set(x,y)}
  }
 }
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){let i=y*w+x;clip(i,i+1,i+1+w);clip(i,i+1+w,i+w)}
 let loops=[];
 while(next.size){
  let start=next.keys().next().value,n=start,pts=[];
  while(next.has(n)){pts.push([vs[n*2]*.0035,vs[n*2+1]*.0035]);let u=next.get(n);next.delete(n);n=u}
  if(pts.length>2)loops.push(pts)
 }
 const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-p[1]*q[0]},0));
 loops.sort((a,b)=>area(b)-area(a));
 return {loops,mesh:[vs,tr,edges]}
}
function encodeSketch(field){
 return btoa(Array.from(field,v=>String.fromCharCode(clamp(Math.round(v*160),0,255))).join(''))
}
const defaultSlots=()=>[.25,.75].map(f=>({x:0,f,angle:0,width:4.76,height:2.1}));
function centerShape(input,mm,amount,mirror,symmetry){
 const {w,h,dark}=input,side=mm/PITCH;
 const ink=new Float32Array(w*h);
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const dx=x-71.5,dy=y-71.5;
  let v=0;
  for(let n=0;n<symmetry;n++){
   const t=Math.PI*2*n/symmetry,c=Math.cos(t),s=Math.sin(t);
   const X=Math.round(71.5+c*dx-s*dy),Y=Math.round(71.5+s*dx+c*dy);
   if(X<1||X>=w-1||Y<1||Y>=h-1)continue;
   v=Math.max(v,dark[Y*w+X],mirror?dark[Y*w+w-1-X]:0)
  }
  ink[y*w+x]=v
 }
 // Widen fine line art before smoothing, then remove tiny islands.
 const field=smooth(ink,w,h,1+Math.round(amount*18));
 for(let j=0;j<field.length;j++)field[j]=clamp((field[j]-.22+amount*.101)*5+.40,0,1);
 return {width:side,length:side,w,h,base:encodeSketch(field),heart:true}
}
function perforate(base,slots=[]){
 const {width,length,w,h,heart}=base;
 const field=Float32Array.from(atob(base.base),v=>v.charCodeAt(0)/160);
 const dx=width/(w-6),dy=length/(h-5);
 const X=i=>(i%w-(w-1)/2)*dx,Y=i=>(Math.floor(i/w)-2)*dy-length/2;
 const mounts=heart?[{x:-1,f:.5},{x:1,f:.5}]:slots;
 const holes=mounts.map(s=>{
  const a=(s.angle||0)*Math.PI/180;
  return {x:s.x,y:(s.f-.5)*length,rx:(s.width||3.7)/(2*PITCH),ry:(s.height||3.7)/(2*PITCH),c:Math.cos(a),s:Math.sin(a)}
 });
 const border=.95/PITCH;
 // Rounded rectangular notches are evaluated in each aperture's local axes.
 const gap=(p,x,y)=>{
  x-=p.x;y-=p.y;
  const r=Math.min(p.ry,p.rx)*.82;
  const u=Math.abs(x*p.c+y*p.s)-p.rx+r,v=Math.abs(y*p.c-x*p.s)-p.ry+r;
  return Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v))-r
 };
 for(const [j,p] of holes.entries()){
  if(Math.abs(p.x)+Math.abs(p.c)*p.rx+Math.abs(p.s)*p.ry+border>width/2||
     Math.abs(p.y)+Math.abs(p.s)*p.rx+Math.abs(p.c)*p.ry+border>length/2)
   throw Error('孔 '+(j+1)+' 太靠边，请往里移或缩小孔宽');
  let near=Infinity;
  for(let i=0;i<field.length;i++){
   const d=gap(p,X(i),Y(i));
   if(d>border+.1)continue;
   if(field[i]>.365)near=Math.min(near,d);
   if(d<border*.55&&holes.slice(0,j).some(other=>gap(other,X(i),Y(i))<border*.55))
    throw Error('孔 '+(j+1)+' 与其他孔太近，请拉开距离');
   field[i]=Math.max(field[i],clamp(.365+(border-d)/Math.max(dx,dy),0,1))
  }
  if(near===Infinity&&!heart&&Math.abs(p.x)>width*.18)throw Error('孔 '+(j+1)+' 离花瓣太远，请拖回片身')
 }
 // Keep intentional closed cut-outs. Join discontinuous marks to the nearest
 // existing island, using narrow bridges before cutting the apertures.
 const seen=new Uint8Array(field.length),islands=[];
 for(let i=0;i<field.length;i++){
  const col=i%w,row=Math.floor(i/w);
  if(col<2||col>w-3||row<2||row>h-3)field[i]=0
 }
 for(let i=0;i<field.length;i++)if(field[i]>.365&&!seen[i]){
  const queue=[i];seen[i]=1;
  for(const j of queue)for(const k of [j-1,j+1,j-w,j+w])if(!seen[k]&&field[k]>.365){seen[k]=1;queue.push(k)}
  if(queue.length<9)queue.forEach(k=>field[k]=0);
  else islands.push(queue)
 }
 if(!islands.length||islands.length>120)throw Error('轮廓过碎，请换用干净的深色线稿');
 islands.sort((a,b)=>b.length-a.length);
 const edge=q=>q.filter(i=>[i-1,i+1,i-w,i+w].some(j=>field[j]<=.365));
 const connected=edge(islands.shift());
 for(const q of islands){
  let best=Infinity,a,b;
  const boundary=edge(q);
  for(const i of boundary)for(const j of connected){
   const d=(X(i)-X(j))**2+(Y(i)-Y(j))**2;
   if(d<best){a=i;b=j;best=d}
  }
  const n=Math.ceil(Math.sqrt(best)/Math.min(dx,dy));
  for(let t=0;t<=n;t++){
   const x=Math.round(a%w+(b%w-a%w)*t/n),y=Math.round((a+(b-a)*t/n)/w-.5);
   for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++)
    if((u*dx)**2+(v*dy)**2<.11**2&&x+u>0&&x+u<w-1&&y+v>0&&y+v<h-1)field[(y+v)*w+x+u]=1
  }
  connected.push(...boundary)
 }
 if(!heart)for(const p of holes)for(let i=0;i<field.length;i++){
  const d=gap(p,X(i),Y(i));
  if(d<border*.7)field[i]=clamp(.365+d/Math.max(dx,dy),0,1)
 }
 const result={...base,values:encodeSketch(field)};
 if(!heart)result.slots=copy(slots);
 else delete result.base;
 return result
}
function addCustom(record){
 const k=sketchId(record,sketches.length),{mesh,loops}=traceArt(record);
 if(!loops.length)throw Error('没有生成轮廓');
 sketches.push(record);shapes[k]=loops;L[k]=record.length;F[k]=record.heart?[]:record.slots?.map(s=>s.f)||[.25,.75];
 names[k]=(record.heart?'自绘花心 ':'手绘 ')+sketches.filter(o=>!!o.heart===!!record.heart).length;
 meshKit[k]=mesh;thickness[k]=record.heart?.72:.48;return k
}
function setupSketch(){
 try{JSON.parse(localStorage.getItem(sketchKey)||'[]').forEach(addCustom)}catch{}
 if(doc.parts.some(o=>!shapes[o.k])){doc=template(22);pick(doc.parts[0])}
 $('#sketchFile').onchange=async e=>{
  const file=e.target.files[0],heart=e.target.dataset.heart==='true';if(!file)return;e.target.value='';
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){msg('请使用 PNG、JPG 或 WebP 图片');return}
  const src=URL.createObjectURL(file),img=new Image();img.src=src;
  try{await img.decode();sketchDialog(img,heart)}catch{msg('无法读图，请选择清晰的深色线稿')}finally{URL.revokeObjectURL(src)}
 }
}
function editSlots(k){
 const rec=sketches[-1-k];
 if(!rec||rec.heart)return;
 if(rec.base){sketchDialog(null,false,rec);return}
 // Prior imports stored only the punched bitmap. In a new copy, fill
 // the two legacy apertures before opening the adjustable slot editor.
 const field=Float32Array.from(atob(rec.values),v=>v.charCodeAt(0)/160);
 for(let i=0;i<field.length;i++){
  const x=(i%80-39.5)*rec.width/74,f=(Math.floor(i/80)-2)/139;
  if(Math.hypot(x/.405,(Math.min(f,1-f)-.25)*rec.length/.23)<1)field[i]=1
 }
 sketchDialog(null,false,{...rec,w:80,h:144,base:encodeSketch(field),slots:defaultSlots()})
}

function sketchDialog(img,heart=false,existing=null){
 const controls=heart?
  '<label>目标外径 <input id="diameter" type="range" min="24" max="38" step="1" value="32"><output id="diamMM"></output></label>'+
  '<label>旋转重组 <select id="petalOrder"><option value="1">保留原形</option><option value="4">四向</option><option value="6">六向</option><option value="8">八向</option></select></label>':
  '<div class="seg lengthOpt" '+(existing?'hidden':'')+'><button data-length="4.6">短瓣</button><button data-length="6" class="on">中瓣</button><button data-length="8">长瓣</button></div>'+
  '<div class="slotTitle"><strong>叠插孔</strong><button id="moreSlot" class="text">＋ 加孔</button><button id="lessSlot" class="text">删除</button><button id="resetSlots" class="text">复位</button></div>'+
  '<div id="slotTabs" class="seg"></div><div id="punchFields">'+
  [['x','左右偏移',-12,12,.1],['f','距顶端',5,95,1],['angle','旋转孔',-90,90,1],['width','孔宽',3,6,.02],['height','孔高',1.6,3.6,.1]].map(([key,name,min,max,step])=>'<label>'+name+'<input type="range" data-slot-prop="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"><output></output></label>').join('')+'</div>';
 dialog(heart?'线稿生成花心':existing?'编辑花瓣插孔':'线稿生成花瓣',
 '<section id="sketchPane"><div class="sketchView">'+(existing?'':'<figure><canvas id="before" width="350" height="400"></canvas><figcaption>上传线稿</figcaption></figure>')+
 '<figure><canvas id="after" width="420" height="480" aria-label="'+(heart?'花心简化预览':'拖动调整插孔，点花瓣移动当前孔')+'"></canvas><figcaption id="sketchCaption"></figcaption></figure></div>'+
 '<div class="punchTools"><div id="inkTools" '+(existing?'hidden':'')+'><label>旋转线稿 <input id="angle" type="range" min="-180" max="180" value="0" step="1"><output id="degrees"></output></label>'+
 '<label>'+(heart?'简化程度':'AI 融合')+' <input type="range" id="blend" min="0" max="100" value="30"><output id="mix"></output></label>'+
 '<label><input type="checkbox" id="mirror">左右对称</label></div>'+controls+
 '<div id="sketchError" role="status"></div><p class="note">'+(heart?'金点标出左右按塞位置。保留原形时按上传轮廓简化。':'拖动预览中的孔，或点片身移动当前孔。可设 1–6 个孔，金边为选中孔。')+(heart?'原图只在本机处理，加入插片库后可单独下载 STL。':'原图只在本机处理，自绘花瓣仅供搭配预览。')+'</p></div></section>'+
 '<div class="actions"><button data-act="import" class="outlined">重新选图</button><button class="primary" id="useSketch">'+(existing?'另存为新花瓣':'加入插片库')+'</button></div>',true);
 let length=existing?.length||6,record,input,degree,base,factor,sel=0,dragging=null;
 let slots=copy(existing?.slots||defaultSlots());
 const canvas=$('#after'),ctx=canvas.getContext('2d'),save=$('#useSketch'),error=$('#sketchError');
 function sync(){
  if(heart)return;
  $('#moreSlot').disabled=slots.length>=6;$('#lessSlot').disabled=slots.length===1;
  $('#slotTabs').innerHTML=slots.map((_,j)=>'<button type="button" data-slot-tab="'+j+'" class="'+(sel===j?'on':'')+'">孔 '+(j+1)+'</button>').join('');
  all('[data-slot-tab]').forEach(b=>b.onclick=()=>{sel=+b.dataset.slotTab;refresh()});
  for(const el of all('[data-slot-prop]')){
   const key=el.dataset.slotProp,v=slots[sel][key]*(key==='x'?PITCH:key==='f'?100:1);
   if(key==='x'){el.max=(base.width*PITCH/2).toFixed(1);el.min=-el.max}
   el.value=v;
   el.nextElementSibling.textContent=key==='f'?Math.round(v)+'%':key==='angle'?v+'°':+v.toFixed(2)+' mm'
  }
 }
 function drawPreview(result){
  const {loops}=traceArt(result),p=new Path2D();loops.forEach(pts=>poly(p,pts));
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,420,480);
  ctx.translate(210,240);ctx.scale(factor/35,factor/35);
  ctx.fillStyle=paint;ctx.strokeStyle=tint(paint,.60);ctx.lineWidth=.75;ctx.fill(p,'evenodd');ctx.stroke(p);
  ctx.setTransform(factor,0,0,factor,210,240);
  if(heart){
   for(const x of [-1,1]){
    ctx.beginPath();ctx.arc(x,0,.18,0,Math.PI*2);ctx.fillStyle='#cc8033';ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=.032;ctx.stroke()
   }
  }else slots.forEach((s,i)=>{
   ctx.save();ctx.translate(s.x,(s.f-.5)*length);ctx.rotate(s.angle*Math.PI/180);
   ctx.lineWidth=3.4/factor;ctx.strokeStyle=error.textContent&&i===sel?'#c23a62':i===sel?'#cc760b':'#8465b1';
   const a=s.width/PITCH,b=s.height/PITCH;
   ctx.beginPath();ctx.roundRect(-a/2,-b/2,a,b,Math.min(a,b)*.41);ctx.stroke();ctx.restore()
  });
  if(!heart){
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.font='600 17px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   slots.forEach((s,i)=>{
    const y=240+(s.f-.5)*length*factor,x=210+s.x*factor,end=s.x<0?19:401;
    ctx.beginPath();ctx.moveTo(x+Math.sign(end-x)*s.width/PITCH*factor*.56,y);ctx.lineTo(end,y);
    ctx.strokeStyle=i===sel?'#be750b':'#b6a4cc';ctx.lineWidth=1.5;ctx.stroke();
    ctx.beginPath();ctx.arc(end,y,13,0,Math.PI*2);ctx.fillStyle=i===sel?'#b66807':'#8361a3';ctx.fill();
    ctx.fillStyle='#fff';ctx.fillText(i+1,end,y+1)
   });
   ctx.restore()
  }
  const [x,y,r,b]=bounds(loops.flat());
  $('#sketchCaption').textContent=(heart?'简化花心':'可拖动插孔')+' · '+((r-x)/35*PITCH).toFixed(1)+' × '+((b-y)/35*PITCH).toFixed(1)+' mm'
 }
 function refresh(){
  if(!base)return;
  sync();error.textContent='';save.disabled=true;
  factor=Math.min(364/base.width,416/base.length);
  try{
   record=perforate(base,heart?[]:slots);drawPreview(record);save.disabled=false
  }catch(e){
   error.textContent=e.message;record=null;
   drawPreview({...base,values:base.base})
  }
 }
 function regen(){
  const deg=+$('#angle').value,blend=+$('#blend').value;
  $('#degrees').textContent=deg+'°';$('#mix').textContent=blend+'%';
  if(existing){base=existing;refresh();return}
  const c=$('#before').getContext('2d');c.clearRect(0,0,350,400);
  const rad=deg*Math.PI/180,box=Math.abs(Math.cos(rad)),perp=Math.abs(Math.sin(rad)),scale=Math.min(312/(box*img.width+perp*img.height),362/(box*img.height+perp*img.width));
  c.save();c.translate(175,200);c.rotate(rad);c.scale(scale,scale);c.drawImage(img,-img.width/2,-img.height/2);c.restore();
  try{
   if(degree!==deg){input=readArt(img,deg,heart);degree=deg}
   const mirror=$('#mirror').checked;
   if(heart){
    const dia=+$('#diameter').value;$('#diamMM').textContent=dia+' mm';
    base=centerShape(input,dia,blend/100,mirror,+$('#petalOrder').value)
   }else base=synthesize(input,length,blend*.01,mirror);
   refresh()
  }catch(e){error.textContent=e.message;save.disabled=true;base=record=null}
 }
 for(const el of all('#inkTools input,#diameter,#petalOrder'))el.oninput=regen;
 all('[data-length]').forEach(b=>b.onclick=()=>{length=+b.dataset.length;all('[data-length]').forEach(q=>q.classList.toggle('on',q===b));regen()});
 if(!heart){
  const point=e=>{const r=canvas.getBoundingClientRect();return [((e.clientX-r.left)/r.width-.5)*420/factor,((e.clientY-r.top)/r.height-.5)*480/factor/length+.5]};
  const move=e=>{const [x,f]=point(e);slots[sel].x=clamp(x,-base.width*.49,base.width*.49);slots[sel].f=clamp(f,.05,.95);refresh()};
  canvas.onpointerdown=e=>{
   if(!base||dragging!==null)return;
   canvas.setPointerCapture(e.pointerId);dragging=e.pointerId;
   const [x,f]=point(e);
   let nearest=-1,best=Math.max(.48,22*420/canvas.clientWidth/factor);
   slots.forEach((s,i)=>{const d=Math.hypot(x-s.x,(f-s.f)*length);if(d<best){nearest=i;best=d}});
   if(nearest>=0){sel=nearest;refresh()}else move(e)
  };
  canvas.onpointermove=e=>{if(dragging===e.pointerId)move(e)};
  canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>{dragging=null};
  $('#moreSlot').onclick=()=>{
   const choices=[.5,.375,.625,.125,.875,.25,.75];
   const score=f=>Math.min(...slots.map(s=>Math.abs(f-s.f)));
   if(!base)return;
   const fresh=defaultSlots()[0];choices.sort((a,b)=>score(b)-score(a));
   let next=null;
   for(const f of choices){
    const slot={...fresh,f};
    try{perforate(base,[...slots,slot]);next=slot;break}catch{}
   }
   slots.push(next||{...fresh,f:choices[0]});sel=slots.length-1;refresh()
  };
  $('#lessSlot').onclick=()=>{slots.splice(sel,1);sel=Math.min(sel,slots.length-1);refresh()};
  $('#resetSlots').onclick=()=>{slots=defaultSlots();sel=0;refresh()};
  all('[data-slot-prop]').forEach(el=>el.oninput=()=>{
   const key=el.dataset.slotProp;slots[sel][key]=+el.value/(key==='x'?PITCH:key==='f'?100:1);refresh()
  })
 }
 save.onclick=()=>{
  if(!record||save.disabled)return;
  const k=addCustom(record);let saved=true;
  try{localStorage.setItem(sketchKey,JSON.stringify(sketches))}catch{saved=false}
  modal.close();cancel();mode='grid';tool=k;libraryUnit=heart?0:libraryUnit||1;flip=false;sym=1;activeTab='parts';resetView();update(false);$('.left').scrollTop=0;
  msg(!saved?'本地存储已满，仅本次打开可用':heart?'花心已加入，点中心孔放置':'花瓣已加入，选两端扣孔即可放置')
 };
 regen()
}
