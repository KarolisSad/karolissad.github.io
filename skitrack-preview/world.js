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
const SRC=window.SRC||'';                             // where the big map files live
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

// one small repeating picture holds the snow surface: how each bump catches the sun, and its height
const GR=(()=>{const n=256,h=new Float32Array(n*n);let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 for(let c=8,a=1;c<=128;c*=2,a*=.52){const g=Array.from({length:c*c},rnd),q=n/c;for(let j=0;j<n;j++)for(let i=0;i<n;i++){let x=i/q,y=j/q,I=x|0,J=y|0;x-=I;y-=J;x=x*x*(3-2*x);y=y*y*(3-2*y);const A=(u,v)=>g[(J+v)%c*c+(I+u)%c];h[j*n+i]+=a*((A(0,0)*(1-x)+A(1,0)*x)*(1-y)+(A(0,1)*(1-x)+A(1,1)*x)*y)}}
 const d=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,e=h[k]-h[(j+n-1)%n*n+(i+2)%n];d[k*4]=Math.max(0,Math.min(255,128+e*420));d[k*4+1]=Math.max(0,Math.min(255,h[k]*125));d[k*4+2]=rnd()*255;d[k*4+3]=255}
 const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
const SH={map:{value:null},mat:{value:new THREE.Matrix4()},on:{value:0},px:{value:1/2048}};
const SHF=`uniform highp sampler2DShadow shT;uniform float shOn,shPx;
 float shade(vec3 c,float bias){vec2 e=abs(c.xy-.5)*2.;float f=(1.-smoothstep(.78,.98,max(e.x,e.y)))*shOn;if(f<=0.)return 0.;float z=c.z-bias,r=shPx*1.25;
 float s=texture(shT,vec3(c.xy,z))+texture(shT,vec3(c.xy+vec2(r,r*.5),z))+texture(shT,vec3(c.xy+vec2(-r*.5,r),z))+texture(shT,vec3(c.xy-vec2(r,r*.5),z))+texture(shT,vec3(c.xy+vec2(r*.5,-r),z));return(1.-s*.2)*f;}`;
function near(m){m.onBeforeCompile=s=>{Object.assign(s.uniforms,{gr:{value:GR},shT:SH.map,shM:SH.mat,shOn:SH.on,shPx:SH.px});
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp,sc;varying float vd;uniform mat4 shM;').replace('#include <project_vertex>','#include <project_vertex>\nwp=position;vd=length(mvPosition.xyz);sc=(shM*modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 wp,sc;varying float vd;uniform sampler2D gr;${SHF}`)
 .replace('#include <map_fragment>',`#include <map_fragment>
 {float a=1.-smoothstep(.5,2.6,vd);if(a>0.){vec3 c=diffuseColor.rgb;vec4 g1=texture2D(gr,wp.xz*7.);
 float hi=max(c.r,c.g),veg=smoothstep(-.30,-.06,(hi-c.b)/max(hi,.02))*(1.-smoothstep(.42,.74,c.g)),dk=1.-smoothstep(.03,.22,c.g);
 vec3 fl=mix(vec3(.42,.51,.70),vec3(.76,.80,.88),smoothstep(.02,.60,c.g))*(.86+.28*g1.g);c=mix(c,fl,max(veg*.95,dk*.6)*a);
 c=mix(c,c.g*mix(vec3(.70,.86,1.24),vec3(1.01,.99,.96),smoothstep(.25,.75,c.g)),a*.8);
 float w=smoothstep(.12,.45,c.b),b=1.-smoothstep(.10,.7,vd),q=(g1.r-.5)*.34*a;
 if(b>0.){vec4 g2=texture2D(gr,wp.zx*41.),g3=texture2D(gr,wp.xz*190.);q+=((g2.r-.5)*.34+(g3.r-.5)*.26*b)*b;c+=step(.985,g3.b*g2.b*1.02)*b*b*w*.25;}
 c*=1.+q*mix(.6,1.,w);
 float s=shade(sc,.00004);c=mix(c,min(c,vec3(.21,.31,.55)*(.86+q*.9+.2*g1.g)*mix(.75,1.,w)),s*.92);diffuseColor.rgb=c;}}`)};return m}

const aniso=Math.min(8,R.capabilities.getMaxAnisotropy());
async function picture(blob,px){const b=await createImageBitmap(blob);let im=b;if(px<b.width){im=document.createElement('canvas');im.width=im.height=px;const c=im.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(b,0,0,px,px);b.close()}
 const t=new THREE.Texture(im);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;t.needsUpdate=true;t.onUpdate=()=>{if(im.close)im.close();else im.width=im.height=0;t.onUpdate=null};return t}

let busy=0;const uploads=[],where=new Map(),packs=new Map();   // four neighbouring tiles share one data file
function pack4(i){let p=packs.get(i);if(!p){p=fetch(SRC+'d/g'+i+'.json').then(r=>{if(!r.ok)throw Error('d/g'+i+' '+r.status);return r.json()});p.catch(()=>packs.delete(i));packs.set(i,p);if(packs.size>10)packs.delete(packs.keys().next().value)}return p}
async function fetchTile(t){busy++;try{const g=async(u,k)=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);return r[k]()};
  if(!t.blob){if(t.fine){const[b,p]=await Promise.all([g(SRC+'a/'+t.k+'.webp','blob'),pack4(where.get(t.k))]);t.blob=b;if(!t.h)t.j=p[t.k]}
   else{const j=await g(SRC+'d/m'+t.k+'.json','json'),s=atob(j.pic),n=new Uint8Array(s.length);for(let i=0;i<s.length;i++)n[i]=s.charCodeAt(i);t.blob=new Blob([n],{type:'image/webp'});delete j.pic;if(!t.h)t.j=j}}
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
     if(q.d<4.2&&!t.trees&&t.u)grow(t);else if(t.trees&&!t.houses&&t.hw<performance.now()){t.hw=1/0;village(t)}else if(q.d>6&&t.trees)bare(t)}})}
 todo.sort((a,b)=>a[0]-b[0]);for(const[,t]of todo){if(busy>=5)break;t.going=true;fetchTile(t)}
 $('busy').style.opacity=todo.length+uploads.length>2?1:0}

// ---------- trees and houses ----------
let treeMat,houseMat,G1;const TQ=new Float32Array([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0]);
function kit(tx){tx.colorSpace=THREE.NoColorSpace;
 treeMat=new THREE.ShaderMaterial({side:2,uniforms:{map:{value:tx},sun:{value:SUN},haze:{value:HAZE.clone().convertLinearToSRGB()},fog:U.fog},
 vertexShader:`attribute vec3 o;attribute vec3 a;uniform vec3 sun;uniform float fog;varying vec2 vu;varying float L,F,D,sd;
 void main(){vec3 c=(modelMatrix*vec4(o,1.)).xyz,e=cameraPosition-c;float d=length(e);e/=d;vec3 R=normalize(vec3(e.z,0.,-e.x));vec3 T=normalize(cross(e,R));T=normalize(mix(vec3(0.,1.,0.),T,clamp(e.y*e.y*.75,0.,.8)));
 float s=dot(R,sun)>0.?1.:-1.;sd=clamp(abs(dot(R,sun)),0.,1.);float H=a.x,W=H*mix(.56,.76,fract(a.z*7.3));
 vec3 p=R*(position.x*W)+T*(position.y*H)-vec3(0.,H*.04,0.);float v=floor(fract(a.z*3.7)*4.);vu=vec2((v+.5+position.x*s*.98)/4.,position.y);
 L=a.y;D=d;F=1.-exp(-d*d*fog*fog);gl_Position=projectionMatrix*(modelViewMatrix*vec4(o,1.)+vec4((viewMatrix*vec4(p,0.)).xyz,0.));}`,
 fragmentShader:`uniform sampler2D map;uniform vec3 haze;varying vec2 vu;varying float L,F,D,sd;void main(){vec4 t=texture2D(map,vu);if(t.a<mix(.5,.26,smoothstep(.2,1.5,D)))discard;if(D<.05&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(.022,.05,D))discard;
 float snow=smoothstep(.40,.72,t.b);vec3 l=vec3(.50,.62,.80)*(.62+.38*vu.y)+vec3(1.02,.87,.68)*L*(.45+.55*vu.y);vec3 k=t.rgb*l*mix(1.25,1.12,snow)*mix(1.,.74,smoothstep(.15,1.6,D));k=(1.-exp(-2.*k))*1.03;gl_FragColor=vec4(mix(k,haze,F),1.);}`});
 scene.add(new THREE.HemisphereLight('#c4d8f4','#8b94a3',1.9));const sl=new THREE.DirectionalLight('#ffe3bd',2.5);sl.position.copy(SUN);scene.add(sl);houseKit()}
// One house for all: walls, gables, roof with overhang and snow, balcony and chimney. The shader sizes it in real metres.
let houseSh,treeSh;const HV=`attribute vec4 b;attribute vec4 m;attribute vec3 n;attribute vec3 o;attribute vec3 s;attribute vec4 r;
 varying vec3 vn,q;flat varying vec4 k;varying vec2 z2;flat varying float pt;
 vec3 place(){float kd=r.y,L=s.x,W=s.z,h=s.y,fl=step(.5,kd)*step(kd,1.5),tw=step(3.5,kd),ch=step(1.5,kd)*step(kd,2.5);
 float rise=fl>.5?.2:tw>.5?h*.42:min(W*.5*(ch>.5?.95:.40+.12*fract(r.z*9.)),h*.55),ev=fl>.5?h-.2:tw>.5?h*.66:max(h*1.08-rise,h*.48),ov=fl>.5?.12:tw>.5?.25:kd>2.5?.45:min(1.35,.35+W*.085),sl=rise/(W*.5),T=fl>.5?.45:tw>.5?.1:.72;
 float nf=max(1.,floor(ev/2.75)),fh=ev/nf;vec3 p;pt=m.w;q=position;vec3 N=n;
 if(m.w<4.5){float x=position.x*(tw>.5&&b.x>.5?0.:1.);p=vec3(x*L+b.y*ov,position.y<0.?-r.w:position.y*ev+b.x*rise-abs(b.z)*ov*sl+b.w*T,position.z*W+b.z*ov);if(m.w>1.5&&m.w<2.5)N=normalize(vec3(0.,W*.5,n.z*rise));if(m.w>1.2&&m.w<1.5&&tw>.5){pt=2.;N=normalize(vec3(n.x*rise,W*.5,0.));}}
 else if(m.w<5.5){float on=step(kd,.5)*step(1.5,nf)*step(6.5,W)*step(.25,r.z);p=vec3(position.x*L,fh*(nf-1.),position.z*W*.86)*on+m.xyz*on;}
 else{float on=(1.-tw)*(1.-ch)*step(kd,1.5)*step(7.,W);p=vec3(L*(.12+.2*r.z),ev+rise*(fl>.5?1.:.62),W*(fl>.5?-.18:.16))*on+m.xyz*on*(fl>.5?vec3(4.5,.9,3.2):vec3(1.));}
 q=vec3(m.w>.5&&m.w<1.6?p.z+W*.5:p.x+L*.5,p.y,m.w>.5&&m.w<1.6?W:L);k=vec4(kd,r.z,ev,nf);z2=vec2(b.w,W);
 float c=cos(r.x),d=sin(r.x);vn=vec3(N.x*c-N.z*d,N.y,N.x*d+N.z*c);return o+vec3(p.x*c-p.z*d,p.y*${UP},p.x*d+p.z*c)*.001;}`;
function houseKit(){const P=[],Bx=[],Mx=[],Nx=[];
 const V=(p,b,m,n,t)=>{P.push(...p);Bx.push(...b);Mx.push(...m,t);Nx.push(...n)},Z4=[0,0,0,0],Z3=[0,0,0],quad=(a,n,t)=>{for(const i of[0,1,2,0,2,3])V(a[i][0],a[i][1]||Z4,a[i][2]||Z3,n,t)};
 for(const z of[-.5,.5])quad([[[-.5,-1,z]],[[.5,-1,z]],[[.5,1,z]],[[-.5,1,z]]],[0,0,z*2],0);
 for(const x of[-.5,.5]){quad([[[x,-1,-.5]],[[x,-1,.5]],[[x,1,.5]],[[x,1,-.5]]],[x*2,0,0],1);for(const a of[[[x,1,-.5],Z4],[[x,1,.5],Z4],[[x,1,0],[1,0,0,0]]])V(a[0],a[1],Z3,[x*2,0,0],1.4)}
 for(const d of[-1,1]){const E=(x,t)=>[[x*.5,1,d*.5],[0,x,d,t]],G=(x,t)=>[[x*.5,1,0],[1,x,0,t]];
  quad([E(-1,1),E(1,1),G(1,1),G(-1,1)],[0,1,d],2);quad([E(-1,0),E(1,0),G(1,0),G(-1,0)],[0,-1,0],4);quad([E(-1,0),E(1,0),E(1,1),E(-1,1)],[0,0,d],3);for(const x of[-1,1])quad([E(x,0),G(x,0),G(x,1),E(x,1)],[x,0,0],3)}
 const X=1.25,Y=.95;quad([[[.5,0,-.5],,[X,0,0]],[[.5,0,.5],,[X,0,0]],[[.5,0,.5],,[X,Y,0]],[[.5,0,-.5],,[X,Y,0]]],[1,0,0],5);quad([[[.5,0,-.5],,[0,.02,0]],[[.5,0,.5],,[0,.02,0]],[[.5,0,.5],,[X,.02,0]],[[.5,0,-.5],,[X,.02,0]]],[0,1,0],5.2);
 for(const z of[-.5,.5])quad([[[.5,0,z]],[[.5,0,z],,[X,0,0]],[[.5,0,z],,[X,Y,0]],[[.5,0,z],,[0,Y,0]]],[0,0,z*2],5);
 const c=.42,h=1.9;for(const[n,u]of[[[1,0,0],[[c,-1,-c],[c,-1,c],[c,h,c],[c,h,-c]]],[[-1,0,0],[[-c,-1,-c],[-c,-1,c],[-c,h,c],[-c,h,-c]]],[[0,0,1],[[-c,-1,c],[c,-1,c],[c,h,c],[-c,h,c]]],[[0,0,-1],[[-c,-1,-c],[c,-1,-c],[c,h,-c],[-c,h,-c]]],[[0,1,0],[[-c,h,-c],[c,h,-c],[c,h,c],[-c,h,c]]]])quad(u.map(w=>[[0,0,0],Z4,w]),n,n[1]?7:6);
 G1=new Map(Object.entries({position:[P,3],b:[Bx,4],m:[Mx,4],n:[Nx,3]}).map(([k,[a,z]])=>[k,new THREE.BufferAttribute(new Float32Array(a),z)]));
 houseMat=new THREE.ShaderMaterial({side:2,uniforms:{sun:{value:SUN},haze:{value:HAZE.clone().convertLinearToSRGB()},fog:U.fog,shT:SH.map,shM:SH.mat,shOn:SH.on,shPx:SH.px},
 vertexShader:HV+`uniform mat4 shM;uniform float fog;varying float D,F;varying vec3 sc;void main(){vec3 p=place();vec4 v=modelViewMatrix*vec4(p,1.);D=-v.z;F=1.-exp(-D*D*fog*fog);sc=(shM*modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*v;}`,
 fragmentShader:`uniform vec3 sun,haze;varying vec3 vn,q,sc;flat varying vec4 k;varying vec2 z2;flat varying float pt;varying float D,F;${SHF}
 float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float bx(float p,float a,float b,float w){return clamp((p-a)/w+.5,0.,1.)*clamp((b-p)/w+.5,0.,1.);}
 void main(){vec3 N=normalize(vn);float R=k.y,kd=k.x,ev=k.z,nf=k.w,occ=1.,gloss=0.;vec3 c,glow=vec3(0.);
 const vec3 SN=vec3(.95,.965,1.);float fine=1.-smoothstep(.12,.5,D);
 vec3 wood=mix(vec3(.40,.25,.14),vec3(.24,.155,.10),fract(R*5.3));if(fract(R*17.)>.8)wood=vec3(.42,.38,.34);
 if(pt<1.6){                                          // walls
  float u=q.x,v=q.y,Wd=q.z,fh=ev/nf,wu=max(fwidth(u),.01),wv=max(fwidth(v),.01);bool flat1=kd>.5&&kd<1.5,shed=kd>2.5&&kd<3.5,old=kd>1.5&&kd<2.5||kd>3.5;
  vec3 pl=R<.45?vec3(.90,.88,.83):R<.62?vec3(.91,.83,.66):R<.74?vec3(.86,.79,.70):R<.86?vec3(.82,.84,.84):vec3(.89,.74,.62);if(old)pl=vec3(.92,.90,.85);if(flat1)pl=R<.4?vec3(.78,.79,.79):R<.65?vec3(.88,.87,.84):R<.85?vec3(.55,.56,.57):vec3(.50,.37,.26);
  float wl=old||flat1?99.:shed?(fract(R*7.)>.35?-9.:99.):R>.9?99.:fract(R*3.1)>.72?-9.:nf>1.5?fh*(nf-1.)-.1:ev-.4;float wd=pt>1.2&&!old&&!flat1?1.:step(wl,v);
  float pk=abs(fract(u/.19)-.5);vec3 wc=wood*(1.-.35*smoothstep(.36,.48,pk)*fine)*(.88+.24*h1(vec2(floor(u/.19),R*91.)));c=mix(pl,wc,wd);
  c=mix(c,vec3(.52,.51,.50),step(v,.45)*(1.-step(wl,-1.))*(shed?0.:1.));
  float cs=flat1?3.4:old?3.9:2.55,nc=max(1.,floor((Wd-.8)/cs)),cw=(Wd-.8)/nc,i=floor((u-.4)/cw),x=(fract((u-.4)/cw)-.5)*cw,j=floor(v/fh),y=v-j*fh;
  float ok=step(0.,v)*step(0.,i)*step(i,nc-1.)*(pt>1.2?(old||shed?0.:step(abs(u-Wd*.5),cw*.55+.2)*step(v,ev+min(2.6,Wd*.1+.8))*step(9.,Wd)):step(j,nf-1.))*(1.-smoothstep(.55,1.5,max(wu,wv)));
  if(shed)ok*=step(.55,h1(vec2(i,R*7.)))*step(3.2,Wd);
  if(ok>0.){float id=h1(vec2(i+R*37.,j+R*71.+pt)),ww=flat1?1.32:old?.45:.55+.12*step(.7,fract(R*23.)),y0=flat1?.85:old?1.:.92,y1=flat1?2.3:old?3.1:2.15;y1=min(y1,fh-.3);
   if(!flat1&&!old&&nf>1.5&&j>0.5&&pt>.5)y0=.12;                       // balcony doors on the gable
   if(!old&&j<.5&&abs(i-floor(nc*.5))<.5&&pt<.5){y0=0.;ww=.55;}
   float fr=bx(x,-ww-.11,ww+.11,wu)*bx(y,y0-.11,y1+.11,wv),gs=bx(x,-ww,ww,wu)*bx(y,y0,y1,wv),mu=1.-.8*bx(x,-.035,.035,wu)*fine;
   if(!flat1&&!old&&!shed&&fract(R*29.)>.4){float st=(bx(x,-ww-.72,-ww-.13,wu)+bx(x,ww+.13,ww+.72,wu))*bx(y,y0-.05,y1+.05,wv);vec3 sh=fract(R*43.)>.5?vec3(.17,.30,.20):wood*.9;c=mix(c,sh*(1.-.25*fine*step(.5,fract(y/.12))),st*ok);}
   c=mix(c,flat1?vec3(.25,.27,.29):wd>.5?vec3(.80,.76,.70):vec3(.93),fr*ok);
   vec3 gl=mix(vec3(.10,.14,.19),vec3(.36,.47,.60),smoothstep(y0,y1,y)*.55+.35*fract(id*7.));c=mix(c,gl*mu,gs*ok);
   if(id>.84){glow=vec3(1.,.70,.34)*.62*gs*ok*mu;}
   c=mix(c,SN,bx(x,-ww-.12,ww+.12,wu)*bx(y,y0-.17,y0-.02,wv)*ok*.85*step(.2,y0));}          // snow on the sills
  occ=1.-.38*smoothstep(ev-1.5,ev-.1,v)*step(pt,1.2)*(flat1?.25:1.);occ*=.80+.20*smoothstep(0.,2.4,v);
  c=mix(c,SN,1.-smoothstep(.12,.42,v+.22*sin(u*1.7+R*9.)));}
 else if(pt<2.5){c=SN;if(kd>3.5){c=mix(vec3(.30,.17,.13),SN,.22);}else{float e=smoothstep(.0,1.,abs(sin(q.x*.9+R*20.)))*.03;c-=e;}}                             // snow on the roof
 else if(pt<3.5)c=mix(wood*.62,SN,step(.36,z2.x));
 else if(pt<4.5){c=wood*.55;occ=.6;}
 else if(pt<5.1){float v=fract(q.y*1.),b=step(.32,fract(q.x*0.+gl_FragCoord.x*0.+dot(q.xz,vec2(1.,0.))*4.));c=wood*.82;}
 else if(pt<5.5)c=SN*.96;
 else if(pt<6.5)c=kd>.5?vec3(.62,.64,.66):vec3(.80,.77,.72);
 else c=SN;
 float nl=dot(N,sun);if(pt>2.6&&pt<3.4&&false)nl=abs(nl);float s=pt<1.6||pt>2.6?shade(sc,.0006):shade(sc,.0004);float lit=max(nl,0.)*(1.-s*.9)*(pt<1.2?mix(1.,occ,.8):1.);
 vec3 l=vec3(.47,.59,.82)*(.72+.34*N.y)*occ+vec3(1.12,.94,.72)*lit;vec3 o=c*l;o=(1.-exp(-1.75*o))*1.08+glow*(1.-.5*lit);gl_FragColor=vec4(mix(o,haze,F),1.);}`});
 houseSh=new THREE.ShaderMaterial({side:2,colorWrite:false,vertexShader:HV+'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(place(),1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});
 treeSh=new THREE.ShaderMaterial({side:2,colorWrite:false,uniforms:{map:treeMat.uniforms.map,sun:{value:SUN}},vertexShader:`attribute vec3 o;attribute vec3 a;uniform vec3 sun;varying vec2 vu;void main(){vec3 R=normalize(vec3(sun.z,0.,-sun.x));float H=a.x,W=H*mix(.56,.76,fract(a.z*7.3));float v=floor(fract(a.z*3.7)*4.);vu=vec2((v+.5+position.x*.98)/4.,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(o+R*position.x*W+vec3(0.,position.y*H-H*.04,0.),1.);}`,
 fragmentShader:'uniform sampler2D map;varying vec2 vu;void main(){if(texture2D(map,vu).a<.4)discard;gl_FragColor=vec4(1.);}'})}
const tall=(u,n,i)=>u[5*n+i]/1e3>14&&u[2*n+i]/200<12&&u[5*n+i]/1e3>1.7*u[2*n+i]/200;
const near2=(u,n,i)=>{for(let q=0;q<n;q++)if(u[6*n+q]==2&&Math.hypot(u[q]-u[i],u[n+q]-u[n+i])/65535*M.s*1e3<u[2*n+q]/400+14)return true;return false};
function build(t,u){const j=t.j,n=u.length/7,g0=(a,b)=>bil(t.h,257,257,a,b)*UP,O=[],S=[],Z=[];let n2=0,lo=9,hi=0;
 const put=(x,y,z,L,h,W,an,k,r,dn)=>{O.push(x,y,z);S.push(L,h,W);Z.push(an,k,r,dn);n2++;lo=Math.min(lo,y);hi=Math.max(hi,y)};
 const TW=[];for(let i=0;i<n;i++)if(tall(u,n,i)&&u[6*n+i]!=1)TW.push(i);                 // church towers have outlines of their own in most towns
 for(let i=0;i<n;i++){const a=u[i]/65535,b=u[n+i]/65535,L=u[2*n+i]/200,W=u[3*n+i]/200,an=u[4*n+i]/300*Math.PI/180,h=u[5*n+i]/1e3,own=k=>k==2&&TW.some(q=>Math.hypot(u[q]-u[i],u[n+q]-u[n+i])/65535*M.s*1e3<L*.5+14),k0=u[6*n+i],k=TW.includes(i)&&(k0==2||near2(u,n,i))?4:k0,c=Math.cos(an),d=Math.sin(an),e=M.s*1e3,y=g0(a,b);let mn=y;
  for(const[p,q]of[[1,1],[1,-1],[-1,1],[-1,-1]])mn=Math.min(mn,g0(a+(p*L*c-q*W*d)/2/e,b+(p*L*d+q*W*c)/2/e));const dn=Math.min(9,(y-mn)*1e3/UP+.6),r=((Math.round(a*3e4)*6151+Math.round(b*3e4)*31)%883)/883;
  put(a*M.s,y,b*M.s,L,k==4?h*1.45:h,W,an,k,r,dn);if(k==2&&L>13&&W>6&&!own(k)){const f=L/2+.6,s=Math.min(6,W*.5);put(a*M.s-f*c/1e3,y,b*M.s-f*d/1e3,s,Math.max(21,h*2.5),s,an,4,r,dn)}}
 const g=new THREE.InstancedBufferGeometry();for(const[k,a]of G1)g.setAttribute(k,a);const A=(k,a,z)=>g.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(a),z));A('o',O,3);A('s',S,3);A('r',Z,4);g.instanceCount=n2;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(M.s/2,(lo+hi)/2,M.s/2),M.s*.72+(hi-lo)/2);
 const m=new THREE.Mesh(g,houseMat);m.position.copy(t.mesh.position);m.updateMatrixWorld();scene.add(m);t.houses=[m];twin(m,houseSh);sunAt.dirty=true}
async function village(t){try{if(!t.hb){const r=await fetch('h/'+t.k+'.bin?v=1');if(!r.ok)throw Error(r.status);t.hb=new Uint16Array(await r.arrayBuffer())}if(t.trees&&!t.dead&&!t.houses&&t.hb.length)uploads.push(()=>{if(t.trees&&!t.dead&&!t.houses)build(t,t.hb)})}catch(e){t.hw=performance.now()+4000}}

// ---------- sun shadows ----------
// Trees and houses are drawn once from the sun's side into a depth picture, and again only after the view has moved on.
const dusk=new THREE.Scene(),sunCam=new THREE.OrthographicCamera(-1,1,1,-1,0,9),sunAt={x:0,z:0,r:0,at:0,px:0,dirty:true};dusk.matrixWorldAutoUpdate=false;let sunRT=null;
function twin(m,mt){const w=new THREE.Mesh(m.geometry,mt);w.position.copy(m.position);w.updateMatrixWorld();w.matrixAutoUpdate=false;dusk.add(w);m.userData.w=w}
const untwin=m=>{if(m.userData.w){dusk.remove(m.userData.w);m.userData.w=null}};
const FW=new THREE.Vector3();
// the ground's shader needs a real depth picture at all times, so an empty one is made before anything is drawn
function sunMap(n){if(sunRT){sunRT.depthTexture.dispose();sunRT.dispose()}const d=new THREE.DepthTexture(n,n,THREE.UnsignedIntType);d.compareFunction=THREE.LessEqualCompare;d.minFilter=d.magFilter=THREE.LinearFilter;
 sunRT=new THREE.WebGLRenderTarget(n,n,{depthTexture:d,generateMipmaps:false});SH.map.value=d;SH.px.value=1/n;sunAt.px=n;const o=R.getRenderTarget();R.setRenderTarget(sunRT);R.clear();R.setRenderTarget(o)}
function sunlight(now){const want=Q>1?0:Q||small&&devicePixelRatio<2?1024:2048;if(!want){SH.on.value=0;return}
 cam.getWorldDirection(FW);const p=cam.position,up=Math.max(.02,p.y-H(p.x,p.z));let d=Math.min(up/Math.max(.12,-FW.y),1.7);if(up>3.2){SH.on.value=0;return}
 const r=Math.min(1.5,Math.max(.32,d*1.05)),x=p.x+FW.x*d,z=p.z+FW.z*d,mv=Math.hypot(x-sunAt.x,z-sunAt.z);
 if(!(sunAt.dirty&&now-sunAt.at>250)&&mv<sunAt.r*.16&&Math.abs(r/sunAt.r-1)<.18)return;if(now-sunAt.at<90)return;if(sunAt.px!=want)sunMap(want);
 const y=H(x,z);sunAt.x=x;sunAt.z=z;sunAt.r=r;sunAt.at=now;sunAt.dirty=false;sunCam.left=sunCam.bottom=-r;sunCam.right=sunCam.top=r;sunCam.updateProjectionMatrix();sunCam.position.set(x,y,z).addScaledVector(SUN,4);sunCam.lookAt(x,y,z);sunCam.updateMatrixWorld();
 SH.mat.value.makeTranslation(.5,.5,.5).multiply(PM.makeScale(.5,.5,.5)).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse);
 const o=R.getRenderTarget();R.setRenderTarget(sunRT);R.clear();R.render(dusk,sunCam);R.setRenderTarget(o);SH.on.value=1}
sunMap(8);ticks.push(()=>{if(M&&houseSh)sunlight(performance.now())});
function grow(t){const u=t.u,j=t.j,N=j.n,g0=(a,b)=>bil(t.h,257,257,a,b)*UP;let o=257*257*2;const pu=u.subarray(o,o+N),pv=u.subarray(o+N,o+N*2),th=u.subarray(o+N*2,o+N*3),tl=u.subarray(o+N*3,o+N*3+(N+1>>1));
 t.trees=[];groom(t);let n=0;const w=M.s/8;
 for(let i=0;i<64;i++){const K=j.c[i];if(!K)continue;const O=new Float32Array(K*3),A=new Float32Array(K*3);let lo=9,hi=0;for(let k=0;k<K;k++){const q=n+k,a=(i%8+(pu[q]+((q*4801)%991)/991)/256)/8,b=((i>>3)+(pv[q]+((q*6007)%983)/983)/256)/8,y=g0(a,b);O[k*3]=a*M.s;O[k*3+1]=y;O[k*3+2]=b*M.s;lo=Math.min(lo,y);hi=Math.max(hi,y);A[k*3]=(th[q]*4+2)/255*.046*UP;A[k*3+1]=(tl[q>>1]>>(q&1?4:0)&15)/15;A[k*3+2]=((q*7919)%9973)/9973}n+=K;
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(TQ,3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('o',new THREE.InstancedBufferAttribute(O,3));g.setAttribute('a',new THREE.InstancedBufferAttribute(A,3));g.instanceCount=K;
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(((i%8)+.5)*w,(lo+hi)/2,((i>>3)+.5)*w),Math.hypot(w*.72,(hi-lo)/2+.05));const m=new THREE.Mesh(g,treeMat);m.position.copy(t.mesh.position);m.updateMatrixWorld();scene.add(m);twin(m,treeSh);t.trees.push({m,g,K,c:g.boundingSphere.center.clone().add(m.position)})}
 sunAt.dirty=true;village(t)}
// groomed snow: a draped ribbon along each piste with the groomer's ridges, seen from close by
const comb=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{},vertexShader:`attribute vec2 s;varying vec2 v;varying float d;void main(){v=s;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;m.xyz*=.9965;gl_Position=projectionMatrix*m;}`,
 fragmentShader:`varying vec2 v;varying float d;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 void main(){float e=1.-smoothstep(7.5,11.,abs(v.x)),w=v.x+sin(v.y*.021)*1.4,n=floor((w+40.)/5.4),q=fract((w+40.)/5.4);float a=(1.-smoothstep(.10,.34,d)),b=1.-smoothstep(.5,1.8,d);
 float g=sin(w*7.6)*.085*a,l=(h(vec2(n,3.))-.5)*.10*b-(1.-smoothstep(.0,.05,min(q,1.-q)))*.09*b,s=(g+l)*e;gl_FragColor=vec4(vec3(s>0.?1.:.22,s>0.?.98:.32,s>0.?.93:.5),abs(s)*1.5);}`});
const PC=['#3ddc84','#3d9bff','#ff4a58','#39424e'].map(c=>new THREE.Color(c));let PG;const poleGeo=()=>PG||(PG=solid([[new THREE.CylinderGeometry(.045,.045,2.3,5),[0,1.05,0],'#ffffff'],[new THREE.CylinderGeometry(.06,.06,.35,5),[0,2.1,0],'#ffb01f']]));
function groom(t){const PL=[],V=[],Sx=[],I=[],g0=(a,b)=>bil(t.h,257,257,a,b)*UP,W=[-11,-7,-3.5,0,3.5,7,11],x0=t.x,z0=t.z,s=M.s;
 for(const r of RUN){if(r.d>3||r.box[0]>x0+s||r.box[2]<x0||r.box[1]>z0+s||r.box[3]<z0)continue;let was=false;
  for(let i=0;i<r.N;i++){const x=r.x[i]-x0,z=r.z[i]-z0;if(x<0||z<0||x>s||z>s){was=false;continue}const a=Math.max(0,i-1),b=Math.min(r.N-1,i+1);let dx=r.x[b]-r.x[a],dz=r.z[b]-r.z[a];const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;const k=V.length/3;
   for(const w of W){const X=x-dz*w/1e3,Z=z+dx*w/1e3;V.push(X,g0(X/s,Z/s)+.0003,Z);Sx.push(w,i*r.step)}if(i%5==2)for(const w of[-12.5,12.5]){const X=x-dz*w/1e3,Z=z+dx*w/1e3;PL.push([X,g0(X/s,Z/s),Z,r.d])}if(was)for(let j=0;j<6;j++)I.push(k-7+j,k+j,k-6+j,k-6+j,k+j,k+1+j);was=true}}
 if(!I.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('s',new THREE.Float32BufferAttribute(Sx,2));g.setIndex(I);const m=new THREE.Mesh(g,comb);m.position.copy(t.mesh.position);m.updateMatrixWorld();scene.add(m);t.comb=m;
 if(PL.length){const I=new THREE.InstancedMesh(poleGeo(),new THREE.MeshLambertMaterial({vertexColors:true}),PL.length),X=new THREE.Matrix4();PL.forEach((q,i)=>{I.setMatrixAt(i,X.makeTranslation(q[0],q[1],q[2]));I.setColorAt(i,PC[q[3]])});I.position.copy(t.mesh.position);I.updateMatrixWorld();I.computeBoundingSphere();scene.add(I);t.poles=I}}
function bare(t){if(t.comb){scene.remove(t.comb);t.comb.geometry.dispose();t.comb=null}for(const k of t.trees||[]){untwin(k.m);scene.remove(k.m);k.g.dispose()}for(const h of t.houses||[]){untwin(h);scene.remove(h);h.geometry.dispose()}if(t.poles){scene.remove(t.poles);t.poles.dispose();t.poles=null}t.trees=t.houses=null}
function thin(){const p=cam.position,q=[1,.65,.4][Q];for(const t of fine.values())if(t.trees)for(const k of t.trees){const d=k.c.distanceTo(p),f=d<1.1?1:d<5.5?Math.max(.12,Math.pow(1.1/d,1.25)):0;k.m.visible=f>0;if(k.m.userData.w)k.m.userData.w.visible=f>0;k.g.instanceCount=Math.ceil(k.K*Math.min(1,f*q*(small?.9:1.3)))}}

// ---------- lines with a constant width on screen ----------
const col=h=>new THREE.Color(h).convertLinearToSRGB();
function fat(paths,o){let n=0,m=0;for(const L of paths){n+=L.length*2;m+=(L.length-1)*6}const a=new Float32Array(n*3),b=new Float32Array(n*3),c=new Float32Array(n*3),s=new Float32Array(n*2),k=new Float32Array(n*3),ix=new Uint32Array(m);let v=0,e=0;const c0=paths[0][0],O=[c0.x,0,c0.z];
 for(const L of paths)for(let i=0;i<L.length;i++){const p=L[i],q=L[i?i-1:0],r=L[i<L.length-1?i+1:i];for(const d of[-1,1]){a.set([p.x-O[0],p.y,p.z-O[2]],v*3);b.set([q.x-O[0],q.y,q.z-O[2]],v*3);c.set([r.x-O[0],r.y,r.z-O[2]],v*3);s[v*2]=d;s[v*2+1]=p.t||0;k[v*3]=p.c.r;k[v*3+1]=p.c.g;k[v*3+2]=p.c.b;v++}if(i<L.length-1){ix.set([v-2,v-1,v,v,v-1,v+1],e);e+=6}}
 const g=new THREE.BufferGeometry(),A=(t,d,z)=>g.setAttribute(t,new THREE.BufferAttribute(d,z));A('position',a,3);A('q',b,3);A('r',c,3);A('s',s,2);A('k',k,3);g.setIndex(new THREE.BufferAttribute(ix,1));
 const mt=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{res:U.res,t:o.t||U.t,fog:U.fog,w:{value:o.w},op:{value:o.op},soft:{value:o.soft||0},cut:{value:o.cut||0},lift:{value:o.lift||.004},mx:{value:o.mx||2.2},near:{value:o.near||1}},
 vertexShader:`attribute vec3 q,r,k;attribute vec2 s;uniform vec2 res;uniform float w,lift,mx;varying vec3 vk;varying float e,vt,d;
 vec4 P(vec3 v){vec4 m=modelViewMatrix*vec4(v,1.);m.xyz*=1.-lift;return projectionMatrix*m;}
 void main(){vec4 a=P(q),b=P(position),c=P(r);vec2 A=a.xy/max(a.w,.001)*res,C=c.xy/max(c.w,.001)*res,D=C-A;float l=length(D);D=l>.001?D/l:vec2(1.,0.);
 float g=clamp(1.6/b.w,.78,mx);b.xy+=vec2(-D.y,D.x)*s.x*w*g/res*b.w;gl_Position=b;vk=k;e=s.x;vt=s.y;d=b.w;}`,
 fragmentShader:`uniform float op,soft,t,cut,fog,near;varying vec3 vk;varying float e,vt,d;void main(){float a=op*mix(1.,pow(1.-abs(e),2.),soft);if(cut>.5&&vt>t)a*=.28;a*=mix(near,1.,smoothstep(.12,.7,d))*exp(-d*d*fog*fog*1.6);gl_FragColor=vec4(vk,a);}`});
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
// small solid models, drawn in metres: parts [shape, place, colour, turn]
function solid(L){const P=[],N=[],C=[];for(const[g0,p,c,ro]of L){const g=g0.index?g0.toNonIndexed():g0;if(ro)g.rotateX(ro[0]),g.rotateY(ro[1]),g.rotateZ(ro[2]);g.translate(...p);P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);const k=new THREE.Color(c);for(let i=0;i<g.attributes.position.count;i++)C.push(k.r,k.g,k.b)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P.map(v=>v/1e3),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));return g}
const bxs=(x,y,z)=>new THREE.BoxGeometry(x,y,z),cyl=(a,b,h,n=8,o)=>new THREE.CylinderGeometry(a,b,h,n,1,o);
// a cabin is a stack of rings, so its sides are rounded; x points along the rope and y=0 is the rope
function cabin(l,w,h,top,c){const q=Math.PI/4,ring=(a,b,y0,y1)=>{const g=cyl(a,b,y1-y0,12,true);g.rotateY(q/3);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),m=Math.max(Math.abs(x),Math.abs(z)),f=Math.hypot(x,z)/(m||1);p.setX(i,x*(1+(f-1)*.75)*l/2);p.setZ(i,z*(1+(f-1)*.75)*w/2)}g.computeVertexNormals();return g},y=top-h;
 const cap=ring(.8,.98,top-.18,top),lid=cyl(.8,.8,.04,12);lid.scale(l/2*1.05,1,w/2*1.05);const fl=cyl(.82,.82,.04,12);fl.scale(l/2*1.05,1,w/2*1.05);
 return[[ring(1,.82,y,y+h*.36),[0,y+h*.18,0],c],[ring(.98,1,y+h*.36,top-.18),[0,(y+h*.36+top-.18)/2,0],'#1b2a3a'],[cap,[0,top-.09,0],c],[lid,[0,top+.02,0],'#f3f7ff'],[fl,[0,y,0],'#20262e'],...[-1,1].map(s=>[bxs(.07,h*.6,.04),[0,y+h*.6,s*w/2*1.0],'#cfd8e2']),...[-1,1].map(s=>[bxs(.8,.62,.12),[0,y+h*.2,s*(w/2+.06)],'#e9edf2'])]}
let CAR;const cars=()=>CAR||(CAR=[solid([...cabin(2.3,2.1,2.3,-1.35,'#ffffff'),[bxs(.12,1.45,.12),[0,-.65,0],'#3a4654'],[bxs(.9,.22,.3),[0,0,0],'#3a4654']]),
 solid([...cabin(5.6,3,2.9,-3.2,'#ffffff'),[bxs(.22,3.3,.22),[0,-1.6,0],'#3a4654'],[bxs(3.4,.35,.5),[0,.1,0],'#3a4654']]),
 solid([[bxs(.1,2.5,.1),[-.1,-1.25,0],'#46525f'],[bxs(.7,.16,.25),[0,0,0],'#46525f'],[bxs(.1,.1,2.7),[-.1,-2.45,0],'#46525f'],[bxs(.55,.12,2.7),[.2,-3.35,0],'#20262e'],[bxs(.12,.75,2.7),[-.1,-2.98,0],'#2b3440'],[bxs(.06,1.0,.06),[-.05,-2.9,1.36],'#46525f'],[bxs(.06,1.0,.06),[-.05,-2.9,-1.36],'#46525f'],[bxs(.06,.06,2.7),[.62,-2.95,0],'#8d99a6'],[bxs(.05,.06,2.7),[.75,-3.8,0],'#8d99a6'],[new THREE.CylinderGeometry(1,1,2.6,7,1,true,Math.PI*.95,Math.PI*.75).rotateX(Math.PI/2).scale(.75,.62,1),[.05,-2.75,0],'#ffffff']]),
 solid([[bxs(.05,2.6,.05),[0,-1.3,0],'#46525f'],[bxs(.08,.08,1.1),[0,-2.6,0],'#c23b3b']])]);
let PY;const mast=()=>PY||(PY=solid([[cyl(.33,.58,13.2,8),[0,6.4,0],'#c3ccd6'],[bxs(.45,.4,6),[0,13,0],'#aeb9c5'],...[-1,1].map(s=>[bxs(3.4,.3,.35),[0,13.05,s*2.6],'#4a5766']),[bxs(1.5,.5,1.5),[0,.1,0],'#d9dee5'],[bxs(.5,.18,6),[0,13.3,0],'#f4f8ff']]));
const kill=m=>{scene.remove(m);m.geometry.dispose();m.material.dispose()};

// ---------- pistes and lifts ----------
const DC=['#27b364','#1f7fe0','#e23a48','#15202b','#f08a1d'],DN=['Beginner','Easy','Intermediate','Difficult','Ungroomed route'];
let RUN=[];                                          // {z,n,r,d,len,x,z2,h}: one sample about every 10 m
async function readRuns(){const u=await unpack(M.rb);let N=0;for(const r of M.runs)N+=r[4];const X=new Int16Array(u.slice(0,N*2).buffer),Z=new Int16Array(u.slice(N*2,N*4).buffer),Y=u16(u,N*4,N);let k=0;
 RUN=M.runs.map((r,i)=>{const n=r[4],x=new Float32Array(n),z=new Float32Array(n),h=new Float32Array(n);let a=r[5],b=r[6];for(let j=0;j<n;j++,k++){a+=X[k];b+=Z[k];x[j]=a/1e4;z[j]=b/1e4;h[j]=Y[k]/16}
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let j=0;j<n;j++){x0=Math.min(x0,x[j]);x1=Math.max(x1,x[j]);z0=Math.min(z0,z[j]);z1=Math.max(z1,z[j])}
  const num=!r[2]&&/^\d+[a-z]?$/i.test(r[1]);return{i,zone:r[0],n:num?'':r[1],r:num?r[1]:r[2],d:r[3],len:r[7],N:n,x,z,h,box:[x0,z0,x1,z1],step:r[7]/(n-1)}})}
const CC=[['#d3202f','#f2f4f7','#1f63b8','#d3202f'],['#e0b020'],['#ffffff'],['#ffffff']].map(l=>l.map(c=>new THREE.Color(c)));
const zoneArt=new Map();let onlyZone=null;            // set to show the pistes and lifts of one ski area alone
const falls=r=>r.h[0]-r.h[r.N-1]>2;                  // nearly flat links get no arrows: their direction is not certain
function buildZone(i){const c=DC.map(col),o={i,m:[],stamp};const Zr=RUN.filter(r=>r.zone==i),paths=Zr.map(r=>{const L=[],st=2;for(let j=0;j<r.N;j+=st){const y=HD(r.x[j],r.z[j])?H(r.x[j],r.z[j]):r.h[j]/1e3*UP;L.push({x:r.x[j],y:y+.005,z:r.z[j],c:c[r.d]})}const e=r.N-1;L.push({x:r.x[e],y:r.h[e]/1e3*UP+.005,z:r.z[e],c:c[r.d]});return L});
 if(paths.length)o.m.push(fat(paths,{w:2.1,op:.78,near:.5}));
 const dn=paths.filter((p,j)=>falls(Zr[j]));if(dn.length)o.m.push(o.ar=arrows(dn,{sz:6.3,op:.95}));
 const cab=col('#1d2b3a'),lf=M.lifts.filter(l=>l[0]==i&&l[2]!=5),cb=[],py=[];o.cars=[];
 for(const l of lf){const k=l[2],hi=[.013,.02,.011,.007,.001][k],p=l[3].map((q,qi)=>{const qa=l[3][Math.max(0,qi-1)],qb=l[3][Math.min(l[3].length-1,qi+1)];const y=HD(q[0],q[1])?H(q[0],q[1]):q[2]*UP;if(k<4)py.push([q[0],y,q[1],hi,Math.atan2(-(qb[1]-qa[1]),qb[0]-qa[0])]);return{x:q[0],y:y+hi,z:q[1],c:cab}});cb.push(p);if(k>3)continue;
  let len=0;const ac=[0];for(let j=1;j<p.length;j++)ac.push(len+=Math.hypot(p[j].x-p[j-1].x,p[j].y-p[j-1].y,p[j].z-p[j-1].z));const n=k==1?2:Math.min(70,Math.max(6,Math.round(len*2/[.09,9,.045,.05][k])));for(let j=0;j<n;j++)o.cars.push({p,ac,len,o:j/n,k,li:lf.indexOf(l)})}
 const side=(p,w)=>p.map((q,j)=>{const a=p[Math.max(0,j-1)],b=p[Math.min(p.length-1,j+1)],L=Math.hypot(b.x-a.x,b.z-a.z)||1;return{x:q.x-(b.z-a.z)/L*w,y:q.y,z:q.z+(b.x-a.x)/L*w,c:q.c}});
 if(cb.length)o.m.push(fat(cb.flatMap(p=>[side(p,.0026),side(p,-.0026)]),{w:.55,op:.85}));
 if(py.length){const m=new THREE.InstancedMesh(mast(),new THREE.MeshLambertMaterial({vertexColors:true}),py.length),x=new THREE.Matrix4(),y=new THREE.Matrix4();py.forEach((p,j)=>m.setMatrixAt(j,x.makeRotationY(p[4]).multiply(y.makeScale(1,p[3]/.013,1)).setPosition(p[0],p[1],p[2])));m.frustumCulled=false;scene.add(m);o.py=m}
 o.cm=[];for(let k=0;k<4;k++){const l=o.cars.filter(c=>c.k==k);if(!l.length)continue;const m=new THREE.InstancedMesh(cars()[k],new THREE.MeshLambertMaterial({vertexColors:true,side:2}),l.length);l.forEach((q,j)=>m.setColorAt(j,CC[k][k==0?q.li%CC[0].length:0]));m.frustumCulled=false;scene.add(m);o.cm.push({m,l})}
 zoneArt.set(i,o)}
function freeZone(o){o.m.forEach(kill);for(const m of[o.py,...(o.cm||[]).map(c=>c.m)])if(m){scene.remove(m);m.material.dispose();m.dispose()}zoneArt.delete(o.i)}
function zonesNear(){const p=cam.position;let made=0;const L=M.zones.map((z,i)=>({i,d:Math.max(0,Math.hypot(z.x-p.x,z.z-p.z,p.y-1.5)-z.r)})).sort((a,b)=>a.d-b.d);
 L.forEach(({i,d},k)=>{const o=zoneArt.get(i),keep=onlyZone==null?d<(small?26:45)&&k<(small?7:14):i==onlyZone;if(keep){if(!o&&!made){buildZone(i);made=1}else if(o&&o.stamp!=stamp&&!made&&!uploads.length&&d<6&&performance.now()-(o.at||0)>2500){freeZone(o);buildZone(i);zoneArt.get(i).at=performance.now();made=1}}else if(o)freeZone(o);
  const a=zoneArt.get(i);if(a){a.near=d<5;if(a.py)a.py.visible=a.near;for(const c of a.cm)c.m.visible=a.near}})}
const CX=new THREE.Matrix4();ticks.push(t=>{for(const o of zoneArt.values())if(o.near)for(const{m,l}of o.cm){l.forEach((c,i)=>{const f=(c.o+t*[.005,.008,.0028,.0025][c.k]/(c.len*2))%1,up=f<.5,d=(up?f*2:2-f*2)*c.len;let k=1;while(k<c.ac.length-1&&c.ac[k]<d)k++;const a=c.p[k-1],b=c.p[k],g=(d-c.ac[k-1])/(c.ac[k]-c.ac[k-1]||1),L=Math.hypot(b.x-a.x,b.z-a.z)||1,w=up?.0026:-.0026,s=up?1:-1;
  CX.makeRotationY(Math.atan2(-(b.z-a.z)*s,(b.x-a.x)*s)).setPosition(a.x+(b.x-a.x)*g-(b.z-a.z)/L*w,a.y+(b.y-a.y)*g,a.z+(b.z-a.z)*g+(b.x-a.x)/L*w);m.setMatrixAt(i,CX)});m.instanceMatrix.needsUpdate=true}});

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
 const[m,b,im,tr]=await Promise.all([g(SRC+'map.json','json'),g(SRC+'base.json','json'),g(SRC+'base.webp','blob'),g('trees.webp','blob')]);M=m;B=b;
 B.w=B.nx*32+1;B.v=B.ny*32+1;B.h=heights(await unpack(B.b),B.w,B.v);await readRuns();fineSet=new Set(M.fine);M.fine.forEach((k,i)=>where.set(k,i>>2));midSet=new Set(M.mid);
 const bmp=await createImageBitmap(im),t=new THREE.Texture(bmp);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;t.needsUpdate=true;const mat=new THREE.MeshBasicMaterial({map:t});
 for(let j=0;j<B.ny;j++)for(let i=0;i<B.nx;i++){const a=B.x+i,c=B.y+j,ge=sixteen(B.h,B.w,j*32*B.w+i*32,0,0,S11(),8,(u,v)=>[(i+u)/B.nx,(j+v)/B.ny],.3),me=new THREE.Mesh(ge,mat);me.position.set((a-M.ox/4)*S11(),0,(c-M.oy/4)*S11());me.updateMatrixWorld();scene.add(me);cells.set(a+'_'+c,{ij:[a,c],mesh:me,mask:0})}
 const tb=await createImageBitmap(tr,{premultiplyAlpha:'none'}),cv=document.createElement('canvas');cv.width=tb.width;cv.height=tb.height;cv.getContext('2d').drawImage(tb,0,0);kit(new THREE.CanvasTexture(cv));sky()}
