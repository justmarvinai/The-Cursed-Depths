import * as THREE from 'three';
import { ANCIENT } from '../../content/ancientRoot.ts';
import { damp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { AncientRoot } from '../../sim/entities/ancientRoot.ts';
import type { World } from '../../sim/world.ts';
import type { AncientActor } from '../characters/ancientActor.ts';
import { DANGER, type Emitter, PALE, type Rgb, r, VENOM } from './emitter.ts';
import { MARK } from './groundMarks.ts';
import { EARTH, type JungleEffects } from './jungleEffects.ts';

type EventOf<T extends SimEvent['type']> = Extract<SimEvent, { type: T }>;

const BLOOD: Rgb = [3.4, 0.35, 1.3];
const GOLD: Rgb = [4.6, 3.1, 1.1];
const DEG = Math.PI / 180;
/** Seconds between two rounds of small things in the air. */
const BEAT = 0.03;
/** A vein is a strip on the ground with this many steps, this many metres wide. */
const VEIN = { steps: 40, wide: 0.62 } as const;

/** Light that runs from a node through the ground to the heart. */
function veinMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPower: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uPower;
      void main(){
        float across=abs(vUv.x-.5)*2.;
        float core=smoothstep(.34,.0,across);
        float soft=pow(max(0.,1.-across),2.);
        float runs=pow(.5+.5*sin((vUv.y*3.+uTime*1.5)*6.2832),5.);
        float ends=smoothstep(0.,.06,vUv.y)*smoothstep(1.,.86,vUv.y);
        vec3 c=vec3(2.6,.22,1.)*(core*(.35+runs*1.9)+soft*.22);
        gl_FragColor=vec4(c*ends*uPower,1.);
      }`,
  });
}

/** What the Ancient Root does to its clearing. */
export class AncientEffects {
  readonly group = new THREE.Group();
  private readonly fx: Emitter;
  private readonly jungle: JungleEffects;
  private readonly veins: { mesh: THREE.Mesh; look: THREE.ShaderMaterial }[] = [];
  private timer = 0;
  private time = 0;
  private woken = 0;
  private withered = 0;

  constructor(fx: Emitter, jungle: JungleEffects) {
    this.fx = fx;
    this.jungle = jungle;
    for (let i = 0; i < ANCIENT.walls.turns.length; i++) {
      const look = veinMaterial();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, VEIN.steps), look);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      this.veins.push({ mesh, look });
      this.group.add(mesh);
    }
  }

  clear(): void {
    this.woken = this.withered = 0;
    for (const v of this.veins) {
      v.mesh.visible = false;
      v.look.uniforms.uPower.value = 0;
    }
  }

  // ---- Warnings

  windup(e: EventOf<'windup'>, world: World): void {
    const { marks } = this.fx;
    const root = world.enemies.find((n) => n.id === e.enemy);
    if (!(root instanceof AncientRoot) || !root.attack) return;
    const a = root.attack;
    const owner = e.enemy;
    switch (a.kind) {
      case 'rootLines':
      case 'rootRings':
        // The ground says where. The trunk only says that something comes.
        marks.add(MARK.ring, e.x, e.z, 3.6, e.duration, 0xff8040, { power: 0.9 });
        for (let i = 0; i < 10; i++) {
          const angle = r(0, 6.28);
          this.fx.dust(
            e.x + dirX(angle) * 2.6,
            0.05,
            e.z + dirZ(angle) * 2.6,
            2,
            0.4,
            0.8,
            0.36,
            EARTH,
            0.5,
            1,
          );
        }
        break;
      case 'rootFall':
        for (const c of root.clubs)
          if (c.mode === 'aim')
            marks.add(MARK.sector, c.x, c.z, a.reach, e.duration + a.active, DANGER, {
              owner: c.id,
              power: 1.3,
            });
        break;
      case 'grasp':
        marks.add(MARK.sector, root.goal.x, root.goal.z, a.reach, e.duration, DANGER, { owner, power: 1.1 });
        break;
      case 'rootSweep': {
        // Where it begins, and the way it will go.
        const { arm } = root;
        const { turn, reach, half } = ANCIENT.sweep;
        marks.add(MARK.lane, e.x, e.z, half + 0.1, e.duration, DANGER, {
          angle: arm.angle,
          length: reach / 2,
          owner,
          power: 1.2,
        });
        const wide = Math.min(0.75, turn[root.phase] / 4);
        for (let i = 0; i < 3; i++)
          marks.add(MARK.sector, e.x, e.z, reach, e.duration, DANGER, {
            angle: arm.angle + arm.dir * wide * (i + 0.5),
            arc: wide,
            owner,
            power: [0.55, 0.3, 0.15][i],
          });
        break;
      }
      case 'petals':
        marks.add(MARK.ring, e.x, e.z, 4.4, e.duration, 0xff60a8, { power: 1.1 });
        this.fx.motes(e.x, 3.2, e.z, 40, 1.4, 1.2, BLOOD, 1.2, 0.08);
        break;
      case 'glob':
        this.fx.motes(e.x, 1.8, e.z, 20, 1.2, 1, VENOM, 0.9, 0.07);
        break;
      case 'sow':
        this.fx.motes(e.x, 3.2, e.z, 30, 1, 1.4, GOLD, 1, 0.07);
        break;
      case 'mire':
        // Everything outside this line will be under water.
        marks.add(MARK.ring, e.x, e.z, ANCIENT.mire.dry, e.duration + ANCIENT.mire.rises, 0xb8f020, {
          power: 1.4,
        });
        break;
      case 'rootWalls':
      case 'roar':
        marks.add(MARK.ring, e.x, e.z, 4.6, e.duration, 0x9a50ff, { power: 0.9 });
        break;
    }
  }

  strike(e: EventOf<'strike'>, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    const kind = world.enemies.find((n) => n.id === e.enemy)?.attack?.kind;
    switch (kind) {
      case 'rootLines':
        camera.shake(0.24);
        this.jungle.leaves(e.x, 2.6, e.z, 9, 4);
        break;
      case 'rootRings':
        camera.shake(0.5);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 6.28;
          this.jungle.earth(e.x + dirX(a) * 2.7, e.z + dirZ(a) * 2.7, 0.9, 0.5);
        }
        break;
      case 'rootSweep':
        camera.shake(0.45);
        this.jungle.earth(e.x, e.z, 3, 1);
        break;
      case 'petals':
        marks.add(MARK.ring, e.x, e.z, 5, 0.5, 0xff80b8, { power: 1.6 });
        lights.flash(e.x, 3.4, e.z, 0xff60b0, 34, 0.5);
        this.jungle.leaves(e.x, 3, e.z, 9, 5);
        break;
      case 'glob':
        fx.sparks(e.x + dirX(e.facing) * 1.9, 1.8, e.z + dirZ(e.facing) * 1.9, e.facing, 0.7, 20, 7, VENOM);
        break;
      case 'sow':
        fx.motes(e.x, 3.2, e.z, 50, 1, 3, GOLD, 1.2, 0.07);
        marks.add(MARK.ring, e.x, e.z, 5, 0.5, 0xffc860, { power: 1.3 });
        lights.flash(e.x, 3.2, e.z, 0xffc060, 30, 0.4);
        break;
      case 'mire':
        camera.shake(0.7);
        lights.flash(e.x, 2, e.z, 0xb0f030, 40, 0.8);
        break;
      case 'rootWalls':
        camera.shake(0.6);
        break;
      case 'roar':
        this.cry(e.x, e.z);
        break;
    }
  }

  private cry(x: number, z: number): void {
    const { fx } = this;
    for (let i = 0; i < 3; i++)
      fx.marks.add(MARK.ring, x, z, 6 + i * 3, 0.6 + i * 0.25, i % 2 ? 0xff70b0 : 0xa050ff, { power: 1.5 });
    fx.lights.flash(x, 3, z, 0xff60a8, 60, 0.9);
    for (let i = 0; i < 6; i++) this.jungle.leaves(x + dirX(i) * 2, 3, z + dirZ(i) * 2, 6, 5);
    fx.camera.shake(0.9);
  }

  handle(e: SimEvent, world: World): void {
    const { fx } = this;
    const { marks, lights, camera } = fx;
    switch (e.type) {
      case 'club':
        if (e.phase === 'land') {
          marks.cancel(e.part);
          marks.add(MARK.crack, e.x, e.z, 1.7, 12, 0x0c0b07);
          marks.add(MARK.ring, e.x, e.z, 2.6, 0.38, 0xff9050, { power: 1.6 });
          this.jungle.earth(e.x, e.z, 2, 2.2);
          fx.sparks(e.x, 0.4, e.z, 0, 3.1, 20, 8, PALE);
          lights.flash(e.x, 1.2, e.z, 0xffb070, 22, 0.25);
          camera.shake(0.55);
          camera.hit(0.03);
        } else this.jungle.earth(e.x, e.z, 1.2, 0.8);
        break;
      case 'heart': {
        marks.add(MARK.ring, e.x, e.z, 5, 0.7, e.open ? 0xffb0d8 : 0x9040ff, { power: 1.6 });
        if (e.open) {
          // Now is the time.
          fx.motes(e.x, 3, e.z, 90, 1.2, 3, BLOOD, 1.8, 0.09);
          fx.sparks(e.x, 3, e.z, 0, 3.1, 50, 10, BLOOD);
          for (let i = 0; i < 5; i++) fx.chunks(fx.debris, e.x, 3, e.z, i * 1.26, 5, 5, 1);
          lights.flash(e.x, 3.4, e.z, 0xff70b8, 70, 0.9);
          camera.shake(0.8);
        } else camera.shake(0.35);
        break;
      }
      case 'nodeGone':
        fx.motes(e.x, 0.9, e.z, 60, 0.6, 2.6, BLOOD, 1.5, 0.08);
        fx.sparks(e.x, 0.8, e.z, 0, 3.1, 44, 9, BLOOD);
        for (let i = 0; i < 4; i++) fx.chunks(fx.debris, e.x, 0.9, e.z, i * 1.57, 6, 5, 0.9);
        this.jungle.leaves(e.x, 0.8, e.z, 12, 4);
        marks.add(MARK.ring, e.x, e.z, 3.4, 0.5, 0xff80c0, { power: 1.8 });
        marks.add(MARK.crack, e.x, e.z, 1.6, 30, 0x120810);
        lights.flash(e.x, 1.4, e.z, 0xff60b0, 46, 0.6);
        camera.shake(0.6);
        camera.hit(0.05);
        break;
      case 'swamp':
        if (e.rises)
          for (let i = 0; i < 28; i++) {
            const a = (i / 28) * 6.28;
            const d = ANCIENT.arena - 0.4;
            fx.sparks(e.x + dirX(a) * d, 0.1, e.z + dirZ(a) * d, a, 2, 5, 3.4, VENOM);
          }
        break;
      case 'shotEnd':
        fx.sparks(e.x, 0.9, e.z, e.angle + Math.PI, 1.3, e.broken ? 16 : 9, e.broken ? 7 : 5, BLOOD);
        this.jungle.leaves(e.x, 0.9, e.z, 2, 3, 0.6);
        if (e.broken) marks.add(MARK.ring, e.x, e.z, 1.1, 0.25, 0xffd0e8, { power: 1 });
        break;
      case 'boss':
        if (e.event === 'won') this.wither(world);
        break;
    }
  }

  private wither(world: World): void {
    const fight = world.realm?.bosses.find((b) => b.spot.kind === 'ancientRoot');
    if (!fight) return;
    const { x, z } = fight.spot;
    this.withered = 4.4;
    for (let i = 0; i < 8; i++) this.jungle.leaves(x + dirX(i) * 2, 3.4, z + dirZ(i) * 2, 9, 4);
  }

  // ---- Everything that goes on for longer than a moment

  follow(root: AncientRoot, actor: AncientActor, dt: number): void {
    const { fx } = this;
    const dead = root.state === 'dead';
    this.wake(root);
    this.timer += dt;
    const beats = Math.min(3, Math.floor(this.timer / BEAT));
    this.timer %= BEAT;
    const { heart, arm } = actor;
    for (let i = 0; i < beats; i++) {
      if (root.state === 'idle') continue;
      if (Math.random() < (root.open || root.phase > 1 ? 0.55 : 0.16) && !dead)
        fx.motes(
          heart.x + r(-0.4, 0.4),
          heart.y + 0.3,
          heart.z + r(-0.4, 0.4),
          1,
          0.4,
          1.1,
          BLOOD,
          1.4,
          0.06,
        );
      // Within reach: hit it here.
      if (root.open && Math.random() < 0.5)
        fx.motes(heart.x, heart.y + 0.5, heart.z, 1, 0.9, 0.8, GOLD, 0.6, 0.09);
      if (root.arm.out && actor.reach > 0.5)
        for (let k = 0; k < 3; k++) {
          const j = arm.joints[Math.floor(r(3, arm.joints.length))];
          fx.dust(j.x, 0.06, j.z, 1, 0.4, 1.6, 0.5, EARTH, 0.55, 1);
          if (Math.random() < 0.25) this.jungle.leaves(j.x, 0.4, j.z, 2, 3);
        }
      for (const c of root.clubs) {
        if (c.mode !== 'aim') continue;
        // The ground bulges where the root comes from.
        const a = c.facing;
        if (Math.random() < 0.7)
          fx.dust(
            c.x - dirX(a) * 3 + r(-0.4, 0.4),
            0.05,
            c.z - dirZ(a) * 3 + r(-0.4, 0.4),
            1,
            0.4,
            1,
            0.42,
            EARTH,
            0.55,
            1,
          );
      }
      for (const n of root.nodes) {
        if (n.mode === 'aim' && Math.random() < 0.5)
          this.jungle.earth(n.x + r(-0.7, 0.7), n.z + r(-0.7, 0.7), 0.6, 0.25);
        if (n.mode === 'lies' && Math.random() < 0.3)
          fx.motes(n.x + r(-0.4, 0.4), 1.1, n.z + r(-0.4, 0.4), 1, 0.3, 1.1, BLOOD, 1.2, 0.055);
      }
    }
    if (root.arm.out) fx.camera.shake(dt * 1.5);
    if (root.state === 'windup' && root.attack?.kind === 'grasp')
      fx.marks.follow(root.id, root.goal.x, root.goal.z, 0);
    for (const c of root.clubs) if (c.mode === 'aim') fx.marks.follow(c.id, c.x, c.z, 0);
    this.feed(root, dt);
  }

  /** It opens its eyes, and everything around it moves. */
  private wake(root: AncientRoot): void {
    if (root.state !== 'alert') {
      this.woken = 0;
      return;
    }
    const before = this.woken;
    this.woken = root.t;
    const now = (t: number): boolean => before < t && root.t >= t;
    for (let i = 0; i < 7; i++)
      if (now(0.35 + i * 0.18)) {
        const a = i * 2.4;
        this.jungle.earth(root.x + dirX(a) * 3.2, root.z + dirZ(a) * 3.2, 1.2, 0.9);
        this.fx.camera.shake(0.18);
      }
    if (now(2.1)) this.cry(root.x, root.z);
  }

  /** Three veins on the ground, as long as a node lives. */
  private feed(root: AncientRoot, dt: number): void {
    this.time += dt;
    root.nodes.forEach((n, i) => {
      const { mesh, look } = this.veins[i];
      const { uPower, uTime } = look.uniforms;
      const alive = n.mode === 'lies' ? 1 : 0;
      uPower.value += (alive - uPower.value) * damp(alive ? 3 : 7, dt);
      uTime.value = this.time;
      const show = uPower.value > 0.02;
      if (show && !mesh.visible) this.draw(mesh, root, i);
      mesh.visible = show;
    });
  }

  private draw(mesh: THREE.Mesh, root: AncientRoot, i: number): void {
    const n = root.nodes[i];
    const at = mesh.geometry.getAttribute('position');
    const away = ANCIENT.walls.turns[i] * DEG + 60 * DEG;
    const long = Math.hypot(n.x - root.x, n.z - root.z);
    const bend = (u: number): number =>
      (Math.sin(u * 9 + i * 2) * 0.32 + Math.sin(u * 21 + i) * 0.1) *
      smoothstep(0, 0.2, u) *
      smoothstep(1, 0.8, u);
    for (let k = 0; k <= VEIN.steps; k++) {
      const u = k / VEIN.steps;
      const d = lerp(1.9, long - 0.5, u);
      for (const s of [0, 1]) {
        const off = bend(u) + (s - 0.5) * VEIN.wide;
        // The first row of a plane is its upper edge, there the light begins.
        at.setXYZ(
          k * 2 + s,
          root.x + dirX(away) * d + dirZ(away) * off,
          0.07,
          root.z + dirZ(away) * d - dirX(away) * off,
        );
      }
    }
    at.needsUpdate = true;
  }

  update(world: World, dt: number): void {
    if (this.withered <= 0) return;
    this.withered -= dt;
    const fight = world.realm?.bosses.find((b) => b.spot.kind === 'ancientRoot');
    if (!fight || Math.random() > dt * 26) return;
    const { x, z } = fight.spot;
    this.jungle.leaves(x + r(-2, 2), r(2, 4), z + r(-2, 2), 2, 1.4);
    this.fx.motes(x + r(-1.5, 1.5), r(1, 3), z + r(-1.5, 1.5), 3, 0.5, 1.6, GOLD, 1.8, 0.05);
  }
}
