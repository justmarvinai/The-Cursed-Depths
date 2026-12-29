import * as THREE from 'three';
import { DASH, PLAYER } from '../../content/balance.ts';
import type { HeroClass } from '../../content/classes.ts';
import { ELEMENTS, type Element, POTION, PUSH } from '../../content/hazards.ts';
import { ORE } from '../../content/ores.ts';
import type { WeaponClass } from '../../content/weapons.ts';
import { RIDE } from '../../content/works/numbers.ts';
import { clamp, dirX, dirZ, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { Player } from '../../sim/entities/player.ts';
import type { Ride } from '../../sim/works/ride.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from '../scene/ground.ts';
import { Cape, type CapeBody, type CapeWater } from './cape.ts';
import { DIG_STYLE, HERO_STYLE, HERO_STYLES, TRAIL } from './heroStyles.ts';
import { HumanAnimator, type HumanInput } from './humanAnimator.ts';
import { type Attire, CAPED, Wardrobe } from './outfit.ts';
import { placeRoot, smoothTime, type WeaponSample } from './placement.ts';
import { P } from './pose.ts';

const palm = new THREE.Vector3();
const neck = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const RAD = Math.PI / 180;
/** Seconds of one pull at a machine or a stone. */
const PULL = 0.62;
/** The light of an element along the blade. */
const ELEMENT_LIGHT: Readonly<Record<Element, readonly [number, number, number]>> = {
  frost: [0.18, 0.5, 1],
  fire: [1.1, 0.34, 0.05],
  poison: [0.3, 0.8, 0.12],
  shadow: [0.5, 0.14, 1],
};
/** The colour of the cloth that each class wears over everything else. */
const CAPES: Readonly<Record<HeroClass, readonly [number, number, number]>> = {
  knight: [0.55, 0.024, 0.032],
  assassin: [0.1, 0.062, 0.13],
  barbarian: [0.24, 0.13, 0.07],
  viking: [0.045, 0.16, 0.3],
  lancer: [0.05, 0.22, 0.12],
  templar: [1.25, 1.2, 1.08],
};
const arc = (): WeaponSample[] =>
  Array.from({ length: 10 }, () => ({ base: new THREE.Vector3(), tip: new THREE.Vector3() }));

export class HeroActor {
  readonly group = new THREE.Group();
  readonly material: SculptMaterial;
  readonly animator = new HumanAnimator(HERO_STYLE);
  readonly root = new THREE.Matrix4();
  /** Filled every frame while the blade cuts: where it was between the last frame and this one. */
  readonly trail: WeaponSample[] = arc();
  private readonly now: WeaponSample = { base: new THREE.Vector3(), tip: new THREE.Vector3() };
  private held: WeaponClass = 'longsword';
  /** 0 to 1: how white the blade glows. */
  private glows = 0;
  /** The same for the second dagger. */
  readonly offTrail: WeaponSample[] = arc();
  trailCount = 0;
  /** Kneels, for example at a fire. */
  resting = false;
  /** What carries the hero right now, and how high they stand on it. */
  riding: Ride | null = null;
  deck = 0;
  /** The water that the hero swims in. */
  readonly water: CapeWater = { y: 0, share: 0, under: false, backX: 0, backZ: 1 };
  /** Which pair of trails is filled. */
  dual = false;
  readonly wardrobe: Wardrobe;
  /** The daggers are in the air. */
  emptyHands = false;
  private dressed = -1;
  private time = 0;
  /** Rounds that the arms have made in the water. */
  private stroke = 0;
  private readonly bottle: THREE.Mesh;
  /** The pickaxe of Runa, in both hands while the hero digs. */
  private readonly pick: THREE.Mesh;
  private digging = false;
  private readonly cape: Cape;
  private readonly cloth: SculptMaterial;
  private readonly capeBody: CapeBody;
  private readonly chest = new THREE.Matrix4();
  private readonly input: HumanInput = {
    x: 0,
    z: 0,
    yaw: 0,
    vx: 0,
    vz: 0,
    clip: null,
    phase: 0,
    key: '',
    fade: 0.1,
    tremble: 0,
    striding: false,
  };
  private readonly previous = { phase: 0, x: 0, z: 0, yaw: 0, attack: '' };
  private action = 0;
  private lastState = '';
  private flash = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.material = createSculptMaterial(detail, 0.85);
    this.cloth = createSculptMaterial(detail, 0.5, {
      ...this.material.u,
      uTint: { value: new THREE.Color(1, 1, 1) },
    });
    this.cloth.side = THREE.DoubleSide;
    this.wardrobe = new Wardrobe(library, detail, this.material, this.cloth, this.animator.solver.matrices);
    this.bottle = new THREE.Mesh(library.get('potion').geometry, createSculptMaterial(detail, 0.4));
    this.bottle.castShadow = true;
    castSimpleShadow(this.bottle);
    this.bottle.matrixAutoUpdate = false;
    this.bottle.frustumCulled = false;
    this.pick = new THREE.Mesh(library.get('runaPick').geometry, this.bottle.material);
    this.pick.castShadow = true;
    castSimpleShadow(this.pick);
    this.pick.matrixAutoUpdate = this.pick.frustumCulled = this.pick.visible = false;
    this.cape = new Cape(this.cloth, HERO_STYLE.scale);
    const capsule = (r: number) => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      r: r * HERO_STYLE.scale,
    });
    this.capeBody = {
      capsules: [
        capsule(0.215),
        capsule(0.2),
        capsule(0.125),
        capsule(0.125),
        capsule(0.105),
        capsule(0.105),
        capsule(0.12),
      ],
    };
    this.group.add(this.wardrobe.group, this.bottle, this.pick, this.cape.mesh);
  }

  /** More models have arrived: the hero dresses again. */
  learn(): boolean {
    const more = this.wardrobe.learn();
    if (more) this.dressed = -1;
    return more;
  }

  /** Shows other clothes and another weapon. */
  dress(attire: Attire, weapon: WeaponClass): void {
    this.held = weapon;
    this.wardrobe.dress(attire);
    this.cloth.u.uTint.value.setRGB(...CAPES[attire.hero]);
    this.cape.mesh.visible = CAPED.has(attire.hero);
    this.digging = false;
    this.animator.change(HERO_STYLES[weapon]);
    this.dual = HERO_STYLES[weapon].dual ?? false;
  }

  reset(): void {
    this.animator.reset();
    this.dressed = -1;
    this.cape.reset();
    this.lastState = '';
    this.flash = 0;
  }

  hurt(angle: number, yaw: number, heavy: boolean): void {
    this.flash = 1;
    this.animator.hit(angle, yaw, heavy ? 13 : 8);
  }

  /** Bones and place of the current pose, for the ghosts of a dash. */
  copyPose(matrices: Float32Array, root: THREE.Matrix4): void {
    matrices.set(this.animator.solver.matrices);
    root.copy(this.root);
  }

  /** World position of a joint of the last frame. */
  joint(index: number, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.animator.solver.joints[index]).applyMatrix4(this.root);
  }

  update(p: Player, alpha: number, dt: number): void {
    this.time += dt;
    if (p.kit.version !== this.dressed) {
      this.dressed = p.kit.version;
      this.dress(p.kit, p.weapon.id);
    }
    const digs = p.state === 'dig';
    if (digs !== this.digging) {
      this.digging = digs;
      this.animator.change(digs ? DIG_STYLE : HERO_STYLES[p.weapon.id]);
    }
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    const yaw = lerpAngle(p.pfacing, p.facing, alpha);
    const t = smoothTime(p, alpha);
    const i = this.input;
    i.x = x;
    i.z = z;
    i.yaw = yaw;
    i.vx = p.vx;
    i.vz = p.vz;
    i.fade = 0.12;
    i.tremble = 0;
    i.striding = (p.state === 'attack' || p.state === 'drink') && Math.hypot(p.vx, p.vz) > 0.8;
    const fresh =
      p.state !== this.lastState ||
      (p.state === 'attack' && t < this.previous.phase - 1e-4 && p.attack?.id !== this.previous.attack);
    if (fresh) this.action++;
    this.lastState = p.state;
    switch (p.state) {
      case 'attack':
        i.clip = p.attack?.id ?? null;
        i.phase = p.attackPhase(t);
        i.fade = 0.055;
        if (i.striding && p.freeze <= 0) {
          i.vx = (p.x - p.px) * 60;
          i.vz = (p.z - p.pz) * 60;
        }
        break;
      case 'drink':
        i.clip = 'drink';
        i.phase = clamp(t / POTION.time, 0, 1);
        break;
      case 'push':
        i.clip = 'push';
        i.phase = clamp(t / PUSH.time, 0, 1);
        i.fade = 0.08;
        break;
      case 'dig':
        i.clip = 'dig';
        i.phase = clamp(t / ORE.swing, 0, 1);
        break;
      case 'leap':
        i.clip = 'leap';
        i.phase = clamp(p.leaps, 0, 1);
        i.fade = 0.05;
        break;
      case 'labour':
        i.clip = 'labour';
        i.phase = (t / PULL) % 1;
        break;
      case 'climb':
        i.clip = 'climb';
        i.phase = (t / 0.24) % 1;
        i.fade = 0.06;
        break;
      case 'ride':
        i.fade = 0.09;
        if (p.sips) {
          i.clip = 'drink';
          i.phase = p.sipped;
        } else if (this.riding && this.riding.swing < RIDE.swing.time) {
          // Every blow is the first one of this weapon.
          i.clip = p.weapon.combo[0].id;
          i.phase = (this.riding.swing / RIDE.swing.time) * 3;
        } else if (this.riding && this.riding.ducks > 0) {
          i.clip = 'duck';
          i.phase = clamp(1 - this.riding.ducks / RIDE.duck.time, 0, 1);
          i.fade = 0.05;
        } else {
          i.clip = 'ride';
          i.phase = (this.time * 0.9) % 1;
        }
        break;
      case 'dash':
        i.clip = 'dash';
        i.phase = clamp(t / DASH.duration, 0, 1);
        i.fade = 0.05;
        i.vx = (p.x - p.px) * 60;
        i.vz = (p.z - p.pz) * 60;
        break;
      case 'stagger':
        i.clip = 'stagger';
        i.phase = clamp(t / PLAYER.heavyStagger, 0, 1);
        i.fade = 0.04;
        break;
      case 'fall':
        // A trap was too much, or an answer was wrong. Everything becomes dark in a moment.
        if (p.fails === 'trap') {
          i.clip = 'dead';
          i.phase = t / 1.1;
          i.fade = 0.08;
        } else if (p.fails === 'riddle') {
          i.clip = 'stagger';
          i.phase = clamp(t / 0.7, 0, 1);
          i.fade = 0.06;
        } else {
          i.clip = null;
          i.phase = 0;
        }
        break;
      case 'dead':
        i.clip = 'dead';
        i.phase = t / 1.1;
        i.fade = 0.08;
        break;
      default:
        if (p.swims) {
          // Whoever stands still treads water.
          this.stroke += dt * (0.35 + Math.min(1, Math.hypot(p.vx, p.vz) / 3) * 0.75);
          i.clip = 'swim';
          i.phase = this.stroke % 1;
          i.fade = 0.25;
          break;
        }
        i.clip = this.resting ? 'rest' : null;
        i.phase = 0;
        if (this.resting) i.fade = 0.5;
    }
    i.gliding = p.state === 'leap' || p.state === 'ride' || p.state === 'climb' || i.clip === 'swim';
    i.key = `${i.clip === 'swim' ? 'swim' : p.state === 'ride' ? i.clip : p.state}${p.attack?.id ?? ''}${this.action}${i.clip === 'rest' ? 'rest' : ''}`;
    this.animator.update(i, dt);
    const pose = this.animator.current;
    this.sampleTrail(i, p, yaw);

    placeRoot(
      this.root,
      x,
      z,
      yaw + pose[P.spin] * RAD,
      HERO_STYLE.scale,
      pose[P.lift],
      pose[P.tip],
      pose[P.tilt],
    );
    this.holdWeapon(p.stats.elements);
    this.heat(p, dt);
    this.updateBottle(i.clip === 'drink' ? i.phase : -1);
    this.water.backX = -dirX(yaw);
    this.water.backZ = -dirZ(yaw);
    this.updateCape(dt);
    this.flash = Math.max(0, this.flash - dt * 7);
    this.material.u.uFlash.value = this.flash * 0.75;
  }

  /** Where the edge of the weapon is right now. */
  edge(): WeaponSample {
    const { weaponBase, bladeDirection } = this.animator.solver;
    const [from, to] = TRAIL[this.held];
    const { base, tip } = this.now;
    base.copy(weaponBase).addScaledVector(bladeDirection, from).applyMatrix4(this.root);
    tip.copy(weaponBase).addScaledVector(bladeDirection, to).applyMatrix4(this.root);
    base.y += this.group.position.y;
    tip.y += this.group.position.y;
    return this.now;
  }

  /** A blade that comes out of white-hot iron cools down slowly. */
  private heat({ whiteHot }: Player, dt: number): void {
    this.glows += ((whiteHot > 0 ? Math.min(1, 0.45 + whiteHot / 9) : 0) - this.glows) * Math.min(1, dt * 7);
    const { u } = this.wardrobe.blade;
    if (this.glows < 0.004) {
      if (this.glows !== 0) u.uFlash.value = u.uCharge.value = 0;
      this.glows = 0;
      return;
    }
    u.uFlash.value = this.glows * 0.42;
    u.uCharge.value = this.glows * (2.6 + Math.sin(this.time * 23) * 0.3);
    u.uChargeColor.value.setRGB(2.4, 1.05, 0.28);
  }

  private holdWeapon(elements: Readonly<Record<Element, number>>): void {
    const { wardrobe } = this;
    const { solver } = this.animator;
    wardrobe.place(this.root);
    // Hands that threw their blades are empty until the blades are gone.
    const hide = (this.emptyHands && this.dual) || this.digging ? 0 : 1;
    this.pick.visible = this.digging;
    if (this.digging) {
      this.pick.matrix.multiplyMatrices(this.root, solver.weapon);
      this.pick.matrixWorldNeedsUpdate = true;
    }
    wardrobe.weapon.matrix.multiplyMatrices(this.root, solver.weapon);
    wardrobe.offhand.matrix.multiplyMatrices(this.root, solver.offWeapon);
    for (const m of [wardrobe.weapon, wardrobe.offhand]) {
      if (hide === 0) m.matrix.scale(size.setScalar(1e-4));
      m.matrixWorldNeedsUpdate = true;
    }
    // Several elements take turns.
    const aura = wardrobe.blade.u.uAura.value.setRGB(0, 0, 0);
    const active = ELEMENTS.filter((e) => elements[e] > 0);
    if (active.length === 0) return;
    const light = ELEMENT_LIGHT[active[Math.floor(this.time / 1.4) % active.length]];
    aura.setRGB(...light).multiplyScalar(0.34 + 0.12 * Math.sin(this.time * 5));
  }

  /** The potion follows the left hand and tips towards the mouth. */
  private updateBottle(phase: number): void {
    this.bottle.visible = phase >= 0 && phase < 0.93;
    if (!this.bottle.visible) return;
    const { joints } = this.animator.solver;
    palm.subVectors(joints[9], joints[8]).normalize().multiplyScalar(0.09).add(joints[9]);
    const drinking = smoothstep(0.2, 0.36, phase) * (1 - smoothstep(0.74, 0.9, phase));
    neck
      .copy(joints[3])
      .add(size.set(0, 0.1, 0.1))
      .sub(palm)
      .normalize()
      .addScaledVector(UP, -0.35 * drinking)
      .multiplyScalar(drinking)
      .addScaledVector(UP, 1 - drinking);
    if (neck.lengthSq() < 1e-4) neck.copy(UP);
    turn.setFromUnitVectors(UP, neck.normalize());
    const scale = 1.2;
    palm.addScaledVector(neck, -0.12 * scale);
    this.bottle.matrix.compose(palm, turn, size.setScalar(scale)).premultiply(this.root);
    this.bottle.matrixWorldNeedsUpdate = true;
  }

  private updateCape(dt: number): void {
    const s = this.animator.solver;
    this.chest.fromArray(s.matrices, 2 * 16).premultiply(this.root);
    const pairs: [number, number][] = [
      [0, 2],
      [2, 3],
      [10, 11],
      [13, 14],
      [11, 12],
      [14, 15],
    ];
    pairs.forEach(([a, b], k) => {
      const c = this.capeBody.capsules[k];
      this.joint(a, c.a);
      this.joint(b, c.b);
    });
    const head = this.capeBody.capsules[6];
    this.joint(4, head.a);
    this.joint(7, head.b);
    this.cape.update(this.chest, this.capeBody, dt, groundHeight(this.input.x, this.input.z), this.water);
  }

  /** Re-poses the hero a few times between frames, so fast swings leave a round trail. */
  private sampleTrail(i: HumanInput, p: Player, facing: number): void {
    const last = this.previous;
    this.trailCount = 0;
    const strikes = p.state === 'attack' || (p.state === 'ride' && i.clip === p.weapon.combo[0].id);
    const cutting = strikes && i.clip !== null && i.phase > 0.96 && last.phase < 2.3;
    if (cutting && i.clip && i.phase > last.phase && last.attack === i.clip) {
      const pose = this.animator.current.slice();
      const steps = (i.phase - last.phase) * 9;
      const n = Math.min(this.trail.length, 2 + Math.ceil(steps));
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        const phase = lerp(last.phase, i.phase, u);
        if (phase < 0.96 || phase > 2.3) continue;
        this.animator.solveAt(i.clip, phase);
        placeRoot(
          this.root,
          lerp(last.x, i.x, u),
          lerp(last.z, i.z, u),
          lerpAngle(last.yaw, facing, u) + this.animator.spinAt() * RAD,
          HERO_STYLE.scale,
          0,
          0,
          0,
        );
        const s = this.trail[this.trailCount];
        const o = this.offTrail[this.trailCount++];
        const { weaponBase, bladeDirection, offBase, offDirection } = this.animator.solver;
        const [from, to] = TRAIL[p.weapon.id];
        s.base.copy(weaponBase).addScaledVector(bladeDirection, from).applyMatrix4(this.root);
        s.tip.copy(weaponBase).addScaledVector(bladeDirection, to).applyMatrix4(this.root);
        o.base.copy(offBase).addScaledVector(offDirection, from).applyMatrix4(this.root);
        o.tip.copy(offBase).addScaledVector(offDirection, to).applyMatrix4(this.root);
        if (this.deck !== 0) for (const v of [s.base, s.tip, o.base, o.tip]) v.y += this.deck;
      }
      this.animator.solver.solve(pose);
    }
    last.phase = strikes ? i.phase : 0;
    last.x = i.x;
    last.z = i.z;
    last.yaw = facing;
    last.attack = i.clip ?? '';
  }
}
