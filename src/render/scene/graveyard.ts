import * as THREE from 'three';
import { DIGGER } from '../../content/gravedigger.ts';
import { clamp, dirX, dirZ, smoothstep } from '../../shared/math.ts';
import { fromGrave, type Grave, Gravedigger } from '../../sim/entities/gravedigger.ts';
import type { World } from '../../sim/world.ts';
import { Patches } from '../fx/groundPatch.ts';
import { createSculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import { Herd } from './herd.ts';

const COUNT = { graves: 9, stones: 90, heaps: 7 } as const;
const { w: WIDE, d: LONG } = DIGGER.grave;
/** Earth around the hole, in metres. */
const RIM = 0.5;
/** Seconds in which a gravestone shoots out of the ground, stands, and sinks again. */
const STONE = { rises: 0.08, stands: 0.6, sinks: 0.6 } as const;
/** The coffin: seconds until it lies on the floor, until the floor opens below it, and until it is gone. */
const COFFIN = { falls: 0.42, lies: 1.3, sinks: 1.1 } as const;
/** His own grave: he falls, it closes. */
const LAST = { opens: 0.7, closes: 4.6, done: 6, size: 1.24, ahead: 1.55 } as const;

/**
 * A hole in the ground, seen with its walls. uT: how deep it is, uA: the warning before it opens, or a warm edge
 * for somebody who comes too close, uB: how far it has been filled, uC: its direction.
 */
const GRAVE_BODY = /* glsl */ `
  vec2 p=vUv*uSize; vec2 hs=uSize-${RIM.toFixed(2)}; vec2 m=hs-abs(p);
  float rag=(f3(p*2.6+uSeed)-.5)*.22; float edge=min(m.x,m.y)+rag+(uT-1.)*.7*step(.001,uT);
  /* How far the look goes down before it meets a wall. */
  vec2 q=vec2(deep.x*cos(uC)-deep.y*sin(uC),deep.x*sin(uC)+deep.y*cos(uC));
  vec2 sg=vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.); vec2 way=(sg*hs-p)/(sg*max(abs(q),vec2(.001)));
  float low=1.35*uT*(1.-uB); float s=clamp(min(way.x,way.y),0.,low); float wall=step(min(way.x,way.y),low-.001);
  vec2 hit=p+q*s;
  vec2 tc=mix(hit*3.2,vec2(way.x<way.y?hit.y:hit.x,s*1.5)*3.2,wall)+uSeed;
  float grain=f3(tc*1.5)*.7+n(tc*8.)*.3;
  vec3 earth=mix(vec3(.05,.034,.024),vec3(.3,.2,.13),grain*grain*1.5);
  earth*=1.+wall*.4*sin(s*13.+n(tc)*4.); 
  float bone=step(.975,h(floor(tc*5.)))*smoothstep(.5,.2,length(fract(tc*5.)-.5)); earth=mix(earth,vec3(.2,.19,.16),bone*.8);
  float light=mix(1.35,.16,smoothstep(0.,1.3,s)); vec3 hole=earth*light*mix(.75,1.,wall);
  float inside=smoothstep(-.012,.02,edge)*step(.002,uT);
  /* What has been thrown out lies around it. */
  float strewn=smoothstep(.02,.4,exp(edge*5.)*(.35+f3(p*5.+uSeed*2.)*1.3)-.16)*step(edge,0.)*uT;
  vec3 soil=mix(vec3(.04,.03,.022),vec3(.17,.12,.085),f3(p*7.+uSeed));
  col=hole*inside+soil*strewn*(1.-inside)*.8; a=inside+strewn*(1.-inside)*.85;
  /* The warning: a rectangle that fills from the middle, and the floor inside it breaks. */
  float shut=1.-step(.002,uT); float r=max(abs(p.x)/hs.x,abs(p.y)/hs.y); float in_=step(r,1.);
  float line=smoothstep(.075,.0,abs(min(m.x,m.y)))*step(r,1.06); float vein=smoothstep(.05,.0,abs(f3(p*1.9+uSeed)-.5))*in_;
  float fill=smoothstep(uA+.02,uA-.04,r)*in_;
  vec3 danger=vec3(1.,.046,.008);
  col+=shut*step(.001,uA)*danger*(line*1.2+fill*.34+in_*.1+vein*(.2+uA*1.1))*smoothstep(0.,.1,uA);
  a+=shut*step(.001,uA)*vein*uA*.8;
  /* Open: a thin warm hem, only for whoever stands next to it. */
  col+=(1.-shut)*danger*uA*.75*smoothstep(.07,.0,abs(edge))*(1.-uB)*(.8+.2*sin(uTime*5.));`;

interface Stone {
  t: number;
  x: number;
  z: number;
  turn: number;
  size: number;
  lean: number;
}

/** A grave that closes over somebody at once: the power of his spade. */
interface Burial {
  t: number;
  x: number;
  z: number;
  size: number;
  turn: number;
}

const from = new THREE.Vector3();
const turned = new THREE.Quaternion();
const big = new THREE.Vector3();
const flat = new THREE.Quaternion();
const yaw = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);
const at = new THREE.Vector3();

/** Everything that the Gravedigger does to the floor of his hall. */
export class Graveyard {
  readonly patches: Patches;
  readonly herds: Herd[];
  /** Where the coffin hangs on his back in this moment. */
  readonly load = new THREE.Matrix4();
  private readonly stones: Herd;
  private readonly heaps: Herd;
  private readonly coffin: THREE.Mesh;
  private readonly standing: Stone[] = [];
  private readonly burials: Burial[] = [];
  /** Seconds since the coffin has been thrown off, or negative. */
  private thrown = -1;
  private readonly start = new THREE.Matrix4();
  /** Called when the coffin hits the floor, and when it is swallowed. */
  private landed = false;
  private swallowed = false;

  constructor(
    library: ModelLibrary,
    detail: THREE.Texture,
    time: THREE.IUniform<number>,
    parent: THREE.Group,
  ) {
    this.patches = new Patches(COUNT.graves, -8.55, time, GRAVE_BODY, parent);
    const stone = createSculptMaterial(detail, 0.35);
    this.stones = new Herd(library, 'tombRowStone', stone, COUNT.stones, parent);
    this.heaps = new Herd(library, 'tombHeap', createSculptMaterial(detail, 0.2), COUNT.heaps, parent);
    this.herds = [this.stones, this.heaps];
    this.coffin = new THREE.Mesh(library.get('tombDiggerCoffin').geometry, createSculptMaterial(detail, 0.4));
    this.coffin.castShadow = this.coffin.receiveShadow = true;
    castSimpleShadow(this.coffin);
    this.coffin.matrixAutoUpdate = false;
    this.coffin.visible = false;
    parent.add(this.coffin);
  }

  clear(): void {
    this.standing.length = 0;
    this.burials.length = 0;
    this.thrown = -1;
    this.coffin.visible = false;
  }

  /** One gravestone of a row. */
  stone(x: number, z: number, turn: number, size: number): void {
    if (this.standing.length >= COUNT.stones) this.standing.shift();
    this.standing.push({ t: 0, x, z, turn, size, lean: (Math.random() - 0.5) * 0.5 });
  }

  bury(x: number, z: number, size: number): void {
    this.burials.push({ t: 0, x, z, size, turn: Math.random() * 6.3 });
  }

  /** The chains have given way. */
  throwCoffin(): void {
    this.thrown = 0;
    this.landed = this.swallowed = false;
    this.start.copy(this.load);
  }

  /** What has happened to the coffin since the last picture, and where. */
  news(): { what: 'lands' | 'sinks'; x: number; z: number } | null {
    if (this.thrown < 0) return null;
    const { x, z } = at.setFromMatrixPosition(this.coffin.matrix);
    if (!this.landed && this.thrown > COFFIN.falls) {
      this.landed = true;
      return { what: 'lands', x, z };
    }
    if (!this.swallowed && this.thrown > COFFIN.falls + COFFIN.lies) {
      this.swallowed = true;
      return { what: 'sinks', x, z };
    }
    return null;
  }

  update(world: World, dt: number): void {
    const boss = world.realm?.bosses.find((b) => b.body instanceof Gravedigger)?.body;
    const digger = boss instanceof Gravedigger ? boss : null;
    this.patches.begin();
    for (const h of this.herds) h.begin();
    if (digger) {
      for (const g of digger.graves) this.showGrave(g, world.player, dt);
      if (digger.state === 'dead') this.showLast(digger);
    }
    for (let i = this.burials.length - 1; i >= 0; i--) {
      const b = this.burials[i];
      b.t += dt;
      if (b.t > 1.5) {
        this.burials.splice(i, 1);
        continue;
      }
      const wide = 0.62 * b.size;
      this.put(
        b.x,
        b.z,
        wide,
        1.05 * b.size,
        b.turn,
        b.x * 3 + b.z,
        smoothstep(0, 0.16, b.t),
        0,
        smoothstep(0.55, 1.4, b.t),
      );
    }
    this.showStones(dt);
    this.showCoffin(dt);
    this.patches.end();
    for (const h of this.herds) h.end();
  }

  private put(
    x: number,
    z: number,
    wide: number,
    long: number,
    turn: number,
    seed: number,
    open: number,
    warn: number,
    filled: number,
  ): void {
    const patch = this.patches.put(x, z, wide + RIM, long + RIM, turn, Math.abs(seed) % 50);
    if (!patch) return;
    patch.u.uT.value = open;
    patch.u.uA.value = warn;
    patch.u.uB.value = filled;
    patch.u.uC.value = turn;
  }

  private showGrave(g: Grave, p: { x: number; z: number }, dt: number): void {
    void dt;
    const seed = g.id * 3.7;
    if (g.state === 'warn') {
      const warn = clamp(1 + g.t / DIGGER.dig.warn, 0.02, 1);
      this.put(g.x, g.z, WIDE, LONG, g.angle, seed, 0, warn, 0);
      return;
    }
    const open = g.state === 'open' ? smoothstep(0, 0.14, g.t) : 1;
    const filled = g.state === 'fills' ? smoothstep(0, DIGGER.grave.fills, g.t) : 0;
    const near = smoothstep(2.6, 0.5, fromGrave(g, p.x, p.z));
    this.put(g.x, g.z, WIDE, LONG, g.angle, seed, open, near, filled);
    this.heap(g.x, g.z, g.angle, g.id % 2 ? 1 : -1, open * (1 - filled), 1);
  }

  /** The earth lies on one side of the hole. */
  private heap(x: number, z: number, angle: number, side: number, up: number, size: number): void {
    if (up < 0.04) return;
    const off = side * (WIDE * size + 0.42);
    const [hx, hz] = [x + dirZ(angle) * off, z - dirX(angle) * off];
    this.heaps.put(hx, groundHeight(hx, hz), hz, angle, 1.08 * size, Math.max(0.05, up) * 1.05 * size);
  }

  /** The last hole is his own. */
  private showLast(d: Gravedigger): void {
    if (d.t < LAST.opens || d.t > LAST.done) return;
    const [x, z] = [d.x + dirX(d.facing) * LAST.ahead, d.z + dirZ(d.facing) * LAST.ahead];
    const open = smoothstep(LAST.opens, LAST.opens + 0.9, d.t);
    const filled = smoothstep(LAST.closes, LAST.done, d.t);
    this.put(x, z, WIDE * LAST.size, LONG * LAST.size, d.facing, 17, open, 0, filled);
    this.heap(x, z, d.facing, 1, open * (1 - filled), LAST.size);
  }

  private showStones(dt: number): void {
    const { standing } = this;
    const { rises, stands, sinks } = STONE;
    for (let i = standing.length - 1; i >= 0; i--) {
      const s = standing[i];
      s.t += dt;
      if (s.t > rises + stands + sinks) {
        standing.splice(i, 1);
        continue;
      }
      const up =
        s.t < rises ? smoothstep(0, rises, s.t) : 1 - smoothstep(rises + stands, rises + stands + sinks, s.t);
      const y = groundHeight(s.x, s.z) - (1 - up) * 1.05 * s.size;
      this.stones.put(s.x, y, s.z, s.turn, s.size, s.size, 0.12, s.lean * 0.5);
    }
  }

  private showCoffin(dt: number): void {
    if (this.thrown < 0) return;
    this.thrown += dt;
    const { falls, lies, sinks } = COFFIN;
    if (this.thrown > falls + lies + sinks) {
      this.thrown = -1;
      this.coffin.visible = false;
      return;
    }
    this.coffin.visible = true;
    this.start.decompose(from, turned, big);
    const u = Math.min(1, this.thrown / falls);
    // It tips over backwards and comes to rest on the floor, with its lid up.
    const angle = Math.atan2(-this.start.elements[8], -this.start.elements[10]);
    flat.setFromAxisAngle(UP, angle).multiply(yaw.setFromAxisAngle(SIDE, Math.PI / 2));
    turned.slerp(flat, smoothstep(0, 1, u));
    const down = smoothstep(falls + lies, falls + lies + sinks, this.thrown);
    const floor = groundHeight(from.x, from.z) + 0.03 - down * 0.55 * big.y;
    const hop =
      u >= 1
        ? Math.max(0, Math.sin((this.thrown - falls) * 13)) * 0.12 * Math.exp(-(this.thrown - falls) * 9)
        : 0;
    from.y += (floor - from.y) * u * u;
    from.y += hop;
    from.x += Math.sin(angle) * u * 0.9;
    from.z += Math.cos(angle) * u * 0.9;
    this.coffin.matrix.compose(from, turned, big);
    this.coffin.matrixWorldNeedsUpdate = true;
  }
}
