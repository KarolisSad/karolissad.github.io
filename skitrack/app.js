// The app: camera, gestures, ski area list, piste profile, day replay.
{
const C=['#2ec4ff','#21d07a','#ffd21f','#ff8a1f','#ff2e4d'],LIM=[15,30,45,60];        // speed colours, km/h
const SL=[.12,.22,.32,.45],SC=['#2ec4ff','#21d07a','#ffd21f','#ff8a1f','#ff2e4d'];      // steepness colours
const bk=(k,L=LIM)=>{let i=0;while(i<4&&k>=L[i])i++;return i};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,wide=()=>innerWidth>=900;
const hm=t=>{t=Math.floor(t);return String(t/3600|0).padStart(2,'0')+':'+String((t/60|0)%60).padStart(2,'0')},fmt=n=>Math.round(n).toLocaleString('en');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ang=a=>Math.atan2(Math.sin(a),Math.cos(a)),el=(t,x)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;return e};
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
 start(){me.on=me.follow=true;me.fresh=true;me.paint();$('you').hidden=false;$('you').textContent='Finding you…';if(app)app.postMessage('start');
  else if(!navigator.geolocation)me.blocked();else me.id=navigator.geolocation.watchPosition(g=>{const c=g.coords;skiLocation(c.latitude,c.longitude,c.altitude,c.speed,c.heading,c.accuracy,g.timestamp)},e=>{if(e.code==1)me.blocked();else if(!me.p)$('you').textContent='No GPS signal yet. Go outside.'},{enableHighAccuracy:true,maximumAge:1000,timeout:20000})},
 stop(){me.on=me.follow=false;me.p=me.to=me.last=null;dot.visible=ring.visible=false;$('you').hidden=true;if(app)app.postMessage('stop');else if(me.id!=null)navigator.geolocation.clearWatch(me.id);me.id=null;me.paint()},
 blocked(){me.stop();$('aw').textContent=top===self?'Allow location for this site in your browser settings, then try again. Or paste your coordinates, for example from Google Maps.':'This preview is not allowed to read your location. It works in the SkiTrack app. Here you can paste your coordinates, for example from Google Maps, to see that spot once.';$('ask').hidden=false;$('co').focus()}};
const ring=new THREE.Mesh(new THREE.RingGeometry(.93,1,72).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#1f7dff',transparent:true,opacity:.55,depthTest:false,fog:false,side:2}));ring.renderOrder=17;ring.visible=false;scene.add(ring);
const nearPiste=(x,z)=>{let b=null;for(const r of RUN){const q=r.box;if(x<q[0]-.04||x>q[2]+.04||z<q[1]-.04||z>q[3]+.04)continue;for(let i=0;i<r.N;i++){const d=Math.hypot(r.x[i]-x,r.z[i]-z)+(r.d==4?.012:0);if(d<.035&&(!b||d<b.d))b={d,r,s:i*r.step}}}return b};
window.skiLocation=(lat,lon,alt,speed,heading,acc,time,once)=>{if(!me.on&&!once)return;const k=M.s*8192,m=v=>Math.asinh(Math.tan(v*Math.PI/180))/Math.PI,x=((lon+180)/360-M.ox/8192)*k,z=((1-m(lat))/2-M.oy/8192)*k;
 if(x<-100||x>108||z<-56||z>56){$('you').hidden=false;$('you').textContent='You are outside this map.';me.follow=false;me.p=null;dot.visible=ring.visible=false;me.paint();return}
 const n=time||Date.now(),l=me.last;if(speed==null||speed<0)speed=l&&n>l.n+400?Math.hypot(x-l.x,z-l.z)*1e6/(n-l.n):0;if(speed>45)speed=0;if(speed*1000<.7*(acc||0)&&speed<.8)speed=0;me.last={x,z,n};me.to={x,z};me.acc=acc||0;if(!me.p){me.p={x,z}}
 dot.visible=true;if(me.fresh){me.fresh=false;let bz=0,bd=1e9;M.zones.forEach((q,i)=>{const d=Math.hypot(q.x-x,q.z-z)-q.r;if(d<bd){bd=d;bz=i}});if(tab!='map')setTab('map');close(true);if(bd<6)setZone(bz);fly({x,z,d:clamp(F.d,.5,1.3),pol:.95,yaw:F.yaw})}
 const p=nearPiste(x,z),y=$('you');if(p&&me.follow&&!sel&&tab=='map'&&p.r.zone!=zi)setZone(p.r.zone);y.hidden=false;y.textContent='';if(!once)y.append(el('b',Math.round(speed*3.6)+' km/h'),' · ');y.append((alt!=null?fmt(alt):fmt(H(x,z)/UP*1000))+' m');if(p)y.append(el('br'),title(p.r)+' · km '+(p.s/1000).toFixed(1)+' of '+(p.r.len/1000).toFixed(1));if(acc>40)y.append(el('br'),'Weak GPS, within '+Math.round(acc)+' m')};
ticks.push(()=>{if(!me.p||!me.to)return;const k=.09;me.p.x+=(me.to.x-me.p.x)*k;me.p.z+=(me.to.z-me.p.z)*k;const y=H(me.p.x,me.p.z);dot.position.set(me.p.x,y+.004,me.p.z);ring.position.set(me.p.x,y+.006,me.p.z);ring.visible=me.acc>12&&dot.visible;ring.scale.setScalar(Math.max(.001,me.acc/1000))});
$('loc').onclick=()=>{if(!me.on)me.start();else if(!me.follow){me.follow=true;me.paint();if(me.p)fly({x:me.p.x,z:me.p.z,d:clamp(F.d,.4,1.6),pol:.95,yaw:F.yaw})}else me.stop()};
$('ano').onclick=()=>$('ask').hidden=true;$('ask').firstElementChild.onsubmit=e=>{e.preventDefault();const v=($('co').value.match(/-?\d+(\.\d+)?/g)||[]).map(Number);if(v.length<2||Math.abs(v[0])>85||Math.abs(v[1])>180){$('aw').textContent='That is not a pair of coordinates. It should look like 47.4969, 12.4330.';return}$('ask').hidden=true;me.fresh=true;me.p=null;skiLocation(v[0],v[1],null,0,null,0,0,true)};

// ---------- replay path ----------
const at=x=>{let a=0,b=T.length-1;if(x<=T[0][0])b=1;else if(x>=T[b][0])a=b-1;else while(b-a>1){const m=a+b>>1;T[m][0]<=x?a=m:b=m}const p=T[a],q=T[b],f=clamp((x-p[0])/(q[0]-p[0]),0,1);return p.map((v,i)=>v+(q[i]-v)*f)};
const segAt=x=>S.find(s=>x>=T[s.a][0]&&x<=T[s.b][0])||S.find(s=>T[s.a][0]>x)||S[S.length-1];
let art=[],artStamp=-1;
function dayLines(){art.forEach(kill);art=[];artStamp=stamp;const sc=C.map(col),wh=col('#ffffff'),runs=[],ups=[];const V=(x,z,h,l)=>({x,y:(HD(x,z)?H(x,z):h/1e3*UP)+l,z});
 S.forEach(s=>{if(s.k!='R'){ups.push(T.slice(s.a,s.b+1).map(p=>Object.assign(V(p[1],p[2],p[3],.014),{t:p[0],c:wh})));return}
  const L=[];for(let i=s.a;i<s.b;i++){const a=T[i],b=T[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[1]-a[1],b[2]-a[2])/.012)),ca=sc[bk(a[4])],cb=sc[bk(b[4])];for(let j=0;j<n;j++){const f=j/n;L.push(Object.assign(V(a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+(b[3]-a[3])*f,.006),{t:a[0]+(b[0]-a[0])*f,c:ca.clone().lerp(cb,f)}))}}runs.push(L)});
 art=[fat(ups,{w:1.1,op:.7,cut:1,z:5}),fat(runs,{w:12,op:.4,soft:1,cut:1,z:6,lift:.005}),fat(runs,{w:4.4,op:1,cut:1,z:7,lift:.006}),fat(runs.map(r=>r.map(p=>({...p,c:wh}))),{w:1.1,op:.75,cut:1,z:8,lift:.007})]}
const clearDay=()=>{art.forEach(kill);art=[]};

// ---------- camera ----------
const clip=d=>{const n=clamp(d*.02,.0015,.6);if(Math.abs(n-cam.near)/n>.15){cam.near=n;cam.updateProjectionMatrix()}const f=Math.min(.03,.3/Math.max(d,4));U.fog.value=scene.fog.density=f};
function camera(dt){
 if(tab=='rep'){const p=at(t),s=segAt(t);orb.visible=true;orb.position.set(p[1],(HD(p[1],p[2])?H(p[1],p[2]):p[3]/1e3*UP)+(s.k=='R'?.006:.014),p[2]);
  if(mode!='free'){const fo=mode=='follow';let a;
   if(fo){const q=at(Math.min(t+22,T[s.b][0])),w=at(Math.max(t-10,T[s.a][0])),dx=q[1]-w[1],dz=q[2]-w[2];if(Math.hypot(dx,dz)>.012){const h=Math.atan2(dx,dz);head=head==null?h:head+ang(h-head)*(1-Math.exp(-dt*1.5))}a=(head||0)+Math.PI*(s.k=='R'?1:.22)+az;tgt.copy(orb.position);tgt.y+=.03}
   else{const z=M.zones[0];a=Math.PI*.985+az;tgt.set(z.x-.1,1.15*UP,z.z+.2)}
   const D0=fo?dist*.8:dist*6.6;pos.set(tgt.x+Math.sin(a)*Math.sin(pol)*D0,tgt.y+Math.cos(pol)*D0,tgt.z+Math.cos(a)*Math.sin(pol)*D0);pos.y=Math.max(pos.y,H(pos.x,pos.z)+.07);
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
function hit(x,y){ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,cam);const o=ray.ray.origin,d=ray.ray.direction;let k=d.y<-.02?(F.y-o.y)/d.y:1e9;k=Math.min(k,F.d*4);return{x:o.x+d.x*k,z:o.z+d.z*k}}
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
 const w=col('#ffffff'),o=col(DC[r.d]);glow=[fat([L.map(p=>({...p,c:w}))],{w:15,op:.95,z:8,lift:.005,mx:1.25}),fat([L.map(p=>({...p,c:o}))],{w:12,op:1,z:9,lift:.006,mx:1.25}),fat([L],{w:5,op:1,z:10,lift:.007,mx:1.25})]}
function choose(r,s,go){me.unfollow();if(tab!='map'&&tab!='rep')setTab('map');if(tab=='rep'){toMode('free');play=false;ui()}sel=r;riding=false;if(r.zone!=zi)setZone(r.zone);
 for(const k of['map','rep','day'])$(k).hidden=true;$('run').hidden=false;$('tabs').hidden=true;$('note').textContent=r.d==4?'Not a groomed piste. Check conditions before you go.':'Heights from laser scan. Colour shows how steep it is.';
 $('ref').textContent=num(r);$('ref').style.background=DC[r.d];$('tag').style.setProperty('--c',DC[r.d]);$('tag').firstElementChild.textContent=num(r);$('tag').lastElementChild.textContent=r.n||(num(r)?'':DN[r.d]+' piste');$('rn').textContent=r.n||(r.r?'Piste '+r.r:DN[r.d]+' piste');$('rz').textContent=DN[r.d]+' · '+M.zones[r.zone].t;
 const g=grade(r),dn=r.h[0]-r.h[r.N-1];let mx=0;for(let i=1;i<r.N-1;i++)mx=Math.max(mx,(g[i-1]+g[i]+g[i+1])/3);
 $('rs').innerHTML=[[(r.len/1000).toFixed(2),'km long'],[fmt(dn),'m down'],[Math.round(dn/r.len*100)+'%','average'],[Math.round(mx*100)+'%','steepest']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('');
 shine();size();scrub(s);$('ride').innerHTML=ICON.play;
 if(go){const m=ri(r,r.len/2),a=ri(r,0),b=ri(r,r.len),dx=b.x-a.x,dz=b.z-a.z;fly({x:m.x,z:m.z,d:clamp(Math.hypot(dx,dz)*(wide()?1.5:2.3)+.35,.6,14),pol:.95,yaw:Math.atan2(dx,dz)})}}
function close(q){if(!sel)return;sel=null;riding=false;pin2.visible=false;shine();$('run').hidden=true;$('tabs').hidden=false;if(!q)show();else show()}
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
const v3=new THREE.Vector3(),scr=(x,y,z)=>{v3.set(x,y,z).project(cam);return[(v3.x+1)/2*innerWidth,(1-v3.y)/2*innerHeight,v3.z]};
function keep(){if(!sel||F.g&&F.g.fly)return;const p=pin2.position,[x,y,z]=scr(p.x,p.y,p.z),b=wide()?innerHeight-60:$('sheet').getBoundingClientRect().top-30,l=wide()?470:40;if(z>1||x<l||x>innerWidth-70||y<150||y>b)goal({x:p.x,z:p.z,k:3.5})}
function rideStep(dt){const r=sel,v=clamp(9+Math.max(0,slope(r,sp))*32,7,24)*1.6;scrub(sp+v*dt);const a=ri(r,Math.min(r.len,sp+60)),b=ri(r,Math.max(0,sp-25)),p=pin2.position;F.g={x:p.x,z:p.z,d:.34,pol:1.12,yaw:Math.atan2(b.x-a.x,b.z-a.z),k:1.9};if(sp>=r.len){riding=false;$('ride').innerHTML=ICON.play;goal({d:.9})}}
$('ride').onclick=()=>{riding=!riding;if(riding&&sp>=sel.len-2)scrub(0);if(!riding)F.g=null;$('ride').innerHTML=riding?ICON.pause:ICON.play};
$('shut').onclick=()=>close();
const rp=$('rp'),rseek=e=>{const b=rp.getBoundingClientRect();riding=false;$('ride').innerHTML=ICON.play;scrub(clamp((e.clientX-b.left-38)/(b.width-42),0,1)*sel.len);keep()};
rp.onpointerdown=e=>{rp.setPointerCapture(e.pointerId);if(F.g&&!F.g.fly)F.g=null;rseek(e)};rp.onpointermove=e=>{if(rp.hasPointerCapture(e.pointerId))rseek(e)};
rp.onkeydown=e=>{const d={ArrowLeft:-20,ArrowRight:20}[e.key];if(d){scrub(sp+d);keep();e.preventDefault();e.stopPropagation()}};

// find the piste under a finger. Returns the nearest visible one within reach
function pick(x,y,reach){const p=cam.position,m=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements,w=innerWidth/2,h=innerHeight/2,lim=Math.min(40,F.d*3+4),out=[];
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
// Piste numbers: signs in the piste's own colour, placed on the piste
const signs=[],shown=new Map(),pool=[];
function signs0(){for(const r of RUN){const n=num(r),t=n||(r.n.length<26?r.n:'');if(!t||r.len<120)continue;for(const[k,f]of r.len>1400?[[0,.5],[1,.2],[1,.8]]:[[0,.5]]){const p=ri(r,r.len*f);signs.push({r,n,t,k,x:p.x,z:p.z,y:p.h/1e3*UP+.008})}}}
function sign(c,near){const e=c.e;if(c.near===near)return;c.near=near;e.textContent='';if(c.n)e.append(el('b',c.n));if(!c.n||near&&c.r.n)e.append(el('span',c.r.n));c.w=0}
function signing(w,b,p){const near=F.d<1.5;if(lt%10==0){const far=F.d>38||tab=='rep'&&mode!='free',L=[],lim=F.d*2.1+1;if(!far)for(const c of signs){if(onlyZone!=null&&c.r.zone!=onlyZone||c.r==sel||c.k&&F.d>3||!c.n&&F.d>2.6||F.d>6&&c.r.len<700||F.d>11&&c.r.len<1500||Math.abs(c.x-F.x)>lim||Math.abs(c.z-F.z)>lim)continue;const[x,y,q]=scr(c.x,c.y,c.z);if(q<1&&x>14&&x<w-(wide()?16:74)&&y>120&&y<b-14){c.s=[x,y];L.push(c)}}
  L.sort((a,d)=>(shown.has(d)?900:0)+d.r.len-d.k*500-(shown.has(a)?900:0)-a.r.len+a.k*500);const keep=new Set(),bx=boxes.slice(),max=wide()?48:26;let tries=0;
  for(const c of L){if(keep.size>=max||tries>90)break;const[x,y]=c.s,W=(c.n?26+c.n.length*5:c.t.length*7+14)+(near&&c.n&&c.r.n?c.r.n.length*7:0);if(near&&(x<W/2+4||x>w-W/2-(wide()?4:62))||bx.some(k=>Math.abs(k[0]-x)<(k[2]+W)/2+3&&Math.abs(k[1]-y)<(k[3]+26)/2+3||k[4]==c.t&&Math.hypot(k[0]-x,k[1]-y)<150))continue;tries++;if(!clear(c.x,c.y+.012,c.z))continue;bx.push([x,y,W,26,c.t]);keep.add(c)}
  for(const c of[...shown.keys()])if(!keep.has(c)){c.e.style.opacity=0;pool.push(c.e);c.e=null;c.near=undefined;shown.delete(c)}
  for(const c of keep)if(!shown.has(c)){const e=pool.pop()||$('labs').appendChild(el('div'));e.className='sign';e.style.setProperty('--c',DC[c.r.d]);c.e=e;shown.set(c,1);sign(c,near)}}
 for(const c of shown.keys()){sign(c,near);const[x,y,q]=scr(c.x,c.y,c.z);c.s=[x,y];c.e.style.opacity=q<1&&y<b-12?1:0;c.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`}
 const g=$('tag');if(sel){const o=pin2.position,[x,y,q]=scr(o.x,o.y,o.z);g.hidden=q>1;g.style.transform=`translate(${clamp(x,96,w-(wide()?96:160)).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,calc(-100% - 20px))`}else g.hidden=true;
 const op=sel?.4:.85;for(const o of zoneArt.values())if(o.m[0])o.m[0].material.uniforms.op.value=op}
const signAt=(x,y)=>{for(const c of shown.keys()){const q=c.e.getBoundingClientRect();if(x>q.left-7&&x<q.right+7&&y>q.top-7&&y<q.bottom+7)return c}};
let lt=0;const boxes=[];
function labels(){const w=innerWidth,b=wide()?innerHeight:$('sheet').getBoundingClientRect().top,p=cam.position,far=F.d>13&&(tab=='map'||mode=='free'),busyT=++lt%12==0;boxes.length=0;
 if(busyT){for(const l of labs){const d=Math.hypot(l.x-p.x,l.z-p.z);l.dd=d}labs.sort((a,b)=>(a.zone!=null?-1e4+a.p:a.dd)-(b.zone!=null?-1e4+b.p:b.dd))}
 let n=0;for(const l of labs){const z=l.zone!=null;let on=z?far&&(l.zone!=zi||F.d>45):!far&&l.dd<11&&n<9;if(on||l.on){const[x,y,q]=scr(l.x,l.y,l.z);on=on&&q<1&&x>50&&x<w-(z?78:50)&&y>(z?130:165)&&y<b-8;
   if(on){const W=z?l.w||(l.w=l.e.offsetWidth||90):104,hh=z?42:62;if(boxes.some(k=>Math.abs(k[0]-x)<(k[2]+W)/2&&Math.abs(k[1]-y)<(k[3]+hh)/2))on=false;else{if(!z&&busyT)l.vis=clear(l.x,l.y+.02,l.z);if(!z&&!l.vis)on=false;else{boxes.push([x,y,W,hh]);n++}}}
   if(on&&!l.e.parentNode)$('labs').append(l.e);l.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,${z?'-50%':'-100%'})`}
  if(on!=l.on){l.on=on;l.e.style.opacity=on?1:0;l.e.classList.toggle('on',on)}}
 signing(w,b,p)}

// ---------- panels ----------
function size(){const w=innerWidth,h=innerHeight,r=Math.min(devicePixelRatio||1,[2,1.5,1.1][Q]);R.setPixelRatio(r);R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?50:42;const s=$('sheet').offsetHeight;document.body.style.setProperty('--sh',s+'px');
 if(wide())cam.setViewOffset(w,h,-215,0,w,h);else cam.setViewOffset(w,h,0,.45*s-30,w,h);cam.updateProjectionMatrix();U.res.value.set(w,h);prof();profile()}
const press=(id,k,v)=>{for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset[k]==v)};
function ui(){$('play').innerHTML=play?ICON.pause:ICON.play;press('rate','r',rate);press('cam','c',mode)}
const NOTE='Aerial photos turned to winter: basemap.at. Heights: BEV, Mapzen. Pistes and lifts: © OpenStreetMap, OpenSkiMap. Houses: Overture Maps. Not for navigation.';
function show(){for(const k of['map','rep','day'])$(k).hidden=k!=tab;$('run').hidden=true;$('tabs').hidden=false;$('rec').hidden=tab!='rec';$('cam').hidden=tab!='rep';$('speed').hidden=tab!='rep';$('note').textContent=tab=='map'?NOTE:'Sample ski day in St. Johann. Speeds and times are made up.';$('pad').style.display=tab=='rec'||tab=='day'||tab=='rep'&&mode!='free'?'none':'flex';document.body.className=tab;for(const b of $('tabs').children)b.setAttribute('aria-selected',b.dataset.t==tab);ui();size()}
let ht=0;const hint=x=>{$('hint').textContent=x;$('hint').style.opacity=1;clearTimeout(ht);ht=setTimeout(()=>$('hint').style.opacity=0,6000)};
const coarse=matchMedia('(pointer:coarse)').matches,HOW=coarse?'Tap a piste for its profile. Two fingers zoom, turn and tilt.':'Click a piste for its profile. Scroll to zoom, right-drag to turn.';
function toMode(m){if(m=='free'){if(mode!='free')toFree()}else{az=0;pol=m=='follow'?1.05:1.2;dist=m=='follow'?1.05:(wide()?1:1.4);head=null;close(true)}mode=m;show()}
function setTab(x){const was=tab;if(sel)close(true);tab=x;if(x=='rep'||x=='day'){if(zi!=0)setZone(0);dayLines();if(x=='rep'){const p=at(t);if(Math.hypot(cam.position.x-p[1],cam.position.z-p[2])>25)first=true;if(was!='rep'){mode='follow';az=0;pol=1.05;dist=1.05;head=null}}else{if(was=='rep'&&mode!='free')toFree();mode='free';const v=zoneView(M.zones[0]);fly({...v,d:v.d*1.05})}}
 else{clearDay();if(was=='rep'&&mode!='free')toFree();if(x=='map'){mode='free';play=false}}
 if(x=='rep')play=!calm;if(x=='rec'){play=true;clearDay()}show()}
$('tabs').onclick=e=>{const x=e.target.dataset.t;if(x&&x!=tab)setTab(x)};$('back').onclick=()=>setTab('map');
$('cam').onclick=e=>{const c=e.target.dataset.c;if(!c)return;toMode(c);if(c=='free')hint(HOW)};
$('zin').onclick=()=>zoomAt(.55,null,0,1);$('zout').onclick=()=>zoomAt(1.8,null,0,1);$('north').onclick=()=>goal({yaw:0});$('tilt').onclick=()=>goal({pol:(F.g||F).pol<.3?1.05:.03});
$('all').onclick=()=>{me.unfollow();if(tab!='map')setTab('map');close(true);fly(wide()?{x:3,z:-2,d:150,pol:.5,yaw:0}:{x:-22,z:-2,d:215,pol:.35,yaw:0})};
$('play').onclick=()=>{if(t>=T[T.length-1][0]-1)t=T[0][0];play=!play;ui()};$('rate').onclick=e=>{const r=e.target.dataset.r;if(r){rate=+r;ui()}};
let day,t0,t1;const pc=$('prof');
function dayPanels(){t0=T[0][0];t1=T[T.length-1][0];const Rr=S.filter(s=>s.k=='R');Rr.forEach((s,i)=>s.i=i+1);day={v:Rr.reduce((a,s)=>a+s.v,0),d:Rr.reduce((a,s)=>a+s.d,0),m:Math.max(...Rr.map(s=>s.m)),n:Rr.length};
 $('runs').innerHTML=S.map((s,i)=>s.k=='R'?`<button data-i="${i}"><b>${s.n}</b><span>${s.m} km/h · ${fmt(s.v)} m down</span></button>`:'').join('');
 $('tot').innerHTML=[[day.n,'runs'],[day.m,'top km/h'],[fmt(day.v),'m down'],[(day.d/1000).toFixed(1),'km skied']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('');
 $('list').innerHTML=S.map((s,i)=>`<button data-i="${i}"><time>${hm(T[s.a][0])}</time><span class="${s.k=='R'?'':'lift'}"><b>${s.k=='R'?s.n:'Lift: '+s.n}</b>${s.k=='R'?`<div class="bar" style="width:${s.m/day.m*100}%;background:${C[bk(s.m)]}"></div>`:''}</span><span class="r">${s.k=='R'?`<b>${s.m} km/h</b><br>`:''}${s.k=='R'?'↓':'↑'} ${fmt(s.v)} m</span></button>`).join('');
 const go=i=>{if(tab!='rep')setTab('rep');t=T[S[i].a][0]+(S[i].k=='R'?4:0);toMode('follow');play=!calm;ui()};for(const x of['runs','list'])$(x).onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.i)}}
function prof(){const w=pc.clientWidth,h=pc.clientHeight,r=Math.min(devicePixelRatio||1,3);if(!w||!T)return;pc.width=w*r;pc.height=h*r;const x=pc.getContext('2d');x.scale(r,r);const st=getComputedStyle(document.body),lo=620,hi=1640,X=a=>(a-t0)/(t1-t0)*w,Y=a=>h-14-(a-lo)/(hi-lo)*(h-20);
 S.forEach(s=>{x.beginPath();x.moveTo(X(T[s.a][0]),h-14);for(let i=s.a;i<=s.b;i++)x.lineTo(X(T[i][0]),Y(T[i][3]));x.lineTo(X(T[s.b][0]),h-14);x.closePath();if(s.k=='R'){const g=x.createLinearGradient(X(T[s.a][0]),0,X(T[s.b][0]),0);for(let i=0;i<=10;i++)g.addColorStop(i/10,C[bk(T[Math.round(s.a+(s.b-s.a)*i/10)][4])]);x.fillStyle=g}else x.fillStyle=getComputedStyle($('tabs')).borderTopColor;x.fill()});
 x.fillStyle=getComputedStyle($('info')).color;x.font='500 12px Barlow,sans-serif';x.textAlign='center';for(let k=Math.ceil(t0/1800)*1800;k<t1;k+=1800)if(X(k)>18&&X(k)<w-18)x.fillText(hm(k),X(k),h-1);x.fillRect(0,h-14.5,w,1);const q=X(t);x.fillStyle=st.color;x.fillRect(q-1,0,2,h-14);x.beginPath();x.arc(q,Y(at(t)[3]),5.5,0,7);x.fillStyle='#ff2e4d';x.fill();x.lineWidth=2;x.strokeStyle='#fff';x.stroke()}
const seek=e=>{const b=pc.getBoundingClientRect();t=t0+clamp((e.clientX-b.left)/b.width,0,1)*(t1-t0);head=null};
pc.onpointerdown=e=>{pc.setPointerCapture(e.pointerId);seek(e)};pc.onpointermove=e=>{if(pc.hasPointerCapture(e.pointerId))seek(e)};pc.onkeydown=e=>{const d={ArrowLeft:-30,ArrowRight:30}[e.key];if(d){t=clamp(t+d,t0,t1);e.preventDefault();e.stopPropagation()}};
let last='',sub='';function read(){let s1;if(tab=='rep'||tab=='rec'){const p=at(t),s=segAt(t),k=Math.round(p[4]);$('kmh').textContent=k;s1=hm(t)+' · '+fmt(p[3])+' m';
  if(last!==s.a){last=s.a;$('name').textContent=s.n;$('info').textContent=s.k=='R'?`Run ${s.i} of ${day.n}`:'Lift';for(const b of $('runs').children){const on=S[b.dataset.i]===s;b.classList.toggle('on',on);if(on)$('runs').scrollTo({left:b.offsetLeft-16,behavior:'smooth'})}}
  if(tab=='rec'){let m=0,v=0,n=0;S.forEach(q=>{if(q.k!='R'||T[q.a][0]>t)return;n++;let i=q.a;for(;i<=q.b&&T[i][0]<=t;i++)m=Math.max(m,T[i][4]);v+=T[q.a][3]-T[Math.max(q.a,i-1)][3]});$('rk').textContent=k;const e=t-t0|0;$('rt').textContent=(e/3600|0)+':'+String((e/60|0)%60).padStart(2,'0')+':'+String(e%60).padStart(2,'0');$('rg').innerHTML=[[Math.round(m),'top km/h'],[n,'runs'],[fmt(Math.max(0,v))+' m','skied down'],[fmt(p[3])+' m','altitude']].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join('')}}
 else s1=F.d>40?'47 ski areas on one pass. Tap one.':'';if(s1!=sub)$('sub').textContent=sub=s1;
 $('needle').style.transform=`rotate(${F.yaw}rad)`;const l=(F.g||F).pol<.3?'3D':'2D';if($('tilt').textContent!=l)$('tilt').textContent=l}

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
 if(e.type=='pointerup'&&o&&!drag&&!turn&&Math.hypot(e.clientX-o[2],e.clientY-o[3])<9){const x=e.clientX,y=e.clientY,n=performance.now();if(n-tap<320&&free()){zoomAt(.45,x,y,1);tap=0;return}tap=n;if(tab=='day'||F.d>45)return;
  if(ski){const b=along(x,y);if(b&&b.q<24){scrub(b.s);return}}const g=signAt(x,y),h=g?{r:g.r,s:g.r.len*.5}:pick(x,y,coarse?26:16);if(h){if(h.r==sel)scrub(h.s);else choose(h.r,h.s)}}ski=false};
gl.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(clamp(e.deltaY,-120,120)*.0022);free()?zoomAt(f,e.clientX,e.clientY):zoom(f)},{passive:false});
addEventListener('keydown',e=>{if(e.key=='Escape'&&sel)return close();if(!free()||!$('ask').hidden||/SELECT|INPUT/.test(e.target.tagName)||e.metaKey||e.ctrlKey)return;const k=e.key.toLowerCase(),s=F.d*1.6,m={w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1],a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0]}[k];
 if(m){me.unfollow();const c=Math.cos(F.yaw),n=Math.sin(F.yaw);F.g=null;F.vx=(m[0]*c+m[1]*n)*s;F.vz=(-m[0]*n+m[1]*c)*s}else if(k=='+'||k=='=')zoomAt(.7,null,0,1);else if(k=='-')zoomAt(1.4,null,0,1);else if(k=='q')goal({yaw:F.yaw+.4});else if(k=='e')goal({yaw:F.yaw-.4});else return;e.preventDefault()});

// ---------- loop ----------
let pt=0,frames=0,lastH=0,slow=0,cnt=0,cs=0;
function step(dt){if((tab=='rep'||tab=='rec')&&play&&!pc.matches(':active')){t+=dt*(tab=='rec'?1:rate);const s=segAt(t);if(t<T[s.a][0]){t=T[s.a][0];head=null}if(t>=t1){t=t1;play=false;ui()}}if(tab=='rep'&&mode=='over'&&!drag&&!calm)az+=dt*.02;if(riding&&sel)rideStep(dt)}
function draw(dt){clk+=dt;U.t.value=t;frames++;if(tab=='rec'){read();return}
 camera(dt);if(uploads.length)uploads.shift()();if(frames%10==1)stream();if(frames%10==5)zonesNear();
 if(!uploads.length&&stamp!=cs&&frames%40==0){cs=stamp;if(sel&&glowStamp!=stamp){shine();scrub(sp)}if(art.length&&artStamp!=stamp)dayLines()}
 thin();ticks.forEach(f=>f(clk));if(!window.__skip)R.render(scene,cam);labels();read();if(tab=='rep'&&(frames%3==0||!play))prof()}
function loop(n){const raw=n-pt,dt=Math.min(.06,raw/1000||0);pt=n;if(raw<400&&clk>5&&tab!='rec'&&!busy&&!uploads.length){slow+=raw;if(++cnt==90){if(slow/90>30&&Q<2){Q++;size()}slow=cnt=0}}step(dt);draw(dt);if(!window.__stop)requestAnimationFrame(loop)}
window.__app={me,F,hit,pick,choose,scrub,goZone,fly,draw,step,setTab,toMode,close,RUN:()=>RUN,get sel(){return sel},get sp(){return sp},set t(v){t=v},set first(v){first=v},get T(){return T},get S(){return S},scr,stream,ride(){riding=true}};
addEventListener('resize',size);new ResizeObserver(()=>{const h=$('sheet').offsetHeight;if(h!=lastH){lastH=h;size()}}).observe($('sheet'));
buildBase().then(d=>{T=d.trk;S=d.segs;t=T[S[1].a][0]+70;dayPanels();zones();labels0();signs0();setZone(0);show();goZone(0,true);document.fonts?.ready.then(()=>{prof();size()});$('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);hint(HOW);window.__ready=1;if(app)me.start();requestAnimationFrame(loop)}).catch(e=>{$('lt').textContent='The 3D map could not start on this device.';console.error(e)});
}
