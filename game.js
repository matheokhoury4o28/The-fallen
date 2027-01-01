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
  const stats=document.querySelector('.stats');
  for(const [id,label] of [['stone','🪨'],['hides','🦴'],['meat','🍖']]){const span=document.createElement('span');span.innerHTML=label+' <b id="'+id+'">0</b>';stats.appendChild(span);}
  const TILE = 64;
  let vw = innerWidth, vh = innerHeight, dpr = 1, lastTime = 0, messageTimer;
  const keys = {};
  const state = {
    coins: 0, wood: 0, fish: 0, seeds: 3, stone: 0, hides: 0, meat: 0, level: 1,
    camera: {x:0,y:0,zoom:1},
    player: {x:0,y:0,dir:0,walk:0},
    joystick: {x:0,y:0,active:false,pointer:null},
    tiles: new Set(), bridges: new Set(), expansions: {east:false,south:false}, crops: [], objects: [], actionKey: '', work: null,
    saveKey: 'theFallenSaveV1'
  };
  const tileKey = (x,y) => `${x},${y}`;
  const hasTile = (x,y) => state.tiles.has(tileKey(x,y));
  const setTile = (x,y) => state.tiles.add(tileKey(x,y));
  function save() {
    try { localStorage.setItem(state.saveKey, JSON.stringify({
      coins:state.coins,wood:state.wood,fish:state.fish,seeds:state.seeds,stone:state.stone,hides:state.hides,meat:state.meat,level:state.level,
      tiles:[...state.tiles], bridges:[...state.bridges], expansions:state.expansions, crops:state.crops, player:{x:state.player.x,y:state.player.y}
    })); } catch(e) {}
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(state.saveKey) || 'null');
      if (!s) return false;
      Object.assign(state,{coins:s.coins||0,wood:s.wood||0,fish:s.fish||0,seeds:s.seeds??3,stone:s.stone||0,hides:s.hides||0,meat:s.meat||0,level:s.level||1});
      // Keep the designed starter island. Old versions used random expansion, so old extra tiles are not reused.
      state.tiles = new Set();
      for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)setTile(x,y);
      state.expansions = {east:!!s.expansions?.east,south:!!s.expansions?.south};
      state.bridges = new Set(Array.isArray(s.bridges)?s.bridges:[]);
      state.crops = Array.isArray(s.crops)?s.crops:[];
      if (s.player) Object.assign(state.player,s.player);
      // Rebuild each purchased island in its exact, authored location.
      if(state.expansions.east) unlockIsland('east',false);
      if(state.expansions.south) unlockIsland('south',false);
      return true;
    } catch(e) { return false; }
  }
  function initWorld() {
    for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)setTile(x,y);
    const loaded=load();
    state.objects=[];
    // Island 1: wood, crops, fishing and the starter trader.
    addObject('tree',-1,0); addObject('tree',0,-1);
    addObject('farm',0,1); addObject('fish',1,0);
    addObject('seller',-1,1); addObject('eastGate',1,1); addObject('southGate',-1,-1);
    // Rebuild purchased islands at fixed locations, never as random land tiles.
    if(state.expansions.east) buildIsland('east');
    if(state.expansions.south) buildIsland('south');
    if(!loaded){state.player.x=0;state.player.y=0.15;}
  }
  function addObject(type,tx,ty){ if(!state.objects.some(o=>o.type===type&&o.x===tx*TILE&&o.y===ty*TILE))state.objects.push({type,x:tx*TILE,y:ty*TILE,used:0}); }
  function buildIsland(which){
    if(which==='east'){
      [[2,0],[3,0]].forEach(([x,y])=>state.bridges.add(tileKey(x,y)));
      for(let y=-1;y<=1;y++)for(let x=4;x<=6;x++)setTile(x,y);
      // Island 2 is a dedicated rocky quarry with its own stone merchant.
      addObject('rock',4,-1);addObject('rock',5,0);addObject('rock',6,1);addObject('rock',4,1);addObject('stoneShop',6,-1);
    } else if(which==='south'){
      [[0,2],[0,3]].forEach(([x,y])=>state.bridges.add(tileKey(x,y)));
      for(let y=4;y<=6;y++)for(let x=-1;x<=1;x++)setTile(x,y);
      // Island 3 is a wildlife island with animal materials and its own trader.
      addObject('animal',-1,4);addObject('animal',1,4);addObject('animal',0,5);addObject('animalShop',1,6);
    }
  }
  function unlockIsland(which,announce=true){
    if(which==='east')state.expansions.east=true;
    else if(which==='south')state.expansions.south=true;
    buildIsland(which);
    state.level=1+(state.expansions.east?1:0)+(state.expansions.south?1:0);
    if(announce){say(which==='east'?'Stone island purchased! Cross the bridge to reach the quarry and stone shop.':'Wildlife island purchased! Cross the bridge to find animals and the materials shop.');updateUI();save();lastActionSignature='';renderActions();}
  }
  function isWalkable(tx,ty){return hasTile(tx,ty)||state.bridges.has(tileKey(tx,ty));}
  function resize(){
    vw=innerWidth;vh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.floor(vw*dpr);canvas.height=Math.floor(vh*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ui.joystick.style.display = (('ontouchstart' in window)||navigator.maxTouchPoints>0) ? 'block' : 'none';
  }
  addEventListener('resize',resize); resize(); initWorld();
  function say(text){
    ui.message.textContent=text;ui.message.classList.add('show');
    clearTimeout(messageTimer);messageTimer=setTimeout(()=>ui.message.classList.remove('show'),2200);
  }
  function updateUI(){
    ui.coins.textContent=state.coins;ui.wood.textContent=state.wood;
    ui.fish.textContent=state.fish;ui.seeds.textContent=state.seeds;
    for(const id of ['stone','hides','meat']){const el=document.getElementById(id);if(el)el.textContent=state[id];}
  }
  function worldToScreen(x,y){
    const z=state.camera.zoom;
    return {x:vw/2+(x-state.camera.x)*z,y:vh/2+(y-state.camera.y)*z};
  }
  function roundRect(x,y,w,h,r,fill,stroke){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function drawOcean(t){
    const sea=ctx.createLinearGradient(0,0,vw,vh);sea.addColorStop(0,'#176f91');sea.addColorStop(.52,'#299fba');sea.addColorStop(1,'#145c7d');ctx.fillStyle=sea;ctx.fillRect(0,0,vw,vh);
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
    // sand rim, grass center, subtle square edges
    roundRect(p.x-s/2,p.y-s/2,s,s,7*z,'#d9c18a','#a68e5f');
    roundRect(p.x-s/2+4*z,p.y-s/2+4*z,s-8*z,s-8*z,5*z,'#6cae69','#4b8b59');
    ctx.strokeStyle='rgba(255,255,255,.10)';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(p.x-s/2+8*z,p.y-s/2+16*z);ctx.lineTo(p.x+s/2-9*z,p.y-s/2+16*z);ctx.stroke();
    // layered grass, flowers, pebbles and softly lit tile edges
    ctx.fillStyle='#3f8e55';for(let i=0;i<8;i++){const gx=p.x+((i*19+tx*7+ty*3)%43-21)*z,gy=p.y+((i*23+tx*5+ty*11)%43-21)*z;ctx.beginPath();ctx.ellipse(gx,gy,1.5*z,3*z,.3,0,Math.PI*2);ctx.fill();}
    if((tx+ty)%3===0){ctx.fillStyle='#f5d77c';ctx.beginPath();ctx.arc(p.x+12*z,p.y-8*z,2*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff2bb';ctx.beginPath();ctx.arc(p.x+12*z,p.y-8*z,1*z,0,Math.PI*2);ctx.fill();}
    ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=2*z;ctx.strokeRect(p.x-s/2+3*z,p.y-s/2+3*z,s-6*z,s-6*z);
  }
  function drawBridge(tx,ty,t){
    const p=worldToScreen(tx*TILE,ty*TILE),z=state.camera.zoom,s=TILE*z;
    ctx.fillStyle='#76502f';ctx.fillRect(p.x-s*.34,p.y-s*.48,s*.68,s*.96);
    for(let i=-2;i<=2;i++){
      ctx.fillStyle=i%2?'#b8844c':'#c9975c';ctx.fillRect(p.x-s*.31,p.y+i*s*.17-s*.045,s*.62,s*.09);
      ctx.strokeStyle='#68452d';ctx.lineWidth=Math.max(1,z);ctx.strokeRect(p.x-s*.31,p.y+i*s*.17-s*.045,s*.62,s*.09);
    }
    ctx.fillStyle='#e4c58a';ctx.fillRect(p.x-s*.39,p.y-s*.48,s*.07,s*.96);ctx.fillRect(p.x+s*.32,p.y-s*.48,s*.07,s*.96);
  }
  function drawTree(o,t){
    const p=worldToScreen(o.x,o.y),z=state.camera.zoom;
    ctx.fillStyle='#6c482c';ctx.fillRect(p.x-5*z,p.y-5*z,10*z,22*z);
    ctx.fillStyle='rgba(15,45,35,.22)';ctx.beginPath();ctx.ellipse(p.x+3*z,p.y+9*z,20*z,7*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#1d5a3d';ctx.beginPath();ctx.arc(p.x,p.y-13*z,20*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#39865a';ctx.beginPath();ctx.arc(p.x-8*z,p.y-18*z,12*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#65a765';ctx.beginPath();ctx.arc(p.x+6*z,p.y-20*z,9*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#7fbd70';ctx.beginPath();ctx.arc(p.x-4*z,p.y-25*z,6*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f3e4a1';ctx.beginPath();ctx.arc(p.x+5*z,p.y-26*z,2*z,0,Math.PI*2);ctx.fill();
  }
  function drawObject(o,t){
    const p=worldToScreen(o.x,o.y),z=state.camera.zoom;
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
    } else if(o.type==='eastGate'||o.type==='southGate'){
      ctx.fillStyle='#70482d';ctx.fillRect(p.x-3*z,p.y-7*z,6*z,22*z);
      roundRect(p.x-15*z,p.y-24*z,30*z,19*z,3*z,o.type==='eastGate'?'#d7b66a':'#c79a57','#68472c');
      ctx.fillStyle='#4b3726';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText(o.type==='eastGate'?'QUARRY':'WILDLIFE',p.x,p.y-12*z);
    } else if(o.type==='rock'){
      ctx.fillStyle='rgba(15,34,42,.2)';ctx.beginPath();ctx.ellipse(p.x,p.y+9*z,18*z,6*z,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#647c83';ctx.beginPath();ctx.moveTo(p.x-17*z,p.y+9*z);ctx.lineTo(p.x-13*z,p.y-7*z);ctx.lineTo(p.x-3*z,p.y-17*z);ctx.lineTo(p.x+8*z,p.y-12*z);ctx.lineTo(p.x+17*z,p.y+1*z);ctx.lineTo(p.x+12*z,p.y+11*z);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#b7c6bd';ctx.lineWidth=2*z;ctx.stroke();ctx.strokeStyle='#d6e0d7';ctx.lineWidth=1.5*z;ctx.beginPath();ctx.moveTo(p.x-9*z,p.y-5*z);ctx.lineTo(p.x-3*z,p.y-12*z);ctx.stroke();
    } else if(o.type==='animal'){
      const bob=Math.sin(t*.004+o.x)*1.5*z;ctx.fillStyle='rgba(15,34,25,.23)';ctx.beginPath();ctx.ellipse(p.x,p.y+9*z,17*z,6*z,0,0,Math.PI*2);ctx.fill();
      // Friendly island deer: body, legs, head and antlers.
      ctx.fillStyle='#a9794d';ctx.beginPath();ctx.ellipse(p.x,p.y-2*z+bob,13*z,8*z,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#805536';ctx.lineWidth=3*z;ctx.beginPath();ctx.moveTo(p.x-7*z,p.y+2*z);ctx.lineTo(p.x-8*z,p.y+10*z);ctx.moveTo(p.x+6*z,p.y+2*z);ctx.lineTo(p.x+7*z,p.y+10*z);ctx.stroke();
      ctx.fillStyle='#c08c5d';ctx.beginPath();ctx.ellipse(p.x+11*z,p.y-9*z+bob,6*z,7*z,.25,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f1d4ad';ctx.beginPath();ctx.ellipse(p.x+14*z,p.y-6*z+bob,3*z,2*z,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#e3c79c';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(p.x+9*z,p.y-15*z+bob);ctx.lineTo(p.x+7*z,p.y-21*z+bob);ctx.lineTo(p.x+4*z,p.y-23*z+bob);ctx.moveTo(p.x+10*z,p.y-15*z+bob);ctx.lineTo(p.x+13*z,p.y-21*z+bob);ctx.lineTo(p.x+16*z,p.y-22*z+bob);ctx.stroke();
    } else if(o.type==='stoneShop'||o.type==='animalShop'){
      roundRect(p.x-19*z,p.y-13*z,38*z,26*z,4*z,o.type==='stoneShop'?'#687b80':'#8b6744','#403b35');
      ctx.fillStyle=o.type==='stoneShop'?'#9eb2b6':'#d8b878';ctx.beginPath();ctx.moveTo(p.x-23*z,p.y-13*z);ctx.lineTo(p.x,p.y-28*z);ctx.lineTo(p.x+23*z,p.y-13*z);ctx.closePath();ctx.fill();
      ctx.fillStyle='#f8e8bc';ctx.font=`bold ${8*z}px system-ui`;ctx.textAlign='center';ctx.fillText(o.type==='stoneShop'?'QUARRY':'WILDLIFE',p.x,p.y-17*z);
      ctx.fillStyle='#3b2c24';ctx.fillRect(p.x-4*z,p.y-2*z,8*z,15*z);
    }
  }
  function drawPlayer(t){
    const p=worldToScreen(state.player.x,state.player.y),z=state.camera.zoom;
    const moving=Math.abs(state.joystick.x)+Math.abs(state.joystick.y)>0.12 || keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||keys.w||keys.a||keys.s||keys.d;
    const phase=t*.014,walk=moving?Math.sin(phase):0,bob=moving?Math.abs(Math.cos(phase))*1.8*z:0;
    const working=state.work&&state.work.action, swing=working?Math.sin(t*.025)*.8:0;
    const face= Math.cos(state.player.dir||0)>=0?1:-1;
    // Ground shadow and a more readable, layered character silhouette.
    ctx.fillStyle='rgba(12,43,42,.30)';ctx.beginPath();ctx.ellipse(p.x,p.y+14*z,13*z,5*z,0,0,Math.PI*2);ctx.fill();
    // Feet and legs
    ctx.strokeStyle='#583d2d';ctx.lineWidth=5*z;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(p.x-4*z,p.y+3*z+bob);ctx.lineTo(p.x-5*z+walk*4*z,p.y+12*z);
    ctx.moveTo(p.x+4*z,p.y+3*z+bob);ctx.lineTo(p.x+5*z-walk*4*z,p.y+12*z);ctx.stroke();
    // Shorts with a belt
    roundRect(p.x-8*z,p.y-2*z+bob,16*z,9*z,3*z,'#4265a1','#263e6d');
    ctx.fillStyle='#e5c06a';ctx.fillRect(p.x-7*z,p.y-1*z+bob,14*z,2*z);
    // Arms animate differently while working
    ctx.strokeStyle='#bd8057';ctx.lineWidth=4.5*z;
    ctx.beginPath();ctx.moveTo(p.x-6*z,p.y-11*z+bob);ctx.lineTo(p.x-10*z+walk*3*z,p.y-3*z+bob);
    ctx.moveTo(p.x+6*z,p.y-11*z+bob);
    if(working)ctx.lineTo(p.x+face*(9+swing*7)*z,p.y-8*z+bob+swing*5*z);else ctx.lineTo(p.x+10*z-walk*3*z,p.y-3*z+bob);
    ctx.stroke();
    // Torso, neck, head, hair and face
    roundRect(p.x-7*z,p.y-16*z+bob,14*z,17*z,5*z,'#b9784f','#8a573b');
    ctx.fillStyle='#d99b70';ctx.beginPath();ctx.ellipse(p.x,p.y-21*z+bob,7*z,8*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#392720';ctx.beginPath();ctx.arc(p.x,p.y-24*z+bob,7*z,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillRect(p.x-7*z,p.y-24*z+bob,4*z,4*z);
    ctx.fillStyle='#fff2d6';ctx.beginPath();ctx.arc(p.x+face*2.5*z,p.y-21*z+bob,1.2*z,0,Math.PI*2);ctx.fill();
    // Crown becomes more ornate as the king's level rises
    ctx.fillStyle='#e9bd48';ctx.fillRect(p.x-7*z,p.y-31*z+bob,14*z,3*z);
    ctx.beginPath();ctx.moveTo(p.x-7*z,p.y-30*z+bob);ctx.lineTo(p.x-6*z,p.y-36*z+bob);ctx.lineTo(p.x-2*z,p.y-32*z+bob);ctx.lineTo(p.x+1*z,p.y-37*z+bob);ctx.lineTo(p.x+4*z,p.y-32*z+bob);ctx.lineTo(p.x+7*z,p.y-35*z+bob);ctx.lineTo(p.x+7*z,p.y-30*z+bob);ctx.closePath();ctx.fill();
    if(state.level>1){ctx.fillStyle='#fff0a0';ctx.beginPath();ctx.arc(p.x,p.y-33*z+bob,1.5*z,0,Math.PI*2);ctx.fill();}
    // Timed work progress appears over the king.
    if(state.work){const w=34*z,ratio=Math.max(0,1-state.work.remaining/state.work.total);ctx.fillStyle='#15343b';ctx.fillRect(p.x-w/2,p.y-47*z,w,5*z);ctx.fillStyle='#f5d56a';ctx.fillRect(p.x-w/2,p.y-47*z,w*ratio,5*z);}
  }
  function nearbyObject(){
    let best=null,dist=Infinity;
    for(const o of state.objects){const d=Math.hypot(state.player.x-o.x,state.player.y-o.y);if(d<dist){dist=d;best=o;}}
    return dist < 58 ? best : null;
  }
  let lastActionSignature = '';
  function renderActions(){
    const o=nearbyObject();
    if(state.work){
      const left=Math.max(0,state.work.remaining).toFixed(1);
      const sig='working:'+state.work.action+':'+Math.ceil(state.work.remaining*5);
      if(sig!==lastActionSignature){lastActionSignature=sig;ui.actions.innerHTML='';const b=document.createElement('button');b.className='action-btn';b.textContent=`⏳ Working… ${left}s`;b.disabled=true;b.style.opacity='.8';ui.actions.appendChild(b);ui.hint.textContent='Stay nearby until the work is finished';}
      return;
    }
    if(!o){if(lastActionSignature!=='none'){ui.actions.innerHTML='';ui.hint.textContent='Explore your island';state.actionKey='';lastActionSignature='none';}return;}
    const cropNow=state.crops.find(c=>c.x===o.x&&c.y===o.y);
    const signature=[o.type,cropNow?cropNow.grown?'grown':'growing':'empty',state.seeds,state.coins,state.wood,state.fish,state.expansions.east,state.expansions.south,state.stone,state.hides,state.meat].join(':');
    if(signature===lastActionSignature)return;lastActionSignature=signature;ui.actions.innerHTML='';
    let actions=[];
    if(o.type==='tree')actions=[['🪓 Chop wood · 3 sec','chop']];
    if(o.type==='fish')actions=[['🐟 Catch fish · 2 sec','fish']];
    if(o.type==='farm')actions=cropNow?(cropNow.grown?[['🌾 Harvest · 2 sec','harvest']]:[['🌱 Growing…','wait']]):state.seeds>0?[['🌱 Plant seed · 1 sec','plant']]:[['🌱 Buy seeds at trader','needseeds']];
    if(o.type==='seller')actions=[['🪙 Sell island goods','sell'],['🌱 Buy 3 seeds — 5 coins','buyseeds']];
    if(o.type==='stoneShop')actions=[['🪨 Sell stone · 5 coins each','sellStone'],['⛏️ Buy pickaxe upgrade · 20 coins','pickaxe']];
    if(o.type==='animalShop')actions=[['🦴 Sell hides and meat','sellAnimal'],['🧺 Buy animal supplies · 12 coins','animalSupplies']];
    if(o.type==='animal')actions=[['🦌 Gather materials · 4 sec','hunt']];
    if(o.type==='rock')actions=[['🪨 Mine stone · 3 sec','stone']];
    if(o.type==='eastGate')actions=state.expansions.east?[['🌉 Eastern island owned','owned']]:[['🏝️ Buy eastern island · 30 coins','buyEast']];
    if(o.type==='southGate')actions=state.expansions.south?[['🌉 Southern island owned','owned']]:[['🏝️ Buy southern island · 45 coins','buySouth']];
    ui.hint.textContent=({tree:'Tree nearby',fish:'Fishing spot nearby',farm:cropNow?(cropNow.grown?'Crops ready to harvest':'Crops are growing'):'Farm plot nearby',seller:'Starter island trader',rock:'Stone deposit',animal:'Wildlife nearby',stoneShop:'Quarry shop',animalShop:'Wildlife materials shop',eastGate:state.expansions.east?'Path to the eastern island':'Eastern island purchase marker',southGate:state.expansions.south?'Path to the southern island':'Southern island purchase marker'})[o.type];
    state.actionKey=actions[0]?.[1]||'';
    for(const [label,action] of actions){const b=document.createElement('button');b.className='action-btn';b.textContent=label;
      if((action==='buyseeds'&&state.coins<5)||(action==='buyEast'&&state.coins<30)||(action==='buySouth'&&state.coins<45)||action==='owned')b.style.opacity='.65';
      b.addEventListener('click',()=>doAction(action,o));ui.actions.appendChild(b);}
  }
  function doAction(action,o){
    if(state.work)return;
    const timed={chop:3.2,fish:2.4,plant:1.2,harvest:1.8,stone:2.8,hunt:4};
    if(timed[action]){state.work={action,target:{type:o.type,x:o.x,y:o.y},total:timed[action],remaining:timed[action]};state.player.action=action;lastActionSignature='';say(({chop:'Chopping wood…',fish:'Fishing…',plant:'Planting seed…',harvest:'Harvesting crops…',stone:'Mining stone…',hunt:'Gathering animal materials…'})[action]);renderActions();return;}
    if(action==='sell'){
      const earned=state.wood*3+state.fish*4+state.seeds*0;if(earned<=0)return say('Gather wood or fish before selling.');
      state.coins+=earned;state.wood=0;state.fish=0;say(`Sold your goods for ${earned} coins.`);
    }else if(action==='buyseeds'){
      if(state.coins<5)return say('You need 5 coins.');state.coins-=5;state.seeds+=3;say('Bought 3 seeds.');
    }else if(action==='buyEast'){
      if(state.coins<30)return say('You need 30 coins to buy the eastern island.');state.coins-=30;unlockIsland('east');return;
    }else if(action==='buySouth'){
      if(state.coins<45)return say('You need 45 coins to buy the southern island.');state.coins-=45;unlockIsland('south');return;
    }else if(action==='sellStone'){if(state.stone<=0)return say('Mine stone on this island first.');const earned=state.stone*5;state.coins+=earned;state.stone=0;say(`Sold stone for ${earned} coins.`);}
    else if(action==='pickaxe'){if(state.coins<20)return say('You need 20 coins for the pickaxe upgrade.');state.coins-=20;state.level++;say('Pickaxe upgraded! Stone gathering is now more rewarding.');}
    else if(action==='sellAnimal'){if(state.hides+state.meat<=0)return say('Gather animal materials first.');const earned=state.hides*4+state.meat*3;state.coins+=earned;state.hides=0;state.meat=0;say(`Sold animal materials for ${earned} coins.`);}
    else if(action==='animalSupplies'){if(state.coins<12)return say('You need 12 coins.');state.coins-=12;state.seeds+=2;say('Bought supplies: +2 seeds.');}
    else if(action==='needseeds')say('Visit the trader to buy seeds.');
    else if(action==='wait')say('The crop is still growing.');
    else if(action==='owned')say('This island is already yours.');
    updateUI();save();lastActionSignature='';renderActions();
  }
  function scheduleTreeRespawn(oldX,oldY){
    // Respawn only on the starter island, at a random free tree spot after a short regrowth delay.
    setTimeout(()=>{
      const candidates=[[-1,0],[1,-1],[0,-1],[-1,-1],[0,0],[1,0],[0,1],[-1,1],[1,1]]
        .filter(([tx,ty])=>!state.objects.some(o=>Math.hypot(o.x-tx*TILE,o.y-ty*TILE)<25));
      if(candidates.length){const [tx,ty]=candidates[Math.floor(Math.random()*candidates.length)];addObject('tree',tx,ty);say('A new tree has grown on the starter island.');save();lastActionSignature='';}
    },15000);
  }
  function finishWork(){
    const w=state.work;if(!w)return;const o=state.objects.find(v=>v.type===w.target.type&&v.x===w.target.x&&v.y===w.target.y);
    state.work=null;state.player.action='';
    if(!o){say('Work cancelled.');return;}
    if(w.action==='chop'){state.wood+=2;const oldX=o.x,oldY=o.y;state.objects=state.objects.filter(v=>v!==o);say('Tree chopped down: +2 wood. A new tree will grow elsewhere.');scheduleTreeRespawn(oldX,oldY);}
    else if(w.action==='fish'){state.fish+=1;say('Fishing complete: +1 fish.');}
    else if(w.action==='plant'){
      if(state.seeds<=0){say('You need seeds first.');return;}
      state.seeds--;state.crops.push({x:o.x,y:o.y,planted:Date.now(),grown:false});say('Seed planted. It will grow with time.');
      setTimeout(()=>{const c=state.crops.find(c=>c.x===o.x&&c.y===o.y);if(c){c.grown=true;save();lastActionSignature='';}},12000);
    }else if(w.action==='harvest'){
      const i=state.crops.findIndex(c=>c.x===o.x&&c.y===o.y&&c.grown);if(i>=0){state.crops.splice(i,1);state.seeds+=2;say('Harvest complete: +2 seeds.');}else say('The crop is not ready.');
    }else if(w.action==='stone'){state.stone+=1+(state.level>1?1:0);say(`Stone mined: +${1+(state.level>1?1:0)} stone.`);}
    else if(w.action==='hunt'){state.hides+=1;state.meat+=1;say('Animal materials gathered: +1 hide and +1 meat. The animal will return later.');const ax=o.x,ay=o.y;state.objects=state.objects.filter(v=>v!==o);setTimeout(()=>{if(state.expansions.south&&!state.objects.some(v=>v.type==='animal'&&v.x===ax&&v.y===ay))addObject('animal',ax/TILE,ay/TILE);save();lastActionSignature='';},18000);}
    updateUI();save();lastActionSignature='';renderActions();
  }
  function draw(t){
    drawOcean(t);
    const visible=[];
    for(const k of state.tiles){const [x,y]=k.split(',').map(Number);visible.push([x,y]);}
    visible.sort((a,b)=>a[1]-b[1]);
    visible.forEach(([x,y])=>drawTile(x,y));
    for(const k of state.bridges){const [x,y]=k.split(',').map(Number);drawBridge(x,y,t);}
    state.objects.forEach(o=>{if(isWalkable(Math.round(o.x/TILE),Math.round(o.y/TILE)))drawObject(o,t);});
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
    if(!isWalkable(tx,ty)){
      const dx=state.player.x,dy=state.player.y;
      const closest=[...state.tiles].map(k=>k.split(',').map(Number)).sort((a,b)=>Math.hypot(dx-a[0]*TILE,dy-a[1]*TILE)-Math.hypot(dx-b[0]*TILE,dy-b[1]*TILE))[0];
      if(closest){state.player.x+=(closest[0]*TILE-state.player.x)*Math.min(1,dt*8);state.player.y+=(closest[1]*TILE-state.player.y)*Math.min(1,dt*8);}
    }
    if(state.work){
      const target=state.work.target;
      if(Math.hypot(state.player.x-target.x,state.player.y-target.y)>78){state.work=null;state.player.action='';say('Work cancelled because you moved away.');lastActionSignature='';}
      else {state.work.remaining-=dt;if(state.work.remaining<=0)finishWork();}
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