import * as THREE from 'three';
import { PATCH_NOISE } from '../fx/groundPatch.ts';

/** What the ground and the surfaces of the wonders of one stage look like. Each kind has one shader. */

/**
 * Thin ice. `uT`: how far it has cracked, `uA`: how open the water is, `uB`: how much new ice has grown over it.
 * Metres are counted from its middle.
 */
export const ICE_BODY = /* glsl */ `
vec2 p=vUv*uSize; float d=length(vUv);
float m=(1.-d-(f3(vUv*2.6+uSeed)-.5)*.16-(n(vUv*9.+uSeed)-.5)*.05)*uSize.x;
if(m>-.02){
  /* Floes: every cell knows how far it is to its border. */
  vec2 q=p*1.15+uSeed; vec2 c=floor(q); vec2 g=fract(q); float near=9.; vec2 best=vec2(0.); vec2 id=vec2(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 o=vec2(float(x),float(y)); vec2 r=o+vec2(h(c+o+uSeed),h(c+o+uSeed+7.))*.84+.08-g; float l=dot(r,r);
    if(l<near){ near=l; best=r; id=c+o; }
  }
  float border=9.;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){
    vec2 o=vec2(float(x),float(y)); vec2 r=o+vec2(h(c+o+uSeed),h(c+o+uSeed+7.))*.84+.08-g; vec2 e=r-best;
    if(dot(e,e)>.001) border=min(border,dot(.5*(best+r),normalize(e)));
  }
  float luck=h(id+3.);
  /* Black water far below, and pale light that wanders in it. */
  float t=uTime;
  vec2 w=p+deep*.55; float fog=f3(w*.8+vec2(t*.05,-t*.04));
  vec3 water=vec3(.003,.011,.02)+vec3(.012,.05,.085)*smoothstep(.35,.8,fog);
  float wave=sin(p.x*7.+t*2.3+sin(p.y*5.-t*1.4)*1.3)*sin(p.y*8.-t*1.9+sin(p.x*6.+t)*1.2);
  water+=vec3(.1,.2,.27)*pow(max(0.,wave),7.)*uA;
  /* Clear dark ice: old scratches, and bubbles that hang in it. */
  vec3 ice=mix(water,vec3(.022,.085,.13),.55)+vec3(.02,.05,.07)*f3(p*2.3+uSeed);
  float scratch=smoothstep(.035,.0,abs(n(p*vec2(1.7,.9)+uSeed)-.5))*.35+smoothstep(.03,.0,abs(n(p*vec2(.8,2.1)-uSeed)-.47))*.25;
  ice+=vec3(.1,.17,.21)*scratch*(1.-uA);
  vec2 bc=floor(p*4.6+uSeed), bg=fract(p*4.6+uSeed)-.5; vec2 off=(vec2(h(bc),h(bc+5.))-.5)*.6;
  float bubble=smoothstep(.13,.07,length(bg-off))*step(.66,h(bc+2.));
  ice+=vec3(.1,.17,.2)*bubble*(.4+.6*h(bc+8.));
  /* A thin web is always there. It says: this will not hold. */
  float web=smoothstep(.022,.0,border)*step(.35,h(id+11.));
  ice+=vec3(.13,.21,.25)*web*.55*(1.-uT);
  float reach=uT*1.5; float torn=smoothstep(reach,reach-.3,d+luck*.12);
  ice+=vec3(1.1,1.5,1.7)*smoothstep(.05,.008,border)*torn*(1.-uA*.6);
  ice+=vec3(.12,.2,.25)*torn*(1.-uA)*.6;
  /* The floes get smaller, tip over and sink. */
  float keep=.015+uA*(.1+luck*.55); float floe=smoothstep(keep-.02,keep+.02,border)*step(.001,1.-uA*step(.42,luck));
  float tip=(dot(best,vec2(sin(luck*40.),cos(luck*40.))))*uA;
  vec3 broken=ice+vec3(.09,.17,.22)*uA*(1.+tip*1.6)+vec3(.3,.42,.48)*smoothstep(.07,.0,border-keep)*uA;
  col=mix(water,broken,uA>.001?floe:1.);
  /* New ice comes from the edge. */
  float grown=smoothstep(-.06,.06,d-(1.-uB)*1.08+(n(p*5.)-.5)*.12)*step(.001,uB);
  col=mix(col,ice+vec3(.02,.04,.05),grown);
  col+=vec3(.25,.42,.5)*smoothstep(.09,.0,abs(d-(1.-uB)*1.08+(n(p*5.)-.5)*.12))*step(.001,uB)*(1.-uB);
  /* A rim of hoarfrost */
  float frost=smoothstep(.42,.0,m+(n(p*7.)-.5)*.22);
  col=mix(col,vec3(.23,.31,.37)*(.75+.5*n(p*14.)),frost*.85);
  a=smoothstep(-.02,.08,m);
  col*=a;
}`;

const FLAT_VERTEX = /* glsl */ `varying vec2 vUv; varying vec3 vWorld; varying vec3 vRay; void main(){ vUv=uv; vec4 p=modelMatrix*vec4(position,1.); vWorld=p.xyz; vRay=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position; gl_Position=projectionMatrix*viewMatrix*p; }`;

const GAS_LAYERS = 5;

/** Bad air that lies on the ground: a few thin sheets above each other. */
export function gasShape(): THREE.BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const layer: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < GAS_LAYERS; i++) {
    const y = 0.16 + i * 0.27;
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      at.push(x, y, z);
      uv.push(x, z);
      layer.push(i / (GAS_LAYERS - 1));
    }
    const o = i * 4;
    index.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLayer', new THREE.Float32BufferAttribute(layer, 1));
  g.setIndex(index);
  return g;
}

export type Uniforms = Record<string, THREE.IUniform<number>>;

export const gasLook = (time: THREE.IUniform<number>, seed: number): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: time, uFull: { value: 0 }, uLit: { value: 0 }, uSeed: { value: seed } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `attribute float aLayer; varying float vLayer; varying vec2 vUv; varying vec2 vW;
      void main(){ vUv=uv; vLayer=aLayer; vec4 p=modelMatrix*vec4(position,1.); vW=p.xz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: /* glsl */ `uniform float uTime, uFull, uLit, uSeed; varying float vLayer; varying vec2 vUv; varying vec2 vW;
      ${PATCH_NOISE}
      void main(){
        float d=length(vUv); if(d>1.||uFull<.004) discard;
        vec2 p=vW*.62+uSeed+vLayer*4.3; vec2 w=vec2(f3(p+uTime*.09),f3(p+5.-uTime*.07));
        float q=f3(p*1.25+w*1.9+vec2(uTime*.05,0.));
        float body=smoothstep(1.,.5,d+(q-.5)*.5+vLayer*.22);
        float thick=body*smoothstep(.22,.72,q+(1.-vLayer)*.16)*uFull;
        float a=thick*mix(.34,.13,vLayer);
        vec3 c=mix(vec3(.16,.138,.045),vec3(.49,.43,.18),q)*(.55+.6*vLayer);
        /* A spark runs through it before it goes off. */
        float run=smoothstep(.62,.78,f3(p*2.6+vec2(uTime*2.4,-uTime*1.9))+uLit*.3)*uLit;
        c=mix(c,vec3(.7,.26,.05),uLit*.6)+vec3(1.7,.7,.14)*run*(1.-vLayer*.5);
        gl_FragColor=vec4(c*a,a);
      }`,
  });

/** Iron that shines white. When it has been used it wears a dark skin for a while. */
export const basinLook = (time: THREE.IUniform<number>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: time, uHot: { value: 1 } },
    vertexShader: FLAT_VERTEX,
    fragmentShader: /* glsl */ `uniform float uTime, uHot; varying vec2 vUv; varying vec3 vWorld;
      ${PATCH_NOISE}
      void main(){
        vec2 p=(vUv-.5)*2.; float d=length(p);
        vec2 q=p*2.1; vec2 w=vec2(f3(q+uTime*.11),f3(q+7.-uTime*.09)); float k=f3(q*1.3+w*2.4);
        float skin=smoothstep(.42+uHot*.3,.52+uHot*.32,k+(1.-uHot)*.24);
        vec3 melt=mix(vec3(1.25,.36,.05),vec3(1.7,1.15,.5),smoothstep(.62,.34,k))*(.86+.14*sin(uTime*2.+k*9.));
        vec3 crust=vec3(.09,.022,.012)+vec3(1.1,.2,.03)*smoothstep(.1,.0,abs(k-.56-(uHot-.5)*.1));
        vec3 c=mix(melt*mix(.35,1.,uHot),crust,skin*(1.-uHot*.35));
        gl_FragColor=vec4(c*smoothstep(1.02,.9,d),1.);
      }`,
  });

/** The glass of the mirror: a pointed window. */
export function mirrorShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.6, 0.42);
  s.lineTo(0.6, 0.42);
  s.lineTo(0.6, 1.55);
  for (let i = 1; i <= 24; i++) {
    const x = 0.6 - (i / 24) * 1.2;
    s.lineTo(x, 1.55 + Math.sqrt(Math.max(0, 1.04 - (Math.abs(x) + 0.42) ** 2)));
  }
  return new THREE.ShapeGeometry(s);
}

/** Black glass with another world behind it. `uOpen` rises when somebody goes through. */
export const mirrorLook = (time: THREE.IUniform<number>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: time, uWake: { value: 1 }, uOpen: { value: 0 } },
    vertexShader: FLAT_VERTEX,
    fragmentShader: /* glsl */ `uniform float uTime, uWake, uOpen; varying vec2 vUv; varying vec3 vRay;
      ${PATCH_NOISE}
      void main(){
        vec3 r=normalize(vRay); vec2 deep=vUv-r.xy/max(.3,abs(r.z))*.7;
        float t=uTime; vec2 w=vec2(f3(deep*1.4+vec2(0.,t*.07)),f3(deep*1.4+5.-t*.06));
        float fog=f3(deep*2.+w*2.3-vec2(0.,t*.09));
        vec3 c=vec3(.004,.006,.014)+vec3(.022,.034,.1)*smoothstep(.35,.8,fog);
        c+=vec3(.36,.5,1.05)*pow(max(0.,1.-abs(fog-.56)*11.),3.)*.32;
        /* Somebody stands there. As soon as one looks closely, there is nobody. */
        for(int i=0;i<3;i++){
          float k=float(i); vec2 at=vec2(sin(t*.17+k*2.1)*.42,.98+.12*sin(t*.4+k)); vec2 q=(deep-at)*vec2(1.,.62);
          float body=min(length(q*vec2(1.5,1.)-vec2(0.,-.12))-.2,length(q-vec2(0.,.2))-.085);
          float seen=.5+.5*sin(t*.31+k*2.6); c+=vec3(.13,.2,.46)*smoothstep(.05,-.08,body)*seen*.5; c*=1.-smoothstep(.02,.0,abs(body))*seen*.3;
        }
        float rim=smoothstep(.36,.62,abs(vUv.x)+max(0.,vUv.y-1.55)*.62)+smoothstep(.72,.42,vUv.y)*.6;
        c+=vec3(.09,.12,.42)*rim*(.7+.3*sin(t*1.3+vUv.y*4.));
        float ring=length(vUv-vec2(0.,1.35)); c+=vec3(.9,1.2,2.2)*uOpen*(smoothstep(.16,.0,abs(ring-(1.-uOpen)*1.5))+.4);
        /* Without its power it is only an old blind piece of glass. */
        vec3 dull=vec3(.012,.012,.017)*(.6+.8*f3(vUv*5.))+vec3(.03)*smoothstep(.02,.0,abs(n(vUv*vec2(3.,2.))-.5));
        gl_FragColor=vec4(mix(dull,c,uWake),1.);
      }`,
  });

/** A lost soul: a small flame without heat. */
export function soulShape(): THREE.BufferGeometry {
  const line = [
    [0, -0.2],
    [0.09, -0.16],
    [0.15, -0.05],
    [0.16, 0.06],
    [0.12, 0.2],
    [0.065, 0.36],
    [0.02, 0.5],
    [0, 0.56],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(line, 14);
}

export const soulLook = (time: THREE.IUniform<number>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: time, uPower: { value: 0 }, uSeed: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `uniform float uTime, uSeed; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec3 p=position; float up=max(0.,p.y+.05); p.x+=sin(uTime*3.1+uSeed+p.y*6.)*.16*up; p.z+=cos(uTime*2.6+uSeed*2.+p.y*5.)*.13*up;
        vY=p.y; vec4 v=modelViewMatrix*vec4(p,1.); vN=normalMatrix*normal; vV=-v.xyz; gl_Position=projectionMatrix*v; }`,
    fragmentShader: /* glsl */ `uniform float uPower; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec3 q=vN/max(length(vN),1e-4); float f=abs(dot(q,normalize(vV))); float core=pow(f,2.2);
        vec3 c=vec3(.3,.62,1.25)*(.35+core*1.3)+vec3(.8,.95,1.1)*pow(f,7.)*1.1;
        gl_FragColor=vec4(c*uPower*(1.-smoothstep(.2,.56,vY)*.75),1.); }`,
  });
