import * as T from './vendor/three.module.min.js';
import { RGBELoader } from './vendor/RGBELoader.js';
import { Reflector } from './vendor/Reflector.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
const q=s=>document.querySelector(s), qa=s=>Array.from(document.querySelectorAll(s));
const viewport=q('#tour-viewport'), host=q('#tour-canvas'), poster=q('#tour-poster'), intro=q('#tour-screen'), audio=q('#tour-audio');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const PI=Math.PI, sin=Math.sin, cos=Math.cos, V=(x,y,z)=>new T.Vector3(x,y,z);
const stages=[
 {name:'Aerial estate',title:'A landscape of possibilities.',desc:'Fly above a conceptual 100-acre landscape (approximately 636 × 636 metres). Cultivated parcels surround the central residence.',image:'aerial.webp',position:[258,168,315],target:[0,0,0],next:'Descend to the vines',guide:'Drag to orbit · scroll to descend'},
 {name:'Vineyard',title:'Life among the vines.',desc:'Explore trellised grapevines with individually modeled dark, red and green bunches growing beside the estate paths.',image:'grape-harvest.webp',position:[24.6,2.05,31.8],target:[23.1,1.12,26.0],next:'Approach the residence',guide:'Drag to look around · scroll to fly toward the residence'},
 {name:'Exterior',title:'A graceful arrival.',desc:'A continuous 360° camera flight reveals all four sides of the residence, its terracotta roof, terraces, stone-trimmed windows and courtyard.',image:'arrival.webp',position:[30,14,34],target:[0,3.1,0],next:'Lift the roof',guide:'Drag to orbit all four sides · scroll to approach'},
 {name:'Entrance',title:'A welcoming threshold.',desc:'The camera approaches a double oak entrance framed by a limestone arch. The doors open for you to step inside.',image:'aerial.webp',position:[0,1.8,11.2],target:[0,1.9,6.9],next:'Enter the hall',guide:'Scroll forward to pass through the doors'},
 {name:'Hall & living',title:'Room to breathe.',desc:'Enter the central gallery and discover a softly furnished living room, natural stone, oak beams and comfortable seating.',image:'',position:[-3.8,1.68,3.4],target:[-7.05,1.2,2.8],next:'Visit the dining room',guide:'Drag to look around · scroll to continue'},
 {name:'Dining',title:'The warmth of gathering.',desc:'A long oak table, linen chairs, crafted tableware and vineyard-facing windows set the scene for shared meals.',image:'dining.webp',position:[3.8,1.68,3.4],target:[6.1,1.2,3.1],next:'Visit the kitchen',guide:'Drag to look around · scroll to continue'},
 {name:'Kitchen',title:'The art of everyday living.',desc:'Natural oak cabinets, a generous stone island and open shelving create a practical, welcoming kitchen.',image:'kitchen.webp',position:[3.8,1.68,-3.4],target:[6.6,1.35,-4],next:'Visit the bedroom',guide:'Drag to look around · scroll to continue'},
 {name:'Bedroom',title:'A quiet retreat.',desc:'A four-poster oak bed, soft ivory bedding, blush accents and arched windows offer a peaceful place to unwind.',image:'bedroom.webp',position:[-3.8,1.68,-3.4],target:[-6.45,1.3,-4.4],next:'Return to floor plan',guide:'Drag to look around · select a room to revisit'},
 {name:'Residence floor plan',title:'A home, revealed.',desc:'The upper storey and roof lift away to reveal the same furnished ground floor. Select a space to enter it in 3D.',image:'',position:[0,32,2.2],target:[0,.4,0],next:'Enter the residence',guide:'Choose a room on the 3D plan · drag to orbit'},
 {name:'Entrance hall',title:'A moment of arrival.',desc:'The central gallery connects the four principal ground-floor rooms. Look along the oak beams and arched doorways.',image:'',position:[0,1.68,3.4],target:[0,1.9,-4.8],next:'Visit the living room',guide:'Drag to look around · return to the floor plan'}
];
const PLAN=8,HALL=9,routeOrder=[0,1,2,PLAN,3,HALL,4,5,6,7],isRoom=i=>(i>=4&&i<=7)||i===HALL;
const nextStage=i=>i===7?PLAN:routeOrder[Math.min(routeOrder.length-1,routeOrder.indexOf(i)+1)];
const prevStage=i=>routeOrder[Math.max(0,routeOrder.indexOf(i)-1)];
let roofGroup,roofProgress=0,roofOverride=false,assetTag='';
const assetPlacements=[],assetFallback=new Map();
const isRoofPart=(x,y,z)=>roofOverride||(y>=3.59&&Math.abs(x)<10&&Math.abs(z)<8.2);
let renderer, scene, camera, built=false, failed=false, started=false, current=0, moving=null, queued=null, frameId=null, visible=true, musicDesired=false, audioReady=false, doorAmount=0, doorTarget=0, last=0, drops=[], doorLeaves=[], sun;
let aim=V(...stages[0].target), aspect=1;
const hasVisibilityObserver='IntersectionObserver' in window;
visible=!hasVisibilityObserver;
let autoEnabled=!reduce.matches, routeFrozen=false, tourClock=0, holdStart=0, holdUntil=0, holdPose=null;
const holdTimes=[2800,3000,11500,1800,4200,4300,4300,5000,7000,2500];

const material={}, batches=new Map(), dummy=new T.Object3D(), ghost=new T.PerspectiveCamera();
let leafMaps, waterReflector, environmentTarget, lastShadow=-Infinity, terrainMat, lawnMat;
let quality=1,maxQuality=1,lastQualityCheck=0,frameSamples=0,frameSum=0;
const sunDirection=V(-.74,.52,.43).normalize();

let randomSeed=45;
function rand(){randomSeed=(randomSeed*1664525+1013904223)>>>0;return randomSeed/4294967296}
function canvasTexture(kind){
 const cv=document.createElement('canvas');cv.width=cv.height=256;const ctx=cv.getContext('2d'), img=ctx.createImageData(256,256);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  let n=rand()*23-11, val;
  if(kind==='wood')val=170+13*sin(x*.17+sin(y*.025)*2)+8*sin(x*.70+sin(y*.017)*3)+n;
  else if(kind==='roof'){const seam=(x%32<2||y%19<2);val=(seam?88:161)+12*sin((x%32)/32*PI)+n}
  else if(kind==='fabric')val=190+9*sin(x*PI*.5)+9*cos(y*PI*.5)+n;
  else if(kind==='grass')val=140+24*sin(x*.09)*sin(y*.055)+n*2;
  else if(kind==='stone')val=208+9*sin(x*.10+y*.15)+6*sin(x*.31-y*.21)+n;
  else val=216+6*sin(x*.1)*cos(y*.13)+n;
  const k=(y*256+x)*4;img.data[k]=img.data[k+1]=img.data[k+2]=Math.max(0,Math.min(255,val));img.data[k+3]=255
 }
 ctx.putImageData(img,0,0);const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4;return tx;
}
function createMats(){
 const textures={};for(const k of ['wood','roof','fabric','grass','stone','plaster'])textures[k]=canvasTexture(k);
 const m=(id,color,kind,opts={})=>{
   const map=kind?textures[kind]:null;
   const physical=/^(grape|glass|water|marble|gold|metal|porcelain)/.test(id);
   const extra=physical?{clearcoat:id.startsWith('grape')?.25:id.startsWith('glass')?.9:id==='marble'?.32:.18,clearcoatRoughness:id.startsWith('glass')?.11:.32,ior:id.startsWith('glass')?1.46:1.42}:{};
   const Surface=physical?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
   material[id]=new Surface({color,roughness:.84,metalness:0,envMapIntensity:physical?1.0:.65,...extra,...(map?{map,bumpMap:map,bumpScale:kind==='stone'?.025:kind==='roof'?.055:.015}:{}),...opts});return material[id];
 };
 m('plaster',0xf2dfbc,'plaster');m('inside',0xf4e8d6,'plaster');m('trim',0xf3dfbc,'stone');m('stone',0xb6a180,'stone');m('stoneLight',0xe4d7c1,'stone');m('tile',0xd0bd9e,'stone');m('tile2',0xc6b499,'stone');m('tile3',0xe1d1b5,'stone');m('roofSurface',0xb49a83,'roof');m('roof',0x71503d,'roof');m('roofLight',0x93644c,'roof');m('roofDark',0x513d32,'roof');m('wood',0x735039,'wood');m('oak',0xb78b59,'wood');m('oakLight',0xd3b184,'wood');m('darkwood',0x493322,'wood');m('black',0x262b23,null);m('metal',0x514a3c,null,{metalness:.65,roughness:.3});m('gold',0xb58c42,null,{metalness:.7,roughness:.29});m('glass',0xe0ece8,null,{transparent:true,opacity:.21,roughness:.10,metalness:0,depthWrite:false});m('glassUpper',0xb5c6b2,null,{transparent:true,opacity:.34,roughness:.2,depthWrite:false});m('warmglass',0x8b9c85,null,{emissive:0x966b39,emissiveIntensity:.09,roughness:.23,metalness:.15});m('linen',0xf5ebda,'fabric');m('ivory',0xfff8e7,'fabric');m('blush',0xe4bdb5,'fabric');m('sage',0x87927e,'fabric');m('rug',0xbba28b,'fabric');m('pot',0xab7150,'stone');m('porcelain',0xf3eee0,null,{roughness:.32});m('marble',0xf0e7d8,'stone',{roughness:.42});m('leaf',0x65763d,null);m('leaf2',0x93a15c,null);m('leaf3',0x3e5939,null);m('cypress',0x3b5337,null);m('olive',0x87986b,null);m('grass',0x879b62,'grass');m('grass2',0x7d8b5b,'grass');m('soil',0x8d7657,'stone');m('earth',0xb7a180,'stone');m('water',0x6b9a99,null,{metalness:.24,roughness:.16});m('waterdrop',0xb9d8d3,null,{metalness:.12,roughness:.18,transparent:true,opacity:.67});m('light',0xffe9c4,null,{emissive:0xffc575,emissiveIntensity:.7,roughness:.45});m('red',0x9d6556,null);
 m('canopy1',0x50683a,'grass');m('canopy2',0x687f40,'grass');m('canopy3',0x3c5c34,'grass');m('canopy4',0x87904c,'grass');m('treeCanopy',0x647743,'grass');m('treeCanopyDark',0x485e35,'grass');m('treeCanopyLight',0x82905a,'grass');
 m('grapeBlack',0x30263e,null,{roughness:.35,metalness:0});m('grapeBlack2',0x594362,null,{roughness:.42});m('grapeRed',0x924050,null,{roughness:.33});m('grapeRed2',0xb1636e,null,{roughness:.4});m('grapeGreen',0xb5bc63,null,{roughness:.35});m('grapeGreen2',0xd1cc83,null,{roughness:.4});m('wire',0x716c5d,null,{metalness:.2});

 for(const id of ['leaf','leaf2','leaf3','cypress','olive']){material[id].side=T.DoubleSide;material[id].roughness=.91}
}
// Photo-scanned color, normal and roughness maps, loaded only when the live scene starts.
async function loadScannedMaterials(){
 const loader=new T.TextureLoader();
 const specs={
  plaster:[['plaster',0xf3e9d6,.32],['inside',0xfff9ed,.18],['trim',0xf0e4d1,.30]],
  stone:[['stone',0xd2c4b1,.5],['stoneLight',0xf0e2ce,.35],['tile',0xeaddc8,.37],['tile2',0xdcd0be,.37],['tile3',0xf3e8d6,.34]],
  oak:[['oak',0xffffff,.56],['oakLight',0xffe8cb,.44],['wood',0xb9a18a,.5],['darkwood',0x806651,.56]],
  roof:[['roofSurface',0xcab8a7,.65],['roof',0xcab39d,.28],['roofLight',0xe6c7ac,.25],['roofDark',0xa58976,.27]],
  marble:[['marble',0xfff8ea,.22]],
  grass:[['grass',0xc2d19c,.45],['grass2',0xb8c791,.45]],
  leafy:[['canopy2',0xb2c18c,.42],['treeCanopy',0xa8ba85,.40]],
  soil:[['soil',0xe2ccad,.65],['earth',0xf0dfbd,.45]]
 };
 await Promise.allSettled(Object.entries(specs).map(async ([kind,entries])=>{
  const maps=await Promise.all(['color','normal','roughness'].map(type=>loader.loadAsync('assets/materials/'+kind+'-'+type+'.webp')));
  for(let i=0;i<maps.length;i++){const t=maps[i];t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=i===0?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true}
  for(const [id,tint,strength] of entries){const m=material[id];m.color.setHex(tint);m.map=maps[0];m.normalMap=maps[1];m.roughnessMap=maps[2];m.bumpMap=null;m.normalScale.set(strength,strength);m.roughness=id==='marble'?.47:id.startsWith('oak')?.74:.88;m.needsUpdate=true}
  if(kind==='grass'){
   for(const [m,repeat] of [[terrainMat,420],[lawnMat,32]])if(m){
    const copy=maps.map(t=>{const v=t.clone();v.repeat.set(repeat,repeat);v.needsUpdate=true;return v});
    m.map=copy[0];m.normalMap=copy[1];m.roughnessMap=copy[2];m.bumpMap=null;m.normalScale.set(.55,.55);m.color.setHex(0xd1dcab);m.needsUpdate=true;
   }
  }
 }));
 try{
  const cloth=await Promise.all(['normal','roughness'].map(type=>loader.loadAsync('assets/materials/cloth-'+type+'.webp')));
  for(const t of cloth){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true}
  for(const id of ['linen','ivory','blush','sage','rug']){const m=material[id];m.normalMap=cloth[0];m.roughnessMap=cloth[1];m.normalScale.set(.34,.34);m.bumpMap=null;m.roughness=.91;m.needsUpdate=true}
 }catch(e){console.warn('Woven fabric maps unavailable.',e)}
}
// Original procedural leaf atlas: five lobes, toothed margin, vein height and opacity.
function createLeafMaps(){
 const N=128,albedo=new Uint8Array(N*N*4),alpha=new Uint8Array(N*N*4),normal=new Uint8Array(N*N*4),heights=new Float32Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=(x+.5)/N*2-1,v=(y+.5)/N*2-1,theta=Math.atan2(v,u),r=Math.hypot(u,v);
  const lobes=.73+.12*cos(5*(theta-PI/2))+.032*sin(theta*43)+.018*cos(theta*77);
  const notch=(v<-.48&&Math.abs(u)<.08+(-v-.48)*.23),inside=r<lobes&&!notch;
  const main=Math.exp(-Math.abs(u)*55),branches=Math.exp(-Math.abs(Math.sin((v-Math.abs(u)*.8)*18))*16)*Math.exp(-Math.abs(u)*1.4);
  const vein=(main*.55+branches*.23)*Math.max(0,1-r);
  const grain=.025*sin(u*94+v*31)*sin(v*113-u*19);
  heights[y*N+x]=inside?vein+grain+.04*(1-r*r):0;
  const k=(y*N+x)*4,shade=Math.max(0,Math.min(255,210+vein*99+grain*410+17*sin(u*7+v*8)));
  albedo[k]=shade;albedo[k+1]=Math.min(255,shade+8);albedo[k+2]=shade*.83;albedo[k+3]=255;
  const mask=inside?255:0;alpha[k]=alpha[k+1]=alpha[k+2]=mask;alpha[k+3]=255;
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const k=(y*N+x)*4,dx=(heights[y*N+Math.min(N-1,x+1)]-heights[y*N+Math.max(0,x-1)])*1.8,dy=(heights[Math.min(N-1,y+1)*N+x]-heights[Math.max(0,y-1)*N+x])*1.8;
  const l=Math.hypot(dx,dy,1);normal[k]=127.5*(1-dx/l);normal[k+1]=127.5*(1-dy/l);normal[k+2]=127.5*(1+1/l);normal[k+3]=255;
 }
 const tex=(data,srgb=false)=>{const t=new T.DataTexture(data,N,N,T.RGBAFormat);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t};
 return {color:tex(albedo,true),alpha:tex(alpha),normal:tex(normal)};
}
function leafCluster(){
 const pos=[],uv=[],colors=[];let seed=9123;
 const rr=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const q=new T.Quaternion(),e=new T.Euler();
 for(let i=0;i<45;i++){
  const angle=rr()*PI*2,y=rr()*2-1,r=Math.sqrt(1-y*y)*(.48+rr()*.48),center=V(cos(angle)*r,y*.92,sin(angle)*r);
  e.set(rr()*PI*2,rr()*PI*2,rr()*PI*2);q.setFromEuler(e);
  const len=.25+rr()*.24,w=len*(.72+rr()*.22),tone=.72+rr()*.28;
  const pts=[V(-w,0,-len),V(w,0,-len),V(w,0,len),V(-w,0,len),V(0,len*.13,0)].map(v=>v.applyQuaternion(q).add(center));
  const coords=[[0,0],[1,0],[1,1],[0,1],[.5,.5]];
  for(let j=0;j<4;j++)for(const k of [4,j,(j+1)%4]){const v=pts[k];pos.push(v.x,v.y,v.z);uv.push(...coords[k]);colors.push(tone,tone*(.93+rr()*.07),tone*.92)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
// Irregular scalloped vine-canopy segments, low vertex count for distant parcels.
function rowCanopy(){
 const rows=window.innerWidth<740?6:9,sides=window.innerWidth<740?6:8,p=[],uv=[],idx=[];
 for(let i=0;i<=rows;i++){
  const t=i/rows,z=t*2-1,sc=.79+.22*cos(i*2.7)+.09*sin(i*4.6),end=i===0||i===rows?.68:1;
  for(let k=0;k<=sides;k++){const a=k/sides*PI*2; p.push(cos(a)*sc*end,sin(a)*(.88+.18*sin(i*2.1))*end,z);uv.push(k/sides,t)}
 }
 for(let i=0;i<rows;i++)for(let k=0;k<sides;k++){let a=i*(sides+1)+k,b=a+sides+1;idx.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function roundedGeometry(){
 const g=new T.BoxGeometry(1,1,1,8,8,8),a=g.attributes.position,n=g.attributes.normal,r=.115;
 for(let i=0;i<a.count;i++){let v=V(a.getX(i),a.getY(i),a.getZ(i));const c=v.clone().clampScalar(-.5+r,.5-r),d=v.clone().sub(c).normalize();v.copy(c).addScaledVector(d,r);a.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,d.x,d.y,d.z)}
 return g;
}
const baseGeom={rounded:roundedGeometry(),box:new T.BoxGeometry(1,1,1),sphere:new T.SphereGeometry(1,12,8),leaf:leafCluster(),row:rowCanopy(),tree:new T.IcosahedronGeometry(1,window.innerWidth<740?1:2),grape:new T.SphereGeometry(1,8,6),cylinder:new T.CylinderGeometry(1,1,1,16),cone:new T.CylinderGeometry(.67,1,1,12)};
function batch(type,mat,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,shadow=true){
 // Consolidate color variants into per-instance colors: fewer GPU draw calls.
 const variety=type==='row'?Math.max(0,['canopy1','canopy2','canopy3','canopy4'].indexOf(mat)):type==='tree'?Math.max(0,['treeCanopyDark','treeCanopy','treeCanopyLight'].indexOf(mat)):1;
 if(type==='row')mat='canopy2';if(type==='tree')mat='treeCanopy';
 const large=(type==='row'||type==='tree'||Math.abs(x)>50||Math.abs(z)>50);
 const chunk=(type==='tree'||type==='cylinder')?256:128;
 const tile=large?'|'+Math.floor(x/chunk)+','+Math.floor(z/chunk):'';
 const layer=isRoofPart(x,y,z)?'roof':'base';
 const key=type+'|'+mat+'|'+shadow+tile+'|'+layer+'|'+assetTag;
 if(!batches.has(key))batches.set(key,{type,mat,shadow,layer,assetTag,items:[]});
 batches.get(key).items.push([x,y,z,sx,sy,sz,ry,rx,rz,variety]);
}
const box=(m,x,y,z,w,h,d,ry=0,rx=0,rz=0,shadow=true)=>batch('box',m,x,y,z,w,h,d,ry,rx,rz,shadow);
const soft=(m,x,y,z,w,h,d,ry=0,rx=0,rz=0)=>batch('rounded',m,x,y,z,w,h,d,ry,rx,rz,true);
const cyl=(m,x,y,z,r,h,ry=0,sx=1,sz=1)=>batch('cylinder',m,x,y,z,r*sx,h,r*sz,ry);
const cone=(m,x,y,z,r,h)=>batch('cone',m,x,y,z,r,h,r);
const ball=(m,x,y,z,sx,sy,sz,ry=0)=>batch('sphere',m,x,y,z,sx,sy,sz,ry);
const leaf=(m,x,y,z,sx,sy,sz)=>batch('leaf',m,x,y,z,sx,sy,sz,rand()*PI,0,0,true);
function flush(){
 const foliageMaterials=new Map(),tone=new T.Color();
 for(const {type,mat,items,shadow,layer,assetTag:tag} of batches.values()){
  let batchMat=material[mat];
  if(type==='leaf'){
   if(!foliageMaterials.has(mat)){
    const m=material[mat].clone();m.vertexColors=true;m.map=leafMaps.color;m.alphaMap=leafMaps.alpha;m.normalMap=leafMaps.normal;m.normalScale.set(.4,.4);m.alphaTest=.47;m.side=T.DoubleSide;m.transparent=false;m.depthWrite=true;m.roughness=.83;m.envMapIntensity=.48;foliageMaterials.set(mat,m);
   }
   batchMat=foliageMaterials.get(mat);
  }
  const group=new T.InstancedMesh(baseGeom[type],batchMat,items.length);group.castShadow=shadow;group.receiveShadow=true;
  group.name='Instanced '+type+' / '+mat;
  for(let i=0;i<items.length;i++){
   const [x,y,z,sx,sy,sz,ry,rx,rz,variety]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();group.setMatrixAt(i,dummy.matrix);
   if(type==='row'||type==='tree'||type==='leaf'||type==='grape'){
    const f=.88+.22*(.5+.5*sin(x*12.78+z*7.31+y*4.15));
    const tint=type==='row'?[[.83,.90,.82],[1,1,1],[.70,.82,.78],[1.17,1.10,.83]][variety]:type==='tree'?[[.72,.80,.73],[1,1,1],[1.18,1.13,1.04]][variety]:[1,1,1];
    tone.setRGB(f*tint[0],f*tint[1],f*.96*tint[2]);group.setColorAt(i,tone);
   }
  }
  group.instanceMatrix.needsUpdate=true;if(group.instanceColor)group.instanceColor.needsUpdate=true;
  group.computeBoundingSphere();(layer==='roof'?roofGroup:scene).add(group);
 if(tag){if(!assetFallback.has(tag))assetFallback.set(tag,[]);assetFallback.get(tag).push(group)}
 }
 batches.clear();
}
function addMesh(geo,mat,x=0,y=0,z=0,rot=0){
 const mesh=new T.Mesh(geo,material[mat]);mesh.position.set(x,y,z);mesh.rotation.y=rot;mesh.castShadow=true;mesh.receiveShadow=true;(isRoofPart(x,y,z)?roofGroup:scene).add(mesh);return mesh;
}
function loc(x,z,u,v,rot){return [x+u*cos(rot)+v*sin(rot),z-u*sin(rot)+v*cos(rot)]}
function lbox(mat,x,z,u,v,y,w,h,d,rot){const [xx,zz]=loc(x,z,u,v,rot);box(mat,xx,y,zz,w,h,d,rot)}
function holePath(p,o){
 const l=o.u-o.w/2,r=o.u+o.w/2,b=o.b,h=o.h,top=b+h,rad=o.w/2,cy=top-rad;
 p.moveTo(l,b);p.lineTo(l,o.arch?cy:top);
 if(o.arch)p.absarc(o.u,cy,rad,PI,0,true);else p.lineTo(r,top);
 p.lineTo(r,b);p.lineTo(l,b);p.closePath();
}
function wall(x,z,y,width,height,rot,open=[],mat='plaster',thick=.28){
 const s=new T.Shape();s.moveTo(-width/2,0);s.lineTo(width/2,0);s.lineTo(width/2,height);s.lineTo(-width/2,height);s.closePath();
 open.forEach(o=>{const p=new T.Path();holePath(p,o);s.holes.push(p)});
 const geom=new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,curveSegments:20});
 return addMesh(geom,mat,x,y,z,rot);
}
function archedTrim(x,z,y,o,rot,mat='trim',off=.32){
 const r=o.w/2,cy=y+o.b+o.h-r,outer=r+.16;
 const shape=new T.Shape();
 shape.moveTo(r,0);shape.absarc(0,0,r,0,PI,false);shape.lineTo(-outer,0);shape.absarc(0,0,outer,PI,0,true);shape.closePath();
 const [xx,zz]=loc(x,z,o.u,off,rot);addMesh(new T.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false,curveSegments:28}),mat,xx,cy,zz,rot);
 // Individual cut limestone voussoirs and narrow recessed mortar joints.
 if(o.door){
  for(let i=0;i<15;i++){
   const a=i*PI/15+.012,b=(i+1)*PI/15-.012,ring=new T.Shape();
   ring.moveTo((r+.006)*cos(a),(r+.006)*sin(a));ring.absarc(0,0,r+.006,a,b,false);ring.lineTo((outer+.025)*cos(b),(outer+.025)*sin(b));ring.absarc(0,0,outer+.025,b,a,true);ring.closePath();
   const [ax,az]=loc(x,z,o.u,off+.125,rot);addMesh(new T.ExtrudeGeometry(ring,{depth:.045,bevelEnabled:false,curveSegments:5}),i%4===0?'stoneLight':mat,ax,cy,az,rot);
  }
 }
 const ht=o.h-r;
 for(const side of [-1,1])lbox(mat,x,z,o.u+side*(o.w/2+.08),off, y+o.b+ht/2,.16,ht,.16,rot)
}
function frameWindow(x,z,y,o,rot,up=false){
 const r=o.w/2,h=o.h,cy=y+o.b+h/2,vo=.31;
 if(o.arch)archedTrim(x,z,y,o,rot,'trim',vo);
 else {
  for(const side of [-1,1])lbox('trim',x,z,o.u+side*(r+.08),vo,cy,.16,h+.25,.15,rot);
  lbox('trim',x,z,o.u,vo,y+o.b+h+.06,o.w+.28,.16,.16,rot);
 }
 lbox('trim',x,z,o.u,vo+.06,y+o.b-.08,o.w+.38,.15,.35,rot);
 const shape=new T.Shape();holePath(shape,{...o,u:0});const [xx,zz]=loc(x,z,o.u,.145,rot);addMesh(new T.ShapeGeometry(shape,24),up?'warmglass':'glass',xx,y,zz,rot).material.side=T.DoubleSide;
 const rectH=o.arch?h-r:h;
 const frames=[[-r+.045,o.b+rectH/2,.09,rectH],[r-.045,o.b+rectH/2,.09,rectH],[0,o.b+rectH/2,.075,rectH],[0,o.b+.045,o.w,.09],[0,o.b+rectH-.035,o.w,.08],[0,o.b+rectH*.48,o.w,.065]];
 for(const [u,v,w,hh] of frames)lbox('darkwood',x,z,o.u+u,.225,y+v,w,hh,.17,rot);
 if(o.arch){
  const shape2=new T.Shape(),rr=r-.07;shape2.moveTo(rr,0);shape2.absarc(0,0,rr,0,PI,false);shape2.lineTo(-(r-.015),0);shape2.absarc(0,0,r-.015,PI,0,true);shape2.closePath();
  const [xx2,zz2]=loc(x,z,o.u,.21,rot);addMesh(new T.ExtrudeGeometry(shape2,{depth:.10,bevelEnabled:false,curveSegments:20}),'darkwood',xx2,y+o.b+rectH,zz2,rot);
  lbox('darkwood',x,z,o.u,.24,y+o.b+rectH+r*.49,.065,r,.12,rot)
 }
}
function hippedRoof(x,z,y,w,d,h){
 const a=w/2,b=d/2,r=Math.max(a-b*.70,a*.32),v=[[-a,0,-b],[a,0,-b],[a,0,b],[-a,0,b],[-r,h,0],[r,h,0]],faces=[[0,4,5,1],[1,5,2],[2,5,4,3],[3,4,0]];
 let vertices=[],uv=[];for(const face of faces){for(let i=1;i<face.length-1;i++){for(const k of [face[0],face[i],face[i+1]]){vertices.push(...v[k]);uv.push((v[k][0]+a)/w*5,(v[k][2]+b)/d*5)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();addMesh(g,'roofSurface',x,y,z);material.roofSurface.side=T.DoubleSide;
 // Roof tile courses and visible ridges
 for(const sign of [-1,1]){
  for(let row=0;row<18;row++){
   const t=(row+.5)/18,half=a*(1-t)+r*t,zz=z+sign*b*(1-t),yy=y+h*t;
   for(let u=-half+.18;u<half-.06;u+=.36)box(rand()<.16?'roofLight':rand()<.18?'roofDark':'roof',x+u,yy+.05,zz,.325,.095,.35,0,sign*Math.atan2(h,b),0,false);
  }
  for(let row=0;row<14;row++){const t=(row+.5)/14,xx=x+sign*(a*(1-t)+r*t),half=b*(1-t);for(let u=-half+.18;u<half-.06;u+=.36)box(rand()<.18?'roofLight':'roof',xx,y+h*t+.035,z+u,.33,.075,.325,0,0,-sign*Math.atan2(h,a-r),false)}
 }
 box('roofDark',x,y+h+.08,z,2*r+.18,.16,.26);
 for(const [xx,zz] of [[x-a,z-b],[x+a,z-b],[x-a,z+b],[x+a,z+b]])box('roofDark',xx,y-.05,zz,.18,.19,.18);
}
function plant(x,z,sz=1,y=0){
 cone('pot',x,y+.28*sz,z,.28*sz,.55*sz);cyl('darkwood',x,y+.67*sz,z,.045*sz,.75*sz);
 for(let i=0;i<11;i++){let a=rand()*PI*2,r=rand()*.45*sz;leaf(i%2?'olive':'leaf2',x+cos(a)*r,y+.95*sz+rand()*.38*sz,z+sin(a)*r,.25*sz,.32*sz,.24*sz)}
}
function cypress(x,z,h=4){
 cyl('darkwood',x,h*.20,z,.115,h*.4);
 for(let i=0;i<6;i++){let t=i/6;leaf(i%2?'cypress':'leaf3',x+(rand()-.5)*.15,h*(.37+t*.54),z+(rand()-.5)*.12,.55*(1-t*.6),h*.22,.48*(1-t*.65))}
}
function olive(x,z,h=3){
 cyl('darkwood',x,h*.34,z,.14,h*.68);
 for(let i=0;i<17;i++){const a=rand()*2*PI,r=rand()**.5*h*.35;leaf(i%3===0?'leaf2':'olive',x+cos(a)*r,h*.72+(rand()-.3)*.7,z+sin(a)*r,.57,.42,.52)}
}
function hedge(x,z,w,d,h=.45){
 box('leaf3',x,h*.4,z,w,h*.8,d);
 const along=w>d,c=Math.max(1,Math.ceil(Math.max(w,d)/.43));for(let i=0;i<c;i++){const u=(i+.5)/c-.5;leaf(i%3?'leaf':'leaf2',x+(along?u*w:0),h*.7,z+(along?0:u*d),along?.34:w*.6,h*.43,along?d*.58:.34)}
}
function potTree(x,z,sz=1,y=0){plant(x,z,sz,y)}
function makeDoor(){
 // Double oak entrance doors have separate hinges; the upper transom is fixed.
 const b=0,doorH=2.17,leafW=1.15;
 function localPanel(parent,mat,x,y,z,w,h,d){const o=new T.Mesh(new T.BoxGeometry(w,h,d),material[mat]);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o)}
 for(const sign of [-1,1]){
  const group=new T.Group();group.position.set(sign*1.19,.07,7.02);scene.add(group);doorLeaves.push({group,sign});
  const x=-sign*leafW/2;
  localPanel(group,'darkwood',x,doorH/2,0,leafW,doorH,.13);
  for(const yy of [.46,1.47]){localPanel(group,'oak',x,yy,.08,leafW-.18,.73,.035);localPanel(group,'wood',x,yy,.11,leafW-.29,.59,.025)}
  localPanel(group,'gold',-sign*(leafW-.15),1.12,.14,.065,.25,.065);
 }
 const trans={u:0,b:2.25,w:2.38,h:1.19,arch:true};const shape=new T.Shape();shape.moveTo(-1.19,0);shape.absarc(0,0,1.19,PI,0,true);shape.lineTo(-1.19,0);shape.closePath();addMesh(new T.ShapeGeometry(shape,30),'glassUpper',0,2.25,7.01).material.side=T.DoubleSide;
 for(let i=-1;i<=1;i++)box('darkwood',i*.58,2.25+Math.sqrt(Math.max(0,1.15**2-(i*.58)**2))*.5,7.04,.065,Math.sqrt(Math.max(0,1.15**2-(i*.58)**2)),.065);
 box('darkwood',0,2.25,7.03,2.42,.10,.13);
}
function buildExterior(){
 // Ground, cultivated rows, terraced forecourt.
 lawnMat=material.grass.clone();lawnMat.map=material.grass.map.clone();lawnMat.map.repeat.set(32,32);lawnMat.bumpMap=lawnMat.map;
 const lg=new T.PlaneGeometry(130,110,65,55);lg.rotateX(-PI/2);const la=lg.attributes.position;
 for(let i=0;i<la.count;i++){const x=la.getX(i),z=la.getZ(i),edge=T.MathUtils.smoothstep(Math.max(Math.abs(x)/65,Math.abs(z)/55),.78,1);la.setY(i,T.MathUtils.lerp(-.015,landHeight(x,z)+.015,edge))}
 lg.computeVertexNormals();const lawn=new T.Mesh(lg,lawnMat);lawn.receiveShadow=true;scene.add(lawn);

 box('stone',0,.035,0,39,.10,19);box('stoneLight',0,.09,0,18.4,.16,14.4);
 box('earth',0,.035,13,23,.13,13.3);
 for(let x=-10.5;x<=10.5;x+=1.5)for(let z=7.5;z<19;z+=1.5)box(['tile','tile2','tile3'][Math.floor(rand()*3)],x,.115,z,1.465,.075,1.465,0,0,0,false);
 box('stoneLight',0,.045,25,4.5,.11,12);
 for(let i=0;i<4;i++)box('trim',0,.07+i*.043,7.8-i*.22,4.2-i*.15,.12,1.15-i*.1);
 // Two storeys: true wall apertures, glass, moldings and trim.
 const lowFront=[...[-6.9,-4.1,4.1,6.9].map(u=>({u,b:.75,w:1.36,h:2.30,arch:true})),{u:0,b:0,w:2.42,h:3.47,arch:true,door:true}];
 const back=[-6.9,-4.0,0,4.0,6.9].map(u=>({u,b:.73,w:1.52,h:2.32,arch:true}));
 const upper=[-7,-4.1,-1.6,1.6,4.1,7].map(u=>({u,b:.55,w:1.3,h:2.45,arch:false}));
 const sideLow=[-4,0,4].map(u=>({u,b:.75,w:1.55,h:2.30,arch:true}));
 const sideUp=[-4,0,4].map(u=>({u,b:.55,w:1.35,h:2.43,arch:false}));
 function facade(x,z,rot,w,lower,upp){
  wall(x,z,.11,w,3.64,rot,lower,'plaster');wall(x,z,3.75,w,3.62,rot,upp,'plaster');
  lower.forEach(o=>o.door?archedTrim(x,z,.11,o,rot,'trim',.31):frameWindow(x,z,.11,o,rot));upp.forEach(o=>frameWindow(x,z,3.75,o,rot,true));
  // Projecting solid timber shutters and limestone window hoods, on all elevations.
  for(const o of upp){if(Math.abs(o.u)<2&&z>0)continue;for(const side of [-1,1]){
    const u=o.u+side*(o.w/2+.30),y=3.75+o.b+o.h/2;
    lbox('wood',x,z,u,.36,y,.42,o.h,.10,rot);
    for(let k=0;k<8;k++)lbox('darkwood',x,z,u,.425,y-o.h/2+.14+k*(o.h-.28)/7,.39,.035,.035,rot);
  }}
  for(const yy of [.54,.79,1.03])for(let u=-w/2+.5;u<w/2-.5;u+=.9){
    if(lower.some(o=>Math.abs(u-o.u)<o.w/2+.35&&yy>.26+o.b))continue;
    lbox('stoneLight',x,z,u,.31,yy,.87,.20,.065,rot);
  }
  for(const yy of [.29,3.66,7.26])lbox('trim',x,z,0,.37,yy,w+.18,.18,.22,rot);
  for(const u of [-w/2+.25,w/2-.25])for(let y=.45;y<7.3;y+=.48)lbox('stoneLight',x,z,u,.335,y,.47,.23,.095,rot)
 }
 facade(0,6.70,0,18,lowFront,upper);facade(0,-6.70,PI,18,back,upper);
 facade(8.74,0,PI/2,13.4,sideLow,sideUp);facade(-8.74,0,-PI/2,13.4,sideLow,sideUp);
 // Balcony, ornamental railing, roof cornice
 box('stoneLight',0,4.02,7.25,6.0,.22,1.08);box('darkwood',0,4.92,7.81,6.06,.12,.10);
 for(let i=0;i<=24;i++)box('metal',-2.97+i*.247,4.48,7.80,.045,.85,.045);
 // Rear balcony and balustrade add proper depth when the camera circles behind.
 box('stoneLight',0,3.99,-7.32,6.0,.25,1.34);box('darkwood',0,4.95,-8.0,6.04,.14,.11);
 for(let i=0;i<=24;i++)box('metal',-2.97+i*.247,4.49,-7.99,.05,.84,.05);
 box('trim',0,7.38,0,18.5,.23,14.15);hippedRoof(0,0,7.55,19.3,14.9,3.05);
 for(const [x,z] of [[-6.2,-3.6],[6.2,-2.9],[-5.4,3.4],[6.2,3.2]]){
  box('plaster',x,9.1,z,.83,2.5,.83);box('trim',x,10.4,z,1.03,.18,1.03);box('roofDark',x,10.52,z,.72,.12,.72);
 }
 // Single-storey wings with loggias and terracotta roofing.
 for(const s of [-1,1]){
  const x=s*13.9;
  box('plaster',x,1.75,-.7,9.65,3.35,7.5);box('trim',x,3.48,-.7,9.85,.21,7.75);hippedRoof(x,-.7,3.67,10.6,8.65,1.85);
  box('tile',x,.18,3.85,9.95,.15,2);
  for(let i=0;i<4;i++){let xx=x-3.6+i*2.4;box('darkwood',xx,1.8,3.02,1.4,2.40,.08);box('warmglass',xx,1.88,3.09,1.17,2.15,.09);box('wood',xx,1.88,3.16,.063,2.15,.084);box('wood',xx,2.08,3.16,1.2,.065,.084);cyl('trim',xx+1.05,1.72,4.37,.12,3.15)}
  box('wood',x,3.37,4.38,9.65,.19,.25);
  for(const rot of [PI,s*PI/2]){
   const cx=rot===PI?x:x+s*4.83,cz=rot===PI?-4.47:-.7;
   const count=rot===PI?4:3;
   for(let i=0;i<count;i++){const u=(i-(count-1)/2)*2.0;
    lbox('trim',cx,cz,u,.06,1.80,1.47,2.30,.12,rot);
    lbox('darkwood',cx,cz,u,.15,1.80,1.25,2.07,.10,rot);
    lbox('warmglass',cx,cz,u,.22,1.85,1.05,1.88,.035,rot);
    lbox('wood',cx,cz,u,.245,1.85,.065,1.88,.055,rot);
    lbox('wood',cx,cz,u,.245,1.95,1.05,.065,.055,rot);
    lbox('trim',cx,cz,u,.24,.75,1.61,.15,.40,rot);
   }
  }
  for(const xx of [x-5,x+5]){box('plaster',xx,4.48,-1.25,.65,1.5,.7);box('trim',xx,5.28,-1.25,.83,.15,.87)}
  for(let i=0;i<4;i++)plant(x-3.4+i*2.2,4.50,.68);
 }
 // Rear loggia and landscape: fully modeled rather than a single front-only facade.
 box('stoneLight',0,.10,-9.65,19.4,.20,5.6);
 for(let x=-9;x<=9;x+=1.5)for(let z=-12;z<=-7.6;z+=1.5)box('tile',x,.235,z,1.46,.07,1.46,0,0,0,false);
 for(let i=0;i<3;i++)box('trim',0,.075+i*.055,-12.8+i*.28,5.2,.14,1.0);
 for(const side of [-1,1]){
  hedge(side*6.5,-12.55,5.6,.56,.65);
  for(const x of [3.7,7.2])plant(side*x,-7.65,.85);
  for(const z of [-7.5,-10.4]){cypress(side*19.8,z,4.6);plant(side*16.8,z,.72)}
 }
 makeDoor();
 // Ivy climbing the facade without hiding the windows and doorway.
 for(const f of [-1,1])for(const u of [-8.5,-5.6,-2.65,2.65,5.6,8.5]){
  for(let j=0;j<39;j++){const y=.55+rand()*6.4,xx=u+sin(y*1.4)*.32+(rand()-.5)*.60,z=f*(7.04+rand()*.11);leaf(j%3===0?'leaf':'leaf3',xx,y,z,.19+rand()*.25,.19+rand()*.25,.12+rand()*.15)}
 }
 // Courtyard fountain with real geometry and animated small jets.
 for(const s of [-1,1]){
  hedge(s*6.1,8.45,8.2,.60,.58);hedge(s*6.1,9.66,8.2,.61,.45);hedge(s*12.05,13.2,.85,10.2,.9);
  for(const x of [3.7,6.2,8.8])plant(s*x,7.68,.91);
  for(const z of [5.8,10.9,18.1,-9.3])cypress(s*13.0,z,4.4+rand()*.75);
  for(const [x,z] of [[24,7],[26,-6],[20,18],[8,22],[19,-10]])olive(s*x,z,2.9+rand()*.9);
 }
 cyl('stoneLight',0,.29,15.6,2.12,.55);cyl('water',0,.58,15.6,1.85,.035);cyl('trim',0,.89,15.6,.35,.65);cone('trim',0,1.21,15.6,.67,.22);cyl('water',0,1.34,15.6,.49,.04);cyl('trim',0,1.48,15.6,.12,.37);
 const rim=new T.Mesh(new T.TorusGeometry(1.98,.14,12,64),material.trim);rim.rotation.x=PI/2;rim.position.set(0,.55,15.6);rim.castShadow=true;scene.add(rim);
 for(let i=0;i<18;i++){const d=new T.Mesh(new T.SphereGeometry(.035,6,4),material.waterdrop);scene.add(d);drops.push(d)}
 // Orderly grapevine rows (batched geometry), posts and earth strips.
 for(const s of [-1,1])for(let i=0;i<8;i++){
  const x=s*(21+i*2.4);box('soil',x,.021,1,1.10,.06,42,0,0,0,false);
  for(let z=-20;z<=22;z+=1.75){cyl('wood',x,.54,z,.05,1.02);for(let j=0;j<3;j++)leaf(['leaf','leaf2','leaf3'][Math.floor(rand()*3)],x+(rand()-.5)*.22,.84+rand()*.18,z+(j-1)*.44,.35,.38,.48)}
 }
 for(let z=-13;z>-27;z-=2.25)for(let x=-16;x<=16;x+=1.45){box('soil',x,.025,z,1.45,.06,.88,0,0,0,false);cyl('wood',x,.48,z,.049,.88);leaf('leaf',x,.85,z,.48,.34,.39);leaf('leaf2',x+.22,.89,z,.39,.35,.38)}
}
// One scene in real scale: 636.15 m square is approximately 100 acres.
const ESTATE_SIZE=636.15, H=ESTATE_SIZE/2;
function landHeight(x,z){
 const r=Math.hypot(x,z),blend=T.MathUtils.smoothstep(r,58,150);
 const base=-.19+blend*(8.0+12.5*sin(x*.009)*cos(z*.012)+7.8*sin((x+z)*.008)+1.6*cos(z*.031));
 const edge=Math.max(Math.abs(x),Math.abs(z))-H,rise=T.MathUtils.smoothstep(edge,0,290);
 return base+rise*(38+31*sin(x*.004+z*.005)+24*cos(z*.006-x*.004)+7*sin(x*.019)*cos(z*.014));
}
function vineyardTerrain(){
 const width=2500,geom=new T.PlaneGeometry(width,width,300,300);geom.rotateX(-PI/2);
 const a=geom.attributes.position,c=[];
 const color=new T.Color();
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),z=a.getZ(i);a.setY(i,landHeight(x,z));
  const base=.5+.25*sin(x*.028)*cos(z*.024)+.17*sin((x+z)*.067)+.08*sin(x*.29)*sin(z*.23);
  const outside=T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(z)),H-5,H+90);
  color.setRGB(.67+base*.24-.13*outside,.72+base*.22-.07*outside,.48+base*.23-.08*outside);c.push(color.r,color.g,color.b)
 }
 geom.setAttribute('color',new T.Float32BufferAttribute(c,3));geom.computeVertexNormals();
 const mat=terrainMat=material.grass.clone();mat.vertexColors=true;mat.map=material.grass.map.clone();mat.map.repeat.set(420,420);mat.map.needsUpdate=true;mat.bumpMap=mat.map;mat.bumpScale=.07;mat.color.setHex(0xffffff);mat.envMapIntensity=.52;
 const terrain=new T.Mesh(geom,mat);terrain.receiveShadow=true;terrain.castShadow=true;terrain.name='Continuous terrain / 100-acre parcel and surrounding landscape';scene.add(terrain);
 // Individually planted terrain-contour blocks. Different parcels follow different slopes,
 // rather than repeating identical straight rectangles. Segments overlap just enough for continuous vines.
 const breaks=[-318,-217,-108,0,108,217,318];
 for(let ix=0;ix<6;ix++)for(let iz=0;iz<6;iz++){
  const x0=breaks[ix]+5,x1=breaks[ix+1]-5,z0=breaks[iz]+6,z1=breaks[iz+1]-6;
  const transverse=(ix*3+iz*5)%7<3,fieldSeed=ix*1.4+iz*2.1,spacing=3.05+((ix+iz)%3)*.25;
  for(let u=(transverse?z0:x0)+1.5;u<(transverse?z1:x1);u+=spacing){
   for(let v=(transverse?x0:z0)+3.2;v<(transverse?x1:z1)-2.8;v+=6.5){
    const bend=1.7*sin(v*.024+fieldSeed)+.62*sin(v*.046+u*.012),uu=u+bend;
    const x=transverse?v:uu,z=transverse?uu:v;
    if(Math.abs(x)<44&&Math.abs(z)<42)continue;
    if(x< x0||x>x1||z<z0||z>z1)continue;
    // Irregular outer boundary and wooded edges leave space for natural field margins.
    if(Math.hypot(x/1.11,z/1.06)>375+15*sin(x*.036+z*.02))continue;
    const yy=landHeight(x,z),dy=transverse?landHeight(x+3,z)-landHeight(x-3,z):landHeight(x,z+3)-landHeight(x,z-3);
    const yaw=(transverse?PI/2:0)+.045*cos(v*.024+fieldSeed),incline=Math.atan2(dy,6);
    const shade=['canopy1','canopy2','canopy3','canopy4'][(ix+iz+Math.floor(rand()*3))%4];
    box('soil',x,yy+.055,z,1.65,.13,6.7,yaw,-incline,0,false);
    batch('row',shade,x,yy+1.10,z,.70+rand()*.20,.7+rand()*.21,3.4,yaw,-incline,0,true);
    if(rand()<.19)batch('row','canopy2',x+.12,yy+1.30,z,.57,.5,2.1,yaw,-incline,0,true);
    if(Math.hypot(x,z)<130&&rand()<.24){cyl('wood',x,yy+.55,z,.045,1.1);leaf('leaf2',x,yy+1.2,z,.52,.52,.64)}
   }
  }
 }
 // Continuous farm paths track terrain elevations, instead of floating flat blocks.
 function farmTrack(axis,c,start,end,width){
  const p=[],uv=[],idx=[];
  for(let t=start,i=0;t<=end+.01;t+=4,i++){
   for(const side of [-1,1]){
    const x=axis==='z'?c+side*width/2:t,z=axis==='z'?t:c+side*width/2;
    p.push(x,landHeight(x,z)+.035,z);uv.push(side===-1?0:1,(t-start)/5);
   }
   if(i){const a=(i-1)*2,b=i*2;if(axis==='z')idx.push(a,b,a+1,a+1,b,b+1);else idx.push(a,a+1,b,a+1,b+1,b)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=material.earth; m.side=T.DoubleSide;const track=new T.Mesh(g,m);track.receiveShadow=true;scene.add(track);
 }
 farmTrack('z',0,55,315,5.6);
 box('earth',0,.005,43,4.6,.07,24,0,0,0,false);
 for(const side of [-1,1])for(let z=33;z<54;z+=5.5)cypress(side*3.4,z,4.1+rand()*.4);
 for(const c of [-217,-108,108,217]){farmTrack('z',c,-310,310,4);farmTrack('x',c,-310,310,5)}

 // Mixed woodland groups occupy the meadow fringes, never the cultivated rows.
 function distantTree(x,z,h){
  const y=landHeight(x,z);cyl('wood',x,y+h*.25,z,h*.032,h*.5);
  for(let j=0;j<6;j++){const a=rand()*PI*2,r=rand()*h*.24;batch('tree',j===0?'treeCanopyDark':j===1?'treeCanopyLight':'treeCanopy',x+cos(a)*r,y+h*(.65+rand()*.13),z+sin(a)*r,h*(.22+rand()*.15),h*(.25+rand()*.14),h*(.20+rand()*.13),rand()*PI,0,0,true)}
 }
 for(let i=0;i<1950;i++){
  const x=(rand()-.5)*2150,z=(rand()-.5)*2150,d=Math.max(Math.abs(x),Math.abs(z))-H;
  if(d<13||d>730||rand()>.55+.23*sin(x*.018)*cos(z*.016))continue;
  distantTree(x,z,3.5+rand()*7.5);
 }
 for(const side of [-1,1])for(let i=0;i<40;i++){
  const zz=-H+i*(2*H/39)+(rand()-.5)*9,xx=side*(H+8+rand()*11);
  if(rand()<.76)distantTree(xx,zz,4+rand()*5);
 }
 // Clusters of trees and small garden belts break the regular vineyard edges.
 for(const edge of [-217,-108,108,217])for(let j=0;j<16;j++){
   const t=-290+j*38+(rand()-.5)*12;if(rand()<.56)distantTree(edge+2.9,t,4.5+rand()*4);
   if(rand()<.56)distantTree(t,edge+3,4+rand()*5);
 }
 // A detailed demonstration block near the mansion. Short woody stems, trellis, irregular leaves,
 // and separate, tapered bunches made from real individual berries.
 const colorSets=[['grapeBlack','grapeBlack2'],['grapeRed','grapeRed2'],['grapeGreen','grapeGreen2']];
 function bunch(x,y,z,colors){
  const phase=rand()*PI*2;
  for(let ring=0;ring<4;ring++){
   const n=[5,6,4,2][ring],rad=[.050,.065,.045,.019][ring];
   for(let j=0;j<n;j++){
    const a=phase+j/n*PI*2+ring*.65,sz=.025+rand()*.009;
    batch('grape',colors[rand()<.31?1:0],x+cos(a)*rad,y-ring*.044,z+sin(a)*rad,sz,sz*1.16,sz,0,0,0,true)
   }
  }
 }
 for(let i=0;i<7;i++){
  const x=18.6+i*2.4,colors=colorSets[i%3];
  box('soil',x,.026,28.9,1.16,.09,13.8,0,0,0,false);
  for(let z=22.3;z<=35.4;z+=1.7){
   cyl('wood',x,.73,z,.048,1.44);
   for(const side of [-1,1]) {
    const xx=x+side*.28;leaf(i%2?'leaf':'leaf2',xx,.99+rand()*.2,z,.36,.33,.53);
    leaf('leaf3',xx,.89,z+.52,.29,.29,.34);
    bunch(x+side*.35,.86,z-.22,colors);bunch(x+side*.32,.88,z+.27,colors);
   }
  }
  for(const y of [1.02,1.43])box('wire',x,y,28.8,.012,.012,13.8,0,0,0,false);
 }
}
function doorOpening(u){return{u,b:0,w:1.88,h:3.1,arch:true}}
function interiorPartitions(){
 // Ground floor is continuous and navigable: central gallery joins four rooms.
 box('stoneLight',0,.055,0,17.45,.12,13.45);
 for(let x=-8.25;x<=8.25;x+=1.1)for(let z=-6.05;z<6.6;z+=1.1)box(['tile','tile2','tile3'][Math.floor(rand()*3)],x,.125,z,1.076,.055,1.076,0,0,0,false);
 box('inside',0,3.77,0,17.48,.23,13.40);
 for(const x of [-2.5,2.25]){
  const rot=PI/2,open=[doorOpening(-3.4),doorOpening(3.4)];
  wall(x,0,.15,13.35,3.50,rot,open,'inside',.23);
  for(const o of open){archedTrim(x,0,.15,o,rot,'trim',.23);archedTrim(x,0,.15,o,rot,'trim',-.14);}
 }
 for(const x of [-5.62,5.62])wall(x,0,.15,6.3,3.5,0,[],'inside',.22);
 roofOverride=true;
 for(const x of [-5.6,5.6])for(const zc of [-3.42,3.42])for(let i=0;i<4;i++)box('oak',x,3.56,zc-2.58+i*1.72,6.22,.22,.20);
 for(let i=0;i<8;i++)box('wood',-.05,3.55,-5.9+i*1.69,4.5,.22,.18);
 roofOverride=false;
 // Baseboards and foyer console / rug with brass lighting.
 for(const x of [-8.62,8.62])for(const z of [-3.4,3.4])box('oak',x,.22,z,.11,.15,6.48);
 for(const z of [-6.47,6.58])for(const x of [-5.58,5.58])box('oak',x,.22,z,6.2,.14,.10);
 box('rug',0,.174,4.9,1.7,.036,3.35);box('rug',0,.174,-1.1,1.7,.036,4.7);
 box('oak',-1.75,.65,5.0,.80,1.0,1.4);box('oakLight',-1.75,1.18,5.0,.89,.13,1.51);plant(-1.75,5.25,.4,1.24);potTree(1.70,5.95,.78);
 box('darkwood',1.84,1.9,5.15,.10,.89,.85);box('ivory',1.78,1.90,5.15,.04,.79,.75);
 for(const z of [-4.8,.4,4.8])chandelier(0,z,.52,3.30,6);
}
function prop(id,x,z,y,w,h,d,rot=0){
 assetPlacements.push({id,x,z,y,w,h,d,rot});
}
function markProp(id,x,z,y,w,h,d,rot=0){prop(id,x,z,y,w,h,d,rot);assetTag=id}
async function loadFurniture(){
 const loader=new GLTFLoader(),ids=[...new Set(assetPlacements.map(o=>o.id))];
 await Promise.allSettled(ids.map(async id=>{
  const gltf=await loader.loadAsync('assets/models/'+id+'/'+id+'.gltf');
  if(!built||failed)return;
  const root=gltf.scene,bb=new T.Box3().setFromObject(root),size=bb.getSize(new T.Vector3()),center=bb.getCenter(new T.Vector3());
  if(!size.x||!size.y||!size.z)return;
  for(const o of assetPlacements.filter(p=>p.id===id)){
   const wrapper=new T.Group(),copy=root.clone(true);
   copy.position.set(-center.x,-bb.min.y,-center.z);
   copy.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;const maps=[m.material?.map,m.material?.normalMap,m.material?.roughnessMap];for(const map of maps)if(map)map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())}});
   wrapper.add(copy);wrapper.scale.set(o.w/size.x,o.h/size.y,o.d/size.z);wrapper.position.set(o.x,o.y,o.z);wrapper.rotation.y=o.rot;wrapper.name='Textured furniture / '+id;scene.add(wrapper);
  }
  for(const o of assetFallback.get(id)||[])o.visible=false;lastShadow=-Infinity;
 }));
}
function cushion(x,y,z,w,h,d,mat='linen',rot=0){box(mat,x,y,z,w,h,d,rot); // soft edge seam hints
 box(mat,x,y+.025,z,w*.95,h*.9,d*.97,rot)
}
function sofa(x,z,rot=0){
 markProp('sofa_02',x,z,.16,2.73,1.10,.96,rot);
 const lb=(m,u,v,y,w,h,d)=>lbox(m,x,z,u,v,y,w,h,d,rot);
 lb('oak',0,0,.29,2.75,.21,.98);
 lb('linen',0,-.40,.72,2.75,.84,.22);
 for(let j=-1;j<=1;j++)lb('ivory',j*.85,.05,.56,.80,.24,.73);
 for(const side of [-1,1])lb('linen',side*1.29,.025,.74,.24,.50,.87);
 for(let j=-1;j<=1;j++)lb('linen',j*.86,-.27,.98,.84,.46,.23);
 lb('blush',-.89,-.08,.95,.44,.43,.18);lb('sage',.88,-.08,.95,.43,.41,.18);assetTag='';
}
function armchair(x,z,rot=0){markProp('modern_arm_chair_01',x,z,.15,.90,1.10,.88,rot);const lb=(m,u,v,y,w,h,d)=>lbox(m,x,z,u,v,y,w,h,d,rot);lb('oak',0,0,.27,.9,.18,.83);lb('linen',0,-.34,.67,.95,.80,.22);lb('ivory',0,.02,.48,.78,.24,.68);for(const s of [-1,1])lb('linen',s*.41,0,.62,.22,.38,.8);assetTag=''}
function table(x,z,w,d,h,mat='oak'){
 box(mat,x,h-.055,z,w,.14,d);
 for(const sx of [-1,1])for(const sz of [-1,1])box('wood',x+sx*(w/2-.17),h*.45,z+sz*(d/2-.17),.14,h*.88,.14);
}
function chair(x,z,rot=0){
 markProp('dining_chair_02',x,z,.14,.58,1.10,.62,rot);
 const lb=(m,u,v,y,w,h,d)=>lbox(m,x,z,u,v,y,w,h,d,rot);
 lb('linen',0,0,.51,.58,.16,.55);lb('linen',0,-.24,.86,.59,.65,.11);
 for(const sx of [-1,1])for(const sz of [-1,1])lb('oak',sx*.21,sz*.20,.28,.062,.46,.062)
 assetTag='';
}
function chandelier(x,z,r,y=3.2,n=8){
 cyl('gold',x,3.53,z,.038,.40);
 const ring=new T.Mesh(new T.TorusGeometry(r,.032,8,40),material.gold);ring.rotation.x=PI/2;ring.position.set(x,y-.18,z);scene.add(ring);
 for(let i=0;i<n;i++){const a=i/n*PI*2,xx=x+cos(a)*r,zz=z+sin(a)*r;cyl('gold',xx,y-.12,zz,.045,.19);cyl('light',xx,y+.035,zz,.039,.17);ball('light',xx,y+.14,zz,.04,.064,.04)}
 
}
function lamp(x,y,z){cyl('gold',x,y+.15,z,.07,.31);cone('light',x,y+.44,z,.20,.30);}
function curtain(x,z,w=0.49,h=2.75,rot=0){
 const g=new T.PlaneGeometry(w,h,22,30),a=g.attributes.position;
 for(let i=0;i<a.count;i++){const u=a.getX(i),v=a.getY(i);a.setZ(i,.06*sin((u/w+.5)*PI*11)+.023*cos(v*7+u*8));a.setX(i,u*(.88+.12*cos(v*.7)))}
 g.computeVertexNormals();material.linen.side=T.DoubleSide;addMesh(g,'linen',x,1.68,z,rot);
}
function contactShadow(x,z,w,d,opacity=.21){
 const N=64,p=new Uint8Array(N*N*4);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=(j*N+i)*4,r=Math.hypot((i-N/2)/(N/2),(j-N/2)/(N/2));p[k]=p[k+1]=p[k+2]=0;p[k+3]=Math.round(255*Math.max(0,1-r)**1.5)}
 const tex=new T.DataTexture(p,N,N,T.RGBAFormat);tex.needsUpdate=true;const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity,polygonOffset:true,polygonOffsetFactor:-1});
 const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);m.rotation.x=-PI/2;m.position.set(x,.205,z);scene.add(m);
}
function styleInteriors(){
 for(const [x,z,w,d] of [[-7.55,3,1.8,3],[-5.62,5.48,3.1,1.8],[-6.12,-4.5,2.7,2.9],[5.8,3.45,3.1,4.1],[5.66,-3.25,2.1,3.2]])contactShadow(x,z,w,d);

 for(const x of [-6.9,-4.1,4.1,6.9])for(const s of [-1,1])curtain(x+s*.81,6.42,.43,2.70);
 for(const x of [-6.9,-4.0,4.0,6.9])for(const s of [-1,1])curtain(x+s*.88,-6.42,.45,2.70,PI);
 for(const side of [-1,1])for(const z of [-4,4])for(const s of [-1,1])curtain(side*8.43,z+s*.86,.44,2.70,side*PI/2);
 // Fine plates, glasses and carafes, all with actual curved geometry.
 const goblet=new T.LatheGeometry([V(0,0,0),V(.057,0,0),V(.057,.012,0),V(.014,.018,0),V(.012,.125,0),V(.035,.143,0),V(.065,.201,0),V(.06,.248,0),V(.055,.25,0),V(.05,.202,0),V(.025,.15,0)].map(v=>new T.Vector2(v.x,v.y)),20);
 for(const side of [-1,1])for(let j=-1;j<=1;j++)addMesh(goblet,'glassUpper',5.8+side*.44,.93,3.45+j*.95+.29);
 for(const [x,z] of [[5.55,3.5],[6.05,3.58],[5.0,-5.94]]){
  const bottle=new T.LatheGeometry([[0,0],[.043,0],[.043,.22],[.024,.27],[.015,.30],[.015,.35],[0,.35]].map(v=>new T.Vector2(...v)),24);
  addMesh(bottle,'canopy3',x,z<0?1.04:.93,z);cyl('ivory',x,z<0?1.17:1.07,z,.044,.065);cyl('gold',x,z<0?1.39:1.28,z,.017,.036);
 }
 // Framed wall art and skirting, avoiding the actual door apertures.
 for(const [x,z,rot] of [[-5.7,-.16,PI],[5.7,-.16,PI],[5.5,.16,0]]){
  box('darkwood',x,2.25,z,1.24,.85,.065,rot);box('ivory',x,2.25,z+(rot===PI?-.042:.042),1.12,.73,.018,rot);
 }
 // Individual drawer reveals on the kitchen island and cabinet molding.
 for(let z=-4.12;z<-2.30;z+=.60){box('oakLight',6.285,.57,z,.06,.65,.545);box('gold',6.33,.76,z,.05,.055,.25)}
}
function makeLiving(){
 box('rug',-5.86,.178,3.25,4.8,.045,4.5);
 sofa(-7.55,3.0,PI/2);sofa(-5.62,5.48,PI);armchair(-4.4,1.25,0);
 table(-5.78,3.15,1.42,.85,.51,'oakLight');box('porcelain',-5.65,.54,3.2,.45,.06,.28);cyl('pot',-6.1,.65,3.0,.12,.28);
 // Fireplace, hearth and carved limestone mantle.
 box('stoneLight',-5.45,.63,.50,2.3,1.05,.38);box('black',-5.45,.63,.72,1.37,.75,.07);
 for(const s of [-1,1])box('trim',-5.45+s*.84,.78,.79,.27,1.17,.42);box('trim',-5.45,1.43,.75,2.25,.24,.55);
 for(let i=0;i<4;i++)cyl('wood',-5.69+i*.14,.37,.78,.075,.34,0,1.0,1.0);
 box('darkwood',-5.45,2.40,.34,1.34,1.08,.08);box('sage',-5.45,2.40,.40,1.18,.92,.05);
 table(-7.9,5.65,.65,.65,.55,'oak');lamp(-7.9,.60,5.65);plant(-8.0,1.10,.93);plant(-3.23,6.03,.72);chandelier(-5.6,3.4,.60,3.15,8);
}
function makeDining(){
 box('rug',5.7,.175,3.35,4.7,.036,4.4);
 markProp('dining_table',5.8,3.45,.15,3.38,.76,1.38,PI/2);table(5.8,3.45,1.38,3.38,.84,'oak');box('linen',5.8,.933,3.45,.41,.028,3.30);assetTag='';
 for(const side of [-1,1])for(let j=-1;j<=1;j++){const z=3.45+j*.95,x=5.8+side*1.05;chair(x,z,side*PI/2);cyl('porcelain',5.8+side*.43,.935,z,.17,.035);cyl('porcelain',5.8+side*.43,.96,z,.105,.025);cyl('glassUpper',5.8+side*.4,1.05,z+.25,.06,.12)}
 chair(5.8,5.53,PI);chair(5.8,1.39,0);
 for(let z=2.66;z<=4.25;z+=.78){cyl('gold',5.8,.99,z,.085,.10);cyl('porcelain',5.8,1.16,z,.033,.34);ball('light',5.8,1.37,z,.03,.06,.03)}
 box('oak',7.9,.58,.92,1.05,1.03,1.4);box('oakLight',7.9,1.12,.92,1.15,.13,1.48);for(let j=-1;j<=1;j++)cone('porcelain',7.9,1.24,.92+j*.32,.13,.19);
 prop('antique_ceramic_vase_01',7.9,.92,1.19,.25,.42,.25);plant(8.0,5.9,1.0);plant(3.1,6.0,.8);chandelier(5.8,3.45,.76,3.17,8);
}
function cabinet(x,z,w,d,h,rot=0){
 box('oak',x,h/2,z,w,h,d,rot);const [xx,zz]=loc(x,z,0,d/2+.018,rot);box('oakLight',xx,h*.51,zz,w*.86,h*.83,.04,rot);
 const [hx,hz]=loc(x,z,w*.29,d/2+.07,rot);box('gold',hx,h*.62,hz,.035,.17,.04,rot);
}
function makeKitchen(){
 // Base cabinets with stone worktop and separate doors, oven, shelving, island.
 for(let i=0;i<5;i++)cabinet(4.0+i*.93,-5.97,.90,.79,.87);
 box('marble',5.86,.96,-5.97,4.87,.13,.93);
 box('stoneLight',5.85,1.55,-6.44,4.85,1.08,.07);
 for(let i=0;i<4;i++)cabinet(8.07,-5.48+i*.90,.88,.76,.87,-PI/2);
 box('marble',8.07,.96,-4.13,.96,.13,3.78);
 for(let y=1.80;y<=2.89;y+=.52){
  box('oakLight',5.82,y,-6.44,3.98,.10,.42);
  for(let i=0;i<6;i++){const x=4.31+i*.59;cone(i%2?'porcelain':'pot',x,y+.19,-6.31,.14,.27)}
 }
 box('metal',5.75,.58,-5.53,.77,.62,.06);box('black',5.75,.66,-5.49,.64,.35,.06);box('gold',5.75,.92,-5.49,.52,.055,.06);box('black',5.75,1.035,-5.97,.82,.045,.66);for(const sx of [-1,1])for(const sz of [-1,1])cyl('metal',5.75+sx*.22,1.067,-5.97+sz*.16,.125,.035);
 box('plaster',5.75,2.38,-6.00,1.17,1.07,.77);box('trim',5.75,1.86,-5.98,1.36,.16,.86);
 box('oak',5.66,.50,-3.25,1.23,.87,2.38);box('oakLight',5.66,.55,-2.03,1.12,.67,.065);box('marble',5.66,1.02,-3.25,1.46,.16,2.64);box('black',5.48,1.104,-3.70,.47,.026,.58);cyl('gold',5.22,1.27,-3.72,.032,.34);box('gold',5.33,1.435,-3.72,.24,.032,.04);
 for(let z=-4.08;z<=-2.40;z+=.84){cyl('oak',6.75,.72,z,.29,.12);for(const sx of [-1,1])for(const sz of [-1,1])box('wood',6.75+sx*.16,.35,z+sz*.16,.045,.67,.045)}
 for(let i=0;i<5;i++)ball(i%2?'red':'leaf2',5.70+(rand()-.5)*.35,1.13,-2.67+(rand()-.5)*.35,.10,.10,.10);
 for(const z of [-4.0,-2.5]){cyl('gold',5.65,3.38,z,.027,.55);cone('light',5.65,3.04,z,.28,.24);}
 potTree(7.93,-1.0,.8);
}
function makeBedroom(){
 box('rug',-5.8,.176,-3.35,4.75,.045,4.4);
 // Properly proportioned four-poster double bed, headboard, bedding, side tables.
 const x=-6.12,z=-4.50,w=1.96,d=2.30;
 box('oak',x,.31,z,w+.12,.32,d+.15);soft('ivory',x,.61,z,w,.30,d);soft('linen',x,.78,z+.25,w,.17,d-.50);
 // Draped woven blanket with folds and a hanging foot.
 const g=new T.PlaneGeometry(w+.07,1.08,35,32);g.rotateX(-PI/2);const a=g.attributes.position;
 for(let i=0;i<a.count;i++){const u=a.getX(i),v=a.getZ(i),edge=T.MathUtils.smoothstep(Math.abs(u),w*.39,w*.52);a.setY(i,.91+.018*sin(u*23+v*9)+.012*sin(v*45)-edge*.19)}
 g.computeVertexNormals();addMesh(g,'blush',x,0,z+.57);
 box('oak',x,1.0,z-1.15,w+.12,.98,.16);
 for(const s of [-1,1]){
  soft('ivory',x+s*.49,.84,z-.68,.84,.23,.44,0,-.16);soft('blush',x+s*.49,.99,z-.46,.50,.17,.36,0,-.18);
  for(const sz of [-1,1])box('oak',x+s*(w/2+.055),1.61,z+sz*(d/2+.03),.09,3.0,.09)
 }
 for(const sz of [-1,1])box('oak',x,3.10,z+sz*(d/2+.03),w+.22,.10,.10);
 for(const s of [-1,1])box('oak',x+s*(w/2+.055),3.10,z,.10,.10,d+.15);
 for(const s of [-1,1]){cabinet(x+s*1.55,z-.88,.62,.61,.61);box('oakLight',x+s*1.55,.65,z-.88,.70,.12,.68);lamp(x+s*1.55,.73,z-.88)}
 prop('throw_pillows_01',x,z-.62,.88,1.20,.27,.50,0);armchair(-7.76,-1.5,PI*.25);table(-6.80,-1.35,.56,.56,.54,'oakLight');cyl('porcelain',-6.80,.64,-1.35,.11,.17);plant(-3.1,-5.80,.88);
 box('oak',-8.10,1.25,-4.14,.90,2.25,1.75);for(const z2 of [-4.65,-3.97,-3.55])box('oakLight',-7.60,1.25,z2,.10,2.03,.49);chandelier(-5.76,-3.3,.70,3.16,8);
}
async function setupEnvironment(){
 try{
  const hdri=await new RGBELoader().loadAsync('assets/environment/kloppenheim-06-1k.hdr');
  if(!built||failed){hdri.dispose();return}
  hdri.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);pmrem.compileEquirectangularShader();
  environmentTarget=pmrem.fromEquirectangular(hdri);pmrem.dispose();
  scene.environment=environmentTarget.texture;scene.background=hdri;scene.backgroundIntensity=.95;
 }catch(e){console.warn('HDR lighting unavailable; using directional and hemisphere lights.',e)}
}
function setupWaterReflection(){
 if(renderer.extensions&&!(renderer.capabilities.isWebGL2?renderer.extensions.has('EXT_color_buffer_float'):renderer.extensions.has('EXT_color_buffer_half_float')))return;
 // Planar reflection: a mirrored camera renders the true environment and mansion onto an offscreen texture.
 const shader={
  name:'EstateWaterReflection',
  uniforms:{color:{value:new T.Color(0x365e53)},tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},time:{value:0}},
  vertexShader:`
   uniform mat4 textureMatrix;
   varying vec4 vProject;varying vec3 vWorld;varying vec2 vLocal;
   #include <common>
   #include <logdepthbuf_pars_vertex>
   void main(){
    vProject=textureMatrix*vec4(position,1.0);vWorld=(modelMatrix*vec4(position,1.0)).xyz;vLocal=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`
   uniform vec3 color;uniform sampler2D tDiffuse;uniform float time;
   varying vec4 vProject;varying vec3 vWorld;varying vec2 vLocal;
   #include <common>
   #include <logdepthbuf_pars_fragment>
   void main(){
    #include <logdepthbuf_fragment>
    vec2 p=vProject.xy/vProject.w;
    vec2 ripple=vec2(sin(vLocal.x*13.0+vLocal.y*6.0-time*1.8),cos(vLocal.y*15.0-vLocal.x*5.0+time*1.4))*.0028;
    vec3 reflection=texture2D(tDiffuse,clamp(p+ripple,vec2(.001),vec2(.999))).rgb;
    float f=pow(1.0-clamp(normalize(cameraPosition-vWorld).y,0.0,1.0),3.0);
    vec3 base=color*(.65+.05*sin(vLocal.x*9.0+time));
    gl_FragColor=vec4(mix(base,reflection,.38+.57*f),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 };
 const size=window.innerWidth<740?256:512;
 waterReflector=new Reflector(new T.CircleGeometry(1.84,64),{textureWidth:size,textureHeight:size,color:0x527c71,clipBias:.003,multisample:0,shader});
 waterReflector.name='Planar water reflection / courtyard fountain';waterReflector.rotation.x=-PI/2;waterReflector.position.set(0,.603,15.6);
 waterReflector.visible=false;scene.add(waterReflector);
 const before=waterReflector.onBeforeRender;let reflected=-Infinity;
 waterReflector.onBeforeRender=function(r,s,c,...args){
  if(c!==camera)return;
  const now=performance.now();if(now-reflected<80)return;reflected=now;before.call(this,r,s,c,...args);
 };
}
function updateRendering(now){
 if(waterReflector){
  waterReflector.visible=camera.position.distanceToSquared(waterReflector.position)<70*70&&camera.position.y>.65&&camera.position.y<40&&camera.position.z>7.5;
  waterReflector.material.uniforms.time.value=tourClock*.001;
 }
 // Wide shadows for aerial fields; tighten the shadow projection at ground level.
 if(now-lastShadow>(camera.position.y>50?240:100)||lastShadow===-Infinity){
  lastShadow=now;const range=T.MathUtils.clamp(camera.position.y*1.7+30,40,350);
  const sc=sun.shadow.camera;sc.left=sc.bottom=-range;sc.right=sc.top=range;sc.near=1;sc.far=range*4.5+60;sc.updateProjectionMatrix();
  sun.position.copy(sunDirection).multiplyScalar(range*2.1);sun.target.position.set(0,0,0);
  sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
 }
}
function buildScene(){
 scene=new T.Scene();roofGroup=new T.Group();roofGroup.name='Liftable central roof, upper floor and ceiling';scene.add(roofGroup);scene.background=new T.Color(0xc9d5df);scene.fog=new T.FogExp2(0xc6d1d7,.00031);
 createMats();leafMaps=createLeafMaps();camera=new T.PerspectiveCamera(49,aspect,.09,3400);camera.position.set(...stages[0].position);camera.lookAt(aim);
 const ambient=new T.HemisphereLight(0xfff1dc,0x74816b,.73);scene.add(ambient);
 sun=new T.DirectionalLight(0xffdfbb,2.75);sun.position.set(-21,32,24);sun.castShadow=true;sun.shadow.autoUpdate=false;sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities?.maxTextureSize||2048,window.innerWidth<740?1024:3072));sun.shadow.camera.left=-37;sun.shadow.camera.right=37;sun.shadow.camera.top=37;sun.shadow.camera.bottom=-37;sun.shadow.camera.near=1;sun.shadow.camera.far=100;sun.shadow.bias=-.00016;sun.shadow.normalBias=.04;sun.shadow.radius=2;scene.add(sun);scene.add(sun.target);
 const fill=new T.DirectionalLight(0xd9e6e5,.38);fill.position.set(18,13,-18);scene.add(fill);
 // Window-side bounce lights keep the indoor route readable.
 for(const [x,z] of [[-6,3.6],[6,3.6],[6,-3.6],[-6,-3.6],[0,2.8],[0,-3.9]]){
  const p=new T.PointLight(0xffeed9,11.5,8.5,1.5);p.position.set(x,3.05,z);scene.add(p)
 }
 vineyardTerrain();buildExterior();interiorPartitions();makeLiving();makeDining();makeKitchen();makeBedroom();styleInteriors();flush();
}
function soundLabel(){
 const on=!audio.paused;const b=q('#tour-sound');b.textContent=on?'Sound on':'Sound off';b.setAttribute('aria-pressed',String(on));
}
audio.volume=.65;
function enableMusic(){
 musicDesired=true;
 audio.play().then(()=>{audioReady=true;soundLabel()}).catch(()=>{soundLabel();showStatus('Tap Sound off to enable the ambience.',3500)});
}
function stopMusic(remember=false){if(!remember)musicDesired=false;audio.pause();soundLabel()}
q('#tour-sound').addEventListener('click',()=>audio.paused?enableMusic():stopMusic());
audio.addEventListener('play',soundLabel);audio.addEventListener('pause',soundLabel);
let statusTimer=0;
function showStatus(text,duration=0){
 clearTimeout(statusTimer);const el=q('#tour-status');el.textContent=text;el.hidden=!text;
 if(text&&duration)statusTimer=setTimeout(()=>{el.hidden=true},duration)
}
function updateTourControls(){
 const b=q('#tour-auto');
 b.textContent=autoEnabled?'Pause tour':'Play tour';
 b.setAttribute('aria-pressed',String(autoEnabled));
 b.setAttribute('aria-label',autoEnabled?'Pause automatic 3D tour':'Play automatic 3D tour');
 b.disabled=failed;
 q('#tour-guide').textContent=current===PLAN?'Select a space to enter · drag to orbit':autoEnabled?(current===2?'360° orbit · drag to explore manually':'Auto tour · drag to explore manually'):(matchMedia('(pointer: coarse)').matches?'Drag to look · tap Next to continue':stages[current].guide);
}
function holdView(duration=holdTimes[current]){
 holdStart=tourClock;holdUntil=tourClock+duration;
 holdPose=camera?{position:camera.position.clone(),target:aim.clone()}:null;
}
function setAutomatic(value,freeze=true){
 autoEnabled=Boolean(value)&&!failed;
 routeFrozen=!autoEnabled&&freeze&&Boolean(moving);
 if(autoEnabled&&!moving)holdView(current===2?holdTimes[2]:Math.max(1500,holdTimes[current]*.6));
 else if(!autoEnabled)holdPose=null;
 updateTourControls();
}
function manualNavigate(index){
 if(!started){begin(index,{autoplay:false,sound:true,focus:true});return}
 setAutomatic(false,false);
 navigate(index);
}
function refreshStage(i){
 const s=stages[i];q('#tour-place').textContent=s.name;q('#tour-step-label').textContent=s.name;q('#tour-heading').textContent=s.title;q('#tour-description').textContent=s.desc;updateTourControls();
 const ref=q('#tour-reference'),im=q('#tour-reference-img');
 if(s.image){ref.hidden=false;im.src='assets/'+s.image;im.alt=s.name+' design reference'}else{ref.hidden=true}
 q('#tour-prev').disabled=i===0;q('#tour-next').textContent=s.next;q('#tour-skip').hidden=i!==0&&i!==1;q('#tour-plan').textContent=i===PLAN?'Exterior':'Floor plan';
 viewport.classList.toggle('plan-active',i===PLAN);syncPlanLabels();
 qa('[data-tour-step]').forEach(btn=>{const active=Number(btn.dataset.tourStep)===i;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active))});
 if(failed){if(s.image){poster.style.backgroundImage='linear-gradient(90deg,#10261944,#14231509),url(assets/'+s.image+')';poster.style.opacity='1';poster.style.zIndex='1'}else{poster.style.opacity='.20';showStatus('A separate hall reference has not been supplied. The live model needs WebGL.')}}
}
function planPosition(){return V(0,Math.max(23,19/Math.max(.47,aspect)*1.18),2.4)}
function roofPose(amount){
 roofProgress=T.MathUtils.clamp(amount,0,1);
 const p=roofProgress,first=T.MathUtils.smoothstep(p,0,.63),second=T.MathUtils.smoothstep(p,.22,1);
 if(roofGroup){roofGroup.position.set(25*second,12.8*first,0);roofGroup.visible=p<.995;roofGroup.updateMatrixWorld(true)}
}
function syncPlanLabels(){
 const overlay=q('#plan-hotspots'),show=built&&current===PLAN&&!moving&&roofProgress>.98;
 overlay.hidden=!show;if(!show)return;
 camera.updateMatrixWorld(true);
 for(const el of qa('[data-plan-room]')){
  const point=V(...el.dataset.position.split(',').map(Number)).project(camera);
  el.style.left=((point.x+1)*50)+'%';el.style.top=((1-point.y)*50)+'%';
  el.hidden=point.z>1||Math.abs(point.x)>1||Math.abs(point.y)>1;
 }
}
function exteriorPos(){const f=aspect<.76?1.32:1;return V(...stages[0].position).multiplyScalar(f)}
function applyQuality(w,h){
  maxQuality=Math.max(1,Math.min(window.innerWidth<740?1.3:2,Math.sqrt(8294400/(w*h)),(renderer.capabilities.maxTextureSize||4096)/w,(renderer.capabilities.maxTextureSize||4096)/h));
  quality=Math.min(maxQuality,quality);renderer.setPixelRatio(quality);renderer.setSize(w,h,false);
}
function adjustQuality(now,elapsed){
 if(!elapsed||elapsed>140||!host.clientWidth||!host.clientHeight)return;frameSum+=elapsed;frameSamples++;
 if(now-lastQualityCheck<2600||frameSamples<20)return;
 const avg=frameSum/frameSamples;let next=quality;
 if(avg>38)next=Math.max(.85,quality-.15);else if(avg<23)next=Math.min(maxQuality,quality+.12);
 frameSamples=frameSum=0;lastQualityCheck=now;
 if(Math.abs(next-quality)>.03){quality=next;applyQuality(host.clientWidth,host.clientHeight)}
}
function resize(){
 if(!renderer)return;let w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;applyQuality(w,h);const old=aspect;aspect=w/h;camera.aspect=aspect;camera.updateProjectionMatrix();if(!moving&&Math.abs(old-aspect)>.04){if(current===0){camera.position.copy(exteriorPos());aim.set(...stages[0].target);camera.lookAt(aim)}else if(current===PLAN){camera.position.copy(planPosition());camera.lookAt(aim)}}
}
function startRenderer(){
 if(built||failed)return;
 try{
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false});
  quality=window.innerWidth<740?1.15:Math.min(2,Math.max(1.65,window.devicePixelRatio||1));renderer.setPixelRatio(quality);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  host.appendChild(renderer.domElement);buildScene();built=true;resize();loadScannedMaterials();setupEnvironment();loadFurniture();try{setupWaterReflection()}catch(e){console.warn('Planar reflection unavailable; retaining PBR water.',e)}
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;built=false;setAutomatic(false);viewport.classList.remove('active');poster.classList.remove('off');showStatus('Live rendering stopped. Design reference images remain available.');refreshStage(current)});
  new ResizeObserver(resize).observe(host);holdView();render(0);poster.classList.add('off');showStatus('');
 }catch(e){
  console.error('Walkthrough renderer:',e);failed=true;built=false;setAutomatic(false);poster.classList.remove('off');showStatus('Live walkthrough unavailable on this device. Design references remain available.');refreshStage(current)
 }
}
function begin(index=0,{autoplay=!reduce.matches,sound=false,focus=false}={}){
 if(!started){
  started=true;autoEnabled=autoplay;routeFrozen=false;intro.hidden=true;viewport.classList.add('active');q('#tour-controls-top').hidden=false;q('#tour-overlay-bottom').hidden=false;refreshStage(0);showStatus('Preparing the vineyard landscape…');
  if(sound)enableMusic();
  setTimeout(()=>{
   startRenderer();const requested=queued===null?index:queued;queued=null;
   if(requested!==0)navigate(requested);
   else if(built&&!reduce.matches&&autoEnabled)introFlyover();
   else if(built)holdView();
  },40)
 }else manualNavigate(index);
 if(focus)viewport.focus({preventScroll:true});
}
q('#tour-start').addEventListener('click',()=>begin(0,{autoplay:!reduce.matches,sound:true,focus:true}));
q('#tour-auto').addEventListener('click',()=>setAutomatic(!autoEnabled,true));
qa('[data-jump]').forEach(btn=>btn.addEventListener('click',()=>{viewport.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});manualNavigate(Number(btn.dataset.jump))}));
qa('[data-tour-step]').forEach(btn=>btn.addEventListener('click',()=>manualNavigate(Number(btn.dataset.tourStep))));
q('#tour-next').addEventListener('click',()=>manualNavigate(nextStage(current)));
q('#tour-prev').addEventListener('click',()=>manualNavigate(prevStage(current)));
q('#tour-skip').addEventListener('click',()=>{if(!built){manualNavigate(2);return}if(current>1)return;moving=null;queued=null;setAutomatic(false,false);navigate(2)});
q('#tour-plan').addEventListener('click',()=>manualNavigate(current===PLAN?2:PLAN));
qa('[data-plan-room]').forEach(btn=>btn.addEventListener('click',()=>manualNavigate(Number(btn.dataset.planRoom))));
q('#tour-fullscreen').addEventListener('click',async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();else if(viewport.requestFullscreen)await viewport.requestFullscreen();else{showStatus('Fullscreen is unavailable in this browser.',2500);return}
 }catch{showStatus('Fullscreen is unavailable in this browser.',2500)}
});
document.addEventListener('fullscreenchange',()=>{q('#tour-fullscreen').textContent=document.fullscreenElement?'Exit fullscreen':'Fullscreen';resize()});
const roomZ=i=>i===4||i===5||i===HALL?3.4:-3.4;
const approach=V(0,2.8,17),doorStand=V(...stages[3].position),outerDoor=V(0,1.68,8.0),insideDoor=V(0,1.68,5.70),frontHall=V(0,1.68,3.4);
const aerial=()=>exteriorPos(), fly=V(0,35,92), aboveVines=V(24.6,16,40), villa=V(...stages[2].position), vines=V(...stages[1].position);
function safeExteriorPath(from){
 let r=Math.hypot(from.x,from.z),a=Math.atan2(from.x,from.z),path=[];
 const rad=Math.max(28,r),height=Math.max(12,Math.min(from.y,40));
 if(Math.abs(a)>.02){const count=Math.max(1,Math.ceil(Math.abs(a)/.38));for(let n=1;n<=count;n++){let t=n/count,aa=a*(1-t);path.push(V(sin(aa)*rad,height,cos(aa)*rad))}}
 path.push(V(0,8.2,23),approach.clone());return path;
}
function pathTo(i){
 const p=[camera.position.clone()];const push=v=>{if(p.at(-1).distanceTo(v)>.05)p.push(v.clone())};
 // The roof lifts before the camera passes the ceiling. Both directions use the same rooms.
 if(i===PLAN){
  if(isRoom(current))push(V(0,1.68,roomZ(current)));
  if(current===0)push(V(0,58,100));if(current===1)push(aboveVines);
  if(current===3)push(V(0,9,14));
  if(isRoom(current))push(V(0,12,roomZ(current)));
  else push(V(0,19,12));
  push(planPosition());return p;
 }
 if(current===PLAN){
  if(isRoom(i)){push(V(0,13,3.4));push(frontHall);push(V(0,1.68,roomZ(i)));push(V(...stages[i].position))}
  else if(i===3){push(V(0,13,15));push(approach);push(doorStand)}
  else if(i===2){push(V(0,21,25));push(villa)}
  else if(i===1){push(aboveVines);push(vines)}
  else {push(fly);push(aerial())}
  return p;
 }
 // Indoor movements first return to the central gallery; only then cross the physical entrance opening.
 if(isRoom(current)){push(V(0,1.68,roomZ(current)))}
 if(isRoom(i)&&isRoom(current)){push(V(0,1.68,roomZ(i)));push(V(...stages[i].position));return p}
 if(isRoom(current)){push(frontHall);push(insideDoor);push(outerDoor);push(doorStand)}
 if(i===3||isRoom(i)){
  if(current===0){push(fly);push(V(0,11,30));push(approach);push(doorStand)}
  else if(current===1){push(aboveVines);push(V(0,15,31));push(approach);push(doorStand)}
  else if(current===2){safeExteriorPath(p[0]).forEach(push);push(doorStand)}
  else push(doorStand);
  if(isRoom(i)){push(outerDoor);push(insideDoor);push(frontHall);push(V(0,1.68,roomZ(i)));push(V(...stages[i].position))}
  return p
 }
 // Ascend before crossing grape plants, walls or courtyard structures.
 if(current===3||isRoom(current)){push(approach);push(V(0,12,30))}
 if(current===1)push(aboveVines);
 if(current===2&&i!==2)push(V(23,24,32));
 if(i===0){push(fly);push(aerial())}
 else if(i===1){if(current===0){push(V(125,65,160));push(V(55,23,72))}push(aboveVines);push(vines)}
 else if(i===2){if(current===0)push(V(50,42,68));if(current===1)push(V(25,17,35));push(villa)}
 return p;
}
function roundedRoute(points){
 const route=new T.CurvePath();let prev=points[0].clone();
 for(let i=1;i<points.length-1;i++){
  const p=points[i],before=points[i-1],after=points[i+1],r=Math.min(.25,p.distanceTo(before)*.22,p.distanceTo(after)*.22);
  const entry=p.clone().lerp(before,r/p.distanceTo(before)),exit=p.clone().lerp(after,r/p.distanceTo(after));
  if(prev.distanceTo(entry)>.001)route.add(new T.LineCurve3(prev,entry));
  route.add(new T.QuadraticBezierCurve3(entry,p,exit));prev=exit;
 }
 const end=points.at(-1);if(prev.distanceTo(end)>.001)route.add(new T.LineCurve3(prev,end));return route;
}
function introFlyover(){
 const end=aerial(),start=V(392,246,470);camera.position.copy(start);aim.set(0,0,0);camera.lookAt(aim);
 const route=roundedRoute([start,V(315,204,382),end]);
 moving={from:0,to:0,route,total:route.getLength(),start:tourClock,duration:5400,target:V(0,0,0)};
 q('#tour-next').disabled=true;q('#tour-prev').disabled=true;showStatus('Gliding over the vineyard…');
}
function navigate(i){
 i=Math.max(0,Math.min(stages.length-1,i));
 if(!started){begin(i);return}
 if(failed){current=i;refreshStage(i);if(stages[i].image)showStatus('Live rendering is unavailable. Showing the supplied design reference.');return}
 if(!built){queued=i;return}
 if(moving){queued=i;routeFrozen=false;showStatus('Continuing to your selected space…',1600);return}
 if(i===current)return;
 const path=pathTo(i);if(path.length<2)return;
 const route=roundedRoute(path),dist=route.getLength();
 // Keep the door closed on approach; swing both leaves before the visitor crosses.
 doorTarget=(isRoom(i)||isRoom(current))?1:0;
 const delay=current===3&&isRoom(i)&&!reduce.matches?850:0;
 moving={from:current,to:i,route,total:dist,start:tourClock+delay,duration:reduce.matches?1:(i===PLAN||current===PLAN?5200:Math.max(2300,Math.min(12500,dist*220))),target:V(...stages[i].target),fromAim:aim.clone(),roofStart:roofProgress};
 syncPlanLabels();q('#tour-next').disabled=true;q('#tour-prev').disabled=true;showStatus(i===PLAN?'Lifting the roof to reveal the residence…':i===1?'Descending to the vines…':i===0?'Ascending over the estate…':i===2?'Flying toward the residence…':i===3?'Approaching the entrance…':'Walking to '+stages[i].name.toLowerCase()+'…');
}
function stepRoute(now){
 if(!moving)return;
 const m=moving;if(routeFrozen||now<m.start)return;
 const t=Math.min(1,Math.max(0,(now-m.start)/m.duration)),smooth=t*t*t*(t*(t*6-15)+10);
 // Animate the actual architectural group while flying to or from the plan.
 if(m.to===PLAN)roofPose(T.MathUtils.smoothstep(t,0,.70));
 camera.position.copy(m.route.getPoint(smooth));
 if(m.from===PLAN&&m.to!==PLAN){const closing=isRoom(m.to)?(camera.position.y<3.2?T.MathUtils.smoothstep(t,.56,1):0):T.MathUtils.smoothstep(t,.22,.88);roofPose(1-closing)}

 const next=m.route.getPoint(Math.min(1,smooth+.018)),direction=next.clone().sub(camera.position).normalize();
 let look=camera.position.clone().addScaledVector(direction,3.2);look.y=camera.position.y-.06;
 if(m.to===PLAN){look.copy(m.fromAim||m.target).lerp(m.target,T.MathUtils.smoothstep(t,0,.60));}
 else if(m.from===PLAN){look.copy(V(0,.4,0)).lerp(m.target,T.MathUtils.smoothstep(t,.12,1));if(camera.position.y<3.1&&isRoom(m.to))look.copy(m.target)}
 else if(m.to===3||(m.to===0&&m.from===0))look.copy(m.target);
 else if(m.to===1&&smooth>.45)look.lerp(m.target,T.MathUtils.smoothstep(smooth,.45,.80));
 else if(m.from<=2&&smooth<.8)look.lerp(V(0,3.1,0),.75*(1-smooth/.8));
 look.lerp(m.target,T.MathUtils.smoothstep(smooth,.78,1));
 ghost.position.copy(camera.position);ghost.lookAt(look);camera.quaternion.slerp(ghost.quaternion,reduce.matches?1:.17);
 aim.copy(look);
 if(t>=1){
  current=m.to;if(current===0)camera.position.copy(exteriorPos());else if(current===PLAN)camera.position.copy(planPosition());else camera.position.set(...stages[current].position);aim.copy(m.target);camera.lookAt(aim);moving=null;
  doorTarget=isRoom(current)?1:0;roofPose(current===PLAN?1:0);routeFrozen=false;if(current===PLAN)autoEnabled=false;refreshStage(current);q('#tour-next').disabled=false;showStatus('');holdView();
  if(queued!==null){let n=queued;queued=null;if(n!==current)navigate(n)}
 }
}
function sweepView(){
 if(!autoEnabled||moving||!holdPose||reduce.matches||current===PLAN)return;
 const p=T.MathUtils.clamp((tourClock-holdStart)/Math.max(1,holdUntil-holdStart),0,1);
 const sweep=sin(p*PI);
 // A real, continuous circuit around the building, not a pan of a photograph.
 // The orbit closes at its starting pose before continuing toward the front door.
 if(current===2){
  const phase=p*p*(3-2*p),offset=holdPose.position.clone().sub(holdPose.target);
  offset.applyAxisAngle(V(0,1,0),phase*PI*2);
  offset.x*=1-.07*sweep;offset.z*=1-.07*sweep;offset.y+=3.8*sweep;
  camera.position.copy(holdPose.target).add(offset);aim.copy(holdPose.target);
 }else if(current===0){
  const offset=holdPose.position.clone().sub(holdPose.target).applyAxisAngle(V(0,1,0),sweep*.20);
  offset.y+=13*sweep;
  camera.position.copy(holdPose.target).add(offset);aim.copy(holdPose.target);
 }else{
  const forward=holdPose.target.clone().sub(holdPose.position).normalize();
  const side=new T.Vector3().crossVectors(forward,V(0,1,0)).normalize();
  camera.position.copy(holdPose.position).addScaledVector(side,.10*sweep);
  aim.copy(holdPose.target).addScaledVector(side,.53*sweep);
 }
 camera.lookAt(aim);
}
function render(now){
 if(!built||failed)return;
 frameId=requestAnimationFrame(render);
 const elapsed=last?Math.max(0,Math.min(140,now-last)):0;last=now;
 if(document.hidden||(!visible&&!document.fullscreenElement))return;
 const dt=Math.min(.045,elapsed/1000);
 // The camera timeline stops when paused, hidden, or scrolled away.
 if(!routeFrozen)tourClock+=elapsed;
 // Animate the physical double door and courtyard fountain in the 3D scene.
 if(!routeFrozen)doorAmount=T.MathUtils.lerp(doorAmount,doorTarget,reduce.matches?1:Math.min(1,dt*2.8));
 for(const {group,sign} of doorLeaves)group.rotation.y=-sign*doorAmount*1.51;
 for(let i=0;i<drops.length;i++){const a=i*2*PI/drops.length,p=((now*.00065+i/drops.length)%1);drops[i].position.set(cos(a)*(.03+p*1.45),1.69+sin(p*PI)*.83-p*.95,15.6+sin(a)*(.03+p*1.45))}
 stepRoute(tourClock);
 if(!moving&&autoEnabled){
  sweepView();
  if(tourClock>=holdUntil)navigate(nextStage(current));
 }
 updateRendering(now);renderer.render(scene,camera);syncPlanLabels();adjustQuality(now,elapsed);
}
let drag=null;const touches=new Map();let pinchDistance=0;
viewport.addEventListener('pointerdown',e=>{
 if(!started||!built||e.target!==renderer.domElement)return;
 setAutomatic(false,false);if(moving)return;
 viewport.focus({preventScroll:true});viewport.setPointerCapture?.(e.pointerId);if(e.pointerType==='touch'){touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){const [a,b]=[...touches.values()];pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);drag=null;return}}drag={x:e.clientX,y:e.clientY};viewport.style.cursor='grabbing'
});
viewport.addEventListener('pointermove',e=>{
 if(touches.has(e.pointerId)){touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){const [a,b]=[...touches.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(!moving&&pinchDistance&&Math.abs(d-pinchDistance)>35){manualNavigate((d>pinchDistance?nextStage(current):prevStage(current)));pinchDistance=d}return}}if(!drag||moving||!built)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY};
 if(current===0||current===2||current===PLAN){const s=new T.Spherical().setFromVector3(camera.position.clone().sub(aim));s.theta-=dx*.006;s.phi=T.MathUtils.clamp(s.phi-dy*.005,current===PLAN?.055:.34,current===PLAN?.65:1.53);camera.position.copy(new T.Vector3().setFromSpherical(s).add(aim));camera.lookAt(aim)}
 else{const direction=camera.getWorldDirection(new T.Vector3()),s=new T.Spherical().setFromVector3(direction);s.theta-=dx*.006;s.phi=T.MathUtils.clamp(s.phi-dy*.005,.50,2.45);direction.setFromSpherical(s);aim.copy(camera.position).addScaledVector(direction,3.5);camera.lookAt(aim)}
});
function release(e){touches.delete(e.pointerId);pinchDistance=0;drag=null;viewport.style.cursor=''}
viewport.addEventListener('pointerup',release);viewport.addEventListener('pointercancel',release);
let wheelBuffer=0,wheelTime=0;
viewport.addEventListener('wheel',e=>{
 if(!started||!built||(!viewport.matches(':focus-within')&&document.fullscreenElement!==viewport))return;
 const direction=e.deltaY>0?1:-1;
 if(current===0&&direction<0)return;
 e.preventDefault();setAutomatic(false,false);if(moving)return;if(performance.now()-wheelTime>350)wheelBuffer=0;wheelTime=performance.now();wheelBuffer+=e.deltaY;
 if(Math.abs(wheelBuffer)>=45){manualNavigate(wheelBuffer>0?nextStage(current):prevStage(current));wheelBuffer=0}
},{passive:false});
viewport.addEventListener('keydown',e=>{
 if(e.target.closest('button')||!started)return;
 if(['ArrowRight','ArrowDown','PageDown','+','='].includes(e.key)){e.preventDefault();manualNavigate(nextStage(current))}
 if(['ArrowLeft','ArrowUp','PageUp','-'].includes(e.key)){e.preventDefault();manualNavigate(prevStage(current))}
 if(e.key==='Home'){e.preventDefault();manualNavigate(0)}
});
let launchTimer=0;
function maybeAutostart(){
 if(started||reduce.matches||document.hidden||!visible)return;
 clearTimeout(launchTimer);
 launchTimer=setTimeout(()=>{if(!started&&!reduce.matches&&!document.hidden&&visible)begin(0,{autoplay:true,sound:false,focus:false})},850);
}
if(hasVisibilityObserver)new IntersectionObserver(entries=>{
 visible=entries[0].isIntersecting&&entries[0].intersectionRatio>=.23;
 if(!visible){clearTimeout(launchTimer);if(!audio.paused)stopMusic(true)}
 else{maybeAutostart();if(started&&musicDesired&&audioReady&&audio.paused)audio.play().catch(()=>{})}
},{threshold:[0,.23,.45]}).observe(viewport);
else maybeAutostart();
document.addEventListener('visibilitychange',()=>{
 last=0;
 if(document.hidden){clearTimeout(launchTimer);if(!audio.paused)stopMusic(true)}
 else{maybeAutostart();if(visible&&musicDesired&&audioReady)audio.play().catch(()=>{})}
});
reduce.addEventListener?.('change',()=>{if(reduce.matches){clearTimeout(launchTimer);if(started)setAutomatic(false,true)}else maybeAutostart()});
refreshStage(0);
