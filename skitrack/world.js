// The 3D world: terrain that sharpens as you come closer, trees, houses, pistes and lifts.
// Units are kilometres. x is east, z is south, y is up. The origin is 13.0 E, 47.35 N.
const UP=1.1;                                        // relief is drawn 1.1x taller than life
const small=Math.min(innerWidth,innerHeight)<700;
const $=i=>document.getElementById(i);
const R=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(42,1,.02,700);
const HAZE=new THREE.Color('#bccfe6'),SUN=new THREE.Vector3(.862,.42,-.28).normalize();
scene.fog=new THREE.FogExp2(HAZE,.032);
const U={res:{value:new THREE.Vector2(1,1)},t:{value:0},fog:{value:.032}};
const ticks=[];let Q=0;                              // quality: 0 full, 1 and 2 lighter, set from measured speed

async function unpack(b){const s=atob(b),n=new Uint8Array(s.length);for(let i=0;i<s.length;i++)n[i]=s.charCodeAt(i);
 return new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
function heights(u,w,h,o=0){const n=w*h,a=new Int32Array(n),f=new Float32Array(n);   // undo the row deltas, 1/16 m steps
 for(let i=0;i<n;i++){let d=u[o+i]|u[o+n+i]<<8;if(i&&d>32767)d-=65536;a[i]=d+(i%w?a[i-1]:i?a[i-w]:0);f[i]=a[i]/16000}return f}
function tileHeights(u){const n=257*257,f=new Float32Array(n);let row=0;                 // 1/4 m steps, second differences along each row
 for(let j=0,i=0;j<257;j++){let d=0,v=0;for(let k=0;k<257;k++,i++){let q=u[i]|u[n+i]<<8;if(i&&q>32767)q-=65536;if(!k){row+=q;v=row}else{d=k==1?q:d+q;v+=d}f[i]=v/4000}}return f}
const u16=(u,o,n)=>new Uint16Array(u.slice(o,o+n*2).buffer);

// ---------- terrain ----------
let M,B;                                             // map.json and base.json
const S13=()=>M.s,S11=()=>M.s*4;
const fine=new Map(),mid=new Map(),cells=new Map();  // key -> tile
const bil=(h,n,m,u,v)=>{const a=Math.min(Math.max(u*(n-1),0),n-1.001),b=Math.min(Math.max(v*(m-1),0),m-1.001),i=a|0,j=b|0,f=a-i,g=b-j,q=j*n+i;return(h[q]*(1-f)+h[q+1]*f)*(1-g)+(h[q+n]*(1-f)+h[q+n+1]*f)*g};
function H(x,z){                                     // ground height from the best data loaded there
 const tx=M.ox+x/M.s,ty=M.oy+z/M.s,i=Math.floor(tx),j=Math.floor(ty),f=fine.get(i+'_'+j);
 if(f&&f.h)return UP*bil(f.h,257,257,tx-i,ty-j);
 const a=i>>2,b=j>>2,m=mid.get(a+'_'+b);if(m&&m.h)return UP*bil(m.h,257,257,tx/4-a,ty/4-b);
 return UP*bil(B.h,B.w,B.v,(tx/4-B.x)/B.nx,(ty/4-B.y)/B.ny)}
const HD=(x,z)=>{const c=fine.get(Math.floor(M.ox+x/M.s)+'_'+Math.floor(M.oy+z/M.s));return !!(c&&c.h)};

// a square of n x n steps with a skirt around it, so neighbours of another detail never show a gap
function block(P,T,at,n,get){let k=at;for(let j=-1;j<=n+1;j++)for(let i=-1;i<=n+1;i++){const a=Math.min(Math.max(i,0),n),b=Math.min(Math.max(j,0),n),r=get(a,b);P[k*3]=r[0];P[k*3+1]=r[1]-(a!=i||b!=j?r[5]:0);P[k*3+2]=r[2];T[k*2]=r[3];T[k*2+1]=r[4];k++}return k}
function tris(n,step,at=0,A=[]){const w=n+3,r=[0];for(let i=0;i<=n;i+=step)r.push(i+1);r.push(n+2);
 for(let j=0;j<r.length-1;j++)for(let i=0;i<r.length-1;i++){const a=at+r[j]*w+r[i],b=at+r[j]*w+r[i+1],c=at+r[j+1]*w+r[i],d=at+r[j+1]*w+r[i+1];A.push(a,c,b,b,c,d)}return A}
const idx={};function shared(n,step){return idx[n+'_'+step]??=new THREE.BufferAttribute(new Uint32Array(tris(n,step)),1)}
const blockIx={};function masked(n,mask){            // 16 blocks, leaving out those covered by finer tiles
 const w=(n+3)*(n+3),t=blockIx[n]??=tris(n,1);let c=0;for(let i=0;i<16;i++)if(!(mask>>i&1))c++;const a=new Uint32Array(c*t.length);let k=0;
 for(let i=0;i<16;i++)if(!(mask>>i&1))for(let q=0;q<t.length;q++)a[k++]=t[q]+i*w;return new THREE.BufferAttribute(a,1)}
function sixteen(h,W,off,x0,z0,size,n,uv,drop){const P=new Float32Array(16*(n+3)*(n+3)*3),T=new Float32Array(16*(n+3)*(n+3)*2);let k=0;const N=n*4,r=[0,0,0,0,0,drop];
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)k=block(P,T,k,n,(a,b)=>{const p=i*n+a,q=j*n+b;r[0]=p/N*size;r[1]=h[off+q*W+p]*UP;r[2]=q/N*size;const t=uv(p/N,q/N);r[3]=t[0];r[4]=t[1];return r});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',new THREE.BufferAttribute(T,2));g.setIndex(masked(n,0));g.computeBoundingSphere();return g}

function near(m){m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;varying float vd;').replace('#include <project_vertex>','#include <project_vertex>\nwp=position;vd=length(mvPosition.xyz);');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 wp;varying float vd;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
 .replace('#include <map_fragment>',`#include <map_fragment>
 {float a=1.-smoothstep(.25,1.6,vd);if(a>0.){float b=1.-smoothstep(.06,.45,vd),w=smoothstep(.12,.45,diffuseColor.b);
 float q=(nn(wp.xz*vec2(95.,60.))+nn(wp.xz*260.)*.6-.8)*a*.075;if(b>0.){q+=(nn(wp.xz*900.)-.5)*b*.09+(nn(wp.xz*2300.)-.5)*b*b*.08;diffuseColor.rgb+=step(.994,hh(mod(floor(wp.xz*2600.+nn(wp.xz*40.)*7.),311.)))*b*w*.16;}
 diffuseColor.rgb*=1.+q*mix(2.4,1.,w);}}`)};return m}

const aniso=Math.min(8,R.capabilities.getMaxAnisotropy());
async function picture(blob,px){const b=await createImageBitmap(blob);let im=b;if(px<b.width){im=document.createElement('canvas');im.width=im.height=px;const c=im.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(b,0,0,px,px);b.close()}
 const t=new THREE.Texture(im);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;t.needsUpdate=true;t.onUpdate=()=>{if(im.close)im.close();else im.width=im.height=0;t.onUpdate=null};return t}

let busy=0;const uploads=[],where=new Map(),packs=new Map();   // four neighbouring tiles share one data file
function pack4(i){let p=packs.get(i);if(!p){p=fetch('d/g'+i+'.json').then(r=>{if(!r.ok)throw Error('d/g'+i+' '+r.status);return r.json()});p.catch(()=>packs.delete(i));packs.set(i,p);if(packs.size>10)packs.delete(packs.keys().next().value)}return p}
async function fetchTile(t){busy++;try{const g=async(u,k)=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r[k]()};
  if(!t.blob){if(t.fine){const[b,p]=await Promise.all([g('a/'+t.k+'.webp','blob'),pack4(where.get(t.k))]);t.blob=b;if(!t.h)t.j=p[t.k]}
   else{const j=await g('d/m'+t.k+'.json','json'),s=atob(j.pic),n=new Uint8Array(s.length);for(let i=0;i<s.length;i++)n[i]=s.charCodeAt(i);t.blob=new Blob([n],{type:'image/webp'});delete j.pic;if(!t.h)t.j=j}}
  const u=t.j?await unpack(t.j.b):null,px=t.want,x=await picture(t.blob,px);t.px=px;uploads.push(()=>{if(t.dead){x.dispose();return}ready(t,x,u)})}
 catch(e){t.fail=(t.fail||0)+1;t.wait=performance.now()+3000*t.fail;console.warn(String(e))}busy--;t.going=false}
function ready(t,x,u){
 if(t.map){t.map.dispose();t.map=x;t.mat.map=x;return}
 t.map=x;t.mat=t.fine?near(new THREE.MeshBasicMaterial({map:x})):new THREE.MeshBasicMaterial({map:x});
 if(u&&!t.h)t.h=tileHeights(u);
 let g;if(t.fine){const P=new Float32Array(259*259*3),T=new Float32Array(259*259*2),r=[0,0,0,0,0,.03];block(P,T,0,256,(a,b)=>{r[0]=a/256*M.s;r[1]=t.h[b*257+a]*UP;r[2]=b/256*M.s;r[3]=a/256;r[4]=b/256;return r});
   g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',new THREE.BufferAttribute(T,2));g.setIndex(shared(256,2));g.computeBoundingSphere()}
 else g=sixteen(t.h,257,0,0,0,S11(),64,(a,b)=>[a,b],.08);
 t.mesh=new THREE.Mesh(g,t.mat);t.mesh.position.set(t.x,0,t.z);t.mesh.updateMatrixWorld();scene.add(t.mesh);
 if(t.fine){t.u=u;stamp++}cover()}
let stamp=0;                                         // goes up when finer ground arrives, so lines can settle onto it
function drop(t){t.dead=true;if(t.mesh){scene.remove(t.mesh);t.mesh.geometry.index=null;t.mesh.geometry.dispose();t.mat.dispose();t.map.dispose()}bare(t);(t.fine?fine:mid).delete(t.k);cover()}
function cover(){for(const[k,c]of cells){let m=0;const[a,b]=c.ij;for(let i=0;i<16;i++){const f=fine.get((a*4+i%4)+'_'+(b*4+(i>>2)));if(f&&f.mesh)m|=1<<i}
  const t=mid.get(k),use=!!(t&&t.mesh),o=use?t:c;if(o.mask!==m){o.mask=m;o.mesh.geometry.setIndex(masked(use?64:8,m))}c.mesh.visible=!use&&m!=65535;if(use)t.mesh.visible=m!=65535}}
const box=(x,z,s)=>{const p=cam.position,dx=Math.max(x-p.x,0,p.x-x-s),dz=Math.max(z-p.z,0,p.z-z-s);return Math.hypot(dx,dz,Math.max(0,p.y-2))};
const FR=new THREE.Frustum(),PM=new THREE.Matrix4(),BX=new THREE.Box3();
let fineSet,midSet;
function stream(){                                   // choose which tiles deserve detail right now
 FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));const p=cam.position,L=Q>1?.6:Q?.8:1;
 const seen=(x,z,s)=>{BX.min.set(x,.3,z);BX.max.set(x+s,4,z+s);return FR.intersectsBox(BX)};
 const want=(set,s,o,lim,max)=>{const r=[],cx=o[0]+p.x/s,cy=o[1]+p.z/s,n=Math.ceil(lim/s)+1;for(let i=Math.floor(cx)-n;i<=cx+n;i++)for(let j=Math.floor(cy)-n;j<=cy+n;j++){const k=i+'_'+j;if(!set.has(k))continue;const x=(i-o[0])*s,z=(j-o[1])*s,d=box(x,z,s);if(d<lim)r.push({k,x,z,d,w:d+(seen(x,z,s)?0:d<.8?1.5:lim)})}return r.sort((a,b)=>a.w-b.w).slice(0,max)};
 const F=want(fineSet,M.s,[M.ox,M.oy],(small?6.5:10)*L,Math.round((small?12:26)*L)),N=want(midSet,M.s*4,[M.ox/4,M.oy/4],(small?38:55)*L,Math.round((small?12:24)*L)),todo=[];
 for(const[l,map,f]of[[N,mid,false],[F,fine,true]]){const keep=new Set(l.map(t=>t.k));
  for(const t of map.values())if(!keep.has(t.k)&&!t.going&&(map.size>l.length+2||box(t.x,t.z,f?M.s:M.s*4)>(f?14:70)))drop(t);
  l.forEach((q,i)=>{let t=map.get(q.k);if(!t){t={k:q.k,x:q.x,z:q.z,fine:f,mask:0};map.set(q.k,t)}
   t.d=q.d;t.want=f?(i<(small?5:14)&&q.d<4?2048:1024):(i<(small?4:12)&&q.d<16?2048:1024);if(!t.going&&(!t.mesh||t.px<t.want)&&!(t.wait>performance.now())&&!(t.fail>4))todo.push([q.w*(f?1:.5)+(t.mesh?6:0),t]);
   if(f&&t.mesh){const ix=shared(256,q.d<(small?1.3:2.4)&&Q<2?1:2);if(t.mesh.geometry.index!==ix)t.mesh.geometry.setIndex(ix);
     if(q.d<4.2&&!t.trees&&t.u)grow(t);else if(q.d>6&&t.trees)bare(t)}})}
 todo.sort((a,b)=>a[0]-b[0]);for(const[,t]of todo){if(busy>=5)break;t.going=true;fetchTile(t)}
 $('busy').style.opacity=todo.length+uploads.length>2?1:0}

// ---------- trees and houses ----------
let treeMat,houseMat,G1,G2;const TQ=new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0]);
function kit(tx){tx.colorSpace=THREE.NoColorSpace;
 treeMat=new THREE.ShaderMaterial({side:2,uniforms:{map:{value:tx},sun:{value:SUN},haze:{value:HAZE.clone().convertLinearToSRGB()},fog:U.fog},
 vertexShader:`attribute vec3 o;attribute vec3 a;uniform vec3 sun;uniform float fog;varying vec2 vu;varying float L,F,D,sd;
 void main(){vec3 c=(modelMatrix*vec4(o,1.)).xyz,e=cameraPosition-c;float d=length(e);e/=d;vec3 R=normalize(vec3(e.z,0.,-e.x));vec3 T=normalize(cross(e,R));T=normalize(mix(vec3(0.,1.,0.),T,clamp(e.y*e.y*.75,0.,.8)));
 float s=dot(R,sun)>0.?1.:-1.;sd=clamp(abs(dot(R,sun)),0.,1.);float H=a.x,W=H*mix(.56,.76,fract(a.z*7.3));
 vec3 p=R*(position.x*W)+T*(position.y*H)-vec3(0.,H*.04,0.);float v=floor(fract(a.z*3.7)*4.);vu=vec2((v+.5+position.x*s*.98)/4.,position.y);
 L=a.y;D=d;F=1.-exp(-d*d*fog*fog);gl_Position=projectionMatrix*(modelViewMatrix*vec4(o,1.)+vec4((viewMatrix*vec4(p,0.)).xyz,0.));}`,
 fragmentShader:`uniform sampler2D map;uniform vec3 haze;varying vec2 vu;varying float L,F,D,sd;void main(){vec4 t=texture2D(map,vu);if(t.a<mix(.5,.26,smoothstep(.2,1.5,D)))discard;
 float snow=smoothstep(.45,.7,t.b);vec3 l=vec3(.50,.62,.80)*(.62+.38*vu.y)+vec3(1.02,.87,.68)*L*(.45+.55*vu.y);vec3 k=t.rgb*l*mix(.92,1.05,snow);k=(1.-exp(-2.*k))*1.03;gl_FragColor=vec4(mix(k,haze,F),1.);}`});
 scene.add(new THREE.HemisphereLight('#c4d8f4','#8b94a3',1.9));const sl=new THREE.DirectionalLight('#ffe3bd',2.5);sl.position.copy(SUN);scene.add(sl);houseMat=new THREE.MeshLambertMaterial({vertexColors:true});
 // one house, ridge along x, sized 1 x 1 x 1: walls with windows, wooden gables, balcony and a thick snow roof
 const v=[],k=[],tri=(a,b,c,...cs)=>{v.push(...a,...b,...c);for(let i=0;i<3;i++)k.push(...(cs[i]||cs[0]))},quad=(a,b,c,d,p,q)=>{tri(a,b,c,p,p,q);tri(a,c,d,p,q,q)};
 const X=.5,Z=.5,E=.62,pl=[.80,.77,.71],wd=[.30,.20,.14],sn=[.93,.95,1],ev=[.24,.17,.13],gl=[.10,.13,.18],bl=[.22,.14,.09];
 for(const z of[-1,1]){const o=z>0?[[-X,0,Z],[X,0,Z],[X,E*.5,Z],[-X,E*.5,Z],[X,E,Z],[-X,E,Z]]:[[X,0,-Z],[-X,0,-Z],[-X,E*.5,-Z],[X,E*.5,-Z],[-X,E,-Z],[X,E,-Z]];quad(o[0],o[1],o[2],o[3],pl,pl);quad(o[3],o[2],o[4],o[5],wd,wd);
  for(let r=0;r<2;r++)for(let i=0;i<4;i++){const a=-z*(.36-i*.24),b=a+z*.09,y=r?.36:.1,f=z*(Z+.006);quad([a,y,f],[b,y,f],[b,y+.13,f],[a,y+.13,f],gl,gl)}}
 for(const x of[-1,1]){const a=[x*X,0,x*Z],b=[x*X,0,-x*Z],c=[x*X,E*.5,-x*Z],d=[x*X,E*.5,x*Z],e=[x*X,E,-x*Z],f=[x*X,E,x*Z],g=[x*X,.98,0];quad(a,b,c,d,pl,pl);quad(d,c,e,f,wd,wd);tri(f,e,g,wd);
  for(let r=0;r<2;r++)for(let i=0;i<3;i++){const p=x*(.3-i*.27),q=p-x*.12,y=r?.38:.09,h=x*(X+.006);quad([h,y,p],[h,y,q],[h,y+.14,q],[h,y+.14,p],gl,gl)}
  const h=x*(X+.05);quad([h,.31,x*.42],[h,.31,-x*.42],[h,.37,-x*.42],[h,.37,x*.42],bl,bl)}
 const RX=.57,RZ=.62,ry=E-.085,t=.07;for(const z of[-1,1]){const A=[-z*RX,ry,z*RZ],B2=[z*RX,ry,z*RZ],C2=[z*RX,.98,0],D2=[-z*RX,.98,0],u=p=>[p[0],p[1]+t,p[2]];quad(u(A),u(B2),u(C2),u(D2),sn,sn);quad(A,B2,u(B2),u(A),ev,sn);quad(B2,C2,u(C2),u(B2),ev,sn);quad(D2,A,u(A),u(D2),ev,sn)}
 G1=new THREE.BufferGeometry();G1.setAttribute('position',new THREE.Float32BufferAttribute(v,3));G1.setAttribute('color',new THREE.Float32BufferAttribute(k,3));G1.computeVertexNormals();
 G2=new THREE.BoxGeometry(1,1,1).toNonIndexed();G2.translate(0,.5,0);const nn=G2.attributes.normal,fk=[];for(let i=0;i<nn.count;i++)fk.push(...(nn.getY(i)>.5?sn:[.60,.61,.63]));G2.setAttribute('color',new THREE.Float32BufferAttribute(fk,3))}
function grow(t){const u=t.u,j=t.j,N=j.n,g0=(a,b)=>bil(t.h,257,257,a,b)*UP;let o=257*257*2;const pu=u.subarray(o,o+N),pv=u.subarray(o+N,o+N*2),th=u.subarray(o+N*2,o+N*3),tl=u.subarray(o+N*3,o+N*3+(N+1>>1)),hs=u16(u,o+N*3+(N+1>>1),j.h*6);
 t.trees=[];groom(t);let n=0;const w=M.s/8;
 for(let i=0;i<64;i++){const K=j.c[i];if(!K)continue;const O=new Float32Array(K*3),A=new Float32Array(K*3);let lo=9,hi=0;for(let k=0;k<K;k++){const q=n+k,a=(i%8+(pu[q]+((q*4801)%991)/991)/256)/8,b=((i>>3)+(pv[q]+((q*6007)%983)/983)/256)/8,y=g0(a,b);O[k*3]=a*M.s;O[k*3+1]=y;O[k*3+2]=b*M.s;lo=Math.min(lo,y);hi=Math.max(hi,y);A[k*3]=(th[q]*4+2)/255*.046*UP;A[k*3+1]=(tl[q>>1]>>(q&1?4:0)&15)/15;A[k*3+2]=((q*7919)%9973)/9973}n+=K;
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(TQ,3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('o',new THREE.InstancedBufferAttribute(O,3));g.setAttribute('a',new THREE.InstancedBufferAttribute(A,3));g.instanceCount=K;
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(((i%8)+.5)*w,(lo+hi)/2,((i>>3)+.5)*w),Math.hypot(w*.72,(hi-lo)/2+.05));const m=new THREE.Mesh(g,treeMat);m.position.copy(t.mesh.position);m.updateMatrixWorld();scene.add(m);t.trees.push({m,g,K,c:g.boundingSphere.center.clone().add(m.position)})}
 const A=[],B2=[];for(let i=0;i<j.h;i++)(hs[i*6+2]/200*hs[i*6+3]/200>620?B2:A).push(i);const X=new THREE.Matrix4(),Qt=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),S3=new THREE.Vector3(),V=new THREE.Vector3(),K=new THREE.Color();
 t.houses=[[G1,A],[G2,B2]].filter(p=>p[1].length).map(([g,l])=>{const I=new THREE.InstancedMesh(g,houseMat,l.length);l.forEach((i,q)=>{const a=hs[i*6]/65535,b=hs[i*6+1]/65535,L=hs[i*6+2]/2e5,W=hs[i*6+3]/2e5;let h=hs[i*6+5]/1e6*UP;if(g==G1)h=Math.max(h,W*.62);
  Qt.setFromAxisAngle(Y,-hs[i*6+4]/300*Math.PI/180);S3.set(L,h+.0015,W);V.set(a*M.s,g0(a,b)-.0015,b*M.s);I.setMatrixAt(q,X.compose(V,Qt,S3));const r=((i*6151)%883)/883;I.setColorAt(q,K.setRGB(.86+r*.2,.84+r*.18,.82+((i*31)%97)/97*.2))});I.position.copy(t.mesh.position);I.updateMatrixWorld();I.computeBoundingSphere();scene.add(I);return I})}
// groomed snow: a draped ribbon along each piste with the groomer's ridges, seen from close by
const comb=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{},vertexShader:`attribute vec2 s;varying vec2 v;varying float d;void main(){v=s;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;m.xyz*=.9965;gl_Position=projectionMatrix*m;}`,
 fragmentShader:`varying vec2 v;varying float d;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 void main(){float e=1.-smoothstep(7.5,11.,abs(v.x)),w=v.x+sin(v.y*.021)*1.4,n=floor((w+40.)/5.4),q=fract((w+40.)/5.4);float a=(1.-smoothstep(.10,.34,d)),b=1.-smoothstep(.5,1.8,d);
 float g=sin(w*7.6)*.085*a,l=(h(vec2(n,3.))-.5)*.10*b-(1.-smoothstep(.0,.05,min(q,1.-q)))*.09*b,s=(g+l)*e;gl_FragColor=vec4(vec3(s>0.?1.:.22,s>0.?.98:.32,s>0.?.93:.5),abs(s)*1.5);}`});
function groom(t){const V=[],Sx=[],I=[],g0=(a,b)=>bil(t.h,257,257,a,b)*UP,W=[-11,-7,-3.5,0,3.5,7,11],x0=t.x,z0=t.z,s=M.s;
 for(const r of RUN){if(r.d>3||r.box[0]>x0+s||r.box[2]<x0||r.box[1]>z0+s||r.box[3]<z0)continue;let was=false;
  for(let i=0;i<r.N;i++){const x=r.x[i]-x0,z=r.z[i]-z0;if(x<0||z<0||x>s||z>s){was=false;continue}const a=Math.max(0,i-1),b=Math.min(r.N-1,i+1);let dx=r.x[b]-r.x[a],dz=r.z[b]-r.z[a];const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;const k=V.length/3;
   for(const w of W){const X=x-dz*w/1e3,Z=z+dx*w/1e3;V.push(X,g0(X/s,Z/s)+.0003,Z);Sx.push(w,i*r.step)}if(was)for(let j=0;j<6;j++)I.push(k-7+j,k+j,k-6+j,k-6+j,k+j,k+1+j);was=true}}
 if(!I.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('s',new THREE.Float32BufferAttribute(Sx,2));g.setIndex(I);const m=new THREE.Mesh(g,comb);m.position.copy(t.mesh.position);m.updateMatrixWorld();scene.add(m);t.comb=m}
function bare(t){if(t.comb){scene.remove(t.comb);t.comb.geometry.dispose();t.comb=null}for(const k of t.trees||[]){scene.remove(k.m);k.g.dispose()}for(const h of t.houses||[]){scene.remove(h);h.dispose()}t.trees=t.houses=null}
function thin(){const p=cam.position,q=[1,.65,.4][Q];for(const t of fine.values())if(t.trees)for(const k of t.trees){const d=k.c.distanceTo(p),f=d<1.1?1:d<5.5?Math.max(.12,Math.pow(1.1/d,1.25)):0;k.m.visible=f>0;k.g.instanceCount=Math.ceil(k.K*Math.min(1,f*q*(small?.9:1.3)))}}

// ---------- lines with a constant width on screen ----------
const col=h=>new THREE.Color(h).convertLinearToSRGB();
function fat(paths,o){let n=0,m=0;for(const L of paths){n+=L.length*2;m+=(L.length-1)*6}const a=new Float32Array(n*3),b=new Float32Array(n*3),c=new Float32Array(n*3),s=new Float32Array(n*2),k=new Float32Array(n*3),ix=new Uint32Array(m);let v=0,e=0;const c0=paths[0][0],O=[c0.x,0,c0.z];
 for(const L of paths)for(let i=0;i<L.length;i++){const p=L[i],q=L[i?i-1:0],r=L[i<L.length-1?i+1:i];for(const d of[-1,1]){a.set([p.x-O[0],p.y,p.z-O[2]],v*3);b.set([q.x-O[0],q.y,q.z-O[2]],v*3);c.set([r.x-O[0],r.y,r.z-O[2]],v*3);s[v*2]=d;s[v*2+1]=p.t||0;k[v*3]=p.c.r;k[v*3+1]=p.c.g;k[v*3+2]=p.c.b;v++}if(i<L.length-1){ix.set([v-2,v-1,v,v,v-1,v+1],e);e+=6}}
 const g=new THREE.BufferGeometry(),A=(t,d,z)=>g.setAttribute(t,new THREE.BufferAttribute(d,z));A('position',a,3);A('q',b,3);A('r',c,3);A('s',s,2);A('k',k,3);g.setIndex(new THREE.BufferAttribute(ix,1));
 const mt=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{res:U.res,t:o.t||U.t,fog:U.fog,w:{value:o.w},op:{value:o.op},soft:{value:o.soft||0},cut:{value:o.cut||0},lift:{value:o.lift||.004},mx:{value:o.mx||2.2}},
 vertexShader:`attribute vec3 q,r,k;attribute vec2 s;uniform vec2 res;uniform float w,lift,mx;varying vec3 vk;varying float e,vt,d;
 vec4 P(vec3 v){vec4 m=modelViewMatrix*vec4(v,1.);m.xyz*=1.-lift;return projectionMatrix*m;}
 void main(){vec4 a=P(q),b=P(position),c=P(r);vec2 A=a.xy/max(a.w,.001)*res,C=c.xy/max(c.w,.001)*res,D=C-A;float l=length(D);D=l>.001?D/l:vec2(1.,0.);
 float g=clamp(1.6/b.w,.78,mx);b.xy+=vec2(-D.y,D.x)*s.x*w*g/res*b.w;gl_Position=b;vk=k;e=s.x;vt=s.y;d=b.w;}`,
 fragmentShader:`uniform float op,soft,t,cut,fog;varying vec3 vk;varying float e,vt,d;void main(){float a=op*mix(1.,pow(1.-abs(e),2.),soft);if(cut>.5&&vt>t)a*=.28;a*=exp(-d*d*fog*fog*1.6);gl_FragColor=vec4(vk,a);}`});
 const me=new THREE.Mesh(g,mt);me.position.set(O[0],0,O[2]);me.frustumCulled=false;me.renderOrder=o.z||1;me.updateMatrixWorld();scene.add(me);return me}
// Arrowheads along a path, pointing the way it is skied. Each keeps its size on the screen; more of them appear as you come closer.
function arrows(paths,o){const P=[],Q=[],K=[],B=[],ST=.06,c0=paths[0][0],O=[c0.x,0,c0.z];
 for(const L of paths){const ac=[0];for(let i=1;i<L.length;i++)ac.push(ac[i-1]+Math.hypot(L[i].x-L[i-1].x,L[i].y-L[i-1].y,L[i].z-L[i-1].z));const len=ac[ac.length-1];if(len<.03)continue;
  let k=1;const at=s=>{s=Math.max(0,Math.min(len,s));while(k>1&&ac[k-1]>s)k--;while(k<L.length-1&&ac[k]<s)k++;const a=L[k-1],b=L[k],f=(s-ac[k-1])/(ac[k]-ac[k-1]||1);return[a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f]},n=Math.floor((len/2-.012)/ST);
  for(let j=-n;j<=n;j++){const s=len/2+j*ST,a=at(s-.01),b=at(s+.01),m=at(s);let v=0;if(j)while(!(j>>v&1))v++;P.push(m[0]-O[0],m[1],m[2]-O[2]);Q.push(b[0]-a[0],b[1]-a[1],b[2]-a[2]);B.push(j?v:-1,len);const c=L[k].c;K.push(c.r,c.g,c.b)}}
 const g=new THREE.InstancedBufferGeometry(),A=(t,d,z)=>g.setAttribute(t,new THREE.InstancedBufferAttribute(new Float32Array(d),z));g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);A('o',P,3);A('q',Q,3);A('b',B,2);A('k',K,3);g.instanceCount=P.length/3;
 const mt=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{res:U.res,fog:U.fog,op:{value:o.op||1},sz:{value:o.sz},gap:{value:o.gap||46},lift:{value:o.lift||.006},mx:{value:o.mx||1.7}},
 vertexShader:`attribute vec3 o,q,k;attribute vec2 b;uniform vec2 res;uniform float sz,gap,lift,mx,fog;varying vec2 u;varying vec3 vk;varying float al;
 vec4 P(vec3 v){vec4 m=modelViewMatrix*vec4(v,1.);m.xyz*=1.-lift;return projectionMatrix*m;}
 void main(){vec4 c=P(o),e=P(o+q),s=P(o-q);vec2 D=(e.xy/max(e.w,.001)-s.xy/max(s.w,.001))*res*.5;float l=length(D);D=l>.001?D/l:vec2(1.,0.);
 float px=l*(b.x<0.?b.y/.02*.9:3.*exp2(b.x));al=smoothstep(gap*.72,gap,b.x<0.?px*1.7:px)*smoothstep(.02,.05,c.w)*exp(-c.w*c.w*fog*fog*1.6);
 float r=sz*clamp(1.6/c.w,.85,mx)*1.5;u=position.xy*1.5;vk=k;if(al<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
 c.xy+=(D*position.x+vec2(-D.y,D.x)*position.y)*r/res*c.w;gl_Position=c;}`,
 fragmentShader:`uniform float op;varying vec2 u;varying vec3 vk;varying float al;void main(){vec2 p=vec2(u.x,abs(u.y)),a=vec2(.62,0.),d=vec2(-1.02,.92);float t=clamp(dot(p-a,d)/dot(d,d),0.,1.),m=length(p-a-d*t),w=fwidth(u.x)*1.1;
 float i=1.-smoothstep(.23-w*.5,.23+w*.5,m),e=1.-smoothstep(.47-w*.5,.47+w*.5,m);if(e<.01)discard;gl_FragColor=vec4(mix(vk*.42,vec3(1.),i),e*al*op);}`});
 const me=new THREE.Mesh(g,mt);me.position.set(O[0],0,O[2]);me.frustumCulled=false;me.renderOrder=o.z||2;me.updateMatrixWorld();scene.add(me);return me}
const kill=m=>{scene.remove(m);m.geometry.dispose();m.material.dispose()};

// ---------- pistes and lifts ----------
const DC=['#27b364','#1f7fe0','#e23a48','#15202b','#f08a1d'],DN=['Beginner','Easy','Intermediate','Difficult','Ungroomed route'];
let RUN=[];                                          // {z,n,r,d,len,x,z2,h}: one sample about every 10 m
async function readRuns(){const u=await unpack(M.rb);let N=0;for(const r of M.runs)N+=r[4];const X=new Int16Array(u.slice(0,N*2).buffer),Z=new Int16Array(u.slice(N*2,N*4).buffer),Y=u16(u,N*4,N);let k=0;
 RUN=M.runs.map((r,i)=>{const n=r[4],x=new Float32Array(n),z=new Float32Array(n),h=new Float32Array(n);let a=r[5],b=r[6];for(let j=0;j<n;j++,k++){a+=X[k];b+=Z[k];x[j]=a/1e4;z[j]=b/1e4;h[j]=Y[k]/16}
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let j=0;j<n;j++){x0=Math.min(x0,x[j]);x1=Math.max(x1,x[j]);z0=Math.min(z0,z[j]);z1=Math.max(z1,z[j])}
  const num=!r[2]&&/^\d+[a-z]?$/i.test(r[1]);return{i,zone:r[0],n:num?'':r[1],r:num?r[1]:r[2],d:r[3],len:r[7],N:n,x,z,h,box:[x0,z0,x1,z1],step:r[7]/(n-1)}})}
const zoneArt=new Map();let onlyZone=null;            // set to show the pistes and lifts of one ski area alone
const falls=r=>r.h[0]-r.h[r.N-1]>2;                  // nearly flat links get no arrows: their direction is not certain
function buildZone(i){const c=DC.map(col),o={i,m:[],stamp};const Zr=RUN.filter(r=>r.zone==i),paths=Zr.map(r=>{const L=[],st=2;for(let j=0;j<r.N;j+=st){const y=HD(r.x[j],r.z[j])?H(r.x[j],r.z[j]):r.h[j]/1e3*UP;L.push({x:r.x[j],y:y+.005,z:r.z[j],c:c[r.d]})}const e=r.N-1;L.push({x:r.x[e],y:r.h[e]/1e3*UP+.005,z:r.z[e],c:c[r.d]});return L});
 if(paths.length)o.m.push(fat(paths,{w:2.1,op:.78}));
 const dn=paths.filter((p,j)=>falls(Zr[j]));if(dn.length)o.m.push(o.ar=arrows(dn,{sz:6.3,op:.95}));
 const cab=col('#1d2b3a'),lf=M.lifts.filter(l=>l[0]==i&&l[2]!=5),cb=[],py=[];o.cars=[];
 for(const l of lf){const k=l[2],hi=[.013,.02,.011,.007,.001][k],p=l[3].map(q=>{const y=HD(q[0],q[1])?H(q[0],q[1]):q[2]*UP;if(k<4)py.push([q[0],y,q[1],hi]);return{x:q[0],y:y+hi,z:q[1],c:cab}});cb.push(p);if(k>3)continue;
  let len=0;const ac=[0];for(let j=1;j<p.length;j++)ac.push(len+=Math.hypot(p[j].x-p[j-1].x,p[j].y-p[j-1].y,p[j].z-p[j-1].z));const n=k==1?2:Math.min(70,Math.max(6,Math.round(len*2/[.09,9,.045,.05][k])));for(let j=0;j<n;j++)o.cars.push({p,ac,len,o:j/n,k})}
 if(cb.length)o.m.push(fat(cb,{w:.8,op:.85}));
 if(py.length){const m=new THREE.InstancedMesh(new THREE.BoxGeometry(.0011,1,.0011),new THREE.MeshBasicMaterial({color:'#46566a'}),py.length),x=new THREE.Matrix4();py.forEach((p,j)=>m.setMatrixAt(j,x.makeScale(1,p[3]+.002,1).setPosition(p[0],p[1]+p[3]/2,p[2])));m.frustumCulled=false;scene.add(m);o.py=m}
 if(o.cars.length){const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),o.cars.length),c0=[new THREE.Color('#c9273b'),new THREE.Color('#d8a31a'),new THREE.Color('#26323f'),new THREE.Color('#26323f')];o.cars.forEach((q,j)=>m.setColorAt(j,c0[q.k]));m.frustumCulled=false;scene.add(m);o.cm=m}
 zoneArt.set(i,o)}
function freeZone(o){o.m.forEach(kill);for(const k of['py','cm'])if(o[k]){scene.remove(o[k]);o[k].geometry.dispose();o[k].material.dispose();o[k].dispose()}zoneArt.delete(o.i)}
function zonesNear(){const p=cam.position;let made=0;const L=M.zones.map((z,i)=>({i,d:Math.max(0,Math.hypot(z.x-p.x,z.z-p.z,p.y-1.5)-z.r)})).sort((a,b)=>a.d-b.d);
 L.forEach(({i,d},k)=>{const o=zoneArt.get(i),keep=onlyZone==null?d<(small?26:45)&&k<(small?7:14):i==onlyZone;if(keep){if(!o&&!made){buildZone(i);made=1}else if(o&&o.stamp!=stamp&&!made&&!uploads.length&&d<6&&performance.now()-(o.at||0)>2500){freeZone(o);buildZone(i);zoneArt.get(i).at=performance.now();made=1}}else if(o)freeZone(o);
  const a=zoneArt.get(i);if(a){a.near=d<5;if(a.py)a.py.visible=a.near;if(a.cm)a.cm.visible=a.near}})}
const CX=new THREE.Matrix4();ticks.push(t=>{for(const o of zoneArt.values())if(o.near&&o.cm){o.cars.forEach((c,i)=>{const f=(c.o+t*[.005,.008,.0028,.0025][c.k]/(c.len*2))%1,up=f<.5,d=(up?f*2:2-f*2)*c.len;let k=1;while(k<c.ac.length-1&&c.ac[k]<d)k++;const a=c.p[k-1],b=c.p[k],g=(d-c.ac[k-1])/(c.ac[k]-c.ac[k-1]||1),s=[.0026,.005,.0017,.0009][c.k],L=Math.hypot(b.x-a.x,b.z-a.z)||1,w=up?.0026:-.0026;
  CX.makeScale(s,s*1.05,s).setPosition(a.x+(b.x-a.x)*g-(b.z-a.z)/L*w,a.y+(b.y-a.y)*g-s*.9,a.z+(b.z-a.z)*g+(b.x-a.x)/L*w);o.cm.setMatrixAt(i,CX)});o.cm.instanceMatrix.needsUpdate=true}});

// ---------- sky ----------
function sky(){const g=new THREE.SphereGeometry(200,32,24),m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,
 vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float a=0.,k=.5;for(int i=0;i<5;i++){a+=k*n(p);p=p*2.03+vec2(3.1,1.7);k*=.5;}return a;}
 void main(){float y=max(d.y,0.);vec3 a=vec3(.737,.812,.902),b=vec3(.43,.62,.86),c=vec3(.13,.31,.60);vec3 k=mix(a,b,smoothstep(0.,.22,y));k=mix(k,c,smoothstep(.18,.8,y));float s=max(dot(normalize(d),normalize(vec3(.83,.36,-.33))),0.);
 k+=vec3(1.,.72,.42)*(pow(s,6.)*.28+pow(s,60.)*.35+pow(s,1400.)*2.);vec2 q=d.xz/(d.y+.16)*vec2(1.1,2.6);float cl=smoothstep(.5,.86,fb(q+fb(q*1.7)*.7))*smoothstep(.02,.2,d.y);k=mix(k,vec3(.97,.97,.985),cl*.6);gl_FragColor=vec4(k,1.);}`});
 const s=new THREE.Mesh(g,m);s.renderOrder=-1;s.frustumCulled=false;scene.add(s);ticks.push(()=>s.position.copy(cam.position))}

async function buildBase(){const g=async(u,k)=>{const r=await fetch(u);if(!r.ok)throw Error(u);bar();return r[k]()};let n=0;const bar=()=>$('lb').style.width=++n*25+'%';
 const[m,b,im,tr]=await Promise.all([g('map.json','json'),g('base.json','json'),g('base.webp','blob'),g('trees.png','blob')]);M=m;B=b;
 B.w=B.nx*32+1;B.v=B.ny*32+1;B.h=heights(await unpack(B.b),B.w,B.v);await readRuns();fineSet=new Set(M.fine);M.fine.forEach((k,i)=>where.set(k,i>>2));midSet=new Set(M.mid);
 const bmp=await createImageBitmap(im),t=new THREE.Texture(bmp);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;t.needsUpdate=true;const mat=new THREE.MeshBasicMaterial({map:t});
 for(let j=0;j<B.ny;j++)for(let i=0;i<B.nx;i++){const a=B.x+i,c=B.y+j,ge=sixteen(B.h,B.w,j*32*B.w+i*32,0,0,S11(),8,(u,v)=>[(i+u)/B.nx,(j+v)/B.ny],.3),me=new THREE.Mesh(ge,mat);me.position.set((a-M.ox/4)*S11(),0,(c-M.oy/4)*S11());me.updateMatrixWorld();scene.add(me);cells.set(a+'_'+c,{ij:[a,c],mesh:me,mask:0})}
 const tb=await createImageBitmap(tr,{premultiplyAlpha:'none'}),cv=document.createElement('canvas');cv.width=tb.width;cv.height=tb.height;cv.getContext('2d').drawImage(tb,0,0);kit(new THREE.CanvasTexture(cv));sky()}
