'use strict';
// Closed, section-based dress form. All parts share the same vertical axis,
// camera and depth buffer. The coordinates of the cloth live on the dress.
function dressForm(){
 const scene=[],tau=Math.PI*2;
 const porcelain=[241,231,220],silk=[226,224,234];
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
 function loft(rows,n=36,col=porcelain,modify=null,cloth=false){
  const points=[],faces=[],stride=n+1;
  let heights=[];
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1][0],b=rows[i][0],steps=Math.max(2,Math.ceil((b-a)/(cloth?12:20)));
   for(let j=0;j<steps;j++)heights.push(a+(b-a)*j/steps)
  }
  heights.push(rows.at(-1)[0]);
  for(let y of heights){
   const [x,z,w,h]=profile(rows,y);
   for(let j=0;j<=n;j++){
    const angle=(j/n-.5)*tau,s=Math.sin(angle),c=Math.cos(angle);
    const p=[x+w*s,y,z+h*c,angle*(w+h)/2,y];
    if(modify)modify(p,s,c,angle,y);
    points.push(p)
   }
  }
  for(let i=0;i<heights.length;i++)for(let j=0;j<=n;j++){
   const k=i*stride+j,a=points[k-(j===0?1-n:1)],b=points[k+(j===n?1-n:1)];
   const d=points[i?k-stride:k],e=points[i<heights.length-1?k+stride:k];
   const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=e[0]-d[0],v=e[1]-d[1],w=e[2]-d[2];
   const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,mag=Math.hypot(nx,ny,nz)||1;
   points[k].push(nx/mag,ny/mag,nz/mag);
   if(j&&i)faces.push(k-stride-1,k-stride,k,k-stride-1,k,k-1)
  }
  scene.push({points,faces,col,cloth,n})
 }
 const body=[[245,0,1,49,44],[256,0,1,78,56],[271,0,2,113,63],[292,0,3,111,67],[330,0,5,108,78],[369,0,9,115,94],[393,0,8,114,92],[428,0,3,104,78],[475,0,0,93,70],[509,0,0,89,68],[534,0,-2,93,74],[598,0,-7,117,95],[655,0,-8,132,106],[760,0,-4,149,119],[914,0,0,163,135],[1068,0,2,182,158],[1082,0,2,184,160]];
 const bell=(x,a,b)=>Math.exp(-((x-a)**2)/(b*b));
 function sculpt(p,s,c,a,y){
  const skirt=clamp((y-615)/470,0,1);
  const wave=skirt*skirt*(3.8*Math.cos(12*a+.4)+2.3*Math.cos(19*a-.2));
  p[0]+=wave*s;p[2]+=wave*c;
  p[1]+=skirt*wave*.6;
  if(c>0){
   p[1]+=27*bell(y,245,30)*c**3;
   p[2]+=bell(y,375,48)*(12*bell(Math.abs(p[0]),51,36)-3.4*bell(p[0],0,19))*c;
  }
  p[4]=p[1]
 }
 loft(body,112,silk,sculpt,true);
 // Neck and shoulder bridge with a clean crew neckline.
 loft([[143,0,-6,28,27],[182,0,-5,38,36],[218,0,-7,37,37],[241,0,-4,44,41],[254,0,0,58,47],[270,0,0,101,54],[282,0,-1,123,56],[305,0,-2,113,50],[318,0,-2,75,40]],56);
 // Sculpted, matte display head with brow, cheek, nose, lips and chin.
 loft([[26,0,-7,2,2],[30,0,-8,25,32],[43,0,-9,49,58],[66,0,-6,63,75],[91,0,-4,66,79],[119,0,-1,64,75],[138,0,2,61,69],[163,0,8,54,59],[181,0,18,46,49],[199,0,32,32,36],[210,0,48,16,20],[213,0,51,1,2]],72,porcelain,(p,s,c,a,y)=>{
  if(c<=0)return;
  const x=Math.abs(p[0]);
  p[2]+=c*(3*bell(x,26,22)*bell(y,113,8)-5*bell(x,24,15)*bell(y,128,8)+4*bell(x,30,18)*bell(y,143,13)+11*bell(x,0,8)*bell(y,140,19)+10*bell(x,0,12)*bell(y,151,6)+4*bell(x,0,19)*bell(y,171,4)+3*bell(x,0,14)*bell(y,179,4))
 });
 for(const sign of [-1,1]){
  const pair=(rows,n)=>loft(rows.map(([y,x,z,w,h])=>[y,x*sign,z,w,h]),n);
  pair([[113,62,-4,1,1],[122,63,-4,6,11],[141,62,-4,6,11],[153,59,-5,2,4]],18);
  pair([[270,114,1,2,4],[277,121,0,21,27],[297,125,-1,31,39],[333,129,-3,33,41],[408,134,-7,26,34],[478,138,-14,24,28],[503,143,-12,24,27],[550,154,-9,28,30],[601,165,-2,24,25],[687,179,14,15,17],[712,181,14,15,16],[733,178,12,18,22],[763,175,9,19,25],[788,175,6,17,24],[799,175,5,10,19]],36);
  pair([[729,170,23,8,9],[747,164,27,8,9],[773,160,35,7,8],[791,161,38,6,6],[796,162,38,1,1]],18);
  for(let j=0;j<4;j++){
   const x=176+(j-1.5)*7,z=19-j*10,last=851-[8,0,5,17][j];
   pair([[770,175+(x-176)*.55,z*.48,4,5],[794,x,z*.75,5.8,6],[last-18,x-3,z+2,5,5.6],[last-4,x-9,z+6,4,4],[last,x-11,z+7,.8,.9]],14)
  }
  pair([[810,67,0,65,76],[948,66,6,52,61],[1022,66,8,43,49],[1054,67,7,43,46],[1100,68,0,40,43],[1180,70,-6,43,48],[1240,69,-9,37,42],[1340,66,-13,24,29],[1392,65,-12,20,25],[1424,65,-10,23,30],[1438,65,-6,24,35],[1452,65,14,25,53],[1467,65,34,31,75],[1480,65,42,35,85],[1492,65,43,33,82],[1496,65,42,27,77]],40)
 }
 function surface(y,a){
  const [,z,w,h]=profile(body,y),s=Math.sin(a),c=Math.cos(a);
  const p=[w*s,y,z+h*c,0,y];sculpt(p,s,c,a,y);return p
 }
 function origin(cfg){
  const [,,w,h]=profile(body,cfg.y),u=cfg.x-506;
  return (w+h)*.5*Math.asin(clamp(u/w,-1,1))+(Math.abs(u)>w?u-Math.sign(u)*w:0)
 }
 return {scene,at:y=>profile(body,y),surface,origin}
}
function formViewer(form=dressForm()){
 const buffer=document.createElement('canvas'),g=buffer.getContext('2d');
 let texture,source,tw,th,pix,depth,frame;
 const sample=document.createElement('canvas'),sc=sample.getContext('2d',{willReadFrequently:true});
 function update(tile){
  source=tile;tw=0
 }
 function prefilter(w,h){
  w=Math.min(source.width,Math.ceil(w));h=Math.min(source.height,Math.ceil(h));
  if(w===tw&&h===th)return;
  tw=sample.width=w;th=sample.height=h;
  sc.imageSmoothingQuality='high';sc.drawImage(source,0,0,w,h);
  texture=sc.getImageData(0,0,w,h).data
 }
 function draw(ctx,v,cfg,sw,sh,quick){
  const W=quick?456:1440,H=W*1.5;
  if(buffer.width!==W){
   buffer.width=W;buffer.height=H;
   frame=g.createImageData(W,H);pix=frame.data;depth=new Float32Array(W*H)
  }
  depth.fill(-1e6);
  const zoom=W/v.width,cs=Math.cos(cfg.yaw),sn=Math.sin(cfg.yaw),a=cfg.rotation*Math.PI/180,C=Math.cos(a),S=Math.sin(a);
  const origin=form.origin(cfg);
  const rep=cfg.repeat;
  prefilter(sw*zoom*1.1,sh*zoom*1.1);
  const floorY=(1496-v.y)*zoom,centerX=(506-v.x)*zoom;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const k=(y*W+x)*4,gray=231-13*((x/W-.36)**2+(y/H-.36)**2)-34*Math.exp(-(((x-centerX)/(.197*W))**2+((y-floorY)/(.019*H))**2));
   pix[k]=gray;pix[k+1]=gray;pix[k+2]=gray+6;pix[k+3]=255
  }
  for(const {points,faces,col,cloth,n} of form.scene){
   const verts=new Float32Array(points.length*6);
   // Repeat on a front panel and a back panel, with joins at the side seams.
   const rear=cloth&&rep?new Float32Array(verts.length):null;
   let j=0;
   for(const [x,y,z,u,vv,nx,ny,nz] of points){
    const X=x*cs+z*sn,Z=z*cs-x*sn,NX=nx*cs+nz*sn,NZ=nz*cs-nx*sn;
    const diffuse=Math.max(0,.72*NZ-.49*NX-.49*ny);
    let light=.70+.295*diffuse+.062*NZ+.035*Math.max(0,-ny);
    if(cloth){
     light-=.027+.06*Math.exp(-(((y-418)/31)**2))+.035*Math.exp(-(((y-509)/15)**2))
    }else if(y>1040&&y<1150)light-=.16*Math.exp(-(((y-1076)/37)**2));
    verts[j++]=centerX+X*zoom;verts[j++]=(y-v.y)*zoom;verts[j++]=Z;
    verts[j++]=.5+((u-origin)*C+(vv-cfg.y)*S)/sw;
    verts[j++]=.5+((vv-cfg.y)*C-(u-origin)*S)/sh;
    verts[j++]=light;
    if(rear){
     const theta=(((j/6-1)%(n+1))/n-.5)*Math.PI*2;
     const u2=theta?u-Math.PI*u/Math.abs(theta):0;
     rear[j-3]=.5+((u2-origin)*C+(vv-cfg.y)*S)/sw;
     rear[j-2]=.5+((vv-cfg.y)*C-(u2-origin)*S)/sh
    }
   }
   for(let q=0;q<faces.length;q+=3){
    const i=faces[q]*6,k=faces[q+1]*6,h=faces[q+2]*6;
    const X=verts[i],Y=verts[i+1],ux=verts[k]-X,uy=verts[k+1]-Y,vx=verts[h]-X,vy=verts[h+1]-Y;
    const den=ux*vy-uy*vx;if(den<.00001)continue;
    const left=Math.max(0,Math.ceil(Math.min(X,verts[k],verts[h]))),right=Math.min(W-1,Math.floor(Math.max(X,verts[k],verts[h])));
    const top=Math.max(0,Math.ceil(Math.min(Y,verts[k+1],verts[h+1]))),bottom=Math.min(H-1,Math.floor(Math.max(Y,verts[k+1],verts[h+1])));
    if(right<left||bottom<top)continue;
    const da=vy/den,db=-uy/den;
    const uv=rear&&Math.abs(((i/6)%(n+1)+.5)/n-.5)>.25?rear:verts;
    for(let y=top;y<=bottom;y++){
     let aa=da*(left-X)-vx*(y-Y)/den,bb=db*(left-X)+ux*(y-Y)/den;
     for(let x=left;x<=right;x++,aa+=da,bb+=db){
      const cc=1-aa-bb;if(aa<-.00001||bb<-.00001||cc<-.00001)continue;
      const pos=y*W+x,z=cc*verts[i+2]+aa*verts[k+2]+bb*verts[h+2];
      if(z<depth[pos])continue;
      depth[pos]=z;const p=4*pos;
      let r=col[0],g=col[1],b=col[2];
      if(cloth){
       let u=cc*uv[i+3]+aa*uv[k+3]+bb*uv[h+3],v=cc*uv[i+4]+aa*uv[k+4]+bb*uv[h+4];
       if(rep){u-=Math.floor(u);v-=Math.floor(v)}
       if(u>=0&&v>=0&&u<1&&v<1){
        const index=4*(Math.floor(v*th)*tw+Math.floor(u*tw)),alpha=texture[index+3]/255;
        // A short contact shadow on the lining makes the perforations legible.
        const shade=1-.32*(1-alpha)*(texture[Math.max(0,index-4*(tw+1))+3]/255);
        r*=shade;g*=shade;b*=shade;
        r+=(texture[index]-r)*alpha;g+=(texture[index+1]-g)*alpha;b+=(texture[index+2]-b)*alpha
       }
      }
      const gain=cc*verts[i+5]+aa*verts[k+5]+bb*verts[h+5];
      pix[p]=r*gain;pix[p+1]=g*gain;pix[p+2]=b*gain
     }
    }
   }
  }
  g.putImageData(frame,0,0);ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingQuality=quick?"low":"high";ctx.drawImage(buffer,0,0,ctx.canvas.width,ctx.canvas.height)
 }
 return {draw,update}
}
