import * as THREE from 'three';
import { CART, KEG, ROCKFALL, SPIKES } from '../../content/hazards.ts';
import type { RoomTemplate } from '../../content/rooms.ts';
import { clamp, damp, lerp, smoothstep } from '../../shared/math.ts';
import type { Hazards } from '../../sim/room/hazards.ts';
import type { World } from '../../sim/world.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './roomMesh.ts';

const COUNT = { spikes: 8, kegs: 8, bombs: 9, rocks: 6, potions: 6 } as const;
/** How far the bars of a tunnel rise for a cart, and how fast. */
const BARS = { rise: 2.35, up: 5.5, down: 9 } as const;
const FALL_TIME = 0.34;
const UP = new THREE.Vector3(0, 1, 0);

interface Part {
  mesh: THREE.Mesh;
  material: SculptMaterial;
}

interface KegPart extends Part {
  /** Axis it rolls around, and how far it has tipped over. */
  axis: THREE.Vector3;
  tip: number;
}

const q = new THREE.Quaternion();
const lay = new THREE.Quaternion();
const v = new THREE.Vector3();

/** Everything in a room that moves by itself: spikes, kegs, carts, falling rocks, dynamite and potions. */
export class TrapView {
  readonly group = new THREE.Group();
  /** Places where a fuse burns right now. Only the first `fuses` entries count. */
  readonly sparks: THREE.Vector3[] = Array.from(
    { length: COUNT.kegs + COUNT.bombs },
    () => new THREE.Vector3(),
  );
  fuses = 0;
  private readonly library: ModelLibrary;
  private readonly plates: THREE.Mesh[] = [];
  private readonly spikes: THREE.Mesh[] = [];
  /** Red light on a plate that is about to strike. */
  private readonly alarms: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private readonly kegs: KegPart[] = [];
  private readonly dynamite: Part[] = [];
  private readonly charges: Part[] = [];
  private readonly rocks: THREE.Mesh[] = [];
  private readonly potions: Part[] = [];
  private readonly cart: THREE.Mesh;
  private readonly bars: THREE.Mesh[] = [];
  private barsHeight = 0;
  private readonly track: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private hazards: Hazards | null = null;
  private time = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.library = library;
    const shared = createSculptMaterial(detail, 0.35);
    const plain = (name: string): THREE.Mesh => this.add(name, shared);
    const own = (name: string): Part => {
      const material = createSculptMaterial(detail, 0.6);
      return { mesh: this.add(name, material), material };
    };
    const square = new THREE.PlaneGeometry(1.86, 1.86).rotateX(-Math.PI / 2);
    for (let i = 0; i < COUNT.spikes; i++) {
      this.plates.push(plain('spikePlate'));
      this.spikes.push(plain('spikes'));
      const alarm = new THREE.Mesh(
        square,
        new THREE.ShaderMaterial({
          uniforms: { uT: { value: 0 } },
          vertexShader:
            'varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: /* glsl */ `
            varying vec2 vUv; uniform float uT;
            void main(){
              float d=max(abs(vUv.x),abs(vUv.y));
              float fill=smoothstep(uT+.03,uT-.03,d);
              gl_FragColor=vec4(vec3(1.,.042,.006)*(.12+fill*.38+smoothstep(.9,.96,d)*1.1),1.);
            }`,
          depthWrite: false,
          transparent: true,
          blending: THREE.AdditiveBlending,
        }),
      );
      this.group.add(alarm);
      this.alarms.push(alarm);
    }
    for (let i = 0; i < COUNT.kegs; i++)
      this.kegs.push({ ...own('powderKeg'), axis: new THREE.Vector3(1, 0, 0), tip: 0 });
    for (let i = 0; i < COUNT.bombs; i++) {
      this.dynamite.push(own('dynamite'));
      this.charges.push(own('charge'));
    }
    for (let i = 0; i < COUNT.rocks; i++) this.rocks.push(plain('boulder'));
    for (let i = 0; i < COUNT.potions; i++) this.potions.push(own('potion'));
    this.cart = plain('mineCart');
    this.bars.push(plain('bars'), plain('bars'));

    // A band of light on the track while a cart is on its way.
    this.track = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uPower: { value: 0 }, uDir: { value: 1 }, uTime: { value: 0 } },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv; uniform float uT; uniform float uPower; uniform float uDir; uniform float uTime;
          void main(){
            float e=1.-abs(vUv.x); float a=fract((vUv.y*uDir-abs(vUv.x)*.4)*.75-uTime*2.4);
            float arrow=smoothstep(.45,.6,a)*smoothstep(1.,.85,a)*smoothstep(0.,.2,e);
            float blink=.75+.25*sin(uTime*(8.+uT*16.));
            gl_FragColor=vec4(vec3(1.,.042,.006)*(.1+smoothstep(.09,.0,e)*.9+arrow*.5)*blink*uPower,1.);
          }`,
        depthTest: false,
        depthWrite: false,
        transparent: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.track.renderOrder = -8;
    this.track.frustumCulled = false;
    this.group.add(this.track);
    this.hideAll();
  }

  private add(name: string, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(name).geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    castSimpleShadow(mesh);
    this.group.add(mesh);
    return mesh;
  }

  private hideAll(): void {
    for (const o of this.group.children) o.visible = false;
  }

  /** Shows one of each, so their first real appearance needs no preparation. */
  showSamples(): void {
    for (const o of this.group.children) o.visible = o !== this.track || this.hazards?.rail != null;
    this.track.material.uniforms.uPower.value = 1;
  }

  /** Prepares the traps of another room. */
  place(template: RoomTemplate, hazards: Hazards): void {
    this.hazards = hazards;
    this.hideAll();
    this.barsHeight = 0;
    for (const k of this.kegs) k.tip = 0;
    hazards.spikes.forEach((s, i) => {
      for (const mesh of [this.plates[i], this.spikes[i], this.alarms[i]]) {
        if (!mesh) continue;
        mesh.position.set(s.x, groundHeight(s.x, s.z), s.z);
        mesh.scale.set(s.w / 0.9, 1, s.d / 0.9);
      }
      if (this.plates[i]) this.plates[i].visible = true;
    });
    if (!hazards.cart || !hazards.rail) return;
    let i = 0;
    for (const p of template.props) {
      const mesh = p.kind === 'bars' ? this.bars[i++] : undefined;
      if (!mesh) continue;
      mesh.visible = true;
      mesh.position.set(p.x, 0, p.z);
      mesh.rotation.y = ((p.turn ?? 0) * Math.PI) / 180;
    }
    this.layTrack(hazards);
  }

  private layTrack(hazards: Hazards): void {
    const points = hazards.rail?.points ?? [];
    const position = new Float32Array(points.length * 6);
    const uv = new Float32Array(points.length * 4);
    const index: number[] = [];
    let run = 0;
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = ((b.z - a.z) / l) * CART.radius;
      const nz = (-(b.x - a.x) / l) * CART.radius;
      if (i > 0) run += Math.hypot(p.x - a.x, p.z - a.z);
      const y = groundHeight(p.x, p.z) + 0.02;
      position.set([p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz], i * 6);
      uv.set([-1, run, 1, run], i * 4);
      if (i > 0) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    });
    this.track.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(index);
    this.track.geometry = g;
    this.track.material.side = THREE.DoubleSide;
  }

  update(world: World, alpha: number, dt: number): void {
    const h = world.hazards;
    if (h !== this.hazards) this.place(world.template, h);
    this.time += dt;
    this.fuses = 0;
    this.updateSpikes(h);
    this.updateKegs(h, alpha);
    this.updateCart(h, alpha, dt);
    this.updateRocks(h);
    this.updateBombs(world, alpha);
    this.potions.forEach((part, i) => {
      const it = world.pickups[i];
      part.mesh.visible = it !== undefined;
      if (!it) return;
      const hop = Math.max(0, 1 - it.t / 0.45);
      const y = 0.16 + Math.sin(this.time * 2.6 + it.id) * 0.06 + Math.sin(hop * Math.PI) * 0.9;
      part.mesh.position.set(it.x, groundHeight(it.x, it.z) + y, it.z);
      part.mesh.rotation.y = this.time * 1.4 + it.id;
      part.mesh.scale.setScalar(1.5);
      part.material.u.uAura.value.setRGB(0.1, 0.5, 0.16);
    });
  }

  private updateSpikes(h: Hazards): void {
    h.spikes.forEach((s, i) => {
      const mesh = this.spikes[i];
      if (!mesh) return;
      const alarm = this.alarms[i];
      alarm.visible = s.state === 'warn' || (s.state === 'up' && s.t < SPIKES.active);
      alarm.position.y = groundHeight(s.x, s.z) + 0.11;
      alarm.material.uniforms.uT.value = s.state === 'warn' ? s.t / SPIKES.warn : 1;
      let y = -0.95;
      if (s.state === 'warn') y = -0.72 + Math.sin(this.time * 70) * 0.012;
      else if (s.state === 'up') {
        const out = smoothstep(0, 0.05, s.t);
        y = -0.95 + out * 0.95 + Math.max(0, 0.08 - s.t) * 1.2;
        if (s.t > SPIKES.active + SPIKES.hold - 0.12) y -= 0.1;
      } else if (s.state === 'rest') y = lerp(-0.05, -0.95, smoothstep(0, 0.4, s.t));
      mesh.visible = y > -0.9;
      mesh.position.y = groundHeight(s.x, s.z) + y;
    });
  }

  private updateKegs(h: Hazards, alpha: number): void {
    this.kegs.forEach((part, i) => {
      const k = h.kegs[i];
      const { mesh, material } = part;
      mesh.visible = k !== undefined && k.state !== 'gone';
      if (!k || k.state === 'gone') {
        part.tip = 0;
        return;
      }
      const speed = Math.hypot(k.vx, k.vz);
      if (speed > 0.4) part.axis.set(k.vz / speed, 0, -k.vx / speed);
      const x = lerp(k.px, k.x, alpha);
      const z = lerp(k.pz, k.z, alpha);
      const y = groundHeight(x, z);
      part.tip = k.rolled === 0 ? 0 : smoothstep(0, 0.45, k.rolled);
      // Upright it stands on its bottom. Tipped over it rolls around its middle.
      lay.setFromUnitVectors(UP, part.axis);
      mesh.quaternion.identity().slerp(lay, part.tip);
      if (part.tip > 0)
        mesh.quaternion.premultiply(q.setFromAxisAngle(part.axis, (k.rolled / 0.36) * part.tip));
      v.copy(UP).applyQuaternion(mesh.quaternion).multiplyScalar(-0.44);
      mesh.position.set(x + v.x * part.tip, y + lerp(0, 0.36, part.tip) + v.y * part.tip, z + v.z * part.tip);
      const lit = k.state === 'lit';
      const left = clamp(k.fuse / KEG.fuse, 0, 1);
      material.u.uCharge.value = lit ? (0.6 + 0.4 * Math.sin(this.time * lerp(60, 18, left))) * 1.5 : 0;
      if (!lit) return;
      const swell = 1 + (1 - left) * 0.07;
      mesh.scale.setScalar(swell);
      this.spark(v.set(0, 0.98, 0).applyQuaternion(mesh.quaternion).add(mesh.position));
    });
    for (const part of this.kegs) if (part.material.u.uCharge.value === 0) part.mesh.scale.setScalar(1);
  }

  private spark(at: THREE.Vector3): void {
    if (this.fuses < this.sparks.length) this.sparks[this.fuses++].copy(at);
  }

  private updateCart(h: Hazards, alpha: number, dt: number): void {
    const c = h.cart;
    const { uniforms } = this.track.material;
    this.cart.visible = c?.state === 'moving' && Math.abs(c.px) < 50;
    if (!c) {
      this.track.visible = false;
      return;
    }
    const open = c.state === 'warn' || c.state === 'moving';
    const goal = open ? BARS.rise : 0;
    this.barsHeight += clamp(goal - this.barsHeight, -BARS.down * dt, BARS.up * dt);
    for (const b of this.bars) {
      const shake = open && this.barsHeight < goal ? Math.sin(this.time * 60) * 0.02 : 0;
      b.position.y = groundHeight(b.position.x, b.position.z) + this.barsHeight + shake;
    }
    uniforms.uTime.value = this.time;
    uniforms.uDir.value = c.dir;
    const warn = c.state === 'warn' ? 1 - c.t / CART.warn : 1;
    uniforms.uT.value = warn;
    const power = open ? 0.35 + warn * 0.65 : 0;
    uniforms.uPower.value += (power - uniforms.uPower.value) * damp(open ? 9 : 5, dt);
    this.track.visible = uniforms.uPower.value > 0.01;
    if (!this.cart.visible) return;
    const x = lerp(c.px, c.x, alpha);
    const z = lerp(c.pz, c.z, alpha);
    const rattle = Math.sin(this.time * 48) * 0.012;
    this.cart.position.set(x, groundHeight(x, z) + 0.02 + Math.abs(rattle), z);
    this.cart.rotation.set(rattle * 1.6, c.angle - Math.PI / 2, Math.sin(this.time * 31) * 0.02, 'YXZ');
  }

  private updateRocks(h: Hazards): void {
    this.rocks.forEach((mesh, i) => {
      const r = h.rocks[i];
      const left = r ? ROCKFALL.warn - r.t : 9;
      mesh.visible = r !== undefined && left < FALL_TIME;
      if (!r || !mesh.visible) return;
      const k = 1 - left / FALL_TIME;
      mesh.position.set(r.x, groundHeight(r.x, r.z) + 0.35 + (1 - k * k) * 10, r.z);
      mesh.rotation.set(r.id + k * 1.4, r.id * 2.1, k * 0.8);
      mesh.scale.setScalar(1.35);
    });
  }

  private updateBombs(world: World, alpha: number): void {
    for (const part of this.dynamite) part.mesh.visible = false;
    for (const part of this.charges) part.mesh.visible = false;
    let sticks = 0;
    let charges = 0;
    for (const b of world.bombs.list) {
      const part = b.kind === 'dynamite' ? this.dynamite[sticks++] : this.charges[charges++];
      if (!part) continue;
      const { mesh, material } = part;
      const x = lerp(b.px, b.x, alpha);
      const z = lerp(b.pz, b.z, alpha);
      mesh.visible = true;
      mesh.position.set(x, groundHeight(x, z) + lerp(b.py, b.y, alpha), z);
      const flying = b.returned !== null || b.t < b.flight;
      const urgent = flying ? 0.3 : 1 - clamp(b.fuse / (b.kind === 'dynamite' ? 0.65 : 1.3), 0, 1);
      material.u.uCharge.value = (0.5 + 0.5 * Math.sin(this.time * lerp(22, 70, urgent))) * (0.6 + urgent);
      if (b.kind === 'charge') {
        mesh.position.y -= 0.1;
        mesh.rotation.y = this.time * 2;
        mesh.scale.setScalar(1.35 + urgent * 0.2 * Math.sin(this.time * 40));
        continue;
      }
      mesh.scale.setScalar(1.55);
      if (b.returned) mesh.rotation.set(this.time * 24, b.returned.angle, 0, 'YXZ');
      else if (flying) mesh.rotation.set(this.time * 13, b.id, 0, 'YXZ');
      else mesh.rotation.set(Math.PI / 2, 0, b.id * 1.7, 'YXZ');
      this.spark(
        v.set(0.043, 0.252, 0.004).applyQuaternion(mesh.quaternion).multiplyScalar(1.55).add(mesh.position),
      );
    }
  }
}
