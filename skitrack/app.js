// The app: camera, gestures, ski area list, piste profile, day replay.
{
const C=['#2ec4ff','#21d07a','#ffd21f','#ff8a1f','#ff2e4d'],LIM=[15,30,45,60];        // speed colours, km/h
const SL=[.12,.22,.32,.45],SC=['#2ec4ff','#21d07a','#ffd21f','#ff8a1f','#ff2e4d'];      // steepness colours
const bk=(k,L=LIM)=>{let i=0;while(i<4&&k>=L[i])i++;return i};
// The height everything is laid out in is read from the map itself. An iPhone Home Screen app starts too short and grows a moment later.
let vh=innerHeight;const VH=()=>vh,measure=()=>{vh=$('gl').clientHeight||innerHeight;document.documentElement.classList.toggle('short',innerWidth<innerHeight&&document.documentElement.classList.contains('app')&&screen.height-vh>15)};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,wide=()=>innerWidth>=900||innerWidth>VH()&&VH()<=500;
const hm=t=>{t=Math.floor(t);return String(t/3600|0).padStart(2,'0')+':'+String((t/60|0)%60).padStart(2,'0')},fmt=n=>Math.round(n).toLocaleString('en');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ang=a=>Math.atan2(Math.sin(a),Math.cos(a)),el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e};
const esc=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';');
const ICON={play:'<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'};
let T,S,t=0,play=false,rate=30,mode='free',tab='map',zi=0;                            // replay time, camera mode, tab, current ski area
let sel=null,sp=0,riding=false;                                                        // chosen piste and the distance along it, in metres
let az=0,pol=1.05,dist=1.05,head=null,drag=0,first=true,clk=0;
const F={x:0,z:0,y:1,yaw:0,pol:1,d:9,vx:0,vz:0,g:null};                                // free camera: ground point, direction, tilt, distance
const tgt=new THREE.Vector3(),pos=new THREE.Vector3(),look=new THREE.Vector3(),UPV=new THREE.Vector3(0,1,0);

// ---------- markers ----------
function ball(c){const g=new THREE.Group(),s=(r,k,o,z)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),new THREE.MeshBasicMaterial({color:k,transparent:true,opacity:o,depthTest:false,fog:false}));m.renderOrder=z;g.add(m);return m};g.halo=s(1.9,c,.28,19);s(1.12,'#ffffff',1,20);s(.74,c,1,21);scene.add(g);g.visible=false;return g}
const dot=ball('#1f7dff'),orb=ball('#ff2e4d'),pin2=ball('#ff2e4d');
ticks.push(t=>{for(const o of[orb,pin2,dot])if(o.visible){o.scale.setScalar(.0085*clamp(cam.position.distanceTo(o.position)/1.1,.18,60));o.halo.scale.setScalar(1+.25*Math.sin(t*4))}});

// ---------- live location ----------
// Works in the SkiTrack app (which sends fixes to skiLocation) and on a site of your own over https.
const app=window.webkit?.messageHandlers?.loc,me={on:false,follow:false,p:null,to:null,last:null,id:null,
 unfollow(){if(me.follow){me.follow=false;me.paint()}},
 paint(){$('loc').setAttribute('aria-pressed',me.on?(me.follow?'true':'mixed'):'false')},
 start(){me.on=me.follow=true;me.fresh=true;me.paint();$('you').hidden=false;$('you').textContent='Finding you…';ls.set('live',G.me?.id);pulse();if(app)app.postMessage('start');
  else if(!navigator.geolocation)me.blocked();else me.id=navigator.geolocation.watchPosition(g=>{const c=g.coords;skiLocation(c.latitude,c.longitude,c.altitude,c.speed,c.heading,c.accuracy,g.timestamp)},e=>{if(e.code==1)setTimeout(()=>{if(me.on&&!document.hidden)me.blocked()},500);else if(!me.p)$('you').textContent='No GPS signal yet. Go outside.'},{enableHighAccuracy:true,maximumAge:1000,timeout:20000})},
 stop(){me.on=me.follow=false;me.p=me.to=me.last=null;dot.visible=ring.visible=false;$('you').hidden=true;if(app)app.postMessage('stop');else if(me.id!=null)navigator.geolocation.clearWatch(me.id);me.id=null;me.paint();if(ls.get('live')==G.me?.id)ls.set('live',null);pulse();sync()},
 blocked(){me.stop();if(W.wait){W.nogps=true;return route(true)}if(FD.kind!=null&&W.edit){W.nogps=true;return}if(CAR.gps){CAR.gps=false;hint('Location is off. Pick the parking from the list instead.');return}if(MT.wait){MT.wait=false;MT.err='Location is off. Allow it for this site in your phone settings, then try again.';return routePanel()}if(tab=='rec')setTab('map');$('aw').textContent=top===self?'Allow location for this site in your browser settings, then try again. Or paste your coordinates, for example from Google Maps.':'This preview is not allowed to read your location. It works in the SkiTrack app. Here you can paste your coordinates, for example from Google Maps, to see that spot once.';$('ask').hidden=false;$('co').focus()}};
const ring=new THREE.Mesh(new THREE.RingGeometry(.93,1,72).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#1f7dff',transparent:true,opacity:.55,depthTest:false,fog:false,side:2}));ring.renderOrder=17;ring.visible=false;scene.add(ring);
const nearPiste=(x,z)=>{let b=null;for(const r of RUN){const q=r.box;if(x<q[0]-.04||x>q[2]+.04||z<q[1]-.04||z>q[3]+.04)continue;for(let i=0;i<r.N;i++){const d=Math.hypot(r.x[i]-x,r.z[i]-z)+(r.d==4?.012:0);if(d<.035&&(!b||d<b.d))b={d,r,s:i*r.step}}}return b};
window.skiLocation=(lat,lon,alt,speed,heading,acc,time,once)=>{if(!me.on&&!once)return;const k=M.s*8192,m=v=>Math.asinh(Math.tan(v*Math.PI/180))/Math.PI,x=((lon+180)/360-M.ox/8192)*k,z=((1-m(lat))/2-M.oy/8192)*k;
 if(x<-100||x>108||z<-56||z>56){$('you').hidden=false;$('you').textContent='You are outside this map.';me.follow=false;me.p=null;dot.visible=ring.visible=false;me.paint();return}
 if(!once&&!(Math.abs(time-Date.now())<(window.__old||12e4)))time=Date.now();const n=time||Date.now(),l=me.last;   // some phones send a wrong GPS clock
 if(speed==null||speed<0)speed=l&&n>l.n+400?Math.hypot(x-l.x,z-l.z)*1e6/(n-l.n):0;if(speed>45)speed=0;if(speed*1000<.7*(acc||0)&&speed<.8)speed=0;me.last={x,z,n};me.to={x,z};me.acc=acc||0;if(!me.p){me.p={x,z}}
 if(!once)fix(lat,lon,alt,speed,acc||0,n);dot.visible=true;if(me.fresh){me.fresh=false;let bz=0,bd=1e9;M.zones.forEach((q,i)=>{const d=Math.hypot(q.x-x,q.z-z)-q.r;if(d<bd){bd=d;bz=i}});if(tab!='rec'){if(tab=='rep'||tab=='day')setTab('map');close(true);if(bd<6)setZone(bz);fly({x,z,d:clamp(F.d,.5,1.3),pol:.95,yaw:F.yaw})}}
 const p=nearPiste(x,z),y=$('you');if(p&&me.follow&&!sel&&tab=='map'&&p.r.zone!=zi)setZone(p.r.zone);y.hidden=false;y.textContent='';if(!once)y.append(el('b',Math.round(speed*3.6)+' km/h'),' · ');y.append((alt!=null?fmt(alt):fmt(H(x,z)/UP*1000))+' m');if(p)y.append(el('br'),title(p.r)+' · km '+(p.s/1000).toFixed(1)+' of '+(p.r.len/1000).toFixed(1));if(!once&&G.me)y.append(el('br'),'Shared with '+(G.name||'your group'));if(acc>40)y.append(el('br'),'Weak GPS, within '+Math.round(acc)+' m');onRoute(x,z)};
ticks.push(()=>{if(!me.p||!me.to)return;const k=.09;me.p.x+=(me.to.x-me.p.x)*k;me.p.z+=(me.to.z-me.p.z)*k;const y=H(me.p.x,me.p.z);dot.position.set(me.p.x,y+.004,me.p.z);ring.position.set(me.p.x,y+.006,me.p.z);ring.visible=me.acc>12&&dot.visible;ring.scale.setScalar(Math.max(.001,me.acc/1000))});
$('loc').onclick=()=>{W.nogps=false;if(!me.on)me.start();else if(!me.follow){me.follow=true;me.paint();if(me.p)fly({x:me.p.x,z:me.p.z,d:clamp(F.d,.4,1.6),pol:.95,yaw:F.yaw})}else me.stop()};
$('ano').onclick=()=>$('ask').hidden=true;$('ask').firstElementChild.onsubmit=e=>{e.preventDefault();const v=($('co').value.match(/-?\d+(\.\d+)?/g)||[]).map(Number);if(v.length<2||Math.abs(v[0])>85||Math.abs(v[1])>180){$('aw').textContent='That is not a pair of coordinates. It should look like 47.4969, 12.4330.';return}$('ask').hidden=true;me.fresh=true;me.p=null;skiLocation(v[0],v[1],null,0,null,0,0,true)};

// ---------- replay path ----------
const at=x=>{let a=0,b=T.length-1;if(x<=T[0][0])b=1;else if(x>=T[b][0])a=b-1;else while(b-a>1){const m=a+b>>1;T[m][0]<=x?a=m:b=m}const p=T[a],q=T[b],f=clamp((x-p[0])/(q[0]-p[0]),0,1);return p.map((v,i)=>v+(q[i]-v)*f)};
const segAt=x=>S.find(s=>x>=T[s.a][0]&&x<=T[s.b][0])||S.find(s=>T[s.a][0]>x)||S[S.length-1];
let art=[],artStamp=-1;
function dayLines(){art.forEach(kill);art=[];artStamp=stamp;const sc=C.map(col),wh=col('#ffffff'),runs=[],ups=[];const V=(x,z,h,l)=>({x,y:(HD(x,z)?H(x,z):h/1e3*UP)+l,z});
 S.forEach(s=>{if(s.k!='R'){ups.push(T.slice(s.a,s.b+1).map(p=>Object.assign(V(p[1],p[2],p[3],.014),{t:p[0],c:wh})));return}
  const L=[];for(let i=s.a;i<s.b;i++){const a=T[i],b=T[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[1]-a[1],b[2]-a[2])/.012)),ca=sc[bk(a[4])],cb=sc[bk(b[4])];for(let j=0;j<n;j++){const f=j/n;L.push(Object.assign(V(a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+(b[3]-a[3])*f,.006),{t:a[0]+(b[0]-a[0])*f,c:ca.clone().lerp(cb,f)}))}}if(L.length>1)runs.push(L)});
 if(ups.length)art.push(fat(ups,{w:1.1,op:.7,cut:1,z:5}));if(runs.length)art.push(fat(runs,{w:12,op:.4,soft:1,cut:1,z:6,lift:.005}),fat(runs,{w:4.4,op:1,cut:1,z:7,lift:.006}),fat(runs.map(r=>r.map(p=>({...p,c:wh}))),{w:1.1,op:.75,cut:1,z:8,lift:.007}))}
const clearDay=()=>{art.forEach(kill);art=[]};

// ---------- camera ----------
const clip=d=>{const n=clamp(d*.02,.0015,.6);if(Math.abs(n-cam.near)/n>.15){cam.near=n;cam.updateProjectionMatrix()}const f=Math.min(.03,.3/Math.max(d,4));U.fog.value=scene.fog.density=f};
function camera(dt){
 if(tab=='rep'){const p=at(t),s=segAt(t);orb.visible=true;orb.position.set(p[1],(HD(p[1],p[2])?H(p[1],p[2]):p[3]/1e3*UP)+(s.k=='R'?.006:.014),p[2]);
  if(mode!='free'){const fo=mode=='follow';let a;
   if(fo){const q=at(Math.min(t+22,T[s.b][0])),w=at(Math.max(t-10,T[s.a][0])),dx=q[1]-w[1],dz=q[2]-w[2];if(Math.hypot(dx,dz)>.012){const h=Math.atan2(dx,dz);head=head==null?h:head+ang(h-head)*(1-Math.exp(-dt*1.5))}a=(head||0)+Math.PI*(s.k=='R'?1:.22)+az;tgt.copy(orb.position);tgt.y+=.03}
   else{a=(dayZ?.4:Math.PI*.985)+az;tgt.set(dayV.x,H(dayV.x,dayV.z)+.05,dayV.z)}
   const D0=fo?dist*.8:dist*clamp(dayV.d*1.05,2,16);pos.set(tgt.x+Math.sin(a)*Math.sin(pol)*D0,tgt.y+Math.cos(pol)*D0,tgt.z+Math.cos(a)*Math.sin(pol)*D0);pos.y=Math.max(pos.y,H(pos.x,pos.z)+.07);
   const k=first||drag?1:1-Math.exp(-dt*3.2);cam.position.lerp(pos,k);look.lerp(tgt,first?1:1-Math.exp(-dt*5));cam.lookAt(look);cam.updateMatrixWorld();clip(D0);first=false;return}}
 else orb.visible=false;
 freeCam(dt)}
function freeCam(dt){
 if(me.follow&&me.p&&!drag&&!(F.g&&F.g.fly)){const k=1-Math.exp(-dt*3);F.x+=(me.p.x-F.x)*k;F.z+=(me.p.z-F.z)*k;if(F.g){F.g.x=me.p.x;F.g.z=me.p.z}}
 const g=F.g;if(g){const far=Math.hypot(g.x-F.x,g.z-F.z);
  if(g.fly){g.u=Math.min(1,g.u+dt/g.fly);const e=g.u*g.u*(3-2*g.u),s=g.s;F.x=s.x+(g.x-s.x)*e;F.z=s.z+(g.z-s.z)*e;F.yaw=s.yaw+ang(g.yaw-s.yaw)*e;F.pol=s.pol+(g.pol-s.pol)*e-Math.sin(e*Math.PI)*.35*g.arc;F.d=Math.exp(Math.log(s.d)+(Math.log(g.d)-Math.log(s.d))*e+Math.sin(e*Math.PI)*g.lift);if(g.u>=1)F.g=null}
  else{const k=1-Math.exp(-dt*(g.k||6));F.x+=(g.x-F.x)*k;F.z+=(g.z-F.z)*k;F.d*=Math.pow(g.d/F.d,k);F.pol+=(g.pol-F.pol)*k;F.yaw+=ang(g.yaw-F.yaw)*k;if(Math.abs(g.d/F.d-1)<.004&&far<F.d*.002&&Math.abs(g.pol-F.pol)<.004&&Math.abs(ang(g.yaw-F.yaw))<.004)F.g=null}}
 if(!drag&&(F.vx||F.vz)){F.x+=F.vx*dt;F.z+=F.vz*dt;const k=Math.exp(-dt*4.5);F.vx*=k;F.vz*=k;if(Math.hypot(F.vx,F.vz)<F.d*.004)F.vx=F.vz=0}
 F.x=clamp(F.x,-100,108);F.z=clamp(F.z,-56,56);F.d=clamp(F.d,.07,230);F.pol=clamp(F.pol,.02,1.52);
 F.y+=(H(F.x,F.z)-F.y)*(first?1:1-Math.exp(-dt*7));
 cam.position.set(F.x+Math.sin(F.yaw)*Math.sin(F.pol)*F.d,F.y+Math.cos(F.pol)*F.d,F.z+Math.cos(F.yaw)*Math.sin(F.pol)*F.d);
 cam.position.y=Math.max(cam.position.y,H(cam.position.x,cam.position.z)+.02);look.set(F.x,F.y,F.z);
 cam.up.set(-Math.sin(F.yaw),0,-Math.cos(F.yaw)).lerp(UPV,Math.min(1,F.pol*3)).normalize();cam.lookAt(look);cam.up.set(0,1,0);cam.updateMatrixWorld();clip(F.d);first=false}
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function hit(x,y){ndc.set(x/innerWidth*2-1,1-y/VH()*2);ray.setFromCamera(ndc,cam);const o=ray.ray.origin,d=ray.ray.direction;let k=d.y<-.02?(F.y-o.y)/d.y:1e9;k=Math.min(k,F.d*4);return{x:o.x+d.x*k,z:o.z+d.z*k}}
function toFree(){const dx=cam.position.x-look.x,dy=cam.position.y-look.y,dz=cam.position.z-look.z;F.x=look.x;F.z=look.z;F.y=H(F.x,F.z);F.d=Math.hypot(dx,dy,dz);F.yaw=Math.atan2(dx,dz);F.pol=Math.acos(clamp(dy/F.d,-1,1));F.vx=F.vz=0;F.g=null}
const zoomAt=(f,x,y,ease)=>{const g=F.g&&!F.g.fly?F.g:{x:F.x,z:F.z,d:F.d,pol:F.pol,yaw:F.yaw},nd=clamp(g.d*f,.07,230),r=nd/g.d,h=x==null?{x:g.x,z:g.z}:hit(x,y),n={...g,d:nd,x:g.x+(h.x-g.x)*(1-r),z:g.z+(h.z-g.z)*(1-r)};if(ease)F.g=n;else{F.g=null;F.x=n.x;F.z=n.z;F.d=n.d}};
const goal=o=>F.g={...(F.g&&!F.g.fly?F.g:{x:F.x,z:F.z,d:F.d,pol:F.pol,yaw:F.yaw}),k:0,...o};
function fly(o){const s={x:F.x,z:F.z,d:F.d,pol:F.pol,yaw:F.yaw},far=Math.hypot(o.x-s.x,o.z-s.z),lift=clamp(Math.log(Math.max(1,far*.9/Math.max(s.d,o.d))),0,3);F.vx=F.vz=0;if(calm){Object.assign(F,o);F.g=null;first=true;return}F.g={yaw:s.yaw,pol:1,...o,fly:clamp(1+far*.03+lift*.5,1.1,3.6),u:0,s,lift,arc:Math.min(1,lift)}}

// ---------- ski areas ----------
const gn=['Kitzbühel Alps','Salzburg and Carinthia','Ski amadé','Dachstein and Upper Austria'];
function zones(){const s=$('zone');for(let g=0;g<4;g++){const o=el('optgroup');o.label=gn[g];M.zones.forEach((z,i)=>{if(z.g!=g)return;const e=el('option',z.t);e.value=i;o.append(e)});s.append(o)}s.onchange=()=>{goZone(+s.value)}}
const zoneView=z=>({x:z.x,z:z.z+(z.r>3?0:.1),d:clamp(z.r*(wide()?2.5:3.3)+1.4,3.2,36),pol:.98,yaw:z.k=='st-johann'?Math.PI:.35});
function goZone(i,jump){me.unfollow();if(tab!='map')setTab('map');close(true);setZone(i);const v=zoneView(M.zones[i]);if(jump){Object.assign(F,v);F.g=null;first=true}else fly(v)}
function setOnly(){onlyZone=$('only').checked?zi:null}
$('only').onchange=()=>{setOnly();try{localStorage.setItem('only',$('only').checked?1:0)}catch{}};try{$('only').checked=localStorage.getItem('only')=='1'}catch{}
function setZone(i){zi=i;setOnly();const z=M.zones[i],R1=RUN.filter(r=>r.zone==i);$('zone').value=i;$('zt').textContent=z.t;$('zi').textContent=`up to ${fmt(z.hi)} m`;
 $('zs').innerHTML=[[Math.round(z.km/1000)||'<1','km mapped'],[z.n,'pistes'],[z.l,'lifts'],[fmt(z.hi-z.lo),'m vertical']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('');
 const b=$('zr');b.textContent='';R1.filter(r=>r.d<4&&(r.n||r.r)).sort((a,c)=>c.len-a.len).slice(0,30).forEach(r=>{const e=el('button'),n=el('b'),s=el('span',(r.len/1000).toFixed(1)+' km · '+fmt(r.h[0]-r.h[r.N-1])+' m down');const d=el('i');d.className='dot';d.style.background=DC[r.d];n.append(d,title(r));e.append(n,s);e.onclick=()=>choose(r,0,true);b.append(e)});b.scrollLeft=0}
const num=r=>(r.r||'').split(/[;,]/).map(q=>q.trim()).filter(q=>/^\w{1,4}$/.test(q)).slice(0,2).join('/');
const title=r=>r.n&&r.r&&!r.n.includes(r.r)?r.r+' '+r.n:r.n||(r.r?'Piste '+r.r:DN[r.d]+' piste');

// ---------- one piste ----------
let glow=[],glowStamp=-1;
const ri=(r,s)=>{const a=clamp(s/r.step,0,r.N-1.001),i=a|0,f=a-i,m=(k)=>k[i]+(k[i+1]-k[i])*f;return{x:m(r.x),z:m(r.z),h:m(r.h),i}};
function slope(r,s){const w=Math.min(15,r.len/4),a=ri(r,Math.max(0,s-w)),b=ri(r,Math.min(r.len,s+w)),d=Math.min(r.len,s+w)-Math.max(0,s-w);return(a.h-b.h)/Math.max(1,d)}
function grade(r){if(!r.g){r.g=new Float32Array(r.N);const a=new Float32Array(r.N);for(let i=0;i<r.N;i++)a[i]=slope(r,i*r.step);for(let i=0;i<r.N;i++){let s=0,n=0;for(let j=Math.max(0,i-2);j<=Math.min(r.N-1,i+2);j++){s+=a[j];n++}r.g[i]=s/n}}return r.g}
function shine(){glow.forEach(kill);glow=[];glowStamp=stamp;if(!sel)return;const r=sel,g=grade(r),c=SC.map(col),L=[];for(let i=0;i<r.N;i++){const x=r.x[i],z=r.z[i];L.push({x,z,y:(HD(x,z)?H(x,z):r.h[i]/1e3*UP)+.005,c:c[bk(Math.abs(g[i]),SL)]})}
 const w=col('#ffffff'),o=col(DC[r.d]);glow=[fat([L.map(p=>({...p,c:w}))],{w:15,op:.95,z:8,lift:.005,mx:1.25}),fat([L.map(p=>({...p,c:o}))],{w:12,op:1,z:9,lift:.006,mx:1.25}),fat([L],{w:5,op:1,z:10,lift:.007,mx:1.25})];if(falls(r))glow.push(arrows([L.map(p=>({...p,c:o}))],{sz:8.5,gap:64,z:11,lift:.008,mx:1.3}))}
function choose(r,s,go){$('hint').style.opacity=0;me.unfollow();if(tab!='map'&&tab!='rep'&&tab!='grp'&&tab!='rte')setTab('map');if(tab=='rep'){toMode('free');play=false;ui()}sel=r;if(min){back=true;fold(false)}riding=false;if(r.zone!=zi)setZone(r.zone);
 for(const k of['map','rte','grp','rep','day'])$(k).hidden=true;$('run').hidden=false;$('tabs').hidden=true;$('note').textContent=r.d==4?'Not a groomed piste. Check conditions before you go.':'Heights from laser scan. Colour shows how steep it is.';
 $('ref').textContent=num(r);$('ref').style.background=DC[r.d];$('tag').style.setProperty('--c',DC[r.d]);$('tag').firstElementChild.textContent=num(r);$('tag').lastElementChild.textContent=r.n||(num(r)?'':DN[r.d]+' piste');$('rn').textContent=r.n||(r.r?'Piste '+r.r:DN[r.d]+' piste');$('rz').textContent=DN[r.d]+' · '+M.zones[r.zone].t;
 const g=grade(r),dn=r.h[0]-r.h[r.N-1];let mx=0;for(let i=1;i<r.N-1;i++)mx=Math.max(mx,(g[i-1]+g[i]+g[i+1])/3);
 $('rs').innerHTML=[[(r.len/1000).toFixed(2),'km long'],[fmt(dn),'m down'],[Math.round(dn/r.len*100)+'%','average'],[Math.round(mx*100)+'%','steepest']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('');
 shine();size();scrub(s);$('ride').innerHTML=ICON.play;
 if(go){const m=ri(r,r.len/2),a=ri(r,0),b=ri(r,r.len),dx=b.x-a.x,dz=b.z-a.z;fly({x:m.x,z:m.z,d:clamp(Math.hypot(dx,dz)*(wide()?1.5:2.3)+.35,.6,14),pol:.95,yaw:Math.atan2(dx,dz)})}}
function close(q){if(!sel)return;sel=null;if(back){back=false;fold(true)}riding=false;pin2.visible=false;shine();$('run').hidden=true;$('tabs').hidden=false;if(!q)show();else show()}
function scrub(s){const r=sel;sp=clamp(s,0,r.len);const p=ri(r,sp),g=slope(r,sp),a=Math.atan(g);pin2.visible=true;pin2.position.set(p.x,(HD(p.x,p.z)?H(p.x,p.z):p.h/1e3*UP)+.006,p.z);
 $('hs').textContent=Math.round(Math.abs(g)*100)+'%';$('hd').textContent=Math.abs(g)<.005?'flat':Math.round(Math.abs(a)*180/Math.PI)+'° '+(g<0?'uphill':'steep');$('hk').textContent=(sp/1000).toFixed(2);$('ho').textContent='of '+(r.len/1000).toFixed(2)+' km';$('ha').textContent=fmt(p.h);
 // the wedge is drawn at the true angle
 const L=62,cx=37,cy=33,x=Math.cos(a)*L/2,y=Math.sin(a)*L/2,k=SC[bk(Math.abs(g),SL)];$('wedge').innerHTML=`<path d="M${cx-x} ${cy-y}L${cx+x} ${cy+y}V56H${cx-x}Z" fill="${k}" opacity=".28"/><path d="M${cx-x} ${cy-y}L${cx+x} ${cy+y}" stroke="${k}" stroke-width="5" stroke-linecap="round"/><g transform="translate(${cx} ${cy}) rotate(${a*180/Math.PI})"><path d="M-9 -3.5H10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M-3 -4L2 -10L-2 -16L5 -14" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="1" cy="-21.5" r="3.6" fill="currentColor"/></g>`;
 const c=$('rp');c.setAttribute('aria-valuenow',Math.round(sp/r.len*100));c.setAttribute('aria-valuetext',`${(sp/1000).toFixed(2)} km, ${Math.round(g*100)}% steep`);profile()}
function profile(){const c=$('rp'),w=c.clientWidth,h=c.clientHeight,q=Math.min(devicePixelRatio||1,3);if(!w||!sel)return;c.width=w*q;c.height=h*q;const x=c.getContext('2d');x.scale(q,q);const r=sel,g=grade(r);let lo=1e9,hi=-1e9;for(const v of r.h){lo=Math.min(lo,v);hi=Math.max(hi,v)}
 const pad=Math.max(12,(hi-lo)*.06),L=38,X=s=>L+s/r.len*(w-L-4),b=h-18,Y=v=>8+(hi+pad*.3-v)/(hi-lo+pad*1.3)*(b-8),soft=getComputedStyle($('ho')).color,line=getComputedStyle($('tabs')).borderTopColor;
 x.font='500 12px Barlow,sans-serif';x.textBaseline='middle';const st=[10,20,50,100,200,500].find(v=>(hi-lo)/v<=4)||500;for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st){x.fillStyle=line;x.fillRect(L,Y(v),w-L,1);x.fillStyle=soft;x.textAlign='right';x.fillText(v,L-5,Y(v))}
 const n=Math.min(w-L,r.N*3),P=[];for(let i=0;i<=n;i++){const s=i/n*r.len,a=clamp(s/r.step,0,r.N-1.001),j=a|0,f=a-j;P.push([X(s),Y(r.h[j]+(r.h[j+1]-r.h[j])*f),SC[bk(Math.abs(g[j]+(g[j+1]-g[j])*f),SL)]])}
 for(let i=0;i<n;i++){x.beginPath();x.moveTo(P[i][0],P[i][1]);x.lineTo(P[i+1][0]+.6,P[i+1][1]);x.lineTo(P[i+1][0]+.6,b);x.lineTo(P[i][0],b);x.fillStyle=P[i][2];x.globalAlpha=.42;x.fill();x.globalAlpha=1;x.beginPath();x.moveTo(P[i][0],P[i][1]);x.lineTo(P[i+1][0],P[i+1][1]);x.strokeStyle=P[i][2];x.lineWidth=3;x.lineCap='round';x.stroke()}
 const ks=[100,200,250,500,1000,2000].find(v=>r.len/v<=6)||2000;x.fillStyle=soft;x.textAlign='center';for(let s=0;s<=r.len;s+=ks)if(X(s)<w-12)x.fillText(ks<1000?(s/1000).toFixed(ks==250?2:1):s/1000+'',X(s)+(s?0:3),h-7);x.textAlign='right';
 const p=ri(r,sp),mx=X(sp),my=Y(p.h);x.fillStyle=getComputedStyle(document.body).color;x.fillRect(mx-1,2,2,b-2);x.beginPath();x.arc(mx,my,7,0,7);x.fillStyle='#ff2e4d';x.fill();x.lineWidth=2.5;x.strokeStyle='#fff';x.stroke()}
// keep the marker in the open part of the screen while you drag along the profile
const v3=new THREE.Vector3(),scr=(x,y,z)=>{v3.set(x,y,z).project(cam);return[(v3.x+1)/2*innerWidth,(1-v3.y)/2*VH(),v3.z]};
function keep(){if(!sel||F.g&&F.g.fly)return;const p=pin2.position,[x,y,z]=scr(p.x,p.y,p.z),b=wide()?VH()-60:$('sheet').getBoundingClientRect().top-30,l=wide()?470:40;if(z>1||x<l||x>innerWidth-70||y<150||y>b)goal({x:p.x,z:p.z,k:3.5})}
function rideStep(dt){const r=sel,v=clamp(9+Math.max(0,slope(r,sp))*32,7,24)*1.6;scrub(sp+v*dt);const a=ri(r,Math.min(r.len,sp+60)),b=ri(r,Math.max(0,sp-25)),p=pin2.position;F.g={x:p.x,z:p.z,d:.34,pol:1.12,yaw:Math.atan2(b.x-a.x,b.z-a.z),k:1.9};if(sp>=r.len){riding=false;$('ride').innerHTML=ICON.play;goal({d:.9})}}
$('ride').onclick=()=>{riding=!riding;if(riding&&sp>=sel.len-2)scrub(0);if(!riding)F.g=null;$('ride').innerHTML=riding?ICON.pause:ICON.play};
$('shut').onclick=()=>close();
const rp=$('rp'),rseek=e=>{const b=rp.getBoundingClientRect();riding=false;$('ride').innerHTML=ICON.play;scrub(clamp((e.clientX-b.left-38)/(b.width-42),0,1)*sel.len);keep()};
rp.onpointerdown=e=>{rp.setPointerCapture(e.pointerId);if(F.g&&!F.g.fly)F.g=null;rseek(e)};rp.onpointermove=e=>{if(rp.hasPointerCapture(e.pointerId))rseek(e)};
rp.onkeydown=e=>{const d={ArrowLeft:-20,ArrowRight:20}[e.key];if(d){scrub(sp+d);keep();e.preventDefault();e.stopPropagation()}};

// find the piste under a finger. Returns the nearest visible one within reach
function pick(x,y,reach){const p=cam.position,m=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements,w=innerWidth/2,h=VH()/2,lim=Math.min(40,F.d*3+4),out=[];
 for(const r of RUN){if(onlyZone!=null&&r.zone!=onlyZone)continue;const b=r.box,dx=Math.max(b[0]-p.x,0,p.x-b[2]),dz=Math.max(b[1]-p.z,0,p.z-b[3]);if(Math.hypot(dx,dz)>lim)continue;let bx=null,ax,ay,ok=false,st=F.d>3?2:1;
  for(let i=0;i<r.N;i+=st){const X=r.x[i],Y=r.h[i]/1e3*UP,Z=r.z[i],W=m[3]*X+m[7]*Y+m[11]*Z+m[15];if(W<=0){ok=false;continue}const sx=w+(m[0]*X+m[4]*Y+m[8]*Z+m[12])/W*w,sy=h-(m[1]*X+m[5]*Y+m[9]*Z+m[13])/W*h;
   if(ok){const ux=sx-ax,uy=sy-ay,f=clamp(((x-ax)*ux+(y-ay)*uy)/(ux*ux+uy*uy||1),0,1),q=Math.hypot(ax+ux*f-x,ay+uy*f-y);if(q<reach&&(!bx||q<bx.q))bx={q,s:(i-st+f*st)*r.step,W}}ax=sx;ay=sy;ok=true}
  if(bx)out.push({r,...bx,k:bx.q+(r.d==4?7:0)+bx.W*.4})}
 out.sort((a,b)=>a.k-b.k);return out.slice(0,6).find(o=>{const q=ri(o.r,o.s);return clear(q.x,q.h/1e3*UP+.012,q.z)})}
function clear(x,y,z){const p=cam.position;for(let i=1;i<24;i++){const f=i/25,X=p.x+(x-p.x)*f,Z=p.z+(z-p.z)*f;if(H(X,Z)>p.y+(y-p.y)*f+.006)return false}return true}
function along(x,y){const r=sel;let b=null,ax,ay,ok=false;for(let i=0;i<r.N;i++){const s=scr(r.x[i],r.h[i]/1e3*UP,r.z[i]);if(s[2]>1){ok=false;continue}if(ok){const ux=s[0]-ax,uy=s[1]-ay,f=clamp(((x-ax)*ux+(y-ay)*uy)/(ux*ux+uy*uy||1),0,1),q=Math.hypot(ax+ux*f-x,ay+uy*f-y),d=Math.abs((i-1+f)*r.step-sp);const k=q+Math.min(60,d*.02);if(!b||k<b.k)b={k,q,s:(i-1+f)*r.step}}ax=s[0];ay=s[1];ok=true}return b}

// ---------- labels ----------
let labs=[];
function labels0(){M.zones.forEach((z,i)=>{const e=el('div');e.className='lab z';e.textContent=z.t.split(' – ')[0].replace(/ (Kitzbühel|Wilder Kaiser|Saalbach|Zell am See|Kitzsteinhorn|Alpbachtal|Flachau|4-Berge)$/,'');$('labs').append(e);e.onclick=()=>goZone(i);labs.push({e,x:z.x,z:z.z,y:z.h*UP+.4,zone:i,p:-z.km/1000})});
 M.peaks.forEach(p=>{const e=el('div',p[0]);e.className='lab';e.append(el('small',fmt(p[1])+' m'),el('i'));labs.push({e,x:p[2],z:p[3],y:p[4]*UP+.015,p:0})})}
// The numbers that stand on the lifts (H1, E3...). They become part of the name, so search, routes and meetings show them too.
const LREF=fetch('lifts.json?v=1').then(r=>r.ok?r.json():[]).catch(()=>[]),liftNo=new Map();
function liftNames(R){M.lifts.forEach((l,i)=>{l.n=l[1];l.r=R[i]||'';if(l.r&&l[1]){liftNo.set(l[0]+'|'+l[1],l.r);l[1]=l.r+' '+l[1]}})}
const liftBy=(zone,n)=>{const r=liftNo.get(zone+'|'+n);return r?r+' '+n:n};
// Piste numbers: signs in the piste's own colour, placed on the piste. Lifts get yellow ones.
const signs=[],shown=new Map(),pool=[];
function signs0(){for(const r of RUN){const n=num(r),t=n||(r.n.length<26?r.n:'');if(!t||r.len<120)continue;for(const[k,f]of r.len>1400?[[0,.5],[1,.2],[1,.8]]:[[0,.5]]){const p=ri(r,r.len*f);signs.push({r,n,t,k,x:p.x,z:p.z,y:p.h/1e3*UP+.008})}}
 for(const l of M.lifts){if(l[2]>4||!l.n)continue;const P=l[3],ac=[0];for(let i=1;i<P.length;i++)ac.push(ac[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const L=ac[ac.length-1];for(const[kk,w]of L>.5?[[.6,.4],[1.1,.14],[1.2,.76]]:[[.6,.45]]){const s=L*w;let k=1;while(k<P.length-1&&ac[k]<s)k++;const a=P[k-1],b=P[k],f=(s-ac[k-1])/(ac[k]-ac[k-1]||1),m=j=>a[j]+(b[j]-a[j])*f;signs.push({r:{zone:l[0],len:L*1e3,n:l.n,d:0},l,n:l.r,t:l.r?'L'+l.r:l.n,k:kk,x:m(0),z:m(1),y:m(2)*UP+.014})}}}
function sign(c,near){const e=c.e;if(c.near===near)return;c.near=near;e.textContent='';if(c.n)e.append(el('b',c.n));if(!c.n||near&&c.r.n)e.append(el('span',c.r.n));c.w=0}
function signing(w,b,p){const near=F.d<1.5;if(lt%10==0){const far=F.d>38||tab=='rep'&&mode!='free',L=[],lim=F.d*2.1+1;if(!far)for(const c of signs){if(onlyZone!=null&&c.r.zone!=onlyZone||c.r==sel||(c.l?!c.n&&F.d>1.5||c.k>1&&F.d>6:c.k&&F.d>3)||!c.n&&F.d>2.6||F.d>6&&c.r.len<700||F.d>11&&c.r.len<1500||Math.abs(c.x-F.x)>lim||Math.abs(c.z-F.z)>lim)continue;const[x,y,q]=scr(c.x,c.y,c.z);if(q<1&&x>14&&x<w-(wide()?16:74)&&y>120&&y<b-14){c.s=[x,y];L.push(c)}}
  L.sort((a,d)=>(shown.has(d)?900:0)+d.r.len-d.k*500-(shown.has(a)?900:0)-a.r.len+a.k*500);const keep=new Set(),bx=boxes.slice(),max=wide()?48:26;let tries=0;
  for(const c of L){if(keep.size>=max||tries>90)break;const[x,y]=c.s,W=(c.n?26+c.n.length*5:c.t.length*7+14)+(near&&c.n&&c.r.n?c.r.n.length*7:0);if(near&&(x<W/2+4||x>w-W/2-(wide()?4:62))||bx.some(k=>Math.abs(k[0]-x)<(k[2]+W)/2+3&&Math.abs(k[1]-y)<(k[3]+26)/2+3||k[4]==c.t&&Math.hypot(k[0]-x,k[1]-y)<150))continue;tries++;if(!clear(c.x,c.y+.012,c.z))continue;bx.push([x,y,W,26,c.t]);keep.add(c)}
  for(const c of[...shown.keys()])if(!keep.has(c)){c.e.style.opacity=0;pool.push(c.e);c.e=null;c.near=undefined;shown.delete(c)}
  for(const c of keep)if(!shown.has(c)){const e=pool.pop()||$('labs').appendChild(el('div'));e.className=c.l?'sign lf':'sign';e.style.setProperty('--c',c.l?'#ffc400':DC[c.r.d]);c.e=e;shown.set(c,1);sign(c,near)}}
 for(const c of shown.keys()){sign(c,near);const[x,y,q]=scr(c.x,c.y,c.z);c.s=[x,y];c.e.style.opacity=q<1&&y<b-12?1:0;c.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`}
 const g=$('tag');if(sel){const o=pin2.position,[x,y,q]=scr(o.x,o.y,o.z);g.hidden=q>1;g.style.transform=`translate(${clamp(x,96,w-(wide()?96:160)).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,calc(-100% - 20px))`}else g.hidden=true;
 const op=sel?.4:W.art.length?.5:.85;for(const o of zoneArt.values()){if(o.m[0])o.m[0].material.uniforms.op.value=op;if(o.ar)o.ar.material.uniforms.op.value=sel?.45:W.art.length?.55:.95}}
const signAt=(x,y)=>{for(const c of shown.keys()){const q=c.e.getBoundingClientRect();if(x>q.left-7&&x<q.right+7&&y>q.top-7&&y<q.bottom+7)return c}};
let lt=0;const boxes=[];
function labels(){const w=innerWidth,b=wide()?VH():$('sheet').getBoundingClientRect().top,p=cam.position,far=F.d>13&&(tab=='map'||mode=='free'),busyT=++lt%12==0;boxes.length=0;
 if(busyT){for(const l of labs){const d=Math.hypot(l.x-p.x,l.z-p.z);l.dd=d}labs.sort((a,b)=>(a.zone!=null?-1e4+a.p:a.dd)-(b.zone!=null?-1e4+b.p:b.dd))}
 let n=0;for(const l of labs){const z=l.zone!=null;let on=z?far&&(l.zone!=zi||F.d>45):!far&&l.dd<11&&n<9;if(on||l.on){const[x,y,q]=scr(l.x,l.y,l.z);on=on&&q<1&&x>50&&x<w-(z?78:50)&&y>(z?130:165)&&y<b-8;
   if(on){const W=z?l.w||(l.w=l.e.offsetWidth||90):104,hh=z?42:62;if(boxes.some(k=>Math.abs(k[0]-x)<(k[2]+W)/2&&Math.abs(k[1]-y)<(k[3]+hh)/2))on=false;else{if(!z&&busyT)l.vis=clear(l.x,l.y+.02,l.z);if(!z&&!l.vis)on=false;else{boxes.push([x,y,W,hh]);n++}}}
   if(on&&!l.e.parentNode)$('labs').append(l.e);l.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,${z?'-50%':'-100%'})`}
  if(on!=l.on){l.on=on;l.e.style.opacity=on?1:0;l.e.classList.toggle('on',on)}}
 signing(w,b,p);people(w,b);pinsAt(w,b);foodPins(w,b);carPin(w,b)}

// ---------- panels ----------
// The bottom panel folds down to a small button, so the whole map is free. Tapping a piste opens it again until that piste is closed.
let min=false,back=false;
function fold(v){min=v;document.documentElement.toggleAttribute('data-min',v);const g=$('grip');g.setAttribute('aria-expanded',!v);g.setAttribute('aria-label',v?'Show the panel':'Hide the panel');size()}
{const g=$('grip');let y=null,done=false;g.onpointerdown=e=>{y=e.clientY;done=false;try{g.setPointerCapture(e.pointerId)}catch{}};g.onpointermove=e=>{if(y==null||done)return;const d=e.clientY-y;if(!min&&d>22||min&&d<-14){done=true;back=false;fold(!min)}};g.onpointerup=g.onpointercancel=()=>y=null;g.onclick=()=>{if(done){done=false;return}back=false;fold(!min)}}
function size(){measure();const w=innerWidth,h=VH(),r=Math.min(devicePixelRatio||1,[2,1.5,1.1][Q]);R.setPixelRatio(r);R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?50:42;const s=$('sheet').offsetHeight;document.body.style.setProperty('--sh',s+'px');
 if(wide())cam.setViewOffset(w,h,min?0:-215,0,w,h);else cam.setViewOffset(w,h,0,.45*s-30,w,h);cam.updateProjectionMatrix();U.res.value.set(w,h);prof();profile()}
const press=(id,k,v)=>{for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset[k]==v)};
function ui(){$('play').innerHTML=play?ICON.pause:ICON.play;press('rate','r',rate);press('cam','c',mode)}
const NOTE='Aerial photos turned to winter: basemap.at. Heights: BEV, Mapzen. Pistes and lifts: © OpenStreetMap, OpenSkiMap. Houses, food and bars: Overture Maps, Foursquare. Not for navigation.';
function show(){for(const k of['map','rte','grp','rep','day'])$(k).hidden=k!=tab;$('run').hidden=true;$('tabs').hidden=false;$('rec').hidden=tab!='rec';$('cam').hidden=tab!='rep';$('speed').hidden=tab!='rep';$('note').textContent=tab=='map'?NOTE:tab=='rte'?'Estimated times. Check that lifts are open.':'';$('pad').style.display=tab=='rec'||tab=='rep'&&mode!='free'?'none':'flex';document.body.className=tab;for(const b of $('tabs').children)b.setAttribute('aria-selected',b.dataset.t==(tab=='rep'||tab=='day'?(who==G.me?.id?'day':'grp'):tab));ui();size()}
let ht=0;const hint=x=>{$('hint').textContent=x;$('hint').style.opacity=1;clearTimeout(ht);ht=setTimeout(()=>$('hint').style.opacity=0,4000)};
const coarse=matchMedia('(pointer:coarse)').matches,HOW=coarse?'Tap a piste for its profile. Two fingers zoom, turn and tilt.':'Click a piste for its profile. Scroll to zoom, right-drag to turn.';
function toMode(m){if(m=='free'){if(mode!='free')toFree()}else{az=0;pol=m=='follow'?1.05:1.2;dist=m=='follow'?1.05:(wide()?1:1.4);head=null;close(true)}mode=m;show()}
function setTab(x){const was=tab;if(sel)close(true);if((x=='rep'||x=='rec'||x=='day'||x=='grp')&&!G.me)x='map';if(x=='rep'&&!T)x='day';tab=x;if(was=='rec'&&x!='rec')asleep();if(was=='rep'&&x!='rep'&&mode!='free')toFree();
 if(x=='rep'||x=='day'&&T){if(zi!=dayZ)setZone(dayZ);dayLines();if(x=='rep'){const p=at(t);if(Math.hypot(cam.position.x-p[1],cam.position.z-p[2])>25)first=true;if(was!='rep'){mode='follow';az=0;pol=1.05;dist=1.05;head=null}play=!calm}else{mode='free';play=false;fly({...dayV,yaw:F.yaw})}}
 else{clearDay();mode='free';play=false}
 if(x=='rec'){me.unfollow();awake();if(!me.on){me.start();me.follow=false;me.paint()}}if(x=='grp')groupPanel();if(x!='rte'){$('rse').hidden=true;$('rma').hidden=false}show();if(x=='rte')routePanel()}
$('tabs').onclick=e=>{const x=e.target.dataset.t;if(!x)return;if(x=='day'){if(who!=G.me?.id||tab!='day')G.me&&(mine()?person(G.me.id):hint('Connecting to your group…'));return}if(x!=tab)setTab(x)};
$('cam').onclick=e=>{const c=e.target.dataset.c;if(!c)return;toMode(c);if(c=='free')hint(HOW)};
$('zin').onclick=()=>zoomAt(.55,null,0,1);$('zout').onclick=()=>zoomAt(1.8,null,0,1);$('north').onclick=()=>goal({yaw:0});$('tilt').onclick=()=>goal({pol:(F.g||F).pol<.3?1.05:.03});
$('all').onclick=()=>{me.unfollow();if(tab!='map')setTab('map');close(true);fly(wide()?{x:3,z:-2,d:150,pol:.5,yaw:0}:{x:-22,z:-2,d:215,pol:.35,yaw:0})};
$('play').onclick=()=>{if(t>=T[T.length-1][0]-1)t=T[0][0];play=!play;ui()};$('rate').onclick=e=>{const r=e.target.dataset.r;if(r){rate=+r;ui()}};
let day,t0,t1;const pc=$('prof');
function dayPanels(){t0=T[0][0];t1=T[T.length-1][0];const Rr=S.filter(s=>s.k=='R');Rr.forEach((s,i)=>s.i=i+1);day={v:Rr.reduce((a,s)=>a+s.v,0),d:Rr.reduce((a,s)=>a+s.d,0),m:Math.max(1,...Rr.map(s=>s.m)),n:Rr.length};
 $('runs').innerHTML=S.map((s,i)=>s.k=='R'?`<button data-i="${i}"><b>${esc(s.n)}</b><span>${s.m} km/h · ${fmt(s.v)} m down</span></button>`:'').join('');
 $('tot').innerHTML=[[Rr.filter(s=>!s.flat).length,'runs'],[day.m,'top km/h'],[fmt(day.v),'m down'],[(day.d/1000).toFixed(1),'km skied']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('');
 $('list').innerHTML=S.map((s,i)=>`<button data-i="${i}"><time>${hm(T[s.a][0])}</time><span class="${s.k=='R'?'':'lift'}"><b>${esc(s.k=='R'?s.n:s.n=='Lift'?s.n:'Lift: '+s.n)}</b>${s.k=='R'?`<div class="bar" style="width:${s.m/day.m*100}%;background:${C[bk(s.m)]}"></div>`:''}</span><span class="r">${s.k=='R'?`<b>${s.m} km/h</b><br>`:''}${s.k=='R'?'↓':'↑'} ${fmt(s.v)} m</span></button>`).join('');
 const go=i=>{if(tab!='rep')setTab('rep');t=T[S[i].a][0]+(S[i].k=='R'?4:0);toMode('follow');play=!calm;ui()};for(const x of['runs','list'])$(x).onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.i)}}
function prof(){const w=pc.clientWidth,h=pc.clientHeight,r=Math.min(devicePixelRatio||1,3);if(!w||!T)return;pc.width=w*r;pc.height=h*r;const x=pc.getContext('2d');x.scale(r,r);const st=getComputedStyle(document.body),lo=Math.min(...T.map(q=>q[3]))-20,hi=Math.max(...T.map(q=>q[3]))+20,X=a=>(a-t0)/(t1-t0)*w,Y=a=>h-14-(a-lo)/(hi-lo)*(h-20);
 S.forEach(s=>{x.beginPath();x.moveTo(X(T[s.a][0]),h-14);for(let i=s.a;i<=s.b;i++)x.lineTo(X(T[i][0]),Y(T[i][3]));x.lineTo(X(T[s.b][0]),h-14);x.closePath();if(s.k=='R'){const g=x.createLinearGradient(X(T[s.a][0]),0,X(T[s.b][0]),0);for(let i=0;i<=10;i++)g.addColorStop(i/10,C[bk(T[Math.round(s.a+(s.b-s.a)*i/10)][4])]);x.fillStyle=g}else x.fillStyle=getComputedStyle($('tabs')).borderTopColor;x.fill()});
 x.fillStyle=getComputedStyle($('info')).color;x.font='500 12px Barlow,sans-serif';x.textAlign='center';for(let k=Math.ceil(t0/1800)*1800;k<t1;k+=1800)if(X(k)>18&&X(k)<w-18)x.fillText(hm(k),X(k),h-1);x.fillRect(0,h-14.5,w,1);const q=X(t);x.fillStyle=st.color;x.fillRect(q-1,0,2,h-14);x.beginPath();x.arc(q,Y(at(t)[3]),5.5,0,7);x.fillStyle='#ff2e4d';x.fill();x.lineWidth=2;x.strokeStyle='#fff';x.stroke()}
const seek=e=>{const b=pc.getBoundingClientRect();t=t0+clamp((e.clientX-b.left)/b.width,0,1)*(t1-t0);head=null};
pc.onpointerdown=e=>{pc.setPointerCapture(e.pointerId);seek(e)};pc.onpointermove=e=>{if(pc.hasPointerCapture(e.pointerId))seek(e)};pc.onkeydown=e=>{const d={ArrowLeft:-30,ArrowRight:30}[e.key];if(d){t=clamp(t+d,t0,t1);e.preventDefault();e.stopPropagation()}};
let last='',sub='';function read(){let s1;if(tab=='rec')return pocket();if(tab=='rep'){const p=at(t),s=segAt(t),k=Math.round(p[4]);$('kmh').textContent=k;s1=hm(t)+' · '+fmt(p[3])+' m';
  if(last!==s.a){last=s.a;$('name').textContent=s.n;$('info').textContent=s.k=='R'?`Run ${s.i} of ${day.n}`:'Going up';for(const b of $('runs').children){const on=S[b.dataset.i]===s;b.classList.toggle('on',on);if(on)$('runs').scrollTo({left:b.offsetLeft-16,behavior:'smooth'})}}
}
 else s1=F.d>40?'47 ski areas on one pass. Tap one.':'';if(s1!=sub)$('sub').textContent=sub=s1;
 $('needle').style.transform=`rotate(${F.yaw}rad)`;const l=(F.g||F).pol<.3?'3D':'2D';if($('tilt').textContent!=l)$('tilt').textContent=l}

// ---------- the group ----------
// Everyone signs in with a name inside a group that needs its code (it comes with the invite link).
// Track points wait on the phone until the database has confirmed them, so nothing is lost without signal.
const PC=['#7b3ff2','#e0560f','#00857a','#c2188f','#4554d6','#8a5a00','#b3261e','#3f7d20','#006d9c','#6d4c5e'],TZ='Europe/Vienna';
const ls={get(k){try{return JSON.parse(localStorage.getItem('ski.'+k))}catch{return null}},set(k,v){try{v==null?localStorage.removeItem('ski.'+k):localStorage.setItem('ski.'+k,JSON.stringify(v))}catch{}}};
const G={code:null,me:null,people:[],name:'',q:[],skew:0,busy:false,net:true,last:null,saved:0,top:0,t0:0};
const ZI=k=>M.zones.findIndex(z=>z.k==k),nowS=()=>Date.now()/1000+G.skew|0,mine=()=>G.people.find(p=>p.id==G.me?.id);
const toXZ=(lat,lon)=>{const k=M.s*8192;return[((lon+180)/360-M.ox/8192)*k,((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2-M.oy/8192)*k]};
async function rpc(fn,a){const c=new AbortController(),h=setTimeout(()=>c.abort(),15000);try{const r=await fetch(CFG.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'content-type':'application/json',apikey:CFG.key},body:JSON.stringify(a),signal:c.signal}),j=await r.json().catch(()=>null);if(!r.ok){const e=Error(j?.message||'error '+r.status);e.api=r.status<500;throw e}return j}finally{clearTimeout(h)}}
const live=p=>p.share&&p.at&&nowS()-p.at<180;
function ago(at){if(!at)return'No location yet';const s=nowS()-at,d=new Date(at*1000),k=x=>x.toLocaleDateString('en-CA',{timeZone:TZ}),h=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:TZ});if(s<90)return'Just now';if(s<3600)return Math.round(s/60)+' min ago';const n=new Date();return k(d)==k(n)?'Today '+h:k(d)==k(new Date(n-864e5))?'Yesterday '+h:d.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:TZ})+' '+h}
const face=p=>{const e=el('span',[...p.name][0].toUpperCase());e.className='face'+(live(p)?' live':'');e.style.background=PC[p.color%PC.length];return e};
function took(s){if(G.me&&s.group!=G.name)saveGroup(s.group);s.code=G.code;G.skew=s.now-Date.now()/1000;G.name=s.group;const old=new Map(G.people.map(p=>[p.id,p]));G.people=s.people.map(p=>{const o=old.get(p.id);if(p.lat!=null){[p.x,p.z]=toXZ(p.lat,p.lon);if(o&&o.vx!=null&&Math.hypot(o.vx-p.x,o.vz-p.z)<2){p.vx=o.vx;p.vz=o.vz}else{p.vx=p.x;p.vz=p.z}}return p});ls.set('state',s);if(tab=='grp')groupPanel();markers();meetNews(s.meets)}
const keepQ=()=>G.me&&ls.set('q.'+G.me.id,G.q.length?G.q:null);
async function sync(extra){if(!G.me||G.busy)return;G.busy=true;const part=G.q.slice(0,500),id=G.me.id;
 try{const a={p_code:G.code,p_me:G.me.id,p_points:part};if(G.zone)a.p_zone=G.zone;if(extra)Object.assign(a,extra);else a.p_share=me.on;const s=await rpc('ski_sync',a);if(G.me?.id!=id){G.busy=false;return}if(part.length){const top=part[part.length-1][0];G.q=G.q.filter(p=>p[0]>top);keepQ()}G.net=true;took(s);if(Date.now()-RT.at>6e4)rateLoad()}
 catch(e){if(G.me?.id!=id){G.busy=false;return}G.net=false;if(e.api&&/wrong group code|unknown person/.test(e.message)){G.busy=false;G.me=null;ls.set('me',null);return joinScreen(e.message)}if(tab=='grp')groupPanel()}
 G.busy=false;if(G.net&&G.q.length>=500)setTimeout(sync,300)}
let beat=0;const pulse=()=>{clearInterval(beat);beat=setInterval(()=>{if(G.me&&(document.visibilityState=='visible'||G.q.length))sync()},me.on?10000:15000)};
addEventListener('online',()=>sync());addEventListener('pagehide',keepQ);document.addEventListener('visibilitychange',()=>{if(document.hidden)keepQ();else{sync();if(tab=='rec')awake()}});
// one GPS fix from this phone
function fix(lat,lon,alt,speed,acc,ms){if(!G.me||acc>60)return;const t=ms/1000+(Math.abs(G.skew)>30?G.skew:0)|0,l=G.last,[x,z]=toXZ(lat,lon);G.alt=alt??H(x,z)/UP*1000;G.sp=speed;if(!G.t0)G.t0=t;if(acc<=30&&speed*3.6>G.top)G.top=speed*3.6;
 if(l){const d=Math.hypot(x-l.x,z-l.z)*1000;if(t-l.t<3||d<6&&t-l.t<30)return}G.last={t,x,z};G.q.push([t,+lat.toFixed(6),+lon.toFixed(6),alt==null?null:+alt.toFixed(1),+speed.toFixed(1),Math.round(acc)]);G.saved++;if(G.q.length%4==0)keepQ();
 let bz=-1,bd=1.5;M.zones.forEach((q,i)=>{const d=Math.hypot(q.x-x,q.z-z)-q.r;if(d<bd){bd=d;bz=i}});if(bz>=0)G.zone=M.zones[bz].k;if(G.saved==1)sync()}

// name screen
// Home Screen: the icon opens its own copy of the app on iPhone, so its address carries the group and the name
const APP=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches,IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1;let ask=null;
if(!IOS){const l=el('link');l.rel='manifest';l.href='app.webmanifest';document.head.append(l)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e});addEventListener('appinstalled',()=>{$('addb').hidden=$('inst').hidden=true});
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.storage?.persist?.().catch?.(()=>{});
$('addb').hidden=APP||!coarse;
$('addb').onclick=async()=>{if(ask){const a=ask;ask=null;a.prompt();return}const ua=navigator.userAgent,inapp=/FBAN|FBAV|Instagram|Messenger|Line\//.test(ua),L=inapp?['Tap the menu in the corner.','Choose <b>Open in browser</b>, then do this again there.']:!IOS?['Open the browser menu <b>⋮</b>.','Tap <b>Add to Home screen</b> or <b>Install app</b>.','Tap <b>Add</b>.']:[/CriOS/.test(ua)?'Tap <b>Share</b> at the end of the address bar.':'Tap <b>Share</b>. If you do not see it, tap <b>•••</b> first.','Scroll down and tap <b>Add to Home Screen</b>. It may be under <b>View More</b>.','Keep <b>Open as Web App</b> on and tap <b>Add</b>.'];$('insl').innerHTML=L.map(t=>'<li>'+t+'</li>').join('');$('inst').hidden=false;$('insx').focus()};
$('insx').onclick=()=>$('inst').hidden=true;$('inst').onclick=e=>{if(e.target==$('inst'))$('inst').hidden=true};
const J=$('join');let names=[],codeOk=false;
const areas=s=>{for(let g=0;g<4;g++){const o=el('optgroup');o.label=gn[g];M.zones.forEach(z=>{if(z.g!=g)return;const e=el('option',z.t);e.value=z.k;o.append(e)});s.append(o)}};
async function checkCode(v){v=(v.match(/g=([\w-]+)/i)?.[1]||v).trim().toUpperCase();codeOk=false;$('je').textContent='';if(v.length<10)return typed();try{const s=await rpc('ski_state',{p_code:v});G.code=v;names=s.people;took(s);$('jg').textContent=s.group;codeOk=true;$('jc').hidden=true}catch(e){$('je').textContent=e.api?'That group code does not work. Ask for the invite link again.':'No connection. Check your signal and try again.';$('jc').hidden=!e.api}typed()}
const same=(a,b)=>a.trim().replace(/\s+/g,' ').toLowerCase()==b.trim().replace(/\s+/g,' ').toLowerCase();
function typed(){const v=$('jn').value.trim().toLowerCase(),b=$('js');b.textContent='';const L=codeOk?names.filter(p=>!v||p.name.toLowerCase().split(' ').concat(p.name.toLowerCase()).some(w=>w.startsWith(v))):[],hit=names.find(p=>same(p.name,v));$('jh').hidden=!L.length||!!hit&&L.length==1;
 if(!$('jh').hidden)for(const p of L){const e=el('button');e.type='button';e.append(face(p),el('b',p.name),el('span',p.at?ago(p.at):'New'));e.onclick=()=>{$('jn').value=p.name;if(p.zone)$('jz').value=p.zone;typed();enter()};b.append(e)}
 $('jb').textContent=hit?'Continue as '+hit.name:$('jn').value.trim()?'Join as new: '+$('jn').value.trim():'Join';$('jb').disabled=!codeOk||!v}
function joinScreen(msg,blank){J.hidden=false;codeOk=false;names=[];$('jk').value='';$('jx').hidden=!G.prev;$('jn').value='';const h=new URLSearchParams(location.hash.slice(1)).get('g'),c=blank?null:h||ls.get('code');$('jc').hidden=!!c;$('jg').textContent='';const z=ls.get('zone');$('jz').value=z||'st-johann';typed();if(c)checkCode(c).then(()=>{const n=APP&&new URLSearchParams(location.hash.slice(1)).get('n'),p=n&&!msg&&codeOk&&names.find(q=>same(q.name,n));if(p){$('jn').value=p.name;if(p.zone)$('jz').value=p.zone;typed();enter()}});else $('je').textContent='Open the invite link from your group, or type the group code.'}
async function enter(){const n=$('jn').value.trim();if(!n||!codeOk||J.dataset.busy)return;J.dataset.busy=1;$('jb').textContent='One moment…';try{const id=await rpc('ski_join',{p_code:G.code,p_name:n});const was=names.find(p=>p.id==id);become({id,name:was?was.name:n.replace(/\s+/g,' ')},$('jz').value);await sync();hint(was?'Welcome back, '+G.me.name+'. Your history is in My days.':'You are in. Tap the arrow to share where you are.')}catch(e){$('je').textContent=e.api?e.message:'No connection. Try again when you have signal.'}delete J.dataset.busy;typed()}
function become(p,zone){G.me=p;G.prev=null;saveGroup(G.name);G.last=null;G.saved=G.top=G.t0=0;G.q=ls.get('q.'+p.id)||[];G.zone=zone||ls.get('zone');carLoad();rateStart();ls.set('me',p);ls.set('code',G.code);ls.set('zone',G.zone);rpc('ski_level',{p_code:G.code,p_me:p.id,p_level:W.max}).catch(()=>{});history.replaceState(null,'','#g='+G.code+'&n='+encodeURIComponent(p.name));J.hidden=true;document.activeElement?.blur();pulse();setTab('grp');const i=ZI(G.zone);if(i>=0){setZone(i);fly(zoneView(M.zones[i]))}if(ls.get('live')==p.id&&!me.on)me.start()}
J.firstElementChild.onsubmit=e=>{e.preventDefault();if(!codeOk)checkCode($('jk').value);else enter()};$('jn').oninput=typed;$('jk').oninput=()=>{if($('jk').value.trim().length>=10)checkCode($('jk').value)};
function startGroup(){areas($('jz'));areas($('gz'));if(!CFG.url){J.hidden=true;return}const h=new URLSearchParams(location.hash.slice(1)).get('g'),m=ls.get('me'),c=ls.get('code');const k=h?.toUpperCase(),o=groups().find(g=>g.code==k);
 if(m&&c&&(!k||k==c||APP&&IOS))return openGroup({code:c,me:m,name:groups().find(g=>g.code==c)?.name});   // the Home Screen icon always opens the group used last
 if(o)return openGroup(o);if(m&&c)G.prev=groups().find(g=>g.code==c)||{code:c,me:m,name:''};joinScreen()}

// ---------- settings: groups on this phone ----------
function groups(){return ls.get('groups')||[]}
function saveGroup(n){if(!G.me||!G.code)return;const L=groups(),g={code:G.code,name:n||L.find(g=>g.code==G.code)?.name||'',me:{id:G.me.id,name:G.me.name}},i=L.findIndex(q=>q.code==G.code);i<0?L.push(g):L[i]=g;ls.set('groups',L)}
function openGroup(g){G.code=g.code;G.name=g.name||'';const s=ls.get('state');if(s&&(s.code||g.code)==g.code)took(s);else{G.people=[];for(const m of mk.values())m.remove();mk.clear()}become(g.me);sync()}
const nap=ms=>new Promise(r=>setTimeout(r,ms));
// stop sharing, send what is still on the phone, then put the open group away. Nothing is deleted.
async function putAway(){const on=me.on,g=groups().find(g=>g.code==G.code)||{code:G.code,name:G.name,me:G.me};if(on)me.stop();keepQ();for(let i=0;G.busy&&i<40;i++)await nap(100);if(on||G.q.length)await Promise.race([sync(),nap(5000)]);keepQ();MT.p=null;MT.wait=false;leave();T=S=null;clearDay();setTab('map');$('fc').hidden=true;
 clearInterval(beat);G.prev=g;G.me=null;G.q=[];G.people=[];CAR.at=null;MT.list=[];who=null;for(const m of mk.values())m.remove();mk.clear();meetCard()}
async function invite(g){const u=location.origin+location.pathname+'#g='+g.code;try{if(navigator.share&&coarse)await navigator.share({title:'SkiTrack',text:'Join '+g.name+' on SkiTrack',url:u});else{await navigator.clipboard.writeText(u);hint('Invite link copied.')}}catch(e){if(e.name!='AbortError')prompt('Invite link',u)}}
let moving=false;
function settings(msg,hot){const b=$('setl');b.textContent='';$('setm').textContent=msg||'';for(const g of groups()){const on=g.code==G.code,d=el('div'),a=el('button'),i=el('button','Invite'),n=G.people.length;a.type=i.type='button';a.className='g';d.className=on?'on':'';i.className='i'+(on&&hot?' hot':'');a.append(el('b',g.name||'Your group'),el('small',on?'Open now · '+n+(n==1?' person':' people'):'Tap to open · you are '+g.me.name));if(on)a.setAttribute('aria-current','true');i.setAttribute('aria-label','Invite people to '+g.name);
  a.onclick=async()=>{if(on)return shut();if(moving)return;moving=true;a.lastChild.textContent='Opening…';await putAway();moving=false;shut();openGroup(g);hint(g.name+' is open. Tap the arrow to share where you are with this group.')};i.onclick=()=>invite(g);d.append(a,i);b.append(d)}$('ver').textContent='Version 14 · screen '+screen.width+'×'+screen.height+' · used '+innerWidth+'×'+vh+' · page '+document.documentElement.offsetHeight+(document.documentElement.classList.contains('app')?' · app':' · browser');$('set').hidden=false}
const shut=()=>$('set').hidden=true;
$('skib').onclick=$('dsk').onclick=()=>{shut();setTab('rec')};$('setb').onclick=()=>G.me?settings():joinScreen();$('setx').onclick=shut;$('set').onclick=e=>{if(e.target==$('set')&&!moving)shut()};
$('setn').onsubmit=async e=>{e.preventDefault();const n=$('setg').value.trim();if(moving||!G.me)return;if(n.length<2){$('setm').textContent='Write a name for the group first.';return}moving=true;$('setc').disabled=true;$('setm').textContent='Making the group…';
 try{const car=CAR.at,zone=G.zone,r=await rpc('ski_new_group',{p_code:G.code,p_me:G.me.id,p_name:n});await putAway();G.code=r.code;G.name=r.group;if(car)ls.set('car.'+r.id,{x:car.x,z:car.z,n:car.n,wait:1});become({id:r.id,name:r.name},zone);await sync();$('setg').value='';$('setg').blur();settings(r.group+' is ready. Invite your people.',true)}
 catch(x){$('setm').textContent=x.api?x.message:'No signal. Try again in a moment.'}moving=false;$('setc').disabled=false};
$('setj').onclick=async()=>{if(moving)return;moving=true;$('setj').textContent='One moment…';await putAway();moving=false;$('setj').textContent='Join another group';shut();joinScreen('',true)};
$('jx').onclick=()=>{const g=G.prev;if(g){J.hidden=true;openGroup(g)}};

// who is where
function place(p){if(p.x==null)return'';const n=p.acc==null||p.acc<60?nearPiste(p.x,p.z):null;return n?title(n.r):''}
function groupPanel(){const b=$('gl2');b.textContent='';$('gt').textContent=G.name||'Your group';const n=G.people.filter(live).length;$('gi').textContent=!G.net?'No signal, showing the last known':n?n+' live now':G.people.length+(G.people.length==1?' person':' people');if(document.activeElement!=$('gz'))$('gz').value=mine()?.zone||G.zone||'st-johann';
 const by=new Map();for(const p of G.people){const k=p.zone||'';if(!by.has(k))by.set(k,[]);by.get(k).push(p)}const my=mine()?.zone;
 for(const[k,L]of[...by].sort((a,c)=>(c[0]==my)-(a[0]==my)||c[1].length-a[1].length)){const z=M.zones[ZI(k)],h=el('h3',z?z.t:'Area not chosen');h.append(el('span',L.length+''));b.append(h);
  for(const p of L.sort((a,c)=>live(c)-live(a)||(c.at||0)-(a.at||0))){const e=el('button'),d=el('div'),r=el('span'),w=place(p);d.append(el('b',p.name+(p.id==G.me?.id?' (you)':'')),el('small',live(p)?[w,fmt(p.alt??H(p.x,p.z)/UP*1000)+' m'].filter(Boolean).join(' · '):p.at?(w?'Last seen: '+w:'Last seen'):'Has not shared a location yet'));r.className='st'+(live(p)?' on':'');r.textContent=live(p)?(p.speed>1?Math.round(p.speed*3.6)+' km/h':'Live'):p.at?ago(p.at):'';e.append(face(p),d,r);e.onclick=()=>person(p.id);b.append(e)}}}
$('gz').onchange=()=>{const k=$('gz').value,i=ZI(k);G.zone=k;ls.set('zone',k);if(mine())mine().zone=k;groupPanel();setZone(i);me.unfollow();fly(zoneView(M.zones[i]));sync({p_zone:k,p_share:me.on})};
$('inv').onclick=()=>invite({code:G.code,name:G.name});
// people on the map
const mk=new Map();
function markers(){for(const p of G.people){if(p.x==null||p.id==G.me?.id&&me.on)continue;let m=mk.get(p.id);if(!m){m=el('button');m.className='who';m.onclick=()=>person(p.id);$('labs').append(m);mk.set(p.id,m)}const k=p.name+live(p)+ago(p.at);if(m.k!=k){m.k=k;m.textContent='';m.append(face(p),el('b',p.name));if(!live(p))m.append(el('small',ago(p.at)));m.classList.toggle('old',!live(p));m.w=0}}}
function people(w,b){const L=[],showing=tab!='rep'&&tab!='rec';for(const p of G.people){const m=mk.get(p.id);if(!m)continue;const own=p.id==G.me?.id&&me.on;if(p.vx!=null){p.vx+=(p.x-p.vx)*.04;p.vz+=(p.z-p.vz)*.04}let on=showing&&!own&&p.x!=null&&(tab!='day'||p.id==who&&!T);if(on){const[x,y,q]=scr(p.vx,H(p.vx,p.vz)+.01,p.vz);on=q<1&&x>-20&&x<w+20&&y>90&&y<b+10;if(on)L.push({m,x,y,p})}m.style.opacity=on?1:0;m.style.pointerEvents=on?'auto':'none'}
 L.sort((a,c)=>c.y-a.y);const put=[];for(const o of L){const W=o.m.w||(o.m.w=o.m.offsetWidth||90);let y=o.y;for(let i=0;i<9;i++){const h=put.find(q=>Math.abs(q[0]-o.x)<(q[2]+W)/2&&Math.abs(q[1]-y)<34);if(!h)break;y=h[1]-35}put.push([o.x,y,W]);o.m.style.transform=`translate(${o.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`}}

// ---------- history ----------
let who=null,dayZ=0,dayV=null,dayKey=null;
const dayName=d=>{const k=x=>x.toLocaleDateString('en-CA',{timeZone:TZ}),n=new Date();return d==k(n)?'Today':d==k(new Date(n-864e5))?'Yesterday':new Date(d+'T12:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})};
const clock=t=>new Date(t*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:TZ});
function person(id){const p=G.people.find(q=>q.id==id);if(!p)return;who=id;T=S=null;clearDay();setTab('day');me.unfollow();if(p.x!=null){const i=ZI(p.zone);if(i>=0)setZone(i);fly({x:p.x,z:p.z,d:1.6,pol:.9,yaw:F.yaw})}days(p)}
async function days(p){$('dl').hidden=false;$('dd').hidden=true;const f=$('df');f.textContent='';f.append(face(p));$('dn').textContent=p.name+(p.id==G.me?.id?' (you)':'');$('ds').textContent=live(p)?['Live',place(p),p.speed>1?Math.round(p.speed*3.6)+' km/h':''].filter(Boolean).join(' · '):p.at?[ago(p.at),place(p)].filter(Boolean).join(' · '):'Has not shared a location yet';$('dw').hidden=p.id!=G.me?.id;$('dg').hidden=$('dgo').hidden=p.x==null;if(p.id==G.me?.id)$('dgo').hidden=true;$('dme').hidden=p.id==G.me?.id||p.x==null;$('dsk').hidden=p.id!=G.me?.id;$('dg').hidden=true;const b=$('dys');b.textContent='Loading days…';
 try{if(p.id==G.me?.id&&G.q.length)await sync();const L=await rpc('ski_days',{p_code:G.code,p_person:p.id,p_tz:TZ});if(who!=p.id)return;b.textContent='';if(!L.length)b.textContent=p.id==G.me?.id?'No ski days yet. Start Ski mode before your first run and it will be saved here.':'No ski days saved yet.';for(const d of L){const e=el('button'),c=el('div');c.append(el('b',dayName(d.day)),el('small',clock(d.a)+' to '+clock(d.b)));e.append(c,el('span','Open'));e.onclick=()=>openDay(p,d,e);b.append(e)}}catch(e){if(who==p.id)b.textContent='Could not load the days. Check your signal and open this again.'}size()}
$('dg').onclick=()=>{const p=G.people.find(q=>q.id==who);if(p)fly({x:p.x,z:p.z,d:.8,pol:.95,yaw:F.yaw})};
$('dw').onclick=()=>{if(me.on)me.stop();keepQ();ls.set('me',null);G.me=null;G.prev=null;CAR.at=null;clearInterval(beat);setTab('map');joinScreen()};
async function openDay(p,d,e){e.lastChild.textContent='Loading…';try{const raw=await rpc('ski_track',{p_code:G.code,p_person:p.id,p_from:d.a,p_to:d.b});if(who!=p.id||tab!='day')return;const r=analyze(raw);if(!r){e.lastChild.textContent='Too short';return}T=r.trk;S=r.segs;dayPanels();t=t1;$('dh').textContent=dayName(d.day);$('dp').textContent=p.name;$('dl').hidden=true;$('dd').hidden=false;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of T){x0=Math.min(x0,q[1]);x1=Math.max(x1,q[1]);z0=Math.min(z0,q[2]);z1=Math.max(z1,q[2])}const x=(x0+x1)/2,z=(z0+z1)/2;let bd=1e9;M.zones.forEach((q,i)=>{const v=Math.hypot(q.x-x,q.z-z)-q.r;if(v<bd){bd=v;dayZ=i}});dayV={x,z,d:clamp(Math.hypot(x1-x0,z1-z0)*1.5+.6,.8,30),pol:.85,yaw:F.yaw};setTab('day')}catch(x){e.lastChild.textContent='No signal'}}
$('db').onclick=()=>{T=S=null;clearDay();const p=G.people.find(q=>q.id==who);if(p)days(p)};$('dr').onclick=()=>{t=t0;setTab('rep')};$('rb').onclick=()=>{t=t1;setTab('day')};
// Turn raw GPS points into runs and lifts: a climb or a descent of at least 30 m
function analyze(raw){let p=[];for(const[a,lat,lon,alt,v]of raw){const[x,z]=toXZ(lat,lon),l=p[p.length-1],g=H(x,z)/UP*1000;if(l){const dt=a-l.t;if(dt<=0||Math.hypot(x-l.x,z-l.z)*1000/dt>60)continue}p.push({t:a,x,z,a:alt??g,v:v||0})}if(p.length<3)return null;
 const n=p.length,al=new Float64Array(n);let lo=0,hi=0,sum=0;for(let i=0;i<n;i++){while(hi<n&&p[hi].t<=p[i].t+12)sum+=p[hi++].a;while(p[lo].t<p[i].t-12)sum-=p[lo++].a;al[i]=sum/(hi-lo)}
 const parts=[[0]];                                                                    // a stop of 4 minutes or more (lunch, a long queue) ends a run
 for(let i=0;i<n-1;){let j=i+1;while(j<n&&Math.hypot(p[j].x-p[i].x,p[j].z-p[i].z)<.06)j++;if(p[j-1].t-p[i].t>240){parts[parts.length-1][1]=i;parts.push([j-1]);i=j-1||1}else if(p[i+1].t-p[i].t>600&&Math.abs(al[i+1]-al[i])<40){parts[parts.length-1][1]=i;parts.push([i+1]);i++}else i++}parts[parts.length-1][1]=n-1;const segs=[];
 for(const[s,e]of parts){const tn=[];let l=s,h=s,dir=0;for(let i=s;i<=e;i++){if(al[i]<al[l])l=i;if(al[i]>al[h])h=i;if(dir>=0&&al[h]-al[i]>30){tn.push(h);dir=-1;l=i}else if(dir<=0&&al[i]-al[l]>30){tn.push(l);dir=1;h=i}}if(!dir)continue;tn.push(dir>0?h:l);
  for(let k=1;k<tn.length;k++){let a=tn[k-1],b=tn[k];if(b<=a)continue;const up=al[b]>al[a],A=al[a],B=al[b];if(up){while(a<b-1&&al[a+1]<A+4)a++;while(b>a+1&&al[b-1]>B-4)b--}else{while(a<b-1&&p[a].v<1)a++;while(b>a+1&&p[b].v<1)b--}let d=0,m=0;for(let i=a+1;i<=b;i++){d+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z,(al[i]-al[i-1])/1000)*1000;if(i<b)m=Math.max(m,[p[i-1].v,p[i].v,p[i+1].v].sort((q,w)=>q-w)[1])}segs.push({k:up?'L':'R',a,b,v:Math.round(Math.abs(B-A)),d:Math.round(d),m:Math.round(m*3.6)})}}
 if(!segs.length){let d=0,m=0;for(let i=1;i<n;i++){d+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z)*1000;m=Math.max(m,Math.min(p[i].v,p[i-1].v))}segs.push({k:'R',a:0,b:n-1,v:Math.max(0,Math.round(al[0]-al[n-1])),d:Math.round(d),m:Math.round(m*3.6),flat:1,n:'Moving around'})}
 let q=0;for(const s of segs){if(s.k=='R')q++;if(s.n)continue;if(s.k=='R'){const c=new Map();for(let i=0;i<24;i++){const o=p[Math.round(s.a+(s.b-s.a)*i/23)],h=nearPiste(o.x,o.z);if(h&&(h.r.n||num(h.r)))c.set(title(h.r),(c.get(title(h.r))||0)+1)}const L=[...c].filter(o=>o[1]>4).sort((a,b)=>b[1]-a[1]).slice(0,2).map(o=>o[0]);s.n=L.join(' · ')||'Run '+q}
  else{const o=p[s.a],w=p[s.b];let b=null;for(const l of M.lifts){const u=l[3],e=u[u.length-1],f=u[0],D=(m,n)=>Math.hypot(m[0]-n.x,m[1]-n.z),d=Math.min(Math.max(D(f,o),D(e,w)),Math.max(D(e,o),D(f,w)));if(d<.35&&(!b||d<b.d))b={d,n:l[1]}}s.n=b&&b.n||'Lift'}}
 const o=new Date(p[0].t*1000),h=+o.toLocaleTimeString('en-GB',{hour:'2-digit',hour12:false,timeZone:TZ}).slice(0,2),base=p[0].t-(h%24*3600+o.getUTCMinutes()*60+o.getUTCSeconds());return{trk:p.map((r,i)=>[r.t-base,r.x,r.z,al[i],r.v*3.6]),segs}}

// ---------- pocket mode: black screen that stays awake and keeps saving the track ----------
let lock=null;const awake=async()=>{try{lock=await navigator.wakeLock?.request('screen');$('rw').textContent=lock?'Put the phone in your pocket like this. Do not lock it, or the track stops.':'Keep this page open. If the screen turns off, the track stops.'}catch{$('rw').textContent='This phone will not keep the screen on by itself. Set Auto-Lock to Never while you ski, or the track stops.'}},asleep=()=>{lock?.release?.();lock=null};
let hold=0;const bk2=$('back');bk2.onpointerdown=e=>{e.preventDefault();bk2.classList.add('h');hold=setTimeout(()=>{bk2.classList.remove('h');setTab('map')},900)};bk2.onpointerup=bk2.onpointerleave=bk2.onpointercancel=()=>{clearTimeout(hold);bk2.classList.remove('h')};bk2.onkeydown=e=>{if(e.key=='Enter')setTab('map')};bk2.oncontextmenu=e=>e.preventDefault();
let rs0='';function pocket(){const s=G.t0?nowS()-G.t0:0,k=me.p?Math.round((G.sp||0)*3.6):0,w=[k,s,G.q.length,G.net,G.top,G.alt|0].join();if(w==rs0)return;rs0=w;$('rk').textContent=k;$('rt').textContent=me.p?(s/3600|0)+':'+String((s/60|0)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):'finding you';$('rg').innerHTML=[[Math.round(G.top),'top km/h'],[G.alt==null?'–':fmt(G.alt)+' m','altitude'],[G.saved,'GPS points'],[G.net?'Saved':G.q.length,G.net?'online':'waiting for signal']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('')}

// ---------- route: how to get from here to there ----------
const W={plan:null,from:null,to:null,max:ls.get('max')??2,r:null,art:[],stamp:-1,pins:[],cur:0,off:0,edit:null,wait:false};
const VIO='#8b2cf5',liftName=l=>l[1]||LK[l[2]];
const planOf=()=>W.plan||(W.plan=planner(RUN,M.lifts));
function spots(){if(W.all)return W.all;const o=[],seen=new Set();M.lifts.forEach((l,i)=>{if(l[2]==5||!l[1])return;const a=l[3][0],b=l[3][l[3].length-1],k=l[0]+l[1]+LK[l[2]];if(seen.has(k))return;seen.add(k);const p=a[2]<=b[2]?a:b;o.push({t:'lift',n:l[1],s:LK[l[2]],ref:l.r,zone:l[0],x:p[0],z:p[1],i})});
 const g=new Map();for(const r of RUN){const t=title(r);if(!r.n&&!num(r))continue;const k=r.zone+t,q=g.get(k);if(!q||Math.max(r.h[0],r.h[r.N-1])>q.h)g.set(k,{t:'run',n:t,s:DN[r.d]+' piste',zone:r.zone,x:r.x[0],z:r.z[0],r,h:Math.max(r.h[0],r.h[r.N-1])})}o.push(...[...g.values()].sort((a,b)=>num(a.r).localeCompare(num(b.r),'en',{numeric:true})));
 M.peaks.forEach(p=>{let z=0,b=1e9;M.zones.forEach((q,i)=>{const d=Math.hypot(q.x-p[2],q.z-p[3])-q.r;if(d<b){b=d;z=i}});if(b<1)o.push({t:'peak',n:p[0],s:fmt(p[1])+' m',zone:z,x:p[2],z:p[3]})});o.push(...FD.all);return W.all=o}
const badge=q=>{const e=el('span');e.className='bdg '+q.t;if(q.t=='car')e.innerHTML=CI;else if(q.t=='park')e.textContent='P';else if(q.t=='food'){e.classList.add('k'+q.k);e.innerHTML=FI[q.k]}else if(q.t=='run'){e.textContent=num(q.r);e.style.background=DC[q.r.d]}else if(q.t=='who')return face(q.p);else e.innerHTML={down:'<svg viewBox="0 0 24 24"><path d="M12 4v15M5 12l7 7 7-7"/></svg>',pt:'<svg viewBox="0 0 24 24"><path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.500 7 12 7 12z"/></svg>',lift:'<svg viewBox="0 0 24 24"><path d="M3 5l18-3M12 3.6V9M6 9h12v9a3 3 0 01-3 3H9a3 3 0 01-3-3zM6 14h12"/></svg>',peak:'<svg viewBox="0 0 24 24"><path d="M3 19l7-13 4 7 2-3 5 9z"/></svg>',me:'<svg viewBox="0 0 24 24"><path d="M21 3L3 11l8 2 2 8z"/></svg>',walk:'<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',end:'<svg viewBox="0 0 24 24"><path d="M6 21V4h12l-3 4 3 4H6"/></svg>'}[q.t];return e};
const plain=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss');
function find(v){v=plain(v.trim());const o=[],z=zi,fr=G.people.filter(p=>p.x!=null&&p.id!=G.me?.id).sort((a,b)=>(b.at||0)-(a.at||0)).map(p=>({t:'who',n:p.name,s:live(p)?'Live':ago(p.at),zone:null,x:p.x,z:p.z,p}));
 if(!v)return[...fr.filter(q=>live(q.p)),...spots().filter(q=>q.zone==z&&q.t=='lift'),...spots().filter(q=>q.zone==z&&q.t=='run')].slice(0,80);
 const sc=q=>{const n=plain(q.n),w=n.split(/[\s/·-]+/);let s=n==v||q.ref&&plain(q.ref)==v||q.t=='run'&&num(q.r).toLowerCase().split('/').includes(v)?0:n.startsWith(v)?1:w.some(a=>a.startsWith(v))?2:n.includes(v)?3:9;return s>8?99:s*2+(q.zone==z||q.zone==null?0:7)};
 for(const q of fr.concat(spots())){const s=sc(q);if(s<99)o.push([s,q])}return o.sort((a,b)=>a[0]-b[0]).slice(0,40).map(q=>q[1])}
function choosing(w,f){if(!f)FD.kind=null;W.edit=w;$('rse').hidden=false;$('rma').hidden=true;$('rq').value='';$('rq').placeholder=w=='to'?'Piste, lift, peak or friend':'Where do you start?';found();if(!f)$('rq').focus({preventScroll:true});size()}
function found(){const b=$('rl');b.textContent='';if(W.edit=='car'){b.scrollTop=0;return carRows(b,$('rq').value.trim())}if(W.edit=='from')b.append(row({t:'me',n:'My location',s:'Uses GPS'},()=>setEnd('from',null)));const v=$('rq').value,L=FD.kind!=null&&!v.trim()?foodNear(FD.kind):find(v);if(FD.kind!=null&&!v.trim()&&!L.length){b.append(el('p','Nothing found close to here.'));return}for(const q of L)b.append(row(q,()=>setEnd(W.edit,q)));if(!L.length)b.append(el('p','Nothing found. Try a piste number or a lift name.'));b.scrollTop=0}
function row(q,f){const e=el('button'),d=el('div');d.append(el('b',q.n),el('small',q.s+(q.zone!=null?' · '+M.zones[q.zone].t:'')));e.append(badge(q),d);e.onclick=f;return e}
function setEnd(k,q){if(k=='to')wipe2();W[k]=q;if(k=='to'&&q.i!=null|q.t=='run'|q.t=='peak'|q.t=='food')ls.set('dest',[{t:q.t,n:q.n,z:q.zone},...(ls.get('dest')||[]).filter(d=>d.n!=q.n||d.z!=q.zone)].slice(0,4));W.edit=null;FD.kind=null;$('rq').blur();$('rse').hidden=true;$('rma').hidden=false;W.r=null;wipe();routePanel();if(W.to)route(true)}
// lifts that start at the bottom of an area: where a day starts and where "down to the valley" ends
function valley(z){const L=M.lifts.map((l,i)=>[l,i]).filter(([l])=>l[0]==z&&l[2]<3),b=l=>Math.min(l[3][0][2],l[3].at(-1)[2]);if(!L.length)return M.lifts.map((l,i)=>i).filter(i=>M.lifts[i][0]==z).map(i=>planOf().liftNode(i));const m=Math.min(...L.map(([l])=>b(l)));return L.filter(([l])=>b(l)<m+.2).map(([,i])=>planOf().liftNode(i))}
const zoneAt=(x,z)=>{let k=zi,b=1e9;M.zones.forEach((q,i)=>{const d=Math.hypot(q.x-x,q.z-z)-q.r;if(d<b){b=d;k=i}});return k};
const target=q=>q.t=='valley'?{nodes:valley(q.zone)}:q.t=='lift'?{nodes:M.lifts.map((l,i)=>i).filter(i=>M.lifts[i][0]==q.zone&&M.lifts[i][1]==q.n&&M.lifts[i][2]==M.lifts[q.i][2]).map(i=>planOf().liftNode(i))}:q.t=='run'?{nodes:[planOf().runTop(q.r)]}:q.t=='who'?(p=>({x:p.x,z:p.z}))(G.people.find(p=>p.id==q.p.id)||q):{x:q.x,z:q.z};
const LEVEL=['','blue','red','black'];
function route(show){W.wait=false;clearTimeout(W.tm);W.msg='';W.need=0;W.auto=false;W.v=null;W.left=null;if(!W.to)return;const P=planOf(),to=target(W.to);let f=null,r=null;
 if(W.from){f=target(W.from);if(f.x!=null)f.moving=false}else if(me.on&&me.p)f={x:me.to.x,z:me.to.z};
 else if(!W.nogps){W.wait=true;W.msg='Finding where you are…';if(!me.on)me.start();me.follow=false;me.paint();W.tm=setTimeout(()=>{if(W.wait){W.nogps=true;route(true)}},8000);return routePanel()}
 if(f)r=P.go(f,to,W.max);
 W.bus=!W.from&&!!f&&r.err=='none'&&!!P.go(f,to,3).err;if(!W.from&&(!f||r.err=='far'||W.bus)){W.auto=true;const z=W.to.zone??zoneAt(W.to.x,W.to.z);f={nodes:valley(z)};r=P.go(f,to,W.max)}      // not on the slopes yet: start where the lifts start
 if(r.err){W.r=null;wipe();for(let m=W.max+1;m<4&&r.err=='none';m++)if(!P.go(f,to,m).err){W.need=m;break}W.msg=W.need?'You cannot get there on '+(W.max==1?'blue':'blue and red')+' pistes only.':r.err=='far'?'There is no piste or lift near that start.':r.err=='to'?'No piste or lift goes close to that place.':'Pistes and lifts do not connect these places. You may need the ski bus.';return routePanel()}
 W.r=r;W.cur=0;W.off=0;W.at=Date.now();if(me.on&&!lock)awake();drawRoute();routePanel();if(show){me.unfollow();whole()}}
function whole(){const r=W.r;if(!r||!r.steps.length)return;const a=r.steps.flatMap(s=>s.pts);let b=[1e9,-1e9,1e9,-1e9];for(const p of a)b=[Math.min(b[0],p[0]),Math.max(b[1],p[0]),Math.min(b[2],p[1]),Math.max(b[3],p[1])];const zn=zoneAt(a[0][0],a[0][1]);if(zn!=zi)setZone(zn);fly({x:(b[0]+b[1])/2,z:(b[2]+b[3])/2,d:clamp(Math.hypot(b[1]-b[0],b[3]-b[2])*1.55+.5,.7,24),pol:.8,yaw:F.yaw})}
function wipe(){W.art.forEach(kill);W.art=[];W.pins.forEach(p=>p.e.remove());W.pins=[];$('grip').lastElementChild.textContent='Menu'}
function drawRoute(){wipe();if(!W.r||!W.r.steps.length)return;W.stamp=stamp;const L=[],D=[],V=(p,l,c)=>({x:p[0],y:Math.max(HD(p[0],p[1])?H(p[0],p[1]):p[2]/1e3*UP,l?p[2]/1e3*UP:0)+(l?.022:.008),z:p[1],c}),wh=col('#ffffff'),vi=col(VIO),ye=col('#ffc400');
 W.r.steps.forEach((s,i)=>{const p=s.pts.filter((q,j,a)=>!j||Math.hypot(q[0]-a[j-1][0],q[1]-a[j-1][1])>.0015);if(p.length>1)(s.t=='lift'?D:L).push(p.map(q=>V(q,s.t=='lift')));const q=p[0],e=el('div',i+1+'');e.className='wp';$('labs').append(e);W.pins.push({e,x:q[0],z:q[1],y:V(q,0).y,i})});
 const z=W.r.steps.at(-1).pts.at(-1),e=el('div');e.className='wp fin';e.append(badge({t:'end'}));$('labs').append(e);W.pins.push({e,x:z[0],z:z[1],y:V(z,0).y,i:99});
 const add=(A,c,w)=>{if(A.length)W.art.push(fat(A.map(l=>l.map(q=>({...q,c:wh}))),{w:w+4.5,op:.95,z:12,lift:.006,mx:1.3}),fat(A.map(l=>l.map(q=>({...q,c}))),{w,op:1,z:13,lift:.008,mx:1.3}),arrows(A.map(l=>l.map(q=>({...q,c}))),{sz:w+1,gap:64,z:14,lift:.009,mx:1.3}))};add(L,vi,7);add(D,ye,5);next()}
const mins=s=>s<50?'under 1 min':Math.max(1,Math.round(s/60))+' min',dist0=m=>m<950?Math.max(10,Math.round(m/10)*10)+' m':(m/1000).toFixed(1)+' km',HUE=['Beginner piste','Blue','Red','Black','Ungroomed'];
const stepName=s=>s.t=='run'?title(s.r)||HUE[s.r.d]+' piste':s.line?.name||LK[s.line?.k];
function stepText(s,i){if(s.t=='run')return['Ski '+stepName(s),HUE[s.r.d]+' · '+dist0(s.len)+' · '+(s.down>=5?Math.round(s.down)+' m down':'flat')];if(s.t=='lift')return[(s.ride?'Stay on ':'Take ')+stepName(s),LK[s.line.k]+' · '+(s.up<0?Math.round(-s.up)+' m down':Math.round(s.up)+' m up')+' · '+mins(s.time)];const n=W.r?.steps[i+1];return['Go to '+(n?stepName(n):W.to.t=='valley'?'the valley':W.to.n),dist0(s.len)+' on foot · '+mins(s.time)]}
const endText=()=>[W.to.t=='valley'?'You are in the valley':W.to.n,W.to.t=='run'?'You are there, at the top of the piste':W.to.t=='lift'?'You are there, at the lift':'You are there'];
function lookAt(i){me.unfollow();const s=W.r.steps[i];if(!s){const p=W.r.steps.at(-1)?.pts.at(-1);if(p)fly({x:p[0],z:p[1],d:.7,pol:.95,yaw:F.yaw});return}const p=s.pts[0],k=s.pts.at(-1);fly({x:(p[0]+k[0])/2,z:(p[1]+k[1])/2,d:clamp(Math.hypot(p[0]-k[0],p[1]-k[1])*1.5+.35,.5,6),pol:.9,yaw:Math.atan2(p[0]-k[0],p[1]-k[1])})}
const chip=(q,t,f)=>{const e=el('button');e.append(badge(q),el('span',t));e.onclick=f;return e};
function routePanel(){if(tab!='rte')return;const r=W.r,T=W.to,n=r?r.steps.length:0;$('rask').hidden=!!T||!!MT.p;$('rres').hidden=!T&&!MT.p;$('mbtn').hidden=$('mfd').hidden=true;$('mnote').textContent='';if(MT.p)return meetPanel();levels($('rlv1'));
 if(!T){const c=$('rch');c.textContent='';const z=me.on&&me.to?zoneAt(me.to.x,me.to.z):zi;c.append(chip({t:'down'},'Down to the valley',()=>setEnd('to',{t:'valley',n:'the valley',zone:z})),chip({t:'car'},CAR.at?'Go to car':'Set my car',carGo),chip({t:'food',k:0},'Food',()=>foodList(0)),chip({t:'food',k:1},'Bars',()=>foodList(1)));for(const p of G.people.filter(p=>live(p)&&p.x!=null&&p.id!=G.me?.id).slice(0,5)){c.append(chip({t:'who',p},p.name,()=>setEnd('to',{t:'who',n:p.name,s:'',zone:null,x:p.x,z:p.z,p})))}for(const d of ls.get('dest')||[]){const q=spots().find(q=>q.t==d.t&&q.n==d.n&&q.zone==d.z);if(q)c.append(chip(q,q.n,()=>setEnd('to',q)))}return size()}
 $('rt2').textContent=T.t=='meet'?'Meet '+(byId(T.o)?.name||'')+' at '+T.n:'To '+T.n;$('rsum').textContent=r?(r.time<60?'You are already there':'About '+mins(r.time)+' · '+(r.lifts?r.lifts+(r.lifts==1?' lift':' lifts'):'no lifts')+' · '+dist0(r.ski)+' skiing'):W.msg;
 $('rf').textContent=W.from?'From '+W.from.n:W.auto?(r?.first?(W.bus?'No piste gets you there. Take the ski bus or car to '+(r.first.name||'the first lift')+', then start.':'Starts at '+(r.first.name||'the first lift')+', because you are not on the slopes yet.'):'From the valley'):'From where you are';$('rfb').hidden=W.wait||T.t=='meet'&&!W.auto;$('rfb').className=W.auto&&r?'warn':'';
 $('rneed').hidden=!W.need;$('rneed').textContent='Allow '+LEVEL[W.need||2]+' pistes';levels($('rlv2'));$('rlv2').hidden=!T;$('rcard').hidden=$('ropt').hidden=!r||!n;if(T.t=='food'){const q=$('mnote');q.textContent='Opening hours are not known. ';if(T.ph){const a=el('a','Call first');a.href='tel:'+T.ph;q.append(a)}}if(T.t=='meet'){const p=byId(T.o),m=MT.list.find(m=>m.id==T.id);if(p)$('mnote').textContent=(m?.status=='yes'?'':'Waiting for '+p.name+' to answer. ')+(MT.r2?p.name+(MT.r2.time<60?' is there.':' is about '+mins(MT.r2.time)+' away.'):'')}if(!r)return size();
 const i=clamp(W.v??W.cur,0,n),s=r.steps[i],[a,c]=s?stepText(s,i):endText(),b=$('rbd');b.textContent='';b.append(badge(s?s.t=='run'?{t:'run',r:s.r}:{t:s.t}:{t:'end'}));const here=me.on&&!W.from&&!W.auto&&i==W.cur;$('rtx').textContent=a;$('rsb').textContent=here&&s&&W.left!=null?dist0(W.left)+' left · '+c.split(' · ').filter((q,j)=>s.t=='run'?j!=1:j==0).join(' · '):c;const nx=r.steps[i+1];$('rth').textContent=s?'Then '+(nx?(t=>t[0].toLowerCase()+t.slice(1))(stepText(nx,i+1)[0]):'you are there'):'';
 $('rct').textContent=here?'Now':s?'Step '+(i+1)+' of '+n:'End';$('rnow').className=here?'here':'';$('rpv').disabled=i<1;$('rnx').disabled=i>=n;
 const l=$('rstp');l.hidden=!W.all2;$('rall').setAttribute('aria-expanded',!!W.all2);$('rall').textContent=W.all2?'Hide steps':'All '+n+(n==1?' step':' steps');l.textContent='';if(W.all2){r.steps.forEach((s,k)=>{const[a,c]=stepText(s,k),e=el('button'),d=el('div');d.append(el('b',a),el('small',c));e.append(badge(s.t=='run'?{t:'run',r:s.r}:{t:s.t}),d);e.className=k<W.cur?'done':k==i?'now':'';e.onclick=()=>{W.v=k;routePanel();lookAt(k)};l.append(e)});l.querySelector('.now')?.scrollIntoView({block:'nearest'})}next();size()}
function next(){const s=W.r?.steps[W.cur];$('grip').lastElementChild.textContent=s?stepText(s,W.cur)[0]:'Menu'}
// while you move: mark the step you are on, and find a new way after leaving the route
function onRoute(x,z){W.nogps=false;if(CAR.gps){CAR.gps=false;return carSet({x,z,n:'where you parked'})}if(FD.kind!=null&&W.edit&&!FD.timed&&!$('rq').value&&Date.now()-(FD.at||0)>4000){FD.at=Date.now();found()}if(MT.p){if(MT.wait)suggest();return}if(W.wait)return route(true);const r=W.r;if(!W.to||W.from)return;if(!r)return;if(W.auto){if(Date.now()-W.at>20000){W.at=Date.now();if(!planOf().go({x,z},target(W.to),W.max).err)route(true)}return}if(!r.steps.length)return;
 let b=1e9,k=W.cur,at=0,u0=0;r.steps.forEach((s,i)=>{for(let j=0;j<s.pts.length;j++){const p=s.pts[j],q=s.pts[j+1]||p,dx=q[0]-p[0],dz=q[1]-p[1],u=clamp(((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(p[0]+dx*u-x,p[1]+dz*u-z)+(i<W.cur?.05:0)+(i-W.cur)*.004;if(d<b){b=d;k=i;at=j;u0=u}}});
 if(b>.13){if(++W.off>=3&&Date.now()-W.at>15000){W.off=0;route(false);if(tab=='rte'&&W.r)hint('New route from where you are.')}return}
 W.off=0;const P=r.steps[k].pts;let m=0;for(let j=at;j<P.length-1;j++)m+=Math.hypot(P[j+1][0]-P[j][0],P[j+1][1]-P[j][1])*(j==at?1-u0:1);W.left=m*1000;const e=r.steps.at(-1).pts.at(-1);if(k==r.steps.length-1&&Math.hypot(e[0]-x,e[1]-z)<.05)k=r.steps.length;if(k!=W.cur){W.cur=k;W.v=null}if(tab=='rte'&&W.v==null)routePanel();else next()}
// where a tap lands on the mountain
function ground(x,y){hit(x,y);const o=ray.ray.origin,d=ray.ray.direction,N=220,st=Math.max(F.d*5,2)/N;let a=0;for(let i=1;i<=N;i++){const k=i*st;if(o.y+d.y*k<=H(o.x+d.x*k,o.z+d.z*k)){let lo=a,hi=k;for(let j=0;j<12;j++){const m=(lo+hi)/2;if(o.y+d.y*m<=H(o.x+d.x*m,o.z+d.z*m))hi=m;else lo=m}return{x:o.x+d.x*hi,z:o.z+d.z*hi}}a=k}return null}
function tapTo(x,y){if(tab!='rte'||W.to||W.edit||MT.p||CAR.pick)return;const g=ground(x,y);if(!g)return;const h=pick(x,y,coarse?26:16);let q;if(h){const p=ri(h.r,h.s);q={t:'pt',n:'this spot on '+title(h.r),zone:h.r.zone,x:p.x,z:p.z}}else{const T=planOf().near(g.x,g.z,1.2);if(!T)return hint('No piste or lift there. Tap closer to one.');q={t:'pt',n:'the place you tapped',zone:zoneAt(g.x,g.z),x:g.x,z:g.z}}setEnd('to',q)}
function pinsAt(w,b){const on=tab!='rep'&&tab!='day'&&tab!='rec';for(const p of W.pins){const[x,y,q]=scr(p.x,p.y,p.z),v=on&&q<1&&x>-20&&x<w+20&&y>50&&y<b+10&&(p.i==99||p.i>=W.cur);p.e.style.opacity=v?1:0;p.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`}for(const m of W.art)m.visible=on;for(const m of MT.art)m.visible=on}
function goTo(q){MT.p=null;leave();W.to=q;W.from=null;W.r=null;setTab('rte');$('rse').hidden=true;$('rma').hidden=false;route(true)}
$('rfb').onclick=()=>choosing('from');$('rtb').onclick=()=>choosing('to');$('rq').oninput=found;$('rcl').onclick=()=>{W.edit=null;$('rse').hidden=true;$('rma').hidden=false;size()};$('rx').onclick=()=>{const T=W.to;MT.p=null;MT.wait=false;leave();if(T?.t=='meet'){const m=MT.list.find(m=>m.id==T.id);if(m)answer(m,'done')}};
$('rneed').onclick=()=>setLevel(W.need);
$('rall').onclick=()=>{W.all2=!W.all2;routePanel()};$('rwh').onclick=whole;{const go=d=>{W.v=clamp((W.v??W.cur)+d,0,W.r.steps.length);const v=W.v;if(v==W.cur)W.v=null;routePanel();lookAt(v)};$('rpv').onclick=()=>go(-1);$('rnx').onclick=()=>go(1);$('rnow').onclick=()=>lookAt(W.v??W.cur)}
$('rgo').onclick=()=>{const r=sel;close(true);goTo({t:'run',n:title(r),s:'',zone:r.zone,x:r.x[0],z:r.z[0],r})};$('dgo').onclick=()=>{const p=G.people.find(q=>q.id==who);if(p)goTo({t:'who',n:p.name,s:'',zone:null,x:p.x,z:p.z,p})};

// ---------- meet in the middle ----------
// The place is a lift station both can reach, chosen so that both need about the same time.
const MT={list:[],hid:new Set(),seen:new Map(),art:[],p:null,opt:[],i:0,r2:null,beep:null};
const byId=id=>G.people.find(p=>p.id==id),toLL=(x,z)=>{const k=M.s*8192;return[Math.atan(Math.sinh(Math.PI*(1-2*(z/k+M.oy/8192))))*180/Math.PI,(x/k+M.ox/8192)*360-180]};
const myPos=()=>me.on&&me.p?{x:me.to.x,z:me.to.z}:null;
function setLevel(n){W.max=n;ls.set('max',n);if(G.me){const m=mine();if(m)m.level=n;rpc('ski_level',{p_code:G.code,p_me:G.me.id,p_level:n}).catch(()=>{})}if(MT.p)suggest();else if(W.to)route(true);else routePanel();meetCard()}
function levels(box){if(!box.children.length)for(const[n,t]of[[1,'Blue'],[2,'Red'],[3,'Black']]){const b=el('button'),d=el('i');b.type='button';for(let k=1;k<=n;k++){const c=el('i');c.style.background=DC[k];d.append(c)}b.append(d,n==1?'Blue only':'Up to '+t.toLowerCase());b.dataset.n=n;b.onclick=()=>setLevel(n);box.append(b)}for(const b of box.children)b.setAttribute('aria-pressed',+b.dataset.n==W.max)}
function meetStart(p){W.to=W.from=null;W.r=null;W.msg='';wipe();wipe2();MT.p=p;MT.opt=[];MT.err='';setTab('rte');$('rse').hidden=true;$('rma').hidden=false;suggest()}
function suggest(){const p=MT.p=byId(MT.p.id)||MT.p,a=myPos();wipe();wipe2();MT.opt=[];MT.i=0;MT.err='';if(!a){if(W.nogps){MT.err='Turn on location first, so I know where you are.';return routePanel()}MT.wait=true;MT.err='Finding where you are…';if(!me.on)me.start();me.follow=false;me.paint();clearTimeout(W.tm);W.tm=setTimeout(()=>{if(MT.wait&&MT.p){MT.wait=false;MT.err='Your location is not coming in. Go outside and try again.';routePanel()}},15000);return routePanel()}
 MT.wait=false;const r=planOf().meet(a,W.max,{x:p.x,z:p.z},p.level||2,MT.food?FD.all:null);if(r.err)MT.err=r.err=='me'?'You need to be on the slopes for this.':r.err=='them'?p.name+' is not on the slopes right now.':planOf().meet(a,3,{x:p.x,z:p.z},3).err?'Pistes and lifts do not connect you two. One of you needs the ski bus first.':'You cannot meet on these pistes only. Try harder ones, or ask '+p.name+' to.';else MT.opt=r.list;preview()}
function preview(){const o=MT.opt[MT.i];if(o){const P=planOf(),a=myPos(),to=o.n==null?{x:o.x,z:o.z}:{nodes:[o.n]},r=P.go(a,to,W.max),r2=P.go({x:MT.p.x,z:MT.p.z},to,MT.p.level||2);if(!r.err){W.r=r;W.cur=0;W.max0=W.max;drawRoute()}other(r2,MT.p);frame([...(r.steps||[]),...(r2.steps||[])])}routePanel()}
function frame(st){const a=st.flatMap(s=>s.pts);if(!a.length)return;me.unfollow();let b=[1e9,-1e9,1e9,-1e9];for(const p of a)b=[Math.min(b[0],p[0]),Math.max(b[1],p[0]),Math.min(b[2],p[1]),Math.max(b[3],p[1])];const z=zoneAt(a[0][0],a[0][1]);if(z!=zi)setZone(z);fly({x:(b[0]+b[1])/2,z:(b[2]+b[3])/2,d:clamp(Math.hypot(b[1]-b[0],b[3]-b[2])*1.55+.5,.7,24),pol:.75,yaw:F.yaw})}
function wipe2(){MT.art.forEach(kill);MT.art=[];MT.r2=null}
// the other person's way, in their own colour
function other(r,p){wipe2();if(!r||r.err||!r.steps.length){MT.r2=r&&!r.err?r:null;return}MT.r2=r;MT.stamp=stamp;MT.who=p;const c=col(PC[p.color%PC.length]),wh=col('#ffffff'),L=r.steps.map(s=>s.pts.filter((q,j,a)=>!j||Math.hypot(q[0]-a[j-1][0],q[1]-a[j-1][1])>.0015).map(q=>({x:q[0],y:Math.max(HD(q[0],q[1])?H(q[0],q[1]):q[2]/1e3*UP,s.t=='lift'?q[2]/1e3*UP:0)+(s.t=='lift'?.02:.007),z:q[1]}))).filter(l=>l.length>1);if(!L.length)return;MT.art=[fat(L.map(l=>l.map(q=>({...q,c:wh}))),{w:9,op:.95,z:10,lift:.006,mx:1.3}),fat(L.map(l=>l.map(q=>({...q,c}))),{w:5.5,op:1,z:11,lift:.007,mx:1.3})]}
async function ask2(){const o=MT.opt[MT.i],p=MT.p;if(!o||MT.busy)return;MT.busy=true;$('mask').textContent='Sending…';const[la,lo]=toLL(o.x,o.z);try{const s=await rpc('ski_meet',{p_code:G.code,p_me:G.me.id,p_to:p.id,p_lat:la,p_lon:lo,p_place:o.name});MT.busy=false;const m=s.meets.find(m=>m.a==G.me.id&&m.b==p.id&&m.status=='asked');if(m)MT.seen.set(m.id,'asked');MT.p=null;took(s);if(m)follow(m)}catch(e){MT.busy=false;hint(e.api?e.message:'No signal. Try again in a moment.');routePanel()}}
const place2=m=>{const[x,z]=toXZ(m.lat,m.lon);return{t:'meet',n:m.place,x,z,zone:zoneAt(x,z),id:m.id,o:m.a==G.me.id?m.b:m.a}};
function follow(m){MT.p=null;MT.hid.delete(m.id);W.to=place2(m);W.from=null;W.r=null;setTab('rte');$('rse').hidden=true;$('rma').hidden=false;theirs();route(true);if(W.r&&MT.r2)frame([...W.r.steps,...MT.r2.steps]);if(me.on)awake();meetCard()}
function theirs(){const T=W.to;if(T?.t!='meet')return;const p=byId(T.o);if(!p||p.x==null)return;const k=p.x+','+p.z+','+(p.level||2)+T.id;if(k==MT.k&&MT.r2)return;MT.k=k;let r=planOf().go({x:p.x,z:p.z},{x:T.x,z:T.z},p.level||2);if(r.err)r=planOf().go({x:p.x,z:p.z},{x:T.x,z:T.z},3);other(r.err?null:r,p)}
async function answer(m,st){MT.hid.add(m.id);if(st!='yes')meetCard();try{const s=await rpc('ski_meet_set',{p_code:G.code,p_me:G.me.id,p_id:m.id,p_status:st});MT.seen.set(m.id,st);took(s)}catch(e){MT.hid.delete(m.id);meetCard();hint('No signal. Try again in a moment.')}}
function meetNews(L){MT.list=(L||[]).filter(m=>G.me&&(m.a==G.me.id||m.b==G.me.id));for(const m of MT.list){const was=MT.seen.get(m.id),p=byId(m.a==G.me.id?m.b:m.a);if(!p)continue;if(was!=m.status){MT.seen.set(m.id,m.status);if(m.by!=G.me.id){if(m.status=='asked'&&nowS()-m.t<3600)ring2();if(was&&m.status=='yes'){ring2();hint(p.name+' is coming to meet you.')}if(was=='asked'&&m.status=='no'){ring2();hint(p.name+' cannot meet right now.')}if(was&&m.status=='done')hint('The meeting with '+p.name+' has ended.')}}
  if(W.to?.t=='meet'&&W.to.id==m.id&&(m.status=='no'||m.status=='done'))leave()}
 if(W.to?.t=='meet'){if(!MT.list.some(m=>m.id==W.to.id))leave();else{theirs();if(tab=='rte')routePanel()}}meetCard()}
function leave(){W.to=W.r=W.from=null;W.msg='';W.wait=false;clearTimeout(W.tm);wipe();wipe2();MT.k=null;if(tab!='rec')asleep();if(tab=='rte')routePanel()}
function ring2(){try{navigator.vibrate?.([200,100,200]);const c=MT.beep;if(!c)return;c.resume?.();[0,.22,.44].forEach((t,i)=>{const o=c.createOscillator(),g=c.createGain(),s=c.currentTime+t;o.frequency.value=[660,880,1100][i];g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(.35,s+.02);g.gain.exponentialRampToValueAtTime(.0001,s+.2);o.connect(g).connect(c.destination);o.start(s);o.stop(s+.21)})}catch{}}
addEventListener('pointerup',()=>{if(!MT.beep)try{MT.beep=new(window.AudioContext||window.webkitAudioContext)()}catch{MT.beep=null}else if(MT.beep.state=='suspended')MT.beep.resume?.()},{passive:true});
// the message on the other person's screen
function meetCard(){const b=$('mt'),m=G.me&&J.hidden&&MT.list.find(m=>!MT.hid.has(m.id)&&W.to?.id!=m.id&&(m.status=='yes'&&!W.to||m.status=='asked'&&m.b==G.me.id&&nowS()-m.t<3600));if(!m){b.hidden=true;return}const p=byId(m.a==G.me.id?m.b:m.a);if(!p){b.hidden=true;return}const T=place2(m),a=myPos();let t='';if(a){const r=planOf().go(a,{x:T.x,z:T.z},W.max);t=r.err?'':r.time<60?'You are there':'About '+mins(r.time)+' for you'}
 const f=$('mtf');f.textContent='';f.append(face(p));$('mtn').textContent=m.status=='asked'?p.name+' wants to meet you':'You are meeting '+p.name;$('mtp').textContent=[cap(m.place),t].filter(Boolean).join(' · ');levels($('mtl'));$('mtl').hidden=m.status!='asked';$('mty').textContent=m.status=='asked'?'Yes, show the way':'Show the way';$('mtx').textContent=m.status=='asked'?'Not now':'End';$('mty').onclick=()=>{if(m.status=='asked')answer(m,'yes');follow(m)};$('mtx').onclick=()=>answer(m,m.status=='asked'?'no':'done');b.hidden=false}
const cap=t=>t[0].toUpperCase()+t.slice(1);
$('mask').onclick=ask2;$('mfd').onclick=e=>{const f=e.target.dataset.f;if(f!=null){MT.food=f==1;suggest()}};$('moth').onclick=()=>{MT.i=(MT.i+1)%MT.opt.length;preview()};$('dme').onclick=()=>{const p=byId(who);if(p)meetStart(p)};
function meetPanel(){const p=MT.p,o=MT.opt[MT.i];$('rt2').textContent=o?'Meet '+p.name+' at '+o.name:'Meet '+p.name;$('rsum').textContent=o?'You '+mins(o.a)+' · '+p.name+' '+mins(o.b):MT.err;$('mnote').textContent=o&&!live(p)?p.name+' was last seen '+ago(p.at).toLowerCase()+', so this may be off.':'';$('mbtn').hidden=!o;$('mfd').hidden=!o&&!MT.food;for(const b of $('mfd').children)b.setAttribute('aria-pressed',(b.dataset.f==1)==!!MT.food);$('mask').textContent='Ask '+p.name+' to meet here';$('moth').hidden=MT.opt.length<2;$('rfb').hidden=$('rcard').hidden=$('ropt').hidden=$('rneed').hidden=true;$('rstp').hidden=true;$('rlv2').hidden=false;levels($('rlv2'));size()}

// ---------- stars for food and bars ----------
// Everyone in the group sees them. A rating given without signal waits on the phone and is sent later.
const RT={m:new Map(),at:0,wait:{},busy:false,again:false};
const rkey=q=>q.n+'|'+q.x.toFixed(2)+'|'+q.z.toFixed(2),rated=q=>[...(RT.m.get(rkey(q))||[])],avgOf=q=>{const a=rated(q);return a.length?(a.reduce((s,r)=>s+r[1],0)/a.length).toFixed(1):''};
const starOf=q=>{const a=avgOf(q);return a?'★ '+a+' · ':''},pinName=q=>{const a=avgOf(q);return a?q.n+' ★'+a:q.n};
function rateTake(L){const m=new Map(),put=(k,p,s)=>{if(!m.has(k))m.set(k,new Map());s?m.get(k).set(p,s):m.get(k).delete(p)};for(const[k,p,s]of L)put(k,p,s);if(G.me)for(const k in RT.wait)put(k,G.me.id,RT.wait[k]);RT.m=m;RT.list=L;ratePaint();for(const[q,e]of FD.show)e.lastChild.textContent=pinName(q)}
function rateStart(){RT.at=0;RT.wait=ls.get('rate.'+G.me.id)||{};rateTake(ls.get('rates.'+G.code)||[]);rateLoad()}
async function rateLoad(){if(!G.me)return;if(RT.busy){RT.again=true;return}RT.busy=true;RT.at=Date.now();const id=G.me.id,code=G.code,w=RT.wait,keep=()=>ls.set('rate.'+id,Object.keys(w).length?w:null);
 try{for(const k of Object.keys(w)){const v=w[k];try{await rpc('ski_rate',{p_code:code,p_me:id,p_place:k,p_stars:v})}catch(e){if(!e.api)throw e;if(w==RT.wait)hint('This rating could not be saved.')}if(w[k]===v)delete w[k];keep()}
  const L=await rpc('ski_ratings_of',{p_code:code});ls.set('rates.'+code,L);if(G.me?.id==id&&G.code==code)rateTake(L)}catch(e){}
 RT.busy=false;if(RT.again){RT.again=false;rateLoad()}}
function rateSet(s){const q=FD.cur;if(!q||!G.me)return;const k=rkey(q),was=RT.m.get(k)?.get(G.me.id);RT.wait[k]=was==s?0:s;ls.set('rate.'+G.me.id,RT.wait);rateTake(RT.list||[]);rateLoad()}
function ratePaint(){const q=FD.cur;if(!q||q.t!='food'||!G.me)return;const a=rated(q),my=a.find(r=>r[0]==G.me.id)?.[1]||0,av=avgOf(q),n=my||Math.round(av||0);$('fsr').classList.toggle('avg',!my);for(const b of $('fsr').children){b.classList.toggle('on',b.dataset.s<=n);b.setAttribute('aria-pressed',b.dataset.s==my)}
 $('fsa').textContent=a.length?'★ '+av+' · '+a.sort((x,y)=>(y[0]==G.me.id)-(x[0]==G.me.id)).map(([p,s])=>(p==G.me.id?'You':byId(p)?.name||'Someone')+' '+s).join(', ')+(my?'':'. Tap to rate'):'No ratings yet. Tap a star to rate it for your group.'}
$('fsr').onclick=e=>{const b=e.target.closest('button');if(b)rateSet(+b.dataset.s)};

// ---------- food and bars ----------
const FD={all:[],on:ls.get('food')??true,pool:[],show:new Map(),kind:null,near:null,cur:null};
const FI=['<svg viewBox="0 0 24 24"><path d="M7 3v7M4 3v4a3 3 0 006 0V3M7 10v11M17 3c-2 1-3 4-3 7 0 2 1 3 3 3V3zM17 13v8"/></svg>','<svg viewBox="0 0 24 24"><path d="M6 6h9v13a2 2 0 01-2 2H8a2 2 0 01-2-2zM15 9h2a2 2 0 012 2v4a2 2 0 01-2 2h-2M9 10v7M12 10v7M6 6a3 3 0 013-3h4a2.500 2.500 0 012 3"/></svg>'];
fetch('food.json?v=1').then(r=>r.json()).then(L=>{FD.all=L.map(([n,k,x,z,h,zone,ph,web,near,lift])=>({t:'food',n,k,x,z,h,zone,ph,web,near,lift,s:['Food','Bar'][k]}));W.all=null}).catch(()=>{});
const foodBy=q=>/^\w{1,4}$/.test(q.near)?'by piste '+q.near:q.lift?'by the '+liftBy(q.zone,q.lift)+' lift':q.near?'by '+q.near.split(',')[0]:'';
function foodPins(w,b){const vis=FD.on&&tab!='rep'&&tab!='day'&&tab!='rec'&&F.d<9,near=F.d<1.8;if(lt%10==4){const keep=new Set();if(vis){const bx=boxes.slice(),lim=F.d*1.9+.8,L=[];for(const c of shown.keys())if(c.s)bx.push([c.s[0],c.s[1],34,28]);
   for(const q of FD.all){if(onlyZone!=null&&q.zone!=onlyZone||Math.abs(q.x-F.x)>lim||Math.abs(q.z-F.z)>lim)continue;const y=H(q.x,q.z)+.012,[x,v,o]=scr(q.x,y,q.z);if(o<1&&x>18&&x<w-(wide()?18:76)&&v>112&&v<b-16){q.p=[x,v];q.d2=(q.x-F.x)**2+(q.z-F.z)**2;L.push(q)}}
   L.sort((a,c)=>(FD.show.has(c)?1:0)*F.d*F.d*.3-c.d2-(FD.show.has(a)?1:0)*F.d*F.d*.3+a.d2);let n=0;for(const q of L){if(keep.size>=(wide()?34:18)||n>60)break;const[x,v]=q.p;let ok=null;for(const X of near?[Math.min(150,34+pinName(q).length*7.2),30]:[30]){for(const[a,c]of[[0,0],[0,-31],[0,31],[38,0],[-38,0]]){const g=x+a*(X>30?2:1),e=v+c;if(g<X/2+4||g>w-X/2-(wide()?4:62)||bx.some(k=>Math.abs(k[0]-g)<(k[2]+X)/2+2&&Math.abs(k[1]-e)<(k[3]+28)/2+1))continue;ok=[g-x,e-v,X];break}if(ok)break}if(!ok)continue;n++;if(!clear(q.x,H(q.x,q.z)+.02,q.z))continue;q.o=ok;bx.push([x+ok[0],v+ok[1],ok[2],28]);keep.add(q)}}
   for(const[q,e]of[...FD.show])if(!keep.has(q)){e.style.opacity=0;FD.pool.push(e);FD.show.delete(q)}
   for(const q of keep)if(!FD.show.has(q)){const e=FD.pool.pop()||$('labs').appendChild(el('div'));e.className='fp k'+q.k;e.innerHTML=FI[q.k];e.append(el('span',pinName(q)));FD.show.set(q,e)}}
 for(const[q,e]of FD.show){const[x,y,o]=scr(q.x,H(q.x,q.z)+.012,q.z);e.classList.toggle('n',q.o[2]>30);e.style.opacity=vis&&o<1&&y<b-10?1:0;e.style.transform=`translate(${(x+q.o[0]).toFixed(1)}px,${(y+q.o[1]).toFixed(1)}px) translate(-50%,-50%)`}}
const foodAt=(x,y)=>{for(const[q,e]of FD.show){if(e.style.opacity=='0')continue;const r=e.getBoundingClientRect();if(x>r.left-6&&x<r.right+6&&y>r.top-6&&y<r.bottom+6)return q}};
function foodCard(q){FD.cur=q;$('fcm').hidden=$('fcr').hidden=true;$('fcs').hidden=false;$('fcg').textContent='Route here';$('fci').innerHTML=FI[q.k];$('fci').className='bdg food k'+q.k;$('fcn').textContent=q.n;let t='';const a=myPos();if(a){const r=planOf().go(a,{x:q.x,z:q.z},W.max);if(!r.err)t=r.time<60?'You are here':'About '+mins(r.time)+' from you'}$('fcp').textContent=[q.s,fmt(q.h)+' m',foodBy(q),t].filter(Boolean).join(' · ');$('fct').hidden=!q.ph;if(q.ph)$('fct').href='tel:'+q.ph;$('fcw').hidden=!q.web;if(q.web)$('fcw').href=q.web;$('fst').hidden=!G.me;ratePaint();if(Date.now()-RT.at>1500)rateLoad();$('fc').hidden=false}
const liftSpot=l=>{const a=l[3][0],b=l[3][l[3].length-1],p=a[2]<=b[2]?a:b;return{t:'lift',n:l[1],s:LK[l[2]],ref:l.r,zone:l[0],x:p[0],z:p[1],i:M.lifts.indexOf(l)}};
function liftCard(l){const q=FD.cur=liftSpot(l),a=myPos(),h=l[3].map(p=>p[2]*1e3),lo=Math.min(...h),hi=Math.max(...h);$('fci').className='bdg lift';$('fci').innerHTML='';if(l.r)$('fci').textContent=l.r;else $('fci').append(...badge(q).childNodes);$('fcn').textContent=l.n;let t='';if(a){const r=planOf().go(a,{x:q.x,z:q.z},W.max);if(!r.err)t=r.time<60?'You are here':'About '+mins(r.time)+' from you'}$('fcp').textContent=[LK[l[2]],fmt(lo)+' to '+fmt(hi)+' m',t].filter(Boolean).join(' · ');$('fct').hidden=$('fcw').hidden=$('fcs').hidden=$('fst').hidden=$('fcm').hidden=$('fcr').hidden=true;$('fcg').textContent='Route here';$('fc').hidden=false}
$('fcx').onclick=()=>$('fc').hidden=true;$('fcg').onclick=()=>{$('fc').hidden=true;goTo(FD.cur)};
$('fon').checked=FD.on;$('fon').onchange=()=>{FD.on=$('fon').checked;ls.set('food',FD.on)};
// nearest first, by real travel time when the phone knows where it is
function foodNear(k){const a=myPos();let L=null;if(a){const s=planOf().go(a,null,W.max,true);if(!s.err)L=FD.all.filter(q=>q.k==k).map(q=>({q,m:planOf().times(s.D,q.x,q.z)})).filter(o=>o.m<1e17).sort((p,r)=>p.m-r.m).slice(0,40).map(({q,m})=>({...q,s:starOf(q)+mins(m)+' · '+fmt(q.h)+' m'+(foodBy(q)?' · '+foodBy(q):'')}))}
 FD.timed=!!L?.length;return L?.length?L:FD.all.filter(q=>q.k==k&&q.zone==zi).map(q=>({...q,s:starOf(q)+fmt(q.h)+' m'+(foodBy(q)?' · '+foodBy(q):'')}))}
function foodList(k){if(!me.on&&!W.nogps){me.start();me.follow=false;me.paint()}FD.kind=k;choosing('to',true);$('rq').placeholder=k?'Search a bar':'Search food'}

// ---------- my car ----------
const CAR={at:null,lots:[],pick:false,e:null};
const CI='<svg viewBox="0 0 24 24"><path d="M4 16v-4l2-5.500A2 2 0 018 5h8a2 2 0 012 1.500L20 12v4M4 12h16M3 16h18v3H3zM7 14h.01M17 14h.01"/></svg>';
fetch('park.json?v=1').then(r=>r.json()).then(L=>{CAR.lots=L.map(([n,x,z,zone,lift,d])=>({t:'park',n:n||'Parking by '+lift,x,z,zone,get s(){return d+' m from '+liftBy(zone,lift)}}))}).catch(()=>{});
function carLoad(){const id=G.me?.id;if(!id)return;CAR.at=ls.get('car.'+id);if(CAR.at?.wait)return carSend();rpc('ski_my_car',{p_code:G.code,p_me:id}).then(c=>{if(G.me?.id!=id||ls.get('car.'+id)?.wait)return;if(c){const[x,z]=toXZ(c.lat,c.lon);CAR.at={x,z,n:c.n}}else CAR.at=null;ls.set('car.'+id,CAR.at);if(tab=='rte')routePanel()}).catch(()=>{})}
function carSend(){const id=G.me?.id,c=CAR.at||ls.get('car.'+id);if(!id)return;const[la,lo]=c&&c.x!=null?toLL(c.x,c.z):[null,null];rpc('ski_car',{p_code:G.code,p_me:id,p_lat:la,p_lon:lo,p_name:c?.n||null}).then(()=>{const v=ls.get('car.'+id);if(v?.wait){delete v.wait;ls.set('car.'+id,v.x!=null?v:null)}}).catch(()=>{})}
function carSet(q){CAR.pick=false;$('cpk').hidden=true;W.edit=null;$('rq').blur();$('rse').hidden=true;$('rma').hidden=false;CAR.at=q?{x:q.x,z:q.z,n:q.n}:null;ls.set('car.'+G.me?.id,q?{...CAR.at,wait:1}:{wait:1});carSend();if(q){hint('Car saved: '+q.n+'.');fly({x:q.x,z:q.z,d:1.3,pol:.85,yaw:F.yaw});setTimeout(()=>carCard(),300)}else{$('fc').hidden=true;hint('Car removed from the map.')}if(tab=='rte')routePanel()}
function carPick(){$('fc').hidden=true;if(tab!='rte')setTab('rte');W.edit='car';$('rse').hidden=false;$('rma').hidden=true;$('rq').value='';$('rq').placeholder='Search a parking place';found();size()}
function carRows(b,v){if(!v){b.append(row({t:'me',n:'I am at my car now',s:'Uses GPS'},()=>{const a=myPos();if(a)return carSet({...a,n:'where you parked'});CAR.gps=true;if(!me.on)me.start();me.follow=false;me.paint();hint('Finding where you are…')}));b.append(row({t:'pt',n:'Tap the place on the map',s:'For any other parking'},()=>{CAR.pick=true;W.edit=null;$('rse').hidden=true;$('rma').hidden=false;fold(true);$('cpk').hidden=false}))}
 const a=myPos(),z=a?zoneAt(a.x,a.z):zi,q=plain(v),L=CAR.lots.filter(p=>q?plain(p.n+' '+p.s).includes(q):p.zone==z);if(q)L.sort((p,r)=>(p.zone!=z)-(r.zone!=z));else if(a)L.sort((p,r)=>Math.min(9,Math.hypot(p.x-a.x,p.z-a.z)|0)-Math.min(9,Math.hypot(r.x-a.x,r.z-a.z)|0));for(const p of L.slice(0,40))b.append(row(p,()=>carSet(p)));if(!L.length)b.append(el('p','No parking found. Tap the place on the map instead.'))}
const carTo=()=>({t:'car',n:'your car',zone:zoneAt(CAR.at.x,CAR.at.z),x:CAR.at.x,z:CAR.at.z});
function carGo(){if(CAR.at)goTo(carTo());else carPick()}
function carCard(){if(!CAR.at)return;FD.cur=carTo();$('fci').innerHTML=CI;$('fci').className='bdg car';$('fcn').textContent='Your car';let t='';const a=myPos();if(a){const r=planOf().go(a,{x:CAR.at.x,z:CAR.at.z},W.max);if(!r.err)t=r.time<60?'You are here':'About '+mins(r.time)+' from you'}$('fcp').textContent=[cap(CAR.at.n),t].filter(Boolean).join(' · ');$('fct').hidden=$('fcw').hidden=$('fcs').hidden=$('fst').hidden=true;$('fcm').hidden=$('fcr').hidden=false;$('fcg').textContent='Go to car';$('fc').hidden=false}
$('fcm').onclick=carPick;$('fcr').onclick=()=>carSet(null);$('cbt').onclick=()=>{if(!CAR.at)return carPick();fly({x:CAR.at.x,z:CAR.at.z,d:1.3,pol:.85,yaw:F.yaw});carCard()};$('cpx').onclick=()=>{CAR.pick=false;$('cpk').hidden=true;fold(false)};
function carPin(w,b){let e=CAR.e;if(!CAR.at){if(e)e.style.opacity=0;return}if(!e){e=CAR.e=$('labs').appendChild(el('div'));e.className='carp';e.innerHTML=CI;e.append(el('span','Your car'))}const y=H(CAR.at.x,CAR.at.z)+.01,[x,v,q]=scr(CAR.at.x,y,CAR.at.z),on=tab!='rec'&&tab!='rep'&&q<1&&x>-10&&x<w+10&&v>70&&v<b+8;CAR.on=on;CAR.s=[x,v-24];e.style.opacity=on?1:0;e.style.transform=`translate(${x.toFixed(1)}px,${v.toFixed(1)}px) translate(-50%,-100%)`}
const carAt=(x,y)=>CAR.at&&CAR.on&&Math.abs(x-CAR.s[0])<52&&Math.abs(y-CAR.s[1])<24;

// ---------- gestures ----------
const pts=new Map(),gl=$('gl');let pin=null,tap=0,vt=0,turn=false,ski=false;const zoom=f=>dist=clamp(dist*f,.3,2.2),free=()=>tab!='rep'||mode=='free';
gl.oncontextmenu=e=>e.preventDefault();
gl.onpointerdown=e=>{gl.setPointerCapture(e.pointerId);const x=e.clientX,y=e.clientY;pts.set(e.pointerId,[x,y,x,y]);drag=pts.size;pin=null;turn=e.button==2||e.shiftKey||e.ctrlKey;F.vx=F.vz=0;F.g=null;vt=performance.now();ski=false;if(riding){riding=false;$('ride').innerHTML=ICON.play}
 if(sel&&pts.size==1&&!turn){const p=pin2.position,q=scr(p.x,p.y,p.z),b=along(x,y);if(q[2]<1&&Math.hypot(q[0]-x,q[1]-y)<34||b&&b.q<20)ski=true}};
gl.onpointermove=e=>{const o=pts.get(e.pointerId);if(!o)return;const x=e.clientX,y=e.clientY,fr=free();
 if(pts.size==1){const dx=x-o[0],dy=y-o[1];
  if(ski){const b=along(x,y);if(b&&b.q<140){scrub(b.s);keep()}}
  else if(!fr){az-=dx*.006;pol=clamp(pol-dy*.005,.25,1.42)}
  else if(turn){F.yaw-=dx*.006;F.pol-=dy*.005}
  else{me.unfollow();const a=hit(o[0],o[1]),b=hit(x,y);let mx=a.x-b.x,mz=a.z-b.z;const L=Math.hypot(mx,mz),m=F.d*.5;if(L>m){mx*=m/L;mz*=m/L}F.x+=mx;F.z+=mz;const n=performance.now(),dt=Math.max(8,n-vt)/1000;vt=n;F.vx=F.vx*.6+mx/dt*.4;F.vz=F.vz*.6+mz/dt*.4;cam.position.x+=mx;cam.position.z+=mz;cam.updateMatrixWorld()}}
 o[0]=x;o[1]=y;
 if(pts.size==2){ski=false;const[a,b]=[...pts.values()],q={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,a:Math.atan2(b[1]-a[1],b[0]-a[0]),x:(a[0]+b[0])/2,y:(a[1]+b[1])/2};
  if(pin){if(!fr)zoom(pin.d/q.d);else{zoomAt(pin.d/q.d,q.x,q.y);F.yaw+=ang(q.a-pin.a);F.pol-=(q.y-pin.y)*.0045;F.vx=F.vz=0;const u=hit(pin.x,q.y),w=hit(q.x,q.y);F.x+=u.x-w.x;F.z+=u.z-w.z}}pin=q}};
gl.onpointerup=gl.onpointercancel=e=>{const o=pts.get(e.pointerId);pts.delete(e.pointerId);drag=pts.size;pin=null;if(performance.now()-vt>70)F.vx=F.vz=0;
 if(e.type=='pointerup'&&o&&!drag&&!turn&&Math.hypot(e.clientX-o[2],e.clientY-o[3])<9){const x=e.clientX,y=e.clientY,n=performance.now();if(n-tap<320&&free()){clearTimeout(W.tap);zoomAt(.45,x,y,1);tap=0;return}tap=n;if(F.d>45)return;
  if(ski){const b=along(x,y);if(b&&b.q<24){scrub(b.s);return}}if(CAR.pick){clearTimeout(W.tap);const g=ground(x,y);if(g){fold(false);carSet({...g,n:'the place you tapped'})}return}if(carAt(x,y)){clearTimeout(W.tap);carCard();return}const fa=foodAt(x,y);if(fa){clearTimeout(W.tap);foodCard(fa);return}$('fc').hidden=true;const g=signAt(x,y);if(g?.l){clearTimeout(W.tap);if(tab=='rte'&&!W.to&&!sel&&!MT.p)setEnd('to',liftSpot(g.l));else liftCard(g.l);return}const h=g?{r:g.r,s:g.r.len*.5}:pick(x,y,coarse?26:16);clearTimeout(W.tap);if(tab=='rte'&&!W.to&&!sel&&!MT.p){if(g)setEnd('to',{t:'run',n:title(g.r),s:'',zone:g.r.zone,x:g.r.x[0],z:g.r.z[0],r:g.r});else W.tap=setTimeout(()=>tapTo(x,y),330)}else if(h){if(h.r==sel)scrub(h.s);else choose(h.r,h.s)}}ski=false};
gl.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(clamp(e.deltaY,-120,120)*.0022);free()?zoomAt(f,e.clientX,e.clientY):zoom(f)},{passive:false});
addEventListener('keydown',e=>{if(e.key=='Escape'&&sel)return close();if(!free()||!$('ask').hidden||!J.hidden||/SELECT|INPUT/.test(e.target.tagName)||e.metaKey||e.ctrlKey)return;const k=e.key.toLowerCase(),s=F.d*1.6,m={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]}[k];
 if(m){me.unfollow();const c=Math.cos(F.yaw),n=Math.sin(F.yaw);F.g=null;F.vx=(m[0]*c+m[1]*n)*s;F.vz=(-m[0]*n+m[1]*c)*s}else if(k=='+'||k=='=')zoomAt(.7,null,0,1);else if(k=='-')zoomAt(1.4,null,0,1);else if(k=='q')goal({yaw:F.yaw+.4});else if(k=='e')goal({yaw:F.yaw-.4});else return;e.preventDefault()});

// ---------- loop ----------
let pt=0,frames=0,lastH=0,slow=0,cnt=0,cs=0;
function step(dt){if(tab=='rep'&&play&&!pc.matches(':active')){t+=dt*rate;const s=segAt(t);if(t<T[s.a][0]){t=T[s.a][0];head=null}if(t>=t1){t=t1;play=false;ui()}}if(tab=='rep'&&mode=='over'&&!drag&&!calm)az+=dt*.02;if(riding&&sel)rideStep(dt)}
function draw(dt){clk+=dt;U.t.value=T?t:0;frames++;if(tab=='rec'){read();return}
 camera(dt);if(uploads.length)uploads.shift()();if(frames%10==1)stream();if(frames%10==5)zonesNear();
 if(!uploads.length&&stamp!=cs&&frames%40==0){cs=stamp;if(sel&&glowStamp!=stamp){shine();scrub(sp)}if(art.length&&artStamp!=stamp)dayLines();if(W.art.length&&W.stamp!=stamp)drawRoute();if(MT.art.length&&MT.stamp!=stamp)other(MT.r2,MT.who)}
 thin();ticks.forEach(f=>f(clk));if(!window.__skip)R.render(scene,cam);labels();read();if(tab=='rep'&&(frames%3==0||!play))prof()}
function loop(n){const raw=n-pt,dt=Math.min(.06,raw/1000||0);pt=n;if(raw<400&&clk>5&&tab!='rec'&&!busy&&!uploads.length){slow+=raw;if(++cnt==90){if(slow/90>30&&Q<2){Q++;size()}slow=cnt=0}}step(dt);draw(dt);if(!window.__stop)requestAnimationFrame(loop)}
window.__app={me,signs,shown,liftCard,rateLoad,rpc,groups,CAR,FD,foodCard,MT,meetStart,W,find,setEnd,ground,G,person,openDay,analyze,sync,get tab(){return tab},F,hit,pick,choose,scrub,goZone,fly,draw,step,setTab,toMode,close,RUN:()=>RUN,get sel(){return sel},get sp(){return sp},set t(v){t=v},set first(v){first=v},get T(){return T},get S(){return S},scr,stream,ride(){riding=true}};
addEventListener('resize',size);addEventListener('scroll',()=>{if(scrollY)scrollTo(0,0)});if(navigator.standalone===true){for(const t of[300,1200])setTimeout(size,t);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(size,250)})}new ResizeObserver(()=>{const h=$('sheet').offsetHeight;if(h!=lastH){lastH=h;size()}}).observe($('sheet'));new ResizeObserver(()=>{if(gl.clientHeight!=vh)size()}).observe(gl);
Promise.all([LREF,buildBase()]).then(([R])=>{liftNames(R);zones();labels0();signs0();setZone(0);show();goZone(0,true);startGroup();document.fonts?.ready.then(()=>{prof();size()});$('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);hint(HOW);window.__ready=1;if(app&&!me.on)me.start();requestAnimationFrame(loop)}).catch(e=>{$('lt').textContent='The 3D map could not start on this device.';console.error(e)});
}
