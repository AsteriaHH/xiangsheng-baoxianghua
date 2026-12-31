'use strict';
// Height values are integer hundredths of a millimetre. Counts include the first layer.
const plainLayers=()=>({custom:false,base:4,flower:6,first:20,step:10,print:0,scale:19,marks:{}});
const layerHeight=(a,n)=>(a.first+(n-1)*a.step)/100;
const layerConfig=d=>d.design?.tpu&&d.design.layers;
const hasRelief=a=>a&&a.base!==a.flower&&(a.print||Object.keys(a.marks).length);
function layerSummary(d){
 const a=layerConfig(d);
 if(!a)return '0.50 mm';
 const mm=n=>layerHeight(a,n).toFixed(2);
 const {l,r,b,t}=boardBounds(d);
 let plain=false,pattern=false;
 if(hasRelief(a)){
  outer:for(let y=b;y<=t;y++)for(let x=l;x<=r;x++){
   if(!plateCell(d,x,y))continue;
   if(plateTint(d,x,y))pattern=true;else plain=true;
   if(plain&&pattern)break outer
  }
 }
 return (pattern?(plain?mm(a.base)+' / ':'')+mm(a.flower):mm(a.base))+' mm'
}
function reliefInk(d){
 const a=layerConfig(d);
 if(!a)return d.design?.ink||d.board;
 // Tonal guide only, independent of filament calibration.
 const delta=(a.flower-a.base)*a.step,weight=Math.min(.46,.011*Math.abs(delta));
 const value=parseInt(d.board.slice(1),16);
 return '#'+[16,8,0].map(i=>Math.round(((value>>i)&255)*(1-weight)+(delta<0?255:0)*weight).toString(16).padStart(2,'0')).join('')
}
function traceRelief(d){
 // Rasterize just the inserts onto the physical plate grid. Colours and alpha do not affect the stamp.
 const {l,t,w,h}=boardBounds(d),n=10,canvas=document.createElement('canvas');
 canvas.width=w*n;canvas.height=h*n;
 const c=canvas.getContext('2d');
 c.setTransform(n,0,0,n,(.5-l)*n,(.5+t)*n);
 for(const o of geometry(d.parts).values())c.fill(piecePath(o,projection(false)).p,'evenodd');
 const data=c.getImageData(0,0,w*n,h*n).data,marks={};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let amount=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)amount+=data[4*((j*n+y)*w*n+i*n+x)+3];
  if(amount>=255*n*n*.14&&plateCell(d,i+l,t-j))marks[(i+l)+','+(t-j)]=1
 }
 return marks
}
const layerSets=[[20,10,4,6],[20,15,3,4],[20,20,2,3]];
function reliefMarkup(){
 const options=steps=>steps.map(v=>'<option value="'+v+'">'+(v/100).toFixed(2)+' mm</option>').join('');
 const slider=(key,label)=>'<label class="layerRow"><span>'+label+'</span><input id="'+key+'Count" type="range" min="2" max="10" step="1"><output id="'+key+'MM"></output></label>';
 return '<section id="reliefPanel" hidden><div class="molds reliefSets"><button data-depthset="0">细纹 · 4/6 层</button><button data-depthset="1">浅纹 · 3/4 层</button><button data-depthset="2">快打 · 2/3 层</button></div><div class="heightPick"><label>首层高度<select id="firstHeight">'+options([16,20])+'</select></label><label>其余层高<select id="stepHeight">'+options([8,10,12,15,16,20])+'</select></label></div>'+
 '<div class="layerRows">'+slider('base','底面')+slider('flower','花纹')+'<div class="reliefDiff"><b id="layerDelta" role="status"></b><button class="text" id="reverseDepth">对调厚薄</button></div></div>'+
 '<div class="molds reliefMoods">'+['素面','宝相花','莲瓣','如意云头','联珠','菱锦'].map((v,i)=>'<button data-relief="'+[0,5,1,2,3,4][i]+'">'+v+'</button>').join('')+'</div>'+
 '<div class="repeatSize"><label for="layerRepeat">纹样大小</label><input type="range" id="layerRepeat" min="7" max="37" step="2"><output id="layerSize"></output></div>'+
 '<div class="weaveTools"><button class="outlined" id="traceFlower">拓印当前花形</button><label><input type="checkbox" id="depthBrush">手绘暗花</label><button class="text" id="depthUndo">撤销一笔</button></div>'+
 '<div class="weaveTools"><label><input type="checkbox" id="depthParts">显示插片</label><button id="clearDepth" class="text">清除手绘</button><button id="resetDepth" class="text">恢复 0.50 mm</button></div></section>'
}
function layerEditor(d,refresh){
 const a=d.design.layers,steps=[];
 const save=()=>{steps.push([a.print,{...a.marks}]);if(steps.length>40)steps.shift()};
 const preview=$('#depthParts'),draw=$('#depthBrush');
 const cap=()=>Math.min(10,1+Math.floor((100-a.first)/a.step));
 function sync(){
  for(const b of all('[data-depthset]')){
   const on=hasRelief(a)&&layerSets[b.dataset.depthset].every((v,i)=>v===[a.first,a.step,a.base,a.flower][i]);
   b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',String(!!on))
  }
  for(const key of ['first','step'])$('#'+key+'Height').value=a[key];
  for(const key of ['base','flower']){
   const el=$('#'+key+'Count');
   el.max=cap();el.value=a[key];
   $('#'+key+'MM').textContent=a[key]+' 层 · '+layerHeight(a,a[key]).toFixed(2)+' mm';
   el.setAttribute('aria-valuetext',$('#'+key+'MM').textContent)
  }
  const delta=a.flower-a.base;
  $('#layerDelta').textContent=!delta?'厚度相同，无高低差':!a.print&&!Object.keys(a.marks).length?'选择纹样或手绘暗花':'花纹'+(delta>0?'加厚':'减薄')+Math.abs(delta)+' 层 · '+(Math.abs(delta)*a.step/100).toFixed(2)+' mm';
  $('#reverseDepth').disabled=!delta;
  for(const b of all('[data-relief]')){
   const selected=+b.dataset.relief===a.print;
   b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected))
  }
  $('#layerRepeat').value=a.scale;$('#layerRepeat').disabled=!a.print;
  $('#layerSize').textContent=a.print?(a.scale*PITCH).toFixed(1)+' mm':'—';
  $('#traceFlower').disabled=preview.disabled=!d.parts.length;
  $('#depthUndo').disabled=!steps.length;$('#clearDepth').disabled=!Object.keys(a.marks).length
 }
 for(const key of ['first','step'])$('#'+key+'Height').onchange=e=>{
  a.custom=true;a[key]=+e.target.value;
  for(const k of ['base','flower'])a[k]=Math.min(cap(),a[k]);refresh()
 };
 for(const key of ['base','flower'])$('#'+key+'Count').oninput=e=>{a.custom=true;a[key]=+e.target.value;if(key==='flower'&&!a.print&&!Object.keys(a.marks).length)a.print=5;refresh()};
 for(const b of all('[data-depthset]'))b.onclick=()=>{
  [a.first,a.step,a.base,a.flower]=layerSets[b.dataset.depthset];a.custom=true;
  if(!a.print&&!Object.values(a.marks).some(Boolean))a.print=5;
  refresh()
 };
 $('#reverseDepth').onclick=()=>{[a.base,a.flower]=[a.flower,a.base];refresh()};
 for(const b of all('[data-relief]'))b.onclick=()=>{
  save();a.print=+b.dataset.relief;a.marks={};refresh()
 };
 $('#layerRepeat').oninput=e=>{a.scale=+e.target.value;refresh()};
 $('#traceFlower').onclick=()=>{save();a.print=0;a.marks=traceRelief(d);preview.checked=false;refresh()};
 $('#depthUndo').onclick=()=>{if(steps.length)[a.print,a.marks]=steps.pop();refresh()};
 $('#clearDepth').onclick=()=>{save();a.marks={};refresh()};
 $('#resetDepth').onclick=()=>{steps.length=0;Object.assign(a,plainLayers());draw.checked=false;refresh()};
 draw.onchange=()=>{if(draw.checked)preview.checked=false;refresh()};
 preview.onchange=refresh;
 return {sync,save,draw,preview}
}

// One continuous shell. A 0.30 mm bevel on high cells joins the lowest
// adjoining corner, including diagonally touching motifs. Bores stay vertical.
function reliefTriangles(job){
 const {w,h,grid,ring,pattern,first,step,base,flower}=job;
 const pts=[],faces=[],points=new Map(),inset=PITCH/2-.30;
 const height=(i,j)=>{
  if(i<0||i>=w||j<0||j>=h)return 0;
  const key=(h-1-j)*w+i;
  return grid[key]==='0'?0:(first+((pattern[key]==='1'?flower:base)-1)*step)/100
 };
 const node=(x,y,z)=>{
  const pt=[+x.toFixed(5),+y.toFixed(5),z],key=pt.join();
  if(!points.has(key)){points.set(key,pts.length);pts.push(pt)}
  return points.get(key)
 };
 function pair(x,y,z){return [node(x,y,z),node(x,y,0)]}
 function face(a,b,c){
  faces.push(a[0],b[0],c[0],a[1],c[1],b[1])
 }
 function wall(a,b){faces.push(a[0],a[1],b[1],a[0],b[1],b[0])}
 const edges=new Set(),seen=new Set(),todo=[];
 const around=[[0,1],[-1,0],[0,-1],[1,0]];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const z=height(i,j);if(!z)continue;
  if(!todo.length)todo.push([i,j]);
  const x=(i-(w-1)/2)*PITCH,y=(j-(h-1)/2)*PITCH;
  const signs=[[1,1],[-1,1],[-1,-1],[1,-1]];
  const outer=signs.map(([u,v])=>{
   const a=i+(u+1)/2,b=j+(v+1)/2;
   const corner=Math.min(z,height(i+u,j)||z,height(i,j+v)||z,height(i+u,j+v)||z);
   return pair((a-w/2+(a===0?-.07:a===w?.07:0))*PITCH,(b-h/2+(b===0?-.07:b===h?.07:0))*PITCH,corner)
  });
  let rim=outer;
  if(outer.some(p=>pts[p[0]][2]<z)){
   rim=signs.map(([u,v])=>pair(x+u*inset,y+v*inset,z));
   for(let k=0;k<4;k++){
    const n=(k+1)%4;
    face(outer[k],outer[n],rim[n]);face(outer[k],rim[n],rim[k])
   }
  }
  around.forEach(([u,v],k)=>{
   if(height(i+u,j+v))return;
   if(edges.has(outer[k][0]))throw Error('底板外形仅在角点相接，请先修边。');
   edges.add(outer[k][0]);wall(outer[k],outer[(k+1)%4])
  });
  if(grid[(h-1-j)*w+i]==='2'){
   face(rim[0],rim[1],rim[2]);face(rim[0],rim[2],rim[3]);continue
  }
  const hole=ring.map(([u,v])=>pair(x+u,y+v,z));
  const visible=hole.every((p,k)=>{
   const [a,b]=pts[p[0]],[m,n]=pts[hole[(k+1)%32][0]],[u,v]=pts[rim[k>>3][0]];
   return (m-u)*(b-v)-(n-v)*(a-u)>1e-5
  });
  const path=visible?hole:ring.map(([a,b],k)=>{
   const u=Math.cos(k*Math.PI/16),v=Math.sin(k*Math.PI/16);
   const r=Math.min(3.17,(inset-.025)/Math.max(Math.abs(u),Math.abs(v)));
   return pair(x+r*u,y+r*v,z)
  });
  for(let k=0;k<32;k++){
   const n=(k+1)%32,q=k>>3;wall(hole[n],hole[k]);
   if(!visible){face(path[k],hole[n],hole[k]);face(path[k],path[n],hole[n])}
   face(rim[q],path[n],path[k]);
   if(k%8===7)face(rim[q],rim[(q+1)%4],path[n])
  }
 }
 while(todo.length){
  const [x,y]=todo.pop(),key=x+w*y;
  if(seen.has(key))continue;
  seen.add(key);for(const [u,v] of around)if(height(x+u,y+v))todo.push([x+u,y+v])
 }
 if(seen.size!==grid.replaceAll('0','').length)throw Error('底板有分离区域，请先修边。');
 return {pts,faces}
}
function layerRecipe(job){
 const measure=n=>(n/100).toFixed(2)+' mm';
 const counts=[...new Set([...job.pattern].flatMap((v,i)=>job.grid[i]==='0'?[]:[v==='1'?job.flower:job.base]))].sort((a,b)=>a-b);
 return '共 '+counts.join(' / ')+' 层，首层 '+measure(job.first)+'，其余 '+measure(job.step)+'。'
}
function downloadRelief(job,filename,mesh){
 const {pts,faces}=mesh||reliefTriangles(job),size=faces.length/3;
 const file=new DataView(new ArrayBuffer(84+size*50));file.setUint32(80,size,true);
 for(let i=0,off=84;i<faces.length;i+=3,off+=50){
  const a=pts[faces[i]],b=pts[faces[i+1]],c=pts[faces[i+2]];
  const e=b.map((v,k)=>v-a[k]),f=c.map((v,k)=>v-a[k]);
  const normal=[0,1,2].map(k=>e[(k+1)%3]*f[(k+2)%3]-e[(k+2)%3]*f[(k+1)%3]),len=Math.hypot(...normal);
  if(!len)throw Error('轮廓存在重合点，请调整孔形。');
  for(const [j,p] of [normal.map(v=>v/len),a,b,c].entries())for(let k=0;k<3;k++)file.setFloat32(off+12*j+4*k,p[k],true)
 }
 const a=document.createElement('a');a.download=filename||'相生-底板-首层'+(job.first/100).toFixed(2)+'-层高'+(job.step/100).toFixed(2)+'.stl';
 a.href=URL.createObjectURL(new Blob([file],{type:'model/stl'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
