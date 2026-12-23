import * as THREE from 'three';
import { FIRE } from '../../content/fire.ts';
import { clamp, smoothstep } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import { groundHeight } from '../scene/ground.ts';
import type { FlameField } from './flames.ts';

/** Seconds in which a fire dies down before it is gone. */
const DYING = 0.7;
/** Flames for each metre of radius. */
const FLAMES = 5;

/** Ground that burns, and pools of lava. All of them are one draw call, and the flames stand on top. */
export class BurningGround {
  readonly mesh: THREE.InstancedMesh;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly place = new THREE.Matrix4();

  constructor() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(FIRE.most * 4), 4);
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
          vec3 hot(float t){ t=clamp(t,0.,1.); return vec3(1.,.13,.012)*t*t*1.5+vec3(1.,.34,.03)*pow(t,4.)*2.4+vec3(1.,.72,.28)*pow(t,9.)*2.6; }
          void main(){
            float d=length(vUv); float heat=vLook.x; float n=f3(vW*2.1+vLook.w);
            float rag=d+(n-.5)*.34; float grown=vLook.y;
            float in_=smoothstep(grown,grown-.09,rag);
            if(in_<=.002) discard;
            float w=abs(f3(vW*2.6+uTime*.05)-.5); float crack=smoothstep(.07,.0,w);
            float rim=smoothstep(.16,.0,abs(rag-grown+.08));
            vec3 c; float a;
            if(vLook.z>1.5){
              /* The hero's own fire */
              float t=clamp(crack*.8+rim*.55+(1.-d)*.3,0.,1.)*heat; c=vec3(.05,.24,1.)*t*t*1.1+vec3(.5,.85,1.)*pow(t,5.)*1.3; a=in_*.5;
            } else if(vLook.z>.5){
              /* Melted rock: crust drifts on it, and it goes dark at the end. */
              float crust=smoothstep(.42,.66,f3(vW*1.7+vec2(uTime*.13,-uTime*.09)+vLook.w)); float t=(1.-crust*.72)*(.7+n*.35)*heat;
              t=max(t,rim*heat*.92); c=hot(t)*.95+vec3(.02,.014,.013)*crust; a=in_*.97;
            } else {
              /* Black ground with fire in its cracks. Where several fires overlap it must not turn white. */
              float t=clamp(crack*.62+rim*.5+n*.2,0.,.8)*heat; c=hot(t)*.8+vec3(1.,.1,.008)*heat*.05; a=in_*(.62+.3*n);
            }
            gl_FragColor=vec4(c*in_,a);
          }`,
      }),
      FIRE.most,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -8;
  }

  clear(): void {
    this.mesh.count = 0;
  }

  update(world: World, flames: FlameField, dt: number): void {
    this.time.value += dt;
    const { fires } = world.heat;
    const n = Math.min(fires.length, FIRE.most);
    for (let i = 0; i < n; i++) {
      const f = fires[i];
      const grown = clamp(f.age / FIRE.grows, 0, 1);
      const heat = smoothstep(0, DYING, f.left);
      const y = groundHeight(f.x, f.z) + 0.02;
      this.place.makeScale(f.radius * 1.14, 1, f.radius * 1.14).setPosition(f.x, y, f.z);
      this.mesh.setMatrixAt(i, this.place);
      const kind = f.own !== null ? 2 : f.pool ? 1 : 0;
      this.look.setXYZW(i, 0.25 + heat * 0.75, 0.2 + grown * 0.68, kind, (f.id % 37) * 1.7);
      // Few flames stand on a pool: it is the ground itself that is hot.
      const count = Math.round(f.radius * f.radius * (f.pool ? 2 : FLAMES)) + 2;
      for (let k = 0; k < count; k++) {
        // Seeds of a sunflower: evenly spread, and never in a row.
        const a = k * 2.39996 + f.id;
        const r = Math.sqrt((k + 0.5) / count) * f.radius * 0.92;
        const seed = ((f.id * 7 + k * 13) % 97) / 9.7;
        const size = (0.34 + (seed % 0.29)) * (0.35 + 0.65 * grown) * heat * (1.25 - (r / f.radius) * 0.45);
        flames.put(
          f.x + Math.sin(a) * r,
          y,
          f.z + Math.cos(a) * r,
          size * (f.pool ? 0.7 : 1),
          seed,
          0.34,
          kind === 2 ? 1 : 0,
        );
      }
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
