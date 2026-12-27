import * as THREE from 'three';
import { dirX, dirZ } from '../../shared/math.ts';
import type { RoomField } from '../../sim/room/field.ts';
import type { CameraRig } from '../cameraRig.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { WorldLights } from '../scene/lights.ts';
import { Debris } from './debris.ts';
import { GroundMarks } from './groundMarks.ts';
import { type ParticleSpec, Particles, SHAPE } from './particles.ts';

export type Rgb = readonly [number, number, number];
export const STEEL: Rgb = [5.5, 2.9, 1.1];
export const CURSE: Rgb = [1.5, 0.4, 3.4];
export const HEAL: Rgb = [0.4, 2.4, 0.7];
export const PALE: Rgb = [0.9, 1.3, 2.4];
export const FIRE: Rgb = [4.2, 1.35, 0.25];
export const ICE: Rgb = [0.8, 1.9, 3.2];
export const VENOM: Rgb = [0.55, 1.7, 0.12];
export const BLOOD: Rgb = [2.6, 0.1, 0.22];
export const DUST: Rgb = [0.17, 0.145, 0.125];
export const SOOT: Rgb = [0.05, 0.035, 0.065];
export const DANGER = 0xff3a12;
/** What a step throws up in each layer: dust, powder snow, ash, or earth. */
const GROUND: Readonly<Record<number, Rgb>> = {
  2: [0.34, 0.42, 0.5],
  3: [0.12, 0.108, 0.1],
  4: [0.13, 0.115, 0.066],
  5: [0.19, 0.18, 0.2],
};

export const r = (a: number, b: number): number => a + Math.random() * (b - a);

/** A pointed leaf, folded along its middle. */
function leaf(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  // Tip, both sides, and the middle rib that lies lower.
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, 0.14, 0.055, 0.03, 0.02, 0, 0, 0, -0.055, 0.03, 0.02, 0, 0.01, -0.12],
      3,
    ),
  );
  g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
  g.computeVertexNormals();
  return g;
}

/** The box of tricks all effects are made of: sparks, dust, glow, chunks, light and shaking. */
export class Emitter {
  readonly group = new THREE.Group();
  readonly marks = new GroundMarks();
  readonly lights: WorldLights;
  readonly camera: CameraRig;
  readonly debris: Debris;
  readonly shards: Debris;
  readonly wood: Debris;
  readonly clay: Debris;
  /** Splinters of ice. In the frozen world the ground breaks into them as well. */
  readonly ice: Debris;
  /** Leaves that whirl up. */
  readonly leaves: Debris;
  /** What a step throws up: dust, or snow. */
  private ground: Rgb = DUST;
  private world = 1;
  private readonly glow = new Particles(1300, true);
  private readonly solid = new Particles(420, false);
  /** From the quality setting. */
  readonly amount: number;
  private readonly spec: ParticleSpec = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 1,
    size: 0.1,
    grow: 1,
    color: STEEL,
    alpha: 1,
    gravity: 0,
    drag: 0,
    shape: 0,
    streak: 0,
    bounce: 0,
  };

  constructor(
    library: ModelLibrary,
    material: THREE.Material,
    crystal: THREE.Material,
    lights: WorldLights,
    camera: CameraRig,
    amount: number,
  ) {
    this.lights = lights;
    this.camera = camera;
    this.amount = amount;
    this.debris = new Debris(library.get('pebbleA').geometry, material);
    this.wood = new Debris(library.get('woodBit').geometry, material);
    this.clay = new Debris(library.get('clayBit').geometry, material);
    this.shards = new Debris(new THREE.OctahedronGeometry(0.11, 0).scale(0.55, 1.5, 0.55), crystal);
    const clear = new THREE.MeshStandardMaterial({
      color: 0x9fd2ec,
      emissive: 0x2c78a8,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0,
    });
    this.ice = new Debris(new THREE.OctahedronGeometry(0.11, 0).scale(0.6, 1.35, 0.42), clear);
    this.leaves = new Debris(
      leaf(),
      new THREE.MeshStandardMaterial({
        color: 0x6f9c34,
        emissive: 0x16280a,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
      true,
    );
    this.group.add(
      this.marks.group,
      this.glow.mesh,
      this.solid.mesh,
      this.debris.mesh,
      this.wood.mesh,
      this.clay.mesh,
      this.shards.mesh,
      this.ice.mesh,
      this.leaves.mesh,
    );
  }

  /** Steps into another world: number of the layer. */
  enter(layer: number): void {
    this.world = layer;
    this.ground = GROUND[layer] ?? DUST;
  }

  get frozen(): boolean {
    return this.world === 2;
  }

  get molten(): boolean {
    return this.world === 3;
  }

  get green(): boolean {
    return this.world === 4;
  }

  clear(): void {
    this.lights.clear();
    this.marks.clear();
    this.glow.clear();
    this.solid.clear();
    this.debris.clear();
    this.wood.clear();
    this.clay.clear();
    this.shards.clear();
    this.ice.clear();
    this.leaves.clear();
  }

  update(dt: number, field: RoomField): void {
    this.marks.update(dt);
    this.glow.update(dt);
    this.solid.update(dt);
    this.debris.update(dt, field);
    this.wood.update(dt, field);
    this.clay.update(dt, field);
    this.shards.update(dt, field);
    this.ice.update(dt, field);
    this.leaves.update(dt, field);
  }

  sparks(
    x: number,
    y: number,
    z: number,
    angle: number,
    spread: number,
    count: number,
    speed: number,
    color: Rgb,
  ): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = angle + r(-spread, spread);
      const v = speed * r(0.25, 1);
      Object.assign(s, {
        x,
        y,
        z,
        vx: dirX(a) * v,
        vy: r(0.2, 1) * speed * 0.5,
        vz: dirZ(a) * v,
        life: r(0.16, 0.42),
        size: r(0.018, 0.04),
        grow: 0.4,
        color,
        alpha: 1,
        gravity: 15,
        drag: 2.4,
        shape: SHAPE.spark,
        streak: 0.035,
        bounce: 0.35,
      });
      this.glow.emit(s);
    }
  }

  dust(
    x: number,
    y: number,
    z: number,
    count: number,
    radius: number,
    speed: number,
    size: number,
    color: Rgb = DUST,
    alpha = 0.4,
    life = 0.9,
  ): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      Object.assign(s, {
        x: x + dirX(a) * d,
        y: y + r(0, 0.2),
        z: z + dirZ(a) * d,
        vx: dirX(a) * speed * r(0.4, 1),
        vy: r(0.1, 0.6),
        vz: dirZ(a) * speed * r(0.4, 1),
        life: life * r(0.6, 1.2),
        size: size * r(0.6, 1.2),
        grow: 2.3,
        color: color === DUST ? this.ground : color,
        alpha: alpha * r(0.6, 1),
        gravity: -0.15,
        drag: 2.6,
        shape: SHAPE.smoke,
        streak: 0,
        bounce: 0,
      });
      this.solid.emit(s);
    }
  }

  motes(
    x: number,
    y: number,
    z: number,
    count: number,
    radius: number,
    rise: number,
    color: Rgb,
    life = 1.1,
    size = 0.05,
  ): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      Object.assign(s, {
        x: x + dirX(a) * d,
        y: y + r(0, 0.7),
        z: z + dirZ(a) * d,
        vx: r(-0.5, 0.5),
        vy: rise * r(0.4, 1.2),
        vz: r(-0.5, 0.5),
        life: life * r(0.5, 1.2),
        size: size * r(0.5, 1.3),
        grow: 0.2,
        color,
        alpha: r(0.5, 1),
        gravity: -0.6,
        drag: 1,
        shape: SHAPE.dot,
        streak: 0,
        bounce: 0,
      });
      this.glow.emit(s);
    }
  }

  /** A thorn or a splinter on its way: a short bright line that flies straight. */
  needle(x: number, y: number, z: number, angle: number, speed: number, life: number, color: Rgb): void {
    this.glow.emit(
      Object.assign(this.spec, {
        x,
        y,
        z,
        vx: dirX(angle) * speed,
        vy: 0,
        vz: dirZ(angle) * speed,
        life,
        size: 0.05,
        grow: 1,
        color,
        alpha: 1,
        gravity: 0,
        drag: 0,
        shape: SHAPE.spark,
        streak: 0.014,
        bounce: 0,
      }),
    );
  }

  flare(x: number, y: number, z: number, size: number, color: Rgb, life: number, alpha = 0.8): void {
    this.glow.emit(
      Object.assign(this.spec, {
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        life,
        size,
        grow: 1.5,
        color,
        alpha,
        gravity: 0,
        drag: 0,
        shape: SHAPE.dot,
        streak: 0,
        bounce: 0,
      }),
    );
  }

  chunks(
    target: Debris,
    x: number,
    y: number,
    z: number,
    angle: number,
    count: number,
    speed: number,
    size: number,
  ): void {
    if (target === this.debris && this.frozen) target = this.ice;
    for (let i = 0; i < count * Math.min(1, this.amount); i++) {
      const a = angle + r(-1.1, 1.1);
      const v = speed * r(0.3, 1);
      target.emit(
        x + r(-0.15, 0.15),
        y,
        z + r(-0.15, 0.15),
        dirX(a) * v,
        r(1.6, 4.6),
        dirZ(a) * v,
        size * r(0.6, 1.5),
        r(0.9, 1.9),
      );
    }
  }

  /** Rolling fire that cools down to smoke. */
  fireball(x: number, y: number, z: number, radius: number, count: number): void {
    const s = this.spec;
    for (let i = 0; i < count * this.amount; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = radius * r(1.2, 3.4);
      const hot = Math.random();
      Object.assign(s, {
        x: x + dirX(a) * radius * 0.15,
        y: y + r(0, 0.4),
        z: z + dirZ(a) * radius * 0.15,
        vx: dirX(a) * v,
        vy: r(0.6, 3.2),
        vz: dirZ(a) * v,
        life: r(0.22, 0.55),
        size: radius * r(0.22, 0.46),
        grow: 1.7,
        color: hot > 0.6 ? ([5.5, 2.9, 0.8] as const) : ([3.2, 0.8, 0.12] as const),
        alpha: r(0.16, 0.36),
        gravity: -1.5,
        drag: 4.2,
        shape: SHAPE.smoke,
        streak: 0,
        bounce: 0,
      });
      this.glow.emit(s);
    }
  }

  /** A line of snow or splinters that the wind drives along. */
  gust(x: number, y: number, z: number, dx: number, dz: number, speed: number, color: Rgb): void {
    this.glow.emit(
      Object.assign(this.spec, {
        x,
        y,
        z,
        vx: dx * speed,
        vy: r(-0.6, 0.4),
        vz: dz * speed,
        life: r(0.35, 0.6),
        size: r(0.014, 0.03),
        grow: 0.6,
        color,
        alpha: r(0.25, 0.6),
        gravity: 0.4,
        drag: 0.2,
        shape: SHAPE.spark,
        streak: 0.05,
        bounce: 0.3,
      }),
    );
  }

  /** One small flame that rises. */
  flame(x: number, y: number, z: number, size: number, color: Rgb, rise = 1.5): void {
    this.glow.emit(
      Object.assign(this.spec, {
        x,
        y,
        z,
        vx: r(-0.25, 0.25),
        vy: rise * r(0.6, 1.3),
        vz: r(-0.25, 0.25),
        life: r(0.22, 0.5),
        size: size * r(0.6, 1.2),
        grow: 0.25,
        color,
        alpha: r(0.4, 0.8),
        gravity: -1,
        drag: 0.6,
        shape: SHAPE.smoke,
        streak: 0,
        bounce: 0,
      }),
    );
  }

  /** A cloud that is driven in one direction: breath, or a jet out of the wall. */
  blow(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    speed: number,
    size: number,
    color: Rgb,
    alpha: number,
    life: number,
  ): void {
    this.solid.emit(
      Object.assign(this.spec, {
        x: x + r(-0.06, 0.06),
        y,
        z: z + r(-0.06, 0.06),
        vx: dx * speed + r(-0.2, 0.2) * speed * 0.6,
        vy: r(-0.05, 0.25),
        vz: dz * speed + r(-0.2, 0.2) * speed * 0.6,
        life: life * r(0.7, 1.15),
        size,
        grow: 2.6,
        color,
        alpha,
        gravity: -0.1,
        drag: 0.9,
        shape: SHAPE.smoke,
        streak: 0,
        bounce: 0,
      }),
    );
  }

  /** A grain of dust falling from the ceiling. */
  trickle(x: number, z: number, radius: number): void {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * radius;
    this.solid.emit(
      Object.assign(this.spec, {
        x: x + dirX(a) * d,
        y: r(3.2, 4.6),
        z: z + dirZ(a) * d,
        vx: 0,
        vy: -2,
        vz: 0,
        life: r(0.5, 0.75),
        size: r(0.05, 0.16),
        grow: 1.6,
        color: DUST,
        alpha: 0.75,
        gravity: 9,
        drag: 0.4,
        shape: SHAPE.smoke,
        streak: 0.03,
        bounce: 0,
      }),
    );
  }
}
