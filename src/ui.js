'use strict';
const icons={
  dynamic:'<path d="M3 10a9 9 0 0 1 15-5l2 2M20 2v5h-5M21 14a9 9 0 0 1-15 5l-2-2m0 5v-5h5"/><circle cx="12" cy="12" r="3"/>',
  fog:'<path d="M2 12h20M4 16h12m3 0h2M2 20h5m3 0h10M5 8a4 4 0 0 1 4-3 5 5 0 0 1 9 3"/>',
  storm:'<path d="M5 16a5 5 0 0 1 1-10 7 7 0 0 1 13 3 4 4 0 0 1-1 7m-6-6-4 6h6l-4 6"/>',
  race:'<path d="M4 22V3M4 4c6-4 10 4 17 0v11c-7 4-11-4-17 0"/><path fill="currentColor" stroke="none" d="M4 4l6 .1v5.4L4 9zm6 5.5 6 1.2v5.5L10 15zm6-4.1L21 4v5l-5 1.7z"/>',
  car:'<path d="m3 10 2.8-5h12.4l2.8 5 1.1 2v6H20v2h-3v-2H7v2H4v-2H2v-6zm0 0h18M5 14h2m10 0h2M2 9h2m16 0h2"/>',
  track:'<path d="M4 19c-2-2-1-4 1-6l9-9c2-2 6-1 7 2 1 4-4 4-4 7 0 2 4 4 2 7-1 2-4 2-6 0l-2-2c-3-3-4 4-7 1Z"/>',
  sound:'<path d="M11 4 5 9H2v6h3l6 5zM15 8c2 2 2 6 0 8m3-11c4 3 4 11 0 14"/>',
  mute:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  gear:'<path d="m10 2-.6 2.4-2 .9L5 4.2 2.5 8.4l2 1.8v3.6l-2 1.8L5 20l2.5-1.2 2 .9L10 22h4l.6-2.4 2-.9L19 20l2.5-4.4-2-1.8v-3.6l2-1.8L19 4.2l-2.5 1.1-2-.9L14 2Z"/><circle cx="12" cy="12" r="3.5"/>',
  controls:'<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15.5h8"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>',go:'<path stroke-width="3.6" stroke-linecap="square" d="m3 5 7 7-7 7m10-14 7 7-7 7"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',pause:'<path stroke-width="5" d="M7 5v14M17 5v14"/>',
  moon:'<path d="M19 16a9 9 0 0 1-11-13 9 9 0 1 0 11 13Z"/>',
  rain:'<path d="M5 15a5 5 0 0 1 1-10 7 7 0 0 1 13 3 4 4 0 0 1 0 7M9 14l-2 5m7-5-3 7m7-4-2 4"/>',
  cloud:'<path d="M6 18a5 5 0 0 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8Z"/>',
  sun:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  bolt:'<path fill="currentColor" d="m15 2-12 12h8l-2 8 12-13h-8z"/>',
  gas:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="m10 6 4 0m-4 4h4m-4 4h4"/>',
  brake:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m7 9 0 6m5-6v6m5-6v6"/>'
};
function icon(id){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[id]+'</svg>'}
function tool(action,title,i=action){
  return '<button class="square" data-do="'+action+'" aria-label="'+title+'" title="'+title+'">'+icon(i)+'</button>';
}
function button(action,title,i,primary=false){
  return '<button class="button '+(primary?'primary':'')+'" data-do="'+action+'"><span>'+(i?icon(i):'')+title+icon(primary?'go':'arrow')+'</span></button>';
}
function home(){
  mode='menu';muteEngine();clearInput();race=null;drag=null;
  $('modal').close();$('view').style.display='';$('hud').hidden=true;
  document.body.className='home';$('menu').hidden=false;
  $('menu').innerHTML=`
    <div class="top-tools">${tool('sound',settings.sound?'Mute':'Unmute',settings.sound?'sound':'mute')}${document.fullscreenEnabled?tool('full','Full screen'):''}${tool('gear','Settings')}</div>
    <div class="stack">
      <h1><img src="assets/logo.svg" alt="Apex Rush"><span class="subtitle">World Circuit</span></h1>
      <nav>${button('race','Start Race','race',true)}${button('garage','Garage','car')}${button('circuits','Circuits','track')}</nav>
    </div>
    <footer>
      <button data-do="controls">${icon('controls')} Controls</button>
      <div class="selection">
        <button data-do="weather">${icon(conditions[settings.weather].icon)}<span><small>Weather</small>${conditions[settings.weather].label}</span></button>
        <button data-do="garage">${icon('car')}<span><small>Car</small>${cars[settings.car].name}</span></button>
        <button data-do="circuits">${icon('pin')}<span><small>Circuit</small>${cities[settings.city].name}</span></button>
      </div>
    </footer>`;
}
const modal=$('modal');
function panel(title,content,kind='',exit='close'){
  modal.className=kind;
  modal.innerHTML='<header><h2>'+title+'</h2>'+(exit?tool(exit,'Close','close'):'')+'</header>'+content;
  if(!modal.open)modal.showModal();
  if(modal.contains(document.activeElement))document.activeElement.blur();
}
let choice=0;
function circuits(){
  panel('Circuits','<div class="cities">'+cities.map((city,i)=>{
    const t=tracks[i];
    return `<button data-do="track-${i}" class="city ${choice===i?'selected':''}" style="--sky:#${city.sky[1].toString(16).padStart(6,'0')}">
        <small>${city.country}</small><h3>${city.name}</h3><div>${city.route}</div>
        <svg viewBox="0 0 450 320"><path d="${t.path}" stroke="currentColor" stroke-linejoin="round" fill="none" stroke-width="13"/><circle cx="${t.project(t.samples[0])[0]}" cy="${t.project(t.samples[0])[1]}" r="19" fill="var(--gold)"/></svg>
        <b>${(t.length/1000).toFixed(2)} km &nbsp; / &nbsp; ${city.level}</b>
        <p>${city.time}</p><small>Best lap</small>${clockText(settings.bests[t.recordKey])}</button>`;
  }).join('')+'</div>'+button('selectTrack','Select circuit','race',true),'wide');
}
function garage(){
  mode='garage';turn=2.36;
  document.body.className='showroom';
  const car=cars[choice];
  $('menu').innerHTML=`<div class="top-tools">${tool('home','Back to menu','close')}</div>
    <div class="garage-panel">
    <h2>Garage</h2>
    <small>${car.origin} &nbsp; / &nbsp; ${car.type}</small><h3>${car.name}</h3>
    <div class="stats">${[['Top speed',car.top/3.45,car.top+' km/h'],['Acceleration',car.acc,car.acc],['Handling',car.grip,car.grip]].map(([label,n,v])=>'<div>'+label+'<b>'+v+'</b><div class="meter"><div style="width:'+n+'%"></div></div></div>').join('')}</div>
    <div class="switch">${tool('prev','Previous car','arrow')}<span>0${choice+1} / 06</span>${tool('next','Next car','arrow')}</div>
    ${button('selectCar','Select car','car',true)}</div>
    <div class="drag">Drag to rotate</div>`;
  try{studio(choice);studioFrame(turn)}catch(e){graphicsError(e)}
}
function graphicsError(e){
  console.error(e);home();panel('3D unavailable','<p>The game needs WebGL 2. Enable hardware acceleration or try a different browser.</p>');
}
function controls(){
  panel('Controls', '<div class="rows">'+[['Accelerate','W','↑'],['Brake','S','↓'],['Steer','A D','← →'],['Nitro','Space','Shift'],['Pause / resume','Esc','P']].map(([title,k,k2])=>'<div>'+title+'<span><kbd>'+k+'</kbd> / <kbd>'+k2+'</kbd></span></div>').join('')+'</div><p>Hold the accelerator and steer into bends. Slow down before tight turns, especially in rain. Nitro recharges when released.</p>');
}
function preferences(){
  const row=(label,key,opts,index)=>'<div>'+label+'<button class="option" data-do="set-'+key+'">'+opts[index]+icon('arrow')+'</button></div>';
  panel('Settings','<div class="rows">'+row('Race length','laps',['1 lap','2 laps','3 laps'],settings.laps-1)+row('Rivals','difficulty',['Rookie','Sport','Pro'],settings.difficulty)+row('Weather','weather',conditions.map(w=>w.label),settings.weather)+row('Graphics','graphics',['Performance','High'],settings.graphics)+row('Sound','sound',['Off','On'],+settings.sound)+'</div>'+button('close','Done',null,true),'prefs');
}
let weatherOrigin;
function weatherMenu(){
  weatherOrigin=mode==='paused'?'paused':modal.open?'prefs':'menu';
  panel('Weather','<div class="weather-options">'+conditions.map((w,i)=>
    '<button aria-pressed="'+(i===settings.weather)+'" data-do="condition-'+i+'"><span class="preview" style="background-position:'+i*20+'% '+settings.city*100/3+'%"></span><b>'+icon(w.icon)+w.label+'</b><span>'+w.note+'</span></button>'
  ).join('')+'</div>','forecast','weatherBack');
}
function weatherBack(){
  if(weatherOrigin==='paused'){pauseMenu();return}
  if(weatherOrigin==='prefs'){home();preferences();return}
  home();
}
function pauseMenu(){
  const w=conditions[settings.weather];
  panel('Paused',button('resume','Resume',null,true)+button('weather','Weather · '+w.label,w.icon)+button('race','Restart','race')+button('home','Main menu'), 'pause','resume');
}
function results(best,record){
  panel('Race complete','<h3 class="gold">'+['','1st','2nd','3rd','4th','5th','6th'][race.rank]+' place</h3><p>'+cities[settings.city].name+' &nbsp; / &nbsp; '+cars[settings.car].name+'</p><div class="rows"><div>Total time<b>'+clockText(race.time)+'</b></div><div>'+(record?'New best lap':'Best lap')+'<b>'+clockText(best)+'</b></div></div>'+button('race','Race again','race',true)+button('home','Main menu'),'finish','home');
}
function act(action){
  enableAudio();
  if((action==='race'||action==='garage')&&!texturesReady){
    if(!$('loading').hidden)return;
    $('loading').hidden=false;
    loaded.then(()=>{$('loading').hidden=true;act(action)}).catch(()=>{
      $('loading').hidden=true;panel('Textures unavailable','<p>Reload the game to try again.</p>');
    });
    return;
  }
  if(action==='sound'||action==='set-sound'){
    settings.sound=!settings.sound;save();
    if(master)master.gain.value=settings.sound?.38:0;
    enableAudio();
  }
  beep();
  if(action==='weather'||action==='set-weather'){weatherMenu();return}
  if(action==='weatherBack'){weatherBack();return}
  if(action.startsWith('condition-')){
    settings.weather=Number(action.split('-')[1]);save();
    if(mode==='paused'){setConditions(race);raceFrame(0)}
    weatherBack();return;
  }
  if(action==='set-graphics'){settings.graphics=1-settings.graphics;save();preferences();return}
  if(action.startsWith('track-')){choice=Number(action.slice(-1));circuits();return}
  if(action.startsWith('set-')){
    const k=action.slice(4);
    if(k!=='sound')settings[k]=k==='laps'?settings.laps%3+1:(settings[k]+1)%3;
    save();preferences();return;
  }
  switch(action){
    case 'race':start();break;
    case 'close':modal.close();break;
    case 'home':case 'sound':home();break;
    case 'gear':preferences();break;
    case 'controls':controls();break;
    case 'resume':resume();break;
    case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});break;
    case 'garage':choice=settings.car;garage();break;
    case 'prev':case 'next':choice=wrap(choice+(action==='next'?1:-1),cars.length);garage();break;
    case 'circuits':choice=settings.city;circuits();break;
    case 'selectTrack':settings.city=choice;save();home();break;
    case 'selectCar':settings.car=choice;save();home();break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');
  if(b)act(b.dataset.do);
});
modal.oncancel=e=>{e.preventDefault();if(modal.className==='forecast')weatherBack();else if(mode==='paused')resume();else if(mode==='finish')home();else modal.close()};
$('pause').innerHTML=icon('pause');$('pause').onclick=pause;
window.addEventListener('keydown',e=>{
  const k=e.code;
  if(mode==='race'){
    e.preventDefault();
    if((k==='Escape'||k==='KeyP')&&!e.repeat)pause();
    else keys.add(k);
    return;
  }
  if(e.repeat)return;
  if(mode==='paused'&&k==='KeyP'){resume();return}
  if(modal.open){
    if(k==='Enter'&&!e.target.closest('button')){
      e.preventDefault();
      if(modal.className==='forecast')weatherBack();
      else if(modal.classList.contains('wide'))act('selectTrack');
      else if(mode==='paused')resume();
      else if(mode==='finish')home();
      else modal.close();
      return;
    }
    if(modal.classList.contains('wide')&&['ArrowLeft','ArrowRight'].includes(k)){
      e.preventDefault();choice=wrap(choice+(k==='ArrowLeft'?-1:1),cities.length);circuits();
    }
    return;
  }
  if(mode==='garage'){
    if(k==='Escape')home();
    if(k==='ArrowLeft'||k==='ArrowRight')act(k==='ArrowLeft'?'prev':'next');
  }
  if(k==='Enter'&&!e.target.closest('button'))act(mode==='garage'?'selectCar':'race');
});
window.addEventListener('keyup',e=>keys.delete(e.code));
$('touch').innerHTML=[['ArrowLeft','arrow','Left'],['ArrowRight','arrow','Right'],['Space','bolt','Nitro'],['ArrowDown','brake','Brake'],['ArrowUp','gas','Accelerate']].map(([key,i,label])=>'<button aria-label="'+label+'" data-key="'+key+'">'+icon(i)+'</button>').join('');
window.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-key]');
  if(b){e.preventDefault();held.set(e.pointerId,b.dataset.key);b.setPointerCapture(e.pointerId);b.classList.add('held')}
  if(mode==='garage'&&!e.target.closest('button'))drag={id:e.pointerId,x:e.clientX};
});
window.addEventListener('pointermove',e=>{
  if(drag?.id===e.pointerId){turn+=(e.clientX-drag.x)*.012;drag.x=e.clientX}
});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(evt,e=>{
  if(drag?.id===e.pointerId)drag=null;
  held.delete(e.pointerId);e.target.closest?.('[data-key]')?.classList.remove('held');
});
home();
requestAnimationFrame(frame);
