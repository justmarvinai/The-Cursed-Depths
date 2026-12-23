import * as THREE from 'three';
import { STONE_GLSL, type StoneMap } from './stoneMap.ts';
import type { Surface } from './textureLab.ts';

const SPARKLE = /* glsl */ `
  float glint(vec3 p, vec3 v){
    vec2 q=p.xz*34.+p.y*21.; vec2 i=floor(q); vec2 f=fract(q)-.5;
    vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5);
    float turn=fract(h.x*7.+dot(v.xz,vec2(9.,13.))+p.x*.11);
    return step(.9,h.y)*smoothstep(.93,1.,turn)*smoothstep(.36,.0,length(f+(h.xz-.5)*.6));
  }`;

/** Loose snow that lies on the ice of a hall until a storm takes it: middle, half size, and how far it is gone. */
export const LOOSE_SNOW = {
  uLoose: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Where the storm began, and how many metres are clear around it. */
  uCleared: { value: new THREE.Vector3(0, 0, 0) },
};

/**
 * The floor of the Frost Caverns. Its corners know where snow lies and where the ground is ice.
 * Ice is drawn in layers: cracks deep below move slower than those at the top, and light comes from beneath.
 */
export function createFrostFloorMaterial(
  slate: Surface,
  snow: Surface,
  lake: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'frost-floor';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSlabC: { value: slate.color },
      uSlabN: { value: slate.normal },
      uSnowC: { value: snow.color },
      uSnowN: { value: snow.normal },
      uIce: { value: lake.color },
      uTime: time,
      uStone: stone.map,
      uStoneArea: stone.area,
      ...LOOSE_SNOW,
    });
    s.vertexShader = `attribute vec4 aZone; varying vec3 vWorld; varying vec4 vZone;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz; vZone=aZone;',
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec4 vZone; uniform sampler2D uSlabC,uSlabN,uSnowC,uSnowN,uIce; uniform float uTime; uniform vec4 uLoose; uniform vec3 uCleared;
      ${STONE_GLSL}
      ${SPARKLE}
      vec3 gN; float gR; float gAO; vec3 gGlow;
      vec3 unpackN(vec4 t, float k){ vec2 n=(t.xy*2.-1.)*k; return vec3(n, sqrt(max(.05,1.-dot(n,n)))); }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec2 w=vWorld.xz; vec4 z=vZone; vec4 stone=stoneAt(w);
          vec4 a=texture2D(uSlabC,w/5.2), b=texture2D(uSnowC,w/3.9+.37);
          vec4 an=texture2D(uSlabN,w/5.2), bn=texture2D(uSnowN,w/3.9+.37);
          float macro=texture2D(uSlabC,w/23.+.21).a;
          float open=smoothstep(-.02,.5,z.r);

          /* Where the ground is ice. The edge is ragged, but never far from where feet begin to slide. */
          float toIce=(z.b-.5)*2.+(a.a-.5)*.3;
          float ice=smoothstep(-.03,.05,toIce);
          float hem=smoothstep(.2,.02,abs(toIce-.03));

          float k=clamp(z.g*1.7-.42+(b.a-a.a)*.8+(macro-.5)*.5,0.,1.);
          k=smoothstep(.26,.6,k)*(1.-ice*.82);
          k=max(k,hem*.75*smoothstep(.3,.6,b.a+.12));
          if(uLoose.z>0.){
            float in_=smoothstep(1.03,.96,length((w-uLoose.xy)/uLoose.zw)+(b.a-.5)*.04);
            float front=length(w-uCleared.xy)-uCleared.z+(macro-.5)*5.+(b.a-.5)*1.6;
            k=max(k,in_*smoothstep(-.4,.9,front)*(.9+.1*b.a));
          }
          vec3 col=mix(a.rgb*a.rgb,b.rgb*b.rgb,k);
          vec3 n=normalize(mix(unpackN(an,1.),unpackN(bn,.85),k));
          gR=mix(an.b,bn.b,k); gAO=mix(an.a,mix(bn.a,1.,.4),k);
          col*=(.76+macro*.5)*mix(stone.rgb,vec3(1.),k*.6);

          /* Down into the ice */
          vec3 eye=normalize(cameraPosition-vWorld); vec2 down=-eye.xz/max(eye.y,.35);
          vec4 i0=texture2D(uIce,w/6.6), i1=texture2D(uIce,(w+down*.42)/5.1+.31), i2=texture2D(uIce,(w+down*1.5)/9.3+.63);
          i0.rgb*=i0.rgb; i1.rgb*=i1.rgb; i2.rgb*=i2.rgb;
          float deep=i2.r*.6+i1.r*.4;
          vec3 body=mix(vec3(.006,.03,.055),vec3(.03,.125,.185),deep)+vec3(.12,.24,.3)*i1.a*.3+vec3(.05,.12,.17)*i2.a*.36;
          body+=vec3(.2,.3,.36)*(i0.a*.8+i0.r*.1);
          float shown=ice*(1.-k);
          col=mix(col,body,shown);
          float pulse=.82+.18*sin(uTime*.5+w.x*.21+w.y*.17);
          gGlow=vec3(.01,.095,.185)*shown*(.12+i2.r*.8)*pulse*(.5+stone.a*1.4);
          gGlow+=vec3(.05,.24,.38)*shown*(i2.a*.14+i1.a*.06)*pulse*(.4+stone.a*1.6);
          n=normalize(mix(n,vec3((i0.a-.2)*.05,(i0.b-.25)*.05,1.),shown));
          gR=mix(gR,.09+i0.a*.35+i0.r*.12,shown); gAO=mix(gAO,1.,shown);

          gAO*=mix(.38,1.,open); col*=mix(.55,1.,open);
          gN=normalize(vec3(n.x,n.z,n.y));
          gGlow+=vec3(.55,.75,1.)*glint(vWorld,eye)*k*open*.9;
          diffuseColor.rgb=col;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.05,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow;')
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO; reflectedLight.directDiffuse*=mix(.55,1.,gAO);',
        );
  };
  return m;
}

/** Walls of ice. Light sits low inside them, snow lies on every ledge. */
export function createGlacierMaterial(
  glacier: Surface,
  snow: Surface,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'glacier';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uRockC: { value: glacier.color },
      uRockN: { value: glacier.normal },
      uSnowC: { value: snow.color },
      uStone: stone.map,
      uStoneArea: stone.area,
    });
    s.vertexShader = `attribute vec4 aData; varying vec3 vWorld; varying vec3 vWN; varying vec4 vData;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz; vWN=normal; vData=aData*vec4(1.,1.,4.,5.);',
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec3 vWN; varying vec4 vData; uniform sampler2D uRockC,uRockN,uSnowC;
      ${STONE_GLSL}
      ${SPARKLE}
      vec3 gN; float gR; float gAO; float gFade; vec3 gGlow;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec3 wn=normalize(vWN); vec3 bl=pow(abs(wn),vec3(5.)); bl/=bl.x+bl.y+bl.z;
          vec3 p=vWorld/3.4; vec2 ux=p.zy, uy=p.xz, uz=p.xy;
          vec4 cx=texture2D(uRockC,ux), cy=texture2D(uRockC,uy), cz=texture2D(uRockC,uz);
          bl*=vec3(cx.a,cy.a,cz.a)+.25; bl/=bl.x+bl.y+bl.z;
          vec4 c=cx*bl.x+cy*bl.y+cz*bl.z; c.rgb=(cx.rgb*cx.rgb)*bl.x+(cy.rgb*cy.rgb)*bl.y+(cz.rgb*cz.rgb)*bl.z;
          vec4 nx=texture2D(uRockN,ux), ny=texture2D(uRockN,uy), nz=texture2D(uRockN,uz);
          vec2 tx=(nx.xy*2.-1.)*1.05, ty=(ny.xy*2.-1.)*1.05, tz=(nz.xy*2.-1.)*1.05;
          gN=normalize(wn+vec3(0.,tx.y,tx.x)*bl.x+vec3(ty.x,0.,ty.y)*bl.y+vec3(tz.x,tz.y,0.)*bl.z);
          gR=nx.b*bl.x+ny.b*bl.y+nz.b*bl.z;
          gAO=vData.x*(nx.a*bl.x+ny.a*bl.y+nz.a*bl.z);
          gFade=smoothstep(-2.6,-.5,vData.z)*mix(1.,.82,smoothstep(1.4,3.4,vData.w));
          float edge=clamp(vData.y,-1.,1.);
          vec4 stone=stoneAt(vWorld.xz);
          vec3 eye=normalize(cameraPosition-vWorld);
          diffuseColor.rgb=c.rgb*1.5*stone.rgb*(1.+max(0.,edge)*1.1)*(1.+min(0.,edge)*.5);
          vec4 sn=texture2D(uSnowC,vWorld.xz/3.9+.37);
          float snow=smoothstep(.52,.86,gN.y+(sn.a-.5)*.55+(c.a-.5)*.3)*smoothstep(-2.4,-.3,vData.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,sn.rgb*sn.rgb*.95,snow);
          gR=mix(gR,.92,snow);
          /* Ice carries light: strongest near the ground and where the wall is thin. */
          float low=smoothstep(2.3,-.2,vData.w);
          float thin=pow(1.-clamp(abs(dot(gN,eye)),0.,1.),2.);
          gGlow=vec3(.012,.1,.19)*(low*.75+thin*.55+max(0.,edge)*.5)*(1.-snow*.85)*(.35+c.g*2.6)*(.4+stone.a*2.)*gFade;
          gGlow+=vec3(.55,.75,1.)*glint(vWorld,eye)*snow*.7*gFade;
          diffuseColor.rgb*=gFade;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.14,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow;')
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gFade; reflectedLight.directSpecular*=gFade; reflectedLight.directDiffuse*=mix(.5,1.,gAO);',
        );
  };
  return m;
}
