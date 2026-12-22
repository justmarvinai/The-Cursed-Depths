import * as THREE from 'three';
// Sculpt = list of prims {d(x,y,z), c:[r,g,b], m:metal, r:rough, e:emis, k:smooth}
const len=Math.hypot,cl=(x,a,b)=>x<a?a:x>b?b:x;
export const sph=(x,y,z,r)=>(a,b,c)=>len(a-x,b-y,c-z)-r;
export const ell=(x,y,z,rx,ry,rz)=>(a,b,c)=>{a-=x;b-=y;c-=z;const k0=len(a/rx,b/ry,c/rz),k1=len(a/rx/rx,b/ry/ry,c/rz/rz);return k1<1e-6?-Math.min(rx,ry,rz):k0*(k0-1)/k1};
export const cap=(A,B,r1,r2=r1)=>{const bx=B[0]-A[0],by=B[1]-A[1],bz=B[2]-A[2],bb=bx*bx+by*by+bz*bz;return(a,b,c)=>{const x=a-A[0],y=b-A[1],z=c-A[2];const h=cl((x*bx+y*by+z*bz)/bb,0,1);return len(x-bx*h,y-by*h,z-bz*h)-(r1+(r2-r1)*h)}};
export const box=(x,y,z,hx,hy,hz,r=.02)=>(a,b,c)=>{const p=Math.abs(a-x)-hx+r,q=Math.abs(b-y)-hy+r,s=Math.abs(c-z)-hz+r;return len(Math.max(p,0),Math.max(q,0),Math.max(s,0))+Math.min(Math.max(p,q,s),0)-r};
export const xf=(d,pos,rot=[0,0,0])=>{const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...pos).invert().elements;return(x,y,z)=>d(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14])};
export const tor=(R,r)=>(a,b,c)=>len(len(a,c)-R,b)-r;
export const cut=(d,e)=>(a,b,c)=>Math.max(d(a,b,c),-e(a,b,c));
export const shell=(d,t)=>(a,b,c)=>Math.abs(d(a,b,c))-t;
export function polygonize(prims,min,max,h,disp){const t0=performance.now();if(/style=low/.test(location.search)&&h>=.0165&&h<.1)h*=2.6;
 const nx=Math.ceil((max[0]-min[0])/h)+1,ny=Math.ceil((max[1]-min[1])/h)+1,nz=Math.ceil((max[2]-min[2])/h)+1;
 const F=new Float32Array(nx*ny*nz);const I=(i,j,k)=>i+nx*(j+ny*k);
 const ev=(x,y,z)=>{let d=1e3;for(const p of prims){const e=p.d(x,y,z),k=p.k??.02;if(k>0){const q=Math.max(k-Math.abs(d-e),0)/k;d=Math.min(d,e)-q*q*k*.25}else d=Math.min(d,e)}return disp?d+disp(x,y,z):d};
 const B=5,lim=B*h*.87*(prims.lip||1.5);for(let K=0;K<nz;K+=B)for(let J=0;J<ny;J+=B)for(let I0=0;I0<nx;I0+=B){const c=B/2-.5,d=ev(min[0]+(I0+c)*h,min[1]+(J+c)*h,min[2]+(K+c)*h),far=Math.abs(d)>lim;
  for(let k=K;k<Math.min(K+B,nz);k++)for(let j=J;j<Math.min(J+B,ny);j++)for(let i=I0;i<Math.min(I0+B,nx);i++)F[I(i,j,k)]=far?d:ev(min[0]+i*h,min[1]+j*h,min[2]+k*h)}
 const V=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[];
 const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];const v=new Float32Array(8);
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let m=0;for(let c=0;c<8;c++){v[c]=F[I(i+(c&1),j+(c>>1&1),k+(c>>2))];if(v[c]<0)m|=1<<c}if(m===0||m===255)continue;
  let x=0,y=0,z=0,n=0;for(const[a,b]of E){if((v[a]<0)===(v[b]<0))continue;const t=v[a]/(v[a]-v[b]);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;n++}
  V[I(i,j,k)]=pos.length/3;pos.push(min[0]+(i+x/n)*h,min[1]+(j+y/n)*h,min[2]+(k+z/n)*h)}
 const q=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?idx.push(a,c,b,b,c,d):idx.push(a,b,c,b,d,c)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=F[I(i,j,k)]<0;
  if(s!==F[I(i+1,j,k)]<0)q(V[I(i,j-1,k-1)],V[I(i,j,k-1)],V[I(i,j-1,k)],V[I(i,j,k)],!s);
  if(s!==F[I(i,j+1,k)]<0)q(V[I(i-1,j,k-1)],V[I(i-1,j,k)],V[I(i,j,k-1)],V[I(i,j,k)],!s);
  if(s!==F[I(i,j,k+1)]<0)q(V[I(i-1,j-1,k)],V[I(i,j-1,k)],V[I(i-1,j,k)],V[I(i,j,k)],!s)}
 const N=pos.length/3,nor=new Float32Array(N*3),col=new Float32Array(N*3),mr=new Float32Array(N*3);const e=h*.6;
 for(let i=0;i<N;i++){const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];let gx=ev(x+e,y,z)-ev(x-e,y,z),gy=ev(x,y+e,z)-ev(x,y-e,z),gz=ev(x,y,z+e)-ev(x,y,z-e);const l=len(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;nor.set([gx,gy,gz],i*3);
  let b=prims[0],bd=1e9;for(const p of prims){const d=p.d(x,y,z)-(p.pri||0);if(d<bd){bd=d;b=p}}
  // sdf ambient occlusion
  let ao=0,w=1;for(let s=1;s<=4;s++){const t=.03*s*s;ao+=Math.max(0,t-ev(x+gx*t,y+gy*t,z+gz*t))*w;w*=.6}ao=cl(1-ao*4,.12,1);
  const c=typeof b.c==='function'?b.c(x,y,z):b.c;col.set([c[0]*ao,c[1]*ao,c[2]*ao],i*3);mr.set([b.r??.8,b.m??0,b.e??0],i*3)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('mr',new THREE.BufferAttribute(mr,3));g.setIndex(idx);(window.PT??=[]).push(Math.round(performance.now()-t0)+'ms/'+N);return g}
export function sculptMat(style,rim=0){const m=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:style==='low',roughness:1,metalness:1,envMapIntensity:.5});
 m.onBeforeCompile=s=>{s.vertexShader='attribute vec3 mr;varying vec3 vMR;varying vec3 vOP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMR=mr;vOP=position;');
 s.fragmentShader=`varying vec3 vMR;varying vec3 vOP;
 float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float gr=vn(vOP*34.)*.5+vn(vOP*90.)*.3+vn(vOP*9.)*.6;${style==='low'?'':'diffuseColor.rgb*=.55+gr*.65;'}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vMR.x*(.75+gr*.35),.05,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vMR.y;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vMR.z;{float rf=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.6);totalEmissiveRadiance+=vec3(.55,.68,1.)*rf*'+rim.toFixed(2)+'*(.35+.65*smoothstep(-.2,.7,normal.y));}')};m.customProgramCacheKey=()=>style+rim;return m}
