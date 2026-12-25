import * as THREE from 'three';
import { STANDING_CART } from '../../content/hazards.ts';
import { dirX, dirZ, lerp } from '../../shared/math.ts';
import type { Carts, StandingCart } from '../../sim/room/carts.ts';
import type { World } from '../../sim/world.ts';
import type { ModelLibrary } from '../models/library.ts';
import { castSimpleShadow } from '../models/shadowRange.ts';
import { groundHeight } from './ground.ts';
import type { Batch } from './propField.ts';
import type { WorldMesh } from './worldMesh.ts';

/** So many carts can roll at the same time. */
const MOST = 4;

/** Carts that somebody has pushed. As long as they stand, and when they lie there in pieces, the level draws them. */
export class RollingCarts {
  readonly group = new THREE.Group();
  private readonly meshes: THREE.Mesh[] = [];
  private readonly wrecks = new Map<number, Batch>();
  /** Which carts the level still shows. */
  private known: { mesh: WorldMesh; carts: Carts } | null = null;
  private time = 0;

  constructor(library: ModelLibrary, material: THREE.Material) {
    this.group.name = 'rolling carts';
    for (let i = 0; i < MOST; i++) {
      const mesh = new THREE.Mesh(library.get('mineCart').geometry, material);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      castSimpleShadow(mesh);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }

  /** Another game or another level. */
  private recall(mesh: WorldMesh, carts: Carts): void {
    if (this.known?.mesh === mesh && this.known.carts === carts) return;
    if (this.known?.mesh !== mesh) this.wrecks.clear();
    for (const w of this.wrecks.values()) w.hidden = new Uint8Array([1]);
    this.known = { mesh, carts };
    for (const c of carts.list) mesh.show(c.prop, c.stuck || c.state === 'stands');
  }

  /** It has met something harder than itself. */
  break(mesh: WorldMesh, prop: number, x: number, z: number, angle: number): void {
    mesh.show(prop, false);
    // It lies a little behind the place where it was stopped, or half of it would be in the rock.
    const [wx, wz] = [x - dirX(angle) * 0.35, z - dirZ(angle) * 0.35];
    const old = this.wrecks.get(prop);
    if (old) old.hidden = undefined;
    else this.wrecks.set(prop, mesh.wreck('wreckCart', wx, wz, 1, prop));
  }

  update(world: World, mesh: WorldMesh | null, alpha: number, dt: number): void {
    this.time += dt;
    if (mesh && mesh.id === world.map.id) this.recall(mesh, world.carts);
    let i = 0;
    for (const c of world.carts.list)
      if (c.state === 'rolls' && i < MOST) this.pose(this.meshes[i++], c, alpha);
    for (; i < MOST; i++) this.meshes[i].visible = false;
  }

  private pose(mesh: THREE.Mesh, c: StandingCart, alpha: number): void {
    mesh.visible = true;
    const x = lerp(c.px, c.x, alpha);
    const z = lerp(c.pz, c.z, alpha);
    const fast = c.speed / STANDING_CART.top;
    // Without rails every stone in its way lifts it.
    const rough = (c.loose ? 0.034 : 0.012) * fast;
    const jolt = Math.sin(this.time * 46) * rough;
    mesh.position.set(x, groundHeight(x, z) + 0.02 + Math.abs(jolt), z);
    // While it gets faster, it leans back.
    const lean = Math.max(0, 1 - c.t / STANDING_CART.gains) * 0.07;
    mesh.rotation.set(
      jolt * 1.8,
      c.angle - Math.PI / 2,
      lean + Math.sin(this.time * 31) * rough * 1.6,
      'YXZ',
    );
  }
}
