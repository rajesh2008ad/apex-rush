'use strict';
// One moving cube map for the pack, centered on the driver's roof. Only the
// surroundings are visible to it, avoiding reflections of the car in itself.
let probe;
function disposeProbe(){
  if(!probe)return;
  probe.target.dispose();
  for(const batch of probe.instances)batch.copy.dispose();
  for(const item of probe.resources)item.dispose();
  probe=null;
}
function makeProbe(studio){
  const size=studio?256:settings.graphics?192:96;
  const target=new THREE.WebGLCubeRenderTarget(size,{
    generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,
    type:renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType
  });
  const cam=new THREE.CubeCamera(.2,1100,target);
  const world=new THREE.Scene();
  probe={target,cam,world,studio,resources:[],instances:[],last:-Infinity};
  if(studio){
    // Bright overhead softboxes and strips give curved bodywork long highlights.
    world.background=new THREE.Color(0x0d1423);
    const boxLight=basic(new THREE.Color(2.5,2.68,2.9),{side:THREE.DoubleSide});
    const cool=basic(new THREE.Color(.7,1.02,1.65),{side:THREE.DoubleSide});
    probe.resources.push(boxLight,cool);
    for(let s of [-1,1]){
      box(world,boxLight,1.12,.07,15,4*s,6,-1);
      box(world,cool,.24,.07,15,4.94*s,6,-1);
      box(world,boxLight,.04,.48,14,7*s,2.6,0);
      box(world,cool,.06,1.38,11,7*s,-.3,0);
      box(world,cool,9,.43,.1,0,3.6,8*s);
      box(world,boxLight,1.1,6,.065,s*3.6,.85,8*s);
    }
    cam.update(renderer,world);
    return;
  }
  world.fog=scene.fog;world.background=scene.background;
  world.environment=scene.environment;
  const dome=sky.clone();world.add(dome);probe.dome=dome;
  const ground=basic(0x161923);
  probe.resources.push(ground);
  const floor=add(world,plane,ground);floor.scale.setScalar(1500);floor.rotation.x=-Math.PI/2;
  probe.ground=floor;
  const {sun,hemi}=lightingRig;
  probe.key=sun.clone();probe.key.castShadow=false;probe.fill=hemi.clone();
  world.add(probe.key,probe.fill);
  // Share geometry, texture, and material data with the main scene. Restrict
  // the reflected city to nearby blocks to keep the six views inexpensive.
  for(const source of scene.children){
    if(!source.isInstancedMesh || source.material.transparent)continue;
    const copy=new THREE.InstancedMesh(source.geometry,source.material,source.count);
    copy.frustumCulled=false;
    copy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    probe.instances.push({source,copy});world.add(copy);
  }
}
function updateProbe(r){
  const {cam,world,key,fill,dome,ground,instances}=probe;
  const p=r.player.model.root.position;
  const rate=settings.graphics?1/30:1/10;
  const moved=(p.x-cam.position.x)**2+(p.z-cam.position.z)**2;
  const interval=moved<.0025?.35:rate;
  if(r.time>=probe.last && r.time-probe.last<interval-.001 && mode!=='paused')return;
  probe.last=r.time;
  cam.position.copy(p);cam.position.y=1.25;
  dome.position.copy(cam.position);ground.position.copy(p);
  const {sun,hemi,pos}=lightingRig;
  key.position.copy(pos);key.intensity=sun.intensity;fill.intensity=hemi.intensity;
  world.environmentIntensity=scene.environmentIntensity;
  const range2=settings.graphics?160*160:86*86;
  for(const {source,copy} of instances){
    const data=source.instanceMatrix.array,output=copy.instanceMatrix.array;
    let count=0;
    for(let i=0;i<source.count*16;i+=16){
      if((data[i+12]-p.x)**2+(data[i+14]-p.z)**2>range2)continue;
      for(let n=0;n<16;n++)output[count*16+n]=data[i+n];
      count++;
    }
    copy.count=count;copy.visible=count>0;
    if(count){
      copy.instanceMatrix.clearUpdateRanges();
      copy.instanceMatrix.addUpdateRange(0,count*16);
      copy.instanceMatrix.needsUpdate=true;
    }
  }
  cam.update(renderer,world);
}
function lacquer(color,glass=false){
  const material=new THREE.MeshPhysicalMaterial({
    color,metalness:glass?.46:.51,roughness:glass?.085:.207,
    clearcoat:1,clearcoatRoughness:glass?.047:.084,ior:1.52,side:THREE.DoubleSide
  });
  const {studio,target}=probe;
  const amount=glass?(studio?.12:.52):(studio?.077:.155);
  material.onBeforeCompile=shader=>{
    shader.uniforms.streetCube={value:target.texture};
    shader.uniforms.gloss={value:amount};
    shader.fragmentShader='uniform samplerCube streetCube; uniform float gloss;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 Vroad=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-Vroad,normal),viewMatrix);
        vec3 highlight=textureCube(streetCube,ray).rgb;
        float grazing=pow(1.-clamp(dot(normal,Vroad),0.,1.),3.);
        outgoingLight+=highlight*(gloss+grazing*.27);
        #include <opaque_fragment>`);
  };
  return material;
}
