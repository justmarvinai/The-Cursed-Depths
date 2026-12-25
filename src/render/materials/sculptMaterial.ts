import * as THREE from 'three';

export interface SculptUniforms {
  /** 0 to 1: white-hot flash when hit. */
  uFlash: THREE.IUniform<number>;
  /** 0 to 1: crumbles the body into dust. */
  uDissolve: THREE.IUniform<number>;
  /** Strength of the cool light along the outline. */
  uRim: THREE.IUniform<number>;
  /** Glow while an enemy is committed to its attack. */
  uCharge: THREE.IUniform<number>;
  uChargeColor: THREE.IUniform<THREE.Color>;
  /** Slight colour shift, so two miners never look the same. */
  uTint: THREE.IUniform<THREE.Color>;
  uGlow: THREE.IUniform<number>;
  /** Coloured light along the outline: elites, cursed light, poison. Black is off. */
  uAura: THREE.IUniform<THREE.Color>;
  /** 0 to 1: covered in ice. */
  uFrost: THREE.IUniform<number>;
  /** 0 to 1: snow lies on everything that faces up. */
  uSnow: THREE.IUniform<number>;
  /** 0 to 1: moss grows on everything that faces up. */
  uMoss: THREE.IUniform<number>;
  /** 0 to 1: hard to see. At 1 only a shimmer is left. */
  uVeil: THREE.IUniform<number>;
  /** 0 to 1: something large that may stand in front of the hero. It is see-through around them, see `SPYHOLE`. */
  uGhost: THREE.IUniform<number>;
  /** 1: made in the Frost Caverns. */
  uRime: THREE.IUniform<number>;
  /** 1: made in the Lava Chambers. */
  uCinder: THREE.IUniform<number>;
  /** 1: made in the Enchanted Jungle. */
  uVerdant: THREE.IUniform<number>;
  /** 1: taken from a grave at the Origin of the Curse. */
  uBuried: THREE.IUniform<number>;
  /** 0 to 1: moved by the curse. Pale and dark, with violet veins. */
  uCurse: THREE.IUniform<number>;
  /** 0 to 1: not a body, only the memory of one. */
  uSpectre: THREE.IUniform<number>;
}

/** Where the hero is in the picture, for everything that must not hide them: x, y and radius in pixels. */
/** How many bodies at once can push plants aside. The hero is always the first. */
export const FEET = 6;
/** Place and strength of whoever walks through the plants: x, z, 0 to 1. */
export const TREADS: THREE.IUniform<THREE.Vector3[]> = {
  value: Array.from({ length: FEET }, () => new THREE.Vector3(0, 0, 0)),
};
export const SPYHOLE: THREE.IUniform<THREE.Vector3> = { value: new THREE.Vector3(0, 0, 1) };

export type SculptMaterial = THREE.MeshStandardMaterial & { u: SculptUniforms };

const VERTEX_HEAD = /* glsl */ `
attribute vec4 aColor; attribute vec4 aSurface; attribute vec3 aDetail;
varying vec4 vTint; varying vec4 vSurf; varying vec3 vDet;
`;
const FRAGMENT_HEAD = /* glsl */ `
varying vec4 vTint; varying vec4 vSurf; varying vec3 vDet;
uniform sampler2D uDetail; uniform float uFlash; uniform float uDissolve; uniform float uRim; uniform float uCharge; uniform float uGlow;
uniform vec3 uChargeColor; uniform vec3 uTint; uniform vec3 uAura; uniform float uFrost; uniform float uSnow; uniform float uMoss; uniform float uVeil; uniform float uGhost; uniform vec3 uSpyhole; uniform float uRime; uniform float uCinder; uniform float uVerdant; uniform float uBuried; uniform float uCurse; uniform float uSpectre;
float gVein; float gRime; float gHot; float gGreen;
float gDetail; float gKeep; vec2 gSlope;
vec4 kindMask(float k){ return k<.5?vec4(1,0,0,0):k<1.5?vec4(0,1,0,0):k<2.5?vec4(0,0,1,0):k<3.5?vec4(0,0,0,1):k<4.5?vec4(.18,0,0,.22):k<5.5?vec4(0,.2,.3,0):vec4(0); }
vec3 gBlend;
float triplanar(vec3 p, vec4 mask){
  return dot(texture2D(uDetail,p.zy),mask)*gBlend.x+dot(texture2D(uDetail,p.xz),mask)*gBlend.y+dot(texture2D(uDetail,p.xy),mask)*gBlend.z;
}
/* Iron rings, row over row. From far away they melt into one even surface. */
float rings(vec3 p){
  vec2 q=gBlend.x>gBlend.y&&gBlend.x>gBlend.z?p.zy:gBlend.y>gBlend.z?p.xz:p.xy;
  q*=vec2(78.,92.);
  float far=smoothstep(.35,.9,max(length(dFdx(q)),length(dFdy(q))));
  q.x+=.5*mod(floor(q.y),2.);
  vec2 f=fract(q)-.5;
  float ring=smoothstep(.17,.03,abs(length(f*vec2(1.,.86))-.36));
  return mix(ring,.45,far);
}
vec3 bump(vec3 pos, vec3 n, vec2 dh, float face){
  vec3 sx=dFdx(pos), sy=dFdy(pos); vec3 r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1)*face;
  vec3 g=sign(det)*(dh.x*r1+dh.y*r2); vec3 b=abs(det)*n-g; float l=dot(b,b);
  /* Triangles seen exactly from the side have no slope. Dividing by it would make an invalid pixel, and bloom spreads that over the whole screen. */
  return l>1e-20?b*inversesqrt(l):n;
}
`;

/** Tall trees lean slowly, grass trembles. The foot stays where it is. */
const WIND = /* glsl */ `
#ifdef USE_INSTANCING
  { vec2 at=vec2(instanceMatrix[3].x,instanceMatrix[3].z); float h=position.y*length(instanceMatrix[1].xyz); h*=h;
    float gust=sin(uTime*.8+at.x*.2+at.y*.16)*.65+sin(uTime*2.3+at.x*.9-at.y*.7)*.35;
    transformed.xz+=vec2(1.,.45)*gust*h*.24/(1.+h*3.2);
    /* Whoever walks through pushes it aside and down. The push is in the world, the leaf is turned. */
    vec3 way=(instanceMatrix*vec4(position,1.)).xyz; vec2 push=vec2(0.); float down=0.;
    for(int i=0;i<FEET;i++){ vec2 d=way.xz-uFeet[i].xy; float l=length(d); float k=uFeet[i].z*(1.-smoothstep(.15,1.,l)); push+=d/max(l,.05)*k; down+=k; }
    float up=min(1.,way.y*2.2); float s=max(1e-4,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
    vec3 to=vec3(push.x,-.55*min(1.,down),push.y)*up*.5;
    transformed+=vec3(dot(instanceMatrix[0].xyz,to),dot(instanceMatrix[1].xyz,to)*min(1.,way.y*1.4),dot(instanceMatrix[2].xyz,to))/s; }
#endif`;

/**
 * The one material for everything that is sculpted: characters, weapons, armour and props.
 * Colour, roughness, metal and glow come from the model itself.
 */
export function createSculptMaterial(
  detail: THREE.Texture,
  rim = 0,
  shared?: SculptUniforms,
  /** With a clock the model bends in the wind: grass and trees. */
  wind?: THREE.IUniform<number>,
): SculptMaterial {
  const u: SculptUniforms = shared ?? {
    uFlash: { value: 0 },
    uDissolve: { value: 0 },
    uRim: { value: rim },
    uCharge: { value: 0 },
    uChargeColor: { value: new THREE.Color(1, 0.25, 0.08) },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uGlow: { value: 1 },
    uAura: { value: new THREE.Color(0, 0, 0) },
    uFrost: { value: 0 },
    uSnow: { value: 0 },
    uMoss: { value: 0 },
    uVeil: { value: 0 },
    uGhost: { value: 0 },
    uRime: { value: 0 },
    uCinder: { value: 0 },
    uVerdant: { value: 0 },
    uBuried: { value: 0 },
    uCurse: { value: 0 },
    uSpectre: { value: 0 },
  };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }) as SculptMaterial;
  m.u = u;
  m.customProgramCacheKey = () => (wind ? 'leaves' : 'sculpt');
  m.onBeforeCompile = (s) => {
    Object.assign(
      s.uniforms,
      u,
      { uDetail: { value: detail }, uSpyhole: SPYHOLE },
      wind ? { uTime: wind, uFeet: TREADS } : {},
    );
    s.vertexShader =
      VERTEX_HEAD +
      (wind ? `#define FEET ${FEET}\nuniform float uTime; uniform vec3 uFeet[FEET];\n` : '') +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTint=aColor; vSurf=aSurface; vDet=aDetail;
        #ifdef USE_INSTANCING
          vDet*=length(instanceMatrix[1].xyz);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint.rgb*=instanceColor;
        #endif
        ${wind ? WIND : ''}`,
      );
    s.fragmentShader =
      FRAGMENT_HEAD +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          float kind=vSurf.a*255.;
          vec4 mask=kindMask(kind);
          float amount=dot(mask,vec4(1.));
          float scale=kind<.5?.9:kind<1.5?1.5:kind<2.5?1.7:kind<3.5?1.3:kind<4.5?1.8:2.4;
          vec3 dp=vDet*scale, dpx=dFdx(dp), dpy=dFdy(dp);
          gBlend=normalize(cross(dpx,dpy)+1e-9); gBlend=pow(abs(gBlend),vec3(4.)); gBlend/=gBlend.x+gBlend.y+gBlend.z;
          gDetail=.5; gSlope=vec2(0.);
          if(kind>6.5){
            float h=rings(vDet);
            gDetail=h*.85;
            gSlope=(vec2(rings(vDet+dpx/scale),rings(vDet+dpy/scale))-h)*.0035;
          }
          if(amount>0.){
            float h=triplanar(dp,mask);
            gDetail=h+(1.-amount)*.5;
            gSlope=(vec2(triplanar(dp+dpx,mask),triplanar(dp+dpy,mask))-h)*.014/scale;
          }
          vec3 base=vTint.rgb*vTint.rgb*uTint;
          base=mix(base,vec3(.3,.46,.62)*(.35+dot(base,vec3(1.1))),uFrost);
          gRime=0.;
          if(uRime>0.){
            /* Warm metals lose their colour, leather and cloth turn dark and blue. Then frost grows on them. */
            float lum=dot(base,vec3(.35,.5,.15));
            vec3 soft=vec3(.05,.105,.2)*(.35+lum*4.6), hard=vec3(.36,.56,.78)*(.12+lum*1.3);
            base=mix(base,mix(soft,hard,smoothstep(.3,.7,vSurf.g)),uRime*.9);
            float n=texture2D(uDetail,vDet.xy*2.3+vDet.z*1.7).r*.55+texture2D(uDetail,vDet.zy*5.3+vDet.x).b*.45;
            gRime=smoothstep(.56,.78,n+(1.-vTint.a)*.12)*uRime;
            base=mix(base,vec3(.42,.56,.68),gRime*.55);
          }
          gHot=0.;
          if(uCinder>0.){
            /* Steel is burnt black, gold turns to copper, leather and cloth to the colour of coal. The gaps still glow. */
            float lum=dot(base,vec3(.35,.5,.15)), warm=smoothstep(.02,.22,base.r-base.b);
            vec3 soft=vec3(.135,.05,.032)*(.3+lum*4.2), hard=mix(vec3(.16,.135,.14)*(.2+lum*1.5),vec3(.62,.235,.09)*(.3+lum*1.7),warm);
            base=mix(base,mix(soft,hard,smoothstep(.3,.7,vSurf.g)),uCinder*.92);
            /* A few long cracks, only here and there: more of them look like glitter. */
            float n=texture2D(uDetail,vDet.xy*.55+vDet.z*.43).r*.7+texture2D(uDetail,vDet.zy*.9+vDet.x*.3).b*.3;
            float here=smoothstep(.5,.66,texture2D(uDetail,vDet.zy*.31+vDet.xy*.23+.3).b+(1.-vTint.a)*.12);
            float off=abs(n-.5);
            gHot=clamp((smoothstep(.022,.004,off)*.75+smoothstep(.065,.0,off)*.18)*here+smoothstep(.45,.12,vTint.a)*.1,0.,1.)*uCinder;
            base*=1.-smoothstep(.07,.01,off)*here*.7*uCinder;
          }
          gGreen=0.;
          if(uVerdant>0.){
            /* Old bronze: warm where hands have rubbed it, green in every corner. Leather and cloth turn to bark and leaves. */
            float lum=dot(base,vec3(.35,.5,.15)), warm=smoothstep(.02,.22,base.r-base.b);
            float n=texture2D(uDetail,vDet.xy*1.3+vDet.z*.9).r*.55+texture2D(uDetail,vDet.zy*2.9+vDet.x*.7).b*.45;
            vec3 soft=mix(vec3(.105,.075,.035),vec3(.05,.095,.035),smoothstep(.4,.62,n))*(.35+lum*4.4);
            gGreen=smoothstep(.36,.62,n+(1.-vTint.a)*.42-lum*.16)*uVerdant;
            vec3 hard=mix(mix(vec3(.44,.26,.1),vec3(.62,.44,.14),warm)*(.22+lum*1.5),vec3(.07,.27,.2)*(.4+lum*1.25),gGreen);
            float metal=smoothstep(.3,.7,vSurf.g);
            base=mix(base,mix(soft,hard,metal),uVerdant*.92);
            gGreen*=metal;
          }
          if(uBuried>0.){
            /* Black silver, bright where it has been touched. Leather and cloth are as pale as dust, and dust lies in every fold. */
            float lum=dot(base,vec3(.35,.5,.15)), warm=smoothstep(.02,.22,base.r-base.b);
            float n=texture2D(uDetail,vDet.xy*1.1+vDet.z*.8).r*.6+texture2D(uDetail,vDet.zy*2.3+vDet.x*.6).b*.4;
            float dust=smoothstep(.4,.64,n+(1.-vTint.a)*.4-lum*.12);
            vec3 soft=mix(vec3(.17,.145,.2),vec3(.37,.34,.36),smoothstep(.38,.62,n))*(.24+lum*2.6);
            vec3 hard=mix(vec3(.12,.105,.16),vec3(.5,.42,.3),warm*.8)*(.25+lum*1.9);
            hard=mix(hard,vec3(.36,.33,.36)*(.3+lum),dust*.5);
            base=mix(base,mix(soft,hard,smoothstep(.3,.7,vSurf.g)),uBuried*.94);
          }
          gVein=0.;
          if(uCurse>0.){
            /* The blood is gone, and something else runs through the veins. */
            float lum=dot(base,vec3(.35,.5,.15));
            base=mix(base,vec3(.34,.31,.42)*(.03+lum*1.15),uCurse*.72);
            float n=texture2D(uDetail,vDet.xy*.62+vDet.z*.47).r*.65+texture2D(uDetail,vDet.zy*1.15+vDet.x*.4).b*.35;
            float off=abs(n-.5), here=smoothstep(.4,.6,texture2D(uDetail,vDet.zy*.33+vDet.xy*.27+.6).b);
            gVein=(smoothstep(.024,.004,off)*.8+smoothstep(.085,.0,off)*.22)*here*uCurse;
          }
          if(uSpectre>0.){
            float lum=dot(base,vec3(.35,.5,.15));
            base=mix(base,vec3(.15,.07,.4)*(.1+lum*1.5),uSpectre);
          }
          diffuseColor.rgb=base*mix(.55,1.45,clamp(gDetail,0.,1.))*mix(1.,vTint.a,.6);
          gKeep=1.;
          if(uDissolve>0.){
            float n=texture2D(uDetail,vDet.xy*1.7+vDet.z).r*.6+texture2D(uDetail,vDet.zy*4.1).b*.4;
            gKeep=n-uDissolve*1.15+.1;
            if(gKeep<0.) discard;
          }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(vSurf.r+(.5-gDetail)*.3,.06,1.);',
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.g*(1.-gGreen*.75);')
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `
          normal=bump(-vViewPosition,normal,gSlope,faceDirection);
          if(uRime>0.){
            float up=inverseTransformDirection(normal,viewMatrix).y;
            float lies=clamp(gRime*.5+smoothstep(.62,1.05,up+(gDetail-.5)*.7)*.6*uRime,0.,1.)*vTint.a;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.46,.58),lies*.7); roughnessFactor=mix(roughnessFactor,.8,lies*.8); metalnessFactor*=1.-lies*.7;
          }
          if(uMoss>0.){
            float n=texture2D(uDetail,vDet.xz*.7+vDet.y*.31).r*.6+texture2D(uDetail,vDet.xy*1.9+vDet.z*.6).b*.4;
            float lies=smoothstep(.52,.86,inverseTransformDirection(normal,viewMatrix).y*.72+(n-.5)*1.5)*uMoss*vTint.a;
            /* Moss does not grow on what glows, and not on gold. */
            lies*=(1.-smoothstep(.004,.02,vSurf.b))*(1.-smoothstep(.35,.6,vSurf.g));
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.018,.045,.014),vec3(.07,.12,.03),gDetail*.6+n*.5),lies*.88); roughnessFactor=mix(roughnessFactor,.97,lies); metalnessFactor*=1.-lies;
          }
          if(uSnow>0.){
            float lies=smoothstep(.56,.84,inverseTransformDirection(normal,viewMatrix).y+(gDetail-.5)*.45)*uSnow*vTint.a;
            /* Snow melts on everything that glows warm: fires, lanterns, and gold, which has to stay easy to see. */
            lies*=1.-smoothstep(.004,.02,vSurf.b)*step(base.b*2.,base.r);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.325,.39),lies); roughnessFactor=mix(roughnessFactor,.93,lies); metalnessFactor*=1.-lies;
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `
          totalEmissiveRadiance+=base*vSurf.b*16.*uGlow+vec3(1.7,.2,.012)*gHot+vec3(.62,.13,1.7)*gVein*uGlow;
          {
            float f=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
            float soft=kind>.5&&kind<1.5?.35:1.;
            totalEmissiveRadiance+=vec3(.34,.46,.8)*f*uRim*soft*(.35+.65*smoothstep(-.2,.7,normal.y));
            totalEmissiveRadiance+=uChargeColor*uCharge*(.018+f*1.15);
            if(uGhost>0.){
              float near=smoothstep(1.,.5,length(gl_FragCoord.xy-uSpyhole.xy)/uSpyhole.z);
              if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<near*uGhost*.86) discard;
            }
            if(uVeil>0.){
              /* Fewer and fewer pixels, and the outline goes last. */
              float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
              if(grain>1.-uVeil*(1.02-f*.42)) discard;
              totalEmissiveRadiance+=mix(vec3(.1,.5,.42),vec3(.42,.16,1.1),max(uSpectre,uCurse))*uVeil*f*1.6;
            }
            totalEmissiveRadiance+=vec3(.36,.13,1.05)*uSpectre*(.05+f*1.5);
            totalEmissiveRadiance+=uAura*(.03+f*1.5)+vec3(.25,.5,.8)*uFrost*(.04+f*.7);
          }
          if(uDissolve>0.) totalEmissiveRadiance+=vec3(2.2,.7,5.)*smoothstep(.13,.0,gKeep);`,
        )
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=vTint.a; reflectedLight.indirectSpecular*=vTint.a; reflectedLight.directSpecular*=mix(1.,vTint.a,.7);',
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight=clamp(mix(outgoingLight,vec3(1.35,1.2,1.05)*(.3+.7*clamp(dot(outgoingLight,vec3(.4,.45,.15))*3.,0.,1.)),uFlash),0.,90.);\n#include <opaque_fragment>',
        );
  };
  return m;
}
