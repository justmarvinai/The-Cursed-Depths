import * as THREE from 'three';
import { GROWTH } from '../../content/growth.ts';
import type { Growth } from '../../content/map.ts';
import type { Surface } from './textureLab.ts';

/**
 * What grows over a level: moss at the end of the mine, snow at the end of the jungle.
 * Only pictures and numbers change, so no shader has to be prepared.
 */
export interface Land {
  uOverC: THREE.IUniform<THREE.Texture>;
  uOverN: THREE.IUniform<THREE.Texture>;
  /** Its colour, and how rough it is. */
  uOverTint: THREE.IUniform<THREE.Vector4>;
  /** It grows from the first point to the second, and how thick it is at both. */
  uGrowWay: THREE.IUniform<THREE.Vector4>;
  uGrowK: THREE.IUniform<THREE.Vector2>;
  /** 0: only the walls are covered. */
  uGrowFloor: THREE.IUniform<number>;
  /** 1: the light of the curse swims in the pits of hewn halls. */
  uVoid: THREE.IUniform<number>;
  /** 1: melted rock shines up from the pits. */
  uMolten: THREE.IUniform<number>;
}

const flat = (): THREE.Texture => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
};

export const createLand = (): Land => ({
  uOverC: { value: flat() },
  uOverN: { value: flat() },
  uOverTint: { value: new THREE.Vector4(1, 1, 1, 0.97) },
  uGrowWay: { value: new THREE.Vector4(0, 0, 1, 0) },
  uGrowK: { value: new THREE.Vector2(0, 0) },
  uGrowFloor: { value: 1 },
  uVoid: { value: 1 },
  uMolten: { value: 0 },
});

/** `null`: nothing grows here. */
export function growOver(land: Land, growth: Growth | undefined, surface: Surface | null): void {
  if (!growth || !surface) {
    land.uGrowK.value.set(0, 0);
    return;
  }
  const { tint, rough, walls } = GROWTH[growth.kind];
  land.uGrowFloor.value = walls ? 0 : 1;
  land.uOverC.value = surface.color;
  land.uOverN.value = surface.normal;
  land.uOverTint.value.set(...tint, rough);
  land.uGrowWay.value.set(...growth.from, ...growth.to);
  land.uGrowK.value.set(growth.low, growth.high);
}

const HEAD = /* glsl */ `
  varying vec4 vLand; uniform sampler2D uOverC,uOverN; uniform vec4 uOverTint; uniform float uVoid,uMolten; vec3 gMelt;`;

/** The torn side of a pit, then nothing. And the bed of deep water. */
const pit = (side: string): string => /* glsl */ `
  {
    float edgeP=(vLand.x-.5)*4., downP=-vWorld.y;
    gMelt=vec3(0.); float brinkP=smoothstep(-.32,-.03,edgeP);
    gMelt+=vec3(1.,.2,.02)*brinkP*.05*uMolten;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.3+.01,brinkP);
    if(vLand.x>.505&&downP>.12){
      vec3 dxP=dFdx(vWorld), dyP=dFdy(vWorld); vec3 gP=cross(dxP,dyP); gP/=max(length(gP),1e-7); gP*=sign(dot(gP,cameraPosition-vWorld)+1e-6);
      vec2 sideP=abs(gP.x)>abs(gP.z)?vWorld.zy:vWorld.xy;
      vec4 rcP=texture2D(${side}C,sideP/2.6), rnP=texture2D(${side}N,sideP/2.6);
      float awayP=smoothstep(.15,3.8,downP);
      diffuseColor.rgb=rcP.rgb*rcP.rgb*1.5*(1.-awayP)*(1.-awayP); gR=.96; gAO=1.-awayP*.8;
      gMelt=(rcP.rgb*rcP.rgb*3.+.03)*vec3(1.,.24,.03)*smoothstep(0.,2.1,downP)*(1.-smoothstep(2.3,2.8,downP))*1.9*uMolten;
      gN=normalize(gP+vec3(rnP.x*2.-1.,rnP.y*2.-1.,0.)*.5+vec3(0.,1e-4,0.));
    } else if(vLand.y>.004){
      /* Mud on the ground of the basin. */
      float bedP=smoothstep(.02,.3,vLand.y);
      diffuseColor.rgb*=mix(1.,.5,bedP); gR=mix(gR,.38,bedP*.7);
      vec3 nB=normalize(vBank+vec3(0.,1e-4,0.)); float steepP=smoothstep(.06,.3,1.-nB.y)*.85;
      gN=normalize(gN+nB*2.);
      if(steepP>.01){
        /* Seen from above the earth would be stretched on a bank. Its side comes from the sides. */
        float acrossP=smoothstep(.35,.65,abs(nB.x)/(abs(nB.x)+abs(nB.z)+1e-4));
        vec4 xcP=texture2D(${side}C,vWorld.zy/2.6), zcP=texture2D(${side}C,vWorld.xy/2.6); vec3 xnP=texture2D(${side}N,vWorld.zy/2.6).xyz*2.-1., znP=texture2D(${side}N,vWorld.xy/2.6).xyz*2.-1.;
        vec3 rcP=mix(zcP.rgb,xcP.rgb,acrossP); vec3 rnP=mix(vec3(znP.x,znP.y,0.),vec3(0.,xnP.y,xnP.x),acrossP);
        diffuseColor.rgb=mix(diffuseColor.rgb,rcP*rcP*mix(1.2,.6,bedP),steepP); gR=mix(gR,.7,steepP);
        gN=normalize(mix(gN,normalize(nB+rnP*.6),steepP));
      }
      /* Under the rock of the near edge nobody may see the bed. */
      float openP=smoothstep(.25,.85,length(vBank)); diffuseColor.rgb*=openP; gAO*=openP; gR=mix(1.,gR,openP);
    }
  }`;

const GROWTH_FLOOR = /* glsl */ `
  if(vLand.z>.01){
    vec4 oc=texture2D(uOverC,vWorld.xz/3.1+.13), on=texture2D(uOverN,vWorld.xz/3.1+.13); vec4 om=texture2D(uOverC,vWorld.xz/13.+.4);
    /* It hangs over the edge of a pit, but not down into it. */
    float gk=smoothstep(.34,.58,vLand.z+(oc.a-.5)*.5+(om.a-.5)*.35-.02)*smoothstep(.0,.12,vLand.z)*(vLand.x>.505?smoothstep(-.6,-.08,vWorld.y):1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,oc.rgb*oc.rgb*uOverTint.rgb*(.62+om.a*.7),gk);
    gR=mix(gR,uOverTint.a,gk); gAO=mix(gAO,on.a,gk);
    vec2 od=(on.xy*2.-1.); gN=normalize(mix(gN,vec3(od.x,1.,od.y),gk));
  }`;

/** Growth lies on whatever looks up and hangs down a little. */
const GROWTH_ROCK = /* glsl */ `
  if(vLand.z>.01){
    vec4 oc=texture2D(uOverC,vWorld.xz/2.9+vWorld.y*.21), on=texture2D(uOverN,vWorld.xz/2.9+vWorld.y*.21);
    vec4 os=texture2D(uOverC,vec2(vWorld.x+vWorld.z*.8,vWorld.y*1.1)/3.3);
    float up=normalize(vWN).y; float gk=vLand.z*1.25+up*.42-.46+(oc.a-.5)*.55+(os.a-.5)*.5;
    gk=smoothstep(.2,.46,gk)*smoothstep(.0,.12,vLand.z);
    vec3 oo=mix(os.rgb*os.rgb,oc.rgb*oc.rgb,smoothstep(.2,.7,up));
    diffuseColor.rgb=mix(diffuseColor.rgb,oo*uOverTint.rgb*(.75+oc.a*.5)*gFade,gk);
    gR=mix(gR,uOverTint.a,gk);
    gN=normalize(mix(gN,normalize(vWN+vec3(on.x*2.-1.,.35,on.y*2.-1.)*.8),gk*.8));
  }`;

type Edit = (s: THREE.WebGLProgramParametersWithUniforms) => void;

/** Growth follows the way through the level. The noise of its picture breaks the line. */
const GROW = /* glsl */ `
  uniform vec4 uGrowWay; uniform vec2 uGrowK; uniform float uGrowFloor;
  float growAt(vec2 w){ vec2 d=uGrowWay.zw-uGrowWay.xy; return mix(uGrowK.x,uGrowK.y,clamp(dot(w-uGrowWay.xy,d)/max(dot(d,d),1.),0.,1.)); }`;

function extend(
  m: THREE.MeshStandardMaterial,
  land: Land,
  floor: boolean,
  edit: Edit,
): THREE.MeshStandardMaterial {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}+land`;
  m.onBeforeCompile = (s, renderer) => {
    before.call(m, s, renderer);
    Object.assign(s.uniforms, land);
    s.vertexShader = `${floor ? 'attribute vec2 aLand; varying vec3 vBank;' : ''} varying vec4 vLand; ${GROW}\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vLand=vec4(${floor ? 'aLand' : '0.,0.'},growAt((modelMatrix*vec4(position,1.)).xz)${floor ? '*uGrowFloor' : ''},0.);${floor ? ' vBank=normal;' : ''}`,
    )}`;
    edit(s);
  };
  return m;
}

/** A floor that can end in a pit, sink below deep water and be overgrown. `side`: texture of the torn earth. */
export const landFloor = (
  m: THREE.MeshStandardMaterial,
  land: Land,
  side: string | null,
): THREE.MeshStandardMaterial =>
  extend(m, land, true, (s) => {
    s.fragmentShader = `${HEAD} varying vec3 vBank;\n${s.fragmentShader
      .replace('float roughnessFactor=', `${GROWTH_FLOOR}${side ? pit(side) : ''}\nfloat roughnessFactor=`)
      .replace(
        'totalEmissiveRadiance+=',
        `${side ? 'totalEmissiveRadiance+=gMelt; ' : ''}totalEmissiveRadiance+=(1.-smoothstep(.3,.7,vLand.z)*.85)*`,
      )}`;
  });

export const landRock = (m: THREE.MeshStandardMaterial, land: Land): THREE.MeshStandardMaterial =>
  extend(m, land, false, (s) => {
    s.fragmentShader = `${HEAD}\n${s.fragmentShader.replace(
      'float roughnessFactor=',
      `${GROWTH_ROCK}\nfloat roughnessFactor=`,
    )}`;
  });
