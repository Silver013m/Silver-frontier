import { completeMission, updateHud } from './campaign.js';

function showStartupError(message) {
  const panel = document.querySelector('#loading');
  const status = document.querySelector('#loading small');
  if (panel) panel.style.display = 'flex';
  if (status) {
    status.textContent = 'STARTUP ERROR: ' + String(message).slice(0, 150);
    status.style.maxWidth = '90vw';
    status.style.textAlign = 'center';
    status.style.letterSpacing = '1px';
    status.style.lineHeight = '1.6';
  }
}
window.addEventListener('error', event => showStartupError(event.message || 'Unknown JavaScript error'));
window.addEventListener('unhandledrejection', event => showStartupError(event.reason?.message || event.reason || 'Module loading failed'));

let THREE;
const loadingStatus = document.querySelector('#loading small');
function loadEngine(url, label) {
  if (loadingStatus) loadingStatus.textContent = 'LOADING 3D ENGINE — ' + label;
  return Promise.race([
    import(url),
    new Promise((_, reject) => setTimeout(() => reject(new Error(label + ' timed out')), 7000))
  ]);
}
const engineSources = [
  ['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js', 'JSDELIVR'],
  ['https://unpkg.com/three@0.160.0/build/three.module.js', 'UNPKG'],
  ['https://esm.sh/three@0.160.0', 'ESM.SH']
];
let engineError;
for (const [url, label] of engineSources) {
  try {
    THREE = await loadEngine(url, label);
    break;
  } catch (error) {
    engineError = error;
    console.warn('Three.js source failed:', label, error);
  }
}
if (!THREE) {
  if (loadingStatus) loadingStatus.textContent = '3D ENGINE COULD NOT LOAD. CHECK INTERNET, THEN RELOAD.';
  console.error('SILVER FRONTIER could not load Three.js from available CDNs.', engineError);
  throw engineError || new Error('Three.js unavailable');
}

const scene=new THREE.Scene();scene.background=new THREE.Color(0x9aa6ad);scene.fog=new THREE.FogExp2(0x9aa6ad,.012);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.1,450);camera.position.set(0,1.7,12);
const renderer=new THREE.WebGLRenderer({antialias:devicePixelRatio<2,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
document.body.appendChild(renderer.domElement);
const hemi=new THREE.HemisphereLight(0xc9d8e2,0x514638,1.65);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe2b4,2.65);sun.position.set(-35,55,25);sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-75;sun.shadow.camera.right=75;sun.shadow.camera.top=75;sun.shadow.camera.bottom=-75;sun.shadow.bias=-.00025;scene.add(sun);
const fill=new THREE.DirectionalLight(0x9ab3c5,.55);fill.position.set(30,18,-35);scene.add(fill);
function makeSurfaceTexture(base, fleck, count=9000){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
 for(let i=0;i<count;i++){const a=.025+Math.random()*.16;ctx.fillStyle=fleck.replace('ALPHA',a.toFixed(3));const x=Math.random()*512,y=Math.random()*512,r=.3+Math.random()*2.2;ctx.fillRect(x,y,r,r)}
 const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
const concreteMap=makeSurfaceTexture('#777873','rgba(25,29,28,ALPHA)',14000);
const asphaltMap=makeSurfaceTexture('#343938','rgba(190,183,161,ALPHA)',17000);
const mat=(c,r=.9,m=0,extra={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...extra});
const groundMat=mat(0xaaa99e,1,0,{map:asphaltMap}),wall=mat(0xb2b4ae,.96,0,{map:concreteMap}),dark=mat(0x252c30,.8),sand=mat(0xaaa087,.98,0,{map:concreteMap});
groundMat.map.repeat.set(28,28);wall.map.repeat.set(1.6,1.6);sand.map.repeat.set(1.6,1.6);const ground=new THREE.Mesh(new THREE.PlaneGeometry(260,260,1,1),groundMat);ground.rotation.x=-Math.PI/2;ground.position.y=-.08;ground.receiveShadow=true;scene.add(ground);
function box(x,y,z,a,b,c,m){const o=new THREE.Mesh(new THREE.BoxGeometry(a,b,c),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}

// Procedural war-zone architecture: detailed facades, broken roofs, windows and debris.
const glass=mat(0x263943,.22,.55), concrete=mat(0x777b78,1), trim=mat(0x454b4a,.85), rust=mat(0x754b35,.9);
function createBuilding(x,z,w,h,d){
 const base=new THREE.Group();base.position.set(x,0,z);scene.add(base);
 const facadeShape=new THREE.Shape();
 const roofBreaks=Math.max(2,Math.floor(w/2.4));
 facadeShape.moveTo(-w/2,0);
 facadeShape.lineTo(w/2,0);
 facadeShape.lineTo(w/2,h*.78);
 for(let n=roofBreaks;n>=0;n--){
  const px=-w/2+(n/roofBreaks)*w;
  const py=h*(.82+Math.random()*.18);
  facadeShape.lineTo(px,py);
 }
 facadeShape.lineTo(-w/2,0);
 const bodyGeo=new THREE.ExtrudeGeometry(facadeShape,{depth:d,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.12,bevelThickness:.1,curveSegments:3});
 bodyGeo.translate(0,0,-d/2);
 const body=new THREE.Mesh(bodyGeo,Math.random()>.5?wall:sand);body.castShadow=true;body.receiveShadow=true;base.add(body);
 const floors=Math.max(2,Math.floor(h/2.1)), cols=Math.max(2,Math.floor(w/1.7));
 for(let floor=0;floor<floors;floor++)for(let col=0;col<cols;col++){
  const wx=-w/2+(col+.5)*w/cols, wy=1+floor*1.9;
  if(wy>h-.5)continue;
  const frame=new THREE.Mesh(new THREE.BoxGeometry(.92,.98,.12),trim);frame.position.set(wx,wy,d/2+.065);base.add(frame);
  const pane=new THREE.Mesh(new THREE.BoxGeometry(.72,.76,.045),Math.random()>.25?glass:dark);pane.position.set(wx,wy,d/2+.14);base.add(pane);
  if(Math.random()>.72){const sill=new THREE.Mesh(new THREE.BoxGeometry(1.05,.12,.28),rust);sill.position.set(wx,wy-.55,d/2+.16);base.add(sill)}
 }
 const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.35,.18,d+.35),trim);roof.position.y=h*.91;base.add(roof);
 for(let rubblePiece=0;rubblePiece<4;rubblePiece++){
  const chunk=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+Math.random()*.55,1),Math.random()>.5?concrete:rust);
  chunk.position.set((Math.random()-.5)*w,h*(.78+Math.random()*.2),(Math.random()-.5)*d);
  chunk.rotation.set(Math.random()*2,Math.random()*2,Math.random()*2);chunk.scale.set(1.5,.45,.8);chunk.castShadow=true;base.add(chunk);
 }
 for(let k=0;k<Math.ceil(w/3);k++){const pillar=new THREE.Mesh(new THREE.BoxGeometry(.12,.22,.16),rust);pillar.position.set(-w/2+k*3,h+.35,d/2);base.add(pillar)}
 if(Math.random()>.35){const ac=new THREE.Mesh(new THREE.BoxGeometry(1.1,.7,.8),dark);ac.position.set(w*.22,h+.58,-d*.15);ac.castShadow=true;base.add(ac)}
 if(Math.random()>.5){const damage=new THREE.Mesh(new THREE.DodecahedronGeometry(.75,0),dark);damage.scale.set(1.4,.7,.35);damage.position.set(-w*.22,h*.65,d/2+.1);base.add(damage)}
}
for(let i=0;i<34;i++){const x=(Math.random()-.5)*150,z=(Math.random()-.5)*150;if(Math.abs(x)<19&&Math.abs(z)<19)continue;createBuilding(x,z,5+Math.random()*10,5+Math.random()*12,5+Math.random()*9)}
// Road, lane markings and street furniture.
const roadMat=mat(0x343838,1),lineMat=mat(0xc0b89b,.9);
const road=new THREE.Mesh(new THREE.PlaneGeometry(13,220),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,.005,-28);scene.add(road);
for(let z=-130;z<80;z+=9){const mark=new THREE.Mesh(new THREE.PlaneGeometry(.18,4),lineMat);mark.rotation.x=-Math.PI/2;mark.position.set(0,.018,z);scene.add(mark)}
for(let i=0;i<20;i++){const x=(Math.random()-.5)*100,z=(Math.random()-.5)*100;if(Math.abs(x)<14&&Math.abs(z)<14)continue;const rubble=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+Math.random()*.8,0),Math.random()>.5?trim:rust);rubble.position.set(x,.25,z);rubble.rotation.set(Math.random(),Math.random(),Math.random());rubble.scale.y=.5;rubble.castShadow=true;scene.add(rubble)}
function makeVehicle(x,z,rotation=0){
 const v=new THREE.Group();v.position.set(x,0,z);v.rotation.y=rotation;scene.add(v);
 const hull=new THREE.Mesh(new THREE.BoxGeometry(2.2,.72,4.1),mat(0x555b52,.85));hull.position.y=.9;hull.castShadow=true;v.add(hull);
 const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.85,.85,1.9),mat(0x353d3c,.45,.25));cabin.position.set(0,1.65,-.25);cabin.castShadow=true;v.add(cabin);
 const windshield=new THREE.Mesh(new THREE.BoxGeometry(1.55,.55,.06),glass);windshield.position.set(0,1.72,.73);v.add(windshield);
 for(const side of [-1,1])for(const axle of [-1.25,1.25]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.28,16),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.12,.52,axle);wheel.castShadow=true;v.add(wheel)}
 const bumper=new THREE.Mesh(new THREE.BoxGeometry(2.35,.2,.22),trim);bumper.position.set(0,.58,2.12);v.add(bumper);
 return v;
}
// Real CC0 glTF assets. If the CDN is unavailable, the original fallback vehicles remain visible.
let modelLoader=null;
try {
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 modelLoader=new GLTFLoader();
} catch(error) { console.warn('GLTFLoader unavailable; using fallback vehicles.',error); }
function replaceVehicleWithGLB(fallback,url,x,z,rotation,scale=1){
 if(!modelLoader)return;
 modelLoader.load(url,gltf=>{
  const model=gltf.scene;
  model.scale.setScalar(scale);
  model.position.set(x,0,z);
  model.rotation.y=rotation;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){o.material.side=THREE.FrontSide}}});
  scene.add(model);
  fallback.visible=false;
 },undefined,error=>console.warn('Vehicle model failed to load; fallback retained.',url,error));
}
const vehicleA=makeVehicle(-9,-16,.18);
const vehicleB=makeVehicle(12,-39,-.35);
replaceVehicleWithGLB(vehicleA,'https://mint.gg/free-3d-models/download/armored-personnel-carrier.glb',-9,-16,.18,2.1);
replaceVehicleWithGLB(vehicleB,'https://mint.gg/free-3d-models/download/armored-personnel-carrier.glb',12,-39,-.35,2.1);
const gun=new THREE.Group();camera.add(gun);scene.add(camera);boxGun();
function boxGun(){
 const m=mat(0x20272b,.32,.72),poly=mat(0x4b514c,.7,.25);
 const receiver=new THREE.Mesh(new THREE.BoxGeometry(.19,.2,.62),m);receiver.position.set(.32,-.28,-.68);gun.add(receiver);
 const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.62,16),m);barrel.rotation.x=Math.PI/2;barrel.position.set(.32,-.22,-1.16);gun.add(barrel);
 const handguard=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.42,8),poly);handguard.rotation.x=Math.PI/2;handguard.position.set(.32,-.22,-.92);gun.add(handguard);
 const stock=new THREE.Mesh(new THREE.BoxGeometry(.16,.16,.34),poly);stock.position.set(.32,-.29,-.28);gun.add(stock);
 const sight=new THREE.Mesh(new THREE.BoxGeometry(.08,.09,.13),m);sight.position.set(.32,-.15,-.7);gun.add(sight);
 const grip=new THREE.Mesh(new THREE.BoxGeometry(.12,.24,.14),poly);grip.position.set(.32,-.46,-.55);grip.rotation.x=-.2;gun.add(grip);
}
let yaw=0,pitch=0,hp=100,ammo=30,kills=0,move={x:0,z:0},reloadLock=false;const enemies=[];
let soldierTemplate=null;
function applySoldierModel(actor){
 if(!soldierTemplate||actor.soldierApplied)return;
 const model=soldierTemplate.clone(true);
 const bounds=new THREE.Box3().setFromObject(model);
 const size=bounds.getSize(new THREE.Vector3());
 const factor=1.82/Math.max(size.y,.01);
 model.scale.setScalar(factor);
 model.position.y=-bounds.min.y*factor;
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 actor.g.children.forEach(child=>{child.visible=false});
 actor.g.add(model);
 actor.soldierApplied=true;
}
if(modelLoader)modelLoader.load('https://mint.gg/free-3d-models/download/special-forces-soldier.glb',gltf=>{
 soldierTemplate=gltf.scene;
 enemies.forEach(applySoldierModel);
},undefined,error=>console.warn('CC0 soldier model unavailable; detailed fallback soldiers remain active.',error));
function enemy(x,z){
 const g=new THREE.Group();g.position.set(x,0,z);
 const uniform=mat(0x454c3f,.95),skin=mat(0x92765d,.9),gear=mat(0x252c2a,.9),helmet=mat(0x343c32,.75);
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.68,7,12),uniform);torso.position.y=1.08;torso.castShadow=true;g.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.2,16,12),skin);head.position.y=1.72;head.castShadow=true;g.add(head);
 const helm=new THREE.Mesh(new THREE.SphereGeometry(.235,16,10,0,Math.PI*2,0,Math.PI*.62),helmet);helm.position.y=1.79;g.add(helm);
 const vest=new THREE.Mesh(new THREE.BoxGeometry(.62,.48,.34),gear);vest.position.set(0,1.12,.015);g.add(vest);
 const pack=new THREE.Mesh(new THREE.BoxGeometry(.38,.55,.2),uniform);pack.position.set(0,1.18,-.25);g.add(pack);
 for(const side of [-1,1]){
  const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,5,8),uniform);arm.position.set(side*.43,1.12,.02);arm.rotation.z=side*-.22;g.add(arm);
  const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.55,5,8),uniform);leg.position.set(side*.17,.42,0);g.add(leg);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.2,.14,.32),gear);boot.position.set(side*.17,.12,.07);g.add(boot);
  const pouch=new THREE.Mesh(new THREE.BoxGeometry(.16,.19,.12),rust);pouch.position.set(side*.25,1.05,.2);g.add(pouch);
 }
 const rifle=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.82,10),gear);rifle.rotation.x=Math.PI/2;rifle.position.set(.18,1.02,.46);g.add(rifle);
 scene.add(g);const actor={g,hp:3,attack:1+Math.random()*2,soldierApplied:false};enemies.push(actor);applySoldierModel(actor);
}
[[-12,-18],[14,-22],[-25,-8],[25,8],[0,-35]].forEach(p=>enemy(...p));
window.addEventListener('silver-mission-restart',()=>{enemies.forEach(e=>{e.hp=3;e.g.visible=true;e.attack=1.5+Math.random()*1.5});kills=0;ammo=30;hp=100;document.querySelector('#health').textContent=hp;document.querySelector('#ammo').textContent='30 / ∞';document.querySelector('#kills').textContent='0 / 5';camera.position.set(0,1.7,12);});
const ray=new THREE.Raycaster();function fire(){if(reloadLock||ammo<=0)return;ammo--;document.querySelector('#ammo').textContent=ammo+' / ∞';gun.position.z=.08;setTimeout(()=>gun.position.z=0,70);ray.setFromCamera(new THREE.Vector2(0,0),camera);const meshes=[];enemies.forEach(e=>{if(e.hp>0)e.g.traverse(o=>{if(o.isMesh)meshes.push(o)})});const hit=ray.intersectObjects(meshes)[0];if(hit){const e=enemies.find(v=>{let node=hit.object;while(node&&node!==v.g)node=node.parent;return node===v.g});if(e){e.hp--;if(e.hp<=0){e.g.visible=false;kills++;document.querySelector('#kills').textContent=kills+' / 5';if(kills===5)completeMission({civilians:0,intel:0})}}}}
function reload(){if(ammo===30||reloadLock)return;reloadLock=true;document.querySelector('#ammo').textContent='...';setTimeout(()=>{ammo=30;reloadLock=false;document.querySelector('#ammo').textContent='30 / ∞'},1100)}
function damage(){hp=Math.max(0,hp-10);document.querySelector('#health').textContent=hp;const h=document.querySelector('#hit');h.style.opacity=.4;setTimeout(()=>h.style.opacity=0,120);if(!hp){document.querySelector('#result').classList.remove('hidden');document.querySelector('#result h1').textContent='MISSION FAILED'}}
const keys={};addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')reload()});addEventListener('keyup',e=>keys[e.code]=false);let locked=false;
const qualityControl=document.querySelector('#graphics-quality');
function setGraphicsQuality(level){
 const settings={low:{ratio:0.85,shadow:false,hemi:.95,sun:1.8},medium:{ratio:1.05,shadow:true,hemi:1.3,sun:2.2},high:{ratio:1.35,shadow:true,hemi:1.65,sun:2.65},ultra:{ratio:1.7,shadow:true,hemi:1.8,sun:3.0}};
 const q=settings[level]||settings.medium;renderer.setPixelRatio(Math.min(devicePixelRatio,q.ratio));renderer.shadowMap.enabled=q.shadow;hemi.intensity=q.hemi;sun.intensity=q.sun;sun.shadow.mapSize.set(level==='ultra'?2048:level==='high'?1536:1024,level==='ultra'?2048:level==='high'?1536:1024);sun.shadow.needsUpdate=true;
}
if(qualityControl){qualityControl.value=matchMedia('(pointer:coarse)').matches?'medium':'high';setGraphicsQuality(qualityControl.value);qualityControl.addEventListener('change',()=>setGraphicsQuality(qualityControl.value))}
renderer.domElement.addEventListener('click',()=>{if(matchMedia('(pointer:fine)').matches&&!locked)renderer.domElement.requestPointerLock();else if(locked)fire()});document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);document.addEventListener('mousemove',e=>{if(locked){yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0022,-1.3,1.3)}});
const stick=document.querySelector('#stick'),knob=document.querySelector('#knob');let sid=null,lid=null,lx=0,ly=0;stick.addEventListener('pointerdown',e=>{sid=e.pointerId;stick.setPointerCapture(sid)});stick.addEventListener('pointermove',e=>{if(e.pointerId!==sid)return;const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,d=Math.hypot(dx,dy),k=Math.min(1,d/42);move.x=dx/(d||1)*k;move.z=dy/(d||1)*k;knob.style.transform='translate('+move.x*34+'px,'+move.z*34+'px)'});function reset(){sid=null;move.x=move.z=0;knob.style.transform=''}stick.addEventListener('pointerup',reset);stick.addEventListener('pointercancel',reset);
const pad=document.querySelector('#lookpad');pad.addEventListener('pointerdown',e=>{lid=e.pointerId;lx=e.clientX;ly=e.clientY;pad.setPointerCapture(lid)});pad.addEventListener('pointermove',e=>{if(e.pointerId!==lid)return;yaw-=(e.clientX-lx)*.004;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-ly)*.004,-1.3,1.3);lx=e.clientX;ly=e.clientY});pad.addEventListener('pointerup',()=>lid=null);document.querySelector('#fire').addEventListener('pointerdown',e=>{e.preventDefault();fire()});document.querySelector('#reload').addEventListener('click',reload);
let last=performance.now();function loop(now){requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.04);last=now;const f=(keys.KeyW?1:0)-(keys.KeyS?1:0)-move.z,r=(keys.KeyD?1:0)-(keys.KeyA?1:0)+move.x;camera.position.x+=Math.sin(yaw)*f*dt*7+Math.cos(yaw)*r*dt*7;camera.position.z+=Math.cos(yaw)*f*dt*7-Math.sin(yaw)*r*dt*7;camera.position.x=THREE.MathUtils.clamp(camera.position.x,-115,115);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-115,115);camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;enemies.forEach(e=>{if(e.hp<=0)return;const dx=camera.position.x-e.g.position.x,dz=camera.position.z-e.g.position.z,d=Math.hypot(dx,dz);e.g.lookAt(camera.position.x,0,camera.position.z);if(d>4){e.g.position.x+=dx/d*dt*.8;e.g.position.z+=dz/d*dt*.8}else{e.attack-=dt;if(e.attack<=0){damage();e.attack=1.8}}});renderer.render(scene,camera)}requestAnimationFrame(loop);setTimeout(()=>{document.querySelector('#loading').style.display='none';document.querySelector('#hud').style.display='block'},800);addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(qualityControl)setGraphicsQuality(qualityControl.value)});