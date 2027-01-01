(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  // One local art atlas keeps the game easy to upload and works on GitHub Pages.
  const ART_NAMES = ['amber_ore','arch','berry_bush','cactus','campfire','chest','cottage','crystal','deer','dock','farm_patch','farm_tile','fence','fern','fish_barrel','fishing_net','flowers','grass_flowers','grass_rocks','king_back','king_front','king_side_left','king_side_right','king_walk_a','king_walk_b','lantern','logs','market','mushrooms','palm','rabbit','rock','sand_tile','shore_tile','snow_tile','soil_tile','stump','tree','volcanic_tile','wheat'];
  const ART_RECTS = {"amber_ore":{"x":0,"y":0,"w":139,"h":143},"arch":{"x":143,"y":0,"w":148,"h":132},"berry_bush":{"x":295,"y":0,"w":163,"h":128},"cactus":{"x":462,"y":0,"w":136,"h":178},"campfire":{"x":602,"y":0,"w":162,"h":125},"chest":{"x":768,"y":0,"w":151,"h":139},"cottage":{"x":0,"y":182,"w":169,"h":161},"crystal":{"x":173,"y":182,"w":145,"h":173},"deer":{"x":322,"y":182,"w":147,"h":221},"dock":{"x":473,"y":182,"w":176,"h":162},"farm_patch":{"x":653,"y":182,"w":171,"h":145},"farm_tile":{"x":828,"y":182,"w":180,"h":170},"fence":{"x":0,"y":407,"w":158,"h":112},"fern":{"x":162,"y":407,"w":162,"h":126},"fish_barrel":{"x":328,"y":407,"w":145,"h":135},"fishing_net":{"x":477,"y":407,"w":167,"h":155},"flowers":{"x":648,"y":407,"w":140,"h":119},"grass_flowers":{"x":792,"y":407,"w":180,"h":170},"grass_rocks":{"x":0,"y":581,"w":180,"h":170},"king_back":{"x":184,"y":581,"w":106,"h":257},"king_front":{"x":294,"y":581,"w":109,"h":259},"king_side_left":{"x":407,"y":581,"w":98,"h":253},"king_side_right":{"x":509,"y":581,"w":96,"h":253},"king_walk_a":{"x":609,"y":581,"w":108,"h":251},"king_walk_b":{"x":721,"y":581,"w":106,"h":251},"lantern":{"x":831,"y":581,"w":98,"h":128},"logs":{"x":0,"y":844,"w":159,"h":136},"market":{"x":163,"y":844,"w":174,"h":166},"mushrooms":{"x":341,"y":844,"w":160,"h":139},"palm":{"x":505,"y":844,"w":165,"h":194},"rabbit":{"x":674,"y":844,"w":116,"h":189},"rock":{"x":794,"y":844,"w":166,"h":163},"sand_tile":{"x":0,"y":1042,"w":180,"h":170},"shore_tile":{"x":184,"y":1042,"w":192,"h":170},"snow_tile":{"x":380,"y":1042,"w":180,"h":170},"soil_tile":{"x":564,"y":1042,"w":180,"h":170},"stump":{"x":748,"y":1042,"w":172,"h":136},"tree":{"x":0,"y":1216,"w":174,"h":193},"volcanic_tile":{"x":178,"y":1216,"w":180,"h":170},"wheat":{"x":362,"y":1216,"w":158,"h":130}};
  const artAtlas = new Image(); artAtlas.src = 'assets.png';
  const art = Object.fromEntries(ART_NAMES.map(name => [name, artAtlas]));
  function drawArt(name, x, y, w, h, flip=false) {
    const img = art[name], r = ART_RECTS[name];
    if (!img || !r || !img.complete || !img.naturalWidth) return false;
    ctx.save();
    if (flip) { ctx.translate(x+w/2,0); ctx.scale(-1,1); ctx.translate(-(x+w/2),0); }
    ctx.drawImage(img, r.x, r.y, r.w, r.h, x, y, w, h); ctx.restore(); return true;
  }
  const ui = {
    coins: document.getElementById('coins'), wood: document.getElementById('wood'),
    fish: document.getElementById('fish'), seeds: document.getElementById('seeds'),
    hint: document.getElementById('hint'), actions: document.getElementById('action-area'),
    message: document.getElementById('message'), joystick: document.getElementById('joystick'),
    stick: document.getElementById('stick'), help: document.getElementById('help-panel')
  };
  const stats=document.querySelector('.stats');
  for(const [id,label] of [['stone','🪨'],['hides','🦴'],['meat','🍖'],['crystals','💎'],['herbs','🌿'],['sand','🏜️'],['feathers','🪶'],['pearls','🦪'],['amber','🟠'],['ice','🧊']]){const span=document.createElement('span');span.innerHTML=label+' <b id="'+id+'">0</b>';stats.appendChild(span);}
  const TILE = 64;
  let vw = innerWidth, vh = innerHeight, dpr = 1, lastTime = 0, messageTimer;
  const keys = {};
  const state = {
    coins: 0, wood: 0, fish: 0, seeds: 3, stone: 0, hides: 0, meat: 0, crystals: 0, herbs: 0, sand: 0, feathers: 0, pearls: 0, amber: 0, ice: 0, level: 1, boat:false, gear:{axe:false,armor:false}, quests:{wood:false,travel:false,treasure:false,guardian:false}, legacy:{rebirths:0}, realms:{ashen:false,frozen:false,skies:false,eternal:false}, runStats:{wood:0,fish:0,harvests:0,rare:0,sold:0},
    camera: {x:0,y:0,zoom:1},
    player: {x:0,y:0,dir:0,walk:0},
    joystick: {x:0,y:0,active:false,pointer:null},
    tiles: new Set(), bridges: new Set(), expansions: {east:false,south:false,crystal:false,swamp:false,desert:false,volcano:false,snow:false,pirate:false,citadel:false}, crops: [], objects: [], actionKey: '', work: null,
    saveKey: 'theFallenSaveV1',
    worldClock: 0, weather: 'Clear', weatherTimer: 0, eventTimer: 0, activeEvent: '', eventLeft: 0, weatherParticles: [], birds: [], fireflies: [], discoveries: {wreck:false,nest:false,glow:false}
  };
  const tileKey = (x,y) => `${x},${y}`;
  const hasTile = (x,y) => state.tiles.has(tileKey(x,y));
  const setTile = (x,y) => state.tiles.add(tileKey(x,y));
  function save() {
    try { localStorage.setItem(state.saveKey, JSON.stringify({
      coins:state.coins,wood:state.wood,fish:state.fish,seeds:state.seeds,legacy:state.legacy,realms:state.realms,runStats:state.runStats,stone:state.stone,hides:state.hides,meat:state.meat,crystals:state.crystals,herbs:state.herbs,sand:state.sand,feathers:state.feathers,pearls:state.pearls,amber:state.amber,ice:state.ice,level:state.level,boat:state.boat,gear:state.gear,quests:state.quests,questClaims:state.questClaims,discoveries:state.discoveries,
      tiles:[...state.tiles], bridges:[...state.bridges], expansions:state.expansions, crops:state.crops, player:{x:state.player.x,y:state.player.y}
    })); } catch(e) {}
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(state.saveKey) || 'null');
      if (!s) return false;
      Object.assign(state,{coins:s.coins||0,wood:s.wood||0,fish:s.fish||0,seeds:s.seeds??3,legacy:Object.assign({rebirths:0},s.legacy||{}),realms:Object.assign({ashen:false,frozen:false,skies:false,eternal:false},s.realms||{}),runStats:Object.assign({wood:0,fish:0,harvests:0,rare:0,sold:0},s.runStats||{}),stone:s.stone||0,hides:s.hides||0,meat:s.meat||0,crystals:s.crystals||0,herbs:s.herbs||0,sand:s.sand||0,feathers:s.feathers||0,pearls:s.pearls||0,amber:s.amber||0,ice:s.ice||0,level:s.level||1,boat:!!s.boat,gear:Object.assign({axe:false,armor:false},s.gear||{}),quests:Object.assign({wood:false,travel:false,treasure:false,guardian:false},s.quests||{}),questClaims:Object.assign({},s.questClaims||{})});
      // Keep the designed starter island. Old versions used random expansion, so old extra tiles are not reused.
      state.tiles = new Set();
      for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)setTile(x,y);
      state.expansions = Object.assign({east:false,south:false,crystal:false,swamp:false,desert:false,volcano:false,snow:false,pirate:false,citadel:false},s.expansions||{});
      state.bridges = new Set(Array.isArray(s.bridges)?s.bridges:[]);
      state.crops = Array.isArray(s.crops)?s.crops:[]; state.discoveries=Object.assign({wreck:false,nest:false,glow:false},s.discoveries||{});
      if (s.player) Object.assign(state.player,s.player);
      // Rebuild each purchased island in its exact, authored location.
      for(const id of ['east','south','crystal','swamp','desert','volcano','snow','pirate','citadel']) if(state.expansions[id]) buildIsland(id);
      for(const id of Object.keys(state.realms)) if(state.realms[id]) buildRealm(id);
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
    addObject('seller',-1,1); addObject('eastGate',1,1); addObject('southGate',-1,-1); addObject('shipwreck',1,-1);
    // Rebuild purchased islands at fixed locations, never as random land tiles.
    for(const id of ['east','south','crystal','swamp','desert','volcano','snow','pirate','citadel']) if(state.expansions[id]) buildIsland(id);
    for(const id of Object.keys(state.realms)) if(state.realms[id]) buildRealm(id);
    if(!loaded){state.player.x=0;state.player.y=0.15;}
  }
  function addObject(type,tx,ty){ if(!state.objects.some(o=>o.type===type&&o.x===tx*TILE&&o.y===ty*TILE))state.objects.push({type,x:tx*TILE,y:ty*TILE,used:0, ...(type==='animal'?{homeX:tx*TILE,homeY:ty*TILE,angle:Math.random()*Math.PI*2,pace:0.25+Math.random()*0.35,rest:Math.random()*3,kind:ty>=9?'frog':ty>=4?(Math.random()<.55?'rabbit':'deer'):ty<=-4?'fox':Math.random()<.22?'rabbit':'deer'}:{})}); }
  const ISLANDS={
    east:{cost:30,name:'Quarry Island',parent:'starter',bridge:[[2,0],[3,0]],tiles:[{x:4,y:-1,w:3,h:3}],objects:[['rock',4,-1],['rock',5,0],['rock',6,1],['rock',4,1],['stoneShop',6,-1],['crystalGate',6,0]]},
    south:{cost:45,name:'Wildlife Island',parent:'starter',bridge:[[0,2],[0,3]],tiles:[{x:-1,y:4,w:3,h:3}],objects:[['animal',-1,4],['animal',1,4],['animal',0,5],['birdNest',0,6],['animalShop',1,6],['swampGate',-1,6]]},
    crystal:{cost:75,name:'Crystal Island',parent:'east',bridge:[[7,0],[8,0]],tiles:[{x:9,y:-1,w:3,h:3}],objects:[['crystal',9,-1],['crystal',10,0],['crystal',11,1],['crystal',9,1],['crystalShop',11,-1],['desertGate',11,0]]},
    swamp:{cost:90,name:'Swamp Island',parent:'south',bridge:[[-1,7],[-1,8]],tiles:[{x:-1,y:9,w:3,h:3}],objects:[['herb',-1,9],['herb',1,9],['herb',0,10],['herb',-1,11],['glowMushroom',0,9],['swampShop',1,11]]},
    desert:{cost:110,name:'Desert Island',parent:'crystal',bridge:[[10,-2],[10,-3]],tiles:[{x:9,y:-6,w:3,h:3}],objects:[['cactus',9,-6],['cactus',11,-5],['animal',10,-5],['sandNode',10,-4],['ruins',9,-4],['desertShop',11,-6],['volcanoGate',11,-4]]},
    volcano:{cost:145,name:'Volcano Island',parent:'desert',bridge:[[12,-5],[13,-5]],tiles:[{x:14,y:-6,w:3,h:3}],objects:[['rock',14,-6],['crystal',15,-5],['amberNode',16,-4],['volcanoShop',16,-6],['snowGate',15,-4]]},
    snow:{cost:175,name:'Frost Island',parent:'volcano',bridge:[[14,-3],[14,-2],[14,-1]],tiles:[{x:13,y:0,w:3,h:3}],objects:[['iceNode',13,0],['iceNode',15,1],['pearlNode',14,2],['frostShop',13,2],['pirateGate',15,0]]},
    pirate:{cost:220,name:'Pirate Cove',parent:'snow',bridge:[[14,3],[14,4]],tiles:[{x:13,y:5,w:3,h:3}],objects:[['shipwreck',13,5],['pearlNode',15,5],['rock',13,7],['pirateShop',15,7],['citadelGate',14,7]]},
    citadel:{cost:300,name:'Hidden Citadel',parent:'pirate',bridge:[[14,8],[14,9]],tiles:[{x:13,y:10,w:3,h:3}],objects:[['guardian',14,11],['treasure',13,10],['citadelShop',15,12]]}
  };
  function buildIsland(which){
    const def=ISLANDS[which];if(!def)return;
    def.bridge.forEach(([x,y])=>state.bridges.add(tileKey(x,y)));
    def.tiles.forEach(a=>{for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++)setTile(x,y);});
    def.objects.forEach(([type,x,y])=>addObject(type,x,y));
  }
  const REALMS={
    ashen:{name:'Ashen Realm',rebirth:5,origin:{x:20,y:-1},tiles:[{x:20,y:-1,w:5,h:3}],objects:[['rock',20,-1],['amberNode',22,-1],['crystal',23,0],['volcanoShop',24,-1]]},
    frozen:{name:'Frozen Expanse',rebirth:10,origin:{x:20,y:5},tiles:[{x:20,y:5,w:5,h:3}],objects:[['iceNode',20,5],['iceNode',22,6],['pearlNode',23,7],['frostShop',24,5]]},
    skies:{name:'Lost Skies',rebirth:15,origin:{x:20,y:11},tiles:[{x:20,y:11,w:5,h:3}],objects:[['crystal',20,11],['herb',22,12],['pearlNode',23,11],['crystalShop',24,13]]},
    eternal:{name:'Eternal Realm',rebirth:20,origin:{x:20,y:17},tiles:[{x:20,y:17,w:5,h:3}],objects:[['treasure',21,18],['guardian',23,18],['citadelShop',24,17]]}
  };
  function buildRealm(id){const d=REALMS[id];if(!d)return;d.tiles.forEach(a=>{for(let y=a.y;y<a.y+a.h;y++)for(let x=a.x;x<a.x+a.w;x++)setTile(x,y);});d.objects.forEach(([type,x,y])=>addObject(type,x,y));}
  function unlockMilestoneRealms(){for(const [id,d] of Object.entries(REALMS)){if(state.legacy.rebirths>=d.rebirth&&!state.realms[id]){state.realms[id]=true;buildRealm(id);say(`A new world has opened: ${d.name}! Open the World Map to travel there.`);}}}
  function unlockIsland(which,announce=true){
    if(!ISLANDS[which])return;
    state.expansions[which]=true;buildIsland(which);
    state.level=1+Object.values(state.expansions).filter(Boolean).length;state.quests.travel=true;
    if(announce){say(`${ISLANDS[which].name} claimed! Explore its resources and local shop.`);updateUI();save();lastActionSignature='';renderActions();}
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
    for(const id of ['stone','hides','meat','crystals','herbs','sand','feathers','pearls','amber','ice']){const el=document.getElementById(id);if(el)el.textContent=state[id];}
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
    // Broader moving wave bands add depth beyond the small surface glints.
    for(let band=0;band<5;band++){
      const yy=(band*vh/5+(t*.018)%vh)%(vh+55)-25;
      ctx.strokeStyle='rgba(210,248,245,.075)';ctx.lineWidth=5;ctx.beginPath();
      for(let xx=-30;xx<vw+30;xx+=24){const wy=yy+Math.sin(xx*.018+t*.001+band)*5;if(xx===-30)ctx.moveTo(xx,wy);else ctx.lineTo(xx,wy);}
      ctx.stroke();
    }
    // Distant seabirds glide across the ocean in loose flocks.
    for(let i=0;i<7;i++){
      const bx=((i*181+t*(.018+i*.001))%(vw+90))-45;
      const by=(i*71+Math.sin(t*.0015+i*1.7)*20)%(vh+20);
      const flap=Math.sin(t*.012+i)*3;
      ctx.strokeStyle='rgba(20,48,57,.72)';ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(bx-6,by+flap);ctx.quadraticCurveTo(bx-3,by-4,bx,by);ctx.quadraticCurveTo(bx+3,by-4,bx+6,by+flap);ctx.stroke();
      if(i%2===0){ctx.beginPath();ctx.moveTo(bx+8,by+5+flap);ctx.quadraticCurveTo(bx+10,by+1,bx+12,by+5);ctx.stroke();}
    }
  }
  // Tiny unwalkable islets decorate the sea lanes between major islands.
  // They are deliberately separate from state.tiles, so they act as visual obstacles.
  const SMALL_ISLETS = [
    {x:2,y:-1,r:0.56,kind:'grass'},{x:3,y:1,r:0.43,kind:'rock'},
    {x:-1,y:2,r:0.48,kind:'grass'},{x:1,y:3,r:0.52,kind:'grass'},
    {x:7,y:-1,r:0.46,kind:'rock'},{x:8,y:1,r:0.55,kind:'grass'},
    {x:0,y:7,r:0.50,kind:'grass'},{x:-2,y:8,r:0.42,kind:'rock'},
    {x:9,y:-3,r:0.50,kind:'grass'},{x:11,y:-2,r:0.44,kind:'rock'},
    {x:12,y:-4,r:0.48,kind:'rock'},{x:13,y:-6,r:0.42,kind:'grass'},
    {x:12,y:-2,r:0.46,kind:'rock'},{x:16,y:-1,r:0.52,kind:'grass'},
    {x:12,y:3,r:0.48,kind:'grass'},{x:16,y:4,r:0.44,kind:'rock'},
    {x:12,y:9,r:0.50,kind:'rock'},{x:16,y:9,r:0.46,kind:'grass'}
  ];
  function drawSmallIslets(t){
    const z=state.camera.zoom;
    for(let i=0;i<SMALL_ISLETS.length;i++){
      const a=SMALL_ISLETS[i],p=worldToScreen(a.x*TILE,a.y*TILE),r=TILE*a.r*z;
      if(p.x < -r*2 || p.x > vw+r*2 || p.y < -r*2 || p.y > vh+r*2)continue;
      // shadow and sandy shoreline
      ctx.fillStyle='rgba(5,43,57,.22)';ctx.beginPath();ctx.ellipse(p.x+3*z,p.y+7*z,r*1.12,r*.72,.08,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=a.kind==='rock'?'#7d8c8a':'#c9b17b';ctx.beginPath();ctx.ellipse(p.x,p.y,r*1.08,r*.72,-.12,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=a.kind==='rock'?'#687c7b':'#6caa68';ctx.beginPath();ctx.ellipse(p.x,p.y-2*z,r*.88,r*.56,-.12,0,Math.PI*2);ctx.fill();
      if(a.kind==='rock'){
        ctx.fillStyle='#a7b4b0';ctx.beginPath();ctx.moveTo(p.x-r*.28,p.y+1*z);ctx.lineTo(p.x-r*.08,p.y-r*.42);ctx.lineTo(p.x+r*.12,p.y-r*.08);ctx.lineTo(p.x+r*.32,p.y+r*.12);ctx.closePath();ctx.fill();
      }else{
        ctx.fillStyle='#397e4c';ctx.beginPath();ctx.arc(p.x-r*.2,p.y-r*.12,3.2*z,0,Math.PI*2);ctx.arc(p.x+r*.08,p.y-r*.2,4*z,0,Math.PI*2);ctx.arc(p.x+r*.27,p.y,2.8*z,0,Math.PI*2);ctx.fill();
        if(i%3===0){ctx.fillStyle='#e8d98b';ctx.beginPath();ctx.arc(p.x+r*.35,p.y-r*.12,1.5*z,0,Math.PI*2);ctx.fill();}
      }
    }
  }
  function drawTile(tx,ty){
    const p=worldToScreen(tx*TILE,ty*TILE),z=state.camera.zoom,s=TILE*z;
    let tile='grass_flowers';
    if(tx>=4&&tx<=6&&ty>=-1&&ty<=1)tile='grass_rocks';
    if(tx>=9&&tx<=11&&ty>=-1&&ty<=1)tile='snow_tile';
    if(tx>=-1&&tx<=1&&ty>=9&&ty<=11)tile='soil_tile';
    if(tx>=9&&tx<=11&&ty>=-6&&ty<=-4)tile='sand_tile';
    if(tx>=14&&tx<=16&&ty>=-6&&ty<=-4)tile='volcanic_tile';
    if(tx>=13&&tx<=15&&ty>=0&&ty<=2)tile='snow_tile';
    if(tx>=13&&tx<=15&&ty>=5&&ty<=7)tile='sand_tile';
    if(tx>=13&&tx<=15&&ty>=10&&ty<=12)tile='grass_rocks';
    if(tx>=20&&tx<=24&&ty>=-1&&ty<=1)tile='volcanic_tile';
    if(tx>=20&&tx<=24&&ty>=5&&ty<=7)tile='snow_tile';
    if(tx>=20&&tx<=24&&ty>=11&&ty<=13)tile='grass_rocks';
    if(tx>=20&&tx<=24&&ty>=17&&ty<=19)tile='soil_tile';
    if(tx>=-1&&tx<=1&&ty>=4&&ty<=6)tile='grass_rocks';
    ctx.fillStyle='rgba(4,31,42,.28)';ctx.beginPath();ctx.ellipse(p.x+3*z,p.y+7*z,s*.48,s*.45,0,0,Math.PI*2);ctx.fill();
    if(!drawArt(tile,p.x-s*.52,p.y-s*.52,s*1.04,s*1.04)){
      roundRect(p.x-s/2,p.y-s/2,s,s,8*z,'#d9c18a','#4b8b59');
    }
    // A few extra grass strokes and tiny blossoms keep the island alive between art tiles.
    for(let i=0;i<4;i++){
      const gx=p.x+(((i*29+tx*17+ty*13+100)%47)-23)*z,gy=p.y+(((i*19+tx*7-ty*11+100)%47)-23)*z;
      ctx.strokeStyle=i%2?'rgba(24,91,52,.55)':'rgba(241,235,164,.6)';ctx.lineWidth=Math.max(.7,z*.8);ctx.beginPath();ctx.moveTo(gx,gy+2*z);ctx.lineTo(gx+1.5*z,gy-2*z);ctx.stroke();
    }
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
    if(drawArt('tree',p.x-31*z,p.y-58*z,62*z,72*z)){
      ctx.fillStyle='rgba(10,37,31,.23)';ctx.beginPath();ctx.ellipse(p.x+2*z,p.y+10*z,21*z,6*z,.06,0,Math.PI*2);ctx.fill();
      // Draw the canopy above the shadow so the trunk sits naturally on the ground.
      drawArt('tree',p.x-31*z,p.y-60*z,62*z,72*z); return;
    }
    // Deep layered shadow anchors the tree to the island.
    ctx.fillStyle='rgba(12,38,31,.28)';ctx.beginPath();ctx.ellipse(p.x+4*z,p.y+10*z,23*z,8*z,.08,0,Math.PI*2);ctx.fill();
    // Twisting trunk with bark highlights and roots.
    ctx.strokeStyle='#684126';ctx.lineWidth=10*z;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y+7*z);ctx.quadraticCurveTo(p.x-2*z,p.y-4*z,p.x+1*z,p.y-23*z);ctx.stroke();
    ctx.strokeStyle='#ad7544';ctx.lineWidth=3*z;ctx.beginPath();ctx.moveTo(p.x-2*z,p.y+3*z);ctx.quadraticCurveTo(p.x-1*z,p.y-7*z,p.x+1*z,p.y-21*z);ctx.stroke();
    ctx.strokeStyle='#684126';ctx.lineWidth=4*z;ctx.beginPath();ctx.moveTo(p.x,p.y+5*z);ctx.lineTo(p.x-9*z,p.y+10*z);ctx.moveTo(p.x+1*z,p.y+5*z);ctx.lineTo(p.x+10*z,p.y+9*z);ctx.stroke();
    // Canopy built from overlapping shaded leaf clusters rather than one flat circle.
    const clusters=[[-10,-19,17,'#1d633f'],[7,-21,18,'#277748'],[-1,-32,16,'#398b4b'],[-18,-28,12,'#32814a'],[17,-30,12,'#2f8047'],[-5,-16,13,'#4c9b51'],[8,-13,11,'#3d914b']];
    for(const [dx,dy,r,c] of clusters){
      const leafGrad=ctx.createRadialGradient(p.x+(dx-r*.32)*z,p.y+(dy-r*.38)*z,1*z,p.x+dx*z,p.y+dy*z,r*z);
      leafGrad.addColorStop(0,c==='#1d633f'?'#4e9b54':c==='#277748'?'#62ad59':c==='#398b4b'?'#8bd16a':'#5eaa56');
      leafGrad.addColorStop(1,c);ctx.fillStyle=leafGrad;ctx.beginPath();ctx.arc(p.x+dx*z,p.y+dy*z,r*z,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(18,73,43,.32)';ctx.lineWidth=Math.max(.5,z*.7);ctx.stroke();
    }
    // Leaf shine and tiny individual leaf marks add painterly detail.
    const leaves=[[-17,-29],[-10,-36],[-1,-39],[7,-33],[14,-28],[-4,-25],[8,-19],[-14,-19],[1,-14],[18,-23]];
    for(let i=0;i<leaves.length;i++){const [dx,dy]=leaves[i];ctx.fillStyle=i%3===0?'#9bd56b':i%3===1?'#71bf60':'#5bab56';ctx.beginPath();ctx.ellipse(p.x+dx*z,p.y+dy*z,4*z,2.5*z,-.6,0,Math.PI*2);ctx.fill();}
    if((Math.round(o.x/TILE)+Math.round(o.y/TILE))%2===0){ctx.fillStyle='#f4d779';ctx.beginPath();ctx.arc(p.x+10*z,p.y-31*z,2*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f7a6a3';ctx.beginPath();ctx.arc(p.x-12*z,p.y-25*z,2*z,0,Math.PI*2);ctx.fill();}
  }
  function drawObject(o,t){
    const p=worldToScreen(o.x,o.y),z=state.camera.zoom;
    if(o.type==='tree') return drawTree(o,t);
    const artObjects={seller:['market',58,58],farm:['farm_patch',54,50],fish:['fish_barrel',48,45],rock:['rock',48,48],crystal:['crystal',48,58],cactus:['cactus',45,54],amberNode:['amber_ore',49,50],herb:['fern',42,42],glowMushroom:['mushrooms',45,43],birdNest:['fishing_net',43,38],shipwreck:['dock',55,43],treasure:['chest',46,43],ruins:['arch',48,50],animalShop:['market',54,54],stoneShop:['market',54,54],crystalShop:['market',54,54],swampShop:['market',54,54],desertShop:['market',54,54],volcanoShop:['market',54,54],frostShop:['market',54,54],pirateShop:['market',54,54],citadelShop:['cottage',58,55],sandNode:['rock',44,42],iceNode:['rock',44,44],pearlNode:['chest',39,37]};
    if(o.type==='animal' && (o.kind==='deer'||o.kind==='rabbit')){
      // Keep the hand-painted atlas body, but draw a small animated set of legs
      // over its lower edge so the animal no longer slides on a static pose.
      const animalName=o.kind==='deer'?'deer':'rabbit';
      if(drawArt(animalName,p.x-19*z,p.y-34*z+idleBob,38*z,43*z)){
        const moving=!!o.moving;
        const phase=moving?(o.animPhase||0):t*.0015+(o.x+o.y)*.025;
        const stride=moving?Math.sin(phase)*3.2*z:Math.sin(phase)*.35*z;
        const lift=moving?Math.max(0,Math.cos(phase))*1.1*z:0;
        const idleBob=moving?Math.abs(Math.sin(phase*2))*.65*z:Math.sin(phase)*.45*z;
        const legColor=o.kind==='deer'?'#80502f':'#8d7866';
        ctx.save();ctx.strokeStyle=legColor;ctx.lineWidth=(o.kind==='deer'?2.8:2.3)*z;ctx.lineCap='round';
        // Far legs first, then near legs, with opposing phases for a clear gait.
        for(let i=0;i<4;i++){
          const side=i%2===0?-1:1, front=i<2;
          const swing=(i===0||i===3)?stride:-stride;
          const x=p.x+(front?7:-7)*z+side*2*z;
          const y=p.y-2*z+idleBob;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+swing,y+8*z-lift*(i%2===0?1:0));ctx.stroke();
        }
        ctx.restore();return;
      }
    }
    if(artObjects[o.type]){const [name,w,h]=artObjects[o.type];if(drawArt(name,p.x-w*z/2,p.y-h*z*.82,w*z,h*z))return;}
    if(o.type==='seller'){
      // A tiny timber market stall with striped canvas, produce jars and a readable sign.
      ctx.fillStyle='rgba(19,37,32,.22)';ctx.beginPath();ctx.ellipse(p.x,p.y+11*z,24*z,7*z,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#704329';ctx.fillRect(p.x-17*z,p.y-11*z,3*z,25*z);ctx.fillRect(p.x+14*z,p.y-11*z,3*z,25*z);
      roundRect(p.x-20*z,p.y-10*z,40*z,20*z,3*z,'#a86f3e','#674027');
      ctx.fillStyle='#d8a55f';ctx.fillRect(p.x-19*z,p.y-7*z,38*z,3*z);ctx.fillStyle='#77482b';ctx.fillRect(p.x-18*z,p.y-3*z,36*z,3*z);
      ctx.fillStyle='#f4d7a0';ctx.fillRect(p.x-22*z,p.y-17*z,44*z,5*z);
      for(let i=0;i<6;i++){ctx.fillStyle=i%2?'#e5f0da':'#bf5945';ctx.beginPath();ctx.moveTo(p.x-22*z+i*7.3*z,p.y-17*z);ctx.lineTo(p.x-15*z+i*7.3*z,p.y-17*z);ctx.lineTo(p.x-13*z+i*7.3*z,p.y-9*z);ctx.lineTo(p.x-20*z+i*7.3*z,p.y-9*z);ctx.closePath();ctx.fill();}
      ctx.fillStyle='#573622';ctx.fillRect(p.x-20*z,p.y-20*z,40*z,3*z);
      ctx.fillStyle='#f9e9bd';ctx.font=`bold ${8*z}px system-ui`;ctx.textAlign='center';ctx.fillText('MARKET',p.x,p.y-24*z);
      for(let i=0;i<3;i++){ctx.fillStyle=['#6bacc1','#d8b66c','#9ab76a'][i];ctx.beginPath();ctx.ellipse(p.x+(-10+i*10)*z,p.y+1*z,4*z,5*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.ellipse(p.x+(-11+i*10)*z,p.y-1*z,1*z,2*z,0,0,Math.PI*2);ctx.fill();}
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
      const bob=Math.sin(t*.004+o.x)*1.5*z,step=o.moving?Math.sin(t*.018+o.x)*3*z:Math.sin(t*.001+o.x)*.35*z;
      ctx.fillStyle='rgba(15,34,25,.23)';ctx.beginPath();ctx.ellipse(p.x,p.y+9*z,17*z,6*z,0,0,Math.PI*2);ctx.fill();
      if(o.kind==='frog'){
        ctx.fillStyle='#64ad65';ctx.beginPath();ctx.ellipse(p.x,p.y+1*z+bob,10*z,7*z,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(p.x-5*z,p.y-5*z+bob,3*z,0,Math.PI*2);ctx.arc(p.x+5*z,p.y-5*z+bob,3*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f4f4c9';ctx.beginPath();ctx.arc(p.x-5*z,p.y-5*z+bob,1.2*z,0,Math.PI*2);ctx.arc(p.x+5*z,p.y-5*z+bob,1.2*z,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#3f804a';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(p.x-5*z,p.y+5*z);ctx.lineTo(p.x-10*z,p.y+8*z);ctx.moveTo(p.x+5*z,p.y+5*z);ctx.lineTo(p.x+10*z,p.y+8*z);ctx.stroke();
      } else if(o.kind==='fox'){
        ctx.fillStyle='#c8793e';ctx.beginPath();ctx.ellipse(p.x,p.y-2*z+bob,12*z,7*z,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(p.x+5*z,p.y-7*z+bob);ctx.lineTo(p.x+13*z,p.y-13*z+bob);ctx.lineTo(p.x+15*z,p.y-4*z+bob);ctx.closePath();ctx.fill();ctx.fillStyle='#f3dfbf';ctx.beginPath();ctx.ellipse(p.x+13*z,p.y-4*z+bob,4*z,2.5*z,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#874e2e';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(p.x-5*z,p.y+3*z);ctx.lineTo(p.x-6*z+step,p.y+8*z);ctx.moveTo(p.x+4*z,p.y+3*z);ctx.lineTo(p.x+5*z-step,p.y+8*z);ctx.stroke();
      } else if(o.kind==='rabbit'){
        ctx.fillStyle='#b9a18a';ctx.beginPath();ctx.ellipse(p.x,p.y-2*z+bob,9*z,7*z,0,0,Math.PI*2);ctx.fill();
        ctx.beginPath();ctx.ellipse(p.x+7*z,p.y-8*z+bob,5*z,5*z,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#d8c4ad';ctx.beginPath();ctx.ellipse(p.x+5*z,p.y-17*z+bob,2*z,7*z,-.18,0,Math.PI*2);ctx.ellipse(p.x+10*z,p.y-17*z+bob,2*z,7*z,.18,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#776553';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(p.x-4*z,p.y+2*z);ctx.lineTo(p.x-5*z+step,p.y+8*z);ctx.moveTo(p.x+4*z,p.y+2*z);ctx.lineTo(p.x+5*z-step,p.y+8*z);ctx.stroke();
      } else {
        ctx.fillStyle='#a9794d';ctx.beginPath();ctx.ellipse(p.x,p.y-2*z+bob,13*z,8*z,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#805536';ctx.lineWidth=2.6*z;ctx.beginPath();ctx.moveTo(p.x-7*z,p.y+2*z);ctx.lineTo(p.x-8*z+step,p.y+10*z);ctx.moveTo(p.x-2*z,p.y+3*z);ctx.lineTo(p.x-1*z-step,p.y+10*z);ctx.moveTo(p.x+5*z,p.y+2*z);ctx.lineTo(p.x+6*z-step,p.y+10*z);ctx.moveTo(p.x+8*z,p.y+2*z);ctx.lineTo(p.x+9*z+step,p.y+10*z);ctx.stroke();
        ctx.fillStyle='#c08c5d';ctx.beginPath();ctx.ellipse(p.x+11*z,p.y-9*z+bob,6*z,7*z,.25,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f1d4ad';ctx.beginPath();ctx.ellipse(p.x+14*z,p.y-6*z+bob,3*z,2*z,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#e3c79c';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(p.x+9*z,p.y-15*z+bob);ctx.lineTo(p.x+7*z,p.y-21*z+bob);ctx.lineTo(p.x+4*z,p.y-23*z+bob);ctx.moveTo(p.x+10*z,p.y-15*z+bob);ctx.lineTo(p.x+13*z,p.y-21*z+bob);ctx.lineTo(p.x+16*z,p.y-22*z+bob);ctx.stroke();
      }
    } else if(['shipwreck','birdNest','glowMushroom'].includes(o.type)){
      if(o.type==='shipwreck'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.18);ctx.fillStyle='#5b4633';ctx.fillRect(-17*z,-5*z,34*z,12*z);ctx.fillStyle='#98734b';ctx.fillRect(-10*z,-12*z,16*z,8*z);ctx.strokeStyle='#d9bd85';ctx.lineWidth=2*z;ctx.beginPath();ctx.moveTo(0,-12*z);ctx.lineTo(1,-29*z);ctx.lineTo(12*z,-16*z);ctx.stroke();ctx.restore();ctx.fillStyle='#f5df9a';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText(state.discoveries.wreck?'SEARCHED':'WRECK',p.x,p.y-31*z);}
      else if(o.type==='birdNest'){ctx.strokeStyle='#815d3c';ctx.lineWidth=3*z;ctx.beginPath();ctx.arc(p.x,p.y,10*z,.1,Math.PI-.1);ctx.stroke();ctx.fillStyle='#d9c59b';ctx.beginPath();ctx.ellipse(p.x,p.y-2*z,8*z,4*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0c7';for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(p.x+(i-1)*4*z,p.y-5*z,2*z,3*z,.2,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#fff0c7';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText(state.discoveries.nest?'EMPTY NEST':'BIRD NEST',p.x,p.y-15*z);}
      else {const glow=.55+.35*Math.sin(t*.004);ctx.fillStyle=`rgba(111,255,173,${glow*.25})`;ctx.beginPath();ctx.arc(p.x,p.y,19*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#76d98b';for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(p.x+(i-1)*7*z,p.y-4*z,4*z,7*z,0,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#d7ffd0';ctx.beginPath();ctx.arc(p.x,p.y-8*z,3*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e1ffcd';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText(state.discoveries.glow?'GATHERED':'GLOWCAPS',p.x,p.y-18*z);}
    } else if(o.type==='stoneShop'||o.type==='animalShop'){
      roundRect(p.x-19*z,p.y-13*z,38*z,26*z,4*z,o.type==='stoneShop'?'#687b80':'#8b6744','#403b35');
      ctx.fillStyle=o.type==='stoneShop'?'#9eb2b6':'#d8b878';ctx.beginPath();ctx.moveTo(p.x-23*z,p.y-13*z);ctx.lineTo(p.x,p.y-28*z);ctx.lineTo(p.x+23*z,p.y-13*z);ctx.closePath();ctx.fill();
      ctx.fillStyle='#f8e8bc';ctx.font=`bold ${8*z}px system-ui`;ctx.textAlign='center';ctx.fillText(o.type==='stoneShop'?'QUARRY':'WILDLIFE',p.x,p.y-17*z);
      ctx.fillStyle='#3b2c24';ctx.fillRect(p.x-4*z,p.y-2*z,8*z,15*z);
    } else if(['crystal','herb','cactus','sandNode','ruins','amberNode','iceNode','pearlNode','treasure','guardian'].includes(o.type)){
      ctx.fillStyle='rgba(10,35,38,.22)';ctx.beginPath();ctx.ellipse(p.x,p.y+10*z,16*z,5*z,0,0,Math.PI*2);ctx.fill();
      if(o.type==='amberNode'){ctx.fillStyle='#d68a32';ctx.beginPath();ctx.moveTo(p.x,p.y-14*z);ctx.lineTo(p.x+10*z,p.y-3*z);ctx.lineTo(p.x+5*z,p.y+8*z);ctx.lineTo(p.x-8*z,p.y+5*z);ctx.lineTo(p.x-11*z,p.y-5*z);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffdb86';ctx.lineWidth=2*z;ctx.stroke();}
      else if(o.type==='iceNode'){ctx.fillStyle='#bfefff';ctx.beginPath();ctx.moveTo(p.x-9*z,p.y+9*z);ctx.lineTo(p.x-5*z,p.y-14*z);ctx.lineTo(p.x+1*z,p.y-3*z);ctx.lineTo(p.x+8*z,p.y-18*z);ctx.lineTo(p.x+11*z,p.y+9*z);ctx.closePath();ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();}
      else if(o.type==='pearlNode'){ctx.fillStyle='#5c8b92';ctx.beginPath();ctx.ellipse(p.x,p.y+4*z,15*z,8*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f5f1e8';ctx.beginPath();ctx.arc(p.x,p.y-2*z,6*z,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();}
      else if(o.type==='treasure'){ctx.fillStyle='#76502f';ctx.fillRect(p.x-14*z,p.y-8*z,28*z,17*z);ctx.fillStyle='#e5bd4f';ctx.fillRect(p.x-15*z,p.y-12*z,30*z,7*z);ctx.fillStyle='#fff0a5';ctx.fillRect(p.x-2*z,p.y-11*z,4*z,20*z);}
      else if(o.type==='guardian'){ctx.fillStyle='#6b5c79';ctx.beginPath();ctx.ellipse(p.x,p.y-1*z,14*z,17*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d7c5ef';ctx.beginPath();ctx.arc(p.x,p.y-12*z,10*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffdb74';ctx.fillRect(p.x-6*z,p.y-14*z,4*z,3*z);ctx.fillRect(p.x+3*z,p.y-14*z,4*z,3*z);ctx.fillStyle='#c2a7d8';ctx.fillRect(p.x-19*z,p.y-7*z,5*z,18*z);ctx.fillRect(p.x+14*z,p.y-7*z,5*z,18*z);}
      else if(o.type==='crystal'){
        for(let i=0;i<3;i++){ctx.fillStyle=['#7de8f2','#53b8df','#b5f4ff'][i];ctx.beginPath();ctx.moveTo(p.x+(-9+i*8)*z,p.y+8*z);ctx.lineTo(p.x+(-7+i*8)*z,p.y-13*z-(i%2)*7*z);ctx.lineTo(p.x+(-1+i*8)*z,p.y+8*z);ctx.closePath();ctx.fill();ctx.strokeStyle='#e3ffff';ctx.lineWidth=z;ctx.stroke();}
      }else if(o.type==='herb'){
        ctx.strokeStyle='#3b8050';ctx.lineWidth=3*z;ctx.beginPath();ctx.moveTo(p.x,p.y+8*z);ctx.lineTo(p.x,p.y-9*z);ctx.stroke();
        for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#8acb68':'#4c9e58';ctx.beginPath();ctx.ellipse(p.x+(i%2?6:-6)*z,p.y+(-5+i*3)*z,7*z,3*z,i%2?.4:-.4,0,Math.PI*2);ctx.fill();}
      }else if(o.type==='cactus'){
        roundRect(p.x-5*z,p.y-13*z,10*z,25*z,4*z,'#4f9b61','#286441');roundRect(p.x-13*z,p.y-4*z,7*z,14*z,3*z,'#65b573','#286441');roundRect(p.x+6*z,p.y-8*z,7*z,15*z,3*z,'#65b573','#286441');
      }else if(o.type==='sandNode'){
        ctx.fillStyle='#e6c477';ctx.beginPath();ctx.ellipse(p.x,p.y+3*z,16*z,9*z,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f7e0a0';ctx.beginPath();ctx.ellipse(p.x-4*z,p.y,8*z,4*z,-.3,0,Math.PI*2);ctx.fill();
      }else{
        ctx.fillStyle='#9c8b70';ctx.fillRect(p.x-14*z,p.y-12*z,28*z,24*z);ctx.fillStyle='#c4b08c';ctx.fillRect(p.x-10*z,p.y-16*z,20*z,7*z);ctx.strokeStyle='#6e604e';ctx.lineWidth=2*z;ctx.strokeRect(p.x-14*z,p.y-12*z,28*z,24*z);
      }
    } else if(['crystalShop','swampShop','desertShop','volcanoShop','frostShop','pirateShop','citadelShop'].includes(o.type)){
      const col=o.type==='crystalShop'?'#536e91':o.type==='swampShop'?'#58794c':o.type==='volcanoShop'?'#a74d38':o.type==='frostShop'?'#8bbbcf':o.type==='pirateShop'?'#665442':o.type==='citadelShop'?'#8b7caa':'#b78b4e';
      roundRect(p.x-19*z,p.y-13*z,38*z,26*z,4*z,col,'#403b35');ctx.fillStyle='#ead5a1';ctx.beginPath();ctx.moveTo(p.x-23*z,p.y-13*z);ctx.lineTo(p.x,p.y-28*z);ctx.lineTo(p.x+23*z,p.y-13*z);ctx.closePath();ctx.fill();ctx.fillStyle='#fff2cc';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText(o.type==='crystalShop'?'CRYSTAL':o.type==='swampShop'?'HERBS':o.type==='volcanoShop'?'FORGE':o.type==='frostShop'?'FROST':o.type==='pirateShop'?'PIRATE':o.type==='citadelShop'?'ROYAL':'DESERT',p.x,p.y-17*z);ctx.fillStyle='#3b2c24';ctx.fillRect(p.x-4*z,p.y-2*z,8*z,15*z);
    } else if(['crystalGate','swampGate','desertGate','westGate','volcanoGate','snowGate','pirateGate','citadelGate'].includes(o.type)){
      const which={crystalGate:'crystal',swampGate:'swamp',desertGate:'desert',westGate:'swamp',volcanoGate:'volcano',snowGate:'snow',pirateGate:'pirate',citadelGate:'citadel'}[o.type];const owned=!!state.expansions[which];
      ctx.fillStyle='#6e4a2e';ctx.fillRect(p.x-3*z,p.y-7*z,6*z,22*z);roundRect(p.x-19*z,p.y-25*z,38*z,20*z,4*z,owned?'#659d71':'#d7b66a','#68472c');ctx.fillStyle='#493626';ctx.font=`bold ${7*z}px system-ui`;ctx.textAlign='center';ctx.fillText(owned?'OPEN':ISLANDS[which]?.name.split(' ')[0]||'ISLAND',p.x,p.y-13*z);
    }
  }
  function drawPlayer(t){
    const p=worldToScreen(state.player.x,state.player.y),z=state.camera.zoom;
    const moving=Math.hypot(state.joystick.x,state.joystick.y)>.08 || keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||keys.w||keys.a||keys.s||keys.d;
    const phase=t*.014,bob=moving?Math.abs(Math.cos(phase))*2.2*z:Math.sin(t*.002)*.7*z;
    if(art.king_front && art.king_front.complete && art.king_front.naturalWidth){
      ctx.fillStyle='rgba(12,43,42,.30)';ctx.beginPath();ctx.ellipse(p.x,p.y+13*z,13*z,5*z,0,0,Math.PI*2);ctx.fill();
      const h=59*z,w=34*z;
      // The atlas contains two distinct full-body walk poses. Alternate them
      // from the movement accumulator, rather than wall-clock time, so they
      // stay in step with actual player movement and freeze cleanly at rest.
      const horizontal=Math.abs(Math.cos(state.player.dir||0))>.72;
      const facingBack=Math.sin(state.player.dir||0)<-.45;
      const walkFrame=moving?((Math.floor(state.player.walk*1.7)%2===0)?'king_walk_a':'king_walk_b'):null;
      const sprite=walkFrame||(horizontal?(Math.cos(state.player.dir||0)>=0?'king_side_right':'king_side_left'):(facingBack?'king_back':'king_front'));
      const frameBob=moving?Math.sin(state.player.walk*2)*.65*z:bob;
      ctx.save();ctx.translate(p.x,p.y+frameBob);ctx.rotate(moving?Math.sin(state.player.walk)*.012:0);
      drawArt(sprite,-w/2,-h+13*z,w,h);ctx.restore();
      if(state.gear.armor){ctx.fillStyle='rgba(204,221,239,.88)';ctx.fillRect(p.x-8*z,p.y-24*z+frameBob,16*z,9*z);ctx.fillStyle='#e6c36b';ctx.fillRect(p.x-2*z,p.y-21*z+frameBob,4*z,3*z);}
      if(state.level>1){ctx.fillStyle='rgba(255,235,128,.85)';ctx.beginPath();ctx.arc(p.x+13*z,p.y-42*z+frameBob,2*z,0,Math.PI*2);ctx.fill();}
      if(state.work){const wbar=34*z,ratio=Math.max(0,1-state.work.remaining/state.work.total);ctx.fillStyle='#15343b';ctx.fillRect(p.x-wbar/2,p.y-49*z,wbar,5*z);ctx.fillStyle='#f5d56a';ctx.fillRect(p.x-wbar/2,p.y-49*z,wbar*ratio,5*z);}
      return;
    }
    const walk=moving?Math.sin(phase):0;
    const working=state.work&&state.work.action, swing=working?Math.sin(t*.025)*.8:0;
    const face= Math.cos(state.player.dir||0)>=0?1:-1;
    // Ground shadow and a more readable, layered character silhouette.
    ctx.fillStyle='rgba(12,43,42,.30)';ctx.beginPath();ctx.ellipse(p.x,p.y+14*z,13*z,5*z,0,0,Math.PI*2);ctx.fill();
    // Feet and legs
    ctx.strokeStyle='#583d2d';ctx.lineWidth=5*z;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(p.x-4*z,p.y+3*z+bob);ctx.lineTo(p.x-5*z+walk*4*z,p.y+12*z);
    ctx.moveTo(p.x+4*z,p.y+3*z+bob);ctx.lineTo(p.x+5*z-walk*4*z,p.y+12*z);ctx.stroke();
    // Tailored shorts with stitched seams, folded hems and a gold royal belt.
    roundRect(p.x-8*z,p.y-2*z+bob,16*z,9*z,3*z,'#34598f','#263e6d');
    ctx.strokeStyle='rgba(178,211,255,.65)';ctx.lineWidth=Math.max(.7,z);ctx.beginPath();ctx.moveTo(p.x-5*z,p.y+2*z+bob);ctx.lineTo(p.x-5*z,p.y+5*z+bob);ctx.moveTo(p.x+5*z,p.y+2*z+bob);ctx.lineTo(p.x+5*z,p.y+5*z+bob);ctx.stroke();
    ctx.fillStyle='#e5c06a';ctx.fillRect(p.x-7*z,p.y-1*z+bob,14*z,2*z);ctx.fillStyle='#fff0a0';ctx.fillRect(p.x-1.5*z,p.y-1.5*z+bob,3*z,3*z);
    // Arms animate differently while working
    ctx.strokeStyle='#bd8057';ctx.lineWidth=4.5*z;
    ctx.beginPath();ctx.moveTo(p.x-6*z,p.y-11*z+bob);ctx.lineTo(p.x-10*z+walk*3*z,p.y-3*z+bob);
    ctx.moveTo(p.x+6*z,p.y-11*z+bob);
    if(working)ctx.lineTo(p.x+face*(9+swing*7)*z,p.y-8*z+bob+swing*5*z);else ctx.lineTo(p.x+10*z-walk*3*z,p.y-3*z+bob);
    ctx.stroke();
    // Torso, neck, head, hair and face
    roundRect(p.x-7*z,p.y-16*z+bob,14*z,17*z,5*z,state.gear.armor?'#8397ac':'#bd8058',state.gear.armor?'#d4e3f0':'#8a573b');
    if(!state.gear.armor){ctx.strokeStyle='rgba(255,220,175,.55)';ctx.lineWidth=Math.max(.7,z);ctx.beginPath();ctx.moveTo(p.x-2*z,p.y-12*z+bob);ctx.lineTo(p.x-1*z,p.y-4*z+bob);ctx.moveTo(p.x+3*z,p.y-11*z+bob);ctx.lineTo(p.x+2*z,p.y-5*z+bob);ctx.stroke();ctx.fillStyle='#a96645';ctx.beginPath();ctx.arc(p.x+4*z,p.y-7*z+bob,1.3*z,0,Math.PI*2);ctx.fill();}
    if(state.gear.armor){ctx.fillStyle='#d8e2ec';ctx.fillRect(p.x-10*z,p.y-15*z+bob,4*z,7*z);ctx.fillRect(p.x+6*z,p.y-15*z+bob,4*z,7*z);ctx.fillStyle='#e5c06a';ctx.fillRect(p.x-2*z,p.y-10*z+bob,4*z,4*z);ctx.fillStyle='#fff2bd';ctx.fillRect(p.x-1*z,p.y-9*z+bob,2*z,2*z);}
    ctx.fillStyle='#d99b70';ctx.beginPath();ctx.ellipse(p.x,p.y-21*z+bob,7*z,8*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#efb98a';ctx.beginPath();ctx.ellipse(p.x-2*z,p.y-23*z+bob,3*z,4*z,-.2,0,Math.PI*2);ctx.fill();
    // Warm cheek and nose highlights keep the tiny face readable on a phone.
    ctx.fillStyle='rgba(242,130,111,.52)';ctx.beginPath();ctx.ellipse(p.x+face*4.1*z,p.y-18.8*z+bob,1.5*z,.75*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffd0a0';ctx.beginPath();ctx.arc(p.x+face*1.2*z,p.y-20*z+bob,.8*z,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#392720';ctx.beginPath();ctx.arc(p.x,p.y-24*z+bob,7*z,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='#513326';ctx.beginPath();ctx.ellipse(p.x-4*z,p.y-23*z+bob,3.5*z,5*z,.4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff2d6';ctx.beginPath();ctx.arc(p.x+face*2.5*z,p.y-21*z+bob,1.6*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#24313b';ctx.beginPath();ctx.arc(p.x+face*2.7*z,p.y-21*z+bob, .8*z,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#75442e';ctx.lineWidth=Math.max(.7,z);ctx.beginPath();ctx.moveTo(p.x+face*1*z,p.y-17*z+bob);ctx.quadraticCurveTo(p.x+face*2*z,p.y-16*z+bob,p.x+face*3*z,p.y-17*z+bob);ctx.stroke();
    // Crown becomes more ornate as the king's level rises
    ctx.fillStyle='#e9bd48';ctx.fillRect(p.x-7*z,p.y-31*z+bob,14*z,3*z);
    ctx.beginPath();ctx.moveTo(p.x-7*z,p.y-30*z+bob);ctx.lineTo(p.x-6*z,p.y-36*z+bob);ctx.lineTo(p.x-2*z,p.y-32*z+bob);ctx.lineTo(p.x+1*z,p.y-37*z+bob);ctx.lineTo(p.x+4*z,p.y-32*z+bob);ctx.lineTo(p.x+7*z,p.y-35*z+bob);ctx.lineTo(p.x+7*z,p.y-30*z+bob);ctx.closePath();ctx.fill();
    // Gem, metal glints and small side jewels make the crown feel earned.
    ctx.fillStyle='#e85e63';ctx.beginPath();ctx.arc(p.x,p.y-33*z+bob,1.7*z,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffb0a0';ctx.beginPath();ctx.arc(p.x-.5*z,p.y-33.5*z+bob,.6*z,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f5e7a0';ctx.fillRect(p.x-5*z,p.y-30*z+bob,2*z,1*z);ctx.fillRect(p.x+3*z,p.y-30*z+bob,2*z,1*z);
    ctx.strokeStyle='rgba(255,245,180,.9)';ctx.lineWidth=Math.max(.6,z*.65);ctx.beginPath();ctx.moveTo(p.x-5*z,p.y-35*z+bob);ctx.lineTo(p.x-6*z,p.y-32*z+bob);ctx.moveTo(p.x+1*z,p.y-35*z+bob);ctx.lineTo(p.x+1*z,p.y-33*z+bob);ctx.stroke();
    if(state.level>1){ctx.fillStyle='#fff0a0';ctx.beginPath();ctx.arc(p.x,p.y-33*z+bob,1.5*z,0,Math.PI*2);ctx.fill();}
    // Timed work progress appears over the king.
    if(state.work){const w=34*z,ratio=Math.max(0,1-state.work.remaining/state.work.total);ctx.fillStyle='#15343b';ctx.fillRect(p.x-w/2,p.y-47*z,w,5*z);ctx.fillStyle='#f5d56a';ctx.fillRect(p.x-w/2,p.y-47*z,w*ratio,5*z);}
  }
  function ensurePanels(){
    if(document.getElementById('world-panel'))return;
    const bar=document.createElement('div');bar.id='world-tools';bar.innerHTML='<button id="map-btn">🗺️ Map</button><button id="quest-btn">📜 Quests</button><button id="craft-btn">🛠️ Craft</button>';document.getElementById('game-wrap').appendChild(bar);
    const panel=document.createElement('div');panel.id='world-panel';panel.hidden=true;panel.innerHTML='<button id="panel-close" class="close-btn">×</button><h2 id="panel-title">World</h2><div id="panel-content"></div>';document.getElementById('game-wrap').appendChild(panel);
    document.getElementById('map-btn').onclick=()=>openPanel('map');document.getElementById('quest-btn').onclick=()=>openPanel('quests');document.getElementById('craft-btn').onclick=()=>openPanel('craft');document.getElementById('panel-close').onclick=()=>panel.hidden=true;
  }
  function openPanel(which){
    ensurePanels();const panel=document.getElementById('world-panel'),title=document.getElementById('panel-title'),content=document.getElementById('panel-content');panel.hidden=false;content.innerHTML='';
    const add=(label,fn,disabled=false)=>{const b=document.createElement('button');b.className='panel-action';b.textContent=label;b.disabled=disabled;b.onclick=fn;content.appendChild(b);};
    if(which==='map'){title.textContent='World Map';for(const id of ['east','south','crystal','swamp','desert','volcano','snow','pirate','citadel']){const d=ISLANDS[id];add(`${state.expansions[id]?'✅':'🔒'} ${d.name} — ${state.expansions[id]?'Unlocked':d.cost+' coins'}`,()=>{if(state.expansions[id]){const center=d.tiles[0];state.player.x=(center.x+Math.floor(center.w/2))*TILE;state.player.y=(center.y+Math.floor(center.h/2))*TILE;state.camera.x=state.player.x;state.camera.y=state.player.y;panel.hidden=true;say(`Travelled to ${d.name}.`);}else say(`Find its marker and pay ${d.cost} coins. You must unlock the previous island first.`);},false);}const divider=document.createElement('p');divider.className='quest-row';divider.textContent='NEW WORLDS — unlocked permanently through rebirth';content.appendChild(divider);for(const id of Object.keys(REALMS)){const d=REALMS[id];add(`${state.realms[id]?'🌍':'🔒'} ${d.name} — ${state.realms[id]?'Travel now':'Unlock at '+d.rebirth+' rebirths'}`,()=>{if(!state.realms[id])return say(`Reach ${d.rebirth} rebirths to open ${d.name}.`);const center=d.tiles[0];state.player.x=(center.x+Math.floor(center.w/2))*TILE;state.player.y=(center.y+Math.floor(center.h/2))*TILE;state.camera.x=state.player.x;state.camera.y=state.player.y;panel.hidden=true;say(`Welcome to ${d.name}.`);},!state.realms[id]);} }
    else if(which==='quests'){title.textContent='Kingdom Journey & Legacy';
      const multiplier=1+state.legacy.rebirths*0.25;
      const intro=document.createElement('p');intro.className='quest-row';intro.textContent=`Rebirths: ${state.legacy.rebirths} · Permanent selling bonus: +${Math.round((multiplier-1)*100)}% · Current run`;content.appendChild(intro);
      const qs=[
        ['wood',`I. Island Survivor — gather 100 wood (${state.runStats.wood}/100)`,state.runStats.wood>=100,30],
        ['fish',`II. Ocean Provider — catch 100 fish (${state.runStats.fish}/100)`,state.runStats.fish>=100,35],
        ['farm',`III. Royal Farmer — harvest 50 crops (${state.runStats.harvests}/50)`,state.runStats.harvests>=50,45],
        ['rare',`IV. Rare Collector — gather 25 rare materials (${state.runStats.rare}/25)`,state.runStats.rare>=25,60],
        ['merchant',`V. Master Merchant — earn 5,000 coins from sales (${state.runStats.sold}/5000)`,state.runStats.sold>=5000,100],
        ['realm',`VI. Realm Builder — claim all 9 islands (${Object.values(state.expansions).filter(Boolean).length}/9)`,Object.values(state.expansions).every(Boolean),150],
        ['engineer','VII. Royal Engineer — craft boat, axe and armor',state.boat&&state.gear.axe&&state.gear.armor,100],
        ['crown','VIII. Final Crown — claim treasure and defeat the guardian',state.quests.treasure&&state.quests.guardian,250]
      ];
      for(const [id,label,done,reward] of qs){
        const row=document.createElement('p');row.className='quest-row';row.textContent=(done?'✅ ':'⬜ ')+label;content.appendChild(row);
        const names={wood:'Island Survivor',fish:'Ocean Provider',farm:'Royal Farmer',rare:'Rare Collector',merchant:'Master Merchant',realm:'Realm Builder',engineer:'Royal Engineer',crown:'Final Crown'};
        if(done&&!state.questClaims[id])add(`🎁 Claim ${reward} coins — ${names[id]}`,()=>{if(state.questClaims[id])return;state.questClaims[id]=true;state.coins+=reward;updateUI();save();say(`Quest reward claimed: +${reward} coins!`);openPanel('quests');});
        else if(done&&state.questClaims[id]){const claimed=document.createElement('p');claimed.className='quest-row';claimed.textContent=`Reward claimed: +${reward} coins`;content.appendChild(claimed);}
      }
      const realmNote=document.createElement('p');realmNote.className='quest-row';realmNote.textContent=`World unlocks: Ashen Realm ${state.legacy.rebirths>=5?'✅':'at 5 rebirths'} · Frozen Expanse ${state.legacy.rebirths>=10?'✅':'at 10'} · Lost Skies ${state.legacy.rebirths>=15?'✅':'at 15'} · Eternal Realm ${state.legacy.rebirths>=20?'✅':'at 20'}`;content.appendChild(realmNote);
      const note=document.createElement('p');note.className='quest-row';note.textContent='These are long-run milestones. Rebirth unlocks after the Citadel guardian is defeated and every island is claimed. Rebirth resets your kingdom but keeps your legacy bonus.';content.appendChild(note);
      const canRebirth=state.quests.guardian&&Object.values(state.expansions).every(Boolean);
      add(`♻️ Rebirth — start a new kingdom (${state.legacy.rebirths} completed)`,()=>{if(!confirm('Rebirth will reset your coins, resources, islands, equipment and current-run quests. Your rebirth count and permanent selling bonus will remain. Start over?'))return;performRebirth();panel.hidden=true;},!canRebirth);
      add('Close',()=>panel.hidden=true);
    }
    else {title.textContent='Crafting & Equipment';add(`🛶 Explorer boat — 8 wood, 3 hides, 2 pearls ${state.boat?'(crafted)':''}`,()=>{if(state.boat)return say('Explorer boat already crafted.');if(state.wood<8||state.hides<3||state.pearls<2)return say('Not enough materials: need 8 wood, 3 hides and 2 pearls.');state.wood-=8;state.hides-=3;state.pearls-=2;state.boat=true;say('Explorer boat crafted!');updateUI();save();openPanel('craft');},state.boat);add(`🪓 Reinforced axe — 6 wood, 4 stone ${state.gear.axe?'(owned)':''}`,()=>{if(state.gear.axe)return say('Axe already upgraded.');if(state.wood<6||state.stone<4)return say('Need 6 wood and 4 stone.');state.wood-=6;state.stone-=4;state.gear.axe=true;say('Reinforced axe crafted: trees now yield +1 wood.');updateUI();save();openPanel('craft');},state.gear.axe);add(`🛡️ Royal armor — 5 hides, 4 crystals, 2 amber ${state.gear.armor?'(owned)':''}`,()=>{if(state.gear.armor)return say('Royal armor already crafted.');if(state.hides<5||state.crystals<4||state.amber<2)return say('Need 5 hides, 4 crystals and 2 amber.');state.hides-=5;state.crystals-=4;state.amber-=2;state.gear.armor=true;state.level++;say('Royal armor crafted! Your king is better prepared for the Citadel.');updateUI();save();openPanel('craft');},state.gear.armor);const note=document.createElement('p');note.className='quest-row';note.textContent=state.boat?'Boat ready: future sea routes can be unlocked.':'The boat is a crafting milestone; island travel uses the world map.';content.appendChild(note);}
  }
  ensurePanels();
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
    const signature=[o.type,cropNow?cropNow.grown?'grown':'growing':'empty',state.seeds,state.coins,state.wood,state.fish,JSON.stringify(state.expansions),state.stone,state.hides,state.meat,state.crystals,state.herbs,state.sand,state.amber,state.ice,state.pearls,JSON.stringify(state.quests)].join(':');
    if(signature===lastActionSignature)return;lastActionSignature=signature;ui.actions.innerHTML='';
    let actions=[];
    if(o.type==='tree')actions=[['🪓 Chop wood · 3 sec','chop']];
    if(o.type==='fish')actions=[['🐟 Catch fish · 2 sec','fish']];
    if(o.type==='farm')actions=cropNow?(cropNow.grown?[['🌾 Harvest · 2 sec','harvest']]:[['🌱 Growing…','wait']]):state.seeds>0?[['🌱 Plant seed · 1 sec','plant']]:[['🌱 Buy seeds at trader','needseeds']];
    if(o.type==='seller')actions=[['🪙 Sell island goods','sell'],['🌱 Buy 3 seeds — 5 coins','buyseeds']];
    if(o.type==='stoneShop')actions=[['🪨 Sell stone · 5 coins each','sellStone'],['⛏️ Buy pickaxe upgrade · 20 coins','pickaxe']];
    if(o.type==='animalShop')actions=[['🦴 Sell hides and meat','sellAnimal'],['🧺 Buy animal supplies · 12 coins','animalSupplies']];
    if(o.type==='animal')actions=[[o.kind==='frog'?'🐸 Study swamp frog · 3 sec':o.kind==='fox'?'🦊 Track desert fox · 4 sec':'🦌 Gather materials · 4 sec','hunt']];
    if(o.type==='shipwreck')actions=state.discoveries.wreck?[['🧭 Wreck already explored','owned']]:[['🧭 Search shipwreck · 5 sec','wreck']];
    if(o.type==='birdNest')actions=state.discoveries.nest?[['🪶 Nest already searched','owned']]:[['🪶 Search bird nest · 3 sec','nest']];
    if(o.type==='glowMushroom')actions=state.discoveries.glow?[['✨ Glowcaps already gathered','owned']]:[['✨ Gather glowcaps · 3 sec','glow']];
    if(o.type==='amberNode')actions=[['🟠 Mine amber · 3 sec','amber']];
    if(o.type==='iceNode')actions=[['🧊 Collect ice · 3 sec','ice']];
    if(o.type==='pearlNode')actions=[['🦪 Collect pearl · 3 sec','pearl']];
    if(o.type==='treasure')actions=state.quests.treasure?[['👑 Treasure already claimed','owned']]:[['👑 Open ancient treasure · 4 sec','treasure']];
    if(o.type==='guardian')actions=state.quests.guardian?[['🛡️ Guardian challenge complete','owned']]:[['🛡️ Challenge Citadel guardian · 6 sec','guardian']];
    if(o.type==='rock')actions=[['🪨 Mine stone · 3 sec','stone']];
    if(o.type==='crystal')actions=[['💎 Mine crystal · 4 sec','crystal']];
    if(o.type==='herb')actions=[['🌿 Gather herbs · 2 sec','herbs']];
    if(o.type==='cactus')actions=[['🌵 Gather cactus material · 3 sec','sand']];
    if(o.type==='sandNode')actions=[['🏜️ Collect sand · 2 sec','sand']];
    if(o.type==='ruins')actions=[['🏺 Search ruins · 5 sec','ruins']];
    if(o.type==='eastGate')actions=state.expansions.east?[['🌉 Quarry Island owned','owned']]:[['🏝️ Claim Quarry Island · 30 coins','buyEast']];
    if(o.type==='southGate')actions=state.expansions.south?[['🌉 Wildlife Island owned','owned']]:[['🏝️ Claim Wildlife Island · 45 coins','buySouth']];
    if(o.type==='crystalGate')actions=state.expansions.crystal?[['💎 Crystal Island owned','owned']]:[['🏝️ Claim Crystal Island · 75 coins','buyCrystal']];
    if(o.type==='swampGate')actions=state.expansions.swamp?[['🌿 Swamp Island owned','owned']]:[['🏝️ Claim Swamp Island · 90 coins','buySwamp']];
    if(o.type==='desertGate')actions=state.expansions.desert?[['🏜️ Desert Island owned','owned']]:[['🏝️ Claim Desert Island · 110 coins','buyDesert']];
    for(const [type,id,label,cost] of [['volcanoGate','volcano','🌋 Claim Volcano Island',145],['snowGate','snow','❄️ Claim Frost Island',175],['pirateGate','pirate','🏴‍☠️ Claim Pirate Cove',220],['citadelGate','citadel','🏰 Claim Hidden Citadel',300]])if(o.type===type)actions=state.expansions[id]?[[`🌉 ${ISLANDS[id].name} owned`,'owned']]:[[`${label} · ${cost} coins`,`buy_${id}`]];
    if(o.type==='westGate')actions=state.expansions.swamp?[['🌿 Swamp Island owned','owned']]:[['🏝️ Discover Swamp Island · 90 coins','buySwamp']];
    if(o.type==='crystalShop')actions=[['💎 Sell crystals · 12 coins each','sellCrystal']];
    if(o.type==='swampShop')actions=[['🌿 Sell herbs · 7 coins each','sellHerbs']];
    if(o.type==='desertShop')actions=[['🏜️ Sell desert materials · 4 coins each','sellSand']];
    if(['volcanoShop','frostShop','pirateShop','citadelShop'].includes(o.type))actions=[['🪙 Sell rare materials','sellRare'],['🛠️ Crafting & equipment','openCraft']];
    ui.hint.textContent=({tree:'Tree nearby',fish:'Fishing spot nearby',farm:cropNow?(cropNow.grown?'Crops ready to harvest':'Crops are growing'):'Farm plot nearby',seller:'Starter island trader',rock:'Stone deposit',animal:o.kind==='frog'?'Swamp frog':o.kind==='fox'?'Desert fox':'Wildlife nearby',shipwreck:'A wreck washed ashore',birdNest:'A hidden nest on Wildlife Island',glowMushroom:'Glowing swamp mushrooms',stoneShop:'Quarry shop',animalShop:'Wildlife materials shop',crystal:'Crystal deposit',herb:'Rare herbs',cactus:'Cactus resource',sandNode:'Sand deposit',ruins:'Ancient ruins',crystalShop:'Crystal trader',swampShop:'Herb trader',desertShop:'Desert trader',volcanoShop:'Volcano forge trader',frostShop:'Frost Island trader',pirateShop:'Pirate Cove trader',citadelShop:'Citadel royal workshop',amberNode:'Amber deposit',iceNode:'Ice crystal',pearlNode:'Pearl shell',treasure:'Ancient treasure',guardian:'Citadel guardian',volcanoGate:'Volcano Island marker',snowGate:'Frost Island marker',pirateGate:'Pirate Cove marker',citadelGate:'Hidden Citadel marker',eastGate:state.expansions.east?'Path to Quarry Island':'Quarry Island claim marker',southGate:state.expansions.south?'Path to Wildlife Island':'Wildlife Island claim marker',crystalGate:state.expansions.crystal?'Crystal Island claimed':'Crystal Island claim marker',swampGate:state.expansions.swamp?'Swamp Island claimed':'Swamp Island claim marker',desertGate:state.expansions.desert?'Desert Island claimed':'Desert Island claim marker',westGate:'Swamp Island discovery marker'})[o.type];
    state.actionKey=actions[0]?.[1]||'';
    for(const [label,action] of actions){const b=document.createElement('button');b.className='action-btn';b.textContent=label;
      if((action==='buyseeds'&&state.coins<5)||(action==='buyEast'&&state.coins<30)||(action==='buySouth'&&state.coins<45)||(action==='buyCrystal'&&state.coins<75)||(action==='buySwamp'&&state.coins<90)||(action==='buyDesert'&&state.coins<110)||action==='owned'||(action.startsWith('buy_')&&state.coins<(ISLANDS[action.slice(4)]?.cost||0)))b.style.opacity='.65';
      b.addEventListener('click',()=>doAction(action,o));ui.actions.appendChild(b);}
  }
  function doAction(action,o){
    if(state.work)return;
    const timed={chop:3.2,fish:2.4,plant:1.2,harvest:1.8,stone:2.8,hunt:4,crystal:4,herbs:2,sand:2.5,ruins:5,wreck:5,nest:3,glow:3,amber:3,ice:3,pearl:3,treasure:4,guardian:6};
    if(timed[action]){state.work={action,target:{type:o.type,x:o.x,y:o.y},total:timed[action],remaining:timed[action]};state.player.action=action;lastActionSignature='';say(({chop:'Chopping wood…',fish:'Fishing…',plant:'Planting seed…',harvest:'Harvesting crops…',stone:'Mining stone…',hunt:'Gathering animal materials…',crystal:'Mining a crystal…',herbs:'Gathering herbs…',sand:'Collecting desert materials…',ruins:'Searching ancient ruins…',wreck:'Searching the shipwreck…',nest:'Carefully searching the nest…',glow:'Gathering glowing mushrooms…',amber:'Mining amber…',ice:'Collecting ice…',pearl:'Searching for a pearl…',treasure:'Opening the ancient treasure…',guardian:'Facing the Citadel guardian…'})[action]);renderActions();return;}
    if(action==='sell'){
      const baseEarned=state.wood*3+state.fish*4+state.seeds*0;if(baseEarned<=0)return say('Gather wood or fish before selling.');
      const earned=Math.floor(baseEarned*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.wood=0;state.fish=0;say(`Sold your goods for ${earned} coins (legacy bonus included).`);
    }else if(action==='buyseeds'){
      if(state.coins<5)return say('You need 5 coins.');state.coins-=5;state.seeds+=3;say('Bought 3 seeds.');
    }else if(action==='buyEast'){
      if(state.coins<30)return say('You need 30 coins to buy the eastern island.');state.coins-=30;unlockIsland('east');return;
    }else if(action==='buySouth'){
      if(state.coins<45)return say('You need 45 coins to claim Wildlife Island.');state.coins-=45;unlockIsland('south');return;
    }else if(action==='buyCrystal'){if(state.coins<75)return say('You need 75 coins.');state.coins-=75;unlockIsland('crystal');return;}else if(action==='buySwamp'){if(state.coins<90)return say('You need 90 coins.');state.coins-=90;unlockIsland('swamp');return;}else if(action==='buyDesert'){if(state.coins<110)return say('You need 110 coins.');state.coins-=110;unlockIsland('desert');return;}else if(action.startsWith('buy_')){const id=action.slice(4),def=ISLANDS[id];if(!def)return;if(!state.expansions[def.parent==='starter'?'east':def.parent])return say(`First claim ${ISLANDS[def.parent]?.name||'the previous island'}.`);if(state.coins<def.cost)return say(`You need ${def.cost} coins.`);state.coins-=def.cost;unlockIsland(id);return;}else if(action==='sellRare'){const baseEarned=state.amber*10+state.ice*6+state.pearls*15; if(!baseEarned)return say('Gather amber, ice or pearls first.');const earned=Math.floor(baseEarned*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.amber=0;state.ice=0;state.pearls=0;say(`Sold rare materials for ${earned} coins.`);}else if(action==='openCraft'){openPanel('craft');return;}else if(action==='sellStone'){if(state.stone<=0)return say('Mine stone on this island first.');const earned=Math.floor((state.stone*5)*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.stone=0;say(`Sold stone for ${earned} coins.`);}
    else if(action==='pickaxe'){if(state.coins<20)return say('You need 20 coins for the pickaxe upgrade.');state.coins-=20;state.level++;say('Pickaxe upgraded! Stone gathering is now more rewarding.');}
    else if(action==='sellAnimal'){if(state.hides+state.meat<=0)return say('Gather animal materials first.');const earned=Math.floor((state.hides*4+state.meat*3)*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.hides=0;state.meat=0;say(`Sold animal materials for ${earned} coins.`);}
    else if(action==='sellCrystal'){if(!state.crystals)return say('Mine crystals first.');const earned=Math.floor((state.crystals*12)*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.crystals=0;say(`Sold crystals for ${earned} coins.`);}
    else if(action==='sellHerbs'){if(!state.herbs)return say('Gather herbs first.');const earned=Math.floor((state.herbs*7)*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.herbs=0;say(`Sold herbs for ${earned} coins.`);}
    else if(action==='sellSand'){if(!state.sand)return say('Gather desert materials first.');const earned=Math.floor((state.sand*4)*(1+state.legacy.rebirths*0.25));state.coins+=earned;state.runStats.sold+=earned;state.sand=0;say(`Sold desert materials for ${earned} coins.`);}
    else if(action==='animalSupplies'){if(state.coins<12)return say('You need 12 coins.');state.coins-=12;state.seeds+=2;say('Bought supplies: +2 seeds.');}
    else if(action==='needseeds')say('Visit the trader to buy seeds.');
    else if(action==='wait')say('The crop is still growing.');
    else if(action==='owned')say('This island is already yours.');
    updateUI();save();lastActionSignature='';renderActions();
  }
  function performRebirth(){
    const next=state.legacy.rebirths+1;
    state.legacy.rebirths=next;
    state.coins=0;state.wood=next*2;state.fish=next;state.seeds=3+next;
    for(const k of ['stone','hides','meat','crystals','herbs','sand','feathers','pearls','amber','ice'])state[k]=0;
    state.level=1;state.boat=false;state.gear={axe:false,armor:false};state.quests={wood:false,travel:false,treasure:false,guardian:false};state.questClaims={};
    state.runStats={wood:0,fish:0,harvests:0,rare:0,sold:0};state.discoveries={wreck:false,nest:false,glow:false};
    state.expansions={east:false,south:false,crystal:false,swamp:false,desert:false,volcano:false,snow:false,pirate:false,citadel:false};
    state.tiles=new Set();for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)setTile(x,y);
    state.bridges=new Set();state.crops=[];state.objects=[];
    addObject('tree',-1,0);addObject('tree',0,-1);addObject('farm',0,1);addObject('fish',1,0);addObject('seller',-1,1);addObject('eastGate',1,1);addObject('southGate',-1,-1);addObject('shipwreck',1,-1);
    unlockMilestoneRealms();for(const id of Object.keys(state.realms))if(state.realms[id])buildRealm(id);
    state.player.x=0;state.player.y=0.15;state.camera.x=0;state.camera.y=0;state.work=null;
    updateUI();save();lastActionSignature='';renderActions();
    say(`Rebirth ${next}! You keep a permanent +${next*25}% selling bonus and extra starting supplies.`);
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
    if(w.action==='chop'){const gained=state.gear.axe?3:2;state.wood+=gained;state.runStats.wood+=gained;state.quests.wood=true;const oldX=o.x,oldY=o.y;state.objects=state.objects.filter(v=>v!==o);say(`Tree chopped down: +${gained} wood. A new tree will grow elsewhere.`);scheduleTreeRespawn(oldX,oldY);}
    else if(w.action==='fish'){const catchCount=state.activeEvent==='Fish school'?3:1;state.fish+=catchCount;state.runStats.fish+=catchCount;say(state.activeEvent==='Fish school'?`Fish school bonus! +${catchCount} fish.`:'Fishing complete: +1 fish.');}
    else if(w.action==='plant'){
      if(state.seeds<=0){say('You need seeds first.');return;}
      state.seeds--;state.crops.push({x:o.x,y:o.y,planted:Date.now(),grown:false});say('Seed planted. It will grow with time.');
      setTimeout(()=>{const c=state.crops.find(c=>c.x===o.x&&c.y===o.y);if(c){c.grown=true;save();lastActionSignature='';}},12000);
    }else if(w.action==='harvest'){
      const i=state.crops.findIndex(c=>c.x===o.x&&c.y===o.y&&c.grown);if(i>=0){state.crops.splice(i,1);state.seeds+=2;state.runStats.harvests++;say('Harvest complete: +2 seeds.');}else say('The crop is not ready.');
    }else if(w.action==='stone'){state.stone+=1+(state.level>1?1:0);say(`Stone mined: +${1+(state.level>1?1:0)} stone.`);}
    else if(w.action==='hunt'){if(o.kind==='frog'){state.herbs+=1;say('Swamp frog studied: +1 rare herb. The frog will return later.');}else if(o.kind==='fox'){state.hides+=1;state.meat+=1;state.sand+=1;say('Desert fox tracked: +1 hide, +1 meat, +1 desert material. It will return later.');}else{state.hides+=1;state.meat+=1;say('Animal materials gathered: +1 hide and +1 meat. The animal will return later.');}const ax=o.x,ay=o.y;state.objects=state.objects.filter(v=>v!==o);setTimeout(()=>{if(state.expansions.south&&!state.objects.some(v=>v.type==='animal'&&v.x===ax&&v.y===ay))addObject('animal',ax/TILE,ay/TILE);save();lastActionSignature='';},18000);}
    else if(w.action==='crystal'){state.crystals+=1;state.runStats.rare+=1;say('Crystal mined: +1 crystal.');}
    else if(w.action==='amber'){state.amber+=1;state.runStats.rare+=1;say('Amber collected: +1 amber.');}
    else if(w.action==='ice'){state.ice+=2;state.runStats.rare+=2;say('Frost crystals collected: +2 ice.');}
    else if(w.action==='pearl'){state.pearls+=1;state.runStats.rare+=1;say('Pearl found: +1 pearl.');}
    else if(w.action==='treasure'){state.quests.treasure=true;state.coins+=65;state.amber+=2;state.pearls+=2;say('Royal treasure claimed: +65 coins, +2 amber, +2 pearls.');}
    else if(w.action==='guardian'){state.quests.guardian=true;state.coins+=100;state.level+=2;say('Citadel guardian challenge completed! +100 coins and 2 levels.');}
    else if(w.action==='herbs'){state.herbs+=2;say('Gathered +2 rare herbs.');}
    else if(w.action==='sand'){state.sand+=2;say('Collected +2 desert materials.');}
    else if(w.action==='ruins'){state.coins+=8;state.crystals+=1;say('Ancient discovery! +8 coins and +1 crystal.');}
    else if(w.action==='wreck'){if(!state.discoveries.wreck){state.discoveries.wreck=true;state.coins+=12;state.wood+=3;state.fish+=2;say('Shipwreck discovery! +12 coins, +3 wood, +2 fish.');}}
    else if(w.action==='nest'){if(!state.discoveries.nest){state.discoveries.nest=true;state.feathers+=3;state.coins+=5;say('Found fallen feathers and coins: +3 feathers, +5 coins.');}}
    else if(w.action==='glow'){if(!state.discoveries.glow){state.discoveries.glow=true;state.herbs+=4;state.coins+=10;say('Rare glowcaps discovered: +4 herbs, +10 coins.');}}
    updateUI();save();lastActionSignature='';renderActions();
  }
  function updateLivingWorld(dt,t){
    state.worldClock=(state.worldClock+dt/180)%1;
    state.weatherTimer+=dt;state.eventTimer+=dt;
    if(state.weatherTimer>32){state.weatherTimer=0;state.weather=['Clear','Breezy','Rain','Sea mist'][Math.floor(Math.random()*4)];say(`Weather changed: ${state.weather.toLowerCase()}.`);}
    if(state.eventTimer>48){state.eventTimer=0;const events=[['Bird migration',12],['Fish school',14],['Firefly bloom',12],['Shooting stars',10]];const pick=events[Math.floor(Math.random()*events.length)];state.activeEvent=pick[0];state.eventLeft=pick[1];say(`World event: ${state.activeEvent}!`);}
    if(state.eventLeft>0){state.eventLeft-=dt;if(state.eventLeft<=0){if(state.activeEvent==='Bird migration'){state.feathers+=1;say('Bird migration passed overhead: +1 feather.');}else if(state.activeEvent==='Firefly bloom'&&state.expansions.swamp){state.herbs+=1;say('Fireflies revealed rare swamp herbs: +1 herb.');}else if(state.activeEvent==='Shooting stars'){state.coins+=2;say('A meteor fragment was collected: +2 coins.');}state.activeEvent='';updateUI();save();}}
    for(const o of state.objects){if(o.type!=='animal')continue;
      if(state.work?.action==='hunt'&&state.work.target.x===o.x&&state.work.target.y===o.y)continue;
      o.rest=(o.rest||0)-dt;o.pace=o.pace||.35;o.angle=o.angle||0;
      const dx=state.player.x-o.x,dy=state.player.y-o.y,near=Math.hypot(dx,dy)<82;
      if(near){o.angle=Math.atan2(-dy,-dx);o.rest=0;}
      else if(o.rest<=0&&Math.random()<dt*.7){o.angle+=(Math.random()-.5)*2.2;o.rest=1+Math.random()*3;}
      o.moving=near||o.rest<=0;
      if(o.moving){const speed=near?38:15;const nx=o.x+Math.cos(o.angle)*speed*dt,ny=o.y+Math.sin(o.angle)*speed*dt;
        const homeX=o.homeX??o.x,homeY=o.homeY??o.y;
        if(Math.abs(nx-homeX)<TILE*1.35&&Math.abs(ny-homeY)<TILE*1.35&&isWalkable(Math.round(nx/TILE),Math.round(ny/TILE))){o.x=nx;o.y=ny;o.animPhase=(o.animPhase||0)+dt*(near?10:6);}else{o.moving=false;o.angle+=Math.PI*(.55+Math.random()*.25);o.rest=.5;}
      }
    }
    if(state.weather==='Rain'&&state.weatherParticles.length<95){for(let i=0;i<3;i++)state.weatherParticles.push({x:Math.random()*vw,y:-10-Math.random()*vh,v:260+Math.random()*180});}
    if(state.weather!=='Rain')state.weatherParticles=[];
    state.weatherParticles.forEach(p=>{p.x-=dt*45;p.y+=p.v*dt;if(p.y>vh+15){p.y=-10;p.x=Math.random()*vw;}});
    if(state.birds.length<8){for(let i=state.birds.length;i<8;i++)state.birds.push({x:Math.random()*vw,y:Math.random()*vh*.65,phase:Math.random()*7,speed:20+Math.random()*22});}
    state.birds.forEach(b=>{b.x+=b.speed*dt;if(b.x>vw+30){b.x=-30;b.y=Math.random()*vh*.65;}});
    if(state.activeEvent==='Firefly bloom'&&state.fireflies.length<28){for(let i=state.fireflies.length;i<28;i++)state.fireflies.push({x:Math.random()*vw,y:Math.random()*vh,phase:Math.random()*6});}
    if(state.activeEvent!=='Firefly bloom')state.fireflies=[];
  }
  function drawWorldEffects(t){
    const phase=state.worldClock;
    const night=Math.max(0,Math.min(1,(Math.cos(phase*Math.PI*2)+.05)/1.05));
    if(night>.02){ctx.fillStyle=`rgba(7,18,54,${night*.48})`;ctx.fillRect(0,0,vw,vh);}
    if(night>.25){ctx.fillStyle=`rgba(235,242,255,${night*.75})`;for(let i=0;i<42;i++){const sx=(i*97+13)%vw,sy=(i*61+7)%(vh*.72);ctx.fillRect(sx,sy,1.5,1.5);}}
    if(state.weather==='Rain'){
      ctx.strokeStyle='rgba(188,224,245,.42)';ctx.lineWidth=1.2;for(const p of state.weatherParticles){ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-7,p.y+15);ctx.stroke();}
    }else if(state.weather==='Sea mist'){
      ctx.fillStyle='rgba(205,231,230,.13)';ctx.fillRect(0,0,vw,vh);for(let i=0;i<4;i++){const y=(i*vh/4+(t*.012)%vh)%(vh+80)-40;ctx.fillStyle='rgba(224,242,237,.06)';ctx.fillRect(0,y,vw,26);}
    }else if(state.weather==='Breezy'){
      ctx.strokeStyle='rgba(220,245,226,.35)';ctx.lineWidth=1.4;for(let i=0;i<8;i++){const x=(i*113+t*.09)%(vw+40)-20,y=(i*67+t*.025)%vh;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+8,y-3,x+17,y);ctx.stroke();}
    }
    if(state.activeEvent==='Fish school'){for(let i=0;i<6;i++){const x=(i*137+t*.04)%(vw+20)-10,y=(i*83+Math.sin(t*.003+i)*12)%(vh*.8);ctx.strokeStyle='rgba(172,245,239,.8)';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,4+(i%3)*2,0,Math.PI*1.65);ctx.stroke();}}
    if(state.activeEvent==='Shooting stars')for(let i=0;i<3;i++){const x=(t*.18+i*vw/3)%(vw+80)-40,y=(i*47+(t*.04)%vh*.3);ctx.strokeStyle='rgba(255,244,181,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-20,y+8);ctx.stroke();}
    if(state.activeEvent==='Bird migration')for(let i=0;i<5;i++){const x=(t*.12+i*70)%(vw+40)-20,y=vh*.2+Math.sin(t*.002+i)*12;ctx.strokeStyle='#1d3740';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(x-5,y+2);ctx.quadraticCurveTo(x,y-4,x+3,y+1);ctx.quadraticCurveTo(x+7,y-4,x+10,y+2);ctx.stroke();}
    if(state.activeEvent==='Firefly bloom')for(const f of state.fireflies){const a=.35+.55*(.5+.5*Math.sin(t*.006+f.phase));ctx.fillStyle=`rgba(213,255,126,${a})`;ctx.beginPath();ctx.arc(f.x,f.y,2.2,0,Math.PI*2);ctx.fill();}
    const mins=Math.floor(phase*24*60),hh=String(Math.floor(mins/60)).padStart(2,'0'),mm=String(mins%60).padStart(2,'0');
    roundRect(12,60,Math.min(vw-24,240),27,10,'rgba(9,29,39,.72)','rgba(255,255,255,.18)');ctx.fillStyle='#effafa';ctx.font='12px system-ui';ctx.textAlign='left';ctx.fillText(`${night>.55?'🌙':'☀️'} ${hh}:${mm}  •  ${state.weather}${state.activeEvent?'  •  '+state.activeEvent:''}`,22,78);
  }
  function draw(t){
    drawOcean(t);
    drawSmallIslets(t);
    const visible=[];
    for(const k of state.tiles){const [x,y]=k.split(',').map(Number);visible.push([x,y]);}
    visible.sort((a,b)=>a[1]-b[1]);
    visible.forEach(([x,y])=>drawTile(x,y));
    for(const k of state.bridges){const [x,y]=k.split(',').map(Number);drawBridge(x,y,t);}
    state.objects.forEach(o=>{if(isWalkable(Math.round(o.x/TILE),Math.round(o.y/TILE)))drawObject(o,t);});
    drawPlayer(t);
    for(const b of state.birds){const flap=Math.sin(t*.012+b.phase)*3;ctx.strokeStyle='rgba(22,48,56,.7)';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(b.x-5,b.y+flap);ctx.quadraticCurveTo(b.x-2,b.y-4,b.x,b.y);ctx.quadraticCurveTo(b.x+3,b.y-4,b.x+6,b.y+flap);ctx.stroke();}
    drawWorldEffects(t);
  }
  function update(dt,t){
    updateLivingWorld(dt,t);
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