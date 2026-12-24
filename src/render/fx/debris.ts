import * as THREE from 'three';
import type { RoomField } from '../../sim/room/field.ts';
import { groundHeight } from '../scene/ground.ts';

const CAPACITY = 90;

interface Chunk {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  axis: THREE.Vector3;
  angle: number;
  spin: number;
  size: number;
  life: number;
}

/** Bits of stone and crystal that fly, bounce and come to rest. */
export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly chunks: Chunk[] = [];
  private next = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  /** Leaves fall slowly and are carried by the air. */
  private readonly light: boolean;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, light = false) {
    this.light = light;
    this.mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CAPACITY; i++) {
      this.chunks.push({
        position: new THREE.Vector3(0, -9, 0),
        velocity: new THREE.Vector3(),
        axis: new THREE.Vector3(0, 1, 0),
        angle: 0,
        spin: 0,
        size: 0,
        life: 0,
      });
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
    }
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
  ): void {
    const c = this.chunks[this.next];
    this.next = (this.next + 1) % CAPACITY;
    c.position.set(x, y, z);
    c.velocity.set(vx, vy, vz);
    c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    c.angle = Math.random() * 6;
    c.spin = (Math.random() - 0.5) * 30;
    c.size = size;
    c.life = life;
  }

  clear(): void {
    for (const c of this.chunks) c.life = 0;
  }

  /** Chunks bounce off the walls, so nothing comes to rest inside the rock. */
  update(dt: number, field: RoomField): void {
    let any = false;
    for (let i = 0; i < CAPACITY; i++) {
      const c = this.chunks[i];
      if (c.life <= 0) {
        if (c.size > 0) {
          c.size = 0;
          this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
          any = true;
        }
        continue;
      }
      any = true;
      c.life -= dt;
      c.velocity.y -= (this.light ? 6 : 16) * dt;
      if (this.light) {
        c.velocity.multiplyScalar(Math.max(0, 1 - 2.6 * dt));
        c.velocity.x += Math.sin(c.angle * 0.5) * 3 * dt;
      }
      c.position.addScaledVector(c.velocity, dt);
      if (field.wallDistance(c.position.x, c.position.z) < 0.05) {
        c.position.addScaledVector(c.velocity, -dt);
        c.velocity.x *= -0.35;
        c.velocity.z *= -0.35;
      }
      c.angle += c.spin * dt;
      const floor = groundHeight(c.position.x, c.position.z) + c.size * 0.05;
      if (c.position.y < floor) {
        c.position.y = floor;
        c.velocity.y = Math.abs(c.velocity.y) > 1 ? Math.abs(c.velocity.y) * 0.34 : 0;
        c.velocity.x *= 0.6;
        c.velocity.z *= 0.6;
        c.spin *= 0.5;
      }
      const s = c.size * Math.min(1, c.life * 2.5);
      this.matrix.compose(c.position, this.turn.setFromAxisAngle(c.axis, c.angle), this.size.setScalar(s));
      this.mesh.setMatrixAt(i, this.matrix);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
