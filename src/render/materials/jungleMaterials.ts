import * as THREE from 'three';
import { STONE_GLSL, type StoneMap } from './stoneMap.ts';
import type { Surface } from './textureLab.ts';

/** Poison that rises around the Ancient Root. The floor shows it, so nothing has to be drawn on top. */
export const MIRE = {
  /** Its middle, then half sizes of what is still dry. No size means that there is none. */
  uMire: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** 0 to 1: it is about to rise. */
  uMireWarn: { value: 0 },
};

/** Metres that the water lies below the ground. */
const SINK = 0.26;

/** Threads of the great mushroom that lives below everything. They glow where a place is old. */
const THREADS = /* glsl */ `
  float threads(sampler2D t, vec2 w, float time){
    vec2 b=texture2D(t,w/19.).gb-.5; float a=abs(texture2D(t,w/6.3+b*.35).g-.5), c=abs(texture2D(t,w/3.1-b*.4+.3).b-.5);
    float pulse=.55+.45*sin(time*.8-length(w)*.55+b.x*14.);
    return (smoothstep(.028,.0,a)+smoothstep(.02,.0,c)*.5)*pulse;
  }`;

/**
 * The ground of the jungle. Its corners know where moss grows and how far away the two waters are. Poison is
 * yellow-green and thick, with a bright hem; clear water is turquoise and shines from below. Nobody may ever mix them up.
 */
export function createJungleFloorMaterial(
  humus: Surface,
  moss: Surface,
  water: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'jungle-floor';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSlabC: { value: humus.color },
      uSlabN: { value: humus.normal },
      uMossC: { value: moss.color },
      uMossN: { value: moss.normal },
      uWaterC: { value: water.color },
      uWaterN: { value: water.normal },
      uTime: time,
      uStone: stone.map,
      uStoneArea: stone.area,
      ...MIRE,
    });
    s.vertexShader = `attribute vec4 aZone; varying vec3 vWorld; varying vec4 vZone;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vZone=aZone; vWorld=(modelMatrix*vec4(position,1.)).xyz;
      { float l=max(aZone.b,aZone.a)*4.-2.; float down=smoothstep(-.05,.45,l)*${SINK.toFixed(2)}; transformed.y-=down; vWorld.y-=down; }`,
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec4 vZone; uniform sampler2D uSlabC,uSlabN,uMossC,uMossN,uWaterC,uWaterN; uniform float uTime;
      uniform vec4 uMire; uniform float uMireWarn;
      ${STONE_GLSL}
      ${THREADS}
      vec3 gN; float gR; float gAO; vec3 gGlow;
      vec3 unpackN(vec4 t, float k){ vec2 n=(t.xy*2.-1.)*k; return vec3(n, sqrt(max(.05,1.-dot(n,n)))); }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec2 w=vWorld.xz; vec4 z=vZone; vec4 stone=stoneAt(w);
          vec4 a=texture2D(uSlabC,w/4.3), b=texture2D(uMossC,w/2.9+.37); vec2 w2=mat2(.8,.6,-.6,.8)*w/6.3;
          vec4 an=texture2D(uSlabN,w/4.3), bn=texture2D(uMossN,w/2.9+.37);
          vec4 far=texture2D(uWaterC,w/31.+.21); float macro=far.b;
          /* A second, larger pattern on top hides that the first one repeats. */
          float mixer=smoothstep(.35,.65,texture2D(uWaterC,w/11.+.5).b); b=mix(b,texture2D(uMossC,w2),mixer); bn=mix(bn,texture2D(uMossN,w2),mixer);
          float open=smoothstep(-.02,.5,z.r);
          float bog=(z.b-.5)*4., pond=(z.a-.5)*4.;

          /* The edge of the clearing drowns, from the outside to the inside. */
          float threat=0.;
          if(uMire.z>0.){
            float dry=1.-length((w-uMire.xy)/uMire.zw); float edge=-dry*min(uMire.z,uMire.w);
            threat=uMireWarn*smoothstep(-.1,.25,edge);
            bog=max(bog,mix(-2.,min(edge,1.4),step(.001,1.-uMireWarn)));
          }
          float rag=(a.a-.5)*.22+(far.g-.5)*.2;
          bog+=rag; pond+=rag*.6;
          float inBog=smoothstep(-.02,.04,bog), inPond=smoothstep(-.02,.03,pond);

          float k=clamp(z.g*1.5-.5+(b.a-a.a)*.9+(macro-.5)*1.1,0.,1.);
          k=smoothstep(.3,.6,k);
          vec3 tint=mix(vec3(1.),stone.rgb*1.15,.75);
          /* Far patches of another green, so that the eye never finds the same spot twice. */
          vec3 mossy=b.rgb*b.rgb*mix(vec3(.8,1.,1.25),vec3(1.5,1.3,.8),smoothstep(.35,.7,far.g))*1.2;
          vec3 col=mix(a.rgb*a.rgb*2.,mossy,k)*tint*(.5+macro);
          vec3 n=normalize(mix(unpackN(an,1.1),unpackN(bn,1.),k));
          gR=mix(an.b,bn.b,k); gAO=mix(an.a,bn.a,k);

          /* The ground is wet near the water. */
          float shore=smoothstep(-.7,-.02,max(bog,pond))*(1.-max(inBog,inPond));
          col*=1.-shore*.42; gR=mix(gR,.42,shore*.7);

          gGlow=vec3(.05,.85,.62)*threads(uWaterC,w,uTime)*smoothstep(.12,.7,stone.a)*(1.-k*.75)*open*.3;
          /* A faint light of the poison on its bank: a warning in the dark. */
          gGlow+=vec3(.3,.42,.02)*smoothstep(-.42,-.02,bog)*(1.-inBog)*.09;
          gGlow+=vec3(.5,.75,.03)*threat*(.1+.08*sin(uTime*10.));

          if(inBog>0.){
            float deep=max(0.,bog); vec2 drift=vec2(uTime*.010,uTime*.006);
            vec4 big=texture2D(uWaterC,w/17.+drift*.4+.13); vec2 bend=(big.gb-.5)*.5;
            vec4 t0=texture2D(uWaterC,w/7.5+bend*.3+drift); vec4 t1=texture2D(uWaterC,w/3.1+bend*.4+drift*.8);
            vec4 fine=texture2D(uWaterC,w/2.2+bend*.1);
            /* Skins of slime drift on it, with dark water between them. */
            float layer=big.g*.62+t0.b*.38+(t1.g-.5)*.3;
            float skin=smoothstep(.485,.6,layer); float edge=smoothstep(.485,.53,layer)*(1.-smoothstep(.53,.61,layer));
            float weed=fine.r*skin*smoothstep(.08,.4,deep);
            vec3 body=mix(vec3(.006,.011,.004),vec3(.034,.046,.006),smoothstep(.3,.8,t0.g)); 
            body=mix(body,mix(vec3(.062,.074,.006),vec3(.15,.155,.014),t1.b),skin*.85); body=mix(body,vec3(.15,.2,.02)*(.55+fine.b*.7),weed);
            /* Gas comes up here and there, in groups: a dome that grows, and a ring when it bursts. */
            vec2 cell=w*2.1+bend*.4; vec2 ci=floor(cell); vec2 hh=fract(sin(vec2(dot(ci,vec2(12.98,78.23)),dot(ci,vec2(39.35,11.13))))*43758.54);
            float busy=smoothstep(.5,.72,texture2D(uWaterC,ci/2.1/13.+.37).b)*step(.35,hh.x)*smoothstep(.15,.45,deep);
            float life=fract(uTime*(.16+hh.y*.24)+hh.x*7.); vec2 cp=fract(cell)-.5-(hh.yx-.5)*.5;
            float rr=(.05+.15*hh.y)*smoothstep(0.,.7,life); float bd=length(cp); float pop=smoothstep(.8,.84,life);
            float dome=smoothstep(rr,rr*.55,bd)*(1.-pop)*busy; float spread=rr+(life-.8)*.7; float ring=smoothstep(.035,.0,abs(bd-spread))*pop*(1.-smoothstep(.84,1.,life))*busy;
            float spark=smoothstep(.45,.0,length(cp-vec2(-.35,-.35)*rr)/max(rr,.01))*dome;
            body=mix(body,vec3(.10,.13,.018),dome*.8)+vec3(.10,.12,.02)*ring;
            vec3 bn2=normalize(unpackN(texture2D(uWaterN,w/5.6+bend*.3+drift),.3+skin*.5)+vec3(cp*dome*3.,0.));
            float hem=smoothstep(.0,.03,bog)*smoothstep(.2,.04,bog);
            col=mix(col,body,inBog); n=normalize(mix(n,bn2,inBog)); gR=mix(gR,mix(.12,.7,skin*(1.-dome)),inBog); gAO=mix(gAO,1.,inBog);
            vec3 light=vec3(.38,.52,.02)*(.014+edge*.10+.07*smoothstep(.62,.9,t0.g)*(1.-skin)+hem*(.36+.12*sin(uTime*1.7+w.x+w.y))+dome*.09+ring*.28+spark*.5);
            light*=mix(1.,.72,smoothstep(.5,2.,deep));
            gGlow=mix(gGlow,light,inBog);
          }
          if(inPond>0.){
            float deep=max(0.,pond); float down=smoothstep(.0,1.3,deep);
            vec2 d1=vec2(uTime*.03,uTime*.021), d2=vec2(-uTime*.024,uTime*.017);
            vec2 r1=texture2D(uWaterN,w/3.4+d1).xy*2.-1., r2=texture2D(uWaterN,w/2.1+d2).xy*2.-1.; vec2 rip=(r1+r2)*.5;
            /* The bottom can be seen, and light plays on it. */
            vec4 bed=texture2D(uSlabC,(w+rip*.22*(.3+down))/4.3); 
            float net=1.-abs(texture2D(uWaterC,w/9.5+rip*.05+d1*.5).b-texture2D(uWaterC,w/8.2-rip*.04+d2*.6+.4).b)*3.; net=pow(clamp(net,0.,1.),16.);
            vec3 body=bed.rgb*bed.rgb*mix(vec3(.9,1.1,.9),vec3(.08,.5,.55),down)*1.5;
            float hem=smoothstep(.0,.02,pond)*smoothstep(.12,.03,pond);
            col=mix(col,body,inPond); n=normalize(mix(n,vec3(rip*.34,1.),inPond)); gR=mix(gR,.07,inPond); gAO=mix(gAO,1.,inPond);
            vec3 light=mix(vec3(.008,.075,.065),vec3(.004,.10,.135),smoothstep(.1,1.,down))*(.7+.5*far.g)+vec3(.10,.72,.62)*net*(.16+.12*down)+vec3(.2,.8,.72)*hem*.22;
            gGlow=mix(gGlow,light,inPond);
          }
          /* The clear water lights its bank. */
          gGlow+=vec3(.01,.16,.14)*smoothstep(-.6,-.02,pond)*(1.-inPond)*.35;

          gAO*=mix(.34,1.,open); col*=mix(.5,1.,open);
          gN=normalize(vec3(n.x,n.z,n.y));
          diffuseColor.rgb=col*1.15;`,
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

/** Walls in the grip of roots. Moss lies on everything that looks up, and glowing threads run through the shade. */
export function createRootWallMaterial(
  wall: Surface,
  moss: Surface,
  water: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'root-wall';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uRockC: { value: wall.color },
      uRockN: { value: wall.normal },
      uMossC: { value: moss.color },
      uMossN: { value: moss.normal },
      uWaterC: { value: water.color },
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
      varying vec3 vWorld; varying vec3 vWN; varying vec4 vData; uniform sampler2D uRockC,uRockN,uMossC,uMossN,uWaterC; uniform float uTime;
      ${STONE_GLSL}
      ${THREADS}
      vec3 gN; float gR; float gAO; float gFade; vec3 gGlow;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec3 wn=normalize(vWN); vec3 bl=pow(abs(wn),vec3(5.)); bl/=bl.x+bl.y+bl.z;
          vec3 p=vWorld/2.7; vec2 ux=p.zy, uy=p.xz, uz=p.xy;
          vec4 cx=texture2D(uRockC,ux), cy=texture2D(uRockC,uy), cz=texture2D(uRockC,uz);
          bl*=vec3(cx.a,cy.a,cz.a)+.25; bl/=bl.x+bl.y+bl.z;
          vec4 c=cx*bl.x+cy*bl.y+cz*bl.z; c.rgb=(cx.rgb*cx.rgb)*bl.x+(cy.rgb*cy.rgb)*bl.y+(cz.rgb*cz.rgb)*bl.z;
          vec4 nx=texture2D(uRockN,ux), ny=texture2D(uRockN,uy), nz=texture2D(uRockN,uz);
          vec2 tx=(nx.xy*2.-1.)*1.15, ty=(ny.xy*2.-1.)*1.15, tz=(nz.xy*2.-1.)*1.15;
          vec3 off=vec3(0.,tx.y,tx.x)*bl.x+vec3(ty.x,0.,ty.y)*bl.y+vec3(tz.x,tz.y,0.)*bl.z;
          gR=nx.b*bl.x+ny.b*bl.y+nz.b*bl.z;
          gAO=vData.x*(nx.a*bl.x+ny.a*bl.y+nz.a*bl.z);
          gFade=smoothstep(-2.6,-.5,vData.z)*mix(1.,.85,smoothstep(1.4,3.4,vData.w));
          float edge=clamp(vData.y,-1.,1.);
          vec4 stone=stoneAt(vWorld.xz);
          vec3 rock=c.rgb*1.95*mix(vec3(1.),stone.rgb*1.15,.8)*(1.+max(0.,edge)*.85)*(1.+min(0.,edge)*.65);
          /* Roots stand out of the wall. They are brown, whatever colour the stone has. */
          rock=mix(rock,rock*vec3(1.35,1.02,.72),smoothstep(.05,.6,edge)*.8);

          vec4 mc=texture2D(uMossC,vWorld.xz/2.9+vWorld.y*.21); vec4 mn=texture2D(uMossN,vWorld.xz/2.9+vWorld.y*.21);
          vec2 way=vec2(vWorld.x+vWorld.z*.8,vWorld.y+vWorld.z*.35);
          vec4 patch_=texture2D(uWaterC,way/14.+.11);
          float grown=smoothstep(.5,.78,(wn.y+off.y*.5)*.62+.34+(patch_.g-.5)*.9+(mc.a-c.a)*.45);
          grown*=smoothstep(-2.5,-.2,vData.z);
          rock=mix(rock,mc.rgb*mc.rgb*1.3*mix(vec3(1.),stone.rgb*1.15,.6)*(1.+max(0.,edge)*.7),grown);
          off=mix(off,vec3((mn.x*2.-1.),0.,(mn.y*2.-1.)),grown*.8);
          gN=normalize(wn+off); gR=mix(gR,.97,grown); gAO=mix(gAO,vData.x*mn.a,grown);
          float low=smoothstep(2.4,.2,vData.w);
          gGlow=vec3(.05,.85,.62)*threads(uWaterC,way*1.1,uTime)*smoothstep(.2,.8,stone.a+patch_.b*.3-.1)*low*(1.-grown)*.4*gFade;
          diffuseColor.rgb=rock*gFade;`,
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
