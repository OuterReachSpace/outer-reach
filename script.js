// Graphics files live in the assets folder instead of inside the code.
const outerReachAssets = (() => {
  const button = document.getElementById('loadGraphics');
  const picker = document.getElementById('graphicsFolder');
  const pending = new Map();
  const loadedFiles = new Map();
  const urls = new Map();
  let version = 0;

  function load(image, path) {
    const name = path.split('/').pop();
    if (!pending.has(name)) pending.set(name, new Set());
    pending.get(name).add(image);
    image.addEventListener('error', () => {
      button.hidden = false;
      button.textContent = 'Load graphics';
    });
    image.src = urls.get(name) || path;
  }

  // In a local extracted project, the browser loads the assets normally.
  // In CodePen, select the extracted assets folder to supply the same files.
  button.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => {
    const count = ++version;
    for (const file of picker.files) {
      if (!pending.has(file.name)) continue;
      loadedFiles.set(file.name, file);
      const previous = urls.get(file.name);
      const url = URL.createObjectURL(file);
      urls.set(file.name, url);
      for (const image of pending.get(file.name)) image.src = url;
      if (previous) URL.revokeObjectURL(previous);
    }
    const missing = [...pending.keys()].filter(name => !loadedFiles.has(name));
    button.textContent = missing.length ? 'Load remaining graphics' : 'Graphics loaded';
    if (!missing.length) setTimeout(() => {
      if (version === count) button.hidden = true;
    }, 1800);
    picker.value = '';
  });
  return {load};
})();

// Keep the Sun icon consistent when assets are supplied through CodePen.
const outerReachSunIcon = new Image();
outerReachSunIcon.onload = () => {
  document.getElementById('exploreSun').style.backgroundImage = 'url("' + outerReachSunIcon.src + '")';
};
outerReachAssets.load(outerReachSunIcon, 'assets/sun-icon.webp');
// 9.5 — flight log. The Set stores each destination only once.
(() => {
  const q = id => document.getElementById(id);
  const destinations = [
    'Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Sun',
    'Milky Way','Andromeda','Triangulum','Whirlpool','Sombrero'
  ];
  const storageKey = 'outer-reach-flight-log-94';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
  const visited = new Set(Array.isArray(saved.visited) ? saved.visited.filter(name=>destinations.includes(name)) : []);
  let quizBest = Number.isFinite(saved.quizBest) ? saved.quizBest : null;
  const log = q('flightLog');
  function updateLog() {
    q('logCount').textContent = visited.size + '/' + destinations.length;
    q('logProgress').value = visited.size;
    q('logEntries').replaceChildren();
    for (const name of destinations) {
      const row = document.createElement('div');
      row.className = 'log-entry';
      const label = document.createElement('span');
      const status = document.createElement('span');
      label.textContent = name;
      status.textContent = visited.has(name) ? 'Visited' : 'Not visited';
      status.className = visited.has(name) ? 'visited' : '';
      row.append(label,status);
      q('logEntries').append(row);
    }
    q('logQuiz').textContent = quizBest === null ? 'No completed quiz yet.' : 'Best quiz score: ' + quizBest + '%';
    try { localStorage.setItem(storageKey,JSON.stringify({visited:[...visited],quizBest})); } catch {}
  }
  document.addEventListener('outerreach:visit', event => {
    // Translate the observatory titles to the short names used by the log.
    const name = destinations.find(item => event.detail === item || event.detail === item + ' Galaxy');
    if (name) { visited.add(name); updateLog(); }
  });
  document.addEventListener('outerreach:quiz', event => {
    quizBest = Math.max(quizBest ?? 0,event.detail); updateLog();
  });
  q('exploreSun').addEventListener('click',()=>{visited.add('Sun');updateLog();});
  q('openLog').addEventListener('click',()=>log.showModal());
  q('closeLog').addEventListener('click',()=>log.close());
  updateLog();
})();

// OUTER REACH 9.5 — complete JavaScript
(() => {
'use strict';
// 01 — settings: change these to perform your own experiments.
const settings = { resolution: 320, fps: 30, rotationSpeed: 0.35, zoomEase: 7, ringTilt: -0.34, ringDensity: 100 };
const TAU = Math.PI * 2;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const wrap = n => ((n % 1) + 1) % 1;
const mix = (a,b,t) => a+(b-a)*t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 02 — data objects: facts and visual settings in one place.
const planets = {
  mercury: {name:'Mercury',code:'01',type:'Terrestrial planet',radius:'2,440 km',distance:'57.9 million km',day:'58.7 Earth days',year:'88 Earth days',spin:1407.6,tilt:.01,colors:[[52,48,46],[125,119,110],[195,187,172]],description:'The smallest planet and the closest to the Sun. Its rocky surface is heavily cratered.',notes:['Mercury has almost no atmosphere.','It has no natural moons.','Its year lasts only 88 Earth days.'],url:'https://science.nasa.gov/mercury/facts/',map:null},
  venus: {name:'Venus',code:'02',type:'Terrestrial planet',radius:'6,052 km',distance:'108.2 million km',day:'243 Earth days (retrograde)',year:'225 Earth days',spin:5832,tilt:.05,colors:[[111,80,39],[186,147,86],[246,224,171]],description:'A rocky planet hidden by thick clouds. Its carbon dioxide atmosphere traps heat, making it the hottest planet.',notes:['Venus rotates in the opposite direction to most planets.','Its clouds contain sulfuric acid.','It has no natural moons.'],url:'https://science.nasa.gov/venus/venus-facts/',map:null},
  earth: {name:'Earth',code:'03',type:'Terrestrial planet',radius:'6,371 km',distance:'149.7 million km',day:'23.9 hours',year:'365.25 days',spin:23.9,tilt:.41,colors:[[15,45,94],[47,111,151],[120,151,99]],description:'A rocky world with liquid oceans, a nitrogen-rich atmosphere and the only known biosphere.',notes:['Liquid water covers most of its surface.','Earth has one natural satellite: the Moon.','Its atmosphere helps regulate surface temperature.'],url:'https://science.nasa.gov/earth/facts/',map:'https://maps.jpl.nasa.gov/tmaps/pix/ear0xuu2.jpg'},
  mars: {name:'Mars',code:'04',type:'Terrestrial planet',radius:'3,390 km',distance:'227.9 million km',day:'24.6 hours',year:'687 Earth days',spin:24.6,tilt:.44,colors:[[85,42,30],[170,88,56],[220,149,97]],description:'A cold, dusty desert with ancient valleys, giant volcanoes and a thin atmosphere.',notes:['Iron oxides give the surface its reddish color.','Olympus Mons is an enormous shield volcano.','Evidence suggests ancient Mars had liquid water.'],url:'https://science.nasa.gov/mars/facts/',map:'https://maps.jpl.nasa.gov/tmaps/pix/mar0kuu2.jpg'},
  jupiter: {name:'Jupiter',code:'05',type:'Gas giant',radius:'69,911 km',distance:'778 million km',day:'9.9 hours',year:'11.9 Earth years',spin:9.9,tilt:.05,colors:[[112,70,47],[181,133,96],[232,211,175]],description:'The largest planet, with thick hydrogen and helium layers, colorful clouds and powerful storms.',notes:['The Great Red Spot is a long-lived storm.','Jupiter has the shortest planetary rotation period.','Its four large Galilean moons include Europa and Ganymede.'],url:'https://science.nasa.gov/jupiter/jupiter-facts/',map:'https://maps.jpl.nasa.gov/tmaps/pix/jup0vss1.jpg'},
  saturn: {name:'Saturn',code:'06',type:'Gas giant',radius:'58,232 km',distance:'1.4 billion km',day:'10.7 hours',year:'29.5 Earth years',spin:10.7,tilt:.47,colors:[[133,108,72],[202,174,123],[241,222,181]],description:'The second-largest planet, a pale golden gas giant surrounded by an extraordinary system of icy rings.',notes:['The rings contain countless pieces of ice and rock.','Saturn is mainly hydrogen and helium.','Its large moon Titan has a thick atmosphere.'],url:'https://science.nasa.gov/saturn/facts/',map:null},
  uranus: {name:'Uranus',code:'07',type:'Ice giant',radius:'25,362 km',distance:'2.87 billion km',day:'17.2 hours (retrograde)',year:'84 Earth years',spin:17.2,tilt:1.7,colors:[[57,116,130],[115,184,193],[191,226,228]],description:'A pale blue-green ice giant with an extreme axial tilt, so it spins nearly on its side.',notes:['Methane absorbs red light, contributing to its color.','Its ring system is faint.','Its unusual tilt produces extreme seasonal patterns.'],url:'https://science.nasa.gov/uranus/facts/',map:null},
  neptune: {name:'Neptune',code:'08',type:'Ice giant',radius:'24,622 km',distance:'4.50 billion km',day:'16.1 hours',year:'165 Earth years',spin:16.1,tilt:.49,colors:[[30,64,108],[66,117,165],[155,195,224]],description:'The outermost planet, an ice giant with a cold atmosphere and powerful winds.',notes:['Neptune takes roughly 165 Earth years to orbit the Sun.','Its large moon Triton orbits in the opposite direction to Neptune’s rotation.','Its atmosphere contains methane.'],url:'https://science.nasa.gov/neptune/neptune-facts/',map:null}
};
// 03 — mathematical noise: makes textures without external dependencies.
function hash(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function noise(u,v,gx,gy){const x=wrap(u)*gx,y=clamp(v,0,1)*gy,ix=Math.floor(x),iy=Math.floor(y);let a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);return mix(mix(hash(ix%gx,iy),hash((ix+1)%gx,iy),a),mix(hash(ix%gx,iy+1),hash((ix+1)%gx,iy+1),a),b);}
function fbm(u,v){return .52*noise(u,v,7,4)+.28*noise(u,v,18,10)+.14*noise(u,v,45,25)+.06*noise(u,v,100,70);}
const TW=640, TH=320, SW=1536, SH=768;
function procedural(key){const data=new Uint8ClampedArray(TW*TH*4),p=planets[key];for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){const u=x/TW,v=y/TH,n=fbm(u,v),i=(y*TW+x)*4;let rgb;
 if(['saturn','jupiter','uranus','neptune','venus'].includes(key)){
  const w=v+(noise(u,v,12,24)-.5)*(key==='saturn'?.012:.035);
  const bands=.5+.24*Math.sin(w*TAU*13)+.10*Math.sin(w*TAU*31)+.13*(noise(u,w,16,85)-.5);
  const strength=key==='uranus'?.15:key==='neptune'?.4:key==='venus'?.55:1;const c=clamp(.5+(bands-.5)*strength+(n-.5)*.25,0,1);rgb=p.colors[0].map((q,k)=>mix(q,p.colors[2][k],c));
  if(key==='jupiter'){const dx=Math.min(Math.abs(u-.3),1-Math.abs(u-.3))/.067,dy=(v-.61)/.032,storm=clamp(1-dx*dx-dy*dy,0,1);rgb=rgb.map((q,k)=>mix(q,[177,78,49][k],storm*.92));}
 }else if(key==='earth'){
  // A stylized fallback, not a geographical map.
  const land=n+.06*Math.sin(u*TAU*3)>.54;rgb=(land?[76,119,70]:[23,74,135]).map(q=>q+(n-.5)*75);const cloud=clamp((noise(u,v,25,12)-.68)*3.2,0,.65);rgb=rgb.map(q=>mix(q,235,cloud));
  if(v<.065||v>.935)rgb=rgb.map(q=>mix(q,235,.85));
 }else{rgb=p.colors[0].map((q,k)=>mix(q,p.colors[2][k],clamp(n+.12*(noise(u,v,40,25)-.5),0,1)));if(key==='mars'&&(v<.045||v>.955))rgb=rgb.map(q=>mix(q,225,.8));if(key==='mercury'){for(let k=0;k<5;k++){const a=hash(k+21,3),b=.12+hash(k+21,4)*.76,dx=Math.min(Math.abs(u-a),1-Math.abs(u-a)),dy=v-b,d=Math.hypot(dx*2,dy),r=.018+hash(k,4)*.035;const shadow=Math.exp(-((d/r)**2)*3)*.35,edge=Math.exp(-((d/r-1)**2)*38)*.22;rgb=rgb.map(q=>q*(1-shadow)+edge*90);}}}
 data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];data[i+3]=255;
}return data;}
const textures={},mapState={};
for(const key of Object.keys(planets)){textures[key]=procedural(key);mapState[key]='Illustration';}

// 8.0 — embedded Earth geographic mask; no network required.
const earthMask = new Image();
earthMask.onload = () => {
  if (mapState.earth === 'JPL map') return;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = TW; maskCanvas.height = TH;
  const maskCtx = maskCanvas.getContext('2d');
  maskCtx.drawImage(earthMask, 0, 0);
  const mask = maskCtx.getImageData(0, 0, TW, TH).data;
  const data = new Uint8ClampedArray(TW * TH * 4);
  for (let y=0; y<TH; y++) for (let x=0; x<TW; x++) {
    const u=x/TW, v=y/TH, i=(y*TW+x)*4, n=fbm(u,v);
    const land=mask[i]/255;
    const dry=clamp((n-.48)*3 + .35*Math.cos((v-.35)*18),0,1);
    const ground=[mix(51,179,dry),mix(103,154,dry),mix(57,89,dry)];
    const ocean=[12+17*n,51+43*n,101+53*n];
    const clouds=clamp((noise(u,v,24,12)*.72+noise(u,v,68,38)*.28-.62)*3.3,0,.85);
    const ice=clamp((Math.abs(v-.5)-.40)*18,0,1);
    for(let k=0;k<3;k++) data[i+k]=mix(mix(mix(ocean[k],ground[k],land),230,ice*land),243,clouds);
    data[i+3]=255;
  }
  textures.earth=data;mapState.earth='Geographic illustration';if(selected==='earth')updateStatus();
};
outerReachAssets.load(earthMask, 'assets/earth-geography.png');

// 04 — load real image maps. CORS/network failure keeps the built-in fallback.
function loadMap(key){const url=planets[key].map;if(!url)return;const image=new Image();image.crossOrigin='anonymous';image.onload=()=>{try{const c=document.createElement('canvas');c.width=TW;c.height=TH;const context=c.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0,TW,TH);textures[key]=context.getImageData(0,0,TW,TH).data;mapState[key]='JPL map';if(key===selected)updateStatus();}catch(e){console.warn(key,'map unavailable; keeping illustration',e);}};image.onerror=()=>console.warn(key,'map unavailable; keeping illustration');image.src=url;}
// 05 — geometry: convert screen pixels to longitude, latitude and light.
const geometryCache=new Map();let dynamicGeometry=null;
function geometry(size,key,pitch=0,lightAngle=-35){const dynamic=pitch!==0||lightAngle!==-35;const cacheKey=size+key;const tag=cacheKey+":"+pitch.toFixed(3)+":"+lightAngle;if(dynamic&&dynamicGeometry?.tag===tag)return dynamicGeometry.points;if(!dynamic&&geometryCache.has(cacheKey))return geometryCache.get(cacheKey);const p=planets[key]||{tilt:0},ct=Math.cos(p.tilt),st=Math.sin(p.tilt),cp=Math.cos(pitch),sp=Math.sin(pitch),lx=Math.sin(lightAngle*Math.PI/180),lz=Math.cos(lightAngle*Math.PI/180),norm=Math.hypot(lx,.36,lz),points=[];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const nx=(x+.5)*2/size-1,ny=(y+.5)*2/size-1,d=nx*nx+ny*ny;if(d>1)continue;const z=Math.sqrt(1-d),px=nx*ct+ny*st,py=-nx*st+ny*ct;const u=Math.atan2(px,py*sp+z*cp)/TAU+.5,v=.5+Math.asin(clamp(py*cp-z*sp,-1,1))/Math.PI;const light=Math.max(0,(nx*lx-ny*.36+z*lz)/norm);const rim=(1-z)**3,shade=key==='secondary:sun'?.76+.24*Math.pow(z,.6):.065+.935*Math.pow(light,.78);points.push({i:(y*size+x)*4,u,row:key==='secondary:sun'?clamp(Math.floor(v*SH),0,SH-1)*SW:clamp(Math.floor(v*TH),0,TH-1)*TW,shade,rimLight:rim*(.2+.8*light)*(key==='earth'?42:19),alpha:clamp((1-Math.sqrt(d))*size,0,1)*255});}
 if(dynamic)dynamicGeometry={tag,points};else geometryCache.set(cacheKey,points);return points;}
// 06 — Canvas renderer. Sample a shifting texture; shade it like a sphere.
const buffers=new Map();
function sphere(key,size,rotation,pitch=0,light=-35){let b=buffers.get(size);if(!b){const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');b={c,ctx,frame:ctx.createImageData(size,size)};buffers.set(size,b);}const d=b.frame.data,tex=textures[key],textureWidth=key==='secondary:sun'?SW:TW;d.fill(0);
 // Performance — reuse the lighting calculation instead of repeating it for every frame.
 const shift=wrap(rotation/TAU),hasRim=atmosphereEnabled&&key!=='mercury'&&!key.startsWith('secondary:');
 for(const p of geometry(size,key,pitch,light)){let u=p.u+shift;if(u>=1)u-=1;const tx=u*textureWidth,l=Math.floor(tx),f=tx-l,i=(p.row+l)*4,j=(p.row+(l+1===textureWidth?0:l+1))*4;const shade=p.shade,rim=hasRim?p.rimLight:0;d[p.i]=mix(tex[i],tex[j],f)*shade+rim*.4;d[p.i+1]=mix(tex[i+1],tex[j+1],f)*shade+rim*.7;d[p.i+2]=mix(tex[i+2],tex[j+2],f)*shade+rim;d[p.i+3]=p.alpha;}
 b.ctx.putImageData(b.frame,0,0);return b.c;}
// 07 — layered rings. The back half is drawn first, then the planet, then the front.
function rings(ctx,cx,cy,r,front,mini){const count=mini?28:settings.ringDensity;ctx.save();for(let i=0;i<count;i++){const t=i/count;if(t>.37&&t<.43||t>.81&&t<.85)continue;const a=r*(1.24+t*.72),n=hash(i,9),c=Math.floor(155+n*68);ctx.strokeStyle=`rgba(${c},${Math.floor(c*.94)},${Math.floor(c*.83)},${(.23+n*.4)*(front?1:.78)})`;ctx.lineWidth=Math.max(.6,r/count*.9);ctx.beginPath();ctx.ellipse(cx,cy,a,a*.36,settings.ringTilt,front?0:Math.PI,front?Math.PI:TAU);ctx.stroke();}ctx.restore();}

// 8.0 — graphics engine. A shader computes the visible 3D sphere surface.
let graphicsQuality = 'balanced', cameraPitch = 0, lightAngle = -35, atmosphereEnabled = true;
const renderSizes = {low:256, balanced:448, high:640};
function createGPU(){
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', {alpha:true, antialias:false, preserveDrawingBuffer:true, premultipliedAlpha:false});
  if(!gl) return null;
  const vertex = `attribute vec2 aPosition; void main(){gl_Position=vec4(aPosition,0.0,1.0);}`;
  const fragment = `precision mediump float;
    uniform sampler2D uTexture;
    uniform float uSpin,uTilt,uPitch,uLight,uSize,uAtmosphere;
    uniform vec3 uAir;
    const float PI=3.14159265359;
    void main(){
      vec2 p=vec2(gl_FragCoord.x/uSize*2.0-1.0,1.0-gl_FragCoord.y/uSize*2.0);
      float d=dot(p,p); if(d>1.0){gl_FragColor=vec4(0.0);return;}
      float z=sqrt(max(0.0,1.0-d));
      // Surface normal and coordinates on the sphere, not a flat image rotation.
      vec3 n=vec3(p.x,p.y,z);
      float ct=cos(uTilt),st=sin(uTilt);
      vec3 q=vec3(n.x*ct+n.y*st,-n.x*st+n.y*ct,n.z);
      float cp=cos(uPitch),sp=sin(uPitch);
      q=vec3(q.x,q.y*cp-q.z*sp,q.y*sp+q.z*cp);
      float u=fract(atan(q.x,q.z)/(2.0*PI)+0.5+uSpin/(2.0*PI));
      float v=0.5+asin(clamp(q.y,-1.0,1.0))/PI;
      vec3 base=texture2D(uTexture,vec2(u,v)).rgb;
      // Directional light and curved horizon glow.
      float a=uLight*PI/180.0;
      vec3 sun=normalize(vec3(sin(a),-0.36,cos(a)));
      float diffuse=max(dot(n,sun),0.0);
      float shade=0.055+0.945*pow(diffuse,0.76);
      float rim=pow(1.0-z,3.0)*(0.12+0.88*diffuse)*uAtmosphere;
      vec3 color=base*shade+uAir*rim*0.38;
      float alpha=clamp((1.0-sqrt(d))*uSize,0.0,1.0);
      gl_FragColor=vec4(color,alpha);
    }`;
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
  const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const names=['uTexture','uSpin','uTilt','uPitch','uLight','uSize','uAtmosphere','uAir'];const uniforms=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
  const gpuTextures=new Map();
  function texture(key){let t=gpuTextures.get(key);if(!t){t={tex:gl.createTexture(),source:null};gpuTextures.set(key,t);}gl.bindTexture(gl.TEXTURE_2D,t.tex);if(t.source!==textures[key]){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,TW,TH,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(textures[key].buffer,textures[key].byteOffset,textures[key].byteLength));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);t.source=textures[key];}}
  function render(key,rotation,pitch,size,light){if(gl.isContextLost())return null;if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size);}gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);texture(key);gl.uniform1i(uniforms.uTexture,0);gl.uniform1f(uniforms.uSize,size);gl.uniform1f(uniforms.uSpin,rotation);gl.uniform1f(uniforms.uTilt,planets[key].tilt);gl.uniform1f(uniforms.uPitch,pitch);gl.uniform1f(uniforms.uLight,light);gl.uniform1f(uniforms.uAtmosphere,atmosphereEnabled&&key!=='mercury'?1:0);const air=key==='earth'?[.20,.48,1]:key==='mars'?[.95,.46,.21]:[.55,.67,.83];gl.uniform3f(uniforms.uAir,...air);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return canvas;}
  return {render,canvas};
}
let gpu=null;try{gpu=createGPU();}catch(e){console.warn('WebGL unavailable; using Canvas',e);}
// Cache static backgrounds rather than rebuilding the stars on every frame.
const backgroundCache=new Map();
function sceneBackground(w,h,kind='space'){
  const k=w+'x'+h+kind;if(backgroundCache.has(k))return backgroundCache.get(k);
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
  // Only draw transparent stars and a contained glow, so the CSS sky shows through.
  for(let i=0;i<125;i++){ctx.fillStyle=`rgba(205,225,255,${.12+hash(i,5)*.45})`;const s=i%17===0?2:1;ctx.fillRect(hash(i,2)*w,hash(i,3)*h,s,s);}
  if(kind==='hero'){
    const sx=w*.20,sy=h*.24,sr=Math.min(w,h)*.073,haloR=sr*2.9;
    const glow=ctx.createRadialGradient(sx,sy,sr*.6,sx,sy,haloR);
    glow.addColorStop(0,'#ffd48888');glow.addColorStop(.35,'#ffba5840');glow.addColorStop(1,'#ffba5800');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(sx,sy,haloR,0,TAU);ctx.fill();
    const disk=ctx.createRadialGradient(sx-sr*.2,sy-sr*.2,0,sx,sy,sr);
    disk.addColorStop(0,'#fffbe8');disk.addColorStop(.6,'#ffdc8e');disk.addColorStop(1,'#fca94c');
    ctx.fillStyle=disk;ctx.beginPath();ctx.arc(sx,sy,sr,0,TAU);ctx.fill();
  }
  if(backgroundCache.size>12)backgroundCache.clear();backgroundCache.set(k,c);return c;
}

// Selected natural satellites. The display speeds and distances are schematic.
const moons={
  earth:[{name:'Moon',color:'#c6c8cb',speed:.30,fact:'A rocky, cratered world and Earth’s only natural moon.'}],
  mars:[{name:'Phobos',color:'#a89b8b',speed:1.1,fact:'The larger of Mars’s two small, irregular moons.'},{name:'Deimos',color:'#b6afa3',speed:.55,fact:'The smaller of Mars’s two moons.'}],
  jupiter:[{name:'Io',color:'#e5c361',speed:.90,fact:'A volcanically active world.'},{name:'Europa',color:'#d5c4a4',speed:.70,fact:'An icy moon with evidence of an ocean beneath its surface.'},{name:'Ganymede',color:'#a9a49b',speed:.45,fact:'The largest moon in the solar system.'},{name:'Callisto',color:'#9a9187',speed:.30,fact:'A heavily cratered icy and rocky world.'}],
  saturn:[{name:'Titan',color:'#dca25a',speed:.40,fact:'Saturn’s largest moon, with a thick atmosphere and lakes of liquid hydrocarbons.'},{name:'Enceladus',color:'#dbe9f3',speed:.85,fact:'An icy moon with a subsurface ocean and plumes of water.'},{name:'Rhea',color:'#b3b8bf',speed:.55,fact:'An icy, cratered moon.'}],
  uranus:[{name:'Titania',color:'#bdb5aa',speed:.40,fact:'The largest moon of Uranus.'},{name:'Miranda',color:'#b1bac6',speed:.80,fact:'An icy world with unusual cliffs and disrupted terrain.'}],
  neptune:[{name:'Triton',color:'#d6b6b6',speed:-.50,fact:'Neptune’s largest moon, with a retrograde orbit.'}]
};
let moonTime=0,moonsVisible=true,lastMoonHits=[];
function moonPositions(key,w,h,r){
 const list=moons[key]||[],cx=w/2,cy=h/2;
 return list.map((m,i)=>{const a=moonTime*m.speed+i*1.7+.65,limit=Math.min(w*.45,h*.70),rx=Math.min(limit,r*(key==='saturn'?2.20:1.36)+i*Math.min(w*.037,25)),ry=rx*.41;return {m,x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry,rx,ry,front:Math.sin(a)>=0,size:Math.max(6,Math.min(13,r*.065)),i};});
}
function drawMoon(ctx,x,y,r,m,detail=false){
 const g=ctx.createRadialGradient(x-r*.35,y-r*.35,0,x,y,r);g.addColorStop(0,'#f1ede4');g.addColorStop(.38,m.color);g.addColorStop(1,'#222a36');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
 if(detail){ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.clip();for(let i=0;i<16;i++){let a=hash(i,91)*TAU,d=hash(i,92)*r*.85;ctx.fillStyle='#20202b25';ctx.beginPath();ctx.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.04+hash(i,93)*.13),r*.065,a,0,TAU);ctx.fill();}ctx.restore();}
}
function renderMoons(key){const list=moons[key]||[],container=$('moonList'),detail=$('moonDetail');container.replaceChildren();detail.hidden=true;$('moonCount').textContent=list.length?list.length+' FEATURED':'';$('showMoons').disabled=!list.length;$('moonStatus').textContent=list.length?'Click a moon to explore':'No natural moons';
 if(!list.length){container.innerHTML='<span class="moon-empty">This planet has no natural moons.</span>';return;}
 list.forEach(m=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Explore '+m.name);const dot=document.createElement('span');dot.className='moon-dot';dot.style.setProperty('--moon',m.color);b.append(dot,document.createTextNode(m.name));b.onclick=()=>openBody(key,m,b);container.append(b);});
}

// 08 — compose the scene and scale it around its center (zoom).
function draw(canvas,key,angle,zoom=1,mini=false,isolated=false){const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,cx=w*.5,cy=h*.5,r=Math.min(w/(key==='saturn'?4.15:2.7),h/2.65)*zoom;ctx.clearRect(0,0,w,h);
 if(!mini&&!isolated)ctx.drawImage(sceneBackground(w,h,canvas===hero?'hero':'space'),0,0);
 const satellites=canvas===view&&moonsVisible?moonPositions(key,w,h,r):[];
 if(canvas===view)lastMoonHits=satellites.filter(o=>o.front||Math.hypot(o.x-cx,o.y-cy)>r+o.size);
 for(const o of satellites){ctx.strokeStyle='#87b5dd25';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(cx,cy,o.rx,o.ry,0,0,TAU);ctx.stroke();}
 function paintMoon(o){drawMoon(ctx,o.x,o.y,o.size,o.m);ctx.font='12px Arial';ctx.textAlign='center';ctx.fillStyle='#c1d5ea';ctx.fillText(o.m.name,o.x,o.y+o.size+14);}
 for(const o of satellites)if(!o.front)paintMoon(o);
 if(key==='saturn')rings(ctx,cx,cy,r,false,mini);
 const glow=ctx.createRadialGradient(cx,cy,r*.90,cx,cy,r*1.12);glow.addColorStop(0,'#a3bce100');glow.addColorStop(.45,key==='saturn'?'#e2c58b22':'#8dc5ff29');glow.addColorStop(1,'#8dc5ff00');if(atmosphereEnabled&&key!=='mercury'){ctx.fillStyle=glow;ctx.fillRect(cx-r*1.12,cy-r*1.12,r*2.24,r*2.24);}
 const size=mini?100:renderSizes[graphicsQuality];const img=(!mini&&gpu?gpu.render(key,angle,canvas===view?cameraPitch:0,size,canvas===view?lightAngle:-35):null)||sphere(key,mini?100:Math.min(size,graphicsQuality==='high'?384:320),angle,canvas===view?cameraPitch:0,canvas===view?lightAngle:-35);ctx.drawImage(img,cx-r,cy-r,r*2,r*2);if(key==='saturn')rings(ctx,cx,cy,r,true,mini);for(const o of satellites)if(o.front)paintMoon(o);
}
// 09 — connect data to HTML, create selectable planet cards.
const $=id=>document.getElementById(id),hero=$('heroCanvas'),view=$('viewCanvas'),cards=$('planetCards');if(!hero||!view||!cards)return;
let featured='saturn';
let selected='saturn',paused=reduced,zoom=1,targetZoom=1,speed=1,dragging=false,startX=0,startY=0;
const angles=Object.fromEntries(Object.keys(planets).map((key,i)=>[key,i*.4])),thumbs={};
for(const [key,p] of Object.entries(planets)){const button=document.createElement('button');button.type='button';button.className='planet-card';button.dataset.planet=key;button.setAttribute('aria-pressed','false');button.innerHTML=`<span class="number">${p.code} / DESTINATION</span><canvas width="220" height="156" aria-hidden="true"></canvas><strong>${p.name}<span class="arrow">↗</span></strong><small>${p.type}</small>`;cards.appendChild(button);thumbs[key]=button.querySelector('canvas');button.addEventListener('click',()=>select(key,true));}
// 09B — orbital map: sine and cosine translate angles into screen coordinates.
const orbitData={mercury:[.387,.241,9,'#aaa197'],venus:[.723,.615,13,'#dec58f'],earth:[1,1,14,'#6aa8d8'],mars:[1.524,1.881,11,'#d58b67'],jupiter:[5.203,11.86,23,'#d8ae8b'],saturn:[9.537,29.55,20,'#e3c68f'],uranus:[19.19,84,17,'#a0dbe1'],neptune:[30.07,164.8,17,'#6fa3dc']};
const orbitNodes={},orbitButtons={},orbitAngles={};
let orbitPaused=reduced,orbitSpeed=1;
const keys=Object.keys(planets);
keys.forEach((key,i)=>{
 const p=planets[key],d=orbitData[key],rx=70+i*53,ry=43+i*30;
 const path=document.createElementNS('http://www.w3.org/2000/svg','ellipse');
 path.setAttribute('cx',500);path.setAttribute('cy',290);path.setAttribute('rx',rx);path.setAttribute('ry',ry);path.setAttribute('fill','none');path.setAttribute('stroke','#7790ae');path.setAttribute('stroke-opacity','.25');path.setAttribute('stroke-width','1');$('orbitPaths').appendChild(path);
 const node=document.createElement('button');node.type='button';node.className='orbit-node';node.setAttribute('aria-label','Explore '+p.name);node.style.setProperty('--dot',d[2]+'px');node.style.setProperty('--planet',d[3]);node.innerHTML='<span class="dot"></span><span class="orbit-label">'+p.name+'</span>';node.addEventListener('click',()=>select(key,true));$('orbitNodes').appendChild(node);orbitNodes[key]={node,rx,ry};orbitAngles[key]=i*2.1+.4;
 const b=document.createElement('button');b.type='button';b.textContent=p.name;b.addEventListener('click',()=>select(key,true));$('orbitLegend').appendChild(b);orbitButtons[key]=b;
});
let lastOrbitPaint=null;
function orbitFrame(dt,paint=true){for(const key of keys){const o=orbitNodes[key];if(!orbitPaused)orbitAngles[key]=(orbitAngles[key]+dt*.55*orbitSpeed/Math.sqrt(orbitData[key][1]))%TAU;if(!paint)continue;const a=orbitAngles[key];o.node.style.left=(50+Math.cos(a)*o.rx/10)+'%';o.node.style.top=(50+Math.sin(a)*o.ry/5.8)+'%';}}
$('orbitPause').textContent=orbitPaused?'Resume orbits':'Pause orbits';$('orbitPause').addEventListener('click',()=>{orbitPaused=!orbitPaused;$('orbitPause').textContent=orbitPaused?'Resume orbits':'Pause orbits';});$('orbitSpeed').addEventListener('input',e=>{orbitSpeed=Number(e.target.value);$('orbitSpeedText').textContent=orbitSpeed.toFixed(1)+'×';});
$('planetSearch').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();let count=0;for(const b of cards.children){const p=planets[b.dataset.planet];b.hidden=!(p.name+' '+p.type).toLowerCase().includes(q);if(!b.hidden)count++;}$('searchCount').textContent=count+' destination'+(count===1?'':'s');});
function updateStatus(){$('textureStatus').textContent=mapState[selected];}
// 7.0 — a reusable dictionary of science terms.
const glossary = {
  'Mean radius': 'The average distance from a planet’s centre to its surface.',
  'Astronomical unit (AU)': 'The average distance from Earth to the Sun.',
  'Average distance from Sun': 'The average distance between a planet and the Sun.',
  'Rotation period': 'How long a planet takes to spin once.',
  'Orbital period': 'How long a planet takes to orbit the Sun.',
  'Retrograde': 'Moving or spinning in the opposite direction to the usual direction.',
  'Axial tilt': 'How much a planet’s rotation axis is tilted.',
  'Terrestrial planet': 'A planet made mostly of rock and metal.',
  'Gas giant': 'A large planet made mostly of hydrogen and helium.',
  'Ice giant': 'A giant planet rich in heavier materials such as water, methane and ammonia.',
  'Atmosphere': 'The layer of gases surrounding a planet.',
  'Biosphere': 'All the places on a planet where life exists.',
  'Natural satellite': 'A naturally occurring object that orbits another object, such as the Moon.',
  'Heliocentric': 'Centred on the Sun.',
  'Hydrogen': 'The lightest chemical element and a major ingredient of gas giants.',
  'Helium': 'A light gas found in stars and giant planets.',
  'Methane': 'A gas made of carbon and hydrogen.',
  'Shield volcano': 'A broad volcano with gently sloping sides.',
  'Iron oxides': 'Compounds of iron and oxygen, including rust-like minerals.',
  'Cratered': 'Covered in depressions, often caused by impacts.',
  'Light-year': 'The distance light travels in one year.',
  'Subsurface ocean': 'A liquid ocean hidden beneath the surface of a world.',
  'Photosphere': 'The visible layer of the Sun that emits most of the light we see.',
  'Nuclear fusion': 'When light atomic nuclei combine and release energy.',
  'Corona': 'The outer atmosphere of the Sun.',
  'Sunspot': 'A darker, cooler region on the visible Sun caused by magnetic activity.',
  'Solar prominence': 'A large loop or cloud of plasma held by magnetic fields.',
  'Plasma': 'A hot, electrically charged state of matter.',
  'Granulation': 'Small bright cells created by hot plasma rising and cooler plasma sinking.',
  'Solar wind': 'A stream of charged particles flowing away from the Sun.',
  'Solar cycle': 'A roughly 11-year pattern of changing solar magnetic activity.'
};
function scienceTerm(term, label = term) {
  return `<button type="button" class="science-term" data-term="${term}" aria-expanded="false">${label}</button>`;
}
// Match only known terms, preserving the original capitalisation.
function scienceText(text) {
  const pattern = /\b(terrestrial planet|gas giant|ice giant|retrograde|axial tilt|atmosphere|biosphere|natural satellite|heliocentric|hydrogen|helium|methane|shield volcano|iron oxides|cratered|subsurface ocean|photosphere|nuclear fusion|corona|sunspot|solar prominence|plasma|granulation|solar wind|solar cycle)\b/gi;
  return text.replace(pattern, word => {
    const key = Object.keys(glossary).find(k => k.toLowerCase() === word.toLowerCase());
    return key ? scienceTerm(key, word) : word;
  });
}
const tooltip = document.createElement('div');
tooltip.id = 'scienceTooltip';
tooltip.className = 'science-tooltip';
tooltip.setAttribute('role', 'tooltip');
tooltip.hidden = true;
document.body.appendChild(tooltip);
let activeTerm = null, pinned = false;
function hideDefinition() {
  if (activeTerm) {
    activeTerm.setAttribute('aria-expanded', 'false');
    activeTerm.removeAttribute('aria-describedby');
  }
  activeTerm = null; pinned = false; tooltip.hidden = true;
}
function showDefinition(button, lock = false) {
  if (activeTerm && activeTerm !== button) hideDefinition();
  activeTerm = button; pinned = lock;
  tooltip.textContent = glossary[button.dataset.term];
  document.dispatchEvent(new CustomEvent('outerreach:discovery',{detail:{kind:'term',value:button.dataset.term}}));
  tooltip.hidden = false;
  button.setAttribute('aria-expanded', 'true');
  button.setAttribute('aria-describedby', tooltip.id);
  const r = button.getBoundingClientRect();
  const x = Math.max(12, Math.min(r.left, innerWidth - tooltip.offsetWidth - 12));
  const below = r.bottom + 8;
  const y = below + tooltip.offsetHeight <= innerHeight - 12 ? below : Math.max(12, r.top - tooltip.offsetHeight - 8);
  tooltip.style.left = x + 'px'; tooltip.style.top = y + 'px';
}
document.addEventListener('pointerover', e => {
  const b = e.target.closest('.science-term');
  if (b && e.pointerType !== 'touch' && !pinned) showDefinition(b);
});
document.addEventListener('pointerout', e => {
  const b = e.target.closest('.science-term');
  if (b && b === activeTerm && !pinned && !b.contains(e.relatedTarget) && document.activeElement !== b) hideDefinition();
});
document.addEventListener('focusin', e => {
  const b = e.target.closest('.science-term');
  if (b && !pinned) showDefinition(b);
});
document.addEventListener('focusout', e => {
  if (e.target === activeTerm && !pinned) hideDefinition();
});
document.addEventListener('click', e => {
  const b = e.target.closest('.science-term');
  if (!b || (b === activeTerm && pinned)) hideDefinition();
  else showDefinition(b, true);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideDefinition(); });
window.addEventListener('scroll', hideDefinition, true);
window.addEventListener('resize', hideDefinition);
$('scienceGlossary').innerHTML = Object.keys(glossary).map(term => scienceTerm(term)).join('');
function selectImmediate(key,fly=false){hideDefinition();selected=key;cameraPitch=0;renderMoons(key);const p=planets[key];for(const k of keys){orbitNodes[k].node.setAttribute('aria-pressed',String(k===key));orbitButtons[k].setAttribute('aria-pressed',String(k===key));}const r=Number(p.radius.replace(/[^0-9.]/g,''))/6371;const d=orbitData[key][0];$('comparisonData').innerHTML=`<div class="compare-row"><span>Radius</span><b>${r.toFixed(2)}× Earth</b></div><div class="compare-row"><span>Distance from Sun</span><b>${d.toFixed(2)} ${scienceTerm('Astronomical unit (AU)','AU')}</b></div>`;$('targetCode').textContent=p.code;$('planetType').innerHTML=scienceTerm(p.type);$('planetName').textContent=p.name;$('planetDescription').innerHTML=scienceText(p.description);$('nasaLink').href=p.url;updateStatus();$('planetStats').innerHTML=[[scienceTerm('Mean radius'),p.radius],[scienceTerm('Average distance from Sun'),p.distance],[scienceTerm('Rotation period'),scienceText(p.day)],[scienceTerm('Orbital period'),p.year]].map(([a,b])=>`<div class="fact"><span>${a}</span><strong>${b}</strong></div>`).join('');$('planetNotes').innerHTML=p.notes.map(note=>`<li>${scienceText(note)}</li>`).join('');for(const b of cards.children)b.setAttribute('aria-pressed',String(b.dataset.planet===key));zoom=fly&&!reduced?.72:1;targetZoom=fly?1.20:1;const fact=document.querySelector('.facts');fact.classList.remove('enter');void fact.offsetWidth;fact.classList.add('enter');if(fly)$('observatory').scrollIntoView({behavior:'instant',block:'start'});}
// 10 — event listeners: zoom, pause, speed and dragging.
// 9.5 — featured destination: an array, a function and click events.
function changeFeatured(step) {
  const current = keys.indexOf(featured);
  featured = keys[(current + step + keys.length) % keys.length];
  const planet = planets[featured];
  $('featuredName').textContent = planet.name;
  $('featuredType').textContent = planet.type.toUpperCase();
  $('featuredFact').textContent = 'Mean radius: ' + planet.radius;
  $('featuredIndex').textContent = planet.code + ' / 08';
  $('heroPlanet').setAttribute('aria-label', 'Explore ' + planet.name);
  draw(hero, featured, angles[featured], featured==='saturn'?1.23:1.08);
}
$('featurePrev').addEventListener('click', () => changeFeatured(-1));
$('featureNext').addEventListener('click', () => changeFeatured(1));
$('heroPlanet').addEventListener('click', () => select(featured, true));
$('visitFeatured').addEventListener('click', () => select(featured, true));$('play').addEventListener('click',()=>{paused=!paused;$('play').textContent=paused?'Resume':'Pause';});$('play').textContent=paused?'Resume':'Pause';
$('plus').addEventListener('click',()=>targetZoom=clamp(targetZoom+.2,.65,2));$('minus').addEventListener('click',()=>targetZoom=clamp(targetZoom-.2,.65,2));$('reset').addEventListener('click',()=>{targetZoom=1;angles[selected]=0;cameraPitch=0;});$('speed').addEventListener('input',e=>{speed=Number(e.target.value);$('speedText').textContent=speed.toFixed(1)+'×';});
view.addEventListener('pointerdown',e=>{dragging=true;startX=e.clientX;startY=e.clientY;view.setPointerCapture(e.pointerId);});view.addEventListener('pointermove',e=>{if(!dragging)return;angles[selected]+=(e.clientX-startX)*.012;cameraPitch=clamp(cameraPitch+(e.clientY-startY)*.008,-1.3,1.3);startX=e.clientX;startY=e.clientY;});for(const ev of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(ev,()=>dragging=false);

// 8.0 — settings and camera input.
function rendererStatus(){ $('rendererMode').textContent=gpu?'WebGL · GPU renderer':'Canvas · compatibility mode'; $('lightAngle').disabled=false; $('renderHelp').textContent=gpu?'Drag in two directions to rotate; scroll to zoom. Lighting affects the observatory.':'Compatibility renderer active. Rotation, zoom and lighting work with a lower maximum render resolution.'; }
rendererStatus();if(gpu)gpu.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=null;rendererStatus();});
$('showMoons').addEventListener('change',e=>{moonsVisible=e.target.checked;});
$('renderQuality').addEventListener('change',e=>graphicsQuality=e.target.value);
$('lightAngle').addEventListener('input',e=>{lightAngle=Number(e.target.value);$('lightReadout').textContent=lightAngle+'°';});
$('atmosphere').addEventListener('change',e=>atmosphereEnabled=e.target.checked);
view.addEventListener('wheel',e=>{e.preventDefault();targetZoom=clamp(targetZoom-e.deltaY*.0015,.65,2);},{passive:false});
view.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')angles[selected]-=.12;if(e.key==='ArrowRight')angles[selected]+=.12;if(e.key==='ArrowUp')cameraPitch=clamp(cameraPitch-.12,-1.3,1.3);if(e.key==='ArrowDown')cameraPitch=clamp(cameraPitch+.12,-1.3,1.3);if(e.key==='+'||e.key==='=')targetZoom=clamp(targetZoom+.2,.65,2);if(e.key==='-')targetZoom=clamp(targetZoom-.2,.65,2);}});

// 11 — animation loop: time-based rotation + smooth zoom interpolation.
// 8.7 — cinematic travel. Cache the two planets once, then animate their scale.
const BUILD_VERSION = '9.5';
document.querySelectorAll('[data-build]').forEach(node => node.textContent = BUILD_VERSION);
const flightDialog=$('flightDialog'), flightCanvas=$('flightCanvas'), flightCtx=flightCanvas.getContext('2d');
const flightDuration=5600;
let flightActive=false,flightFrame=0,flightTarget=null,flightOriginFocus=null;
const flightParticles=Array.from({length:230},(_,i)=>({angle:hash(i,81)*TAU,depth:hash(i,82),radius:.14+hash(i,83)*.86,brightness:hash(i,84)}));
// 9.0.1 — cinematic flybys. Select worlds between the origin and destination.
function buildFlybys(origin,dest){
 const a=keys.indexOf(origin),b=keys.indexOf(dest),step=a<b?1:-1,route=[];
 for(let i=a+step;i!==b;i+=step){route.push({key:keys[i],nearby:false});}
 // Adjacent orbits have no intervening planet; include one illustrative nearby world.
 if(!route.length){const neighbor=keys[b+step]||keys[a-step];if(neighbor)route.push({key:neighbor,nearby:true});}
 return route.map((item,i)=>{
  const sprite=document.createElement('canvas');sprite.width=sprite.height=360;
  draw(sprite,item.key,angles[item.key],1,true,true);
  return {...item,sprite,side:i%2===0?-1:1,center:(i+.5)/route.length};
 });
}
function paintFlybys(g,w,h,cx,cy,t,route){
 const base=Math.min(w,h),span=Math.min(.38,1.34/Math.max(1,route.length));
 for(const body of route){
  const v=(t-body.center+span/2)/span;if(v<=0||v>=1)continue;
  const fade=Math.min(1,v*8,(1-v)*7),depth=v*v*v;
  const x=cx+body.side*w*(.10+.90*depth),y=cy+base*(.025+body.side*.11*depth);
  const size=base*(.06+1.62*depth);
  g.save();g.globalAlpha=fade;g.drawImage(body.sprite,x-size/2,y-size/2,size,size);
  if(v>.15&&v<.86){g.font='600 '+Math.max(12,Math.min(18,w*.018))+'px Arial';g.textAlign='center';g.fillStyle='#d5eafa';g.fillText((body.nearby?'NEARBY / ':'')+planets[body.key].name.toUpperCase(),x,y+size*.39+15);}
  g.restore();
 }
}

function snapshotPlanet(key){const c=document.createElement('canvas');c.width=view.width;c.height=view.height;draw(c,key,angles[key],1,false,true);return c;}
function prepareArrival(key){document.dispatchEvent(new CustomEvent('outerreach:visit',{detail:planets[key].name}));selectImmediate(key,false);zoom=targetZoom=1;$('zoomReadout').textContent='1.00×';$('observatory').scrollIntoView({behavior:'instant',block:'start'});draw(view,key,angles[key],1);}

function endFlight(){if(!flightActive)return;flightActive=false;cancelAnimationFrame(flightFrame);const dest=flightTarget;flightTarget=null;prepareArrival(dest);flightDialog.close();flightDialog.style.opacity='';view.focus({preventScroll:true});}
$('flightSkip').addEventListener('click',endFlight);
flightDialog.addEventListener('cancel',e=>{e.preventDefault();endFlight();});
function select(key,fly=false){
 if(!fly){selectImmediate(key,false);return;}if(key===selected||reduced){prepareArrival(key);return;}
 if(flightActive)return;
 hideDefinition();flightActive=true;flightTarget=key;flightOriginFocus=document.activeElement;
 const origin=selected,from=snapshotPlanet(origin),to=snapshotPlanet(key),flybys=buildFlybys(origin,key);
 const duration=flightDuration+Math.max(0,flybys.length-1)*800;
 $('flightRoute').textContent=planets[origin].name.toUpperCase()+'  /  '+planets[key].name.toUpperCase();
 flightDialog.style.opacity='1';flightDialog.showModal();$('flightSkip').focus();
 prepareArrival(key); // Position the final observatory while the flight covers it.
 const start=performance.now();let phase=-1;
 function paint(t){if(!flightActive)return;
 const w=Math.min(1400,Math.max(320,innerWidth)),h=Math.min(900,Math.max(240,innerHeight));if(flightCanvas.width!==w||flightCanvas.height!==h){flightCanvas.width=w;flightCanvas.height=h;}
 const g=flightCtx,q=clamp((t-start)/duration,0,1),cx=w*.5,cy=h*.43,rad=Math.max(w,h),p=q<.18?0:q<.74?1:2;
 g.fillStyle='#030711';g.fillRect(0,0,w,h);g.drawImage(deepSky(w,h),0,0);
 const ease=x=>x*x*(3-2*x);
 function object(im,s){const k=Math.min(w/im.width,h/im.height)*s;g.drawImage(im,cx-im.width*k/2,cy-im.height*k/2,im.width*k,im.height*k);}
 if(p===0){const v=ease(q/.18);g.save();g.globalAlpha=1-v*.85;object(from,1.45-1.38*v);g.restore();}
 if(p===1){const v=(q-.18)/.56,boost=Math.min(1,v*7,(1-v)*7);const haze=g.createRadialGradient(cx,cy,0,cx,cy,rad*.65);haze.addColorStop(0,'#74caff55');haze.addColorStop(.18,'#164cbf44');haze.addColorStop(1,'#03071100');g.fillStyle=haze;g.fillRect(0,0,w,h);g.save();g.globalCompositeOperation='screen';for(let i=0;i<9;i++){const z=(i/9+v*2)%1;g.strokeStyle=`rgba(90,165,255,${(1-z)*boost*.14})`;g.lineWidth=2+z*4;g.beginPath();g.ellipse(cx,cy,rad*(.03+z*z*.7),rad*(.03+z*z*.7)*.75,0,0,TAU);g.stroke();}for(const star of flightParticles){const d=1-((star.depth+v*2.5)%1),r=star.radius*rad*.075/(d+.065),a=star.angle+v*.12,len=r*(.1+boost*.35);g.strokeStyle=`rgba(${100+Math.round(star.brightness*155)},${165+Math.round(star.brightness*90)},255,${.2+boost*.65})`;g.lineWidth=.5+star.brightness*2;g.beginPath();g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.8);g.lineTo(cx+Math.cos(a)*(r+len),cy+Math.sin(a)*(r+len)*.8);g.stroke();}g.restore();paintFlybys(g,w,h,cx,cy,v,flybys);}
 if(p===2){
   // First approach the planet, then match the actual canvas position and scale.
   const v=(q-.74)/.26, approach=ease(clamp(v/.64,0,1)), blend=ease(clamp((v-.64)/.36,0,1));
   const rect=view.getBoundingClientRect(), sx=w/innerWidth,sy=h/innerHeight;
   const base=Math.min(w/to.width,h/to.height), startScale=base*(.06+approach*1.48);
   const tw=mix(to.width*startScale,rect.width*sx,blend),th=mix(to.height*startScale,rect.height*sy,blend);
   const x=mix(cx,(rect.left+rect.width/2)*sx,blend),y=mix(cy,(rect.top+rect.height/2)*sy,blend);
   g.drawImage(to,x-tw/2,y-th/2,tw,th);flightDialog.style.opacity=String(1-blend);
 }
 if(phase!==p){phase=p;$('flightPhase').textContent=['01 / DEPARTURE','02 / HYPERSPACE','03 / ARRIVAL'][p];$('flightTitle').textContent=[`Leaving ${planets[origin].name}.`,'Traveling across space.',`Approaching ${planets[key].name}.`][p];}
 $('flightProgress').style.width=(q*100)+'%';if(q>=1)endFlight();else flightFrame=requestAnimationFrame(paint);
 }
 flightFrame=requestAnimationFrame(paint);
}

// 8.7 — secondary destinations are NOT added to the main planets object.
const secondaryDialog=$('bodyExplorer'), secondaryCanvas=$('bodyCanvas'), secondaryCtx=secondaryCanvas.getContext('2d');
let secondary=null,secondaryFrame=0,secondaryAngle=0,secondaryPitch=0,secondaryZoom=1,secondaryGoal=1,secondaryPaused=false,secondaryDrag=null,secondaryFocus=null,secondaryLast=0;
const moonRadii={Moon:'1,737 km',Phobos:'11 km',Deimos:'6 km',Io:'1,821 km',Europa:'1,561 km',Ganymede:'2,634 km',Callisto:'2,410 km',Titan:'2,575 km',Enceladus:'252 km',Rhea:'764 km',Titania:'789 km',Miranda:'236 km',Triton:'1,353 km'};
// 8.8 — The Sun's scientific data is stored in one object.
const sunFacts = {
  name: 'Sun',
  radius: '696,000 km',
  surfaceTemperature: '5,500°C',
  coreTemperature: '15 million °C',
  age: '4.6 billion years',
  massShare: '99.8%',
  equatorRotation: '25 Earth days',
  polarRotation: '36 Earth days',
  lightTravel: '8 min 20 sec',
  composition: 'Hydrogen and helium',
  cycle: 'About 11 years'
};
// 9.2.1 — warped cellular granulation: generated once, then cached.
function solarCell(u,v){
 const gx=112,gy=56;
 const x=wrap(u)*gx+(noise(u,v,31,16)-.5)*2.1+(noise(u,v,91,46)-.5)*.8;
 const y=v*gy+(noise(u+.19,v,33,17)-.5)*2.1+(noise(u+.37,v,93,47)-.5)*.8;
 const ix=Math.floor(x),iy=Math.floor(y);let a=99,b=99;
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const xx=ix+dx,yy=iy+dy,k=(xx%gx+gx)%gx;
  const d=(xx+hash(k,yy+701)-x)**2+(yy+hash(k+320,yy)-y)**2;
  if(d<a){b=a;a=d;}else if(d<b)b=d;
 }
 // Soft cell interiors and thin, irregular cooler lanes, not squared outlines.
 const edge=clamp((Math.sqrt(b)-Math.sqrt(a))*3.1,0,1);
 return .62*Math.pow(edge,.65)+.38*Math.exp(-a*1.6);
}
// 9.5: original high-resolution solar map and cached corona.
const solarSurface=new Image(),solarCorona=new Image();
solarSurface.onload=()=>{const c=document.createElement('canvas');c.width=SW;c.height=SH;const g=c.getContext('2d');g.drawImage(solarSurface,0,0,SW,SH);textures['secondary:sun']=g.getImageData(0,0,SW,SH).data;secondaryPaintKey=null;};
outerReachAssets.load(solarSurface, JSON.parse(document.getElementById('or-solar-texture').textContent));
outerReachAssets.load(solarCorona, 'assets/solar-corona.webp');
const solarSpots=[{u:.53,v:.40,r:.018},{u:.56,v:.415,r:.009},{u:.27,v:.60,r:.013},{u:.81,v:.36,r:.012},{u:.83,v:.365,r:.007}];
function secondaryTexture(key,body){
 if(textures[key])return;
 const width=body.sun?SW:TW,height=body.sun?SH:TH;
 const tex=new Uint8ClampedArray(width*height*4),base=body.sun?[255,153,48]:[1,3,5].map(i=>parseInt(body.color.slice(i,i+2),16));
 const seed=body.name.split('').reduce((a,ch)=>a+ch.charCodeAt(0),0),shift=seed*.037;
 const craters=Array.from({length:38},(_,i)=>[hash(i,seed),.08+hash(i+71,seed)*.84,.012+hash(i+32,seed)*.038]);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const u=x/width,v=y/height,n=fbm(u+shift,v),fine=noise(u+shift,v,140,100),i=(y*width+x)*4;
   let shade=.60+n*.65+(fine-.5)*.22;
   if(body.sun){
     const cell=solarCell(u,v),flow=noise(u+.017*Math.sin(v*34),v,38,19);
     const detail=noise(u,v,256,128),active=fbm(u+.31,v);
     const bright=clamp(.20+.40*cell+.23*flow+.12*detail+.13*active,0,1);
     let umbra=0,penumbra=0;
     for(const s of solarSpots){
       const du=Math.abs(u-s.u),dx=Math.min(du,1-du)*1.7,dy=v-s.v;
       const rough=.78+.44*noise(u+.13,v,172,86)+.13*noise(u,v,310,155);
       const dist=Math.hypot(dx,dy)/s.r/rough;
       umbra=Math.max(umbra,clamp((.82-dist)*4.3,0,1));
       penumbra=Math.max(penumbra,clamp((1.43-dist)*1.7,0,1));
     }
     const dark=1-.66*umbra-.23*penumbra;
     tex[i]=mix(194,255,bright)*dark;
     tex[i+1]=mix(69,229,bright)*dark;
     tex[i+2]=mix(11,153,bright)*dark;
   }
   else{
     if(body.name==='Europa'||body.name==='Enceladus'){const line=Math.abs(Math.sin(u*TAU*9+Math.sin(v*17)*1.6+n*2.2));shade-=Math.max(0,.065-line)*3.0;}
     else if(body.name==='Titan')shade=.86+n*.23;
     else for(const [a,b,r] of craters){const du=Math.abs(u-a),dist=Math.hypot(Math.min(du,1-du)*2,v-b)/r;if(dist<1.35)shade+=-.27*Math.exp(-dist*dist*3)+.15*Math.exp(-((dist-1)**2)*38);}
     for(let k=0;k<3;k++)tex[i+k]=base[k]*shade;
   }
   tex[i+3]=255;
 }
 textures[key]=tex;
}
function openBody(parent,moon,trigger){
 if(flightActive||secondaryDialog.open)return;
 hideDefinition();secondaryFocus=trigger||document.activeElement;
 secondary=moon?{...moon,parent,sun:false}:{name:'Sun',sun:true,parent:null,color:'#ffbd55',fact:'Our nearest star is a glowing sphere of plasma. Its energy comes from nuclear fusion deep in its core. The photosphere is the visible layer.'};
 if(moon)document.dispatchEvent(new CustomEvent('outerreach:discovery',{detail:{kind:'moon',value:moon.name}}));
 secondary.key='secondary:'+(secondary.sun?'sun':secondary.name.toLowerCase());secondaryTexture(secondary.key,secondary);
 $('bodyTitle').textContent=secondary.name;$('bodyRoute').textContent=secondary.sun?'SOL / STAR':'SOL / '+planets[parent].name.toUpperCase()+' / '+moon.name.toUpperCase();
 $('bodyType').textContent=secondary.sun?'G-TYPE MAIN-SEQUENCE STAR':'NATURAL SATELLITE';$('bodyDescription').innerHTML=scienceText(secondary.fact);
 $('bodyFacts').innerHTML=(secondary.sun?[[scienceTerm('Mean radius'),sunFacts.radius],[scienceTerm('Photosphere','Surface temperature'),sunFacts.surfaceTemperature],['Core temperature',sunFacts.coreTemperature],['Age',sunFacts.age],['Solar system mass share',sunFacts.massShare],[scienceTerm('Rotation period','Equator rotation'),sunFacts.equatorRotation],['Polar rotation',sunFacts.polarRotation],['Light to Earth',sunFacts.lightTravel],['Main ingredients',scienceText(sunFacts.composition)],[scienceTerm('Solar cycle'),sunFacts.cycle]]:[[scienceTerm('Mean radius'),'~'+moonRadii[moon.name]],['Orbits',planets[parent].name]]).map(([a,b])=>`<div class="fact"><span>${a}</span><strong>${b}</strong></div>`).join('');
 $('solarNotes').hidden=!secondary.sun;
 $('solarNotesList').innerHTML=secondary.sun?[
 'Nuclear fusion converts hydrogen into helium, releasing energy.',
 'Granulation is caused by rising hot plasma and sinking cooler plasma.',
 'A sunspot is cooler and darker than its surroundings.',
 'A solar prominence can form a loop above the visible surface.',
 'The corona extends far beyond the visible disk and feeds the solar wind.',
 'The Sun rotates at different speeds at different latitudes.'
 ].map(note=>'<li>'+scienceText(note)+'</li>').join(''):'';
 $('bodySource').href=secondary.sun?'https://science.nasa.gov/sun/facts/':'https://science.nasa.gov/solar-system/moons/';
 secondaryAngle=0;secondaryPitch=0;secondaryZoom=reduced?1:.18;secondaryGoal=1;secondaryPaused=reduced;secondaryLast=0;secondaryDrag=null;secondaryPaintKey=null;
 solarTime=0;solarCaption.hidden=!secondary.sun;$('bodyPause').disabled=false;$('bodyPause').textContent=secondaryPaused?'Resume':'Pause';secondaryDialog.showModal();secondaryDialog.append(tooltip);$('bodyClose').focus({preventScroll:true});secondaryFrame=requestAnimationFrame(paintSecondary);
}
let secondaryPaintKey=null;
// 9.5: a NASA cylindrical solar map projected on a rotating sphere.
// Magnetic plasma loops are illustrative 3D curves, not recorded events.
const solarCaption=document.createElement('p');
solarCaption.className='body-hint'; solarCaption.hidden=true;
solarCaption.innerHTML='Solar surface: NASA SDO/STEREO 304 Å (false color). Animated plasma is illustrative. <a href="https://svs.gsfc.nasa.gov/3851/" target="_blank" rel="noopener">Observation source</a>';
$('bodyZoom').closest('.body-stage').append(solarCaption);
let solarTime=0;
const magneticRegions=[
 [-1.52,-.24,.17,.23,.7], [1.57,.12,.23,.35,1.8],
 [-1.37,.62,.11,.13,2.2], [1.62,-.64,.13,.19,3.1],
 [-2.5,.4,.16,.23,4.2], [.8,-.3,.12,.17,5.7],
 [2.8,-.15,.18,.29,6.2], [-.4,.7,.09,.12,7.1],
 [.2,-.48,.16,.18,8.3], [-2.8,-.64,.1,.2,9.4]
];
function solarProject(lon,lat,pitch,angle,offset,elevation,bearing){
 const l=lon-angle,cl=Math.cos(l),sl=Math.sin(l),ca=Math.cos(lat),sa=Math.sin(lat);
 // Local radial, east and north tangent basis at a magnetic region.
 const nx=sl*ca,ny=sa,nz=cl*ca;
 const ex=cl,ey=0,ez=-sl;
 const tx=ex*Math.cos(bearing)-sl*sa*Math.sin(bearing);
 const ty=ey*Math.cos(bearing)+ca*Math.sin(bearing);
 const tz=ez*Math.cos(bearing)-cl*sa*Math.sin(bearing);
 const scale=1+elevation, q=Math.cos(offset)*scale,k=Math.sin(offset)*scale;
 const x=nx*q+tx*k,y=ny*q+ty*k,z=nz*q+tz*k;
 return [x,y*Math.cos(pitch)+z*Math.sin(pitch),-y*Math.sin(pitch)+z*Math.cos(pitch)];
}
function solarPlasma(g,cx,cy,r,angle,pitch,time){
 g.save();g.lineCap='round';g.globalCompositeOperation='lighter';
 for(let i=0;i<magneticRegions.length;i++){
  const [lon,lat,span,h,seed]=magneticRegions[i],bearing=1.1+Math.sin(seed)*1.3;
  const center=solarProject(lon,lat,pitch,angle,0,0,bearing);
  // Only near-limb regions can protrude past the disk.
  if(Math.abs(center[2])>.82)continue;
  const pulse=.75+.25*Math.sin(time*.62+seed);
  for(let k=0;k<9;k++){
   g.beginPath();
   for(let j=0;j<=36;j++){
    const t=j/36,arch=Math.pow(Math.sin(Math.PI*t),1.45);
    const wave=Math.sin(t*17+seed+k*.58-time*.7)*.012+Math.sin(t*29+k*.8)*.007;
    const height=arch*(h*pulse*(.65+k*.046)+wave);
    const offset=(t-.5)*span*2+arch*(.035*Math.sin(seed+k*.38));
    const v=solarProject(lon,lat,pitch,angle,offset,height,bearing);
    if(j===0)g.moveTo(cx+r*v[0],cy+r*v[1]);else g.lineTo(cx+r*v[0],cy+r*v[1]);
   }
   g.lineWidth=Math.max(.45,r*(k===0?.026:k===1?.011:.0036));
   g.strokeStyle=k===0?'rgba(255,70,12,.075)':k===1?'rgba(255,105,26,.15)':k%3===0?'rgba(255,198,92,.50)':'rgba(255,90,18,.28)';
   g.stroke();
  }
  // Intermittent outward jets; their growth and fade are independent of rotation.
  const cycle=(time*.13+seed*.21)%1, burst=Math.sin(Math.PI*Math.min(1,cycle/.55));
  if(cycle<.55&&burst>.06){
   for(let k=0;k<5;k++){
    g.beginPath();
    for(let j=0;j<=26;j++){
     const t=j/26,ht=t*(.12+h*1.15)*burst;
     const v=solarProject(lon,lat,pitch,angle,(k-2)*.015+t*t*.09+.009*Math.sin(t*18+time),ht,bearing);
     if(!j)g.moveTo(cx+r*v[0],cy+r*v[1]);else g.lineTo(cx+r*v[0],cy+r*v[1]);
    }
    g.strokeStyle='rgba(255,145,48,'+(burst*(k===2?.44:.19))+')';
    g.lineWidth=Math.max(.45,r*(k===2?.005:.0028));g.stroke();
   }
  }
 }
 g.restore();
}
function renderSolar(g,cx,cy,r,angle,pitch,time,size){
 const halo=g.createRadialGradient(cx,cy,r*.9,cx,cy,r*1.65);
 halo.addColorStop(0,'rgba(255,170,46,.38)');halo.addColorStop(.15,'rgba(255,98,20,.25)');
 halo.addColorStop(.35,'rgba(255,60,10,.08)');halo.addColorStop(1,'rgba(255,40,0,0)');
 g.fillStyle=halo;g.fillRect(cx-r*1.65,cy-r*1.65,r*3.3,r*3.3);
 // The sphere covers the parts of the projected structures behind its visible disk.
 solarPlasma(g,cx,cy,r,angle,pitch,time);
 const im=sphere('secondary:sun',size,angle,pitch,-35);
 g.drawImage(im,cx-r,cy-r,r*2,r*2);
}
function paintSecondary(t){
 if(!secondaryDialog.open||!secondary)return;
 secondaryFrame=requestAnimationFrame(paintSecondary);if(document.hidden){secondaryLast=0;return;}if(secondaryLast&&t-secondaryLast<1000/30)return;const dt=secondaryLast?Math.min(.08,(t-secondaryLast)/1000):.016;secondaryLast=t;
 if(!secondaryPaused&&!secondaryDrag)secondaryAngle+=dt*.22;
 if(!secondaryPaused&&secondary.sun)solarTime+=dt;
 secondaryZoom=reduced?secondaryGoal:mix(secondaryZoom,secondaryGoal,1-Math.exp(-4.5*dt));
 if(Math.abs(secondaryGoal-secondaryZoom)<.0005)secondaryZoom=secondaryGoal;
 const paintKey=[secondary.key,secondaryAngle,secondaryPitch,secondaryZoom,graphicsQuality,secondary.sun?solarTime:0].join('|');
 if(paintKey===secondaryPaintKey)return;secondaryPaintKey=paintKey;
 const g=secondaryCtx,w=secondaryCanvas.width,h=secondaryCanvas.height,cx=w/2,cy=h/2,r=Math.min(w,h)*.32*secondaryZoom;
 g.clearRect(0,0,w,h);g.drawImage(sceneBackground(w,h),0,0);
 if(secondary.sun)renderSolar(g,cx,cy,r,secondaryAngle,secondaryPitch,solarTime,graphicsQuality==='low'?192:graphicsQuality==='high'?512:384);
 else {const im=sphere(secondary.key,graphicsQuality==='low'?192:256,secondaryAngle,secondaryPitch,-35);g.drawImage(im,cx-r,cy-r,r*2,r*2);}
 $('bodyZoom').textContent=secondaryZoom.toFixed(2)+'×';
}
function closeBody(){if(secondaryDialog.open)secondaryDialog.close();}
secondaryDialog.addEventListener('close',()=>{cancelAnimationFrame(secondaryFrame);secondary=null;secondaryDrag=null;hideDefinition();document.body.append(tooltip);secondaryFocus?.focus({preventScroll:true});});
$('bodyClose').onclick=closeBody;$('exploreSun').onclick=e=>openBody(null,null,e.currentTarget);
$('bodyPause').onclick=()=>{secondaryPaused=!secondaryPaused;$('bodyPause').textContent=secondaryPaused?'Resume':'Pause';};
function secondaryAdjust(amount){secondaryGoal=clamp(secondaryGoal+amount,.55,2.5);}
$('bodyPlus').onclick=()=>secondaryAdjust(.25);$('bodyMinus').onclick=()=>secondaryAdjust(-.25);$('bodyReset').onclick=()=>{secondaryGoal=1;secondaryAngle=secondaryPitch=0;};
secondaryCanvas.addEventListener('wheel',e=>{e.preventDefault();secondaryAdjust(-e.deltaY*.0015);},{passive:false});
secondaryCanvas.addEventListener('pointerdown',e=>{secondaryDrag=[e.clientX,e.clientY];secondaryCanvas.setPointerCapture(e.pointerId);});
secondaryCanvas.addEventListener('pointermove',e=>{if(!secondaryDrag)return;secondaryAngle+=(e.clientX-secondaryDrag[0])*.012;secondaryPitch=clamp(secondaryPitch+(e.clientY-secondaryDrag[1])*.008,-1.3,1.3);secondaryDrag=[e.clientX,e.clientY];});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])secondaryCanvas.addEventListener(ev,()=>secondaryDrag=null);
secondaryCanvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')secondaryAngle-=.15;if(e.key==='ArrowRight')secondaryAngle+=.15;if(e.key==='ArrowUp')secondaryPitch=clamp(secondaryPitch-.15,-1.3,1.3);if(e.key==='ArrowDown')secondaryPitch=clamp(secondaryPitch+.15,-1.3,1.3);if(e.key==='+'||e.key==='=')secondaryAdjust(.25);if(e.key==='-')secondaryAdjust(-.25);}});
// A short click selects a visible moon; dragging still rotates the parent planet.
let moonPointer=null;
view.addEventListener('pointerdown',e=>{moonPointer={x:e.clientX,y:e.clientY};});
view.addEventListener('pointercancel',()=>moonPointer=null);
view.addEventListener('pointerup',e=>{if(!moonPointer)return;const d=Math.hypot(e.clientX-moonPointer.x,e.clientY-moonPointer.y);moonPointer=null;if(d>6||!moonsVisible)return;const rect=view.getBoundingClientRect(),x=(e.clientX-rect.left)*view.width/rect.width,y=(e.clientY-rect.top)*view.height/rect.height;const hit=[...lastMoonHits].reverse().find(o=>Math.hypot(x-o.x,y-o.y)<Math.max(o.size+7,20));if(hit)openBody(selected,hit.m,view);});

// 9.0 — data records, cached star fields and interactive galaxy observatory.
const galaxies = {
  milkyway: {name:'Milky Way', code:'HOME', type:'Barred spiral galaxy', distance:'26,000 ly to centre', diameter:100000, arms:4, tilt:.72, twist:5.1, tint:'#a6bdff', core:'#fff0cb', note:'We live inside its disk, so this external view is an artist-style model.', description:'Our home galaxy contains the solar system. A central bar of stars connects to winding spiral arms, and Sagittarius A* is its central black hole.', source:'https://science.nasa.gov/universe/stories/quick-reads/how-big-is-our-galaxy-the-milky-way/'},
  andromeda: {name:'Andromeda', code:'M31', type:'Spiral galaxy', distance:'2.5 million ly', diameter:220000, arms:2, tilt:.32, twist:5.7, tint:'#9eb8ef', core:'#fff1c7', note:'Its estimated diameter varies with the definition of the galaxy’s outer edge.', description:'The nearest large galaxy to the Milky Way, Andromeda is a vast spiral with a bright central bulge and dusty rings.', source:'https://science.nasa.gov/universe/exoplanets/our-milky-way-galaxy-how-big-is-space/'},
  triangulum: {name:'Triangulum', code:'M33', type:'Spiral galaxy', distance:'About 3 million ly', diameter:60000, arms:3, tilt:.74, twist:6.3, tint:'#84c5f4', core:'#f9dece', note:'The 60,000-light-year figure represents an approximate visible span.', description:'A smaller Local Group spiral with active star-forming regions, including the enormous cloud NGC 604.', source:'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33/'},
  whirlpool: {name:'Whirlpool', code:'M51', type:'Interacting spiral galaxy', distance:'About 30 million ly', diameter:60000, arms:2, tilt:.91, twist:7.1, tint:'#a7a9fc', core:'#ffe9c9', note:'The diameter refers to the main spiral, not the interacting companion.', description:'A striking two-armed spiral interacting gravitationally with a smaller companion galaxy, NGC 5195.', source:'https://science.nasa.gov/missions/hubble/the-whirlpool-galaxy/'},
  sombrero: {name:'Sombrero', code:'M104', type:'Disk galaxy with large bulge', distance:'About 28 million ly', diameter:50000, arms:2, tilt:.19, twist:3.3, tint:'#ceb7a6', core:'#fff1d4', note:'Its prominent dusty disk and rounded stellar bulge create its hat-like appearance.', description:'A nearly edge-on galaxy with a large central bulge and a striking dark dust lane.', source:'https://science.nasa.gov/asset/hubble/the-majestic-sombrero-galaxy-m104/'}
};
Object.assign(glossary,{'Light-year':'The distance light travels in one year, about 9.56 trillion kilometres.','Galaxy':'A vast collection of stars, gas, dust and dark matter held together by gravity.','Spiral galaxy':'A galaxy with a rotating disk and spiral arms.','Barred spiral galaxy':'A spiral galaxy with an elongated bar of stars across its centre.','Galactic bulge':'A dense central region of stars in a galaxy.'});
$('scienceGlossary').innerHTML=Object.keys(glossary).map(t=>scienceTerm(t)).join('');
const galaxyCanvas=$('galaxyCanvas'),galaxyFlight=$('galaxyFlight'),galaxyFlightCanvas=$('galaxyFlightCanvas');
const galaxyTextures=new Map(), galaxyCards={};
let galaxySelected='milkyway',galaxyVisited=false,galaxyAngle=0,galaxyScale=1,galaxyGoal=1,galaxyTilt=galaxies.milkyway.tilt,galaxyPaused=reduced,galaxyDrag=null,galaxyLast=0,galaxySignature='',galaxyFlightFrame=0,galaxyFlightTarget=null;
const galaxyNumber=n=>n.toLocaleString('en-US');
// Generate once, then rotate the cached bitmap instead of thousands of individual stars.
function galaxyTexture(key){
 if(galaxyTextures.has(key))return galaxyTextures.get(key);
 const d=galaxies[key],c=document.createElement('canvas');c.width=c.height=768;const g=c.getContext('2d'),cx=384,cy=384,R=325;
 function glow(x,y,r,color){const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,color);a.addColorStop(1,'#00000000');g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2);}
 glow(cx,cy,R,'#4d649f35');glow(cx,cy,R*.36,'#eac89655');
 // Soft dust and gas in the arms, followed by sharply defined stars.
 for(let i=0;i<4200;i++){
  const r=Math.pow(hash(i,110),.77),a=(i%d.arms)*TAU/d.arms+r*d.twist+(hash(i,111)-.5)*(.28+1.1*r),jitter=(hash(i,112)-.5)*R*.10;
  let x=Math.cos(a)*(r*R+jitter),y=Math.sin(a)*(r*R+jitter);
  if(key==='milkyway'&&r<.23){x=(hash(i,113)-.5)*R*.65;y=(hash(i,114)-.5)*R*.14;}
  if(key==='sombrero'){const theta=hash(i,115)*TAU;const rr=(.49+hash(i,116)*.48)*R;x=Math.cos(theta)*rr;y=Math.sin(theta)*rr;}
  const alpha=.10+hash(i,117)*.42,size=.6+hash(i,118)*1.5;
  if(i%22===0)glow(cx+x,cy+y,5+hash(i,119)*12,d.tint+'12');
  g.globalAlpha=alpha;g.fillStyle=i%17===0?'#ffddba':i%13===0?'#e9b4da':d.tint;g.fillRect(cx+x,cy+y,size,size);
 }
 g.globalAlpha=1;
 for(let i=0;i<1100;i++){const a=hash(i,123)*TAU,r=Math.pow(hash(i,124),2)*R*.27;g.globalAlpha=.15+hash(i,125)*.7;g.fillStyle=d.core;g.fillRect(cx+Math.cos(a)*r,cy+Math.sin(a)*r,.7+hash(i,126)*1.8,.7+hash(i,126)*1.8);}
 g.globalAlpha=1;glow(cx,cy,R*.12,d.core+'bb');glow(cx,cy,15,'#fff8e6');
 galaxyTextures.set(key,c);return c;
}
function paintGalaxy(g,key,x,y,size,angle,tilt){
 const c=galaxyTexture(key),d=galaxies[key];g.save();g.translate(x,y);g.rotate(key==='andromeda'?-.32:key==='sombrero'?-.12:0);g.scale(1,tilt);g.rotate(angle);g.drawImage(c,-size/2,-size/2,size,size);g.restore();
 if(key==='sombrero'){g.save();g.translate(x,y);g.rotate(-.12);const r=size*.20,b=g.createRadialGradient(0,-r*.12,0,0,0,r);b.addColorStop(0,'#fff2d9d9');b.addColorStop(.45,'#e8cfaa65');b.addColorStop(1,'#e8cfaa00');g.fillStyle=b;g.fillRect(-r,-r,r*2,r*2);g.strokeStyle='#17131cbd';g.lineWidth=Math.max(2,size*.012);g.beginPath();g.ellipse(0,1,size*.37,size*.37*tilt,0,0,Math.PI);g.stroke();g.restore();}
 if(key==='whirlpool'){const a=angle+1.4,xx=x+Math.cos(a)*size*.39,yy=y+Math.sin(a)*size*.39*tilt,r=size*.095;const b=g.createRadialGradient(xx,yy,0,xx,yy,r);b.addColorStop(0,'#fff2d9');b.addColorStop(.25,'#d2b7b4aa');b.addColorStop(1,'#a68ec800');g.fillStyle=b;g.fillRect(xx-r,yy-r,r*2,r*2);}
}
const deepBackgrounds=new Map();
function deepSky(w,h){const id=w+'x'+h;if(deepBackgrounds.has(id))return deepBackgrounds.get(id);const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#050810';g.fillRect(0,0,w,h);for(let i=0;i<180;i++){const x=hash(i,150)*w,y=hash(i,151)*h,s=i%23===0?2:1;g.fillStyle=`rgba(201,215,255,${.12+hash(i,152)*.55})`;g.fillRect(x,y,s,s);}if(deepBackgrounds.size>7)deepBackgrounds.clear();deepBackgrounds.set(id,c);return c;}
function renderGalaxy(canvas,key,angle,scale,tilt){const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;g.drawImage(deepSky(w,h),0,0);paintGalaxy(g,key,w/2,h/2,Math.min(w*.94,h*1.15)*scale,angle,tilt);}
function updateGalaxy(key){galaxySelected=key;galaxyAngle=0;galaxyScale=galaxyGoal=1;const d=galaxies[key];galaxyTilt=d.tilt;$('galaxyTilt').value=String(galaxyTilt);$('galaxyCode').textContent=d.code;$('galaxyName').textContent=d.name;$('galaxyType').textContent=d.type;$('galaxyDescription').textContent=d.description;$('galaxyNote').textContent=d.note;$('galaxySource').href=d.source;$('galaxyFacts').innerHTML=[[scienceTerm('Galaxy','Galaxy type'),d.type],['Distance',d.distance],['Approx. diameter',galaxyNumber(d.diameter)+' ly'],[scienceTerm('Light-year'),'9.56 trillion km']].map(([a,b])=>`<div class="fact"><span>${a}</span><strong>${b}</strong></div>`).join('');const max=Math.max(100000,d.diameter);$('galaxyCompare').innerHTML=[['Milky Way',100000],[d.name,d.diameter]].map(([n,v])=>`<div class="galaxy-compare-row"><span>${n}</span><span class="galaxy-compare-track"><i style="width:${100*v/max}%"></i></span><b>${(v/100000).toFixed(2)}×</b></div>`).join('');for(const k in galaxyCards)galaxyCards[k].setAttribute('aria-pressed',String(k===key));$('galaxyZoom').textContent='1.00×';galaxySignature='';renderGalaxy(galaxyCanvas,key,galaxyAngle,1,galaxyTilt);}
function finishGalaxyFlight(){if(!galaxyFlightTarget)return;const key=galaxyFlightTarget;galaxyFlightTarget=null;cancelAnimationFrame(galaxyFlightFrame);galaxyFlight.close();galaxyFlight.style.opacity='';galaxyVisited=true;document.dispatchEvent(new CustomEvent('outerreach:visit',{detail:galaxies[key].name}));galaxyCanvas.focus({preventScroll:true});}
function travelGalaxy(key){if(galaxyFlightTarget)return;const origin=galaxyVisited?galaxySelected:'milkyway';if(reduced||(galaxyVisited&&key===origin)){updateGalaxy(key);$('galaxyObservatory').scrollIntoView({behavior:'instant',block:'start'});galaxyVisited=true;document.dispatchEvent(new CustomEvent('outerreach:visit',{detail:galaxies[key].name}));return;}
 galaxyFlightTarget=key;hideDefinition();const a=galaxies[origin],b=galaxies[key];$('galaxyRoute').textContent=(galaxyVisited?a.name:'Solar system')+' / '+b.name;galaxyFlight.style.opacity='1';galaxyFlight.showModal();$('galaxySkip').focus();updateGalaxy(key);$('galaxyObservatory').scrollIntoView({behavior:'instant',block:'start'});
 const start=performance.now(),duration=6200;let lastPhase=-1;
 function frame(time){if(!galaxyFlightTarget)return;const q=clamp((time-start)/duration,0,1),w=Math.min(1400,innerWidth),h=Math.min(900,innerHeight);if(galaxyFlightCanvas.width!==w||galaxyFlightCanvas.height!==h){galaxyFlightCanvas.width=w;galaxyFlightCanvas.height=h;}const g=galaxyFlightCanvas.getContext('2d'),cx=w*.5,cy=h*.41,base=Math.min(w,h),phase=q<.32?0:q<.68?1:2;g.drawImage(deepSky(w,h),0,0);const ease=t=>t*t*(3-2*t);
 if(phase===0){const t=ease(q/.32);paintGalaxy(g,origin,cx,cy,base*(2.2-1.98*t),.2+t*.3,a.tilt);if(!galaxyVisited){g.fillStyle='#c4efff';g.beginPath();g.arc(cx+base*.10*(1-t),cy,Math.max(2,8*(1-t)),0,TAU);g.fill();g.font='12px Arial';g.fillText('Solar system',cx+base*.10*(1-t)+8,cy-7);}}
 if(phase===1){const t=(q-.32)/.36,boost=Math.sin(t*Math.PI),rad=Math.max(w,h),haze=g.createRadialGradient(cx,cy,0,cx,cy,rad*.65);haze.addColorStop(0,'#d2b7ffad');haze.addColorStop(.14,'#723abe75');haze.addColorStop(.5,'#2a225d60');haze.addColorStop(1,'#03071100');g.fillStyle=haze;g.fillRect(0,0,w,h);g.save();g.globalCompositeOperation='screen';for(let i=0;i<180;i++){const a=i*2.399+t*.6,z=(hash(i,170)+t*3)%1,r=rad*.035/(1-z+.035),len=r*(.15+boost*.7);g.strokeStyle=i%4===0?'#f6d8ffd9':'#ab96ff99';g.lineWidth=.6+hash(i,171)*1.7;g.beginPath();g.moveTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.72);g.lineTo(cx+Math.cos(a)*(r+len),cy+Math.sin(a)*(r+len)*.72);g.stroke();}g.restore();}
 if(phase===2){const t=(q-.68)/.32,approach=ease(clamp(t/.7,0,1)),blend=ease(clamp((t-.7)/.3,0,1)),rect=galaxyCanvas.getBoundingClientRect(),sx=w/innerWidth,sy=h/innerHeight;const size=mix(base*(.12+approach*1.18),Math.min(galaxyCanvas.width*.94,galaxyCanvas.height*1.15)*rect.width/galaxyCanvas.width*sx,blend);paintGalaxy(g,key,mix(cx,(rect.left+rect.width/2)*sx,blend),mix(cy,(rect.top+rect.height/2)*sy,blend),size,0,b.tilt);galaxyFlight.style.opacity=String(1-blend);}
 if(phase!==lastPhase){lastPhase=phase;$('galaxyPhase').textContent=['01 / LEAVING THE GALAXY','02 / INTERGALACTIC JOURNEY','03 / ARRIVAL'][phase];$('galaxyFlightTitle').textContent=[galaxyVisited?'Leaving '+a.name+'.':'Beyond the solar system.','Crossing the cosmic void.','Approaching '+b.name+'.'][phase];}
 $('galaxyProgress').style.width=q*100+'%';if(q>=1)finishGalaxyFlight();else galaxyFlightFrame=requestAnimationFrame(frame);}
 galaxyFlightFrame=requestAnimationFrame(frame);
}
$('galaxySkip').addEventListener('click',finishGalaxyFlight);galaxyFlight.addEventListener('cancel',e=>{e.preventDefault();finishGalaxyFlight();});
for(const [key,d] of Object.entries(galaxies)){const b=document.createElement('button');b.className='galaxy-card';b.type='button';b.innerHTML=`<span class="eyebrow">${d.code}</span><canvas width="240" height="150" aria-hidden="true"></canvas><strong>${d.name} ↗</strong><small>${d.type}</small>`;$('galaxyCards').appendChild(b);galaxyCards[key]=b;renderGalaxy(b.querySelector('canvas'),key,.2,1,d.tilt);b.addEventListener('click',()=>travelGalaxy(key));}
updateGalaxy('milkyway');
const adjustGalaxy=amount=>{galaxyGoal=clamp(galaxyGoal+amount,.6,2.4);};
$('galaxyPause').textContent=galaxyPaused?'Resume':'Pause';$('galaxyPause').addEventListener('click',()=>{galaxyPaused=!galaxyPaused;$('galaxyPause').textContent=galaxyPaused?'Resume':'Pause';});$('galaxyMinus').addEventListener('click',()=>adjustGalaxy(-.25));$('galaxyPlus').addEventListener('click',()=>adjustGalaxy(.25));$('galaxyReset').addEventListener('click',()=>{galaxyGoal=1;galaxyAngle=0;galaxyTilt=galaxies[galaxySelected].tilt;$('galaxyTilt').value=galaxyTilt;});$('galaxyTilt').addEventListener('input',e=>galaxyTilt=Number(e.target.value));
galaxyCanvas.addEventListener('pointerdown',e=>{galaxyDrag=[e.clientX,e.clientY];galaxyCanvas.setPointerCapture(e.pointerId);});galaxyCanvas.addEventListener('pointermove',e=>{if(!galaxyDrag)return;galaxyAngle+=(e.clientX-galaxyDrag[0])*.012;galaxyTilt=clamp(galaxyTilt+(e.clientY-galaxyDrag[1])*.005,.16,1);$('galaxyTilt').value=galaxyTilt;galaxyDrag=[e.clientX,e.clientY];});for(const event of ['pointerup','pointercancel','lostpointercapture'])galaxyCanvas.addEventListener(event,()=>galaxyDrag=null);
galaxyCanvas.addEventListener('wheel',e=>{e.preventDefault();adjustGalaxy(-e.deltaY*.0015);},{passive:false});galaxyCanvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')galaxyAngle-=.15;if(e.key==='ArrowRight')galaxyAngle+=.15;if(e.key==='ArrowUp')galaxyTilt=clamp(galaxyTilt-.05,.16,1);if(e.key==='ArrowDown')galaxyTilt=clamp(galaxyTilt+.05,.16,1);$('galaxyTilt').value=galaxyTilt;if(e.key==='+'||e.key==='=')adjustGalaxy(.25);if(e.key==='-')adjustGalaxy(-.25);});
function tickGalaxy(time,dt){if(!visible(galaxyCanvas)||time-galaxyLast<1000/24)return;galaxyLast=time;if(!galaxyPaused&&!galaxyDrag)galaxyAngle=(galaxyAngle+dt*.09)%TAU;galaxyScale=reduced?galaxyGoal:mix(galaxyScale,galaxyGoal,1-Math.exp(-9*dt));if(Math.abs(galaxyGoal-galaxyScale)<.001)galaxyScale=galaxyGoal;const sig=[galaxySelected,galaxyAngle,galaxyScale,galaxyTilt].join('|');if(sig===galaxySignature)return;galaxySignature=sig;renderGalaxy(galaxyCanvas,galaxySelected,galaxyAngle,galaxyScale,galaxyTilt);$('galaxyZoom').textContent=galaxyScale.toFixed(2)+'×';}

select('saturn');Object.keys(planets).forEach(loadMap);let previous=null,last=-Infinity;
// Performance — give the main scene priority; previews need fewer frames.
const performanceSettings = { previewFPS: 12, orbitFPS: 20 };
const paintedFrames = new WeakMap();
let lastOrbitUpdate=-Infinity;
function visible(el){const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>=-100&&r.top<=innerHeight+100;}
function drawWhenChanged(canvas,key,angle,scale=1,mini=false,time=0){
 const signature=[key,angle,scale,graphicsQuality,!!gpu,atmosphereEnabled,canvas.width,canvas.height,canvas===view?cameraPitch:0,canvas===view?lightAngle:-35,canvas===view?moonsVisible:false,canvas===view&&moonsVisible&&(moons[key]||[]).length?moonTime:0].join('|');
 const lastPaint=paintedFrames.get(canvas);
 if(lastPaint&&lastPaint.signature===signature&&lastPaint.texture===textures[key])return;
 if(mini&&lastPaint&&lastPaint.texture===textures[key]&&time-lastPaint.time<1000/performanceSettings.previewFPS)return;
 draw(canvas,key,angle,scale,mini);
 paintedFrames.set(canvas,{signature,texture:textures[key],time});
}
function animate(time){
 if(!view.isConnected)return;requestAnimationFrame(animate);
 if(document.hidden||flightActive||secondaryDialog.open||galaxyFlight.open||$('launchIntro')?.open||$('afterlightWorld')?.open||$('surfaceGate')?.open){previous=null;return;}
 if(time-last<1000/settings.fps)return;
 const dt=previous===null?0:Math.min(.1,(time-previous)/1000);previous=time;last=time;
 // Read layout before changing it, and skip drawing canvases outside the viewport.
 const showHero=visible(hero),showView=visible(view),showOrbit=visible($('orbitalMap'));
 const visiblePreviews=keys.filter(key=>visible(thumbs[key]));
 if(!paused)for(const key of keys)if(!(dragging&&key===selected))angles[key]=(angles[key]+dt*settings.rotationSpeed*speed*Math.max(.28,10.7/planets[key].spin)*(['venus','uranus'].includes(key)?-1:1))%TAU;
 if(!paused)moonTime+=dt*speed;
 const orbitMoving=!orbitPaused&&orbitSpeed!==0;
 const paintOrbit=showOrbit&&(lastOrbitPaint===null||orbitMoving&&time-lastOrbitUpdate>=1000/performanceSettings.orbitFPS||lastOrbitPaint!==Object.values(orbitAngles).join('|')&&!orbitMoving);
 orbitFrame(dt,paintOrbit);
 if(paintOrbit){lastOrbitUpdate=time;lastOrbitPaint=Object.values(orbitAngles).join('|');}
 zoom=reduced?targetZoom:mix(zoom,targetZoom,1-Math.exp(-settings.zoomEase*dt));
 if(Math.abs(targetZoom-zoom)<.0005)zoom=targetZoom;
 const zoomLabel=zoom.toFixed(2)+'×';if($('zoomReadout').textContent!==zoomLabel)$('zoomReadout').textContent=zoomLabel;
 if(showHero)drawWhenChanged(hero,featured,angles[featured],featured==='saturn'?1.23:1.08,false,time);
 if(showView)drawWhenChanged(view,selected,angles[selected],zoom,false,time);
 for(const key of visiblePreviews)drawWhenChanged(thumbs[key],key,angles[key],1,true,time);
 tickGalaxy(time,dt);
}requestAnimationFrame(animate);
// 7.1 — Mark the engine ready after initialization.
$('engineText').textContent = 'OBSERVATORY ONLINE';
$('engineStatus').dataset.ready = 'true';
// Use the active section to update the navigation indicator.
const navLinks = [...document.querySelectorAll('.topbar nav a')];
function updateNavigation() {
  let active = navLinks[0];
  for (const link of navLinks) {
    const section = document.querySelector(link.hash);
    if (section && section.getBoundingClientRect().top <= 160) active = link;
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) active = navLinks[navLinks.length - 1];
  for (const link of navLinks) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
let navQueued = false;
window.addEventListener('scroll', () => {
  if (!navQueued) { navQueued = true; requestAnimationFrame(() => { navQueued = false; updateNavigation(); }); }
}, { passive: true });
window.addEventListener('resize', updateNavigation);
updateNavigation();
// A private renderer hook for the opening sequence: one snapshot, no new render loop.
window.outerReachOpeningSun = () => {
 if(!textures['secondary:sun'])return null;
 const c=document.createElement('canvas');c.width=c.height=640;
 renderSolar(c.getContext('2d'),320,320,205,0,0,1.6,448);return c;
};
window.outerReachOpeningEarth = () => {
  const sprite=document.createElement('canvas');sprite.width=sprite.height=520;
  draw(sprite,'earth',.35,1.16,false,true);return sprite;
};
console.log('OUTER REACH 9.5 ready');
})();

/* 9.1 — Cosmic Atlas. Data, rendering and comparison are separate. */
(function(){
'use strict';
const $=id=>document.getElementById(id), LY=9.56073047258e12, SOLAR_DIAM=1391400;
// Approximate Schwarzschild diameter in km, for a non-spinning black hole.
const horizon=mass=>5.906*mass;
const atlasObjects={
 ton:{name:'TON 618',kind:'hole',type:'Ultramassive black hole / quasar',question:'How big can black holes get?',diameter:horizon(60e9),facts:[['Illustrative mass','60 billion Suns'],['Horizon diameter','≈ 354 billion km'],['Light crossing time','≈ 13.7 days'],['Environment','Luminous quasar']],description:'An extraordinarily massive black hole powers a distant quasar. Hot gas outside its horizon produces the brilliant radiation we detect.',note:'NASA describes a mass exceeding 60 billion Suns. This model uses 60 billion as a rounded reference, not an exact measurement or a confirmed current record. Spin changes the horizon geometry; the glowing disk is not the horizon.',source:'https://science.nasa.gov/svs/nasa-animation-sizes-up-the-universes-biggest-black-holes/'},
 sgr:{name:'Sagittarius A*',kind:'hole',type:'Supermassive black hole',question:'What is at our galaxy’s center?',diameter:horizon(4e6),facts:[['Mass','≈ 4 million Suns'],['Horizon diameter','≈ 23.6 million km'],['Location','Milky Way center'],['Image released','2022']],description:'The compact object at the center of the Milky Way is surrounded by orbiting stars. Their motion reveals an enormous mass in a very small region.',note:'The horizon estimate assumes no spin. The image here is a schematic, not the Event Horizon Telescope photograph.',source:'https://science.nasa.gov/mission/hubble/science/universe-uncovered/hubble-black-holes/'},
 m87:{name:'M87*',kind:'hole',type:'Supermassive black hole',question:'What did the first black hole image show?',diameter:horizon(6.5e9),facts:[['Mass estimate','6.5 billion Suns'],['Horizon diameter','≈ 38.4 billion km'],['Host galaxy','Messier 87'],['First image','2019']],description:'The Event Horizon Telescope revealed a dark shadow surrounded by a bright ring of radiation near the massive black hole in M87.',note:'Uses the 2019 EHT mass estimate; other methods yield different estimates. The shadow and bright ring are not the same size as the event horizon.',source:'https://science.nasa.gov/universe/black-holes/black-hole-image-makes-history-nasa-telescopes-coordinated-observations/'},
 vy:{name:'VY Canis Majoris',kind:'star',type:'Red hypergiant',question:'How large can stars become?',diameter:1420*SOLAR_DIAM,facts:[['Radius estimate','1,420 ± 120 Suns'],['Diameter','≈ 1.98 billion km'],['Temperature','3,490 ± 90 K'],['Measurement','2012 interferometry']],description:'An immense cool, evolved star with an extended atmosphere and surrounding material. Its estimated radius would reach between Jupiter and Saturn if centered where the Sun is.',note:'The quoted radius comes from a 2012 study. Extended stellar atmospheres have uncertain boundaries, so this is an example of an enormous star, not a definitive largest-star ranking.',source:'https://arxiv.org/abs/1203.5194'},
 ic:{name:'IC 1101',kind:'galaxy',type:'Giant elliptical galaxy',question:'How large can galaxies become?',diameter:4e6*LY,facts:[['Extended span','Up to 4 million ly'],['Shape','Elliptical'],['Comparison','≈ 40 Milky Ways across'],['Size definition','Extended outer regions']],description:'This enormous elliptical galaxy is an example of how galaxies can extend far beyond the bright central region visible in many images.',note:'NASA quotes an extended span of as much as four million light-years. Galaxy edges are diffuse; measurements using different brightness thresholds are not directly equivalent. This is not an undisputed size record.',source:'https://science.nasa.gov/universe/exoplanets/our-milky-way-galaxy-how-big-is-space/'}
};
const references={earth:{name:'Earth',diameter:12742},jupiter:{name:'Jupiter',diameter:139822},sun:{name:'Sun',diameter:SOLAR_DIAM},earthOrbit:{name:'Earth’s orbit',diameter:299195742},neptuneOrbit:{name:'Neptune’s orbit',diameter:9e9},milkyway:{name:'Milky Way',diameter:1e5*LY},andromeda:{name:'Andromeda',diameter:220000*LY},...atlasObjects};
const canvas=$('atlasCanvas'),ctx=canvas.getContext('2d'),scale=$('atlasScaleCanvas'),sc=scale.getContext('2d');if(!ctx||!sc)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected='ton',paused=reduced,zoom=1,tilt=.32,phase=0,dirty=true,last=0,shown=false;
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const rng=seeded(910),bg=document.createElement('canvas');bg.width=840;bg.height=480;const b=bg.getContext('2d');b.fillStyle='#050711';b.fillRect(0,0,840,480);for(let i=0;i<230;i++){b.fillStyle=`rgba(195,211,255,${.12+rng()*.7})`;const x=rng()*840,y=rng()*480,s=.5+rng()*1.6;b.fillRect(x,y,s,s);}
// 9.2.1 — cached giant-star sprite, with broad irregular convection patterns.
const star=document.createElement('canvas');star.width=star.height=400;const st=star.getContext('2d');
function starHash(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function starNoise(x,y){const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const p=starHash(i,j)*(1-a)+starHash(i+1,j)*a,q=starHash(i,j+1)*(1-a)+starHash(i+1,j+1)*a;return p*(1-b)+q*b;}
const pixels=st.createImageData(400,400);
for(let y=0;y<400;y++)for(let x=0;x<400;x++){
 const a=(x-200)/164,b=(y-200)/164,d=a*a+b*b;if(d>1)continue;
 const z=Math.sqrt(1-d),u=Math.atan2(a,z)*1.7,v=Math.asin(b)*1.7;
 const dx=starNoise(u*3+19,v*3+8)-.5,dy=starNoise(u*3+39,v*3+15)-.5;
 const broad=starNoise(u*4+dx*2,v*4+dy*2),mid=starNoise(u*12+dx*3,v*12+dy*3),fine=starNoise(u*44,v*44);
 const heat=Math.max(0,Math.min(1,.13+.54*broad+.23*mid+.10*fine)),shade=.48+.52*Math.pow(z,.45),k=(y*400+x)*4;
 pixels.data[k]=(180+75*heat)*shade;pixels.data[k+1]=(35+175*heat)*shade;pixels.data[k+2]=(9+95*heat)*shade;pixels.data[k+3]=Math.min(255,(1-Math.sqrt(d))*164*255);
}st.putImageData(pixels,0,0);

const dust=Array.from({length:1600},()=>{const a=rng()*Math.PI*2,r=Math.pow(rng(),1.8);return [a,r,.2+rng()*.8, .4+rng()*1.3];});
function glow(x,y,r,colors){const g=ctx.createRadialGradient(x,y,0,x,y,r);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);}
function disk(front){for(let i=0;i<22;i++){const r=82+i*5.8;ctx.strokeStyle=`hsla(${14+i*1.8},100%,${62-i*1.3}%,${.62-i*.018})`;ctx.lineWidth=2.6;ctx.beginPath();ctx.ellipse(0,0,r,r*tilt,0,front?0:Math.PI,front?Math.PI:2*Math.PI);ctx.stroke();}for(let i=0;i<100;i++){const a=phase*(.8+i%4*.16)+i*2.39996,r=89+(i*37%118);if((Math.sin(a)>=0)!==front)continue;ctx.strokeStyle=i%4===0?'#ffe5b0aa':'#ff8a4277';ctx.lineWidth=1.8;ctx.beginPath();ctx.ellipse(0,0,r,r*tilt,0,a,a+.08+i%5*.035);ctx.stroke();}}
function render(){ctx.drawImage(bg,0,0);ctx.save();ctx.translate(420,240);ctx.scale(zoom,zoom);const o=atlasObjects[selected];if(o.kind==='hole'){ctx.rotate(-.12);glow(0,0,215,['#ff8c3150','#d54b231e','#03050800']);disk(false);ctx.save();ctx.shadowColor='#f18a3b';ctx.shadowBlur=9;ctx.strokeStyle='#d986405e';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(0,-1,75,77,0,Math.PI,2*Math.PI);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#ffbd7355';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();ctx.fillStyle='#000';ctx.beginPath();ctx.arc(0,0,69,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffcd85';ctx.lineWidth=2;ctx.stroke();disk(true);}else if(o.kind==='star'){glow(0,0,215,['#ffb14f55','#e44b2533','#00000000']);ctx.rotate(phase*.13);ctx.drawImage(star,-200,-200);}else{glow(0,0,207,['#fff3dfbb','#e6c79e50','#b58a5920','#00000000']);for(const [a,r,alpha,s] of dust){const t=a+phase*.07;ctx.fillStyle=`rgba(248,222,190,${alpha*.65})`;ctx.fillRect(Math.cos(t)*r*210,Math.sin(t)*r*210*Math.max(.4,tilt),s,s);}}ctx.restore();}
const fmt=n=>n>=1e9?n.toExponential(3):n.toLocaleString('en-US',{maximumSignificantDigits:4});
function distance(d){return d>=LY?fmt(d/LY)+' light-years':fmt(d)+' km';}
function updateComparison(){const a=atlasObjects[selected],b=references[$('atlasTarget').value],ratio=a.diameter/b.diameter,large=Math.max(a.diameter,b.diameter);$('atlasRatio').textContent=fmt(ratio>=1?ratio:1/ratio)+'×';$('atlasRatioText').textContent=ratio>=1?`${a.name} is about this many times wider than ${b.name}.`:`${b.name} is about this many times wider than ${a.name}.`;
 sc.fillStyle='#070a14';sc.fillRect(0,0,840,240);[[a,210,'#c9a5fc'],[b,630,'#75cee9']].forEach(([obj,x,color])=>{const r=82*obj.diameter/large;sc.fillStyle=color;sc.strokeStyle=color;sc.lineWidth=1;sc.beginPath();sc.arc(x,104,r,0,Math.PI*2);sc.fill();if(r<1){sc.beginPath();sc.moveTo(x-6,104);sc.lineTo(x+6,104);sc.moveTo(x,98);sc.lineTo(x,110);sc.stroke();}sc.textAlign='center';sc.font='bold 17px Arial';sc.fillStyle='#f0f4fa';sc.fillText(obj.name,x,207);sc.font='13px Arial';sc.fillStyle='#a0afc1';sc.fillText(distance(obj.diameter),x,226);});scale.setAttribute('aria-label',`${a.name}: ${distance(a.diameter)}; ${b.name}: ${distance(b.diameter)}.`);$('atlasScaleNote').textContent=`${a.name}: ${distance(a.diameter)} · ${b.name}: ${distance(b.diameter)}. ${a.kind==='hole'||b.kind==='hole'?'Black hole diameters refer to estimated non-spinning event horizons. ':''}${Math.min(a.diameter,b.diameter)/large*82<1?'A cross marks the position of a subpixel object; it is not its size.':''}`;
 $('atlasLog').replaceChildren();for(const obj of [a,b]){const row=document.createElement('div');row.className='atlas-logline';const label=document.createElement('span');label.textContent=obj.name;const track=document.createElement('div');track.className='atlas-logtrack';const bar=document.createElement('i');bar.style.width=(Math.max(0,Math.min(1,Math.log10(obj.diameter)/Math.log10(large)))*100)+'%';track.append(bar);row.append(label,track);$('atlasLog').append(row);}}
for(const [key,o] of Object.entries(references)){const opt=document.createElement('option');opt.value=key;opt.textContent=o.name;$('atlasTarget').append(opt);}
function select(key){selected=key;const o=atlasObjects[key];$('atlasCode').textContent=o.name.toUpperCase();$('atlasType').textContent=o.type;$('atlasName').textContent=o.name;$('atlasDescription').textContent=o.description;$('atlasNote').textContent=o.note;$('atlasSource').href=o.source;canvas.setAttribute('aria-label','Animated illustrative model of '+o.name);$('atlasFacts').replaceChildren();for(const [label,value] of o.facts){const div=document.createElement('div');const l=document.createElement('small');l.textContent=label;const v=document.createElement('strong');v.textContent=value;div.append(l,v);$('atlasFacts').append(div);}for(const button of $('atlasQuestions').children)button.setAttribute('aria-pressed',String(button.dataset.object===key));$('atlasTarget').value=key==='ic'?'milkyway':'sun';zoom=1;tilt=.32;$('atlasTilt').value=32;$('atlasZoom').textContent='1.00×';phase=0;dirty=true;updateComparison();}
for(const [key,o] of Object.entries(atlasObjects)){const button=document.createElement('button');button.type='button';button.dataset.object=key;button.textContent=o.question;const sub=document.createElement('small');sub.textContent=o.name;button.append(sub);button.onclick=()=>select(key);$('atlasQuestions').append(button);}
$('atlasTarget').onchange=updateComparison;$('atlasPause').textContent=paused?'Play':'Pause';$('atlasPause').onclick=()=>{paused=!paused;$('atlasPause').textContent=paused?'Play':'Pause';dirty=true;};function setZoom(n){zoom=Math.max(.5,Math.min(2.2,n));$('atlasZoom').textContent=zoom.toFixed(2)+'×';dirty=true;}$('atlasMinus').onclick=()=>setZoom(zoom-.15);$('atlasPlus').onclick=()=>setZoom(zoom+.15);$('atlasReset').onclick=()=>{setZoom(1);tilt=.32;$('atlasTilt').value=32;phase=0;};$('atlasTilt').oninput=e=>{tilt=Number(e.target.value)/100;dirty=true;};
new IntersectionObserver(entries=>{shown=entries[0].isIntersecting;dirty=true;},{rootMargin:'40px'}).observe(canvas);
function tick(t){requestAnimationFrame(tick);if(!shown||document.hidden||document.querySelector('dialog[open]')){last=t;return;}if(t-last<1000/24)return;const dt=Math.min(.08,(t-last)/1000);last=t;if(!paused){phase+=dt*.75;dirty=true;}if(dirty){render();dirty=false;}}
select('ton');requestAnimationFrame(tick);
})();

/* 9.2 — Quiz data and controller. No animation loop or external dependencies. */
(()=>{
const q=(id)=>document.getElementById(id);
if(!q('quizSetup'))return;
const bank=[["solar", "cadet", "Which planet is nearest the Sun?", "Mercury|Venus|Earth|Mars", "Mercury is the innermost planet."], ["solar", "cadet", "Which planet has the Great Red Spot?", "Jupiter|Saturn|Mars|Neptune", "The Great Red Spot is a long-lived storm on Jupiter."], ["solar", "cadet", "Which planet is the hottest?", "Venus|Mercury|Mars|Jupiter", "Venus has a dense atmosphere that traps heat."], ["solar", "cadet", "What is the Sun?", "A star|A planet|A moon|A galaxy", "The Sun is the star at the center of our solar system."], ["solar", "explorer", "What causes Mars to look red?", "Iron oxides|Methane|Water ice|Helium", "Iron oxides in surface dust produce the reddish color."], ["solar", "explorer", "Which moon orbits Saturn?", "Titan|Europa|Triton|Ganymede", "Titan is Saturn’s largest moon."], ["solar", "explorer", "Which planet rotates nearly on its side?", "Uranus|Neptune|Saturn|Earth", "Uranus has an extreme axial tilt."], ["solar", "explorer", "What makes up most of Saturn’s rings?", "Ice particles|Liquid water|Hot gas|Solid metal", "The rings are made mostly of water ice, with some rocky material."], ["solar", "specialist", "If Earth’s mean radius is 6,371 km, what is its mean diameter?", "12,742 km|6,371 km|19,113 km|3,185.5 km", "Diameter equals twice the radius: 2 × 6,371 = 12,742 km."], ["solar", "specialist", "Which planet has the longest orbital period?", "Neptune|Uranus|Saturn|Jupiter", "Neptune takes roughly 165 Earth years to orbit the Sun."], ["solar", "specialist", "What does retrograde rotation describe?", "Rotation opposite the usual direction|A planet slowing in its orbit|A moon becoming a planet|An orbit becoming circular", "Retrograde rotation is spin opposite the conventional prograde direction."], ["solar", "specialist", "Why do the Sun’s equator and poles rotate at different rates?", "The Sun is not a rigid solid|The Sun has a solid crust|The Sun has no gravity|The Sun does not rotate", "The Sun is made of plasma, so different latitudes can rotate at different rates."], ["galaxy", "cadet", "Which galaxy contains our solar system?", "Milky Way|Andromeda|Whirlpool|Sombrero", "The solar system is inside the Milky Way."], ["galaxy", "cadet", "What is a light-year a measure of?", "Distance|Time|Mass|Temperature", "A light-year is the distance light travels in one year."], ["galaxy", "cadet", "Which object is a galaxy?", "Andromeda|Jupiter|Titan|The Sun", "Andromeda is a large spiral galaxy."], ["galaxy", "cadet", "What holds a galaxy together?", "Gravity|Magnetism alone|Atmospheric pressure|Solar wind", "Gravity binds the stars, gas and dark matter of a galaxy."], ["galaxy", "explorer", "What is the Milky Way’s galaxy type?", "Barred spiral|Elliptical|Irregular|Ring galaxy", "The Milky Way has a disk, spiral arms and a central bar."], ["galaxy", "explorer", "Which galaxy is also known as M33?", "Triangulum|Andromeda|Whirlpool|Sombrero", "Triangulum is Messier 33."], ["galaxy", "explorer", "Which galaxy is famous for a nearly edge-on dusty disk and large bulge?", "Sombrero|Triangulum|Whirlpool|Milky Way", "The Sombrero Galaxy’s bulge and dust lane give it a hat-like shape."], ["galaxy", "explorer", "What is the Whirlpool Galaxy interacting with?", "A companion galaxy|A nearby planet|A single moon|A comet", "The Whirlpool Galaxy interacts gravitationally with NGC 5195."], ["galaxy", "specialist", "A galaxy is 2.5 million light-years away. Roughly how old is the light we receive today, ignoring cosmic expansion?", "2.5 million years|2.5 years|250 years|25 billion years", "Light travels one light-year per year, so the journey takes about 2.5 million years."], ["galaxy", "specialist", "Why can published estimates of a galaxy’s diameter differ?", "Its diffuse outer edge can be defined differently|All galaxies have a rigid surface|A galaxy’s stars never emit light|Its diameter equals its distance from Earth", "Galaxies lack a sharp solid edge; different measurement thresholds yield different spans."], ["galaxy", "specialist", "Using diameters of 220,000 and 100,000 light-years, how many times wider is the first galaxy?", "2.2 times|1.2 times|22 times|0.22 times", "220,000 ÷ 100,000 = 2.2. This compares diameter, not volume."], ["galaxy", "specialist", "Why is the Atlas’s external Milky Way view an illustration?", "We observe the galaxy from inside it|The Milky Way contains no stars|Telescopes cannot detect visible light|The galaxy is perfectly spherical", "We are inside the Milky Way and cannot take a direct photograph of its entire disk from outside."], ["atlas", "cadet", "Which object is a red hypergiant star?", "VY Canis Majoris|TON 618|M87*|IC 1101", "VY Canis Majoris is an enormous evolved star."], ["atlas", "cadet", "What lies at the center of the Milky Way?", "Sagittarius A*|TON 618|VY Canis Majoris|IC 1101", "Sagittarius A* is the Milky Way’s central supermassive black hole."], ["atlas", "cadet", "What is an event horizon?", "A boundary beyond which light cannot escape outward|A star’s visible surface|A galaxy’s spiral arm|A planet’s atmosphere", "The event horizon is the boundary beyond which signals cannot escape to distant observers."], ["atlas", "cadet", "Which of these is a giant elliptical galaxy?", "IC 1101|Sagittarius A*|M87*|VY Canis Majoris", "IC 1101 is an enormous elliptical galaxy."], ["atlas", "explorer", "What produces much of the light around an actively feeding black hole?", "Hot surrounding gas|Light escaping from inside the horizon|A solid black hole surface|A rocky crust", "Hot gas outside the event horizon can radiate brightly."], ["atlas", "explorer", "Which black hole was the subject of the first published black hole image?", "M87*|Sagittarius A*|TON 618|Cygnus X-1", "The Event Horizon Telescope released the M87* image in 2019."], ["atlas", "explorer", "What is a quasar?", "A highly luminous active galactic nucleus|An icy moon|A type of rocky planet|A quiet stellar remnant", "Quasars are extremely luminous active galactic nuclei powered by accretion onto black holes."], ["atlas", "explorer", "What does the Atlas compare when it lists a black hole diameter?", "Estimated event horizon diameter|The entire host galaxy|The full glowing disk|The distance from Earth", "The Atlas uses a nonrotating event horizon estimate, not the size of the glowing disk."], ["atlas", "specialist", "For nonrotating black holes, what happens to horizon diameter when mass doubles?", "It doubles|It quadruples|It halves|It remains unchanged", "The Schwarzschild horizon radius and diameter are proportional to mass."], ["atlas", "specialist", "Why is the bright ring in a black hole image not the event horizon itself?", "Light comes from material outside the horizon and is bent by gravity|The horizon is a solid glowing surface|The ring is a planet orbiting the black hole|Light escapes from inside the horizon", "Radiation and gravitational lensing create the observed ring outside the event horizon."], ["atlas", "specialist", "An object is 1,000 times wider than another. How many powers of ten separate their diameters?", "3|2|4|10", "1,000 = 10³, so the diameters differ by three orders of magnitude."], ["atlas", "specialist", "Why should we avoid calling VY Canis Majoris the undisputed largest star?", "Extended stellar atmospheres make radius estimates uncertain|Its size is exactly known|Stars have no measurable radius|It is a galaxy rather than a star", "Stellar boundaries and measurements are uncertain, especially for extended atmospheres."]].map(([category,difficulty,question,answers,explanation])=>({category,difficulty,question,correct:answers.split('|')[0],answers:answers.split('|'),explanation}));
const categoryNames={solar:'Solar system',galaxy:'Galaxies',atlas:'Cosmic Atlas'};
const difficultyNames={cadet:'Cadet',explorer:'Explorer',specialist:'Specialist'};
let mission=[],index=0,score=0,answered=false,history=[];
function shuffle(items){const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
function pool(){return bank.filter(item=>(q('quizCategory').value==='all'||item.category===q('quizCategory').value)&&(q('quizDifficulty').value==='all'||item.difficulty===q('quizDifficulty').value));}
function updateLengths(){const n=pool().length,old=Number(q('quizLength').value);q('quizLength').replaceChildren();const choices=[...new Set([Math.min(5,n),Math.min(10,n),Math.min(15,n),n])].filter(x=>x>0).sort((a,b)=>a-b);for(const count of choices){const opt=document.createElement('option');opt.value=count;opt.textContent=count===n?`${count} — all available`:String(count);q('quizLength').append(opt);}q('quizLength').value=choices.includes(old)?old:choices.find(v=>v>=10)||choices[0];q('quizAvailable').textContent=`${n} questions available for this selection.`;}
function show(panel){for(const id of ['quizSetup','quizRun','quizResult'])q(id).hidden=id!==panel;}
function begin(items){mission=items;index=0;score=0;history=[];show('quizRun');render();}
function render(){answered=false;const item=mission[index];q('quizPosition').textContent=`QUESTION ${index+1} / ${mission.length}`;q('quizScore').textContent=`SCORE ${score}`;q('quizProgress').max=mission.length;q('quizProgress').value=index;q('quizTag').textContent=`${categoryNames[item.category]} / ${difficultyNames[item.difficulty]}`;q('quizQuestion').textContent=item.question;q('quizFeedback').hidden=true;q('quizFeedback').textContent='';q('quizNext').disabled=true;q('quizNext').textContent=index===mission.length-1?'View results →':'Next question →';q('quizOptions').replaceChildren();shuffle(item.answers).forEach((answer,i)=>{const button=document.createElement('button');button.type='button';button.dataset.answer=answer;const letter=document.createElement('b');letter.textContent='ABCD'[i];letter.setAttribute('aria-hidden','true');const label=document.createElement('span');label.textContent=answer;button.append(letter,label);button.addEventListener('click',()=>choose(answer,button));q('quizOptions').append(button);});q('quizQuestion').focus({preventScroll:true});}
function choose(answer,selected){if(answered)return;answered=true;const item=mission[index],correct=answer===item.correct;if(correct)score++;history.push({item,answer,correct});for(const button of q('quizOptions').querySelectorAll('button')){button.disabled=true;if(button.dataset.answer===item.correct)button.dataset.state='correct';else if(button===selected)button.dataset.state='wrong';}q('quizFeedback').textContent=(correct?'Correct! ':'Not quite. Correct answer: '+item.correct+'. ')+item.explanation;q('quizFeedback').hidden=false;q('quizScore').textContent=`SCORE ${score}`;q('quizProgress').value=index+1;q('quizNext').disabled=false;q('quizNext').focus({preventScroll:true});}
function finish(){document.dispatchEvent(new CustomEvent('outerreach:quiz',{detail:Math.round(score/mission.length*100)}));show('quizResult');const percent=Math.round(score/mission.length*100);q('quizRank').textContent=percent===100?'Mission mastery':percent>=80?'Excellent exploration':percent>=60?'Mission accomplished':'Keep exploring';q('quizFinal').textContent=`${score} / ${mission.length} · ${percent}%`;q('quizSummary').textContent='Review the explanations below, then retry or start a new mission.';q('quizReview').replaceChildren();for(const {item,answer,correct} of history){const article=document.createElement('article'),title=document.createElement('strong'),result=document.createElement('p'),explain=document.createElement('p');title.textContent=item.question;result.className=correct?'quiz-correct':'quiz-wrong';result.textContent=(correct?'Correct: ':'Your answer: ')+answer+(correct?'':' • Correct: '+item.correct);explain.textContent=item.explanation;article.append(title,result,explain);q('quizReview').append(article);}q('quizResult').querySelector('details').open=false;q('quizRank').focus({preventScroll:true});}
q('quizCategory').addEventListener('change',updateLengths);q('quizDifficulty').addEventListener('change',updateLengths);q('quizSetup').addEventListener('submit',e=>{e.preventDefault();const items=shuffle(pool()).slice(0,Number(q('quizLength').value));if(items.length)begin(items);});q('quizNext').addEventListener('click',()=>{if(!answered)return;if(index+1<mission.length){index++;render();}else finish();});q('quizExit').addEventListener('click',()=>{show('quizSetup');q('quizCategory').focus({preventScroll:true});});q('quizAgain').addEventListener('click',()=>{show('quizSetup');q('quizCategory').focus({preventScroll:true});});q('quizReplay').addEventListener('click',()=>begin(shuffle(mission)));updateLengths();
})();

// 9.3 — interface sound, sliding focus bar and cinematic launch.
(() => {
'use strict';
const q=id=>document.getElementById(id);
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const dialog=q('launchIntro'),canvas=q('launchSky'),ctx=canvas.getContext('2d');
const soundButton=q('soundToggle'), replayButton=q('replayIntro');
const nav=document.querySelector('.topbar nav'),light=nav.querySelector('.nav-light');
let audio=null,master=null,noiseBuffer=null,soundOn=false,lastHover=0;
const voices=new Set();
function refreshSound(){soundButton.textContent=soundOn?'Sound on':'Sound off';soundButton.setAttribute('aria-pressed',String(soundOn));q('launchSound').textContent=soundOn?'Sound on':'Sound off';q('launchSound').setAttribute('aria-pressed',String(soundOn));}
async function setSound(on){
 if(!on){soundOn=false;if(master)master.gain.setValueAtTime(0,audio.currentTime);stopVoices();refreshSound();return;}
 try{
  const AudioType=window.AudioContext||window.webkitAudioContext;
  if(!AudioType)throw Error('Web Audio is unavailable');
  if(!audio){audio=new AudioType();master=audio.createGain();master.gain.value=0;master.connect(audio.destination);}
  soundOn=true;refreshSound();master.gain.setValueAtTime(.32,audio.currentTime);
  if(audio.state!=='running')await audio.resume();
 }catch{soundOn=false;refreshSound();soundButton.title='Sound is unavailable in this browser.';}
}
function stopVoices(group){if(!group||group==='intro'){try{introSoundscape.pause()}catch{}}for(const item of [...voices])if(!group||item.group===group){try{item.source.stop();}catch{}voices.delete(item);}}
function track(source,gain,group,extra){const item={source,group};voices.add(item);source.onended=()=>{voices.delete(item);source.disconnect();gain.disconnect();extra?.disconnect();};}
function tone(startHz,endHz,duration,level=.1,delay=0,wave='sine',group='ui'){
 if(!soundOn||!audio||audio.state!=='running')return;
 const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
 o.type=wave;o.frequency.setValueAtTime(startHz,t);o.frequency.exponentialRampToValueAtTime(endHz,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+Math.min(.045,duration*.3));g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 o.connect(g);g.connect(master);track(o,g,group);o.start(t);o.stop(t+duration+.015);
}
function whoosh(duration=1,level=.13,group='travel',delay=0){
 if(!soundOn||!audio||audio.state!=='running')return;
 if(!noiseBuffer){noiseBuffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*2.5),audio.sampleRate);const data=noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;}
 const t=audio.currentTime+delay,src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
 src.buffer=noiseBuffer;src.loop=true;f.type='lowpass';f.frequency.setValueAtTime(170,t);f.frequency.exponentialRampToValueAtTime(2300,t+duration*.52);f.frequency.exponentialRampToValueAtTime(130,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+duration*.42);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 src.connect(f);f.connect(g);g.connect(master);track(src,g,group,f);src.start(t);src.stop(t+duration+.02);
}
function sfx(kind){
 if(!soundOn)return;
 if(kind==='hover'){const now=performance.now();if(now-lastHover<85)return;lastHover=now;tone(440,415,.085,.018);return;}
 if(kind==='click'){tone(330,290,.10,.035);return;}
 if(kind==='correct'){[523,659,784].forEach((f,i)=>tone(f,f,.25,.095,i*.075));return;}
 if(kind==='wrong'){tone(330,220,.28,.08);return;}
 if(kind==='depart'){stopVoices('travel');whoosh(1.6,.14,'travel');tone(90,175,1.1,.12,0,'sine','travel');return;}
 if(kind==='arrival'){stopVoices('travel');[392,523,659].forEach((f,i)=>tone(f,f,.38,.08,i*.07,'sine','travel'));}
}
const introSoundscape=new Audio();
introSoundscape.preload='auto';introSoundscape.volume=.60;
outerReachAssets.load(introSoundscape,'assets/intro-soundscape.ogg');
function introScore(elapsed=0){
 stopVoices('intro');
 if(!soundOn)return;
 try{introSoundscape.currentTime=Math.min(Math.max(0,elapsed),12.4);introSoundscape.play().catch(()=>{});}catch{}
}
soundButton.addEventListener('click',async()=>{await setSound(!soundOn);if(soundOn)sfx('click');});
const interactive='button:not(:disabled),a[href],summary,select,input[type="checkbox"]';
function control(target){return target instanceof Element?target.closest(interactive):null;}
document.addEventListener('pointerover',e=>{
 if(e.pointerType==='touch')return;const el=control(e.target);if(el&&!el.contains(e.relatedTarget))sfx('hover');
});
let lastKeyboard=0;
document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key.startsWith('Arrow'))lastKeyboard=performance.now();});
document.addEventListener('focusin',e=>{if(performance.now()-lastKeyboard<250&&control(e.target))sfx('hover');});
document.addEventListener('click',e=>{
 const answer=e.target instanceof Element?e.target.closest('.quiz-options button'):null;
 if(answer){if(answer.dataset.state)sfx(answer.dataset.state==='correct'?'correct':'wrong');return;}
 const el=control(e.target);if(!el||el.closest('#launchIntro')||el===soundButton||el===replayButton)return;
 sfx('click');
});
// Dialog state connects sound to both existing flight engines without altering their routes.
for(const id of ['flightDialog','galaxyFlight']){
 const flight=q(id);let wasOpen=flight.open;
 new MutationObserver(()=>{const open=flight.open;if(open!==wasOpen){sfx(open?'depart':'arrival');wasOpen=open;}}).observe(flight,{attributes:true,attributeFilter:['open']});
}
// The highlight follows the exact location of a link; it never replaces its native navigation.
let hoverLink=null,focusLink=null;
function positionLight(){
 const link=hoverLink||focusLink||nav.querySelector('[aria-current="location"]')||nav.querySelector('a');
 if(!link)return;
 light.style.setProperty('--nav-x',link.offsetLeft+'px');light.style.setProperty('--nav-y',link.offsetTop+'px');
 light.style.setProperty('--nav-width',link.offsetWidth+'px');light.style.setProperty('--nav-height',link.offsetHeight+'px');
 light.classList.add('ready');
}
nav.addEventListener('pointerover',e=>{const a=e.target.closest('a');if(a&&e.pointerType!=='touch'){hoverLink=a;positionLight();}});
nav.addEventListener('pointerleave',()=>{hoverLink=null;positionLight();});
nav.addEventListener('focusin',e=>{if(e.target.matches('a:focus-visible')){focusLink=e.target;positionLight();}});
nav.addEventListener('focusout',()=>{focusLink=null;positionLight();});
new MutationObserver(positionLight).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
window.addEventListener('resize',positionLight);if('ResizeObserver'in window)new ResizeObserver(positionLight).observe(nav);
positionLight();

// The camera pulls back through overlapping, pre-rendered astronomical layers.
// Only compositing and a small particle field run per frame.
const artSources={"deep":"assets/deep-space.webp","cluster":"assets/star-cluster.webp","spiral":"assets/spiral-galaxy.webp","web":"assets/cosmic-web.webp","corona":"assets/solar-corona.webp"};
const art={};for(const [key,src] of Object.entries(artSources)){const im=new Image();outerReachAssets.load(im, src);art[key]=im;}
const duration=12000,clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const range=(t,a,b)=>clamp((t-a)/(b-a));
const zoom=(a,b,t)=>a*Math.pow(b/a,clamp(t));
const envelope=(t,a,b,c,d)=>smooth(range(t,a,b))*(1-smooth(range(t,c,d)));
const rand=(i,n)=>{const a=Math.sin(i*127.1+n*311.7)*43758.5453;return a-Math.floor(a);};
const stars=Array.from({length:470},(_,i)=>({x:rand(i,1)*2-1,y:rand(i,2)*2-1,b:.10+rand(i,3)*.90,size:.35+Math.pow(rand(i,4),5)*1.85,warm:rand(i,5)<.17}));
const galaxies=Array.from({length:92},(_,i)=>({a:rand(i,1)*Math.PI*2,r:.12+Math.sqrt(rand(i,2))*.90,s:.018+Math.pow(rand(i,3),2)*.115,tilt:.22+rand(i,4)*.8,rot:rand(i,5)*Math.PI,bright:.25+rand(i,6)*.75,kind:rand(i,7)}));
let frame=0,started=0,playing=false,closing=false,closeTimer=0,lastFrame=0,originFocus=null,stage=-1,elapsed=0;
function sizeSky(){const scale=Math.min(1,1440/innerWidth,900/innerHeight);const w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
function layer(name,x,y,w,h,alpha=1,rotation=0,blend='screen'){
 const im=art[name];if(alpha<=.001||!im?.complete||!im.naturalWidth)return;
 ctx.save();ctx.globalAlpha=clamp(alpha);ctx.globalCompositeOperation=blend;ctx.translate(x,y);ctx.rotate(rotation);ctx.drawImage(im,-w/2,-h/2,w,h);ctx.restore();
}
function glow(x,y,r,alpha,tint='#fff4d7'){
 if(r<.5||alpha<.002)return;ctx.save();ctx.globalAlpha=clamp(alpha);const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,tint);g.addColorStop(.09,'#ffddaaaf');g.addColorStop(.36,'#bd8f5733');g.addColorStop(1,'#69493200');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
// 9.5 — continuous camera pullback, with scale-matched dissolves.
// Cached planes and a single canvas avoid expensive per-frame texture generation.
let earthShot = null, sunShot = null;
function paint(t){
 const w=canvas.width,h=canvas.height,m=Math.min(w,h),M=Math.max(w,h),cx=w*.5,cy=h*.46;
 ctx.fillStyle='#020307';ctx.fillRect(0,0,w,h);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 const travel=range(t,0,9.3);
 layer('deep',cx,cy,M*(1.55-.47*travel),M*(1.16-.34*travel),.92,-.12+.16*travel);
 // Subtle optical drift is continuous, so the shots feel connected.
 const motionScale=zoom(1.85,.53,travel);
 for(const s of stars){
   const angle=.08*travel,x=s.x*M*.9*motionScale,y=s.y*M*.9*motionScale;
   const xx=cx+x*Math.cos(angle)-y*Math.sin(angle), yy=cy+x*Math.sin(angle)+y*Math.cos(angle);
   const tail=(.001+.004*Math.sin(Math.PI*range(t,0,8.9)))*Math.hypot(x,y);
   ctx.globalAlpha=s.b*.67;
   ctx.strokeStyle=s.warm?'#f5d1a0':'#e0edff';ctx.lineWidth=s.size*.76;
   ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+(xx-cx)*tail/Math.max(1,Math.hypot(x,y)),yy+(yy-cy)*tail/Math.max(1,Math.hypot(x,y)));ctx.stroke();
 }
 ctx.globalAlpha=1;
 if(!earthShot&&window.outerReachOpeningEarth)earthShot=window.outerReachOpeningEarth();
 const earthAlpha=1-smooth(range(t,1.35,2.25));
 if(earthShot&&earthAlpha>.001){
   const k=m*zoom(2.1,.012,range(t,0,2.55)),ey=cy+m*.20*(1-smooth(range(t,0,1.2)));
   ctx.save();ctx.globalAlpha=earthAlpha;ctx.translate(cx,ey);ctx.rotate(-.11+.12*range(t,0,2));ctx.drawImage(earthShot,-k/2,-k/2,k,k);ctx.restore();
 }
 // Our star appears as the Earth shrinks away.
 const sa=envelope(t,.95,1.9,2.8,3.65), sd=m*zoom(1.2,.024,range(t,1.1,3.65));
 if(sa>0){
   const sx=cx+m*.1*(1-range(t,1.1,3.4));
   glow(sx,cy,Math.max(8,sd*.9),sa*.45);
   if(!sunShot) sunShot=window.outerReachOpeningSun?.();
   if(sunShot){ctx.save();ctx.globalAlpha=sa;const d=sd*640/410;ctx.drawImage(sunShot,sx-d/2,cy-d/2,d,d);ctx.restore();}
   else {layer('corona',sx,cy,sd/.53,sd/.53,sa,0,'source-over');glow(sx,cy,sd*.6,sa,'#ffc979');}
 }
 const clA=envelope(t,2.25,3.3,4,5.25),clSize=M*zoom(2.05,.30,range(t,2.15,5.4));
 layer('cluster',cx,cy,clSize,clSize,clA,.18);
 // Match the center of the stellar cloud to the galactic core.
 const ga=envelope(t,4.0,4.85,6.7,7.8),gw=M*zoom(2.85,.22,range(t,3.9,7.8));
 const tilt=.50+.24*smooth(range(t,4.2,6.6));
 layer('spiral',cx,cy,gw,gw*tilt,ga,-.35+.30*range(t,4,7.8));
 const groupA=envelope(t,6.2,7.35,8.45,9.65),groupScale=zoom(2.6,.66,range(t,6.0,9.55))*M;
 if(groupA>.002)for(const g of galaxies){
   const x=cx+Math.cos(g.a)*g.r*groupScale,y=cy+Math.sin(g.a)*g.r*groupScale*.67,d=g.s*groupScale;
   if(d<2||x< -d||x>w+d||y< -d||y>h+d)continue;
   layer('spiral',x,y,d,d*g.tilt,groupA*g.bright*.9,g.rot);
 }
 const webA=envelope(t,7.6,8.55,9.7,10.8),webSize=M*zoom(2.0,.88,range(t,7.5,10.9));
 layer('web',cx,cy,webSize,webSize,webA,.17);
 // Let the cosmic-web texture dissolve into a clean dark field behind the brand.
 const dark=smooth(range(t,8.85,10.1))*.92;
 ctx.fillStyle='rgba(2,5,11,'+dark+')';ctx.fillRect(0,0,w,h);
}
function showIntro(){
 if(dialog.open||document.querySelector('dialog[open]'))return;
 originFocus=document.activeElement;closing=false;stage=-1;elapsed=0;earthShot=null;sunShot=null;dialog.classList.remove('is-reveal','is-leaving');
 q('launchProgress').style.transform='scaleX(0)';q('launchPhase').textContent='EARTH / OUR HOME';
 sizeSky();paint(motion.matches?11.5:0);dialog.showModal();q('launchSkip').focus({preventScroll:true});refreshSound();
 playing=true;started=performance.now();lastFrame=0;
 if(motion.matches){dialog.classList.add('is-reveal');q('launchPhase').textContent='';}
 else if(soundOn)introScore();
 frame=requestAnimationFrame(tick);
}
function finishIntro(fade=false){
 if(!dialog.open||closing)return;closing=true;playing=false;cancelAnimationFrame(frame);stopVoices('intro');
 try{sessionStorage.setItem('outerReachIntro94','seen');}catch{}
 function close(){if(dialog.open)dialog.close();dialog.classList.remove('is-reveal','is-leaving');closing=false;if(originFocus===replayButton)replayButton.focus({preventScroll:true});else document.querySelector('.brand').focus({preventScroll:true});}
 if(fade&&!motion.matches){dialog.classList.add('is-leaving');closeTimer=setTimeout(close,700);}else close();
}
function tick(t){
 if(!playing)return;
 const total=motion.matches?1600:duration,p=clamp((t-started)/total);elapsed=p*duration/1000;
 if(t-lastFrame>=1000/35||p===1){lastFrame=t;sizeSky();paint(motion.matches?11.5:elapsed);q('launchProgress').style.transform='scaleX('+p+')';
  const current=elapsed<1.8?0:elapsed<3.35?1:elapsed<4.7?2:elapsed<7.15?3:elapsed<9.2?4:5;
  if(!motion.matches&&current!==stage){stage=current;q('launchPhase').textContent=['EARTH / OUR HOME','THE SOLAR SYSTEM','STELLAR NEIGHBORHOOD','MILKY WAY','GALAXIES & COSMIC WEB',''][current];if(current===5)dialog.classList.add('is-reveal');}
 }
 if(p===1)finishIntro(true);else frame=requestAnimationFrame(tick);
}
q('launchSound').onclick=async()=>{await setSound(!soundOn);if(soundOn&&playing&&!motion.matches)introScore(elapsed);};
q('launchSkip').onclick=()=>finishIntro(false);
dialog.addEventListener('cancel',e=>{e.preventDefault();finishIntro(false);});
dialog.addEventListener('close',()=>{cancelAnimationFrame(frame);clearTimeout(closeTimer);playing=false;stopVoices('intro');});
motion.addEventListener?.('change',()=>{if(playing&&motion.matches)finishIntro(false);});
replayButton.onclick=showIntro;
let seen=false;try{seen=sessionStorage.getItem('outerReachIntro94')==='seen';}catch{}
if(!seen&&!motion.matches&&(!location.hash||location.hash==='#home'))showIntro();
})();

// Discovery rules: each action is saved once; undiscovered names remain hidden.
(()=>{
 const q=id=>document.getElementById(id), storageKey='outer-reach-discoveries-v95';
 let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}catch{}
 const done=new Set(Array.isArray(saved.done)?saved.done:[]), terms=new Set(Array.isArray(saved.terms)?saved.terms:[]), moons=new Set(Array.isArray(saved.moons)?saved.moons:[]);
 const discoveries={
   orbit:['First Light','Visit a celestial destination.'],
   moons:['The Quiet Companions','Some worlds have worlds of their own.'],
   words:['Cosmic Linguist','The blue words contain more than definitions.'],
   scales:['Beyond Comprehension','What happens when the smallest meets the largest?'],
   descent:['Beyond the Glass','The observatory has more depth than it first appears.'],
   swim:['Below the Surface','The world does not end at the shoreline.'],
   build:['A Place of Your Own','Leave something behind.'],
   relic:['A Trace of the Unknown','An unusual signal may be closer than you think.'],
   signal:['The Silent Frequency','Listen where no one else is listening.']
 };
 let toastTimer=0;
 function save(){try{localStorage.setItem(storageKey,JSON.stringify({done:[...done],terms:[...terms],moons:[...moons]}))}catch{}}
 function render(){const total=Object.keys(discoveries).length;q('discoveryCount').textContent=done.size+' / '+total+' discovered';q('discoveryMeter').max=total;q('discoveryMeter').value=done.size;q('discoveryBadges').replaceChildren();for(const [key,[name,hint]] of Object.entries(discoveries)){const el=document.createElement('div');el.className='discovery-badge'+(done.has(key)?'':' locked');el.textContent=done.has(key)?'✦ '+name:'◇ '+hint;q('discoveryBadges').append(el)}}
 function unlock(id){if(!discoveries[id]||done.has(id))return;done.add(id);save();render();q('achievementTitle').textContent=discoveries[id][0];const toast=q('achievementToast');const modal=document.querySelector('dialog[open]');if(modal&&modal.id!=='surfaceGate')modal.append(toast);else document.body.append(toast);toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;document.body.append(toast)},3500)}
 document.addEventListener('outerreach:visit',()=>unlock('orbit'));
 document.addEventListener('outerreach:discovery',e=>{
  const {kind,value}=e.detail;if(kind==='term'){terms.add(value);save();if(terms.size>=5)unlock('words')}
  if(kind==='moon'){moons.add(value);save();if(moons.size>=3)unlock('moons')}
  if(kind==='scale'&&Number(value)>=100000)unlock('scales');
 });
 document.addEventListener('outerreach:achievement',e=>unlock(e.detail));
 q('exploreSun').addEventListener('click',()=>unlock('orbit'));render();
})();

// Afterlight: deterministic terrain, cached chunks, one on-demand animation loop.
(()=>{
 const q=id=>document.getElementById(id),world=q('afterlightWorld'),gate=q('surfaceGate'),canvas=q('surfaceCanvas'),g=canvas.getContext('2d');
 const TILE=16,SIZE=96,CHUNK=12,TAU=Math.PI*2, keys=new Set(),cells=new Map(),chunks=new Map(),animals=[];
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 let state,planet='Earth',frame=0,last=0,lastPaint=0,time=0,quality='balanced',msgTime=0,cam={x:0,y:0},audio=null,finishedSignal=false;
 let landing=false,landingTimer=0;
 const rand=(x,y,s=0)=>{let n=Math.imul(x+101,374761393)^Math.imul(y+99,668265263)^Math.imul(s+10,2246822519);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
 function smoothNoise(x,y,s){const X=Math.floor(x/s),Y=Math.floor(y/s),u=x/s-X,v=y/s-Y,a=u*u*(3-2*u),b=v*v*(3-2*v);return (rand(X,Y,87)*(1-a)+rand(X+1,Y,87)*a)*(1-b)+(rand(X,Y+1,87)*(1-a)+rand(X+1,Y+1,87)*a)*b}
 function river(y){return 48+Math.sin(y*.09)*8+Math.sin(y*.025)*5}
 function tile(x,y){const id=x+','+y;if(cells.has(id))return cells.get(id);const r=rand(x,y),rd=Math.abs(x-river(y));let type;
  if(planet==='Mars')type=r<.035?'rock':'mars';
  else if(rd<4.7)type='water';else if(rd<5.8)type='sand';else type=r<.035+smoothNoise(x,y,10)*.115?'tree':r<.15?'rock':'grass';
  const v={x,y,type,variant:r};cells.set(id,v);return v;
 }
 function block(x,y){return tile(Math.floor(x/TILE),Math.floor(y/TILE))}
 function color(t){const n=smoothNoise(t.x,t.y,8),v=t.variant;
  if(t.type==='water'){const depth=clamp((4.7-Math.abs(t.x-river(t.y)))/4.7,0,1);return 'rgb('+Math.round(55-18*depth)+','+Math.round(122-30*depth)+','+Math.round(131-22*depth)+')'}
  if(t.type==='sand')return 'rgb('+Math.round(154+v*12)+','+Math.round(151+v*9)+','+Math.round(110+v*8)+')';
  if(planet==='Mars')return 'rgb('+Math.round(143+n*37+v*4)+','+Math.round(75+n*26)+','+Math.round(52+n*22)+')';
  return 'rgb('+Math.round(75+n*45+v*4)+','+Math.round(108+n*37)+','+Math.round(59+n*23)+')';
 }
 function chunk(cx,cy){const key=cx+','+cy;if(chunks.has(key))return chunks.get(key);const c=document.createElement('canvas');c.width=c.height=CHUNK*TILE;const h=c.getContext('2d');for(let b=0;b<CHUNK;b++)for(let a=0;a<CHUNK;a++){const t=tile(cx*CHUNK+a,cy*CHUNK+b),x=a*TILE,y=b*TILE;h.fillStyle=color(t);h.fillRect(x,y,TILE,TILE);
 if(t.type==='water'){h.fillStyle='#afe0d52b';h.fillRect(x+2,y+3,5,1);h.fillRect(x+9,y+11,4,1);if(Math.abs(t.x-river(t.y))>3.45){h.fillStyle='#c8d9b263';h.fillRect(x+1,y+1,4,1)}}
 else{for(let j=0;j<9;j++){const X=x+Math.floor(rand(t.x,t.y,j+22)*14),Y=y+Math.floor(rand(t.x,t.y,j+31)*14);h.fillStyle=j%2?'#e1dba72b':planet==='Mars'?'#783f3530':'#284d3035';h.fillRect(X,Y,1+(j%2),1)}
 if(planet==='Earth'&&t.type!=='sand'&&rand(t.x,t.y,4)>.70){const X=x+5,Y=y+7;h.fillStyle='#355c3c';h.fillRect(X,Y,1,4);h.fillRect(X-2,Y+1,1,2);h.fillRect(X+2,Y-1,1,4);h.fillStyle='#a4bd6c';h.fillRect(X,Y-1,1,2);if(t.variant>.8){h.fillStyle='#d5cab0';h.fillRect(X-1,Y-2,3,2)}}}
 }chunks.set(key,c);if(chunks.size>30)chunks.delete(chunks.keys().next().value);return c}
 function passable(x,y){if(x<8||y<8||x>SIZE*TILE-8||y>SIZE*TILE-8)return false;const t=block(x,y);return t.type!=='tree'&&t.type!=='rock'}
 const emit=id=>document.dispatchEvent(new CustomEvent('outerreach:achievement',{detail:id}));
 function message(s){q('surfaceMessage').textContent=s;msgTime=time+3.4}
 function newWorld(name){planet=name==='Mars'?'Mars':'Earth';cells.clear();chunks.clear();animals.length=0;state={x:37*TILE,y:47*TILE,dx:1,dy:0,wood:0,stone:0,oxygen:100,dive:false,stroke:0,step:0,relic:false,blocks:0};for(let y=45;y<=49;y++)for(let x=35;x<=39;x++){const t=tile(x,y);if(t.type==='tree'||t.type==='rock')t.type='grass'}if(planet==='Mars')state.stone=2;
  for(let i=0;i<18;i++){const y=(26+rand(i,3)*44)*TILE,x=(planet==='Mars'?25+rand(i,1)*35:i<8?river(y/TILE)+(rand(i,1)-.5)*4:28+rand(i,1)*36)*TILE;const kind=planet==='Mars'?'drone':i<8?'fish':i%3===0?'deer':'rabbit';animals.push({x,y,kind,angle:rand(i,8)*TAU,turn:rand(i,2)*2})}
  cam.x=state.x-canvas.width/2;cam.y=state.y-canvas.height/2;time=0;finishedSignal=false;
  // A distinct world landmark is intentionally not shown on a map.
  const r=tile(62,43);r.type='relic';const s=tile(65,43);s.type='receiver';for(let j=0;j<4;j++)tile(61+j,42).type=planet==='Mars'?'mars':'grass';
  q('surfaceTitle').textContent=planet==='Earth'?'Temperate river basin':'Martian survey basin';q('surfaceLocation').textContent=planet==='Earth'?'Temperate woodland':'Rocky terrain';q('surfaceDive').hidden=planet==='Mars';q('surfaceOxygen').hidden=true;
  inventory();hidePanels();
 }
 function inventory(){q('surfaceItems').textContent='Wood: '+state.wood+'  ·  Stone: '+state.stone+(state.relic?'  ·  Unknown fragment':'')}
 function hidePanels(){for(const id of ['surfaceHelp','surfaceInventory','surfaceSignal'])q(id).hidden=true;keys.clear()}
 function panel(id){const was=q(id).hidden;hidePanels();q(id).hidden=!was;inventory()}
 function actionTarget(){const tx=Math.floor((state.x+state.dx*TILE)/TILE),ty=Math.floor((state.y+state.dy*TILE)/TILE);return tile(tx,ty)}
 function interact(){if(!state||!world.open||landing)return;const near=[];for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){const t=tile(Math.floor(state.x/TILE)+x,Math.floor(state.y/TILE)+y);if(['tree','rock','relic','receiver'].includes(t.type))near.push(t)}
 const t=near.sort((a,b)=>Math.hypot(a.x*TILE+8-state.x,a.y*TILE+8-state.y)-Math.hypot(b.x*TILE+8-state.x,b.y*TILE+8-state.y))[0];
 if(!t){message('Nothing to interact with nearby.');return}
 if(t.type==='tree'){state.wood+=3;t.type='grass';state.stroke=.35;message('+3 wood');inventory()}
 else if(t.type==='rock'){state.stone+=2;t.type=planet==='Mars'?'mars':'grass';state.stroke=.35;message('+2 stone');inventory()}
 else if(t.type==='relic'){state.relic=true;t.type=planet==='Mars'?'mars':'grass';inventory();emit('relic');message('An unfamiliar fragment…')}
 else if(t.type==='receiver'){if(!state.relic){message('A receiver is missing a component.');return}panel('surfaceSignal');strength()}
 }
 function build(){if(!state||!world.open||landing)return;const t=actionTarget(),mat=q('surfaceMaterial').value;if(state[mat]<=0){message('Collect '+mat+' first.');return}if(!['grass','sand','water','mars'].includes(t.type)){message('Choose an empty tile.');return}state[mat]--;state.blocks++;t.base=t.type;t.type=mat==='wood'?'plank':'stoneblock';chunks.delete(Math.floor(t.x/CHUNK)+','+Math.floor(t.y/CHUNK));inventory();emit('build');message('Placed '+mat)}
 function dive(){if(!state||planet!=='Earth'||!world.open||landing)return;if(block(state.x,state.y).type==='water'){state.dive=!state.dive;if(state.dive)emit('swim');message(state.dive?'Diving below the surface.':'Back at the surface.')}else{message('Enter the water first.')}}
 function strength(){const v=Number(q('receiverFrequency').value),s=clamp(1-Math.abs(v-67)/36,0,1);q('receiverNumber').textContent=v;q('receiverStrength').style.width=s*100+'%';q('receiverHint').textContent=s>.9?'The signal is almost clear.':s>.5?'A faint pattern is emerging.':'Mostly static.';return s}
 function decode(){if(strength()<.92){message('Not quite aligned.');return}finishedSignal=true;q('receiverHint').textContent='MESSAGE RECEIVED · The universe rewards curiosity.';emit('signal');message('Signal decoded.')}
 function tree(x,y,t){const v=rand(t.x,t.y,41),height=23+Math.floor(v*10),wide=10+Math.floor(v*5);g.fillStyle='#1b32264f';g.fillRect(x-7,y+1,wide*2+3,7);g.fillRect(x+8,y-1,wide,5);g.fillStyle='#614b35';g.fillRect(x-2,y-height+5,5,height+7);g.fillStyle='#aa8b5c';g.fillRect(x-2,y-6,1,12);
 const blocks=[[-.75,.45,.70],[-.25,.23,.85],[.38,.36,.9],[.72,.52,.72],[-.38,.66,.88],[.22,.7,.84]];
 for(let i=0;i<blocks.length;i++){const [a,b,r]=blocks[i],xx=x+Math.round(a*wide),yy=y-Math.round(height*(1-b*.65)),w=Math.round(wide*r);g.fillStyle=i%2?'#385e3d':'#2d5036';g.fillRect(xx-w,yy-5,w*2,12);g.fillRect(xx-w+2,yy-8,w*2-4,17);g.fillStyle=i%2?'#62834b':'#537748';g.fillRect(xx-w+1,yy-6,w+3,8);g.fillRect(xx-w+3,yy-9,w-1,5);g.fillStyle='#829b56';g.fillRect(xx-w+3,yy-8,w-3,2)}
 } function rock(x,y){g.fillStyle='#232d294d';g.fillRect(x-7,y+3,15,4);g.fillStyle=planet==='Mars'?'#5e4339':'#65736e';g.fillRect(x-6,y-4,12,10);g.fillRect(x-3,y-8,7,4);g.fillStyle=planet==='Mars'?'#be8565':'#a6b1a0';g.fillRect(x-4,y-5,7,4)}
 function sprite(x,y,a){g.fillStyle='#101a1940';g.fillRect(x-5,y+3,11,3);if(a.kind==='fish'){g.fillStyle='#b9e2c8';g.fillRect(x-4,y-2,9,4);g.fillRect(x-6,y-3,3,6);g.fillStyle='#436971';g.fillRect(x+3,y-1,1,1)}else if(a.kind==='deer'){g.fillStyle='#9a7654';g.fillRect(x-7,y-5,13,6);g.fillRect(x+3,y-11,5,9);g.fillRect(x-5,y+1,2,5);g.fillRect(x+3,y+1,2,5);g.fillStyle='#d9bf8e';g.fillRect(x+5,y-13,2,4)}else if(a.kind==='rabbit'){g.fillStyle='#bbb5a1';g.fillRect(x-4,y-4,8,6);g.fillRect(x+2,y-7,4,5);g.fillRect(x+2,y-10,1,4);g.fillRect(x+5,y-10,1,4)}else{g.fillStyle='#97a6a7';g.fillRect(x-5,y-5,10,9);g.fillStyle='#70dbea';g.fillRect(x-3,y-3,6,2)}}
 function player(x,y,wet){const bob=Math.floor(Math.sin(state.step)*2);g.fillStyle='#101b1c69';g.fillRect(x-6,y+5,13,4);g.fillStyle='#59727a';g.fillRect(x-5,y-6,10,12);g.fillStyle='#cbd9d5';g.fillRect(x-5,y-12,10,8);g.fillStyle='#163448';g.fillRect(x-3,y-10,7,5);g.fillStyle='#82d7dd';g.fillRect(x-2,y-10,5,1);g.fillStyle='#284451';if(!wet){g.fillRect(x-4,y+4,3,5+bob);g.fillRect(x+1,y+4,3,5-bob)}else{g.fillStyle='#badddc80';g.fillRect(x-11,y+3,6,1);g.fillRect(x+7,y+5,7,1)}if(state.stroke>0){g.fillStyle='#c8b393';g.fillRect(x+6,y-10+Math.floor(state.stroke*20),3,13)}}
 function paint(){const w=canvas.width,h=canvas.height;g.imageSmoothingEnabled=false;g.fillStyle='#253c35';g.fillRect(0,0,w,h);const cx=Math.floor(cam.x),cy=Math.floor(cam.y),minX=Math.max(0,Math.floor(cx/TILE)-2),minY=Math.max(0,Math.floor(cy/TILE)-2),maxX=Math.min(SIZE-1,Math.ceil((cx+w)/TILE)+2),maxY=Math.min(SIZE-1,Math.ceil((cy+h)/TILE)+2);
  for(let j=Math.floor(minY/CHUNK);j<=Math.floor(maxY/CHUNK);j++)for(let i=Math.floor(minX/CHUNK);i<=Math.floor(maxX/CHUNK);i++)g.drawImage(chunk(i,j),i*CHUNK*TILE-cx,j*CHUNK*TILE-cy);
  const items=[];for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const t=tile(x,y),xx=x*TILE-cx,yy=y*TILE-cy;if(t.type==='water'&&quality==='balanced'&&rand(x,y)>.67){g.fillStyle='#b7dcdd25';g.fillRect(xx+Math.floor((time*8+x*2)%10),yy+5,4,1)}else if(t.type==='plank'||t.type==='stoneblock'){g.fillStyle=t.type==='plank'?'#8a6444':'#788079';g.fillRect(xx,yy,TILE,TILE);g.fillStyle='#26312e44';g.fillRect(xx,yy+7,16,1);g.fillRect(xx,yy+15,16,1)}else if(['tree','rock','relic','receiver'].includes(t.type))items.push({x:xx+8,y:yy+8,t})}
  for(const a of animals)if(a.x>=cx-20&&a.x<=cx+w+20&&a.y>=cy-20&&a.y<=cy+h+20)items.push({x:a.x-cx,y:a.y-cy,a});
  items.push({x:state.x-cx,y:state.y-cy,player:true});items.sort((a,b)=>a.y-b.y);
  for(const e of items){const x=Math.round(e.x),y=Math.round(e.y);if(e.player)player(x,y,block(state.x,state.y).type==='water');else if(e.a)sprite(x,y,e.a);else if(e.t.type==='tree')tree(x,y,e.t);else if(e.t.type==='rock')rock(x,y);else{g.fillStyle='#2b3537';g.fillRect(x-7,y-9,14,15);g.fillStyle=e.t.type==='relic'?'#c9bc92':'#91d7dd';g.fillRect(x-3,y-6,6,4);g.fillStyle='#a6ecda';g.fillRect(x,y-7,2,2)}}
  if(state.dive){g.fillStyle='#134a6888';g.fillRect(0,0,w,h);for(let i=0;i<12;i++){g.fillStyle='#d5eaf155';g.fillRect((i*71+Math.floor(time*9))%w,(i*37-Math.floor(time*11)%h+h)%h,2,2)}}
  else{const shade=g.createRadialGradient(w*.40,h*.34,40,w/2,h/2,w*.7);shade.addColorStop(0,'#ffe7ad0a');shade.addColorStop(1,'#0b17283f');g.fillStyle=shade;g.fillRect(0,0,w,h)}
  if(landing){g.fillStyle='rgba(233,244,244,'+Math.max(0,landingTimer/1.2)*.9+')';g.fillRect(0,0,w,h)}
 }
 function update(dt){if(landing){landingTimer-=dt;if(landingTimer<=0){landing=false;emit('descent');message('Expedition begun.');q('surfaceCanvas').focus()}return}
  if(!q('surfaceHelp').hidden||!q('surfaceInventory').hidden||!q('surfaceSignal').hidden)return;
  let dx=Number(keys.has('d')||keys.has('arrowright')||keys.has('right'))-Number(keys.has('a')||keys.has('arrowleft')||keys.has('left')),dy=Number(keys.has('s')||keys.has('arrowdown')||keys.has('down'))-Number(keys.has('w')||keys.has('arrowup')||keys.has('up'));
  const wet=block(state.x,state.y).type==='water';if(dx||dy){const l=Math.hypot(dx,dy),speed=(wet?(state.dive?58:47):88)*dt;dx/=l;dy/=l;state.dx=dx;state.dy=dy;if(passable(state.x+dx*speed,state.y))state.x+=dx*speed;if(passable(state.x,state.y+dy*speed))state.y+=dy*speed;state.step+=dt*12}
  if(!wet)state.dive=false;if(state.dive){state.oxygen=Math.max(0,state.oxygen-dt*6);if(state.oxygen===0){state.dive=false;message('Automatically surfaced for air.')}}else state.oxygen=Math.min(100,state.oxygen+dt*24);
  q('surfaceOxygen').hidden=!state.dive;q('surfaceOxygen').textContent=state.dive?'Oxygen '+Math.round(state.oxygen)+'%':'';
  state.stroke=Math.max(0,state.stroke-dt);const follow=1-Math.exp(-dt*8);cam.x+=(clamp(state.x-canvas.width/2,0,SIZE*TILE-canvas.width)-cam.x)*follow;cam.y+=(clamp(state.y-canvas.height/2,0,SIZE*TILE-canvas.height)-cam.y)*follow;
  for(const a of animals){a.turn-=dt;if(a.turn<=0){a.angle+=.8+rand(Math.floor(a.x),Math.floor(a.y))*2;a.turn=1.3+rand(Math.floor(a.x),Math.floor(a.y),2)*3}const speed=a.kind==='fish'?26:18,nx=a.x+Math.cos(a.angle)*speed*dt,ny=a.y+Math.sin(a.angle)*speed*dt,allow=a.kind==='fish'?block(nx,ny).type==='water':passable(nx,ny)&&block(nx,ny).type!=='water';if(allow){a.x=nx;a.y=ny}else a.angle+=2.5}
 }
 function tick(t){if(!world.open)return;const dt=last?Math.min(.06,(t-last)/1000):0;last=t;time+=dt;update(dt);if(time>msgTime)q('surfaceMessage').textContent='';if(t-lastPaint>=1000/(quality==='balanced'?30:20)){paint();lastPaint=t}frame=requestAnimationFrame(tick)}
 function open(){const name=q('planetName').textContent.trim();gate.close();newWorld(name);world.showModal();landing=true;landingTimer=1.2;last=lastPaint=0;frame=requestAnimationFrame(tick)}
 function refreshInvite(){const name=q('planetName').textContent,zoom=parseFloat(q('zoomReadout').textContent);q('surfaceInvitation').hidden=!(['Earth','Mars'].includes(name.trim())&&zoom>=1.95)}
 new MutationObserver(refreshInvite).observe(q('zoomReadout'),{childList:true,characterData:true,subtree:true});new MutationObserver(refreshInvite).observe(q('planetName'),{childList:true,characterData:true,subtree:true});
 q('surfaceInvitation').onclick=()=>gate.showModal();q('surfaceAccept').onclick=open;q('surfaceDecline').onclick=()=>gate.close();
 q('surfaceExit').onclick=()=>world.close();world.addEventListener('close',()=>{cancelAnimationFrame(frame);keys.clear();chunks.clear();cells.clear();animals.length=0;landing=false;q('surfaceInvitation').focus({preventScroll:true})});
 q('surfaceHelpBtn').onclick=()=>panel('surfaceHelp');q('surfaceHideHelp').onclick=()=>{hidePanels();canvas.focus()};q('surfaceInventoryBtn').onclick=()=>panel('surfaceInventory');q('surfaceHideInventory').onclick=()=>{hidePanels();canvas.focus()};q('surfaceInteract').onclick=interact;q('surfaceBuild').onclick=build;q('surfaceDive').onclick=dive;q('receiverFrequency').oninput=strength;q('receiverConfirm').onclick=decode;q('receiverClose').onclick=()=>{hidePanels();canvas.focus()};
 q('surfaceSettings').onclick=()=>{quality=quality==='balanced'?'low':'balanced';q('surfaceSettings').textContent='Graphics: '+quality};
 document.addEventListener('keydown',e=>{if(!world.open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;const k=e.key.toLowerCase();if(k!=='i'&&(!q('surfaceHelp').hidden||!q('surfaceInventory').hidden||!q('surfaceSignal').hidden))return;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','e','b','i'].includes(k))e.preventDefault();if(!e.repeat){if(k==='e')interact();if(k==='b')build();if(k===' ')dive();if(k==='i')panel('surfaceInventory')}keys.add(k)});
 document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
 for(const button of world.querySelectorAll('[data-dir]')){button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(button.dataset.dir)};button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>keys.delete(button.dataset.dir)}
 refreshInvite();
})();

 document.getElementById('atlasTarget').addEventListener('change',()=>{const text=document.getElementById('atlasRatio').textContent.replace(/,/g,'');const value=parseFloat(text);document.dispatchEvent(new CustomEvent('outerreach:discovery',{detail:{kind:'scale',value}}));});