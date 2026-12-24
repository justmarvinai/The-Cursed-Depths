import * as THREE from 'three';
import { UNQUIET } from '../../content/unquietOne.ts';
import { clamp, damp, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import { UnquietOne } from '../../sim/entities/unquietOne.ts';
import type { SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { type EnemyActor, EnemyLook } from './enemyLook.ts';
import type { HumanInput } from './humanAnimator.ts';
import { HumanEnemyActor } from './humanEnemy.ts';
import { smoothTime, type WeaponSample } from './placement.ts';
import { both, SpiritBody } from './spiritBody.ts';

/** Seconds until the lamplighter lies on the floor. */
const FALLS = 2.3;
/** The light at the end of his pole, in metres along it. */
const LAMP = new THREE.Vector3(0, 1.22, 0.16);
const step = smoothstep;

/** The lamplighter. Lene's father, or what is left of him. */
class LampActor extends HumanEnemyActor {
  /** Where the light of his pole is. */
  readonly lamp = new THREE.Vector3();
  /** Seconds since it has left him. Negative while it is still inside. */
  empty = -1;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    super('unquietOne', library, detail);
  }

  protected override direct(e: Enemy, t: number, i: HumanInput): void {
    const husk = e instanceof UnquietOne ? e.husk : null;
    i.gliding = false;
    if (this.empty >= 0) {
      if (husk) {
        i.x = husk.x;
        i.z = husk.z;
        i.yaw = husk.facing;
      }
      i.vx = i.vz = i.tremble = 0;
      i.clip = 'husk';
      i.key = 'husk';
      i.fade = 0.12;
      i.phase = Math.min(1, this.empty / FALLS);
      return;
    }
    switch (e.state) {
      case 'idle':
        i.clip = 'watch';
        i.phase = (t / 1.9) % 2;
        break;
      case 'alert':
        i.clip = 'notice';
        i.phase = clamp(t / UNQUIET.intro, 0, 1);
        i.fade = 0.3;
        break;
      case 'attack':
        i.gliding = e.attack?.kind === 'charge' || e.attack?.kind === 'hop';
        break;
      case 'stagger':
        i.clip = e.staggerFor > 1.1 ? 'broken' : 'stagger';
        break;
    }
  }

  override update(e: Enemy, alpha: number, dt: number): void {
    super.update(e, alpha, dt);
    this.lamp.copy(LAMP).applyMatrix4(this.weapon.matrix);
    if (this.empty < 0) return;
    // Nothing that happens to the spirit happens to him any more.
    const { u } = this.look.material;
    u.uFlash.value = u.uCharge.value = u.uDissolve.value = u.uFrost.value = 0;
    u.uAura.value.setRGB(0, 0, 0);
    u.uGlow.value = Math.max(0, 1 - this.empty * 1.4);
  }
}

/** What the picture shows: somebody who is held by something, and later the thing itself. */
export type UnquietShape = 'body' | 'aloft' | 'dark';

/** The last boss. First two bodies that move as one, then only the one that nobody was meant to see. */
export class UnquietActor implements EnemyActor {
  readonly group = new THREE.Group();
  readonly look: EnemyLook;
  readonly lamp: LampActor;
  readonly spirit: SpiritBody;
  /** Strength of its light. */
  glow = 0;
  /** 0 to 1: how much of the spirit can be seen. */
  shown = 0;
  /** 0 to 1: strength of the light that it gathers. */
  power = 0;
  /** Developer page only. */
  shape: UnquietShape | null = null;
  private readonly claw: WeaponSample = { base: new THREE.Vector3(), tip: new THREE.Vector3() };
  private outside = false;
  private right = true;
  private lastAttack = '';

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.lamp = new LampActor(library, detail);
    this.look = new EnemyLook(detail);
    this.spirit = new SpiritBody(library, this.look);
    this.group.add(this.lamp.group, this.spirit.mesh);
  }

  get material(): SculptMaterial {
    return this.outside ? this.look.material : this.lamp.look.material;
  }

  get trail(): WeaponSample | undefined {
    return this.outside ? this.claw : this.lamp.trail;
  }

  begin(e: Enemy): void {
    this.lamp.empty = -1;
    this.lamp.begin(e);
    this.look.begin(e);
    this.look.material.u.uTint.value.setRGB(1.1, 1.05, 1.2);
    this.lamp.look.material.u.uTint.value.setRGB(1.15, 1.12, 1.1);
    this.spirit.reset();
    this.glow = this.shown = this.power = 0;
    this.outside = false;
  }

  hit(angle: number, yaw: number, power: number): void {
    if (this.outside) {
      this.look.hit();
      this.spirit.hit(power * 0.05);
    } else this.lamp.hit(angle, yaw, power);
  }

  update(e: Enemy, alpha: number, dt: number): void {
    const boss = e instanceof UnquietOne ? e : null;
    const shape: UnquietShape =
      this.shape ?? (!boss?.husk ? 'body' : boss.phase === 1 || boss.ritual ? 'aloft' : 'dark');
    const outside = shape !== 'body';
    if (outside && !this.outside) {
      // It rises out of the shoulders of the man it leaves behind.
      this.spirit.reset();
      this.lamp.empty = 0;
    } else if (outside) this.lamp.empty += dt;
    this.outside = outside;
    this.lamp.update(e, alpha, dt);
    this.lamp.group.visible = this.shape === null || !outside;

    const t = smoothTime(e, alpha);
    const x = lerp(e.px, e.x, alpha);
    const z = lerp(e.pz, e.z, alpha);
    const yaw = lerpAngle(e.pfacing, e.facing, alpha);
    const { spirit, look } = this;
    const { u } = look.material;
    const phase = e.attackPhase(t);
    const busy = e.state === 'windup' || e.state === 'attack' || e.state === 'recover';
    const id = busy ? (e.attack?.id ?? '') : '';
    if (id !== this.lastAttack && id.startsWith('darkClaw')) this.right = !this.right;
    this.lastAttack = id;
    this.power += ((e.state === 'windup' ? phase : e.state === 'attack' ? 1 : 0) - this.power) * damp(14, dt);

    spirit.calm();
    let quick = busy ? (e.state === 'attack' ? 30 : 13) : 6;
    if (!outside) {
      quick = this.hold(e, t, id, phase, dt);
      spirit.size = 0.82;
    } else {
      const big = shape === 'aloft' ? 1.18 : 0.8;
      spirit.size += (big - spirit.size) * (this.shape ? 1 : damp(2.4, dt));
      if (shape === 'aloft') this.reign(e, t, id, phase, boss);
      else this.hunt(e, id, phase);
    }
    // In the borrowed body it hangs above his shoulders like somebody who holds a puppet.
    const back = outside ? 0 : 0.75;
    spirit.update(x - Math.sin(yaw) * back, z - Math.cos(yaw) * back, yaw, Math.hypot(e.vx, e.vz), quick, dt);
    look.update(e, t, dt);

    const veil = boss ? lerp(boss.pveil, boss.veil, alpha) : 0;
    const seen = outside ? 1 - veil : this.shown;
    if (outside) this.shown = Math.min(1, this.shown + dt * 1.2);
    u.uVeil.value = clamp(1 - Math.min(seen, this.shown), 0, 1);
    u.uSpectre.value = outside ? 0.25 : 1;
    u.uCharge.value *= outside ? 1 : 0;
    spirit.mesh.visible = this.shown > 0.01;
    spirit.mesh.castShadow = outside && u.uVeil.value < 0.4 && look.solid;
    const low = e.state === 'dead' ? Math.max(0, 1 - t / UNQUIET.outro) : 1;
    const strong = outside ? (shape === 'dark' ? 5 * seen : 20) : 9;
    this.glow = e.state === 'idle' ? 2 : (strong + this.power * 12) * low;
    if (outside) this.trace(id);
  }

  // ---- Still inside: only for a moment here and there somebody can see who is pulling

  private hold(e: Enemy, t: number, id: string, phase: number, dt: number): number {
    const { spirit } = this;
    let seen = 0;
    if (e.state === 'alert') {
      // It comes down from the ceiling, lays its hands on him, and is gone.
      seen = step(1.6, 2.7, t) * (1 - step(3.3, 4.1, t)) * 0.62;
      spirit.set({ up: lerp(3.4, 0.2, step(1.6, 2.9, t)), head: 34, chest: 26, pitch: 8 });
      spirit.set(both(12, 66, 40, 34), step(2.2, 2.9, t));
    } else if (e.state === 'dead') seen = 0;
    else if (id === 'bodyCleave' || id === 'bodySplinters' || id === 'spiritCry') {
      const lifts = step(0.15, 0.8, phase) * (1 - step(1, 1.3, phase));
      seen = lifts * (id === 'spiritCry' ? 0.8 : 0.42);
      spirit.set({ up: 0.3, head: 30, chest: 22 });
      spirit.set(both(26, 74, 34, 44));
      spirit.set({ up: 0.7, ...both(40, 120, 30, 60) }, lifts);
    } else {
      spirit.set({ up: 0.3, head: 30, chest: 22, ...both(20, 66, 40, 30) });
    }
    this.shown += (seen - this.shown) * damp(12, dt);
    return 9;
  }

  // ---- Above its tomb: a puppeteer

  private reign(e: Enemy, t: number, id: string, p: number, boss: UnquietOne | null): void {
    const { spirit } = this;
    spirit.goal.up += 1.35;
    const wind = step(0, 0.75, p) * (1 - step(0.95, 1.15, p));
    const blow = step(0.95, 1.15, p) * (1 - step(2, 2.8, p));
    switch (e.state) {
      case 'stagger': {
        // Its hold has broken: it lies on the floor like a heap of cloth and tries to get up.
        const up = step(e.staggerFor - 0.9, e.staggerFor, t);
        spirit.set({ up: -1.15, pitch: 34, chest: 30, head: 24, ...both(34, 40, 14, -30) }, 1 - up);
        if (t < 0.5) spirit.shiver(9 * (1 - t * 2));
        else if (up < 0.1) spirit.goal.chest += Math.sin(t * 5) * 5;
        return;
      }
      case 'dead': {
        // It gives up. First the arms, then the head, then there is only a light that goes out.
        const down = step(0.2, 2.2, t);
        spirit.shiver(5 * (1 - down));
        spirit.set(
          { up: -0.6, pitch: 4, chest: 20, head: 44, tail: 0, tilt: 0, ...both(0, 10, 10, 0) },
          down,
        );
        return;
      }
    }
    if (boss?.ritual) {
      // Every seal pulls it further down. It holds on with both hands.
      const set = boss.set / Math.max(1, boss.seats.length);
      const pull = Math.max(0, Math.sin(t * 2.2));
      spirit.set({ up: 1.9 - set * 1.5, pitch: -8, chest: -16, head: -14 + pull * 20, tilt: 0 });
      spirit.set(both(104 - pull * 26, 10, 20 + pull * 30, 20 + pull * 40));
      spirit.shiver(1.5 + set * 6);
      return;
    }
    switch (id) {
      case 'spiritEcho':
      case 'spiritEchoAgain':
        // Pulls somebody up by invisible strings, and lets him fall.
        spirit.set({ up: 2, chest: -8, head: 0, ...both(34, 96, 54, 50) }, wind);
        spirit.set({ up: 1.3, chest: 20, pitch: 10, head: -26, ...both(26, 30, 10, -40) }, blow);
        break;
      case 'spiritVolley': {
        const beat = Math.sin(clamp(p - 1, 0, 1) * Math.PI * 6);
        spirit.set({ chest: -10, ...both(96, 0, 44, -20) }, wind);
        spirit.set(
          {
            chest: 14,
            outR: 60,
            swingR: 60 + beat * 34,
            bendR: 14,
            handR: -20,
            outL: 60,
            swingL: 60 - beat * 34,
            bendL: 14,
            handL: -20,
          },
          blow,
        );
        break;
      }
      case 'spiritWell':
        // Kneads the air into a ball
        spirit.set({ chest: 12, head: -4, ...both(-6, 84, 40, 30) }, Math.max(wind, blow));
        if (p > 0.3 && p < 1.4) spirit.shiver(3);
        break;
      case 'spiritCry':
        this.cry(p);
        break;
    }
  }

  // ---- In the dark, close to the floor

  private hunt(e: Enemy, id: string, p: number): void {
    const { spirit } = this;
    spirit.goal.up = 0.1 + Math.sin(e.t * 1.5) * 0.05;
    spirit.goal.chest += 13;
    spirit.goal.pitch += 6;
    spirit.goal.head -= 20;
    spirit.set(both(24, 26, 44, -20), 0.7);
    const wind = step(0, 0.75, p) * (1 - step(0.95, 1.15, p));
    const blow = step(0.95, 1.2, p) * (1 - step(2.1, 2.9, p));
    const side = this.right ? 1 : -1;
    const [arm, other] = this.right ? ['R', 'L'] : ['L', 'R'];
    const one = (tag: string, out: number, swing: number, bend: number, hand: number): object => ({
      [`out${tag}`]: out,
      [`swing${tag}`]: swing,
      [`bend${tag}`]: bend,
      [`hand${tag}`]: hand,
    });
    switch (e.state) {
      case 'stagger': {
        const back = 1 - step(e.staggerFor * 0.6, e.staggerFor, e.t);
        spirit.set({ up: -0.5, pitch: -14, chest: -20, head: -30, ...both(70, 40, 90, 50) }, back);
        spirit.shiver(5 * back);
        return;
      }
      case 'dead':
        spirit.set({ up: -0.4, pitch: 10, chest: 30, head: 40, ...both(0, 10, 10, 0) });
        return;
    }
    switch (id) {
      case 'darkClaw':
      case 'darkClawAgain':
        spirit.set(
          {
            twist: -side * 34,
            chest: -4,
            head: -18,
            ...one(arm, 86, -20, 40, -30),
            ...one(other, 20, 60, 50, 10),
          },
          wind,
        );
        spirit.set(
          {
            twist: side * 38,
            chest: 30,
            head: -34,
            up: -0.1,
            ...one(arm, 14, 74, 6, -10),
            ...one(other, 50, -10, 30, 0),
          },
          blow,
        );
        break;
      case 'darkReap':
        spirit.set({ up: 0.7, chest: -16, head: -4, twist: -70, ...both(100, -14, 20, -30) }, wind);
        spirit.set(
          { up: -0.1, chest: 20, twist: lerp(-70, 290, step(0.98, 1.9, p)), ...both(66, 20, 4, 0) },
          blow,
        );
        if (p > 2) spirit.goal.twist = 0;
        break;
      case 'darkSink':
        spirit.set(
          { up: 0.9, chest: -12, ...both(110, 0, 10, 0) },
          step(0, 0.4, p) * (1 - step(0.5, 0.7, p)),
        );
        spirit.set({ up: -4.2, ...both(120, 0, 0, 0) }, step(0.55, 1, p));
        break;
      case 'darkRise':
        spirit.set({ up: -4.2 }, 1 - step(0, 0.3, p));
        spirit.set(
          { up: 1, chest: -20, head: 4, ...both(92, 60, 34, 30) },
          step(0.1, 0.5, p) * (1 - step(0.95, 1.1, p)),
        );
        spirit.set({ up: -0.2, pitch: 22, chest: 34, head: -36, ...both(6, 84, 4, -20) }, blow);
        break;
      case 'darkSnuff':
        spirit.set({ up: -0.3, pitch: 26, chest: 26, ...both(30, -20, 30, 0) }, wind);
        if (p >= 1 && p < 2) {
          spirit.goal.up = 0.4 + Math.sin((p - 1) * Math.PI) * 2.4;
          spirit.set(both(70, 80, 20, 20));
        }
        spirit.set(
          { up: -0.5, pitch: 34, chest: 34, ...both(10, 60, 10, -30) },
          step(1.9, 2.05, p) * (1 - step(2.4, 3, p)),
        );
        break;
      case 'darkWisps':
        spirit.set({ chest: 24, ...both(-4, 70, 60, 40) }, wind);
        spirit.set({ up: 0.5, chest: -14, head: -14, ...both(74, 20, 10, -40) }, blow);
        break;
      case 'darkTear':
        spirit.set({ up: 0.9, chest: -14, head: 20, ...both(60, 130, 20, 20) }, wind);
        spirit.set({ up: -0.5, pitch: 26, chest: 36, head: -20, ...both(30, 54, 4, -30) }, blow);
        break;
      case 'spiritWell':
        spirit.set({ chest: 12, head: -4, ...both(-6, 84, 40, 30) }, Math.max(wind, blow));
        break;
      case 'spiritCry':
        this.cry(p);
        break;
    }
  }

  private cry(p: number): void {
    const { spirit } = this;
    const wind = step(0, 0.7, p) * (1 - step(0.95, 1.1, p));
    const loud = step(0.95, 1.1, p) * (1 - step(1.9, 2.6, p));
    spirit.set({ chest: 30, head: 36, ...both(0, 60, 70, 40) }, wind);
    spirit.set({ up: spirit.goal.up + 0.6, pitch: -12, chest: -24, head: -30, ...both(96, 4, 6, -30) }, loud);
    if (loud > 0.3) spirit.shiver(5);
  }

  /** The claws leave an arc only while they can hurt somebody. */
  private trace(id: string): void {
    const { claws, wrists } = this.spirit;
    const n = id === 'darkRise' || this.right ? 0 : 1;
    this.claw.base.copy(wrists[n]);
    this.claw.tip.copy(claws[n]).sub(wrists[n]).multiplyScalar(1.5).add(wrists[n]);
  }
}
