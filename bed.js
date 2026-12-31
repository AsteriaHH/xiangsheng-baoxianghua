'use strict';
const plateSide=256, safeSide=240;
const bedKey=(o,heart)=>o.k<7?stockPetals[o.k]:heart+(o.k>=12?'@'+o.k:'ABCD'[o.k-7]);
const printableParts=d=>d.parts.filter(o=>o.k>=0&&o.k!==11&&shapes[o.k]);
function libraryHeartOptions(){
 return '<optgroup label="单独导出一枚花心">'+[...customKeys().filter(k=>k>=12),7,8,9,10].map(k=>'<option value="one-'+k+'">'+names[k]+' × 1</option>').join('')+'</optgroup>'
}
function printSelection(parts,scope,ink,inks){
 if(scope.startsWith('one-')){
  const k=+scope.slice(4),q=current();
  return q?.k===k?[q]:[{k,color:paint}]
 }
 return parts.filter(q=>(scope==='all'||(q.k>=7)===(scope==='hearts'))&&(ink==='-1'||q.color===inks[+ink]))
}
function drawnRings(o){
 return shapes[o.k].map(r=>r.map(([x,y])=>{
  const [u,v]=scaledXY(o,x/35,y/35);return [u*PITCH,-v*PITCH]
 }))
}
function flatPages(list,heart='H'){
 const pages=[];
 for(let i=0;i<list.length;i+=16){
  const items=list.slice(i,i+16).map(o=>{
   const key=bedKey(o,heart);
   if(o.k>=12){
    const [l,t,r,b]=bounds(drawnRings(o).flat());
    return {key,o,w:2*Math.max(Math.abs(l),Math.abs(r)),h:2*Math.max(Math.abs(t),Math.abs(b))}
   }
   const [[w,h]]=bedParts[key];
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
   if(o.k>=12)for(const ring of drawnRings(o))poly(p,ring.map(([u,v])=>[x+u,y-v]));
   else for(const ring of bedParts[key][1])poly(p,ring.map(([a,b])=>{const [u,v]=flatPoint(o,a,b);return [x+u,y-v]}));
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
 const parts=printableParts(doc);
 const inks=[...new Set(parts.map(q=>q.color))];
 const options=inks.map((v,i)=>'<option value="'+i+'">'+(colors.find(q=>q[1]===v)?.[0]||'自定色 '+(i+1))+'</option>').join('');
 dialog('打印板预览','<div class="bedView"><div class="molds plateTabs">'+['组装效果','单独底板','插片平铺'].map((v,i)=>'<button data-bed="'+i+'">'+v+'</button>').join('')+'</div>'+
  '<div class="bedLayout"><canvas id="bedCanvas" width="1100" height="1100" aria-label="按毫米比例绘制的打印板俯视图"></canvas>'+
  '<div class="bedStats"><div class="bedModel">拓竹 X2D　256 × 256 mm</div><div class="bedLegend">单盘排版 240 × 240 mm</div>'+
  '<div id="bedSettings" hidden><select id="bedScope" aria-label="插片范围"><option value="all">花瓣和花心</option><option value="petals">只看花瓣</option><option value="hearts">只看花心</option>'+libraryHeartOptions()+'</select><select id="bedInk" aria-label="颜色分盘"><option value="-1">全部颜色</option>'+options+'</select>'+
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
  ink.hidden=scope.value.startsWith('one-');
  const filtered=printSelection(parts,scope.value,ink.value,inks);
  if(reset){
   pages=flatPages(filtered,heart.value);page.innerHTML=pages.map((p,i)=>'<option value="'+i+'">第 '+(i+1)+' / '+pages.length+' 盘</option>').join('');
   page.hidden=!pages.length;page.value=String(Math.max(0,Math.min(settings.page||0,pages.length-1)));settings.page=0
  }
  const tray=pages[+page.value]||[],ext=bedBounds(doc,tab,tray);
  paintBed($('#bedCanvas'),doc,tab,tray,ext);
  $('#bedKind').textContent=flat?'本盘 '+tray.length+' 件 · 平铺宽 × 高':tab?'底板宽 × 高 · 厚 '+layerSummary(mountedArt(doc,0)):'含底板的组装宽 × 高';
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
  $('#bedHelp').textContent=flat?'按每批 16 件、间距 3.5 mm 排列。颜色仅作区分，单盘使用一种耗材。'+(doc.parts.length!==parts.length?'自绘花瓣暂不支持打印。':''):tab?'每格 10 mm。虚线距板边 8 mm。'+(large?'请将长宽各调至 37 孔以内。':'按单色 TPU 预览。'):'每格 10 mm。组装效果只作尺寸对照，打印时请分开制作底板和插片。';
  const direct=flat&&tray.some(t=>scaleOf(t.o)!==1||t.o.k>=12);
  $('#bedSTL').hidden=!flat;$('#bedSTL').disabled=!tray.length||large;$('#bedPrint').hidden=direct;
  if(direct)$('#bedHelp').textContent='自绘花心或缩放件请下载 STL，按 100% 导入切片软件。先试打一枚核对孔位。';
  if(flat&&!tray.length)$('#bedHelp').textContent='没有匹配的插片。可从范围列表中选择一枚花心，或改选全部颜色。';
  $('#bedSTL').onclick=()=>downloadPlate(tray,+page.value+1)
 }
 all('[data-bed]').forEach((b,i)=>b.onclick=()=>{tab=i;refresh()});
 page.onchange=()=>refresh(false);
 scope.onchange=()=>{ink.value='-1';refresh()};ink.onchange=heart.onchange=()=>refresh();
 $('#bedPrint').onclick=()=>printMenu({tab:tab===2?2:1,scope:scope.value,ink:ink.value,heart:heart.value,page:+page.value,material:settings.material});
 refresh()
}
// Match the split press studs on the catalogue A–D hearts. The two feet
// of each stud share a continuous top face with the 0.72 mm drawn sheet.
function drawnHeart(o,studs){
 const [vs,tri,edges]=meshKit[o.k],pts=[],faces=[],n=vs.length/2;
 const sheet=thickness[o.k];
 for(let i=0;i<vs.length;i+=2){
  const [x,y]=scaledXY(o,vs[i]/10000,vs[i+1]/10000);
  pts.push([x*PITCH,-y*PITCH,0])
 }
 for(let i=0;i<n;i++)pts.push([pts[i][0],pts[i][1],sheet]);
 const roots=[];
 if(studs){
  const profile=[[.72,.50,1.55,.62],[.88,.57,1.48,.62],[1.30,.57,1.48,.62],[1.40,.57,1.61,.62],
    [2.12,.57,2.50,.62],[2.28,.57,2.50,.62],[3.09,.43,1.23,.52],[3.20,.43,1.22,.52]];
  const art=sketches[o.k-12],dx=art.width/(art.w-6),dy=art.length/(art.h-5);
  // Select a rectangle of complete grid cells around each foot. Replace
  // only those top triangles; never bury separate solids in the base.
  const grid=new Map();
  for(let i=0;i<n;i++){
   const x=vs[2*i]/10000/dx+(art.w-1)/2,y=vs[2*i+1]/10000/dy+(art.h-1)/2;
   if(Math.abs(x-Math.round(x))<.002&&Math.abs(y-Math.round(y))<.002)
    grid.set(Math.round(x)+Math.round(y)*art.w,i+n)
  }
  const fail=()=>{throw Error('双导塞位置缺少连续的片面，请换平背或重新生成花心')};
  const vertex=(x,y)=>{const id=grid.get(x+y*art.w);if(id==null)fail();return id};
  for(const side of [-1,1])for(const sign of [-1,1]){
   const path=profile.map(([z,lo,hi,v])=>{
    const a=side*PITCH+(sign<0?-hi:lo),b=side*PITCH+(sign<0?-lo:hi);
    return [[a,-v,z],[b,-v,z],[b,v,z],[a,v,z]].map(p=>pts.push(p)-1)
   });
   const root=path[0],a=pts[root[0]][0],b=pts[root[1]][0];
   const xcol=x=>x/(PITCH*dx)+(art.w-1)/2, yrow=y=>y/(PITCH*dy)+(art.h-1)/2;
   const l=Math.floor(xcol(a-.005)),r=Math.ceil(xcol(b+.005)),t=Math.floor(yrow(-.625)),d=Math.ceil(yrow(.625));
   const box={l:pts[vertex(l,d)][0],r:pts[vertex(r,t)][0],bottom:pts[vertex(l,d)][1],top:pts[vertex(r,t)][1],count:0,expected:2*(r-l)*(d-t)};
   if(box.l>=a||box.r<=b||box.bottom>=-.62||box.top<=.62)fail();
   roots.push(box);
   const chains=[[],[],[],[]];
   for(let x=l;x<=r;x++){chains[0].push(vertex(x,d));chains[2].push(vertex(r+l-x,t))}
   for(let y=t;y<=d;y++){chains[1].push(vertex(r,t+d-y));chains[3].push(vertex(l,y))}
   for(let j=0;j<4;j++){
    const row=chains[j],next=(j+1)%4;
    for(let i=1;i<row.length;i++)faces.push(row[i-1],row[i],root[j]);
    faces.push(row.at(-1),root[next],root[j]);
    for(let i=1;i<path.length;i++){
     const p=path[i-1],q=path[i];
     faces.push(p[j],p[next],q[next],p[j],q[next],q[j])
    }
   }
   const [u,v,w,h]=path.at(-1);faces.push(u,v,w,u,w,h)
  }
 }
 for(let i=0;i<tri.length;i+=3){
  const a=tri[i],b=tri[i+1],c=tri[i+2];
  faces.push(a,b,c);
  const inside=roots.find(r=>[a,b,c].every(j=>pts[j][0]>=r.l&&pts[j][0]<=r.r&&pts[j][1]>=r.bottom&&pts[j][1]<=r.top));
  if(inside)inside.count++;else faces.push(a+n,c+n,b+n)
 }
 if(roots.some(r=>r.count!==r.expected))throw Error('请改用平背，或先检查花心的按塞位置');
 for(let i=0;i<edges.length;i+=2){
  const a=edges[i],b=edges[i+1];
  faces.push(b,a,a+n,b,a+n,b+n)
 }
 return {pts,faces}
}
function plateTriangles({key,o}){
 if(o.k>=12)return drawnHeart(o,key[0]==='H');
 const bytes=Uint8Array.from(atob(bedParts[key][2]),ch=>ch.charCodeAt(0)),v=new DataView(bytes.buffer);
 const nv=v.getUint16(0,true),nt=v.getUint16(2,true),pts=[],faces=[];
 for(let i=0;i<nv;i++){
  const at=4+12*i,x=v.getFloat32(at,true),y=v.getFloat32(at+4,true),z=v.getFloat32(at+8,true)+bedParts[key][0][2]/2;
  const [u,w]=flatPoint(o,x,y);
  // The catalogue mesh has 4.72 mm split heads. Expand only the two lip
  // rings; keep the shank, slit, pilot, height and centre spacing unchanged.
  if(key[0]==='H'&&(Math.abs(z-2.12)<.001||Math.abs(z-2.28)<.001)&&Math.abs(Math.abs(Math.abs(x)-PITCH)-2.36)<.001){
   const axis=Math.sign(x)*PITCH;pts.push([axis+Math.sign(x-axis)*2.50,w,z])
  }else pts.push([u,w,z])
 }
 for(let i=0;i<3*nt;i++)faces.push(v.getUint16(4+12*nv+2*i,true));
 return {pts,faces}
}
function downloadPlate(layout,number){
 if(!layout.length)return;
 try{
  const cache=new Map(),parts=layout.map(item=>{
   const id=item.key+'/'+scaleOf(item.o);
   if(!cache.has(id))cache.set(id,plateTriangles(item));
   return {...item,...cache.get(id)}
  });
  const n=parts.reduce((sum,p)=>sum+p.faces.length/3,0),file=new DataView(new ArrayBuffer(84+50*n));
  file.setUint32(80,n,true);let offset=84;
  for(const {pts,faces,x,y} of parts)for(let i=0;i<faces.length;i+=3){
   const a=pts[faces[i]],b=pts[faces[i+1]],c=pts[faces[i+2]];
   const e=b.map((q,i)=>q-a[i]),f=c.map((q,i)=>q-a[i]);
   const normal=[0,1,2].map(j=>e[(j+1)%3]*f[(j+2)%3]-e[(j+2)%3]*f[(j+1)%3]),len=Math.hypot(...normal);
   if(!Number.isFinite(len)||!len)throw Error('轮廓存在重合点，请调整简化程度后重试');
   for(const val of normal){file.setFloat32(offset,val/len,true);offset+=4}
   for(const p of [a,b,c]){
    file.setFloat32(offset,x+p[0],true);file.setFloat32(offset+4,256-y+p[1],true);file.setFloat32(offset+8,p[2],true);offset+=12
   }
   offset+=2
  }
  const label=layout.every(t=>t.o.k>=7)?'花心-'+(layout[0].key[0]==='H'?'加宽双导塞5mm':'平背'):layout.every(t=>t.o.k<7)?'花瓣':'插片';
  const a=document.createElement('a');a.download='相生-'+label+'-第'+number+'盘.stl';
  a.href=URL.createObjectURL(new Blob([file],{type:'model/stl'}));document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch(e){
  const out=$('#jobIssue')||$('#bedHelp');if(out)out.textContent=e.message;else msg(e.message)
 }
}
