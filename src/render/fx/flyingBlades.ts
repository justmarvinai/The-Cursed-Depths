import * as THREE from 'three';
import { dirX, dirZ, lerp } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import type { WeaponSample } from '../characters/placement.ts';
import { groundHeight } from '../scene/ground.ts';
import { SwordTrail } from './swordTrail.ts';

const HEIGHT = 1.05;
/** Seconds until a blade is back in the hand. */
const RETURN = 0.17;

interface Blade {
  mesh: THREE.Mesh;
  trail: SwordTrail;
  sample: WeaponSample;
  id: number;
  /** Seconds since it turned back, or -1 while it flies out. */
  back: number;
  from: THREE.Vector3;
}

/** Daggers in the air. They spin forward, and the curse of the brothers pulls them back into the hands. */
export class FlyingBlades {
  readonly group = new THREE.Group();
  private readonly blades: Blade[] = [];
  private spin = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material) {
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.visible = false;
      const trail = new SwordTrail();
      trail.start(0xcfe0ff, 0.8);
      this.group.add(mesh, trail.mesh);
      this.blades.push({
        mesh,
        trail,
        sample: { base: new THREE.Vector3(), tip: new THREE.Vector3() },
        id: 0,
        back: 0,
        from: new THREE.Vector3(),
      });
    }
  }

  get any(): boolean {
    return this.blades.some((b) => b.mesh.visible);
  }

  throwOut(id: number, x: number, z: number): void {
    const b = this.blades.find((n) => !n.mesh.visible) ?? this.blades[0];
    b.id = id;
    b.back = -1;
    b.mesh.visible = true;
    b.trail.clear();
    b.mesh.position.set(x, groundHeight(x, z) + HEIGHT, z);
  }

  comeBack(id: number, x: number, z: number): void {
    const b = this.blades.find((n) => n.mesh.visible && n.id === id);
    if (!b) return;
    b.back = 0;
    b.from.set(x, groundHeight(x, z) + HEIGHT, z);
  }

  clear(): void {
    for (const b of this.blades) {
      b.mesh.visible = false;
      b.trail.clear();
    }
  }

  update(world: World, hero: HeroActor, alpha: number, dt: number): void {
    this.spin += dt * 34;
    this.blades.forEach((b, i) => {
      const { mesh } = b;
      if (mesh.visible) {
        const flying = world.blows.thrown.find((t) => t.id === b.id);
        if (b.back >= 0) {
          b.back += dt;
          const t = Math.min(1, b.back / RETURN);
          const hand = i % 2 === 0 ? hero.wardrobe.weapon : hero.wardrobe.offhand;
          mesh.position.setFromMatrixPosition(hand.matrix);
          mesh.position.lerpVectors(b.from, mesh.position, t * t);
          if (t >= 1) mesh.visible = false;
        } else if (flying) {
          const x = lerp(flying.px, flying.x, alpha);
          const z = lerp(flying.pz, flying.z, alpha);
          mesh.position.set(x, groundHeight(x, z) + HEIGHT, z);
          mesh.rotation.set(0, flying.angle, 0, 'YXZ');
        } else mesh.visible = false;
        // Turns around itself like a wheel lying flat
        const a = this.spin + i * 1.7;
        mesh.rotation.set(Math.PI / 2, 0, -a, 'YXZ');
        const { base, tip } = b.sample;
        base.set(mesh.position.x + dirX(a) * 0.12, mesh.position.y, mesh.position.z + dirZ(a) * 0.12);
        tip.set(mesh.position.x + dirX(a) * 0.55, mesh.position.y, mesh.position.z + dirZ(a) * 0.55);
        if (mesh.visible) b.trail.add([b.sample], 1, false);
      }
      b.trail.update(dt);
    });
  }
}
