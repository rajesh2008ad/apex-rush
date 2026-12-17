'use strict';
let renderer,scene,camera,sky,drops,wetRoad,garageCar,environment,baseFog,roadGlow;
function resetScene(id=-1) {
  disposeProbe();
  if(!renderer){
    renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  }
  if(scene){
    const resources=new Set([environment]);
    scene.traverse(m=>{
      if(m.geometry && m.geometry!==cube && m.geometry!==plane)resources.add(m.geometry);
      if(m.material){
        resources.add(m.material);
        for(const value of Object.values(m.material))if(value?.isTexture)resources.add(value);
        if(m.material.uniforms)for(const {value} of Object.values(m.material.uniforms))if(value?.isTexture)resources.add(value);
      }
      if(m.isInstancedMesh)m.dispose();
      if(m.shadow)m.shadow.dispose();
    });
    if(roadUniforms)resources.add(roadUniforms.markings.value);
    resources.forEach(r=>r.dispose());
    mirror?.dispose();
  }
  renderer.shadowMap.autoUpdate=true;renderer.shadowMap.enabled=!!settings.graphics;
  renderer.toneMappingExposure=id<0?1.04:[1.04,1.01,.95,.95][id];
  treeBatches=[];mirror=null;roadUniforms=null;rainSpray=null;
  environment=environmentMap(id<0?'studioEnv':id===0?'nightEnv':'dayEnv');
  scene=new THREE.Scene();scene.environment=environment;
  scene.environmentIntensity=id<0?2.25:id===0?2.65:1.27;
  camera=new THREE.PerspectiveCamera(60,1,.1,1300);
  garageCar=null;
  resize();
}
function resize(){
  if(!renderer)return;
  const pixels=settings.graphics?2350000:960000;
  renderer.setPixelRatio(Math.min(devicePixelRatio,settings.graphics?1.85:1,Math.sqrt(pixels/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  if(mirror)mirror.setSize(clamp(Math.round(innerWidth*.58),380,1152),clamp(Math.round(innerHeight*.58),225,1024));
  if(mode==='paused')raceFrame(0);
}
window.addEventListener('resize',resize);
function lighting(id){
  const studio=id<0;
  const hemi=new THREE.HemisphereLight(studio?0xe3f2ff:[0x9cc6ff,0xa7ccff,0xd3e6ff,0xb9dfff][id],studio?0x787b81:id===0?0x433951:0xae9280,studio?1.17:1);
  const sun=new THREE.DirectionalLight(studio?0xffefde:[0xbad5ff,0xffb16b,0xffe8c8,0xfff0de][id],studio?1.98:2);
  scene.add(hemi,sun,sun.target);
  const pos=studio?new V(-5,8,3):[new V(38,84,40),new V(-134,47,-65),new V(-80,95,27),new V(-64,112,-12)][id];
  sun.position.copy(pos);
  sun.castShadow=true;
  const span=studio?4:59;
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.25,far:360});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(studio?1024:2048);
  sun.shadow.normalBias=studio?.009:.032;
  sun.shadow.bias=studio?-.000012:-.00018;
  if(studio){
    const rim=new THREE.DirectionalLight(0xc9e5ff,2.5);
    rim.position.set(6,2,-5);scene.add(rim);
    const floor=add(scene,plane,new THREE.ShadowMaterial({opacity:.48}),0,.003,0);
    floor.rotation.x=-Math.PI/2;floor.scale.setScalar(15);floor.receiveShadow=true;
    return;
  }
  const head=new THREE.SpotLight(0xd6ebff,0,62,.45,.85,1.6);
  scene.add(head,head.target);
  const lamps=[];
  if(!id||id===1)for(let i=0;i<4;i++){
    const point=new THREE.PointLight(i%2?0xffb08a:0x7bcbff,0,23,1.85);
    scene.add(point);lamps.push(point);
  }
  lightingRig={sun,hemi,pos,head,lamps};
}
function studio(id){
  resetScene();lighting(-1);makeProbe(true);
  garageCar=makeCar(id);
  scene.add(garageCar.root);
  camera.fov=31;
}
function studioFrame(angle){
  const ratio=camera.aspect, narrow=ratio<1.05;
  const d=Math.max(8.1,(narrow?10:15.6)/ratio);
  camera.position.set(0,d*.34,d);camera.lookAt(0,.61,0);
  camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.145,narrow?innerHeight*.157:0,innerWidth,innerHeight);
  garageCar.root.rotation.y=angle;
  renderer.render(scene,camera);
}
function roadSurface(track){
  street=new THREE.Group();scene.add(street);
  if(settings.graphics&&renderer.extensions.has('EXT_color_buffer_float'))setupMirror();
  function ribbon(l,r,y,h,period,mat){
    const pos=[],uv=[],ix=[];
    const frames=(track.samples.length-1)*(settings.graphics?2:1);
    for(let i=0;i<=frames;i++){
      const s=i*track.length/frames,{p,right}=track.frame(s);
      pos.push(p.x+l*right.x,y,p.z+l*right.z,p.x+r*right.x,h,p.z+r*right.z);
      const v=i/frames*Math.round(track.length/period);
      uv.push(0,v,1,v);
      const k=i*2;
      if(i)ix.push(k-2,k-1,k,k,k-1,k+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(ix);geo.computeVertexNormals();mat.side=THREE.DoubleSide;
    if(mat.map)mat.map.wrapT=THREE.RepeatWrapping;
    const strip=add(street,geo,mat);strip.receiveShadow=true;return strip;
  }
  wetRoad=asphaltMaterial();
  ribbon(-9,9,0,0,27,wetRoad);
  const wall=texture(384,1536,(c,w,h)=>{
    c.fillStyle='#555b63';c.fillRect(0,0,w,h);
    const g=c.createLinearGradient(0,0,w,0);
    for(const [t,k] of [[0,'#191c21'],[.24,'#777a7b'],[.38,'#a4a59f'],[.48,'#72777c'],[1,'#b2b2ae']])g.addColorStop(t,k);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    const r=randomSeed(92);
    for(let i=0;i<26000;i++){
      c.fillStyle=r()<.55?'#00000021':'#ffffff29';c.fillRect(r()*w,r()*h,r()*5,2);
    }
    for(let y=0;y<h;y+=768){
      c.fillStyle='#151a24';c.fillRect(0,y,w,8);
      c.fillStyle='#ffbf15';c.fillRect(265,y+38,64,123);
      for(let x of [144,310])for(let sign of [1,7]){
        c.beginPath();c.arc(x,y+sign*89,7,0,7);c.fillStyle='#434451';c.fill();
      }
    }
    c.fillStyle='#17191e';c.fillRect(w-27,0,27,h);
  });
  for(let s of [-1,1]){
    ribbon(s*9,s*9.19,0,.95,8,paint(0xffffff,{map:wall,roughness:.76}));
    ribbon(s*9.19,s*9.56,.95,.95,8,paint(0x969a9e));
    ribbon(s*9.27,s*9.27,.96,1.055,8,paint(0x989fae,{metalness:.65,roughness:.28}));
    ribbon(s*9,s*19,-.04,-.04,10,pavingTiles());
  }
}
function signMat(label,bg,ink,ratio=4){
  return basic(0xffffff,{map:texture(256*ratio,256,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=ink;
    c.font='italic 1000 198px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(label,w/2,h/2+5,w*.91);
  })});
}
function buildWorld(id) {
  resetScene(id);
  const city=cities[id],track=tracks[id],rand=randomSeed(73+id);
  lighting(id);
  baseFog=new THREE.Color([0x243963,0xffb27b,0xb4cddb,0xe2c399][id]);
  scene.fog=new THREE.FogExp2(city.fog,.0032);scene.background=baseFog.clone();
  sky=skyDome(id);roadSurface(track);
  const ground=add(street,plane,paint(id?0x363845:0x050922),0,-.14,0);
  ground.scale.setScalar(3200);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  if(id===1){
    // The seawall follows the west straight. Keep the inland blocks on land.
    const coast=-17.5;
    ground.position.x=coast+1600;
    const bay=add(street,plane,seaMaterial(),coast-1600,-.14,0);
    bay.scale.setScalar(3200);bay.rotation.x=-Math.PI/2;
    street.userData.sea=bay.material.map;
  }
  const banks=new Map(), dummy=new THREE.Object3D();
  function block(mat,x,y,z,w,h,d,angle=0,tilt=0,geo=cube,flat=false){
    if(!banks.has(mat))banks.set(mat,new Map());
    const types=banks.get(mat);
    if(!types.has(geo))types.set(geo,[]);
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(flat?-Math.PI/2:0,angle,tilt,'YXZ');dummy.updateMatrix();
    types.get(geo).push(dummy.matrix.clone());
  }
  const facades=[0,1,2].map(i=>facade(id,i,rand)),steel=paint(0x394052),white=basic(0xf3fcff),
    yellow=basic(0xffcf10),red=basic(0xff3056),blue=basic(0x51ecff),dark=basic(0x101324),
    trees=[];
  const glow=glowTexture(),lampGlow=halo(0x8ee2ff,glow,.63);
  const towerGlow=halo(0xff4825,glow,.48);
  towerGlow.side=THREE.DoubleSide;
  const lampPost=new THREE.CylinderGeometry(.74,1,1,12);
  const pavement=paint(0x727881),plantBase=paint(0x242725);
  lampGlow.side=THREE.DoubleSide;
  roadGlow=halo(0xbbddff,glow,.2);
  const neon=[halo(0x219dff,glow,.48),halo(0xff225f,glow,.42)];
  const signs=[signMat('APEX RUSH','#101623','#ffdb19'),signMat(id===0?'東京湾':'TURBO','#ed2255','#fff'),signMat('NISORA','#1331a5','#5dfaff'),signMat('VELARI','#fbc615','#191328')];
  // Keep buildings clear of every section of the winding track.
  const near=track.samples.filter((_,i)=>i%5===0);
  for(let x=-410;x<1300;x+=41)for(let z=-960;z<1020;z+=41){
    const a=x+rand()*7,b=z+rand()*7;
    if((id===1&&a<0) || near.some(p=>(a-p.x)**2+(b-p.z)**2<36**2))continue;
    if(id!==1&&a>0&&a<155&&b<0&&b>-454)continue;
    const w=16+rand()*16,d=18+rand()*15,h=id===2?15+rand()*20:20+rand()**2*(id===3?230:145);
    block(facades[Math.floor(rand()*3)],a,h/2-.2,b,w,h,d);
    block(steel,a,h+.2,b,w+1,1,d+1);
    if(id!==2&&rand()<.6){
      block(steel,a,h+3,b,w*.56,6,d*.55);
      block(steel,a,h+9,b,.35,12,.35);
      block(red,a,h+15,b,1,.9,1);
      if(!id||id===1)block(rand()<.5?blue:red,a,h*.5,b+d*.5,.48,h,.48);
    }
    if(id===2)block(steel,a,h+2,b,w*.88,4,d*.88);
  }
  function tree(p){
    trees.push({p,angle:rand()*6.28,scale:.79+rand()*.48});
    block(pavement,p.x,.114,p.z,1.2,.36,1.2,0,0,lampPost);
    block(plantBase,p.x,.296,p.z,.82,.025,.82,0,0,lampPost);
  }
  const turns=[-1,1].map(s=>basic(0xffffff,{map:texture(512,128,c=>{
    c.fillStyle='#121423';c.fillRect(0,0,512,128);c.strokeStyle='#ffda00';c.lineWidth=26;
    for(let i=0;i<5;i++){
      const x=53+i*102;c.beginPath();c.moveTo(x-26*s,4);c.lineTo(x+26*s,64);c.lineTo(x-26*s,124);c.stroke();
    }
  })}));
  for(let t=0;t<track.length-8;t+=16){
    const {p,right,yaw}=track.frame(t), bend=track.bend(t);
    for(const s of [-1,1]){
      const point=d=>p.clone().addScaledVector(right,d*s), a=point(10.8);
      if(t%32===0){
        block(steel,a.x,4.6,a.z,.104,9.2,.104,yaw,0,lampPost);
        block(steel,a.x,.56,a.z,.206,1.2,.206,yaw,0,lampPost);
        const b=point(9.1);
        block(steel,b.x,9.14,b.z,3.5,.18,.22,yaw);
        const l=point(7.6);
        block(white,l.x,8.99,l.z,1.8,.155,.52,yaw);
        if(id===0||id===1){
          block(lampGlow,l.x,8.94,l.z,9,6,1,yaw,0,plane);
          block(lampGlow,l.x,8.94,l.z,4,2.1,1,yaw,0,plane);
        }
        const pool=point(6.1);
        block(roadGlow,pool.x,.026,pool.z,10,24,1,yaw,0,plane,true);
        if(!id)block(neon[s===1?1:0],a.x,.032,a.z,14,19,1,yaw,0,plane,true);
        if(!id)block(s>0?red:blue,a.x,3.1,a.z,.18,4,.18,yaw);
      }else if(id||t%64===16) tree(point(13.8));
      if(s*bend<-.0054){
        const c=point(9.85);
        block(turns[bend>0?1:0],c.x,2.05,c.z,8,2,.19,yaw-s*1.44);
      }else if(rand()<.20 && t>8){
        const c=point(15.5);
        block(signs[Math.floor(rand()*4)],c.x,4.9,c.z,12,3,.31,yaw-s*1.27);
        block(steel,c.x,2,c.z,.32,4,.3,yaw);
      }
      const waterfront=id===1&&s<0&&point(21).x<10;
      if(!waterfront&&t%32===0){
        const c=point(21);
        const h=4+rand()*(id===2?15:9);
        block(facades[Math.floor(rand()*3)],c.x,h/2,c.z,5,h,31,yaw);
        block(steel,c.x,h,c.z,5.5,.6,31,yaw);
        if(!id)block(s<0?red:blue,c.x,h-.54,c.z,5.5,.23,31,yaw);
        block(steel,c.x,.42,c.z,5.6,.93,31,yaw);
        for(const m of [-1,1]){
          const rib=c.clone().addScaledVector(track.frame(t).dir,14.8*m);
          block(steel,rib.x,h/2,rib.z,5.27,h,.39,yaw);
        }
      }else if(waterfront){
        const fence=point(17.5);
        block(steel,fence.x,.57,fence.z,.12,1.21,.13,yaw);
        for(let level=0;level<3;level++)block(steel,fence.x,.33+level*.4,fence.z,.09,.088,16.8,yaw);
      }
    }
  }
  growTrees(trees,id===1||id===3);
  // Trackside landmarks.
  if(id===0||id===2) {
    const x=96,z=-304,beam=id===0?basic(0xff6c18,{toneMapped:false}):paint(0x715346);
    for(let level=0;level<12;level++){
      const a=2+24*(1-level/12)**2,b=2+24*(1-(level+1)/12)**2;
      for(const s of [-1,1])for(const k of [-1,1]){
        block(beam,x+s*(a+b)/2,level*12+6,z+k*(a+b)/2,1.6,13,1.6,0,s*Math.atan((a-b)/12));
        block(beam,x,level*12,z+s*a,a*2,1.1,1.3);
        block(beam,x,level*12+6,z+s*a,1,Math.hypot(12,a+b),.9,0,k*Math.atan((a+b)/12));
      }
      if(!id){
        block(towerGlow,x,level*12+6,z+a,2*a+37,45,1,0,0,plane);
        for(const side of [-1,1])block(white,x+side*a,level*12,z+a,.65,.68,.65);
      }
      if(level===4||level===9)block(!id?white:beam,x,level*12,z,a*2+7,4,a*2+7);
    }
    block(beam,x,160,z,2,36,2);block(red,x,179,z,1.9,2,1.9);
  }
  if(id===3)for(let i=0;i<9;i++)block(facades[1],110-i*2,21+42*i,-395,64-7*i,43,65-i*7);
  if(id===1)for(let i=0;i<24;i++){
    const x=-65-rand()*260,z=rand()*1300-650;
    block(white,x,1,z,14,2,4);block(white,x,3,z,8,2,3);block(steel,x,6,z,.18,7,.18);
  }
  for(const s of [-1,1])block(steel,s*9.65,4,0,.72,8,.75);
  block(signs[0],0,7.5,0,20,2.8,.85);
  block(yellow,0,6,0,20,.13,.95);
  for(let i=-12;i<12;i++)for(let j=0;j<3;j++)block((i+j)%2?white:dark,i*.75+.375,.012,j*.75,.75,.02,.75);
  for(const [mat,types] of banks)for(const [geo,matrices] of types){
    const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.castShadow=mat===steel||signs.includes(mat);
    mesh.receiveShadow=mat.isMeshStandardMaterial;
    scene.add(mesh);
  }
  const rain=[];
  for(let i=0;i<4300;i++){
    const x=rand()*46-23,y=rand()*23,z=rand()*46-23;
    rain.push(x,y,z,x+.06,y-.25-rand()*.41,z+.05);
  }
  const rainGeo=new THREE.BufferGeometry();
  rainGeo.setAttribute('position',new THREE.Float32BufferAttribute(rain,3));
  drops=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xbfdcff,transparent:true,depthWrite:false}));
  scene.add(drops);
  const spray=new THREE.BufferGeometry();
  spray.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(6*20*3),3));
  rainSpray=new THREE.Points(spray,new THREE.PointsMaterial({color:0xcaddee,size:1.58,map:glow,transparent:true,opacity:.18,depthWrite:false}));
  rainSpray.frustumCulled=false;street.add(rainSpray);makeProbe(false);
}
const hazeTint=[0x516381,0xb4b1b6,0xb1bfca,0xc5c7c9].map(v=>new THREE.Color(v));
function weatherFrame(r){
  const id=settings.city,{wet,cloud,haze,rain,time,player,track}=r;
  const {sun,hemi,pos,head,lamps}=lightingRig;
  if(street.userData.sea)street.userData.sea.offset.set(time*.008,time*.013);
  const {p,dir,right}=track.frame(player.s);
  const falloff=1-cloud*.82;
  const sunPower=[1.07,3.8,3.33,4.24][id],ambient=[1.05,1.25,1.6,1.39][id];
  sun.target.position.copy(p).addScaledVector(dir,31);
  sun.position.copy(sun.target.position).add(pos);
  sun.intensity=sunPower*falloff;
  hemi.intensity=ambient*(1+cloud*.16-rain*.38);
  scene.environmentIntensity=(id===0?3.35:1.54)*(1-cloud*.2);
  const headlights=id===0?1:id===1?.56:Math.max(haze,rain);
  head.position.copy(player.model.root.position).addScaledVector(dir,2.14);
  head.position.y=.78;
  head.target.position.copy(p).addScaledVector(dir,14).addScaledVector(right,player.offset);
  head.intensity=headlights*290;
  lamps.forEach((lamp,i)=>{
    const s=wrap(Math.floor(player.s/32)*32,track.length);
    const next=track.frame(s+(i>1?32:0));
    lamp.position.copy(next.p).addScaledVector(next.right,i%2?6.7:-6.7);
    const fraction=wrap(player.s,32)/32;
    lamp.position.y=7.45;lamp.intensity=(id===0?124:46)*(1-.28*cloud)*Math.sin(Math.PI*.5*(i>1?fraction:1-fraction));
  });
  scene.fog.density=.00275+haze*.0134;
  scene.fog.color.copy(baseFog).lerp(hazeTint[id],Math.min(1,cloud*.74+haze*.51)).multiplyScalar(1-rain*.54);
  sky.position.copy(camera.position);
  sky.material.uniforms.cover.value=cloud;
  sky.material.uniforms.mist.value=haze;
  wetRoad.roughness=.82-wet*.51;
  wetRoad.normalScale.setScalar(.56-wet*.29);
  roadUniforms.water.value=mirror?Math.min(1,wet+(id===0?.135:0)):0;
  roadGlow.opacity=(id===0?.14:id===1?.036:.009)+wet*.064;
  drops.visible=rain>.025;
  if(drops.visible){
    drops.position.copy(camera.position);
    const arr=drops.geometry.attributes.position;
    const length=Math.floor(4300*rain);
    drops.geometry.setDrawRange(0,length*2);
    const flow=wrap(time*(18+rain*9),23);
    for(let i=0;i<length;i++){
      const y=(i*3.7319+23-flow)%23-5;
      arr.array[i*6+1]=y;
      arr.array[i*6+4]=y-.28-rain*.27;
    }
    arr.needsUpdate=true;
    drops.material.opacity=.25+rain*.28;
  }
  rainSpray.visible=wet>.35;
  if(rainSpray.visible){
    const buffer=rainSpray.geometry.attributes.position;
    rainSpray.material.opacity=.16*wet;
    r.grid.forEach((car,i)=>{
      const m=car.model.root.matrixWorld,fade=clamp(car.speed/25);
      for(let j=0;j<20;j++){
        const q=wrap(time*2.21+j*.317,1);
        const v=new V((j%2?1:-1)*(.71+.9*q),.18+q*.84,1.75+q*5.9);
        v.applyMatrix4(m);buffer.setXYZ(i*20+j,v.x,fade>.3?v.y:-90,v.z);
      }
    });
    buffer.needsUpdate=true;
  }
  cullTrees();
  renderer.shadowMap.autoUpdate=false;
  updateProbe(r);
  renderer.shadowMap.needsUpdate=true;
  renderReflection();
}
