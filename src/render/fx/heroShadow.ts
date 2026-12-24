import * as THREE from 'three';
import { POWERS } from '../../content/items/uniques.ts';
import { clamp } from '../../shared/math.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import { createSkinned } from '../characters/skinnedModel.ts';
import type { LoadedModel } from '../models/library.ts';
import { type GhostMaterial, ghostMaterial } from './ghosts.ts';

/** Poses that are remembered. Enough for a slow swing at 144 pictures a second. */
const FRAMES = 160;
/** Seconds that the shadow still moves after its blow. */
const AFTER = 0.34;

interface Frame {
  at: number;
  bones: Float32Array;
  root: THREE.Matrix4;
  weapon: THREE.Matrix4;
  second: THREE.Matrix4;
}

/** What the Echo Ring does: the hero once more, a moment later, at the place where they stood. */
export class HeroShadow {
  readonly group = new THREE.Group();
  private readonly material: GhostMaterial = ghostMaterial(0x4a6cff, 0.14);
  private readonly bones: Float32Array;
  private readonly body: THREE.SkinnedMesh;
  private readonly head: THREE.SkinnedMesh;
  private readonly weapon: THREE.Mesh;
  private readonly second: THREE.Mesh;
  private readonly frames: Frame[];
  private next = 0;
  private time = 0;
  /** The time on the clock of the shadow, and how far behind the hero it is. */
  private until = -1;
  private since = 0;

  constructor(model: LoadedModel, hood: LoadedModel, blade: THREE.BufferGeometry) {
    const size = model.bones.length * 16;
    this.bones = new Float32Array(size);
    this.body = createSkinned(model, this.material, this.bones);
    this.head = createSkinned(hood, this.material, this.bones, this.body.skeleton);
    this.weapon = new THREE.Mesh(blade, this.material);
    this.second = new THREE.Mesh(blade, this.material);
    for (const m of [this.body, this.head, this.weapon, this.second]) {
      m.castShadow = m.receiveShadow = m.matrixAutoUpdate = m.frustumCulled = m.visible = false;
      m.renderOrder = 7;
      this.group.add(m);
    }
    this.frames = Array.from({ length: FRAMES }, () => ({
      at: -1,
      bones: new Float32Array(size),
      root: new THREE.Matrix4(),
      weapon: new THREE.Matrix4(),
      second: new THREE.Matrix4(),
    }));
  }

  clear(): void {
    this.until = -1;
  }

  /** A blow is about to be repeated. */
  begin(hero: HeroActor): void {
    const { weapon, offhand, head } = hero.wardrobe;
    this.weapon.geometry = weapon.geometry;
    this.second.geometry = offhand.geometry;
    this.head.geometry = head.geometry;
    this.since = this.time;
    this.until = this.time + POWERS.echo.wait + AFTER;
  }

  update(hero: HeroActor, wearing: boolean, dt: number): void {
    this.time += dt;
    const { time, frames } = this;
    if (wearing) {
      const f = frames[this.next];
      this.next = (this.next + 1) % FRAMES;
      f.at = time;
      hero.copyPose(f.bones, f.root);
      f.weapon.copy(hero.wardrobe.weapon.matrix);
      f.second.copy(hero.wardrobe.offhand.matrix);
    }
    const on = time < this.until;
    const pair = on && hero.wardrobe.offhand.visible;
    this.body.visible = this.head.visible = this.weapon.visible = on;
    this.second.visible = pair;
    if (!on) return;
    const wanted = time - POWERS.echo.wait;
    let best = frames[0];
    for (const f of frames) if (Math.abs(f.at - wanted) < Math.abs(best.at - wanted)) best = f;
    this.bones.set(best.bones);
    this.body.matrix.copy(best.root);
    this.head.matrix.copy(best.root);
    this.weapon.matrix.copy(best.weapon);
    this.second.matrix.copy(best.second);
    for (const m of [this.body, this.head, this.weapon, this.second]) m.matrixWorldNeedsUpdate = true;
    this.material.uniforms.uPower.value =
      1.5 * clamp((time - this.since) / 0.08, 0, 1) * clamp((this.until - time) / 0.2, 0, 1);
  }
}
