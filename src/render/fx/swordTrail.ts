import * as THREE from 'three';
import type { WeaponSample } from '../characters/placement.ts';

const MAX = 90;
const LIFE = 0.16;

/** The bright arc a blade leaves in the air. */
export class SwordTrail {
  readonly mesh: THREE.Mesh;
  private readonly bases = Array.from({ length: MAX }, () => new THREE.Vector3());
  private readonly tips = Array.from({ length: MAX }, () => new THREE.Vector3());
  private readonly ages = new Float32Array(MAX);
  private readonly starts = new Uint8Array(MAX);
  private head = 0;
  private count = 0;
  private readonly position: THREE.BufferAttribute;
  private readonly info: THREE.BufferAttribute;
  private readonly color: THREE.IUniform<THREE.Color> = { value: new THREE.Color(1, 1, 1) };
  private readonly power: THREE.IUniform<number> = { value: 1 };

  constructor() {
    const g = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(MAX * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.info = new THREE.BufferAttribute(new Float32Array(MAX * 4), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.position);
    g.setAttribute('aInfo', this.info);
    const index = new THREE.BufferAttribute(new Uint16Array(MAX * 6), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(index);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uColor: this.color, uPower: this.power },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec2 aInfo; varying vec2 vI; void main(){ vI=aInfo; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: /* glsl */ `
          varying vec2 vI; uniform vec3 uColor; uniform float uPower;
          void main(){
            float fade=pow(max(0.,1.-vI.x),1.6); float v=clamp(vI.y,0.,1.);
            float body=pow(v,2.4)*.5*smoothstep(1.,.96,v);
            float edge=smoothstep(.8,.95,v)*smoothstep(1.,.965,v);
            float lines=.75+.25*sin(v*46.+vI.x*3.);
            float a=(body*lines+edge*1.5)*fade*uPower;
            gl_FragColor=vec4(uColor*a*1.5,1.);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  start(color: number, power: number): void {
    this.color.value.setHex(color);
    this.power.value = power;
  }

  clear(): void {
    this.count = 0;
  }

  /** Adds the blade positions since the last frame. `fresh` begins a new, separate arc. */
  add(samples: readonly WeaponSample[], count: number, fresh: boolean): void {
    for (let i = 0; i < count; i++) {
      this.head = (this.head + 1) % MAX;
      this.bases[this.head].copy(samples[i].base);
      this.tips[this.head].copy(samples[i].tip);
      this.ages[this.head] = 0;
      this.starts[this.head] = fresh && i === 0 ? 1 : 0;
      this.count = Math.min(MAX, this.count + 1);
    }
  }

  update(dt: number): void {
    const p = this.position;
    const index = this.mesh.geometry.getIndex();
    if (!index) return;
    let n = 0;
    let tri = 0;
    for (let k = this.count - 1; k >= 0; k--) {
      const i = (this.head - k + MAX * 2) % MAX;
      this.ages[i] += dt;
      if (this.ages[i] > LIFE) {
        this.count = Math.min(this.count, k);
        continue;
      }
      p.setXYZ(n * 2, this.bases[i].x, this.bases[i].y, this.bases[i].z);
      p.setXYZ(n * 2 + 1, this.tips[i].x, this.tips[i].y, this.tips[i].z);
      const age = this.ages[i] / LIFE;
      this.info.setXY(n * 2, age, 0);
      this.info.setXY(n * 2 + 1, age, 1);
      if (n > 0 && this.starts[i] === 0) {
        const o = n * 2;
        index.setX(tri, o - 2);
        index.setX(tri + 1, o - 1);
        index.setX(tri + 2, o);
        index.setX(tri + 3, o);
        index.setX(tri + 4, o - 1);
        index.setX(tri + 5, o + 1);
        tri += 6;
      }
      n++;
    }
    this.mesh.geometry.setDrawRange(0, tri);
    this.mesh.visible = tri > 0;
    p.needsUpdate = this.info.needsUpdate = index.needsUpdate = true;
  }
}
