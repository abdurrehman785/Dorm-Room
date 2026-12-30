// Rendering, first-person movement, interaction and sound.
import * as THREE from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {W,W2,L,H,STEP,scene,meshes,items,colliders,refs,M,build} from './scene.js';

const $=id=>document.getElementById(id);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const exporting=location.search.includes('export');

const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
// gentle highlight roll-off, leaves mid tones as photographed
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) { color*=toneMappingExposure;
     vec3 k=vec3(.68), o=max(color-k,0.0); return min(color,k)+(1.0-k)*o/(o+(1.0-k)); }`);
renderer.toneMapping=THREE.CustomToneMapping;
document.body.prepend(renderer.domElement);
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.03,30);
camera.rotation.order='YXZ';scene.add(camera);

const state={light:true,fan:false,navy:true,laptop:false,boil:false,heater:false,muted:false};
refs.state=state;

/* ---------- lighting ---------- */
// Reflections come from a cube map captured inside the finished room and box-projected.
function patch(mat,lightmapped){
  if(!mat.isMeshStandardMaterial||mat.userData.patched)return;
  mat.userData.patched=true;
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 vRoomPos;\n'+sh.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
       { vec4 rp=vec4(transformed,1.0);
         #ifdef USE_INSTANCING
           rp=instanceMatrix*rp;
         #endif
         vRoomPos=(modelMatrix*rp).xyz; }`);
    let chunk=THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
      'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
      `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
       { vec3 lo=vec3(0.0), hi=vec3(${W2.toFixed(2)},${H.toFixed(2)},${L.toFixed(2)});
         vec3 rd=reflectVec; rd+=step(abs(rd),vec3(1e-4))*1e-4;
         vec3 t=max((hi-vRoomPos)/rd,(lo-vRoomPos)/rd);
         float d=max(min(min(t.x,t.y),t.z),0.0);
         reflectVec=mix(normalize(vRoomPos+rd*d-vec3(1.55,1.5,2.1)),reflectVec,roughness); }`);
    sh.fragmentShader='varying vec3 vRoomPos;\n'+sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>',chunk);
    if(lightmapped)sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_maps>',
      THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );',''));
  };
  mat.customProgramCacheKey=()=>'room'+lightmapped;
}
const probeLit=[],lmLit=[];
let lmOn,lmOff,lmHall;
async function applyLightmaps(){
  const info=await (await fetch('./lm.json')).json();
  const uv=new Uint16Array(await (await fetch('./lm_uv.bin')).arrayBuffer());
  const tl=new THREE.TextureLoader();
  [lmOn,lmOff,lmHall]=await Promise.all(['lm_on','lm_off','lm_c'].map(n=>tl.loadAsync(`./${n}.jpg`)));
  for(const t of[lmOn,lmOff,lmHall]){t.colorSpace=THREE.SRGBColorSpace;t.channel=1;t.flipY=true;t.anisotropy=4;}
  const baked=meshes.filter(m=>m.userData.bake);
  if(baked.length!==info.n.length)throw new Error('lightmap does not match the room');
  const clones=new Map();let at=0;
  baked.forEach((m,i)=>{
    if(m.geometry.index)m.geometry=m.geometry.toNonIndexed();
    const n=m.geometry.attributes.position.count;
    if(n!==info.n[i])throw new Error('lightmap does not match mesh '+i);
    const a=new Float32Array(n*2);for(let k=0;k<n*2;k++)a[k]=uv[at+k]/65535;at+=n*2;
    m.geometry.setAttribute('uv1',new THREE.BufferAttribute(a,2));
    const hall=info.a[i]===1,key=m.material.uuid+hall;
    let c=clones.get(key);
    if(!c&&hall){c=m.material.clone();c.lightMap=lmHall;c.lightMapIntensity=Math.PI*2;clones.set(key,c);}
    if(!c){c=m.material.clone();c.lightMap=lmOn;c.lightMapIntensity=Math.PI*2;patch(c,true);clones.set(key,c);lmLit.push(c);
      // keep references used by the bedding switch pointing at the live material
      if(m.material===refs.sheets.mat)refs.sheets.live=c;}
    m.material=c;
  });
  const seen=new Set();
  for(const m of meshes)if(!m.userData.bake&&m.material.isMeshStandardMaterial&&!seen.has(m.material)){seen.add(m.material);patch(m.material,false);probeLit.push(m.material);}
}
const cubeRT=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType});
const cube=new THREE.CubeCamera(.05,12,cubeRT);cube.position.set(1.55,1.5,2.1);scene.add(cube);
const pmrem=new THREE.PMREMGenerator(renderer);
let probe=null;
const fill=new THREE.HemisphereLight(0xfff6e8,0x6a5440,.25);scene.add(fill);
const lapGlow=new THREE.PointLight(0x9fc0ff,0,1.2,2);lapGlow.position.set(2.62,.95,.8);scene.add(lapGlow);
const heatGlow=new THREE.PointLight(0xff7a2a,0,1.4,2);heatGlow.position.set(1.66,.2,2.86);scene.add(heatGlow);
function capture(){
  const old=probe;
  for(const m of [...probeLit,...lmLit])m.envMap=old?old.texture:null;
  cube.update(renderer,scene);
  probe=pmrem.fromCubemap(cubeRT.texture);
  for(const m of probeLit){m.envMap=probe.texture;m.envMapIntensity=m.metalness>.5?1.15:1;m.needsUpdate=true;}
  for(const m of lmLit){m.envMap=probe.texture;m.envMapIntensity=.75;m.needsUpdate=true;}
  old?.dispose();
}
function setLight(){
  const on=state.light;
  for(const m of lmLit)m.lightMap=on?lmOn:lmOff;
  refs.tube.emissiveIntensity=on?3:0;
  fill.intensity=on?.25:.08;
  renderer.toneMappingExposure=on?1:1.05;
  refs.rockLight.rotation.x=on?-.16:.16;
  capture();
}

/* ---------- sound (all synthesised) ---------- */
let ac,master,noiseBuf;const loops={};
function initAudio(){
  if(ac){ac.resume();return;}
  try{ac=new AudioContext();}catch{return;}
  master=ac.createGain();master.gain.value=state.muted?0:.8;master.connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);const d=noiseBuf.getChannelData(0);let b=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=(b+.02*w)/1.02;d[i]=b*2.6+w*.12;}
  const loop=(f,type,q,gain,rate=1)=>{const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;s.loop=true;s.playbackRate.value=rate;fl.type=type;fl.frequency.value=f;fl.Q.value=q;g.gain.value=gain;s.connect(fl).connect(g).connect(master);s.start();return{g,fl};};
  loops.room=loop(260,'lowpass',.5,.05);loops.fan=loop(520,'lowpass',.8,0);loops.heat=loop(1400,'bandpass',.6,0,1.3);loops.boil=loop(700,'bandpass',1.2,0,.8);
  const hum=ac.createOscillator(),hg=ac.createGain();hum.frequency.value=100;hg.gain.value=state.light?.004:0;hum.connect(hg).connect(master);hum.start();loops.hum={g:hg};
}
function burst(f,dur,gain,{type='bandpass',q=1,to=f,delay=0}={}){
  if(!ac)return;const t=ac.currentTime+delay,s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f,t);fl.frequency.exponentialRampToValueAtTime(to,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(fl).connect(g).connect(master);s.start(t,Math.random()*2);s.stop(t+dur+.05);
}
const sounds={
  click:()=>burst(3200,.05,.5,{q:3}),
  door:()=>{burst(900,.07,.4,{q:2});burst(240,.7,.18,{q:9,to:400,delay:.05});},
  creak:()=>{burst(1500,.04,.25,{q:3});burst(420,.45,.12,{q:14,to:600,delay:.04});},
  drawer:()=>{burst(700,.35,.22,{to:420});burst(1100,.06,.25,{delay:.34});},
  drag:()=>burst(320,.4,.3,{q:2,to:220}),
  curtain:()=>{for(let i=0;i<5;i++)burst(3000,.16,.09,{delay:i*.09,q:.7});},
  cloth:()=>{burst(1600,.3,.18,{q:.5});burst(1000,.3,.15,{q:.5,delay:.2});},
  water:()=>{for(let i=0;i<14;i++)burst(600+Math.random()*900,.09,.12,{q:6,delay:i*.07});},
  pick:()=>burst(900,.08,.15),
  step:()=>burst(170+Math.random()*60,.11,.2,{type:'lowpass'}),
  tick:(v)=>burst(4200,.02,v,{q:8}),
};

/* ---------- interactions ---------- */
const anims=new Set();
function animate(key,dur,fn){for(const a of anims)if(a.key===key){anims.delete(a);}anims.add({key,t:0,dur,fn});}
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
let toastT=0;
function toast(msg){$('toast').textContent=msg;toastT=2.4;}
const inRect=([a,b,c,d],x,z,r=R)=>x>a-r&&x<b+r&&z>c-r&&z<d+r;
const doorColliders=new Map();
/* nearest standing place that is out of the way of something about to move */
function stepAside(blocks){
  let best=null,bd=9;
  const out=P.z<-.04,[z0,z1]=out?[-1.7,-.29]:[R,L];
  for(let x=out?-1:R;x<(out?3:W2);x+=.07)for(let z=z0;z<z1;z+=.07){const d=Math.hypot(x-P.x,z-P.z);if(d<bd&&free(x,z)&&!blocks(x,z)){bd=d;best=[x,z];}}
  return best;
}
function operate(it){
  const a=it.action;if(!a)return;
  if(a.run){a.run();sounds[a.sound]?.();return;}
  const g=it.group,opening=!it.open;
  // if the player is in the way, back them off first instead of refusing
  let blocks=null;
  if(a.kind==='swing'&&it.name!=='Upper cupboard'){
    const len=it.name==='Entrance door'?.97:it.name==='Washroom door'?.88:it.name==='Desk cupboard'?.4:.54,h=g.position;
    blocks=(x,z)=>(it.name!=='Entrance door'||z>-.3)&&Math.hypot(x-h.x,z-h.z)<len+R;
  }else if(a.kind==='slide'&&opening){
    it.base??=g.position.clone();
    const b=new THREE.Box3().setFromObject(g).translate(a.offset);
    blocks=a.blocked?(x,z)=>inRect(a.blocked,x,z,0):(x,z)=>inRect([b.min.x,b.max.x,b.min.z,b.max.z],x,z);
  }
  const washroom=it.name==='Washroom door';
  if(blocks&&blocks(P.x,P.z)){
    // at the washroom, step back to a spot that faces the doorway
    const to=washroom&&free(.8,2.5)?[.8,2.5]:stepAside(blocks);
    if(!to){toast('There is no room to open that from here');return;}
    const[x0,z0]=[P.x,P.z];
    const y0=P.yaw,p0=P.pitch;let y1=Math.atan2(to[0]-.56,to[1]-L),p1=Math.atan2(1.4-EYE,Math.hypot(to[0]-.56,to[1]-L));
    if(!washroom){y1=y0;p1=p0;}
    while(y1-y0>Math.PI)y1-=2*Math.PI;while(y1-y0<-Math.PI)y1+=2*Math.PI;
    animate('player',.55,k=>{P.x=x0+(to[0]-x0)*k;P.z=z0+(to[1]-z0)*k;P.yaw=y0+(y1-y0)*k;P.pitch=p0+(p1-p0)*k;});
  }
  it.open=opening;sounds[a.sound]?.();a.onToggle?.(opening);
  if(washroom&&opening)refs.frost.visible=true;
  // whatever has swung or slid out becomes solid too
  for(const c of doorColliders.get(it)||[])colliders.splice(colliders.indexOf(c),1);doorColliders.delete(it);
  const settle=()=>{
    if(washroom&&!it.open)refs.frost.visible=false;
    if(!it.open||a.onToggle||a.kind==='gather')return;
    if(it.name==='Entrance door'){
      // follow the leaf itself, so the doorway stays wide enough to walk through
      const h=g.position,list=[];
      for(let s=.08;s<.95;s+=.08){const x=h.x+Math.cos(a.angle)*s,z=h.z-Math.sin(a.angle)*s;list.push([x-.025,x+.025,z-.025,z+.025]);}
      const keep=list.filter(c=>!inRect(c,P.x,P.z));colliders.push(...keep);doorColliders.set(it,keep);return;}
    const b=new THREE.Box3().setFromObject(g);if(b.min.y>2)return;
    const c=[b.min.x,b.max.x,b.min.z,b.max.z];
    if(!inRect(c,P.x,P.z)){colliders.push(c);doorColliders.set(it,[c]);}
  };
  if(a.kind==='swing'){
    const from=g.rotation.y,to=opening?a.angle:0;
    animate(it,.85,k=>{g.rotation.y=from+(to-from)*k;if(k===1)settle();});
  }else if(a.kind==='slide'){
    it.base??=g.position.clone();
    const from=g.position.clone(),to=opening?it.base.clone().add(a.offset):it.base.clone();
    animate(it,.6,k=>{g.position.lerpVectors(from,to,k);if(k===1)settle();});
  }else if(a.kind==='gather'){
    const t=a.target,from=t.scale.x,to=opening?.3:1;
    animate(it,1.2,k=>t.scale.set(from+(to-from)*k,1,1+(1-(from+(to-from)*k))*.8));
  }
}
const api={
  light(){state.light=!state.light;if(loops.hum)loops.hum.g.gain.value=state.light?.004:0;setLight();ui();},
  fan(){state.fan=!state.fan;refs.rockFan.rotation.x=state.fan?-.16:.16;ui();},
  bedding(){state.navy=!state.navy;const s=refs.sheets,map=state.navy?s.navy:s.purple;
    for(const m of[s.live||s.mat]){m.map=map;m.needsUpdate=true;}
    s.pillow.map=state.navy?s.pillowNavy:s.purple;s.pillow.needsUpdate=true;},
  laptop(){state.laptop=!state.laptop;refs.screen.mesh.material.emissiveIntensity=state.laptop?.9:0;lapGlow.intensity=state.laptop?.25:0;drawScreen();},
  boil(){state.boil=!state.boil;refs.led.emissiveIntensity=state.boil?4:.15;state.boilT=0;},
  heater(){state.heater=!state.heater;refs.glow.emissiveIntensity=state.heater?2.2:0;heatGlow.intensity=state.heater?.35:0;},
  pour(){toast('You pour a glass of water');},
};
refs.api=api;
function drawScreen(){
  const{canvas,tex}=refs.screen,g=canvas.getContext('2d'),d=new Date();
  const gr=g.createLinearGradient(0,0,640,400);gr.addColorStop(0,'#14264a');gr.addColorStop(1,'#4a6a9a');g.fillStyle=gr;g.fillRect(0,0,640,400);
  g.fillStyle='#fff';g.textAlign='center';g.font='200 92px system-ui';g.fillText(d.toTimeString().slice(0,5),320,170);
  g.font='24px system-ui';g.fillText(d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}),320,215);
  g.globalAlpha=.7;g.font='18px system-ui';g.fillText('Locked',320,340);g.globalAlpha=1;tex.needsUpdate=true;
}

/* highlight: a faint warm glaze over whatever the crosshair is on */
const glaze=new THREE.MeshBasicMaterial({color:0xffd9a0,transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide});
let overlays=[],focus=null;
function setFocus(it){
  if(it===focus)return;focus=it;
  for(const o of overlays)o.parent?.remove(o);overlays=[];
  if(!it)return;
  const list=[];it.group.traverse(n=>{if(n.isMesh&&!n.userData.glaze&&!n.isInstancedMesh)list.push(n);});
  for(const n of list){const o=new THREE.Mesh(n.geometry,glaze);o.userData.glaze=true;o.raycast=()=>{};n.add(o);overlays.push(o);}
}

/* holding and inspecting */
let held=null,looking=null;
const holder=new THREE.Group();camera.add(holder);
const handLight=new THREE.PointLight(0xfff4e6,0,1.5,2);handLight.position.set(.25,.2,-.1);camera.add(handLight);
function pickUp(it){
  if(held||looking)return;setFocus(null);
  const g=it.group;held={it,parent:g.parent,spin:new THREE.Group(),zoom:1,t:0};
  holder.add(held.spin);held.spin.attach(g);
  const from={p:held.spin.position.clone(),gp:g.position.clone()};
  const s=it.size||V(.2,.2,.2),rad=Math.max(s.x,s.y,s.z)/2;
  held.dist=Math.max(.24,rad*2.6);
  // bring the object's middle to the spin centre
  held.from=g.position.clone();held.fromQ=g.quaternion.clone();
  held.toQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(s.y<.06?1.15:.18,-.35,0));
  if(it.shadow)it.shadow.visible=false;
  animate('held',.5,k=>{if(!held)return;g.position.copy(held.from).multiplyScalar(1-k);held.spin.position.set(0,0,-held.dist*k);g.quaternion.slerpQuaternions(held.fromQ,held.toQ,k);});
  // start the spin group at the camera so the object flies in from where it was
  g.position.copy(held.from);
  handLight.intensity=.35;sounds.pick();card(it,'Drag to turn it · scroll to bring it closer · click or E to put it back');
}
function putBack(){
  if(!held)return;const{it,parent,spin}=held,g=it.group;held=null;handLight.intensity=0;$('card').hidden=true;
  parent.attach(g);const p=g.position.clone(),q=g.quaternion.clone();holder.remove(spin);sounds.pick();
  animate(it,.5,k=>{g.position.lerpVectors(p,it.home.p,k);g.quaternion.slerpQuaternions(q,it.home.q,k);if(k===1&&it.shadow)it.shadow.visible=true;});
}
function card(it,hint){$('cName').textContent=it.name;$('cDesc').textContent=it.desc||'';$('cHint').textContent=hint;$('card').hidden=false;}
function study(it){
  const b=new THREE.Box3().setFromObject(it.group),c=b.getCenter(V(0,0,0)),s=b.getSize(V(0,0,0));
  const d=c.distanceTo(camera.position);
  looking={it,yaw:Math.atan2(camera.position.x-c.x,camera.position.z-c.z),pitch:Math.atan2(c.y-camera.position.y,Math.hypot(c.x-camera.position.x,c.z-camera.position.z)),
    fov:THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.max(s.x,s.y,s.z)*.65/d)),22,62)};
  // take the short way round
  while(looking.yaw-P.yaw>Math.PI)looking.yaw-=2*Math.PI;while(looking.yaw-P.yaw<-Math.PI)looking.yaw+=2*Math.PI;
  card(it,(it.action?'E to use it · ':'')+'click or walk to leave');
}
function leaveStudy(){looking=null;$('card').hidden=true;}

/* ---------- player ---------- */
const R=.19,EYE=1.62;
const P={x:1.3,z:1.95,yaw:-.45,pitch:-.2,eye:EYE,fov:70};
let frontDoor=null;
const inside=(x,z)=>x>R&&z>R&&z<L-R&&x<(z<STEP+R?W:W2)-R;
const doorway=(x,z)=>!!frontDoor?.open&&x>.19+R&&x<1.135-R&&z<=R&&z>-.1-R-.02;
const hallway=(x,z)=>z<=-.1-R&&z>-1.9+R&&x>-6.4+R&&x<6.4-R;
const free=(x,z)=>(inside(x,z)||doorway(x,z)||hallway(x,z))&&!colliders.some(([a,b,c,d])=>{
  const dx=x-Math.max(a,Math.min(x,b)),dz=z-Math.max(c,Math.min(z,d));return dx*dx+dz*dz<R*R;});
const views=[[1.3,.42,1.85,2.15,1.3,2.9,88],[1.25,3.45,1.95,1.75,.6,1.2,82],[.6,3.3,1.85,2.4,.6,1.0,78],[1.0,1.0,1.7,2.15,.3,3.3,74]];
let preset=false;
const vel=new THREE.Vector2(),keys=new Set();
function go(i){const[x,z,y,tx,ty,tz,f]=views[i];leaveStudy();putBack();Object.assign(P,{x,z,eye:y,fov:f,yaw:Math.atan2(x-tx,z-tz),pitch:Math.atan2(ty-y,Math.hypot(tx-x,tz-z))});preset=true;vel.set(0,0);}
function unpreset(){if(!preset)return;preset=false;P.fov=70;if(!free(P.x,P.z)){P.x=1.3;P.z=1.9;}}

const ray=new THREE.Raycaster(),mid=new THREE.Vector2();
const targets=()=>meshes.filter(m=>m.userData.item&&m.userData.item.name);
let pickList=null,washroomDoor=null;
function aim(){
  if(held||looking){setFocus(null);return;}
  pickList??=meshes.filter(m=>!m.isInstancedMesh);
  ray.setFromCamera(mid,camera);ray.far=2.4;
  const h=ray.intersectObjects(pickList,false)[0];
  // looking at the frosted pane counts as looking at the washroom door
  const it=h?.object===refs.frost?(refs.frost.visible?washroomDoor:null):h?.object.userData.item;
  setFocus(it&&it.name?it:null);
  const el=$('prompt');
  if(!focus){el.hidden=true;return;}
  el.hidden=false;
  const act=focus.action?`<b>E</b> ${focus.action.label()}`:focus.pick?'<b>E</b> pick up':'';
  el.innerHTML=`<span></span><small>${act}${act?' &nbsp; ':''}<b>Click</b> ${focus.pick?'pick up':'look closer'}</small>`;
  el.firstChild.textContent=focus.name;
}
function use(){       // E
  if(held){putBack();return;}
  const it=looking?.it||focus;if(!it)return;
  if(it.action){unpreset();operate(it);}else if(it.pick)pickUp(it);else if(!looking)study(it);
}
function select(){    // click
  if(held){putBack();return;}
  if(looking){leaveStudy();return;}
  if(!focus)return;
  if(focus.pick)pickUp(focus);else study(focus);
}

function look(dx,dy,s){
  if(held){held.spin.rotation.y+=dx*s*2;held.spin.rotation.x=THREE.MathUtils.clamp(held.spin.rotation.x+dy*s*2,-1.6,1.6);return;}
  if(looking)return;
  const k=camera.fov/70;P.yaw-=dx*s*k;P.pitch=Math.max(-1.45,Math.min(1.45,P.pitch-dy*s*k));
}

let tick=0,bob=0,stepAt=0,zoom=false,clockSec=-1,joy={x:0,y:0};
function step(dt){
  const k=(a,b)=>keys.has(a)||keys.has(b)?1:0;
  let f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown')-joy.y,s=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+joy.x;
  if(held)f=s=0;
  const m=Math.max(1,Math.hypot(f,s)),sp=(keys.has('ShiftLeft')||keys.has('ShiftRight')?1.9:1.15)/m;
  if(f||s){unpreset();if(looking)leaveStudy();}
  const sn=Math.sin(P.yaw),cs=Math.cos(P.yaw),e=1-Math.exp(-dt*9);
  vel.x+=((-sn*f+cs*s)*sp-vel.x)*e;vel.y+=((-cs*f-sn*s)*sp-vel.y)*e;
  if(!preset){
    // small sub-steps so nothing can be tunnelled through
    for(let i=0;i<3;i++){
      if(free(P.x+vel.x*dt/3,P.z))P.x+=vel.x*dt/3;else vel.x*=.5;
      if(free(P.x,P.z+vel.y*dt/3))P.z+=vel.y*dt/3;else vel.y*=.5;
    }
    P.eye+=((keys.has('KeyC')?1.02:EYE)-P.eye)*(1-Math.exp(-dt*7));
  }
  const speed=vel.length();bob+=speed*dt*6.2;
  if(speed>.3&&bob-stepAt>Math.PI){stepAt=bob;sounds.step();}
  camera.position.set(P.x,P.eye+Math.sin(bob*2)*.009*Math.min(1,speed),P.z);
  let yaw=P.yaw,pitch=P.pitch,fov=zoom?P.fov*.45:P.fov;
  if(looking){const t=1-Math.exp(-dt*7);P.yaw+=(looking.yaw-P.yaw)*t;P.pitch+=(looking.pitch-P.pitch)*t;yaw=P.yaw;pitch=P.pitch;fov=looking.fov;}
  camera.rotation.set(pitch,yaw,0);
  if(Math.abs(camera.fov-fov)>.05){camera.fov+=(fov-camera.fov)*Math.min(1,dt*8);camera.updateProjectionMatrix();}
  for(const a of[...anims]){a.t+=dt;const t=Math.min(1,a.t/a.dur);a.fn(ease(t));if(t===1)anims.delete(a);}
  if(held){held.spin.position.z+=(-held.dist*held.zoom-held.spin.position.z)*Math.min(1,dt*10)*(anims.size?0:1);}
  fanSpeed+=((state.fan?11:0)-fanSpeed)*Math.min(1,dt*.7);refs.fan.rotation.y+=fanSpeed*dt;
  const now=new Date(),sec=now.getSeconds();
  if(sec!==clockSec){clockSec=sec;const[h,mi,se]=refs.hands,min=now.getMinutes();
    h.rotation.z=-((now.getHours()%12)+min/60)/12*Math.PI*2;mi.rotation.z=-(min+sec/60)/60*Math.PI*2;se.rotation.z=-sec/60*Math.PI*2;
    const near=1-Math.min(1,Math.hypot(P.x-1.5,P.z)/2.4);if(near>0)sounds.tick(near*.09);
    if(state.laptop&&sec===0)drawScreen();}
  if(state.boil){state.boilT+=dt;if(state.boilT>14){api.boil();sounds.click();toast('The kettle has boiled');}}
  if(loops.fan){const t=ac.currentTime;loops.fan.g.gain.setTargetAtTime(fanSpeed/11*.09,t,.2);loops.heat.g.gain.setTargetAtTime(state.heater?.05/(1+Math.hypot(P.x-1.7,P.z-3)):0,t,.5);
    loops.boil.g.gain.setTargetAtTime(state.boil?.015+Math.min(.14,state.boilT*.012):0,t,.3);}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').textContent='';}
  if(frontDoor)refs.corridor.visible=frontDoor.open||Math.abs(frontDoor.group.rotation.y)>.001||P.z<0;
  if(tick++%4===0)aim();
}
let fanSpeed=0;

/* ---------- UI and input ---------- */
function ui(){$('bL').setAttribute('aria-pressed',state.light);$('bF').setAttribute('aria-pressed',state.fan);$('bM').setAttribute('aria-pressed',!state.muted);}
function mute(){state.muted=!state.muted;if(master)master.gain.value=state.muted?0:.8;ui();}
const started=()=>$('start').style.display==='none';
function help(){document.exitPointerLock?.();$('start').style.display='flex';keys.clear();}
$('bL').onclick=()=>{api.light();sounds.click();};$('bF').onclick=()=>{api.fan();sounds.click();};$('bM').onclick=mute;$('bH').onclick=help;
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{go(+b.dataset.v);b.blur();});
const cv=renderer.domElement;
function lock(){try{cv.requestPointerLock()?.catch?.(()=>{});}catch{}}
const touch=matchMedia('(pointer:coarse)').matches;
if(touch){$('stick').style.display='block';$('bE').hidden=false;}
$('bE').onclick=use;
$('go').onclick=()=>{$('start').style.display='none';$('go').blur();initAudio();if(!touch)lock();};
addEventListener('keydown',e=>{
  if(!started())return;
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  const n=['Digit1','Digit2','Digit3','Digit4'].indexOf(e.code);if(n>=0)go(n);
  if(e.code==='KeyE')use();
  if(e.code==='KeyL'){api.light();sounds.click();}
  if(e.code==='KeyF'){api.fan();sounds.click();}
  if(e.code==='KeyB'){api.bedding();sounds.cloth();}
  if(e.code==='KeyM')mute();
  if(e.code==='KeyH')help();
  if(e.code==='KeyZ')zoom=true;
  if(e.code==='Escape'){putBack();leaveStudy();}
});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyZ')zoom=false;});
addEventListener('blur',()=>{keys.clear();zoom=false;});
let drag=null;
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{
  if(e.button===2){zoom=true;return;}
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0,locked:document.pointerLockElement===cv};
  if(!drag.locked){try{cv.setPointerCapture(e.pointerId);}catch{}}
});
cv.addEventListener('pointermove',e=>{
  if(document.pointerLockElement===cv){
    // while holding something, turn it only with the button down
    if(!held||drag)look(e.movementX,e.movementY,.0021);
    if(drag)drag.moved+=Math.abs(e.movementX)+Math.abs(e.movementY);return;}
  if(drag&&e.pointerId===drag.id){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved+=Math.abs(dx)+Math.abs(dy);
    if(held)look(dx,dy,.005);else look(-dx,-dy,.0038);drag.x=e.clientX;drag.y=e.clientY;}
});
cv.addEventListener('pointerup',e=>{
  if(e.button===2){zoom=false;return;}
  if(drag&&drag.moved<6){
    // touch and free-mouse clicks aim where you tapped
    if(!drag.locked&&!held&&!looking){mid.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);aim();mid.set(0,0);}
    select();
    if(e.pointerType==='mouse'&&!drag.locked)lock();
  }
  drag=null;
});
cv.addEventListener('pointercancel',()=>drag=null);
cv.addEventListener('wheel',e=>{e.preventDefault();
  if(held)held.zoom=THREE.MathUtils.clamp(held.zoom*(1+e.deltaY*.001),.55,1.8);
  else if(!looking)P.fov=THREE.MathUtils.clamp(P.fov+e.deltaY*.03,35,80);},{passive:false});
const stick=$('stick'),knob=stick.firstElementChild;
function joyMove(e){const r=stick.getBoundingClientRect();let x=(e.clientX-r.left-55)/45,y=(e.clientY-r.top-55)/45;const m=Math.max(1,Math.hypot(x,y));joy={x:x/m,y:y/m};knob.style.transform=`translate(${joy.x*30}px,${joy.y*30}px)`;}
stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId);joyMove(e);});
stick.addEventListener('pointermove',e=>{if(stick.hasPointerCapture(e.pointerId))joyMove(e);});
for(const ev of['pointerup','pointercancel'])stick.addEventListener(ev,()=>{joy={x:0,y:0};knob.style.transform='';});
function size(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',size);

/* ---------- start ---------- */
let mirror;
async function main(){
  await build();
  scene.updateMatrixWorld(true);
  if(exporting){window.__export=exportScene;return;}
  await applyLightmaps();
  frontDoor=items.find(i=>i.name==='Entrance door');washroomDoor=items.find(i=>i.name==='Washroom door');
  mirror=new Reflector(new THREE.CircleGeometry(refs.mirrorR,40),{textureWidth:256,textureHeight:256,color:0xcccccc});
  mirror.position.copy(refs.mirrorAt);mirror.rotation.y=-Math.PI/2;scene.add(mirror);
  refs.corridor.visible=false;setLight();capture();ui();refs.rockFan.rotation.x=.16;
  const clock=new THREE.Clock();let frames=0,slow=0;
  const loop=()=>{
    const raw=clock.getDelta();step(Math.min(raw,.05));
    mirror.visible=camera.position.distanceTo(refs.mirrorAt)<1.8;
    renderer.render(scene,camera);
    if(!document.hidden&&frames<150){frames++;if(frames>30)slow+=raw;if(frames===150&&slow/120>.034){renderer.setPixelRatio(1);size();}}
  };
  const start=d=>{if(d&&d.x){Object.assign(P,d);$('start').style.display='none';}renderer.setAnimationLoop(loop);};
  window.claude?.hot?.snapshot(()=>({x:P.x,z:P.z,yaw:P.yaw,pitch:P.pitch}));
  window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
  $('go').disabled=false;$('go').textContent='Enter the room';
  window.__room={P,go,step,free,keys,camera,items,operate,pickUp,putBack,study,leaveStudy,use,api,state,look,
    held:()=>held,focus:()=>focus,refs,draw:()=>renderer.render(scene,camera),begin(){$('start').style.display='none';},stop(){renderer.setAnimationLoop(null);}};
}
function exportScene(){
  const b64=a=>{const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s);};
  const avg=new Map();
  function albedo(m){
    if(avg.has(m))return avg.get(m);
    const c=m.color.clone();
    if(m.map?.image){const k=document.createElement('canvas');k.width=k.height=8;const g=k.getContext('2d',{willReadFrequently:true});g.drawImage(m.map.image,0,0,8,8);
      const d=g.getImageData(0,0,8,8).data;let r=0,gg=0,bb=0;for(let i=0;i<d.length;i+=4){r+=d[i];gg+=d[i+1];bb+=d[i+2];}
      c.multiply(new THREE.Color().setRGB(r/16320,gg/16320,bb/16320,THREE.SRGBColorSpace));}
    const v=[c.r,c.g,c.b].map(x=>Math.min(.85,x*(m.metalness>.5?.3:1)));avg.set(m,v);return v;
  }
  return meshes.filter(m=>m.isMesh&&!m.isInstancedMesh&&(m.userData.bake||m.userData.occlude)).map(m=>{
    const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone());
    g.applyMatrix4(m.matrixWorld);
    return{atlas:m.userData.atlas||0,bake:m.userData.bake,occ:m.userData.occlude,c:albedo(m.material),p:b64(new Float32Array(g.attributes.position.array)),n:b64(new Float32Array(g.attributes.normal.array))};
  });
}
main().catch(e=>{console.error(e);$('go').textContent='Could not load the room';$('err').textContent=e.message;});
