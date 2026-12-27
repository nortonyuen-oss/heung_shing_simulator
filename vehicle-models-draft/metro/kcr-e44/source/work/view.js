import { unzlibSync } from "three/addons/libs/fflate.module.js"
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
const one=x=>document.querySelector(x), main=one('main'), state=one('#status')
function failed(e){state.hidden=false;state.textContent='請用支援 WebGL 2 嘅瀏覽器開啟，或直接匯入 GLB 檔。';console.error(e)}
try{

const scene=new T.Scene(),render=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
const cn=render.domElement;main.appendChild(cn);render.setPixelRatio(Math.min(2,devicePixelRatio));render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.07
const camera=new T.PerspectiveCamera(27,1,.018,250),control=new OrbitControls(camera,cn)
control.minDistance=.18;control.maxDistance=175;control.maxPolarAngle=Math.PI*.535;control.screenSpacePanning=true
control.autoRotateSpeed=1.14;control.enableDamping=false;control.zoomToCursor=true
const pm=new T.PMREMGenerator(render),room=new RoomEnvironment()
scene.environment=pm.fromScene(room,.029).texture;room.dispose();pm.dispose();scene.environmentIntensity=.74
scene.add(new T.HemisphereLight(0xecf3ff,0xe9d6c7,1.05))
function light(x,y,z,e){let l=new T.DirectionalLight(0xffffff,e);l.position.set(x,y,z);scene.add(l)}
light(5,9,-4,2.01);light(-5,5,6,1.4);light(-7,3,-10,.42)
function shadow(x,z,l,w,opacity){
 let c=document.createElement('canvas');c.width=256;c.height=256;let ctx=c.getContext('2d')
 const g=ctx.createRadialGradient(128,128,2,128,128,128)
 g.addColorStop(0,'rgba(13,25,43,1)');g.addColorStop(.54,'rgba(13,25,43,.63)');g.addColorStop(1,'rgba(13,25,43,0)');ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
 let a=new T.Mesh(new T.PlaneGeometry(l,w),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),opacity,transparent:true,depthWrite:false,toneMapped:false}))
 a.position.set(x,-.003,z);a.rotation.x=-Math.PI/2;a.renderOrder=-1;scene.add(a)
}

shadow(0,0,32,5.4,.19)
for(let x of [-9.5,-6,-3,0,3,6,9.5])shadow(x,0,8,4.14,.255)
for(let x of [9.265,6.765,-9.265,-6.765])for(let z of [.759,-.759])shadow(x,z,1.51,.857,.72)
const presets=[
 [[1,.199,-.70],[0,1.988,0],19.1,9.36],
 [[1,.001,0],[11.85,2.007,0],4.07,4.78],
 [[0,.001,-1],[0,1.98,0],26.9,5.98],
 [[0,.001,1],[0,1.98,0],26.9,5.98],
 [[-1,.001,0],[-11.885,1.94,0],4.11,4.78],
 [[.0,1,-.00001],[0,1.89,0],27,4.67],
 [[.22,.075,-1],[8.015,.776,-.94],4.47,1.82],
 [[-1,0,.003],[5.664,2.125,.19],4,2],
 [[.244,.097,-1],[-.195,2.101,-1.411],3.74,2.99]]
const doors=[],start=[0,0],wanted=[0,0],when=[0,0],actual=[0,0]
function setDoor(i,open){
 start[i]=actual[i];wanted[i]=+open;when[i]=performance.now()
 let btn=one(i?'#dr':'#dl')
 btn.setAttribute('aria-pressed',open);btn.textContent=(open?'關':'開')+(i?'右':'左')+'門'
}
one('#dl').onclick=()=>setDoor(0,!wanted[0]);one('#dr').onclick=()=>setDoor(1,!wanted[1])
one('#entry').onclick=()=>{go(8);setDoor(0,true)}
function slide(t){
 for(let i=0;i<=1;i++)if(actual[i]!==wanted[i]){
  let u=Math.min(1,Math.max(0,(t-when[i])/1050))
  actual[i]=u===1?wanted[i]:start[i]+(wanted[i]-start[i])*u*u*(3-2*u)
  for(let d of doors)if(i===d.side)d.node.position.x=d.pos+d.travel*actual[i]
  dirty=true
 }
}
let pick=0,dirty=true;const buttons=[...document.querySelectorAll('nav button')],spin=one('#spin')
function auto(active){control.autoRotate=active;spin.setAttribute('aria-pressed',active);spin.textContent=active?'暫停':'自轉';dirty=true}
function go(i){
 pick=i;auto(false)
 camera.fov=i===7?Math.min(98,Math.max(66,94-15*camera.aspect)):27;camera.updateProjectionMatrix()
 one('#entry').setAttribute('aria-pressed',i===8)
 let [v,t,w,h]=presets[i],d=Math.max(w/camera.aspect,h)/2/Math.tan(camera.fov*Math.PI/360)

 if(i===0){
  let n=new T.Vector3(...v).normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),n).normalize(),up=new T.Vector3().crossVectors(n,right)
  let center=new T.Vector3(...t),tan=Math.tan(camera.fov*Math.PI/360)
  const corners=[]
  for(let x of [-11.885,11.885])for(let y of [.08,4.05])for(let z of [-1.6,1.6])corners.push(new T.Vector3(x,y,z))
  for(let k=0;k<15;k++){
   let rx=[],ry=[]
   for(let pt of corners){let p=pt.clone().sub(center),scale=1/(d-p.dot(n));rx.push(p.dot(right)*scale);ry.push(p.dot(up)*scale)}
   let xm=Math.min(...rx),xM=Math.max(...rx),ym=Math.min(...ry),yM=Math.max(...ry)
   let ratio=Math.max((xM-xm)/camera.aspect,yM-ym)/2/tan
   center.addScaledVector(right,(xm+xM)*.41*d).addScaledVector(up,(ym+yM)*.41*d)
   d=Math.max(22.5,d*(1+.60*(ratio/.92-1)))
  }
  t=center.toArray()
 }
 if(i===5)d+=2.2;if(i===2||i===3)d+=1.61;if(i===1||i===4)d+=.4
 if(i===7)d=5
 control.target.set(...t);camera.position.copy(control.target).addScaledVector(new T.Vector3(...v).normalize(),d)
 control.update();dirty=true;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
}
function layout(){let w=main.clientWidth,h=main.clientHeight;render.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();go(pick)}
buttons.forEach((b,i)=>b.onclick=()=>go(i))
function zoom(r){let p=camera.position.clone().sub(control.target);camera.position.copy(control.target).addScaledVector(p,r);control.update();dirty=true}
one('#plus').onclick=()=>zoom(.8);one('#minus').onclick=()=>zoom(1.25);spin.onclick=()=>{if(!control.autoRotate){go(0);control.target.set(0,1.91,0);camera.position.copy(control.target).addScaledVector(new T.Vector3(.98,.135,-.97).normalize(),Math.max(23,56.7/camera.aspect));control.update()}auto(!control.autoRotate)}
control.addEventListener('change',()=>dirty=true);control.addEventListener('start',()=>{auto(false);buttons.forEach(b=>b.setAttribute('aria-pressed','false'))})
window.addEventListener('resize',layout)
let data=atob(globalThis.RAILDATA.join('')),bytes=new Uint8Array(data.length)
for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
new GLTFLoader().parse(unzlibSync(bytes).buffer,'',g=>{
 g.scene.traverse(o=>{if(o.isMesh&&o.material.transparent){o.material.depthWrite=false;o.material.forceSinglePass=true}})
 g.scene.traverse(o=>{
  if(/^Door_[LR]_[1-3]_[FB]$/.test(o.name)){
   let travel=o.userData.travel_m
   if(!travel)travel=o.name.endsWith('F')?.705:-.705
   doors.push({node:o,travel,pos:o.position.x,side:o.name.includes('_L_')?0:1})
  }
 })
 if(doors.length!==12)throw Error('Unexpected door count '+doors.length)
 const signs=[0,1,2,3].map(i=>g.scene.getObjectByName('Blind_'+i))
 const labels=['九龍','羅湖','沙田','大埔墟']
 let stop=0
 function roll(i){
  stop=i
  signs.forEach((obj,k)=>{obj.visible=(k===i);obj.position.x=.033*k})
  one('#roll').textContent='轉牌　'+labels[i]
  one('#label').textContent=labels[i]+'　28'
  dirty=true
 }
 roll(0)
 one('#roll').onclick=()=>{roll((stop+1)%4);go(1)}
 scene.add(g.scene);state.hidden=true;layout()
 let last=0;function frame(t){slide(t);if(control.autoRotate)control.update(Math.min(.05,(t-last)/1000));last=t;if(dirty){render.render(scene,camera);dirty=false}requestAnimationFrame(frame)}frame(0)
},failed)
}catch(e){failed(e)}

