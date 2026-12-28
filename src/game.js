import { completeMission, updateHud, getCampaignState, currentMission, resetCampaign } from './campaign.js';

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

const scene=new THREE.Scene();scene.background=new THREE.Color(0xaeb4b5);scene.fog=new THREE.FogExp2(0xaeb4b5,.0105);
const mobileDevice=matchMedia('(pointer:coarse)').matches||innerWidth<700;
// High-resolution procedural cinematic sky: layered storm clouds, dusty horizon and a soft sun halo.
function makeCinematicSkyTexture(){
 const canvas=document.createElement('canvas');canvas.width=mobileDevice?2048:4096;canvas.height=mobileDevice?1024:2048;
 const ctx=canvas.getContext('2d');if(!mobileDevice)ctx.scale(2,2);
 const sky=ctx.createLinearGradient(0,0,0,1024);
 sky.addColorStop(0,'#354554');sky.addColorStop(.38,'#667780');sky.addColorStop(.72,'#a2a49d');sky.addColorStop(1,'#c4b8a5');
 ctx.fillStyle=sky;ctx.fillRect(0,0,2048,1024);
 // Broad, calm storm-cloud layers: no thin streaks or noisy repeated marks.
 const glow=ctx.createRadialGradient(1510,520,20,1510,520,560);
 glow.addColorStop(0,'rgba(255,224,184,.48)');glow.addColorStop(.35,'rgba(246,207,161,.18)');glow.addColorStop(1,'rgba(246,207,161,0)');
 ctx.fillStyle=glow;ctx.fillRect(900,0,1148,1024);
 function cloudBand(y,rx,ry,alpha,shade){
  const g=ctx.createLinearGradient(0,y-ry,0,y+ry*1.5);
  g.addColorStop(0,'rgba(177,190,192,'+(alpha*.62)+')');
  g.addColorStop(.38,'rgba('+shade+','+(alpha*.8)+')');
  g.addColorStop(1,'rgba(35,47,55,'+(alpha*.82)+')');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(1024,y,rx,ry,0,0,Math.PI*2);ctx.fill();
 }
 // Three large overlapping cloud masses create a readable, uncluttered silhouette.
 cloudBand(310,1180,150,.30,'103,119,127');
 cloudBand(485,1320,185,.42,'91,108,117');
 cloudBand(635,1450,155,.34,'76,91,100');
 // Soft rounded tops, deliberately sparse and merged into the main cloud banks.
 for(let i=0;i<17;i++){
  const x=70+i*119+(i%3)*17;
  const y=390+Math.sin(i*.72)*43;
  const r=78+(i%4)*19;
  const puff=ctx.createRadialGradient(x-r*.22,y-r*.38,5,x,y,r*1.25);
  puff.addColorStop(0,'rgba(190,201,200,.42)');
  puff.addColorStop(.48,'rgba(128,145,150,.27)');
  puff.addColorStop(1,'rgba(69,83,91,0)');
  ctx.fillStyle=puff;ctx.beginPath();ctx.ellipse(x,y,r*1.45,r*.72,0,0,Math.PI*2);ctx.fill();
 }
 // A gentle atmospheric veil keeps the horizon clear.
 const haze=ctx.createLinearGradient(0,690,0,1024);
 haze.addColorStop(0,'rgba(202,190,171,0)');haze.addColorStop(1,'rgba(205,190,169,.36)');
 ctx.fillStyle=haze;ctx.fillRect(0,680,2048,344);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.mapping=THREE.UVMapping;texture.anisotropy=1;return texture;
}
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(420,48,32),new THREE.MeshBasicMaterial({map:makeCinematicSkyTexture(),side:THREE.BackSide,depthWrite:false,fog:false}));

skyDome.renderOrder=-1000;scene.add(skyDome);
// Large unmistakable 3D storm-cloud formations built from lit-volume puffs.
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.1,450);camera.position.set(0,1.7,12);
const renderer=new THREE.WebGLRenderer({antialias:!mobileDevice&&devicePixelRatio<2,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.38;
document.body.appendChild(renderer.domElement);
const hemi=new THREE.HemisphereLight(0xdce9f2,0x514638,2.75);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffd6a0,5.1);sun.position.set(-35,55,25);sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-75;sun.shadow.camera.right=75;sun.shadow.camera.top=75;sun.shadow.camera.bottom=-75;sun.shadow.bias=-.00025;scene.add(sun);
const fill=new THREE.DirectionalLight(0xb7d4e8,1.45);fill.position.set(30,18,-35);scene.add(fill);
function makeSurfaceTexture(base, fleck, count=9000){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,512,512);
 for(let i=0;i<count;i++){const a=.025+Math.random()*.16;ctx.fillStyle=fleck.replace('ALPHA',a.toFixed(3));const x=Math.random()*512,y=Math.random()*512,r=.3+Math.random()*2.2;ctx.fillRect(x,y,r,r)}
 const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
function makeFacadeTexture(){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#85867f';ctx.fillRect(0,0,1024,1024);
 // Low-frequency mineral variation gives the wall a plaster/concrete body, not pixel noise.
 for(let i=0;i<95;i++){
  const x=Math.random()*1024,y=Math.random()*1024,rw=45+Math.random()*190,rh=35+Math.random()*170;
  const g=ctx.createRadialGradient(x,y,4,x,y,Math.max(rw,rh));
  const darkening=Math.random()>.48;
  g.addColorStop(0,darkening?'rgba(42,47,45,.15)':'rgba(190,181,160,.17)');
  g.addColorStop(1,'rgba(120,119,108,0)');
  ctx.fillStyle=g;ctx.fillRect(x-rw,y-rh,rw*2,rh*2);
 }
 // Fine aggregate stays subtle at normal viewing distance.
 for(let i=0;i<19000;i++){
  const v=75+Math.random()*95,a=.018+Math.random()*.075,r=.45+Math.random()*1.8;
  ctx.fillStyle='rgba('+v+','+v+','+(v-5)+','+a+')';ctx.fillRect(Math.random()*1024,Math.random()*1024,r,r);
 }
 // Faint horizontal casting/formwork seams and occasional repaired joints.
 for(let y=128;y<1024;y+=128){
  ctx.fillStyle='rgba(35,40,38,.075)';ctx.fillRect(0,y,1024,2);
  ctx.fillStyle='rgba(220,211,190,.055)';ctx.fillRect(0,y+3,1024,2);
 }
 for(let i=0;i<34;i++){
  const x=Math.random()*1024,y=Math.random()*1024,w=5+Math.random()*24,h=80+Math.random()*430;
  const g=ctx.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,'rgba(32,38,37,'+(.06+Math.random()*.1)+')');
  g.addColorStop(.58,'rgba(43,47,43,.055)');g.addColorStop(1,'rgba(43,47,43,0)');
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
 }
 // Ground-level dampness and accumulated soot soften the lower facade.
 const baseDamp=ctx.createLinearGradient(0,690,0,1024);
 baseDamp.addColorStop(0,'rgba(39,44,42,0)');
 baseDamp.addColorStop(.58,'rgba(39,44,42,.075)');
 baseDamp.addColorStop(1,'rgba(30,35,34,.19)');
 ctx.fillStyle=baseDamp;ctx.fillRect(0,680,1024,344);
 // Subtle vertical weathering beneath ledges and window-like runoff points.
 for(let i=0;i<22;i++){
  const x=Math.random()*1024,y=80+Math.random()*420,w=2+Math.random()*9,h=100+Math.random()*390;
  const g=ctx.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,'rgba(34,39,37,.12)');g.addColorStop(.35,'rgba(34,39,37,.065)');g.addColorStop(1,'rgba(34,39,37,0)');
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
 }
 // Sparse chipped plaster reveals darker substrate at corners and edges.
 for(let i=0;i<18;i++){
  const x=Math.random()*1024,y=Math.random()*1024,w=18+Math.random()*70,h=12+Math.random()*48;
  ctx.fillStyle=i%2?'rgba(185,177,157,.15)':'rgba(38,43,41,.14)';
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w*.82,y-h*.12);ctx.lineTo(x+w,y+h*.62);ctx.lineTo(x+w*.18,y+h);ctx.closePath();ctx.fill();
 }
 const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
 texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texture;
}
const concreteMap=makeFacadeTexture();
// Staggered fired-clay masonry with visible mortar joints, tonal variation and shallow relief.
function makeBrickTexture(){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#77736b';ctx.fillRect(0,0,1024,1024);
 const rowH=34,brickW=86;
 for(let row=0;row<30;row++){
  const y=row*rowH,offset=row%2?brickW/2:0;
  for(let x=-brickW;x<1024+brickW;x+=brickW){
   const bx=x+offset,shade=Math.floor(92+Math.random()*48);
   ctx.fillStyle='rgba(35,38,36,.48)';ctx.fillRect(bx+1,y+1,brickW-2,rowH-2);
   ctx.fillStyle='rgb('+shade+','+(shade-9)+','+(shade-17)+')';
   ctx.fillRect(bx+2,y+2,brickW-4,rowH-4);
   const wash=ctx.createLinearGradient(bx,y,bx,y+rowH);
   wash.addColorStop(0,'rgba(226,202,171,.12)');wash.addColorStop(1,'rgba(25,29,28,.2)');
   ctx.fillStyle=wash;ctx.fillRect(bx+2,y+2,brickW-4,rowH-4);
   for(let p=0;p<5;p++){
    ctx.fillStyle='rgba(28,31,29,'+(.035+Math.random()*.08)+')';
    ctx.fillRect(bx+5+Math.random()*(brickW-12),y+5+Math.random()*(rowH-12),2+Math.random()*8,1+Math.random()*3);
   }
  }
 }
 const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
const brickMap=makeBrickTexture();
const brickBump=brickMap.clone();brickBump.colorSpace=THREE.NoColorSpace;brickBump.needsUpdate=true;
// Reuse facade mineral variation as subtle physical relief so plaster reads as a surface, not a flat painted panel.
const facadeBump=concreteMap.clone();facadeBump.colorSpace=THREE.NoColorSpace;facadeBump.needsUpdate=true;
const asphaltMap=makeSurfaceTexture('#343938','rgba(190,183,161,ALPHA)',17000);
const mat=(c,r=.9,m=0,extra={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...extra});
const groundMat=mat(0xaaa99e,1,0,{map:asphaltMap}),wall=mat(0xb2b4ae,.96,0,{map:concreteMap}),dark=mat(0x252c30,.8),sand=mat(0xaaa087,.98,0,{map:concreteMap});
groundMat.map.repeat.set(28,28);wall.map.repeat.set(1.6,1.6);sand.map.repeat.set(1.6,1.6);const ground=new THREE.Mesh(new THREE.PlaneGeometry(260,260,1,1),groundMat);ground.rotation.x=-Math.PI/2;ground.position.y=-.08;ground.receiveShadow=true;scene.add(ground);
function box(x,y,z,a,b,c,m){const o=new THREE.Mesh(new THREE.BoxGeometry(a,b,c),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}

// Procedural war-zone architecture: detailed facades, broken roofs, windows and debris.
const glass=mat(0x263943,.22,.55), concrete=mat(0x777b78,1), trim=mat(0x454b4a,.85), rust=mat(0x754b35,.9);
function createBuilding(x,z,w,h,d){
 const archetype=Math.floor(Math.random()*3); // 0: residential, 1: commercial, 2: industrial
 const base=new THREE.Group();base.position.set(x,0,z);scene.add(base);
 const floors=Math.max(2,Math.floor(h/2.5)),cols=Math.max(2,Math.floor(w/1.55));
 const frontZ=d/2;
 const brokenOpenings=[];
 for(let floor=1;floor<floors;floor++)for(let col=0;col<cols;col++){
  if(Math.random()>.17)continue;
  const wx=-w/2+(col+.5)*w/cols, y=1.05+floor*2.35;
  const ow=.82+Math.random()*.42, oh=1.12+Math.random()*.42;
  if(y+oh/2<h-.35)brokenOpenings.push({floor,col,x:wx,y,w:ow,h:oh});
 }
 const facadeShape=new THREE.Shape();
 const roofBreaks=Math.max(7,Math.floor(w/1.05));
 facadeShape.moveTo(-w/2,0);facadeShape.lineTo(w/2,0);
 facadeShape.lineTo(w/2,h*(.42+Math.random()*.34));
 // Deep, uneven blast-damaged roofline instead of a single rectangular silhouette.
 for(let n=roofBreaks;n>=0;n--){
  const px=-w/2+(n/roofBreaks)*w;
  const section=Math.floor(n/2)%4;
  const level=section===0?.96:section===1?.68:section===2?.84:.53;
  const py=h*Math.max(.38,Math.min(1.02,level+(Math.random()-.5)*.24));
  facadeShape.lineTo(px,py);
 }
 facadeShape.lineTo(-w/2,0);
 // Cut irregular rectangular breaches directly into the extruded facade.
 for(const opening of brokenOpenings){
  const hole=new THREE.Path(),l=opening.x-opening.w/2,r=opening.x+opening.w/2,b=opening.y-opening.h/2,t=opening.y+opening.h/2;
  hole.moveTo(l,b);hole.lineTo(l,t);hole.lineTo(r,t);hole.lineTo(r,b);hole.closePath();facadeShape.holes.push(hole);
 }
 const bodyGeo=new THREE.ExtrudeGeometry(facadeShape,{depth:d,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.1,bevelThickness:.08,curveSegments:3});bodyGeo.translate(0,0,-d/2);
 const useBrick=archetype===0?Math.random()>.34:archetype===1?Math.random()>.7:false;
 const facadeMaterial=useBrick?new THREE.MeshStandardMaterial({color:0xc0b5a2,map:brickMap,bumpMap:brickBump,bumpScale:.12,roughness:.96}):(archetype===2?mat(0x858982,.98,0,{map:concreteMap,bumpMap:facadeBump,bumpScale:.11}):(Math.random()>.5?wall:sand).clone());
 if(!useBrick)facadeMaterial.color.setHex(archetype===2?[0x858982,0x777e7a,0x99978c][Math.floor(Math.random()*3)]:[0xb2b4ae,0xa9a79c,0x9c9d96,0xb7ad9a,0x92958f][Math.floor(Math.random()*5)]);
 facadeMaterial.roughness=.97;facadeMaterial.needsUpdate=true;const body=new THREE.Mesh(bodyGeo,facadeMaterial);body.castShadow=true;body.receiveShadow=true;base.add(body);
 for(let floor=0;floor<floors;floor++){
  const y=1.05+floor*2.35;if(y>h-.65)continue;
  // Broken, separated floor plates expose the damaged interior instead of a solid box.
  const gap=.35+Math.random()*.8, leftW=(w-gap)*(.42+Math.random()*.18), rightW=w-gap-leftW;
  const leftSlab=new THREE.Mesh(new THREE.BoxGeometry(leftW,.16,d+.18),concrete);
  leftSlab.position.set(-w/2+leftW/2,y-.92,0);leftSlab.rotation.z=(Math.random()-.5)*.035;leftSlab.castShadow=true;leftSlab.receiveShadow=true;base.add(leftSlab);
  const rightSlab=new THREE.Mesh(new THREE.BoxGeometry(rightW,.16,d*.72),concrete);
  rightSlab.position.set(w/2-rightW/2,y-.92,-d*.08);rightSlab.rotation.z=(Math.random()-.5)*.04;rightSlab.castShadow=true;rightSlab.receiveShadow=true;base.add(rightSlab);
  if(Math.random()>.35){const brokenEdge=new THREE.Mesh(new THREE.BoxGeometry(.5,.2,d*.48),rust);brokenEdge.position.set((Math.random()-.5)*w,y-.82,d*.22);brokenEdge.rotation.z=(Math.random()-.5)*.2;base.add(brokenEdge)}
  for(let col=0;col<cols;col++){
   const wx=-w/2+(col+.5)*w/cols;
   const breach=brokenOpenings.find(o=>o.floor===floor&&o.col===col);
   if(breach){
    const back=new THREE.Mesh(new THREE.BoxGeometry(breach.w*1.08,breach.h*1.08,.08),dark);
    back.position.set(wx,breach.y,-d/2+.16);base.add(back);
    const innerFloor=new THREE.Mesh(new THREE.BoxGeometry(breach.w+.28,.14,d*.72),concrete);
    innerFloor.position.set(wx,breach.y-breach.h/2+.05,-d*.08);innerFloor.rotation.z=(Math.random()-.5)*.045;innerFloor.castShadow=true;innerFloor.receiveShadow=true;base.add(innerFloor);
    // Recessed room returns make the breach read as a real cut through a building.
    for(const side of [-1,1]){
     const returnWall=new THREE.Mesh(new THREE.BoxGeometry(.12,breach.h*.9,d*.58),side<0?concrete:trim);
     returnWall.position.set(wx+side*(breach.w/2+.035),breach.y,-d*.13);
     returnWall.castShadow=true;returnWall.receiveShadow=true;base.add(returnWall);
    }
    const innerPartition=new THREE.Mesh(new THREE.BoxGeometry(breach.w*.82,breach.h*.72,.11),trim);
    innerPartition.position.set(wx,breach.y+.02,-d*.39);base.add(innerPartition);
    const roomShadow=new THREE.Mesh(new THREE.PlaneGeometry(breach.w*.78,breach.h*.64),new THREE.MeshBasicMaterial({color:0x101719}));
    roomShadow.position.set(wx,breach.y+.02,-d*.325);base.add(roomShadow);
    // Broken plaster, brick and concrete fragments sit on the exposed interior floor.
    for(let debris=0;debris<5;debris++){
     const chunk=new THREE.Mesh(new THREE.DodecahedronGeometry(.09+Math.random()*.16,0),debris%2?rust:concrete);
     chunk.position.set(wx+(Math.random()-.5)*breach.w*.82,breach.y-breach.h/2+.18+Math.random()*.1,-d*.05+(Math.random()-.5)*d*.42);
     chunk.rotation.set(Math.random()*2,Math.random()*2,Math.random()*2);
     chunk.scale.set(1.2,.55,.8);chunk.castShadow=true;base.add(chunk);
    }
    if(Math.random()>.48){
     const ceilingRubble=new THREE.Mesh(new THREE.BoxGeometry(breach.w*.65,.12,.42),concrete);
     ceilingRubble.position.set(wx+(Math.random()-.5)*.18,breach.y+breach.h/2-.08,-d*.08);
     ceilingRubble.rotation.z=(Math.random()-.5)*.18;ceilingRubble.castShadow=true;base.add(ceilingRubble);
    }
    const jambL=new THREE.Mesh(new THREE.BoxGeometry(.13,breach.h+.12,d*.42),rust);
    jambL.position.set(wx-breach.w/2,breach.y,0);jambL.rotation.z=(Math.random()-.5)*.06;base.add(jambL);
    const jambR=jambL.clone();jambR.position.x=wx+breach.w/2;base.add(jambR);
    const lintel=new THREE.Mesh(new THREE.BoxGeometry(breach.w+.3,.16,d*.55),concrete);
    lintel.position.set(wx,breach.y+breach.h/2,0);lintel.rotation.z=(Math.random()-.5)*.04;base.add(lintel);
    if(Math.random()>.42){
     const hangingBeam=new THREE.Mesh(new THREE.BoxGeometry(.12,.9+Math.random()*.6,.14),rust);
     hangingBeam.position.set(wx+(Math.random()-.5)*breach.w,breach.y+breach.h*.28,frontZ+.08);
     hangingBeam.rotation.z=(Math.random()-.5)*.3;base.add(hangingBeam);
    }
    continue;
   }
   if(Math.random()<.13)continue;
   const ww=.72+Math.random()*.22,wh=.82+Math.random()*.2;
   const recess=new THREE.Mesh(new THREE.BoxGeometry(ww+.2,wh+.2,.16),dark);recess.position.set(wx,y,frontZ+.025);base.add(recess);
   const frame=new THREE.Mesh(new THREE.BoxGeometry(ww+.12,wh+.12,.11),trim);frame.position.set(wx,y,frontZ+.11);base.add(frame);
   const pane=new THREE.Mesh(new THREE.BoxGeometry(ww,wh,.045),Math.random()>.28?glass:dark);pane.position.set(wx,y,frontZ+.18);base.add(pane);
   if(Math.random()>.48){const mullion=new THREE.Mesh(new THREE.BoxGeometry(.045,wh,.035),rust);mullion.position.set(wx,y,frontZ+.21);base.add(mullion)}
   if(Math.random()>.64){const sill=new THREE.Mesh(new THREE.BoxGeometry(ww+.32,.13,.38),concrete);sill.position.set(wx,y-wh*.62,frontZ+.22);base.add(sill)}
   // Individually weathered window reveals: side jambs, head lintel and a recessed shadow line.
   const jambDepth=.19;
   for(const edge of [-1,1]){
    const jamb=new THREE.Mesh(new THREE.BoxGeometry(.075,wh+.12,jambDepth),concrete);
    jamb.position.set(wx+edge*(ww/2+.055),y,frontZ+.19);base.add(jamb);
   }
   // Layered lintel and projecting stone sill give each opening a readable reveal.
   const headDrip=new THREE.Mesh(new THREE.BoxGeometry(ww+.28,.12,.3),rust);
   headDrip.position.set(wx,y+wh/2+.09,frontZ+.22);headDrip.castShadow=true;base.add(headDrip);
   const sill=new THREE.Mesh(new THREE.BoxGeometry(ww+.34,.12,.42),concrete);
   sill.position.set(wx,y-wh/2-.11,frontZ+.25);sill.castShadow=true;base.add(sill);
   if(Math.random()>.42){
    const crossbar=new THREE.Mesh(new THREE.BoxGeometry(ww-.08,.045,.055),trim);
    crossbar.position.set(wx,y+(Math.random()-.5)*.16,frontZ+.235);base.add(crossbar);
   }
   if(Math.random()>.54){
    const shutterSide=Math.random()>.5?-1:1;
    const shutter=new THREE.Mesh(new THREE.BoxGeometry(.13,wh+.16,.12),rust);
    shutter.position.set(wx+shutterSide*(ww/2+.13),y,frontZ+.2);shutter.rotation.z=(Math.random()-.5)*.035;base.add(shutter);
    if(Math.random()>.55){
     for(let slat=0;slat<4;slat++){
      const board=new THREE.Mesh(new THREE.BoxGeometry(.16,.045,.15),trim);
      board.position.set(shutter.position.x,y-wh*.3+slat*.18,frontZ+.27);board.rotation.z=(Math.random()-.5)*.08;base.add(board);
     }
    }
   }
   if(Math.random()>.78){
    const boarded=new THREE.Mesh(new THREE.BoxGeometry(ww*.78,.09,.07),rust);
    boarded.position.set(wx,y-wh*.18,frontZ+.25);boarded.rotation.z=(Math.random()-.5)*.18;base.add(boarded);
   }
   if(Math.random()>.86){
    const shard=new THREE.Mesh(new THREE.BoxGeometry(.22,.035,.025),glass);
    shard.position.set(wx+.12,y-.1,frontZ+.29);shard.rotation.z=-.65;base.add(shard);
   }
  }
  if((archetype===0&&Math.random()>.34)||(archetype===1&&Math.random()>.82)||(archetype===2&&Math.random()>.91)){
   const balcony=new THREE.Group();balcony.position.set((Math.random()-.5)*w*.55,y-.45,frontZ+.42);base.add(balcony);
   const deck=new THREE.Mesh(new THREE.BoxGeometry(1.45,.16,.9),concrete);deck.position.set(0,-.12,.06);deck.rotation.z=(Math.random()-.5)*.035;deck.castShadow=true;balcony.add(deck);
   const sideWall=new THREE.Mesh(new THREE.BoxGeometry(.1,.42,.86),concrete);sideWall.position.set(-.68,.04,.06);sideWall.rotation.z=.05;balcony.add(sideWall);
   const rail=new THREE.Mesh(new THREE.BoxGeometry(1.34,.075,.065),trim);rail.position.set(.04,.28,.43);balcony.add(rail);
   for(let p=0;p<5;p++){const post=new THREE.Mesh(new THREE.BoxGeometry(.045,.4,.045),trim);post.position.set(-.58+p*.31,.08,.43);balcony.add(post)}
   if(Math.random()>.55){const breakPart=new THREE.Mesh(new THREE.BoxGeometry(.58,.1,.1),rust);breakPart.position.set(.5,.2,.43);breakPart.rotation.z=.35;balcony.add(breakPart)}
   if(Math.random()>.62){const underside=new THREE.Mesh(new THREE.BoxGeometry(.12,.65,.14),rust);underside.position.set(.48,-.42,.12);underside.rotation.z=-.22;balcony.add(underside)}
  }
 }
 // Side elevations receive their own windows, ledges and service details.
 const sideCols=Math.max(2,Math.floor(d/2.1));
 for(const side of [-1,1])for(let floor=0;floor<floors;floor++)for(let col=0;col<sideCols;col++){
  const y=1.1+floor*2.35;if(y>h-.7||Math.random()<.18)continue;
  const zz=-d/2+(col+.5)*d/sideCols;
  const recess=new THREE.Mesh(new THREE.BoxGeometry(.15,.92,.78),dark);recess.position.set(side*(w/2+.025),y,zz);base.add(recess);
  const pane=new THREE.Mesh(new THREE.BoxGeometry(.07,.72,.6),Math.random()>.35?glass:trim);pane.position.set(side*(w/2+.11),y,zz);base.add(pane);
  const sill=new THREE.Mesh(new THREE.BoxGeometry(.28,.12,.92),concrete);sill.position.set(side*(w/2+.13),y-.5,zz);base.add(sill);
 }
 // Exposed floor-slab edges create believable horizontal structure between stories.
 for(let level=1;level<floors;level++){
  const slabY=1.05+level*2.35-.92;
  if(slabY>h-.25)continue;
  const gapW=.35+Math.random()*.8;
  const leftW=(w-gapW)*(.38+Math.random()*.2),rightW=w-gapW-leftW;
  const leftLip=new THREE.Mesh(new THREE.BoxGeometry(leftW,.14,.22),concrete);
  leftLip.position.set(-w/2+leftW/2,slabY,frontZ+.13);leftLip.castShadow=true;leftLip.receiveShadow=true;base.add(leftLip);
  const rightLip=new THREE.Mesh(new THREE.BoxGeometry(rightW,.14,.22),concrete);
  rightLip.position.set(w/2-rightW/2,slabY-.025,frontZ+.13);rightLip.rotation.z=(Math.random()-.5)*.018;rightLip.castShadow=true;base.add(rightLip);
  // A chipped fracture at the missing section exposes the dark slab core.
  const fracture=new THREE.Mesh(new THREE.BoxGeometry(gapW+.12,.17,.24),dark);
  fracture.position.set((leftW-rightW)/2,slabY-.015,frontZ+.145);fracture.rotation.z=(Math.random()-.5)*.035;base.add(fracture);
  if(Math.random()>.3){
   const bar=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,.42+Math.random()*.28,7),rust);
   bar.position.set((leftW-rightW)/2+(Math.random()-.5)*gapW*.55,slabY+.02,frontZ+.27);
   bar.rotation.z=Math.PI/2+(Math.random()-.5)*.28;bar.castShadow=true;base.add(bar);
  }
  // Damp runoff streaks hang below selected slab edges.
  if(Math.random()>.35){
   const stainW=.045+Math.random()*.09,stainH=.32+Math.random()*.75;
   const stain=new THREE.Mesh(new THREE.BoxGeometry(stainW,stainH,.018),dark);
   stain.position.set((Math.random()-.5)*w*.82,slabY-stainH/2-.08,frontZ+.153);
   stain.material=mat(0x555b55,.99);base.add(stain);
  }
 }
 // Localized blast spalling exposes masonry beneath the outer concrete skin.
 // Each damaged area is an irregular layered patch, not a flat decal.
 const spallCount=3+Math.floor(Math.random()*4);
 for(let spall=0;spall<spallCount;spall++){
  const sx=(Math.random()-.5)*w*.78;
  const sy=1.15+Math.random()*Math.max(.5,h-2.1);
  const sw=.48+Math.random()*.78,sh=.34+Math.random()*.62;
  const outline=new THREE.Shape();
  const points=7;
  for(let p=0;p<points;p++){
   const a=p/points*Math.PI*2,rx=sw*(.72+Math.random()*.38),ry=sh*(.72+Math.random()*.38);
   const px=Math.cos(a)*rx,py=Math.sin(a)*ry;
   if(p===0)outline.moveTo(px,py);else outline.lineTo(px,py);
  }
  outline.closePath();
  const substrate=new THREE.Mesh(new THREE.ShapeGeometry(outline),dark);
  substrate.position.set(sx,sy,frontZ+.145);substrate.castShadow=true;base.add(substrate);
  // Broken brick courses sit slightly proud of the dark cavity.
  const courses=2+Math.floor(Math.random()*3);
  for(let course=0;course<courses;course++){
   const bw=sw*(.42+Math.random()*.38),bh=.075+Math.random()*.055;
   const brick=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,.055),course%3===0?rust:concrete);
   brick.position.set(sx+(Math.random()-.5)*sw*.55,sy+(Math.random()-.5)*sh*.72,frontZ+.19+course*.004);
   brick.rotation.z=(Math.random()-.5)*.12;brick.castShadow=true;base.add(brick);
  }
  // One or two bent reinforcement bars remain visible in larger breaches.
  if(sw>.9&&Math.random()>.35){
   for(let bar=0;bar<1+(Math.random()>.55?1:0);bar++){
    const rebar=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,.48+Math.random()*.38,7),trim);
    rebar.position.set(sx+(Math.random()-.5)*sw*.7,sy+(Math.random()-.5)*sh*.55,frontZ+.235);
    rebar.rotation.z=(Math.random()-.5)*.9;rebar.castShadow=true;base.add(rebar);
   }
  }
 }
 // Architecture-specific facade articulation: brick corner piers, commercial string courses,
 // or heavier industrial steel/concrete framing.
 if(archetype===0){
  for(const side of [-1,1]){
   const pier=new THREE.Mesh(new THREE.BoxGeometry(.24,h*.88,.28),useBrick?rust:concrete);
   pier.position.set(side*(w/2-.2),h*.44,frontZ+.12);pier.castShadow=true;base.add(pier);
  }
  for(let level=1;level<floors;level++){
   const course=new THREE.Mesh(new THREE.BoxGeometry(w+.12,.11,.24),useBrick?concrete:trim);
   course.position.set(0,1.05+level*2.35-.72,frontZ+.14);course.castShadow=true;base.add(course);
  }
 }else if(archetype===1){
  const fascia=new THREE.Mesh(new THREE.BoxGeometry(w+.35,.34,.3),trim);
  fascia.position.set(0,2.52,frontZ+.17);fascia.castShadow=true;base.add(fascia);
  const canopy=new THREE.Mesh(new THREE.BoxGeometry(w*.72,.12,.82),rust);
  canopy.position.set(0,2.22,frontZ+.48);canopy.rotation.x=-.045;base.add(canopy);
  for(const side of [-1,1]){
   const pier=new THREE.Mesh(new THREE.BoxGeometry(.3,2.45,.34),concrete);
   pier.position.set(side*(w*.43),1.22,frontZ+.16);pier.castShadow=true;base.add(pier);
  }
 }else{
  for(let bay=0;bay<=Math.floor(w/2.5);bay++){
   const px=-w/2+bay*2.5;
   const column=new THREE.Mesh(new THREE.BoxGeometry(.22,h*.9,.3),trim);
   column.position.set(px,h*.45,frontZ+.14);column.castShadow=true;base.add(column);
  }
  for(let level=1;level<floors;level++){
   const beam=new THREE.Mesh(new THREE.BoxGeometry(w+.2,.18,.34),rust);
   beam.position.set(0,1.05+level*2.35-.82,frontZ+.16);beam.castShadow=true;base.add(beam);
  }
 }
 // Vertical structural ribs, damaged plaster bands and exposed rebar.
 for(let k=0;k<=Math.floor(w/3);k++){
  const px=-w/2+k*3;
  const rib=new THREE.Mesh(new THREE.BoxGeometry(.16,h*.82,.2),trim);rib.position.set(px,h*.41,frontZ+.08);rib.castShadow=true;base.add(rib);
  if(Math.random()>.48){const scar=new THREE.Mesh(new THREE.BoxGeometry(.28,.8,.08),rust);scar.position.set(px+.18,h*(.35+Math.random()*.35),frontZ+.17);scar.rotation.z=(Math.random()-.5)*.2;base.add(scar)}
 }
 // Deep entrance portal with a layered frame, damaged door leaf and threshold.
 const doorW=1.05,doorH=Math.min(2.15,h*.32),doorX=(Math.random()-.5)*w*.5;
 const portalDepth=frontZ+.24;
 const doorRecess=new THREE.Mesh(new THREE.BoxGeometry(doorW+.38,doorH+.28,.12),dark);
 doorRecess.position.set(doorX,doorH/2,frontZ+.035);base.add(doorRecess);
 const door=new THREE.Mesh(new THREE.BoxGeometry(doorW,doorH,.12),mat(0x303735,.94));
 door.position.set(doorX,doorH/2,frontZ+.13);door.castShadow=true;base.add(door);
 for(const side of [-1,1]){
  const pier=new THREE.Mesh(new THREE.BoxGeometry(.17,doorH+.22,.3),concrete);
  pier.position.set(doorX+side*(doorW/2+.13),doorH/2,portalDepth);pier.castShadow=true;base.add(pier);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(.25,.22,.38),rust);
  foot.position.set(pier.position.x,.11,portalDepth+.025);base.add(foot);
 }
 const lintel=new THREE.Mesh(new THREE.BoxGeometry(doorW+.58,.22,.36),concrete);
 lintel.position.set(doorX,doorH+.16,portalDepth);lintel.castShadow=true;base.add(lintel);
 const doorInset=new THREE.Mesh(new THREE.BoxGeometry(doorW*.72,doorH*.68,.035),trim);
 doorInset.position.set(doorX,doorH*.52,frontZ+.205);base.add(doorInset);
 const doorPanel=new THREE.Mesh(new THREE.BoxGeometry(doorW*.58,doorH*.54,.025),mat(0x4a4b43,.98));
 doorPanel.position.set(doorX,doorH*.52,frontZ+.23);base.add(doorPanel);
 const handle=new THREE.Mesh(new THREE.BoxGeometry(.045,.19,.055),rust);
 handle.position.set(doorX+doorW*.34,doorH*.48,frontZ+.27);base.add(handle);
 if(Math.random()>.48){
  const damagedBoard=new THREE.Mesh(new THREE.BoxGeometry(doorW*.74,.1,.08),rust);
  damagedBoard.position.set(doorX-.05,doorH*.28,frontZ+.29);damagedBoard.rotation.z=(Math.random()-.5)*.18;base.add(damagedBoard);
 }
 const step=new THREE.Mesh(new THREE.BoxGeometry(doorW+.72,.16,.62),rust);
 step.position.set(doorX,.08,frontZ+.36);step.castShadow=true;base.add(step);
 const threshold=new THREE.Mesh(new THREE.BoxGeometry(doorW+.45,.07,.34),concrete);
 threshold.position.set(doorX,.19,frontZ+.29);base.add(threshold);
 // Roof parapet, rooftop equipment and damaged slabs.
 // Multiple offset roof fragments create a collapsed, irregular skyline.
 const roofParts=2+Math.floor(Math.random()*3);
 for(let rp=0;rp<roofParts;rp++){
  const rw=w*(.22+Math.random()*.38),rd=d*(.25+Math.random()*.55);
  const plate=new THREE.Mesh(new THREE.BoxGeometry(rw,.18,rd),rp%2?trim:concrete);
  plate.position.set((Math.random()-.5)*w*.55,h*(.78+Math.random()*.19),(Math.random()-.5)*d*.45);
  plate.rotation.z=(Math.random()-.5)*.12;plate.rotation.x=(Math.random()-.5)*.1;plate.castShadow=true;base.add(plate);
 }
 for(const edge of [-1,1]){const parapet=new THREE.Mesh(new THREE.BoxGeometry(w+.2,.48,.16),concrete);parapet.position.set(0,h*.94,edge*(d/2));base.add(parapet)}
 for(let unit=0;unit<(archetype===2?2+Math.floor(Math.random()*3):1+Math.floor(Math.random()*2));unit++){
  const ac=new THREE.Group();ac.position.set((Math.random()-.5)*w*.65,h+.38,(Math.random()-.5)*d*.55);base.add(ac);
  const casing=new THREE.Mesh(new THREE.BoxGeometry(.95,.62,.72),dark);casing.castShadow=true;ac.add(casing);
  const grille=new THREE.Mesh(new THREE.BoxGeometry(.62,.42,.035),trim);grille.position.z=.38;ac.add(grille);
  for(let fin=0;fin<5;fin++){const slat=new THREE.Mesh(new THREE.BoxGeometry(.54,.025,.025),rust);slat.position.set(0,-.16+fin*.075,.405);ac.add(slat)}
 }
 // Drain pipes and hanging cables on the street-facing wall.
 for(const side of [-1,1]){
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,h*.82,8),rust);pipe.position.set(side*(w/2-.22),h*.41,frontZ+.24);pipe.castShadow=true;base.add(pipe);
  for(let band=0;band<Math.floor(h/2.8);band++){const clamp=new THREE.Mesh(new THREE.BoxGeometry(.22,.07,.09),trim);clamp.position.set(side*(w/2-.22),1+band*2.8,frontZ+.24);base.add(clamp)}
 }
 // Rubble piles, broken masonry and scattered roof fragments.
 for(let rubblePiece=0;rubblePiece<7;rubblePiece++){
  const chunk=new THREE.Mesh(new THREE.DodecahedronGeometry(.28+Math.random()*.62,1),Math.random()>.5?concrete:rust);
  chunk.position.set((Math.random()-.5)*w,h*(.78+Math.random()*.2),(Math.random()-.5)*d);
  chunk.rotation.set(Math.random()*2,Math.random()*2,Math.random()*2);chunk.scale.set(1.5,.45,.8);chunk.castShadow=true;base.add(chunk);
 }
 if(Math.random()>.45){const dish=new THREE.Mesh(new THREE.CylinderGeometry(.35,.42,.08,16),trim);dish.position.set(w*.22,h+.9,-d*.15);dish.rotation.x=.45;base.add(dish)}
 if(Math.random()>.5){const hanging=new THREE.Mesh(new THREE.BoxGeometry(.08,1.2,.08),rust);hanging.position.set(-w*.28,h*.58,frontZ+.3);hanging.rotation.z=.25;base.add(hanging)}
 // Ground-floor shopfronts: recessed shutters, lintels, signboards and broken awnings.
 if(w>7&&(archetype===1||Math.random()>.68)){
  const shopX=(Math.random()-.5)*w*.35, shopW=Math.min(2.8,w*.42);
  const shutter=new THREE.Mesh(new THREE.BoxGeometry(shopW,1.85,.13),mat(0x343b3a,.94));
  shutter.position.set(shopX,.98,frontZ+.16);base.add(shutter);
  for(let slat=0;slat<13;slat++){
   const line=new THREE.Mesh(new THREE.BoxGeometry(shopW-.12,.035,.035),trim);
   line.position.set(shopX,.2+slat*.125,frontZ+.24);base.add(line);
  }
  const sign=new THREE.Mesh(new THREE.BoxGeometry(shopW+.35,.48,.16),rust);
  sign.position.set(shopX,2.18,frontZ+.2);sign.castShadow=true;base.add(sign);
  for(let bolt=0;bolt<4;bolt++){
   const fastener=new THREE.Mesh(new THREE.SphereGeometry(.035,6,6),concrete);
   fastener.position.set(shopX-shopW*.42+bolt*(shopW*.28),2.18,frontZ+.3);base.add(fastener);
  }
  if(Math.random()>.35){
   const awning=new THREE.Mesh(new THREE.BoxGeometry(shopW+.45,.12,.95),rust);
   awning.position.set(shopX,2.02,frontZ+.58);awning.rotation.x=-.08;base.add(awning);
   for(let stripe=0;stripe<5;stripe++){
    const rib=new THREE.Mesh(new THREE.BoxGeometry(.035,.13,.9),trim);
    rib.position.set(shopX-shopW*.42+stripe*(shopW*.21),2.02,frontZ+.59);base.add(rib);
   }
  }
 }
 // Irregular blast scars and branching cracks break up otherwise clean wall panels.
 for(let scarIndex=0;scarIndex<5;scarIndex++){
  const sx=(Math.random()-.5)*w*.82, sy=1.2+Math.random()*Math.max(1,h-2);
  const scarShape=new THREE.Shape();
  scarShape.moveTo(sx,sy);
  scarShape.lineTo(sx+.18+Math.random()*.25,sy+.28);
  scarShape.lineTo(sx+.08,sy+.62+Math.random()*.3);
  scarShape.lineTo(sx-.2,sy+.38);
  scarShape.closePath();
  const scarMesh=new THREE.Mesh(new THREE.ShapeGeometry(scarShape),mat(0x343936,1));
  scarMesh.position.z=frontZ+.205;scarMesh.castShadow=false;base.add(scarMesh);
  for(let branch=0;branch<2;branch++){
   const crack=new THREE.Mesh(new THREE.BoxGeometry(.025,.35+Math.random()*.45,.018),dark);
   crack.position.set(sx+(Math.random()-.5)*.35,sy+.45+Math.random()*.3,frontZ+.22);
   crack.rotation.z=(Math.random()-.5)*.75;base.add(crack);
  }
 }
 // Exterior electrical boxes, junction conduits and dangling service wires.
 for(let service=0;service<(archetype===2?4:2);service++){
  const ex=(Math.random()-.5)*w*.7, ey=1.4+Math.random()*Math.max(1,h*.45);
  const cabinet=new THREE.Mesh(new THREE.BoxGeometry(.42,.58,.18),trim);
  cabinet.position.set(ex,ey,frontZ+.22);cabinet.castShadow=true;base.add(cabinet);
  const conduit=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.9,6),rust);
  conduit.position.set(ex+.27,ey-.48,frontZ+.22);conduit.rotation.z=.08;base.add(conduit);
 }
 return base;
}
const buildingFallbacks=[];
for(let i=0;i<34;i++){const x=(Math.random()-.5)*150,z=(Math.random()-.5)*150;if(Math.abs(x)<19&&Math.abs(z)<19)continue;const fallback=createBuilding(x,z,5+Math.random()*10,5+Math.random()*12,5+Math.random()*9);buildingFallbacks.push({fallback,x,z})}

// Dense, authored city blocks around the player start: fixed footprints keep the
// street skyline populated on every run instead of relying on random placement.
const cityBlockSpecs=[
 {x:-16,z:2,w:10.5,h:13,d:11},{x:16,z:0,w:11,h:16,d:12},
 {x:-17,z:24,w:12,h:11,d:10},{x:17,z:25,w:10,h:14,d:12},
 {x:-18,z:-24,w:11,h:17,d:12},{x:18,z:-25,w:12,h:12,d:11},
 {x:-31,z:8,w:13,h:19,d:13},{x:31,z:7,w:13,h:18,d:12}
];
const authoredCityBuildings=cityBlockSpecs.map((spec,index)=>{
 const building=createBuilding(spec.x,spec.z,spec.w,spec.h,spec.d);
 building.userData.cityBlock=true;
 // Uneven corner spalls expose darker concrete and fractured masonry instead of clean box edges.
 for(let side of [-1,1]){
  const corner=new THREE.Mesh(new THREE.BoxGeometry(.18,spec.h*(.35+Math.random()*.3),.22),rust);
  corner.position.set(side*(spec.w/2-.12),spec.h*.4,spec.d/2+.16);
  corner.rotation.z=(Math.random()-.5)*.16;corner.castShadow=true;building.add(corner);
  for(let chip=0;chip<5;chip++){
   const fragment=new THREE.Mesh(new THREE.DodecahedronGeometry(.12+Math.random()*.24,0),chip%2?concrete:rust);
   fragment.position.set(spec.x+side*(spec.w/2-.05+Math.random()*.18),.45+Math.random()*spec.h*.72,spec.z+spec.d/2+.2+Math.random()*.12);
   fragment.rotation.set(Math.random()*2,Math.random()*2,Math.random()*2);
   fragment.scale.set(.8+Math.random(),.45+Math.random()*.5,.35);fragment.castShadow=true;scene.add(fragment);
  }
 }
 for(let beam=0;beam<3;beam++){
  const length=1.2+Math.random()*1.8;
  const exposed=new THREE.Mesh(new THREE.BoxGeometry(length,.13,.16),concrete);
  exposed.position.set((Math.random()-.5)*spec.w,spec.h*(.48+beam*.12),spec.d/2+.32);
  exposed.rotation.z=(Math.random()-.5)*.22;
  exposed.castShadow=true;building.add(exposed);
 }
 // Layered demolition apron: masonry chunks, broken concrete plates and exposed reinforcement.
 for(let piece=0;piece<30;piece++){
  const angle=Math.random()*Math.PI*2;
  const radiusX=spec.w*.5+.35+Math.random()*2.15;
  const radiusZ=spec.d*.5+.25+Math.random()*2.05;
  const size=.13+Math.random()*.42;
  const rubblePiece=new THREE.Mesh(new THREE.DodecahedronGeometry(size,piece%4===0?1:0),piece%4===0?rust:piece%3===0?trim:concrete);
  rubblePiece.position.set(spec.x+Math.cos(angle)*radiusX,.07+Math.random()*.3,spec.z+Math.sin(angle)*radiusZ);
  rubblePiece.rotation.set(Math.random()*2,Math.random()*2,Math.random()*2);
  rubblePiece.scale.set(.75+Math.random()*1.25,.35+Math.random()*.55,.7+Math.random());
  rubblePiece.castShadow=true;rubblePiece.receiveShadow=true;scene.add(rubblePiece);
 }
 // Larger fractured slab pieces anchor the rubble field to the damaged structure.
 for(let slab=0;slab<5;slab++){
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.55+Math.random()*1.15,.12+Math.random()*.12,.45+Math.random()*.95),slab%2?concrete:trim);
  plate.position.set(spec.x+(Math.random()-.5)*(spec.w+2.6),.12+Math.random()*.12,spec.z+(Math.random()-.5)*(spec.d+2.4));
  plate.rotation.set((Math.random()-.5)*.22,Math.random()*Math.PI,(Math.random()-.5)*.3);
  plate.castShadow=true;plate.receiveShadow=true;scene.add(plate);
 }
 // Short bent rebar rods protrude from selected fallen slabs.
 for(let rod=0;rod<3;rod++){
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.018,.022,.55+Math.random()*.55,6),rust);
  bar.position.set(spec.x+(Math.random()-.5)*(spec.w+2),.34+Math.random()*.18,spec.z+(Math.random()-.5)*(spec.d+2));
  bar.rotation.set(Math.random()*.45,Math.random()*Math.PI,Math.PI/2+(Math.random()-.5)*.65);
  bar.castShadow=true;scene.add(bar);
 }
 return building;
});
// High-detail asphalt road with worn aggregate, repaired patches and wet reflective areas.
function makeRoadSurfaceTexture(){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#303536';ctx.fillRect(0,0,1024,1024);
 // Fine asphalt aggregate with restrained tonal variation.
 for(let i=0;i<36000;i++){
  const v=42+Math.random()*48,a=.045+Math.random()*.13,r=.35+Math.random()*1.7;
  ctx.fillStyle='rgba('+v+','+(v+3)+','+(v+4)+','+a+')';
  ctx.fillRect(Math.random()*1024,Math.random()*1024,r,r);
 }
 // Broad, faded tire wear and old oil discoloration.
 for(let i=0;i<22;i++){
  const x=260+(Math.random()-.5)*270,y=Math.random()*1024;
  const g=ctx.createRadialGradient(x,y,5,x,y,35+Math.random()*55);
  g.addColorStop(0,'rgba(12,15,16,.20)');g.addColorStop(1,'rgba(12,15,16,0)');
  ctx.fillStyle=g;ctx.fillRect(x-90,y-90,180,180);
 }
 // Broad, soft tire-polish tracks where vehicles repeatedly pass.
 for(const x of [342,682]){
  const track=ctx.createLinearGradient(x-82,0,x+82,0);
  track.addColorStop(0,'rgba(12,15,16,0)');
  track.addColorStop(.28,'rgba(12,15,16,.12)');
  track.addColorStop(.5,'rgba(17,19,19,.17)');
  track.addColorStop(.72,'rgba(12,15,16,.11)');
  track.addColorStop(1,'rgba(12,15,16,0)');
  ctx.fillStyle=track;ctx.fillRect(x-82,0,164,1024);
 }
 // Uneven, faded aggregate exposed through the worn center of the carriageway.
 for(let i=0;i<30;i++){
  const x=210+Math.random()*604,y=Math.random()*1024,rx=18+Math.random()*72,ry=12+Math.random()*55;
  const g=ctx.createRadialGradient(x,y,2,x,y,Math.max(rx,ry));
  g.addColorStop(0,'rgba(155,151,137,.09)');g.addColorStop(1,'rgba(155,151,137,0)');
  ctx.fillStyle=g;ctx.fillRect(x-rx,y-ry,rx*2,ry*2);
 }
 // A few fine branching cracks, not repeated scribbles.
 for(let i=0;i<10;i++){
  let x=Math.random()*1024,y=Math.random()*1024;
  ctx.strokeStyle='rgba(12,15,16,.42)';ctx.lineWidth=.7+Math.random()*.8;
  ctx.beginPath();ctx.moveTo(x,y);
  for(let n=0;n<3;n++){x+=(Math.random()-.5)*22;y+=8+Math.random()*18;ctx.lineTo(x,y)}
  ctx.stroke();
 }
 const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
 texture.repeat.set(2,18);texture.colorSpace=THREE.SRGBColorSpace;
 texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texture;
}
const roadTexture=makeRoadSurfaceTexture();
const roadBump=roadTexture.clone();roadBump.colorSpace=THREE.NoColorSpace;roadBump.needsUpdate=true;const roadMat=new THREE.MeshStandardMaterial({color:0x858985,map:roadTexture,bumpMap:roadBump,bumpScale:.075,roughness:.97,metalness:.008});
const lineMat=mat(0xaaa58e,.94);
const road=new THREE.Mesh(new THREE.PlaneGeometry(13,220,1,1),roadMat);
road.rotation.x=-Math.PI/2;road.position.set(0,.005,-28);road.receiveShadow=true;scene.add(road);
// Weathered concrete sidewalk texture: mineral stains, aggregate and hairline fractures.
function makeSidewalkTexture(){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#777a73';ctx.fillRect(0,0,1024,1024);
 for(let i=0;i<15000;i++){
  const v=82+Math.random()*75,a=.025+Math.random()*.11,r=.4+Math.random()*2.2;
  ctx.fillStyle='rgba('+v+','+(v+1)+','+(v-4)+','+a+')';ctx.fillRect(Math.random()*1024,Math.random()*1024,r,r);
 }
 for(let i=0;i<44;i++){
  const x=Math.random()*1024,y=Math.random()*1024,rx=18+Math.random()*90,ry=12+Math.random()*65;
  const g=ctx.createRadialGradient(x,y,2,x,y,Math.max(rx,ry));
  g.addColorStop(0,'rgba(34,39,37,.13)');g.addColorStop(1,'rgba(34,39,37,0)');
  ctx.fillStyle=g;ctx.fillRect(x-rx,y-ry,rx*2,ry*2);
 }
 // Short, branching cracks and chipped slab corners; kept low contrast.
 for(let i=0;i<28;i++){
  let x=Math.random()*1024,y=Math.random()*1024;
  ctx.strokeStyle='rgba(28,33,31,.38)';ctx.lineWidth=.8+Math.random()*.8;
  ctx.beginPath();ctx.moveTo(x,y);
  for(let n=0;n<3;n++){x+=(Math.random()-.5)*34;y+=(Math.random()-.5)*30;ctx.lineTo(x,y)}
  ctx.stroke();
 }
 const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.repeat.set(2,18);tex.colorSpace=THREE.SRGBColorSpace;
 tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
const sidewalkTexture=makeSidewalkTexture();
const sidewalkBump=sidewalkTexture.clone();sidewalkBump.colorSpace=THREE.NoColorSpace;sidewalkBump.needsUpdate=true;
// Curb concrete carries its own stains, aggregate and shallow surface relief.
const curbTexture=makeSurfaceTexture('#686e69','rgba(190,184,164,ALPHA)',7000);
curbTexture.repeat.set(1,20);
const curbBump=curbTexture.clone();curbBump.colorSpace=THREE.NoColorSpace;curbBump.needsUpdate=true;
const curbMat=mat(0x898b83,.98,0,{map:curbTexture,bumpMap:curbBump,bumpScale:.035});
const sidewalkMat=mat(0x85867f,.99,0,{map:sidewalkTexture,bumpMap:sidewalkBump,bumpScale:.045});
for(const side of [-1,1]){
 const curb=new THREE.Mesh(new THREE.BoxGeometry(.34,.24,220),curbMat);
 curb.position.set(side*6.62,.105,-28);curb.castShadow=true;curb.receiveShadow=true;scene.add(curb);
 // Scattered curb chips and exposed pale concrete break the long, perfect edge.
 for(let chipIndex=0;chipIndex<18;chipIndex++){
  const z=-132+Math.random()*208;
  const chip=new THREE.Mesh(new THREE.BoxGeometry(.08+Math.random()*.2,.035+Math.random()*.07,.12+Math.random()*.42),mat(chipIndex%3===0?0xaaa99e:0x555c57,.99));
  chip.position.set(side*(6.43+Math.random()*.12),.205+Math.random()*.035,z);
  chip.rotation.y=(Math.random()-.5)*.28;chip.rotation.z=(Math.random()-.5)*.18;
  chip.castShadow=true;scene.add(chip);
 }
 const walk=new THREE.Mesh(new THREE.PlaneGeometry(2.8,220),sidewalkMat);
 walk.rotation.x=-Math.PI/2;walk.position.set(side*8.18,.018,-28);walk.receiveShadow=true;scene.add(walk);
 // Slab joints vary slightly in spacing and alignment so the pavement is not tiled mechanically.
 let jointZ=-132;
 while(jointZ<80){
  const offset=(Math.random()-.5)*.24;
  const joint=new THREE.Mesh(new THREE.PlaneGeometry(2.68,.022),mat(0x505652,1));
  joint.rotation.x=-Math.PI/2;joint.position.set(side*8.18+offset,.024,jointZ);scene.add(joint);
  // A few lifted, chipped slab corners add shallow geometric relief.
  if(Math.random()>.72){
   const chip=new THREE.Mesh(new THREE.BoxGeometry(.22,.045,.32),mat(0x62665f,.99));
   chip.position.set(side*(7.05+Math.random()*2.15),.043,jointZ+(Math.random()-.5)*1.1);
   chip.rotation.y=(Math.random()-.5)*.35;chip.rotation.z=(Math.random()-.5)*.12;chip.castShadow=true;scene.add(chip);
  }
  jointZ+=3.4+Math.random()*1.25;
 }
 // Drainage grates at the curb, spaced far apart to avoid visual clutter.
 for(let z=-112;z<72;z+=46){
  const grate=new THREE.Mesh(new THREE.BoxGeometry(.18,.025,1.05),dark);
  grate.position.set(side*6.43,.235,z);scene.add(grate);
  for(let k=0;k<5;k++){
   const slot=new THREE.Mesh(new THREE.BoxGeometry(.19,.028,.035),trim);
   slot.position.set(side*6.43,.253,z-.38+k*.19);scene.add(slot);
  }
 }
}
// Irregular asphalt repairs use muted tones and rounded silhouettes.
for(let i=0;i<12;i++){
 const x=(Math.random()-.5)*9.4,z=-132+Math.random()*208,rx=.45+Math.random()*1.15,rz=.8+Math.random()*2.2;
 const shape=new THREE.Shape();shape.moveTo(-rx*.7,-rz*.45);
 shape.quadraticCurveTo(-rx,-rz,-rx*.1,-rz*.92);
 shape.quadraticCurveTo(rx,-rz*.82,rx*.92,-rz*.12);
 shape.quadraticCurveTo(rx*.8,rz*.8,0,rz);
 shape.quadraticCurveTo(-rx,rz*.72,-rx*.7,-rz*.45);
 const patch=new THREE.Mesh(new THREE.ShapeGeometry(shape,8),mat(i%2?0x343a39:0x3c4140,.98));
 patch.rotation.x=-Math.PI/2;patch.position.set(x,.014,z);scene.add(patch);
}
// Shallow rain pools with subdued reflections; fewer, larger, less glossy patches.
const puddleMat=new THREE.MeshPhysicalMaterial({color:0x657277,roughness:.28,metalness:.08,clearcoat:.45,clearcoatRoughness:.22,transparent:true,opacity:.58});
for(let i=0;i<9;i++){
 const px=(Math.random()-.5)*9.6,pz=-132+Math.random()*208,rx=.55+Math.random()*1.25,rz=1.1+Math.random()*2.7;
 const shape=new THREE.Shape();shape.moveTo(-rx*.72,-rz*.35);
 shape.quadraticCurveTo(-rx,-rz*.9,-rx*.2,-rz);
 shape.quadraticCurveTo(rx*.85,-rz*.95,rx,-rz*.15);
 shape.quadraticCurveTo(rx*.95,rz*.72,rx*.12,rz);
 shape.quadraticCurveTo(-rx*.9,rz*.8,-rx*.72,-rz*.35);
 const puddle=new THREE.Mesh(new THREE.ShapeGeometry(shape,10),puddleMat);
 puddle.rotation.x=-Math.PI/2;puddle.position.set(px,.022,pz);scene.add(puddle);
 // Broken, low-intensity sky glints give the water a directional sheen without mirror-like glare.
 if(Math.random()>.22){
  const glintShape=new THREE.Shape();
  const gx=(Math.random()-.5)*rx*.65,gy=(Math.random()-.5)*rz*.55,gw=rx*(.22+Math.random()*.24);
  glintShape.moveTo(gx-gw,gy-.035);glintShape.quadraticCurveTo(gx,gy-.075,gx+gw,gy-.018);
  glintShape.quadraticCurveTo(gx+gw*.35,gy+.035,gx-gw,gy+.035);glintShape.closePath();
  const glint=new THREE.Mesh(new THREE.ShapeGeometry(glintShape,8),new THREE.MeshBasicMaterial({color:0xc2c9c4,transparent:true,opacity:.105,depthWrite:false}));
  glint.rotation.x=-Math.PI/2;glint.position.set(px,.026,pz);glint.rotation.z=(Math.random()-.5)*.16;scene.add(glint);
 }
}
for(let z=-130;z<80;z+=12){
 const mark=new THREE.Mesh(new THREE.PlaneGeometry(.12,2.1),mat(0x77766b,.98));
 mark.rotation.x=-Math.PI/2;mark.position.set(0,.019,z);scene.add(mark);
}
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
 let loaderModule;
 try {
  loaderModule=await import('three/addons/loaders/GLTFLoader.js');
 } catch(firstError) {
  console.warn('Import-map GLTFLoader failed; trying bundled loader.',firstError);
  loaderModule=await import('https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js?bundle');
 }
 modelLoader=new loaderModule.GLTFLoader();
 console.info('SILVER FRONTIER: GLTFLoader ready.');
} catch(error) {
 console.error('GLTFLoader unavailable; all external 3D models are disabled.',error);
 const status=document.createElement('div');
 status.textContent='3D MODEL LOADER ERROR — '+(error?.message||'unknown');
 status.style.cssText='position:fixed;z-index:10000;top:50%;left:5%;right:5%;padding:12px;background:#300;color:#fff;text-align:center;font:12px monospace';
 document.body.appendChild(status);
}

 // The external Rebuild pack is intentionally not substituted for the richer
 // authored facades until its binary files can be hosted locally and verified.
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

// STREET ENVIRONMENT PASS — street furniture, utility infrastructure and atmospheric depth.
// Shared materials/geometries keep the additional city detail affordable on mobile GPUs.
const lampMetal=mat(0x30383a,.72,.48),lampGlass=new THREE.MeshStandardMaterial({color:0xc9a66c,emissive:0x9b682d,emissiveIntensity:.22,roughness:.38}),cableMat=mat(0x171d20,.88),signMat=mat(0x253139,.82,.12),barrierMat=mat(0x777a72,.96),warningMat=mat(0xb58a45,.86);
const poleGeo=new THREE.CylinderGeometry(.075,.13,6.6,8),poleBaseGeo=new THREE.CylinderGeometry(.2,.24,.34,8),lampHeadGeo=new THREE.BoxGeometry(.48,.16,.78),lampPanelGeo=new THREE.BoxGeometry(.34,.025,.56);
const streetLampPositions=[];
for(const side of [-1,1])for(let z=-108;z<=72;z+=36){
 const pole=new THREE.Group();pole.position.set(side*9.42,0,z);scene.add(pole);streetLampPositions.push(pole.position.clone());
 const base=new THREE.Mesh(poleBaseGeo,lampMetal);base.position.y=.17;base.castShadow=true;base.receiveShadow=true;pole.add(base);
 const shaft=new THREE.Mesh(poleGeo,lampMetal);shaft.position.y=3.45;shaft.castShadow=true;shaft.receiveShadow=true;pole.add(shaft);
 const armCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,6.25,0),new THREE.Vector3(-side*.28,6.45,0),new THREE.Vector3(-side*.82,6.48,0),new THREE.Vector3(-side*1.12,6.3,0)]);
 const arm=new THREE.Mesh(new THREE.TubeGeometry(armCurve,10,.065,6,false),lampMetal);arm.castShadow=true;pole.add(arm);
 const head=new THREE.Mesh(lampHeadGeo,lampMetal);head.position.set(-side*1.17,6.22,0);head.rotation.z=side*.035;head.castShadow=true;pole.add(head);
 const panel=new THREE.Mesh(lampPanelGeo,lampGlass);panel.position.set(-side*1.17,6.125,0);pole.add(panel);
 const access=new THREE.Mesh(new THREE.BoxGeometry(.19,.62,.12),trim);access.position.set(0,1.05,.105);pole.add(access);
}
// Sagging overhead power/telecom lines visually connect both sides of the damaged avenue.
for(let z=-91;z<=53;z+=36){
 for(let lane=0;lane<2;lane++){
  const zz=z+lane*.42;
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-9.35,7.55-lane*.22,zz),new THREE.Vector3(-4.7,7.18-lane*.22,zz+.12),new THREE.Vector3(0,7.02-lane*.22,zz+.18),new THREE.Vector3(4.7,7.18-lane*.22,zz+.12),new THREE.Vector3(9.35,7.55-lane*.22,zz)]);
  const wire=new THREE.Mesh(new THREE.TubeGeometry(curve,24,.012,4,false),cableMat);wire.castShadow=false;scene.add(wire);
 }
}
// Restrained street signs and battered utility cabinets add scale cues to the street.
function makeStreetSign(x,z,label,rotation=0){
 const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=rotation;scene.add(group);
 const post=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,3.8,7),lampMetal);post.position.y=1.9;post.castShadow=true;group.add(post);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#202b30';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#c2a16b';ctx.lineWidth=7;ctx.strokeRect(5,5,502,118);
 ctx.fillStyle='#e2d7bf';ctx.font='bold 43px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,66);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const face=new THREE.Mesh(new THREE.BoxGeometry(2.15,.56,.09),signMat);face.position.y=3.45;face.castShadow=true;group.add(face);
 const graphic=new THREE.Mesh(new THREE.PlaneGeometry(2.02,.45),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));graphic.position.set(0,3.45,.052);group.add(graphic);
 return group;
}
makeStreetSign(-7.12,-8,'VANTAGE AVE',0);
makeStreetSign(7.12,-67,'SECTOR 04',Math.PI);
// Concrete anti-vehicle blocks at the far ends of the avenue, leaving a clear central route.
const barrierShape=new THREE.Shape();barrierShape.moveTo(-1.35,0);barrierShape.lineTo(1.35,0);barrierShape.lineTo(1.05,.82);barrierShape.lineTo(.78,1.12);barrierShape.lineTo(-.78,1.12);barrierShape.lineTo(-1.05,.82);barrierShape.closePath();
const barrierGeo=new THREE.ExtrudeGeometry(barrierShape,{depth:1.15,bevelEnabled:true,bevelSegments:1,bevelSize:.045,bevelThickness:.045});
for(const [x,z,rot] of [[-4.1,-116,.02],[4.1,-116,-.02],[-4.1,67,-.03],[4.1,67,.03]]){
 const block=new THREE.Mesh(barrierGeo,barrierMat);block.position.set(x,.03,z);block.rotation.y=rot;block.castShadow=true;block.receiveShadow=true;scene.add(block);
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.55,.16,.035),warningMat);stripe.position.set(x,.72,z+.59);stripe.rotation.z=-.22;stripe.castShadow=true;scene.add(stripe);
}
// Small grouped street clutter: bollards, damaged bins and electrical service boxes.
const bollardGeo=new THREE.CylinderGeometry(.095,.13,.82,8),bollardCapGeo=new THREE.CylinderGeometry(.105,.105,.08,8);
for(const [side,z] of [[-1,-78],[1,-28],[-1,42],[1,60]]){
 for(let n=0;n<3;n++){
  const x=side*(7.05+n*.38),zz=z+(n%2)*.12;
  const post=new THREE.Mesh(bollardGeo,lampMetal);post.position.set(x,.41,zz);post.castShadow=true;post.receiveShadow=true;scene.add(post);
  const cap=new THREE.Mesh(bollardCapGeo,warningMat);cap.position.set(x,.84,zz);scene.add(cap);
 }
 const cabinet=new THREE.Group();cabinet.position.set(side*8.95,.05,z+5);scene.add(cabinet);
 const caseMesh=new THREE.Mesh(new THREE.BoxGeometry(.62,1.12,.42),trim);caseMesh.position.y=.56;caseMesh.castShadow=true;caseMesh.receiveShadow=true;cabinet.add(caseMesh);
 const door=new THREE.Mesh(new THREE.BoxGeometry(.48,.82,.025),lampMetal);door.position.set(0,.57,.225);cabinet.add(door);
 const latch=new THREE.Mesh(new THREE.BoxGeometry(.035,.16,.035),warningMat);latch.position.set(.17,.57,.25);cabinet.add(latch);
}
// Fine airborne dust catches the sun and gives the street a little atmospheric depth.
// The point count is deliberately capped for phones.
const dustCount=mobileDevice?65:150,dustPositions=new Float32Array(dustCount*3);
for(let i=0;i<dustCount;i++){dustPositions[i*3]=(Math.random()-.5)*34;dustPositions[i*3+1]=.5+Math.random()*9;dustPositions[i*3+2]=-112+Math.random()*190}
const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));
const dustField=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xd9c8a5,size:mobileDevice?.075:.11,transparent:true,opacity:.2,depthWrite:false,sizeAttenuation:true}));dustField.frustumCulled=false;scene.add(dustField);
const gun=new THREE.Group();camera.add(gun);scene.add(camera);
const weaponFinish=mat(0x20272a,.34,.72),weaponPolymer=mat(0x343b3b,.78,.08),weaponEdge=mat(0x69716c,.48,.62),weaponRubber=mat(0x171c1d,.94),weaponGlass=new THREE.MeshStandardMaterial({color:0x18272a,roughness:.16,metalness:.55,transparent:true,opacity:.88});
const weaponBox=(parent,size,pos,material,bevel=0)=>{const geo=new THREE.BoxGeometry(...size);const mesh=new THREE.Mesh(geo,material);mesh.position.set(...pos);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh};
const weaponCylinder=(parent,r1,r2,length,pos,material,segments=12)=>{const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,length,segments),material);mesh.rotation.x=Math.PI/2;mesh.position.set(...pos);mesh.castShadow=true;parent.add(mesh);return mesh};
function boxGun(){
 const body=new THREE.Group();gun.add(body);
 // Receiver, upper rail and handguard form a coherent modern service rifle silhouette.
 weaponBox(body,[.205,.205,.58],[.32,-.28,-.73],weaponFinish);
 weaponBox(body,[.19,.075,.49],[.32,-.145,-.72],weaponEdge);
 weaponBox(body,[.17,.13,.42],[.32,-.205,-1.12],weaponPolymer);
 weaponBox(body,[.225,.07,.37],[.32,-.115,-1.06],weaponFinish);
 // Barrel, gas block and a slotted muzzle brake.
 weaponCylinder(body,.033,.039,.62,[.32,-.22,-1.48],weaponFinish,16);
 weaponCylinder(body,.058,.052,.13,[.32,-.22,-1.84],weaponEdge,12);
 for(let i=0;i<3;i++)weaponBox(body,[.012,.045,.035],[.32+(i-1)*.055,-.22,-1.84],weaponFinish);
 // Quad-rail ribs on both sides of the fore-end.
 for(const side of [-1,1])for(let i=0;i<7;i++){
  const rib=weaponBox(body,[.025,.025,.035],[.32+side*.112,-.22,-.91-i*.045],weaponEdge);
  rib.rotation.z=side*.12;
 }
 // Adjustable stock with butt pad and buffer tube.
 weaponBox(body,[.12,.13,.28],[.32,-.29,-.34],weaponPolymer);
 weaponBox(body,[.145,.19,.075],[.32,-.29,-.19],weaponRubber);
 weaponCylinder(body,.055,.055,.25,[.32,-.28,-.48],weaponEdge,10);
 // Pistol grip, trigger guard and trigger.
 const grip=weaponBox(body,[.115,.25,.16],[.32,-.47,-.61],weaponRubber);grip.rotation.x=-.18;
 weaponBox(body,[.15,.025,.13],[.32,-.405,-.76],weaponEdge);
 weaponBox(body,[.018,.085,.025],[.32,-.385,-.76],weaponFinish);
 // Detachable magazine and floor plate.
 const mag=weaponBox(body,[.145,.31,.19],[.32,-.535,-.94],weaponPolymer);mag.rotation.x=-.12;
 weaponBox(body,[.16,.035,.205],[.32,-.70,-.92],weaponFinish);
 for(let i=0;i<4;i++)weaponBox(body,[.148,.012,.012],[.32,-.44-i*.065,-.845],weaponEdge);
 // Top Picatinny rail, holographic optic and front/rear iron sights.
 weaponBox(body,[.12,.025,.62],[.32,-.075,-.88],weaponEdge);
 weaponBox(body,[.105,.13,.19],[.32,.015,-.72],weaponFinish);
 weaponBox(body,[.078,.075,.11],[.32,.03,-.72],weaponGlass);
 weaponBox(body,[.15,.025,.06],[.32,.105,-.72],weaponEdge);
 weaponBox(body,[.045,.09,.035],[.32,.015,-1.55],weaponFinish);
 weaponBox(body,[.12,.025,.04],[.32,.06,-1.55],weaponEdge);
 // Compact side-mounted laser/flashlight housing.
 weaponBox(body,[.07,.075,.22],[.435,-.20,-1.03],weaponFinish);
 weaponBox(body,[.072,.055,.025],[.435,-.20,-1.145],weaponGlass);
 // Small stamped controls and pins.
 for(const z of [-.54,-.88,-1.28])weaponCylinder(body,.018,.018,.018,[.425,-.24,z],weaponEdge,8);
 // Muzzle flash is a lightweight emissive mesh, not an extra dynamic light.
 const flashMat=new THREE.MeshBasicMaterial({color:0xffc36a,transparent:true,opacity:.95,side:THREE.DoubleSide,depthWrite:false});
 const flash=new THREE.Group();flash.position.set(.32,-.22,-1.94);flash.visible=false;body.add(flash);
 const flare=new THREE.Mesh(new THREE.SphereGeometry(.075,8,6),flashMat);flare.scale.set(.8,.8,2.4);flash.add(flare);
 const streakMat=new THREE.MeshBasicMaterial({color:0xffe6ad,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false});
 const streakA=new THREE.Mesh(new THREE.PlaneGeometry(.24,.035),streakMat);flash.add(streakA);
 const streakB=streakA.clone();streakB.rotation.z=Math.PI/2;flash.add(streakB);
 return flash;
}
const muzzleFlash=boxGun();
let weaponKick=0,reloadMotion=0;
let yaw=0,pitch=0,hp=100,ammo=30,kills=0,move={x:0,z:0},reloadLock=false,walkBobTime=0;const enemies=[];let sprintHeld=false,crouched=false,jumpVelocity=0,jumpOffset=0,aimHeld=false,fireHeld=false,lastAutoShot=0;
let gameStarted=false,mouseSensitivity=.0022,touchSensitivity=.004,shotsFired=0,hitsLanded=0;
const statKey='silver-frontier-player-stats-v1';
let playerStats={kills:0,shots:0,hits:0};try{playerStats={...playerStats,...JSON.parse(localStorage.getItem(statKey)||'{}')}}catch{}
function savePlayerStats(){try{localStorage.setItem(statKey,JSON.stringify(playerStats))}catch{}}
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
window.addEventListener('silver-mission-restart',()=>{enemies.forEach(e=>{e.hp=3;e.g.visible=true;e.attack=1.5+Math.random()*1.5});kills=0;ammo=weaponProfiles[activeWeapon].capacity;hp=100;document.querySelector('#health').textContent=hp;updateWeaponHud();document.querySelector('#kills').textContent='0 / 5';camera.position.set(0,1.7,12);});
const ray=new THREE.Raycaster();
const weaponProfiles=[
 {id:'rifle',name:'ASSAULT RIFLE',short:'AR',capacity:30,rate:145,damage:1,fov:48,reload:1100},
 {id:'smg',name:'COMPACT SMG',short:'SMG',capacity:45,rate:82,damage:1,fov:50,reload:950},
 {id:'sniper',name:'TACTICAL SNIPER',short:'SR',capacity:5,rate:850,damage:3,fov:28,reload:1550},
 {id:'shotgun',name:'COMBAT SHOTGUN',short:'SG',capacity:8,rate:620,damage:2,fov:52,reload:1350}
];
let activeWeapon=0;
const weaponModels=[gun.children.find(o=>o.type==='Group')];
function makeAltWeapon(id){
 const group=new THREE.Group();gun.add(group);
 const metal=weaponFinish,poly=weaponPolymer,edge=weaponEdge;
 const part=(s,p,m=metal)=>weaponBox(group,s,p,m);
 const tube=(r,l,p,m=metal)=>weaponCylinder(group,r,r,l,p,m,14);
 if(id==='smg'){
  part([.19,.18,.48],[.32,-.27,-.72]);part([.16,.12,.58],[.32,-.2,-1.05],poly);
  tube(.035,.72,[.32,-.22,-1.48]);part([.14,.28,.18],[.32,-.49,-.91],poly);
  part([.12,.13,.28],[.32,-.28,-.35],poly);part([.11,.12,.16],[.32,-.08,-.72],edge);
  for(let i=0;i<5;i++)part([.19,.018,.025],[.32,-.2,-.9-i*.07],edge);
 }else if(id==='sniper'){
  part([.18,.16,.72],[.32,-.26,-.77]);part([.13,.12,.92],[.32,-.22,-1.35],poly);
  tube(.025,1.05,[.32,-.21,-1.78]);part([.12,.12,.42],[.32,-.28,-.25],poly);
  part([.24,.1,.24],[.32,-.08,-.85],edge);tube(.055,.48,[.32,.02,-.85],weaponGlass);
  part([.13,.34,.17],[.32,-.5,-.88],poly);
 }else{
  part([.22,.2,.62],[.32,-.27,-.72]);part([.18,.14,.56],[.32,-.2,-1.12],poly);
  tube(.052,.7,[.32,-.22,-1.58]);part([.16,.3,.2],[.32,-.48,-.9],poly);
  part([.14,.12,.28],[.32,-.28,-.3],poly);part([.12,.1,.2],[.32,-.08,-.78],edge);
  tube(.065,.14,[.32,-.22,-1.92],edge);
 }
 const flash=new THREE.Group();flash.position.set(.32,-.22,id==='sniper'?-2.33:id==='shotgun'?-2.02:-1.9);flash.visible=false;group.add(flash);
 const flare=new THREE.Mesh(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:0xffc36a,transparent:true,opacity:.9}));flare.scale.set(.8,.8,2.2);flash.add(flare);
 return {group,flash};
}
const alternateModels=['smg','sniper','shotgun'].map(makeAltWeapon);
weaponModels.push(...alternateModels.map(x=>x.group));

const weaponFlashes=[muzzleFlash,...alternateModels.map(x=>x.flash)];

// Verified game-ready GLB assets by vinish.dev (CC BY 4.0).
// Keep the authored weapon visible until a valid GLB has actually loaded.
const weaponAssetSources=[
 // Target lengths match the published real-world dimensions of the source GLBs.
 {url:'https://models.vinish.dev/weapons/assault-rifle.glb',length:.88},
 {url:'https://models.vinish.dev/weapons/submachine-gun.glb',length:.70},
 {url:'https://models.vinish.dev/weapons/sniper-rifle.glb',length:1.33},
 {url:'https://models.vinish.dev/weapons/pump-shotgun.glb',length:1.03}
];
const weaponAssetState=weaponProfiles.map(()=>({status:'loading',error:''}));
function showWeaponAssetState(index){
 const p=weaponProfiles[index],s=weaponAssetState[index];
 const label=s.status==='loaded'?'3D MODEL':s.status==='failed'?'BUILT-IN MODEL':'LOADING MODEL';
 const name=document.querySelector('#weapon-name');
 if(name&&index===activeWeapon)name.textContent=p.name+' · '+label;
}
function loadWeaponAsset(index,asset){
 if(!modelLoader){
  weaponAssetState[index]={status:'failed',error:'GLTFLoader unavailable'};
  showWeaponAssetState(index);return;
 }
 let settled=false;
 const fail=(error)=>{
  if(settled)return;settled=true;
  weaponAssetState[index]={status:'failed',error:String(error?.message||error||'GLB load failed')};
  showWeaponAssetState(index);
  console.error('Weapon GLB load failed; keeping built-in model:',asset.url,error);
 };
 const timeout=setTimeout(()=>fail(new Error('Model download timed out')),15000);
 modelLoader.load(asset.url,gltf=>{
  if(settled)return;
  const model=gltf?.scene;
  let meshCount=0;
  model?.traverse(o=>{if(o.isMesh)meshCount++});
  if(!model||!meshCount){clearTimeout(timeout);fail(new Error('GLB contains no visible mesh'));return;}
  // The source models face +Z; turn the muzzle toward the game world (-Z).
  model.rotation.y=Math.PI;
  model.updateMatrixWorld(true);
  const rawBounds=new THREE.Box3().setFromObject(model);
  const rawSize=rawBounds.getSize(new THREE.Vector3());
  const sourceLength=Math.max(rawSize.x,rawSize.y,rawSize.z);
  if(!Number.isFinite(sourceLength)||sourceLength<.001){clearTimeout(timeout);fail(new Error('Invalid model dimensions'));return;}
  model.scale.setScalar(asset.length/sourceLength);
  model.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model);
  const center=bounds.getCenter(new THREE.Vector3());
  model.position.add(new THREE.Vector3(.32,-.31,-1.02).sub(center));
  model.traverse(o=>{
   if(!o.isMesh)return;
   o.castShadow=true;o.receiveShadow=true;
   if(o.material){
    const materials=Array.isArray(o.material)?o.material:[o.material];
    materials.forEach(m=>{m.side=THREE.FrontSide;m.needsUpdate=true});
   }
  });
  const holder=new THREE.Group();
  holder.add(model);
  const flash=new THREE.Group();
  flash.position.set(.32,-.22,-1.02-asset.length*.53);
  flash.visible=false;
  const flare=new THREE.Mesh(
   new THREE.SphereGeometry(.065,8,6),
   new THREE.MeshBasicMaterial({color:0xffbd62,transparent:true,opacity:.94,depthWrite:false})
  );
  flare.scale.set(.8,.8,2.4);flash.add(flare);holder.add(flash);
  gun.add(holder);
  holder.visible=index===activeWeapon;
  weaponModels[index].visible=false;
  weaponModels[index]=holder;
  weaponFlashes[index]=flash;
  weaponAssetState[index]={status:'loaded',error:''};
  settled=true;clearTimeout(timeout);showWeaponAssetState(index);
  console.info('Verified weapon GLB loaded:',weaponProfiles[index].name,asset.url,'meshes:',meshCount);
 },undefined,error=>{clearTimeout(timeout);fail(error)});
}
weaponAssetSources.forEach((asset,index)=>loadWeaponAsset(index,asset));

function updateWeaponHud(){
 const p=weaponProfiles[activeWeapon];
 document.querySelector('#weapon-name').textContent=p.name+(weaponAssetState[activeWeapon]?.status==='loaded'?' · 3D MODEL':weaponAssetState[activeWeapon]?.status==='failed'?' · BUILT-IN MODEL':' · LOADING MODEL');
 document.querySelector('#ammo').textContent=ammo+' / '+p.capacity;
 document.querySelectorAll('[data-weapon]').forEach((b)=>{const on=Number(b.dataset.weapon)===activeWeapon;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))});
}
alternateModels.forEach(x=>x.group.visible=false);
updateWeaponHud();
function switchWeapon(index){
 if(index<0||index>=weaponProfiles.length||index===activeWeapon||reloadLock)return;
 activeWeapon=index;weaponModels.forEach((m,i)=>m.visible=i===index);
 muzzleFlash.visible=false;weaponFlashes.forEach((f,i)=>{if(i!==index)f.visible=false});
 aimHeld=false;document.querySelector('#hud').classList.remove('aiming');document.querySelector('#aim').classList.remove('active');
 ammo=weaponProfiles[index].capacity;reloadMotion=.55;setTimeout(()=>{reloadMotion=0},260);updateWeaponHud();
}
document.querySelectorAll('[data-weapon]').forEach(b=>b.addEventListener('click',()=>switchWeapon(Number(b.dataset.weapon))));
function fire(){
 const profile=weaponProfiles[activeWeapon];
 if(!gameStarted||reloadLock||ammo<=0)return;
 ammo--;shotsFired++;playerStats.shots++;savePlayerStats();document.querySelector('#ammo').textContent=ammo+' / '+profile.capacity;
 weaponKick=Math.min(.22,weaponKick+(activeWeapon===2?.18:activeWeapon===3?.14:.085));
 const flash=weaponFlashes[activeWeapon];flash.visible=true;setTimeout(()=>{flash.visible=false},activeWeapon===2?90:55);
 ray.setFromCamera(new THREE.Vector2(0,0),camera);const meshes=[];
 enemies.forEach(e=>{if(e.hp>0)e.g.traverse(o=>{if(o.isMesh)meshes.push(o)})});
 const hits=ray.intersectObjects(meshes);
 if(hits.length){
  hitsLanded++;playerStats.hits++;savePlayerStats();
  const e=enemies.find(v=>{let node=hits[0].object;while(node&&node!==v.g)node=node.parent;return node===v.g});
  if(e){e.hp-=profile.damage;if(e.hp<=0){e.g.visible=false;kills++;playerStats.kills++;savePlayerStats();document.querySelector('#kills').textContent=kills+' / 5';if(kills===5)completeMission({civilians:0,intel:0})}}
 }
}
function reload(){
 const profile=weaponProfiles[activeWeapon];if(ammo===profile.capacity||reloadLock)return;
 reloadLock=true;reloadMotion=1;document.querySelector('#ammo').textContent='...';
 setTimeout(()=>{ammo=profile.capacity;reloadLock=false;reloadMotion=0;updateWeaponHud()},profile.reload);
}
function damage(){hp=Math.max(0,hp-10);document.querySelector('#health').textContent=hp;const h=document.querySelector('#hit');h.style.opacity=.4;setTimeout(()=>h.style.opacity=0,120);if(!hp){document.querySelector('#result').classList.remove('hidden');document.querySelector('#result h1').textContent='MISSION FAILED'}}
const keys={};addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')reload();if(e.code>='Digit1'&&e.code<='Digit4')switchWeapon(Number(e.code.slice(5))-1);if(e.code==='Space'&&gameStarted&&jumpOffset===0)jumpVelocity=5.2});addEventListener('keyup',e=>keys[e.code]=false);let locked=false;
const qualityControl=document.querySelector('#graphics-quality');
function setGraphicsQuality(level){
 const settings={low:{ratio:mobileDevice ? .68 : .85,shadow:false,hemi:1.35,sun:2.5},medium:{ratio:mobileDevice ? .82 : 1.05,shadow:!mobileDevice,hemi:2.1,sun:3.7},high:{ratio:mobileDevice?1.0:1.35,shadow:true,hemi:2.55,sun:4.8},ultra:{ratio:mobileDevice?1.2:1.7,shadow:true,hemi:3.0,sun:5.7}};
 const q=settings[level]||settings.medium;renderer.setPixelRatio(Math.min(devicePixelRatio,q.ratio));renderer.shadowMap.enabled=q.shadow;hemi.intensity=q.hemi;sun.intensity=q.sun;
 const shadowSize=mobileDevice?(level==='ultra'?1024:level==='high'?768:512):(level==='ultra'?2048:level==='high'?1536:1024);
 sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.needsUpdate=true;
}
if(qualityControl){qualityControl.value=mobileDevice?'low':'high';setGraphicsQuality(qualityControl.value);qualityControl.addEventListener('change',()=>{menuSettings.graphics=qualityControl.value;persistSettings();setGraphicsQuality(qualityControl.value)})}

const menu=document.querySelector('#main-menu'),dialog=document.querySelector('#menu-dialog'),dialogTitle=document.querySelector('#dialog-title'),dialogContent=document.querySelector('#dialog-content');
const settingsKey='silver-frontier-settings-v1';
let menuSettings={graphics:qualityControl?.value||'medium',display:'windowed',controls:'auto',sfx:65,music:18,sensitivity:100,language:'fa'};
try{menuSettings={...menuSettings,...JSON.parse(localStorage.getItem(settingsKey)||'{}')}}catch{}
let audioContext=null,musicOscillators=[],musicGain=null;
function persistSettings(){try{localStorage.setItem(settingsKey,JSON.stringify(menuSettings))}catch{}}
function startAmbient(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!audioContext){audioContext=new AC();musicGain=audioContext.createGain();musicGain.gain.value=0;musicGain.connect(audioContext.destination);[55,82.4].forEach((hz,i)=>{const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.value=hz;g.gain.value=i?.12:.2;o.connect(g);g.connect(musicGain);o.start();musicOscillators.push(o)})}audioContext.resume();musicGain.gain.setTargetAtTime((menuSettings.music/100)*.035,audioContext.currentTime,.8)}catch{}}
function menuBeep(){try{if(!menuSettings.sfx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const a=new AC(),o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=640;g.gain.setValueAtTime(menuSettings.sfx/100*.025,a.currentTime);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+.075);o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.08);o.onended=()=>a.close()}catch{}}
function refreshMenu(){const state=getCampaignState(),mission=currentMission(),completed=state.completed?.length||0;const title=document.querySelector('#menu-mission-title'),copy=document.querySelector('#menu-mission-copy'),fill=document.querySelector('#menu-progress-fill'),progress=document.querySelector('#menu-progress-text');if(title)title.textContent=mission.chapter+' // '+mission.title.toUpperCase();if(copy)copy.textContent=mission.objective;if(fill)fill.style.width=Math.min(100,completed/24*100)+'%';if(progress)progress.textContent='CAMPAIGN '+completed+' / 24';}
function openDialog(title,html){dialogTitle.textContent=title;dialogContent.innerHTML=html;dialog.classList.add('visible');menuBeep()}
function closeDialog(){dialog.classList.remove('visible');menuBeep()}
function beginGame(isNew){document.body.classList.remove('menu-open');document.body.classList.add('game-active');if(isNew){resetCampaign();hp=100;ammo=30;kills=0;camera.position.set(0,1.7,12);yaw=0;pitch=0;window.dispatchEvent(new Event('silver-mission-restart'))}gameStarted=true;menu.classList.add('menu-hidden');menu.style.display='none';dialog.classList.remove('visible');document.querySelector('#loading').style.display='none';document.querySelector('#hud').style.display='block';document.querySelector('#touch').style.display=(mobileDevice||menuSettings.controls==='touch'||(menuSettings.controls==='auto'&&matchMedia('(pointer:coarse)').matches))?'block':'none';gun.visible=true;startAmbient();menuBeep();if(matchMedia('(pointer:fine)').matches){renderer.domElement.requestPointerLock?.()}}
function applyMenuLanguage(lang){menuSettings.language=lang;persistSettings();document.documentElement.lang=lang==='fa'?'fa':'en';const fa=['ادامه بازی','بازی جدید','تنظیمات','آمار و موفقیت‌ها','راهنما','خروج'],en=['Continue Game','New Game','Settings','Stats & Achievements','Help','Exit'];['menu-continue','menu-new','menu-settings','menu-stats','menu-help','menu-exit'].forEach((id,i)=>{const b=document.querySelector('#'+id+' b');if(b)b.textContent=(lang==='fa'?fa:en)[i]})}
function showSettings(){openDialog('SETTINGS',`
 <label class="dialog-row">Graphics quality <select id="setting-graphics"><option value="low">LOW</option><option value="medium">MEDIUM</option><option value="high">HIGH</option><option value="ultra">ULTRA</option></select></label>
 <label class="dialog-row">Sound effects <input id="setting-sfx" type="range" min="0" max="100" value="${menuSettings.sfx}"><b id="sfx-value">${menuSettings.sfx}%</b></label>
 <label class="dialog-row">Ambient music <input id="setting-music" type="range" min="0" max="100" value="${menuSettings.music}"><b id="music-value">${menuSettings.music}%</b></label>
 <label class="dialog-row">Mouse / touch sensitivity <input id="setting-sensitivity" type="range" min="50" max="200" value="${menuSettings.sensitivity}"><b id="sensitivity-value">${menuSettings.sensitivity}%</b></label>
 <label class="dialog-row">Display mode <select id="setting-display"><option value="windowed">WINDOWED</option><option value="fullscreen">FULLSCREEN</option></select></label>\n <label class="dialog-row">Control layout <select id="setting-controls"><option value="auto">AUTO DETECT</option><option value="touch">TOUCH CONTROLS</option><option value="desktop">KEYBOARD / MOUSE</option></select></label>\n <label class="dialog-row">Language <select id="setting-language"><option value="fa">فارسی</option><option value="en">English</option></select></label>
 <div class="dialog-actions"><button id="settings-save">SAVE SETTINGS</button><button class="dialog-secondary" id="settings-back">BACK</button></div>`);
 const q=document.querySelector('#setting-graphics'),s=document.querySelector('#setting-sfx'),m=document.querySelector('#setting-music'),sen=document.querySelector('#setting-sensitivity'),display=document.querySelector('#setting-display'),controls=document.querySelector('#setting-controls'),lang=document.querySelector('#setting-language');
 q.value=menuSettings.graphics;display.value=menuSettings.display;controls.value=menuSettings.controls;lang.value=menuSettings.language;
 const bind=(input,out,key)=>input.addEventListener('input',()=>{menuSettings[key]=Number(input.value);document.querySelector(out).textContent=input.value+'%'});
 bind(s,'#sfx-value','sfx');bind(m,'#music-value','music');bind(sen,'#sensitivity-value','sensitivity');
 document.querySelector('#settings-save').onclick=()=>{menuSettings.graphics=q.value;menuSettings.language=lang.value;menuSettings.display=display.value;menuSettings.controls=controls.value;persistSettings();setGraphicsQuality(q.value);qualityControl.value=q.value;mouseSensitivity=.0022*(menuSettings.sensitivity/100);touchSensitivity=.004*(menuSettings.sensitivity/100);applyMenuLanguage(lang.value);const touchMode=mobileDevice||menuSettings.controls==='touch'||(menuSettings.controls==='auto'&&matchMedia('(pointer:coarse)').matches);document.querySelector('#touch').style.display=touchMode?'block':'none';if(menuSettings.display==='fullscreen'&&!document.fullscreenElement){const fs=document.documentElement.requestFullscreen?.();fs?.catch?.(()=>{});}else if(menuSettings.display==='windowed'&&document.fullscreenElement)document.exitFullscreen?.();if(musicGain&&audioContext)musicGain.gain.setTargetAtTime(menuSettings.music/100*.035,audioContext.currentTime,.25);closeDialog()};
 document.querySelector('#settings-back').onclick=closeDialog;
}
function showStats(){const state=getCampaignState(),accuracy=playerStats.shots?Math.round(playerStats.hits/playerStats.shots*100):0;openDialog('STATS & ACHIEVEMENTS',`
 <div class="stat-grid"><div class="stat-tile"><b>${playerStats.kills}</b><span>TOTAL ELIMINATIONS</span></div><div class="stat-tile"><b>${state.completed.length}</b><span>MISSIONS COMPLETED</span></div><div class="stat-tile"><b>${accuracy}%</b><span>ACCURACY</span></div><div class="stat-tile"><b>${state.unlocked} / 24</b><span>MISSIONS UNLOCKED</span></div></div>
 <p class="dialog-copy">Campaign progress and player statistics are saved locally on this device.</p><div class="dialog-actions"><button class="dialog-secondary" id="stats-back">BACK</button></div>`);document.querySelector('#stats-back').onclick=closeDialog}
function showHelp(){openDialog('FIELD MANUAL',`<p class="dialog-copy"><b>MISSION:</b> Follow the active objective and eliminate hostile units.<br><br><b>DESKTOP:</b> WASD to move · Mouse to aim · Click to fire · R to reload · Esc to release pointer.<br><br><b>MOBILE:</b> Left joystick to move · Drag the right side to look · FIRE and RELOAD buttons.<br><br><b>CAMPAIGN:</b> Complete each operation to unlock the next mission. Your progress is saved automatically.</p><div class="dialog-actions"><button class="dialog-secondary" id="help-back">BACK</button></div>`);document.querySelector('#help-back').onclick=closeDialog}
document.querySelector('#menu-continue').onclick=()=>beginGame(false);
document.querySelector('#menu-new').onclick=()=>openDialog('START NEW CAMPAIGN','<p class="dialog-copy">Start a new campaign? Your existing campaign progress will be reset on this device.</p><div class="dialog-actions"><button id="new-confirm">START NEW GAME</button><button class="dialog-secondary" id="new-cancel">CANCEL</button></div>');
document.querySelector('#menu-settings').onclick=showSettings;
document.querySelector('#menu-stats').onclick=showStats;
document.querySelector('#menu-help').onclick=showHelp;
document.querySelector('#menu-exit').onclick=()=>{try{window.close()}catch{}openDialog('EXIT GAME','<p class="dialog-copy">Your browser may block closing this tab. You can safely close the game tab or return to the menu.</p><div class="dialog-actions"><button class="dialog-secondary" id="exit-back">BACK TO MENU</button></div>');document.querySelector('#exit-back').onclick=closeDialog};
document.querySelector('#dialog-close').onclick=closeDialog;
document.querySelector('#menu-new').addEventListener('click',()=>{setTimeout(()=>{const yes=document.querySelector('#new-confirm'),no=document.querySelector('#new-cancel');if(yes)yes.onclick=()=>beginGame(true);if(no)no.onclick=closeDialog},0)});
dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog()});
applyMenuLanguage(menuSettings.language);refreshMenu();document.querySelector('#loading').style.display='none';document.body.classList.add('menu-open');menu.style.display='block';gun.visible=false;mouseSensitivity=.0022*(menuSettings.sensitivity/100);touchSensitivity=.004*(menuSettings.sensitivity/100);if(qualityControl&&menuSettings.graphics){qualityControl.value=menuSettings.graphics;setGraphicsQuality(menuSettings.graphics)}

renderer.domElement.addEventListener('click',()=>{if(!gameStarted)return;if(matchMedia('(pointer:fine)').matches&&!locked)renderer.domElement.requestPointerLock();else if(locked)fire()});document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===renderer.domElement);document.addEventListener('mousemove',e=>{if(locked){yaw-=e.movementX*mouseSensitivity;pitch=THREE.MathUtils.clamp(pitch-e.movementY*mouseSensitivity,-1.3,1.3)}});
const stick=document.querySelector('#stick'),knob=document.querySelector('#knob');let sid=null,lid=null,lx=0,ly=0;
mouseSensitivity=.0022*(menuSettings.sensitivity/100);touchSensitivity=.004*(menuSettings.sensitivity/100);
function resetStick(){sid=null;move.x=move.z=0;knob.style.transform=''}
stick.addEventListener('pointerdown',e=>{if(!gameStarted)return;e.preventDefault();sid=e.pointerId;stick.setPointerCapture(sid);updateStick(e)});
function updateStick(e){const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,d=Math.hypot(dx,dy),radius=Math.max(18,(r.width-knob.offsetWidth)/2),dead=7,k=d<=dead?0:Math.min(1,(d-dead)/(radius-dead));move.x=dx/(d||1)*k;move.z=dy/(d||1)*k;knob.style.transform='translate('+move.x*radius+'px,'+move.z*radius+'px)'}
stick.addEventListener('pointermove',e=>{if(e.pointerId!==sid)return;e.preventDefault();updateStick(e)});
['pointerup','pointercancel','lostpointercapture'].forEach(type=>stick.addEventListener(type,resetStick));
const pad=document.querySelector('#lookpad');pad.addEventListener('pointerdown',e=>{if(!gameStarted)return;e.preventDefault();lid=e.pointerId;lx=e.clientX;ly=e.clientY;pad.setPointerCapture(lid)});pad.addEventListener('pointermove',e=>{if(e.pointerId!==lid)return;e.preventDefault();yaw-=(e.clientX-lx)*touchSensitivity*(aimHeld?.55:1);pitch=THREE.MathUtils.clamp(pitch-(e.clientY-ly)*touchSensitivity*(aimHeld?.55:1),-1.3,1.3);lx=e.clientX;ly=e.clientY});function releaseLook(e){if(e.pointerId===lid)lid=null}['pointerup','pointercancel','lostpointercapture'].forEach(type=>pad.addEventListener(type,releaseLook));
const hold=(id,on,off=()=>{})=>{const el=document.querySelector('#'+id);el.addEventListener('pointerdown',e=>{e.preventDefault();on();el.setPointerCapture?.(e.pointerId)});['pointerup','pointercancel','lostpointercapture'].forEach(type=>el.addEventListener(type,off));};
hold('fire',()=>{fireHeld=true;fire();lastAutoShot=performance.now()},()=>fireHeld=false);
hold('sprint',()=>sprintHeld=true,()=>sprintHeld=false);
const aimButton=document.querySelector('#aim'),hud=document.querySelector('#hud');
function setAim(active){aimHeld=active;aimButton.classList.toggle('active',active);hud.classList.toggle('aiming',active);aimButton.setAttribute('aria-pressed',String(active));}
aimButton.addEventListener('click',()=>setAim(!aimHeld));
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('pointerdown',e=>{if(e.button===2&&gameStarted)setAim(true)});
document.addEventListener('pointerup',e=>{if(e.button===2)setAim(false)});
document.addEventListener('pointercancel',()=>setAim(false));
document.querySelector('#crouch').addEventListener('click',()=>{crouched=!crouched;document.querySelector('#crouch').classList.toggle('active',crouched)});
document.querySelector('#jump').addEventListener('pointerdown',e=>{e.preventDefault();if(jumpOffset===0)jumpVelocity=5.2});document.querySelector('#reload').addEventListener('click',reload);
let last=performance.now(),lastRender=0;const renderInterval=mobileDevice?1000/30:0;function loop(now){requestAnimationFrame(loop);if(document.hidden){last=now;return;}if(mobileDevice&&now-lastRender<renderInterval)return;const dt=Math.min((now-last)/1000,.05);last=now;lastRender=now;skyDome.position.copy(camera.position);if(dustField.visible)dustField.rotation.y+=dt*.0018;if(!gameStarted){const menuTime=now*.001;camera.position.x=Math.sin(menuTime*.16)*.42;camera.position.y=1.72+Math.sin(menuTime*.11)*.035;camera.position.z=12+Math.cos(menuTime*.13)*.24;camera.rotation.order='YXZ';camera.rotation.y=-.035+Math.sin(menuTime*.12)*.025;camera.rotation.x=-.012+Math.sin(menuTime*.09)*.012;renderer.render(scene,camera);return;}const f=(keys.KeyW?1:0)-(keys.KeyS?1:0)-move.z,r=(keys.KeyD?1:0)-(keys.KeyA?1:0)+move.x,mag=Math.hypot(f,r),norm=Math.max(1,mag),moving=mag>.08,sprinting=(keys.ShiftLeft||sprintHeld)&&moving&&!crouched,speed=(sprinting?10:7)*(crouched?.48:1);camera.position.x+=(-Math.sin(yaw)*f+Math.cos(yaw)*r)/norm*dt*speed;camera.position.z+=(-Math.cos(yaw)*f-Math.sin(yaw)*r)/norm*dt*speed;jumpVelocity-=14*dt;jumpOffset=Math.max(0,jumpOffset+jumpVelocity*dt);if(jumpOffset===0&&jumpVelocity<0)jumpVelocity=0;walkBobTime+=dt*(sprinting?13:8);const bob=moving&&jumpOffset===0&&!crouched?Math.sin(walkBobTime)*.025:0;camera.position.y=(crouched?1.12:1.7)+jumpOffset+bob;const targetFov=aimHeld?weaponProfiles[activeWeapon].fov:76;if(Math.abs(camera.fov-targetFov)>.04){camera.fov+=(targetFov-camera.fov)*Math.min(1,dt*14);camera.updateProjectionMatrix();}const weaponX=aimHeld?-.18:0,weaponY=aimHeld?.055:0;weaponKick=Math.max(0,weaponKick-dt*.72);gun.position.x+=(weaponX-gun.position.x)*Math.min(1,dt*11);gun.position.y+=(weaponY-gun.position.y)*Math.min(1,dt*11);gun.position.z+=(weaponKick-gun.position.z)*Math.min(1,dt*22);gun.rotation.x+=(reloadMotion*.42-gun.rotation.x)*Math.min(1,dt*10);gun.rotation.z+=(reloadMotion*-.16-gun.rotation.z)*Math.min(1,dt*10);if(fireHeld&&now-lastAutoShot>weaponProfiles[activeWeapon].rate){fire();lastAutoShot=now}camera.position.x=THREE.MathUtils.clamp(camera.position.x,-115,115);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-115,115);camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;enemies.forEach(e=>{if(e.hp<=0)return;const dx=camera.position.x-e.g.position.x,dz=camera.position.z-e.g.position.z,d=Math.hypot(dx,dz);e.g.lookAt(camera.position.x,0,camera.position.z);if(d>4){e.g.position.x+=dx/d*dt*.8;e.g.position.z+=dz/d*dt*.8}else{e.attack-=dt;if(e.attack<=0){damage();e.attack=1.8}}});renderer.render(scene,camera)}requestAnimationFrame(loop);setTimeout(()=>{document.querySelector('#loading').style.display='none';document.querySelector('#hud').style.display='block'},800);addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(qualityControl)setGraphicsQuality(qualityControl.value)});document.addEventListener('visibilitychange',()=>{last=performance.now();if(!document.hidden)lastRender=0});