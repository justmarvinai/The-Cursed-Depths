import * as THREE from 'three';
import { isBoss } from '../../content/bosses.ts';
import { ENEMIES, type EnemyKind, isTomb, isWild } from '../../content/enemies.ts';
import { CRACK_LINE } from '../../content/hazards.ts';
import { dirX, dirZ } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { AncientRoot } from '../../sim/entities/ancientRoot.ts';
import type { World } from '../../sim/world.ts';
import type { CameraRig } from '../cameraRig.ts';
import { BODY } from '../characters/enemyActors.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import type { WeaponSample } from '../characters/placement.ts';
import type { ModelLibrary } from '../models/library.ts';
import type { BossView } from '../scene/bossView.ts';
import type { WorldLights } from '../scene/lights.ts';
import type { TrapView } from '../scene/trapView.ts';
import { Beams } from './beams.ts';
import { BossEffects } from './bossEffects.ts';
import { Bubbles } from './bubbles.ts';
import { EdgeEffects } from './edgeEffects.ts';
import { CURSE, DANGER, DUST, Emitter, FIRE, HEAL, ICE, PALE, type Rgb, r, SOOT, STEEL } from './emitter.ts';
import { FlyingBlades } from './flyingBlades.ts';
import { FrostEffects } from './frostEffects.ts';
import { GaleBlades } from './galeBlades.ts';
import { Ghosts } from './ghosts.ts';
import { MARK } from './groundMarks.ts';
import { HazardEffects } from './hazardEffects.ts';
import type { HomeEffects } from './homeEffects.ts';
import { JungleEffects, SAP } from './jungleEffects.ts';
import { CINDER, LavaEffects } from './lavaEffects.ts';
import { LootEffects } from './lootEffects.ts';
import { MarvelEffects } from './marvelEffects.ts';
import { PowerEffects } from './powerEffects.ts';
import { QuestEffects } from './questEffects.ts';
import { RealmEffects } from './realmEffects.ts';
import { SPECTRAL, SpectralHammers } from './spectralHammers.ts';
import { SwordTrail } from './swordTrail.ts';
import { BONE, TombEffects, VOID_LIGHT } from './tombEffects.ts';
import { TombPowerEffects } from './tombPowerEffects.ts';
import { WonderEffects } from './wonderEffects.ts';
import { WorkEffects } from './workEffects.ts';

/** What an enemy is made of decides how it appears, bleeds and falls apart. */
interface Tint {
  circle: number;
  spawn: number;
  blood: Rgb;
  burst: number;
  ash: number;
  light: number;
}
const TINTS: Record<'cursed' | 'cold' | 'hot' | 'wild' | 'tomb', Tint> = {
  cursed: {
    circle: 0x8a34ff,
    spawn: 0x7a2cff,
    blood: CURSE,
    burst: 0x8030ff,
    ash: 0x1c1418,
    light: 0x8a3cff,
  },
  cold: { circle: 0x5a7cff, spawn: 0x4a90ff, blood: ICE, burst: 0x3a80ff, ash: 0x4c6470, light: 0x5aa8ff },
  hot: { circle: 0x9a3cff, spawn: 0xff6a24, blood: FIRE, burst: 0xff6a1c, ash: 0x2a2422, light: 0xff7a30 },
  wild: { circle: 0x8a34ff, spawn: 0x7ac040, blood: SAP, burst: 0x6c9a18, ash: 0x1c2010, light: 0xb0e060 },
  tomb: {
    circle: 0x8a34ff,
    spawn: 0x9050ff,
    blood: VOID_LIGHT,
    burst: 0x8a40ff,
    ash: 0x3a363e,
    light: 0xa070ff,
  },
};
const tintOf = (kind: EnemyKind): Tint => {
  const { cold, hot } = ENEMIES[kind];
  if (hot || cold) return hot ? TINTS.hot : TINTS.cold;
  return isWild(kind) ? TINTS.wild : isTomb(kind) ? TINTS.tomb : TINTS.cursed;
};

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

/** Turns what happens in the simulation into light, sparks, dust and shaking. */
export class Effects {
  readonly group = new THREE.Group();
  readonly fx: Emitter;
  private readonly hazards: HazardEffects;
  private readonly edges: EdgeEffects;
  private readonly realm: RealmEffects;
  private readonly quests: QuestEffects;
  private readonly wonders: WonderEffects;
  private readonly marvels: MarvelEffects;
  private readonly works: WorkEffects;
  /** Fires in braziers, put here by whoever draws the machines. */
  hearths: readonly { x: number; y: number; z: number; size: number }[] = [];
  private readonly loot: LootEffects;
  private readonly powers: PowerEffects;
  private readonly gales: GaleBlades;
  private readonly graves: TombPowerEffects;
  readonly boss: BossEffects;
  readonly frost: FrostEffects;
  readonly lava: LavaEffects;
  readonly jungle: JungleEffects;
  readonly tomb: TombEffects;
  /** The end of the story. Prepared together with the last layer. */
  home: HomeEffects | null = null;
  readonly beams = new Beams();
  readonly blades: FlyingBlades;
  private readonly hammers: SpectralHammers;
  private readonly bubbles = new Bubbles();
  private readonly trail = new SwordTrail();
  private readonly offTrail = new SwordTrail();
  private readonly enemyTrails = [new SwordTrail(), new SwordTrail(), new SwordTrail()];
  private readonly trailOwners = [-1, -1, -1];
  private readonly ghosts: Ghosts;
  private readonly hero: HeroActor;
  private freshSwing = false;
  private ghostTimer = 0;
  private steps = 0;

  constructor(
    library: ModelLibrary,
    material: THREE.Material,
    crystal: THREE.Material,
    lights: WorldLights,
    camera: CameraRig,
    amount: number,
    bossView: BossView,
    hero: HeroActor,
  ) {
    this.fx = new Emitter(library, material, crystal, lights, camera, amount);
    this.hazards = new HazardEffects(this.fx);
    this.edges = new EdgeEffects(this.fx);
    this.realm = new RealmEffects(this.fx);
    this.quests = new QuestEffects(this.fx);
    this.wonders = new WonderEffects(this.fx);
    this.marvels = new MarvelEffects(this.fx);
    this.loot = new LootEffects(this.fx, this.beams);
    this.frost = new FrostEffects(this.fx);
    this.lava = new LavaEffects(this.fx);
    this.works = new WorkEffects(this.fx, this.lava.flames);
    this.jungle = new JungleEffects(this.fx);
    this.tomb = new TombEffects(this.fx, bossView);
    this.powers = new PowerEffects(this.fx, this.frost);
    this.gales = new GaleBlades(this.fx);
    this.boss = new BossEffects(this.fx, bossView, this.frost, this.lava, this.jungle, this.tomb);
    this.blades = new FlyingBlades(library.get('daggers').geometry, material);
    this.hammers = new SpectralHammers(this.fx, library.get('twinhammers').geometry);
    this.ghosts = new Ghosts(library.get('hero'), library.get('hood'));
    this.graves = new TombPowerEffects(this.fx, this.ghosts, library);
    this.hero = hero;
    this.group.add(
      this.fx.group,
      this.trail.mesh,
      this.offTrail.mesh,
      this.ghosts.group,
      this.bubbles.group,
      this.beams.group,
      this.blades.group,
      this.hammers.group,
      this.frost.group,
      this.lava.group,
      this.jungle.ground.mesh,
      this.powers.spikes,
      this.gales.group,
      this.graves.group,
      this.boss.warden.beam.group,
      this.boss.colossus.group,
      this.boss.ancient.group,
    );
    for (const t of this.enemyTrails) this.group.add(t.mesh);
  }

  clear(): void {
    this.fx.clear();
    this.hazards.clear();
    this.boss.clear();
    this.loot.clear();
    this.frost.clear();
    this.lava.clear();
    this.jungle.clear();
    this.tomb.clear();
    this.powers.clear();
    this.gales.clear();
    this.graves.clear();
    this.blades.clear();
    this.hammers.clear();
    this.trail.clear();
    this.offTrail.clear();
    for (const t of this.enemyTrails) t.clear();
    this.trailOwners.fill(-1);
  }

  /** Somebody hammers, also while the rules stand still. */
  anvil(x: number, y: number, z: number): void {
    this.quests.anvil(x, y, z);
  }

  handle(e: SimEvent, world: World): void {
    this.works.handle(e, world);
    if (e.type === 'work' && e.kind === 'ride' && e.what === 'swings') {
      this.freshSwing = true;
      this.trail.start(0xcfe0ff, 1.2);
      this.offTrail.start(0xcfe0ff, 1.2);
    }
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'swing': {
        this.freshSwing = true;
        // Whoever strikes again has the blades back.
        this.blades.clear();
        const heavy = e.weight === 'heavy';
        const color = heavy ? 0xffe2b0 : e.weight === 'finisher' ? 0xf4ecff : 0xcfe0ff;
        const power = heavy ? 1.7 : e.weight === 'finisher' ? 1.35 : 1;
        this.trail.start(color, power);
        this.offTrail.start(color, power);
        if (heavy) {
          camera.kick(e.facing, 0.12);
          fx.dust(e.x, 0.05, e.z, 6, 0.5, 2.2, 0.3);
        } else camera.kick(e.facing, 0.03);
        break;
      }
      case 'whirl': {
        // Whatever lies on the ground is swept outwards.
        const a = e.half * 2.4;
        for (const k of [0, Math.PI])
          fx.dust(e.x + dirX(a + k) * 1.3, 0.05, e.z + dirZ(a + k) * 1.3, 3, 0.35, 1.9, 0.26, DUST, 0.3, 0.6);
        fx.lights.flash(e.x, 1.3, e.z, 0x6fb0ff, 5, 0.2);
        break;
      }
      case 'orbit':
        marks.add(MARK.ring, e.x, e.z, 2.3, 0.36, 0x6fb0ff, { power: 1.3 });
        for (const k of [1, -1]) {
          const a = world.player.facing + (k * Math.PI) / 2;
          fx.motes(e.x + dirX(a) * 0.7, 1.2, e.z + dirZ(a) * 0.7, 14, 0.25, 0.8, SPECTRAL, 0.7, 0.05);
          fx.sparks(e.x + dirX(a) * 0.6, 1.2, e.z + dirZ(a) * 0.6, a, 0.9, 7, 5, SPECTRAL);
        }
        fx.lights.flash(e.x, 1.4, e.z, 0x6fb0ff, 15, 0.3);
        break;
      case 'orbitEnds':
        for (const k of [0, Math.PI]) {
          const [x, z] = [e.x + dirX(e.angle + k) * 1.75, e.z + dirZ(e.angle + k) * 1.75];
          fx.motes(x, 1.1, z, 12, 0.3, 0.7, SPECTRAL, 0.8, 0.045);
        }
        break;
      case 'heavyWindup':
        marks.add(MARK.ring, e.x, e.z, 1.1, e.duration, 0x9db8ff, { power: 0.35 });
        break;
      case 'hit':
        this.hit(e, world);
        break;
      case 'dash':
        fx.dust(e.x, 0.05, e.z, 9, 0.35, 1.8, 0.32, DUST, 0.5, 0.7);
        this.ghostTimer = 0;
        break;
      case 'heavyReady':
        fx.motes(e.x, 1.1, e.z, 7, 0.4, 0.9, [2.2, 1.4, 0.6], 0.45);
        break;
      case 'dodge':
        marks.add(MARK.ring, e.x, e.z, 1.7, 0.45, 0x9cc4ff, { power: 1.4 });
        fx.motes(e.x, 0.6, e.z, 14, 0.5, 1.2, PALE, 0.6);
        lights.flash(e.x, 1.4, e.z, 0x8fb4ff, 14, 0.25);
        break;
      case 'playerHurt':
        fx.sparks(e.x, 1.25, e.z, e.angle, 0.9, e.heavy ? 22 : 12, 6, [3.4, 0.35, 0.2]);
        lights.flash(e.x, 1.6, e.z, 0xff4020, e.heavy ? 26 : 15, 0.22);
        camera.shake(e.heavy ? 0.75 : 0.45);
        camera.kick(e.angle, e.heavy ? 0.4 : 0.22);
        if (e.killed) fx.dust(e.x, 0.1, e.z, 12, 0.7, 1.2, 0.5);
        break;
      case 'heal':
        fx.motes(e.x, 0.2, e.z, 24, 0.55, 1.6, HEAL, 1.1, 0.055);
        lights.flash(e.x, 1, e.z, 0x50ff80, 9, 0.6);
        break;
      case 'spawn':
        this.spawn(e);
        break;
      case 'windup':
        this.windup(e, world);
        break;
      case 'strike':
        this.strike(e, world);
        break;
      case 'stagger': {
        marks.cancel(e.enemy);
        fx.sparks(e.x, BODY[e.kind].middle, e.z, Math.random() * 6, 3, 8, 4, PALE);
        break;
      }
      case 'edge':
        this.edges.handle(e, world);
        break;
      case 'marvel':
        this.marvels.handle(e, world);
        break;
      case 'block': {
        // Sparks fly back at the player: this did nothing.
        const x = e.x - dirX(e.angle) * 0.75;
        const z = e.z - dirZ(e.angle) * 0.75;
        fx.flare(x, 1.3, z, 0.5, [1.6, 1.5, 1.4], 0.08, 0.8);
        fx.sparks(x, 1.3, z, e.angle + Math.PI, 1, 20, 8, STEEL);
        fx.chunks(fx.debris, x, 1, z, e.angle + Math.PI, 2, 2.5, 0.35);
        lights.flash(x, 1.6, z, 0xffd8a8, 12, 0.14);
        camera.kick(e.angle + Math.PI, 0.1);
        camera.shake(0.14);
        break;
      }
      case 'guardBreak': {
        const x = e.x - dirX(e.angle) * 0.6;
        const z = e.z - dirZ(e.angle) * 0.6;
        fx.flare(x, 1.3, z, 1, [2.6, 2, 1.2], 0.14, 0.9);
        fx.sparks(x, 1.3, z, e.angle, 2.2, 34, 11, STEEL);
        fx.chunks(fx.debris, x, 1.2, z, e.angle, 12, 5, 0.6);
        fx.dust(x, 0.6, z, 10, 0.4, 2.4, 0.4);
        marks.add(MARK.ring, e.x, e.z, 2.4, 0.4, 0xffe0a0, { power: 1.3 });
        lights.flash(x, 1.7, z, 0xffe0a0, 26, 0.28);
        camera.shake(0.5);
        camera.hit(0.035);
        break;
      }
      case 'land':
        if (isBoss(e.kind)) this.boss.handle(e, world);
        else this.land(e.x, e.z, e.radius);
        break;
      case 'wallSlam': {
        const x = e.x + dirX(e.angle) * 0.4;
        const z = e.z + dirZ(e.angle) * 0.4;
        fx.dust(x, 0.7, z, 12, 0.3, 2.2, 0.42, DUST, 0.6, 0.9);
        fx.chunks(fx.debris, x, 1, z, e.angle + Math.PI, 8, 3.4, 0.55);
        fx.sparks(x, 1, z, e.angle + Math.PI, 1.3, 12, 6, STEEL);
        camera.shake(0.35);
        break;
      }
      case 'throwBlade':
        this.blades.throwOut(e.blade, e.x, e.z);
        fx.sparks(e.x, 1.05, e.z, e.angle, 0.3, 6, 7, PALE);
        break;
      case 'bladeGone':
        this.blades.comeBack(e.blade, e.x, e.z);
        fx.sparks(e.x, 1.05, e.z, r(0, 6), 1.5, 8, 5, STEEL);
        break;
      case 'windBlade':
        this.gales.send(e.blade, e.x, e.z, e.angle);
        break;
      case 'windBladeGone':
        this.gales.end(e.blade, e.x, e.z, e.angle);
        break;
      default:
        if (
          this.graves.handle(e, this.hero) ||
          this.tomb.handle(e, world) ||
          this.home?.handle(e) ||
          this.lava.handle(e, world) ||
          this.frost.handle(e, world) ||
          this.jungle.handle(e)
        )
          break;
        this.loot.handle(e, world);
        this.powers.handle(e);
        this.hazards.handle(e);
        this.realm.handle(e, world);
        this.quests.handle(e, world);
        this.wonders.handle(e, world);
        this.boss.handle(e, world);
    }
  }

  private spawn(e: EventOf<'spawn'>): void {
    const { fx } = this;
    const { size } = BODY[e.kind];
    if (ENEMIES[e.kind].flying) {
      // Comes from above: dust falls first.
      fx.dust(e.x, 3.4, e.z, 5, 0.5, 0.6, 0.4, DUST, 0.5, 0.9);
      fx.marks.add(MARK.ring, e.x, e.z, 1.1, e.duration, 0x8a34ff, { power: 0.8 });
      return;
    }
    const small = size < 0.8;
    const tint = tintOf(e.kind);
    const radius = (small ? 0.95 : 1.5) * Math.max(1, size) * (e.elite ? 1.3 : 1);
    fx.marks.add(MARK.curse, e.x, e.z, radius, e.duration + 0.5, tint.circle, {
      power: e.elite ? 1.9 : 1.2,
    });
    fx.dust(e.x, 0.05, e.z, small ? 6 : 12, radius * 0.45, 1, 0.42, DUST, 0.5, 1.2);
    fx.chunks(fx.debris, e.x, 0.15, e.z, Math.random() * 6, small ? 3 : 7, 2, 0.6);
    fx.lights.flash(e.x, 0.8, e.z, tint.spawn, e.elite ? 24 : 11, e.duration);
    if (e.elite) fx.camera.shake(0.3);
  }

  private hit(e: EventOf<'hit'>, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const { middle, size } = BODY[e.kind];
    if (e.by === 'status') {
      this.hazards.tick(e, middle);
      if (!e.killed) return;
    }
    const y = middle;
    const x = e.x - dirX(e.angle) * 0.25;
    const z = e.z - dirZ(e.angle) * 0.25;
    if (e.shielded) {
      fx.flare(x, y, z, 0.5, [0.5, 1.1, 2.6], 0.1, 0.8);
      fx.sparks(x, y, z, e.angle + Math.PI, 1.2, 14, 7, [0.9, 1.9, 4.2]);
      lights.flash(x, y + 0.4, z, 0x70b0ff, 10, 0.16);
      camera.shake(0.12);
      return;
    }
    const small = size < 0.8;
    const { cold } = ENEMIES[e.kind];
    const tint = tintOf(e.kind);
    if (e.by === 'player') {
      const power = e.weight === 'heavy' ? 1.8 : e.weight === 'finisher' ? 1.4 : 1;
      fx.flare(x, y, z, (small ? 0.3 : 0.4) * power, [1.7, 1.3, 0.95], 0.09, 0.7);
      fx.sparks(x, y, z, e.angle, 0.75, 13 * power, 9 * power, STEEL);
      fx.sparks(x, y, z, e.angle, 1.2, 9 * power, 6, tint.blood);
      fx.dust(x, y - 0.2, z, 3 * power, 0.2, 1.3, 0.34, cold ? DUST : SOOT, 0.5, 0.6);
      if (cold && !small) fx.chunks(fx.ice, x, y, z, e.angle, 2 * power, 3.6, 0.5);
      lights.flash(x, y + 0.4, z, e.crit ? 0xffd890 : 0xffb070, (small ? 8 : 12) * power, 0.16);
      camera.shake(0.16 * power + (e.crit ? 0.12 : 0));
      camera.kick(e.angle, 0.07 * power);
      if (e.weight !== 'light' || e.crit) {
        marks.add(MARK.ring, e.x, e.z, 1.5 * power, 0.32, 0xffc890, { power: 0.8 });
        camera.hit(0.018 * power);
      }
      if (e.weight === 'heavy') fx.chunks(fx.debris, e.x, 0.3, e.z, e.angle, 5, 5, 0.6);
    } else if (e.by === 'hazard') {
      fx.sparks(x, y, z, e.angle, 1.4, 10, 7, tint.blood);
      fx.dust(x, y - 0.2, z, 3, 0.2, 1.3, 0.34, SOOT, 0.5, 0.6);
    }
    // Whoever falls into the void leaves nothing behind.
    if (e.killed && !world.enemies.find((n) => n.id === e.enemy)?.fell) this.kill(e);
  }

  private kill(e: EventOf<'hit'>): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const { middle, size } = BODY[e.kind];
    const small = size < 0.8;
    const big = e.elite ? 1.5 : Math.max(1, size);
    marks.cancel(e.enemy);
    // The curse leaves everybody as a purple breath. Those of the ice shatter first, those of the fire burn out.
    const { cold, hot } = ENEMIES[e.kind];
    const tint = tintOf(e.kind);
    fx.chunks(
      cold ? fx.ice : hot ? fx.debris : fx.shards,
      e.x,
      middle,
      e.z,
      e.angle,
      (small ? 4 : 9) * big,
      5.5,
      small ? 0.7 : big,
    );
    if (isWild(e.kind)) this.jungle.leaves(e.x, middle, e.z, (small ? 6 : 14) * big, 4.4);
    if (isTomb(e.kind))
      fx.dust(e.x, middle * 0.7, e.z, (small ? 4 : 9) * big, 0.35, 1.5, 0.42, BONE, 0.55, 1.2);
    fx.motes(e.x, small ? 0.2 : 0.6, e.z, (small ? 12 : 26) * big, small ? 0.3 : 0.5, 2, CURSE, 1.3, 0.06);
    fx.sparks(e.x, middle, e.z, e.angle, 1.5, (small ? 10 : 22) * big, 8, tint.blood);
    if (hot) {
      fx.fireball(e.x, middle * 0.7, e.z, (small ? 0.5 : 0.85) * big, (small ? 7 : 14) * big);
      fx.dust(e.x, middle, e.z, small ? 4 : 9, 0.35 * big, 1.1, 0.42, CINDER, 0.6, 1.6);
    }
    marks.add(MARK.burst, e.x, e.z, (small ? 1.1 : 1.9) * big, 0.5, tint.burst, {
      power: 0.9,
    });
    marks.add(
      MARK.ash,
      e.x + dirX(e.angle) * 0.7,
      e.z + dirZ(e.angle) * 0.7,
      (small ? 0.75 : 1.35) * big,
      26,
      tint.ash,
    );
    lights.flash(e.x, 1, e.z, tint.light, (small ? 12 : 22) * big, 0.4);
    camera.shake(small ? 0.08 : 0.2 * big);
    if (!e.elite) return;
    marks.add(MARK.ring, e.x, e.z, 4.2, 0.6, 0xb070ff, { power: 1.4 });
    fx.motes(e.x, 0.4, e.z, 40, 1.1, 2.6, CURSE, 1.8, 0.08);
    camera.hit(0.05);
  }

  private windup(e: EventOf<'windup'>, world: World): void {
    const { fx } = this;
    const enemy = world.enemies.find((n) => n.id === e.enemy);
    const attack = ENEMIES[e.kind].attacks.find((a) => a.id === e.attack);
    if (!enemy || !attack) return;
    const boss = isBoss(e.kind);
    if (boss) this.boss.windup(e, world);
    const painted =
      this.tomb.windup(e, enemy, world) ||
      this.frost.windup(e, enemy, world) ||
      this.lava.windup(e, enemy, world) ||
      this.jungle.windup(e, enemy, world);
    const reach = attack.reach * enemy.size;
    if (painted) {
      // The floor already says it.
    } else if (attack.kind === 'swoop')
      fx.marks.add(MARK.lane, e.x, e.z, reach, e.duration, DANGER, {
        angle: enemy.facing,
        length: (attack.lunge + reach) / 2,
        owner: e.enemy,
        power: 0.85,
      });
    else if (attack.kind === 'burst' || attack.kind === 'detonate')
      fx.marks.add(MARK.sector, e.x, e.z, reach, e.duration, DANGER, { owner: e.enemy, power: 1.1 });
    else if (attack.kind === 'pounce')
      fx.marks.add(MARK.sector, enemy.goal.x, enemy.goal.z, reach, e.duration + attack.active, DANGER, {
        owner: e.enemy,
        power: 1.1,
      });
    else if (attack.kind === 'rush' || attack.kind === 'crack') {
      const long = attack.kind === 'rush' ? attack.lunge + reach : CRACK_LINE.length;
      fx.marks.add(MARK.lane, e.x, e.z, reach, e.duration, DANGER, {
        angle: enemy.facing,
        length: long / 2,
        owner: e.enemy,
        power: 1,
      });
    } else if ((attack.kind === 'swing' || attack.kind === 'slam') && e.heavy && !boss)
      fx.marks.add(MARK.sector, e.x, e.z, reach + attack.lunge, e.duration, DANGER, {
        angle: enemy.facing,
        arc: attack.arc,
        inner: attack.hollow ? (attack.hollow * enemy.size) / (reach + attack.lunge) : 0,
        owner: e.enemy,
        power: 1.15,
      });
    fx.flare(
      e.x + dirX(enemy.facing) * 0.3,
      BODY[e.kind].top * enemy.size,
      e.z + dirZ(enemy.facing) * 0.3,
      e.heavy ? 0.42 : 0.28,
      [3, 0.7, 0.3],
      0.2,
      0.9,
    );
  }

  private strike(e: EventOf<'strike'>, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    if (isBoss(e.kind)) {
      this.boss.strike(e, world);
      if (
        /^hammer|^ground|Leap$|^whirl$|Thrust|Sweep$|Lunge$|LeapAgain$|Dance$|^bodyC|^dark(Claw|Reap|Rise)/.test(
          e.attack,
        )
      )
        this.redTrail(e.enemy, 1.5);
      return;
    }
    if (/^mirror|^graveSweep$|^riposte$|^shadeRise$/.test(e.attack))
      this.redTrail(e.enemy, e.heavy ? 1.1 : 0.7);
    if (this.frost.strike(e) || this.lava.strike(e)) return;
    const enemy = world.enemies.find((n) => n.id === e.enemy);
    if (this.jungle.strike(e, enemy) || this.tomb.strike(e, enemy)) return;
    switch (e.attack) {
      case 'overhead': {
        const [x, z] = ahead(1.75);
        marks.add(MARK.crack, x, z, 1.05, 9, 0x0c090b, { power: 1 });
        marks.add(MARK.ring, x, z, 1.6, 0.35, 0xff9050, { power: 0.8 });
        fx.dust(x, 0.05, z, 12, 0.35, 2.6, 0.4, DUST, 0.55, 0.9);
        fx.sparks(x, 0.15, z, e.facing, 2.4, 14, 6, STEEL);
        fx.chunks(fx.debris, x, 0.15, z, e.facing, 9, 3.4, 0.65);
        lights.flash(x, 0.7, z, 0xff8840, 13, 0.2);
        camera.shake(0.3);
        break;
      }
      case 'bash': {
        // The whole man comes: dust along his path
        for (const d of [0.4, 1.3, 2.2, 3.1]) {
          const [x, z] = ahead(d);
          fx.dust(x, 0.05, z, 6, 0.45, 1.8, 0.42, DUST, 0.55, 0.9);
        }
        const [x, z] = ahead(3);
        marks.add(MARK.ring, x, z, 1.7, 0.35, 0xff9050, { power: 0.8 });
        fx.chunks(fx.debris, x, 0.2, z, e.facing, 7, 4, 0.6);
        camera.shake(0.35);
        break;
      }
      case 'burst': {
        const reach = 2.5 * (world.enemies.find((n) => n.id === e.enemy)?.size ?? 1);
        marks.add(MARK.ring, e.x, e.z, reach * 1.15, 0.4, 0xb060ff, { power: 2 });
        marks.add(MARK.burst, e.x, e.z, reach, 0.45, 0x8030ff, { power: 1.5 });
        marks.add(MARK.crack, e.x, e.z, 1.2, 9, 0x0c090b);
        for (let i = 0; i < 9; i++) fx.sparks(e.x, 0.3, e.z, (i / 9) * 6.28, 0.3, 5, 9, CURSE);
        fx.dust(e.x, 0.05, e.z, 14, reach * 0.5, 3, 0.42, DUST, 0.5, 0.9);
        lights.flash(e.x, 1.2, e.z, 0x9a4cff, 30, 0.35);
        camera.shake(0.35);
        break;
      }
      case 'throw':
        fx.dust(e.x, 1.6, e.z, 3, 0.2, 0.8, 0.24, DUST, 0.35, 0.5);
        break;
      case 'crack': {
        const [x, z] = ahead(0.7);
        marks.add(MARK.ring, x, z, 1.4, 0.35, 0xb060ff, { power: 1.2 });
        fx.dust(x, 0.05, z, 9, 0.35, 2.2, 0.36, DUST, 0.5, 0.8);
        fx.sparks(x, 0.3, z, e.facing, 0.8, 14, 8, CURSE);
        lights.flash(x, 0.8, z, 0x9a4cff, 16, 0.25);
        camera.shake(0.16);
        break;
      }
      case 'drillRun':
        fx.dust(e.x, 0.05, e.z, 14, 0.5, 2.4, 0.46, DUST, 0.6, 1);
        camera.shake(0.18);
        break;
      case 'pounce':
        fx.dust(e.x, 0.05, e.z, 8, 0.4, 1.8, 0.32, DUST, 0.5, 0.7);
        break;
      case 'blowUp':
        break;
      case 'swoop':
        fx.dust(e.x, 0.9, e.z, 5, 0.3, 1.5, 0.3, SOOT, 0.45, 0.5);
        camera.shake(0.06);
        break;
      case 'leap':
        fx.dust(e.x, 0.05, e.z, 4, 0.2, 1.2, 0.24, DUST, 0.4, 0.5);
        break;
      case 'sideswing': {
        this.redTrail(e.enemy, 0.9);
        break;
      }
      default: {
        const [x, z] = ahead(1);
        marks.add(MARK.ring, x, z, 1.3, 0.28, 0xff8a50, { power: 0.6 });
        fx.dust(x, 0.05, z, 6, 0.4, 1.8, 0.32);
      }
    }
  }

  /** Somebody heavy comes down. */
  private land(x: number, z: number, radius: number): void {
    const { fx } = this;
    fx.marks.add(MARK.crack, x, z, radius * 0.85, 9, 0x0c090b);
    fx.marks.add(MARK.ring, x, z, radius * 1.3, 0.35, 0xff9050, { power: 1 });
    fx.dust(x, 0.05, z, 11 * radius, 0.4 * radius, 2.6, 0.42, DUST, 0.55, 0.9);
    fx.chunks(fx.debris, x, 0.2, z, r(0, 6), 6 * radius, 3.6, 0.6);
    fx.sparks(x, 0.2, z, r(0, 6), 3, 9 * radius, 6, CURSE);
    fx.camera.shake(0.16 * radius);
  }

  private redTrail(owner: number, power: number): void {
    const i = Math.max(this.trailOwners.indexOf(-1), 0);
    this.trailOwners[i] = owner;
    this.enemyTrails[i].start(0xff6a3a, power);
  }

  // ---- Every frame

  heroTrail(hero: HeroActor): void {
    this.trail.add(hero.trail, hero.trailCount, this.freshSwing);
    if (hero.dual) this.offTrail.add(hero.offTrail, hero.trailCount, this.freshSwing);
    if (hero.trailCount > 0) this.freshSwing = false;
  }

  /** The enemy's weapon leaves a red arc while it is dangerous. */
  enemyTrail(id: number, active: boolean, sample: WeaponSample): void {
    const i = this.trailOwners.indexOf(id);
    if (i < 0) return;
    if (active) this.enemyTrails[i].add([sample], 1, false);
    else this.trailOwners[i] = -1;
  }

  /** Sparks from a burning fuse. */
  fuse(at: THREE.Vector3, dt: number): void {
    if (Math.random() > dt * 55) return;
    this.fx.sparks(at.x, at.y, at.z, r(-3, 3), 3, 2, 2.4, STEEL);
    this.fx.flare(at.x, at.y, at.z, r(0.14, 0.24), [3.4, 1.7, 0.5], 0.06, 0.8);
  }

  /** Sparks and dust in front of a screaming drill. */
  drill(at: THREE.Vector3, power: number, running: boolean, dt: number): void {
    if (Math.random() < dt * 40 * power)
      this.fx.sparks(at.x, at.y, at.z, r(0, 6.3), 2.4, running ? 4 : 2, running ? 6 : 3.4, STEEL);
    if (running && Math.random() < dt * 30) this.fx.dust(at.x, 0.05, at.z, 2, 0.3, 1.2, 0.4, DUST, 0.5, 0.8);
  }

  /** Light around a lantern bearer. */
  soul(at: THREE.Vector3): void {
    this.fx.flare(at.x, at.y, at.z, 0.85, [0.75, 0.28, 1.6], 0.05, 0.5);
    if (Math.random() < 0.08) this.fx.motes(at.x, at.y - 0.3, at.z, 1, 0.2, 0.5, CURSE, 1, 0.045);
  }

  /** The open breast of a golem without its armour. */
  heart(at: THREE.Vector3, dt: number): void {
    this.fx.flare(at.x, at.y, at.z, 0.5, [0.7, 1.9, 3.4], 0.05, 0.6);
    if (Math.random() < dt * 8) this.fx.motes(at.x, at.y - 0.3, at.z, 1, 0.3, 0.6, ICE, 0.8, 0.05);
  }

  /** The point of the icicle shines brighter the surer the hunter is. */
  aim(at: THREE.Vector3, power: number): void {
    this.fx.flare(at.x, at.y, at.z, 0.12 + power * 0.22, [0.9, 2.2, 3.6], 0.05, 0.4 + power * 0.5);
  }

  footstep(hero: HeroActor, x: number, z: number): void {
    if (hero.animator.footfalls === this.steps) return;
    this.steps = hero.animator.footfalls;
    this.fx.dust(x, 0.03, z, 2, 0.12, 0.5, 0.17, DUST, 0.3, 0.55);
  }

  update(world: World, hero: HeroActor, traps: TrapView, alpha: number, dt: number): void {
    for (const e of world.enemies) {
      // The Ancient Root strikes where its arms are, not where it looks.
      if (e.state !== 'windup' || e instanceof AncientRoot) continue;
      const kind = e.attack?.kind;
      const at = kind === 'pounce' || kind === 'grasp' ? e.goal : e;
      this.fx.marks.follow(e.id, at.x, at.z, e.facing, world.field);
    }
    if (world.player.state === 'dash' && !world.player.stats.powers.has('hollow-mantle')) {
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghosts.leave(hero);
        this.ghostTimer = 0.045;
      }
    }
    for (let i = 0; i < traps.fuses; i++) this.fuse(traps.sparks[i], dt);
    this.hazards.update(world, dt);
    this.edges.update(world, dt);
    this.realm.update(world, dt);
    this.quests.update(world, dt);
    this.wonders.update(world, dt);
    this.marvels.update(world, hero, dt);
    this.loot.update(world, dt);
    this.powers.update(dt);
    this.gales.update(world, alpha, dt);
    this.graves.update(world, hero, alpha, dt);
    this.blades.update(world, hero, alpha, dt);
    hero.emptyHands = this.blades.any;
    this.hammers.update(world, hero, alpha, dt);
    this.bubbles.update(world, alpha, dt);
    this.frost.update(world, alpha, dt, this.fx.frozen);
    this.lava.update(world, alpha, dt, this.fx.molten);
    this.jungle.update(world, alpha, dt, this.fx.green);
    this.tomb.update(world, this.lava.flames, alpha, dt);
    this.works.update(world, this.hearths, dt);
    this.lava.flames.end();
    this.fx.update(dt, world.field);
    this.trail.update(dt);
    this.offTrail.update(dt);
    for (const t of this.enemyTrails) t.update(dt);
    this.ghosts.update(dt);
  }
}
