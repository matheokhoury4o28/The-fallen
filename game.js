(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    coins: document.getElementById('coins'), wood: document.getElementById('wood'),
    fish: document.getElementById('fish'), seeds: document.getElementById('seeds'),
    hint: document.getElementById('hint'), actions: document.getElementById('action-area'),
    message: document.getElementById('message'), joystick: document.getElementById('joystick'),
    stick: document.getElementById('stick'), help: document.getElementById('help-panel')
  };
  const TILE = 64;
  let vw = innerWidth, vh = innerHeight, dpr = 1, lastTime = 0, messageTimer;
  const keys = {};
  const state = {
    coins: 0, wood: 0, fish: 0, seeds: 3, level: 1,
    camera: {x:0,y:0,zoom:1},
    player: {x:0,y:0,dir:0,walk:0},
    joystick: {x:0,y:0,active:false,pointer:null},
    tiles: new Set(), crops: [], objects: [], actionKey: '',
    saveKey: 'theFallenSaveV1'
  };
  const tileKey = (x,y) => `${x},${y}`;
  const hasTile = (x,y) => state.tiles.has(tileKey(x,y));
  const setTile = (x,y) => state.tiles.add(tileKey(x,y));
  function save() {
    try { localStorage.setItem(state.saveKey, JSON.stringify({
      coins:state.coins,wood:state.wood,fish:state.fish,seeds:state.seeds,level:state.level,
      tiles:[...state.tiles], crops:state.crops, player:{x:state.player.x,y:state.player.y}
    })); } catch(e) {}
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(state.saveKey) || 'null');
      if (!s) return false;
      Object.assign(state,{coins:s.coins||0,wood:s.wood||0,fish:s.fish||0,seeds:s.seeds??3,level:s.level||1});
      if (Array.isArray(s.tiles)) state.tiles = new Set(s.tiles);
      if (Array.isArray(s.crops)) state.crops = s.crops;
      if (s.player) Object.assign(state.player,s.player);
      return true;
    } catch(e) { return false; }
  }
  function initWorld() {
    // A small, cross-shaped starter island surrounded by ocean.
    [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([x,y])=>setTile(x,y));
    if (!load()) {
      state.objects = [];
      addObject('tree', -1, 0); addObject('tree', 1, -1);
      addObject('farm', 0, 1); addObject('fish', -1, 1);
      addObject('seller', 1, 0); addObject('rock', 0, -1);
      state.player.x = 0; state.player.y = 0.15;
    } else {
      addObject('tree', -1, 0); addObject('tree', 1, -1);
      addObject('farm', 0, 1); addObject('fish', -1, 1);
      addObject('seller', 1, 0); addObject('rock', 0, -1);
    }
  }
  function addObject(type,tx,ty){ state.objects.push({type,x:tx*TILE,y:ty*TILE,used:0}); }
  function resize(){
    vw=innerWidth;vh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.floor(vw*dpr);canvas.height=Math.floor(vh*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ui.joystick.style.display = 'block';
  }
  addEventListener('resize',resize); resize(); initWorld();
  function say(text){
    ui.message.textContent=text;ui.message.classList.add('show');
    clearTimeout(messageTimer);messageTimer=setTimeout(()=>ui.message.classList.remove('show'),2200);
  }
  function updateUI(){
    ui.coins.textContent=state.coins;ui.wood.textContent=state.wood;
    ui.fish.textContent=state.fish;ui.seeds.textContent=state.seeds;
  }
  function worldToScreen(x,y){
    const z=state.camera.zoom;
    return {x:vw/2+(x-state.camera.x)*z,y:vh/2+(y-state.camera.y)*z};
  }
  function roundRect(x,y,w,h,r,fill,stroke){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function drawOcean(t){
    ctx.fillStyle='#2995b0';ctx.fillRect(0,0,vw,vh);
    // Soft, drifting ocean highlights.
    for(let i=0;i<34;i++){
      const x=((i*137 + t*.012)%(vw+100))-50;
      const y=(i*83+Math.sin(t*.0006+i)*16)%(vh+30);
      ctx.strokeStyle='rgba(195,244,239,.13)';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+14,y-3,x+28,y);ctx.stroke();
    }
  }
  function drawTile(tx,ty){
    const p=worldToScreen(tx*TILE,ty*TILE),z=state.camera.zoom,s=TILE*z;
    // Layered sandy edge, richer grass and deterministic tile details.
    roundRect(p.x-s/2,p.y-s/2,s,s,7*z,'#d8bd7f','#a78c59');
    roundRect(p.x-s/2+3*z,p.y-s/2+3*z,s-6*z,s-6*z,5*z,'#75b96d','#4d9156');
    ctx.fillStyle='rgba(255,255,255,.10)';
    ctx.beginPath();ctx.ellipse(p.x-10*z,p.y-13*z,15*z,7*z,-.4,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(38,107,61,.38)';ctx.lineWidth=1*z;
    for(let i=0;i<7;i++){
      const gx=p.x+((((tx*17+i*11)%43)-21))*z;
      const gy=p.y+((((ty*19+i*7)%39)-19))*z;
      ctx.beginPath();ctx.moveTo(gx,gy+3*z);ctx.lineTo(gx+2*z,gy-2*z);ctx.lineTo(gx+4*z,gy+3*z);ctx.stroke();
    }
    // Tiny pebbles along the beach rim.
    ctx.fillStyle='#f0d8a0';
    for(let i=0;i<4;i++){
      const px=p.x+((((tx*13+i*17)%53)-26))*z;
      const py=p.y+((((ty*11+i*9)%53)-26))*z;
      if(Math.abs(px-p.x)>s*.37||Math.abs(py-p.y)>s*.37){
        ctx.beginPath();ctx.ellipse(px,py,2*z,1.3*z,.3,0,Math.PI*2);ctx.fill();
      }
    }
  }
  function drawTree(o,t){
    const p=worldToScreen(o.x,o.y),z=state.camera.zoom;
    // Ground shadow
    ctx.fillStyle='rgba(20,57,43,.24)';
    ctx.beginPath();ctx.ellipse(p.x+3*z,p.y+8*z,23*z,9*z,0,0,Math.PI*2);ctx.fill();
    // Trunk and branches
    ctx.fillStyle='#684126';ctx.fillRect(p.x-5*z,p.y-9*z,10*z,27*z);
    ctx.strokeStyle='#8a5b34';ctx.lineWidth=3*z;
    ctx.beginPath();ctx.moveTo(p.x,p.y-3*z);ctx.lineTo(p.x-10*z,p.y-15*z);ctx.moveTo(p.x,p.y-7*z);ctx.lineTo(p.x+10*z,p.y-17*z);ctx.stroke();
    // Multi-layered canopy for a fuller silhouette
    ctx.fillStyle='#205a3f';ctx.beginPath();ctx.arc(p.x,p.y-17*z,22*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#2d754b';ctx.beginPath();ctx.arc(p.x-10*z,p.y-19*z,14*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#398b56';ctx.beginPath();ctx.arc(p.x+9*z,p.y-22*z,14*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#55a760';ctx.beginPath();ctx.arc(p.x-2*z,p.y-29*z,12*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#7ac36c';ctx.beginPath();ctx.arc(p.x-7*z,p.y-30*z,5*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f3df8b';ctx.beginPath();ctx.arc(p.x+8*z,p.y-27*z,2*z,0,Math.PI*2);ctx.fill();
  }
  function drawObject(o,t){
    const p=worldToScreen(o.x,o.y),z=state.camera.zoom;
    if(o.type!=='tree'){
      ctx.fillStyle='rgba(18,54,48,.20)';
      ctx.beginPath();ctx.ellipse(p.x+2*z,p.y+10*z,20*z,6*z,0,0,Math.PI*2);ctx.fill();
    }
    if(o.type==='tree') return drawTree(o,t);
    if(o.type==='seller'){
      roundRect(p.x-16*z,p.y-11*z,32*z,22*z,4*z,'#9b6842','#5b402c');
      ctx.fillStyle='#e9c878';ctx.fillRect(p.x-18*z,p.y-14*z,36*z,7*z);
      ctx.fillStyle='#5c3f2b';ctx.fillRect(p.x-3*z,p.y-4*z,7*z,15*z);
      ctx.fillStyle='#fff0bc';ctx.font=`${10*z}px system-ui`;ctx.textAlign='center';ctx.fillText('SELL',p.x,p.y-20*z);
    } else if(o.type==='farm'){
      roundRect(p.x-19*z,p.y-14*z,38*z,28*z,3*z,'#865a35','#593c27');
      for(let i=0;i<3;i++){ctx.strokeStyle='#c79b60';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(p.x-15*z,p.y+(-7+i*7)*z);ctx.lineTo(p.x+15*z,p.y+(-7+i*7)*z);ctx.stroke();}
      const crop=state.crops.find(c=>c.x===o.x&&c.y===o.y);
      if(crop){ctx.fillStyle=crop.grown?'#f1d05c':'#5db75b';for(let i=0;i<(crop.grown?4:2);i++){ctx.beginPath();ctx.ellipse(p.x+(-8+i*5)*z,p.y-9*z-(i%2)*3*z,3*z,6*z,-.3,0,Math.PI*2);ctx.fill();}}
    } else if(o.type==='fish'){
      ctx.fillStyle='#1e789c';ctx.beginPath();ctx.ellipse(p.x,p.y,17*z,10*z,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#7bd5e6';ctx.beginPath();ctx.moveTo(p.x+12*z,p.y);ctx.lineTo(p.x+23*z,p.y-8*z);ctx.lineTo(p.x+23*z,p.y+8*z);ctx.closePath();ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x-7*z,p.y-2*z,2*z,0,Math.PI*2);ctx.fill();
    } else if(o.type==='rock'){
      ctx.fillStyle='#7f9290';ctx.beginPath();ctx.moveTo(p.x-15*z,p.y+9*z);ctx.lineTo(p.x-10*z,p.y-8*z);ctx.lineTo(p.x+2*z,p.y-15*z);ctx.lineTo(p.x+15*z,p.y-4*z);ctx.lineTo(p.x+13*z,p.y+10*z);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#b7c6bd';ctx.lineWidth=2*z;ctx.stroke();
    }
  }
  function drawPlayer(t){
    const p=worldToScreen(state.player.x,state.player.y),z=state.camera.zoom;
    const moving=Math.abs(state.joystick.x)+Math.abs(state.joystick.y)>0.12 ||
      keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||keys.w||keys.a||keys.s||keys.d;
    const phase=moving ? t*.014 : 0;
    const swing=moving ? Math.sin(phase) : 0;
    const opposite=moving ? Math.sin(phase+Math.PI) : 0;
    const bob=moving ? Math.abs(Math.sin(phase))*2.3*z : Math.sin(t*.002)*.45*z;
    const dir=state.player.dir||0;
    const faceX=Math.cos(dir), faceY=Math.sin(dir);
    // Shadow stays on the ground while the body bounces.
    ctx.fillStyle='rgba(17,52,49,.32)';
    ctx.beginPath();ctx.ellipse(p.x,p.y+13*z,14*z,5*z,0,0,Math.PI*2);ctx.fill();
    // Back arm swings opposite to the front arm.
    ctx.lineCap='round';
    ctx.strokeStyle='#a96c49';ctx.lineWidth=4.5*z;
    ctx.beginPath();
    ctx.moveTo(p.x-7*z,p.y-10*z+bob);
    ctx.lineTo(p.x-10*z+opposite*5*z,p.y-2*z+bob+Math.abs(opposite)*2*z);
    ctx.moveTo(p.x+7*z,p.y-10*z+bob);
    ctx.lineTo(p.x+10*z+swing*5*z,p.y-2*z+bob+Math.abs(swing)*2*z);
    ctx.stroke();
    // Legs clearly alternate in a walk cycle.
    ctx.strokeStyle='#6d4831';ctx.lineWidth=5.5*z;
    ctx.beginPath();
    ctx.moveTo(p.x-4*z,p.y+1*z+bob);
    ctx.lineTo(p.x-5*z+swing*7*z,p.y+11*z-Math.abs(swing)*1.8*z);
    ctx.moveTo(p.x+4*z,p.y+1*z+bob);
    ctx.lineTo(p.x+5*z+opposite*7*z,p.y+11*z-Math.abs(opposite)*1.8*z);
    ctx.stroke();
    // Shorts and waistband
    roundRect(p.x-8*z,p.y-2*z+bob,16*z,9*z,3*z,'#315d9a','#233f70');
    ctx.fillStyle='#e6d9ad';ctx.fillRect(p.x-7*z,p.y-2*z+bob,14*z,2*z);
    // Bare torso, slightly broader at higher levels.
    const bodyW=(state.level>3?9:7)*z, bodyH=(state.level>5?18:16)*z;
    roundRect(p.x-bodyW,p.y-17*z+bob,bodyW*2,bodyH,5*z,'#b97750','#8e573d');
    ctx.fillStyle='#d38d61';
    ctx.beginPath();ctx.ellipse(p.x-3*z,p.y-12*z+bob,2*z,5*z,-.25,0,Math.PI*2);ctx.fill();
    // Neck and head
    ctx.fillStyle='#b97750';ctx.fillRect(p.x-3*z,p.y-21*z+bob,6*z,6*z);
    ctx.fillStyle='#d99b70';ctx.beginPath();ctx.arc(p.x,p.y-24*z+bob,7.5*z,0,Math.PI*2);ctx.fill();
    // Hair and face direction change with movement direction.
    ctx.fillStyle='#38251f';
    ctx.beginPath();ctx.arc(p.x,p.y-27*z+bob,7.7*z,Math.PI,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(p.x-5*z,p.y-25*z+bob,3*z,4*z,-.3,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='#4b3024';ctx.fillRect(p.x-7*z,p.y-24*z+bob,14*z,2*z);
    if(faceY < -.45){
      // Looking north: hair covers most of the face.
      ctx.fillStyle='#38251f';ctx.beginPath();ctx.arc(p.x,p.y-25*z+bob,7*z,Math.PI,Math.PI*2);ctx.fill();
    } else {
      const eyeX=faceX>.35?3*z:faceX<-.35?-3*z:2*z;
      ctx.fillStyle='#2b211d';ctx.beginPath();ctx.arc(p.x+eyeX,p.y-23*z+bob,1.2*z,0,Math.PI*2);ctx.fill();
    }
    if(state.level>1){
      ctx.strokeStyle='#f5d66b';ctx.lineWidth=2.2*z;
      ctx.beginPath();ctx.arc(p.x,p.y-24*z+bob,9*z,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
    }
  }
  function nearbyObject(){
    let best=null,dist=Infinity;
    for(const o of state.objects){const d=Math.hypot(state.player.x-o.x,state.player.y-o.y);if(d<dist){dist=d;best=o;}}
    return dist < 58 ? best : null;
  }
  let lastActionSignature = '';
  function renderActions(){
    const o=nearbyObject();
    if(!o){
      if(lastActionSignature!=='none'){ui.actions.innerHTML='';ui.hint.textContent='Explore your island';state.actionKey='';lastActionSignature='none';}
      return;
    }
    const cropNow=state.crops.find(c=>c.x===o.x&&c.y===o.y);
    const signature=[o.type, cropNow?cropNow.grown?'grown':'growing':'empty',state.seeds,state.coins,state.wood,state.fish].join(':');
    if(signature===lastActionSignature)return;
    lastActionSignature=signature;
    ui.actions.innerHTML='';
    const crop=cropNow;
    let actions=[];
    if(o.type==='tree') actions=[['🪓 Chop wood','chop']];
    if(o.type==='fish') actions=[['🐟 Catch fish','fish']];
    if(o.type==='farm') actions=crop?(crop.grown?[['🌾 Harvest','harvest']]:[['🌱 Growing…','wait']]):state.seeds>0?[['🌱 Plant seed','plant']]:[['🌱 Buy seeds at seller','needseeds']];
    if(o.type==='seller') actions=[['🪙 Sell resources','sell'],['🌱 Buy 3 seeds — 5 coins','buyseeds'],['🏝️ Expand island — 20 coins','expand']];
    if(o.type==='rock') actions=[['🪨 Gather stone','stone']];
    ui.hint.textContent=({tree:'A tree nearby',fish:'Fishing spot nearby',farm:crop?(crop.grown?'Your crops are ready!':'Your crops are growing'):'Farm plot nearby',seller:'Island trader nearby',rock:'A stone deposit nearby'})[o.type];
    state.actionKey=actions[0]?.[1]||'';
    for(const [label,action] of actions){
      const b=document.createElement('button');b.className='action-btn';b.textContent=label;
      if(action==='wait'||(action==='buyseeds'&&state.coins<5)||(action==='expand'&&state.coins<20))b.style.opacity='.65';
      b.addEventListener('click',()=>doAction(action,o));ui.actions.appendChild(b);
    }
  }
  function doAction(action,o){
    if(action==='chop'){state.wood+=2;o.used++;say('You collected 2 wood.');}
    else if(action==='fish'){state.fish+=1;say('You caught a fish!');}
    else if(action==='plant'){
      if(state.seeds<=0)return say('You need seeds first.');
      state.seeds--;state.crops.push({x:o.x,y:o.y,planted:Date.now(),grown:false});
      say('Seed planted. Give it time to grow.');
      setTimeout(()=>{const c=state.crops.find(c=>c.x===o.x&&c.y===o.y);if(c){c.grown=true;save();}},12000);
    } else if(action==='harvest'){
      const i=state.crops.findIndex(c=>c.x===o.x&&c.y===o.y&&c.grown);
      if(i>=0){state.crops.splice(i,1);state.seeds+=2;say('Harvest complete: +2 seeds.');}
    } else if(action==='sell'){
      const earned=state.wood*3+state.fish*4+state.crops.length*0;
      if(earned<=0)return say('Gather wood or fish before selling.');
      state.coins+=earned;state.wood=0;state.fish=0;say(`Sold your goods for ${earned} coins.`);
    } else if(action==='buyseeds'){
      if(state.coins<5)return say('You need 5 coins.');
      state.coins-=5;state.seeds+=3;say('Bought 3 seeds.');
    } else if(action==='expand'){
      if(state.coins<20)return say('You need 20 coins to expand.');
      const candidates=[];
      for(const k of state.tiles){const [x,y]=k.split(',').map(Number);[[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{if(!hasTile(x+dx,y+dy))candidates.push([x+dx,y+dy]);});}
      if(!candidates.length)return say('Your island has expanded a lot!');
      const [x,y]=candidates[Math.floor(Math.random()*candidates.length)];
      setTile(x,y);state.coins-=20;state.level=Math.floor(state.tiles.size/5)+1;
      say('New island tile added!'); 
    } else if(action==='stone'){state.coins+=1;say('You gathered stone and traded it for 1 coin.');}
    else if(action==='needseeds')say('Visit the trader to buy seeds.');
    else if(action==='wait')say('The crop is still growing.');
    updateUI();save();renderActions();
  }
  function draw(t){
    drawOcean(t);
    const visible=[];
    for(const k of state.tiles){const [x,y]=k.split(',').map(Number);visible.push([x,y]);}
    visible.sort((a,b)=>a[1]-b[1]);
    visible.forEach(([x,y])=>drawTile(x,y));
    state.objects.forEach(o=>{if(hasTile(Math.round(o.x/TILE),Math.round(o.y/TILE)))drawObject(o,t);});
    drawPlayer(t);
  }
  function update(dt,t){
    let x=state.joystick.x,y=state.joystick.y;
    if(keys.ArrowLeft||keys.a)x-=1;if(keys.ArrowRight||keys.d)x+=1;
    if(keys.ArrowUp||keys.w)y-=1;if(keys.ArrowDown||keys.s)y+=1;
    const mag=Math.hypot(x,y);if(mag>1){x/=mag;y/=mag;}
    const speed=145*dt;
    if(mag>.08){state.player.x+=x*speed;state.player.y+=y*speed;state.player.dir=Math.atan2(y,x);state.player.walk+=dt*10;}
    // Keep the king on owned land. Movement remains smooth, but he cannot wander into the sea.
    const tx=Math.round(state.player.x/TILE),ty=Math.round(state.player.y/TILE);
    if(!hasTile(tx,ty)){
      const dx=state.player.x,dy=state.player.y;
      const closest=[...state.tiles].map(k=>k.split(',').map(Number)).sort((a,b)=>Math.hypot(dx-a[0]*TILE,dy-a[1]*TILE)-Math.hypot(dx-b[0]*TILE,dy-b[1]*TILE))[0];
      if(closest){state.player.x+=(closest[0]*TILE-state.player.x)*Math.min(1,dt*8);state.player.y+=(closest[1]*TILE-state.player.y)*Math.min(1,dt*8);}
    }
    state.camera.x+=(state.player.x-state.camera.x)*Math.min(1,dt*5);
    state.camera.y+=(state.player.y-state.camera.y)*Math.min(1,dt*5);
  }
  function loop(t){
    const dt=Math.min((t-lastTime)/1000||0,.04);lastTime=t;
    update(dt,t);draw(t);renderActions();requestAnimationFrame(loop);
  }
  // Mobile joystick: pointer capture avoids losing control when the finger slides.
  function setStick(e){
    const r=ui.joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    const dx=e.clientX-cx,dy=e.clientY-cy,limit=r.width*.32,mag=Math.hypot(dx,dy)||1;
    const scale=Math.min(1,limit/mag);
    ui.joystick.style.setProperty('--unused','0');
    ui.stick.style.left=`calc(50% + ${dx*scale}px)`;
    ui.stick.style.top=`calc(50% + ${dy*scale}px)`;
    state.joystick.x=dx*scale/limit;state.joystick.y=dy*scale/limit;
  }
  ui.joystick.addEventListener('pointerdown',e=>{state.joystick.active=true;state.joystick.pointer=e.pointerId;ui.joystick.setPointerCapture(e.pointerId);setStick(e);});
  ui.joystick.addEventListener('pointermove',e=>{if(state.joystick.active&&e.pointerId===state.joystick.pointer)setStick(e);});
  function releaseStick(){state.joystick.active=false;state.joystick.pointer=null;state.joystick.x=0;state.joystick.y=0;ui.stick.style.left='50%';ui.stick.style.top='50%';}
  ui.joystick.addEventListener('pointerup',releaseStick);ui.joystick.addEventListener('pointercancel',releaseStick);ui.joystick.addEventListener('lostpointercapture',releaseStick);
  addEventListener('keydown',e=>{keys[e.key]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();});
  addEventListener('keyup',e=>{keys[e.key]=false;});
  document.getElementById('zoom-in').addEventListener('click',()=>state.camera.zoom=Math.min(1.7,state.camera.zoom+.15));
  document.getElementById('zoom-out').addEventListener('click',()=>state.camera.zoom=Math.max(.65,state.camera.zoom-.15));
  document.getElementById('help-btn').addEventListener('click',()=>ui.help.hidden=false);
  document.getElementById('close-help').addEventListener('click',()=>ui.help.hidden=true);
  setInterval(save,5000);updateUI();requestAnimationFrame(loop);
})();