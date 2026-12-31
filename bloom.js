'use strict';
const formations=['随机','放射','回旋','交错','合抱'];
const layerNames=['随机','单层','双层','三层'];
const bloomKey='xiangsheng-roll-v1';
let bloomPrefs={kind:0,levels:0,keep:false};
try{
 const p=JSON.parse(localStorage.getItem(bloomKey));
 if(p&&Number.isInteger(p.kind)&&formations[p.kind]&&Number.isInteger(p.levels)&&layerNames[p.levels])bloomPrefs={kind:p.kind,levels:p.levels,keep:!!p.keep}
}catch{}
function syncBloomControls(){
 const {kind,levels,keep}=bloomPrefs,b=el('rollOpts');
 const detail=[roundLevels[roundLevel],kind?formations[kind]:'随机成型',levels?layerNames[levels]:'随机层数',keep?'沿用配色':''].filter(Boolean).join(' · ');
 b.classList.toggle('fixed',!!(kind||levels||keep));b.title='成型方式和花瓣层数 · '+detail;
 el('roll').title='随机一朵 · '+detail
}
function petalDepth(d){
 return Math.max(0,...Array.from(geometry(d.parts).values(),p=>p.k<7?p.level+1:0))
}
// An arm consists of a plate start and one end for each successive blade.
// Higher blades attach to real slots on the previous blade in the same arm.
function armsFor(kind,radius,depth){
 const side=Math.random()<.5?1:-1;
 const n=radius>=10?choose([6,7,8]):Math.min(radius,6);
 const rays=[];
 const arm=(coords,count=4,other=false)=>{
  const nodes=coords.map(([x,y])=>[side*x,y]).slice(0,depth+1);
  rays.push({nodes,count,other})
 };
 const tight=radius<8;
 if(radius<=6){
  if(kind===1)arm([[1,1],[3,3],[4,4],[2,4]]);
  if(kind===2)arm([[0,2],[2,4],[4,3],[4,1]]);
  if(kind===3){
   arm([[1,1],[3,3],[4,4],[4,3]]);
   arm([[0,2],[2,4],[-2,4],[3,4]],4,true)
  }
  if(kind===4)for(const s of [1,-1])arm([[s,2],[s*3,4],[s*4,1],[s*4,2]],4,s===-1);
  return rays
 }
 if(kind===1){
  const count=tight?4:choose([4,6,8]);
  let start=Math.min(n,radius-depth+1);
  arm([[0,2],[0,start],[0,start+1],[0,start+2]],count)
 }else if(kind===2){
  const s=tight?1:3,tip=tight?Math.min(5,radius-depth+1):choose([5,6,7]);
  arm([[0,2],[s,tip],[s+(tight?1:2),tip+1],[s+(tight?2:4),tip+2]],tight?4:choose([4,6,8]))
 }else if(kind===3){
  const a=Math.min(n,radius-depth+1),b=tight?Math.min(4,radius-depth+1):choose([4,5]);
  arm([[0,2],[0,a],[0,a+1],[0,a+2]]);
  arm([[2,2],[b,b],[b+1,b+1],[b+2,b+2]],4,true)
 }else{
  const y=tight?Math.min(radius-depth+1,5):choose([6,7]);
  for(const s of [1,-1])arm([[s,2],[Math.min(3,y-1)*s,y],[2*s,y+1],[s,y+2]],4,s===-1)
 }
 return rays
}
function rollArms(kind,depth,w,h,pal,strength,local){
 const radius=Math.floor((Math.min(w,h)-1)/2);
 if(radius<4)return null;
 const d={size:w,rows:h,design:local?undefined:doc.design,parts:[],alpha:1,pal,form:null,shapeName:formations[kind]};
 const arms=armsFor(kind,radius,depth);
 let groupId=0;
 for(let level=0;level<depth;level++){
  for(const ray of arms){
   const {nodes,count,other}=ray,role=(other?[2,5,6]:[1,3,2])[level],root=level===0;
   const geo=root?null:geometry(d.parts),slot=!root&&radius>=7&&Math.random()<.14?1:0;
   const paths=Array.from({length:count},(_,j)=>{
    const a=root?repeated(nodes[0],j,count,[0,0]):[ray.ids[j],slot,1];
    const start=root?[...a,.12]:geo.get(a[0]).holes[slot],b=repeated(nodes[level+1],j,count,[0,0]);
    return {a,b,span:Math.hypot(dist(start,b),start[2]-.12)}
   });
   const reach=Math.max(...paths.map(pt=>pt.span));
   const ks=[0,1,2,3,4,5,6].filter(k=>L[k]+1e-6>=reach);
   if(!ks.length)return null;
   const near=ks.filter(k=>L[k]<reach+1.95&&k!==ray.k);
   if(strength||radius<=6){
    const shortest=Math.min(...paths.map(q=>q.span));
    const eligible=ks.filter(k=>L[k]*.64<=shortest);
    if(!eligible.length&&shortest>=L[4]*.85*.64&&reach<=L[4])near.splice(0,near.length,4);
    if(eligible.length){
     const width=[5,3.51,3.83,2.8,3.9,3.48,4.46];
     const want=[0,3,4,4.8][strength];
     const ranked=eligible.map(k=>({k,score:Math.abs(width[k]-want)+Math.random()*1.4+(k===ray.k?.45:0)})).sort((a,b)=>a.score-b.score);
     near.splice(0,near.length,ranked[0].k)
    }
   }
   const k=choose(near.length?near:ks),inv=Math.random()<.33;
   const minSpan=Math.min(...paths.map(q=>q.span));
   const scale=Math.min(1,Math.floor(minSpan/.64/L[k]*100)/100);
   if(scale<.85||scale*L[k]<reach-1e-6)return null;
   ray.k=k;groupId++;
   ray.ids=paths.map(({a,b})=>{
    const id=d.parts.length+1;
    d.parts.push({a,b,id,k,inv,role,group:groupId,color:palettes[pal][role],...(scale<1?{scale}:{})});return id
   })
  }
 }
 d.parts.push({a:[0,0],b:null,k:choose([7,8,9,10]),role:4,id:d.parts.length+1,group:groupId+1,inv:false,color:palettes[pal][4]});
 if(!validArt(d.parts)||!fitToBoard(d))return null;
 return d
}
function makeRoll(prefs){
 const {size:w,board}=doc,h=nRows(doc),pal=choose(palettes.map((_,i)=>i).filter(i=>i!==doc.pal));
 let d=null;
 if(!prefs.kind&&!prefs.levels){
  for(let j=0;j<12;j++){
   const t=newBloom(w,h,pal,doc.sourceForm??doc.form,prefs.fullness??roundLevel);
   Object.assign(t,{size:w,rows:h,design:doc.design});
   if(fitToBoard(t)){d=t;break}
  }
 }
 if(!d){
  const levels=prefs.levels?[prefs.levels]:shuffle([1,2,3]),kinds=prefs.kind?[prefs.kind]:shuffle([1,2,3,4]);
  outer:for(const level of levels)for(const kind of kinds)for(let j=0;j<14;j++){
   d=assembleBloom(kind,level,w,h,pal,prefs.fullness??roundLevel);if(d)break outer
  }
 }
 if(!d)return null;
 Object.assign(d,{size:w,rows:h,board,design:doc.design,random:true});
 if(!fitToBoard(d)||!validArt(d.parts))return null;
 if(prefs.keep){
  const source=doc;
  const colors=source.styleInks?.slice()||palettes[Math.max(0,source.pal)].slice(1);
  if(!source.parts.length&&!source.styleInks)colors[0]=paint;
  for(const o of source.parts)colors[o.role-1]=o.color;
  recolor(d,{values:colors},false)
 }
 return d
}
function rollTitle(d){
 const shape=d.shapeName||forms[d.sourceForm]?.id||'小团花';
 return shape+' · '+layerNames[petalDepth(d)]
}
function rollFlower(){
 const d=makeRoll(bloomPrefs);
 if(!d){bloomSettings();return}
 setArtwork(d)
}
function bloomSettings(){
 const prefs={...bloomPrefs,fullness:roundLevel};let sample=null;
 function buttons(list,key){
  return list.map((label,i)=>'<button data-'+key+'="'+i+'">'+label+'</button>').join('')
 }
 dialog('随机一朵','<div class="arrange bloom"><div class="sample"><canvas id="rollPreview" width="800" height="800" aria-label="随机花形预览"></canvas><p id="rollNote" role="status"></p></div>'+
 '<div class="bloomOpts"><h3>圆满度</h3>'+roundButtons(prefs.fullness,'fullness')+'<h3>成型方式</h3><div class="molds">'+buttons(formations,'mold')+'</div>'+
 '<h3>花瓣层数</h3><div class="molds depth">'+buttons(layerNames,'depth')+'</div><p class="explainDepth">从底板往上数叠插层数，花心单独计算。</p><button class="text" id="rollResize" hidden>调整底板大小</button>'+
 '<label><input type="checkbox" id="keepInks">沿用当前配色</label><button id="rollAgain" class="outlined">'+ico('Dices')+'再随机一朵</button>'+
 '<div class="actions"><button class="text" id="rollReset">恢复随机</button><button class="outlined" data-act="close">取消</button><button class="primary" id="rollUse">使用这朵</button></div></div></div>',true);
 function refresh(){
  for(const [field,key] of [['mold','kind'],['depth','levels'],['fullness','fullness']])for(const b of all('[data-'+field+']')){
   const on=+b.dataset[field]===prefs[key];b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
   b.onclick=()=>{prefs[key]=+b.dataset[field];refresh()}
  }
  $('#keepInks').checked=prefs.keep;
  sample=makeRoll(prefs);
  const canvas=$('#rollPreview');
  $('#rollUse').disabled=!sample;$('#rollResize').hidden=!!sample;
  $('#rollNote').textContent=sample?rollTitle(sample)+' · '+(sample.parts.length-1)+' 片花瓣':'底板放不下，请减少层数或调大底板';
  $('.bloom .sample').classList.toggle('unfit',!sample);
  if(sample)render(canvas,sample,{fit:.9});else canvas.getContext('2d').clearRect(0,0,800,800)
 }
 $('#rollResize').onclick=()=>boardSizes(false);
 $('#keepInks').onchange=e=>{prefs.keep=e.target.checked;refresh()};
 $('#rollAgain').onclick=refresh;
 $('#rollReset').onclick=()=>{Object.assign(prefs,{levels:0,kind:0,keep:false});refresh()};
 $('#rollUse').onclick=()=>{
  if(!sample)return;
  setRoundLevel(prefs.fullness);bloomPrefs={kind:prefs.kind,levels:prefs.levels,keep:prefs.keep};try{localStorage.setItem(bloomKey,JSON.stringify(prefs))}catch{}
  syncBloomControls();modal.close();setArtwork(sample)
 };
 refresh()
}
