import * as THREE from 'three';
import { clamp, dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { groundHeight } from '../scene/ground.ts';
import { type Emitter, ICE, type Rgb, r } from './emitter.ts';
import type { FrostEffects } from './frostEffects.ts';
import { MARK } from './groundMarks.ts';

/** Spikes that can stand at the same time. */
const COUNT = 48;
const RISE = 0.09;
const STANDS = 0.34;
const SINKS = 0.42;
const EMBER: Rgb = [4.2, 1.5, 0.35];

interface Spike {
  t: number;
  wait: number;
  x: number;
  z: number;
  height: number;
  width: number;
  lean: number;
  turn: number;
}

/** A crystal with six sides and a crooked point. */
function crystal(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.62, 1, 0.72, 6, 1);
  g.translate(0, 0.36, 0);
  const tip = new THREE.ConeGeometry(0.62, 0.28, 6, 1);
  tip.translate(0, 0.86, 0);
  const parts = [g.toNonIndexed(), tip.toNonIndexed()];
  const position = new Float32Array(parts.flatMap((p) => Array.from(p.getAttribute('position').array)));
  for (let i = 0; i < position.length; i += 3) if (position[i + 1] > 0.99) position[i] += 0.12;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.computeVertexNormals();
  return out;
}

/** What the unique pieces of the caverns do: ice for the hero instead of against them. */
export class PowerEffects {
  readonly spikes: THREE.InstancedMesh;
  private readonly list: Spike[] = [];
  private readonly fx: Emitter;
  private readonly frost: FrostEffects;
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly place = new THREE.Matrix4();

  constructor(fx: Emitter, frost: FrostEffects) {
    this.fx = fx;
    this.frost = frost;
    const look = new THREE.MeshStandardMaterial({
      color: 0x9fd8f4,
      emissive: 0x1d6fae,
      emissiveIntensity: 0.75,
      roughness: 0.16,
      metalness: 0.05,
      flatShading: true,
    });
    this.spikes = new THREE.InstancedMesh(crystal(), look, COUNT);
    this.spikes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.spikes.frustumCulled = false;
    this.spikes.count = 0;
  }

  clear(): void {
    this.list.length = this.spikes.count = 0;
  }

  handle(e: SimEvent): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'quake':
        if (!e.ice) return;
        this.grow(e.x, e.z, e.radius * 0.62, 7);
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.15, 0.32, 0x9fdcff, { power: 1.2 });
        marks.add(MARK.ice, e.x, e.z, e.radius, 1.6, 0x9fdcff, { power: 0.8 });
        fx.sparks(e.x, 0.3, e.z, 0, 3.1, 12, 7, ICE);
        fx.chunks(fx.ice, e.x, 0.3, e.z, r(0, 6), 5, 4, 0.8);
        this.frost.puff(e.x, 0.15, e.z, 5, e.radius * 0.5);
        lights.flash(e.x, 0.9, e.z, 0x80d0ff, 18, 0.22);
        camera.shake(0.24);
        break;
      case 'heartbeat': {
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.12, 0.5, 0xa8e4ff, { power: 2.2 });
        marks.add(MARK.ring, e.x, e.z, e.radius * 0.7, 0.32, 0xffffff, { power: 1.3 });
        marks.add(MARK.ice, e.x, e.z, e.radius, 2.2, 0x9fdcff, { power: 0.9 });
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const [sin, cos] = [dirX(a), dirZ(a)];
          fx.gust(e.x + sin * 0.6, r(0.2, 1), e.z + cos * 0.6, sin, cos, r(7, 10), ICE);
          this.grow(e.x + sin * e.radius * 0.86, e.z + cos * e.radius * 0.86, 0.25, 1, 0.12);
        }
        fx.flare(e.x, 1.25, e.z, 1.3, [0.7, 1.8, 2.8], 0.22, 0.8);
        this.frost.puff(e.x, 0.2, e.z, 16, e.radius * 0.6);
        lights.flash(e.x, 1.4, e.z, 0x70ccff, 44, 0.5);
        camera.shake(0.32);
        break;
      }
      case 'emberRing':
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.12, 0.5, 0xffb050, { power: 2 });
        marks.add(MARK.ash, e.x, e.z, e.radius * 0.8, 6, 0x120a06);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const far = e.radius * r(0.45, 0.8);
          fx.flame(e.x + dirX(a) * far, 0.2, e.z + dirZ(a) * far, r(0.5, 0.8), EMBER, 2.2);
        }
        fx.motes(e.x, 0.3, e.z, 46, 1.6, 2.6, EMBER, 1.3, 0.05);
        lights.flash(e.x, 1.4, e.z, 0xff9030, 42, 0.55);
        camera.shake(0.22);
        break;
      case 'plateBreaks':
        fx.flare(e.x, 1.25, e.z, 0.9, [0.8, 1.8, 2.6], 0.12, 0.8);
        fx.chunks(fx.ice, e.x, 1.3, e.z, e.angle, 10, 4.6, 0.8);
        fx.sparks(e.x, 1.3, e.z, e.angle + Math.PI, 1.8, 24, 8, ICE);
        marks.add(MARK.ring, e.x, e.z, 1.9, 0.38, 0x9fdcff, { power: 1.4 });
        lights.flash(e.x, 1.4, e.z, 0x80d0ff, 22, 0.25);
        break;
      case 'plateGrows':
        fx.motes(e.x, 0.9, e.z, 18, 0.5, 0.7, ICE, 0.9, 0.05);
        marks.add(MARK.ring, e.x, e.z, 1.2, 0.5, 0x9fdcff, { power: 0.8 });
        break;
      default:
        break;
    }
  }

  private grow(x: number, z: number, radius: number, count: number, wait = 0): void {
    for (let i = 0; i < count; i++) {
      if (this.list.length >= COUNT) this.list.shift();
      const a = i === 0 ? 0 : (i / Math.max(1, count - 1)) * Math.PI * 2 + r(-0.3, 0.3);
      const far = i === 0 ? 0 : radius * r(0.7, 1.1);
      this.list.push({
        t: 0,
        wait,
        x: x + dirX(a) * far,
        z: z + dirZ(a) * far,
        height: i === 0 ? r(1.15, 1.45) : r(0.5, 0.95),
        width: i === 0 ? 0.19 : r(0.08, 0.14),
        lean: i === 0 ? 0.08 : r(0.2, 0.5),
        turn: a,
      });
    }
  }

  update(dt: number): void {
    const { list, spikes } = this;
    if (list.length === 0 && spikes.count === 0) return;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (s.wait > 0) {
        s.wait -= dt;
        continue;
      }
      s.t += dt;
      if (s.t > RISE + STANDS + SINKS) {
        list.splice(i, 1);
        continue;
      }
      const up = clamp(s.t / RISE, 0, 1);
      const down = clamp((s.t - RISE - STANDS) / SINKS, 0, 1);
      const high = (1 - (1 - up) ** 3) * (1 - down * down);
      this.axis.set(dirZ(s.turn), 0, -dirX(s.turn));
      this.turn.setFromAxisAngle(this.axis, s.lean);
      this.at.set(s.x, groundHeight(s.x, s.z) - 0.06, s.z);
      this.size.set(s.width * (1 - down * 0.5), Math.max(0.001, s.height * high), s.width * (1 - down * 0.5));
      spikes.setMatrixAt(n++, this.place.compose(this.at, this.turn, this.size));
    }
    spikes.count = n;
    if (n > 0) spikes.instanceMatrix.needsUpdate = true;
  }
}
