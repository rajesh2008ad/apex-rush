'use strict';
function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(canvas);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}
function basic(color,opts={}) {return new THREE.MeshBasicMaterial({color,...opts})}
function paint(color,opts={}) {return new THREE.MeshStandardMaterial({color,roughness:.48,...opts})}
const cube=new THREE.BoxGeometry(), plane=new THREE.PlaneGeometry();
function add(parent,geo,mat,x=0,y=0,z=0) {
  const o=new THREE.Mesh(geo,mat);
  o.position.set(x,y,z);parent.add(o);return o;
}
function box(parent,mat,w,h,d,x,y,z) {
  const o=add(parent,cube,mat,x,y,z);o.scale.set(w,h,d);return o;
}
// Combine repeated details into a single draw per material.
function batch(group) {
  const sets=new Map();
  for(const m of group.children){
    if(!m.isMesh || m.material.transparent) continue;
    if(!sets.has(m.material)) sets.set(m.material,[]);
    sets.get(m.material).push(m);
  }
  for(const [mat,list] of sets) {
    if(list.length<2) continue;
    let positions=[],uv=[],normals=[],index=[];
    for(const m of list){
      m.updateMatrix();
      const g=m.geometry.clone().applyMatrix4(m.matrix);
      const offset=positions.length/3;
      positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
      uv.push(...g.attributes.uv.array);
      if(g.index) for(const n of g.index.array)index.push(n+offset);
      else for(let i=0;i<g.attributes.position.count;i++)index.push(offset+i);
      group.remove(m);
    }
    const geo=new THREE.BufferGeometry();
    for(const [key,data,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2]])
      geo.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
    geo.setIndex(index);add(group,geo,mat);
  }
}
function glowTexture(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffffff79');
    g.addColorStop(.58,'#ffffff1e');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}
function halo(color,map,opacity){
  return basic(color,{map,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false});
}

// Tessellate a surface from its lateral and longitudinal coordinates.
function skin(root,mat,columns,rows,point,reverse=false){
  const pos=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=j/rows,p=point(u,v);
    pos.push(p.x,p.y,p.z);uv.push(u,v);
    if(i&&j){
      const d=j*(columns+1)+i,a=d-columns-2,b=a+1,c=d-1;
      if(reverse)indices.push(a,b,d,a,d,c);
      else indices.push(a,d,b,a,c,d);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return add(root,g,mat);
}
function piping(root,mat,radius,points){
  const path=new THREE.CatmullRomCurve3(points);
  return add(root,new THREE.TubeGeometry(path,Math.max(12,points.length*2),radius,7),mat);
}
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const tireRadius=.38;
// Nose, deck, front glass, roof crest, rear glass, width, fender height,
// front and rear axle positions. All dimensions are metres.
const silhouettes=[
  [.69,.92,-1.14,.065,1.64,1.01,.111,-1.40,1.39],
  [.57,.76,-1.06,.125,2.02,.986,.195,-1.32,1.36],
  [.77,.965,-.93,.23,1.72,1.04,.079,-1.43,1.42],
  [.51,.835,-1.53,-.21,1.46,1.06,.184,-1.36,1.37],
  [.60,.79,-1.01,.27,1.82,.964,.148,-1.39,1.31],
  [.728,.895,-1.22,.05,1.50,1.012,.098,-1.397,1.345]
];

function makeCar(id,rival=false){
  const spec=cars[id],root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const rounded=id===1||id===4, wedge=id===3, muscle=id===2;
  const [hood,back,wind,crest,hatch,w,flare,frontAxle,rearAxle]=silhouettes[id];
  const height=spec.roof,steps=settings.graphics?(rival?.63:1):(rival?.4:.63);
  const color=lacquer(spec.color),glass=lacquer(0x101b2d,true);
  const carbon=paint(0x161b25,{metalness:.53,roughness:.29}),black=paint(0x0b0c10,{roughness:.64});
  const metal=paint(0xbac5d3,{metalness:.75,roughness:.24}),trim=paint(0x333944,{metalness:.57,roughness:.29});
  const caliper=paint(muscle?0xffbb16:0xe31c21,{metalness:.31,roughness:.3});
  const tail=basic(0xff1c2b,{toneMapped:false}),led=basic(0xff9a98),white=basic(0xe0ffff,{toneMapped:false});
  const wheels=[],front=-2.355,rear=2.215;
  const bodyMat=[carbon,black,trim,metal,tail,led,white];
  for(const mat of bodyMat)mat.side=THREE.DoubleSide;
  const oval=(mat,x,y,z,sx,sy,sz,parent=body)=>{
    const o=add(parent,new THREE.SphereGeometry(1,32,14),mat,x,y,z);
    o.scale.set(sx,sy,sz);return o;
  };
  const soften=rounded?.34:muscle?.15:.24;
  const bendFace=(x,y,z)=>z+ease((-z-1.69)/.665)*(soften*x*x+.45*(y-.4)**2)
    -ease((z-1.65)/.565)*((rounded?.235:.145)*x*x+.32*(y-.53)**2);
  // Shape the sides independently of the hood so the wheel shoulders rise
  // above the hood and the doors tuck in towards the rocker panels.
  function profile(z){
    const atFront=ease((-z-1.57)/.785),atBack=ease((z-1.55)/.665);
    const df=Math.abs(z-frontAxle),dr=Math.abs(z-rearAxle);
    const f=Math.exp(-df*df/.265),b=Math.exp(-dr*dr/.34);
    const mid=.824+(muscle?.042:wedge?-.083:0)+.032*Math.sin(z*1.75);
    const center=mix(mix(mid,hood,atFront),back,atBack);
    const width=w*(.926+.09*f+.112*b-(rounded?.145:.107)*atFront-.057*atBack);
    const shoulder=center+f*flare+b*(flare+.018)-.023;
    const distance=Math.min(df,dr);
    const cut=distance<.43?.383+Math.sqrt(.43**2-distance**2):mix(.383,.148,ease((distance-.43)/.035));
    return {center,width,shoulder,cut};
  }
  function section(z){
    const {center:h,width:d,shoulder:q,cut}=profile(z);
    const low=(t)=>mix(q,cut,t);
    return new THREE.CatmullRomCurve3([
      [0,h],[d*.32,h-.006],[d*.496,h-.022],[d*.61,h-.01],[d*.736,mix(h,q,.68)],
      [d*.838,q],[d*.914,q-.019],[d*.978,low(.105)],[d,low(.23)],
      [d*.987,low(.41)],[d*.958,low(.75)],[d*.974,low(.9)],[d*.965,cut],[d*.83,cut-.01]
    ].map(([x,y])=>new V(x,y,z)),false,'catmullrom',.47);
  }
  function cross(curve,t,s){
    const p=curve.getPoint(t);p.x*=s;p.z=bendFace(p.x,p.y,p.z);return p;
  }
  const longitudinal=Math.ceil(166*steps),lat=Math.ceil(50*steps);
  const sections=Array.from({length:longitudinal+1},(_,j)=>section(mix(front,rear,j/longitudinal)));
  for(const s of [-1,1]){
    skin(body,color,lat,longitudinal,(u,v)=>cross(sections[Math.round(v*longitudinal)],u,s),s<0);
    // Door cut lines and hood shut lines follow the curved metal.
    const seam=(a,b,l,r,radius=.004)=>piping(body,black,radius,Array.from({length:26},(_,j)=>{
      const t=j/25,p=cross(section(mix(a,b,t)),mix(l,r,t),s);
      p.x+=s*.002;p.y+=.002;return p;
    }));
    seam(-2.17,wind-.018,.195,.287);
    seam(frontAxle+.54,frontAxle+.59,.445,.87);
    seam(.654,.769,.45,.865);
    seam(frontAxle+.59,.769,.87,.865);
    const grip=cross(section(.502),.664,s);
    oval(trim,grip.x,grip.y,grip.z,.018,.024,.116);
    if(wedge||id===4){
      // Air intakes rise from the rocker toward the rear haunch.
      skin(body,carbon,12,24,(u,v)=>{
        const z=mix(wedge?-.48:.01,.766,v);
        const p=cross(section(z),mix(.83,.83-(wedge?.25:.148)*v**1.55,u),s);
        p.x+=s*(.007+.029*u*v);
        return p;
      });
    }
    const sill=[[frontAxle+.423,.925,.205],[-.43,.91,.161],[.315,.911,.158],[rearAxle-.435,.984,.27]];
    const sillCurve=new THREE.CatmullRomCurve3(sill.map(([z,x,y])=>new V(x*w*s,y,z)));
    skin(body,carbon,6,32,(u,v)=>{
      const p=sillCurve.getPoint(v);
      return new V(p.x+s*(.054*Math.sin(u*Math.PI)-u*.048),mix(p.y,.107,u),p.z);
    });
    for(const axle of [frontAxle,rearAxle]){
      // A recessed liner and rolled metal lip wrap the entire wheel opening.
      const arch=(u,v,liner)=>{
        const t=mix(-.09,Math.PI+.09,v),r=liner?.433:.416+.045*u;
        const z=axle+r*Math.cos(t),y=.384+r*Math.sin(t);
        const shoulder=profile(z).width;
        const x=liner?mix(.724*w,1.039*w,u):mix(w*1.053,shoulder*.946,u)+.014*Math.sin(Math.PI*u);
        return new V(s*x,y,z);
      };
      skin(body,black,2,44,(u,v)=>arch(u,v,true));
      skin(body,color,7,48,(u,v)=>arch(u,v,false),s>0);
    }
  }

  // Rounded face caps and body-coloured bumper corners.
  for(const z of [front,rear]){
    const curve=section(z);
    skin(body,color,44,36,(u,v)=>{
      const edge=curve.getPoint((1-v)*12/13);
      const x=edge.x*(u*2-1),y=edge.y;
      return new V(x,y,bendFace(x,y,z));
    },z===rear);
  }
  // A continuous coupe roof, glass and tapered side windows share a surface.
  const glassLine=(z)=>.786+.048*Math.sin((z+.68)*1.36)+(muscle?.027:wedge?-.042:0);
  function canopy(u,v,offset=0){
    const a=Math.abs(u),z=mix(wind,hatch,v);
    const frontHalf=z<crest;
    const t=frontHalf?(crest-z)/(crest-wind):(z-crest)/(hatch-crest);
    const base=glassLine(z);
    const exponent=rounded?1.85:wedge?1.68:2.21;
    const rise=(height-base)*(1-t**exponent);
    const side=ease((a-.685)/.315);
    const y=base+rise*(1-.165*a*a-.892*side)+offset;
    const x=u*w*(.806-.07*rise-(rounded?.052:.034)*t*t)+u*offset;
    return new V(x,y,z+(frontHalf?1:-1)*a*a*t*.232);
  }
  skin(body,glass,Math.ceil(64*steps),Math.ceil(64*steps),(u,v)=>canopy(2*u-1,v));
  const peak=(crest-wind)/(hatch-wind);
  const roofStart=peak-(muscle?.125:.111),roofEnd=peak+(rounded?.147:.174);
  skin(body,wedge?carbon:color,38,22,(u,v)=>{
    const k=u*2-1;
    return canopy(k*.754,mix(roofStart-.021*k*k,roofEnd+.022*k*k,v),.013);
  });
  for(const s of [-1,1]){
    skin(body,color,6,44,(u,v)=>canopy(s*(.719+.061*u),v,.012));
    // Continuous rear pillars taper outwards around the rear glass.
    skin(body,color,23,28,(u,v)=>{
      const a=mix(.615+.095*v,1,u);
      return canopy(s*a,mix(roofEnd-.014+.084*(a-.74),1,v),.014);
    });
    skin(body,carbon,4,22,(u,v)=>canopy(s*(.601+.02*u+.095*v),mix(roofEnd+.014,1,v),.012));
    if(!wedge)skin(body,carbon,7,14,(u,v)=>canopy(s*mix(.774,1,v),peak+.077+(u-.5)*(rounded?.01:.021)+.024*v,.012));
    piping(body,carbon,.011,Array.from({length:20},(_,j)=>canopy(s*.972,.07+.87*j/19,.009)));
    piping(body,carbon,.036,[new V(s*.775,.87,-.61),new V(s*.892,.907,-.64),new V(s*1.014,.949,-.68)]);
    oval(color,s*1.018,.96,-.668,.147,.066,.107);
    oval(glass,s*1.017,.957,-.611,.126,.054,.052);
  }

  // Grilles, lamp signatures, and splitters conform to each bumper's bow.
  function face(mat,z,x,y,width,h,depth=.012,shape=.18,tilt=0,taper=0){
    skin(body,mat,36,10,(u,v)=>{
      const a=2*u-1,b=2*v-1;
      const px=x+a*width*.5*(1-shape*b**6+taper*b);
      const py=y+h*.5*b+tilt*a;
      return new V(px,py,bendFace(px,py,z)+Math.sign(z)*depth);
    },z===rear);
  }
  const intake=muscle?1.24:rounded?.74:wedge?.82:1.0;
  const grilleHeight=hood*.34;
  face(black,front,0,.315,intake,grilleHeight,.025,.102,0,-.058);
  for(let i=-2;i<=2;i++)face(trim,front,0,.315+i*grilleHeight/6,intake*.90,.009,.03);
  if(muscle||id===5||id===0)face(carbon,front,0,hood-.154,1.41,.111,.019);
  face(carbon,front,0,.171,w*1.797,.067,.035,.065);
  face(black,rear,0,.27,1.81*w,.238,.014,.105,0,-.038);
  face(carbon,rear,0,back-.195,1.77*w,.248,.015,.098);
  face(metal,rear,0,back-.19,.118,.023,.023);
  face(tail,rear,0,back-.061,.37,.016,.021);
  for(const s of [-1,1]){
    if(!muscle){
      const inletX=rounded||wedge?.594:.671;
      const inletWidth=rounded||wedge?.289:.21;
      face(black,front,s*inletX,.313,inletWidth,.155,.018,.18,s*.013);
      for(let j=-1;j<=1;j++)face(trim,front,s*inletX,.314+j*.034,inletWidth*.91,.011,.025,.06,s*.012);
    }
    if(id===1){
      // Inset oval lamps use the fender surface as their base.
      const lamp=(u,v,depth)=>{
        const a=u*2*Math.PI;
        const z=-2.132+.176*v*Math.sin(a);
        const p=cross(section(z),.388+.109*v*Math.cos(a),s);
        p.y+=depth;p.z-=depth*.64;return p;
      };
      skin(body,glass,44,10,(u,v)=>lamp(u,v,.009+.025*(1-v*v)));
      skin(body,white,44,3,(u,v)=>lamp(u,.758+.139*v,.027));
      skin(body,metal,32,5,(u,v)=>lamp(u,.36*v,.045-.007*v));
    }else{
      const x=s*(muscle?.595:.58),y=hood-(wedge?.081:.124);
      const angle=s*(muscle?.006:wedge?.06:.044);
      const len=muscle?.444:.384;
      face(glass,front,x,y,len,.108,.035,.147,angle);
      face(white,front,x,y+.022,len*.86,.014,.046,.12,angle);
      for(const dx of [-.046,.034,.103]){
        const px=x+dx*s,py=y-.014+angle*dx*s*2/len;
        oval(white,px,py,bendFace(px,py,front)-.044,.029,.02,.018);
      }
    }
    if(id===0||id===4){
      for(const side of [.477,.737]){
        const x=s*side,y=back-.184,z=bendFace(x,y,rear)+.037;
        const lens=oval(glass,x,y,z,.116,.114,.036);
        lens.rotation.y=s*.226;
        for(const [radius,tube,mat] of [[.092,.018,tail],[.075,.005,led]]){
          const rim=add(body,new THREE.TorusGeometry(radius,tube,10,40),mat,x,y,z+.023);
          rim.rotation.y=s*.215;
        }
      }
    }else{
      const len=rounded?.862:.562;
      const x=s*(.834-len/2);
      face(tail,rear,x,back-.178,len,rounded?.047:.076,.029,.09,s*.022);
      face(led,rear,x,back-.163,len,.014,.037,.06,s*.022);
      if(muscle)for(const dx of [.46,.645])face(carbon,rear,s*dx,back-.18,.041,.109,.042,.04);
      if(wedge)face(tail,rear,x,back-.244,len*.897,.019,.033,.1,s*.021);
    }
    const exhaustZ=bendFace(s*.705,.266,rear)+.062;
    add(body,new THREE.TorusGeometry(.078,.012,10,36),metal,s*.705,.266,exhaustZ);
    add(body,new THREE.CylinderGeometry(.092,.092,.13,32,1,true),metal,s*.705,.266,exhaustZ-.067).rotation.x=Math.PI/2;
    face(tail,rear,s*.717,.436,.153,.022,.021);
    if(spec.wing){
      piping(body,carbon,.028,[new V(s*.538,back-.019,1.823),new V(s*.538,back+.128,1.914),new V(s*.538,back+.225,1.943)]);
      oval(carbon,s*1.006,back+.248,1.964,.022,.085,.186);
    }
  }
  if(spec.wing)skin(body,carbon,52,20,(u,v)=>{
    const x=u*2-1,a=2*Math.PI*v;
    return new V(x*1.016,back+.21+.041*x*x+.022*Math.sin(a)+.02*Math.cos(a),1.959+.168*Math.cos(a)+.035*x*x);
  });
  else face(color,rear,0,back-.036,1.47,.039,.037,.2);
  if(muscle)for(const s of [-1,1]){
    skin(body,carbon,6,25,(u,v)=>canopy(s*(.054+.226*u),mix(roofStart,roofEnd,v),.017));
    skin(body,carbon,8,38,(u,v)=>{
      const p=cross(section(mix(-2.275,wind,v)),.009+u*.046,s);
      p.y+=.005;return p;
    });
  }
  for(let k=-3;k<=3;k++)box(body,trim,.023,.145,.168,k*.145,.209,2.158);
  const plate=texture(256,64,c=>{
    c.fillStyle='#121621';c.fillRect(0,0,256,64);
    c.fillStyle='white';c.font='italic 900 46px Arial';c.textAlign='center';c.fillText('APEX',128,50);
  });
  box(body,basic(0xffffff,{map:plate}),.438,.115,.022,0,back-.365,rear+.029);
  for(const s of [-1,1]){
    for(const z of [frontAxle,rearAxle]){
      const x=s*w;
      const hub=new THREE.Group(),wheel=new THREE.Group();
      hub.position.set(x*.961,.384,z);root.add(hub);hub.add(wheel);
      wheels.push({hub,wheel,front:z===frontAxle});
      const side=(geo,mat,offset)=>{
        const part=add(wheel,geo,mat,s*offset);part.rotation.z=Math.PI/2;return part;
      };
      side(new THREE.CylinderGeometry(tireRadius,tireRadius,.269,48),black,-.046);
      side(new THREE.CylinderGeometry(.304,.314,.044,48),carbon,.09);
      side(new THREE.CylinderGeometry(.235,.235,.021,40),trim,.106);
      if(!rival){
        side(new THREE.CylinderGeometry(.123,.123,.016,36),carbon,.112);
        for(let n=0;n<24;n++){
          const a=n*Math.PI/12;
          const hole=add(wheel,new THREE.CircleGeometry(.009,6),black,s*.117,Math.cos(a)*.192,Math.sin(a)*.192);
          hole.rotation.y=s*Math.PI/2;
        }
        // Brake calipers stay fixed to the axle as the wheel turns.
        oval(caliper,s*.119,.017,z<0?.193:-.193,.011,.131,.053,hub);
      }
      for(const r of [.32,.331,.371])add(wheel,new THREE.TorusGeometry(r,.006,5,44),black,s*.088).rotation.y=Math.PI/2;
      for(const r of [.278,.296])add(wheel,new THREE.TorusGeometry(r,.009,8,48),metal,s*.11).rotation.y=Math.PI/2;
      const spokes=muscle?5:rounded?9:7;
      for(let k=0;k<spokes;k++){
        const a=k*2*Math.PI/spokes;
        for(const pair of [-1,1]){
          const t=a+pair*.088;
          const strut=box(wheel,pair<0?carbon:trim,.032,.245,muscle?.056:.029,s*.141,Math.cos(t)*.162,Math.sin(t)*.162);
          strut.rotation.x=a+pair*.14;
        }
        add(wheel,new THREE.SphereGeometry(.009,6,5),metal,s*.165,Math.cos(a)*.053,Math.sin(a)*.053);
      }
      side(new THREE.CylinderGeometry(.074,.074,.036,24),black,.141);
      batch(wheel);
    }
  }
  batch(body);
  root.traverse(m=>{
    if(m.isMesh){m.castShadow=true;m.receiveShadow=true}
  });
  const shade=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,25,64,64,64);
    g.addColorStop(0,'rgba(0,0,0,.98)');g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const shadow=add(root,plane,basic(0xffffff,{map:shade,transparent:true,depthWrite:false}),0,.029,0);
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(4,7,1);
  const glow=glowTexture(),flames=new THREE.Group();root.add(flames);
  for(let s of [-1,1]){
    const jet=add(flames,new THREE.ConeGeometry(.108,.95,10),basic(0x29eaff,{transparent:true,opacity:.62,depthWrite:false}),s*.705,.266,2.66);jet.rotation.x=Math.PI/2;
    add(flames,new THREE.ConeGeometry(.076,.6,10),white,s*.705,.266,2.5).rotation.x=Math.PI/2;
    const light=add(flames,plane,halo(0x29dbff,glow,.94),s*.705,.055,2.95);
    light.scale.set(1.55,3.65,1);light.rotation.x=-Math.PI/2;
  }
  flames.visible=false;
  const brakeGlow=halo(0xff162a,glow,.6),reflection=halo(0xff1634,glow,.18);
  for(const s of [-1,1]){
    add(root,plane,brakeGlow,s*.634,back-.18,2.25).scale.set(1.4,.84,1);
    const puddle=add(root,plane,reflection,s*.68,.046,2.62);
    puddle.rotation.x=-Math.PI/2;puddle.scale.set(1.24,3.8,1);
  }
  return {root,body,wheels,flames,tail,brakeGlow,reflection};
}
