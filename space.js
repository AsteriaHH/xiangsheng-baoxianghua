'use strict';
// Object-space rotation about the current view axes. The mesh has a front, a back and cut walls.
const identity=[1,0,0,0,1,0,0,0,1];
let orbit=identity.slice(),rotating=false;
function product(a,b){return a.map((v,i)=>{const r=i-i%3,c=i%3;return a[r]*b[c]+a[r+1]*b[c+3]+a[r+2]*b[c+6]})}
function spin(dx,dy,twist=0){orbit=rotateView(orbit,dx,dy,twist)}
function rotateView(view,dx,dy,twist=0){
 let a=Math.sin(dx),b=Math.cos(dx),c=Math.sin(dy),d=Math.cos(dy),e=Math.cos(twist),f=Math.sin(twist);
 return product([e,-f,0,f,e,0,0,0,1],product([b,0,a,a*c,d,-b*c,-a*d,c,b*d],view))
}
function resetCamera(side='slant'){
 orbit=identity.slice();
 if(side==='slant')spin(0,-.78,-.28);
 if(side==='side')spin(0,-Math.PI*.5);
 if(side==='back')spin(Math.PI,0)
}
resetCamera();
const thickness=[.48,.40,.48,.40,.48,.48,.40,.72,.72,.72,.72,.5];
// Cut the flat outline into transverse strips before bending, to keep the perforations open.
let cachedAssembly;
function solidParts(doc,board){
 const layers=board&&layerConfig(doc),boardH=layers?layerHeight(layers,hasRelief(layers)?Math.max(layers.base,layers.flower):layers.base):.5;
 const key=JSON.stringify([doc.parts,board?[doc.size,nRows(doc),doc.design?.profile,doc.design?.gauge,doc.design?.radii,!!customLayout(doc),boardH]:0]);
 if(cachedAssembly?.key===key)return cachedAssembly;
 const geo=geometry(doc.parts),pieces=[];
 const clearance=new Map();
 for(let piece of geo.values()){
  const liftAt=p=>isPort(p)?clearance.get(p[0])(portFractions(geo.get(p[0]))[p[1]]):0;
  const startLift=liftAt(piece.a),endLift=liftAt(piece.b);
  clearance.set(piece.id,t=>(1-t)*startLift+t*endLift+(piece.lift||0)*Math.sin(Math.PI*t))
 }
 let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
 const bound=(x,y,z)=>{minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)};
 function build(o,source=meshKit[o.k]){
  const [vs,tr,edge]=source,heart=o.k>=7,offset=(o.k===11?boardH:thickness[o.k])/(2*PITCH);
  const p=new Float32Array(vs.length*3),size=vs.length/2,normal=new Float32Array(size*3);
  let curve=new Map();
  for(let j=0;j<size;j++){
   const [x,y]=scaledXY(o,vs[j*2]*.0001,vs[j*2+1]*.0001);
   let X,Y,Z,nx=0,ny=0,nz=1;
   if(heart){
    X=o.a[0]+x;Y=o.a[1]-y;Z=o.k===11?-offset:Math.max(.09,.27+(o.lift||0))
   }else{
    const t=.5+(o.inv?1:-1)*y/pieceLength(o);let a=curve.get(y);
    if(!a){
     const [px,py,pz]=o.coord(t),[bx,by,bz]=o.coord(t+.0001),[wx,wy]=o.coord(t,1);
     const len=Math.hypot(bx-px,by-py,bz-pz)||1;
     nx=(wy-py)*(bz-pz)/len;ny=-(wx-px)*(bz-pz)/len;nz=((wx-px)*(by-py)-(wy-py)*(bx-px))/len;
     a=[px,py,pz,wx-px,wy-py,nx,ny,nz];curve.set(y,a)
    }
    X=a[0]+x*a[3];Y=a[1]+x*a[4];Z=Math.max(.065,a[2]+clearance.get(o.id)(t));nx=a[5];ny=a[6];nz=a[7]
   }
   normal.set([nx,ny,nz],3*j);
   for(let f=0;f<=1;f++){
    let h=f?-offset:offset,px=X+nx*h,py=Y+ny*h,pz=Z+nz*h;
    p.set([px,py,pz],(j+f*size)*3);bound(px,py,pz)
   }
  }
  return {p,normal,tr,edge,size,id:o.id,k:o.k}
 }
 for(let o of geo.values())pieces.push(build(o));
 let tile=null;
 if(board||!pieces.length){
  const bb=boardBounds(doc);bound(bb.l-.57,bb.b-.57,-boardH/PITCH);bound(bb.r+.57,bb.t+.57,0);
  if(board){
   const tileBase={k:11,id:0,a:[0,0]};
   tile=build(tileBase,portMesh(doc.design||{}));tile.mm=boardH;
   if(customLayout(doc))tile.solid=build(tileBase,[[-5000,-5000,5000,-5000,5000,5000,-5000,5000],[0,1,2,0,2,3],[]])
  }
 }
 const center=[(minX+maxX)/2,(minY+maxY)/2,(minZ+maxZ)/2];
 let radius=.1;
 for(const obj of pieces)for(let j=0;j<obj.p.length;j+=3)radius=Math.max(radius,Math.hypot(obj.p[j]-center[0],obj.p[j+1]-center[1],obj.p[j+2]-center[2]));
 if(board||!pieces.length)radius=Math.max(radius,Math.hypot(doc.size+.14,nRows(doc)+.14)*.50);
 return cachedAssembly={key,geo,pieces,center,radius,tile,clearance,depth:maxZ-minZ}
}
const spaceBuffer={};
function renderSpace(cv,doc,opt={}){
 const model=solidParts(doc,opt.base),{geo,pieces,tile,clearance}=model;
 const {center,radius}=opt.camera||model,w=cv.width,h=cv.height,ctx=cv.getContext('2d'),N=w*h;
 const unit=opt.unit??Math.min(w,h)*.47*(opt.zoom||1)/radius,dx=w*.5+(opt.pan?.[0]||0),dy=h*.5+(opt.pan?.[1]||0);
 const mem=opt.export?{}:spaceBuffer;
 if(mem.w!==w||mem.h!==h){
  mem.w=w;mem.h=h;mem.img=ctx.createImageData(w,h);mem.z=new Float32Array(N);mem.owner=new Int32Array(N);
  mem.rgb=new Uint32Array(mem.img.data.buffer)
 }
 const z=mem.z,owner=mem.owner,pixels=mem.rgb;
 z.fill(-1e6);owner.fill(-1);pixels.fill(0);
 const [ax,ay,az,bx,by,bz,cx,cy,cz]=opt.orbit||orbit;
 let px,py,pz,shade,r,g,b,id,A;
 // Paint after a per-pixel depth test. Front and rear faces of one translucent piece count once.
 function face(i,j,k,wall){
  const x=px[i],y=py[i],x2=px[j],y2=py[j],x3=px[k],y3=py[k],u=x2-x,v=y2-y,m=x3-x,n=y3-y;
  const denom=u*n-v*m;if(Math.abs(denom)<.00001)return;
  const l=Math.max(0,Math.ceil(Math.min(x,x2,x3))),right=Math.min(w-1,Math.floor(Math.max(x,x2,x3)));
  const top=Math.max(0,Math.ceil(Math.min(y,y2,y3))),bottom=Math.min(h-1,Math.floor(Math.max(y,y2,y3)));
  if(top>bottom||l>right)return;
  const su=n/denom,sv=-m/denom,tu=-v/denom,tv=u/denom;
  const z0=pz[i],z1=pz[j]-z0,z2=pz[k]-z0,li=wall||shade[i],lj=wall?0:shade[j]-li,lk=wall?0:shade[k]-li;
  for(let row=top;row<=bottom;row++){
   let f=(l-x)*su+(row-y)*sv,t=(l-x)*tu+(row-y)*tv,idx=row*w+l;
   for(let col=l;col<=right;col++,idx++,f+=su,t+=tu){
    if(f<-.00001||t<-.00001||f+t>1.00001)continue;
    const depth=z0+f*z1+t*z2;if(depth<z[idx])continue;
    let lum=li+f*lj+t*lk;
    let R=Math.min(255,r*lum),G=Math.min(255,g*lum),B=Math.min(255,b*lum),alpha=A;
    if(alpha<255&&owner[idx]>=0){
     if(owner[idx]===id){z[idx]=depth;continue}
     const old=pixels[idx],mix=(old>>>24)*(1-alpha/255);alpha+=mix;
     R=(R*A+(old&255)*mix)/alpha;G=(G*A+(old>>8&255)*mix)/alpha;B=(B*A+(old>>16&255)*mix)/alpha
    }
    owner[idx]=id;z[idx]=depth;pixels[idx]=(alpha<<24)|(B<<16)|(G<<8)|R
   }
  }
 }
 function piece(obj,paint,colorAlpha,isTile=false){
  const {p,normal,tr,edge,size}=obj;id=obj.id;
  let value=parseInt(paint.substring(1),16);r=value>>16;g=value>>8&255;b=value&255;A=Math.round(255*colorAlpha);
  if(opt.highlight?.includes(id)){r=.82*r+25;g=.80*g+18;b=.87*b+27}
  px=new Float32Array(2*size);py=new Float32Array(2*size);pz=new Float32Array(2*size);shade=new Float32Array(2*size);
  const X=new Float32Array(size*2),Y=new Float32Array(size*2),Z=new Float32Array(size*2);
  for(let j=0;j<2*size;j++){
   let i=3*j,x=p[i]-center[0],y=p[i+1]-center[1],zz=p[i+2]-center[2];
   X[j]=dx+unit*(x*ax+y*ay+zz*az);Y[j]=dy-unit*(x*bx+y*by+zz*bz);Z[j]=x*cx+y*cy+zz*cz;
   let k=(j%size)*3,nx=normal[k],ny=normal[k+1],nz=normal[k+2];
   let d=nx*cx+ny*cy+nz*cz,light=(d<0?-1:1)*(-.32*(nx*ax+ny*ay+nz*az)+.41*(nx*bx+ny*by+nz*bz)+.86*d);
   shade[j]=.79+.265*Math.max(0,light)+.036*Math.pow(Math.max(0,light),14)
  }
  const layers=isTile&&layerConfig(doc),ink=isTile?parseInt(reliefInk(doc).slice(1),16):value;
  let box=isTile?boardBounds(doc):{l:0,r:0,b:0,t:0};
  for(let tx=box.l;tx<=box.r;tx++)for(let ty=box.b;ty<=box.t;ty++){
   let dz=0;
   if(isTile){
    if(!plateCell(doc,tx,ty)||closedCell(doc,tx,ty)!==(isTile===2))continue;
    const printed=plateTint(doc,tx,ty),tintValue=printed?ink:value;
    if(layers)dz=(layerHeight(layers,printed?layers.flower:layers.base)-tile.mm)/PITCH;
    r=tintValue>>16;g=tintValue>>8&255;b=tintValue&255
   }
   const sx=(ax*tx+ay*ty)*unit,sy=-(bx*tx+by*ty)*unit,sz=cx*tx+cy*ty;
   if(isTile&&(X[0]+sx< -unit*2||X[0]+sx>w+unit*2||Y[0]+sy< -unit*2||Y[0]+sy>h+unit*2))continue;
   for(let i=0;i<size*2;i++){
    const rise=i<size?dz:0;
    px[i]=X[i]+sx+unit*az*rise;py[i]=Y[i]+sy-unit*bz*rise;pz[i]=Z[i]+sz+cz*rise
   }
   for(let i=0;i<tr.length;i+=3){
    let a=tr[i],b=tr[i+1],c=tr[i+2];
    if(!isTile||cz>=0)face(a,b,c,0);
    if(!isTile||cz<0)face(a+size,b+size,c+size,0)
   }
   for(let i=0;i<edge.length;i+=2){
    const a=edge[i],b=edge[i+1];const lum=.65+.13*Math.abs(px[a]-px[b])/(Math.hypot(px[a]-px[b],py[a]-py[b])+.001);
    face(a,b,b+size,lum);face(b+size,a+size,a,lum)
   }
   if(isTile){
    for(const [u,v] of [[0,1],[1,1],[1,0],[0,0]]){
     const nx=tx+(u===v?(u?1:-1):0),ny=ty+(u!==v?(u?1:-1):0);
     if(withinPlate(doc,[nx,ny])){
      if(!layers||dz<0||layerHeight(layers,plateTint(doc,nx,ny)?layers.flower:layers.base)>=tile.mm)continue
     }
     const corners=[];for(let j=0;j<size;j++)if(Math.abs(p[3*j+(u===v?0:1)]-(u?.5:-.5))<.001)corners.push(j);
     if(corners.length>=2){const j=u===v?1:0;corners.sort((a,b)=>p[3*a+j]-p[3*b+j]);let a=corners[0],b=corners.at(-1);face(a,b,b+size,.73);face(b+size,a+size,a,.73)}
    }
   }
  }
 }
 if(tile)piece(tile,doc.board,1,true);
 if(tile?.solid)piece(tile.solid,doc.board,1,2);
 const ordered=pieces.map(o=>{const p=o.p;let z=0;for(let k=0;k<p.length;k+=3)z+=cx*p[k]+cy*p[k+1]+cz*p[k+2];return [o,z/p.length]});
 ordered.sort((a,b)=>a[1]-b[1]);
 for(const [obj] of ordered){let o=geo.get(obj.id);piece(obj,o.color,o.alpha??doc.alpha??1)}
 // Local occlusion and a narrow highlight along the visible cut edge.
 if(!opt.fast){
  const near=Math.max(1,Math.ceil(unit*.05)),far=Math.max(2,Math.ceil(unit*.18)),rad=Math.min(near,3);
  for(let i=w*rad+rad;i<N-w*rad-rad;i++){
   if(owner[i]<0)continue;
   const orig=pixels[i],Z=z[i]+.048;let mult=1;
   if(z[i-w*rad]<Z-.105||z[i-rad]<Z-.105)mult=1.082;
   if(z[i+w*rad]<Z-.11||z[i+rad]<Z-.11)mult*=.91;
   if(z[i-near*w]>Z)mult*=.92;if(z[i-near]>Z)mult*=.94;
   if(z[i-far*w-far]>Z+.16)mult*=.91;
   if(mult!==1)pixels[i]=(orig&0xff000000)|(Math.min(255,(orig>>16&255)*mult)<<16)|(Math.min(255,(orig>>8&255)*mult)<<8)|Math.min(255,(orig&255)*mult)
  }
 }
 if(opt.studio)opt.studio(mem);
 ctx.setTransform(1,0,0,1,0,0);ctx.putImageData(mem.img,0,0);
 if(opt.bg){ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle=opt.bg;ctx.fillRect(0,0,w,h);ctx.restore()}
 return {geo,dx,dy,unit,guidePixel(x,y){
  x-=center[0];y-=center[1];
  return [dx+unit*(x*ax+y*ay-center[2]*az),dy-unit*(x*bx+y*by-center[2]*bz)]
 },portPixel(o,j){
  const t=portFractions(o)[j],p=o.coord(t,portOffset(o,j));
  const x=p[0]-center[0],y=p[1]-center[1],zz=p[2]+clearance.get(o.id)(t)-center[2];
  return [dx+unit*(x*ax+y*ay+zz*az),dy-unit*(x*bx+y*by+zz*bz)]
 },hit(x,y){return geo.get(owner[Math.floor(y)*w+Math.floor(x)])}}
}
