import * as THREE from 'three';
import{EffectComposer,RenderPass,EffectPass,BloomEffect,VignetteEffect,ToneMappingEffect,ToneMappingMode,SMAAEffect,NoiseEffect,BlendFunction,HueSaturationEffect,BrightnessContrastEffect}from'postprocessing';
import{N8AOPostPass}from'n8ao';
import{fbm,n3,rng}from'./noise.js';
import{sph,ell,cap,box,xf,tor,cut,shell,polygonize,sculptMat}from'./sdf.js';
import{ground,wood}from'./tex.js';
const Q=new URLSearchParams(location.search),style=Q.get('style')||'sculpt',tilt=+(Q.get('tilt')||62),low=style==='low',zoom=Q.get('zoom');
const T0=performance.now();const W=innerWidth,Hh=innerHeight;
const R=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});R.setSize(W,Hh);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;document.body.appendChild(R.domElement);
const S=new THREE.Scene();S.background=new THREE.Color(0x030304);
const M=sculptMat(style),MC=sculptMat(style,.55),add=(g,p=[0,0,0],ry=0,s=1,mt=M)=>{const m=new THREE.Mesh(g,mt);m.position.set(...p);m.rotation.y=ry;m.scale.setScalar(s);m.castShadow=m.receiveShadow=true;S.add(m);return m};
const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
// ---------- cave shell
const RX=11,RZ=6.4;const room=box(0,0,0,RX,50,RZ,2.2);const doorN=box(0,0,-8,1.5,2.9,4,.5),doorE=box(13,0,.6,4,2.7,1.4,.5),doorW=box(-13,0,-1,4,2.7,1.4,.5);
const cave=(x,y,z)=>{const nn=fbm(x*.33,y*.4,z*.33,low?2:5)*2.1+(low?0:Math.abs(n3(x*1.1,y*1.5,z*1.1))*.35);let hole=Math.min(room(x,y,z)+nn*.75,doorN(x,y,z)+nn*.12,doorE(x,y,z)+nn*.12,doorW(x,y,z)+nn*.12);const top=3.3-2.5*ss(4.4,7.4,z);return Math.max(-hole,y-top+fbm(x*.5,0,z*.5,3)*1.3)};
const cr=(x,y,z)=>{const t=ss(.2,2.9,y+fbm(x,y,z,2)*.7),v=.21+fbm(x*.9,y*2.2,z*.9,4)*.17,k=1-t*.88;return[v*1.0*k,v*.94*k,v*.95*k]};
{const h=low?.55:.13;const g=polygonize(Object.assign([{d:cave,c:cr,r:.88,k:0}],{lip:2.4}),[-14.5,-.4,-9.6],[14.5,4,9.6],h);add(low?g.toNonIndexed():g)}
// ---------- floor
{const t=ground(low?16:1024,[4.4,3]);const g=new THREE.PlaneGeometry(32,22,low?26:220,low?18:150);g.rotateX(-Math.PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,fbm(p.getX(i)*.6,0,p.getZ(i)*.6,4)*.12-.02);g.computeVertexNormals();
const m=new THREE.MeshStandardMaterial(low?{color:0x40362f,flatShading:true,roughness:.95}:{...t,normalScale:new THREE.Vector2(1.2,1.2),aoMapIntensity:1.3});const f=new THREE.Mesh(g,m);f.receiveShadow=true;S.add(f)}
// ---------- wood helpers
const wt=wood(low?16:512,[1,1]);const WM=new THREE.MeshStandardMaterial(low?{color:0x5a4029,flatShading:true}:{...wt});
const beam=(a,b,t=.16)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),L=A.distanceTo(B);const g=new THREE.BoxGeometry(t*2,L,t*2,3,Math.max(2,L*5|0),3);const p=g.attributes.position;if(!low)for(let i=0;i<p.count;i++){const k=.86+n3(p.getX(i)*4+a[0],p.getY(i)*2.4,p.getZ(i)*4+a[2])*.3;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.34+a[0]*.13,uv.getY(i)*L*.5);g.computeVertexNormals();const m=new THREE.Mesh(g,WM);m.position.copy(A).lerp(B,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());m.castShadow=m.receiveShadow=true;S.add(m)};
for(const x of[-6.8,-2.1,2.1,6.8]){beam([x,-.1,-6.0],[x,3.0,-6.05],.17)}
beam([-7.5,3.05,-6.0],[-1.4,2.98,-6.05],.15);beam([1.4,3.0,-6.05],[7.5,3.08,-6.0],.15);beam([-2.6,3.25,-5.95],[2.6,3.2,-5.95],.19);
beam([-6.8,2.1,-6],[-5.9,2.98,-6],.09);beam([6.8,2.1,-6],[5.9,2.98,-6],.09);beam([-6.8,2.1,-6],[-7.6,2.95,-6],.09);
for(const[x,z]of[[-10.1,-3],[-10.1,1.2],[10.1,-1.4],[10.1,2.6]])beam([x,-.1,z],[x,2.8,z],.17);
beam([-10.1,2.85,-3.5],[-10.1,2.85,1.7],.17);beam([10.1,2.85,-1.9],[10.1,2.85,3.1],.17);
// gate N (closed)
for(let i=0;i<7;i++)beam([-1.35+i*.45,0,-6.55],[-1.35+i*.45,2.7,-6.55],.19);
const iron=[.17,.165,.17],rust=[.26,.13,.07];
add(polygonize([{d:box(0,.7,0,1.55,.09,.06,.02),c:iron,m:.9,r:.5},{d:box(0,2,0,1.55,.09,.06,.02),c:iron,m:.9,r:.5},...[-1.2,-.6,0,.6,1.2].flatMap(x=>[{d:sph(x,.7,.07,.05),c:rust,m:.8,r:.6},{d:sph(x,2,.07,.05),c:rust,m:.8,r:.6}]),{d:xf(tor(.16,.03),[.35,1.3,.12],[Math.PI/2,0,0]),c:iron,m:.9,r:.4}],[-1.7,.4,-.2],[1.7,2.3,.3],.035),[0,0,-6.3]);
// ---------- rails curve
{const curve=new THREE.CatmullRomCurve3([[-15,0,-1],[-10,0,-1],[-5,0,-1.4],[-1,0,-2.3],[4,0,-2.4],[8,0,-.4],[12,0,.6],[15,0,.6]].map(a=>new THREE.Vector3(...a)));
const off=s=>new THREE.CatmullRomCurve3(curve.getSpacedPoints(80).map((p,i)=>{const t=curve.getTangentAt(i/80);return new THREE.Vector3(p.x-t.z*s,.13,p.z+t.x*s)}));
const RM=new THREE.MeshStandardMaterial({color:0x5d5148,metalness:.85,roughness:.42,flatShading:low});
for(const s of[-.42,.42]){const m=new THREE.Mesh(new THREE.TubeGeometry(off(s),220,.045,6),RM);m.castShadow=m.receiveShadow=true;S.add(m)}
const n=42;for(let i=0;i<n;i++){if(i===17||i===29)continue;const p=curve.getPointAt((i+.5)/n),t=curve.getTangentAt((i+.5)/n);const j=Math.sin(i*7.3)*.05;beam([p.x-t.z*(.72+j),.035,p.z+t.x*(.72+j)],[p.x+t.z*(.7-j),.04,p.z-t.x*(.7-j)+j],.085)}}
// ---------- props
const wd=(x,y,z)=>{const v=.2+n3(x*3,y*14,z*3)*.07+n3(x*9,y*40,z*9)*.05;return[v*1.35,v*.92,v*.6]};
const cartP=[{d:cut(box(0,.72,0,.72,.42,.5,.06),box(0,1.0,0,.64,.6,.42,.04)),c:(x,y,z)=>{const k=ss(-.1,.35,fbm(x*3,y*3,z*3,4));return[.19+k*.16,.17+k*.02,.165-k*.07]},m:.7,r:.55,k:0},{d:box(0,1.13,0,.77,.045,.55,.02),c:iron,m:.9,r:.4,k:.01},{d:box(0,.3,0,.6,.06,.3),c:iron,m:.9,r:.5},...[[-.4,.45],[.4,.45],[-.4,-.45],[.4,-.45]].map(([x,z])=>({d:xf(tor(.15,.055),[x,.24,z],[Math.PI/2,0,0]),c:iron,m:.9,r:.4})),...[...Array(14)].map((_,i)=>{const a=i*2.4,r=.08+i*.035;return{d:ell(Math.cos(a)*r*1.2,1.05+((i*7)%5)*.035,Math.sin(a)*r*.75,.15,.11,.13),c:i%4===0?[.95,.6,.14]:[.23,.21,.2],m:i%4===0?1:.1,r:i%4===0?.3:.9,k:0}})];
add(polygonize(cartP,[-.95,0,-.75],[.95,1.45,.75],.03),[5.4,.03,-2.05],-.38);
const crateP=[{d:box(0,.45,0,.42,.42,.42,.02),c:wd,r:.85,k:0},...[-1,1].flatMap(a=>[...[-1,1].map(b=>({d:box(a*.4,.45,b*.4,.07,.45,.07,.015),c:wd,r:.8,k:0})),...[.06,.84].flatMap(y=>[{d:box(0,y,a*.42,.45,.06,.04,.01),c:wd,r:.8,k:0},{d:box(a*.42,y,0,.04,.06,.45,.01),c:wd,r:.8,k:0}])])];
const crate=polygonize(crateP,[-.55,-.05,-.55],[.55,1,.55],.025);add(crate,[-9.0,0,-5.0],.2);add(crate,[-8.0,0,-5.25],-.15,.85);add(crate,[-8.7,.86,-5.1],.6,.75);add(crate,[8.8,0,4.6],.4);
const bar=(x,y,z)=>Math.hypot(x,z)-(.36+.09*Math.cos((y-.5)*2.2));const barrel=polygonize([{d:(x,y,z)=>Math.max(bar(x,y,z),Math.abs(y-.5)-.5)+Math.max(0,.012-Math.abs(((Math.atan2(z,x)*2.4)%1+1)%1-.5)*.08),c:wd,r:.8,k:0},...[.12,.35,.68,.9].map(h=>({d:(x,y,z)=>Math.max(Math.abs(bar(x,y,z))-.02,Math.abs(y-h)-.035),c:iron,m:.9,r:.45,k:0}))],[-.55,-.05,-.55],[.55,1.05,.55],.024);
add(barrel,[8.9,0,-4.9],0);add(barrel,[8.0,0,-5.2],1.2,.9);add(barrel,[-9.2,0,4.2],.7);
// rocks
const r1=rng(5);const rock=s=>{const q=rng(s*77),pl=[...Array(13)].map(()=>{const a=q()*6.28,u=q()*2-1,c=Math.sqrt(1-u*u);return[Math.cos(a)*c,u,Math.sin(a)*c,.27+q()*.17]});return polygonize([{d:(x,y,z)=>{let d=-9;for(const p of pl){const e=p[0]*x+p[1]*y*1.15+p[2]*z-p[3];const k=.05,w=Math.max(k-Math.abs(d-e),0)/k;d=Math.max(d,e)+w*w*k*.25}return d+(low?0:fbm(x*5+s,y*5,z*5,3)*.05)},c:(x,y,z)=>{const v=.105+fbm(x*4,y*4,z*4,3)*.09;return[v*1.03,v*.96,v*.93]},r:.92}],[-.75,-.6,-.75],[.75,.6,.75],low?.17:.035)};const rg=[rock(1),rock(9),rock(23)].map(g=>low?g.toNonIndexed():g);
for(let i=0;i<70;i++){const a=r1()*6.28;const ex=Math.cos(a),ez=Math.sin(a);const k=.86+r1()*.12;const x=Math.sign(ex)*Math.pow(Math.abs(ex),.45)*9.9*k,z=Math.sign(ez)*Math.pow(Math.abs(ez),.45)*5.5*k;if(Math.abs(x)<2&&z<-3)continue;if(Math.abs(x)>8.3&&Math.abs(z)<2.6)continue;const m=add(rg[i%3],[x,.02,z],r1()*6,.35+r1()*r1()*1.3);m.rotation.x=r1()}
for(let i=0;i<60;i++)add(rg[i%3],[(r1()-.5)*19,.02,(r1()-.5)*11],r1()*6,.08+r1()*.14);
// ---------- curse crystals
const CM=new THREE.MeshStandardMaterial({color:0x3a1466,emissive:0x8a2cff,emissiveIntensity:2.1,roughness:.18,metalness:.1,flatShading:true});
const cryst=(x,z,n,s,y=0)=>{for(let i=0;i<n;i++){const h=(.5+r1()*1.1)*s,g=new THREE.CylinderGeometry(.0,.13*s,h*.35,6);const b=new THREE.CylinderGeometry(.13*s,.16*s,h*.7,6);const G=new THREE.Group();const m1=new THREE.Mesh(b,CM),m2=new THREE.Mesh(g,CM);m1.position.y=h*.35;m2.position.y=h*.875;G.add(m1,m2);m1.castShadow=m2.castShadow=true;const a=r1()*6.28,d=r1()*.45*s;G.position.set(x+Math.cos(a)*d,y-.05,z+Math.sin(a)*d);G.rotation.set(Math.sin(a)*.6*d/s*1.8,0,-Math.cos(a)*.6*d/s*1.8);S.add(G)}};
cryst(-9.3,-2.9,0,1);cryst(4.2,5.2,11,.85);cryst(-6.0,-5.5,9,.8);cryst(9.4,3.6,5,.6);
// ---------- HERO
const leather=[.2,.115,.06],dark=[.07,.065,.075],steel=[.55,.57,.6],cloth=[.34,.035,.04],skin=[.62,.42,.32],gold=[.85,.58,.2];
const V=(a,b)=>a.map((v,i)=>v+b[i]);
function hero(){const hip=[0,.98,0];const P=[];const p=(d,c,o={})=>P.push({d,c,...o});
 // legs lunge
 p(cap([.12,.95,0],[.2,.56,.3],.105,.085),dark,{k:.04});p(cap([.2,.56,.3],[.2,.14,.22],.08,.06),dark,{k:.04});p(cap([-.12,.95,0],[-.2,.55,-.16],.105,.085),dark,{k:.04});p(cap([-.2,.55,-.16],[-.24,.14,-.46],.08,.06),dark,{k:.04});
 p(cap([.2,.42,.265],[.2,.13,.22],.098,.082),leather,{k:.01,r:.6});p(cap([-.21,.4,-.26],[-.24,.13,-.46],.098,.082),leather,{k:.01,r:.6});
 p(ell(.2,.07,.32,.085,.075,.19),leather,{k:.02,r:.6});p(ell(-.24,.075,-.37,.085,.075,.18),leather,{k:.02,r:.6});
 p(sph(.205,.57,.36,.075),steel,{m:1,r:.35,k:.005});p(sph(-.2,.56,-.09,.075),steel,{m:1,r:.35,k:.005});
 // tunic skirt
 p((x,y,z)=>Math.max(Math.hypot(x/1.12,(z-.02)/.95)-(.21+(1.02-y)*.36)+Math.sin(Math.atan2(z,x)*9)*.018,Math.abs(y-.84)-.2),cloth,{k:.03,r:.95});
 p(ell(0,1.2,.04,.2,.27,.155),leather,{k:.05,r:.65});p(ell(0,1.33,.065,.215,.17,.155),steel,{m:1,r:.33,k:.01});p(xf(tor(.2,.036),[0,1.0,.02],[0,0,0]),leather,{k:.005,r:.5});p(box(0,1.0,.225,.05,.045,.02,.01),gold,{m:1,r:.3,k:0});
 p(xf(box(0,0,0,.026,.3,.17,.01),[0,1.24,.06],[0,0,.7]),leather,{k:.004,r:.5});
 // pauldrons
 for(const s of[-1,1]){p(ell(s*.29,1.47,.03,.15,.105,.15),steel,{m:1,r:.3,k:0});p(ell(s*.32,1.4,.03,.145,.085,.14),steel,{m:1,r:.36,k:0});p(xf(tor(.135,.014),[s*.3,1.45,.03],[0,0,s*-.35]),gold,{m:1,r:.3,k:0})}
 // arms: both to sword grip at right
 const G=[.42,1.18,.42];p(cap([.29,1.42,.03],[.5,1.2,.12],.072,.062),dark,{k:.03});p(cap([.5,1.2,.12],G,.06,.05),dark,{k:.03});p(cap([.47,1.2,.2],V(G,[-.01,0,-.06]),.072,.062),steel,{m:1,r:.35,k:0});p(sph(...G,.066),leather,{k:.01});
 p(cap([-.29,1.42,.03],[-.44,1.17,-.05],.072,.062),dark,{k:.03});p(cap([-.44,1.17,-.05],[-.42,.98,.18],.06,.05),dark,{k:.03});p(cap([-.44,1.13,-.0],[-.425,1.01,.13],.072,.06),steel,{m:1,r:.35,k:0});p(sph(-.42,.96,.21,.062),leather,{k:.01});
 // hood + face
 p(ell(0,1.7,.055,.115,.14,.12),skin,{k:.01,r:.7});
 p(cut(ell(0,1.72,.01,.165,.19,.175),ell(0,1.685,.17,.105,.13,.12)),cloth,{k:.02,r:.95});p(ell(0,1.8,-.1,.1,.09,.13),cloth,{k:.08,r:.95});p(xf(tor(.17,.07),[0,1.53,.01],[.12,0,0]),cloth,{k:.05,r:.95});
 // cape
 const cape=(x,y,z)=>{const t=(1.5-y)/1.2;if(t<-.2||t>1.25)return .3;const zc=-.14-t*.36-Math.sin(t*3)*.07+Math.sin(x*11+t*3)*.045*t+x*x*.5*(1-t*.5);const w=.23+t*.27;return Math.max((Math.abs(z-zc)-.016)*.7,Math.abs(x+t*.08)-w,-(y-(.32+n3(x*9,0,3)*.12)),y-1.52)};
 p(cape,cloth,{k:.02,r:.95});return polygonize(P,[-.75,-.03,-.95],[.75,2.02,.7],.0165)}
function sword(){const P=[{d:(x,y,z)=>{const w=.052*(1-ss(.95,1.22,y)*.98);return Math.max((Math.abs(x)/w+Math.abs(z)/.016-1)*.0135,y-1.22,-y+.1)},c:[.75,.8,.88],m:1,r:.18,k:0},{d:box(0,.1,0,.17,.024,.03,.012),c:gold,m:1,r:.3,k:0},{d:cap([0,-.14,0],[0,.08,0],.021),c:leather,r:.6,k:0},{d:sph(0,-.17,0,.036),c:gold,m:1,r:.3,k:0}];return polygonize(P,[-.22,-.24,-.07],[.22,1.26,.07],.0125)}
const HG=new THREE.Group();HG.add(new THREE.Mesh(hero(),MC));const sw=new THREE.Mesh(sword(),MC);sw.position.set(.42,1.18,.42);sw.rotation.set(1.42,0,-.5,'YXZ');HG.add(sw);HG.traverse(o=>{o.castShadow=o.receiveShadow=true});HG.position.set(-.9,0,1.2);HG.rotation.y=1.05;HG.scale.setScalar(1.18);S.add(HG);
// slash arc
{const n=48,g=new THREE.BufferGeometry(),ps=[],uv=[],id=[];for(let i=0;i<=n;i++){const a=-1.45+i/n*2.5;for(const r of[.95,1.85]){ps.push(Math.sin(a)*r,1.12-.12*Math.cos(a*1.3),Math.cos(a)*r+.1);uv.push(i/n,r>1?1:0)}if(i<n){const k=i*2;id.push(k,k+1,k+2,k+1,k+3,k+2)}}g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(id);
const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:THREE.AdditiveBlending,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;void main(){float t=pow(u.x,2.2);float e=pow(u.y,3.)*.9+smoothstep(.9,1.,u.y)*1.6;float s=.75+.25*sin(u.y*60.+u.x*5.);gl_FragColor=vec4(vec3(1.,.82,.58)*e*t*1.5*s,1.);}'}));HG.add(m)}
// ---------- CURSED MINER
const deadskin=[.29,.35,.31],rag=(x,y,z)=>{const v=.8+n3(x*12,y*12,z*12)*.5;return[.2*v,.16*v,.115*v]},cur=[.55,.16,1];
function miner(v){const P=[];const p=(d,c,o={})=>P.push({d,c,...o});const a=v===0?1:-1;
 p(cap([.13,.85,0],[.19,.48,.2*a],.1,.08),rag,{k:.04});p(cap([.19,.48,.2*a],[.2,.1,.06*a],.078,.06),rag,{k:.04});p(cap([-.13,.85,0],[-.2,.47,-.08*a+.08],.1,.08),rag,{k:.04});p(cap([-.2,.47,-.08*a+.08],[-.22,.1,-.24*a],.078,.06),rag,{k:.04});
 p(ell(.2,.07,.12*a+.03,.1,.075,.18),leather,{k:.02});p(ell(-.22,.07,-.18*a+.03,.1,.075,.18),leather,{k:.02});
 p(ell(0,1.02,.04,.23,.28,.19),rag,{k:.06,r:.95});p(ell(0,1.26,.13,.27,.22,.2),rag,{k:.08,r:.95});
 p(xf(box(0,0,0,.032,.3,.21,.01),[.1,1.1,.09],[.25,0,0]),leather,{k:.004,r:.5});p(xf(box(0,0,0,.032,.3,.21,.01),[-.1,1.1,.09],[.25,0,0]),leather,{k:.004,r:.5});
 const H=[.0,1.53,.3];p(ell(...H,.125,.15,.135),deadskin,{k:.05,r:.6});p(ell(0,1.44,.37,.08,.06,.075),deadskin,{k:.03,r:.6});p(ell(0,1.42,.4,.055,.04,.06),[.02,.01,.015],{k:0});
 for(const s of[-1,1])p(sph(s*.05,1.55,.415,.026),cur,{e:9,k:0,pri:.012});
 p((x,y,z)=>Math.max(ell(0,1.6,.29,.175,.15,.185)(x,y,z),-(y-1.585)),[.33,.25,.1],{m:.75,r:.45,k:0});p((x,y,z)=>Math.max(Math.abs(y-1.59-(z-.3)*-.1)-.015,Math.hypot(x,z-.31)-.225),[.33,.25,.1],{m:.75,r:.45,k:.01});p(cap([0,1.66,.44],[0,1.66,.5],.045),iron,{m:.9,k:0});p(sph(0,1.66,.52,.034),[1,.55,.18],{e:7,k:0});
 // arms raise
 const A=v===0?{s:[.3,1.36,.12],e:[.5,1.56,.22],h:[.3,1.84,.3],s2:[-.3,1.36,.12],e2:[-.46,1.5,.34],h2:[-.02,1.72,.52]}:{s:[.3,1.34,.12],e:[.48,1.08,.2],h:[.32,.96,.48],s2:[-.3,1.34,.12],e2:[-.48,1.08,.18],h2:[-.2,1.02,.5]};
 for(const[s,e,h]of[[A.s,A.e,A.h],[A.s2,A.e2,A.h2]]){p(cap(s,e,.085,.065),rag,{k:.05});p(cap(e,h,.058,.048),deadskin,{k:.02,r:.6});p(sph(...h,.068),deadskin,{k:.02,r:.6})}
 // pickaxe
 const D=V(A.h,A.h2.map(v=>-v)),l=Math.hypot(...D),u=D.map(v=>v/l),tip=V(A.h,u.map(v=>v*.55)),tail=V(A.h2,u.map(v=>-v*.16));p(cap(tail,tip,.024),wd,{k:0,r:.8});
 const q=new THREE.Vector3(...u).cross(new THREE.Vector3(1,0,0)).normalize();for(const s of[-1,1])p(cap(V(tip,[0,0,0]),[tip[0]+q.x*.36*s-u[0]*.1,tip[1]+q.y*.36*s-u[1]*.1,tip[2]+q.z*.36*s-u[2]*.1],.05,.008),[.3,.27,.26],{m:.9,r:.4,k:.01});p(sph(...tip,.055),iron,{m:.9,k:.01});
 for(let i=0;i<7;i++){const t=i*1.9,x=Math.sin(t)*.17,y=1.12+i*.045,L=.16+.13*((i*5)%3)/2;p(cap([x,y,-.04],[x*1.7,y+L*.75,-.1-L],.045,.004),[.42,.12,.85],{e:2.2,r:.2,k:0})}
 return polygonize(P,[-.72,-.03,-.6],[.78,2.62,1.15],.0195)}
const mA=miner(0),mB=miner(1);
const face=(x,z)=>Math.atan2(-.9-x,1.2-z);
for(const[g,x,z,o]of[[mA,1.15,1.95,0],[mB,2.9,.0,.1],[mA,-3.6,-1.2,-.1],[mB,-4.4,2.9,.1],[mB,3.6,3.3,0]])add(g,[x,0,z],face(x,z)+o,1.16,MC);
// brute w/ lantern (elite)
{const P=[];const p=(d,c,o={})=>P.push({d,c,...o});for(const s of[-1,1]){p(cap([s*.2,.95,0],[s*.32,.5,s*.12],.17,.13),dark,{k:.05});p(cap([s*.32,.5,s*.12],[s*.34,.12,s*.05],.13,.11),leather,{k:.04});p(ell(s*.35,.1,s*.05+.1,.15,.11,.25),leather,{k:.02})}
 p(ell(0,1.3,.02,.45,.46,.36),rag,{k:.1,r:.95});p(ell(0,1.68,.08,.52,.3,.34),deadskin,{k:.12,r:.6});p(ell(0,1.22,.13,.4,.4,.33),leather,{k:.01,r:.6});p(xf(tor(.41,.05),[0,.98,.02]),iron,{m:.9,r:.4,k:0});p(sph(0,.98,.44,.09),gold,{m:1,r:.3,k:0});
 p(ell(0,1.98,.24,.17,.2,.18),deadskin,{k:.06,r:.6});for(const s of[-1,1])p(sph(s*.07,2.0,.405,.032),cur,{e:9,k:0,pri:.012});p((x,y,z)=>Math.max(ell(0,2.06,.22,.23,.2,.23)(x,y,z),-(y-2.05)),iron,{m:.9,r:.35,k:0});p(box(0,1.98,.4,.02,.1,.03,.01),iron,{m:.9,r:.35,k:0});
 for(const s of[-1,1]){p(ell(s*.56,1.76,.06,.25,.2,.24),iron,{m:.9,r:.4,k:0});for(let i=0;i<3;i++)p(cap([s*(.5+i*.09),1.88-i*.05,.06],[s*(.55+i*.17),2.12-i*.1,.06],.05,.004),iron,{m:.9,r:.35,k:0})}
 p(cap([.58,1.68,.08],[.82,1.25,.2],.16,.14),deadskin,{k:.05,r:.6});p(cap([.82,1.25,.2],[.74,1.05,.62],.13,.11),deadskin,{k:.05,r:.6});p(sph(.74,1.05,.66,.13),leather,{k:.02});p(cap([-.58,1.68,.08],[-.84,1.28,.14],.16,.14),deadskin,{k:.05,r:.6});p(cap([-.84,1.28,.14],[-.66,1.1,.6],.13,.11),deadskin,{k:.05,r:.6});p(sph(-.66,1.1,.64,.13),leather,{k:.02});
 p(cap([-1.0,1.0,.58],[1.25,1.35,.78],.04),wd,{k:0});p(xf(box(0,0,0,.2,.27,.2,.04),[1.32,1.36,.79],[0,-.1,.15]),iron,{m:.9,r:.35,k:0});for(const y of[-.17,.17])p(xf(box(0,0,0,.23,.05,.23,.02),[1.32-y*.15,1.36+y,.79],[0,-.1,.15]),rust,{m:.9,r:.5,k:0});
 for(let i=0;i<9;i++){const t=i*2.1,x=Math.sin(t)*.32,y=1.35+i*.05,L=.25+.2*((i*5)%3)/2;p(cap([x,y,-.2],[x*1.6,y+L*.8,-.3-L],.085,.004),[.42,.12,.85],{e:2.2,r:.2,k:0})}
 const x=7.2,z=2.3;add(polygonize(P,[-1.25,-.03,-.95],[1.7,2.45,1.1],.03),[x,0,z],face(x,z),1.22,MC)}
// bats
{const wing=(s)=>(x,y,z)=>{const X=x*s;if(X<0)return .2+Math.abs(X);const u=X/.55,yc=.12*Math.sin(u*2.6)-.02;const back=-.12+.1*Math.abs(Math.sin(u*7.5))-u*.02,fr=.12-u*u*.12+.05*Math.sin(u*4);return Math.max(Math.abs(y-yc)-.01,back-z,z-fr,X-.56)*.8};const g=polygonize([{d:ell(0,0,0,.075,.075,.12),c:[.09,.06,.07],k:.03},{d:sph(0,.04,.12,.065),c:[.1,.065,.075],k:.03},{d:cap([.03,.08,.12],[.06,.17,.1],.025,.004),c:[.12,.07,.08],k:.01},{d:cap([-.03,.08,.12],[-.06,.17,.1],.025,.004),c:[.12,.07,.08],k:.01},{d:sph(.028,.055,.175,.014),c:cur,e:9,k:0,pri:.008},{d:sph(-.028,.055,.175,.014),c:cur,e:9,k:0,pri:.008},{d:wing(1),c:[.16,.07,.09],k:.02},{d:wing(-1),c:[.16,.07,.09],k:.02}],[-.62,-.2,-.22],[.62,.22,.25],.014);for(const[x,y,z,r]of[[-2.2,1.7,-.6,0],[.3,1.9,-1.6,.5],[1.0,1.6,3.4,-.6]])add(g,[x,y,z],face(x,z)+r,1.35,MC)}
// rats
{const c=[.13,.1,.085];const g=polygonize([{d:ell(0,.12,-.05,.1,.1,.18),c,k:.05},{d:ell(0,.12,.15,.065,.065,.1),c,k:.05},{d:cap([0,.1,.2],[0,.09,.28],.035,.015),c,k:.02},{d:cap([.05,.19,.12],[.06,.2,.12],.03,.02),c:[.3,.16,.15],k:.01},{d:cap([-.05,.19,.12],[-.06,.2,.12],.03,.02),c:[.3,.16,.15],k:.01},{d:sph(.04,.145,.22,.013),c:cur,e:9,k:0,pri:.008},{d:sph(-.04,.145,.22,.013),c:cur,e:9,k:0,pri:.008},{d:cap([0,.09,-.2],[.1,.04,-.38],.022,.014),c:[.3,.17,.16],k:.02},{d:cap([.1,.04,-.38],[.02,.03,-.55],.014,.006),c:[.3,.17,.16],k:.01},...[[.07,.1],[-.07,.1],[.08,-.12],[-.08,-.12]].map(([x,z])=>({d:cap([x,.1,z],[x*1.2,.02,z+.03],.03,.018),c,k:.02}))],[-.2,-.02,-.6],[.2,.26,.34],.0125);for(const[x,z]of[[-2.7,3.9],[-1.6,4.2],[.4,4.3]])add(g,[x,0,z],face(x,z),1.7,MC)}
// ---------- lights
S.add(new THREE.HemisphereLight(0x6478a8,0x1c1614,.62));
const key=new THREE.DirectionalLight(0x9db4e6,1.15);key.position.set(-5,14,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-14,right:14,top:10,bottom:-10,near:1,far:30});key.shadow.bias=-.0006;key.shadow.normalBias=.03;key.shadow.radius=4;S.add(key);
const glowT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.18,'rgba(255,255,255,.38)');g.addColorStop(.5,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const glow=(x,y,z,c,s,o)=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,color:c,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false}));m.position.set(x,y,z);m.scale.setScalar(s);S.add(m)};
const lantern=polygonize([{d:box(0,0,0,.1,.02,.1,.01),c:iron,m:.9,k:0},{d:box(0,.3,0,.11,.025,.11,.01),c:iron,m:.9,k:0},...[-1,1].flatMap(a=>[-1,1].map(b=>({d:box(a*.085,.15,b*.085,.013,.15,.013,.005),c:iron,m:.9,k:0}))),{d:ell(0,.14,0,.045,.09,.045),c:[1,.5,.14],e:12,k:0},{d:xf(tor(.05,.01),[0,.37,0],[1.57,0,0]),c:iron,m:.9,k:0}],[-.15,-.05,-.15],[.15,.46,.15],.014);
const torch=(x,y,z,i,sh)=>{const m=add(lantern,[x,y-.15,z],0,1.35);m.castShadow=false;const l=new THREE.PointLight(0xff9a52,i*.8,15,1.7);l.position.set(x,y+.1,z+(z<0?.35:0));if(sh){l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.004;l.shadow.normalBias=.05;l.shadow.radius=5}S.add(l);glow(x,y+.05,z+.1,0xff8a3a,3.4,.42)};
torch(-2.1,2.3,-5.55,46,1);torch(2.1,2.3,-5.55,46,1);torch(-6.8,1.9,-5.55,24);torch(6.8,2.2,-5.55,34);torch(-9.8,2.3,1.2,34,1);torch(9.8,2.3,2.6,34,1);
const pl=(x,y,z,c,i,d)=>{const l=new THREE.PointLight(c,i,d,1.8);l.position.set(x,y,z);S.add(l)};pl(4.2,1,4.7,0x8f3bff,17,7);pl(-6,1.1,-4.8,0x8f3bff,15,6);pl(.1,1.35,1.75,0xffc890,6,4);
glow(4.2,.7,5.1,0x7a2cff,4.2,.35);glow(-6,.7,-5.3,0x7a2cff,3.8,.35);
// dust + sparks
{const n=420,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([(r1()-.5)*21,r1()*3.2,(r1()-.5)*12],i*3);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));S.add(new THREE.Points(g,new THREE.PointsMaterial({map:glowT,color:0xffc890,size:.07,transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false})))}
{const ps=[];for(let i=0;i<46;i++){const a=r1()*6.28,e=r1()*1.2-.2,s=.12+r1()*.75;const d=new THREE.Vector3(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e));const o=new THREE.Vector3(.72,1.25,1.8);const A=o.clone().addScaledVector(d,s),B=o.clone().addScaledVector(d,s+.07+r1()*.12);ps.push(...A.toArray(),...B.toArray())}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));S.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:new THREE.Color(5,2.6,.8)})));glow(.72,1.25,1.8,0xffc070,1.3,.9)}
// ---------- camera
const cam=new THREE.PerspectiveCamera(30,W/Hh,1,90),t=tilt*Math.PI/180;const D=zoom?9:(tilt>80?27.5:tilt<55?28.5:27.5);const look=zoom?new THREE.Vector3(.2,.8,1.4):new THREE.Vector3(0,0,tilt>80?0:.2);cam.position.set(look.x,look.y+Math.sin(t)*D,look.z+Math.cos(t)*D);cam.up.set(0,tilt>85?0:1,tilt>85?-1:0);cam.lookAt(look);
const C=new EffectComposer(R,{frameBufferType:THREE.HalfFloatType});C.addPass(new RenderPass(S,cam));
if(!low){const ao=new N8AOPostPass(S,cam,W,Hh);ao.configuration.aoRadius=1.1;ao.configuration.intensity=3.2;ao.configuration.distanceFalloff=.8;ao.configuration.gammaCorrection=false;C.addPass(ao)}
C.addPass(new EffectPass(cam,new SMAAEffect(),new BloomEffect({luminanceThreshold:1,luminanceSmoothing:.25,intensity:low?.7:1.15,mipmapBlur:true,radius:.72}),new ToneMappingEffect({mode:ToneMappingMode.ACES_FILMIC}),new HueSaturationEffect({saturation:-.1}),new BrightnessContrastEffect({brightness:.02,contrast:.1}),new VignetteEffect({offset:.28,darkness:.72})));
R.toneMappingExposure=1.5;const tb=performance.now();for(let i=0;i<1;i++)C.render();R.getContext().finish();
window.STATS={build:Math.round(tb-T0),render1:Math.round(performance.now()-tb),calls:R.info.render.calls,tris:R.info.render.triangles};
let tri=0,mesh=0;S.traverse(o=>{if(o.isMesh){mesh++;tri+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3}});STATS.sceneTris=Math.round(tri);STATS.meshes=mesh;STATS.sculpts=(window.PT||[]).join(' ');window.DONE=1;
