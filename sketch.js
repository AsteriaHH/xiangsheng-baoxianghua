'use strict';
const sketches=[],sketchKey='xiangsheng-sketches-v1';
const customKeys=()=>sketches.map((q,i)=>-1-i).reverse();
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
function readArt(image,angle){
 let src=document.createElement('canvas');src.width=src.height=640;
 let a=src.getContext('2d',{willReadFrequently:true});
 a.fillStyle='#fff';a.fillRect(0,0,640,640);a.translate(320,320);a.rotate(angle*Math.PI/180);
 const scale=630/Math.hypot(image.width,image.height);a.scale(scale,scale);a.drawImage(image,-image.width/2,-image.height/2);
 const pixels=a.getImageData(0,0,640,640).data;
 let x0=640,y0=640,x1=0,y1=0,n=0;
 for(let i=0;i<pixels.length;i+=4)if(pixels[i]*.3+pixels[i+1]*.59+pixels[i+2]*.11<172){
  let x=i/4%640,y=Math.floor(i/2560);x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);n++
 }
 if(n<30||x1-x0<7||y1-y0<7)throw Error('没有识别到完整线条，请使用白底深色的单瓣线稿。');
 const w=80,h=144,t=document.createElement('canvas');t.width=w;t.height=h;
 let z=t.getContext('2d');z.fillStyle='white';z.fillRect(0,0,w,h);z.imageSmoothingQuality='high';
 z.drawImage(src,x0,y0,x1-x0+1,y1-y0+1,3,3,w-6,h-6);
 let raw=z.getImageData(0,0,w,h).data,dark=new Float32Array(w*h),input=new Float32Array(20*36);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let i=x+y*w,j=i*4;
  dark[i]=clamp((246-.3*raw[j]-.59*raw[j+1]-.11*raw[j+2])/180,0,1);
  input[(x>>2)+20*(y>>2)]+=dark[i]/16
 }
 let prediction=infer(input);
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
 // End necks and reinforced openings at 25% and 75% of the developed length.
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const i=x+y*w,X=Math.abs((x-(w-1)/2)*width/(w-6)),f=(y-2)/(h-5),s=Math.min(f,1-f),Y=Math.abs(s-.25)*length;
  const band=Math.hypot(X/.62,Y/.45),slot=Math.hypot(X/.36,Y/.195);
  let value=Math.max(field[i],clamp((.21+Math.max(0,.23-s)*.26-X)*16+.45,0,1)*(s<.26?1:0));
  if(band<1.16)value=Math.max(value,clamp((1-band)*7+.45,0,1));
  value=Math.min(value,clamp((slot-1)*6+.45,0,1));field[i]=value
 }
 field=smooth(field,w,h,2);
 // Keep the main continuous island. No floating ink specks are carried into the model.
 const seen=new Uint8Array(w*h);let biggest=[];
 for(let i=0;i<field.length;i++)if(!seen[i]&&field[i]>.365){
  let arr=[i];seen[i]=1;
  for(let a=0;a<arr.length;a++)for(let j of [arr[a]+1,arr[a]-1,arr[a]+w,arr[a]-w])if(!seen[j]&&field[j]>.365){seen[j]=1;arr.push(j)}
  if(arr.length>biggest.length)biggest=arr
 }
 biggest.forEach(i=>seen[i]=2);
 for(let i=0;i<field.length;i++)if(seen[i]===1)field[i]=0;
 // Bridge gaps in the drawing near the axis. Retain the two open slots.
 for(let y=2;y<h-2;y++){
  const f=(y-2)/(h-5),s=Math.min(f,1-f),slot=Math.abs(s-.25)*length;
  const X=slot<.31?.464*Math.sqrt(Math.max(.05,1-(slot/.32)**2)):0;
  for(let x=2;x<w-2;x++){
   let i=x+y*w,xp=Math.abs((x-(w-1)/2)*width/(w-6));
   if(slot<.33){
    let d=Math.hypot(xp/.51,slot/.345);
    if(d<1.2){const t=clamp(1.15-Math.abs(d-.88)*3,0,1);field[i]=d<.88?t:Math.max(field[i],t)}
   }else if(s<.23||!field.slice(y*w,(y+1)*w).some(v=>v>.365))field[i]=Math.max(field[i],clamp((.18-xp)*14+.4,0,1))
  }
 }
 // Retain the drawing's larger cut-outs, close isolated pixels and reinforce the two slot rims.
 const passes=new Uint8Array(field.length);
 for(let start=0;start<field.length;start++){
  if(passes[start]||field[start]>.365)continue;
  let q=[start];passes[start]=1;
  for(let n=0;n<q.length;n++){
   let i=q[n];
   for(let j of [i+1,i-1,i+w,i-w])if(field[j]<=.365&&!passes[j]){passes[j]=1;q.push(j)}
  }
  if(q.length<16)q.forEach(j=>field[j]=.76)
 }
 field=smooth(field,w,h,1);
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  let i=x+y*w,xp=(x-39.5)*width/74,t=(y-2)/(h-5),dy=(Math.min(t,1-t)-.25)*length;
  const d=Math.hypot(xp/.34,dy/.16);
  if(d<1.8)field[i]=clamp(.365+(d-1)*1.12,0,1)
 }
 return {width,length,values:btoa(Array.from(field,v=>String.fromCharCode(clamp(Math.round(v*160),0,255))).join(''))}
}
// March each triangle of a continuous scalar field, retaining its exact boundary for the flat pattern.
function traceArt(record){
 const w=80,h=144,vs=[],tr=[],edges=[],cross=new Map(),coords=new Map(),next=new Map();
 const field=Float32Array.from(atob(record.values),s=>s.charCodeAt(0)/160-.365);
 let minY=h,maxY=0;
 for(let i=0;i<field.length;i++)if(field[i]>0){minY=Math.min(minY,Math.floor(i/w));maxY=Math.max(maxY,Math.floor(i/w))}
 function v(a,b=a){
  if(a>b)[a,b]=[b,a];
  let key=a*field.length+b;if(coords.has(key))return coords.get(key);
  let t=a===b?0:field[a]/(field[a]-field[b]),i=vs.length/2;
  let x=(a%w)*(1-t)+(b%w)*t,y=Math.floor(a/w)*(1-t)+Math.floor(b/w)*t;
  vs.push(Math.round(10000*(x-39.5)*record.width/74),Math.round(10000*((y-minY+.5)/(maxY-minY+1)-.5)*record.length));coords.set(key,i);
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
 loops.sort((a,b)=>b.length-a.length);
 return {loops,mesh:[vs,tr,edges]}
}
function addCustom(record){
 const k=-sketches.length-1,{mesh,loops}=traceArt(record);
 sketches.push(record);shapes[k]=loops;L[k]=record.length;F[k]=[.25,.75];names[k]='手绘 '+(-k);meshKit[k]=mesh;thickness[k]=.48;return k
}
function setupSketch(){
 try{JSON.parse(localStorage.getItem(sketchKey)||'[]').forEach(addCustom)}catch{}
 if(doc.parts.some(o=>!shapes[o.k])){doc=template(22);pick(doc.parts[0])}
 $('#sketchFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){msg('请使用 PNG、JPG 或 WebP 图片');return}
  const src=URL.createObjectURL(file),img=new Image();img.src=src;
  try{await img.decode();sketchDialog(img)}catch{msg('无法读图，请选择清晰的单瓣线稿')}finally{URL.revokeObjectURL(src)}
 }
}
function sketchDialog(img){
 dialog('线稿生成花瓣','<div class="sketchView"><figure><canvas id="before" width="350" height="400"></canvas><figcaption>原始线稿</figcaption></figure><figure><canvas id="after" width="350" height="400"></canvas><figcaption>AI 辅助生成</figcaption></figure></div><div id="sketchError"></div><div class="optrow"><label>旋转 <input id="angle" type="range" min="-180" max="180" value="0" step="1"><output id="degrees"></output></label><label><input type="checkbox" id="mirror">左右对称</label></div><div class="optrow"><label>AI 融合 <input type="range" id="blend" min="0" max="100" value="30"><output id="mix"></output></label></div><div class="seg lengthOpt"><button data-length="4.6">短瓣</button><button data-length="6" class="on">中瓣</button><button data-length="8">长瓣</button></div><p class="note">适合白底或透明底的单瓣深色线稿。模型在本机推算轮廓，融合手绘线条并补入叠插孔。仅供搭配预览。</p><div class="actions"><button data-act="import" class="outlined">重新选图</button><button class="primary" id="useSketch">加入插片库</button></div>');
 let length=6,record=null,angle=null,input=null;
 function regen(){
  const deg=+$('#angle').value,blend=+$('#blend').value;
  $('#degrees').textContent=deg+'°';$('#mix').textContent=blend+'%';
  let preview=$('#before').getContext('2d'),other=$('#after').getContext('2d');preview.clearRect(0,0,350,400);other.clearRect(0,0,350,400);
  let rad=deg*Math.PI/180,box=Math.abs(Math.cos(rad)),perp=Math.abs(Math.sin(rad)),scale=Math.min(312/(box*img.width+perp*img.height),362/(box*img.height+perp*img.width));
  preview.save();preview.translate(175,200);preview.rotate(rad);preview.scale(scale,scale);preview.drawImage(img,-img.width/2,-img.height/2);preview.restore();
  try{
   if(angle!==deg){input=readArt(img,deg);angle=deg}
   record=synthesize(input,length,blend*.01,$('#mirror').checked);
   let {loops}=traceArt(record),p=new Path2D();loops.forEach(pts=>poly(p,pts));
   other.save();other.translate(175,200);let factor=Math.min(340/length,288/record.width)/35;
   other.scale(factor,factor);other.fillStyle=paint;other.strokeStyle=tint(paint,.7);other.lineWidth=.8;other.fill(p,'evenodd');other.stroke(p);other.restore();
   $('#useSketch').disabled=false;$('#sketchError').textContent=''
  }catch(err){$('#sketchError').textContent=err.message;$('#useSketch').disabled=true}
 }
 for(let sel of ['#angle','#blend','#mirror'])$(sel).oninput=regen;
 all('[data-length]').forEach(b=>b.onclick=()=>{length=+b.dataset.length;all('[data-length]').forEach(q=>q.classList.toggle('on',q===b));regen()});
 $('#useSketch').onclick=()=>{
  const k=addCustom(record);try{localStorage.setItem(sketchKey,JSON.stringify(sketches))}catch{msg('自制花瓣仅在本次打开时可用')}
  modal.close();cancel();mode='grid';tool=k;flip=false;activeTab='parts';resetView();update(false);$('.left').scrollTop=0;msg('花瓣已加入，选孔可添加到画布')
 };
 regen()
}
