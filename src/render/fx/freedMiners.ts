import * as THREE from 'three';
import { POWERS } from '../../content/items/uniques.ts';
import { clamp, lerp, lerpAngle, smoothstep } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import { HumanAnimator, type HumanInput } from '../characters/humanAnimator.ts';
import { MINER_STYLE } from '../characters/humanStyles.ts';
import { placeRoot } from '../characters/placement.ts';
import { P } from '../characters/pose.ts';
import { createSkinned } from '../characters/skinnedModel.ts';
import type { ModelLibrary } from '../models/library.ts';
import { type GhostMaterial, ghostMaterial } from './ghosts.ts';

const RAD = Math.PI / 180;

interface Soul {
  owner: number;
  body: THREE.SkinnedMesh;
  tool: THREE.Mesh;
  material: GhostMaterial;
  animator: HumanAnimator;
  input: HumanInput;
  root: THREE.Matrix4;
}

/** The dead who fight for whoever wears the Gravebound Gauntlets: miners made of pale light. */
export class FreedMiners {
  readonly group = new THREE.Group();
  /** Where they are, for sparks around them. */
  readonly at: THREE.Vector3[] = [];
  private readonly souls: Soul[] = [];

  constructor(library: ModelLibrary) {
    for (let i = 0; i < POWERS.gravebound.most; i++) {
      const material = ghostMaterial(0x5b9dff, 0.22);
      const animator = new HumanAnimator(MINER_STYLE);
      const body = createSkinned(library.get('miner'), material, animator.solver.matrices);
      const tool = new THREE.Mesh(library.get('pickaxe').geometry, material);
      for (const m of [body, tool]) {
        m.castShadow = m.receiveShadow = m.matrixAutoUpdate = m.frustumCulled = m.visible = false;
        m.renderOrder = 6;
        this.group.add(m);
      }
      this.souls.push({
        owner: -1,
        body,
        tool,
        material,
        animator,
        root: new THREE.Matrix4(),
        input: {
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
        },
      });
      this.at.push(new THREE.Vector3(0, -50, 0));
    }
  }

  update(world: World, alpha: number, dt: number): void {
    const { list } = world.allies;
    const { rise, sink, windup, time, speed } = POWERS.gravebound;
    for (let i = 0; i < this.souls.length; i++) {
      const soul = this.souls[i];
      const a =
        list.find((o) => o.id === soul.owner) ?? list.find((o) => !this.souls.some((s) => s.owner === o.id));
      soul.body.visible = soul.tool.visible = a !== undefined;
      this.at[i].y = -50;
      if (!a) {
        soul.owner = -1;
        continue;
      }
      const { animator, input: n } = soul;
      if (soul.owner !== a.id) {
        soul.owner = a.id;
        animator.reset();
      }
      n.x = lerp(a.px, a.x, alpha);
      n.z = lerp(a.pz, a.z, alpha);
      n.yaw = lerpAngle(a.pfacing, a.facing, alpha);
      n.vx = (a.x - a.px) * 60;
      n.vz = (a.z - a.pz) * 60;
      const t = Math.max(0, a.t - (1 - alpha) / 60);
      n.clip = a.state === 'strike' ? 'overhead' : a.state === 'rise' ? 'spawn' : null;
      n.key = `${a.id}${a.state}`;
      n.phase =
        a.state === 'rise'
          ? clamp(t / rise, 0, 1)
          : t < windup
            ? t / windup
            : t < windup + 0.1
              ? 1 + (t - windup) / 0.1
              : 2 + clamp((t - windup - 0.1) / (time - windup - 0.1), 0, 1);
      animator.update(n, dt);
      const pose = animator.current;
      const down = a.state === 'sink' ? smoothstep(0, sink, t) : 0;
      placeRoot(
        soul.root,
        n.x,
        n.z,
        n.yaw + pose[P.spin] * RAD,
        MINER_STYLE.scale,
        // They do not stand on the ground, and in the end they rise.
        pose[P.lift] + 0.06 + down * 1.4,
        pose[P.tip],
        pose[P.tilt],
      );
      soul.body.matrix.copy(soul.root);
      soul.tool.matrix.multiplyMatrices(soul.root, animator.solver.weapon);
      soul.body.matrixWorldNeedsUpdate = soul.tool.matrixWorldNeedsUpdate = true;
      const fresh = a.state === 'rise' ? smoothstep(0, rise, t) : 1;
      soul.material.uniforms.uPower.value = fresh * (1 - down) * Math.min(1.35, 0.95 + speed * 0.04);
      this.at[i].set(n.x, 1, n.z);
    }
  }
}
