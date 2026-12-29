'use strict';
// Outer pieces share the model's registered white underdress. x is the
// signed angle from the centre of each panel, y is vertical (wearRatio).
const wearStyles=[
 {name:'连衣裙',path:'M9 3h4q3 7 6 0h4q-2 7 2 9l-4 7 7 19H4l7-19-4-7q4-2 2-9Z',lines:'M11 19h10',spots:['肩头','胸前','腰侧','裙摆'],xy:[[430,305],[506,393],[550,506],[511,946]]},
 {name:'V 领马甲',path:'M6 7l6-3 4 13 4-13 6 3q-3 9 2 11l-2 16-6 3-4-4-4 4-6-3-2-16Q9 16 6 7Z',lines:'M16 17v16M8 27l5-1m6 0 5 1',spots:['左肩','左胸','右胸','腰间'],xy:[[427,296],[449,390],[563,390],[506,458]]},
 {name:'吊带裙',path:'M8 11q4-3 8 0 4-3 8 0l-3 8 7 19H4l7-19Z',lines:'M10 10V3h2v7m8 0V3h2v7M11 19h10',spots:['左胸','胸前','高腰','裙摆'],xy:[[451,385],[506,397],[548,478],[506,922]]},
 {name:'百褶裙',path:'M8 9h16l6 25q-14 4-28 0Z',lines:'M8 13h16m-13 0L8 35m6-22-1 23m5-23 1 23m2-23 3 22',spots:['腰侧','胯侧','裙中','裙摆'],xy:[[546,521],[439,644],[506,758],[506,967]]},
 {name:'斜肩裙',path:'M9 3h4q2 7 12 10l-4 6 6 11L5 39l6-20-4-7q4-2 2-9Z',lines:'M11 19q8 0 13-5M6 35l20-8',spots:['单肩','胸前','侧腰','斜摆'],xy:[[432,302],[495,410],[563,505],[432,907]]}
];
function stylePicker(){
 return '<div id="wearStyles" role="group" aria-label="服装款式">'+wearStyles.map((s,i)=>
  '<button data-garment="'+i+'"><svg aria-hidden="true" viewBox="0 0 32 42" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path fill="currentColor" fill-opacity=".12" d="'+s.path+'"/><path d="'+s.lines+'"/></svg>'+s.name+'</button>').join('')+'</div>'
}
function styleEdge(k,x,y,back){
 const a=Math.abs(x);
 switch(k){
  case 1:{
   const neck=back?y-285+Math.min(40,a*58):(y-378+Math.min(133,a*182))*.53;
   const hem=back?514:536-23*Math.abs(a-.32);
   return Math.min(neck,hem-y)
  }
  case 2:{
   const upper=back?342:326+15*Math.cos(4*a);
   const strap=9-Math.abs(a-.74)*90;
   return Math.min(Math.max(strap,y-upper),1056-y)
  }
  case 3:return Math.min(y-467,1022-y);
  case 4:{
   const side=Math.sin(x)*(back?-1:1);
   return Math.min((y-315-76*side)*.82,949-101*side-y)
  }
  default:return Math.min(y-245,1082-y)
 }
}
// Tailoring is lit in cloth coordinates so pleats, seams and fastenings
// turn with the garment. Keep the photographic folds beneath the fabric.
function dressFinish(color,b,k,x,y,back,edge,co){
 if(edge<0){
  if(edge>-7){
   const shade=1-.16*(1+edge/7)**2;
   for(let j=b;j<b+3;j++)color[j]*=shade
  }
  return 1
 }
 let light=clamp(color[b+1]/217,.57,1.12)*(.78+.23*co),fold=1;
 let r=158,g=152,blue=185;
 const a=Math.abs(x);
 if(k===1){
  r=121;g=125;blue=157;
  const dart=86*Math.abs(a-.61);
  light*=1-.1*Math.max(0,1-dart/2);
  if(!back&&y>365){
   if(x>-.12&&x<.11)light*=1.07;
   if(Math.abs(x-.11)<.03)light*=.78;
   const dy=(y-405+17)%34-17,dx=x*94;
   const d=dx*dx+dy*dy;
   if(d<27&&y>390&&y<518){
    r=254;g=233;blue=199;light*=d>15?.58:1-(dx+dy)*.062
   }
  }
 }else if(k===2){
  r=186;g=144;blue=157;
  const band=y-458;
  if(band>0&&band<15)light*=band<2||band>13?.74:.89;
  const t=clamp((y-462)/300,0,1);
  fold+=t*(.055*Math.cos(18*x)+.045*Math.cos(12*x));
  if(a<.011&&back)light*=.8
 }else if(k===3){
  r=118;g=139;blue=167;
  if(y<504)light*=y>501?.69:.92;
  else{
   const t=(x/Math.PI+.5)*20,phase=t-Math.floor(t);
   fold=phase<.16?.59+phase*2:.9+.26*Math.cos((phase-.16)*Math.PI);
   fold=1+(fold-1)*(.55+.45*clamp((y-503)/110,0,1))
  }
 }else{
  r=146;g=131;blue=167;
  const side=Math.sin(x)*(back?-1:1);
  const drape=y+side*42;
  if(!back)fold+=.105*Math.sin(drape*.145+2*side)*Math.exp(-(((drape-438)/68)**2));
  if(edge>10&&edge<12)light*=.79
 }
 light*=edge<1.6?.74:edge<3?1.1:1;
 color[b]=r*light*fold;color[b+1]=g*light*fold;color[b+2]=blue*light*fold;
 return fold
}

// Estimate once in unwrapped panel coordinates, independent of camera or zoom.
// For repeats keep the same pivot, spacing, rotation and front/back seam as
// formViewer. Count whole TPU blanks even where the outer edge is trimmed.
function wearPlanner(d,form){
 const printable=printableParts(d),centres=new Map(),geo=geometry(d.parts);
 for(const part of printable){
  const [l,t,r,b]=bounds(piecePath(geo.get(part.id),projection(false)).points);
  centres.set(part,[(l+r)/2,-(t+b)/2])
 }
 const radii=[];
 for(let y=245;y<=1082;y++){
  const [,,w,h]=form.at(y);radii[y]=(w+h)/2
 }
 function onPanel(k,u,v,back){
  const radius=radii[Math.round(v)];
  if(!radius||v<245||v>1082)return false;
  const a=u/radius;
  if(Math.abs(a)>Math.PI/2||v>1082-16*Math.sin(a)**4)return false;
  if(!back&&v<245+27*Math.cos(a)**3)return false;
  return !k||styleEdge(k,a,v,back)>=0
 }
 function estimate(cfg,box,sw,sh,laser,mix){
  const k=cfg.garment,loop=cfg.repeat,ox=form.origin(cfg),oy=cfg.y;
  const C=Math.cos(cfg.rotation*Math.PI/180),S=Math.sin(cfg.rotation*Math.PI/180);
  const tiles=new Map(),pitch=PITCH*wearRatio;
  if(loop){
   for(let y=245;y<=1082;y+=2){
    const half=radii[y]*Math.PI/2;
    for(let u=-half+1;u<half;u+=2){
     const front=onPanel(k,u,y,false),back=onPanel(k,u,y,true);
     if(!front&&!back)continue;
     const dx=C*(u-ox)+S*(y-oy),dy=C*(y-oy)-S*(u-ox);
     const col=Math.floor(dx/sw+.5),row=Math.floor(dy/sh+.5);
     const key=col*10000+row;
     let tile=tiles.get(key);
     if(tile?.front&&tile?.back)continue;
     if(d.design?.cut){
      const x=box.l+Math.floor((dx/sw-col+.5)*box.w),v=box.t-Math.floor((dy/sh-row+.5)*box.h);
      if(!plateCell(d,x,v))continue
     }
     if(!tile){tile={x:ox+col*sw*C-row*sh*S,y:oy+col*sw*S+row*sh*C};tiles.set(key,tile)}
     if(front)tile.front=true;if(back)tile.back=true
    }
   }
  }else tiles.set(0,{front:true,x:ox,y:oy});
  let copies=0;
  const groups=new Map();
  const shifted=printable.map(o=>{
   const [x,y]=centres.get(o),u=(x-(box.l+box.r)/2)*pitch,v=((box.t+box.b)/2-y)*pitch;
   return {o,u:C*u-S*v,v:S*u+C*v}
  });
  for(const tile of tiles.values())for(const back of [false,true]){
   if(!(back?tile.back:tile.front))continue;
   copies++;
   for(const {o,u,v} of shifted){
    if(loop&&!onPanel(k,tile.x+u,tile.y+v,back))continue;
    const ink=mix?'':o.color;
    if(!groups.has(ink))groups.set(ink,[]);
    groups.get(ink).push(o)
   }
  }
  const split=Math.ceil(box.w/37)*Math.ceil(box.h/37);
  const capacity=n=>Math.max(1,Math.floor((safeSide+3.5)/(panelMM(n)+3.5)));
  const perBed=capacity(box.w)*capacity(box.h);
  const boards=laser?0:Math.ceil(copies/perBed)*split;
  const rows=[];
  let inserts=0,qty=0;
  for(const [color,list] of groups){
   const count=flatPages(list).length;
   rows.push({color,count,qty:list.length});inserts+=count;qty+=list.length
  }
  return {total:boards+inserts,boards,inserts,copies,qty,rows,split,perBed,skipped:d.parts.length-printable.length}
 }
 return estimate
}
function wearBudget(){
 return '<details id="wearBudget"><summary><span>预计打印</span><strong id="wearTotal" aria-live="polite"></strong><span id="wearSplit"></span></summary>'+
 '<div><div class="seg" id="wearInks"><button>按色分盘</button><button>同料合打</button></div><div id="wearRows"></div><p id="wearBasis"></p></div></details>'
}
function showWearBudget(info,cfg,laser){
 const {total,boards,inserts,copies,qty,rows,split,perBed,skipped}=info;
 $('#wearTotal').textContent='约 '+total+' 盘';
 $('#wearSplit').textContent=(laser?'激光开孔':'底板 '+boards+' 盘')+' · 插片 '+inserts+' 盘';
 const out=$('#wearRows');out.replaceChildren();
 for(const {color,count,qty} of rows){
  const line=document.createElement('div'),dot=document.createElement('span'),label=document.createElement('span'),num=document.createElement('b');
  dot.style.backgroundColor=color||'var(--light)';
  label.textContent=color?(colors.find(c=>c[1]===color)?.[0]||color):'单色合打';
  num.textContent=qty+' 件　'+count+' 盘';
  line.append(dot,label,num);out.append(line)
 }
 const extent=cfg.repeat?'前后片共约 '+copies+' 个循环，插片按中心落在衣片内计。':'单块摆放，按一套完整用料计。';
 const board=laser?'激光开孔不占打印盘。':split>1?'每块按 '+split+' 盘分拆，需另行分块。':cfg.repeat?'边缘按整块备料'+(perBed>1&&copies>1?'，每盘最多拼放 '+perBed+' 块，需自行排版':'')+'。':'';
 $('#wearBasis').textContent=extent+board+'花瓣与花心共 '+qty+' 件，每批最多 16 件。'+(skipped?'自绘花瓣仅作预览，未计入。':'')+'按 240 × 240 mm 估算，以实际切片为准。'
}
