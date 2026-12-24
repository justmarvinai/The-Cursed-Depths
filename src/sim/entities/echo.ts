import type { Element } from '../../content/hazards.ts';
import { type EchoJob, UNQUIET } from '../../content/unquietOne.ts';
import { angleOf, clamp, dirX, dirZ, lerp } from '../../shared/math.ts';
import type { HitSource } from '../combat/hitSource.ts';
import type { HitBy } from '../core/events.ts';
import type { World } from '../world.ts';
import { Enemy } from './enemy.ts';
import type { UnquietOne } from './unquietOne.ts';

/** Nowhere, about to strike, striking, standing there, and on its way out. */
export type EchoMode = 'rest' | 'aim' | 'fall' | 'lies' | 'lift';

const { echo: ECHO, arena: ARENA, tomb: TOMB } = UNQUIET;

/** Somebody the hero has already beaten. They come back for one blow, and whoever hurts them hurts the spirit. */
export class Echo extends Enemy {
  readonly owner: UnquietOne;
  readonly job: EchoJob;
  mode: EchoMode = 'rest';
  /** Seconds in this mode, now and one step ago, and how many it will be. */
  since = 0;
  psince = 0;
  lasts = 0;
  /** Where it began and where it will stand after the blow. */
  readonly from = { x: 0, z: 0 };
  readonly to = { x: 0, z: 0 };

  constructor(world: World, id: number, owner: UnquietOne, job: EchoJob) {
    super(world, id, 'bossEcho', owner.x, owner.z, { floor: owner.floor });
    this.owner = owner;
    this.job = job;
    this.state = 'spawn';
  }

  override get targetable(): boolean {
    return this.mode === 'lies' && this.owner.state !== 'dead';
  }

  /** Nobody has to wait for it, and it calls nobody. */
  override get engaged(): boolean {
    return false;
  }

  /** Walks through everything until it stands. */
  override get bodiless(): boolean {
    return this.mode !== 'lies';
  }

  go(mode: EchoMode, lasts: number): void {
    this.mode = mode;
    this.since = this.psince = 0;
    this.lasts = lasts;
    this.state = mode === 'lies' ? 'recover' : 'spawn';
  }

  /** Comes back for one blow against the hero. */
  strike(world: World, damage: number): void {
    const p = world.player;
    const { x: cx, z: cz } = this.owner.tomb;
    const warn = ECHO.warn[this.job];
    const { spears } = world;
    /** A spot inside the chamber, next to the tomb and not on it. */
    const inside = (x: number, z: number, edge: number): { x: number; z: number } => {
      const angle = angleOf(x - cx, z - cz);
      const r = clamp(Math.hypot(x - cx, z - cz), TOMB, ARENA - edge);
      return { x: cx + dirX(angle) * r, z: cz + dirZ(angle) * r };
    };
    const ahead = { x: p.x + p.vx * 0.25, z: p.z + p.vz * 0.25 };
    switch (this.job) {
      case 'foreman': {
        const { radius, ring, wait, softer } = ECHO.foreman;
        const at = inside(ahead.x, ahead.z, 1.2);
        spears.call(world, { kind: 'spot', ...at, radius }, warn, damage, true, 'shadow');
        spears.call(
          world,
          { kind: 'ring', ...at, from: radius, to: ring },
          warn + wait,
          damage * softer,
          false,
          'shadow',
        );
        const angle = angleOf(at.x - this.owner.x, at.z - this.owner.z);
        this.stand(at.x - dirX(angle) * 4, at.z - dirZ(angle) * 4, at, angle);
        break;
      }
      case 'warden': {
        const { half, back } = ECHO.warden;
        // From the far side, through the hero, to the other wall.
        const angle = world.aiRng.range(-0.5, 0.5) + angleOf(ahead.x - cx, ahead.z - cz) + Math.PI / 2;
        const start = inside(ahead.x - dirX(angle) * back, ahead.z - dirZ(angle) * back, 0.9);
        const along = angleOf(ahead.x - start.x, ahead.z - start.z);
        let far = Math.hypot(ahead.x - start.x, ahead.z - start.z);
        while (
          far < 18 &&
          Math.hypot(start.x + dirX(along) * far - cx, start.z + dirZ(along) * far - cz) < ARENA - 1.1
        )
          far += 0.25;
        const end = { x: start.x + dirX(along) * far, z: start.z + dirZ(along) * far };
        spears.call(
          world,
          { kind: 'lane', ...start, angle: along, length: far, half },
          warn,
          damage,
          true,
          'shadow',
        );
        this.stand(start.x, start.z, end, along);
        break;
      }
      case 'hand': {
        const at = inside(ahead.x, ahead.z, 1.2);
        spears.call(world, { kind: 'spot', ...at, radius: ECHO.hand.radius }, warn, damage, true, 'shadow');
        this.stand(at.x, at.z, at, angleOf(at.x - cx, at.z - cz));
        break;
      }
      case 'root': {
        const { half, from, lanes, apart } = ECHO.root;
        const aim = angleOf(ahead.x - cx, ahead.z - cz);
        for (let i = 0; i < lanes; i++) {
          const angle = aim + (i - (lanes - 1) / 2) * apart;
          spears.call(
            world,
            {
              kind: 'lane',
              x: cx + dirX(angle) * from,
              z: cz + dirZ(angle) * from,
              angle,
              length: ARENA - from,
              half,
            },
            warn,
            damage,
            true,
            'shadow',
          );
        }
        const r = clamp(Math.hypot(ahead.x - cx, ahead.z - cz), 4.4, ARENA - 1.6);
        const at = { x: cx + dirX(aim) * r, z: cz + dirZ(aim) * r };
        this.stand(at.x, at.z, at, aim);
        break;
      }
    }
    this.go('aim', warn);
    world.emit({
      type: 'echo',
      echo: this.id,
      job: this.job,
      x: this.to.x,
      z: this.to.z,
      phase: 'aim',
      duration: warn,
    });
  }

  private stand(x: number, z: number, to: { x: number; z: number }, facing: number): void {
    Object.assign(this.from, { x, z });
    Object.assign(this.to, to);
    this.x = this.px = x;
    this.z = this.pz = z;
    this.facing = this.pfacing = facing;
    this.health = this.maxHealth;
  }

  /** It has nothing more to say. */
  leave(): void {
    if (this.mode !== 'rest' && this.mode !== 'lift') this.go('lift', ECHO.fades);
  }

  override step(world: World, dt: number): void {
    this.px = this.x;
    this.pz = this.z;
    this.psince = this.since;
    this.pt = this.t;
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.t += dt;
    this.since += dt;
    this.embersLeft -= dt;
    if (this.embersLeft <= 0) this.embers = 0;
    this.status.step(world, this, dt);
    const { x, z } = this.to;
    switch (this.mode) {
      case 'aim':
        // The blow falls together with the ground that breaks open.
        if (this.since >= this.lasts - ECHO.falls) this.go('fall', ECHO.falls);
        break;
      case 'fall': {
        const u = Math.min(1, this.since / this.lasts);
        this.x = lerp(this.from.x, x, u);
        this.z = lerp(this.from.z, z, u);
        if (u < 1) break;
        const stays = ECHO.stays[this.job];
        this.go('lies', stays);
        world.emit({ type: 'echo', echo: this.id, job: this.job, x, z, phase: 'land', duration: stays });
        break;
      }
      case 'lies':
        if (this.since >= this.lasts) this.leave();
        break;
      case 'lift':
        if (this.since >= this.lasts) this.go('rest', 0);
        break;
    }
  }

  override takeHit(
    world: World,
    amount: number,
    crit: boolean,
    source: HitSource,
    angle: number,
    by: HitBy = 'player',
    element: Element | null = null,
  ): boolean {
    if (!this.targetable) return false;
    const mine = this.health;
    // It never dies like others do: the spirit decides what happens to it.
    this.health = 1e7;
    const landed = super.takeHit(
      world,
      amount,
      crit,
      { ...source, poise: 0, knockback: 0 },
      angle,
      by,
      element,
    );
    // It carries a small part of the spirit and nothing more, however hard the blow is.
    const share = this.maxHealth / (ECHO.health * this.owner.maxHealth);
    const lost = Math.min(1e7 - this.health, Math.max(0, mine) / share);
    this.health = mine - lost * share;
    if (this.health < 1) this.health = 0;
    if (lost > 0) this.owner.hurt(world, lost, this, angle);
    return landed;
  }
}
