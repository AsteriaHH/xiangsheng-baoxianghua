'use strict';
const PITCH=240/37.14, {forms,L,F,shapes}=kit, names=kit.petName.concat(kit.heartName);
const colors=[
 ['蜜桃粉','#f5a7b9'],['樱花粉','#ffccdc'],['杏子橙','#ffbc91'],['奶油黄','#ffe39a'],['香草奶霜','#fff0ce'],['瓷白','#fffdf5'],
 ['雾蓝','#94c9ee'],['冰川蓝','#b8deef'],['薄荷奶绿','#a2e0d2'],['丁香紫','#cbb6ee'],['芋泥紫','#ae9edb'],['莓果粉','#e788a6']
];
const palettes=[
 ['蜜桃奶霜','#f5a7b9','#94c9ee','#ffe39a','#f5a7b9','#b8deef','#fff0ce'],
 ['薄荷香草','#a2e0d2','#cbb6ee','#fff0ce','#ffccdc','#b8eee3','#fffdf5'],
 ['杏子苏打','#ffbc91','#94c9ee','#fff0ce','#94c9ee','#f5a7b9','#fffdf5'],
 ['紫芋莓果','#cbb6ee','#ffccdc','#a2e0d2','#f5a7b9','#eee0fa','#fffdf5'],
 ['冰蓝初雪','#94c9ee','#fffdf5','#cbb6ee','#b8deef','#a2e0d2','#ffe39a'],
 ['柠檬雪酪','#ffe39a','#a2e0d2','#f5a7b9','#ffbc91','#fff0ce','#fffdf5']
];
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), turn=([x,y],n=1)=>n?turn([-y,x],n-1):[x,y];
const axis=[[1,0],[-1,0]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]], copy=o=>JSON.parse(JSON.stringify(o));
function originalTemplate(i,pal=0){
 let parts=[],groups=new Map(),next=1,plan=forms[i];
 const put=(k,a,b,inv,code,role)=>{
  let group=groups.get(code);if(!group){group=groups.size+1;groups.set(code,group)}
  let id=next++;parts.push({id,k,a,b,inv:!!inv,role,group,color:palettes[pal][role]});return id
 };
 plan.petals.forEach(q=>{
  const code=q.k+'_'+Math.round(dist(q.a,q.b)*10)+'_'+q.inv;
  let role=(groups.get(code)||groups.size+1)%2===1?1:2;
  if(i===22)role=q.k===0?1:2;
  let root=put(q.k,q.a,q.b,q.inv,code,role),up;
  if(q.up){let [k,b,inv]=q.up;up=put(k,[root,q.far?1:0,1],b,inv,'u'+k+code,role===1?3:5)}
  if(q.next){let [k,b,inv]=q.next;put(k,q.branch?[root,1,1]:[up,0,1],b,inv,'t'+k,2)}
 });
 put(plan.h+7,[0,0],null,false,'h',parts.some(o=>o.role===3)?4:3);
 return {parts,size:37,pal,form:i,board:'#e7ddf0',alpha:1};
}
function taken(parts){
 let set=new Set();for(const o of parts){
  if(o.k>=7)axis.forEach(v=>set.add(add(o.a,v).join()));
  else {set.add(o.a.join());set.add(o.b.join())}
 }
 return set
}
// A mount is an [x,y] board position or [petal id, port index, 1].
// Keep references live, so an upper petal follows either supporting petal.
const isPort=p=>p?.length===3;
const supports=o=>[o.a,o.b].filter(isPort);
const onPetal=(o,id)=>supports(o).some(p=>p[0]===id);
const namedHoles=k=>k<0&&!!sketches[-1-k]?.slots;
const portFractions=o=>o.inv?F[o.k]:namedHoles(o.k)?F[o.k].map(n=>1-n):F[o.k].map(n=>1-n).reverse();
function portOffset(o,j){
 const slots=o.k<0&&sketches[-1-o.k]?.slots;
 if(!slots)return 0;
 const slot=slots[j];
 return slot.x*scaleOf(o)
}
const resolveMount=(p,g)=>isPort(p)?g.get(p[0]).holes[p[1]]:[...p,.12];
const offsetMount=(p,shift,ids)=>!p?null:isPort(p)?[ids.get(p[0]),p[1],1]:add(p,shift);
function dependencyOrder(parts){
 const done=new Set(),result=[];
 while(result.length<parts.length){
  const before=result.length;
  for(const o of parts)if(!done.has(o.id)&&supports(o).every(p=>done.has(p[0]))){
   done.add(o.id);result.push(o)
  }
  if(before===result.length)return null
 }
 return result
}
function geometry(parts,g=new Map()){
 for(const o of parts){
  if(o.k>=7){g.set(o.id,{...o,start:o.a,z:0.27,level:1});continue}
  const [x,y,z]=resolveMount(o.a,g),end=resolveMount(o.b,g);
  const level=Math.max(0,...supports(o).map(ref=>g.get(ref[0]).level+1));
  const len=Math.max(.00001,dist([x,y],end)), u=(end[0]-x)/len,v=(end[1]-y)/len;
  const rise=z-end[2],span=Math.hypot(rise,len),slope=Math.atan2(-rise,len);
  let lo=0,hi=Math.PI;
  for(let i=0;i<30;i++){const t=(lo+hi)/2;if(Math.sin(t)/t>span/pieceLength(o))lo=t;else hi=t}
  const t=Math.max(.00001,(lo+hi)/2),R=span/(2*Math.sin(t));
  function coord(f,w=0){
   const q=t*(2*f-1),d=span/2+R*Math.sin(q),h=R*(Math.cos(q)-Math.cos(t));
   const r=d*Math.cos(slope)-h*Math.sin(slope);
   return [x+r*u+w*v,y+r*v-w*u,z+d*Math.sin(slope)+h*Math.cos(slope)]
  }
  const holes=portFractions(o).map((f,j)=>{let p=coord(f,portOffset(o,j));p[2]+=.1;return p});
  g.set(o.id,{...o,start:[x,y],end,holes,coord,len,span,t,level,z:coord(.5)[2]})
 }
 return g
}
function tint(hex,s,white=0){
 const x=parseInt(hex.slice(1),16);
 return 'rgb('+[16,8,0].map(i=>Math.round(clamp(((x>>i)&255)*s+white,0,255))).join(',')+')'
}
const poly=(p,pts)=>{pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();return p};
const rawShape=k=>shapes[k].reduce((p,r)=>poly(p,r),new Path2D());

const boardMemo={};
function boardpath(d){
 const {w,h,l,r,b,t}=boardBounds(d),key=JSON.stringify([w,h,d.design?.cut||0,d.design?.basis,d.design?.trim,d.design?.closed,d.design?.profile,d.design?.gauge,d.design?.radii]);
 if(boardMemo[key])return boardMemo[key];
 const p=new Path2D(),edge=[],opening=poly(new Path2D(),portShape(d.design||{}));
 for(let side=0;side<4;side++){
  const span=side%2?h:w,depth=side%2?w:h;
  for(let i=0;i<span;i++)for(let j=0;j<=12;j++){
   const z=j/12-.5;
   let [x,y]=turn([i-(span-1)/2+z,-depth/2-.07+.105*Math.pow(Math.abs(2*z),4)],side);
   edge.push([x+(l+r)/2,y-(t+b)/2])
  }
 }
 if(!d.design?.cut)poly(p,edge);
 for(let y=b;y<=t;y++){
  let start=null;
  for(let x=l;x<=r+1;x++){
   if(x<=r&&plateCell(d,x,y)){
    if(start===null)start=x;
    if(!closedCell(d,x,y))p.addPath(opening,new DOMMatrix().translate(x,-y))
   }else if(start!==null){
    if(d.design?.cut)p.rect(start-.57,-y-(y===t?.57:.5),x-start+.14,1+(y===t||y===b?.07:0));
    start=null
   }
  }
 }
 if(Object.keys(boardMemo).length>5)delete boardMemo[Object.keys(boardMemo)[0]];
 return boardMemo[key]=p
}
function projection(tilt){
 const angle=tilt?.30:0,s=Math.sin(angle),c=Math.cos(angle);
 return ([x,y,z=0])=>[x*c+y*s,tilt?(.70*(x*s-y*c)-z*.714):-y]
}
function piecePath(o,project){
 const p=new Path2D(),heart=o.k>=7,points=[];
 for(const r of shapes[o.k]){
  let ring=r.map(([x,y])=>{
   const [sx,sy]=scaledXY(o,x/35,y/35);
   const pt=heart?[o.a[0]+sx,o.a[1]-sy,.27]:o.coord(.5+(o.inv?1:-1)*sy/pieceLength(o),sx);
   return project(pt)
  });if(!points.length)points.push(...ring);poly(p,ring)
 }
 return {p,points}
}
function bounds(pts){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(let [x,y] of pts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 return [x0,y0,x1,y1]
}
function addStops(g,c,st){for(let [a,b,w] of st)g.addColorStop(a,tint(c,b,w));return g}
function enamel(ctx,p,color,a,b,depth,unit,opacity,quality=1,selected=false){
 const len=dist(a,b)||1,ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len;
 ctx.save();ctx.lineJoin='round';ctx.globalAlpha=opacity;
 ctx.shadowColor='rgba(57,42,85,.19)';ctx.shadowBlur=unit*(.15+depth*.095);ctx.shadowOffsetY=unit*(.09+depth*.10);ctx.shadowOffsetX=unit*(.04+depth*.048);
 ctx.fillStyle=tint(color,.76);ctx.save();ctx.translate(0,.075);ctx.fill(p,'evenodd');ctx.restore();
 ctx.shadowColor='transparent';
 const grad=addStops(ctx.createLinearGradient(...a,...b),color,[[0,.85,0],[.12,.96,0],[.27,1,4],[.44,1,13],[.63,1,5],[.86,.97,0],[1,.84,0]]);
 ctx.fillStyle=grad;
 ctx.strokeStyle=tint(color,.79);ctx.lineWidth=.025;
 ctx.stroke(p);ctx.fill(p,'evenodd');
 if(quality){
  ctx.clip(p,'evenodd');
  const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
  let g=ctx.createLinearGradient(cx-uy*1.75,cy+ux*1.75,cx+uy*1.75,cy-ux*1.75);
  g.addColorStop(0,'rgba(81,63,117,.055)');g.addColorStop(.42,'rgba(255,239,192,.015)');g.addColorStop(.74,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(73,51,115,.055)');
  ctx.fillStyle=g;ctx.fill(p,'evenodd');
  ctx.save();ctx.translate(-.018,-.032);ctx.strokeStyle='rgba(71,46,93,.10)';ctx.lineWidth=.05;ctx.stroke(p);ctx.restore();
  ctx.translate(.016,.021);ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=.025;ctx.stroke(p)
 }
 ctx.restore();
 if(selected){ctx.save();ctx.lineWidth=Math.max(.045,1.7/unit);ctx.strokeStyle='#8562b3';ctx.stroke(p);ctx.restore()}
}
// Blend each finished piece only once so transparent colours do not turn opaque at the bevels.
function drawLayer(ctx,item,a,b,unit,alpha,opt){
 const {p,o,points}=item,selected=opt.highlight?.includes(o.id);
 const paint=c=>enamel(c,p,o.color,a,b,o.z,unit,1,opt.fine!==false,selected);
 if(alpha>=1){paint(ctx);return}
 const [x0,y0,x1,y1]=bounds(points),m=ctx.getTransform(),pad=unit*(1+o.z*.6)+4;
 const x=Math.max(0,Math.floor(m.e+unit*x0-pad)),y=Math.max(0,Math.floor(m.f+unit*y0-pad));
 const w=Math.min(ctx.canvas.width,Math.ceil(m.e+unit*x1+pad))-x,h=Math.min(ctx.canvas.height,Math.ceil(m.f+unit*y1+pad))-y;
 if(w<=0||h<=0)return;
 const cover=drawLayer.cv||=document.createElement('canvas');
 cover.width=w;cover.height=h;
 const c=cover.getContext('2d');c.setTransform(unit,0,0,unit,m.e-x,m.f-y);paint(c);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=alpha;ctx.drawImage(cover,x,y);ctx.restore()
}
function render(cv,doc,opt={}){
 const ctx=cv.getContext('2d'),w=cv.width,h=cv.height,dim=Math.min(w,h);
 const proj=projection(opt.tilt),geo=geometry(doc.parts),parts=paintStack(geo);
 const info=parts.map(o=>({o,...piecePath(o,proj)}));
 const pts=info.flatMap(k=>k.points);
 if(opt.base||!pts.length){let bounds=boardBounds(doc);for(let x of [bounds.l-.57,bounds.r+.57])for(let y of [bounds.b-.57,bounds.t+.57])pts.push(proj([x,y]))}
 const [l,t,r,b]=bounds(pts), zoom=opt.zoom||1;
 const unit=opt.frame?.unit??Math.min(w/Math.max(.1,r-l),h/Math.max(.1,b-t))*(opt.fit||.92)*zoom;
 const dx=opt.frame?.dx??w*.5-unit*(l+r)*.5+(opt.pan?.[0]||0),dy=opt.frame?.dy??h*.5-unit*(t+b)*.5+(opt.pan?.[1]||0);
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
 if(opt.bg){ctx.fillStyle=opt.bg;ctx.fillRect(0,0,w,h)}
 ctx.translate(dx,dy);ctx.scale(unit,unit);
 if(opt.base){
  let path=boardpath(doc);
  ctx.save();
  if(opt.tilt){ctx.scale(1,.7);ctx.rotate(.30)}
  ctx.shadowColor='#56397423';ctx.shadowBlur=unit*.09;ctx.shadowOffsetY=unit*.12;
  ctx.fillStyle=doc.board;ctx.fill(path,'evenodd');ctx.shadowColor='transparent';
  embellish(ctx,doc,path);ctx.lineWidth=.018;ctx.strokeStyle=tint(doc.board,.82);ctx.stroke(path);ctx.restore()
 }
 for(const item of info){const {o}=item;
  if(opt.onlyUnit!=null&&unitOf(o)!==opt.onlyUnit)continue;
  let heart=o.k>=7;
  const a=heart?proj(add(o.a,[-1.3,2.55])):proj(o.coord(0)),b=heart?proj(add(o.a,[1.3,-2.55])):proj(o.coord(1));
  drawLayer(ctx,item,a,b,unit,o.id===opt.fade?.id||opt.fadeSet?.has(o.id) ? .23 : (o.alpha??doc.alpha??1),opt)
 }
 ctx.setTransform(1,0,0,1,0,0);
 return {geo,info,unit,dx,dy,project:proj,hit(x,y){
  const a=(x-dx)/unit,b=(y-dy)/unit;
  return [...info].reverse().find(z=>ctx.isPointInPath(z.p,a,b,'evenodd'))?.o
 }}
}
