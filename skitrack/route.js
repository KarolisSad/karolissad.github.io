// Way finding over pistes and lifts. Pistes only go down (except flat links), lifts go up, cabins also go down.
// Costs are seconds. Everything in km, heights in metres.
const LK=['Gondola','Cable car','Chairlift','Drag lift','Lift','Magic carpet'],LV=[5,9,3.6,3,6,.8],PV=[5,8,8.5,7,5];
function planner(RUN,LIFTS){
 const X=[],Z=[],A=[],L=[],P=[],E=[],grid=new Map(),C=.15;                // x,z,height,line,position on line,edges
 const lines=[],node=(x,z,a,l,p)=>{const i=X.length;X.push(x);Z.push(z);A.push(a);L.push(l);P.push(p);E.push([]);const k=Math.floor(x/C)+','+Math.floor(z/C);let g=grid.get(k);if(!g)grid.set(k,g=[]);g.push(i);return i};
 const near=(x,z,r)=>{const o=[],a=Math.floor((x-r)/C),b=Math.floor((x+r)/C),c=Math.floor((z-r)/C),d=Math.floor((z+r)/C);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)for(const n of grid.get(i+','+j)||[]){const q=Math.hypot(X[n]-x,Z[n]-z);if(q<=r)o.push([n,q])}return o};
 for(const r of RUN){const l=lines.length,down=r.h[0]>=r.h[r.N-1],e={t:'run',r,n:[]};lines.push(e);const st=Math.max(1,Math.round(45/r.step)),id=[];for(let i=0;i<r.N-1;i+=st)id.push(i);if(r.N-1-id[id.length-1]<st/2&&id.length>1)id.pop();id.push(r.N-1);if(!down)id.reverse();
  for(const i of id)e.n.push(node(r.x[i],r.z[i],r.h[i],l,i));
  for(let k=1;k<e.n.length;k++){const a=e.n[k-1],b=e.n[k],d=Math.hypot(X[a]-X[b],Z[a]-Z[b])*1000,up=A[b]-A[a];E[a].push([b,d/(up>1?2:PV[r.d])+Math.max(0,up)*3,0]);const back=A[a]-A[b];if(back<d*.025)E[b].push([a,d/1.3+Math.max(0,back)*6,0])}}
 for(const q of LIFTS){const p=q[3],l=lines.length,up=p[p.length-1][2]>=p[0][2],a=up?p[0]:p[p.length-1],b=up?p[p.length-1]:p[0];let d=0;for(let i=1;i<p.length;i++)d+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],p[i][2]-p[i-1][2])*1000;
  const e={t:'lift',k:q[2],name:q[1],z:q[0],len:d,pts:up?p:[...p].reverse(),n:[]};lines.push(e);e.n=[node(a[0],a[1],a[2]*1000,l,0),node(b[0],b[1],b[2]*1000,l,1)];const c=d/LV[q[2]]+(q[2]==5?30:150);E[e.n[0]].push([e.n[1],c,1]);if(q[2]<2||q[2]==4&&/seil|bahn|express/i.test(q[1]))E[e.n[1]].push([e.n[0],c+60,1])}
 const walk=(a,b,d)=>{const up=A[b]-A[a],m=d*1000;if(up>45||up<-90)return;E[a].push([b,(m<45?3+m/4:25+m/.95)+Math.max(0,up)*5,m<45?2:3])};
 // pistes that touch or cross, at the same height
 for(const e of lines)if(e.t=='run')for(const a of e.n){const best=new Map();for(const[b,d]of near(X[a],Z[a],.045)){if(L[b]==L[a]||lines[L[b]].t!='run'||Math.abs(A[a]-A[b])>14)continue;const o=best.get(L[b]);if(!o||d<o[1])best.set(L[b],[b,d])}for(const[b,d]of best.values())walk(a,b,d)}
 // ends of lifts and pistes reach what is around them on foot
 for(const e of lines){const ends=e.t=='lift'?e.n:[e.n[0],e.n[e.n.length-1]];for(const a of ends){const best=new Map();for(const[b,d]of near(X[a],Z[a],.35)){if(L[b]==L[a])continue;const o=best.get(L[b]);if(!o||d<o[1])best.set(L[b],[b,d])}
  const s=[...best.values()].sort((p,q)=>p[1]-q[1]);let got=0;for(const[b,d]of s){if(d>.14&&got>=3)break;got++;walk(a,b,d);walk(b,a,d)}}}
 const lineDist=(l,x,z)=>{const p=l.pts;let b=1e9,f=0;for(let i=1;i<p.length;i++){const ax=p[i-1][0],az=p[i-1][1],dx=p[i][0]-ax,dz=p[i][1]-az,u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(ax+dx*u-x,az+dz*u-z);if(d<b){b=d;f=(i-1+u)/(p.length-1)}}return[b,f]};
 function around(x,z,ok){let r=.12,o=[];while(r<5){o=near(x,z,r).filter(([n])=>ok(n));if(o.length)break;r*=1.6}if(!o.length)return[];const m=Math.min(...o.map(q=>q[1]));return near(x,z,Math.max(.1,m*1.25+.03)).filter(([n])=>ok(n))}
 // from {x,z}; to {x,z} or {nodes}; max: hardest piste allowed (1 blue, 2 red, 3 all)
 function go(from,to,max,all){const ok=n=>{const l=lines[L[n]];return l.t=='lift'||(l.r.d==4?max>2:l.r.d<=max)},N=X.length,D=new Float64Array(N).fill(1e18),B=new Int32Array(N).fill(-1),K=new Int8Array(N),goal=new Map(),H=[];
  const push=(c,n)=>{let i=H.length;H.push([c,n]);while(i){const p=i-1>>1;if(H[p][0]<=c)break;H[i]=H[p];i=p}H[i]=[c,n]},pop=()=>{const t=H[0],e=H.pop();if(H.length){let i=0;for(;;){let c=2*i+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[c][0]>=e[0])break;H[i]=H[c];i=c}H[i]=e}return t};
  const S=from.nodes?from.nodes.map(n=>[n,0]):around(from.x,from.z,ok);if(!S.length)return{err:'far'};const far=Math.min(...S.map(q=>q[1]));if(far>3)return{err:'far',km:far};
  let ride=null;if(!from.nodes&&from.moving!==false){let on=null;for(const l of lines)if(l.t=='lift'){const p=l.pts;if(Math.min(p[0][0],p[p.length-1][0])-.05>from.x||Math.max(p[0][0],p[p.length-1][0])+.05<from.x)continue;const[d,f]=lineDist(l,from.x,from.z);if(d<.03&&f>.06&&f<.94&&(!on||d<on.d))on={d,f,l}}if(on&&!S.some(([n,d])=>lines[L[n]].t=='run'&&d<.04))ride=on}
  if(ride){const n=ride.l.n[1];D[n]=ride.l.len*(1-ride.f)/LV[ride.l.k];push(D[n],n)}else for(const[n,d]of S){const c=d*1000/1.15+(d>.05?20:0);if(c<D[n]){D[n]=c;B[n]=-1;push(c,n)}}
  if(all);else if(to.nodes)for(const n of to.nodes)goal.set(n,0);else{const T=around(to.x,to.z,ok);if(!T.length)return{err:'to'};if(Math.min(...T.map(q=>q[1]))>1.5)return{err:'to'};for(const[n,d]of T)goal.set(n,d*1000/1.15)}
  let end=-1,best=1e18;while(H.length){const[c,n]=pop();if(c>D[n])continue;if(c>=best)break;if(goal.has(n)&&c+goal.get(n)<best){best=c+goal.get(n);end=n}for(const[m,w,k]of E[n]){if(!ok(m))continue;const v=c+w;if(v<D[m]){D[m]=v;B[m]=n;K[m]=k;push(v,m)}}}
  if(all)return{D};if(end<0)return{err:'none'};const path=[];for(let n=end;n>=0;n=B[n])path.push(n);path.reverse();return make(path,D,K,from,to,best,ride)}
 // lift stations both can reach, fairest first
 const times=(D,x,z)=>{let b=1e18;for(const[n,d]of near(x,z,.3))b=Math.min(b,D[n]+d*1000/1.15);return b};
 function meet(f1,m1,f2,m2,places){const a=go(f1,null,m1,true);if(a.err)return{err:'me'};const b=go(f2,null,m2,true);if(b.err)return{err:'them'};const c=[];if(places)for(const h of places){const p=times(a.D,h.x,h.z),q=p>1e17?p:times(b.D,h.x,h.z);if(q<1e17)c.push({a:p,b:q,x:h.x,z:h.z,name:h.n,s:Math.max(p,q)+Math.abs(p-q)*.6})}else for(const l of lines)if(l.t=='lift'&&l.name&&l.k!=5)for(const i of[0,1]){const n=l.n[i],p=a.D[n],q=b.D[n];if(p>1e17||q>1e17)continue;c.push({n,a:p,b:q,x:X[n],z:Z[n],name:(i?'the top of ':'the bottom of ')+l.name,s:Math.max(p,q)+Math.abs(p-q)*.6})}if(!c.length)return{err:'none'};c.sort((p,q)=>p.s-q.s);const o=[];for(const q of c){if(o.every(p=>Math.hypot(p.x-q.x,p.z-q.z)>.3))o.push(q);if(o.length>5)break}return{list:o.filter(q=>q.s<o[0].s*2.2+600)}}
 const key=l=>l.t=='run'?'r'+l.r.zone+'|'+(l.r.n||l.r.r||l.r.i):'l'+lines.indexOf(l);
 function make(path,D,K,from,to,time,ride){const st=[];let cur=null;const w=(t,a,b)=>{const p={t:'walk',len:0,time:0,pts:a};p.len=Math.hypot(b[0]-a[0][0],b[1]-a[0][1])*1000;p.time=t;p.pts=[a[0],b];return p},pt=n=>[X[n],Z[n],A[n]];
  if(ride)st.push({t:'lift',line:ride.l,ride:true,len:ride.l.len*(1-ride.f),time:D[path[0]],up:A[path[0]]-(A[ride.l.n[0]]+(A[path[0]]-A[ride.l.n[0]])*ride.f),pts:ride.l.pts.slice(Math.floor(ride.f*(ride.l.pts.length-1))).map(p=>[p[0],p[1],p[2]*1000])});
  else if(!from.nodes){const n=path[0],d=Math.hypot(X[n]-from.x,Z[n]-from.z)*1000;if(d>80)st.push(w(D[n],[[from.x,from.z,A[n]]],pt(n)))}
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],k=K[b],dt=D[b]-D[a],l=lines[L[b]],d=Math.hypot(X[a]-X[b],Z[a]-Z[b])*1000;
   if(k==3){st.push(w(dt,[pt(a)],pt(b)));cur=null}
   else if(k==1){const up=A[b]>A[a],p=up?l.pts:[...l.pts].reverse();st.push({t:'lift',line:l,len:l.len,time:dt,up:A[b]-A[a],pts:p.map(q=>[q[0],q[1],q[2]*1000])});cur=null}
   else if(k==2){if(cur){cur.time+=dt;if(lines[L[b]].t=='run'&&cur.key==key(l))cur.pts.push(pt(b));else cur=null}}
   else{const q=key(l);if(!cur||cur.key!=q){cur={t:'run',key:q,r:l.r,len:0,time:0,down:0,pts:[pt(a)]};st.push(cur)}cur.len+=d;cur.time+=dt;cur.down+=A[a]-A[b];const s=lines[L[b]],lo=Math.min(P[a],P[b]),hi=Math.max(P[a],P[b]),rev=P[b]<P[a],m=[];for(let j=lo+1;j<=hi;j++)m.push([s.r.x[j],s.r.z[j],s.r.h[j]]);if(rev){m.pop();m.reverse();m.push(pt(b))}cur.pts.push(...m)}}
  if(!to.nodes&&path.length){const n=path[path.length-1],d=Math.hypot(X[n]-to.x,Z[n]-to.z)*1000;if(d>60)st.push(w(d/1.15,[pt(n)],[to.x,to.z,A[n]]))}
  // very short bits of another piste join the step before; short walks in a row become one
  const o=[];for(const s of st){const p=o[o.length-1];if(p&&s.t=='run'&&p.t=='run'&&(s.len<70||s.key==p.key)){p.len+=s.len;p.time+=s.time;p.down+=s.down;p.pts.push(...s.pts)}else if(p&&s.t=='run'&&p.t=='run'&&p.len<70){s.len+=p.len;s.time+=p.time;s.down+=p.down;s.pts=p.pts.concat(s.pts);o[o.length-1]=s}else if(p&&s.t=='walk'&&p.t=='walk'){p.len+=s.len;p.time+=s.time;p.pts.push(...s.pts)}else o.push(s)}
  return{steps:o,time,first:from.nodes?lines[L[path[0]]]:null,lifts:o.filter(s=>s.t=='lift').length,ski:o.reduce((a,s)=>a+(s.t=='run'?s.len:0),0),up:o.reduce((a,s)=>a+(s.t=='lift'?Math.max(0,s.up):0),0)}}
 const liftNode=q=>lines[RUN.length+q].n[0],runTop=r=>lines[r.i].n[0];
 return{go,meet,times,near:(x,z,r)=>near(x,z,r).length>0,liftNode,runTop,size:X.length,edges:()=>E.reduce((a,e)=>a+e.length,0),lines}}
