import * as THREE from 'three';
import { clamp, dirX, dirZ, lerp } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import { groundHeight } from '../scene/ground.ts';
import { type Emitter, type Rgb, r } from './emitter.ts';

/** Blades of wind that can fly at the same time. */
const COUNT = 6;
const HEIGHT = 0.82;
const GROWS = 0.13;
const FADES = 0.2;
const SPAN = 1.3;
const STEPS = 28;
const AIR: Rgb = [1.1, 2.1, 1.9];

interface Gale {
  mesh: THREE.Mesh;
  power: THREE.IUniform<number>;
  id: number;
  age: number;
  /** Seconds since it ended, or -1 while it flies. */
  gone: number;
  angle: number;
  puff: number;
}

/** A flat crescent that points along z. `side` runs from tip to tip, `depth` from the edge to the tail. */
function crescent(): THREE.BufferGeometry {
  const rows = 5;
  const position: number[] = [];
  const info: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const side = (i / STEPS) * 2 - 1;
    const a = side * SPAN;
    const thick = 0.14 + 0.78 * Math.cos((side * Math.PI) / 2);
    for (let j = 0; j < rows; j++) {
      const depth = j / (rows - 1);
      const far = 1.16 - thick * depth;
      // The middle runs ahead, the tail hangs lower than the edge.
      position.push(Math.sin(a) * far * 1.02, -0.2 * depth * depth, Math.cos(a) * far * 0.86 - 0.62);
      info.push(side, depth);
      if (i < STEPS && j < rows - 1) {
        const n = i * rows + j;
        index.push(n, n + 1, n + rows, n + 1, n + rows + 1, n + rows);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 2));
  g.setIndex(index);
  return g;
}

/** Every third blow of the Blade of the Gale sends one of these through everybody in its way. */
export class GaleBlades {
  readonly group = new THREE.Group();
  private readonly list: Gale[] = [];
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly fx: Emitter;

  constructor(fx: Emitter) {
    this.fx = fx;
    const shape = crescent();
    for (let i = 0; i < COUNT; i++) {
      const power: THREE.IUniform<number> = { value: 0 };
      const mesh = new THREE.Mesh(
        shape,
        new THREE.ShaderMaterial({
          uniforms: { uPower: power, uTime: this.time },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          vertexShader:
            'attribute vec2 aInfo; varying vec2 vI; void main(){ vI=aInfo; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          // Bright on dark rock, and with enough body of its own to be seen on snow.
          fragmentShader: /* glsl */ `
            varying vec2 vI; uniform float uPower; uniform float uTime;
            void main(){
              float tips=smoothstep(1.,.62,abs(vI.x));
              float edge=smoothstep(.3,.02,vI.y);
              float tail=pow(max(0.,1.-vI.y),1.25);
              float lines=.6+.4*sin(vI.y*21.+sin(vI.x*5.)*2.4-uTime*26.);
              float a=clamp(edge*.95+tail*(.38+lines*.62),0.,1.)*tips*uPower;
              vec3 c=mix(vec3(.03,.36,.38),vec3(1.5,2.6,2.4),clamp(edge*.9+lines*lines*tail*.34,0.,1.));
              gl_FragColor=vec4(c,a);
            }`,
        }),
      );
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      this.group.add(mesh);
      this.list.push({ mesh, power, id: 0, age: 0, gone: 0, angle: 0, puff: 0 });
    }
  }

  send(id: number, x: number, z: number, angle: number): void {
    const g = this.list.find((n) => !n.mesh.visible) ?? this.list[0];
    Object.assign(g, { id, age: 0, gone: -1, angle, puff: 0 });
    g.mesh.visible = true;
    g.power.value = 0;
    g.mesh.position.set(x, groundHeight(x, z) + HEIGHT, z);
    this.blow(x, z, angle, 9);
    this.fx.lights.flash(x, 1.2, z, 0x9ff5e4, 9, 0.18);
  }

  end(id: number, x: number, z: number, angle: number): void {
    const g = this.list.find((n) => n.mesh.visible && n.id === id);
    if (g) g.gone = 0;
    this.blow(x, z, angle, 12);
    this.fx.dust(x, 0.3, z, 7, 0.7, 1.5, 0.42);
  }

  /** Streaks of air on both sides of the edge. */
  private blow(x: number, z: number, angle: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const side = r(-1.1, 1.1);
      const a = angle + side * 0.3;
      this.fx.gust(
        x + dirZ(angle) * side,
        r(0.25, 1.2),
        z - dirX(angle) * side,
        dirX(a),
        dirZ(a),
        r(5, 11),
        AIR,
      );
    }
  }

  clear(): void {
    for (const g of this.list) g.mesh.visible = false;
  }

  update(world: World, alpha: number, dt: number): void {
    this.time.value += dt;
    for (const g of this.list) {
      const { mesh } = g;
      if (!mesh.visible) continue;
      g.age += dt;
      const flying = world.blows.thrown.find((t) => t.id === g.id);
      if (flying && g.gone < 0) {
        const x = lerp(flying.px, flying.x, alpha);
        const z = lerp(flying.pz, flying.z, alpha);
        mesh.position.set(x, groundHeight(x, z) + HEIGHT, z);
        g.puff -= dt;
        if (g.puff <= 0) {
          g.puff = 0.03;
          this.blow(x, z, g.angle, 2);
          this.fx.dust(x, 0.12, z, 1, 0.8, 0.8, 0.3);
        }
      } else if (g.gone < 0) g.gone = 0;
      if (g.gone >= 0) {
        g.gone += dt;
        // It runs on a little while it falls apart.
        mesh.position.x += dirX(g.angle) * dt * 5;
        mesh.position.z += dirZ(g.angle) * dt * 5;
        if (g.gone >= FADES) mesh.visible = false;
      }
      const grown = clamp(g.age / GROWS, 0, 1);
      const left = g.gone < 0 ? 1 : 1 - g.gone / FADES;
      g.power.value = grown * left;
      mesh.rotation.set(0, g.angle, Math.sin(g.age * 13) * 0.07, 'YXZ');
      mesh.scale.setScalar((0.55 + 0.45 * grown) * (1 + (1 - left) * 0.25));
    }
  }
}
