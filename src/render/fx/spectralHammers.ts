import * as THREE from 'three';
import { HAMMER_ORBIT as ORBIT } from '../../content/weapons.ts';
import { dirX, dirZ, lerp, smoothstep } from '../../shared/math.ts';
import type { World } from '../../sim/world.ts';
import type { HeroActor } from '../characters/heroActor.ts';
import type { WeaponSample } from '../characters/placement.ts';
import { groundHeight } from '../scene/ground.ts';
import type { Emitter, Rgb } from './emitter.ts';
import { SwordTrail } from './swordTrail.ts';

const COLOR = 0x5fa8ff;
export const SPECTRAL: Rgb = [0.7, 1.7, 3.6];
/** Pictures of the same copy, one behind the other, and how far they are apart in radians. */
const ECHOES = 3;
const LAG = 0.2;
/** Seconds in which a copy fades away at the end. */
const FADES = 0.22;

type Hologram = THREE.ShaderMaterial & {
  uniforms: { uPower: THREE.IUniform<number>; uTime: THREE.IUniform<number>; uColor: THREE.IUniform };
};

/** A thing made of light: edges glow, and thin lines run through it from head to grip. */
function hologram(time: THREE.IUniform<number>): Hologram {
  return new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uTime: time, uColor: { value: new THREE.Color(COLOR) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.); vY=position.y;
        vN=normalMatrix*normal; vV=-p.xyz; gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vY;
      uniform float uPower; uniform float uTime; uniform vec3 uColor;
      void main(){
        vec3 n=vN/max(length(vN),1e-4);
        float facing=abs(dot(n,normalize(vV)));
        float rim=pow(clamp(1.-facing,0.,1.),1.7);
        float lines=.72+.28*sin(vY*150.-uTime*26.);
        float pulse=.9+.1*sin(uTime*31.+vY*9.);
        vec3 c=uColor*(.2+facing*.16+rim*1.25)*lines*pulse;
        gl_FragColor=vec4((c+vec3(.5,.75,1.)*rim*rim*.7)*uPower,1.);
      }`,
  }) as unknown as Hologram;
}

/** The copies of the twin hammers. They look like the pair that the hero holds. */
export class SpectralHammers {
  readonly group = new THREE.Group();
  private readonly fx: Emitter;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly copies: { mesh: THREE.Mesh; material: Hologram }[][] = [];
  private readonly trails = [new SwordTrail(), new SwordTrail()];
  private readonly samples: WeaponSample[] = [0, 1].map(() => ({
    base: new THREE.Vector3(),
    tip: new THREE.Vector3(),
  }));
  private readonly out = new THREE.Vector3();
  private readonly along = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  /** What is left to see of them. It outlives the rule for a moment. */
  private power = 0;
  private angle = 0;
  private spread = 1;
  private readonly middle = new THREE.Vector3();

  constructor(fx: Emitter, geometry: THREE.BufferGeometry) {
    this.fx = fx;
    for (const trail of this.trails) {
      trail.start(COLOR, 1.15);
      this.group.add(trail.mesh);
      const row = Array.from({ length: ECHOES }, () => {
        const material = hologram(this.time);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.matrixAutoUpdate = mesh.frustumCulled = mesh.visible = false;
        mesh.renderOrder = 8;
        this.group.add(mesh);
        return { mesh, material };
      });
      this.copies.push(row);
    }
  }

  clear(): void {
    this.power = 0;
    for (const t of this.trails) t.clear();
    this.hide();
  }

  private hide(): void {
    for (const row of this.copies) for (const { mesh } of row) mesh.visible = false;
  }

  update(world: World, hero: HeroActor, alpha: number, dt: number): void {
    const p = world.player;
    const { orbit } = p;
    this.time.value = (this.time.value + dt) % 1000;
    if (orbit.active) {
      const x = lerp(p.px, p.x, alpha);
      const z = lerp(p.pz, p.z, alpha);
      this.middle.set(x, groundHeight(x, z), z);
      this.angle = lerp(orbit.pangle, orbit.angle, alpha);
      this.spread = orbit.spread;
      this.power = Math.min(1, this.power + dt / 0.1);
    } else if (this.power > 0) {
      this.power = Math.max(0, this.power - dt / FADES);
      this.angle += dt * 5;
    }
    if (this.power <= 0) this.hide();
    else this.place(hero, dt, orbit.active);
    for (const t of this.trails) t.update(dt);
  }

  private place(hero: HeroActor, dt: number, active: boolean): void {
    const { geometry } = hero.wardrobe.weapon;
    const far = smoothstep(0, 1, this.spread);
    this.copies.forEach((row, k) => {
      row.forEach(({ mesh, material }, i) => {
        const a = this.angle + k * Math.PI - i * LAG * far;
        // One rides a little higher than the other, and both bob.
        const y = ORBIT.height + (k ? 0.13 : -0.06) + Math.sin(a * 2 + k) * 0.05;
        this.out.set(dirX(a), 0.1, dirZ(a)).normalize();
        // The face of the head looks where it flies.
        this.along.set(dirZ(a), 0, -dirX(a));
        this.up.crossVectors(this.along, this.out);
        const grip = lerp(0.25, ORBIT.radius - 0.82, far);
        this.at.copy(this.middle).addScaledVector(this.out, grip);
        this.at.y += y;
        const size = lerp(0.7, 1.12, far);
        mesh.matrix.makeBasis(this.along, this.out, this.up).scale(this.at.set(size, size, size));
        mesh.matrix.setPosition(
          this.middle.x + this.out.x * grip,
          this.middle.y + y,
          this.middle.z + this.out.z * grip,
        );
        mesh.matrixWorldNeedsUpdate = true;
        mesh.geometry = geometry;
        mesh.visible = true;
        material.uniforms.uPower.value = this.power * [2.1, 0.5, 0.18][i];
        if (i > 0) return;
        const s = this.samples[k];
        s.base.setFromMatrixPosition(mesh.matrix).addScaledVector(this.out, 0.55);
        s.tip.setFromMatrixPosition(mesh.matrix).addScaledVector(this.out, 1.12);
        if (active) this.trails[k].add([s], 1, false);
        if (Math.random() < dt * 26)
          this.fx.motes(s.tip.x, s.tip.y, s.tip.z, 1, 0.12, 0.35, SPECTRAL, 0.55, 0.035);
      });
    });
  }
}
