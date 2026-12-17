'use strict';
const $ = id => document.getElementById(id);
const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b,x));
const mix = (a,b,t) => a + (b-a)*t;
const wrap = (x,n) => ((x%n)+n)%n;
const V = THREE.Vector3;
function randomSeed(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const cars = [
  {name:'Nisora RZ-34',origin:'Japan',type:'Street tuner',color:0xffbc00,top:302,acc:88,grip:87,roof:1.38,wing:true},
  {name:'Porsen 9S',origin:'Germany',type:'Sports coupé',color:0x19c6ed,top:294,acc:93,grip:96,roof:1.31},
  {name:'Chevra V8',origin:'USA',type:'Muscle car',color:0xff4326,top:324,acc:91,grip:74,roof:1.42},
  {name:'Velari F6',origin:'Italy',type:'Supercar',color:0xb6ef25,top:336,acc:79,grip:81,roof:1.15,wing:true},
  {name:'Matsura RX',origin:'Japan',type:'Lightweight GT',color:0xb968ff,top:284,acc:99,grip:92,roof:1.26},
  {name:'Bavik M4X',origin:'Germany',type:'Touring car',color:0xeaf2ff,top:311,acc:85,grip:89,roof:1.44,wing:true}
];
const cities = [
  {name:'Tokyo',country:'Japan',id:'jp',route:'Neon Loop',time:'Night',level:'Easy',sky:[0x050c28,0x1d498a,0xc287ca],fog:0x486394,light:1.3,
    points:[[0,0],[0,-270],[125,-413],[370,-426],[487,-331],[465,-169],[336,-36],[380,95],[615,235],[630,390],[500,503],[230,505],[50,347],[0,193]]},
  {name:'Miami',country:'USA',id:'us',route:'Ocean Drive',time:'Sunset',level:'Easy',sky:[0x403084,0xef638a,0xffd88d],fog:0xfc9a88,light:1.8,
    recordKey:'miami-ocean-v2',
    points:[[0,0],[0,-178],[0,-268],[33,-362],[127,-404],[222,-382],
      [311,-295],[423,-246],[575,-243],[835,-243],[983,-230],[1073,-170],
      [1082,-62],[1009,26],[906,106],[729,246],[604,268],[487,211],[392,201],
      [279,300],[168,359],[56,332],[0,223],[0,105]]},
  {name:'Paris',country:'France',id:'fr',route:'Seine Sprint',time:'Morning',level:'Medium',sky:[0x1854ab,0x81ceff,0xffe9d0],fog:0xc8d9e6,light:2.15,
    points:[[0,0],[0,-211],[102,-378],[290,-450],[385,-344],[371,-129],[475,-75],[651,-184],[773,-105],[754,41],[551,88],[467,200],[506,410],[381,505],[224,410],[228,240],[60,170]]},
  {name:'Dubai',country:'UAE',id:'ae',route:'Marina Run',time:'Afternoon',level:'Hard',sky:[0x134f9c,0x68bcf4,0xffd297],fog:0xe9c197,light:2.3,
    points:[[0,0],[0,-365],[148,-530],[522,-525],[620,-431],[561,-313],[281,-300],[236,-204],[387,-89],[788,-143],[864,-10],[719,137],[554,111],[457,198],[470,487],[333,596],[189,555],[191,348],[37,258]]}
];
function circuit(city) {
  const curve = new THREE.CatmullRomCurve3(city.points.map(([x,z])=>new V(x,0,z)),true);
  curve.arcLengthDivisions=3000;
  const length=curve.getLength(), n=Math.round(length/2);
  const samples=curve.getSpacedPoints(n);
  function at(s) {
    const f=wrap(s,length)/length*n, i=Math.floor(f);
    return samples[i].clone().lerp(samples[i+1],f-i);
  }
  function frame(s) {
    const dir=at(s+3).sub(at(s-3)).normalize();
    const right=new V(-dir.z,0,dir.x);
    return {p:at(s),dir,right,yaw:Math.atan2(-dir.x,-dir.z)};
  }
  function bend(s,span=19) {
    const a=at(s-span), b=at(s), c=at(s+span);
    const d=c.sub(b), e=b.sub(a);
    return (e.x*d.z-e.z*d.x)/(span**3);
  }
  const bounds=new THREE.Box3().setFromPoints(samples), mid=bounds.getCenter(new V()), size=bounds.getSize(new V());
  const scale=Math.min(370/size.x,255/size.z);
  function project(p){return [225+(p.x-mid.x)*scale,160+(p.z-mid.z)*scale]}
  const path='M'+samples.filter((_,i)=>i%8===0).map(p=>project(p).map(Math.round).join(',')).join(' ')+'Z';
  return {length,frame,bend,samples,project,path,mid};
}
// A revised route gets its own record without erasing times from older layouts.
const tracks=cities.map((city,i)=>({...circuit(city),recordKey:city.recordKey??i}));
function clockText(t){
  if(!Number.isFinite(t)) return '––:––.–––';
  const ms=Math.floor(Math.max(0,t)*1000);
  return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
const settings={car:0,city:0,laps:2,difficulty:1,weather:0,sound:true,bests:{}};
try{Object.assign(settings,JSON.parse(localStorage.getItem('ar-v1')))}catch{}
function save(){try{localStorage.setItem('ar-v1',JSON.stringify(settings))}catch{}}
const conditions=[
  {label:'Dynamic',icon:'dynamic',note:'Changing skies and grip'},
  {label:'Clear',icon:'sun',note:'Dry road, full grip',wet:0,cloud:0,haze:0,rain:0},
  {label:'Rain',icon:'rain',note:'Wet asphalt, less grip',wet:.8,cloud:.82,haze:.26,rain:.53},
  {label:'Overcast',icon:'cloud',note:'Soft light, dry road',wet:0,cloud:1,haze:.12,rain:0},
  {label:'Fog',icon:'fog',note:'Low visibility, damp road',wet:.2,cloud:.86,haze:1,rain:0},
  {label:'Storm',icon:'storm',note:'Heavy rain and spray',wet:1,cloud:1,haze:.51,rain:1}
];
settings.graphics??=1;
if(!conditions[settings.weather])settings.weather=0;
function forecast(t,city){
  if(settings.weather)return conditions[settings.weather];
  const phase=(Math.max(0,t)+[0,40,5,49][city])%59;
  const level=(a,b,c,d)=>clamp(Math.min((phase-a)/(b-a),(d-phase)/(d-c)));
  return {cloud:level(3,15,35,51),wet:level(11,20,33,53),rain:level(8,19,26,40),haze:.43*level(6,19,27,46)};
}
function setConditions(r){
  const w=forecast(r.time,settings.city);
  r.wet=w.wet;r.cloud=w.cloud;r.haze=w.haze;r.rain=w.rain;
}
