'use strict';
// Mount positions stay in board coordinates. Scale only the flexible material.
// All geometry, including the printer layout, uses the same local map.
const scaleOf=o=>o?.scale??1;
const pieceLength=o=>L[o.k]*scaleOf(o);
function activeLength(k){
 const o=find(moving??radialSeed);
 return L[k]*scaleOf(o)
}
const shapeMetrics=new Map();
function dimensionsOf(k){
 if(!shapeMetrics.has(k)){
  const [x,y,r,b]=bounds(shapes[k][0]);
  shapeMetrics.set(k,{w:(r-x)/35,h:(b-y)/35})
 }
 return shapeMetrics.get(k)
}
function scaledXY(o,x,y){
 const s=scaleOf(o);
 if(s===1)return [x,y];
 if(o.k<0)return [x*s,y*s];
 const {w,h}=dimensionsOf(o.k);
 // Keep the push studs and the four 3.7 mm threading openings intact.
 if(o.k>=7){
  const axis=(v,length)=>{
   const z=Math.abs(v)*PITCH,extra=length*(s-1)/2;
   const ratio=z<11?clamp((z-8.8)/2.2,0,1)*.41:
    .41+.59*clamp((z-14.85)/(length*PITCH/2-14.85),0,1);
   return v+Math.sign(v)*extra*ratio
  };
  return [axis(x,w),axis(y,h)]
 }
 // Leave the snap wings outside the net-length datum unchanged. Stretch
 // between the rounded slots, without resizing their 4.76 × 2.10 mm throats.
 const half=L[o.k]/2,z=Math.abs(y);
 if(z>=half)return [x,y+Math.sign(y)*half*(s-1)];
 const c=half*Math.abs(2*F[o.k][y>=0?1:0]-1),a=1.08/PITCH;
 const v=z<c?c*Math.min(1,z/(c-a)):c+(half-c)*Math.max(0,(z-c-a)/(half-c-a));
 const edge=2.5/PITCH;
 const u=Math.sign(x)*w/2*clamp((Math.abs(x)-edge)/(w/2-edge),0,1)*clamp((half-z)*PITCH/2,0,1);
 return [x+u*(s-1),y+Math.sign(y)*v*(s-1)]
}
function sizeCaption(o){
 const {w,h}=dimensionsOf(o.k),s=scaleOf(o)*PITCH;
 return (w*s).toFixed(1)+' × '+(h*s).toFixed(1)+' mm'
}
function sizeDialog(){
 const o=current();if(!o)return;
 const heart=o.k>=7,min=heart?92:85,max=heart?112:115;
 const same=doc.parts.filter(q=>q.group===o.group&&(q.k>=7)===heart);
 let together=group&&same.length>1,proposed;
 dialog(heart?'调整花心尺寸':'调整花瓣尺寸',
  '<div class="pieceSizing"><div class="panelhead"><b id="sizeLabel"></b><div class="seg" '+(same.length===1?'hidden':'')+'><button id="sizeOne">单片</button><button id="sizeAll">整组 ×'+same.length+'</button></div></div>'+
  '<canvas width="760" height="480" id="sizeCanvas" aria-label="缩放后和相连插片的预览"></canvas>'+
  '<div class="panelhead"><strong id="scaleReadout"></strong><span id="realSize"></span></div>'+
  '<div class="sizeSlider"><button class="outlined" id="scaleLess" aria-label="缩小百分之一">−</button><input type="range" step="1" id="scaleValue" aria-label="插片尺寸百分比" min="'+min+'" max="'+max+'" value="'+Math.round(100*scaleOf(o))+'"><button class="outlined" id="scaleMore" aria-label="放大百分之一">＋</button></div>'+
  '<div class="sizeLimits"><span>'+min+'%</span><button class="text" id="normalSize">恢复 100%</button><span>'+max+'%</span></div>'+
  '<p id="sizeNote" role="status"></p><div class="actions"><button data-act="close" class="outlined">取消</button><button class="primary" id="useSize">应用尺寸</button></div></div>');
 const input=$('#scaleValue'),canvas=$('#sizeCanvas');
 const reference=geometry(doc.parts);
 function paintSize(){
  const pct=Number(input.value),ids=new Set((together?same:[o]).map(q=>q.id));
  $('#sizeOne').classList.toggle('on',!together);$('#sizeAll').classList.toggle('on',together);
  proposed=doc.parts.map(q=>ids.has(q.id)?{...q,scale:pct/100}:q);
  const chosen=proposed.find(q=>q.id===o.id),note=$('#sizeNote');
  $('#scaleReadout').textContent=pct+'%';$('#realSize').textContent=(heart?'宽 × 高  ':'宽 × 净长  ')+sizeCaption(chosen);
  $('#scaleLess').disabled=pct===min;$('#scaleMore').disabled=pct===max;
  $('#sizeLabel').textContent=names[chosen.k];
  const ok=validArt(proposed);$('#useSize').disabled=!ok;
  note.classList.toggle('jobAlert',!ok);
  note.textContent=ok?(heart?'固定孔距不变，调整花心外缘。':'两端扣点不动，片身变长时会拱得更高。')+(pct===100?'':'打印时请下载缩放后的 STL 试扣。'):'当前尺寸会让花瓣够不到原孔，请调回一些或先移位。';
  if(o.k<0&&ok)note.textContent='手绘插片可缩放预览，暂不加入打印。';
  const local=new Set([o.id]);
  for(const q of [chosen,...proposed.filter(v=>onPetal(v,o.id))])local.add(q.id);
  for(const q of [...proposed].reverse())if(local.has(q.id))for(const [id] of supports(q))local.add(id);
  const ref=piecePath(reference.get(o.id),projection(false)),[l,t,r,b]=bounds(ref.points);
  const unit=Math.min(530/Math.max(r-l,1),338/Math.max(b-t,1));
  render(canvas,{...doc,parts:proposed.filter(q=>local.has(q.id))},{frame:{unit,dx:380-(l+r)*unit/2,dy:240-(b+t)*unit/2},fadeSet:new Set([...local].filter(id=>!ids.has(id)))})
 }
 input.oninput=paintSize;
 $('#sizeOne').onclick=()=>{together=false;paintSize()};$('#sizeAll').onclick=()=>{together=true;paintSize()};
 $('#normalSize').onclick=()=>{input.value=100;paintSize()};
 $('#scaleLess').onclick=()=>{input.stepDown();paintSize()};$('#scaleMore').onclick=()=>{input.stepUp();paintSize()};
 $('#useSize').onclick=()=>{
  if(!validArt(proposed))return;
  remember();doc.parts=proposed;doc.form=null;group=together;pick(find(o.id));modal.close();update()
 };
 paintSize()
}
