'use strict';
// Garment sections in 1470 reference units, head to ground = 1780 mm.
function dressForm(){
 function profile(rows,y){
  let i=0;
  while(i<rows.length-2&&y>rows[i+1][0])i++;
  const b=rows[i],c=rows[i+1],a=rows[i-1]||b,d=rows[i+2]||c;
  const delta=c[0]-b[0],t=clamp((y-b[0])/delta,0,1),s=t*t;
  return b.slice(1).map((_,k)=>{
   k++;
   return b[k]+(c[k]-b[k])*s*(3-2*t)+(c[k]-a[k])*delta/(c[0]-a[0])*t*(1-t)*(1-t)+(d[k]-b[k])*delta/(d[0]-b[0])*s*(t-1)
  })
 }
 const body=[[245,0,1,49,44],[256,0,1,78,56],[271,0,2,113,63],[292,0,3,111,67],[330,0,5,113,86],[375,0,14,122,94],[395,0,12,119,91],[428,0,3,104,78],[475,0,0,93,70],[509,0,0,98,79],[534,0,-2,101,81],[598,0,-7,117,95],[655,0,-8,132,106],[760,0,-4,149,119],[914,0,0,163,135],[1068,0,2,182,158],[1082,0,2,184,160]];
 const bell=(x,a,b)=>Math.exp(-((x-a)**2)/(b*b));
 function sculpt(p,s,c,a,y){
  const skirt=clamp((y-615)/470,0,1);
  const wave=skirt*skirt*(3.8*Math.cos(12*a+.4)+2.3*Math.cos(19*a-.2));
  p[0]+=wave*s;p[2]+=wave*c;
  p[1]+=skirt*wave*.6;
  if(c>0){
   p[1]+=27*bell(y,245,30)*c**3;
   p[2]+=bell(y,375,48)*(8.8*bell(Math.abs(p[0]),51,36)-3.4*bell(p[0],0,19))*c;
  }
  p[4]=p[1]
 }
 function surface(y,a){
  const [,z,w,h]=profile(body,y),s=Math.sin(a),c=Math.cos(a);
  const p=[w*s,y,z+h*c,0,y];sculpt(p,s,c,a,y);return p
 }
 function origin(cfg){
  const [,,w,h]=profile(body,cfg.y),u=cfg.x-506;
  return (w+h)*.5*Math.asin(clamp(u/w,-1,1))+(Math.abs(u)>w?u-Math.sign(u)*w:0)
 }
 // Fit the full bust contour, including front shaping. The waist is an
 // illustrative 68 cm for this 84A preview, not an individual measurement.
 function circumference(y){
  let d=0,p=surface(y,0);
  for(let j=1;j<=512;j++){
   const q=surface(y,j*Math.PI/256);
   d+=Math.hypot(p[0]-q[0],p[2]-q[2]);p=q
  }
  return d/wearRatio
 }
 for(const [y,mm] of [[375,840],[509,680]]){
  const row=body.find(b=>b[0]===y);
  for(let i=0;i<4;i++){
   const k=mm/circumference(y);row[3]*=k;row[4]*=k
  }
 }
 return {at:y=>profile(body,y),surface,origin,circumference,profile}
}

// Each view has its own neckline, arm occlusion and hem. Source measurements
// are [atlas y offset, axis, crown, sole, waist, crop radius, dress profiles].
const dressViews=[
 [0,506,26,1496,509,506,[[249,451,562],[270,394,620],[342,395,618],[386,395,615],[452,409,601],[509,416,595],[582,397,615],[650,378,634],[790,356,651],[933,340,668],[1070,322,686],[1088,322,686]]],
 [887,245,14,881,323,193,[[161,204,260],[179,173,303],[225,176,313],[247,180,314],[293,193,304],[323,196,302],[407,172,321],[490,155,334],[655,133,358],[666,133,358]]],
 [0,245,13,882,326,195,[[161,206,264],[178,185,298],[245,182,321],[275,190,312],[326,202,305],[417,176,323],[490,161,332],[653,138,352],[666,138,352]]],
 [1774,205,22,1232,448,198,[[220,159,231],[240,137,250],[268,129,280],[348,133,307],[404,154,289],[448,163,285],[560,129,304],[681,98,318],[896,73,338],[912,73,338]]],
 [0,658,13,878,325,188,[[155,621,662],[173,614,667],[215,607,700],[245,611,720],[280,619,714],[324,630,711],[412,604,717],[524,590,729],[653,575,740],[666,575,740]]],
 [1774,614,21,1226,453,195,[[216,573,612],[237,555,639],[301,538,680],[348,545,704],[402,563,693],[453,570,689],[570,537,700],[690,526,708],[899,501,724],[913,501,724]]],
 [0,1098,13,876,325,193,[[156,1060,1118],[180,1031,1151],[226,1025,1158],[260,1036,1150],[325,1056,1146],[410,1031,1162],[504,1015,1188],[654,992,1205],[666,992,1205]]],
 [1774,1035,21,1228,442,195,[[214,988,1075],[239,935,1128],[302,939,1125],[354,950,1115],[445,968,1105],[556,937,1133],[700,909,1165],[900,880,1187],[916,880,1187]]],
 [0,1541,13,877,326,198,[[155,1508,1574],[171,1467,1616],[222,1469,1614],[260,1475,1607],[326,1486,1597],[403,1465,1619],[510,1448,1638],[655,1425,1658],[666,1425,1658]]]
];
function dressStep(yaw){return (Math.round(yaw*8/Math.PI)%16+16)%16}
function dressPose(step,form,ctx,pic,poses){
 const mirror=step>8?-1:1,i=Math.min(step,16-step),yaw=step*Math.PI/8;
 const [offset,x,crown,feet,waist,crop,rows]=dressViews[i];
 const k=1470/(feet-crown),y0=rows[0][0],y1=rows.at(-1)[0];
 if(!i)ctx.drawImage(pic,0,0,1024,1536);
 else{
  const height=offset===1774?1254:887,top=26-crown*k;
  ctx.save();ctx.translate(506,top);ctx.scale(mirror*k,k);
  // Extend the studio background beyond the edges of each registered photo.
  for(const [u,w,left,width] of [[x-crop,1,-530,532-crop],[x+crop-1,1,crop-2,532-crop],[x-crop,2*crop,-crop,2*crop]]){
   for(const [v,h,y,dh] of [[1,1,-44,45],[height-2,1,height-1,55],[0,height,0,height]])
    ctx.drawImage(poses,u,offset+v,w,h,left,y,width,dh)
  }
  ctx.restore()
 }
 const projectY=y=>26+k*((y<509?y0+(y-245)*(waist-y0)/264:waist+(y-509)*(y1-waist)/573)-crown);
 const unproject=y=>{
  const sy=crown+(y-26)/k;
  return sy<waist?245+264*(sy-y0)/(waist-y0):509+573*(sy-waist)/(y1-waist)
 };
 const grid=[];
 for(let v=245;v<=1083;v++){
  const y=projectY(v),[l,r]=form.profile(rows,crown+(y-26)/k);
  const [,,w,h]=form.at(v);
  // The visible interval is tangent to the elliptic body section.
  const shift=Math.atan2(h*Math.sin(yaw),w*Math.cos(yaw));
  grid[v]={x:506+mirror*k*((l+r)*.5-x),w:(r-l)*.5*k,y,R:(w+h)*.5,shift}
 }
 return {grid,unproject,i}
}


// Rasterize on the registered garment. Only the substrate is a texture.
// The fronts, backs and cut walls of inserts come from solidParts().
function formViewer(form,pic,poses,dress){
 const surface=document.createElement('canvas'),g=surface.getContext('2d',{willReadFrequently:true});
 const mask=document.createElement('canvas'),m=mask.getContext('2d',{willReadFrequently:true});
 let data,previous='',overlay=null,poseMap;
 function pixels(canvas){
  const w=canvas.width,h=canvas.height;
  return {w,h,buf:canvas.getContext('2d').getImageData(0,0,w,h).data}
 }
 function update(ground,model,center){
  const pitch=PITCH*wearRatio;
  const pieces=model.pieces.map(obj=>{
   const {p,id,size}=obj,o=model.geo.get(id),v=new Float32Array(p.length);
   const rgb=parseInt(o.color.slice(1),16);
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(let j=0;j<p.length;j+=3){
    const x=v[j]=(p[j]-center[0])*pitch,y=v[j+1]=(center[1]-p[j+1])*pitch;
    v[j+2]=p[j+2]*pitch;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)
   }
   const buffer=new Float32Array(size*2*5);
   return {...obj,v,buffer,u:(left+right)/2,y:(top+bottom)/2,rad:Math.hypot(right-left,bottom-top)/2,
    rgb:[rgb>>16,rgb>>8&255,rgb&255],alpha:o.alpha??doc.alpha??1}
  });
  pieces.sort((a,b)=>a.v[2]-b.v[2]);
  data={...pixels(ground),pieces};previous='';overlay=null
 }
 function marks(canvas){overlay=canvas?pixels(canvas):null;previous=''}
 function draw(ctx,view,cfg,sw,sh){
  const {w:tw,h:th,buf:tex,pieces}=data;
  const style=cfg.garment,baseOnly=cfg.baseOnly;
  const step=dressStep(cfg.yaw),key=[step,view.x,view.y,view.width,cfg.x,cfg.y,cfg.rotation,sw,sh,cfg.repeat,style,baseOnly].join();
  if(previous===key)return;
  const zoom=ctx.canvas.width/view.width;
  // Render the visible area only, at higher sampling for tiny perforations.
  const scale=zoom*(view.width>=600?1.5:1.25),W=Math.round(view.width*scale),H=Math.round(view.height*scale);
  if(surface.width!==W){surface.width=mask.width=W;surface.height=mask.height=H}
  g.setTransform(scale,0,0,scale,-view.x*scale,-view.y*scale);
  g.imageSmoothingQuality='high';
  const {grid,unproject,i:pose}=dressPose(step,form,g,pic,poses);
  const coat=style>=5;
  if(coat)coatGrid(form,grid,step);
  poseMap=(x,y)=>{
   const v=unproject(y),row=grid[Math.round(v)];
   if(!row||Math.abs(x-row.x)>row.w+6)return null;
   const a=Math.asin(clamp((x-row.x)/row.w,-1,1))-row.shift;
   return Math.abs(a)<=Math.PI/2?[a*row.R,v]:null
  };
  const start=Math.max(0,Math.floor((grid[245].y-view.y-12)*scale)),end=Math.min(H,Math.ceil((grid[1082].y-view.y+14)*scale));
  const left=Math.max(0,Math.floor(((coat?171:258)-view.x)*scale)),right=Math.min(W,Math.ceil(((coat?846:765)-view.x)*scale));
  const finish=()=>{
   ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingQuality='high';
   ctx.drawImage(surface,0,0,ctx.canvas.width,ctx.canvas.height);previous=key
  };
  if(start>=end||left>=right)return finish();
  const w=right-left,h=end-start,N=w*h,x0=view.x+left/scale,y0=view.y+start/scale;
  const frame=g.getImageData(left,start,w,h),color=frame.data;
  let front;
  if(!pose&&!coat){
   m.setTransform(scale,0,0,scale,-view.x*scale,-view.y*scale);m.clearRect(0,0,1024,1536);m.fill(dress);
   front=m.getImageData(left,start,w,h).data
  }
  const sleeves=wearStyles[style]?.sleeve;
  const fore=sleeves&&sleeveGrid(form,grid,step,0,style);
  const aft=sleeves&&pose!==4&&sleeveGrid(form,grid,step,1,style);
  if(aft)renderLayer(aft,true,grid);
  if(fore&&(!pose||pose===8))renderLayer(fore,true,grid);
  renderLayer(grid,false);
  if(fore&&pose&&pose!==8)renderLayer(fore,true);
  g.putImageData(frame,left,start);finish();
  function renderLayer(grid,arm,behind){
  const plain=baseOnly||arm&&!(cfg.sleeves&&cfg.repeat);
  const transparent=!plain&&pieces.some(o=>o.alpha<1),under=transparent?new Uint8ClampedArray(color.length):null;
  const depth=plain?null:new Float32Array(N).fill(-1000),skin=new Uint8Array(N),owners=plain?null:new Int32Array(N);
  const elevation=plain?null:new Float32Array(N),maskInk=overlay&&!arm&&!plain?new Uint32Array(N):null;
  const C=Math.cos(cfg.rotation*Math.PI/180),S=Math.sin(cfg.rotation*Math.PI/180);
  const ox=arm?0:form.origin(cfg),oy=arm?(260+sleeves)/2:cfg.y,loop=cfg.repeat,pi=Math.PI;
  const wrap=a=>a-2*pi*Math.floor((a+pi)/(2*pi));
  for(let y=0;y<h;y++){
   const v=unproject(y0+(y+.5)/scale),section=grid[Math.round(v)];
   if(!section){if(arm)skin.fill(1,y*w,(y+1)*w);continue}
   const {x:cx,w:radius,shift,R}=section;
   const torso=behind?.[Math.round(v)];
   for(let x=0,j=y*w;x<w;x++,j++){
    const b=j*4;
    if(torso&&v<472&&Math.abs(x0+(x+.5)/scale-torso.x)<torso.w-1){skin[j]=1;continue}
    // Hands and arms are foreground occluders, including in profile.
    if(!coat&&color[b]-color[b+2]>6){skin[j]=1;continue}
    const s=(x0+(x+.5)/scale-cx)/radius;
    if(v>1082-16*Math.min(1,s**4)||v<294&&front&&!front[b+3]){skin[j]=1;continue}
    const outside=Math.abs(s)>=1||front&&!front[b+3];
    if(coat&&outside){skin[j]=1;continue}
    if(outside&&!style)continue;
    const a=wrap(Math.asin(clamp(s,-1,1))-shift),co=Math.sqrt(Math.max(0,1-s*s));
    const back=Math.abs(a)>pi/2,local=back?a-Math.sign(a)*pi:a;
    const edge=arm?Math.min(v-260,sleeves-v):style?styleEdge(style,local,v,back):0;
    // Keep raised inserts visible at the silhouette, but don't leave
    // fragments hanging in mid-air below short or asymmetric hems.
    if(outside){if(edge<0||coat)skin[j]=1;continue}
    if(!plain)depth[j]=radius*co;
    const u=local*R;
    const brightness=clamp(color[b+1]/217,.67,1.1);
    let folds=1;
    if(style){
     // The V opening reveals the white inner layer, even in a profile
     // where the photo's bare upper arm used to enter the neckline.
     if(style===5&&!arm&&!back&&v>271&&v<460&&edge<0){
      const white=219*(.81+.2*co-.045*s);
      color[b]=white;color[b+1]=white-1;color[b+2]=white+7
     }
     folds=arm?coatFinish(color,b,style,local,v,back,edge,co,true):dressFinish(color,b,style,local,v,back,edge,co);
     if(!folds&&loop)skin[j]=1;
     if(edge<0){skin[j]=1;if(!overlay)continue}
    }
    if(plain||back&&!loop)continue;
    if(maskInk){
     const tx=Math.floor((u+300)*overlay.w/600),ty=Math.floor((v-205)*overlay.h/900);
     const idx=4*(ty*overlay.w+tx);
     if(overlay.buf[idx+3])maskInk[j]=idx
    }
    if(skin[j])continue;
    const dx=u-ox,dy=v-oy;
    let tx=.5+(C*dx+S*dy)/sw,ty=.5+(C*dy-S*dx)/sh;
    if(loop){tx-=Math.floor(tx);ty-=Math.floor(ty)}
    if(tx<0||tx>=1||ty<0||ty>=1)continue;
    const k=4*(Math.floor(ty*th)*tw+Math.floor(tx*tw)),a0=tex[k+3]/255;
    if(!a0)continue;
    const lum=(.68+.36*co-.076*s)*(coat?1:brightness)*(folds||1);
    for(let j0=0;j0<3;j0++)color[b+j0]=color[b+j0]*(1-a0)+tex[k+j0]*lum*a0
   }
  }
  if(plain)return;
  // Cache transformed vertices per instance. A depth test handles overhang,
  // self-occlusion, and which of two interlocked petals passes over the other.
  let buf,rgb,alpha,id=0;
  const opacity=[0];
  function face(a,b,c,wall){
   a*=5;b*=5;c*=5;
   const za=buf[a+2],zb=buf[b+2],zc=buf[c+2];
   if(za===-2000||zb===-2000||zc===-2000)return;
   const ax=buf[a],ay=buf[a+1],bx=buf[b],by=buf[b+1],cx=buf[c],cy=buf[c+1];
   const x1=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x2=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
   if(x1>x2)return;
   const y1=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y2=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
   if(y1>y2)return;
   const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,den=ux*vy-uy*vx;
   if(Math.abs(den)<1e-6)return;
   for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
    const p=((x-ax)*vy-(y-ay)*vx)/den,q=((y-ay)*ux-(x-ax)*uy)/den;
    if(p<0||q<0||p+q>1)continue;
    const t=1-p-q,j=y*w+x,z=za*t+zb*p+zc*q;
    if(skin[j]||z<depth[j]-.015)continue;
    const shade=wall||buf[a+3]*t+buf[b+3]*p+buf[c+3]*q;
    // Apply opacity once per insert even if both sides of its shell hit.
    for(let k=0;k<3;k++){
     const pos=j*4+k;
     if(alpha<1){
      if(owners[j]!==id)under[pos]=color[pos];
      color[pos]=under[pos]*(1-alpha)+rgb[k]*shade*alpha
     }else color[pos]=rgb[k]*shade
    }
    owners[j]=id;depth[j]=z;elevation[j]=buf[a+4]*t+buf[b+4]*p+buf[c+4]*q
   }
  }
  const minV=Math.max(245,unproject(y0)-8),maxV=Math.min(1082,unproject(y0+h/scale)+8);
  const rx=(arm?110:coat?390:315)+Math.abs(ox),ry=Math.max(Math.abs(minV-oy),Math.abs(maxV-oy));
  const cols=loop?Math.ceil((rx*Math.abs(C)+ry*Math.abs(S))/sw+.5):0,rows=loop?Math.ceil((rx*Math.abs(S)+ry*Math.abs(C))/sh+.5):0;
  for(let col=-cols;col<=cols;col++)for(let row=-rows;row<=rows;row++){
   const X=ox+col*sw*C-row*sh*S,Y=oy+row*sh*C+col*sw*S;
   for(const piece of pieces){
    if(!piece.alpha)continue;
    const {v,tr,normal,size,edge,rad}=piece;
    const midY=Y+piece.y*C+piece.u*S,midU=X+piece.u*C-piece.y*S;
    if(midY<minV-rad||midY>maxV+rad||Math.abs(midU)>rx+rad)continue;
    if(arm&&(midY<260-rad||midY>sleeves+rad))continue;
    const sec=grid[clamp(Math.round(midY),arm?261:245,arm?sleeves:1082)];
    if(Math.abs(midU)>sec.R*pi/2+rad*2)continue;
    const side=wrap(midU/sec.R+sec.shift);
    for(let back=0;back<=(loop?1:0);back++){
     if(Math.cos(side+back*pi)<-.32-2*rad/sec.R)continue;
     buf=piece.buffer;rgb=piece.rgb;alpha=piece.alpha;id++;opacity.push(alpha);
     for(let i=0,j=0;j<size*2;j++,i+=3){
      const u=X+C*v[i]-S*v[i+1],y=Y+S*v[i]+C*v[i+1],z=v[i+2],a=j*5;
      const iy=Math.floor(y),r=grid[iy],next=grid[iy+1];
      if(!r||!next||Math.abs(u)>r.R*pi/2){buf[a+2]=-2000;continue}
      const f=y-iy,t=u/(r.R+f*(next.R-r.R))+r.shift+back*pi;
      const co=Math.cos(t),sn=Math.sin(t);
      if(co<-.48){buf[a+2]=-2000;continue}
      const radius=r.w+(next.w-r.w)*f+z;
      buf[a]=(r.x+f*(next.x-r.x)+radius*sn-x0)*scale-.5;
      buf[a+1]=(r.y+f*(next.y-r.y)-z*clamp(next.w-r.w,-.42,.42)-y0)*scale-.5;
      buf[a+2]=radius*co;buf[a+4]=z;
      const k=(j%size)*3,nx=normal[k]*C+normal[k+1]*S,ny=normal[k+1]*C-normal[k]*S,nz=normal[k+2];
      const light=(nz*co-nx*sn)*.68-(nx*co+nz*sn)*.44+ny*.57;
      buf[a+3]=j>=size?.56:.61+.48*Math.max(0,light)+.115*Math.max(0,light)**12
     }
     for(let i=0;i<tr.length;i+=3){
      const a=tr[i],b=tr[i+1],c=tr[i+2];
      face(a+size,b+size,c+size,.55);face(a,b,c,0)
     }
     for(let i=0;i<edge.length;i+=2){
      const a=edge[i],b=edge[i+1];
      face(a,b,b+size,.54);face(b+size,a+size,a,.54)
     }
    }
   }
  }
  // Soft contact shadow sampled from the relief above each visible layer.
  const tap=Math.max(1,Math.round(scale*.55)),stride=tap*w+Math.max(1,Math.round(tap*.58));
  for(let j=stride*8;j<N;j++){
   if(skin[j])continue;
   let gain=1;
   for(let t=1;t<=8;t++){
    const q=j-stride*t;
    if(owners[q]&&owners[q]!==owners[j]&&elevation[q]-elevation[j]>.62*t-.54)gain-=.05*opacity[owners[q]]
   }
   if(owners[j]&&(owners[j-tap]!==owners[j]||owners[j-tap*w]!==owners[j]))gain+=.12*opacity[owners[j]];
   if(gain!==1)for(let b=j*4;b<j*4+3;b++)color[b]*=gain
  }
  if(maskInk)for(let j=0;j<N;j++)if(maskInk[j]){
   const p=maskInk[j],a=overlay.buf[p+3]/255;
   for(let k=0;k<3;k++)color[j*4+k]=color[j*4+k]*(1-a)+overlay.buf[p+k]*a
  }
  }
 }
 return {draw,update,marks,unproject:(x,y)=>poseMap?.(x,y),invalidate(){previous=''}}
}

