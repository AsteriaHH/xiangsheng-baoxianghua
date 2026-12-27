'use strict';
const plateSide=256, safeSide=240;
const bedKey=(o,heart)=>o.k<7?stockPetals[o.k]:heart+'ABCD'[o.k-7];
function flatPages(list,heart='H'){
 const pages=[];
 for(let i=0;i<list.length;i+=16){
  const items=list.slice(i,i+16).map(o=>{
   const key=bedKey(o,heart),[[w,h]]=bedParts[key];
   const s=scaleOf(o);
   return {key,o,w:w*s,h:o.k>=7?h*s:h+L[o.k]*PITCH*(s-1)}
  }).sort((a,b)=>b.h-a.h);
  let x=8,y=8,row=0,layout=[];
  for(const item of items){
   const {w,h}=item;
   if(x+w>248){x=8;y+=row+3.5;row=0}
   if(y+h>248){pages.push(layout);layout=[];x=y=8;row=0}
   layout.push({...item,x:x+w/2,y:y+h/2});
   x+=w+3.5;row=Math.max(row,h)
  }
  if(layout.length)pages.push(layout)
 }
 return pages
}
function bedBounds(d,tab,tray=[]){
 if(tab===2)return tray.length?bounds(tray.flatMap(({x,y,w,h})=>[[x-w/2,y-h/2],[x+w/2,y+h/2]])):null;
 const {l,r,t,b}=boardBounds(d),pts=[[l-.57,-t-.57],[r+.57,-b+.57]];
 if(tab===0)for(const o of geometry(d.parts).values())pts.push(...piecePath(o,projection(false)).points);
 const [left,top,right,bottom]=bounds(pts);
 return [left-(l+r)/2,top+(t+b)/2,right-(l+r)/2,bottom+(t+b)/2].map(v=>128+v*PITCH)
}
function flatPoint(o,x,y){
 if(scaleOf(o)===1)return [x,y];
 // The project model uses upward Y, the design uses downward Y.
 const [u,v]=scaledXY(o,x/PITCH,-y/PITCH);
 return [u*PITCH,-v*PITCH]
}
function paintBed(canvas,d,tab,tray,ext){
 const w=canvas.width,c=canvas.getContext('2d');
 const limit=Math.max(128,...(ext||[]).map(p=>Math.abs(p-128))),s=(w-110)/(2*limit),pad=w/2-128*s;
 const local=()=>c.setTransform(s,0,0,s,pad,pad);
 c.resetTransform();c.clearRect(0,0,w,w);local();
 c.fillStyle='#f1eff6';c.fillRect(0,0,256,256);
 c.textAlign='center';c.textBaseline='middle';c.font='500 21px sans-serif';
 for(let a=0;a<=250;a+=10){
  c.beginPath();c.moveTo(a,0);c.lineTo(a,256);c.moveTo(0,a);c.lineTo(256,a);
  c.lineWidth=(a%50?1.2:2)/s;c.strokeStyle=a%50?'#dfdde9':'#c7c3d5';c.stroke();
  if(a%50===0){
   c.save();c.resetTransform();c.fillStyle='#787187';
   c.fillText(a,pad+a*s,pad-23);c.fillText(a,pad-29,pad+a*s);c.restore()
  }
 }
 if(tab===2){
  for(const {key,o,x,y} of tray){
   const p=new Path2D();
   for(const ring of bedParts[key][1])poly(p,ring.map(([a,b])=>{const [u,v]=flatPoint(o,a,b);return [x+u,y-v]}));
   c.fillStyle=o.color;c.strokeStyle=tint(o.color,.69);c.lineWidth=1.6/s;c.fill(p,'evenodd');c.stroke(p)
  }
 }else{
  const inner=document.createElement('canvas');inner.width=inner.height=w;
  const {l,r,t,b}=boardBounds(d),unit=PITCH*s;
  const board=tab===0?d:{...d,parts:[],design:{...d.design,tpu:true}};
  render(inner,board,{base:true,frame:{unit,dx:w/2-unit*(l+r)/2,dy:w/2+unit*(t+b)/2},fine:d.parts.length<140});
  c.resetTransform();c.drawImage(inner,0,0);local()
 }
 c.lineWidth=3/s;c.strokeStyle='#706880';c.strokeRect(0,0,plateSide,plateSide);
 c.lineWidth=2.6/s;c.strokeStyle='#9476b5';c.setLineDash([10/s,7/s]);c.strokeRect(8,8,safeSide,safeSide);c.setLineDash([]);
 if(ext&&ext.some((n,i)=>i<2?n<-.001:n>256.001)){
  c.strokeStyle='#c66d87';c.strokeRect(ext[0],ext[1],ext[2]-ext[0],ext[3]-ext[1])
 }
 c.resetTransform()
}
function bedPreview(tab=0,settings={}){
 const parts=doc.parts.filter(q=>q.k>=0&&q.k<=10);
 const inks=[...new Set(parts.map(q=>q.color))];
 const options=inks.map((v,i)=>'<option value="'+i+'">'+(colors.find(q=>q[1]===v)?.[0]||'自定色 '+(i+1))+'</option>').join('');
 dialog('打印板预览','<div class="bedView"><div class="molds plateTabs">'+['组装效果','单独底板','插片平铺'].map((v,i)=>'<button data-bed="'+i+'">'+v+'</button>').join('')+'</div>'+
  '<div class="bedLayout"><canvas id="bedCanvas" width="1100" height="1100" aria-label="按毫米比例绘制的打印板俯视图"></canvas>'+
  '<div class="bedStats"><div class="bedModel">拓竹 X2D　256 × 256 mm</div><div class="bedLegend">单盘排版 240 × 240 mm</div>'+
  '<div id="bedSettings" hidden><select id="bedScope" aria-label="插片范围"><option value="all">花瓣和花心</option><option value="petals">只看花瓣</option><option value="hearts">只看花心</option></select><select id="bedInk" aria-label="颜色分盘"><option value="-1">全部颜色</option>'+options+'</select>'+
  '<select id="bedHeart" aria-label="花心固定"><option value="H">双导塞</option><option value="N">平背</option></select><select id="bedPage" aria-label="选择盘次"></select></div>'+
  '<div class="bedMeta" aria-live="polite"><span id="bedKind"></span><strong id="bedMeasure"></strong><span id="flowerMeasure"></span><div id="bedClear"></div><b id="bedFit"></b></div>'+
  '<p id="bedHelp"></p><button class="primary" id="bedPrint">3D 打印</button><button class="outlined" id="bedSTL" hidden>下载本盘 STL</button></div></div></div>',true);
 const scope=$('#bedScope'),ink=$('#bedInk'),heart=$('#bedHeart'),page=$('#bedPage');
 scope.value=settings.scope||'all';ink.value=settings.ink??'-1';heart.value=settings.heart||'H';
 let pages=[];
 const number=v=>Number(v.toFixed(2));
 function refresh(reset=true){
  const flat=tab===2;
  all('[data-bed]').forEach((btn,i)=>{btn.classList.toggle('on',tab===i);btn.setAttribute('aria-pressed',tab===i)});
  $('#bedSettings').hidden=!flat;
  const filtered=parts.filter(q=>(scope.value==='all'||(q.k>=7)===(scope.value==='hearts'))&&(ink.value==='-1'||q.color===inks[+ink.value]));
  if(reset){
   pages=flatPages(filtered,heart.value);page.innerHTML=pages.map((p,i)=>'<option value="'+i+'">第 '+(i+1)+' / '+pages.length+' 盘</option>').join('');
   page.hidden=!pages.length;page.value=String(Math.max(0,Math.min(settings.page||0,pages.length-1)));settings.page=0
  }
  const tray=pages[+page.value]||[],ext=bedBounds(doc,tab,tray);
  paintBed($('#bedCanvas'),doc,tab,tray,ext);
  $('#bedKind').textContent=flat?'本盘 '+tray.length+' 件 · 平铺宽 × 高':tab?'底板宽 × 高 · 厚 0.50 mm':'含底板的组装宽 × 高';
  $('#bedMeasure').textContent=ext?number(ext[2]-ext[0])+' × '+number(ext[3]-ext[1])+' mm':'暂无匹配插片';
  const flower=$('#flowerMeasure');flower.hidden=tab!==0||!doc.parts.length;
  if(!flower.hidden){
   const [l,t,r,b]=bounds([...geometry(doc.parts).values()].flatMap(o=>piecePath(o,projection(false)).points));
   flower.textContent='仅花形　'+number((r-l)*PITCH)+' × '+number((b-t)*PITCH)+' mm'
  }
  const gaps=ext?[ext[0],256-ext[2],ext[1],256-ext[3]]:[];
  $('#bedClear').innerHTML=gaps.map((g,i)=>'<span>'+['左','右','上','下'][i]+(g<-.001?'超出 ':'余 ')+number(Math.abs(g))+' mm</span>').join('');
  const beyond=Math.min(...gaps)<-.001,large=Math.min(...gaps)<7.999;
  const fit=$('#bedFit');fit.classList.toggle('over',large);
  fit.textContent=!ext?'':beyond?'超出打印板':large?'超出单盘排版范围':flat?'已排入单盘':tab?'底板尺寸适合单盘':'组装投影在排版范围内';
  $('#bedHelp').textContent=flat?'按每批 16 件、间距 3.5 mm 排列。颜色仅作区分，单盘使用一种耗材。'+(doc.parts.length!==parts.length?'自绘插片未计入。':''):tab?'每格 10 mm。虚线距板边 8 mm。'+(large?'请将长宽各调至 37 孔以内。':'按单色 TPU 预览。'):'每格 10 mm。组装效果只作尺寸对照，打印时请分开制作底板和插片。';
  const scaled=flat&&tray.some(t=>scaleOf(t.o)!==1);
  $('#bedSTL').hidden=!scaled;$('#bedPrint').hidden=scaled;
  if(scaled)$('#bedHelp').textContent='含缩放插片。下载本盘 STL，按 100% 导入切片软件，选择对应 TPU 先试扣。';
  $('#bedSTL').onclick=()=>downloadPlate(tray,+page.value+1)
 }
 all('[data-bed]').forEach((b,i)=>b.onclick=()=>{tab=i;refresh()});
 page.onchange=()=>refresh(false);
 scope.onchange=ink.onchange=heart.onchange=()=>refresh();
 $('#bedPrint').onclick=()=>printMenu({tab:tab===2?2:1,scope:scope.value,ink:ink.value,heart:heart.value,page:+page.value,material:settings.material});
 refresh()
}
// The desktop helper takes unmodified stock codes. For a resized tray write
// the actual transformed stock triangles, keeping Z and mounting hardware.
function downloadPlate(layout,number){
 const parts=layout.map(({key,o,x,y})=>{
  const bytes=Uint8Array.from(atob(bedParts[key][2]),ch=>ch.charCodeAt(0)),v=new DataView(bytes.buffer);
  const nv=v.getUint16(0,true),nt=v.getUint16(2,true),pts=[];
  for(let i=0;i<nv;i++){
   const at=4+12*i,[u,w]=flatPoint(o,v.getFloat32(at,true),v.getFloat32(at+4,true));
   pts.push([x+u,256-y+w,v.getFloat32(at+8,true)+bedParts[key][0][2]/2])
  }
  return {pts,nt,at:4+12*nv,v}
 });
 const n=parts.reduce((sum,p)=>sum+p.nt,0),file=new DataView(new ArrayBuffer(84+50*n));
 file.setUint32(80,n,true);let offset=84;
 for(const {pts,nt,at,v} of parts)for(let i=0;i<nt;i++){
  const [a,b,c]=[0,2,4].map(j=>pts[v.getUint16(at+6*i+j,true)]);
  const e=b.map((q,i)=>q-a[i]),f=c.map((q,i)=>q-a[i]);
  const normal=[0,1,2].map(j=>e[(j+1)%3]*f[(j+2)%3]-e[(j+2)%3]*f[(j+1)%3]),len=Math.hypot(...normal)||1;
  for(const val of [...normal.map(u=>u/len),...a,...b,...c]){file.setFloat32(offset,val,true);offset+=4}
  offset+=2
 }
 const a=document.createElement('a');a.download='相生-缩放插片-'+number+'.stl';a.href=URL.createObjectURL(new Blob([file],{type:'model/stl'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
