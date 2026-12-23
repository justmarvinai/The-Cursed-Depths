import { enemyDamageScale, enemyHealthScale, PLAYER } from '../../content/balance.ts';
import { NOVA, VENT, WEB } from '../../content/frost.ts';
import { POWERS } from '../../content/items/uniques.ts';
import type { GameMap } from '../../content/map.ts';
import { angleOf, dirX, dirZ } from '../../shared/math.ts';
import { hazardHit } from '../combat/hitSource.ts';
import type { World } from '../world.ts';

export interface Vent {
  id: number;
  x: number;
  z: number;
  angle: number;
  state: 'rest' | 'warn' | 'blow';
  t: number;
}

export interface Web {
  id: number;
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  /** Seconds until it lands. */
  wait: number;
  left: number;
}

/** A body full of ice that is about to burst. */
export interface Nova {
  id: number;
  x: number;
  z: number;
  wait: number;
  radius: number;
  chill: number;
  /** Ice that somebody lets grow out of the ground. It only hurts the hero, and this much. */
  damage: number | null;
  /** Made by the hero: it hurts only enemies. */
  own?: boolean;
}

/** Air that carries everybody along who has no grip. */
export interface Wind {
  angle: number;
  speed: number;
  left: number;
}

/** Ice that covers the floor only for a while. */
export interface Sheet {
  x: number;
  z: number;
  radius: number;
  left: number;
}

/** Further away than this, vents are quiet. */
const HEARD = 22;
/** Something this close in front of the wind keeps it away. */
const LEE = 3.2;

/** Everything cold that is not alive: vents, webs, bursting ice and frozen ground. */
export class Cold {
  readonly vents: Vent[];
  readonly webs: Web[] = [];
  readonly novas: Nova[] = [];
  readonly sheets: Sheet[] = [];
  readonly wind: Wind = { angle: 0, speed: 0, left: 0 };
  /** Snow that covers the ice of a hall: middle and half size. Nobody slides on it. */
  snow: readonly [number, number, number, number] | null = null;
  private nextId = 1;

  constructor(map: GameMap) {
    this.vents = (map.traps?.vents ?? []).map(([x, z, turn], id) => ({
      id,
      x,
      z,
      angle: (turn * Math.PI) / 180,
      state: 'rest',
      // Never all at once.
      t: 0.8 + ((id * 0.77) % 2.4),
    }));
  }

  clear(): void {
    this.webs.length = this.novas.length = this.sheets.length = 0;
    this.wind.left = 0;
  }

  slippery(x: number, z: number): boolean {
    for (const s of this.sheets) if (Math.hypot(x - s.x, z - s.z) < s.radius) return true;
    return false;
  }

  /** Is the ice hidden under snow here? */
  snowed(x: number, z: number): boolean {
    return (
      this.snow !== null &&
      Math.hypot((x - this.snow[0]) / this.snow[2], (z - this.snow[1]) / this.snow[3]) < 1
    );
  }

  webbed(x: number, z: number): boolean {
    for (const w of this.webs) if (w.wait <= 0 && Math.hypot(x - w.x, z - w.z) < WEB.radius) return true;
    return false;
  }

  /** The floor freezes here. */
  freeze(world: World, x: number, z: number, radius: number, seconds: number): void {
    this.sheets.push({ x, z, radius, left: seconds });
    world.emit({ type: 'sheet', x, z, radius, duration: seconds });
  }

  throwWeb(world: World, fromX: number, fromZ: number, x: number, z: number): void {
    const web: Web = { id: this.nextId++, x, z, fromX, fromZ, wait: WEB.flight, left: WEB.lasts };
    this.webs.push(web);
    world.emit({ type: 'web', web: web.id, x, z, fromX, fromZ, radius: WEB.radius, duration: WEB.flight });
  }

  /** Somebody full of ice has died here. */
  burst(world: World, x: number, z: number): void {
    this.swell(world, x, z, { wait: NOVA.wait, radius: NOVA.radius, chill: NOVA.chill, damage: null });
  }

  /** The hero's gloves let the dead burst. It hurts only enemies, so nobody has to be warned. */
  snap(x: number, z: number): void {
    const { wait, radius } = POWERS.pale;
    this.novas.push({ id: this.nextId++, x, z, wait, radius, chill: 0, damage: null, own: true });
  }

  /** Spikes grow out of the ground here. */
  erupt(world: World, x: number, z: number, load: Omit<Nova, 'id' | 'x' | 'z'>): void {
    this.swell(world, x, z, load);
  }

  private swell(world: World, x: number, z: number, load: Omit<Nova, 'id' | 'x' | 'z'>): void {
    const nova: Nova = { id: this.nextId++, x, z, ...load };
    this.novas.push(nova);
    const { id, radius, wait: duration } = nova;
    world.emit({ type: 'iceWarn', nova: id, x, z, radius, duration, spikes: nova.damage !== null });
  }

  /** The storm pushes in one direction for a while. */
  blow(world: World, angle: number, speed: number, seconds: number): void {
    Object.assign(this.wind, { angle, speed, left: seconds });
    world.emit({ type: 'gale', x: world.player.x, z: world.player.z, angle, duration: seconds });
  }

  private stepWind(world: World, dt: number): void {
    const { wind } = this;
    if (wind.left <= 0) return;
    wind.left -= dt;
    const p = world.player;
    if (p.state === 'dead' || !p.slides(world)) return;
    const [sin, cos] = [dirX(wind.angle), dirZ(wind.angle)];
    // Whoever stands behind something does not feel it.
    if (!world.field.lineClear(p.x, p.z, p.x - sin * LEE, p.z - cos * LEE, 0.05)) return;
    const go = wind.speed * Math.min(1, wind.left * 2) * dt;
    world.field.move(p, sin * go, cos * go, PLAYER.radius);
  }

  step(world: World, dt: number): void {
    this.stepWind(world, dt);
    for (const v of this.vents) this.stepVent(world, v, dt);
    for (let i = this.sheets.length - 1; i >= 0; i--) {
      this.sheets[i].left -= dt;
      if (this.sheets[i].left <= 0) this.sheets.splice(i, 1);
    }
    for (let i = this.webs.length - 1; i >= 0; i--) {
      const w = this.webs[i];
      if (w.wait > 0) {
        w.wait -= dt;
        if (w.wait <= 0) world.emit({ type: 'webLands', web: w.id, x: w.x, z: w.z });
        continue;
      }
      w.left -= dt;
      if (w.left <= 0) this.webs.splice(i, 1);
    }
    for (let i = this.novas.length - 1; i >= 0; i--) {
      const n = this.novas[i];
      n.wait -= dt;
      if (n.wait > 0) continue;
      this.novas.splice(i, 1);
      this.explode(world, n);
    }
  }

  private explode(world: World, n: Nova): void {
    world.emit({ type: 'iceBurst', x: n.x, z: n.z, radius: n.radius, spikes: n.damage !== null });
    if (n.own) {
      this.shatter(world, n);
      return;
    }
    const p = world.player;
    const d = Math.hypot(p.x - n.x, p.z - n.z);
    if (d < n.radius + PLAYER.radius * 0.4) {
      const angle = d > 0.05 ? angleOf(p.x - n.x, p.z - n.z) : p.facing + Math.PI;
      const amount = n.damage ?? NOVA.player * enemyDamageScale(world.layer, world.floor);
      p.takeHit(world, amount, angle, false, { element: 'frost', chill: n.chill });
    }
    if (n.damage !== null) return;
    const amount = Math.round(NOVA.enemy * enemyHealthScale(world.layer, world.floor));
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      const far = Math.hypot(e.x - n.x, e.z - n.z);
      if (!e.targetable || far > NOVA.radius + e.radius * 0.5) continue;
      const angle = far > 0.05 ? angleOf(e.x - n.x, e.z - n.z) : e.facing;
      e.takeHit(world, amount, false, hazardHit(NOVA.knockback), angle, 'hazard', 'frost');
    }
  }

  private shatter(world: World, n: Nova): void {
    const amount = Math.round(world.player.stats.hit * POWERS.pale.damage);
    const count = world.enemies.length;
    for (let i = 0; i < count; i++) {
      const e = world.enemies[i];
      const far = Math.hypot(e.x - n.x, e.z - n.z);
      if (!e.targetable || far > n.radius + e.radius * 0.5) continue;
      e.status.add(world, e, 'frost', POWERS.pale.chill);
      const angle = far > 0.05 ? angleOf(e.x - n.x, e.z - n.z) : e.facing;
      e.takeHit(world, amount, false, hazardHit(NOVA.knockback * 0.5), angle, 'hazard', 'frost');
    }
  }

  /** Is this point in front of the vent, where the jet runs? */
  inJet(v: Vent, x: number, z: number, margin: number): boolean {
    const dx = x - v.x;
    const dz = z - v.z;
    const along = dx * dirX(v.angle) + dz * dirZ(v.angle);
    const side = Math.abs(dx * dirZ(v.angle) - dz * dirX(v.angle));
    return along > -0.3 && along < VENT.length && side < VENT.half * (0.55 + along / VENT.length) + margin;
  }

  private stepVent(world: World, v: Vent, dt: number): void {
    const p = world.player;
    if (Math.abs(p.x - v.x) > HEARD || Math.abs(p.z - v.z) > HEARD) return;
    v.t -= dt;
    if (v.t <= 0) {
      v.state = v.state === 'rest' ? 'warn' : v.state === 'warn' ? 'blow' : 'rest';
      v.t =
        v.state === 'warn'
          ? VENT.warn
          : v.state === 'blow'
            ? VENT.blow
            : world.trapRng.range(VENT.rest[0], VENT.rest[1]);
      if (v.state !== 'rest')
        world.emit({
          type: 'vent',
          vent: v.id,
          x: v.x,
          z: v.z,
          angle: v.angle,
          phase: v.state,
          duration: v.t,
        });
    }
    if (v.state !== 'blow') return;
    const push = VENT.push * dt;
    const [px, pz] = [dirX(v.angle) * push, dirZ(v.angle) * push];
    if (p.state !== 'dead' && this.inJet(v, p.x, p.z, PLAYER.radius * 0.5)) {
      world.field.move(p, px, pz, PLAYER.radius);
      if (p.invulnerable <= 0) p.chill.add(world, VENT.chill * dt);
    }
    for (const e of world.enemies)
      if (e.state !== 'dead' && e.def.role !== 'boss' && this.inJet(v, e.x, e.z, 0)) {
        world.field.move(e, px / e.mass, pz / e.mass, e.radius, e.def.flying);
        if (!e.def.cold) e.status.chillTime = Math.max(e.status.chillTime, 0.5);
      }
  }
}
