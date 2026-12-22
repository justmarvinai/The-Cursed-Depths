import * as THREE from 'three';
import type { RoomTemplate } from '../../content/rooms.ts';
import { noise3 } from '../../shared/noise.ts';
import type { Quality } from '../quality.ts';

const FLAME = new THREE.Color(1, 0.53, 0.2);
const CURSE = new THREE.Color(0.52, 0.16, 1);

export interface LightSource {
  position: THREE.Vector3;
  color: THREE.Color;
  /** Rough reach in metres, used by dust and mist. */
  reach: number;
  strength: number;
  flicker: number;
  kind: 'lantern' | 'crystal';
}

interface EffectLight {
  light: THREE.PointLight;
  left: number;
  time: number;
  power: number;
}

/**
 * All lights of a room. Their number never changes during play: adding or removing one would
 * force the graphics card to rebuild every material and freeze the game for a moment.
 */
export class RoomLights {
  readonly group = new THREE.Group();
  readonly sources: LightSource[] = [];
  readonly hero = new THREE.PointLight(0xffc896, 15, 9, 1.7);
  private readonly lamps: { light: THREE.Light; base: number; source: LightSource; seed: number }[] = [];
  private readonly effects: EffectLight[] = [];
  private readonly lampShadows: THREE.SpotLight[] = [];
  private turn = 0;

  constructor(template: RoomTemplate, quality: Quality) {
    this.group.add(new THREE.HemisphereLight(0x5f74ad, 0x2a1c14, 0.85));
    const key = new THREE.DirectionalLight(0x8fa8e6, 0.95);
    key.position.set(-6, 17, 6.5);
    key.target.position.set(0, 0, 0);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(quality.sunShadow);
    Object.assign(key.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 2, far: 34 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.035;
    key.shadow.radius = 3;
    this.group.add(key, key.target);

    let shadows = quality.shadowLamps;
    template.lights.forEach((l, i) => {
      const lantern = l.kind === 'lantern';
      const position = new THREE.Vector3(l.x, l.y, l.z);
      const source: LightSource = {
        position,
        color: lantern ? FLAME : CURSE,
        reach: lantern ? 6.5 : 4,
        strength: l.strength,
        flicker: 1,
        kind: l.kind,
      };
      this.sources.push(source);
      const seed = i * 17.3;
      if (lantern && l.shadow && shadows > 0) {
        shadows--;
        const spot = new THREE.SpotLight(FLAME, 1, 17, 1.32, 0.9, 1.65);
        spot.position.set(l.x * 0.985, l.y + 0.1, l.z + 0.12);
        // Lanterns hang on walls: aim into the room.
        spot.target.position.set(l.x * 0.6, 0, l.z < -4 ? l.z + 4.5 : l.z * 0.55);
        spot.castShadow = true;
        spot.shadow.mapSize.setScalar(quality.lampShadow);
        spot.shadow.camera.near = 0.3;
        spot.shadow.camera.far = 17;
        spot.shadow.bias = -0.0015;
        spot.shadow.normalBias = 0.04;
        spot.shadow.radius = 4;
        spot.shadow.autoUpdate = false;
        spot.shadow.needsUpdate = true;
        this.lampShadows.push(spot);
        this.group.add(spot, spot.target);
        this.lamps.push({ light: spot, base: 36 * l.strength, source, seed });
        const fill = new THREE.PointLight(FLAME, 1, 5, 1.7);
        fill.position.copy(position);
        this.group.add(fill);
        this.lamps.push({ light: fill, base: 9 * l.strength, source, seed });
      } else {
        const point = new THREE.PointLight(source.color, 1, lantern ? 14 : 8, 1.7);
        point.position.set(l.x, l.y + (lantern ? 0 : 0.2), l.z + (lantern ? 0.25 : 0));
        this.group.add(point);
        this.lamps.push({ light: point, base: (lantern ? 24 : 15) * l.strength, source, seed });
      }
    });
    this.group.add(this.hero);
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 6, 1.6);
      light.position.set(0, -50, 0);
      this.group.add(light);
      this.effects.push({ light, left: 0, time: 1, power: 0 });
    }
  }

  /** A short burst of light, for example when steel hits steel. */
  flash(x: number, y: number, z: number, color: number, power: number, time: number): void {
    const slot = this.effects.reduce((a, b) => (b.left / b.time < a.left / a.time ? b : a));
    slot.light.position.set(x, y, z);
    slot.light.color.setHex(color);
    slot.left = slot.time = time;
    slot.power = power;
  }

  /** Puts out all short flashes. */
  clear(): void {
    for (const e of this.effects) e.left = 0;
  }

  update(time: number, dt: number): void {
    // The lamps take turns: each frame redraws the shadows of only one of them.
    if (this.lampShadows.length > 0)
      this.lampShadows[this.turn++ % this.lampShadows.length].shadow.needsUpdate = true;
    for (const l of this.lamps) {
      const lantern = l.source.kind === 'lantern';
      const f = lantern
        ? 0.93 + noise3(time * 3.1, l.seed, 0) * 0.16 + noise3(time * 11, l.seed, 4) * 0.09
        : 0.88 + Math.sin(time * 1.6 + l.seed) * 0.16;
      l.source.flicker = f;
      l.light.intensity = l.base * f;
    }
    for (const e of this.effects) {
      e.left = Math.max(0, e.left - dt);
      const k = e.left / e.time;
      e.light.intensity = e.power * k * k;
    }
  }
}
