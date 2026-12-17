'use strict';
const $=i=>document.getElementById(i),CELL=4,WH=3,BASEI=1.6;
const ld=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

// ---- Levels: # wall, d door, E locked exit, P start, S stalker, k key, n note
const LV=[
{n:'العنبر السفلي',fog:.14,m:['###########','#P..#..n..#','#...d.....#','#.A.#.###.#','###d#.#k#.#','#n..#.#.#.#','#...d...#E#','###########']},
{n:'جناح المرضى',fog:.16,m:['#############','#P....#n....#','#.###.#.###.#','#.#n..d.#k..#','#.#.###.#.###','#.d.A.#.d...#','###.#.#.###.#','#n..#.S.#..E#','#############']},
{n:'غرفة الحارس',fog:.18,m:['###########','#P..#.....#','#.n.d.###.#','#...#.#k#.#','###.###.#.#','#n..d.A.d.#','#.S.#.###E#','###########']}];
const NOTES=[
['١٢ نوفمبر — مصحة الهلال. أُغلقت الأبواب الليلة بأمر الإدارة. قالوا إنها ليلة واحدة فقط. لا أحد يعود من الليلة الأخيرة.',
 'استيقظتُ والسرير فارغ. على الجدار خُطّ بالفحم: «لا تنظر خلفك». هل هذا خطّي؟'],
['سجل المرضى: المريض رقم ٧، عبدالله، يحاول كل ليلة حماية الطفلة رقية من شيء يقف عند باب العنبر.',
 'رقية ماتت في الحريق. يقولون إنها ما زالت تمشي في الممرات تبحث عمّن أغلق الباب. لا تدر ظهرك لها.',
 'الحريق لم يكن حادثًا. أحدهم أغلق باب العنبر من الخارج. المفتاح كان معي.'],
['اسمي د. يوسف. أنا الطبيب الذي أغلق الباب. ظننتُ أن النار ستنتهي سريعًا.',
 'كل ليلة أستيقظ هنا. رقية لا تطاردني... هي تحاول أن تعيدني إلى الباب الذي أغلقتُه.']];
const DIFF=[{sp:1.6,li:15},{sp:2.2,li:13},{sp:2.9,li:10.5}];

let set=Object.assign({music:.6,sfx:.8,sens:1,diff:1,mute:false,q:1},ld('tln_set',{}));
let S=ld('tln_save',null)||null; // {level,notes:[]}
let mode='menu',back='menu',yaw=Math.PI,pitch=0,hasKey=false,target=null,runOn=false,jx=0,jy=0;
let npcs=[],props=[],dust,fill,shake=0,R,scene,cam,light,world,grid,items=[],doors=[],doorMap={},st,L,lvl=0,flickerT=0,ghostT=0,stepT=0,ambT=8,beatT=0,stStep=0,bob=0,stalkT=0,repT=0,nextC=null;
const K={w:0,a:0,s:0,d:0,shift:0};

// ---- Helpers / UI
function show(id){document.querySelectorAll('.scr').forEach(e=>e.classList.remove('on'));if(id)$(id).classList.add('on');$('hud').style.display=id?'none':'block'}
let toastTO;function toast(m){const t=$('toast');t.textContent=m;t.style.opacity=1;clearTimeout(toastTO);toastTO=setTimeout(()=>t.style.opacity=0,2400)}
function saveSet(){sv('tln_set',set);applyVol()}
function card(t,s,ms,cb){show('card');$('cT').textContent=t;$('cS').textContent=s||'';setTimeout(cb,ms)}

// ---- Audio (procedural, original)
let AC,mg,sg,NB,pan;
function applyVol(){if(!AC)return;mg.gain.value=set.mute?0:set.music*.5;sg.gain.value=set.mute?0:set.sfx}
function audioInit(){
  if(AC){AC.resume&&AC.resume();return}
  try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  mg=AC.createGain();sg=AC.createGain();mg.connect(AC.destination);sg.connect(AC.destination);
  NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const a=NB.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=200;const dg=AC.createGain();dg.gain.value=.35;f.connect(dg).connect(mg);
  [55,55.6,82.4,41.2].forEach(fr=>{const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=fr;o.connect(f);o.start()});
  const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.08;lg.gain.value=90;lfo.connect(lg).connect(f.frequency);lfo.start();
  pan=AC.createPanner();pan.panningModel='equalpower';pan.refDistance=2;pan.rolloffFactor=1.2;pan.connect(sg);
  applyVol();
}
function burst(d,fr,v,out,type){if(!AC)return;const s=AC.createBufferSource();s.buffer=NB;const F=AC.createBiquadFilter();F.type=type||'lowpass';F.frequency.value=fr;const g=AC.createGain(),t=AC.currentTime;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(F).connect(g).connect(out||sg);s.start(t,Math.random()*.5,d)}
function tone(f1,f2,d,v,type,out){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.type=type||'sine';o.frequency.setValueAtTime(f1,t);o.frequency.linearRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(out||sg);o.start(t);o.stop(t+d)}
const sfx={step:()=>burst(.09,350,.35),door:()=>{tone(110,70,.9,.12,'sawtooth');burst(.2,200,.5)},lock:()=>{tone(300,300,.08,.1,'square');setTimeout(()=>tone(260,260,.08,.1,'square'),120)},
 hit:()=>{tone(70,35,1.2,.8);burst(.6,2500,.5)},beat:()=>{tone(55,40,.15,.6);setTimeout(()=>tone(50,38,.18,.5),170)},pick:()=>tone(660,880,.2,.1,'triangle'),
 whisper:()=>burst(2.2,1800,.15,null,'bandpass'),knock:()=>[0,220,440].forEach(t=>setTimeout(()=>burst(.07,500,.9),t))};
function stalkerStep(){if(!AC||!st.on)return;const v=cam.worldToLocal(st.g.position.clone());
  if(pan.positionX){pan.positionX.value=v.x;pan.positionY.value=v.y;pan.positionZ.value=v.z}else pan.setPosition(v.x,v.y,v.z);burst(.1,300,.9,pan)}

// ---- 3D setup
function tex(col,rep,lines){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle=col;x.fillRect(0,0,128,128);
  for(let i=0;i<1500;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.28})`;x.fillRect(Math.random()*128,Math.random()*128,2,2)}
  if(lines)for(let i=0;i<7;i++){x.fillStyle='rgba(0,0,0,.25)';x.fillRect(Math.random()*128,0,2,128)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);return t}

const ABD=['عبدالله: لا تخف يا دكتور. أنا عبدالله، المريض رقم ٧. المفتاح في الغرفة الصغيرة جنوب العنبر. ولا تلتفت إذا سمعتَ ضحكة طفلة.','عبدالله: رقية ما زالت تبحث عنك. إذا نظرتَ إليها تباطأت. لا تدر ظهرك لها، والمفتاح في الجهة الشرقية.','عبدالله: حاولتُ في تلك الليلة أن أفتح الباب ولم أستطع. افتحه أنت الآن... وسامحها، فهي لا تريد إيذاءك.'];
function brick(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#2e2c29';x.fillRect(0,0,256,256);
  for(let r=0;r<8;r++)for(let i=-1;i<4;i++){const o=r%2?32:0,v=60+Math.random()*28;x.fillStyle=`rgb(${v+8},${v+4},${v-6})`;x.fillRect(i*64+o+2,r*32+2,60,28)}
  const gr=x.createLinearGradient(0,0,0,256);gr.addColorStop(0,'rgba(0,0,0,.1)');gr.addColorStop(.65,'rgba(10,8,6,.25)');gr.addColorStop(1,'rgba(0,0,0,.7)');x.fillStyle=gr;x.fillRect(0,0,256,256);
  for(let i=0;i<30;i++){x.fillStyle=`rgba(20,12,8,${.1+Math.random()*.25})`;x.fillRect(Math.random()*256,Math.random()*120,2+Math.random()*3,40+Math.random()*130)}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function tile(rx,ry){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){const v=(a+b)%2?46:60+Math.random()*10;x.fillStyle=`rgb(${v},${v+3},${v+2})`;x.fillRect(a*128,b*128,128,128)}
  x.strokeStyle='rgba(0,0,0,.7)';x.lineWidth=4;x.strokeRect(0,0,256,256);x.beginPath();x.moveTo(128,0);x.lineTo(128,256);x.moveTo(0,128);x.lineTo(256,128);x.stroke();
  for(let i=0;i<900;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.3})`;x.fillRect(Math.random()*256,Math.random()*256,3,3)}
  for(let i=0;i<5;i++){x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=1.5;x.beginPath();let px=Math.random()*256,py=Math.random()*256;x.moveTo(px,py);for(let k=0;k<6;k++){px+=Math.random()*30-15;py+=Math.random()*30-15;x.lineTo(px,py)}x.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);return t}
function makeRuq(){const g=new THREE.Group(),M=(c,e)=>new THREE.MeshStandardMaterial({color:c,roughness:1,emissive:e||0});
  const dress=new THREE.Mesh(new THREE.CylinderGeometry(.14,.4,1,10),M(0xcfc9be,0x1a1814));dress.position.y=.75;
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.12,.14,.35,8),M(0xcfc9be,0x1a1814));top.position.y=1.4;
  const head=new THREE.Mesh(new THREE.SphereGeometry(.17,12,10),M(0xb9b2a6,0x111111));head.position.set(.03,1.73,0);head.rotation.z=.25;head.scale.y=1.15;
  const hair=new THREE.Mesh(new THREE.CylinderGeometry(.2,.17,.95,10),M(0x050505));hair.position.set(0,1.4,-.06);hair.scale.z=.8;
  const fr=new THREE.Mesh(new THREE.BoxGeometry(.34,.5,.05),M(0x050505));fr.position.set(0,1.68,.12);
  const em=new THREE.MeshBasicMaterial({color:0xff2020}),e1=new THREE.Mesh(new THREE.SphereGeometry(.02,6,6),em);e1.position.set(-.06,1.7,.17);const e2=e1.clone();e2.position.x=.07;
  const am=new THREE.BoxGeometry(.06,.7,.06),a1=new THREE.Mesh(am,M(0xb9b2a6));a1.position.set(.2,1.15,.08);a1.rotation.x=-.5;const a2=a1.clone();a2.position.x=-.2;
  g.add(dress,top,head,hair,fr,e1,e2,a1,a2);g.scale.setScalar(.8);return g}
function makeAbd(){const g=new THREE.Group(),M=(c,e)=>new THREE.MeshStandardMaterial({color:c,emissive:e,roughness:1,transparent:true,opacity:.92});
  const b=new THREE.Mesh(new THREE.CylinderGeometry(.22,.3,1,10),M(0x8fb3c9,0x2a4a60));b.position.y=1;
  const l=new THREE.Mesh(new THREE.BoxGeometry(.3,.6,.18),M(0x6d8fa3,0x1d3547));l.position.y=.3;
  const h=new THREE.Mesh(new THREE.SphereGeometry(.15,12,10),M(0xc8b9a6,0x3a3328));h.position.y=1.72;
  const hr=new THREE.Mesh(new THREE.SphereGeometry(.16,10,8,0,Math.PI*2,0,Math.PI/2),M(0x1a1410,0x0a0806));hr.position.y=1.74;
  const am=new THREE.BoxGeometry(.08,.75,.08),a1=new THREE.Mesh(am,M(0x8fb3c9,0x2a4a60));a1.position.set(.3,1.15,0);const a2=a1.clone();a2.position.x=-.3;
  g.add(b,l,h,hr,a1,a2);g.scale.setScalar(1.05);return g}
function mkNPC(x,z,n){const g=makeAbd();g.position.set(x,0,z);world.add(g);return{x,z,g,t:ABD[n],done:false,fade:0}}
function decorate(){const rnd=(()=>{let s=lvl*97+13;return()=>(s=(s*16807)%2147483647)/2147483647})();
  const H=grid.length,W=grid[0].length,taken=new Set([...items,...npcs].map(o=>Math.floor(o.x/CELL)+','+Math.floor(o.z/CELL)));
  const wd=new THREE.MeshStandardMaterial({color:0x3a2c20,roughness:1}),mm=new THREE.MeshStandardMaterial({color:0x8a8478,roughness:1}),rm=new THREE.MeshStandardMaterial({color:0x4a0b0b,roughness:.6,transparent:true,opacity:.85});
  const D=[[1,0],[-1,0],[0,1],[0,-1]];
  for(let z=1;z<H-1;z++)for(let x=1;x<W-1;x++){if(grid[z][x]!=='.'||taken.has(x+','+z)||(x===1&&z===1))continue;
    const ws=D.filter(([a,b])=>grid[z+b][x+a]==='#');if(ws.length!==1||D.some(([a,b])=>doorMap[(x+a)+','+(z+b)])||rnd()>.3)continue;
    const[a,b]=ws[0],t=Math.floor(rnd()*3),dim=t===0?[2,.5,1]:t===1?[.8,.9,.8]:[.5,2,.9],w=dim[0],h=dim[1],d=dim[2],sx=a?d:w,sz=a?w:d;
    const px=x*CELL+2+a*(2-d/2-.05),pz=z*CELL+2+b*(2-d/2-.05);
    const m=new THREE.Mesh(new THREE.BoxGeometry(sx,h,sz),t===0?mm:wd);m.position.set(px,h/2,pz);world.add(m);
    if(t===0){const f=new THREE.Mesh(new THREE.BoxGeometry(sx,.25,sz),wd);f.position.set(px,.12,pz);world.add(f)}
    props.push({x0:px-sx/2,x1:px+sx/2,z0:pz-sz/2,z1:pz+sz/2})}
  for(let i=0;i<4;i++){const x=1+Math.floor(rnd()*(W-2)),z=1+Math.floor(rnd()*(H-2));if(grid[z][x]!=='.')continue;
    const m=new THREE.Mesh(new THREE.CircleGeometry(.5+rnd()*.6,12),rm);m.rotation.x=-Math.PI/2;m.position.set(x*CELL+2+rnd()-.5,.02,z*CELL+2+rnd()-.5);world.add(m)}
  world.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)o.castShadow=o.receiveShadow=!!set.q});R.shadowMap.enabled=!!set.q;light.castShadow=!!set.q;shake=0;
  const dp=dust.geometry.attributes.position.array;for(let i=0;i<300;i+=3){dp[i]=cam.position.x+(rnd()-.5)*14;dp[i+1]=rnd()*2.8;dp[i+2]=cam.position.z+(rnd()-.5)*14}}
function initGL(){
  R=new THREE.WebGLRenderer({canvas:$('gl'),antialias:false,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio||1,1.5));scene=new THREE.Scene();
  cam=new THREE.PerspectiveCamera(72,1,.1,40);cam.rotation.order='YXZ';scene.add(cam);
  R.shadowMap.enabled=!!set.q;R.shadowMap.type=THREE.PCFShadowMap;
  light=new THREE.SpotLight(0xffd7a0,BASEI,13,.95,.55,1.4);light.target.position.set(0,0,-6);cam.add(light,light.target);light.castShadow=!!set.q;light.shadow.mapSize.set(512,512);light.shadow.camera.near=.3;light.shadow.camera.far=14;
  fill=new THREE.PointLight(0xffd7a0,.5,6,2);cam.add(fill);scene.add(new THREE.AmbientLight(0x20202c,1.1));
  const dp=new Float32Array(300),dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));
  dust=new THREE.Points(dg,new THREE.PointsMaterial({size:.05,color:0xb5ab98,transparent:true,opacity:.45,depthWrite:false}));dust.frustumCulled=false;scene.add(dust);
  const g=makeRuq();g.visible=false;scene.add(g);
  st={g,on:false,delay:0,has:false};
  const rs=()=>{R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};addEventListener('resize',rs);rs();
}
function build(n){
  lvl=n;L=LV[n];if(world)scene.remove(world);world=new THREE.Group();scene.add(world);items=[];doors=[];doorMap={};npcs=[];props=[];
  grid=L.m.map(r=>[...r]);const H=grid.length,W=grid[0].length;
  scene.fog=new THREE.FogExp2(0x040406,L.fog);scene.background=new THREE.Color(0x040406);
  light.distance=DIFF[set.diff].li;
  const WT=brick(),wm=new THREE.MeshStandardMaterial({map:WT,bumpMap:WT,bumpScale:2,roughness:.9}),dm=new THREE.MeshStandardMaterial({map:tex('#3b2a1c',1,1),roughness:1});
  const FT=tile(W*CELL/2,H*CELL/2),fl=new THREE.Mesh(new THREE.PlaneGeometry(W*CELL,H*CELL),new THREE.MeshStandardMaterial({map:FT,bumpMap:FT,bumpScale:1.2,roughness:.8}));fl.rotation.x=-Math.PI/2;fl.position.set(W*CELL/2,0,H*CELL/2);
  const ce=new THREE.Mesh(new THREE.PlaneGeometry(W*CELL,H*CELL),new THREE.MeshStandardMaterial({color:0x1b1b1d,roughness:1}));ce.rotation.x=Math.PI/2;ce.position.set(W*CELL/2,WH,H*CELL/2);world.add(fl,ce);
  const bg=new THREE.BoxGeometry(CELL,WH,CELL);let ni=0;
  for(let z=0;z<H;z++)for(let x=0;x<W;x++){const c=grid[z][x],cx=x*CELL+CELL/2,cz=z*CELL+CELL/2;
    if(c==='#'){const m=new THREE.Mesh(bg,wm);m.position.set(cx,WH/2,cz);world.add(m)}
    else if(c==='d'||c==='E'){const vert=grid[z][x-1]==='#'&&grid[z][x+1]==='#';
      const m=new THREE.Mesh(new THREE.BoxGeometry(vert?CELL:.3,WH,vert?.3:CELL),c==='E'?new THREE.MeshStandardMaterial({color:0x5a1414,roughness:1}):dm);m.position.set(cx,WH/2,cz);world.add(m);
      const d={x:cx,z:cz,gx:x,gz:z,mesh:m,open:false,locked:c==='E'};doors.push(d);doorMap[x+','+z]=d}
    else if(c==='P'){cam.position.set(cx,1.6,cz);grid[z][x]='.'}
    else if(c==='A'){npcs.push(mkNPC(cx,cz,n));grid[z][x]='.'}else if(c==='S'){st.sx=cx;st.sz=cz;st.has=true;grid[z][x]='.'}
    else if(c==='k'||c==='n'){let id=null,txt=null;
      if(c==='n'){id=n+':'+ni;txt=NOTES[n][ni];ni++;if(S&&S.notes.includes(id)){grid[z][x]='.';continue}}
      const m=new THREE.Mesh(c==='k'?new THREE.BoxGeometry(.12,.12,.5):new THREE.BoxGeometry(.5,.04,.35),new THREE.MeshBasicMaterial({color:c==='k'?0xc9a227:0xe8dcc0}));
      m.position.set(cx,1,cz);world.add(m);items.push({type:c==='k'?'key':'note',x:cx,z:cz,mesh:m,id,txt,got:false});grid[z][x]='.'}
  }
  decorate();yaw=Math.PI;pitch=0;hasKey=false;st.on=false;st.g.visible=false;st.delay=14;ghostT=0;nextC=null;
  $('obj').textContent='ابحث عن المفتاح';
}
const solid=(x,z)=>{const gx=Math.floor(x/CELL),gz=Math.floor(z/CELL),c=grid[gz]&&grid[gz][gx];if(!c||c==='#')return true;const d=doorMap[gx+','+gz];return(d&&!d.open)||props.some(q=>x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1)};
const hit=(x,z,r)=>solid(x+r,z)||solid(x-r,z)||solid(x,z+r)||solid(x,z-r);
function openDoor(d){if(d.open)return;d.open=true;sfx.door()}
function bfs(a,b){const q=[a],pv={},k=(x,z)=>x+','+z;pv[k(a.x,a.z)]=null;
  while(q.length){const c=q.shift();if(c.x===b.x&&c.z===b.z)break;
    for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=c.x+dx,nz=c.z+dz,v=grid[nz]&&grid[nz][nx];if(v&&v!=='#'&&v!=='E'&&!(k(nx,nz)in pv)){pv[k(nx,nz)]={x:c.x,z:c.z};q.push({x:nx,z:nz})}}}
  let c=b;if(!(k(b.x,b.z)in pv))return a;for(;;){const p=pv[k(c.x,c.z)];if(!p||(p.x===a.x&&p.z===a.z))return c;c=p}}
function los(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/.6);for(let i=1;i<n;i++){if(solid(ax+(bx-ax)*i/n,az+(bz-az)*i/n))return false}return true}

// ---- Game flow
function startLevel(n,intro){
  mode='card';build(n);S=S||{level:0,notes:[]};S.level=n;sv('tln_save',S);
  card(intro?'استيقظ…':LV[n].n,intro?'لا أحد هنا. ولا تتذكر كيف وصلت.':'المرحلة '+(n+1)+' من 3',3200,()=>{show(null);mode='play'});
}
function finishLevel(){mode='fade';$('fade').classList.add('on');
  setTimeout(()=>{$('fade').classList.remove('on');if(lvl>=2){localStorage.removeItem('tln_save');S=null;mode='menu';sfx.pick();show('end')}else startLevel(lvl+1)},1300)}
function gameOver(){mode='over';sfx.hit();$('fade').classList.add('on');setTimeout(()=>{$('fade').classList.remove('on');st.g.visible=false;show('over')},900)}
function scare(){sfx.hit();flickerT=1.4;if(!st.on){const bx=cam.position.x+Math.sin(yaw)*3.2,bz=cam.position.z+Math.cos(yaw)*3.2;
  if(!solid(bx,bz)){st.g.position.set(bx,0,bz);st.g.rotation.y=Math.atan2(cam.position.x-bx,cam.position.z-bz);st.g.visible=true;ghostT=.7}}}
function act(){if(mode!=='play'||!target)return;const t=target;
  if(t.t==='door'){const d=t.o;if(d.locked&&!hasKey){toast('الباب مقفل. تحتاج إلى مفتاح.');sfx.lock();return}openDoor(d);if(d.locked)finishLevel()}
  else if(t.t==='key'){t.o.got=true;t.o.mesh.visible=false;hasKey=true;sfx.pick();toast('وجدتَ مفتاحًا');$('obj').textContent='اذهب إلى الباب الأحمر'}
  else if(t.t==='npc'){const n=t.o;n.done=true;n.fade=1;sfx.whisper();mode='read';$('paper').textContent=n.t;show('note')}
  else{t.o.got=true;t.o.mesh.visible=false;sfx.pick();S.notes.push(t.o.id);sv('tln_save',S);mode='read';$('paper').textContent=t.o.txt;show('note');
    if(S.notes.length%2===0)setTimeout(()=>{if(mode==='play')scare()},2500)}}

function update(dt){
  let ix=K.d-K.a+jx,iz=K.s-K.w+jy;const len=Math.hypot(ix,iz);if(len>1){ix/=len;iz/=len}
  const run=runOn||K.shift,sp=(run?4.4:2.6)*Math.min(len,1),c=Math.cos(yaw),s=Math.sin(yaw);
  const dx=(ix*c+iz*s)*sp*dt,dz=(-ix*s+iz*c)*sp*dt,p=cam.position;
  if(!hit(p.x+dx,p.z,.35))p.x+=dx;if(!hit(p.x,p.z+dz,.35))p.z+=dz;
  if(len>.1){bob+=dt*(run?11:7.5);stepT+=dt*(run?2.6:1.8);if(stepT>=1){stepT=0;sfx.step()}}
  p.y=1.6+Math.sin(bob)*.04;cam.rotation.set(pitch,yaw,(Math.random()-.5)*shake);
  // interaction
  target=null;let best=9;const fx=-s,fz=-c;
  for(const it of items){if(it.got)continue;const ax=it.x-p.x,az=it.z-p.z,d=Math.hypot(ax,az);if(d<2.2&&d<best&&(ax*fx+az*fz)/d>.2){best=d;target={t:it.type,o:it}}
    it.mesh.rotation.y+=dt;it.mesh.position.y=1+Math.sin(performance.now()/500)*.05}
  for(const n of npcs){if(!n.g.visible)continue;const ax=n.x-p.x,az=n.z-p.z,d=Math.hypot(ax,az);n.g.rotation.y=Math.atan2(-ax,-az);if(n.fade>0){n.fade-=dt/2.5;if(n.fade<=0)n.g.visible=false}if(d<2.6&&d<best&&!n.done&&(ax*fx+az*fz)/d>.2){best=d;target={t:'npc',o:n}}}
  for(const d of doors){if(d.open){if(d.mesh.visible){d.mesh.position.y-=dt*5;if(d.mesh.position.y<-WH)d.mesh.visible=false}continue}
    const ax=d.x-p.x,az=d.z-p.z,dd=Math.hypot(ax,az);if(dd<2.9&&dd<best&&(ax*fx+az*fz)/dd>.3){best=dd;target={t:'door',o:d}}}
  $('bAct').classList.toggle('on',!!target);const pr=$('prompt');
  pr.style.opacity=target?1:0;if(target)pr.textContent=target.t==='door'?(target.o.locked?'الباب الأخير':'افتح الباب'):target.t==='key'?'التقط المفتاح':target.t==='npc'?'تحدّث مع عبدالله':'اقرأ الملاحظة';
  // light flicker
  if(flickerT>0){flickerT-=dt;light.intensity=Math.random()<.5?0:BASEI}else light.intensity=BASEI*(.94+Math.random()*.06);fill.intensity=light.intensity*.3;
  {const dp=dust.geometry.attributes.position.array;for(let i=0;i<300;i+=3){dp[i+1]+=dt*.04;if(dp[i+1]>2.9)dp[i+1]=.1;if(dp[i]-p.x>7)dp[i]-=14;else if(dp[i]-p.x<-7)dp[i]+=14;if(dp[i+2]-p.z>7)dp[i+2]-=14;else if(dp[i+2]-p.z<-7)dp[i+2]+=14}dust.geometry.attributes.position.needsUpdate=true;dust.visible=!!set.q}
  if(ghostT>0){ghostT-=dt;if(ghostT<=0&&!st.on)st.g.visible=false}
  // ambience
  ambT-=dt;if(ambT<=0){ambT=8+Math.random()*10;[sfx.whisper,sfx.knock,()=>tone(90,60,1.4,.1,'sawtooth')][Math.floor(Math.random()*3)]()}
  // stalker
  if(st.has&&!st.on){st.delay-=dt;if(st.delay<=0){st.on=true;st.g.position.set(st.sx,0,st.sz);st.g.visible=true;toast('رقية تمشي في الممرات…');sfx.whisper()}}
  if(st.on){const g=st.g.position,sd=Math.hypot(p.x-g.x,p.z-g.z);
    const seen=sd<14&&((g.x-p.x)*fx+(g.z-p.z)*fz)/sd>.5&&los(p.x,p.z,g.x,g.z);
    repT-=dt;if(repT<=0||!nextC){repT=.4;nextC=bfs({x:Math.floor(g.x/CELL),z:Math.floor(g.z/CELL)},{x:Math.floor(p.x/CELL),z:Math.floor(p.z/CELL)})}
    let tx=p.x,tz=p.z;const gx=Math.floor(g.x/CELL),gz=Math.floor(g.z/CELL);
    if(nextC&&(nextC.x!==gx||nextC.z!==gz)){tx=nextC.x*CELL+CELL/2;tz=nextC.z*CELL+CELL/2;const d=doorMap[nextC.x+','+nextC.z];if(d)openDoor(d)}
    const vx=tx-g.x,vz=tz-g.z,vl=Math.hypot(vx,vz)||1,spd=DIFF[set.diff].sp*(seen?.2:1);
    g.x+=vx/vl*spd*dt;g.z+=vz/vl*spd*dt;st.g.rotation.y=Math.atan2(p.x-g.x,p.z-g.z);
    stStep-=dt*(seen?.5:1);if(stStep<=0){stStep=.55;stalkerStep()}
    if(sd<11){beatT-=dt;if(beatT<=0){beatT=.4+sd/14;sfx.beat()}}
    shake=Math.max(0,(7-sd)*.012);if(sd<1.1)gameOver()}
}
let last=0;function loop(t){requestAnimationFrame(loop);const dt=Math.min((t-last)/1000||0,.05);last=t;if(!R)return;if(mode==='play')update(dt);if(world)R.render(scene,cam)}

// ---- Input
(function(){
  const zl=$('zl'),zr=$('zr'),jb=$('jb'),jk=$('jk');let jid=null,jo=null,lid=null,lx=0,ly=0;
  zl.onpointerdown=e=>{jid=e.pointerId;zl.setPointerCapture(jid);jo={x:e.clientX,y:e.clientY};jb.style.display='block';jb.style.left=jo.x+'px';jb.style.top=jo.y+'px';jk.style.transform=''};
  zl.onpointermove=e=>{if(e.pointerId!==jid)return;let dx=e.clientX-jo.x,dy=e.clientY-jo.y;const m=Math.hypot(dx,dy),r=55;if(m>r){dx*=r/m;dy*=r/m}jk.style.transform=`translate(${dx}px,${dy}px)`;jx=dx/r;jy=dy/r};
  zl.onpointerup=zl.onpointercancel=e=>{if(e.pointerId===jid){jid=null;jx=jy=0;jb.style.display='none'}};
  zr.onpointerdown=e=>{lid=e.pointerId;zr.setPointerCapture(lid);lx=e.clientX;ly=e.clientY};
  zr.onpointermove=e=>{if(e.pointerId!==lid)return;yaw-=(e.clientX-lx)*.005*set.sens;pitch=Math.max(-1.2,Math.min(1.2,pitch-(e.clientY-ly)*.005*set.sens));lx=e.clientX;ly=e.clientY};
  zr.onpointerup=zr.onpointercancel=e=>{if(e.pointerId===lid)lid=null};
  $('bAct').onpointerdown=e=>{e.preventDefault();act()};
  const br=$('bRun');br.onpointerdown=e=>{e.preventDefault();runOn=true;br.classList.add('on')};br.onpointerup=br.onpointercancel=br.onpointerleave=()=>{runOn=false;br.classList.remove('on')};
  $('bPause').onpointerdown=e=>{e.preventDefault();pause()};
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k in K)K[k]=1;if(e.key==='Shift')K.shift=1;if(k==='e')act();if(e.key==='Escape')mode==='play'?pause():mode==='pause'&&resume()});
  addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k in K)K[k]=0;if(e.key==='Shift')K.shift=0});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
})();
function pause(){if(mode!=='play')return;mode='pause';jx=jy=0;show('pause')}
function resume(){mode='play';show(null)}
function goMenu(){mode='menu';st.g.visible=false;$('bCont').disabled=!S;show('menu')}

// ---- Wiring
function bind(){
  $('bStart').onclick=()=>{audioInit();try{(document.documentElement.requestFullscreen||(()=>{})).call(document.documentElement);screen.orientation.lock('landscape').catch(()=>{})}catch(e){}
    try{initGL()}catch(e){$('errT').textContent='يحتاج المتصفح إلى دعم WebGL. جرّب Chrome على Android.';show('err');return}goMenu();requestAnimationFrame(loop)};
  $('bNew').onclick=()=>{audioInit();S={level:0,notes:[]};startLevel(0,true)};
  $('bCont').onclick=()=>{audioInit();if(S)startLevel(S.level||0,false)};
  const toSet=b=>()=>{back=b;show('settings')};$('bSet').onclick=toSet('menu');$('bPSet').onclick=toSet('pause');$('bSetBack').onclick=()=>show(back);
  $('bResume').onclick=resume;$('bQuit').onclick=goMenu;$('bOQuit').onclick=goMenu;$('bEQuit').onclick=goMenu;
  $('bRetry').onclick=()=>startLevel(lvl,false);
  $('bNote').onclick=()=>{show(null);mode='play'};
  [['sMusic','music'],['sSfx','sfx'],['sSens','sens']].forEach(([i,k])=>{$(i).value=set[k];$(i).oninput=e=>{set[k]=+e.target.value;saveSet()}});
  $('sDiff').value=set.diff;$('sDiff').onchange=e=>{set.diff=+e.target.value;saveSet();if(light)light.distance=DIFF[set.diff].li};
  $('sQ').value=set.q;$('sQ').onchange=e=>{set.q=+e.target.value;saveSet();toast('يُطبَّق في المرحلة التالية')};$('sMute').checked=set.mute;$('sMute').onchange=e=>{set.mute=e.target.checked;saveSet()};
}
bind();
addEventListener('error',()=>{if(mode==='play')toast('حدث خطأ. أعد المحاولة من القائمة.')});
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
