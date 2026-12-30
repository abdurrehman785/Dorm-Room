// The room itself: materials, furniture and every object. Metres.
// Door wall z=0, window wall z=L, wardrobe wall x=0, desk wall x=W (W2 behind the bed).
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as B from './belongings.js';
import {corridor} from './corridor.js';
let atlasNow=0;export const setAtlas=a=>atlasNow=a;

export const W=3.1, W2=3.28, L=3.8, H=3.25, STEP=1.64;
export const scene=new THREE.Scene();
export const meshes=[], items=[], colliders=[], refs={};

let seed=7;export const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const rr=(a,b)=>a+rnd()*(b-a);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

/* ---------------- textures ---------------- */
const loader=new THREE.TextureLoader(), pending=[];
export function photo(name,{rx=1,ry=1,mirror=false}={}){
  let done;pending.push(new Promise((ok,fail)=>done={ok,fail}));
  const t=loader.load(`./tex/${name}.jpg`,()=>done.ok(),undefined,done.fail);
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.repeat.set(rx,ry);
  t.wrapS=t.wrapT=mirror?THREE.MirroredRepeatWrapping:THREE.RepeatWrapping;
  return t;
}
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c;}
export function ctex(w,h,draw,srgb=true){const t=new THREE.CanvasTexture(canvas(w,h,draw));if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
/* tileable height noise turned into a normal map */
function noiseNormal(size,cells,strength,weaveMix=0){
  const g=Array.from({length:cells*cells},rnd);
  const at=(x,y)=>g[((y%cells+cells)%cells)*cells+((x%cells+cells)%cells)];
  const h=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const fx=x/size*cells,fy=y/size*cells,ix=fx|0,iy=fy|0,u=fx-ix,v=fy-iy;
    let n=(at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;
    if(weaveMix)n=n*(1-weaveMix)+weaveMix*((x%4<2)!==(y%4<2)?1:0);
    h[y*size+x]=n+rnd()*.15;
  }
  return ctex(size,size,(c)=>{const im=c.createImageData(size,size),H=(x,y)=>h[((y+size)%size)*size+((x+size)%size)];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const n=V((H(x-1,y)-H(x+1,y))*strength,(H(x,y+1)-H(x,y-1))*strength,1).normalize(),i=(y*size+x)*4;
      im.data.set([n.x*127+128,n.y*127+128,n.z*127+128,255],i);}
    c.putImageData(im,0,0);},false);
}
const nPlaster=noiseNormal(256,48,1.1), nFabric=noiseNormal(256,64,1.6,.6), nTerry=noiseNormal(256,96,3.2), nLeather=noiseNormal(256,64,1.3), nWrinkle=noiseNormal(256,10,7);
const rep=(t,x,y)=>{const c=t.clone();c.repeat.set(x,y);c.needsUpdate=true;return c;};

/* ---------------- materials ---------------- */
const S=(o)=>new THREE.MeshStandardMaterial(o);
export const paint=(color,roughness=.85,ns=.35)=>S({color,roughness,normalMap:rep(nPlaster,3,3),normalScale:new THREE.Vector2(ns,ns)});
export const fabric=(color,{map=null,n=nFabric,nr=4,ns=.6}={})=>S({color,map,roughness:.96,normalMap:rep(n,nr,nr),normalScale:new THREE.Vector2(ns,ns)});
export const plastic=(color,roughness=.42)=>S({color,roughness});
export const metalM=(color,roughness=.32)=>S({color,metalness:1,roughness});

const wallTex=ctex(1024,1024,(g,w,h)=>{
  g.fillStyle='#e9e6d4';g.fillRect(0,0,w,h);
  for(let i=0;i<260;i++){const x=rnd()*w,y=rnd()*h,r=rr(20,150),gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,rnd()<.5?'rgba(120,108,80,.028)':'rgba(255,255,250,.03)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}
  for(let i=0;i<60;i++){g.strokeStyle=`rgba(90,80,62,${rr(.04,.13)})`;g.lineWidth=rr(.5,1.6);const x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+rr(-14,14),y+rr(-5,5));g.stroke();}
});
function plankTex(){   // 1.6 m x 1.9 m of narrow laminate strips
  return (t=>{t.repeat.set(W2/1.6,L/1.9);return t;})(ctex(1024,1216,(g,w,h)=>{
    const tones=['#6a3d24','#7a4a2c','#5a321f','#83542f','#4a291a','#714226','#8a5c37','#62361f'],pw=w/13;
    for(let i=0;i<13;i++){let y=-rr(0,500);
      while(y<h){const len=rr(260,620),base=tones[rnd()*8|0];
        for(const off of[0,-h]){g.save();g.beginPath();g.rect(i*pw,y+off,pw,len);g.clip();g.fillStyle=base;g.fillRect(i*pw,y+off,pw,len);
          let s=seed;
          for(let k=0;k<46;k++){g.strokeStyle=rnd()<.62?`rgba(30,12,4,${rr(.05,.2)})`:`rgba(190,130,80,${rr(.03,.13)})`;g.lineWidth=rr(.6,3.4);
            const x=i*pw+rr(0,pw);g.beginPath();g.moveTo(x,y+off);g.bezierCurveTo(x+rr(-12,12),y+off+len*.33,x+rr(-12,12),y+off+len*.66,x+rr(-7,7),y+off+len);g.stroke();}
          g.fillStyle='rgba(15,6,2,.6)';g.fillRect(i*pw,y+off,pw,1.6);g.restore();if(off===0)seed=s;}
        y+=len;}
      g.fillStyle='rgba(15,6,2,.55)';g.fillRect(i*pw,0,1.6,h);}
  }));
}
export const M={
  wall:S({map:wallTex,roughness:.9,normalMap:rep(nPlaster,4,4),normalScale:new THREE.Vector2(.3,.3)}),
  ceiling:paint(0xe3e4e6,.95),
  wood:S({map:photo('wood',{mirror:true}),roughness:.34,color:0xf2e6da}),
  dwood:S({map:photo('dwood',{mirror:true}),roughness:.5,color:0xb9a79c}),
  deskwood:S({map:photo('wood',{mirror:true}),roughness:.24,color:0xffead2}),
  floor:S({map:plankTex(),roughness:.26}),
  door:S({map:photo('door',{mirror:true}),roughness:.3,color:0xfff0e0}),
  cream:paint(0xd6d2c0,.48,.15),
  white:plastic(0xe2e2dc,.4), black:plastic(0x141416,.55), gloss:plastic(0x0b0c0e,.12), dark:plastic(0x222428,.45),
  metal:metalM(0xc9ccd0,.3), brass:metalM(0x8d8170,.38), steel:metalM(0xd4d6d8,.18),
};

/* ---------------- builders ---------------- */
function boxUV(g,scale,axis){   // world-sized texture coordinates, grain along "axis"
  const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const a=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))],d=a.indexOf(Math.max(...a));
    const q=[p.getX(i),p.getY(i),p.getZ(i)],ax=[0,1,2].filter(k=>k!==d);
    const v=ax.includes(axis)?axis:ax[1], u=ax.find(k=>k!==v);
    uv.setXY(i,q[u]/scale+d*.37,q[v]/(scale*2)+d*.21);
  }
}
export function add(mesh,parent=scene,opt={}){
  parent.add(mesh);
  const g=mesh.geometry;g.computeBoundingBox();
  const s=g.boundingBox.getSize(V(0,0,0));
  let it=parent;while(it&&!it.userData.item)it=it.parent;
  const loose=!!(it&&it.userData.item.pick);
  mesh.userData.bake=opt.bake!==false&&!loose&&!mesh.material.transparent&&Math.max(s.x,s.y,s.z)>.075;
  mesh.userData.atlas=atlasNow;
  mesh.userData.occlude=opt.occlude!==false&&!loose&&!mesh.material.transparent;
  mesh.userData.item=it?it.userData.item:null;
  meshes.push(mesh);return mesh;
}
export function box(w,h,d,mat,x,y,z,o={}){
  const r=Math.min(o.r??.004,w/2.2,h/2.2,d/2.2);
  const g=new RoundedBoxGeometry(w,h,d,o.r>.012?4:1,r);
  if([M.wood,M.dwood,M.deskwood,M.door].includes(mat)){const dims=[w,h,d];boxUV(g,.55,dims.indexOf(Math.max(...dims)));}
  const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.set(o.rx||0,o.ry||0,o.rz||0);
  return add(m,o.p,o);
}
export function cyl(r1,r2,h,mat,x,y,z,o={}){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,o.s??36,1,!!o.open),mat);
  m.position.set(x,y,z);m.rotation.set(o.rx||0,0,o.rz||0);return add(m,o.p,o);
}
export function lathe(profile,mat,x,y,z,o={}){
  const g=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),o.s??40);
  const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);return add(m,o.p,o);
}
export function tube(pts,r,mat,p,o={}){
  const c=new THREE.CatmullRomCurve3(pts.map(a=>V(...a)));
  return add(new THREE.Mesh(new THREE.TubeGeometry(c,pts.length*16,r,9),mat),p,o);
}
export function group(x=0,y=0,z=0,ry=0,p=scene){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g;}
/* a thing the player can point at */
export function item(name,info={},p=scene){
  const g=new THREE.Group();p.add(g);g.userData.item={name,group:g,...info};items.push(g.userData.item);return g;
}
/* move a group's origin to a point without moving its contents */
export function origin(g,x,y,z){const d=V(x,y,z).sub(g.position);g.position.add(d);for(const c of g.children)c.position.sub(d);}
function centre(g){const b=new THREE.Box3().setFromObject(g);const c=b.getCenter(V(0,0,0));origin(g,c.x,c.y,c.z);g.userData.item.size=b.getSize(V(0,0,0));}
const solid=(x0,x1,z0,z1)=>colliders.push([x0,x1,z0,z1]);

const blobTex=ctex(128,128,g=>{g.filter='blur(13px)';g.fillStyle='#000';g.fillRect(28,28,72,72);});
function blob(x,y,z,w,d,a=.45){const m=new THREE.Mesh(new THREE.PlaneGeometry(w*1.6,d*1.6),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:a,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,y+.002,z);scene.add(m);return m;}
export function pickable(g,info={}){centre(g);const it=g.userData.item;it.home={p:g.position.clone(),q:g.quaternion.clone()};
  if(info.shadow!==false)it.shadow=blob(g.position.x,g.position.y-it.size.y/2,g.position.z,it.size.x,it.size.z,.38);}

/* lumpy cushion */
export function soft(w,h,d,mat,x,y,z,{ry=0,puff=1,wr=0,p}={}){
  const g=new THREE.BoxGeometry(w,h,d,40,8,40),a=g.attributes.position;
  const k1=rr(0,6),k2=rr(0,6);
  for(let i=0;i<a.count;i++){
    const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i),u=X/(w/2),v=Z/(d/2);
    const k=1-puff*.9*Math.max(u*u*u*u,v*v*v*v)**1.4;
    const n=wr*(Math.sin(X*23+Z*13+k1)*.6+Math.sin(Z*37-X*9+k2)*.4)+.004*Math.sin((u*u+v*v)*9+X*40)*puff;
    a.setXYZ(i,X*(1-.07*puff*v*v)+n*.4,(Y*Math.max(.08,k))+(Y>0?n:0),Z*(1-.07*puff*u*u)+n*.4);
  }
  g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.rotation.y=ry;return add(m,p);
}

/* cloth dropped onto boxes and a floor height, settled with a small particle simulation */
function cloth({w,d,nx=34,nz=34,x,y,z,ry=0,mat,floor,boxes=[],crumple=.05,squash=1,p,thick=.006,iters=260,folds=0}){
  const N=(nx+1)*(nz+1),pos=[],prev=[],cons=[];
  const c=Math.cos(ry),s=Math.sin(ry),f1=rr(8,14),f2=rr(14,22),ph=rr(0,6);
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const u=(i/nx-.5)*w,v=(j/nz-.5)*d;
    const cu=u*squash+crumple*Math.sin(v*f1+ph),cv=v*squash+crumple*Math.sin(u*f2);
    const P=V(x+c*cu+s*cv,y+crumple*(Math.sin(u*f2+v*f1)+1)+rr(0,.01),z-s*cu+c*cv);
    pos.push(P);prev.push(P.clone());
  }
  const id=(i,j)=>j*(nx+1)+i,link=(a,b,len,k)=>cons.push([a,b,len,k]);
  const dx=w/nx,dz=d/nz;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    if(i<nx)link(id(i,j),id(i+1,j),dx,1);if(j<nz)link(id(i,j),id(i,j+1),dz,1);
    if(i<nx&&j<nz){link(id(i,j),id(i+1,j+1),Math.hypot(dx,dz),.5);link(id(i+1,j),id(i,j+1),Math.hypot(dx,dz),.5);}
    if(i<nx-1)link(id(i,j),id(i+2,j),2*dx,.08);if(j<nz-1)link(id(i,j),id(i,j+2),2*dz,.08);
  }
  const t=V(0,0,0);
  for(let n=0;n<iters;n++){
    for(let i=0;i<N;i++){const P=pos[i],Q=prev[i];t.copy(P);P.addScaledVector(Q.sub(P),-.9);P.y-=.0007;Q.copy(t);}
    for(let k=0;k<4;k++)for(const[a,b,len,st]of cons){
      t.subVectors(pos[b],pos[a]);const l=t.length()||1e-6,e=(l-len)/l*.5*st;
      pos[a].addScaledVector(t,e);pos[b].addScaledVector(t,-e);}
    for(let i=0;i<N;i++){const P=pos[i];let hit=false;
      if(P.y<floor+thick){P.y=floor+thick;hit=true;}
      for(const[x0,x1,y0,y1,z0,z1]of boxes){
        if(P.x>x0&&P.x<x1&&P.y>y0&&P.y<y1&&P.z>z0&&P.z<z1){
          const o=[P.x-x0,x1-P.x,y1-P.y,P.z-z0,z1-P.z],m=o.indexOf(Math.min(...o));
          if(m===0)P.x=x0;else if(m===1)P.x=x1;else if(m===2)P.y=y1;else if(m===3)P.z=z0;else P.z=z1;hit=true;}}
      if(hit)prev[i].lerp(P,.8);}
  }
  if(folds){const k1=rr(0,6),k2=rr(0,6);
    for(const P of pos){const a=Math.sin(P.x*27+P.z*11+k1+1.6*Math.sin(P.z*19)),b=Math.sin(P.z*33-P.x*17+k2+1.3*Math.sin(P.x*23));
      P.y+=folds*((1-Math.abs(a))**2+.6*(1-Math.abs(b))**2);}}
  const g=new THREE.PlaneGeometry(w,d,nx,nz),a=g.attributes.position;
  pos.forEach((P,i)=>a.setXYZ(i,P.x,P.y,P.z));g.computeVertexNormals();
  mat.side=THREE.DoubleSide;return add(new THREE.Mesh(g,mat),p,{occlude:true});
}

function drape(w,pts,mat,p){      // cloth following a side profile [z,y]
  const c=new THREE.CatmullRomCurve3(pts.map(([z,y])=>V(0,y,z)),false,'centripetal');
  const g=new THREE.PlaneGeometry(w,1,30,56),a=g.attributes.position;
  for(let i=0;i<a.count;i++){const u=a.getX(i),t=Math.min(1,Math.max(0,.5-a.getY(i))),q=c.getPoint(t),hang=Math.abs(t-.45)*2;
    const f=(.008*Math.sin(u*44+t*5)+.004*Math.sin(t*31+u*17))*hang;
    a.setXYZ(i,u*(1+.04*Math.sin(t*9)),q.y+.006*Math.sin(u*23)*hang,q.z+f);}
  g.computeVertexNormals();mat.side=THREE.DoubleSide;return add(new THREE.Mesh(g,mat),p,{bake:false,occlude:false});
}
export function footShape(w,l){const s=new THREE.Shape();s.moveTo(0,-l/2);s.bezierCurveTo(w*.62,-l/2,w*.55,-l*.1,w*.42,l*.05);s.bezierCurveTo(w*.62,l*.3,w*.45,l/2,0,l/2);s.bezierCurveTo(-w*.5,l/2,-w*.6,l*.28,-w*.45,l*.05);s.bezierCurveTo(-w*.5,-l*.2,-w*.55,-l/2,0,-l/2);return s;}
export function build(){
/* ================= shell ================= */
const shell=item('');refs.shell=shell;refs.wrinkle=nWrinkle;refs.terry=nTerry;
const wallBox=(w,h,d,x,y,z)=>box(w,h,d,M.wall,x,y,z,{r:0,p:shell});
{const g=new THREE.PlaneGeometry(W2,L),m=new THREE.Mesh(g,M.floor);m.rotation.x=-Math.PI/2;m.position.set(W2/2,0,L/2);add(m,shell,{occlude:true});}
box(W2+.6,.1,L+.4,M.ceiling,W2/2,H+.05,L/2,{r:0,p:shell});
// wardrobe wall (with the cupboard recess)
wallBox(.6,H,L-1.69+.05,-.3,H/2,(1.69+L)/2+.025);
wallBox(.1,H,1.74,-.62,H/2,.82);wallBox(.6,H-3.1,1.66,-.3,(H+3.1)/2,.87);wallBox(.6,H,.09,-.3,H/2,-.005);
// door wall with the doorway x .185..1.135
wallBox(.185,H,.1,.0925,H/2,-.05);wallBox(W2+.1-1.135,H,.1,(1.135+W2+.1)/2,H/2,-.05);wallBox(.95,H-2.17,.1,.66,(H+2.17)/2,-.05);
// desk wall
box(.3,H,STEP+.1,M.wall,W+.15,H/2,STEP/2-.05,{r:.008,p:shell});
wallBox(.1,H,L-STEP,W2+.05,H/2,(STEP+L)/2);
// window wall with the white doorway x .13..0.99
wallBox(.13,H,.1,.065,H/2,L+.05);wallBox(W2+.1-.99,H,.1,(.99+W2+.1)/2,H/2,L+.05);wallBox(.86,H-2.22,.1,.56,(H+2.22)/2,L+.05);
for(const[w,d,x,z]of[[1.9,.014,2.2,L-.007],[.014,.73,.007,3.41],[.014,L-STEP,W2-.007,(STEP+L)/2],[1.9,.014,2.13,.007]])box(w,.075,d,M.cream,x,.038,z,{p:shell,bake:false});
/* ================= entrance door ================= */
const jamb=S({map:photo('wood',{mirror:true}),color:0xffdcae,roughness:.3});
for(const x of[.155,1.165])box(.06,2.2,.05,jamb,x,1.1,.015,{p:shell});
box(1.07,.06,.05,jamb,.66,2.2,.015,{p:shell});
for(const x of[.19,1.13]){box(.012,2.17,.076,jamb,x,1.085,-.062,{p:shell,bake:false});}
box(.015,.09,.028,M.steel,1.123,1.02,-.03,{p:shell,bake:false});
const door=item('Entrance door',{desc:'Wooden room door with coat hooks, round knob and latch.'});
box(.945,2.16,.042,M.door,.66,1.08,.0,{p:door});
box(.94,2.15,.004,S({map:photo('door',{mirror:true}),roughness:.3,color:0xfff0e0}),.66,1.08,-.0235,{p:door,bake:false,occlude:false});
box(.006,.2,.03,M.brass,1.134,1.03,0,{p:door,bake:false});
for(const s of[-1,1]){cyl(.03,.03,.012,M.steel,1.04,1.02,s*.028,{p:door,rx:Math.PI/2});
  const k=lathe([[0,0],[.014,0],[.012,.02],[.028,.032],[.031,.048],[.022,.062],[0,.066]],M.steel,1.04,1.02,s*.03,{p:door});k.rotation.x=s*Math.PI/2;}
box(.15,.022,.014,M.metal,1.04,1.6,.03,{p:door});box(.02,.05,.012,M.metal,1.06,1.6,.04,{p:door});
box(.065,.085,.008,M.white,.25,1.72,.025,{p:door});
for(let i=0;i<5;i++){const x=.44+i*.12;box(.022,.05,.008,M.metal,x,1.83,.025,{p:door});
  tube([[x,1.83,.03],[x,1.815,.07],[x,1.835,.09]],.0045,M.metal,door);
  tube([[x,1.845,.028],[x,1.87,.055],[x,1.895,.06]],.0045,M.metal,door);}
/* jackets: draped shells with folds and sleeves */
function jacket(x,top,len,wid,color,z,ry,p){
  const mat=fabric(color,{ns:.9,nr:3});mat.side=THREE.DoubleSide;
  const g=new THREE.CylinderGeometry(1,1,len,48,36,true),a=g.attributes.position,k=rr(0,6);
  for(let i=0;i<a.count;i++){const X=a.getX(i),Z=a.getZ(i),t=.5-a.getY(i)/len,ang=Math.atan2(Z,X);
    const half=t<.16?.035+(wid/2-.035)*Math.sin(t/.16*Math.PI/2):wid/2*(1-.07*Math.sin((t-.16)*3.6));
    const fold=.011*Math.sin(ang*7+k+t*5)*Math.min(1,t*4)+.006*Math.sin(t*31+ang*3+k);
    a.setXYZ(i,X*half+fold+.012*Math.sin(t*9+k),a.getY(i)+.012*Math.sin(ang*3+k)*t,Z*(.028+.035*Math.sin(Math.min(1,t*1.4)*Math.PI))+fold*.8);}
  g.computeVertexNormals();
  const gr=group(x,top-len/2,z,ry,p);add(new THREE.Mesh(g,mat),gr);
  for(const s of[-1,1]){
    const sg=new THREE.CylinderGeometry(.048,.032,len*.78,16,20),b=sg.attributes.position;
    for(let i=0;i<b.count;i++){const t=.5-b.getY(i)/(len*.78),w=1+.18*Math.sin(t*26+k*s);b.setXYZ(i,b.getX(i)*w+.012*Math.sin(t*6+k),b.getY(i),b.getZ(i)*w*.6);}
    sg.computeVertexNormals();const m=new THREE.Mesh(sg,mat);m.position.set(s*wid*.43,-len*.02,.022);m.rotation.z=s*.035;add(m,gr);
  }
  tube([[0,len/2+.05,-.01],[0,len/2+.01,0],[0,len/2-.02,0]],.006,mat,gr);
}
jacket(.66,1.82,1.02,.27,0x17181b,.11,0,door);jacket(.8,1.85,1.05,.25,0x0e0f12,.085,0,door);jacket(.93,1.84,.98,.26,0x1a2031,.13,0,door);
tube([[.855,1.78,.2],[.865,1.4,.205],[.855,1.04,.195]],.009,fabric(0xc4c3bd),door);tube([[.89,1.76,.2],[.905,1.45,.205],[.9,1.1,.19]],.008,fabric(0xa88a45),door);
origin(door,.19,0,0);
door.userData.item.action={label:()=>door.userData.item.open?'close the door':'open the door',kind:'swing',angle:-Math.PI*.4,sound:'door'};
const capG=B.cap();door.add(capG);capG.position.sub(door.position);capG.userData.item.home={p:capG.position.clone(),q:capG.quaternion.clone()};

/* ================= door wall details ================= */
B.clock();
B.cutouts();
const duct=item('Cable duct',{desc:'White surface trunking running down to the desk.'});
box(.03,2.05,.02,M.white,2.3,1.86,.01,{p:duct});
const sticky=item('Sticky notes',{desc:'Three blue sticky notes.'});
for(const x of[1.25,1.37,1.49])box(.078,.078,.0015,paint(0x77c3e2,.9,.1),x,1.28,.002,{p:sticky,rz:rr(-.07,.07)});
const sw=item('Switch board',{desc:'Light switch (left) and fan switch (right).'});
box(.22,.12,.012,M.white,1.44,1.05,.006,{p:sw,r:.005});
const rocker=(x,name,what)=>{const g=item(name,{},sw);box(.04,.062,.012,M.white,x,1.05,.017,{p:g,r:.004});origin(g,x,1.05,.017);g.userData.item.action={label:()=>what.text(),run:()=>what.run(),sound:'click'};return g;};
refs.rockLight=rocker(1.4,'Light switch',{text:()=>refs.state.light?'switch the light off':'switch the light on',run:()=>refs.api.light()});
refs.rockFan=rocker(1.48,'Fan switch',{text:()=>refs.state.fan?'switch the fan off':'switch the fan on',run:()=>refs.api.fan()});

/* ================= built-in wardrobe ================= */
const ward=item('Built-in wardrobe',{desc:'Cream panelled wardrobe, three lower and three upper doors.'});
const inner=paint(0x9d9787,.8);
box(.5,.04,1.66,inner,-.3,.05,.87,{p:ward,bake:false});box(.5,.035,1.66,inner,-.3,2.14,.87,{p:ward,bake:false});box(.5,.03,1.66,inner,-.3,1.82,.87,{p:ward,bake:false});
for(const z of[.04,1.11,1.69])box(.5,3.06,.025,inner,-.3,1.54,z,{p:ward,bake:false});
tube([[-.3,1.68,.06],[-.3,1.68,1.1]],.012,M.metal,ward);
[[0x39404f,.2],[0xd8d5cc,.36],[0x5a2b2b,.52],[0x2f3a33,.7],[0x1d1e22,.88]].forEach(([c,z])=>jacket(-.3,1.66,.85,.34,c,z,Math.PI/2,ward));
[0x6d7a8c,0xb8a98a,0x2c2c30,0x7b4a46].forEach((c,i)=>soft(.34,.07,.42,fabric(c),-.29,.12+i*.066,1.4,{p:ward,puff:.35,wr:.004}));
[0xdcd8cc,0x31435e].forEach((c,i)=>soft(.34,.09,.45,fabric(c),-.29,1.89+i*.085,.5,{p:ward,puff:.4,wr:.005}));
box(.07,.05,1.7,M.cream,.02,2.14,.86,{p:ward});box(.085,.075,1.74,M.cream,.02,3.085,.86,{p:ward});box(.05,.07,1.66,M.cream,.02,.03,.87,{p:ward});
for(const z of[.035,1.71])box(.055,3.08,.04,M.cream,.015,1.54,z,{p:ward});
for(let i=0;i<3;i++){const z0=.06+.535*i,z=z0+.263;
  for(const[y,h,upper]of[[1.09,2.04,false],[2.615,.89,true]]){
    const d=item(upper?'Upper cupboard':'Wardrobe door',{desc:upper?'Top storage cupboard.':'Tall wardrobe door with raised mouldings.'});
    box(.028,h,.525,M.cream,.028,y,z,{p:d});box(.004,h-.02,.5,inner,.011,y,z,{p:d,bake:false,occlude:false});
    for(const[py,ph]of upper?[[y,.69]]:[[y+.48,.84],[y-.47,.88]]){
      for(const s of[-1,1]){box(.014,ph,.024,M.cream,.046,py,z+s*.175,{p:d,r:.006});box(.014,.024,.374,M.cream,.046,py+s*ph/2,z,{p:d,r:.006});}
      box(.01,ph-.09,.27,M.cream,.043,py,z,{p:d,r:.004});}
    const hz=i===1?z-.2:z+.2, hy=upper?2.26:1.1;
    for(const s of[-1,1])cyl(.005,.005,.022,M.steel,.052,hy+s*.04,hz,{rz:Math.PI/2,p:d});
    tube([[.064,hy-.05,hz],[.064,hy+.05,hz]],.006,M.steel,d);
    if(i===0&&!upper)refs.wardrobe0=d;
    const left=i===1; // hinge side
    origin(d,.042,0,left?z0+.525:z0);
    d.userData.item.action={label:()=>(d.userData.item.open?'close':'open')+(upper?' the cupboard':' the wardrobe'),kind:'swing',angle:(left?-1:1)*1.75,sound:'creak'};
  }
}
solid(0,.075,0,1.73);
const gj=B.jacket();
const navyJ=item('Dark jacket',{desc:'Dark jacket hanging behind the green one.'},refs.wardrobe0);
jacket(.095,1.12,.64,.24,0x151a22,.62,Math.PI/2,navyJ);
for(const n of[gj,navyJ]){refs.wardrobe0.add(n);n.position.sub(refs.wardrobe0.position);}
/* ================= shoes ================= */
function sole(w,l,t,mat,p){const m=new THREE.Mesh(new THREE.ExtrudeGeometry(footShape(w,l),{depth:t,bevelEnabled:true,bevelSize:.006,bevelThickness:.005,bevelSegments:3,curveSegments:32}),mat);m.rotation.x=-Math.PI/2;m.position.y=.006;add(m,p);}
B.shoes();B.slides();

/* ================= study desk ================= */
const desk=item('Study desk',{desc:'Warm wooden desk with a drawer and a cupboard underneath.'});
box(.66,.034,1.63,M.deskwood,W-.33,.765,.815,{p:desk,r:.01});
box(.6,.73,.03,M.wood,W-.31,.38,.02,{p:desk});box(.6,.73,.025,M.wood,W-.31,.38,1.19,{p:desk});box(.6,.73,.025,M.wood,W-.31,.38,1.59,{p:desk});
box(.02,.73,.4,M.wood,W-.02,.38,1.39,{p:desk});box(.56,.02,.39,M.dwood,W-.31,.55,1.39,{p:desk,bake:false});box(.56,.02,.39,M.dwood,W-.31,.06,1.39,{p:desk});
box(.02,.4,1.14,M.wood,W-.03,.53,.6,{p:desk});box(.035,.05,.4,M.wood,2.495,.722,1.39,{p:desk});box(.035,.05,1.17,M.wood,2.5,.722,.6,{p:desk});
solid(2.45,W,0,1.63);
const drawer=item('Desk drawer',{desc:'Top drawer of the desk pedestal. Pens, a USB stick and some odds and ends.'});
box(.022,.145,.375,M.wood,2.475,.625,1.39,{p:drawer});
box(.5,.01,.35,M.dwood,2.73,.57,1.39,{p:drawer,bake:false,occlude:false});
for(const s of[-1,1])box(.5,.09,.012,M.dwood,2.73,.615,1.39+s*.17,{p:drawer,bake:false,occlude:false});
box(.012,.09,.35,M.dwood,2.975,.615,1.39,{p:drawer,bake:false,occlude:false});
[0x1d3f8f,0x151515,0x8f1d1d,0x1d3f8f].forEach((c,i)=>cyl(.0045,.0045,.14,plastic(c,.3),2.6+i*.014,.581,1.32+i*.012,{rx:Math.PI/2,p:drawer}));
box(.055,.012,.02,M.dark,2.7,.582,1.47,{p:drawer});box(.015,.007,.012,M.metal,2.735,.582,1.47,{p:drawer});
box(.09,.014,.07,paint(0xc9b97e),2.83,.583,1.36,{p:drawer,ry:.3});
for(let i=0;i<5;i++)cyl(.011,.011,.0025,M.brass,2.68+rr(-.04,.04),.578+i*.001,1.37+rr(-.04,.04),{p:drawer});
tube([[2.78,.58,1.46],[2.86,.58,1.5],[2.9,.58,1.43],[2.82,.58,1.42],[2.84,.58,1.48]],.0025,M.white,drawer);
function pull(x,y,z,p,axis){ // old-fashioned drop handle
  const d=axis==='x'?[[x,y+.008,z-.05],[x-.022,y,z-.03],[x-.026,y-.006,z],[x-.022,y,z+.03],[x,y+.008,z+.05]]:[[x-.05,y+.008,z],[x-.03,y,z+.022],[x,y-.006,z+.026],[x+.03,y,z+.022],[x+.05,y+.008,z]];
  tube(d,.0055,M.brass,p);for(const s of[-1,1]){const k=new THREE.Mesh(new THREE.SphereGeometry(.011,16,10),M.brass);k.position.set(x+(axis==='x'?0:s*.05),y+.008,z+(axis==='x'?s*.05:0));add(k,p);}
}
pull(2.463,.632,1.39,drawer,'x');
drawer.userData.item.action={label:()=>drawer.userData.item.open?'close the drawer':'open the drawer',kind:'slide',offset:V(-.34,0,0),sound:'drawer'};
const dcab=item('Desk cupboard',{desc:'Small cupboard under the drawer.'});
box(.022,.485,.375,M.wood,2.475,.295,1.39,{p:dcab});box(.008,.36,.25,M.wood,2.462,.295,1.39,{p:dcab});
box(.012,.07,.016,M.dark,2.457,.36,1.25,{p:dcab});
origin(dcab,2.475,0,1.578);
dcab.userData.item.action={label:()=>dcab.userData.item.open?'close the cupboard':'open the cupboard',kind:'swing',angle:1.7,sound:'creak'};
[0x2b3a55,0x7d2f2f,0x3a5a3f,0xb9ae90,0x222222].forEach((c,i)=>box(.24,.29-i*.012,.035,paint(c,.7),2.75,.215-i*.006,1.28+i*.045,{p:desk,bake:false,rx:rr(-.05,.05)}));

const side=item('Side desk',{desc:'Small table with a drawer and a lower shelf of papers.'});
box(.82,.032,.53,M.deskwood,2.06,.746,.27,{p:side,r:.009});
for(const[x,z]of[[1.68,.05],[1.68,.49],[2.45,.05]])box(.045,.73,.045,M.wood,x,.366,z,{p:side});
for(const x of[1.68,2.45])box(.025,.13,.42,M.wood,x,.665,.27,{p:side});
box(.77,.022,.47,M.wood,2.06,.33,.27,{p:side});
for(let i=0;i<6;i++)box(.3,.007,.23,paint(i%3?0xdedbd0:0xb7c2cc,.9),2.02+rr(-.02,.02),.345+i*.0085,.27,{p:side,ry:rr(-.25,.25),bake:false});
solid(1.65,2.47,0,.54);
const sdr=item('Small drawer',{desc:'Drawer of the side table.'});
box(.72,.12,.022,M.wood,2.06,.662,.495,{p:sdr});
box(.68,.008,.4,M.dwood,2.06,.61,.28,{p:sdr,bake:false,occlude:false});
for(const s of[-1,1])box(.01,.07,.4,M.dwood,2.06+s*.34,.645,.28,{p:sdr,bake:false,occlude:false});
box(.68,.07,.01,M.dwood,2.06,.645,.085,{p:sdr,bake:false,occlude:false});
box(.11,.012,.075,plastic(0x1d3461),1.9,.62,.36,{p:sdr,ry:.2});for(let i=0;i<3;i++)box(.17,.006,.12,paint(0xe8e5da),2.18,.618+i*.007,.34,{p:sdr,ry:rr(-.2,.2)});
cyl(.02,.02,.05,plastic(0xd8a21a),1.83,.64,.22,{rz:Math.PI/2,p:sdr});
pull(2.06,.664,.51,sdr,'z');
sdr.userData.item.action={label:()=>sdr.userData.item.open?'close the drawer':'open the drawer',kind:'slide',offset:V(0,0,.3),sound:'drawer'};

/* ================= things on the desk ================= */
const calcG=item('Scientific calculator',{desc:'Your scientific calculator.',pick:true});
{const h=group(1.95,.771,.34,.4,calcG);box(.082,.016,.165,plastic(0x23252a,.5),0,0,0,{p:h,r:.007});
 const face=new THREE.Mesh(new THREE.PlaneGeometry(.074,.155),S({roughness:.45,map:ctex(256,536,g=>{g.fillStyle='#24262b';g.fillRect(0,0,256,536);g.fillStyle='#9fb39b';g.fillRect(24,28,208,110);g.fillStyle='#1c2a1c';g.font='30px monospace';g.fillText('sin(30)+√16',34,66);g.textAlign='right';g.fillText('4.5',220,122);g.textAlign='center';
   for(let j=0;j<8;j++)for(let i=0;i<5;i++){const x=22+i*44,y=172+j*44;g.fillStyle=j>4?(i>2?'#2e5aa0':'#d8d8d2'):'#44474f';g.beginPath();g.roundRect(x,y,36,28,6);g.fill();g.fillStyle=j>4&&i<3?'#111':'#eee';g.font='18px sans-serif';g.fillText(j>4?'789456123'[((j-5)*3+i)%9]:['sin','cos','tan','log','ln','x²','√','(',')','π'][(j*5+i)%10],x+18,y+20);}})}));
 face.rotation.x=-Math.PI/2;face.position.y=.0085;add(face,h);}
pickable(calcG);
const paper=item('Sheet of paper',{desc:'A loose sheet on the side table.',pick:true});box(.21,.0015,.29,paint(0xecebe4,.9,.1),2.22,.7635,.25,{p:paper,ry:.5});pickable(paper,{shadow:false});

const lap=item('Laptop',{desc:'Silver laptop. Press E to wake or sleep the screen.'});
{const h=group(2.73,.783,.79,-Math.PI/2+.12,lap),alu=metalM(0xb9babd,.42);
 box(.36,.015,.25,alu,0,.008,0,{p:h,r:.007});
 const keys=new THREE.Mesh(new THREE.PlaneGeometry(.32,.125),S({roughness:.55,map:ctex(1024,400,g=>{g.fillStyle='#8b8c90';g.fillRect(0,0,1024,400);[14,13,13,12,11,8].forEach((n,j)=>{let x=10;const tot=1004,uw=(tot-(n-1)*8)/(n+(j===5?5:j?1:0));for(let i=0;i<n;i++){const k=j===5&&i===3?6:(j&&j<5&&i===n-1?2:1);g.fillStyle='#17181b';g.beginPath();g.roundRect(x,8+j*65,uw*k+(k-1)*8,j?56:40,9);g.fill();g.fillStyle='#c9cbd0';g.font='20px sans-serif';if(k<6)g.fillText(('1234567890-=+QWERTYUIOP[]ASDFGHJKL;ZXCVBNM,./')[(j*11+i)%44],x+10,38+j*65);x+=uw*k+(k-1)*8+8;}});})}));
 keys.rotation.x=-Math.PI/2;keys.position.set(0,.0158,-.034);add(keys,h);
 box(.105,.001,.07,metalM(0xa4a5a9,.3),0,.0157,.075,{p:h});
 const lid=group(0,.016,-.123,0,h);lid.rotation.x=-.24;
 box(.36,.25,.009,alu,0,.125,-.005,{p:lid,r:.004});box(.352,.242,.002,M.gloss,0,.126,.0005,{p:lid});
 const scr=canvas(640,400,()=>{}),st=new THREE.CanvasTexture(scr);st.colorSpace=THREE.SRGBColorSpace;
 const screen=new THREE.Mesh(new THREE.PlaneGeometry(.338,.218),new THREE.MeshStandardMaterial({color:0x020203,roughness:.08,emissive:0xffffff,emissiveMap:st,emissiveIntensity:0}));
 screen.position.set(0,.128,.0022);add(screen,lid,{bake:false});
 refs.screen={mesh:screen,canvas:scr,tex:st};
 lap.userData.item.action={label:()=>refs.state.laptop?'put the laptop to sleep':'wake the laptop',run:()=>refs.api.laptop(),sound:'click'};}
const mouse=item('Mouse',{desc:'Black wireless mouse.',pick:true});
{const s=new THREE.Mesh(new THREE.SphereGeometry(1,32,20,0,Math.PI*2,0,Math.PI/2),plastic(0x151619,.35));s.scale.set(.033,.033,.055);s.position.set(2.57,.782,1.05);s.rotation.y=1.45;add(s,mouse);
 cyl(.006,.006,.012,M.metal,2.552,.813,1.052,{rz:Math.PI/2,p:mouse});}
pickable(mouse);
const router=item('Wi-Fi router',{desc:'Black router with two antennas.'});
box(.15,.038,.23,M.black,2.93,.803,.46,{p:router,r:.012});
for(const[z,r]of[[.365,-.1],[.555,.08]]){cyl(.006,.0085,.3,M.black,3.01,.965,z,{rx:r,p:router});cyl(.01,.01,.03,M.black,3.01,.82,z,{p:router});}
for(let i=0;i<4;i++)cyl(.0025,.0025,.002,S({color:0x000,emissive:0x2bff62,emissiveIntensity:2}),2.855,.81,.42+i*.022,{rz:Math.PI/2,p:router,bake:false});
const closed=item('Grey laptop sleeve',{desc:'Closed laptop lying under the clutter.'});box(.24,.017,.33,metalM(0x66686c,.45),2.7,.791,.5,{p:closed,ry:-.1,r:.006});
{const m=new THREE.Mesh(new THREE.PlaneGeometry(.236,.326),S({map:photo('lid'),roughness:.4}));m.position.set(2.7,.8001,.5);m.rotation.set(-Math.PI/2,0,-.1);add(m,closed);}
B.register();
const plant=item('Potted plant',{desc:'Snake-plant style pot plant in the corner.',pick:true});
lathe([[0,0],[.052,0],[.072,.12],[.079,.125],[.079,.138],[.068,.138],[.064,.12],[0,.12]],S({color:0x4d342a,roughness:.75}),2.94,.783,.14,{p:plant});
cyl(.065,.065,.004,paint(0x241a10,1,1),2.94,.906,.14,{p:plant});
for(let i=0;i<14;i++){const len=rr(.19,.4),a=i*2.4,lean=rr(.03,.17),g=new THREE.PlaneGeometry(.036,len,4,16),p=g.attributes.position;
  for(let k=0;k<p.count;k++){const t=Math.max(0,(p.getY(k)+len/2)/len),x=p.getX(k)*(1-t**2.4)*(.6+.4*Math.sin(t*3));
    p.setXYZ(k,x,t*len-lean*.5*t**4,lean*t*t+Math.abs(x)*.55);}
  g.computeVertexNormals();const m=new THREE.Mesh(g,S({color:[0x3f6f34,0x557f3a,0x6f9443,0x35602f][i%4],roughness:.48,side:THREE.DoubleSide}));m.position.set(2.94+Math.sin(a)*.018,.9,.14+Math.cos(a)*.018);m.rotation.y=a;add(m,plant);}
pickable(plant);
const strip=item('Power strip and chargers',{desc:'Multi-plug with a couple of chargers.'});
box(.085,.045,.17,M.white,3.0,.805,1.2,{p:strip,r:.01});box(.048,.052,.048,M.white,3.0,.853,1.17,{p:strip,r:.008});box(.038,.06,.03,M.white,3.01,.857,1.245,{p:strip,r:.006});
const roll=item('Tissue roll',{desc:'A roll of tissue with a loose end.',pick:true});
lathe([[.019,0],[.05,0],[.052,.004],[.052,.096],[.05,.1],[.019,.1],[.019,0]],S({color:0xefeee9,roughness:.95,normalMap:nTerry}),2.72,.783,1.28,{p:roll});
box(.09,.0015,.095,paint(0xf1f0eb),2.66,.7845,1.3,{p:roll,ry:.3});pickable(roll);
const pink=item('Pink water bottle',{desc:'Translucent pink bottle with a screw cap.',pick:true});
{const pm=new THREE.MeshPhysicalMaterial({color:0xe87fb5,roughness:.1,transparent:true,opacity:.6,clearcoat:1,side:THREE.DoubleSide,depthWrite:false});
 lathe([[0,0],[.052,0],[.062,.015],[.062,.09],[.057,.11],[.062,.13],[.062,.2],[.052,.235],[.03,.258],[.03,.275]],pm,2.92,.783,1.47,{p:pink});
 cyl(.055,.055,.09,new THREE.MeshStandardMaterial({color:0xe9a5cc,transparent:true,opacity:.45,roughness:.05}),2.92,.835,1.47,{p:pink});
 cyl(.034,.034,.035,plastic(0xc4528f),2.92,1.073,1.47,{p:pink});for(let i=0;i<22;i++){const a=i/22*6.283;box(.004,.03,.004,plastic(0xc4528f),2.92+Math.cos(a)*.034,1.073,1.47+Math.sin(a)*.034,{p:pink});}}
pickable(pink);
const cam=item('Webcam on stand',{desc:'Small camera on a black stand.'});
lathe([[0,0],[.048,0],[.048,.01],[.02,.022],[0,.022]],M.black,3.0,.782,1.57,{p:cam});tube([[3.0,.8,1.57],[3.0,.9,1.57],[2.99,.99,1.57]],.007,M.black,cam);
cyl(.034,.034,.035,M.black,2.985,1.012,1.57,{rz:Math.PI/2,p:cam});cyl(.018,.018,.004,M.gloss,2.966,1.012,1.57,{rz:Math.PI/2,p:cam});
const cables=item('Cables',{desc:'The usual tangle of chargers.'});
tube([[3.0,.82,1.2],[2.85,.787,1.1],[2.72,.787,1.18],[2.9,.79,1.3],[2.78,.787,1.05],[2.95,.787,.95],[3.02,.82,.7]],.0035,M.black,cables);
tube([[3.0,.82,1.18],[2.9,.787,1.16],[2.86,.787,1.3],[2.96,.787,1.36],[2.93,.787,1.15],[2.84,.787,.98],[2.9,.787,.9]],.003,M.black,cables);
tube([[2.99,.8,1.28],[2.8,.787,1.41],[2.58,.787,1.38],[2.445,.775,1.33],[2.42,.62,1.3],[2.44,.56,1.45],[2.455,.68,1.53],[2.55,.787,1.52]],.004,M.white,cables);

/* ================= chair, towel, bag ================= */
const chair=item('Desk chair',{desc:'Wooden armchair with a patterned seat cushion, a towel over the back and your bag.'});
{const h=group(1.98,0,.93,Math.PI/2-.1,chair),fab=fabric(0xb3ab98,{map:photo('geo',{rx:1.4,ry:1.4,mirror:true})});
 for(const x of[-.23,.23]){box(.042,.67,.045,M.wood,x,.335,.21,{p:h,r:.008});box(.042,.56,.045,M.wood,x,.28,-.23,{p:h,r:.008});box(.042,.46,.042,M.wood,x,.76,-.25,{p:h,r:.008,rx:-.09});
   box(.06,.032,.52,M.wood,x,.68,-.005,{p:h,r:.014});box(.022,.045,.42,M.wood,x,.2,-.01,{p:h});box(.026,.07,.42,M.wood,x,.41,-.01,{p:h});}
 for(const z of[.21,-.23])box(.44,.07,.026,M.wood,0,.41,z,{p:h});
 soft(.43,.09,.43,fab,0,.485,.005,{p:h,puff:.35});
 box(.44,.085,.028,M.wood,0,.94,-.267,{p:h,r:.012,rx:-.09});box(.44,.055,.024,M.wood,0,.68,-.246,{p:h,rx:-.09});
 drape(.46,[[-.19,.6],[-.215,.82],[-.232,.975],[-.262,1.0],[-.298,.975],[-.312,.82],[-.325,.62],[-.34,.46]],fabric(0xfff4e4,{map:photo('towel',{mirror:true}),n:nTerry,nr:6,ns:1.2}),h);
 for(let i=0;i<1228;i++)rnd();
 const bag=fabric(0x191a1e,{n:nLeather,nr:2});
 soft(.31,.4,.15,bag,.07,.53,-.39,{p:h,puff:.65,wr:.012});soft(.23,.2,.07,bag,.07,.45,-.475,{p:h,puff:.8,wr:.006});
 tube([[-.04,.64,-.47],[.07,.655,-.48],[.18,.64,-.47]],.004,M.metal,h);
 for(const x of[-.02,.12])tube([[x,.71,-.38],[x*.7,.9,-.33],[x*.7,1.0,-.29],[x*.7,.98,-.23],[x,.8,-.22]],.013,bag,h);}
origin(chair,1.98,0,.93);
refs.chairCollider=[1.69,2.28,.64,1.22];colliders.push(refs.chairCollider);
chair.userData.item.action={label:()=>chair.userData.item.open?'push the chair in':'pull the chair out',kind:'slide',offset:V(-.28,0,.06),sound:'drag',
  onToggle:o=>{refs.chairCollider[0]=o?1.42:1.69;refs.chairCollider[1]=o?2.01:2.28;},blocked:[1.38,2.3,.62,1.3]};

/* ================= wall shelf ================= */
const shelf=item('Wall shelf',{desc:'Dark wooden shelf unit with your handwriting on the side panel.'});
const sz0=.3,sz1=1.55,sx=W-.135;
for(const y of[1.45,2.17])box(.27,.033,sz1-sz0+.03,M.dwood,sx,y,(sz0+sz1)/2,{p:shelf});
const striped=S({map:photo('shelfback',{rx:1,ry:3,mirror:true}),roughness:.34});striped.color.setScalar(1.9);
for(const[a,b]of[[sz0+.014,.916],[.944,sz1-.014]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(b-a,.69),striped);m.position.set(W-.0145,1.81,(a+b)/2);m.rotation.y=-Math.PI/2;add(m,shelf);}
for(const[z,d]of[[sz0+.0145,1],[sz1-.0145,-1],[.9155,-1],[.9445,1]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(.24,.69),striped);m.position.set(sx+.012,1.81,z);m.rotation.y=d>0?0:Math.PI;add(m,shelf);}
for(const z of[sz0,.93,sz1])box(.27,.72,.028,z===.93?M.dwood:M.wood,sx,1.81,z,{p:shelf});
box(.012,.72,sz1-sz0,M.dwood,W-.008,1.81,(sz0+sz1)/2,{p:shelf});
box(.265,.022,.61,M.dwood,sx,1.79,.615,{p:shelf});box(.265,.022,.61,M.dwood,sx,1.86,1.24,{p:shelf});
{const m=new THREE.Mesh(new THREE.PlaneGeometry(.27,.75),S({map:photo('shelfside'),roughness:.34}));m.position.set(sx,1.81,sz0-.0155);m.rotation.y=Math.PI;add(m,shelf);}
box(.055,.032,1.0,M.cream,W-.033,1.415,.95,{p:shelf});

const small=(name,desc,fn)=>{const g=item(name,{desc,pick:true});fn(g);pickable(g);return g;};
small('Green snack packet','A crinkled snack packet.',g=>soft(.13,.06,.22,S({color:0x2f8f3f,roughness:.22,metalness:.55,normalMap:nWrinkle}),sx,1.833,.55,{wr:.016,p:g}));
small('Drink bottle','A small bottle with a little left in it.',g=>{lathe([[0,0],[.03,0],[.032,.01],[.032,.11],[.014,.145],[.014,.162]],new THREE.MeshPhysicalMaterial({color:0x6a7a3a,transparent:true,opacity:.7,roughness:.08}),sx,1.802,.82,{p:g});cyl(.016,.016,.02,plastic(0x2f6b2a),sx,1.972,.82,{p:g});});
B.shelfThings(sx);

/* ================= number cards and notes ================= */
const cardsT=photo('cards2');
const cards=item('Number cards',{desc:'Your coloured name-and-number cards, taken straight from your photo.'});
[.36,.57,.79,1.04,1.33].forEach((z,i)=>{const g=new THREE.PlaneGeometry(.13,.165),u=g.attributes.uv;for(let k=0;k<4;k++)u.setX(k,(i+u.getX(k))/5);
  const m=new THREE.Mesh(g,S({map:cardsT,roughness:.3}));m.position.set(W-.003,1.25+(z-.36)*.07,z);m.rotation.set(0,-Math.PI/2,0);add(m,cards);});
box(.002,.083,.083,paint(0x77c3e2,.9),W-.002,1.29,1.53,{p:cards});
const note=item('Pinned note',{desc:'Handwritten page taped above the desk.'});
{const m=new THREE.Mesh(new THREE.PlaneGeometry(.23,.21,8,8),S({map:photo('note'),roughness:.85}));m.position.set(W-.004,1.085,1.14);m.rotation.set(0,-Math.PI/2,.05);add(m,note);}

/* ================= bed ================= */
const bed=item('Bed',{desc:'Single wooden bed. Press E to switch between your navy and purple sheets.'});
const bx0=2.31,bx1=W2-.02,bz0=1.66,bz1=L-.02,bcx=(bx0+bx1)/2,bcz=(bz0+bz1)/2;
box(.05,.17,bz1-bz0,M.wood,bx0+.025,.29,bcz,{p:bed,r:.01});box(.05,.17,bz1-bz0,M.wood,bx1-.025,.29,bcz,{p:bed,r:.01});
box(bx1-bx0,.42,.045,M.wood,bcx,.53,bz1-.024,{p:bed,r:.012});box(bx1-bx0+.02,.06,.06,M.wood,bcx,.765,bz1-.03,{p:bed,r:.02});
box(bx1-bx0,.4,.045,M.wood,bcx,.24,bz0+.025,{p:bed,r:.012});
for(const x of[bx0+.035,bx1-.035])for(const z of[bz0+.035,bz1-.035])box(.07,z>2?.8:.45,.07,M.wood,x,z>2?.4:.225,z,{p:bed,r:.012});
const navy=photo('navy',{rx:2,ry:4.6,mirror:true}),purple=photo('purple',{rx:2.4,ry:5.4,mirror:true});
const sheet=fabric(0xe6e6ee,{map:navy,nr:8,ns:.45});
refs.sheets={mat:sheet,navy,purple};
{const w=bx1-bx0-.09,d=bz1-bz0-.11,g=new THREE.BoxGeometry(w,.18,d,50,8,110),a=g.attributes.position;
 for(let i=0;i<a.count;i++){let X=a.getX(i),Y=a.getY(i),Z=a.getZ(i);
   const ex=Math.max(0,Math.abs(X)-(w/2-.05))/.05,ez=Math.max(0,Math.abs(Z)-(d/2-.06))/.06,e=Math.min(1,Math.hypot(ex,ez));
   if(Y>0){Y-=(1-Math.sqrt(Math.max(0,1-e*e)))*.045;
     Y+=.006*Math.sin(X*17+Z*5.3)*Math.sin(Z*11-X*7)+.0035*Math.sin(Z*31+X*13)-.014*Math.exp(-((X-.05)**2/.06+(Z-.1)**2/.2));}
   else{X+=.006*Math.sin(Z*19);}
   a.setXYZ(i,X,Y,Z);}
 {const n=g.attributes.normal,t=g.attributes.uv;for(let i=0;i<a.count;i++){if(Math.abs(n.getY(i))<.6){const along=Math.abs(n.getX(i))>Math.abs(n.getZ(i));t.setXY(i,(along?a.getZ(i)/d:a.getX(i)/w)+.5,a.getY(i)/(along?w:d)+.5);}}}
 g.computeVertexNormals();const m=new THREE.Mesh(g,sheet);m.position.set(bcx,.43,bcz);add(m,bed);}
bed.userData.item.action={label:()=>refs.state.navy?'put on the purple sheets':'put on the navy sheets',run:()=>refs.api.bedding(),sound:'cloth'};
solid(bx0,W2,bz0,L);
const MT=.538;
const pil=small('Patterned pillow','Block-print pillow at the window end.',g=>soft(.64,.19,.42,fabric(0xffffff,{map:photo('geo',{rx:2,ry:1.5,mirror:true}),nr:5}),bcx+.06,.62,bz1-.29,{ry:-.08,p:g}));
const navyPil=fabric(0xe6e6ee,{map:photo('navypillow',{mirror:true}),nr:5});
refs.sheets.pillow=navyPil;refs.sheets.pillowNavy=navyPil.map;
small('Navy pillow','Navy pillow with the small white motif.',g=>soft(.62,.16,.4,navyPil,bcx+.02,.6,bz0+.28,{ry:.06,wr:.004,p:g}));
small('Brown cushion','Flat brown cushion under the navy pillow.',g=>soft(.5,.065,.3,fabric(0x6a433c,{ns:1}),bcx+.16,.545,bz0+.55,{ry:.1,p:g}));
small('Grey cushion','Grey wool cushion leaning on the wall.',g=>{const h=group(W2-.09,.69,1.96,Math.PI/2,g),k=group(0,0,0,0,h);k.rotation.x=1.3;soft(.5,.12,.34,fabric(0x5d626c,{n:nTerry,ns:1.3}),0,0,0,{p:k,wr:.004});});
/* clothes lying flat-but-rumpled: an outline, raised into soft folds, each on its own layer */
function garment(name,desc,outline,x,z,ry,color,layer){
  const g=item(name,{desc,pick:true}),n=120;
  const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  const inside=(px,pz)=>{let c=false;for(let i=0,j=outline.length-1;i<outline.length;j=i++){const[a,b]=outline[i],[d,e]=outline[j];if((b>pz)!==(e>pz)&&px<(d-a)*(pz-b)/(e-b)+a)c=!c;}return c;};
  const edge=(px,pz)=>{let m=9;for(let i=0,j=outline.length-1;i<outline.length;j=i++){const[a,b]=outline[i],[d,e]=outline[j],dx=d-a,dz=e-b,t=Math.max(0,Math.min(1,((px-a)*dx+(pz-b)*dz)/(dx*dx+dz*dz)));m=Math.min(m,Math.hypot(px-a-t*dx,pz-b-t*dz));}return m;};
  const k=layer*2.1+1,P=[],U=[],I=[],ok=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=x0+(x1-x0)*i/n,v=z0+(z1-z0)*j/n,t=Math.min(1,edge(u,v)/.05);
    const a=1-Math.abs(Math.sin(u*24+v*9+k+1.8*Math.sin(v*14+k))),b=1-Math.abs(Math.sin(v*29-u*15+k*2+1.5*Math.sin(u*19)));
    const h=Math.sqrt(t)*(.006+.012*a*a+.008*b*b+.0012*Math.sin(u*90+v*70));
    const is=inside(u,v);let pu=u,pv=v;
    if(!is){let m=9;for(let q=0,w=outline.length-1;q<outline.length;w=q++){const[c,d]=outline[q],[e,f]=outline[w],dx=e-c,dz=f-d,r=Math.max(0,Math.min(1,((u-c)*dx+(v-d)*dz)/(dx*dx+dz*dz))),qx=c+r*dx,qz=d+r*dz,l=Math.hypot(u-qx,v-qz);if(l<m){m=l;pu=qx;pv=qz;}}}
    P.push(pu+.012*Math.sin(pv*31+k),.536+layer*.024+(is?h:0),pv+.012*Math.sin(pu*27+k));U.push(pu*2,pv*2);ok.push(is);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=j*(n+1)+i;if([q,q+1,q+n+1,q+n+2].filter(c=>ok[c]).length>=3)I.push(q,q+n+1,q+1,q+1,q+n+1,q+n+2);}
  const used=[...new Set(I)],map=new Map(used.map((v,i)=>[v,i])),geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(used.flatMap(i=>P.slice(i*3,i*3+3)),3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(used.flatMap(i=>U.slice(i*2,i*2+2)),2));
  geo.setIndex(I.map(i=>map.get(i)));geo.computeVertexNormals();
  const mat=fabric(color,{ns:.8,nr:5});mat.side=THREE.DoubleSide;
  const m=new THREE.Mesh(geo,mat);m.position.set(x,0,z);m.rotation.y=ry;add(m,g);pickable(g,{shadow:false});
}
garment('Beige trousers','Beige trousers thrown across the bed.',[[-.17,-.45],[.16,-.45],[.17,-.1],[.14,.45],[.03,.46],[0,.0],[-.06,.44],[-.17,.42],[-.15,0]],2.72,2.67,.75,0x9d8d6e,0);
garment('White T-shirt','A white T-shirt, not folded.',[[-.16,-.24],[-.06,-.22],[0,-.19],[.06,-.23],[.17,-.24],[.29,-.12],[.22,-.05],[.16,-.1],[.18,.23],[-.15,.25],[-.16,-.08],[-.23,-.03],[-.29,-.13]],2.67,2.5,.45,0xd9d8d2,1);
garment('Black top','A black top on the pile.',[[-.2,-.14],[-.02,-.18],[.2,-.12],[.22,.04],[.08,.09],[.14,.19],[-.06,.21],[-.12,.08],[-.23,.06]],2.8,2.36,-.5,0x1b1c21,2);
for(let i=0;i<9762;i++)rnd();   // keep later random details where the lighting was baked for them

/* ================= rug ================= */
const rugG=item('Rug',{desc:'Persian-style rug, pattern taken from your own photo.'});
{const h=group(1.55,0,2.44,.03,rugG),rm=S({map:photo('rug'),roughness:.98,normalMap:rep(nTerry,6,9),normalScale:new THREE.Vector2(.7,.7),color:0xc9c0b2});
 const g=new THREE.PlaneGeometry(1.38,2.12,40,60),a=g.attributes.position;
 for(let i=0;i<a.count;i++)a.setZ(i,.0016*Math.sin(a.getX(i)*9)*Math.sin(a.getY(i)*7));
 g.computeVertexNormals();const m=new THREE.Mesh(g,rm);m.rotation.x=-Math.PI/2;m.position.y=.011;add(m,h);
 const fr=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0022,.0015,.09,5),S({color:0xd6cfba,roughness:1}),440),o=new THREE.Object3D();
 for(let i=0;i<440;i++){const end=i<220?-1:1,u=(i%220)/219*1.36-.68;o.position.set(u+rr(-.004,.004),.005,end*1.1+rr(-.008,.01));o.rotation.set(Math.PI/2,0,rr(-.4,.4));o.updateMatrix();fr.setMatrixAt(i,o.matrix);}
 h.add(fr);}

/* ================= armchair ================= */
const arm=item('Armchair',{desc:'Wooden lounge chair with zig-zag upholstery and a prayer mat over the back.'});
{const h=group(.43,0,2.37,Math.PI/2+.08,arm),zig=fabric(0xe9e2d2,{map:photo('zig',{rx:1.6,ry:1.6,mirror:true}),ns:.9});
 for(const x of[-.34,.34]){
   box(.05,.58,.055,M.wood,x,.29,.3,{p:h,r:.012});box(.05,.9,.055,M.wood,x,.44,-.3,{p:h,r:.012,rx:-.15});
   box(.085,.042,.7,M.wood,x,.6,.015,{p:h,r:.02});box(.035,.09,.6,M.wood,x,.265,0,{p:h});}
 box(.66,.075,.04,M.wood,0,.265,.29,{p:h});box(.66,.075,.04,M.wood,0,.265,-.28,{p:h});
 soft(.63,.16,.61,zig,0,.385,.035,{p:h,puff:.4});
 const back=group(0,.66,-.27,0,h);back.rotation.x=-.2;const bk=group(0,0,0,0,back);bk.rotation.x=Math.PI/2;soft(.62,.13,.5,zig,0,0,0,{p:bk,puff:.4});
 drape(.54,[[-.2,.74],[-.222,.89],[-.262,.944],[-.34,.95],[-.398,.91],[-.402,.8],[-.39,.68]],fabric(0xffffff,{map:photo('mat'),n:nTerry,ns:.8}),h);
 for(let i=0;i<1228;i++)rnd();}
solid(0,.83,1.96,2.8);

/* ================= water jug, bin ================= */
const jug=item('Water dispenser',{desc:'19 litre water bottle with a hand pump. Press E to pour.'});
{const pet=new THREE.MeshPhysicalMaterial({color:0x5f9ad6,roughness:.06,transparent:true,opacity:.5,clearcoat:1,depthWrite:false,side:THREE.DoubleSide});
 lathe([[0,.02],[.12,0],[.138,.03],[.138,.09],[.128,.105],[.138,.12],[.138,.19],[.128,.205],[.138,.22],[.138,.33],[.1,.385],[.03,.41],[.028,.44]],pet,.24,.002,3.0,{p:jug});
 cyl(.13,.13,.22,new THREE.MeshStandardMaterial({color:0x9cc4ea,transparent:true,opacity:.3,roughness:0,depthWrite:false}),.24,.125,3.0,{p:jug});
 lathe([[0,0],[.082,0],[.09,.02],[.088,.12],[.07,.14],[0,.14]],M.white,.24,.43,3.0,{p:jug});
 lathe([[0,0],[.066,0],[.07,.05],[.045,.07],[0,.072]],plastic(0x74b4e4),.24,.57,3.0,{p:jug});
 tube([[.3,.53,3.0],[.39,.535,3.0],[.41,.5,3.0]],.012,plastic(0x74b4e4),jug);
 jug.userData.item.action={label:()=>'pour some water',run:()=>refs.api.pour(),sound:'water'};}
solid(.08,.41,2.82,3.17);
const bin=item('Waste bin',{desc:'Small black bin.'});
lathe([[0,.004],[.085,0],[.11,.19],[.116,.19],[.116,.2],[.104,.2],[.082,.012],[0,.012]],plastic(0x18181a,.4),.2,0,1.83,{p:bin});
for(let i=0;i<3;i++)soft(.07,.05,.06,paint(0xd9d6cc,.9,1),.2+rr(-.04,.04),.05+i*.025,1.83+rr(-.04,.04),{p:bin,wr:.02,puff:.5});

/* ================= window, curtain, radiator ================= */
const win=item('Window',{desc:'Barred window. The view outside is invented; your photos keep the curtain shut.'});
box(1.14,1.77,.02,M.dark,1.9,1.72,L-.01,{p:win});
{const sky=ctex(512,768,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#b9c9da');gr.addColorStop(.62,'#e4e6e4');gr.addColorStop(1,'#8d9184');g.fillStyle=gr;g.fillRect(0,0,w,h);
   g.filter='blur(3px)';for(let i=0;i<900;i++){g.fillStyle=`rgba(${rr(40,90)|0},${rr(70,110)|0},${rr(40,70)|0},.55)`;g.beginPath();g.arc(rnd()*w,h*.72+rr(-60,120)+40*Math.sin(i),rr(4,26),0,7);g.fill();}
   g.fillStyle='#9a8d80';g.fillRect(w*.55,h*.6,w*.45,h*.4);g.fillStyle='#4d5662';for(let i=0;i<9;i++)g.fillRect(w*.59+(i%3)*60,h*.64+(i/3|0)*60,32,38);});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(1.02,1.65),new THREE.MeshBasicMaterial({map:sky,toneMapped:false}));m.position.set(1.9,1.72,L-.022);m.rotation.y=Math.PI;add(m,win,{bake:false,occlude:false});refs.sky=m.material;}
for(const x of[1.36,1.9,2.44])box(.05,1.75,.035,M.cream,x,1.72,L-.035,{p:win});for(const y of[.87,2.57])box(1.13,.05,.035,M.cream,1.9,y,L-.035,{p:win});
for(let i=0;i<9;i++)cyl(.006,.006,1.66,M.dark,1.42+i*.12,1.72,L-.055,{p:win,s:8});for(let i=0;i<4;i++)box(1.02,.012,.006,M.dark,1.9,1.1+i*.42,L-.055,{p:win});
const curtain=item('Curtain',{desc:'Blue-grey eyelet curtain. Press E to open or close it.'});
{const w=1.16,h=1.9,g=new THREE.PlaneGeometry(w,h,180,48),a=g.attributes.position;
 for(let i=0;i<a.count;i++){const u=a.getX(i)/w+.5,t=.5-a.getY(i)/h,ph=u*Math.PI*11+.35*Math.sin(u*7);
   a.setXYZ(i,a.getX(i)*(1-.03*Math.sin(t*3.1)),a.getY(i)+.008*Math.sin(u*31)*t*t,(.042-.014*t)*Math.sin(ph+.5*t*Math.sin(u*13))+.007*Math.sin(u*47+t*5)*t);}
 g.computeVertexNormals();
 const cm=fabric(0xf4f8ff,{map:photo('curtain',{rx:2,mirror:true}),ns:.5,nr:9});cm.side=THREE.DoubleSide;cm.emissive.set(0xc4d2e0);cm.emissiveMap=cm.map;cm.emissiveIntensity=.5;
 const fold=group(1.36,0,L-.14,0,curtain);const m=new THREE.Mesh(g,cm);m.position.set(w/2,1.7,0);add(m,fold);
 for(let i=0;i<6;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(.027,.0065,10,28),M.steel);r.position.set(.06+i*.208,2.6,0);r.rotation.y=Math.PI/2;add(r,fold);}
 curtain.userData.item.action={label:()=>curtain.userData.item.open?'close the curtain':'open the curtain',kind:'gather',target:fold,sound:'curtain'};}
const rod=item('Curtain rod',{desc:'Black metal curtain rod.'});
cyl(.012,.012,2.58,M.black,1.33,2.6,L-.14,{rz:Math.PI/2,p:rod});cyl(.022,.022,.055,M.black,2.63,2.6,L-.14,{rz:Math.PI/2,p:rod});
for(const x of[.3,1.3,2.57])box(.018,.03,.14,M.black,x,2.6,L-.07,{p:rod});
const rad=item('Radiator',{desc:'White column radiator under the window.'});
for(let i=0;i<11;i++){const x=1.55+i*.062;for(const s of[-1,1])cyl(.014,.014,.46,M.white,x,.4,L-.075+s*.025,{p:rad,s:14});box(.036,.04,.085,M.white,x,.64,L-.075,{p:rad,r:.015});box(.036,.04,.085,M.white,x,.17,L-.075,{p:rad,r:.015});}

/* ================= white door on the window wall ================= */
for(const x of[.085,1.035])box(.09,2.27,.045,M.cream,x,1.135,L-.02,{p:shell});
box(1.04,.1,.045,M.cream,.56,2.27,L-.02,{p:shell});
const wd=item('Washroom door',{desc:'Panelled washroom door beside the window.'});
box(.855,2.21,.038,M.cream,.56,1.107,L-.005,{p:wd});
for(const[y,h]of[[1.66,.84],[.58,.8]])for(const s of[-1,1]){box(.026,h,.016,M.cream,.56+s*.29,y,L-.03,{p:wd,r:.007});box(.606,.026,.016,M.cream,.56,y+s*h/2,L-.03,{p:wd,r:.007});}
cyl(.013,.013,.04,M.steel,.22,1.05,L-.04,{rx:Math.PI/2,p:wd});{const k=new THREE.Mesh(new THREE.SphereGeometry(.028,24,16),M.steel);k.position.set(.22,1.05,L-.07);add(k,wd);}
origin(wd,.985,0,L-.005);
wd.userData.item.action={label:()=>wd.userData.item.open?'close the washroom door':'open the washroom door',kind:'swing',angle:-Math.PI*.55,sound:'door'};
B.frostedDoor();
const sock=item('Wall socket',{desc:'Socket feeding the room heater.'});
box(.15,.09,.012,M.white,1.16,.38,L-.006,{p:sock});box(.044,.048,.045,M.white,1.14,.38,L-.033,{p:sock,r:.008});
tube([[1.14,.36,L-.05],[1.13,.1,L-.09],[1.26,.018,L-.2],[1.33,.018,3.38],[1.45,.03,3.2],[1.52,.09,3.1]],.0055,M.white,sock);

/* ================= side table, kettle, pot ================= */
const st=item('Bedside table',{desc:'Low table under the window.'});
box(.53,.032,.41,M.deskwood,1.98,.532,3.5,{p:st,r:.008});for(const x of[1.75,2.21])for(const z of[3.33,3.67])box(.038,.52,.038,M.dwood,x,.26,z,{p:st});
box(.46,.065,.018,M.dwood,1.98,.475,3.33,{p:st});box(.46,.065,.018,M.dwood,1.98,.475,3.67,{p:st});
solid(1.72,2.24,3.29,L);
const ket=item('Electric kettle',{desc:'Steel electric kettle. Press E to boil it, click to look closely.',pick:true});
{const x=1.86,z=3.46,y=.549;
 cyl(.092,.095,.022,M.black,x,y+.011,z,{p:ket});
 lathe([[0,.022],[.082,.022],[.084,.04],[.078,.13],[.064,.2],[.058,.212],[0,.212]],M.steel,x,y,z,{p:ket});
 lathe([[.058,0],[.052,.014],[.018,.022],[0,.022]],M.black,x,y+.212,z,{p:ket});cyl(.014,.017,.022,M.black,x,y+.243,z,{p:ket});
 tube([[x-.055,y+.205,z],[x-.12,y+.2,z],[x-.128,y+.13,z],[x-.112,y+.06,z],[x-.078,y+.05,z]],.014,M.black,ket);
 const sp=new THREE.Mesh(new THREE.ConeGeometry(.028,.055,20),M.steel);sp.position.set(x+.075,y+.19,z);sp.rotation.z=-.95;add(sp,ket);
 refs.led=S({color:0x220503,emissive:0xff2a10,emissiveIntensity:.15});cyl(.006,.006,.008,refs.led,x,y+.012,z-.094,{rx:Math.PI/2,p:ket});}
pickable(ket);
refs.kettle=ket;ket.userData.item.action={label:()=>refs.state.boil?'switch the kettle off':'boil the kettle',run:()=>refs.api.boil(),sound:'click'};
const tp=item('Paper on the table',{desc:'A sheet left on the bedside table.',pick:true});box(.21,.0015,.28,paint(0xecebe4,.9,.1),2.11,.549,3.48,{p:tp,ry:1.9});pickable(tp,{shadow:false});
small('Steel pot','Steel pot with a lid.',g=>{lathe([[0,0],[.08,0],[.095,.015],[.1,.085],[.108,.092],[.108,.098],[0,.104]],M.steel,1.28,.001,3.5,{p:g});cyl(.016,.02,.028,M.black,1.28,.118,3.5,{p:g});});

/* ================= room heater ================= */
const heat=item('Room heater',{desc:'White convector heater. Press E to switch it on.'});
{const h=group(1.72,0,3.04,-.28,heat),sh=plastic(0xe0e0da,.35);
 box(.66,.33,.135,sh,0,.25,0,{p:h,r:.03});
 for(let i=0;i<26;i++){const x=-.29+i*.0232;box(.011,.098,.004,M.dark,x,.35,-.0685,{p:h});box(.011,.004,.085,M.dark,x,.4155,0,{p:h});}
 box(.57,.006,.006,M.cream,0,.215,-.069,{p:h});box(.57,.006,.006,M.cream,0,.14,-.069,{p:h});
 for(const x of[-.27,.27])box(.042,.085,.2,sh,x,.044,0,{p:h,r:.012});
 cyl(.022,.022,.02,sh,.335,.34,0,{rz:Math.PI/2,p:h});cyl(.022,.022,.02,sh,.335,.26,0,{rz:Math.PI/2,p:h});
 refs.glow=S({color:0x111111,emissive:0xff5a14,emissiveIntensity:0});box(.56,.018,.003,refs.glow,0,.108,-.069,{p:h,bake:false});
 heat.userData.item.action={label:()=>refs.state.heater?'switch the heater off':'switch the heater on',run:()=>refs.api.heater(),sound:'click'};}
solid(1.38,2.06,2.88,3.2);

/* ================= tube light and fan ================= */
const tl=item('Tube light',{desc:'Fluorescent tube on the wall above the armchair.'});
refs.tube=S({color:0xffffff,emissive:0xf2f8ff,emissiveIntensity:3});
box(.045,.065,1.22,M.white,.024,2.3,2.55,{p:tl});cyl(.017,.017,1.13,refs.tube,.064,2.3,2.55,{rx:Math.PI/2,p:tl,bake:false,occlude:false});
for(const s of[-1,1])box(.05,.045,.028,M.white,.06,2.3,2.55+s*.58,{p:tl});
tl.userData.item.action={label:()=>refs.state.light?'switch the light off':'switch the light on',run:()=>refs.api.light(),sound:'click'};
const fanI=item('Ceiling fan',{desc:'Three-blade white ceiling fan.'});
const fx=1.6,fz=2.0;
lathe([[0,0],[.03,0],[.075,.04],[.075,.055],[0,.055]],M.white,fx,H-.055,fz,{p:fanI});cyl(.014,.014,.32,M.white,fx,H-.2,fz,{p:fanI});
const fan=group(fx,H-.42,fz,.55,fanI);refs.fan=fan;
lathe([[0,-.1],[.06,-.09],[.105,-.06],[.122,-.035],[.15,-.03],[.15,.025],[.11,.05],[.03,.07],[.02,.1],[0,.1]],S({color:0xe2e2dc,roughness:.4,emissive:0x333331}),0,0,0,{p:fan,bake:false,occlude:false});
const ring=new THREE.Mesh(new THREE.TorusGeometry(.126,.006,8,64),M.dark);ring.rotation.x=Math.PI/2;ring.position.y=-.032;add(ring,fan,{bake:false,occlude:false});
{const s=new THREE.Shape();s.moveTo(.2,-.05);s.lineTo(.68,-.068);s.quadraticCurveTo(.74,0,.68,.068);s.lineTo(.2,.05);s.closePath();
 const bg=new THREE.ExtrudeGeometry(s,{depth:.004,bevelEnabled:true,bevelSize:.003,bevelThickness:.002,curveSegments:24});bg.rotateX(Math.PI/2);
 for(let i=0;i<3;i++){const b=group(0,0,0,i*Math.PI*2/3,fan);const m=new THREE.Mesh(bg,S({color:0xeeede6,roughness:.35,emissive:0x45443f}));m.rotation.x=.14;add(m,b,{bake:false,occlude:false});box(.11,.008,.045,M.metal,.17,0,0,{p:b,bake:false,occlude:false});}}
fanI.userData.item.action={label:()=>refs.state.fan?'switch the fan off':'switch the fan on',run:()=>refs.api.fan(),sound:'click'};

corridor();
return Promise.all(pending);
}
