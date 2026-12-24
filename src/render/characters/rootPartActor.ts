import * as THREE from 'three';
import { clamp, damp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { RootPart } from '../../sim/entities/rootPart.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import { RootArm } from './rootArm.ts';

/**
 * Ways of a root as metres behind its target and height, from its knot to the ground: high above the hero, and lying
 * there. Both leave the ground at the same place.
 */
const HIGH: readonly (readonly [number, number])[] = [
  [-0.15, 4.2],
  [0.9, 4.55],
  [1.9, 4.1],
  [2.7, 2.9],
  [3.05, 1.3],
  [3.2, -0.6],
  [3.2, -9],
];
const LYING: readonly (readonly [number, number])[] = [
  [0, 0.34],
  [0.95, 0.5],
  [1.9, 0.85],
  [2.65, 0.6],
  [3.08, -0.5],
  [3.2, -1.6],
  [3.2, -9],
];
/** Metres between the hole and the target. */
const HOLE = 3.2;
/** How far a root goes back until nothing of it can be seen. */
const HIDDEN = 7.2;

const way = Array.from({ length: HIGH.length }, () => new THREE.Vector3());

/**
 * Lays one of the great roots from its hole to its target. `down`: 0 is high above it, 1 lies there. `gone`: 0 to 1, how
 * much of it is back in the ground.
 */
export function layClub(
  arm: RootArm,
  hole: { x: number; z: number },
  x: number,
  z: number,
  down: number,
  gone: number,
  shake: number,
  time: number,
): void {
  const [dx, dz] = [(hole.x - x) / HOLE, (hole.z - z) / HOLE];
  for (let i = 0; i < way.length; i++) {
    const [a, h] = HIGH[i];
    const [b, l] = LYING[i];
    const back = lerp(a, b, down);
    const wave = (Math.sin(time * 55 + i) * shake * (way.length - i)) / 4;
    const calm = Math.sin(time * 2.4 + i * 0.7) * 0.08 * (1 - clamp(down, 0, 1));
    way[i].set(
      x + dx * back + dz * (wave + calm),
      lerp(h, l, down) + wave,
      z + dz * back - dx * (wave + calm),
    );
  }
  arm.across.set(-dz, 0, dx);
  RootArm.lay(way, gone * HIDDEN, arm.joints);
  arm.show();
}

/** A root that falls on the hero, or a node that feeds the heart. */
export class RootPartActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  /** Where it comes out of the ground. */
  readonly hole = new THREE.Vector3();
  private readonly arm: RootArm;
  private readonly node: THREE.Mesh;
  private club = true;
  private time = 0;
  private jolt = 0;
  private fresh = true;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.look = new EnemyLook(detail);
    this.arm = new RootArm(library, this.look.material);
    this.node = new THREE.Mesh(library.get('jungleAncientNode').geometry, this.look.material);
    this.node.castShadow = this.node.receiveShadow = true;
    castSimpleShadow(this.node);
    this.group.add(this.arm.mesh, this.node);
  }

  get material(): SculptMaterial {
    return this.look.material;
  }

  begin(e: Enemy): void {
    this.look.begin(e);
    this.look.material.u.uTint.value.setRGB(1.12, 1.1, 1.06);
    this.club = e instanceof RootPart && e.job === 'club';
    this.time = e.id;
    this.jolt = 0;
    this.fresh = true;
  }

  hit(): void {
    this.look.hit();
    this.jolt = 1;
  }

  update(e: Enemy, alpha: number, dt: number): void {
    this.time += dt;
    this.jolt = Math.max(0, this.jolt - dt * 5);
    this.look.update(e, 0, dt);
    const part = e instanceof RootPart ? e : null;
    this.arm.mesh.visible = this.node.visible = false;
    if (!part || part.mode === 'rest') {
      this.fresh = true;
      return;
    }
    const since = lerp(part.psince, part.since, alpha);
    const p = part.lasts > 0 && Number.isFinite(part.lasts) ? clamp(since / part.lasts, 0, 1) : 1;
    if (this.club) this.strike(part, p, since, alpha, dt);
    else this.feed(part, p, since);
  }

  private strike(part: RootPart, p: number, since: number, alpha: number, dt: number): void {
    const { arm, hole } = this;
    const x = lerp(part.px, part.x, alpha);
    const z = lerp(part.pz, part.z, alpha);
    // It would come out of the trunk of its own tree, so it comes from the side.
    const r = Math.hypot(x - part.owner.x, z - part.owner.z);
    const from = part.facing + smoothstep(6.4, 4.4, r) * 1.6 * (part.index ? 1 : -1);
    const k = this.fresh || part.mode !== 'aim' ? 1 : damp(9, dt);
    hole.x += (x - dirX(from) * HOLE - hole.x) * k;
    hole.z += (z - dirZ(from) * HOLE - hole.z) * k;
    this.fresh = false;
    let down = 0;
    let pulled = 0;
    let shake = 0;
    switch (part.mode) {
      case 'aim':
        pulled = (1 - smoothstep(0, 0.6, p)) * HIDDEN;
        shake = smoothstep(0.66, 0.9, p) * 0.05;
        // Once more backwards before it falls.
        down = -0.09 * smoothstep(0.62, 0.95, p);
        break;
      case 'fall':
        down = lerp(-0.09, 1, p * p);
        break;
      case 'lies':
        down = 1 - Math.sin(clamp(since / 0.22, 0, 1) * Math.PI) * 0.07;
        // It tries to get up again.
        shake = smoothstep(part.lasts * 0.55, part.lasts, since) * 0.05 + this.jolt * 0.05;
        break;
      case 'lift':
        down = 1;
        pulled = smoothstep(0, 1, p) * HIDDEN;
        break;
    }
    layClub(arm, hole, x, z, down, pulled / HIDDEN, shake, this.time);
    arm.mesh.visible = true;
    const { u } = this.look.material;
    const sure = part.mode === 'aim' ? 0.25 + smoothstep(0.3, 1, p) * 1 : part.mode === 'fall' ? 1.1 : 0;
    u.uCharge.value = sure;
    // The end that lies there can be struck, and that is worth it: it glows softly.
    u.uAura.value.setRGB(0, 0, 0);
    if (part.mode === 'lies') {
      const pulse = 0.55 + Math.sin(this.time * 7) * 0.25;
      u.uAura.value.setRGB(0.5 * pulse, 0.42 * pulse, 0.3 * pulse);
    }
  }

  private feed(part: RootPart, p: number, since: number): void {
    const { node, look } = this;
    const { u } = look.material;
    node.visible = true;
    const beat = 0.5 + Math.sin(this.time * 5.2) * 0.5;
    let up = 1;
    let wide = 1;
    let glow = 0.75 + beat * 0.7;
    u.uDissolve.value = 0;
    if (part.mode === 'aim') {
      up = smoothstep(0.35, 0.9, p);
      glow *= up;
    } else if (part.mode === 'lies') {
      wide = 1 + beat * 0.035 + Math.sin(clamp(since / 0.4, 0, 1) * Math.PI) * 0.1;
    } else if (part.mode === 'lift') {
      up = 1 - smoothstep(0.2, 1, p) * 0.8;
      wide = 1 + p * 0.12;
      glow = Math.max(0, 1 - p * 2.4) * 2;
      u.uDissolve.value = smoothstep(0.35, 1, p);
    }
    const sway = this.jolt * Math.sin(this.time * 50) * 0.08;
    node.position.set(part.x, lerp(-1.75, 0, up), part.z);
    node.rotation.set(sway, part.index * 2.1, sway);
    node.scale.set(wide, lerp(0.7, 1, up) * (1 + (wide - 1) * 0.6), wide);
    u.uGlow.value = glow;
    u.uCharge.value = 0;
  }
}
