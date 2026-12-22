import * as THREE from 'three';
import { PLAYER } from '../content/balance.ts';
import { dirX, dirZ } from '../shared/math.ts';
import type { World } from '../sim/world.ts';

const MAX = 4000;

/** Developer view: body circles and danger zones, exactly as the rules see them. */
export class DebugShapes {
  readonly mesh: THREE.LineSegments;
  private readonly position = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  private readonly color = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  private n = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.position);
    g.setAttribute('color', this.color);
    this.mesh = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
    this.mesh.visible = false;
  }

  private line(ax: number, az: number, bx: number, bz: number, c: readonly number[]): void {
    if (this.n + 2 > MAX) return;
    this.position.setXYZ(this.n, ax, 0.08, az);
    this.color.setXYZ(this.n++, c[0], c[1], c[2]);
    this.position.setXYZ(this.n, bx, 0.08, bz);
    this.color.setXYZ(this.n++, c[0], c[1], c[2]);
  }

  private sector(
    x: number,
    z: number,
    radius: number,
    facing: number,
    arc: number,
    c: readonly number[],
  ): void {
    const steps = 20;
    const from = facing - arc / 2;
    for (let i = 0; i < steps; i++) {
      const a = from + (arc * i) / steps;
      const b = from + (arc * (i + 1)) / steps;
      this.line(x + dirX(a) * radius, z + dirZ(a) * radius, x + dirX(b) * radius, z + dirZ(b) * radius, c);
    }
    if (arc < 6.2)
      for (const a of [from, from + arc]) this.line(x, z, x + dirX(a) * radius, z + dirZ(a) * radius, c);
  }

  update(world: World): void {
    this.n = 0;
    const p = world.player;
    this.sector(p.x, p.z, PLAYER.radius, 0, Math.PI * 2, p.invulnerable > 0 ? [0.4, 0.7, 3] : [0.3, 2, 0.5]);
    if (p.state === 'attack' && p.attack) {
      const a = p.attack;
      const phase = p.attackPhase(p.t);
      const hot = phase >= 1 && phase < 2;
      const mid = p.facing + (a.sweepFrom + a.sweepTo) / 2;
      this.sector(
        p.x,
        p.z,
        a.reach,
        mid,
        Math.abs(a.sweepTo - a.sweepFrom),
        hot ? [3, 3, 1] : [0.4, 0.4, 0.2],
      );
    }
    for (const e of world.enemies) {
      if (e.state === 'dead') continue;
      this.sector(e.x, e.z, e.def.radius, 0, Math.PI * 2, e.hasToken ? [3, 0.8, 0.1] : [1.2, 0.3, 1.6]);
      if (e.attack && (e.state === 'windup' || e.state === 'attack'))
        this.sector(
          e.x,
          e.z,
          e.attack.reach,
          e.facing,
          e.attack.arc,
          e.state === 'attack' ? [4, 0.2, 0.1] : [1, 0.3, 0.1],
        );
    }
    this.mesh.geometry.setDrawRange(0, this.n);
    this.position.needsUpdate = this.color.needsUpdate = true;
  }
}
