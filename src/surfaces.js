'use strict';
// Decode the packed textures once. Data URLs work on both file:// and project Pages sites.
const photos={};
let texturesReady=false;
const loaded=Promise.all(Object.entries(images).map(async ([name,url])=>{
  const img=new Image();
  img.src=url;
  await img.decode();
  photos[name]=img;
})).then(()=>{texturesReady=true});
function photo(name,linear=false){
  const tex=new THREE.Texture(photos[name]);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.colorSpace=linear?THREE.NoColorSpace:THREE.SRGBColorSpace;
  tex.anisotropy=settings.graphics?8:2;
  tex.needsUpdate=true;
  return tex;
}
function environmentMap(name){
  const tex=photo(name);
  tex.mapping=THREE.EquirectangularReflectionMapping;
  return tex;
}
function skyDome(id){
  const skyMap=photo(['dusk','sunset','day','day'][id]),clouds=photo('clouds');
  skyMap.wrapT=clouds.wrapT=THREE.ClampToEdgeWrapping;
  const mat=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{blue:{value:skyMap},overcast:{value:clouds},cover:{value:0},mist:{value:0},horizon:{value:scene.fog.color},
      tint:{value:new THREE.Color([0x244493,0xffb77a,0xfff7fc,0xffecd4][id])},
      dusk:{value:id===1?1:0},night:{value:id===0?1:0}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D blue,overcast; uniform float cover,mist,dusk,night;
      uniform vec3 tint,horizon;
      void main(){
        vec2 q=vec2(st.x-.103,max(0.,st.y*2.-1.));
        vec3 sky=texture2D(blue,q).rgb*tint;
        sky=mix(sky,sky*vec3(.15,.31,.9),smoothstep(.04,.33,q.y)*dusk);
        sky=mix(sky,sky*vec3(.3,.36,.52),night);
        vec3 gray=texture2D(overcast,q).rgb*mix(vec3(.78,.86,1.),vec3(.048,.084,.18),night);
        vec3 c=mix(sky,gray,cover);
        c=mix(horizon,c,smoothstep(-.015,.06+mist*.21,q.y)*(1.-.68*mist));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return add(scene,new THREE.SphereGeometry(970,80,48),mat);
}
// Render the scene from below the road plane, then perturb that view using
// asphalt normals. Only the high graphics setting performs the extra pass.
let mirror,mirrorCam,roadUniforms,street,lightingRig,treeBatches=[],rainSpray;
function setupMirror(){
  mirrorCam=new THREE.PerspectiveCamera();
  const w=clamp(Math.round(innerWidth*.58),380,1152);
  mirror=new THREE.WebGLRenderTarget(w,clamp(Math.round(innerHeight*.58),225,1024),{type:THREE.HalfFloatType});
}
function renderReflection(){
  if(!mirror||!roadUniforms||roadUniforms.water.value<.065)return;
  const v=camera.getWorldDirection(new V());
  mirrorCam.position.copy(camera.position);mirrorCam.position.y*=-1;v.y*=-1;
  mirrorCam.up.set(0,1,0);
  mirrorCam.lookAt(v.add(mirrorCam.position));
  mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
  mirrorCam.updateMatrixWorld();
  roadUniforms.mirrorVP.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  // Hide the horizontal surfaces and particle layers to prevent feedback.
  street.visible=false;
  const rain=drops.visible;
  drops.visible=false;
  sky.position.copy(mirrorCam.position);
  renderer.setRenderTarget(mirror);
  renderer.render(scene,mirrorCam);
  renderer.setRenderTarget(null);
  street.visible=true;drops.visible=rain;
  sky.position.copy(camera.position);
}
function asphaltMaterial(){
  const diffuse=photo('asphalt'),normal=photo('grain',true);
  diffuse.repeat.set(2,3);normal.repeat.set(2,3);
  const lines=texture(2048,2048,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h);
    const r=randomSeed(9);
    c.fillStyle='#fff';
    for(const x of [95,1934])c.fillRect(x,0,19,h);
    for(const x of [675,1353])for(let y=0;y<h;y+=512)c.fillRect(x,y,17,191);
    for(const x of [0,1978])for(let y=0;y<h;y+=128){
      c.fillStyle=y%256?'#ff0800':'white';c.fillRect(x,y,70,128);
    }
    for(let i=0;i<8500;i++){
      c.fillStyle='rgba(0,0,0,'+r()*.83+')';c.fillRect(r()*w,r()*h,1+r()*3,r()*9);
    }
  });
  lines.wrapT=THREE.RepeatWrapping;lines.anisotropy=settings.graphics?8:2;
  const mat=paint(0xaeb3bc,{map:diffuse,normalMap:normal,roughness:.82});
  roadUniforms={markings:{value:lines},water:{value:0},reflectMap:{value:mirror?.texture||null},mirrorVP:{value:new THREE.Matrix4()}};
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,roadUniforms);
    shader.vertexShader=`uniform mat4 mirrorVP;varying vec4 projected;varying vec2 roadUV;\n`+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      projected=mirrorVP*modelMatrix*vec4(transformed,1.);
      roadUV=uv;`);
    shader.fragmentShader=`uniform sampler2D markings,reflectMap;uniform float water;varying vec4 projected;varying vec2 roadUV;\n`+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 stripe=texture2D(markings,roadUV).rgb;
        float lane=mod(roadUV.x*3.,1.);
        float tire=smoothstep(.045,.135,abs(abs(lane-.5)-.14));
        float verge=smoothstep(.02,.158,min(roadUV.x,1.-roadUV.x));
        diffuseColor.rgb*=mix(.68,1.,tire)*mix(.52,1.,verge);
        float grit=clamp(diffuseColor.r*5.,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,stripe*(.54+.38*grit),stripe.r*.96);
        diffuseColor.rgb*=1.-water*.33;`)
      .replace('#include <opaque_fragment>',`
        if(water>.065){
          vec2 screen=projected.xy/projected.w*.5+.5;
          vec2 ripples=texture2D(normalMap,vNormalMapUv).rg-.5;
          float patches=texture2D(map,roadUV*vec2(.42,.35)).g;
          vec2 warp=ripples*vec2(.033,.14)*(.8+.5*grit);
          vec3 bounced=texture2D(reflectMap,clamp(screen+warp,.001,.999)).rgb;
          float fresnel=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
          float strength=water*(.17+.42*fresnel+patches*.48)*(1.-.63*stripe.r);
          outgoingLight=mix(outgoingLight,bounced,clamp(strength,0.,.8));
        }
        #include <opaque_fragment>`);
  };
  return mat;
}
function facade(id,kind){
  const part=[[0,0,0],[3,0,3],[2,2,2],[1,3,1]][id][kind];
  const [x,y,w,h]=[[4,1,618,590],[630,2,621,619],[3,631,620,494],[635,633,611,568]][part];
  const tex=texture(w,h,c=>c.drawImage(photos.architecture,x,y,w,h,0,0,w,h));
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  const lit=part===0;
  const mat=new THREE.MeshStandardMaterial({map:tex,roughness:part===1?.23:.53,metalness:part===1?.42:.04,
    color:[[0x97baff,0xd8d2ff,0x9ad6ff],[0xffdcce,0xcca8cb,0xffa980],[0xfff8ea,0xe7caae,0xe2edf8],[0xb6d4ee,0xffe5c4,0xe3f6ff]][id][kind],
    emissiveMap:lit?tex:null,emissive:lit?0xffffff:0,emissiveIntensity:id===0?1.22:.66});
  // Maintain believable storey heights on all sizes of instanced tower.
  const metres=[31,27,11,16][part];
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float span=abs(normal.x)>.5?dims.z:dims.x;
      vec2 scale=vec2(span,dims.y)/${metres}.0;
      vMapUv=uv*scale+fract(instanceMatrix[3].xz*.137);
      #ifdef USE_EMISSIVEMAP
        vEmissiveMapUv=vMapUv;
      #endif`);
  };
  mat.customProgramCacheKey=()=>String(metres);
  return mat;
}
// Curved, alpha-cut fronds and branching sprays, generated once per species.
function plantGeometry(palm){
  const rand=randomSeed(227);
  const pos=[],uv=[],index=[],col=[];
  const rows=palm?10:4,cols=palm?4:2;
  const count=palm?19:115;
  for(let i=0;i<count;i++){
    const angle=i*2.39996,cs=Math.cos(angle),sn=Math.sin(angle);
    const u=(i+.5)/count, R=palm?0:Math.sqrt(1-(u*2-1)**2);
    const rad=palm?0:R*(.38+rand()*1.32);
    const base=palm?7.8:4.95+4.62*u;
    const arc=palm?1.55+1.5*rand():.36+rand()*.94;
    const span=palm?2.7+rand()*1.58:1+rand()*1.25;
    const zSlope=palm?2.3-5.12*u:(u-.32)*1.52;
    const roll=palm?(rand()-.5)*.78:(rand()-.5)*3.08;
    const start=pos.length/3;
    for(let j=0;j<=rows;j++){
      const v=j/rows, along=rad+span*v*(palm?.74+.26*Math.sin(u*3.14):.64+.36*R);
      for(let k=0;k<=cols;k++){
        const t=k/cols, side=(t-.5)*span*(palm?.44:.67);
        const across=side*Math.cos(roll);
        const height=base+Math.sin(v*Math.PI)*arc*.61+v*zSlope+side*Math.sin(roll)-Math.abs(side)*.54;
        pos.push(cs*along-sn*across,height,sn*along+cs*across);
        uv.push(.005+v*.99,.01+t*.98);
        const bright=(palm?.92-u*.38:.45+u*.48)*(.7+.42*v);
        col.push(bright,bright,bright);
        const a=start+j*(cols+1)+k;
        if(k&&j)index.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',col,3]])g.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  g.setIndex(index);g.computeVertexNormals();return g;
}
function growTrees(positions,palm){
  if(!positions.length)return;
  const leaves=texture(1254,616,c=>c.drawImage(photos.foliage,0,palm?2:637,1254,616,0,0,1254,616));
  const leafMat=new THREE.MeshLambertMaterial({map:leaves,vertexColors:true,alphaTest:.4,side:THREE.DoubleSide,color:0xb6e6b8,emissive:0x263813,emissiveMap:leaves});
  const bark=texture(512,1024,(c,w,h)=>{
    const r=randomSeed(535);
    c.fillStyle='#82705c';c.fillRect(0,0,w,h);
    for(let i=0;i<32000;i++){
      c.fillStyle=r()<.5?'#22150935':'#f4ddb435';
      c.fillRect(r()*w,r()*h,r()*4,r()*27);
    }
    if(palm)for(let i=0;i<h;i+=19){c.fillStyle='#2413058a';c.fillRect(0,i,w,4)}
  });
  const timber=paint(0xcdbfae,{map:bark,roughness:.92});
  const stem=new THREE.Group();
  add(stem,new THREE.CylinderGeometry(.13,.285,palm?7.94:8,18,12),timber,0,3.92,0);
  if(!palm)for(let i=0;i<16;i++){
    const h=4.28+i*.18,t=i*2.39996;
    const v=new V(Math.cos(t)*1.48,1.56,Math.sin(t)*1.48);
    const b=add(stem,new THREE.CylinderGeometry(.021,.112,v.length(),8),timber,v.x/2,h+v.y/2,v.z/2);
    b.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());
  }
  batch(stem);
  const trunk=stem.children[0];trunk.updateMatrix();
  const wood=trunk.geometry.clone().applyMatrix4(trunk.matrix);
  const list=positions.map(({p,angle,scale})=>new THREE.Matrix4().makeRotationY(angle).scale(new V(scale,scale,scale)).setPosition(p));
  const meshes=[[wood,timber],[plantGeometry(palm),leafMat]].map(([geo,m])=>{
    const mesh=new THREE.InstancedMesh(geo,m,list.length);
    mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);return mesh;
  });
  treeBatches.push({list,meshes});
}
function cullTrees(){
  const dir=camera.getWorldDirection(new V());
  const limit=settings.graphics?380:235;
  for(const {list,meshes} of treeBatches){
    let count=0;
    for(const matrix of list){
      const dx=matrix.elements[12]-camera.position.x,dz=matrix.elements[14]-camera.position.z;
      if(dx*dx+dz*dz>limit*limit||dx*dir.x+dz*dir.z<-42)continue;
      for(const mesh of meshes)mesh.setMatrixAt(count,matrix);
      count++;
    }
    for(const mesh of meshes){mesh.count=count;mesh.instanceMatrix.needsUpdate=true}
  }
}
function pavingTiles(){
  const tex=texture(1024,1024,(ctx,w,h)=>{
    const r=randomSeed(40);
    ctx.fillStyle='#434855';ctx.fillRect(0,0,w,h);
    for(let i=0;i<8;i++)for(let j=0;j<16;j++){
      const val=Math.round(94+13*r());
      ctx.fillStyle='rgb('+val+','+(val+3)+','+(val+8)+')';
      ctx.fillRect(128*i+1,64*j+1,126,62);
      ctx.fillStyle='#dae7ff3d';ctx.fillRect(128*i+2,64*j+2,124,1);
    }
    for(let i=0;i<78000;i++){
      ctx.fillStyle=r()>.5?'#ffffff0c':'#00000016';ctx.fillRect(r()*w,r()*h,2,2);
    }
  });
  return paint(0xccccd0,{map:tex,roughness:.77});
}
function seaMaterial(){
  const tex=texture(1024,1024,(c,w,h)=>{
    const r=randomSeed(19);
    c.fillStyle='#346787';c.fillRect(0,0,w,h);
    for(let i=0;i<62000;i++){
      c.fillStyle=r()>.45?'#ffe7c432':'#142b4566';
      c.fillRect(r()*w,r()*h,3+r()*39,r()*3);
    }
  });
  tex.wrapT=tex.wrapS=THREE.RepeatWrapping;tex.repeat.set(47,123);
  return paint(0xffebe2,{map:tex,bumpMap:tex,bumpScale:.38,roughness:.27,metalness:.31});
}
