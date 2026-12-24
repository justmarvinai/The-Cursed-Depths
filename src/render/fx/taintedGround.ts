import * as THREE from 'three';
import { TAINT } from '../../content/wild.ts';
import { smoothstep } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import { groundHeight } from '../scene/ground.ts';

/** Seconds in which poison dries up. */
const DRIES = 0.8;
const KIND = { puddle: 0, cloud: 1, mend: 2 } as const;
const OWN = 3;

/** Puddles of poison, the ground under clouds, and the circles of a spore mother. One draw call for all of them. */
export class TaintedGround {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly place = new THREE.Matrix4();

  constructor() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(TAINT.most * 4), 4);
    this.look.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iLook', this.look);
    this.mesh = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.time },
        // Drawn right after the floor, and only where there is floor. See `GroundMarks`.
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: /* glsl */ `
          attribute vec4 iLook; varying vec2 vUv; varying vec4 vLook; varying vec2 vW;
          void main(){
            vUv=position.xz; vLook=iLook;
            vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vW=p.xz;
            gl_Position=projectionMatrix*viewMatrix*p; p.y-=.6;
            vec4 low=projectionMatrix*viewMatrix*p; gl_Position.z=low.z/low.w*gl_Position.w;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying vec4 vLook; varying vec2 vW; uniform float uTime;
          float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
          float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
          float f3(vec2 p){ return n1(p)*.55+n1(p*2.1)*.3+n1(p*4.3)*.15; }
          /* Bubbles that grow and burst: ring and shine. */
          vec2 bubbles(vec2 p,float seed){
            vec2 i=floor(p); vec2 out_=vec2(0.);
            for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
              vec2 c=i+vec2(float(x),float(y)); float k=h1(c+seed); float life=fract(k*7.3+uTime*(.35+k*.4));
              vec2 at=c+.5+(vec2(h1(c+3.1),h1(c+9.7))-.5)*.7; float r=.08+.24*k*smoothstep(0.,.8,life); float d=length(p-at);
              float gone=step(life,.9)*step(.35,k);
              out_.x=max(out_.x,smoothstep(.05,.0,abs(d-r))*gone); out_.y=max(out_.y,smoothstep(.07,.0,length(p-at-vec2(-.35,-.35)*r))*gone);
            }
            return out_;
          }
          void main(){
            float d=length(vUv); float full=vLook.x; float n=f3(vW*1.9+vLook.w); float grown=vLook.y;
            vec3 c; float a;
            if(vLook.z<.5){
              /* A puddle: dark green, glossy, with bubbles and a bright rim. */
              float rag=d+(n-.5)*.3; float in_=smoothstep(grown,grown-.05,rag); if(in_<=.002) discard;
              float rim=smoothstep(.1,.0,abs(rag-grown+.055)); vec2 b=bubbles(vW*3.1,vLook.w);
              float swirl=smoothstep(.34,.66,f3(vW*2.3+vec2(uTime*.1,-uTime*.07)+vLook.w));
              c=mix(vec3(.02,.055,.006),vec3(.11,.24,.014),swirl)*1.1+vec3(.42,.86,.06)*(rim*.5+b.x*.5)+vec3(.9,1.,.5)*b.y*.8;
              c*=.35+.65*full; a=in_*(.55+.4*full); c*=in_;
            } else if(vLook.z<1.5||vLook.z>2.5){
              /* Under a cloud. The dotted rim says how far it reaches. */
              float own=step(2.5,vLook.z); float ang=atan(vUv.x,vUv.y);
              float dots=smoothstep(.34,.1,length(vec2(fract(ang*4.4563+uTime*.12)-.5,(d-grown+.05)*9.)));
              float fog=smoothstep(grown,grown*.35,d+(n-.5)*.35)*(.5+n*.7);
              vec3 tint=mix(vec3(.5,.92,.07),vec3(.12,.75,.72),own); if(d>1.) discard;
              c=tint*(dots*.95+fog*.24)*full; a=fog*.4*full;
            } else {
              /* The curse mends its own: a purple ring with a wreath of leaves that turns. */
              float ang=atan(vUv.x,vUv.y); if(d>1.) discard;
              float ring=smoothstep(.022,.0,abs(d-grown+.04))+smoothstep(.012,.0,abs(d-grown+.13))*.6;
              float leaf=fract(ang*2.2282+uTime*.1); float q=abs(leaf-.5)*2.; float at=(d-grown+.27)*8.;
              float wreath=smoothstep(.2,.05,abs(at)-(1.-q*q)*.55+.1)*step(q,.92)*(.55+.45*smoothstep(.02,.1,abs(at)));
              float rise=smoothstep(.7,1.,fract(d*2.2-uTime*.5))*.16*smoothstep(grown,.1,d);
              c=vec3(.52,.16,1.)*(ring*1.1+rise)+vec3(.34,.72,.2)*wreath*.55+vec3(.2,.05,.4)*smoothstep(grown,.0,d)*.3;
              c*=full; a=smoothstep(grown,grown-.1,d)*.3*full;
            }
            gl_FragColor=vec4(c,a);
          }`,
      }),
      TAINT.most,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -8;
  }

  clear(): void {
    this.mesh.count = 0;
  }

  update(world: World, dt: number): void {
    this.time.value += dt;
    const { patches } = world.wild;
    const n = Math.min(patches.length, TAINT.most);
    for (let i = 0; i < n; i++) {
      const c = patches[i];
      const wide = c.radius * 1.08;
      this.place.makeScale(wide, 1, wide).setPosition(c.x, groundHeight(c.x, c.z) + 0.02, c.z);
      this.mesh.setMatrixAt(i, this.place);
      const kind = c.own !== null ? OWN : KIND[c.kind];
      this.look.setXYZW(
        i,
        smoothstep(0, DRIES, c.left),
        0.2 + smoothstep(0, TAINT.grows, c.age) * 0.72,
        kind,
        (c.id % 37) * 1.7,
      );
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
