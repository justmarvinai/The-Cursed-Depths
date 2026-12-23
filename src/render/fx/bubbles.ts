import * as THREE from 'three';
import type { World } from '../../sim/world.ts';
import { BODY } from '../characters/enemyActors.ts';
import { groundHeight } from '../scene/ground.ts';

const COUNT = 4;

interface Bubble {
  mesh: THREE.Mesh;
  power: THREE.IUniform<number>;
  crack: THREE.IUniform<number>;
}

/** The visible shield around a shielded elite. It gets cracks before it breaks. */
export class Bubbles {
  readonly group = new THREE.Group();
  private readonly list: Bubble[] = [];
  private readonly time = { value: 0 };

  constructor() {
    const geometry = new THREE.SphereGeometry(1, 28, 18);
    for (let i = 0; i < COUNT; i++) {
      const power = { value: 0 };
      const crack = { value: 0 };
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({
          uniforms: { uPower: power, uCrack: crack, uTime: this.time },
          vertexShader:
            'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP=position; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
          fragmentShader: /* glsl */ `
            varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform float uPower; uniform float uCrack; uniform float uTime;
            float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
            void main(){
              float f=1.-clamp(dot(vN,vV),0.,1.);
              vec2 p=vec2(atan(vP.x,vP.z)*3.2,vP.y*3.6);
              vec2 q=p*vec2(1.,1.1547); q.x+=.5*mod(floor(q.y),2.);
              vec2 c=abs(fract(q)-.5); float cell=smoothstep(.4,.5,max(c.x,c.y));
              float wave=.6+.4*sin(vP.y*7.-uTime*3.);
              float broken=step(h(floor(q)),uCrack*.75);
              vec3 col=vec3(.12,.42,1.)*(f*f*.85+cell*.16*wave+.015)*(1.-broken*.8)+vec3(.4,.65,1.)*pow(f,9.)*.5;
              gl_FragColor=vec4(col*uPower,1.);
            }`,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.list.push({ mesh, power, crack });
    }
  }

  update(world: World, alpha: number, dt: number): void {
    this.time.value += dt;
    let i = 0;
    for (const e of world.enemies) {
      if (!e.elite || e.elite.shield <= 0 || e.state === 'dead' || i >= COUNT) continue;
      const b = this.list[i++];
      const x = e.px + (e.x - e.px) * alpha;
      const z = e.pz + (e.z - e.pz) * alpha;
      const low = BODY[e.def.kind].middle < 0.7;
      const flying = e.def.flying ?? false;
      const radius = (low ? 0.75 : flying ? 0.9 : 1.15) * e.size;
      b.mesh.visible = true;
      b.mesh.position.set(x, groundHeight(x, z) + (low ? 0.35 : flying ? 1.35 : 1.05) * e.size, z);
      b.mesh.scale.set(radius, radius * (low || flying ? 0.85 : 1.15), radius);
      b.power.value = 1;
      b.crack.value = 1 - e.elite.shield / e.elite.maxShield;
    }
    for (; i < COUNT; i++) this.list[i].mesh.visible = false;
  }
}
