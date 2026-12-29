'use strict';
// Outer pieces share the model's registered white underdress. x is the
// signed angle from the centre of each panel, y is vertical (wearRatio).
const wearStyles=[
 {name:'连衣裙',path:'M9 3h4q3 7 6 0h4q-2 7 2 9l-4 7 7 19H4l7-19-4-7q4-2 2-9Z',lines:'M11 19h10',spots:['肩头','胸前','腰侧','裙摆'],xy:[[430,305],[506,393],[550,506],[511,946]]},
 {name:'V 领马甲',path:'M6 7l6-3 4 13 4-13 6 3q-3 9 2 11l-2 16-6 3-4-4-4 4-6-3-2-16Q9 16 6 7Z',lines:'M16 17v16M8 27l5-1m6 0 5 1',spots:['左肩','左胸','右胸','腰间'],xy:[[427,296],[449,390],[563,390],[506,458]]},
 {name:'吊带裙',path:'M8 11q4-3 8 0 4-3 8 0l-3 8 7 19H4l7-19Z',lines:'M10 10V3h2v7m8 0V3h2v7M11 19h10',spots:['左胸','胸前','高腰','裙摆'],xy:[[451,385],[506,397],[548,478],[506,922]]},
 {name:'百褶裙',path:'M8 9h16l6 25q-14 4-28 0Z',lines:'M8 13h16m-13 0L8 35m6-22-1 23m5-23 1 23m2-23 3 22',spots:['腰侧','胯侧','裙中','裙摆'],xy:[[546,521],[439,644],[506,758],[506,967]]},
 {name:'斜肩裙',path:'M9 3h4q2 7 12 10l-4 6 6 11L5 39l6-20-4-7q4-2 2-9Z',lines:'M11 19q8 0 13-5M6 35l20-8',spots:['单肩','胸前','侧腰','斜摆'],xy:[[432,302],[495,410],[563,505],[432,907]]},
 {name:'宽肩西装',sleeve:713,path:'M4 8l8-3 4 14 4-14 8 3 3 26h-5l-2-16 1 19h-8l-1-4-1 4H7l1-19-2 16H1Z',lines:'M10 6l-1 6 3 1-2 2 6 8 6-8-2-2 3-1-1-6M16 22v11m-7-6h4m6 0h4',spots:['驳领旁','左胸','右胸','袋盖'],xy:[[413,331],[424,398],[587,398],[435,555]]},
 {name:'箱型短外套',sleeve:608,path:'M4 10l7-3q5 10 10 0l7 3 3 22h-6l-1-14v10H8V18L7 32H1Z',lines:'M16 12v16m-6-9h4m4 0h4M8 25h16',spots:['肩头','左胸','右胸','下摆'],xy:[[421,310],[438,368],[574,368],[505,440]]},
 {name:'放摆斗篷',path:'M12 5h8v3q8 3 9 16l2 9q-16 6-30 0l2-9Q5 11 12 8Z',lines:'M12 8h8m-4 0v28M10 19 7 30m15-11 3 11',spots:['肩头','前襟','侧摆','下摆'],xy:[[426,307],[506,391],[374,491],[506,557]]}
];
function stylePicker(){
 return '<div id="wearStyles" role="group" aria-label="服装款式">'+wearStyles.map((s,i)=>
  '<button data-garment="'+i+'"><svg aria-hidden="true" viewBox="0 0 32 42" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path fill="currentColor" fill-opacity=".12" d="'+s.path+'"/><path d="'+s.lines+'"/></svg>'+s.name+'</button>').join('')+'</div>'+
  '<div id="outerFit" hidden><div class="wearAngle"><label for="coatEase">两侧各加宽</label><input id="coatEase" type="range" min="0" max="30" step="5"><output id="coatMM"></output></div><label id="coatSleeve"><input type="checkbox" id="sleeveFill">满铺时包含双袖</label></div>'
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
  case 5:{
   const front=back?y-245:Math.min((y-460+a*392)*.3,y-245-15*Math.cos(a)**2);
   return Math.min(front,y-245,681-y-(back?0:23*Math.max(0,1-a*4)**2))
  }
  case 6:return Math.min(y-245-(back?7:Math.max(12*Math.cos(a)**2,41*Math.max(0,1-(a/.62)**2))),488-y);
  case 7:return Math.min(y-245-(back?0:Math.max(11*Math.cos(a)**2,20*Math.max(0,1-(a/.55)**2))),654-y-37*Math.sin(a)**2);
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
 if(k>=5)return coatFinish(color,b,k,x,y,back,edge,co);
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
 function onPanel(k,u,v,back,arm=false){
  if(arm)return v>=260&&v<=wearStyles[k].sleeve&&Math.abs(u)<=sleeveRadius(v,k,form.extra)*Math.PI/2;
  const radius=radii[Math.round(v)];
  if(!radius||v<245||v>1082)return false;
  const a=u/radius;
  if(Math.abs(a)>Math.PI/2||v>1082-16*Math.sin(a)**4)return false;
  if(!back&&k<5&&v<245+27*Math.cos(a)**3)return false;
  return !k||styleEdge(k,a,v,back)>=0
 }
 function estimate(cfg,box,sw,sh,laser,mix){
  const k=cfg.garment,loop=cfg.repeat,ox=form.origin(cfg),oy=cfg.y;
  const C=Math.cos(cfg.rotation*Math.PI/180),S=Math.sin(cfg.rotation*Math.PI/180);
  const tiles=new Map(),pitch=PITCH*wearRatio;
  const sleeves=loop&&cfg.sleeves&&wearStyles[k].sleeve;
  function collect(arm){
   const px=arm?0:ox,py=arm?(260+sleeves)/2:oy;
   for(let y=arm?261:245;y<=(arm?sleeves:coatShapes[k]?.at(-1)[0]||1082);y+=2){
    const half=(arm?sleeveRadius(y,k,form.extra):radii[y])*Math.PI/2;
    for(let u=-half+1;u<half;u+=2){
     const front=onPanel(k,u,y,false,arm),back=onPanel(k,u,y,true,arm);
     if(!front&&!back)continue;
     const dx=C*(u-px)+S*(y-py),dy=C*(y-py)-S*(u-px);
     const col=Math.floor(dx/sw+.5),row=Math.floor(dy/sh+.5);
     const key=col*10000+row+(arm?1e8:0);
     let tile=tiles.get(key);
     if(tile?.front&&tile?.back)continue;
     if(d.design?.cut){
      const x=box.l+Math.floor((dx/sw-col+.5)*box.w),v=box.t-Math.floor((dy/sh-row+.5)*box.h);
      if(!plateCell(d,x,v))continue
     }
     if(!tile){tile={arm,x:px+col*sw*C-row*sh*S,y:py+col*sw*S+row*sh*C};tiles.set(key,tile)}
     if(front)tile.front=true;if(back)tile.back=true
    }
   }
  }
  if(loop){collect(false);if(sleeves)collect(true)}
  else tiles.set(0,{front:true,x:ox,y:oy});
  let copies=0;
  const groups=new Map();
  const shifted=printable.map(o=>{
   const [x,y]=centres.get(o),u=(x-(box.l+box.r)/2)*pitch,v=((box.t+box.b)/2-y)*pitch;
   return {o,u:C*u-S*v,v:S*u+C*v}
  });
  for(const tile of tiles.values())for(const back of [false,true]){
   if(!(back?tile.back:tile.front))continue;
   copies+=tile.arm?2:1;
   for(const {o,u,v} of shifted){
    if(loop&&!onPanel(k,tile.x+u,tile.y+v,back,tile.arm))continue;
    const ink=mix?'':o.color;
    if(!groups.has(ink))groups.set(ink,[]);
    groups.get(ink).push(o)
    if(tile.arm)groups.get(ink).push(o)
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
 const area=wearStyles[cfg.garment]?.sleeve&&cfg.sleeves?'前后片和双袖':'前后片';
 const extent=cfg.repeat?area+'共约 '+copies+' 个循环，插片按中心落在衣片内计。':'单块摆放，按一套完整用料计。';
 const board=laser?'激光开孔不占打印盘。':split>1?'每块按 '+split+' 盘分拆，需另行分块。':cfg.repeat?'边缘按整块备料'+(perBed>1&&copies>1?'，每盘最多拼放 '+perBed+' 块，需自行排版':'')+'。':'';
 $('#wearBasis').textContent=extent+board+'花瓣与花心共 '+qty+' 件，每批最多 16 件。'+(skipped?'自绘花瓣仅作预览，未计入。':'')+'按 240 × 240 mm 估算，以实际切片为准。'
}

// Separate outer shells: half breadth, depth and profile offset in the
// model's reference units. Never widen the underlying 178/84A body.
const coatShapes={
 5:[[245,54,55,0],[253,101,75,0],[262,146,97,0],[277,149,107,1],[365,144,119,6],[488,140,108,3],[595,150,119,-2],[681,160,128,-4]],
 6:[[245,54,55,0],[256,115,85,0],[266,151,100,0],[285,154,109,0],[370,152,123,5],[488,159,119,3]],
 7:[[245,54,55,0],[260,128,87,0],[280,166,103,0],[322,188,119,3],[405,206,132,5],[510,227,146,2],[654,263,166,-4]]
};
function wearShell(k,ease){
 const base=dressForm();
 if(!coatShapes[k])return base;
 const rows=coatShapes[k],extra=ease*wearRatio;
 const at=y=>{
  const [w,h,z]=base.profile(rows,y),d=extra*clamp((y-245)/35,0,1);
  return [0,z,w+d,h+d*.58]
 };
 const surface=(y,a)=>{
  const [,z,w,h]=at(y);
  return [w*Math.sin(a),y,z+h*Math.cos(a)]
 };
 const origin=cfg=>{
  const [,,w,h]=at(cfg.y),u=cfg.x-506;
  return (w+h)*.5*Math.asin(clamp(u/w,-1,1))+(Math.abs(u)>w?u-Math.sign(u)*w:0)
 };
 return {...base,at,surface,origin,extra}
}
function coatGrid(form,grid,step){
 const yaw=step*Math.PI/8,c=Math.cos(yaw),s=Math.sin(yaw);
 for(let v=245;v<=1083;v++){
  const [,,w,h]=form.at(v),r=grid[v];
  r.w=Math.hypot(w*c,h*s);
  r.x=506+(r.x-506)*.67
 }
}
// Project the two sleeves about the shoulder, elbow and wrist axes registered
// to the nine independent body views. The other seven views are mirrored.
const sleeveAxes=[
 [[-132,-136,-143,-169,-182],[132,134,138,162,175]],
 [[-130,-135,-143,-158,-162],[120,131,126,155,174]],
 [[-112,-119,-128,-138,-137],[99,112,116,143,165]],
 [[-77,-81,-91,-84,-70],[60,78,76,101,117]],
 [[-21,-22,-24,4,25],[0,0,2,20,30]],
 [[12,15,20,50,74],[-63,-72,-79,-78,-72]],
 [[93,96,105,136,157],[-107,-108,-119,-126,-133]],
 [[127,129,130,150,167],[-134,-139,-134,-151,-158]],
 [[146,148,155,179,189],[-142,-145,-154,-177,-185]]
];
function sleeveRadius(v,k,extra){
 const top=clamp((v-260)/28,0,1);
 const width=k===5?49-14*clamp((v-335)/378,0,1):51+4*clamp((v-400)/208,0,1);
 return (width+extra*.28)*Math.sqrt(top*(2-top))
}
function sleeveGrid(form,grid,step,index,k){
 const i=Math.min(step,16-step),mirror=step>8?-1:1,axis=sleeveAxes[i][index];
 const rows=[290,375,509,640,725].map((v,j)=>[v,axis[j]]),out=[];
 const swing=Math.sin(i*Math.PI/8),bearing=step*Math.PI/8;
 for(let y=260;y<=wearStyles[k].sleeve+1;y++){
  const [u]=form.profile(rows,y),R=sleeveRadius(y,k,form.extra);
  const x=506+mirror*(u+Math.sign(u)*(1-swing)*(.82*form.extra+13*clamp((600-y)/240,0,1)));
  const w=R*(1+.26*swing*swing);
  out[y]={x,y:grid[y].y,w:Math.max(.1,w),R:Math.max(.1,R),shift:bearing}
 }
 return out
}
const coatInks={5:[101,118,151],6:[222,187,151],7:[155,128,155]};
function coatFinish(color,b,k,x,y,back,edge,co,sleeve=false){
 const a=Math.abs(x),u=x*123,q=Math.abs(u),s=Math.sin(x)*(back?-1:1);
 let [r,g,blue]=coatInks[k],f=1;
 const lit=.69+.36*co-.067*s;
 let pin=0,trim=false;
 if(sleeve){
  const hem=wearStyles[k].sleeve-y;
  f=.93-.19*(1-co)**2+.045*Math.cos(5*x);
  f+=.066*Math.sin(.16*y+5*s)*Math.exp(-(((y-520)/48)**2));
  if(hem<3||Math.abs(hem-31)<1)f*=.72;
  if(hem<30)f*=.94;
   if(k===5&&back&&hem>9&&hem<56&&Math.abs(u)<4)pin=1+Math.hypot(u,((hem-9)%12)-6)*1.5
 }else if(k===5){
  f=1+.03*Math.sin(.029*y)+.033*Math.cos(9*x);
  if(back){
   if(q<1.25||y<270)f*=.78;
   if(y>586&&Math.abs(q-68)<1.4)f*=.66
  }else{
   // Notched lapels, double-breasted closure and slanted pocket flaps.
   const line=(460-y)*.314;
   const outer=y<320?63+(y-246)*.44:y<336?97-(y-320)*1.62:y<346?71+(y-336)*3.1:102-(y-346)*.706;
   if(y<486&&q<outer+4){
    if(q>outer)f*=.63;
    else{
     f*=q>outer-2?.72:1.05+.12*Math.cos((q-line)*.057);
     if(y<329&&q>line+8&&y>276+.42*q)f*=.8;
     trim=true
    }
   }
   if(y>=457&&Math.abs(u-8)<1.45)f*=.65;
   const flap=y-565+.17*(q-88);
   if(q>47&&q<133&&flap>0&&flap<25){
    f*=flap>20?.57:flap<2?.74:1.07;trim=true
   }
   if(u>74&&u<130&&Math.abs(y-387+.12*(u-54))<4){f*=.7;trim=true}
   if(Math.abs(q-31)<6)pin=Math.hypot(q-31,Math.min(Math.abs(y-474),Math.abs(y-537)));
   if(y>404&&Math.abs(q-66)<.95)f*=.89
  }
 }else if(k===6){
  f+=.045*Math.cos(7*x);
  if(y>460||edge<8)f*=.84;
  if(!back){
   if(q<11){f*=q>9?.67:1.06;trim=true}
   const pocket=Math.max((Math.abs(q-76)-34),Math.abs(y-401)-32);
   if(pocket<0){f*=pocket>-2||Math.abs(y-387)<1.7?.64:1.06;trim=true}
   if(y>298&&y<460&&q<6)pin=Math.hypot(q,(y-312+21)%42-21)
  }
 }else{
  const flow=clamp((y-272)/380,0,1);
  f+=flow*(.11*Math.cos(14*x)-.064*Math.cos(24*x));
  if(edge<11||y<294||!back&&q<8){f*=edge<2||Math.abs(q-8)<1?.62:.82;trim=true}
  if(!back&&y>410&&y<579&&Math.abs(q-106)<4)f*=.43;
  if(!back&&y<346&&q<6)pin=Math.hypot(q,(y-283+15)%30-15)
 }
 if(pin&&Math.abs(pin)<5.6){
  r=234;g=207;blue=161;f=Math.abs(pin)>4?.48:1.23-.094*Math.abs(pin);trim=true
 }
 // Fine diagonal weave, soft folds hanging from the armholes and a
 // highlight on the shoulder cap keep loose panels legible from the side.
 const weave=.011*Math.cos(2.5*y+2*u)+.008*Math.cos(1.77*y-2.3*u);
 const drape=clamp((y-330)/180,0,1);
 const fall=sleeve?.04*Math.cos(8*x+.017*y):.038*Math.cos(14*x+.006*y)+.023*Math.cos(22*x-.004*y);
 const finish=1+weave+drape*fall+.064*Math.exp(-(((y-276)/39)**2));
 const gain=lit*f*finish*(edge<1.25?.68:edge<2.4?1.07:1);
 color[b]=r*gain;color[b+1]=g*gain;color[b+2]=blue*gain;
 return trim?0:f
}
