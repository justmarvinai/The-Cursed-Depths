import * as THREE from 'three';
import { baseOf } from '../../content/items/bases.ts';
import {
  BURIED,
  BURNT,
  FROSTED,
  GROWN,
  makeOf,
  RARITY_BEAM,
  RARITY_COLOR,
} from '../../content/items/look.ts';
import { LOOT } from '../../content/items/loot.ts';
import { RARITIES, type Rarity } from '../../content/items/types.ts';
import { isPair } from '../../content/weapons.ts';
import { clamp, smoothstep } from '../../shared/math.ts';
import type { Fallen } from '../../sim/items/loot.ts';
import type { World } from '../../sim/world.ts';
import { modelOf, RARITY_TINT, showMake, trimOf } from '../characters/outfit.ts';
import type { Beams } from '../fx/beams.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import { displayMesh, displayOf } from '../models/display.ts';
import type { ModelLibrary } from '../models/library.ts';
import { groundHeight } from './ground.ts';

/** Farther away than this nothing can be seen. */
const FAR = 20;
const FALL = 0.45;

interface Shown {
  mesh: THREE.Mesh;
  /** The second dagger. */
  twin: THREE.Mesh;
  trim: THREE.Mesh;
  loot: Fallen | null;
}

/** Equipment on the ground: weapons stick in the floor, everything else stands on it, under a beam of light. */
export class LootView {
  readonly group = new THREE.Group();
  private readonly library: ModelLibrary;
  private readonly shown: Shown[] = [];
  private readonly materials: Record<Rarity, SculptMaterial>;
  /** The same, made in a deeper layer. */
  private readonly made = new Map<number, Record<Rarity, SculptMaterial>>();
  private readonly trimLook: SculptMaterial;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.library = library;
    this.group.name = 'loot';
    const looks = (make: number): Record<Rarity, SculptMaterial> =>
      Object.fromEntries(
        RARITIES.map((r) => {
          const m = createSculptMaterial(detail, 0.5);
          showMake(m.u, make);
          m.u.uTint.value.setRGB(...RARITY_TINT[r]);
          // Enough light of its own to be found in dark corners
          m.u.uAura.value.setHex(RARITY_COLOR[r]).multiplyScalar(r === 'common' ? 0.12 : 0.3);
          return [r, m];
        }),
      ) as Record<Rarity, SculptMaterial>;
    this.materials = looks(1);
    for (const make of [FROSTED, BURNT, GROWN, BURIED]) this.made.set(make, looks(make));
    this.trimLook = createSculptMaterial(detail, 0.5);
    for (let i = 0; i < LOOT.most + 1; i++) {
      const mesh = displayMesh(library, this.materials.common);
      const twin = displayMesh(library, this.materials.common);
      const trim = displayMesh(library, this.trimLook);
      mesh.visible = twin.visible = trim.visible = false;
      // It keeps the place that it has on the piece.
      mesh.add(trim);
      this.group.add(mesh, twin);
      this.shown.push({ mesh, twin, trim, loot: null });
    }
  }

  private assign(slot: Shown, loot: Fallen): void {
    slot.loot = loot;
    const { geometry } = displayOf(this.library, modelOf(this.library, loot.item));
    slot.mesh.geometry = slot.twin.geometry = geometry;
    const looks = this.made.get(makeOf(loot.item)) ?? this.materials;
    slot.mesh.material = slot.twin.material = looks[loot.item.rarity];
    const trim = trimOf(this.library, loot.item);
    slot.trim.visible = trim !== null;
    if (trim) slot.trim.geometry = displayOf(this.library, trim).geometry;
  }

  update(world: World, beams: Beams, time: number): void {
    const { list } = world.loot;
    const p = world.player;
    this.shown.forEach((slot, i) => {
      const loot = list[i];
      const near = loot && Math.abs(loot.x - p.x) < FAR && Math.abs(loot.z - p.z) < FAR * 0.75;
      slot.mesh.visible = !!near;
      slot.twin.visible = false;
      if (!loot || !near) return;
      if (slot.loot !== loot) this.assign(slot, loot);
      const { rarity } = loot.item;
      this.put(slot, loot);
      const landed = smoothstep(FALL * 0.8, FALL + 0.35, loot.t);
      const pulse = 0.9 + 0.1 * Math.sin(time * 2.1 + loot.item.id);
      const strength = rarity === 'common' ? 0.3 : rarity === 'legendary' ? 1.7 : 1.15;
      beams.add(
        loot.x,
        loot.z,
        RARITY_BEAM[rarity] * landed,
        RARITY_COLOR[rarity],
        strength * landed * pulse,
      );
    });
  }

  private put(slot: Shown, loot: Fallen): void {
    const { mesh, twin } = slot;
    const base = baseOf(loot.item.base);
    const shape = displayOf(this.library, modelOf(this.library, loot.item));
    const t = clamp(loot.t / FALL, 0, 1);
    const jump =
      Math.sin(t * Math.PI) * 1.15 +
      (t >= 1 ? Math.max(0, Math.sin((loot.t - FALL) * 14)) * Math.max(0, 0.12 - (loot.t - FALL) * 0.5) : 0);
    const turn = loot.item.id * 2.4;
    const ground = groundHeight(loot.x, loot.z) + jump;
    if (base.weapon) {
      // Point first into the ground, leaning a little
      const reach = shape.center.y + shape.size.y / 2;
      const blunt = base.weapon === 'hammer' || base.weapon === 'twinhammers';
      const deep = blunt ? 0.02 : 0.2 * Math.min(1, reach);
      const lean = 0.3 + (1 - t) * 5;
      mesh.rotation.set(Math.PI - lean, Math.sin(turn) * 0.9, 0, 'YXZ');
      mesh.scale.setScalar(1);
      mesh.position.set(
        loot.x,
        ground + (reach - deep) * Math.cos(0.3),
        loot.z - Math.sin(0.3) * reach * 0.6,
      );
      if (!isPair(base.weapon)) return;
      mesh.scale.setScalar(blunt ? 1.25 : 1.7);
      mesh.position.y += 0.12;
      twin.visible = true;
      twin.scale.copy(mesh.scale);
      twin.rotation.set(Math.PI - lean, mesh.rotation.y + 1.3, 0, 'YXZ');
      twin.position.copy(mesh.position);
      twin.position.x += 0.16;
      return;
    }
    const scale =
      base.slot === 'accessory' ? 1.15 : base.slot === 'helmet' || base.slot === 'gloves' ? 1.4 : 1.1;
    mesh.rotation.set(-0.12 + (1 - t) * 6, Math.sin(turn) * 0.7, 0, 'YXZ');
    mesh.scale.setScalar(scale);
    // The model keeps the place it has on the body, so it is moved down to the floor.
    mesh.position.copy(shape.center).multiplyScalar(-scale).applyEuler(mesh.rotation);
    mesh.position.x += loot.x;
    mesh.position.y += ground + (shape.size.y / 2) * scale;
    mesh.position.z += loot.z;
  }
}
