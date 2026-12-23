import * as THREE from 'three';
import { CHILL, ICE_LINE, ICICLE, NOVA, VENT, WARD, WEB } from '../../content/frost.ts';
import { clamp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Enemy } from '../../sim/entities/enemy.ts';
import type { World } from '../../sim/world.ts';
import { BODY } from '../characters/enemyActors.ts';
import { createGlassMaterial, type GlassMaterial, iceShell } from '../materials/glassMaterial.ts';
import { createSculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { groundHeight } from '../scene/ground.ts';
import { DANGER, type Emitter, ICE, type Rgb, r } from './emitter.ts';
import { MARK } from './groundMarks.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const OWNER = { web: 5e6, nova: 6e6, vent: 7e6 } as const;
const COUNT = { bolts: 34, globs: 4, wards: 4, novas: 5 } as const;
/** Powder snow that a step or a blow throws up. */
export const POWDER: Rgb = [0.34, 0.42, 0.5];
const WHITE: Rgb = [0.62, 0.72, 0.82];
/** Metres above the ground at which things fly. */
const FLIGHT = 1.12;
const UP = new THREE.Vector3(0, 1, 0);
const v = new THREE.Vector3();

/** Everything made of ice and cold that is not alive: shots, webs, wards, jets, and the hero inside the ice. */
export class FrostEffects {
  readonly group = new THREE.Group();
  private readonly fx: Emitter;
  private bolts: THREE.InstancedMesh | null = null;
  private readonly place = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3(1.35, 1.35, 1.35);
  private readonly globs: THREE.Mesh[] = [];
  private readonly wards: { mesh: THREE.Mesh; look: GlassMaterial }[] = [];
  private readonly novas: { mesh: THREE.Mesh; look: GlassMaterial }[] = [];
  private readonly prison: THREE.Mesh;
  private readonly prisonLook = createGlassMaterial(0xa8e2ff, 0.3);
  private ready = false;
  private timer = 0;
  private breath = 0;
  private cracked = 0;

  constructor(fx: Emitter) {
    this.fx = fx;
    const shell = iceShell(0.12);
    this.prison = this.add(new THREE.Mesh(iceShell(0.2), this.prisonLook));
    for (let i = 0; i < COUNT.wards; i++) {
      const look = createGlassMaterial(0x8fd4ff, 0.1);
      this.wards.push({ look, mesh: this.add(new THREE.Mesh(shell, look)) });
    }
    for (let i = 0; i < COUNT.novas; i++) {
      const look = createGlassMaterial(0x8fd4ff, 0.34);
      this.novas.push({ look, mesh: this.add(new THREE.Mesh(shell, look)) });
    }
    const silk = new THREE.MeshStandardMaterial({
      color: 0xcfdde8,
      emissive: 0x5a7890,
      emissiveIntensity: 0.5,
      roughness: 0.9,
    });
    const ball = new THREE.IcosahedronGeometry(0.17, 1);
    for (let i = 0; i < COUNT.globs; i++) this.globs.push(this.add(new THREE.Mesh(ball, silk)));
  }

  private add(mesh: THREE.Mesh): THREE.Mesh {
    mesh.visible = false;
    mesh.frustumCulled = false;
    if (mesh.material instanceof THREE.ShaderMaterial) mesh.renderOrder = 6;
    this.group.add(mesh);
    return mesh;
  }

  /** The models of the second layer arrive later than everything else. */
  build(library: ModelLibrary, detail: THREE.Texture): void {
    if (this.ready) return;
    this.ready = true;
    const { geometry } = library.get('frostBolt');
    const look = createSculptMaterial(detail, 0.8);
    look.u.uAura.value.setRGB(0.12, 0.36, 0.7);
    this.bolts = new THREE.InstancedMesh(geometry, look, COUNT.bolts);
    this.bolts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bolts.count = 0;
    this.add(this.bolts);
  }

  clear(): void {
    for (const o of this.group.children) o.visible = false;
    this.breath = 0;
  }

  /** Paints the warning on the floor. True if nothing else has to be shown. */
  windup(e: EventOf<'windup'>, enemy: Enemy, world: World): boolean {
    const { fx } = this;
    const { marks } = fx;
    switch (e.attack) {
      case 'icicle': {
        // The line ends where the shot would end.
        let far = 1;
        while (
          far < ICICLE.range &&
          world.field.distance(e.x + dirX(enemy.facing) * far, e.z + dirZ(enemy.facing) * far) > 0.08
        )
          far += 0.25;
        marks.add(MARK.lane, e.x, e.z, ICICLE.half * 1.3, e.duration, DANGER, {
          angle: enemy.facing,
          length: far / 2,
          owner: e.enemy,
          power: 1.25,
        });
        return true;
      }
      case 'pound':
        for (const offset of [-0.5, 0, 0.5])
          marks.add(MARK.lane, e.x, e.z, ICE_LINE.half, e.duration, DANGER, {
            angle: enemy.facing,
            offset,
            length: (ICE_LINE.length + 1.1) / 2,
            owner: e.enemy,
            power: 1,
          });
        return true;
      case 'ward':
        marks.add(MARK.ring, e.x, e.z, 2.2, e.duration, 0x70c8ff, { power: 0.8 });
        return true;
      case 'web':
        return true;
    }
    return false;
  }

  strike(e: EventOf<'strike'>): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const ahead = (d: number): [number, number] => [e.x + dirX(e.facing) * d, e.z + dirZ(e.facing) * d];
    switch (e.attack) {
      case 'slide':
        this.powder(e.x, e.z, 5, 0.3, e.facing);
        return true;
      case 'iceOverhead': {
        const [x, z] = ahead(1.75);
        this.crash(x, z, 1, e.facing);
        return true;
      }
      case 'pound': {
        const [x, z] = ahead(1.3);
        this.crash(x, z, 1.9, e.facing);
        camera.shake(0.45);
        return true;
      }
      case 'icicle': {
        const [x, z] = ahead(0.7);
        fx.flare(x, FLIGHT, z, 0.5, [1.2, 2.4, 3.6], 0.1, 0.9);
        fx.sparks(x, FLIGHT, z, e.facing, 0.5, 12, 8, ICE);
        this.puff(x, FLIGHT, z, 4, 0.2);
        lights.flash(x, 1.4, z, 0x80ccff, 12, 0.16);
        return true;
      }
      case 'coldBreath': {
        const reach = NOVA.radius + 0.45;
        marks.add(MARK.ring, e.x, e.z, reach * 1.15, 0.4, 0x80d4ff, { power: 2 });
        marks.add(MARK.burst, e.x, e.z, reach, 0.5, 0x3090ff, { power: 1.4 });
        for (let i = 0; i < 9; i++) fx.sparks(e.x, 0.5, e.z, (i / 9) * 6.28, 0.3, 5, 9, ICE);
        this.puff(e.x, 0.3, e.z, 16, 1.2);
        lights.flash(e.x, 1.2, e.z, 0x70c4ff, 28, 0.35);
        camera.shake(0.3);
        return true;
      }
      case 'web':
      case 'ward':
        return true;
      case 'frostPounce':
        this.powder(e.x, e.z, 8, 0.4, e.facing);
        return true;
    }
    return false;
  }

  powder(x: number, z: number, count: number, radius: number, angle: number): void {
    this.fx.dust(x, 0.05, z, count, radius, 1.8, 0.32, POWDER, 0.5, 0.8);
    this.fx.sparks(x, 0.08, z, angle, 0.7, count, 4, ICE);
  }

  puff(x: number, y: number, z: number, count: number, radius: number): void {
    this.fx.dust(x, y, z, count, radius, 1.4, 0.42, WHITE, 0.34, 1);
  }

  /** Something heavy meets the ice. */
  crash(x: number, z: number, size: number, angle: number): void {
    const { fx } = this;
    fx.marks.add(MARK.crack, x, z, 1.1 * size, 9, 0x18303e);
    fx.marks.add(MARK.ring, x, z, 1.6 * size, 0.35, 0x9fdcff, { power: 0.9 });
    this.powder(x, z, 11 * size, 0.35 * size, angle);
    fx.chunks(fx.ice, x, 0.2, z, angle, 8 * size, 3.8, 0.8);
    fx.lights.flash(x, 0.8, z, 0x80ccff, 13 * size, 0.22);
    fx.camera.shake(0.28);
  }

  handle(e: SimEvent, world: World): boolean {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'heroFrozen':
        marks.add(MARK.ring, e.x, e.z, 1.9, 0.45, 0xa8e2ff, { power: 1.8 });
        marks.add(MARK.ice, e.x, e.z, 1.25, 2.4, 0x6cc0f0, { power: 0.8 });
        this.puff(e.x, 0.3, e.z, 16, 0.7);
        fx.motes(e.x, 0.4, e.z, 26, 0.7, 1, ICE, 1, 0.055);
        lights.flash(e.x, 1.5, e.z, 0x90d8ff, 30, 0.5);
        camera.shake(0.4);
        this.cracked = 0;
        break;
      case 'struggle':
        this.cracked = Math.min(1, this.cracked + CHILL.struggle * 1.1);
        fx.chunks(fx.ice, e.x, 1.1, e.z, r(0, 6.3), 3, 2.6, 0.5);
        fx.sparks(e.x, 1.1, e.z, r(0, 6.3), 2, 6, 5, ICE);
        camera.shake(0.1);
        break;
      case 'heroThawed':
        for (let i = 0; i < 4; i++) fx.chunks(fx.ice, e.x, 0.5 + i * 0.35, e.z, i * 1.57, 6, 4.6, 0.9);
        fx.sparks(e.x, 1, e.z, 0, 3.1, 24, 8, ICE);
        marks.add(MARK.ring, e.x, e.z, 1.8, 0.35, 0xc8ecff, { power: 1.3 });
        this.puff(e.x, 0.6, e.z, 8, 0.5);
        camera.shake(0.25);
        break;
      case 'shotEnd':
        if (e.fire || e.petal) return false;
        fx.chunks(fx.ice, e.x, FLIGHT, e.z, e.broken ? e.angle + Math.PI : e.angle, e.broken ? 7 : 4, 4, 0.5);
        fx.sparks(e.x, FLIGHT, e.z, e.angle + Math.PI, 1.2, e.broken ? 22 : 12, e.broken ? 9 : 6, ICE);
        this.puff(e.x, FLIGHT, e.z, 3, 0.15);
        lights.flash(e.x, 1.4, e.z, e.broken ? 0xe0f4ff : 0x80ccff, e.broken ? 16 : 8, 0.18);
        if (e.broken) {
          marks.add(MARK.ring, e.x, e.z, 1.2, 0.28, 0xe0f4ff, { power: 1.2 });
          camera.kick(e.angle + Math.PI, 0.1);
        }
        break;
      case 'web':
        marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, {
          owner: OWNER.web + e.web,
          power: 0.8,
        });
        break;
      case 'webLands':
        marks.cancel(OWNER.web + e.web);
        marks.add(MARK.web, e.x, e.z, WEB.radius * 1.1, WEB.lasts, 0xd6e6f2, { power: 1 });
        fx.motes(e.x, 0.15, e.z, 12, 0.9, 0.5, [0.9, 1.1, 1.3], 0.7, 0.035);
        break;
      case 'iceWarn':
        marks.add(MARK.sector, e.x, e.z, e.radius, e.duration, DANGER, { owner: OWNER.nova + e.nova });
        break;
      case 'iceBurst':
        if (e.spikes) return false;
        marks.add(MARK.ring, e.x, e.z, e.radius * 1.2, 0.38, 0x9fdcff, { power: 2 });
        marks.add(MARK.burst, e.x, e.z, e.radius * 1.1, 0.45, 0x3090ff, { power: 1.5 });
        marks.add(MARK.crack, e.x, e.z, e.radius * 0.7, 10, 0x18303e);
        for (let i = 0; i < 6; i++) fx.chunks(fx.ice, e.x, 0.6, e.z, i * 1.05, 5, 6.4, 1);
        fx.sparks(e.x, 0.6, e.z, 0, 3.15, 40, 11, ICE);
        this.puff(e.x, 0.3, e.z, 14, e.radius * 0.5);
        lights.flash(e.x, 1.2, e.z, 0x80d0ff, 34, 0.35);
        camera.shake(0.35);
        break;
      case 'vent':
        if (e.phase === 'warn')
          marks.add(MARK.lane, e.x, e.z, VENT.half, e.duration, DANGER, {
            angle: e.angle,
            length: VENT.length / 2,
            owner: OWNER.vent + e.vent,
            power: 0.85,
          });
        else {
          marks.cancel(OWNER.vent + e.vent);
          marks.add(
            MARK.ice,
            e.x + dirX(e.angle) * 1.4,
            e.z + dirZ(e.angle) * 1.4,
            1.5,
            e.duration + 1,
            0x4fa4d8,
            {
              power: 0.45,
            },
          );
          lights.flash(e.x + dirX(e.angle), 0.9, e.z + dirZ(e.angle), 0x80ccff, 16, e.duration);
        }
        break;
      case 'sheet':
        marks.add(MARK.ice, e.x, e.z, e.radius * 1.08, e.duration, 0x5fb4e8, { power: 0.95 });
        this.puff(e.x, 0.1, e.z, 8, e.radius * 0.7);
        fx.sparks(e.x, 0.1, e.z, 0, 3.1, 14, 6, ICE);
        break;
      case 'plate': {
        const x = e.x - dirX(e.angle) * 0.6;
        const z = e.z - dirZ(e.angle) * 0.6;
        const last = e.left === 0;
        for (let i = 0; i < 3; i++)
          fx.chunks(fx.ice, x, 1.2 + i * 0.4, z, e.angle + i * 2.1, last ? 9 : 6, 5, 1.5);
        fx.sparks(x, 1.6, z, e.angle, 2, last ? 44 : 26, 11, ICE);
        this.puff(x, 1.2, z, 8, 0.5);
        marks.add(MARK.ring, e.x, e.z, last ? 3 : 2, 0.4, 0xc8ecff, { power: 1.5 });
        lights.flash(x, 1.9, z, 0xb0e4ff, last ? 34 : 20, 0.3);
        camera.shake(last ? 0.5 : 0.25);
        camera.hit(last ? 0.045 : 0.02);
        break;
      }
      case 'ward':
        if (e.up) {
          marks.add(MARK.ring, e.x, e.z, 1.9, 0.5, 0x80ccff, { power: 1.4 });
          fx.motes(e.x, 0.8, e.z, 24, 0.7, 0.8, ICE, 0.9, 0.05);
          lights.flash(e.x, 1.4, e.z, 0x80ccff, 14, 0.4);
          this.thread(e.by, e.enemy, world, 40);
        } else {
          for (let i = 0; i < 4; i++) fx.chunks(fx.ice, e.x, 1, e.z, i * 1.57, 5, 4.6, 0.8);
          fx.sparks(e.x, 1.1, e.z, 0, 3.1, 30, 9, ICE);
          marks.add(MARK.ring, e.x, e.z, 2.2, 0.4, 0xc8ecff, { power: 1.4 });
          lights.flash(e.x, 1.4, e.z, 0xb0e4ff, 22, 0.3);
        }
        break;
      case 'skip':
        this.powder(e.x, e.z, 7, 0.25, e.angle + Math.PI);
        break;
      case 'shot':
        break;
      default:
        return false;
    }
    return true;
  }

  /** Specks of ice that run from a wraith to the friend it protects. */
  private thread(from: number, to: number, world: World, count: number): void {
    const a = world.enemies.find((e) => e.id === from);
    const b = world.enemies.find((e) => e.id === to);
    if (!a || !b) return;
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const y = lerp(1.35, BODY[b.def.kind].middle, t) + Math.sin(t * Math.PI) * 0.35;
      this.fx.flare(
        lerp(a.x, b.x, t) + r(-0.05, 0.05),
        y,
        lerp(a.z, b.z, t) + r(-0.05, 0.05),
        r(0.05, 0.11),
        ICE,
        r(0.1, 0.25),
        0.7,
      );
    }
  }

  update(world: World, alpha: number, dt: number, frozen: boolean): void {
    this.showShots(world, alpha);
    this.showWebs(world);
    this.showWards(world, alpha);
    this.showNovas(world);
    this.showPrison(world, alpha);
    this.timer += dt;
    const beats = Math.min(3, Math.floor(this.timer / 0.03));
    this.timer %= 0.03;
    for (let i = 0; i < beats; i++) this.simmer(world);
    if (frozen) this.breathe(world, dt);
  }

  private showShots(world: World, alpha: number): void {
    const { bolts } = this;
    if (!bolts) return;
    const { list } = world.shots;
    let n = 0;
    for (const s of list) {
      if (s.element === 'fire' || s.element === 'poison' || n >= COUNT.bolts) continue;
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      this.turn.setFromUnitVectors(UP, v.set(dirX(s.angle), 0, dirZ(s.angle)));
      bolts.setMatrixAt(
        n++,
        this.place.compose(v.set(x, groundHeight(x, z) + FLIGHT, z), this.turn, this.size),
      );
      this.fx.flare(x, FLIGHT, z, 0.34, [0.5, 1.4, 2.6], 0.12, 0.6);
    }
    bolts.count = n;
    bolts.visible = n > 0;
    if (n > 0) bolts.instanceMatrix.needsUpdate = true;
  }

  private showWebs(world: World): void {
    let n = 0;
    for (const w of world.cold.webs) {
      if (w.wait <= 0 || n >= this.globs.length) continue;
      const mesh = this.globs[n++];
      const t = 1 - w.wait / WEB.flight;
      const x = lerp(w.fromX, w.x, t);
      const z = lerp(w.fromZ, w.z, t);
      const y = 0.7 * (1 - t) + Math.sin(t * Math.PI) * 1.9 + 0.1;
      mesh.visible = true;
      mesh.position.set(x, y, z);
      mesh.rotation.set(t * 9, t * 7, 0);
      mesh.scale.setScalar(0.8 + t * 1.1);
      this.fx.flare(x, y, z, 0.12, [0.8, 1, 1.2], 0.3, 0.5);
    }
    for (; n < this.globs.length; n++) this.globs[n].visible = false;
  }

  private showWards(world: World, alpha: number): void {
    let n = 0;
    for (const e of world.enemies) {
      if (!e.ward || e.state === 'dead' || n >= this.wards.length) continue;
      const { mesh, look } = this.wards[n++];
      const { middle, size } = BODY[e.def.kind];
      const x = lerp(e.px, e.x, alpha);
      const z = lerp(e.pz, e.z, alpha);
      const wide = (0.45 + size * 0.62) * e.size;
      mesh.visible = true;
      mesh.position.set(x, groundHeight(x, z) + middle * e.size * 0.95, z);
      mesh.rotation.y = e.id * 1.7 + e.facing * 0.4;
      mesh.scale.set(wide, (middle * 0.86 + 0.32) * e.size, wide);
      look.uniforms.uPower.value =
        smoothstep(0, 0.4, WARD.lasts - e.wardLeft) * smoothstep(0, 0.6, e.wardLeft);
      look.uniforms.uCrack.value = 1 - clamp(e.wardLeft / WARD.lasts, 0, 1);
    }
    for (; n < this.wards.length; n++) this.wards[n].mesh.visible = false;
  }

  /** The body swells with ice until it bursts. */
  private showNovas(world: World): void {
    const swelling = world.cold.novas.filter((n) => n.damage === null);
    this.novas.forEach(({ mesh, look }, i) => {
      const n = swelling[i];
      mesh.visible = n !== undefined;
      if (!n) return;
      const t = 1 - n.wait / NOVA.wait;
      const shake = Math.sin(n.wait * 90) * 0.03 * t;
      const size = 0.28 + smoothstep(0, 1, t) * 0.55;
      mesh.position.set(n.x + shake, groundHeight(n.x, n.z) + size * 0.7, n.z);
      mesh.rotation.y = n.id;
      mesh.scale.set(size, size * 1.15, size);
      look.uniforms.uPower.value = 0.7 + t * 0.5;
      look.uniforms.uCrack.value = t;
      if (Math.random() < 0.5) this.fx.motes(n.x, 0.4, n.z, 1, 0.5, 1.4, ICE, 0.6, 0.05);
    });
  }

  private showPrison(world: World, alpha: number): void {
    const p = world.player;
    const { mesh } = { mesh: this.prison };
    mesh.visible = p.chill.frozen > 0 && p.state !== 'dead';
    if (!mesh.visible) return;
    const x = lerp(p.px, p.x, alpha);
    const z = lerp(p.pz, p.z, alpha);
    mesh.position.set(x, groundHeight(x, z) + 0.95, z);
    mesh.rotation.y = 0.6;
    mesh.scale.set(0.72, 1.22, 0.72);
    this.prisonLook.uniforms.uPower.value = 1;
    this.prisonLook.uniforms.uCrack.value = this.cracked;
  }

  private simmer(world: World): void {
    const { fx } = this;
    const p = world.player;
    for (const v of world.cold.vents) {
      if (v.state === 'rest' || Math.abs(v.x - p.x) > 20 || Math.abs(v.z - p.z) > 14) continue;
      const [dx, dz] = [dirX(v.angle), dirZ(v.angle)];
      if (v.state === 'warn') {
        if (Math.random() < 0.5) fx.blow(v.x, 0.75, v.z, dx, dz, r(1, 2.4), 0.16, WHITE, 0.28, 0.6);
        continue;
      }
      for (let i = 0; i < 3; i++)
        fx.blow(
          v.x + dx * 0.2,
          r(0.35, 1.05),
          v.z + dz * 0.2,
          dx,
          dz,
          r(7, 11),
          r(0.26, 0.5),
          WHITE,
          r(0.3, 0.5),
          0.62,
        );
      fx.sparks(v.x + dx * 0.3, r(0.4, 1), v.z + dz * 0.3, v.angle, 0.16, 2, 16, ICE);
    }
    for (const e of world.enemies)
      if (e.ward && e.state !== 'dead' && Math.random() < 0.7) this.thread(e.ward.id, e.id, world, 1);
    const { value, frozen } = p.chill;
    if (value > 0.15 && Math.random() < value * 0.4)
      fx.motes(p.x, r(0.3, 1.4), p.z, 1, 0.35, frozen > 0 ? 0.1 : 0.4, ICE, 0.8, 0.04);
  }

  /** Whoever still breathes can be seen breathing. */
  private breathe(world: World, dt: number): void {
    this.breath += dt;
    if (this.breath < 2.3) return;
    const p = world.player;
    const running = Math.hypot(p.vx, p.vz) > 1;
    this.breath = running ? 1.1 : r(-0.3, 0.2);
    if (p.state === 'dead') return;
    const [dx, dz] = [dirX(p.facing), dirZ(p.facing)];
    for (let i = 0; i < 4; i++)
      this.fx.blow(
        p.x + dx * 0.26,
        1.58,
        p.z + dz * 0.26,
        dx,
        dz,
        r(0.4, 0.9),
        r(0.08, 0.13),
        WHITE,
        0.2,
        1.1,
      );
  }
}
