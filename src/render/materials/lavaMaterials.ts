import * as THREE from 'three';
import { TIDE_GRID } from '../../sim/room/tide.ts';
import { STONE_GLSL, type StoneMap } from './stoneMap.ts';
import type { Surface } from './textureLab.ts';

const PARTS = TIDE_GRID.cols * TIDE_GRID.rows;

/** What the Colossus does with its lake. The floor shows it, so nothing has to be drawn on top. */
export const LAKE = {
  /** The platform: left, top, right and bottom edge. No width means that there is none. */
  uStage: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** For each part of the platform: from -1 (it is about to drown) over 0 (dry) to 1 (covered). */
  uWet: { value: new Float32Array(PARTS) },
  /** This area has turned to stone: its edges, and how far. */
  uCool: { value: new THREE.Vector4(0, 0, 0, 0) },
  uCooled: { value: 0 },
};

/** Metres that the lava lies below the ground, and that the shore needs to go down there. */
const SINK = 0.34;

export const LAVA_LOOK = /* glsl */ `
  /* From black crust over dark red to yellow. The brightest parts are rare, or everything would drown in light. */
  vec3 hot(float t){
    t=clamp(t,0.,1.);
    return vec3(1.,.13,.012)*t*t*1.5+vec3(1.,.34,.03)*pow(t,4.)*2.4+vec3(1.,.72,.28)*pow(t,9.)*2.6;
  }`;

/**
 * The floor of the Lava Chambers. Its corners know where ash lies, how far away the lava is, and how hot the ground is.
 * Lava is two layers of crust that drift over a stirred melt. Its edge is a bright line, so everybody sees where it begins.
 */
export function createLavaFloorMaterial(
  basalt: Surface,
  ash: Surface,
  lava: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'lava-floor';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSlabC: { value: basalt.color },
      uSlabN: { value: basalt.normal },
      uAshC: { value: ash.color },
      uAshN: { value: ash.normal },
      uLavaC: { value: lava.color },
      uLavaN: { value: lava.normal },
      uTime: time,
      uStone: stone.map,
      uStoneArea: stone.area,
      ...LAKE,
    });
    s.vertexShader = `attribute vec4 aZone; varying vec3 vWorld; varying vec4 vZone; uniform vec4 uCool; uniform float uCooled;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vZone=aZone; vWorld=(modelMatrix*vec4(position,1.)).xyz;
      { float l=(aZone.b-.5)*4.;
        float cold=uCooled*step(uCool.x,vWorld.x)*step(vWorld.x,uCool.z)*step(uCool.y,vWorld.z)*step(vWorld.z,uCool.w);
        float down=smoothstep(-.02,.42,l)*${SINK.toFixed(2)}*(1.-cold); transformed.y-=down; vWorld.y-=down; }`,
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec4 vZone; uniform sampler2D uSlabC,uSlabN,uAshC,uAshN,uLavaC,uLavaN; uniform float uTime;
      uniform vec4 uStage; uniform float uWet[${PARTS}]; uniform vec4 uCool; uniform float uCooled;
      ${STONE_GLSL}
      ${LAVA_LOOK}
      vec3 gN; float gR; float gAO; vec3 gGlow;
      vec3 unpackN(vec4 t, float k){ vec2 n=(t.xy*2.-1.)*k; return vec3(n, sqrt(max(.05,1.-dot(n,n)))); }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec2 w=vWorld.xz; vec4 z=vZone; vec4 stone=stoneAt(w);
          vec4 a=texture2D(uSlabC,w/4.9), b=texture2D(uAshC,w/3.7+.37);
          vec4 an=texture2D(uSlabN,w/4.9), bn=texture2D(uAshN,w/3.7+.37);
          float macro=texture2D(uSlabC,w/23.+.21).a;
          float open=smoothstep(-.02,.5,z.r);
          float into=(z.b-.5)*4.;
          float rag=into+(a.a-.5)*.3+(macro-.5)*.12;

          /* The platform of the Colossus: parts of it drown. */
          float warn=0.; float rise=0.;
          if(uStage.z>uStage.x){
            vec2 g=(w-uStage.xy)/(uStage.zw-uStage.xy)*vec2(${TIDE_GRID.cols}.,${TIDE_GRID.rows}.); vec2 q=floor(g);
            if(g.x>0.&&g.y>0.&&g.x<${TIDE_GRID.cols}.&&g.y<${TIDE_GRID.rows}.){
              float v=uWet[int(q.x+q.y*${TIDE_GRID.cols}.)];
              warn=max(0.,-v); rise=max(0.,v);
              vec2 f=fract(g); vec2 m2=(uStage.zw-uStage.xy)/vec2(${TIDE_GRID.cols}.,${TIDE_GRID.rows}.);
              float hem=9.;
              for(int i=0;i<4;i++){
                vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.);
                vec2 p2=q+o; if(p2.x<0.||p2.y<0.||p2.x>${TIDE_GRID.cols - 1}.||p2.y>${TIDE_GRID.rows - 1}.) continue;
                if(abs(uWet[int(p2.x+p2.y*${TIDE_GRID.cols}.)])>.001) continue;
                vec2 e=o*.5+.5; float d=o.x!=0.?abs(e.x-f.x)*m2.x:abs(e.y-f.y)*m2.y; hem=min(hem,d);
              }
              /* It wells up out of the joints, then it closes over the stones. */
              rag=max(rag,(rise*1.35-a.a)*1.6-smoothstep(.34,.02,hem)*1.3);
              warn*=smoothstep(.0,.16,hem); warn+=max(0.,-v)*smoothstep(.13,.05,abs(hem-.12))*1.5;
            }
          }
          float cold=0.;
          if(uCooled>0.&&w.x>uCool.x&&w.x<uCool.z&&w.y>uCool.y&&w.y<uCool.w) cold=smoothstep(0.,.35,uCooled*1.35-macro);
          float lava=smoothstep(-.01,.05,rag);

          float k=clamp(z.g*1.65-.42+(b.a-a.a)*.8+(macro-.5)*.5,0.,1.);
          k=smoothstep(.28,.62,k);
          vec3 col=mix(a.rgb*a.rgb,b.rgb*b.rgb,k)*mix(stone.rgb,vec3(1.),k*.4)*(.72+macro*.56);
          vec3 n=normalize(mix(unpackN(an,1.15),unpackN(bn,.9),k));
          gR=mix(an.b,bn.b,k); gAO=mix(an.a,mix(bn.a,1.,.3),k);

          /* Heat comes up between the stones. */
          float gap=smoothstep(.4,.16,a.a+k*.4);
          float heat=clamp(z.a*1.15+(.35+stone.a)*smoothstep(.5,.66,macro)*.85,0.,1.);
          float breath=.72+.28*sin(uTime*.9+w.x*.7-w.y*.5+macro*9.);
          gGlow=hot(gap*heat*breath*.95)*.55;
          gGlow+=hot(gap*warn*(.75+.25*sin(uTime*9.)))*1.5+vec3(1.,.12,.01)*warn*(.07+.05*sin(uTime*9.));
          col*=1.-heat*.3;

          if(lava>0.){
            float deep=max(rag,rise>0.?rise*.6:0.);
            vec2 drift=vec2(uTime*.021,uTime*.012);
            vec4 t0=texture2D(uLavaC,w/13.+drift*.35); t0.rgb*=t0.rgb;
            vec2 bend=(t0.gb-.5)*.3;
            vec2 u1=w/7.4+bend+drift, u2=w/4.1-bend*.7-drift*1.5+.4;
            vec4 t1=texture2D(uLavaC,u1), t2=texture2D(uLavaC,u2);
            t1.rgb*=t1.rgb; t2.rgb*=t2.rgb;
            float crust=clamp(t1.r*.75+t2.r*.4-.1,0.,1.);
            /* Close to the shore it is thicker, and it moves less. */
            crust=clamp(crust+smoothstep(.9,.12,deep)*.2-smoothstep(.5,2.2,deep)*.1,0.,1.);
            /* The great lake is older and darker. Whatever stands in it or falls into it has to stand out. */
            if(uCool.z>uCool.x&&rise<=0.){
              float lake=smoothstep(0.,3.,min(min(w.x-uCool.x,uCool.z-w.x),min(w.y-uCool.y,uCool.w-w.y)));
              crust=clamp(crust+lake*smoothstep(.15,1.1,deep)*(.2+.32*smoothstep(.35,.7,t0.b)),0.,1.);
            }
            float melt=(t0.g*.5+t1.g*.35+t2.b*.25)*(.86+.14*sin(uTime*.7+t0.r*9.+w.x*.3));
            float t=clamp((1.-crust)*1.05*melt+.12*(1.-crust),0.,1.);
            float rim=smoothstep(.0,.035,rag)*smoothstep(.2,.05,rag);
            t=max(t,rim*(.5+.22*t2.g));
            t*=1.-cold; crust=max(crust,cold);
            vec3 body=mix(vec3(.018,.006,.004),vec3(.034,.027,.026)*(.6+t2.b),crust);
            vec3 ln=normalize(unpackN(texture2D(uLavaN,u1),.9)+unpackN(texture2D(uLavaN,u2),.6));
            if(cold>0.){ body=mix(body,a.rgb*a.rgb*.85,cold*.7); ln=normalize(mix(ln,n,cold*.6)); }
            col=mix(col,body,lava); n=normalize(mix(n,ln,lava));
            gR=mix(gR,mix(.45,.82,crust),lava); gAO=mix(gAO,1.,lava);
            gGlow=mix(gGlow,hot(t)*1.25+vec3(1.,.09,.008)*(.05+.1*(1.-crust))*(1.-cold),lava);
            gGlow+=hot(cold*(1.-smoothstep(.3,1.,uCooled))*(1.-t1.r)*.5);
          }
          /* The bank glows from below, and is dark where nothing shines on it. */
          float bank=smoothstep(-.5,-.02,rag)*(1.-lava);
          gGlow+=vec3(1.,.16,.015)*bank*bank*.09*(1.-cold);

          gAO*=mix(.38,1.,open); col*=mix(.55,1.,open);
          gN=normalize(vec3(n.x,n.z,n.y));
          diffuseColor.rgb=col*1.2;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.2,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow;')
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO; reflectedLight.directDiffuse*=mix(.55,1.,gAO);',
        );
  };
  return m;
}

/** Walls of basalt columns. Heads look like honeycomb, joints near the ground still glow. */
export function createBasaltMaterial(
  column: Surface,
  head: Surface,
  ash: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'basalt';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uRockC: { value: column.color },
      uRockN: { value: column.normal },
      uHeadC: { value: head.color },
      uHeadN: { value: head.normal },
      uAshC: { value: ash.color },
      uTime: time,
      uStone: stone.map,
      uStoneArea: stone.area,
    });
    s.vertexShader = `attribute vec4 aData; varying vec3 vWorld; varying vec3 vWN; varying vec4 vData;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz; vWN=normal; vData=aData*vec4(1.,1.,4.,5.);',
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec3 vWN; varying vec4 vData; uniform sampler2D uRockC,uRockN,uHeadC,uHeadN,uAshC; uniform float uTime;
      ${STONE_GLSL}
      ${LAVA_LOOK}
      vec3 gN; float gR; float gAO; float gFade; vec3 gGlow;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec3 wn=normalize(vWN); vec3 bl=pow(abs(wn),vec3(5.)); bl/=bl.x+bl.y+bl.z;
          vec3 p=vWorld/3.2; vec2 ux=p.zy, uy=vWorld.xz/4.9, uz=p.xy;
          vec4 cx=texture2D(uRockC,ux), cy=texture2D(uHeadC,uy), cz=texture2D(uRockC,uz);
          bl*=vec3(cx.a,cy.a,cz.a)+.25; bl/=bl.x+bl.y+bl.z;
          vec4 c=cx*bl.x+cy*bl.y+cz*bl.z; c.rgb=(cx.rgb*cx.rgb)*bl.x+(cy.rgb*cy.rgb)*bl.y+(cz.rgb*cz.rgb)*bl.z;
          vec4 nx=texture2D(uRockN,ux), ny=texture2D(uHeadN,uy), nz=texture2D(uRockN,uz);
          vec2 tx=(nx.xy*2.-1.)*1.1, ty=(ny.xy*2.-1.)*1.1, tz=(nz.xy*2.-1.)*1.1;
          gN=normalize(wn+vec3(0.,tx.y,tx.x)*bl.x+vec3(ty.x,0.,ty.y)*bl.y+vec3(tz.x,tz.y,0.)*bl.z);
          gR=nx.b*bl.x+ny.b*bl.y+nz.b*bl.z;
          gAO=vData.x*(nx.a*bl.x+ny.a*bl.y+nz.a*bl.z);
          gFade=smoothstep(-2.6,-.5,vData.z)*mix(1.,.8,smoothstep(1.4,3.4,vData.w));
          float edge=clamp(vData.y,-1.,1.);
          vec4 stone=stoneAt(vWorld.xz);
          diffuseColor.rgb=c.rgb*2.1*stone.rgb*(1.+max(0.,edge)*.95)*(1.+min(0.,edge)*.6);
          vec4 as=texture2D(uAshC,vWorld.xz/3.7+.37);
          float dust=smoothstep(.6,.92,gN.y+(as.a-.5)*.5+(c.a-.5)*.3)*smoothstep(-2.4,-.3,vData.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,as.rgb*as.rgb*.9,dust*.7);
          gR=mix(gR,.95,dust);
          /* Some joints are still open down to the heat. */
          float patch_=texture2D(uAshC,vec2(vWorld.x+vWorld.z*.6,vWorld.y*.8+vWorld.z*.3)/17.+.11).a;
          float low=smoothstep(1.9,-.1,vData.w+(patch_-.5)*2.2);
          float joint=smoothstep(.3,.1,c.a)*(1.-bl.y*.5);
          float breath=.75+.25*sin(uTime*.8+vWorld.x*.6+vWorld.z*.5);
          gGlow=hot(joint*low*smoothstep(.42,.62,patch_+stone.a*.16)*breath*(.55+stone.a*.7))*.7*gFade;
          diffuseColor.rgb*=gFade;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.2,1.);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlow;')
        .replace(
          '#include <aomap_fragment>',
          'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gFade; reflectedLight.directSpecular*=gFade; reflectedLight.directDiffuse*=mix(.5,1.,gAO);',
        );
  };
  return m;
}
