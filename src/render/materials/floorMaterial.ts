import * as THREE from 'three';
import { STONE_GLSL, type StoneMap } from './stoneMap.ts';
import type { Surface } from './textureLab.ts';

export interface FloorUniforms {
  uTime: THREE.IUniform<number>;
}

/**
 * The mine floor. Its corners know where gravel, water and the curse are;
 * the shader blends them by height, so gravel fills cracks first and water collects in dips.
 */
export function createFloorMaterial(
  slabs: Surface,
  gravel: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'floor';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSlabC: { value: slabs.color },
      uSlabN: { value: slabs.normal },
      uGravC: { value: gravel.color },
      uGravN: { value: gravel.normal },
      uTime: time,
      uStone: stone.map,
      uStoneArea: stone.area,
    });
    s.vertexShader = `attribute vec4 aZone; varying vec3 vWorld; varying vec4 vZone;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz; vZone=aZone;',
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec4 vZone; uniform sampler2D uSlabC,uSlabN,uGravC,uGravN; uniform float uTime;
      ${STONE_GLSL}
      vec3 gN; float gR; float gAO; vec3 gCurse; float gWet;
      float open0(float r){ return smoothstep(.02,.3,r); }
      vec3 unpackN(vec4 t, float k){ vec2 n=(t.xy*2.-1.)*k; return vec3(n, sqrt(max(.05,1.-dot(n,n)))); }
      float wave(vec2 p){ return sin(p.x*3.1+uTime*.7)*sin(p.y*2.7-uTime*.5)+sin(p.x*7.3-uTime*1.1+p.y*4.)*.4; }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec2 w=vWorld.xz; vec2 uvA=w/5.6, uvB=w/2.7+.37;
          vec4 z=vZone; vec4 stone=stoneAt(w);
          vec4 a=texture2D(uSlabC,uvA), b=texture2D(uGravC,uvB);
          vec4 an=texture2D(uSlabN,uvA), bn=texture2D(uGravN,uvB);
          float macro=texture2D(uSlabC,w/23.+.21).a;
          float k=clamp(z.g*1.7-.35+(b.a-a.a)*.9,0.,1.); k=smoothstep(.3,.62,k);
          vec3 col=mix(a.rgb*a.rgb,b.rgb*b.rgb,k);
          float height=mix(a.a,b.a*.85,k);
          vec3 n=normalize(mix(unpackN(an,1.),unpackN(bn,1.),k));
          gR=mix(an.b,bn.b,k); gAO=mix(an.a,bn.a,k);
          col*=(.72+macro*.62)*mix(vec3(1.),stone.rgb,1.-k*.35);
          z.a=max(z.a,stone.a*smoothstep(.38,.62,macro+stone.a*.12)*open0(z.r));
          float level=z.b*1.15; float water=smoothstep(.0,.07,level-height-.12);
          gWet=max(water,smoothstep(.0,.55,level-height+.34)*.75);
          col*=mix(1.,.42,gWet); gR=mix(gR,.42,gWet*.8);
          vec2 rip=vec2(wave(w+vec2(.06,0.))-wave(w),wave(w+vec2(0.,.06))-wave(w))*.09;
          n=normalize(mix(n,vec3(rip,1.),water)); gR=mix(gR,.17,water); gAO=mix(gAO,1.,water);
          float open=smoothstep(-.02,.5,z.r); gAO*=mix(.38,1.,open); col*=mix(.55,1.,open);
          gN=normalize(vec3(n.x,n.z,n.y));
          float vein=smoothstep(.36,.16,a.a+(1.-z.a)*.32-.02)*smoothstep(.04,.5,z.a);
          float pulse=.7+.3*sin(uTime*1.6-length(w)*.9+a.a*6.);
          gCurse=vec3(.46,.1,1.)*(vein*2.6*pulse+smoothstep(.55,1.,z.a)*.035);
          col=mix(col,col*vec3(.72,.55,.95),smoothstep(.1,.8,z.a)*.7);
          diffuseColor.rgb=col*1.16;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.04,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gCurse;')
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO; reflectedLight.directDiffuse*=mix(.55,1.,gAO);',
        );
  };
  return m;
}

/** Cave walls: the rock texture is projected from three sides, darkness swallows the outside. */
export function createRockMaterial(rock: Surface, stone: StoneMap): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'rock';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uRockC: { value: rock.color },
      uRockN: { value: rock.normal },
      uStone: stone.map,
      uStoneArea: stone.area,
    });
    s.vertexShader = `attribute vec4 aData; varying vec3 vWorld; varying vec3 vWN; varying vec4 vData;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz; vWN=normal; vData=aData*vec4(1.,1.,4.,5.);',
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec3 vWN; varying vec4 vData; uniform sampler2D uRockC,uRockN;
      ${STONE_GLSL}
      vec3 gN; float gR; float gAO; float gFade;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec3 wn=normalize(vWN); vec3 bl=pow(abs(wn),vec3(5.)); bl/=bl.x+bl.y+bl.z;
          vec3 p=vWorld/3.1; vec2 ux=p.zy, uy=p.xz, uz=p.xy;
          vec4 cx=texture2D(uRockC,ux), cy=texture2D(uRockC,uy), cz=texture2D(uRockC,uz);
          bl*=vec3(cx.a,cy.a,cz.a)+.25; bl/=bl.x+bl.y+bl.z;
          vec4 c=cx*bl.x+cy*bl.y+cz*bl.z; c.rgb=(cx.rgb*cx.rgb)*bl.x+(cy.rgb*cy.rgb)*bl.y+(cz.rgb*cz.rgb)*bl.z;
          vec4 nx=texture2D(uRockN,ux), ny=texture2D(uRockN,uy), nz=texture2D(uRockN,uz);
          vec2 tx=(nx.xy*2.-1.)*1.15, ty=(ny.xy*2.-1.)*1.15, tz=(nz.xy*2.-1.)*1.15;
          gN=normalize(wn+vec3(0.,tx.y,tx.x)*bl.x+vec3(ty.x,0.,ty.y)*bl.y+vec3(tz.x,tz.y,0.)*bl.z);
          gR=nx.b*bl.x+ny.b*bl.y+nz.b*bl.z;
          gAO=vData.x*(nx.a*bl.x+ny.a*bl.y+nz.a*bl.z);
          gFade=smoothstep(-2.5,-.45,vData.z)*mix(1.,.8,smoothstep(1.4,3.4,vData.w));
          float edge=clamp(vData.y,-1.,1.);
          diffuseColor.rgb=c.rgb*1.75*stoneAt(vWorld.xz).rgb*(1.+max(0.,edge)*.7)*(1.+min(0.,edge)*.6)*gFade;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.92,.76),smoothstep(.7,-.1,vData.w)*.6);`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.2,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gFade; reflectedLight.directSpecular*=gFade; reflectedLight.directDiffuse*=mix(.5,1.,gAO);',
        );
  };
  return m;
}
