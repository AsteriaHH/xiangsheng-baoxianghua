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
 // Imported hearts have no fixed outer threading slots. Keep only the
 // two press-stud roots rigid and scale the remaining material smoothly.
 if(o.k>=12){
  const stretch=(v,size,hold)=>{
   const amount=Math.max(0,Math.abs(v)*PITCH-hold),room=size*PITCH/2-hold;
   return v+Math.sign(v)*amount*(s-1)*size/2/Math.max(room,1.4)
  };
  return [stretch(x,w,8.4),stretch(y,h,1.2)]
 }
 // Keep the push studs and the four 3.7 mm threading openings intact.
 if(o.k>=7){
  const axis=(v,length)=>{
   const z=Math.abs(v)*PITCH,extra=length*(s-1)/2;
   const ratio=z<11?clamp((z-8.86)/2.14,0,1)*.41:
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
let sizing=null;
// All parts stay visible. Only the preview receives the temporary geometry.
function sizeScene(opt,w,h){
 const s=sizing;
 opt.highlight=[];
 if(opt.tilt){
  if(!s.camera||s.camera.board!==opt.base){
   const {center,radius}=solidParts(doc,opt.base);
   s.camera={center,radius,board:opt.base}
  }
  opt.camera=s.camera
 }else{
  const key=[w,h,zoom,...pan,opt.base].join();
  if(s.key!==key){
   const {unit,dx,dy}=render(cv,doc,opt);
   s.frame={unit,dx,dy};s.key=key
  }
  opt.frame=s.frame
 }
 $('#summary').textContent=s.heart?sizeCaption(s.part)+' · 双导塞':'片身净长 '+(pieceLength(s.part)*PITCH).toFixed(2)+' mm';
 return s.before?doc:{...doc,parts:s.proposed}
}
function sizeDialog(){
 const o=current();if(!o||sizing||mode!=='view')return;
 const heart=o.k>=7,min=heart?92:85,max=heart?112:115;
 const same=doc.parts.filter(q=>q.group===o.group&&(q.k>=7)===heart);
 let together=group&&same.length>1,touched=false;
 const s=sizing={proposed:doc.parts,heart,part:o};
 const strip=document.createElement('section');
 strip.id='sizeBar';strip.setAttribute('aria-label','在整花中调整尺寸');
 strip.innerHTML='<div class="sizeTop"><b id="sizeLabel"></b><div class="seg" '+(same.length===1?'hidden':'')+'><button id="sizeOne">单片</button><button id="sizeAll">整组 ×'+same.length+'</button></div>'+
  '<span id="realSize"></span><strong id="scaleReadout"></strong></div>'+
  '<div class="sizeSlider"><button class="outlined" id="scaleLess" aria-label="缩小百分之一">−</button><input type="range" step="1" id="scaleValue" aria-label="插片尺寸百分比" min="'+min+'" max="'+max+'" value="'+Math.round(100*scaleOf(o))+'"><button class="outlined" id="scaleMore" aria-label="放大百分之一">＋</button></div>'+
  '<div class="sizeActions"><button class="text" id="normalSize">恢复 100%</button><button class="outlined" id="compareSize" aria-pressed="false">按住对比</button><button id="cancelSize">取消</button><button class="primary" id="useSize">完成</button></div><div id="sizeNote" role="status" hidden></div>';
 $('#dock').after(strip);$('.studio').classList.add('sizing');
 const locked=all('header,aside,.mobiletabs,.modes,#holeKey,.docinfo,.viewcontrols button:not([data-act=tilt],[data-act=base])').filter(b=>!b.inert);
 locked.forEach(b=>b.inert=true);portHover=null;previewPorts=[];hot=[];
 const input=$('#scaleValue'),compare=$('#compareSize');
 $('#sizeLabel').textContent=names[o.k];
 function paintSize(){
  const pct=Number(input.value),ids=new Set((together?same:[o]).map(q=>q.id));
  $('#sizeOne').classList.toggle('on',!together);$('#sizeAll').classList.toggle('on',together);
  s.proposed=doc.parts.map(q=>touched&&ids.has(q.id)?{...q,scale:pct/100}:q);
  s.part=s.proposed.find(q=>q.id===o.id);
  $('#scaleReadout').textContent=pct+'%';$('#realSize').textContent=sizeCaption(s.part);
  $('#scaleLess').disabled=pct===min;$('#scaleMore').disabled=pct===max;
  const ok=validArt(s.proposed),note=$('#sizeNote');
  $('#useSize').disabled=!ok;note.hidden=ok&&o.k>=0&&o.k<=10;
  note.textContent=ok?(o.k>=12?'自绘花心可按实际尺寸导出 STL':'自绘花瓣只预览，不加入打印'):'当前长度够不到原扣孔，请调大或先移位';
  redraw()
 }
 function finish(apply){
  if(apply&&!validArt(s.proposed))return;
  const changed=apply&&s.proposed.some((q,i)=>scaleOf(q)!==scaleOf(doc.parts[i]));
  if(changed){remember();doc.parts=s.proposed;doc.form=null}
  if(apply){group=together;pick(find(o.id))}
  sizing=null;locked.forEach(b=>b.inert=false);$('.studio').classList.remove('sizing');strip.remove();
  update(changed);el('partSize')?.focus({preventScroll:true})
 }
 function original(on){
  if(sizing!==s||s.before===on)return;
  s.before=on;compare.setAttribute('aria-pressed',on);compare.textContent=on?'原始尺寸':'按住对比';redraw()
 }
 compare.onpointerdown=e=>{compare.setPointerCapture(e.pointerId);original(true)};
 compare.onpointerup=compare.onpointercancel=compare.onlostpointercapture=compare.onblur=()=>original(false);
 compare.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();original(true)}};
 compare.onkeyup=()=>original(false);
 input.oninput=()=>{touched=true;paintSize()};
 $('#sizeOne').onclick=()=>{together=false;paintSize()};$('#sizeAll').onclick=()=>{together=true;paintSize()};
 $('#normalSize').onclick=()=>{input.value=100;input.oninput()};
 $('#scaleLess').onclick=()=>{input.stepDown();input.oninput()};$('#scaleMore').onclick=()=>{input.stepUp();input.oninput()};
 $('#useSize').onclick=()=>finish(true);$('#cancelSize').onclick=()=>finish(false);
 paintSize();input.focus({preventScroll:true})
}
