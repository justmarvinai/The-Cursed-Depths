import * as THREE from 'three';
import { MARKS, type Mark } from '../../content/appearance.ts';
import { FACE } from '../../shared/face.ts';
import { createSculptMaterial, type SculptMaterial, type SculptUniforms } from './sculptMaterial.ts';

export interface SkinUniforms {
  uSkin: THREE.IUniform<THREE.Color>;
  uIris: THREE.IUniform<THREE.Color>;
  uHair: THREE.IUniform<THREE.Color>;
  /** 1 for a female face, and how much beard grows right under the skin. */
  uFace: THREE.IUniform<THREE.Vector2>;
  /** Which of the marks is painted on. */
  uMark: THREE.IUniform<number>;
}
export type SkinMaterial = SculptMaterial & { s: SkinUniforms; show(mark: Mark): void };

const f = (n: number): string => n.toFixed(5);
const [EX, EY] = FACE.eye;

/** Everything on the face that is painted and not sculpted. `p` is the place on the body, `q` the same with both sides folded. */
const PAINT = /* glsl */ `
{
  vec3 p=vBind; vec3 q=vec3(abs(p.x),p.yz);
  float grain=texture2D(uDetail,p.xy*9.+p.z*4.).r; float fine=texture2D(uDetail,p.xy*31.+p.z*17.).b;
  float front=smoothstep(.02,.06,p.z)*step(1.5,p.y);
  vec3 skin=uSkin*.92;
  /* Blood is closer to the surface at the nose, the ears and the knuckles. */
  float warm=front*(exp(-dot(q-vec3(0.,${f(FACE.nose[1])},${f(FACE.nose[2])}),q-vec3(0.,${f(FACE.nose[1])},${f(FACE.nose[2])}))*900.)*.55
    +exp(-dot(q-vec3(.047,1.668,.07),q-vec3(.047,1.668,.07))*900.)*.42)+smoothstep(.07,.088,q.x)*step(1.6,p.y)*.35;
  skin=mix(skin,skin*vec3(1.28,.72,.66),warm*.7);
  skin*=mix(.9,1.08,grain)*mix(.95,1.04,fine);
  float ball=step(vSurf.r,.24)*step(1.6,p.y);
  if(ball<.5){
    base=skin;
    /* Lips */
    float bow=${f(FACE.mouth)}+.0022*cos(p.x*150.)*exp(-p.x*p.x*3000.)+p.x*p.x*5.;
    float lips=front*smoothstep(.0074,.0045,abs(p.y-bow))*smoothstep(.0265,.02,q.x)*smoothstep(.055,.07,p.z);
    base=mix(base,skin*mix(vec3(.92,.6,.56),vec3(.94,.47,.45),uFace.x),lips*mix(.65,.9,uFace.x));
    base*=1.-front*smoothstep(.0016,.0004,abs(p.y-bow))*smoothstep(.024,.018,q.x)*smoothstep(.055,.07,p.z)*.6;
    /* Brows follow the bone above the eye. */
    float arch=${f(FACE.brow)}+mix(.0,.0046,uFace.x)-pow(abs(q.x-mix(.036,.04,uFace.x))*24.,2.)*mix(.0055,.0085,uFace.x);
    float thick=mix(.0074,.0038,uFace.x)*smoothstep(.068,.028,q.x);
    float brow=front*smoothstep(thick,thick*.35,abs(p.y-arch))*smoothstep(.0085,.014,q.x)*smoothstep(.062,.052,q.x);
    base=mix(base,uHair*.8+.003,brow*(.62+.38*step(.42,fine)));
    /* The rims of the eyes are dark. A female face has its shadow on the upper lid, and long lashes. */
    vec2 e=(q.xy-vec2(${f(EX)},${f(EY)}))*vec2(1.,1.35); float rim=front*smoothstep(.0215,.0165,length(e));
    base*=1.-rim*mix(.26,mix(.12,.5,smoothstep(-.002,.004,e.y)),uFace.x);
    float lid=p.y-${f(EY)}+pow(abs(q.x-${f(EX)}),2.)*16.; float lash=smoothstep(.0052,.0072,lid)*smoothstep(.0112,.0088,lid);
    float wing=smoothstep(.0016,.0006,abs(p.y-${f(EY)}-.0035-(q.x-${f(EX + 0.0155)})*.55))*smoothstep(${f(EX + 0.012)},${f(EX + 0.0145)},q.x)*smoothstep(${f(EX + 0.0225)},${f(EX + 0.018)},q.x);
    base*=1.-front*uFace.x*.88*max(lash*smoothstep(.0178,.0145,abs(q.x-${f(EX)})),wing);
    /* What grows under the skin of a chin */
    float low=smoothstep(1.668,1.645,p.y-q.x*.35)*smoothstep(1.548,1.572,p.y)+smoothstep(.006,.003,abs(p.y-1.6525))*smoothstep(.03,.02,q.x);
    float jaw=clamp(low,0.,1.)*smoothstep(-.015,.03,p.z)*step(q.x,.085)*(1.-lips);
    base=mix(base,uHair*.7+skin*.2,jaw*uFace.y*(.38+.36*step(.5,fine)));
    /* Marks */
    if(uMark>.5&&p.y>1.5){
      float m=0.; vec3 ink=skin*vec3(1.35,.62,.56);
      float ragged=(grain-.5)*.004;
      if(uMark<1.5){
        /* One cut, from the brow over the cheek */
        float line=p.x-(.031+(p.y-1.69)*.32)+ragged; m=smoothstep(.0032,.0008,abs(line))*smoothstep(1.615,1.632,p.y)*smoothstep(1.752,1.735,p.y);
        ink=skin*vec3(1.4,.86,.8);
      } else if(uMark<2.5){
        for(int i=0;i<3;i++){ float o=float(i)*.0125; float line=p.x+.018+o+(p.y-1.665)*.55+ragged; m=max(m,smoothstep(.0028,.0008,abs(line))*smoothstep(1.612+o*.5,1.63+o*.5,p.y)*smoothstep(1.71+o*.6,1.69+o*.6,p.y)); }
        ink=skin*vec3(1.45,.7,.64);
      } else if(uMark<3.5){
        /* Paint: a band over the eyes, and drops below it */
        float band=smoothstep(.0155,.0125,abs(p.y-${f(EY)}+ragged*1.5)); float drops=0.;
        for(int i=0;i<3;i++){ float x=.02+float(i)*.017; drops=max(drops,smoothstep(.0042,.003,abs(q.x-x+ragged))*smoothstep(1.638+float(i)*.006,1.65,p.y)*step(p.y,1.692)); }
        m=max(band,drops)*(.72+.28*step(.35,fine)); ink=vec3(.012,.02,.05);
      } else if(uMark<4.5){
        float n=texture2D(uDetail,p.xy*2.6+p.z*1.4).r; m=smoothstep(.47,.66,n+exp(-dot(q-vec3(.05,1.66,.07),q-vec3(.05,1.66,.07))*500.)*.22)*.78; ink=vec3(.012,.0105,.01);
      } else {
        /* Small signs that somebody has written there, and they glow a little. */
        float line=smoothstep(.0016,.0007,abs(q.x-.052)) *smoothstep(1.62,1.63,p.y)*smoothstep(1.692,1.684,p.y);
        for(int i=0;i<4;i++){ float y=1.633+float(i)*.0145; float s=mod(float(i),2.)*2.-1.; line=max(line,smoothstep(.0016,.0007,abs(p.y-y-(q.x-.052)*s*.9))*smoothstep(.0098,.0082,abs(q.x-.052))); }
        float brow2=smoothstep(.0017,.0007,abs(length(p.xy-vec2(0.,1.752))-.0085)); brow2=max(brow2,smoothstep(.0016,.0007,abs(p.x))*smoothstep(.02,.018,abs(p.y-1.752)));
        m=max(line,brow2)*front; ink=vec3(.02,.13,.2); gInk=m*.55;
      }
      m*=front;
      base=mix(base,ink,m*.85);
    }
  } else {
    /* The eye: white, and a coloured ring that looks ahead */
    vec2 e=q.xy-vec2(${f(EX - 0.0006)},${f(EY - 0.0006)}); float d=length(e);
    vec3 iris=uIris*(1.2+.9*sin(atan(e.y,e.x)*17.)*.25);
    base=mix(vec3(.4,.37,.335),iris,smoothstep(${f(FACE.iris)},${f(FACE.iris - 0.0011)},d));
    base*=1.-smoothstep(.0021,.0004,abs(d-${f(FACE.iris)}))*.55;
    base=mix(base,vec3(.004),smoothstep(.0038,.0029,d));
    base*=mix(1.,.42,smoothstep(.0015,.0115,e.y+.0035));
    base=mix(base,vec3(1.),smoothstep(.0019,.0011,length(e-vec2(-.0026*sign(p.x),.0034)))*.9);
  }
}
`;

/** Skin, eyes and everything that is painted on a face. The rest is the usual material of all figures. */
export function createSkinMaterial(detail: THREE.Texture, shared: SculptUniforms): SkinMaterial {
  const m = createSculptMaterial(detail, 0.2, { ...shared, uRim: { value: 0.2 } }) as SkinMaterial;
  const s: SkinUniforms = {
    uSkin: { value: new THREE.Color(1, 0.8, 0.7) },
    uIris: { value: new THREE.Color(0.3, 0.2, 0.1) },
    uHair: { value: new THREE.Color(0.1, 0.06, 0.04) },
    uFace: { value: new THREE.Vector2() },
    uMark: { value: 0 },
  };
  m.s = s;
  m.show = (mark) => {
    s.uMark.value = MARKS.indexOf(mark);
  };
  const sculpt = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'skin';
  m.onBeforeCompile = (shader, renderer) => {
    sculpt.call(m, shader, renderer);
    Object.assign(shader.uniforms, s);
    shader.vertexShader = `varying vec3 vBind;\n${shader.vertexShader.replace('vTint=aColor;', 'vTint=aColor; vBind=aDetail;')}`;
    shader.fragmentShader = `varying vec3 vBind; uniform vec3 uSkin; uniform vec3 uIris; uniform vec3 uHair; uniform vec2 uFace; uniform float uMark; float gInk;\n${shader.fragmentShader
      .replace(
        'vec3 base=vTint.rgb*vTint.rgb*uTint;',
        `vec3 base=vTint.rgb*vTint.rgb*uTint; gInk=0.;${PAINT}`,
      )
      .replace(
        'totalEmissiveRadiance+=base*vSurf.b*16.*uGlow',
        'totalEmissiveRadiance+=vec3(.12,.75,1.1)*gInk+base*vSurf.b*16.*uGlow',
      )}`;
  };
  return m;
}
