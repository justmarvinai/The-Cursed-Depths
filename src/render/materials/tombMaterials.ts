import * as THREE from 'three';
import { STONE_GLSL, type StoneMap } from './stoneMap.ts';
import type { Surface } from './textureLab.ts';

/** Metres that the ground goes down where it ends. */
const SINK = 8;

/** Lines of the curse in the joints of the stones. They breathe slowly. */
const VEINS = /* glsl */ `
  float veins(sampler2D t, vec2 w, float time){
    vec2 b=texture2D(t,w/17.).rb-.5; float a=texture2D(t,w/7.1+b*.12).b, c=texture2D(t,w/3.9-b*.2+.3).b;
    float pulse=.5+.5*sin(time*.6-length(w)*.35+b.x*12.);
    return (pow(a,5.)+pow(c,6.)*.45)*(.35+.65*pulse);
  }`;

/**
 * The floor of the tomb. Its corners know where dust lies, how far away the void is, and how strong the curse is.
 * Beyond the edge the same mesh falls straight down: the shader draws the torn side, and nothing below it.
 */
export function createTombFloorMaterial(
  slab: Surface,
  dust: Surface,
  abyss: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'tomb-floor';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uSlabC: { value: slab.color },
      uSlabN: { value: slab.normal },
      uDustC: { value: dust.color },
      uDustN: { value: dust.normal },
      uAbyssC: { value: abyss.color },
      uTime: time,
      uStone: stone.map,
      uStoneArea: stone.area,
    });
    s.vertexShader = `attribute vec4 aZone; varying vec3 vWorld; varying vec4 vZone;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vZone=aZone; vWorld=(modelMatrix*vec4(position,1.)).xyz;
      { float l=(aZone.b-.5)*4.; float down=smoothstep(.02,.16,l)*${SINK.toFixed(1)}; transformed.y-=down; vWorld.y-=down; }`,
    )}`;
    s.fragmentShader =
      /* glsl */ `
      varying vec3 vWorld; varying vec4 vZone; uniform sampler2D uSlabC,uSlabN,uDustC,uDustN,uAbyssC; uniform float uTime;
      ${STONE_GLSL}
      ${VEINS}
      vec3 gN; float gR; float gAO; vec3 gGlow;
      vec3 unpackN(vec4 t, float k){ vec2 n=(t.xy*2.-1.)*k; return vec3(n, sqrt(max(.05,1.-dot(n,n)))); }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec2 w=vWorld.xz; vec4 z=vZone; vec4 stone=stoneAt(w); float edge=(z.b-.5)*4.;
          vec4 a=texture2D(uSlabC,w/4.8), b=texture2D(uDustC,w/3.3+.37);
          vec4 an=texture2D(uSlabN,w/4.8), bn=texture2D(uDustN,w/3.3+.37);
          vec4 far=texture2D(uAbyssC,w/37.+.21); float macro=far.r;
          float open=smoothstep(-.02,.45,z.r);
          float k=clamp(z.g*1.5-.45+(b.a-a.a)*1.1+(macro-.5)*.7,0.,1.); k=smoothstep(.26,.62,k);
          vec3 col=mix(a.rgb*a.rgb,b.rgb*b.rgb,k)*mix(stone.rgb,vec3(1.),k*.3)*(.74+macro*.52);
          vec3 n=normalize(mix(unpackN(an,1.2),unpackN(bn,.9),k));
          gR=mix(an.b,bn.b,k); gAO=mix(an.a,bn.a,k);

          float curse=clamp(z.a*1.2+stone.a*smoothstep(.45,.7,macro)*.9,0.,1.);
          float gap=smoothstep(.5,.24,a.a+k*.35);
          gGlow=vec3(.34,.08,1.)*(veins(uAbyssC,w,uTime)*curse*(.16+gap*.5));
          col=mix(col,col*vec3(.62,.5,.85),curse*.5);

          /* Close to the edge the slabs are chipped and catch the light: everybody sees where the ground ends. */
          float brink=smoothstep(-.34,-.02,edge+(a.a-.5)*.3);
          col=mix(col,col*1.35+.012,brink*(1.-k*.4)); gR=mix(gR,.95,brink);
          gGlow+=vec3(.30,.14,.95)*smoothstep(-.16,.0,edge)*.12*uVoid;

          float down=-vWorld.y;
          if(down>.12){
            /* The torn side of the ground, seen through the slabs that lie on it. */
            vec3 dx=dFdx(vWorld), dy=dFdy(vWorld); vec3 g=cross(dx,dy); g/=max(length(g),1e-7); g*=sign(dot(g,cameraPosition-vWorld)+1e-6);
            vec2 side=abs(g.x)>abs(g.z)?vWorld.zy:vWorld.xy;
            vec4 rc=texture2D(uDustC,side/2.6), rn=texture2D(uDustN,side/2.6);
            float layer=smoothstep(.12,.2,down)*smoothstep(.52,.44,down);
            vec3 rock=rc.rgb*rc.rgb*mix(vec3(.62,.55,.7),vec3(1.5,1.42,1.45),layer)*stone.rgb;
            float away=smoothstep(.15,3.6,down);
            col=rock*(1.-away)*(1.-away); gR=.96; gAO=1.-away*.8;
            n=vec3((rn.xy*2.-1.)*.4,1.);
            gN=normalize(g+vec3(rn.x*2.-1.,rn.y*2.-1.,0.)*.5+vec3(0.,1e-4,0.));
            /* Below it is nothing. Light swims in it, far too deep. */
            vec3 ray=vWorld-cameraPosition; ray/=max(length(ray),1e-4); float drop=max(.0,${SINK.toFixed(1)}+vWorld.y);
            vec2 p1=w+ray.xz/max(-ray.y,.25)*(drop+2.), p2=p1+ray.xz/max(-ray.y,.25)*9.;
            vec2 drift=vec2(uTime*.013,uTime*.009);
            vec4 t0=texture2D(uAbyssC,p1/13.+drift), t1=texture2D(uAbyssC,p1/6.7-drift*1.4+(t0.rb-.5)*.16), t2=texture2D(uAbyssC,p2/11.+drift*.3);
            float fog=smoothstep(.42,.95,t0.r*.62+t1.r*.42);
            vec3 deep=vec3(.045,.016,.15)*fog+vec3(.20,.07,.62)*pow(t1.b,3.)*fog*.3+vec3(.35,.3,1.)*t2.g*(.35+.65*sin(uTime*.8+p2.x*2.+p2.y)*sin(uTime*.8+p2.x*2.+p2.y))*.8;
            gGlow=deep*smoothstep(.6,5.,down)*uVoid;
            /* A little of that light licks at the edge. */
            gGlow+=vec3(.16,.06,.5)*exp(-down*1.5)*.16*uVoid;
          } else gN=normalize(vec3(n.x,n.z,n.y));

          gAO*=mix(.34,1.,open); col*=mix(.5,1.,open);
          diffuseColor.rgb=col;`,
        )
        /* The lid over the void behind the rock is nothing but black. */
        .replace(
          '#include <opaque_fragment>',
          'if(vZone.g*vZone.a>.99&&vZone.r+vZone.b<.004) outgoingLight=vec3(0.);\n#include <opaque_fragment>',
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

/** Walls of hewn blocks. The curse shines through their joints where it has grown. */
export function createMasonryMaterial(
  wall: Surface,
  dust: Surface,
  abyss: Surface,
  time: THREE.IUniform<number>,
  stone: StoneMap,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.customProgramCacheKey = () => 'masonry';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uRockC: { value: wall.color },
      uRockN: { value: wall.normal },
      uDustC: { value: dust.color },
      uDustN: { value: dust.normal },
      uAbyssC: { value: abyss.color },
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
      varying vec3 vWorld; varying vec3 vWN; varying vec4 vData; uniform sampler2D uRockC,uRockN,uDustC,uDustN,uAbyssC; uniform float uTime;
      ${STONE_GLSL}
      ${VEINS}
      vec3 gN; float gR; float gAO; float gFade; vec3 gGlow;
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec3 wn=normalize(vWN); vec3 bl=pow(abs(wn),vec3(7.)); bl/=bl.x+bl.y+bl.z;
          vec3 p=vWorld/2.4; vec2 ux=p.zy, uy=p.xz, uz=p.xy;
          vec4 cx=texture2D(uRockC,ux), cy=texture2D(uRockC,uy), cz=texture2D(uRockC,uz);
          vec4 c=cx*bl.x+cy*bl.y+cz*bl.z; c.rgb=(cx.rgb*cx.rgb)*bl.x+(cy.rgb*cy.rgb)*bl.y+(cz.rgb*cz.rgb)*bl.z;
          vec4 nx=texture2D(uRockN,ux), ny=texture2D(uRockN,uy), nz=texture2D(uRockN,uz);
          vec2 tx=(nx.xy*2.-1.)*1.2, ty=(ny.xy*2.-1.)*1.2, tz=(nz.xy*2.-1.)*1.2;
          vec3 off=vec3(0.,tx.y,tx.x)*bl.x+vec3(ty.x,0.,ty.y)*bl.y+vec3(tz.x,tz.y,0.)*bl.z;
          gR=nx.b*bl.x+ny.b*bl.y+nz.b*bl.z;
          gAO=vData.x*(nx.a*bl.x+ny.a*bl.y+nz.a*bl.z);
          /* Whoever looks over the top of a wall sees it end in the dark. */
          gFade=smoothstep(-2.2,-.35,vData.z)*mix(1.,.8,smoothstep(1.4,3.4,vData.w));
          float edge=clamp(vData.y,-1.,1.);
          vec4 stone=stoneAt(vWorld.xz);
          float macro=texture2D(uAbyssC,(vWorld.xz+vWorld.y*.4)/31.).r;
          vec3 rock=c.rgb*stone.rgb*(1.+max(0.,edge)*.75)*(1.+min(0.,edge)*.7)*(.72+macro*.56);
          /* Dust lies on everything that looks up. */
          vec4 dc=texture2D(uDustC,vWorld.xz/3.3), dn=texture2D(uDustN,vWorld.xz/3.3);
          float lies=smoothstep(.62,.95,wn.y+off.y*.35+(dc.a-c.a)*.35);
          rock=mix(rock,dc.rgb*dc.rgb*1.1,lies*.75); off=mix(off,vec3(dn.x*2.-1.,0.,dn.y*2.-1.),lies*.7);
          gN=normalize(wn+off); gR=mix(gR,.97,lies);
          vec2 way=vec2(vWorld.x+vWorld.z*.9,vWorld.y*1.1+vWorld.z*.2);
          float gap=smoothstep(.52,.26,c.a);
          float grown=smoothstep(.12,.8,stone.a+(macro-.5)*.9)*smoothstep(3.,.1,vData.w);
          gGlow=vec3(.34,.08,1.)*veins(uAbyssC,way,uTime)*grown*(.1+gap*.55)*gFade*(1.-lies);
          rock=mix(rock,rock*vec3(.6,.48,.86),grown*.5);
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
