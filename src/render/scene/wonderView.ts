import * as THREE from 'three';
import { type BlessingId, CRITTERS, type CritterKind } from '../../content/wonders.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import type { Critter } from '../../sim/realm/critters.ts';
import type { Realm } from '../../sim/realm/realm.ts';
import type { Wonder } from '../../sim/realm/wonders.ts';
import type { World } from '../../sim/world.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import { Herd } from './herd.ts';
import type { WorldLights } from './lights.ts';

const RAD = Math.PI / 180;
const SIGNS: Readonly<Record<BlessingId, string>> = {
  hammer: 'signHammer',
  wind: 'signWind',
  stone: 'signStone',
  vein: 'signVein',
  hearth: 'signHearth',
};
const BODIES: Readonly<Record<CritterKind, string>> = {
  mouse: 'critterMouse',
  hare: 'critterHare',
  newt: 'critterNewt',
  frog: 'critterFrog',
  beetle: 'critterBeetle',
};
/** Seen from so far above, they have to be a little larger than life. */
const SIZE: Readonly<Record<CritterKind, number>> = {
  mouse: 1.65,
  hare: 1.25,
  newt: 1.7,
  frog: 1.6,
  beetle: 1.8,
};
const MOST = 40;
/** Where the sign floats above the bowl, where the gong hangs, and where the water stands. */
const SIGN = 1.52;
const HANGS = 1.82;
export const WATER = 0.3;
const SEEN = 24;

const WATER_VERTEX = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/** Dark at the edge, and light from far below that moves. A coin sends a ring over it. */
const WATER_FRAGMENT = /* glsl */ `
uniform float uTime, uRing, uSpent; varying vec2 vUv;
void main(){
  float d=length(vUv); if(d>1.) discard;
  float a=atan(vUv.y,vUv.x);
  float waves=sin(d*17.-uTime*1.7+sin(a*3.+uTime*.6)*.9)*.5+.5;
  float net=pow(.5+.5*sin(vUv.x*11.+uTime+sin(vUv.y*9.-uTime*.8)*1.6),6.)+pow(.5+.5*sin(vUv.y*10.-uTime*.9+sin(vUv.x*8.+uTime*.7)*1.7),6.);
  float ring=smoothstep(.13,0.,abs(d-uRing*1.3))*max(0.,1.-uRing);
  vec3 deep=mix(vec3(.02,.16,.2),vec3(.03,.045,.05),uSpent);
  vec3 glow=mix(vec3(.12,.85,.9),vec3(.1,.13,.14),uSpent);
  vec3 c=deep+glow*((1.-d)*.42+net*.22*(1.-d*.6)+waves*.06)+vec3(.75,1.3,1.35)*ring*1.4;
  gl_FragColor=vec4(c*smoothstep(1.,.86,d),1.);
}`;

interface Shown {
  wonder: Wonder;
  sign: THREE.Mesh | null;
  disc: THREE.Mesh | null;
  water: THREE.Mesh | null;
  /** 1 as long as there is something to get, then it fades. */
  alive: number;
}

/** What moves of the altars, wells and gongs, and the small animals of the layer. */
export class WonderView {
  readonly group = new THREE.Group();
  private readonly parts = new THREE.Group();
  private readonly library: ModelLibrary;
  private readonly material: THREE.Material;
  private readonly lights: WorldLights;
  private readonly herds: Partial<Record<CritterKind, Herd>> = {};
  private readonly water: THREE.ShaderMaterial;
  private readonly disc = new THREE.CircleGeometry(0.76, 40);
  private shown: Realm | null = null;
  private list: Shown[] = [];
  private loud = true;
  private time = 0;

  constructor(library: ModelLibrary, material: THREE.Material, lights: WorldLights) {
    this.library = library;
    this.material = material;
    this.lights = lights;
    this.disc.rotateX(-Math.PI / 2);
    this.water = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uRing: { value: 1 }, uSpent: { value: 0 } },
    });
    // One that nobody sees, so that the water is prepared before the first well.
    const first = new THREE.Mesh(this.disc, this.water);
    first.position.y = -20;
    this.group.add(this.parts, first);
    this.group.name = 'wonders';
  }

  private add(model: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(model).geometry, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    this.parts.add(mesh);
    return mesh;
  }

  private place(realm: Realm): void {
    this.shown = realm;
    this.parts.clear();
    this.list = realm.wonders.list.map((wonder) => {
      const { kind, gift, x, z, turn } = wonder.spot;
      const y = groundHeight(x, z);
      const sign = kind === 'shrine' ? this.add(SIGNS[gift ?? 'hearth']) : null;
      const disc = kind === 'gong' ? this.add('gongDisc') : null;
      const water = kind === 'well' ? new THREE.Mesh(this.disc, this.water) : null;
      if (water) this.parts.add(water);
      (sign ?? disc ?? water)?.position.set(x, y + (sign ? SIGN : disc ? HANGS : WATER), z);
      disc?.rotation.set(0, turn * RAD, 0, 'YXZ');
      return { wonder, sign, disc, water, alive: wonder.used < wonder.most ? 1 : 0 };
    });
    const { kind } = realm.critters;
    if (realm.critters.list.length > 0 && this.library.has(BODIES[kind]))
      this.herds[kind] ??= new Herd(this.library, BODIES[kind], this.material, MOST, this.group);
  }

  handle(e: SimEvent): void {
    if (e.type === 'gong') this.loud = e.loud;
  }

  update(world: World, dt: number): void {
    const { realm, player: p } = world;
    this.group.visible = realm !== null;
    if (!realm) return;
    if (this.shown !== realm) this.place(realm);
    this.time += dt;
    const { time } = this;
    this.water.uniforms.uTime.value = time;
    for (const s of this.list) {
      const { wonder, sign, disc, water } = s;
      const { x, z, id } = wonder.spot;
      const left = wonder.used < wonder.most;
      s.alive += ((left ? 1 : 0) - s.alive) * Math.min(1, dt * (left ? 8 : 2.6));
      if (sign) {
        // It rises once more and is gone.
        const gone = 1 - s.alive;
        sign.visible = s.alive > 0.02;
        sign.position.y = groundHeight(x, z) + SIGN + Math.sin(time * 1.7) * 0.05 + gone * 1.1;
        sign.rotation.y = Math.sin(time * 0.7) * 0.5 + gone * 9;
        // Leaning back a little, so that it can be read from above.
        sign.rotation.x = -0.45;
        sign.scale.setScalar(1.15 * Math.min(1, s.alive * 1.5));
        this.lights.setHollow(id, s.alive > 0.4);
      }
      if (disc) {
        const swing = (this.loud ? 0.5 : 0.16) * Math.exp(-wonder.since * 0.85);
        // Its face leans towards whoever looks from above.
        disc.rotation.x = -0.6 + Math.sin(wonder.since * 5.4) * swing;
        // While it still hums, it trembles.
        disc.position.x = x + Math.sin(time * 90) * 0.006 * Math.exp(-wonder.since * 1.6);
      }
      if (water && Math.hypot(x - p.x, z - p.z) < SEEN) {
        this.water.uniforms.uSpent.value = 1 - s.alive;
        // The coin needs a moment until it is down there.
        this.water.uniforms.uRing.value = Math.min(1, Math.max(0, wonder.since - 0.95) * 0.9);
      }
    }
    for (const k of CRITTERS) {
      const herd = this.herds[k];
      if (!herd) continue;
      herd.begin();
      if (k === realm.critters.kind)
        for (const c of realm.critters.list)
          if (c.out > 0.03 && Math.abs(c.x - p.x) < SEEN && Math.abs(c.z - p.z) < SEEN * 0.8)
            this.animal(herd, k, c);
      herd.end();
    }
  }

  private animal(herd: Herd, kind: CritterKind, c: Critter): void {
    const size = SIZE[kind] * (0.86 + c.tint * 0.3) * c.out;
    const t = this.time + c.tint * 40;
    const y = groundHeight(c.x, c.z);
    const runs = c.speed > 0;
    if (kind === 'hare' || kind === 'frog') {
      // One leap after the other. Between them they sit.
      const rate = c.speed > 2 ? 3.4 : 2.2;
      const leap = runs ? Math.abs(Math.sin(c.t * rate * Math.PI)) : 0;
      const high = leap * (c.speed > 2 ? 0.3 : 0.1);
      const breath = runs ? 0 : Math.sin(t * (kind === 'frog' ? 9 : 4)) * 0.02;
      const lean = runs
        ? -Math.cos(c.t * rate * Math.PI) * 0.35 * Math.sign(Math.sin(c.t * rate * Math.PI))
        : 0;
      herd.put(
        c.x,
        y + high,
        c.z,
        c.facing,
        size,
        size * (1 + leap * 0.12 + breath),
        lean,
        0,
        size * (1 + leap * 0.16),
      );
      return;
    }
    const quick = kind === 'newt' ? 15 : 30;
    const sway = runs ? Math.sin(t * quick) * (kind === 'newt' ? 0.3 : 0.1) : 0;
    const bob = runs && kind === 'mouse' ? Math.abs(Math.sin(t * 24)) * 0.03 : 0;
    // A mouse sits up and listens from time to time.
    const listens = kind === 'mouse' && !runs ? Math.max(0, Math.sin(t * 0.9) - 0.4) * 0.9 : 0;
    const nibble = !runs ? 1 + Math.sin(t * 12) * 0.018 : 1;
    herd.put(c.x, y + bob + listens * 0.05, c.z, c.facing + sway, size, size * nibble, -listens, 0);
  }
}
