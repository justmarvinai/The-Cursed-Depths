import * as THREE from 'three';
import { BASIN, BUD, type BudKind, MARVEL_PROPS, MIRROR, THIN_ICE } from '../../content/marvels.ts';
import { clamp, smoothstep } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Marvel } from '../../sim/realm/marvels.ts';
import type { Realm } from '../../sim/realm/realm.ts';
import type { World } from '../../sim/world.ts';
import { CIRCLE, Circles } from '../fx/circles.ts';
import { Patches } from '../fx/groundPatch.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import {
  basinLook,
  gasLook,
  gasShape,
  ICE_BODY,
  mirrorLook,
  mirrorShape,
  soulLook,
  soulShape,
  type Uniforms,
} from './marvelLooks.ts';

const RAD = Math.PI / 180;
/** At most this many of each kind can be seen at once. */
const MOST = { gas: 3, ice: 3, basin: 2, mirror: 2 } as const;
const SEEN = 22;
/** Where the perch hangs, measured from the foot of the pole and turned with it. */
const PERCH = { x: 0.02, y: 1.67, z: 0.46 } as const;
const BASIN_TOP = 0.93;
const NAMES: Readonly<Record<BudKind, string>> = { thorns: 'Thorns', nectar: 'Nectar', sleep: 'Sleep' };

interface Shown {
  marvel: Marvel;
  /** Closed and open flower, or the bird. */
  first: THREE.Mesh | null;
  second: THREE.Mesh | null;
  /** 0 to 1, follows what happens a little later. */
  full: number;
  open: number;
}
interface Surface {
  mesh: THREE.Mesh;
  u: Uniforms;
}

/** What only one stage has: bad air, blood blossoms, thin ice, white-hot iron and black mirrors. */
export class MarvelView {
  readonly group = new THREE.Group();
  /** 0 to 1: how much of the picture lies behind the mirror. */
  beyond = 0;
  private readonly parts = new THREE.Group();
  private readonly library: ModelLibrary;
  private readonly material: THREE.Material;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly ice: Patches;
  private readonly gas: Surface[];
  private readonly basins: Surface[];
  private readonly mirrors: Surface[];
  private readonly souls: Surface[];
  private readonly circles = new Circles(MIRROR.souls + 4);
  private shown: Realm | null = null;
  private list: Shown[] = [];

  constructor(library: ModelLibrary, material: THREE.Material) {
    this.library = library;
    this.material = material;
    this.ice = new Patches(MOST.ice, -8.9, this.time, ICE_BODY, this.group);
    const pool = (
      n: number,
      shape: THREE.BufferGeometry,
      look: (i: number) => THREE.ShaderMaterial,
    ): Surface[] =>
      Array.from({ length: n }, (_, i) => {
        const mat = look(i);
        const mesh = new THREE.Mesh(shape, mat);
        mesh.visible = false;
        this.group.add(mesh);
        return { mesh, u: mat.uniforms as Uniforms };
      });
    this.gas = pool(MOST.gas, gasShape(), (i) => gasLook(this.time, i * 7.7));
    for (const { mesh } of this.gas) mesh.renderOrder = 6;
    this.basins = pool(MOST.basin, new THREE.CircleGeometry(0.62, 36).rotateX(-Math.PI / 2), () =>
      basinLook(this.time),
    );
    this.mirrors = pool(MOST.mirror, mirrorShape(), () => mirrorLook(this.time));
    this.souls = pool(MIRROR.souls, soulShape(), () => soulLook(this.time));
    this.souls.forEach((s, i) => {
      s.u.uSeed.value = i * 1.9;
      s.mesh.renderOrder = 8;
    });
    this.group.add(this.parts, this.circles.group);
    this.group.name = 'marvels';
  }

  private add(model: string): THREE.Mesh | null {
    if (!this.library.has(model)) return null;
    const mesh = new THREE.Mesh(this.library.get(model).geometry, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    this.parts.add(mesh);
    return mesh;
  }

  private place(realm: Realm): void {
    this.shown = realm;
    this.parts.clear();
    this.list = realm.marvels.list.map((marvel) => {
      const { kind, x, z, turn, bud, bird } = marvel.spot;
      const s: Shown = { marvel, first: null, second: null, full: 1, open: 0 };
      if (kind === 'bud' && bud) {
        s.first = this.add(`jungleBud${NAMES[bud]}`);
        s.second = this.add(`jungleBloom${NAMES[bud]}`);
        for (const m of [s.first, s.second]) {
          m?.position.set(x, groundHeight(x, z), z);
          m?.rotation.set(0, turn * RAD, 0);
        }
      } else if (kind === 'gas' && bird) s.first = this.add(`${MARVEL_PROPS.gas}Bird`);
      s.full = marvel.phase === 'rests' ? 0 : 1;
      return s;
    });
  }

  handle(e: SimEvent): void {
    if (e.type !== 'marvel') return;
    const s = this.list.find((o) => o.marvel.spot.id === e.marvel);
    if (s && (e.what === 'enters' || e.what === 'leaves' || e.what === 'dips')) s.open = 1;
  }

  update(world: World, dt: number): void {
    const { realm, player: p } = world;
    this.group.visible = realm !== null;
    const goal = p.beyond > 0 ? 1 : 0;
    this.beyond += (goal - this.beyond) * Math.min(1, dt * (goal ? 5 : 7));
    if (this.beyond < 0.002) this.beyond = 0;
    if (!realm) return;
    if (this.shown !== realm) this.place(realm);
    this.time.value += dt;
    this.ice.begin();
    this.circles.begin(dt);
    let [gas, basin, mirror] = [0, 0, 0];
    for (const s of this.list) {
      const { x, z, kind, r } = s.marvel.spot;
      const seen = Math.abs(x - p.x) < SEEN + r && Math.abs(z - p.z) < SEEN * 0.8 + r;
      if (s.first) s.first.visible = seen;
      if (s.second) s.second.visible = seen;
      s.open = Math.max(0, s.open - dt * 1.5);
      if (!seen) continue;
      if (kind === 'gas') this.stepGas(s, gas < MOST.gas ? this.gas[gas++] : null, world, dt);
      else if (kind === 'ice') this.stepIce(s);
      else if (kind === 'bud') this.stepBud(s);
      else if (kind === 'basin' && basin < MOST.basin) this.stepBasin(s, this.basins[basin++], dt);
      else if (kind === 'mirror' && mirror < MOST.mirror) this.stepMirror(s, this.mirrors[mirror++], dt);
    }
    this.ice.end();
    for (let i = gas; i < MOST.gas; i++) this.gas[i].mesh.visible = false;
    for (let i = basin; i < MOST.basin; i++) this.basins[i].mesh.visible = false;
    for (let i = mirror; i < MOST.mirror; i++) this.mirrors[i].mesh.visible = false;
    const { souls } = realm.marvels;
    if (this.beyond > 0.01) {
      this.circles.show(CIRCLE.halo, p.x, p.z, 2.6, 0x7fa0ff, 0.34 * this.beyond);
      for (const s of souls)
        if (!s.found) this.circles.show(CIRCLE.halo, s.x, s.z, 1.7, 0x6f9cff, 0.5 * this.beyond);
    }
    this.circles.end();
    this.souls.forEach(({ mesh, u }, i) => {
      const soul = souls[i];
      mesh.visible = !!soul && !soul.found && this.beyond > 0.01;
      if (!mesh.visible || !soul) return;
      mesh.position.set(
        soul.x,
        groundHeight(soul.x, soul.z) + 0.85 + Math.sin(this.time.value * 1.7 + i) * 0.12,
        soul.z,
      );
      mesh.scale.setScalar(1.15);
      u.uPower.value = this.beyond;
    });
  }

  private stepGas(s: Shown, surface: Surface | null, world: World, dt: number): void {
    const { phase, t, spot } = s.marvel;
    const { x, z, r, bird = [x, z] } = spot;
    const lit = phase === 'warns' ? 1 : 0;
    s.full += ((phase === 'rests' ? 0 : 1) - s.full) * Math.min(1, dt * (phase === 'rests' ? 9 : 0.9));
    if (surface) {
      const { mesh, u } = surface;
      mesh.visible = s.full > 0.01;
      mesh.position.set(x, groundHeight(x, z), z);
      mesh.scale.set(r * 1.12, 1, r * 1.12);
      u.uFull.value = s.full;
      u.uLit.value = lit * smoothstep(0, 0.35, t);
    }
    if (!s.first) return;
    // The bird: calm as long as the air is good, and out of itself when somebody walks into the gas.
    const { player: p } = world;
    const now = this.time.value + x;
    const inside = phase !== 'rests' && Math.hypot(p.x - x, p.z - z) < r + 1.2;
    const wild = lit || inside ? 1 : 0;
    s.open = Math.max(s.open, wild * 0.5);
    const hop = Math.abs(Math.sin(now * (wild ? 13 : 2.3))) * (wild ? 0.075 : 0.012);
    const side = Math.sin(now * (wild ? 7.1 : 0.7)) * (wild ? 0.07 : 0.045);
    const turn = spot.turn * RAD;
    const [ox, oz] = [PERCH.x + side, PERCH.z];
    s.first.position.set(
      bird[0] + ox * Math.cos(turn) + oz * Math.sin(turn),
      groundHeight(bird[0], bird[1]) + PERCH.y + hop,
      bird[1] - ox * Math.sin(turn) + oz * Math.cos(turn),
    );
    const looks = Math.sign(Math.sin(now * 0.9)) * 0.7 + Math.sin(now * 3.1) * 0.12;
    s.first.rotation.set(
      wild ? Math.sin(now * 21) * 0.3 : Math.max(0, Math.sin(now * 1.3) - 0.8) * 2,
      turn + looks + (wild ? Math.sin(now * 6) * 1.6 : 0),
      wild ? Math.sin(now * 27) * 0.35 : 0,
    );
    // Seen from so far above, it may be a little larger than life.
    s.first.scale.setScalar(1.3);
  }

  private stepIce({ marvel }: Shown): void {
    const { phase, t, spot } = marvel;
    const patch = this.ice.put(spot.x, spot.z, spot.r * 1.04, spot.r * 1.04, 0, (spot.x * 3.1 + spot.z) % 50);
    if (!patch) return;
    const { u } = patch;
    u.uT.value =
      phase === 'warns'
        ? smoothstep(0, THIN_ICE.cracks * 0.8, t)
        : phase === 'acts'
          ? 1
          : phase === 'rests'
            ? 1
            : 0;
    u.uA.value = phase === 'acts' ? smoothstep(0, 1.1, t) : phase === 'rests' ? 1 : 0;
    u.uB.value = phase === 'rests' ? clamp(t / THIN_ICE.closes, 0.002, 1) : 0;
  }

  private stepBud({ marvel, first, second }: Shown): void {
    if (!first || !second) return;
    const { phase, t, spot, spent } = marvel;
    const kind = spot.bud ?? 'thorns';
    const now = this.time.value * 1.4 + spot.x;
    const open = phase === 'acts';
    if (open && kind === 'nectar') {
      // Its light ends where it stops to heal.
      const left = Math.min(1, (BUD.nectar.lasts - t) / 1.5) * Math.min(1, t * 3);
      this.circles.show(CIRCLE.halo, spot.x, spot.z, BUD.nectar.radius, 0xffb84a, 0.4 * left);
      this.circles.show(
        CIRCLE.ring,
        spot.x,
        spot.z,
        BUD.nectar.radius,
        0xffb84a,
        0.4 * left,
        1 - t / BUD.nectar.lasts,
      );
    }
    first.visible = !open;
    second.visible = open;
    if (open) {
      // It bursts open, a little too far, and then it breathes.
      const k = Math.min(1, t / 0.34);
      const grown = 1 - (1 - k) ** 3 + Math.sin(k * Math.PI) * 0.22;
      const fades = smoothstep(BUD[kind].lasts, BUD[kind].lasts - 0.6, t);
      const jolt = kind === 'thorns' ? Math.max(0, marvel.next / BUD.thorns.every - 0.6) * 0.16 : 0;
      const size = (0.55 + 0.75 * grown) * (0.6 + 0.4 * fades);
      second.scale.set(size * (1 + jolt), size * (1 - jolt + Math.sin(now * 2) * 0.02), size * (1 + jolt));
      return;
    }
    if (phase === 'warns') {
      // It drinks and swells.
      const k = t / BUD.opens;
      const beat = Math.sin(t * 26) * 0.05 * k;
      first.scale.set(1.15 + k * 0.3 + beat, 1.15 + k * 0.12 - beat, 1.15 + k * 0.3 + beat);
      return;
    }
    const grown =
      phase === 'rests' ? (spent ? 0.42 : 0.42 + 0.58 * smoothstep(0, 1, t / BUD[kind].rests)) : 1;
    const breath = 1 + Math.sin(now) * 0.025 * grown;
    first.scale.set(1.15 * grown * breath, 1.15 * grown * (2 - breath), 1.15 * grown * breath);
  }

  private stepBasin(s: Shown, { mesh, u }: Surface, dt: number): void {
    const { phase, t, spot } = s.marvel;
    const goal = phase === 'rests' ? smoothstep(BASIN.rests * 0.75, BASIN.rests, t) * 0.8 : 1;
    s.full += (goal - s.full) * Math.min(1, dt * 1.6);
    mesh.visible = true;
    mesh.position.set(spot.x, groundHeight(spot.x, spot.z) + BASIN_TOP, spot.z);
    u.uHot.value = s.full;
  }

  private stepMirror(s: Shown, { mesh, u }: Surface, dt: number): void {
    const { phase, spot } = s.marvel;
    s.full += ((phase === 'rests' ? 0 : 1) - s.full) * Math.min(1, dt * 2);
    mesh.visible = true;
    const a = spot.turn * RAD;
    mesh.position.set(spot.x, groundHeight(spot.x, spot.z), spot.z);
    mesh.position.x += Math.sin(a) * 0.012;
    mesh.position.z += Math.cos(a) * 0.012;
    mesh.rotation.y = a;
    u.uWake.value = s.full;
    u.uOpen.value = s.open;
  }
}
