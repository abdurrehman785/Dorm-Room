// The hallway outside the room, rebuilt from the three corridor photos. z<0.
import * as THREE from 'three';
import {H,M,refs,rnd,add,box,cyl,lathe,tube,group,item,paint,plastic,metalM,photo,soft,ctex,footShape,setAtlas,colliders,meshes} from './scene.js';
const S=o=>new THREE.MeshStandardMaterial(o);
export const X0=-6.4,X1=6.4,Z0=-1.9,Z1=-.1;
export function corridor(){
  setAtlas(1);
  const c=item('');refs.corridorStart=meshes.length;
  const wall=paint(0xd9d9d6,.8,.04),dark=paint(0x6b5a4c,.6),white=paint(0xe9e9e6,.6),wood=S({map:photo('hdoor'),roughness:.28,color:0xffe6d2}),black=S({color:0x141516,roughness:.45});
  const terrazzo=ctex(512,512,(g,w,h)=>{g.fillStyle='#cbc6b9';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){g.fillStyle=['#aaa396','#dfdbd0','#b9b2a4','#ebe7dc','#948d80'][rnd()*5|0];g.beginPath();g.ellipse(rnd()*w,rnd()*h,1+rnd()*2.2,1+rnd()*1.6,rnd()*3,0,7);g.fill();}},true);
  terrazzo.repeat.set(9,1.4);
  const b=(w,h,d,m,x,y,z,o={})=>box(w,h,d,m,x,y,z,{r:0,p:c,...o});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(X1-X0,-Z0),S({map:terrazzo,roughness:.22}));floor.rotation.x=-Math.PI/2;floor.position.set(0,-.001,Z0/2);add(floor,c);
  b(X1-X0,.06,-Z0,paint(0xdcdcda,.9,.03),0,H+.03,Z0/2);
  // wall shared with the room, leaving our doorway open
  b(.185-X0,H,.012,wall,(X0+.185)/2,H/2,Z1-.006);b(X1-1.135,H,.012,wall,(X1+1.135)/2,H/2,Z1-.006);b(.95,H-2.17,.012,wall,.66,(H+2.17)/2,Z1-.006);
  b(X1-X0,H,.1,wall,0,H/2,Z0-.05);
  for(const s of[-1,1])b(.1,H,-Z0,wall,s>0?X1+.05:X0-.05,H/2,Z0/2);
  // neighbouring doors, each in a dark frame with a white reveal
  const doorAt=(x,z,face)=>{
    b(.93,2.12,.02,wood,x,1.06,z+face*.012);
    for(const s of[-1,1]){b(.07,2.2,.06,dark,x+s*.5,1.1,z+face*.02);b(.05,2.25,.03,white,x+s*.56,1.125,z+face*.008);}
    b(1.07,.08,.06,dark,x,2.16,z+face*.02);
    cyl(.028,.028,.05,M.steel,x+.34,1.03,z+face*.05,{rx:Math.PI/2,p:c});
    const st=new THREE.Mesh(new THREE.CircleGeometry(.035,24),S({color:0xa8332c,roughness:.4}));st.position.set(x,1.68,z+face*.024);if(face<0)st.rotation.y=Math.PI;add(st,c);
  };
  for(const x of[.98,-1.7,-4.2,3.5])doorAt(x,Z0,1);
  for(const x of[-2.5,-4.7,2.9,4.9])doorAt(x,Z1,-1);
  // skirting, cable trunking, beam
  for(const z of[Z0+.008,Z1-.018]){for(const[a,e]of z<-1?[[X0,X1]]:[[X0,.13],[1.19,X1]])b(e-a,.09,.016,white,(a+e)/2,.045,z);b(X1-X0,.035,.022,white,0,2.72,z);}
  b(.3,.3,-Z0,wall,2.55,H-.15,Z0/2);
  // doormats, slippers and shoes outside doors, bins
  const mat=(x,z,col)=>b(.72,.012,.42,paint(col,.95),x,.007,z);
  mat(.98,Z0+.27,0x46484f);mat(-1.7,Z0+.27,0x4a3129);mat(3.5,Z0+.27,0x3a3c42);mat(-2.5,Z1-.28,0x4a3129);mat(2.9,Z1-.28,0x45474e);
  const shoeAt=(x,z,ry,col)=>{const h=group(x,0,z,ry,c);const s=new THREE.Mesh(new THREE.ExtrudeGeometry(footShape(.1,.26),{depth:.018,bevelEnabled:true,bevelSize:.006,bevelThickness:.005}),S({color:col,roughness:.6}));s.rotation.x=-Math.PI/2;s.position.y=.006;add(s,h);soft(.095,.07,.17,S({color:col,roughness:.55}),0,.06,.025,{p:h,puff:.7});};
  for(const[x,z,r,col]of[[-1.95,-1.55,.3,0x141414],[-1.76,-1.5,.5,0x141414],[-1.45,-1.6,-.2,0x1c1b1b],[-2.2,-.45,2.8,0x111214],[-2.36,-.5,3,0x111214],[3.15,-.42,1.2,0x202024],[3.3,-.55,1.5,0x202024],[2.6,-1.5,.2,0xd7d7d2],[2.75,-1.55,.4,0x222222]])shoeAt(x,z,r,col);
  const bin=(x,z,col)=>{lathe([[0,.004],[.09,0],[.125,.28],[.135,.29],[.125,.295],[.085,.015],[0,.015]],plastic(col,.35),x,0,z,{p:c});colliders.push([x-.13,x+.13,z-.13,z+.13]);};
  bin(-3.2,-.3,0x2486b8);bin(2.2,-1.72,0xd8b98a);bin(-5.2,-1.72,0xb3201d);
  // one end: black framed glass double door with a lit window above
  const glass=S({color:0x6f8076,roughness:.12,metalness:.2,emissive:0x39432f,emissiveIntensity:.6});
  b(.02,2.12,1.5,glass,X0+.02,1.06,-1.0,{bake:false});
  for(const z of[-1.75,-1.02,-.98,-.25])b(.05,2.16,.06,black,X0+.05,1.08,z);
  for(const y of[.06,.62,1.38,2.14])b(.05,.08,1.56,black,X0+.052,y,-1.0);
  b(.04,.55,1.5,black,X0+.04,.33,-1.0);
  const warm=S({color:0xe8d9a8,emissive:0xf0dfa4,emissiveIntensity:.9,roughness:.4});b(.02,.95,1.5,warm,X0+.02,2.68,-1.0,{bake:false});
  b(.012,.16,.26,paint(0xb02a26),X0+.04,2.45,-1.0);
  // chair by the glass door
  {const h=group(X0+.55,0,-1.55,1.57,c);for(const x of[-.22,.22])for(const z of[-.2,.2])box(.04,.45,.04,black,x,.225,z,{p:h});box(.5,.05,.46,black,0,.47,0,{p:h});box(.5,.4,.05,black,0,.73,-.22,{p:h});colliders.push([X0+.25,X0+.85,-1.85,-1.25]);}
  // other end: water cooler, meter box and the stair rail
  const grey=S({color:0x9a9ea3,roughness:.45});
  b(.4,1.25,.5,grey,X1-.3,.625,-1.1);for(let i=0;i<9;i++)b(.01,.012,.36,black,X1-.505,.18+i*.04,-1.1);
  colliders.push([X1-.55,X1,-1.38,-.82]);
  b(.04,.55,.42,grey,X1-.02,1.75,-.55);b(.3,.42,.55,grey,X1-.75,2.72,-1.55);
  tube([[X1-.1,1.05,-.1],[X1-.55,.75,-.14],[X1-1.05,.45,-.14]],.035,black,c);
  tube([[X1-.3,1.1,-1.36],[X1-.25,.7,-1.5],[X1-.2,.1,-1.55]],.018,black,c);
  // ceiling bulbs
  const bulb=S({color:0xffffff,emissive:0xf4f7ff,emissiveIntensity:4}),off=S({color:0xd9dad6,roughness:.2});
  for(const[x,m]of[[1.7,bulb],[-2.2,off],[4.6,bulb]]){cyl(.05,.05,.04,white,x,H-.02,-1,{p:c});cyl(.025,.025,.06,white,x,H-.07,-1,{p:c});const s=new THREE.Mesh(new THREE.SphereGeometry(.045,24,16),m);s.position.set(x,H-.13,-1);add(s,c,{bake:false,occlude:false});}
  refs.corridor=c;setAtlas(0);
}
