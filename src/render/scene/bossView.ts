import * as THREE from 'three';
import { GRAVE_SEAL } from '../../content/realm.ts';
import { clamp, dirX, dirZ, smoothstep } from '../../shared/math.ts';
import type { BossFight } from '../../sim/realm/bossFight.ts';
import type { World } from '../../sim/world.ts';
import type { Beams } from '../fx/beams.ts';
import { LOOSE_SNOW } from '../materials/frostMaterials.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';

const PILLARS = 6;
const PIECES = 9;
const FANGS = 190;
/** Seconds until a broken pillar lies on the ground. Ice falls apart where it stands. */
const TOPPLE = 0.75;
const SHATTER = 0.16;
/** Metres a second in which the storm clears the ice. */
const CLEARS = 15;
const FANG_LIFE = 0.85;

interface Bars {
  mesh: THREE.Mesh;
  open: number;
}

/** What stands, breaks and lies in the hall of a boss: pillars, bars, the grave seal, spikes of broken ground. */
export class BossView {
  readonly group = new THREE.Group();
  /** Only visible near a hall. Broken ground can appear everywhere. */
  private readonly hall = new THREE.Group();
  private readonly pillars: THREE.Mesh[] = [];
  private readonly stumps: THREE.Mesh[] = [];
  private readonly pieces: THREE.InstancedMesh;
  private readonly bars: Bars[] = [];
  private readonly seal: THREE.Mesh;
  private readonly sealLook: SculptMaterial;
  /** Rock that bursts out of the ground: position, size, direction, age. */
  private readonly fangs: THREE.InstancedMesh;
  private readonly grown = Array.from({ length: FANGS }, () => ({
    x: 0,
    z: 0,
    size: 0,
    turn: 0,
    lean: 0,
    age: 99,
    life: FANG_LIFE,
  }));
  private next = 0;
  private readonly gone = new Map<number, number>();
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly extra = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private shown: BossFight | null = null;
  private frozen = false;
  private readonly library: ModelLibrary;
  private time = 0;

  constructor(library: ModelLibrary, material: THREE.Material, detail: THREE.Texture) {
    this.library = library;
    const add = (model: string, m: THREE.Material = material): THREE.Mesh => {
      const mesh = new THREE.Mesh(library.get(model).geometry, m);
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      this.hall.add(mesh);
      return mesh;
    };
    for (let i = 0; i < PILLARS; i++) {
      this.pillars.push(add('pillar'));
      this.stumps.push(add('pillarStump'));
    }
    this.bars.push({ mesh: add('bars'), open: 1 });
    this.sealLook = createSculptMaterial(detail, 0.6);
    this.seal = add('graveSeal', this.sealLook);
    const many = (model: string, count: number, to: THREE.Group): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(library.get(model).geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      castSimpleShadow(mesh);
      mesh.count = 0;
      to.add(mesh);
      return mesh;
    };
    this.pieces = many('splinter', PILLARS * PIECES, this.hall);
    this.fangs = many('fang', FANGS, this.group);
    this.group.name = 'boss';
    this.group.add(this.hall);
  }

  /** In the frozen world the ground breaks into ice, and pillars are made of it. */
  freeze(frozen: boolean): void {
    if (this.frozen === frozen) return;
    this.frozen = frozen;
    this.shown = null;
    const wear = (mesh: THREE.Mesh, model: string): void => {
      mesh.geometry = this.library.get(model).geometry;
      castSimpleShadow(mesh);
    };
    wear(this.fangs, frozen ? 'frostFang' : 'fang');
    wear(this.pieces, frozen ? 'frostShard' : 'splinter');
    for (const p of this.pillars) wear(p, frozen ? 'frostPillar' : 'pillar');
    for (const p of this.stumps) wear(p, frozen ? 'frostStump' : 'pillarStump');
  }

  /** The storm begins here and takes the loose snow with it. */
  clearSnow(x: number, z: number): void {
    LOOSE_SNOW.uCleared.value.set(x, z, 0.1);
  }
  /** Middle of the storm that clears the ice. */
  get eye(): { x: number; z: number } {
    return { x: LOOSE_SNOW.uCleared.value.x, z: LOOSE_SNOW.uCleared.value.y };
  }

  /** Radius of the ring that is being cleared right now, or 0. */
  get clearing(): number {
    const { z } = LOOSE_SNOW.uCleared.value;
    return z > 0 && z < 40 ? z : 0;
  }

  private showSnow(world: World, fight: BossFight, dt: number): void {
    const { uLoose, uCleared } = LOOSE_SNOW;
    const { snow } = fight.spot;
    if (!snow) {
      uLoose.value.set(0, 0, 0, 0);
      return;
    }
    uLoose.value.set(...snow);
    if (world.cold.snow) uCleared.value.z = 0;
    else if (uCleared.value.z === 0) uCleared.value.z = 99;
    else uCleared.value.z = Math.min(99, uCleared.value.z + CLEARS * dt);
  }

  /** A fang of rock bursts out of the floor here. */
  burst(x: number, z: number, angle: number, size: number, life = FANG_LIFE): void {
    const f = this.grown[this.next];
    this.next = (this.next + 1) % FANGS;
    Object.assign(f, { x, z, size, turn: angle, lean: 0.35 + Math.random() * 0.4, age: 0, life });
  }

  clear(): void {
    for (const f of this.grown) f.age = 99;
    this.gone.clear();
  }

  update(world: World, beams: Beams, dt: number): void {
    const p = world.player;
    this.time += dt;
    // One fight can be near at a time, so one set of pillars is enough.
    const fight = world.realm?.bosses.find((b) => Math.hypot(b.spot.x - p.x, b.spot.z - p.z) < 60) ?? null;
    this.showFangs(dt);
    this.hall.visible = fight !== null;
    if (!fight) {
      LOOSE_SNOW.uLoose.value.set(0, 0, 0, 0);
      return;
    }
    if (fight !== this.shown) this.place(fight);
    this.showSnow(world, fight, dt);
    this.showPillars(fight);
    this.showSeal(fight, beams);
    const closed =
      fight.active ||
      (fight.phase === 'won' && world.field.distance(fight.spot.bars[0][0], fight.spot.bars[0][1]) < 0.4);
    const b = this.bars[0];
    b.open = clamp(b.open + (closed ? -5 : 1.2) * dt, 0, 1);
    b.mesh.visible = b.open < 1;
    b.mesh.position.y = groundHeight(b.mesh.position.x, b.mesh.position.z) - b.open * b.open * 3.15;
  }

  private place(fight: BossFight): void {
    this.shown = fight;
    const [x, z, turn] = fight.spot.bars[0];
    this.bars[0].mesh.position.set(x, 0, z);
    this.bars[0].mesh.rotation.y = (turn * Math.PI) / 180;
    this.bars[0].open = 1;
    fight.pillars.forEach((q, i) => {
      const y = groundHeight(q.x, q.z);
      this.pillars[i].position.set(q.x, y - 0.02, q.z);
      this.stumps[i].position.set(q.x, y - 0.02, q.z);
      this.stumps[i].rotation.y = i * 1.57;
    });
  }

  private showPillars(fight: BossFight): void {
    let n = 0;
    for (let i = fight.pillars.length; i < PILLARS; i++)
      this.pillars[i].visible = this.stumps[i].visible = false;
    fight.pillars.forEach((q, i) => {
      const [whole, stump] = [this.pillars[i], this.stumps[i]];
      stump.visible = !q.standing;
      const t = q.standing ? 0 : q.since / (this.frozen ? SHATTER : TOPPLE);
      whole.visible = t < 1;
      this.axis.set(dirZ(q.angle), 0, -dirX(q.angle));
      // Gives way slowly, then crashes.
      whole.quaternion.setFromAxisAngle(this.axis, this.frozen ? (q.cracked ? 0.07 : 0) : t * t * t * 1.5);
      if (this.frozen) {
        // What the cold has eaten into looks thinner, and trembles.
        const thin = q.cracked ? 0.86 : 1;
        whole.scale.set(thin, (q.cracked ? 0.93 : 1) * (1 - t * 0.6), thin);
        whole.rotateY(i * 2.1);
      } else whole.scale.setScalar(1);
      whole.position.y = groundHeight(q.x, q.z) - 0.02 + Math.sin(Math.min(1, t) * Math.PI) * 0.12;
      if (q.standing) return;
      // Pieces fly along the way he ran, and stay where they fall.
      for (let k = 0; k < PIECES; k++) {
        const s = Math.sin(i * 7.1 + k * 12.9898) * 43758.5453;
        const luck = s - Math.floor(s);
        const luck2 = (luck * 17.3) % 1;
        const fly = Math.min(1, q.since / (0.55 + luck * 0.3));
        const a = q.angle + (luck - 0.5) * 2.2;
        const far = 0.7 + luck2 * (this.frozen ? 2.3 : 3.1);
        const x = q.x + dirX(a) * far * fly;
        const z = q.z + dirZ(a) * far * fly;
        this.at.set(x, groundHeight(x, z) + 0.09 + Math.sin(fly * Math.PI) * (1 + luck * 1.4), z);
        this.turn.setFromAxisAngle(this.up, luck * 9 + (1 - fly) * 7);
        this.extra.setFromAxisAngle(this.axis.set(1, 0, 0), Math.PI / 2 + (1 - fly) * 5);
        this.turn.multiply(this.extra);
        this.matrix.compose(
          this.at,
          this.turn,
          this.size.setScalar((0.75 + luck2 * 0.7) * (this.frozen ? 2.4 : 1)),
        );
        this.pieces.setMatrixAt(n++, this.matrix);
      }
    });
    this.pieces.count = n;
    this.pieces.visible = n > 0;
    if (n > 0) this.pieces.instanceMatrix.needsUpdate = true;
  }

  private showSeal(fight: BossFight, beams: Beams): void {
    const { seal } = this;
    const { x, z, t } = fight.seal;
    seal.visible = t > 0.35 && !fight.record.taken;
    if (!seal.visible) return;
    // Rises out of the dead body, turns to the light, and floats where it can be reached.
    const rise = smoothstep(0.35, GRAVE_SEAL.falls, t);
    const y = groundHeight(x, z) + 0.7 + Math.sin(rise * Math.PI) * 1.5 + Math.sin(this.time * 1.5) * 0.06;
    seal.position.set(x, y, z);
    seal.rotation.set(0.95 * rise, Math.sin(this.time * 0.8) * 0.5 + (1 - rise) * 9, 0, 'XYZ');
    seal.scale.setScalar(1.25 * Math.min(1, (t - 0.35) * 3));
    const pulse = 0.8 + 0.2 * Math.sin(this.time * 2.4);
    if (this.frozen) this.sealLook.u.uAura.value.setRGB(0.12 * pulse, 0.42 * pulse, 0.95 * pulse);
    else this.sealLook.u.uAura.value.setRGB(0.42 * pulse, 0.2 * pulse, 0.95 * pulse);
    beams.add(x, z, 6.5 * rise, this.frozen ? 0x60b0ff : 0xa060ff, 1.5 * rise);
    beams.add(x, z, 4 * rise, 0xffd890, 0.7 * rise);
  }

  private showFangs(dt: number): void {
    let n = 0;
    for (const f of this.grown) {
      if (f.age > f.life) continue;
      f.age += dt;
      const t = f.age / f.life;
      const out = Math.min(1, t / 0.1) * (1 - smoothstep(0.55, 1, t));
      if (out <= 0.01) continue;
      this.at.set(f.x, groundHeight(f.x, f.z) - 0.55 * f.size * (1 - out), f.z);
      this.turn.setFromAxisAngle(this.up, f.turn);
      this.extra.setFromAxisAngle(this.axis.set(1, 0, 0), f.lean);
      this.turn.multiply(this.extra);
      this.matrix.compose(
        this.at,
        this.turn,
        this.size.set(0.56 * f.size, 1.75 * f.size * out, 0.56 * f.size),
      );
      this.fangs.setMatrixAt(n++, this.matrix);
    }
    this.fangs.count = n;
    this.fangs.visible = n > 0;
    if (n > 0) this.fangs.instanceMatrix.needsUpdate = true;
  }
}
