import * as THREE from 'three';
import { SEAL_COUNT } from '../../content/realm.ts';
import { DREAD, RIFT, SHADOW, WELL } from '../../content/tomb.ts';
import { UNQUIET } from '../../content/unquietOne.ts';
import { clamp, damp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import { UnquietOne } from '../../sim/entities/unquietOne.ts';
import type { Rift, Well } from '../../sim/room/gloom.ts';
import type { World } from '../../sim/world.ts';
import type { FlameField } from '../fx/flames.ts';
import { Patches } from '../fx/groundPatch.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { Graveyard } from './graveyard.ts';
import { groundHeight } from './ground.ts';
import { Herd } from './herd.ts';
import type { WorldLights } from './lights.ts';

const COUNT = {
  candles: 12,
  shots: 40,
  spikes: 240,
  stones: 60,
  rifts: 14,
  wells: 5,
  blots: 7,
  bonds: 4,
} as const;
/** Half of what can be seen, in metres. */
const VIEW = { x: 22, z: 16 } as const;
/** Metres above the ground at which splinters fly. */
const FLIGHT = 0.95;
/** Height of the wick. */
const WICK = 1.33;
/** Seconds in which a crystal shoots out of the ground, stands, and sinks again. */
const SPIKE = { rises: 0.07, stands: 0.34, sinks: 0.45 } as const;
/** Steps of the thread between two bodies. */
const THREAD = 24;

/** A crack: a thread of light, then a wound with torn edges, and behind them nothing. */
const RIFT_BODY = /* glsl */ `
  vec2 p=vUv*uSize; float along=abs(vUv.y);
  float way=(n(vec2(p.y*1.3+uSeed,uSeed))-.5)*.62+(n(vec2(p.y*4.1,uSeed+7.))-.5)*.2; way*=1.-along*along;
  float ragged=(f3(vec2(p.y*3.1+uSeed,sign(p.x-way)*3.+uSeed))-.4)*.24;
  float half_=(uT*(uB+ragged)+.016)*(1.-pow(along,2.6)); half_*=step(along,1.);
  float d=abs(p.x-way)-half_;
  float inside=smoothstep(.02,-.02,d)*step(.03,uT);
  /* The far wall of the hole can be seen, the near one cannot. */
  vec2 q=p+vec2(deep.x*cos(uA)-deep.y*sin(uA),deep.x*sin(uA)+deep.y*cos(uA))*.5;
  float wall=smoothstep(-.02,.3,abs(q.x-way)-half_);
  vec3 stone=vec3(.05,.038,.062)*(.35+f3(p*5.+uSeed)*1.3);
  vec3 hole=mix(below(vWorld.xz+deep*7.,uTime)*1.5,stone,wall)*smoothstep(0.,.25,uT);
  float pulse=.7+.3*sin(uTime*5.+p.y*3.);
  float lip=exp(-max(d,0.)*mix(26.,7.,uT))*smoothstep(1.02,.9,along);
  col=hole*inside+vec3(.62,.16,1.9)*lip*(1.-inside)*mix(.24,1.35*pulse,uT)+vec3(1.4,.7,3.)*smoothstep(.05,.0,abs(d))*uT*.8*smoothstep(1.,.8,along);
  a=inside+(1.-inside)*smoothstep(.12,.0,d)*.55*step(along,1.);`;

/** A place that pulls. uT: how strong, uA: how long it has been turning. */
const WELL_BODY = /* glsl */ `
  float d=length(vUv); float ang=atan(vUv.x,vUv.y);
  float turn_=ang*2.-log(max(d,.03))*4.6-uA*3.2; float arms=pow(.5+.5*sin(turn_*1.),2.); float fine=pow(.5+.5*sin(turn_*3.+f3(vUv*5.)*3.),6.);
  float body=smoothstep(1.,.35,d);
  float carved=smoothstep(.09,.0,abs(fract(turn_*.159)-.5)*d*3.)*smoothstep(1.,.8,d)*smoothstep(.05,.2,d);
  float run=smoothstep(.16,.0,abs(fract(d*1.4+uA*.9)-.5))*body;
  float hole=smoothstep(uB+.03,uB-.03,d);
  col=vec3(.42,.14,1.35)*(arms*.42+fine*.5+run*.25)*body*uT+vec3(.2,.08,.62)*carved*(.32+uT*.3)*(1.-uT*.6);
  col=mix(col,below(vWorld.xz+deep*6.,uTime),hole*step(.02,uB));
  col+=vec3(1.2,.5,2.8)*smoothstep(.035,.0,abs(d-uB))*step(.02,uB)*uT;
  a=body*uT*.62+hole*.4;`;

/** A shadow that belongs to nobody. uA: 0 for a shade, 1 for the dread that has got hold of the hero. */
const BLOT_BODY = /* glsl */ `
  float ang=atan(vUv.x,vUv.y); float d=length(vUv);
  float fingers=n(vec2(ang*2.55+uSeed,uTime*1.7))*.5+n(vec2(ang*6.4+uSeed,uTime*2.6))*.3;
  float rim=mix(.44+fingers*.5+vUv.y*.1,.52+fingers*.46,uA);
  float shape=smoothstep(rim,rim-.24,d);
  /* Under the hero it leaves a ring free and reaches inwards. */
  shape*=mix(1.,smoothstep(.12,.42,d),uA*.4);
  float hem=smoothstep(.13,.0,abs(d-rim+.05));
  vec2 e=vec2(abs(vUv.x)-.13,vUv.y-.24); float eye=smoothstep(.05,.015,length(e*vec2(.62,1.5)-vec2(0.,e.x*.5)))*(1.-uA);
  float blink=smoothstep(-.96,-.9,sin(uTime*1.9+uSeed*3.));
  col=(vec3(.3,.08,.95)*hem*mix(.5,.9,uA)+vec3(2.6,1.7,4.6)*eye*blink)*uT;
  a=shape*.93*uT;`;

/** One of the places around the tomb. uT: how much is done, uA: 0 to 1 visible, uB: 1 when its seal is set. */
const SEAT_BODY = /* glsl */ `
  float d=length(vUv); float ang=atan(vUv.x,-vUv.y)/6.28318+.5;
  float line=smoothstep(.035,.0,abs(d-.93))+smoothstep(.02,.0,abs(d-.78))*.7;
  float teeth=smoothstep(.02,.0,abs(d-.855)-.03)*step(.5,fract(ang*32.+uTime*.06));
  /* A cross with a crown, the sign of the seals. */
  vec2 q=abs(vUv); float sign_=smoothstep(.05,.02,min(q.x,q.y))*step(max(q.x,q.y),.55)+smoothstep(.03,.0,abs(d-.34))*.8+smoothstep(.03,.0,abs(q.x+q.y-.55))*.6;
  float done=step(ang,uT)*smoothstep(.09,.0,abs(d-.855))*step(.001,uT);
  float wave=smoothstep(.16,.0,abs(d-fract(uTime*.45)))*.35*(1.-uB);
  vec3 gold=vec3(2.1,1.35,.42), pale=vec3(1.1,1.5,2.7); vec3 c=mix(gold,pale,uB);
  float breath=.72+.28*sin(uTime*2.6);
  col=c*((line+teeth*.6+sign_*.75)*mix(breath,.75,uB)+wave+done*2.2+smoothstep(1.,.0,d)*(.08+uT*.35+uB*.1))*uA*step(d,1.);
  a=smoothstep(1.,.7,d)*.5*uA;`;

/** Light that runs along a thread between two bodies. */
function threadMaterial(time: THREE.IUniform<number>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uPower: { value: 0 } },
    vertexShader:
      'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uPower;
      void main(){
        float x=(vUv.x-.5)*2.; float twist=sin(vUv.y*19.-uTime*5.)*.34;
        float one=smoothstep(.2,.0,abs(x-twist)), two=smoothstep(.2,.0,abs(x+twist));
        float soft=pow(max(0.,1.-abs(x)),2.)*.35;
        float runs=pow(.5+.5*sin(vUv.y*12.-uTime*7.),4.);
        vec3 c=vec3(.95,.3,2.6)*(one+two+soft)*(.55+runs*1.3);
        gl_FragColor=vec4(c*smoothstep(0.,.05,vUv.y)*smoothstep(1.,.95,vUv.y)*uPower,1.);
      }`,
  });
}

interface Spike {
  t: number;
  x: number;
  z: number;
  turn: number;
  size: number;
  leanX: number;
  leanZ: number;
}

interface Thread {
  mesh: THREE.Mesh;
  look: THREE.ShaderMaterial;
}

/** What the Forgotten Tombs have besides walls: candles, cracks, places that pull, shadows, crystals, threads and seals. */
export class TombView {
  readonly group = new THREE.Group();
  /** The hall of the Gravedigger. */
  readonly graveyard: Graveyard;
  private readonly herds: Herd[] = [];
  private readonly cold: Herd;
  private readonly warm: Herd;
  private readonly shots: Herd;
  private readonly spikes: Herd;
  private readonly stones: Herd;
  private readonly patches: Patches[];
  private readonly rifts: Patches;
  private readonly wells: Patches;
  private readonly blots: Patches;
  private readonly seats: Patches;
  private readonly wax: SculptMaterial;
  private readonly seals: THREE.Mesh[] = [];
  private readonly cores: THREE.Mesh[] = [];
  private readonly threads: Thread[] = [];
  private readonly standing: Spike[] = [];
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly lights: WorldLights;
  /** How brightly each candle burns, how far each crack is open, and how strong each well is. */
  private readonly burning = new Map<number, number>();
  private readonly torn = new Map<number, number>();
  private readonly turning = new Map<number, { power: number; turned: number; hole: number }>();
  /** How much of each shadow can be seen. The hero has number 0. */
  private readonly sunk = new Map<number, number>();
  private asked = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture, lights: WorldLights) {
    this.lights = lights;
    const herd = (name: string, most: number, material: THREE.Material, shadow = true): Herd => {
      const h = new Herd(library, name, material, most, this.group, { shadow });
      this.herds.push(h);
      return h;
    };
    this.cold = herd('tombCandle', COUNT.candles, createSculptMaterial(detail, 0.2));
    this.wax = createSculptMaterial(detail, 1);
    this.wax.u.uAura.value.setRGB(0.32, 0.16, 0.04);
    this.warm = herd('tombCandle', COUNT.candles, this.wax);
    const bright = createSculptMaterial(detail, 1.5);
    bright.u.uAura.value.setRGB(0.5, 0.12, 0.9);
    this.shots = herd('tombShard', COUNT.shots, bright, false);
    const dark = createSculptMaterial(detail, 1.1);
    dark.u.uAura.value.setRGB(0.14, 0.03, 0.3);
    this.spikes = herd('tombShard', COUNT.spikes, dark);
    this.stones = herd('pebbleA', COUNT.stones, createSculptMaterial(detail, 0.2));
    const patches = (count: number, order: number, body: string): Patches =>
      new Patches(count, order, this.time, body, this.group);
    this.wells = patches(COUNT.wells, -8.6, WELL_BODY);
    this.rifts = patches(COUNT.rifts, -8.5, RIFT_BODY);
    this.seats = patches(SEAL_COUNT, -8.4, SEAT_BODY);
    this.blots = patches(COUNT.blots, -7.5, BLOT_BODY);
    this.patches = [this.wells, this.rifts, this.seats, this.blots];
    this.graveyard = new Graveyard(library, detail, this.time, this.group);
    // A ball of nothing with a hem of light.
    const core = new THREE.ShaderMaterial({
      vertexShader:
        'varying vec3 vN; varying vec3 vV; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader:
        'varying vec3 vN; varying vec3 vV; void main(){ float k=1.-max(0.,dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(.9,.34,2.5)*pow(k,3.4)*2.4,1.); }',
    });
    for (let i = 0; i < COUNT.wells; i++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), core);
      mesh.visible = false;
      this.cores.push(mesh);
      this.group.add(mesh);
    }
    for (let i = 0; i < SEAL_COUNT; i++) {
      const look = createSculptMaterial(detail, 1.3);
      look.u.uAura.value.setRGB(0.12, 0.2, 0.42);
      const mesh = new THREE.Mesh(library.get('graveSeal').geometry, look);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      this.seals.push(mesh);
      this.group.add(mesh);
    }
    for (let i = 0; i < COUNT.bonds; i++) {
      const look = threadMaterial(this.time);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, THREAD), look);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.threads.push({ mesh, look });
      this.group.add(mesh);
    }
  }

  clear(): void {
    this.graveyard.clear();
    this.standing.length = 0;
    this.burning.clear();
    this.torn.clear();
    this.turning.clear();
    this.sunk.clear();
    this.asked = 0;
  }

  /** A crystal shoots out of the ground. `after` is in seconds. */
  spike(x: number, z: number, size: number, after = 0, leanX = 0, leanZ = 0): void {
    if (this.standing.length >= COUNT.spikes) this.standing.shift();
    this.standing.push({ t: -after, x, z, turn: Math.random() * 6.3, size, leanX, leanZ });
  }

  update(world: World, flames: FlameField, alpha: number, dt: number): void {
    this.time.value += dt;
    this.group.visible = world.map.look === 5;
    if (!this.group.visible) return;
    const p = world.player;
    const seen = (t: { x: number; z: number }): boolean =>
      Math.abs(t.x - p.x) < VIEW.x && Math.abs(t.z - p.z) < VIEW.z;
    for (const h of this.herds) h.begin();
    for (const s of this.patches) s.begin();
    for (const m of this.cores) m.visible = false;
    this.showCandles(world, seen, flames, dt);
    for (const r of world.gloom.rifts) if (seen(r)) this.showRift(r, dt);
    let n = 0;
    for (const w of world.gloom.wells) if (seen(w)) this.showWell(w, this.cores[n++], dt);
    this.showShots(world, alpha);
    this.showSpikes(dt);
    this.showBlots(world, alpha, dt);
    this.showThreads(world, alpha);
    this.showSeats(world, dt);
    this.graveyard.update(world, dt);
    for (const h of this.herds) h.end();
    for (const s of this.patches) s.end();
  }

  private showCandles(
    world: World,
    seen: (t: { x: number; z: number }) => boolean,
    flames: FlameField,
    dt: number,
  ): void {
    for (const c of world.gloom.candles) {
      this.lights.setCandle(c.id, c.lit);
      if (!seen(c)) continue;
      const before = this.burning.get(c.id) ?? (c.lit ? 1 : 0);
      const now = before + ((c.lit ? 1 : 0) - before) * damp(c.lit ? 7 : 16, dt);
      this.burning.set(c.id, now);
      const y = groundHeight(c.x, c.z);
      (now > 0.3 ? this.warm : this.cold).put(c.x, y, c.z, c.id * 2.3, 1.12);
      if (now < 0.02) {
        // A wick that still glimmers can be found in the dark.
        const glow = 0.75 + 0.25 * Math.sin(this.time.value * 2.4 + c.id * 1.9);
        flames.put(c.x, y + WICK * 1.1, c.z, 0.1 * glow, c.id * 1.7, 1.7 * glow);
        continue;
      }
      // Before it goes out it flickers, so nobody stands in the dark without a warning.
      const flicker =
        c.lit && c.left < 3 ? 0.72 + 0.28 * Math.sin(this.time.value * (9 + (3 - c.left) * 7)) : 1;
      // In a hall of the shadow the flame shows how much is left.
      const low = c.hall ? flicker * (0.35 + 0.75 * (c.radius / SHADOW.radius) ** 2) : flicker;
      flames.put(c.x, y + WICK * 1.12, c.z, 0.5 * now * low, c.id * 1.7, 1.5 * low);
      flames.put(c.x, y + WICK * 1.12, c.z, 0.26 * now * low, c.id * 1.7 + 4, 2.2 * low);
    }
  }

  private showRift(r: Rift, dt: number): void {
    const goal =
      r.state === 'open' ? 1 : r.state === 'warn' ? 0.12 + 0.06 * Math.sin(this.time.value * 40) : 0;
    const before = this.torn.get(r.id) ?? 0;
    const now = before + (goal - before) * damp(goal > before ? 22 : 7, dt);
    this.torn.set(r.id, now);
    const patch = this.rifts.put(r.x, r.z, 1.75, r.half + 0.25, r.angle, (r.id * 3.7) % 50);
    if (!patch) return;
    patch.u.uT.value = now;
    patch.u.uA.value = r.angle;
    patch.u.uB.value = RIFT.wide;
    if (now < 0.3) return;
    // Slabs that lose their hold tip towards the hole.
    for (let i = 0; i < 9; i++) {
      const a = i * 7.31 + r.id;
      const along = ((i + 0.5) / 9 - 0.5) * 2 * r.half;
      const side = (i % 2 ? 1 : -1) * (RIFT.wide + 0.24) * (1 - (along / r.half) ** 2 * 0.6);
      const x = r.x + dirX(r.angle) * along + dirZ(r.angle) * side;
      const z = r.z + dirZ(r.angle) * along - dirX(r.angle) * side;
      const size = (0.9 + (Math.sin(a) * 0.5 + 0.5) * 1.1) * now;
      this.stones.put(x, groundHeight(x, z) + 0.05 * now, z, a, size, size * 0.8, Math.sin(a * 3) * 0.5);
    }
  }

  private showWell(w: Well, core: THREE.Mesh | undefined, dt: number): void {
    const s = this.turning.get(w.id) ?? { power: 0, turned: w.id * 1.3, hole: 0 };
    this.turning.set(w.id, s);
    const pulls = w.state === 'pull';
    const into = pulls ? 1 - w.t / WELL.pull : w.state === 'warn' ? (1 - w.t / WELL.warn) * 0.4 : 0;
    s.power += ((pulls ? 1 : w.state === 'warn' ? 0.45 : 0) - s.power) * damp(6, dt);
    s.turned += dt * (0.12 + s.power * (0.7 + into * 1.6));
    // It opens, and in the last moment it closes before it bursts.
    const wide = pulls ? smoothstep(0, 0.2, into) * (1 - smoothstep(0.88, 1, into) * 0.75) : 0;
    s.hole += (wide - s.hole) * damp(14, dt);
    const patch = this.wells.put(w.x, w.z, WELL.radius, WELL.radius, 0, w.id);
    if (patch) {
      patch.u.uT.value = s.power;
      patch.u.uA.value = s.turned;
      patch.u.uB.value = s.hole * 0.13;
    }
    if (s.power > 0.05 && core) {
      const size = 0.12 + s.hole * 0.36 + Math.sin(this.time.value * 31) * 0.012;
      core.visible = true;
      core.position.set(w.x, 0.95, w.z);
      core.scale.setScalar(size * smoothstep(0.05, 0.4, s.power));
    }
    if (s.power < 0.2) return;
    // Everything loose goes round and round, and in.
    for (let i = 0; i < 9; i++) {
      const u = (s.turned * 0.42 + i / 9) % 1;
      const d = lerp(WELL.radius * 0.72, 0.35, u * u);
      const a = i * 2.4 + s.turned * 1.4 + u * u * 5;
      const size = Math.sin(u * Math.PI) * (1.1 + (i % 3) * 0.5) * s.power;
      const y = 0.15 + smoothstep(0.1, 0.9, u) * 0.85;
      this.stones.put(w.x + dirX(a) * d, y, w.z + dirZ(a) * d, a * 2, size, size, a * 3, a);
    }
  }

  private showShots(world: World, alpha: number): void {
    for (const s of world.shots.list) {
      if (s.element !== 'shadow') continue;
      const x = lerp(s.px, s.x, alpha);
      const z = lerp(s.pz, s.z, alpha);
      this.shots.put(x, groundHeight(x, z) + FLIGHT, z, s.angle, 1.5, 1.35, Math.PI / 2);
    }
  }

  private showSpikes(dt: number): void {
    const { standing } = this;
    for (let i = standing.length - 1; i >= 0; i--) {
      const s = standing[i];
      s.t += dt;
      if (s.t < 0) continue;
      const { rises, stands, sinks } = SPIKE;
      if (s.t > rises + stands + sinks) {
        standing.splice(i, 1);
        continue;
      }
      const up =
        s.t < rises ? smoothstep(0, rises, s.t) : 1 - smoothstep(rises + stands, rises + stands + sinks, s.t);
      const y = groundHeight(s.x, s.z) + (up - 1) * 0.9 * s.size + 0.35 * s.size;
      this.spikes.put(s.x, y, s.z, s.turn, 2.9 * s.size, 3.6 * s.size, s.leanX, s.leanZ);
    }
  }

  private blot(id: number, goal: number, x: number, z: number, turn: number, size: number, dt: number): void {
    const before = this.sunk.get(id) ?? 0;
    const now = before + (goal - before) * damp(goal > before ? 16 : 9, dt);
    if (now < 0.02 && goal === 0) {
      this.sunk.delete(id);
      return;
    }
    this.sunk.set(id, now);
    const patch = this.blots.put(x, z, size, size, turn, id % 40);
    if (!patch) return;
    patch.u.uT.value = now;
    patch.u.uA.value = id === 0 ? 1 : 0;
  }

  private showBlots(world: World, alpha: number, dt: number): void {
    const p = world.player;
    const dread = p.dread.left > 0 && p.state !== 'dead' ? 0.45 + 0.55 * (p.dread.left / DREAD.lasts) : 0;
    this.blot(0, dread, lerp(p.px, p.x, alpha), lerp(p.pz, p.z, alpha), 0, 1.25, dt);
    for (const e of world.enemies) {
      if (!e.def.stalks && e.def.kind !== 'unquietOne') continue;
      const down = e.sunken && e.state !== 'dead' ? 1 : 0;
      if (!down && !this.sunk.has(e.id)) continue;
      const big = e.def.role === 'boss' ? 1.9 : 1.15;
      this.blot(e.id, down, lerp(e.px, e.x, alpha), lerp(e.pz, e.z, alpha), e.facing, big, dt);
    }
  }

  private showThreads(world: World, alpha: number): void {
    let n = 0;
    for (const e of world.enemies) {
      const other = e.bond;
      // Both know each other. One thread is enough.
      if (!other || e.id > other.id || e.state === 'dead') continue;
      const thread = this.threads[n++];
      if (!thread) break;
      thread.mesh.visible = true;
      thread.look.uniforms.uPower.value = 0.75 + Math.sin(this.time.value * 3 + e.id) * 0.2;
      const at = thread.mesh.geometry.getAttribute('position');
      const x0 = lerp(e.px, e.x, alpha);
      const z0 = lerp(e.pz, e.z, alpha);
      const x1 = lerp(other.px, other.x, alpha);
      const z1 = lerp(other.pz, other.z, alpha);
      const long = Math.hypot(x1 - x0, z1 - z0) || 1;
      const [ax, az] = [(z1 - z0) / long, -(x1 - x0) / long];
      for (let k = 0; k <= THREAD; k++) {
        const u = k / THREAD;
        const y = 1.15 - Math.sin(u * Math.PI) * Math.min(0.55, long * 0.07);
        for (const s of [0, 1]) {
          const off = (s - 0.5) * 0.46;
          at.setXYZ(k * 2 + s, lerp(x0, x1, u) + ax * off, y, lerp(z0, z1, u) + az * off);
        }
      }
      at.needsUpdate = true;
    }
    for (; n < this.threads.length; n++) this.threads[n].mesh.visible = false;
  }

  private showSeats(world: World, dt: number): void {
    const boss = world.enemies.find((e) => e instanceof UnquietOne);
    const won = world.realm?.bosses.find((b) => b.spot.kind === 'unquietOne');
    const seats = boss instanceof UnquietOne ? boss.seats : [];
    const asks = boss instanceof UnquietOne && boss.ritual;
    this.asked += ((asks ? 1 : 0) - this.asked) * damp(2.4, dt);
    const places = won?.spot.seats ?? [];
    for (let i = 0; i < SEAL_COUNT; i++) {
      const at = places[i];
      const seat = seats[i];
      const seal = this.seals[i];
      const set = won?.record.won || seat?.done === true;
      seal.visible = at !== undefined && set;
      if (!at) continue;
      const shown = set ? 1 : this.asked;
      if (shown < 0.02) continue;
      const [x, z] = at;
      const { radius } = UNQUIET.ritual;
      const patch = this.seats.put(x, z, radius, radius, 0, i);
      if (patch) {
        patch.u.uT.value = set ? 0 : clamp(seat?.filled ?? 0, 0, 1);
        patch.u.uA.value = won?.record.won ? 0.4 : shown;
        patch.u.uB.value = set ? 1 : 0;
      }
      const y = groundHeight(x, z);
      seal.position.set(x, y + 0.05, z);
      seal.rotation.set(0, Math.atan2(x - (won?.spot.x ?? 0), z - (won?.spot.z ?? 0)), 0);
      seal.scale.setScalar(1.7);
    }
  }
}
