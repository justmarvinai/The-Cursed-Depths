import * as THREE from 'three';
import { GEYSER, JET, LUMP, SLAB } from '../../content/fire.ts';
import { clamp, damp, dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import { createSheetMaterial, type SheetMaterial } from '../fx/flames.ts';
import { createSculptMaterial, type SculptMaterial } from '../materials/sculptMaterial.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';

const COUNT = { jets: 5, columns: 4, lumps: 6 } as const;
/** Height of the mouth above the ground. */
const MOUTH = 0.56;

interface Flame {
  group: THREE.Group;
  look: SheetMaterial;
}

/** What the Lava Chambers have built into its floors and walls: mouths of fire, holes that spit, and floating basalt. */
export class HeatView {
  readonly group = new THREE.Group();
  private readonly library: ModelLibrary;
  private readonly detail: THREE.Texture;
  private readonly shared: SculptMaterial;
  private readonly flames: Flame[] = [];
  private readonly columns: Flame[] = [];
  private jets: THREE.Mesh[] = [];
  private geysers: THREE.Mesh[] = [];
  private slabs: { mesh: THREE.Mesh; material: SculptMaterial; y: number }[] = [];
  private readonly lumps: THREE.Mesh[] = [];
  private shown: World['heat'] | null = null;
  private time = 0;

  constructor(library: ModelLibrary, detail: THREE.Texture) {
    this.library = library;
    this.detail = detail;
    this.shared = createSculptMaterial(detail, 0.2);
    for (let i = 0; i < COUNT.jets; i++)
      this.flames.push(this.sheet(JET.half * 1.7, JET.length + 0.5, false));
    for (let i = 0; i < COUNT.columns; i++) this.columns.push(this.sheet(GEYSER.radius * 0.95, 4.6, true));
  }

  /** Two crossed flames look like a body from every side. */
  private sheet(half: number, length: number, up: boolean): Flame {
    const look = createSheetMaterial();
    look.uniforms.uSize.value.set(half, length);
    const group = new THREE.Group();
    const flat = new THREE.PlaneGeometry(half * 2, length).translate(0, length / 2, 0);
    for (const turn of up ? [0, Math.PI / 2] : [0.5, -0.5]) {
      const g = flat.clone();
      g.rotateY(turn);
      // Flat on the way along +z
      if (!up) g.rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(g, look);
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      group.add(mesh);
    }
    group.visible = false;
    this.group.add(group);
    return { group, look };
  }

  private add(name: string, material: THREE.Material, shadow = true): THREE.Mesh {
    const mesh = new THREE.Mesh(this.library.get(name).geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    if (shadow) castSimpleShadow(mesh);
    this.group.add(mesh);
    return mesh;
  }

  /** Models of the Lava Chambers arrive late, so nothing is built before a map needs it. */
  private place(world: World): void {
    const { heat } = world;
    this.shown = heat;
    for (const m of [...this.jets, ...this.geysers, ...this.slabs.map((s) => s.mesh)]) this.group.remove(m);
    this.jets = heat.jets.map((j) => {
      const mesh = this.add('lavaJet', this.shared);
      mesh.position.set(j.x, groundHeight(j.x, j.z), j.z);
      mesh.rotation.y = j.angle;
      return mesh;
    });
    this.geysers = heat.geysers.map((g) => {
      const mesh = this.add('lavaGeyser', this.shared, false);
      mesh.position.set(g.x, groundHeight(g.x, g.z), g.z);
      mesh.rotation.y = g.id * 1.7;
      return mesh;
    });
    this.slabs = heat.slabs.map((s) => {
      const material = createSculptMaterial(this.detail, 0.2);
      const mesh = this.add('lavaSlab', material);
      mesh.position.set(s.x, 0, s.z);
      mesh.rotation.y = s.id * 2.1;
      mesh.scale.setScalar(SLAB.radius / 1.15);
      return { mesh, material, y: 0 };
    });
    if (this.lumps.length === 0 && this.library.has('lavaLump'))
      for (let i = 0; i < COUNT.lumps; i++) this.lumps.push(this.add('lavaLump', this.shared));
    for (const m of this.lumps) m.visible = false;
  }

  update(world: World, dt: number): void {
    const { heat } = world;
    this.time += dt;
    if (heat !== this.shown) this.place(world);
    this.group.visible = world.map.look === 3;
    if (!this.group.visible) return;
    this.updateJets(world);
    this.updateGeysers(world);
    this.updateSlabs(world, dt);
    this.lumps.forEach((mesh, i) => {
      const l = heat.lumps[i];
      mesh.visible = l !== undefined;
      if (!l) return;
      const t = clamp(1 - l.wait / LUMP.flight, 0, 1);
      const y = 1.9 * (1 - t) + Math.sin(t * Math.PI) * LUMP.height + 0.2;
      mesh.position.set(lerp(l.fromX, l.x, t), y, lerp(l.fromZ, l.z, t));
      mesh.rotation.set(t * 7 + l.id, t * 5, l.id);
      mesh.scale.setScalar(1.25);
    });
  }

  private updateJets(world: World): void {
    let n = 0;
    world.heat.jets.forEach((j, i) => {
      const mesh = this.jets[i];
      const now = ((world.heat.clock / JET.period + j.beat) % 1) * JET.period;
      const shake = j.state === 'rest' ? 0 : Math.sin(this.time * 63 + i) * 0.012;
      mesh.position.set(j.x + shake, groundHeight(j.x, j.z), j.z);
      if (j.state !== 'blow' || n >= this.flames.length) return;
      const t = now - JET.warn;
      const { group, look } = this.flames[n++];
      group.visible = true;
      group.position.set(
        j.x + dirX(j.angle) * 0.3,
        MOUTH + groundHeight(j.x, j.z),
        j.z + dirZ(j.angle) * 0.3,
      );
      group.rotation.y = j.angle;
      look.uniforms.uTime.value = this.time + i;
      look.uniforms.uGrown.value = smoothstep(0, 0.12, t) * 1.05;
      look.uniforms.uPower.value = smoothstep(JET.blow, JET.blow - 0.22, t);
    });
    for (; n < this.flames.length; n++) this.flames[n].group.visible = false;
  }

  private updateGeysers(world: World): void {
    let n = 0;
    world.heat.geysers.forEach((g, i) => {
      const mesh = this.geysers[i];
      // The ground swells before it bursts.
      const swell = g.state === 'warn' ? 1 - g.t / GEYSER.warn : g.state === 'blow' ? 0.4 : 0;
      const shake = g.state === 'warn' ? Math.sin(this.time * 71 + i) * 0.012 * (0.4 + swell) : 0;
      mesh.position.x = g.x + shake;
      mesh.scale.set(1 + swell * 0.06, 1 + swell * 0.9, 1 + swell * 0.06);
      if (g.state !== 'blow' || n >= this.columns.length) return;
      const t = GEYSER.blow - g.t;
      const { group, look } = this.columns[n++];
      group.visible = true;
      group.position.set(g.x, groundHeight(g.x, g.z), g.z);
      group.rotation.y = 0.5 + i;
      look.uniforms.uTime.value = this.time + i;
      look.uniforms.uGrown.value = smoothstep(0, 0.09, t) * 1.1;
      look.uniforms.uPower.value = 1.3 * smoothstep(GEYSER.blow, GEYSER.blow - 0.2, t);
    });
    for (; n < this.columns.length; n++) this.columns[n].group.visible = false;
  }

  private updateSlabs(world: World, dt: number): void {
    world.heat.slabs.forEach((s, i) => {
      const part = this.slabs[i];
      const { mesh, material } = part;
      const goal = s.state === 'gone' ? -0.95 : s.state === 'cracks' ? -0.05 : 0;
      part.y += (goal - part.y) * damp(s.state === 'gone' ? 5 : 7, dt);
      const t = s.state === 'cracks' ? clamp(s.t / SLAB.holds, 0, 1) : 0;
      const shake = t * 0.03;
      mesh.visible = part.y > -0.85;
      mesh.position.set(
        s.x + Math.sin(this.time * 67 + i) * shake,
        part.y + Math.sin(this.time * 1.3 + i * 1.7) * 0.016,
        s.z + Math.cos(this.time * 59 + i) * shake,
      );
      mesh.rotation.x = Math.sin(this.time * 0.9 + i) * 0.012 + Math.sin(this.time * 31) * shake * 0.5;
      // It glows redder the longer it carries somebody.
      material.u.uCharge.value = t * (0.7 + 0.3 * Math.sin(this.time * 22));
    });
  }
}
