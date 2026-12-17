'use strict';
let mode='menu', race, audio, motor, volume, master,noise;
const keys=new Set(), held=new Map();
function enableAudio(){
  if(!settings.sound)return;
  if(!audio){
    if(!window.AudioContext)return;
    audio=new AudioContext();
    master=audio.createGain();master.connect(audio.destination);master.gain.value=.38;
    volume=audio.createGain();volume.connect(master);volume.gain.value=0;
    motor=audio.createOscillator();motor.type='sawtooth';
    const low=audio.createBiquadFilter();low.frequency.value=235;
    motor.connect(low);low.connect(volume);motor.start();
    const buf=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const source=audio.createBufferSource();source.buffer=buf;source.loop=true;
    noise=audio.createGain();noise.gain.value=0;source.connect(noise);noise.connect(master);source.start();
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{});
}
function beep(hz=530,len=.065,level=.18){
  if(!audio||!settings.sound)return;
  const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
  o.type='sine';o.frequency.value=hz;
  g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.001,t+len);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+len);
}
function muteEngine(){
  if(audio){
    volume.gain.setTargetAtTime(0,audio.currentTime,.018);
    noise.gain.setTargetAtTime(0,audio.currentTime,.02);
  }
}
function input(...codes){return codes.some(c=>keys.has(c)||Array.from(held.values()).includes(c))}
function clearInput(){keys.clear();held.clear();document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))}
function start(){
  clearInput();enableAudio();
  $('modal').close();$('menu').hidden=true;$('hud').hidden=false;
  document.body.className='racing';mode='race';
  const {city,car}=settings,track=tracks[city];
  try{ buildWorld(city) }catch(e){graphicsError(e);return}
  const grid=[car,...cars.map((_,i)=>i).filter(i=>i!==car)].map((id,i)=>{
    const model=makeCar(id,i>0);scene.add(model.root);
    return {model,id,lane:i%2?-2.75:2.75,s:i*8-44,speed:0,offset:i%2?-2.75:2.75,steer:0};
  });
  race={grid,player:grid[0],track,time:-3.45,lap:1,lapStart:0,laps:[],boost:1,active:false,
    rank:6,cooldown:0,notice:'',until:0,hit:0};
  setConditions(race);
  $('guide').hidden=false;
  $('count').textContent='3';
  $('alert').textContent='';
  lastFrame=performance.now();
  raceFrame(0);
}
function pause(){
  if(mode!=='race')return;
  mode='paused';clearInput();muteEngine();pauseMenu();
}
function resume(){
  $('modal').close();mode='race';lastFrame=performance.now();enableAudio();
}
function finish(){
  mode='finish';clearInput();muteEngine();
  const key=race.track.recordKey,best=Math.min(...race.laps),prev=settings.bests[key]||Infinity;
  if(best<prev){settings.bests[key]=best;save()}
  beep(880,.55);results(best,best<prev);
}
function step(dt) {
  const r=race,p=r.player,spec=cars[p.id],track=r.track;
  const old=r.time;
  r.time+=dt;
  if(old<0&&Math.ceil(-old)!==Math.ceil(-r.time))beep(r.time>=0?990:480,.24,.34);
  if(r.time<=0)return;
  if(!settings.weather)setConditions(r);
  const accel=input('ArrowUp','KeyW'),brake=input('ArrowDown','KeyS');
  const steer=Number(input('ArrowRight','KeyD'))-Number(input('ArrowLeft','KeyA'));
  const top=spec.top/3.6;
  r.active=input('Space','ShiftLeft','ShiftRight')&&r.boost>.001&&!brake&&!r.depleted;
  if(r.active){ r.boost=Math.max(0,r.boost-.235*dt);if(r.boost<.002)r.depleted=true }
  else { r.boost=Math.min(1,r.boost+.047*dt);if(r.boost>.23)r.depleted=false }
  const limit=top*(r.active?1.23:1);
  const power=(spec.acc*.178)*(1-.68*(p.speed/top)**1.75);
  const drive=brake?-32+r.wet*7:r.active?power+16:accel?power:-7.8;
  p.speed+=dt*(p.speed>limit?Math.min(-17,drive):drive);
  p.speed=clamp(p.speed,0,top*1.23);
  const bend=track.bend(p.s+7), grip=spec.grip/88*(1-r.wet*.21);
  p.steer=mix(p.steer,steer,1-Math.exp(-dt*8*grip));
  // Road-relative steering. Lateral load grows with the square of speed.
  const out=clamp(bend*p.speed*p.speed*.166/grip,-24,24);
  const lateral=p.steer*Math.min(p.speed*.55,11.2+p.speed*.085)*grip-out;
  p.offset+=lateral*dt;
  r.hit=Math.max(0,r.hit-dt);r.cooldown-=dt;
  if(Math.abs(p.offset)>7.87){
    p.offset=Math.sign(p.offset)*7.845;
    if(r.cooldown<=0 && p.speed>12){
      p.speed*=.78;r.cooldown=.58;r.hit=.25;beep(68,.23,.48);
    }
    if(p.speed>31)p.speed=Math.max(31,p.speed-15*dt);
  }
  const prev=p.s;
  p.s+=p.speed*dt*(1-.023*Math.abs(p.steer));
  for(let i=1;i<r.grid.length;i++){
    const ai=r.grid[i],k=track.bend(ai.s+33,32);
    const pace=[.72,.91,1.065][settings.difficulty]*(.932+i*.016);
    const target=(84-Math.min(37,Math.abs(k)*1830))*pace*(1-.115*r.wet);
    ai.speed+=clamp(target-ai.speed,-22*dt,(9+i*.56)*dt*pace);
    ai.s+=ai.speed*dt;
    const aim=ai.lane+Math.sin(ai.s*.013+i*3)*1.61+clamp(k*132,-1.9,1.9);
    ai.offset+=clamp(aim-ai.offset,-dt*4,dt*4);
    for(let j=1;j<i;j++){
      const other=r.grid[j];
      if(Math.abs(ai.s-other.s)<5&&Math.abs(ai.offset-other.offset)<2.25)
        ai.offset=clamp(other.offset+(ai.offset>other.offset?2.25:-2.25),-7.5,7.5);
    }
    const gap=wrap(ai.s-p.s+track.length/2,track.length)-track.length/2;
    if(Math.abs(gap)<4.51&&Math.abs(ai.offset-p.offset)<2.17){
      const side=ai.offset>=p.offset?1:-1;
      if(gap>3.5&&p.speed>ai.speed+3){
        p.speed=ai.speed*.92;
        beep(90,.11,.28);r.hit=.15;
      }
      if(Math.abs(gap)<3.6){
        const delta=(2.18-Math.abs(ai.offset-p.offset))*.5;
        ai.offset=clamp(ai.offset+side*delta,-7.77,7.77);
        p.offset=clamp(p.offset-side*delta,-7.87,7.87);
      }
    }
  }
  r.rank=1+r.grid.filter(ai=>ai.s>p.s).length;
  if(prev<0&&p.s>=0)r.lapStart=r.time;
  if(p.s>=r.lap*track.length){
    r.laps.push(r.time-r.lapStart);r.lapStart=r.time;
    if(r.lap===settings.laps){finish();return}
    r.lap++;r.notice='Lap '+r.lap+'   /   '+clockText(r.laps.at(-1));r.until=r.time+2.4;beep(750,.28);
  }
}
function drawMap(){
  const c=$('map').getContext('2d'),t=race.track;
  c.clearRect(0,0,450,320);c.lineJoin='round';
  const path=t.outline??=new Path2D(t.path);
  c.strokeStyle='#050810c9';c.lineWidth=24;c.stroke(path);
  c.strokeStyle='#edf5ffdc';c.lineWidth=10;c.stroke(path);
  const [startX,startY]=t.project(t.samples[0]);
  c.fillStyle='#fff';c.fillRect(startX-21,startY-4,42,8);
  for(const a of race.grid.slice().reverse()){
    const [x,y]=t.project(t.frame(a.s).p),player=a===race.player;
    c.fillStyle=player?'#ffcf00':'#ff4c68';c.strokeStyle='#121827';c.lineWidth=4;
    c.beginPath();c.arc(x,y,player?16:10,0,7);c.fill();c.stroke();
  }
}
function raceFrame(dt){
  const r=race,p=r.player,t=r.track;
  let remaining=dt;
  while(remaining>0 && mode==='race'){
    const h=Math.min(1/100,remaining);step(h);remaining-=h;
  }
  for(const a of r.grid){
    const {p:center,right,yaw}=t.frame(a.s),m=a.model;
    m.root.position.copy(center).addScaledVector(right,a.offset);
    m.root.rotation.y=yaw-a.steer*.14;
    m.body.rotation.z=a.steer*.021;
    for(const {hub,wheel,front} of m.wheels){
      wheel.rotation.x=-a.s/tireRadius;
      if(front)hub.rotation.y=-a.steer*.18;
    }
    m.root.updateMatrixWorld();
    m.flames.visible=a===p&&r.active;
    if(m.flames.visible)m.flames.scale.z=1+.045*Math.sin(r.time*47);
    const braking=a===p&&input('ArrowDown','KeyS');
    m.tail.color.set(braking?0xff9681:0xff1426);
    m.brakeGlow.opacity=braking?1:.5;
    m.reflection.opacity=(braking?.56:.26)+r.wet*.4;
  }
  const speed=Math.round(p.speed*3.6),gear=clamp(Math.floor(speed/48)+1,1,6);
  const {p:center,dir,right}=t.frame(p.s);
  const portrait=camera.aspect<1;
  camera.position.copy(center).addScaledVector(dir,portrait?-10.5:-7.85).addScaledVector(right,p.offset*.94);
  camera.position.y=portrait?4.8:3.29;
  camera.position.y+=r.hit*(Math.random()-.5)*.9;
  const look=t.frame(p.s+13).p.addScaledVector(right,p.offset*.77);
  look.y=.27;camera.lookAt(look);
  camera.rotateZ(-p.steer*.018);
  camera.fov=mix(camera.fov,58+speed*.026+(r.active?8:0)+(portrait?12:0),dt?1-Math.exp(-dt*6):1);
  camera.updateProjectionMatrix();
  weatherFrame(r);
  renderer.render(scene,camera);
  drawMap();
  $('speed').textContent=String(speed).padStart(3,'0');
  $('gear').textContent=gear;
  $('charge').style.width=r.boost*100+'%';
  $('charge').className=r.depleted?'empty':'';
  $('position').innerHTML=r.rank+'<i>/6</i>';
  $('lap').innerHTML=r.lap+'<i>/'+settings.laps+'</i>';
  $('timer').textContent=clockText(r.time);
  $('count').textContent=r.time<0?Math.min(3,Math.ceil(-r.time)):r.time<.83?'GO!':'';
  $('guide').hidden=r.time>4||speed>39;
  const k=Math.abs(t.bend(p.s+60,38));
  $('alert').textContent=r.time<=0?'':r.time<r.until?r.notice:k>.009&&speed>204?'Brake':r.active?'Nitro':'';
  const condition=conditions[settings.weather|| (r.rain>.68?5:r.rain>.12?2:r.cloud>.38?3:1)];
  const weather=condition.label==='Clear'?['Clear night','Sunset','Clear','Clear'][settings.city]:condition.label;
  if($('weather').dataset.weather!==weather){
    $('weather').dataset.weather=weather;
    $('weather').innerHTML=icon(weather==='Clear night'?'moon':condition.icon)+weather;
  }
  if(mode==='race'&&audio&&settings.sound){
    const now=audio.currentTime;
    motor.frequency.setTargetAtTime(39+(speed-(gear-1)*48)*.88+gear*7,now,.08);
    volume.gain.setTargetAtTime(.08+(input('KeyW','ArrowUp')?.11:.02),now,.06);
    noise.gain.setTargetAtTime(r.rain*.054+speed*.00008+(r.active?.055:0),now,.14);
  }
}
let lastFrame=0,turn=2.36,drag=null;
function frame(now){
  const dt=clamp((now-lastFrame)/1000,0,.12);lastFrame=now;
  if(mode==='race')raceFrame(dt);
  if(mode==='garage'&&garageCar){
    if(!drag)turn+=dt*.17;
    studioFrame(turn);
  }
  requestAnimationFrame(frame);
}
window.addEventListener('blur',()=>{clearInput();pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
