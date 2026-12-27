import { PLAYER } from '../../content/balance.ts';
import { ELEMENTS, type Element, STATUS } from '../../content/hazards.ts';
import { POWERS } from '../../content/items/uniques.ts';
import { BASIN, MIRROR } from '../../content/marvels.ts';
import { CANDLE } from '../../content/tomb.ts';
import { type AttackDef, EDGE } from '../../content/weapons.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { World } from '../world.ts';
import { atPoint, leaveMark } from './edge.ts';
import { addEmber, fervour } from './firePowers.ts';
import { lastWord, secondBlade } from './tombPowers.ts';
import { rootDown } from './wildPowers.ts';

/**
 * One enemy is hit by something the player did: a blade, a thrown blade or a shaking ground.
 * Everything that equipment adds to a hit happens here. Returns false if it was blocked.
 */
export function hitEnemy(world: World, e: Enemy, a: AttackDef, angle: number, share = 1, bonus = 0): boolean {
  const p = world.player;
  const { stats } = p;
  const rng = world.combatRng;
  const crit = rng.chance(stats.critChance);
  const spread = 1 + rng.range(-PLAYER.damageSpread, PLAYER.damageSpread);
  // The copies of the hammers touch lightly, but they are still the heavy attack.
  const heavy = a.weight === 'heavy' || a.orbit !== undefined;
  const kind = heavy ? stats.heavyDamage : a.weight === 'finisher' ? stats.finisherDamage : 0;
  let main: Element | null = null;
  let extra = 0;
  for (const el of ELEMENTS) {
    const v = stats.elements[el];
    if (v <= 0) continue;
    extra += v;
    if (!main || v > stats.elements[main]) main = el;
  }
  // Halvar's blade falls on everybody who cannot defend themselves.
  const helpless = e.status.frozen > 0 || e.state === 'stagger';
  const avalanche = helpless && stats.powers.has('halvars-avalanche') ? POWERS.avalanche.damage : 0;
  const point = atPoint(p.weapon.id, e, p.x, p.z, a.reach);
  let base =
    stats.hit *
    (point ? 1 + EDGE.spear.damage : 1) *
    a.damage *
    share *
    (1 + kind + bonus) *
    (1 + avalanche) *
    // The dead do not like the light.
    (world.gloom.lit(e.x, e.z) ? CANDLE.weak : 1) *
    (p.unseen ? 1 + POWERS.whisper.damage : 1) *
    fervour(p) *
    p.blessing.damage *
    (p.whiteHot > 0 ? 1 + BASIN.damage : 1) *
    (p.fromBeyond ? 1 + MIRROR.strike : 1) *
    (1 + (e.elite ? stats.eliteDamage : 0)) *
    (1 + extra) *
    spread *
    (crit ? stats.critDamage : 1);
  if (heavy && e.status.mark > 0) {
    // A heavy hit uses up the shadow mark.
    e.status.mark = 0;
    base += stats.hit * STATUS.shadow.burst;
    world.emit({ type: 'shadowBurst', enemy: e.id, x: e.x, z: e.z });
  }
  const amount = world.cheats.oneHitKills ? 9999 : Math.max(1, Math.round(base));
  const covered = (e.elite?.shield ?? 0) > 0;
  // White-hot iron cuts through everything that somebody holds in front of them.
  const source = p.whiteHot > 0 ? { ...a, guardBreak: true } : a;
  const landed = e.takeHit(world, amount, crit, source, angle, 'player', main);
  if (!landed) return false;
  if (point && !covered)
    world.emit({ type: 'edge', enemy: e.id, edge: 'point', x: e.x, z: e.z, first: true });
  // Before the edge of the greatsword, which only takes those who are nearly dead.
  if (heavy && stats.powers.has('last-word')) lastWord(world, p, e, a, angle);
  if (!covered) leaveMark(world, e, a.weight !== 'light');
  // Quick weapons touch often, slow ones hard. Both chill and burn equally well.
  const weight = (stats.weapon.baseDamage * a.damage * share) / 10;
  for (const el of ELEMENTS)
    if (stats.elements[el] > 0) e.status.add(world, e, el, weight, stats.hit / stats.weapon.baseDamage);
  if (p.whiteHot > 0) e.status.add(world, e, 'fire', weight, stats.hit / stats.weapon.baseDamage);
  if (stats.powers.has('ember-twins')) addEmber(world, p, e, a);
  if (heavy && stats.powers.has('heart-and-root')) rootDown(world, e);
  if (stats.powers.has('shadow-blade')) secondBlade(world, p, e, angle);
  if (crit) {
    let heal = stats.critHeal;
    if (stats.powers.has('ring-of-blood'))
      heal += POWERS.blood.heal * (p.health < p.maxHealth * POWERS.blood.below ? 2 : 1);
    if (heal > 0) p.heal(world, heal);
  }
  return true;
}
