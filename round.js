'use strict';
// A style shapes new templates and rolls. It is never a constraint on mounting.
const roundLevels=['自由','疏朗','均衡','饱满'],roundKey='xiangsheng-round-v1';
let roundLevel=2,roundGuides=false;
try{
 const opt=JSON.parse(localStorage.getItem(roundKey));
 if(Number.isInteger(opt?.level)&&roundLevels[opt.level])roundLevel=opt.level;
 roundGuides=opt?.guides===true
}catch{}
function saveRound(){
 try{localStorage.setItem(roundKey,JSON.stringify({level:roundLevel,guides:roundGuides}))}catch{}
}
function roundPalette(d,role){return d.styleInks?.[role-1]||palettes[d.pal]?.[role]||d.parts.find(o=>o.role===role)?.color||palettes[0][role]}
function roundOK(d){return validArt(d.parts)&&plateAnchors(d.parts).every(p=>fitsPanel(d,p))}
function roundMedian(list){
 const a=list.slice().sort((x,y)=>x-y);return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:0
}
// Add a whole whorl or nothing. Slots, occupied holes and the maximum arched
// span are checked on the actual integer grid. Units remain editable in groups.
function whorl(d,k,a,b,n,role,inv=false,scale=1,order=-1,phase=0){
 const id=Math.max(0,...d.parts.map(o=>o.id))+1,group=Math.max(0,...d.parts.map(o=>o.group))+1;
 const ring=Array.from({length:n},(_,j)=>({
  id:id+j,k,group,role,unitRole:2,inv,scale,order,color:roundPalette(d,role),
  a:repeated(a,j+phase,n,[0,0]),b:repeated(b,j+phase,n,[0,0])
 }));
 const parts=d.parts.slice(0,-1).concat(ring,d.parts.at(-1));
 if(!validArt(parts))return false;
 d.parts=parts;return true
}
function temper(d,strength){
 // Never scale a mounting hole; only change the flexible spans using scaledXY.
 const was=d.parts.map(o=>scaleOf(o)),geo=geometry(d.parts);
 for(let i=0;i<d.parts.length;i++){
  const o=d.parts[i],g=geo.get(o.id),s=was[i];
  if(o.k>=7)o.scale=clamp(s+(strength-2)*.04,.92,1.12);
  else o.scale=clamp(Math.max(Math.ceil(g.span/L[o.k]*100)/100,s+(strength-2)*.07),.85,1.15);
  o.scale=Math.round(o.scale*100)/100
 }
 if(!validArt(d.parts))d.parts.forEach((o,i)=>o.scale=was[i])
}
// A semicircular arch has span / length = 2 / pi. Prefer gentler
// bends for suggested placements, without restricting freehand placement.
function limitCurl(d){
 const old=d.parts.map(o=>scaleOf(o));
 const g=geometry(d.parts);
 for(const o of d.parts)if(o.k>=0&&o.k<7){
  const bound=Math.floor(100*g.get(o.id).span/L[o.k]/.644)/100;
  if(scaleOf(o)>bound)o.scale=Math.max(.85,bound)
 }
 if(!validArt(d.parts))d.parts.forEach((o,i)=>o.scale=old[i])
}
function template(index,pal=0,strength=roundLevel){
 const d=originalTemplate(index,pal);
 if(!strength)return d;
 const petals=d.parts.slice(0,-1),h=d.parts.at(-1),roots=petals.filter(o=>!isPort(o.a)),upper=petals.filter(o=>isPort(o.a));
 const style=(o,k,scale=1,inv=false,role)=>{
  o.k=k;o.scale=scale;o.inv=inv;
  if(role){o.role=role;o.color=roundPalette(d,role)}
 };
 const end=(o,x,y)=>o.b=o.b.map(v=>Math.sign(v)*(Math.abs(v)===Math.max(...o.b.map(Math.abs))?y:x));
 const rotateEnd=(o,j,p)=>o.b=turn(p,(4-j%4)%4);
 const add=(...args)=>whorl(d,...args);
 const cross=(k,r=5,rev=false,s=1)=>add(k,[2,2],[r,r],4,2,rev,s);
 const inside=(k=4,role=5)=>add(k,[2,1],[5,2],8,role,false,.91,.5);
 const six=(k=4)=>add(k,[3,0],[7,0],6,2,false,1);
 const crown=()=>add(2,[2,0],[5,0],6,5,false,.85,.5);
 const full=strength===3;
 h.scale=1.06;
 // The six studies and the other families keep their distinct radial cadence.
 switch(index){
 case 0:
  roots.forEach(o=>style(o,0,1.09));h.scale=1.09;
  cross(4,5,false,1.03);
  if(full)add(5,[1,1],[4,4],4,5,true,.91,.5);
  break;
 case 1:
  roots.forEach(o=>style(o,6,1.08));
  add(5,[2,1],[6,-2],4,2,true,1.02);
  if(full)add(4,[2,2],[4,5],4,5,false,.9,.5);
  break;
 case 2:
  roots.forEach(o=>{if(o.k===3){end(o,0,8);style(o,5,1.04)}else if(o.k===2){end(o,0,7);style(o,6,1.08,true)}else style(o,0,1)});
  if(full)inside();break;
 case 3:
  roots.forEach(o=>style(o,0,.96,false,1));six();
  if(full)crown();break;
 case 4:
  roots.forEach(o=>{if(o.k===3){end(o,0,8);style(o,0)}else style(o,6,1.06,false,1)});
  six(4);if(full)crown();break;
 case 5:
  roots.forEach(o=>style(o,5,1.08,false,1));
  add(4,[0,3],[0,7],6,2,false,1.02);
  if(full)add(2,[0,2],[0,5],6,5,false,.88,.5);
  break;
 case 6:
  roots.filter(o=>o.k===3).forEach(o=>{end(o,6,6);style(o,3,.9)});
  if(full)inside(2);break;
 case 7:
  roots.forEach(o=>style(o,5,1.08,o.b[0]*o.b[1]!==0));
  if(full)inside(6);break;
 case 8:
  roots.forEach(o=>{
   if(o.k===3){end(o,0,8);style(o,3,1.04)}
   else{end(o,6,6);style(o,0,1.04)}
  });h.scale=1.08;
  if(full)add(5,[2,1],[6,3],8,5,true,.88,.5);
  break;
 case 9:
  roots.forEach(o=>{if(o.k===1)style(o,0,1.02,true);else style(o,6,1.1)});
  if(full)inside(2);break;
 case 10:
  roots.forEach(o=>{if(o.k===0)end(o,0,8);else style(o,4,1.04)});
  if(full)add(2,[1,2],[3,5],8,5,true,.89,.5);break;
 case 11:
  roots.filter(o=>o.k===2).forEach(o=>{end(o,0,7);style(o,6,1.05)});
  if(full)inside(4);break;
 case 12:
  roots.forEach(o=>style(o,o.k===2?6:5,1.04,o.k===2));
  if(full)add(4,[2,1],[5,1],4,5,false,.9,.5);
  break;
 case 13:
  roots.forEach(o=>{const long=o.k===3;end(o,long?4:3,long?7:8);style(o,0,long?1.04:1.06)});
  h.scale=1;break;
 case 14:
  roots.forEach(o=>{style(o,1,1.09);end(o,3,7)});
  if(strength>1)add(4,[0,3],[0,7],4,5,false,1);
  if(full)cross(2);break;
 case 15:
  roots.forEach(o=>{if(o.k===2)style(o,4,1.06)});
  cross(5,5,true,.95);break;
 case 16:
  roots.forEach(o=>{if(o.k===3)style(o,5,1.02,true);else style(o,2,1.08)});
  add(4,[0,2],[0,6],4,5,false,.98);break;
 case 17:
  roots.forEach(o=>{if(o.k===3){end(o,5,8);style(o,1,.98)}else{end(o,0,8);style(o,0,1.04)}});
  if(full)cross(6);break;
 case 18:
  upper.forEach((o,j)=>{rotateEnd(o,j,[2,8]);style(o,1)});
  cross(5,6);break;
 case 19:
  upper.forEach((o,j)=>rotateEnd(o,j,[1,8]));
  roots.filter(o=>o.k===5).forEach(o=>style(o,5,1.09,true));
  break;
 case 20:
  upper.forEach((o,j)=>{rotateEnd(o,j,[6,6]);style(o,0,.97)});
  roots.filter(o=>o.k===6).forEach(o=>style(o,6,1.09));
  break;
 case 21:
  upper.forEach((o,j)=>{rotateEnd(o,j,[1,8]);style(o,3,.92,true)});
  roots.filter(o=>o.k===0).forEach(o=>style(o,0,1.07));
  break;
 case 22:
  upper.forEach((o,j)=>{if(j<4){rotateEnd(o,j,[1,9]);style(o,1,1.04)}
   else{rotateEnd(o,j,[6,7]);style(o,5,1,true,2)}});
  roots.filter(o=>o.k===6).forEach(o=>style(o,6,1.03,false,5));break;
 case 23:
  roots.forEach(o=>{if(o.k===3)style(o,3,.99);else end(o,4,8)});
  cross(0,6,true);break;
 case 24:
  upper.forEach((o,j)=>rotateEnd(o,j,[0,9]));
  cross(0,6);break;
 case 25:
  add(0,[2,1],[7,-2],4,2,false,.99);
  if(full)add(4,[2,2],[4,5],4,5,false,.92,.5);
  break;
 case 26:
  upper.forEach(o=>style(o,0,1.04,false,3));six(4);
  break;
 case 27:
  upper.forEach(o=>{if(o.k===3){end(o,0,8);style(o,3,.93)}else style(o,5,1.04,true)});
  six(4);break;
 case 28:
  roots.filter(o=>o.k===1).forEach(o=>style(o,5,1.06,true));
  if(full)add(4,[1,2],[4,5],4,5,false,1.03,.5);
  break;
 case 29:
  upper.forEach((o,j)=>{if(j<4){rotateEnd(o,j,[-1,8]);style(o,5,1.08,true,1)}
   else{rotateEnd(o,j,[5,7]);style(o,0,.95,true,2)}});
  roots.forEach(o=>style(o,o.k,1,false,3));h.scale=1.09;break;
 case 30:
  upper.forEach((o,j)=>rotateEnd(o,j,[1,9]));
  roots.filter(o=>o.k===0).forEach(o=>style(o,0,1.05,true));break;
 case 31:
  upper.forEach((o,j)=>{rotateEnd(o,j,[7,7]);style(o,5,.96)});
  if(full)inside(2);break;
 case 32:
  upper.forEach((o,j)=>{if(j%2){rotateEnd(o,j>>1,[-2,8]);style(o,0,1.03)}
   else style(o,1,1.05)});
  if(full)cross(4);break;
 case 33:
  upper.forEach((o,j)=>{if(j%2){rotateEnd(o,j>>1,[-2,8]);style(o,4,1.02,true)}
   else rotateEnd(o,j>>1,[5,7])});
  if(full)cross(5,5,true);break;
 case 34:
  upper.forEach((o,j)=>{rotateEnd(o,j>>1,j%2?[-1,9]:[-2,8]);style(o,o.k,1.08,true,j%2?1:3)});
  roots.filter(o=>o.k===3).forEach(o=>{end(o,6,6);style(o,0,1.01,true,2)});h.scale=1.09;break;
 case 35:
  upper.forEach((o,j)=>{rotateEnd(o,j>>1,j%2?[1,9]:[0,8]);if(j%2)style(o,3,.94)});
  roots.filter(o=>o.k===5).forEach(o=>style(o,0,1.02));break;
 }
 // Keep the default airy. Stock scale where possible also lets users reuse printed sets.
 if(strength===1){
  // Leave the original directions legible in the airy version.
  if([3,4,5,15,16,23,26,27].includes(index))d.parts=d.parts.filter(o=>o.unitRole!==2);
  for(const o of d.parts)if(o.k<7)o.scale=.92
 }
 if(strength===2){
  const saved=d.parts;d.parts=copy(saved);d.parts.forEach(o=>delete o.scale);
  if(!validArt(d.parts))d.parts=saved
 }else temper(d,strength);
 limitCurl(d);
 if(!validArt(d.parts))return originalTemplate(index,pal);
 d.roundness=strength;return d
}


// Group by the owning heart, following stacked connections back to their root.
function roundGroups(d,geo,focus=null){
 const hearts=d.parts.filter(o=>o.k>=7),groups=new Map(),owners=new Map();
 const piv=typeof sym!=='undefined'&&sym>1?pivot:null;
 function get(h,o){
  const id=h?'h'+h.id:'u'+(o.unitId||0);
  if(!groups.has(id))groups.set(id,{heart:h,unitId:o.unitId,center:h?.a||d.coords?.[o.unitId-1]||piv||[0,0],items:[]});
  return groups.get(id)
 }
 for(const o of d.parts){
  let q;
  if(o.k>=7)q=get(o,o);
  else if(isPort(o.a))q=owners.get(o.a[0]);
  if(!q){
   const g=geo.get(o.id),pt=[(g.start[0]+g.end[0])/2,(g.start[1]+g.end[1])/2];
   let h;
   for(const v of hearts)if((!o.unitId||o.unitId===v.unitId)&&(!h||dist(v.a,pt)<dist(h.a,pt)))h=v;
   q=get(h,o)
  }
  owners.set(o.id,q);q.items.push(o)
 }
 return focus!=null&&owners.has(focus)?[owners.get(focus)]:[...groups.values()]
}
const rTau=2*Math.PI;
function roundProfile(q,geo){
 const [cx,cy]=q.center,ring=new Array(48).fill(0);let core=0,radius=0;
 // Sample the projected shoulders, not just the straight line between holes.
 for(const item of q.items){
  const o=geo.get(item.id),path=shapes[o.k][0];
  for(let j=0;j<path.length;j+=Math.max(1,Math.floor(path.length/90))){
   const [u,v]=scaledXY(o,path[j][0]/35,path[j][1]/35);
   if(o.k>=7){core=Math.max(core,Math.hypot(u,v));continue}
   const [x,y]=o.coord(.5+(o.inv?1:-1)*v/pieceLength(o),u),a=x-cx,b=y-cy;
   const r=Math.hypot(a,b),slot=(48+Math.round(Math.atan2(b,a)*48/rTau))%48;
   ring[slot]=Math.max(ring[slot],r);radius=Math.max(radius,r)
  }
 }
 core=core||Math.min(2,radius*.33)||2.3;
 radius=Math.max(radius,core*1.6);
 const coverage=ring.map((r,i)=>Math.max(core,r,.88*Math.min(ring[(i+47)%48],ring[(i+1)%48]))/radius);
 const mean=coverage.reduce((a,b)=>a+b,0)/48;
 return {radius,core,mean,low:Math.min(...coverage),gap:coverage.filter(x=>x<.61).length/48}
}
function guideRings(canvas,view,d,focus,force=false){
 if(!force&&!roundGuides)return;
 const groups=roundGroups(d,view.geo,focus);
 if(!groups.length)groups.push({center:sym>1?pivot:[0,0],items:[]});
 const ctx=canvas.getContext('2d'),px=canvas.width/(canvas.clientWidth||canvas.width);
 ctx.save();ctx.resetTransform();
 for(const q of groups){
  let {core,radius}=roundProfile(q,view.geo);
  if(!q.items.some(o=>o.k<7))radius=Math.max(core+1,Math.min(8,Math.min(d.size,nRows(d))*.43));
  const center=(!force&&mode==='grid'&&sym>1)?pivot:q.center;
  const project=view.guidePixel||((x,y)=>[view.dx+x*view.unit,view.dy-y*view.unit]);
  const inks=['#bd577f','#6479af','#7650a2'];
  [core,core+.47*(radius-core),radius].forEach((r,i)=>{
   ctx.beginPath();
   for(let s=0;s<=120;s++){
    const t=s*rTau/120,p=project(center[0]+r*Math.cos(t),center[1]+r*Math.sin(t));
    if(!s)ctx.moveTo(...p);else ctx.lineTo(...p)
   }
   ctx.setLineDash(i===2?[]:[4*px,4*px]);ctx.strokeStyle='#ffffffbd';ctx.lineWidth=2.9*px;ctx.stroke();
   ctx.strokeStyle=inks[i];ctx.lineWidth=1.15*px;ctx.stroke()
  })
 }
 ctx.restore()
}
// Use real holes on the current board and never replace an attached slot with a plate hole.
function roundTrial(d,level,focus,fill){
 const out=copy(d),geo=geometry(out.parts),groups=roundGroups(out,geo,focus),occ=taken(out.parts);
 const children=new Map(),changed=[],extras=[];
 for(const o of out.parts)for(const [id] of supports(o)){
  if(!children.has(id))children.set(id,[]);children.get(id).push(o)
 }
 let next=Math.max(0,...out.parts.map(o=>o.id))+1,gid=Math.max(0,...out.parts.map(o=>o.group))+1;
 const rays=(q,map)=>q.items.filter(o=>o.k<7).map(o=>{
  const g=map.get(o.id),rev=dist(g.start,q.center)>dist(g.end,q.center),to=rev?g.start:g.end;
  const [x,y]=q.center;
  return {o,rev,r:dist(to,q.center),t:Math.atan2(to[1]-y,to[0]-x)}
 });
 for(const q of groups){
  const active=rays(q,geo);if(!active.length)continue;
  const [x,y]=q.center;
  const max=Math.max(...active.map(p=>p.r)),outer=active.filter(p=>p.r>=max*.57||!children.has(p.o.id));
  const median=roundMedian(outer.map(p=>p.r));
  const rim=outer.filter(p=>p.r>=median*.70&&!children.has(p.o.id)).sort((a,b)=>a.t-b.t);
  // Moving terminal tips keeps the supports, z heights and dependent lengths intact.
  for(const p of outer){
   const {o,rev,r,t}=p;
   if(children.has(o.id)||isPort(o[rev?'a':'b']))continue;
   const key=rev?'a':'b',old=o[key],other=rev?geo.get(o.id).end:geo.get(o.id).start;
   const idx=rim.indexOf(p),n=rim.length;
   const l=idx===0?rim[n-1].t-rTau:rim[idx-1]?.t,h=idx===n-1?rim[0].t+rTau:rim[idx+1]?.t;
   const swing=idx<0||n<3?0:clamp((l+h)/2-t,-.32,.32)*[0,.28,.47,.65][level];
   const target=r+(median-r)*[0,.4,.72,.94][level];
   const aim=[x+target*Math.cos(t+swing),y+target*Math.sin(t+swing)];
   let best=old,score=dist(aim,old)**2;
   for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
    const b=add(old,[u,v]),cost=dist(aim,b)**2+.085*(u*u+v*v);
    if(cost>=score-1e-6||occ.has(b.join())||!fitsPanel(out,b))continue;
    const span=Math.hypot(dist(b,other),(other[2]??.12)-.12);
    if(dist(b,other)<.25||span>pieceLength(o)||span<.64*pieceLength(o))continue;
    best=b;score=cost
   }
   if(best!==old){
    occ.delete(old.join());occ.add(best.join());o[key]=best;changed.push(o.id);
    geometry([o],geo)
   }
  }
  if(!fill||rim.length<2||rim.length>14)continue;
  const top=rays(q,geo).filter(p=>rim.some(r=>r.o===p.o)).sort((a,b)=>a.t-b.t);
  const extraGroup=gid++,accent=q.items.find(o=>o.k<7&&unitOf(o)===2);
  for(let j=0;j<top.length;j++){
   const left=top[j].t,right=j+1===top.length?top[0].t+rTau:top[j+1].t;
   if(right-left<[0,1.65,1.35,.98][level]||right-left>Math.PI+.05)continue;
   const t=(left+right)/2;
   const at=r=>[Math.round(x+Math.cos(t)*r),Math.round(y+Math.sin(t)*r)];
   const end=median*[0,.7,.83,.92][level];
   let found;
   for(const delta of [0,-.5,.5,-1]){
    const b=at(end+delta);
    if(occ.has(b.join())||!fitsPanel(out,b))continue;
    for(const s of [2.6,2.1,3.1,3.6]){
     const a=at(s),len=dist(a,b);
     if(occ.has(a.join())||!fitsPanel(out,a))continue;
     const k=[4,2,6,5].find(k=>len>=L[k]*.65&&len<=L[k]);
     if(k===undefined)continue;
     found={k,a,b,role:accent?.role||2,inv:false,group:extraGroup,unitId:q.unitId,unitRole:2,
       id:next++,color:accent?.color||roundPalette(out,2),alpha:accent?.alpha??q.items.find(o=>o.k<7)?.alpha,order:-1};
     break
    }
    if(found)break
   }
   if(found){occ.add(found.a.join());occ.add(found.b.join());extras.push(found)}
  }
 }
 out.parts.push(...extras);
 const ok=roundOK(out);
 if(changed.length||extras.length){out.form=null;out.roundness=level}
 return {out:ok?out:d,changed,extras,ok}
}


// Rank a few independent, valid candidates against a target band of coverage.
// Scoring a target instead of maximizing coverage preserves the white space.
function bestBloom(make,level,tries=5){
 if(!level)return make();
 let best=null,merit=Infinity;
 for(let k=0;k<tries;k++){
  const d=make();if(!d||!validArt(d.parts))continue;
  const geo=geometry(d.parts),q=roundGroups(d,geo)[0];if(!q)continue;
  const s=roundProfile(q,geo);
  let tight=0;
  for(const o of geo.values())if(o.k<7)tight=Math.max(tight,.64-o.span/pieceLength(o));
  const score=Math.abs(s.mean-[0,.71,.81,.90][level])+.28*Math.abs(s.gap-[0,.22,.11,.03][level])+tight*1.8+
   Math.max(0,d.parts.length-1-[0,12,17,22][level])*.022+Math.random()*.045;
  if(score<merit){best=d;merit=score}
  if(merit<.036)break
 }
 if(best)best.roundness=level;
 return best
}
function assembleBloom(kind,depth,w,h,pal,strength=roundLevel,local=false){
 return bestBloom(()=>{
  const d=rollArms(kind,depth,w,h,pal,strength,local);
  if(!d)return null;
  if(!strength)return d;
  if(strength!==2)temper(d,strength);
  limitCurl(d);
  const heart=d.parts.at(-1);
  if(!heart.a[0]&&!heart.a[1]&&strength>=2&&d.parts.length<=13){
   const wide=d.parts.filter(o=>o.k<7&&!isPort(o.a)).length===4;
   if(wide&&kind===1&&Math.min(w,h)>=11){
    const size=Math.min(Math.floor((Math.min(w,h)-1)/2),Math.max(4,Math.min(6,Math.round(Math.max(...plateAnchors(d.parts).map(p=>Math.hypot(...p)))*.64))));
    const save=d.parts;
    whorl(d,size===6?5:size===5?2:4,[size===4?1:2,size===4?1:2],[size,size],4,2,false,1);
    if(!roundOK(d))d.parts=save
   }
  }
  if([...geometry(d.parts).values()].some(o=>o.k<7&&o.span<pieceLength(o)*.637))return null;
  return roundOK(d)?d:null
 },strength,local?3:6)
}
function newBloom(w,h,pal,avoid=-1,strength=roundLevel){
 return bestBloom(()=>variantBloom(w,h,pal,avoid,strength),strength,3)
}
function roundButtons(level,field='roundpick'){
 return '<div class="roundChoices" role="group" aria-label="团花圆满度">'+roundLevels.map((t,i)=>'<button data-'+field+'="'+i+'" aria-pressed="'+(level===i)+'">'+t+'</button>').join('')+'</div>'
}
function setRoundLevel(value){
 roundLevel=value;saveRound();syncRound();
 thumbs($('#presets'),[22,6,34,7,29,19]);syncBloomControls()
}
function syncRound(){
 for(const b of all('[data-roundpick]'))b.setAttribute('aria-pressed',String(+b.dataset.roundpick===roundLevel));
 el('guide').setAttribute('aria-pressed',String(roundGuides));
 el('roundTidy').disabled=!!moving||!doc.parts.some(o=>o.k<7)||!!sizing;
 el('audit').disabled=!doc.parts.length;el('join').classList.toggle('on',!!doc.join?.kind);
}
function freshShape(d,level){
 if(d.form==null||d.fabric||d.random||d.parts.some(o=>o.k<0||o.k>=12))return;
 const prev=template(d.form,0,d.roundness||0),next=template(d.form,Math.max(0,d.pal),level);
 const heart=d.parts.find(o=>o.k>=7);
 if(!heart)return;
 const shift=heart.a;
 slide(prev.parts,...shift);slide(next.parts,...shift);
 const signature=parts=>JSON.stringify(parts.map(o=>[o.id,o.k,o.a,o.b,scaleOf(o),!!o.inv,o.order,o.group,o.lift]));
 if(signature(prev.parts)!==signature(d.parts))return;
 for(const o of next.parts){
  const old=d.parts.find(q=>q.id===o.id&&q.k===o.k&&q.role===o.role)||d.parts.find(q=>q.role===o.role);
  o.color=old?.color||roundPalette(d,o.role);o.alpha=old?.alpha
 }
 const change={...d,parts:next.parts,roundness:level};
 return roundOK(change)?change:null
}
function chooseRound(value){
 if(value===roundLevel)return;
 const prev=roundLevel;setRoundLevel(value);
 if(!moving&&!anchor&&!pickingCenter&&mode==='view'&&!sizing){
  const change=freshShape(doc,value);
  if(change){
   remember();doc=change;pick(find(selected)||doc.parts[0]);update();
   msg((value?roundLevels[value]+' · '+(doc.parts.length-1)+' 片花瓣':'已还原自由模板')+'，可撤销');return
  }
 }
 if(!value)msg('自由搭花 · 保留当前作品，不自动规整');
 else if(doc.parts.some(o=>o.k<7)&&!moving&&!anchor&&mode==='view')roundMenu(prev);
 else msg(roundLevels[value]+' · 新模板和随机生成已切换，当前孔位不变')
}
function roundMenu(previous){
 const many=doc.parts.filter(o=>o.k>=7).length>1;
 let level=roundLevel||2,one=many&&!!current(),fill=level===3,trial,original=false;
 dialog('团花规整','<div class="arrange bloom roundEdit"><div class="sample"><canvas id="roundPreview" width="900" height="900" aria-label="规整预览"></canvas>'+
 '<div class="seg compare"><button id="roundBefore">原样</button><button id="roundAfter">规整后</button></div></div>'+
 '<div class="bloomOpts"><h3>圆满度</h3>'+roundButtons(level,'roundtrial')+
 '<p class="roundDesc">微调偏长、偏斜的瓣尖，保留花心、配色与叠插关系。</p>'+
 (many?'<div class="molds scope roundScope"><button id="roundOne">这一朵</button><button id="roundAll">全部花</button></div>':'')+
 '<label><input type="checkbox" id="roundFill">补入建议辅瓣</label><p id="roundStatus" role="status"></p>'+
 '<div class="actions"><button class="text" data-act="close">取消</button><button class="outlined" id="roundOnly">只设为偏好</button><button class="primary" id="roundApply">应用规整</button></div></div></div>',true);
 function show(){
  const d=original?doc:trial.out,c=$('#roundPreview');
  const v=render(c,d,{fit:.86,base:many,fine:d.parts.length<70});
  guideRings(c,v,d,one?selected:null,true);
  $('#roundBefore').classList.toggle('on',original);$('#roundAfter').classList.toggle('on',!original)
 }
 function change(){
  original=false;
  all('[data-roundtrial]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.roundtrial===level)));
  if(many){$('#roundOne').classList.toggle('on',one);$('#roundAll').classList.toggle('on',!one)}
  $('#roundFill').checked=fill;$('#roundFill').disabled=!level;
  trial=level?roundTrial(doc,level,one?selected:null,fill):{ok:true,out:doc,changed:[],extras:[]};
  const add=trial.extras.length,move=trial.changed.length;
  $('#roundApply').disabled=!trial.ok||!(move||add);
  const labels=[...new Set(trial.extras.map(o=>names[o.k]))].join('、');
  $('#roundStatus').textContent=!level?'自由模式保留全部原孔位。':!trial.ok?'孔位冲突，保留原样。':
   (move||add?'移动 '+move+' 片'+(add?'，补入 '+add+' 片'+labels:'')+'。孔位和跨度已核对。':'无需移动现有孔位。')+
   (!fill&&roundTrial(doc,level,one?selected:null,true).extras.length?' 可勾选补瓣查看建议。':'');
  show()
 }
 $('#roundBefore').onclick=()=>{original=true;show()};$('#roundAfter').onclick=()=>{original=false;show()};
 all('[data-roundtrial]').forEach(b=>b.onclick=()=>{level=+b.dataset.roundtrial;fill=level===3;change()});
 $('#roundFill').onchange=e=>{fill=e.target.checked;change()};
 if(many){
  $('#roundOne').disabled=!current();$('#roundOne').onclick=()=>{one=true;change()};
  $('#roundAll').onclick=()=>{one=false;change()}
 }
 function commit(){previous=undefined;setRoundLevel(level);modal.close()}
 if(previous!=null)modal.addEventListener('close',()=>{if(previous!=null)setRoundLevel(previous)},{once:true});
 $('#roundOnly').onclick=()=>{commit();msg('仅用于新模板和随机花形，当前作品保留原样')};
 $('#roundApply').onclick=()=>{
  if(!trial.ok||!roundOK(trial.out))return;
  remember();doc=trial.out;cancel();pick(find(selected)||doc.parts[0]);commit();update();msg('已规整，可撤销')
 };
 change()
}


// Assembly checks use the plate mask and the drawn apertures on both sides of a flip.
function openSlot(o,j){
 const f=portFractions(o)[j],x=portOffset(o,j),y=(f-.5)*pieceLength(o)*(o.inv?1:-1);
 let inside=false,outer=false;
 for(let n=0;n<shapes[o.k].length;n++){
  const r=shapes[o.k][n];let [u,v]=scaledXY(o,...r.at(-1).map(a=>a/35));
  for(const pt of r){
   const [a,b]=scaledXY(o,pt[0]/35,pt[1]/35);
   if((b>y)!==(v>y)&&x<a+(y-b)*(u-a)/(v-b))inside=!inside;
   u=a;v=b
  }
  if(!n)outer=inside
 }
 return outer&&!inside
}
function mountAudit(d){
 const good=validArt(d.parts),pins=plateAnchors(d.parts);
 if(!good)return {ok:false,why:'落点重复、插孔引用失效或跨度超过片长。请检查移位和叠插。'};
 if(pins.some(p=>!p.every(Number.isInteger)||!fitsPanel(d,p)))return {ok:false,why:'有扣头落在封孔处或底板外，请调整孔位。'};
 const g=geometry(d.parts),marks=[],cache=new Map();let ports=0,tight=0;
 for(const o of g.values()){
  if(o.k>=7){for(const v of axis)marks.push({p:add(o.a,v),id:o.id});continue}
  if(o.span/pieceLength(o)<2/Math.PI)tight++;
  for(const p of [o.a,o.b]){
   if(!isPort(p)){marks.push({p,id:o.id});continue}
   const parent=g.get(p[0]),j=p[1],key=[parent.k,scaleOf(parent),parent.inv,j].join();
   if(!cache.has(key))cache.set(key,openSlot(parent,j));
   if(!cache.get(key))return {ok:false,why:'叠插落点与花瓣实际开孔不符，请改用其他孔。'};
   ports++;marks.push({p:parent.holes[j],parent:parent.id,id:o.id})
  }
 }
 return {ok:true,pins:pins.length,ports,marks,tight}
}
function checkRoundHoles(){
 const a=mountAudit(doc);
 if(!a.ok){msg(a.why);return}
 dialog('核对落孔','<div class="arrange bloom roundCheck"><div class="sample"><canvas id="checkMap" width="1000" height="1000" aria-label="落孔位置与遮挡"></canvas></div>'+
 '<div class="bloomOpts"><h3>落孔与跨度已核对</h3><p>已排查重复占孔、封孔、板外落点和叠插孔。跨度按立体距离计算。</p>'+
 '<p class="checkLegend"><i></i>底板 '+a.pins+' 孔　<i></i>花瓣 '+a.ports+' 孔</p><p id="covered"></p><label><input type="checkbox" id="checkCover">只标出有遮挡的位置</label>'+
 '<p class="roundDesc">'+(a.tight?a.tight+' 片拱起较高，可适当拉开两端。':'')+'孔位可达不代表实物一定扣牢。请先用同种 TPU 试扣，注意厚底和自绘孔。</p>'+
 '<div class="actions"><button id="checkRecipe" class="outlined">孔位清单</button><button class="primary" data-act="close">完成</button></div></div></div>',true);
 const c=$('#checkMap'),ctx=c.getContext('2d'),v=render(c,doc,{base:true,fit:.94,fine:false});
 const outlines=v.info.map(({p,points,o})=>({p,id:o.id,box:bounds(points)}));
 const places=new Map(outlines.map((s,i)=>[s.id,i]));
 let blocked=0;
 for(const m of a.marks){
  const [x,y]=m.p;
  m.hidden=outlines.some(({id,p,box:[l,t,r,b]},i)=>id!==m.id&&id!==m.parent&&(!m.parent||i>places.get(m.parent))&&x>=l&&x<=r&&-y>=t&&-y<=b&&ctx.isPointInPath(p,x,-y,'evenodd'));
  if(m.hidden)blocked++
 }
 $('#covered').textContent=blocked?'橙圈标出 '+blocked+' 个正视时被其他插片遮住的落点。可先扣底层，再覆上层。':'正视时未发现其他插片盖住落点中心。';
 $('#checkCover').disabled=!blocked;
 const bg=ctx.getImageData(0,0,c.width,c.height);
 function plot(){
  ctx.putImageData(bg,0,0);
  for(const m of a.marks){
   if($('#checkCover').checked&&!m.hidden)continue;
   const [x,y]=m.p,r=clamp(v.unit*.27,4,12);ctx.beginPath();ctx.arc(v.dx+x*v.unit,v.dy-y*v.unit,r,0,rTau);
   ctx.fillStyle=m.parent?'#9556a0':'#3879b6';ctx.fill();ctx.lineWidth=m.hidden?4:2;
   ctx.strokeStyle=m.hidden?'#f59341':'white';ctx.stroke()
  }
 }
 $('#checkCover').onchange=plot;$('#checkRecipe').onclick=showRecipe;plot()
}

