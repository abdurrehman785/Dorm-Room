// Personal belongings, modelled around textures cut from photos of the real things.
import * as THREE from 'three';
import {W,L,H,M,refs,rnd,add,box,cyl,lathe,tube,group,item,origin,pickable,photo,fabric,plastic,metalM,paint,soft,ctex,footShape} from './scene.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const S=o=>new THREE.MeshStandardMaterial(o);
const tex=(n,o)=>photo(n,o);
const pm=(n,o={})=>S({map:tex(n),roughness:.55,...o});
function mesh(geo,mat,p,o){return add(new THREE.Mesh(geo,mat),p,o);}
/* surface from a function of (u,v) */
function sheet(nu,nv,fn,mat,p,keep){
  const pos=[],uv=[],idx=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const[P,T]=fn(i/nu,j/nv);pos.push(P.x,P.y,P.z);uv.push(T[0],T[1]);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){if(keep&&!keep((i+.5)/nu,(j+.5)/nv))continue;const q=j*(nu+1)+i;idx.push(q,q+1,q+nu+1,q+1,q+nu+2,q+nu+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  mat.side=THREE.DoubleSide;return mesh(g,mat,p);
}
const curve=(pts)=>{const c=pts;return s=>{if(s<=c[0][0])return c[0][1];for(let i=1;i<c.length;i++)if(s<=c[i][0]){const[a,b]=c[i-1],[d,e]=c[i],t=(s-a)/(d-a),k=t*t*(3-2*t);return b+(e-b)*(k*.6+t*.4);}return c[c.length-1][1];};};

/* ---------- wall clock ---------- */
export function clock(){
  const g=item('Wall clock',{desc:'Your Heritage clock: matte black stepped frame and a pale wood dial. The hands show the real time.'});
  const cx=1.5,cy=2.2,black=S({color:0x121214,roughness:.5});
  const fr=lathe([[.124,0],[.125,.026],[.131,.036],[.137,.033],[.142,.043],[.149,.045],[.153,.037],[.158,.04],[.165,.026],[.165,0]],black,cx,cy,0,{p:g,s:96});fr.rotation.x=Math.PI/2;
  const face=mesh(new THREE.CircleGeometry(.127,96),S({map:tex('dial'),roughness:.55}),g);face.position.set(cx,cy,.016);
  mesh(new THREE.CircleGeometry(.127,64),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.05,roughness:.02,depthWrite:false}),g,{bake:false,occlude:false}).position.set(cx,cy,.04);
  const hand=(shape,z)=>{const h=group(cx,cy,z,0,g);mesh(new THREE.ExtrudeGeometry(shape,{depth:.0012,bevelEnabled:false,curveSegments:16}),black,h,{bake:false,occlude:false});return h;};
  const spade=(len,w,at)=>{const s=new THREE.Shape();s.moveTo(-w,-.022);s.lineTo(w,-.022);s.lineTo(w*.7,len*at-.016);
    s.bezierCurveTo(w*4.2,len*at-.008,w*3.2,len*at+.014,w*.8,len*at+.022);s.lineTo(0,len);s.lineTo(-w*.8,len*at+.022);s.bezierCurveTo(-w*3.2,len*at+.014,-w*4.2,len*at-.008,-w*.7,len*at-.016);s.closePath();return s;};
  const tail=(s,y,r)=>{const c=new THREE.Shape();c.absarc(0,y,r,0,Math.PI*2);return[s,c];};
  const sec=new THREE.Shape();sec.moveTo(-.0012,-.03);sec.lineTo(.0012,-.03);sec.lineTo(.0005,.108);sec.lineTo(-.0005,.108);
  refs.hands=[hand(tail(spade(.076,.0032,.66),-.026,.006),.02),hand(tail(spade(.112,.0026,.72),-.028,.005),.0235),hand(sec,.027)];
  cyl(.0065,.0065,.008,M.brass,cx,cy,.031,{rx:Math.PI/2,p:g});
}

/* ---------- the printed cutouts on the door wall ---------- */
export function cutouts(){
  const t=tex('cutouts');
  const g=item('Music cutouts',{desc:'Your 24 printed cover cutouts, from the photo of them laid out on the desk.'});
  [[835,447],[877,447],[802,477],[830,479],[872,479],[900,477],[769,512],[798,508],[828,510],[867,511],[894,511],[921,516],[767,540],[794,540],[823,542],[861,543],[889,543],[915,548],[790,568],[820,570],[857,571],[886,572],[815,597],[855,598]].forEach(([px,py],i)=>{
    const p=new THREE.PlaneGeometry(.086,.086),u=p.attributes.uv,cx=i%6,cy=Math.floor(i/6);
    for(let k=0;k<4;k++)u.setXY(k,(cx+u.getX(k)*.98+.01)/6,1-(cy+1-u.getY(k)*.98-.01)/4);
    const m=mesh(p,S({map:t,roughness:.3}),g);m.position.set(1.62+(px-767)*.0052,2.04-(py-447)*.0052,.003+i*.00003);m.rotation.z=(rnd()-.5)*.07;
  });
}

/* ---------- teal cap ---------- */
export function cap(){
  const g=item('Teal cap',{desc:'Your teal "Do Better." cap, hanging on the first hook.',pick:true});
  const h=group(.37,1.762,.046,0,g);h.rotation.set(Math.PI/2,0,.06);   // crown faces out, brim hangs down
  const crownM=S({map:tex('cap_crown'),roughness:.85}),brimM=S({map:tex('cap_brim'),roughness:.8}),teal=fabric(0x14899f,{ns:.7,nr:6});
  const R=.089,Ht=.1,Z=.103;
  sheet(48,20,(u,v)=>{const th=v*Math.PI/2,ph=u*Math.PI*2,r=Math.pow(Math.cos(th),.72);
    const x=R*r*Math.cos(ph),z=Z*r*Math.sin(ph),y=Ht*Math.pow(Math.sin(th),.85)*(1-.1*Math.max(0,-z/Z));
    return[V(x,y,z),[.5+x/(2*R)*.96,.5-z/(2*Z)*.95]];},crownM,h);
  sheet(28,14,(u,v)=>{const a=(u-.5)*2,hw=R*(1-.22*v*v);const x=a*hw,z0=Z*Math.pow(Math.max(0,1-(a*.93)**2),.36),len=.082*Math.pow(Math.max(0,1-a*a*.72),.8);
    const z=z0+v*len;return[V(x,.012-.024*a*a-.012*v,z),[.5+a*.48*(1-.14*v*v),1-v*.95-.025]];},brimM,h);
  tube([[0,Ht*.99,0],[0,Ht+.006,0]],.008,teal,h);
  const band=mesh(new THREE.TorusGeometry(1,.035,8,64),teal,h);band.scale.set(R,Z,.1);band.rotation.x=Math.PI/2;
  pickable(g,{shadow:false});return g;
}

/* ---------- green quilted jacket ---------- */
export function jacket(){
  const g=item('Green jacket',{desc:'Your dark green quilted jacket: stand collar, centre zip and two side pockets, hung from the wardrobe handle.'});
  const front=S({map:tex('jacket'),roughness:.66}),quilt=S({map:tex('quilt',{mirror:true}),roughness:.68});front.color.setRGB(1.75,1.95,1.8);quilt.color.setRGB(1.2,1.32,1.24);
  front.emissiveMap=front.map;front.emissive.setRGB(.2,.23,.2);quilt.emissiveMap=quilt.map;quilt.emissive.setRGB(.05,.06,.05);
  const zc=.5,x0=.135,top=1.13,len=.7;
  const width=v=>curve([[0,.19],[.08,.31],[.25,.34],[.55,.35],[1,.39]])(v);
  const shoulder=(u,v)=>.11*Math.pow(Math.abs(u-.5)*2,1.6)*Math.max(0,1-v*2.2);
  const channel=(u,v)=>Math.pow(Math.abs(Math.sin(Math.PI*(v*10+.55*Math.abs(u-.5)))),.35);
  const place=(u,v,side)=>{const w=width(v),z=zc-(u-.5)*w,y=top-v*len-shoulder(u,v)-.012*Math.sin(u*7)*v;
    const bulge=Math.pow(Math.max(0,Math.sin(Math.PI*(u*.92+.04))),.45)*(.4+.6*Math.min(1,v*5))*(v>.985?.4:1);
    const folds=.011*Math.sin(u*15+v*3)*v+.007*Math.sin(u*31-v*9)*v*v;
    return V(x0+side*bulge*(.036+.016*channel(u,v))+folds,y,z+.008*Math.sin(v*9)*(u-.5));};
  sheet(48,110,(u,v)=>[place(u,v,1),[u,1-v]],front,g);
  sheet(32,60,(u,v)=>[place(u,v,-.55),[u*1.4,(1-v)*1.6]],quilt,g);
  // sleeves hanging at the sides
  for(const s of[-1,1]){
    sheet(24,70,(u,v)=>{const a=u*Math.PI*2,r=(.052-.02*v)*(.88+.14*Math.pow(Math.abs(Math.sin(Math.PI*v*9)),.4))*(v>.94?.82:1)*(v<.06?.5+v*8:1);
      const cz=zc+s*(curve([[0,.1],[.12,.17],[.4,.2],[1,.205]])(v))+.01*Math.sin(v*11+s),cy=1.075-v*.62,cx=x0+.006+.018*Math.sin(v*6+s*2);
      return[V(cx+r*.75*Math.cos(a),cy,cz+r*Math.sin(a)),[u*.5+(s>0?0:.5),(1-v)*1.5]];},quilt,g);
    const cuff=mesh(new THREE.TorusGeometry(.029,.008,8,24),fabric(0x22402f),g);cuff.position.set(x0+.006+.018*Math.sin(6+s*2),.455,zc+s*.205+.01*Math.sin(11+s));cuff.rotation.x=Math.PI/2;
  }
  // stand collar, open at the front
  sheet(48,8,(u,v)=>{const a=(u*.86+.07)*Math.PI*2,r=.05+.006*v+.004*Math.sin(v*Math.PI);
    return[V(x0+r*.62*Math.cos(a),1.082+v*.062-.012*Math.cos(a),zc+r*1.2*Math.sin(a)),[u,v*.8]];},S({map:tex('quilt',{mirror:true}),roughness:.7,color:0xe4f2e8}),g);
  const lab=mesh(new THREE.PlaneGeometry(.04,.024),S({color:0xd9b4ab,roughness:.8}),g);lab.position.set(x0-.02,1.108,zc);lab.rotation.y=Math.PI/2;
  const zip=S({color:0x2c5a45,roughness:.3,metalness:.4});
  tube([0,.08,.2,.35,.5,.65,.8,.9,.99].map(v=>{const p=place(.5,v,1);return[p.x+.004,p.y,p.z];}),.0042,zip,g);
  box(.004,.028,.008,M.metal,place(.5,.09,1).x+.01,place(.5,.09,1).y,zc,{p:g});
  for(const u of[.11,.89])tube([.68,.76,.84,.91].map(v=>{const p=place(u,v,1);return[p.x+.004,p.y,p.z];}),.0048,zip,g);
  tube([[x0-.01,1.125,zc-.015],[.085,1.16,zc],[x0-.01,1.125,zc+.015]],.004,fabric(0x1d3a2b),g);
  return g;
}

/* ---------- shoes ---------- */
const SHOES={
  adidas:{half:[[0,.02],[.05,.037],[.2,.045],[.45,.042],[.7,.054],[.88,.046],[.96,.033],[1,.012]],
    top:[[0,.098],[.08,.114],[.2,.096],[.34,.097],[.5,.099],[.66,.076],[.8,.062],[.93,.052],[1,.034]],
    base:[[0,.008],[.15,.001],[.7,.001],[.86,.006],[1,.02]],lining:0x8d979f,insole:0x101113,lace:0xc7ccd1,tex:'adidas_up',in:'adidas_up',side:1,mid:.036},
  puma:{half:[[0,.022],[.05,.038],[.2,.045],[.45,.043],[.7,.051],[.88,.046],[.96,.034],[1,.014]],
    top:[[0,.08],[.08,.096],[.22,.074],[.38,.08],[.5,.082],[.66,.063],[.82,.049],[.95,.041],[1,.026]],
    base:[[0,.003],[.15,0],[.85,.001],[1,.008]],lining:0xd9dcdd,insole:0x14586a,lace:0xe9e9e6,tex:'puma_up',in:'puma_in',side:-1,mid:.024},
  grey:{half:[[0,.022],[.05,.038],[.2,.044],[.45,.04],[.7,.05],[.88,.045],[.96,.032],[1,.012]],
    top:[[0,.096],[.08,.11],[.22,.082],[.38,.094],[.5,.09],[.66,.067],[.82,.052],[.95,.042],[1,.028]],
    base:[[0,.006],[.15,0],[.75,0],[1,.014]],lining:0x575c63,insole:0x2a2c31,lace:0x17181b,mid:.034}};
function shoe(kind,name,desc,x,z,ry){
  const k=SHOES[kind],g=item(name,{desc,pick:true}),h=group(x,0,z,ry,g),Ln=.272;
  const hw=curve(k.half),tp=curve(k.top),bs=curve(k.base);
  const zz=s=>Ln/2-s*Ln;                       // heel at +z, toe at -z
  const P=(s,th,in_=1)=>{const c=Math.cos(th),n=Math.max(0,Math.sin(th)),b=bs(s)+.004;
    return V(hw(s)*Math.sign(c)*Math.pow(Math.abs(c),.55)*in_,b+(tp(s)-b)*Math.pow(n,.72)*(in_<1?.97:1),zz(s));};
  const hole=(s,th)=>{const p=P(s,th);return((s-.22)/.17)**2+(p.x/(hw(s)*.7))**2<1&&Math.sin(th)>.55;};
  const knit=(c,dk)=>S({roughness:.92,normalMap:fabric(c).normalMap,map:ctex(256,128,(q,w,hh)=>{q.fillStyle=c;q.fillRect(0,0,w,hh);for(let i=0;i<5200;i++){q.fillStyle=rnd()<.5?'rgba(0,0,0,.14)':'rgba(255,255,255,.1)';q.fillRect(rnd()*w,rnd()*hh,2,1);}
    q.fillStyle=dk;q.beginPath();q.moveTo(0,0);q.lineTo(w*.24,0);q.lineTo(w*.1,hh);q.lineTo(0,hh);q.fill();q.strokeStyle=dk;q.lineWidth=7;for(let i=0;i<3;i++){q.beginPath();q.moveTo(w*(.36+i*.08),hh);q.lineTo(w*(.3+i*.08),hh*.35);q.stroke();}})});
  // two sides of the upper; the photographed side carries the logo the right way round
  for(const side of[-1,1]){
    const mat=k.tex?S({map:tex(side===k.side?k.tex:k.in),roughness:kind==='puma'?.48:.85,color:0xf4f4f4}):knit('#6d7077','#3c3f46');
    sheet(64,24,(u,v)=>{const th=side>0?v*Math.PI/2:Math.PI-v*Math.PI/2;return[P(u,th),[u,Math.pow(v,.8)]];},mat,h,
      (u,v)=>!hole(u,side>0?v*Math.PI/2:Math.PI-v*Math.PI/2));
  }
  const lin=fabric(k.lining);
  sheet(48,24,(u,v)=>[P(u*.6,v*Math.PI,.9),[u*3,v*3]],lin,h,(u,v)=>!hole(u*.6,v*Math.PI));
  const rim=[];for(let i=0;i<=28;i++){const a=i/28*Math.PI*2,s=.22+.17*Math.cos(a),X=hw(s)*.7*Math.sin(a);
    const th=Math.acos(Math.sign(X)*Math.pow(Math.min(.98,Math.abs(X)/hw(s)),1/.55));rim.push(P(s,th).toArray());}
  tube(rim,.0065,lin,h);
  const ins=mesh(new THREE.CircleGeometry(1,40),S({color:k.insole,roughness:.9}),h);ins.rotation.x=-Math.PI/2;ins.scale.set(.036,.1,1);ins.position.set(0,k.mid,zz(.27));
  // midsole and outsole
  const sole=(y0,y1,inflate,mat,uvv)=>sheet(64,3,(u,v)=>{const s=u<.5?u*2:(1-u)*2,sd=u<.5?1:-1;return[V(sd*(hw(s)*inflate+.0015),y0(s)+(y1(s)-y0(s))*v,zz(s)+(s<.01?.004:0)-(s>.99?.004:0)),[s,uvv[0]+(uvv[1]-uvv[0])*v]];},mat,h);
  const mid=s=>bs(s)+k.mid*(1-.42*s);
  const soleMat=kind==='grey'?S({color:0xd9d8d2,roughness:.7}):S({map:tex(k.tex),roughness:.6});
  sole(s=>bs(s)+.005,mid,1.04,soleMat,[0,kind==='adidas'?.28:.1]);
  sole(bs,s=>bs(s)+.006,1.05,S({color:kind==='puma'?0xd2d0c8:kind==='adidas'?0x3a3c40:0xc9c8c2,roughness:.8}),[0,1]);
  sheet(40,8,(u,v)=>[V((v-.5)*2*hw(u)*1.04,bs(u),zz(u)),[u,v]],S({color:0x55565a,roughness:.9}),h);
  // tongue, laces and bow
  const ridge=(s,off=0)=>V(off,tp(s)+.0015,zz(s));
  sheet(10,18,(u,v)=>{const s=.34+v*.34,a=(u-.5)*2;return[V(a*.022*(1-.2*v),tp(s)-.008*a*a+.001+(1-v)*(1-v)*.012,zz(s)),[u,1-v]];},fabric(kind==='puma'?0xe4e4e0:kind==='adidas'?0xb4bbc2:0x4b4e55),h);
  if(kind==='adidas'){const lg=mesh(new THREE.PlaneGeometry(.03,.042),pm('adidas_tongue',{roughness:.6}),h);lg.position.set(0,tp(.36)+.014,zz(.37));lg.rotation.x=-1.05;}
  const lace=S({color:k.lace,roughness:.8,normalMap:fabric(0).normalMap});
  const flat=kind==='puma'?.0032:.0026;
  for(let i=0;i<5;i++){const s=.46+i*.048,e=.022-i*.0012;
    for(const d of[-1,1])tube([ridge(s,-e*d).toArray(),[0,tp(s+.022)+.0075+(d>0?.0012:0),zz(s+.022)],ridge(s+.044,e*d).toArray()],flat,lace,h);
    for(const d of[-1,1]){const q=mesh(new THREE.TorusGeometry(.0032,.001,6,14),M.metal,h);q.position.copy(ridge(s,e*d));q.rotation.x=-Math.PI/2;}}
  const bs0=.45,by=tp(bs0)+.01,bz=zz(bs0);
  for(const d of[-1,1]){tube([[0,by,bz],[d*.026,by+.014,bz-.012],[d*.046,by+.006,bz-.002],[d*.028,by+.002,bz+.012],[0,by,bz]],flat,lace,h);
    tube([[0,by,bz],[d*.016,by+.006,bz-.02],[d*.043,by-.012,bz-.038],[d*.052,by-.038,bz-.044]],flat,lace,h);}
  soft(.014,.009,.012,lace,0,by+.001,bz,{p:h,puff:.6});
  pickable(g);
}
export function shoes(){
  const d1='Your white Puma sneaker with the gold wordmark and dark teal heel.',d2='Your grey Adidas runner with the three orange stripes and navy heel.',d3='Your grey sneaker with black laces.';
  shoe('puma','White Puma sneaker (left)',d1,.2,1.45,1.4);shoe('puma','White Puma sneaker (right)',d1,.215,1.6,1.5);
  shoe('adidas','Adidas runner (left)',d2,.21,1.07,1.6);shoe('adidas','Adidas runner (right)',d2,.22,1.22,1.72);
  shoe('grey','Grey sneaker (left)',d3,.19,.78,1.55);shoe('grey','Grey sneaker (right)',d3,.19,.915,1.62);
}

/* ---------- Hush Puppies slides ---------- */
export function slides(){
  const rub=S({color:0x2a2220,roughness:.55,normalMap:fabric(0).normalMap,normalScale:new THREE.Vector2(.25,.25)});
  const bed=S({color:0x241e1d,roughness:.42});
  const strapM=S({map:tex('strap'),roughness:.55,side:THREE.DoubleSide,color:0xd8c8c0}),edge=S({color:0x34231d,roughness:.5});
  for(const[x,z,r,n]of[[1.28,1.35,.9,'Hush Puppies slide (left)'],[1.15,1.53,1.15,'Hush Puppies slide (right)']]){
    const g=item(n,{desc:'Your dark brown Hush Puppies slide with the stitched strap.',pick:true}),h=group(x,0,z,r,g);
    const sole=mesh(new THREE.ExtrudeGeometry(footShape(.112,.278),{depth:.022,bevelEnabled:true,bevelSize:.007,bevelThickness:.007,bevelSegments:6,curveSegments:48}),rub,h);sole.rotation.x=-Math.PI/2;sole.position.y=.007;
    const rim=footShape(.108,.272).getSpacedPoints(90).map(p=>[p.x,.038,-p.y]);tube(rim,.0055,rub,h);
    const pad=mesh(new THREE.ShapeGeometry(footShape(.092,.25),48),bed,h);pad.rotation.x=-Math.PI/2;pad.position.y=.0372;
    sheet(40,20,(u,v)=>{const a=(u-.5)*Math.PI,zz=-.078+v*.092,half=.058+.002*(1-v);
      return[V(Math.sin(a)*half,.032+Math.pow(Math.max(0,Math.cos(a)),.7)*(.043-.008*v),zz),[u,1-v]];},strapM,h);
    for(const v of[0,1])tube([...Array(13)].map((_,i)=>{const a=(i/12-.5)*Math.PI,half=.058+.002*(1-v);return[Math.sin(a)*half,.032+Math.pow(Math.max(0,Math.cos(a)),.7)*(.043-.008*v),-.078+v*.092];}),.0028,edge,h);
    pickable(g);
  }
}

/* a turned object whose front half shows its printed label */
function labelled(profile,label,back,x,y,z,p,{depth=1,rough=.35}={}){
  const R=Math.max(...profile.map(q=>q[0])),hh=Math.max(...profile.map(q=>q[1]));
  const pts=profile.map(([r,y])=>new THREE.Vector2(r,y));
  const front=new THREE.LatheGeometry(pts,40,Math.PI,Math.PI),rear=new THREE.LatheGeometry(pts,40,0,Math.PI);
  const a=front.attributes.position,u=front.attributes.uv;
  for(let i=0;i<a.count;i++)u.setXY(i,.5+a.getZ(i)/(2*R)*.97,a.getY(i)/hh*.98+.01);
  for(const[geo,mat]of[[front,S({map:tex(label),roughness:rough})],[rear,S({color:back,roughness:rough})]]){
    mat.side=THREE.DoubleSide;const m=mesh(geo,mat,p);m.position.set(x,y,z);m.scale.x=depth;}
}

/* ---------- shelf contents, as photographed ---------- */
export function shelfThings(sx){
  const small=(name,desc,fn)=>{const g=item(name,{desc,pick:true});fn(g);pickable(g);return g;};
  const Y=1.467;
  // left bay, bottom: plate, small jar, mug, bread
  small('White plate','White plate with a few crumbs.',g=>{lathe([[0,.003],[.05,0],[.075,.018],[.092,.026],[.089,.03],[.062,.016],[0,.012]],plastic(0xe6e6e2,.18),sx,Y,.42,{p:g});for(let i=0;i<6;i++)box(.008,.004,.008,paint(0xb26a4a),sx+(rnd()-.5)*.06,Y+.015,.42+(rnd()-.5)*.06,{p:g});});
  small('Small jar','Small jar with a green label.',g=>{cyl(.031,.031,.055,plastic(0x2a2a26,.2),sx+.04,Y+.028,.53,{p:g});cyl(.0318,.0318,.026,paint(0xd8dccf,.5),sx+.04,Y+.02,.53,{p:g});cyl(.032,.032,.009,plastic(0x4f8c4a),sx+.04,Y+.004,.53,{p:g});});
  small('Espresso mug','Your tan "Espresso" mug with the coffee beans and black rim.',g=>{
    const x=sx-.06,z=.63,tan=0xc59c78;
    labelled([[0,0],[.033,0],[.0395,.008],[.0425,.028],[.043,.096]],'mug',tan,x,Y,z,g,{rough:.3});
    lathe([[.043,.096],[.04,.097],[.0385,.092],[.037,.014],[0,.012]],plastic(tan,.3),x,Y,z,{p:g});
    const rim=mesh(new THREE.TorusGeometry(.0413,.0027,12,64),M.gloss,g);rim.position.set(x,Y+.0965,z);rim.rotation.x=Math.PI/2;
    const hd=mesh(new THREE.TorusGeometry(.0265,.0068,16,40,Math.PI*1.12),plastic(tan,.3),g);hd.position.set(x,Y+.052,z+.04);hd.rotation.set(0,-Math.PI/2,-Math.PI*.56);
  });
  small('Vitamin bread','The red bag of vitamin-enriched bread.',g=>{
    const red=S({color:0xb4121c,roughness:.25}),front=S({map:tex('bread'),roughness:.22});
    const geo=new THREE.BoxGeometry(.11,.13,.15,6,10,10),a=geo.attributes.position;
    for(let i=0;i<a.count;i++){const X=a.getX(i),y=a.getY(i),Z=a.getZ(i),t=(y+.065)/.13,k=1-.28*t*t;
      a.setXYZ(i,X*k+.004*Math.sin(y*90+Z*60),y+.004*Math.sin(Z*75+X*40),Z*(1-.12*t*t)+.004*Math.sin(y*65));}
    geo.computeVertexNormals();const m=new THREE.Mesh(geo,[red,front,red,red,red,red]);m.position.set(sx+.045,Y+.067,.785);add(m,g);
    soft(.06,.045,.07,S({color:0xd8232b,roughness:.2,metalness:.2}),sx+.04,Y+.145,.77,{p:g,wr:.01});soft(.04,.035,.05,S({color:0xe8b23a,roughness:.3}),sx+.05,Y+.14,.815,{p:g,wr:.008});});
  // right bay, bottom
  small('Red hairbrush','Round brush with a red and black handle.',g=>{const h=group(sx-.04,Y+.022,.985,-.5,g);tube([[-.09,-.012,0],[-.02,-.004,0]],.011,plastic(0x7a1e16,.3),h);tube([[-.02,-.004,0],[.02,0,0]],.008,M.black,h);
    cyl(.012,.012,.075,M.black,.055,0,0,{rz:Math.PI/2,p:h});for(let i=0;i<150;i++){const t=rnd()*6.28,u=.022+rnd()*.066;cyl(.0006,.0006,.018,M.black,u,Math.sin(t)*.018,Math.cos(t)*.018,{p:h,s:4,rx:Math.PI/2-t});}});
  small('Blue brush','Blue plastic hairbrush.',g=>{const h=group(sx-.085,Y+.014,1.01,.25,g),b=plastic(0x1f4fae,.2);soft(.11,.02,.028,b,-.02,0,0,{p:h,puff:.4});soft(.085,.016,.042,b,.06,0,0,{p:h,puff:.5});for(let i=0;i<60;i++)cyl(.001,.001,.02,M.black,.028+rnd()*.064,.016,(rnd()-.5)*.03,{p:h,s:5});});
  small('Vaseline jelly','Vaseline BlueSeal petroleum jelly.',g=>labelled([[0,0],[.03,0],[.041,.014],[.043,.034],[.04,.058],[.041,.062],[.038,.08],[0,.083]],'jar',0xd9dca0,sx-.04,Y,1.065,g,{depth:.68,rough:.2}));
  small('Vaseline lotion','Vaseline Deep Restore body lotion.',g=>labelled([[0,0],[.033,0],[.036,.008],[.0345,.07],[.0355,.128],[.033,.14],[.0345,.142],[.034,.172],[.03,.176],[0,.176]],'lotion',0xe6cf66,sx-.035,Y,1.155,g,{depth:.56}));
  const mir=item('Round mirror',{desc:'Round standing mirror with a brown and gold rim. It really reflects.'});
  {const x=W-.075,y=Y+.085,z=1.215,gold=metalM(0xa8752f,.28),brown=plastic(0x46230f,.18);
   const a=mesh(new THREE.TorusGeometry(.064,.008,16,64),brown,mir);a.position.set(x,y,z);a.rotation.y=Math.PI/2;
   const b=mesh(new THREE.TorusGeometry(.056,.0026,10,64),gold,mir);b.position.set(x-.006,y,z);b.rotation.y=Math.PI/2;
   cyl(.062,.062,.006,brown,x+.004,y,z,{rz:Math.PI/2,p:mir});lathe([[0,0],[.028,0],[.022,.008],[.008,.014],[.008,.02]],brown,x,Y,z,{p:mir});
   refs.mirrorAt=V(x-.002,y,z);refs.mirrorR=.055;}
  small('White spoon','White plastic spoon.',g=>{const h=group(sx-.05,Y+.006,1.29,1.2,g),w=plastic(0xeeeeea,.25);box(.09,.005,.01,w,0,0,0,{p:h,r:.002});soft(.038,.012,.027,w,.058,.002,0,{p:h,puff:.7});});
  small('Fa roll-on','Fa Caribbean Wave roll-on with the green cap.',g=>labelled([[0,0],[.019,0],[.022,.006],[.021,.07],[.019,.078],[.022,.08],[.022,.12],[.017,.127],[0,.128]],'fa',0x52b04c,sx-.045,Y,1.33,g,{rough:.18}));
  small('AXE body spray','AXE Dark Temptation deodorant spray.',g=>labelled([[0,0],[.025,0],[.0265,.006],[.0265,.118],[.022,.128],[.0245,.13],[.0245,.156],[.021,.16],[0,.16]],'axe',0x131314,sx-.01,Y,1.385,g,{rough:.3}));
  small('Grey plastic bag','A crumpled grey shopping bag.',g=>soft(.14,.085,.13,S({color:0x55585e,roughness:.32,metalness:.25,normalMap:refs.wrinkle}),sx+.03,Y+.043,1.465,{p:g,wr:.024}));
  small('White tube','A white tube lying flat.',g=>{const h=group(sx-.09,Y+.019,1.485,.35,g);cyl(.012,.019,.1,plastic(0xe8e4d8,.3),0,0,0,{rz:Math.PI/2,p:h});cyl(.013,.013,.018,plastic(0xddd8c8),.058,0,0,{rz:Math.PI/2,p:h});});
  // middle shelf: tissue rolls and folded papers
  for(const[z,n]of[[1.4,'Tissue roll (spare)'],[1.49,'Tissue roll (spare, second)']])small(n,'A spare roll on the upper shelf.',g=>{const c=soft(.1,.09,.085,S({color:0xefeeea,roughness:.95,normalMap:refs.terry}),sx,1.916,z,{p:g,puff:.45,wr:.003});});
  small('Folded papers','A little stack of folded notes.',g=>{for(let i=0;i<6;i++)box(.09,.0045,.08,paint(0xe9e9e6,.9,.1),sx,1.874+i*.005,1.17+(rnd()-.5)*.008,{p:g,ry:(rnd()-.5)*.18});});
}

/* ---------- the register ---------- */
export function register(){
  const g=item('Register',{desc:'Your Galaxy 6-subject register: white cover with blue and purple rings, spiral bound.',pick:true});
  const h=group(2.68,.783,.255,.1,g);
  box(.21,.03,.268,paint(0xe9e6da,.9),.002,.019,0,{p:h,r:.002});
  box(.216,.003,.272,paint(0xd9d6cf,.5),0,.0017,0,{p:h});
  box(.216,.0025,.272,paint(0xeceae4,.35),0,.0355,0,{p:h});
  const c=mesh(new THREE.PlaneGeometry(.272,.216),S({map:tex('register'),roughness:.26}),h);c.rotation.set(-Math.PI/2,0,-Math.PI/2);c.position.y=.0371;
  const wire=metalM(0x2a2b2e,.3);
  for(let i=0;i<25;i++){const r=mesh(new THREE.TorusGeometry(.019,.0012,6,28),wire,h);r.position.set(-.108,.019,-.125+i*.0104);r.rotation.y=.12;}
  pickable(g);
}

/* extra detail on the clay pot and router comes from the desk photo */
export function frostedDoor(){
  // nothing behind the washroom door is modelled: only a frosted pane and the message
  const t=ctex(768,1968,(q,w,h)=>{
    const gr=q.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#c4ced0');gr.addColorStop(.6,'#a9b6b9');gr.addColorStop(1,'#8e9a9c');q.fillStyle=gr;q.fillRect(0,0,w,h);
    q.filter='blur(70px)';for(let i=0;i<60;i++){q.fillStyle=['rgba(240,246,248,.5)','rgba(110,130,136,.35)','rgba(190,204,208,.5)'][i%3];q.beginPath();q.ellipse(rnd()*w,rnd()*h,60+rnd()*150,90+rnd()*260,0,0,7);q.fill();}
    q.filter='none';for(let i=0;i<26000;i++){q.fillStyle=rnd()<.5?'rgba(255,255,255,.13)':'rgba(40,60,66,.08)';q.fillRect(rnd()*w,rnd()*h,3,3);}
    q.fillStyle='rgba(24,30,34,.74)';q.beginPath();q.roundRect(34,640,w-68,180,44);q.fill();
    q.fillStyle='#fff';q.textAlign='center';q.textBaseline='middle';q.font='700 80px system-ui,"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';q.fillText('Do you mind? 😅',w/2,734);
  });
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.875,2.24),new THREE.MeshBasicMaterial({map:t,toneMapped:false}));
  m.position.set(.56,1.115,L+.022);m.rotation.y=Math.PI;add(m,refs.shell,{bake:false,occlude:false});m.visible=false;refs.frost=m;
}
