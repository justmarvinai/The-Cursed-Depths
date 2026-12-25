import * as THREE from 'three';
import type { HeroActor } from '../characters/heroActor.ts';
import { createSkinned } from '../characters/skinnedModel.ts';
import type { LoadedModel } from '../models/library.ts';

const COUNT = 4;
const LIFE = 0.26;

interface Ghost {
  mesh: THREE.SkinnedMesh;
  head: THREE.SkinnedMesh;
  matrices: Float32Array;
  material: GhostMaterial;
  age: number;
}

export type GhostMaterial = THREE.ShaderMaterial & {
  uniforms: { uPower: THREE.IUniform<number>; uColor: THREE.IUniform<THREE.Color> };
};

/** Only an outline of light: brightest where the body turns away. */
export function ghostMaterial(color: THREE.ColorRepresentation, body = 0.03): GhostMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uColor: { value: new THREE.Color(color) }, uBody: { value: body } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vN=normalMatrix*objectNormal; vV=-mvPosition.xyz;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; uniform float uPower; uniform vec3 uColor; uniform float uBody;
      void main(){ vec3 n=vN/max(length(vN),1e-4); float f=pow(clamp(1.-abs(dot(n,normalize(vV))),0.,1.),2.2); gl_FragColor=vec4(uColor*(f*.8+uBody)*uPower,1.); }`,
  }) as unknown as GhostMaterial;
}

/** Somebody made of light who has kept a face: the folds of the clothes can be seen, and the floor hardly shines through. */
export function soulMaterial(color: THREE.ColorRepresentation): GhostMaterial {
  const base = ghostMaterial(color);
  return new THREE.ShaderMaterial({
    uniforms: base.uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: base.vertexShader,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; uniform float uPower; uniform vec3 uColor;
      void main(){
        vec3 n=vN/max(length(vN),1e-4); vec3 v=normalize(vV);
        float rim=pow(clamp(1.-abs(dot(n,v)),0.,1.),2.4);
        float lit=clamp(dot(n,normalize(vec3(-.45,.75,.5)))*.5+.5,0.,1.);
        vec3 c=uColor*(.12+lit*lit*1.15+rim*1.2);
        gl_FragColor=vec4(c*uPower,clamp(uPower,0.,1.)*(.55+rim*.25));
      }`,
  }) as unknown as GhostMaterial;
}

/** Pale after-images that a dash leaves behind. */
export class Ghosts {
  readonly group = new THREE.Group();
  private readonly ghosts: Ghost[] = [];
  private next = 0;

  constructor(model: LoadedModel, hood: LoadedModel) {
    for (let i = 0; i < COUNT; i++) {
      const matrices = new Float32Array(model.bones.length * 16);
      const material = ghostMaterial(0x3357b3);
      const mesh = createSkinned(model, material, matrices);
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      mesh.renderOrder = 7;
      const head = createSkinned(hood, material, matrices, mesh.skeleton);
      head.castShadow = head.receiveShadow = false;
      head.matrixAutoUpdate = false;
      head.visible = false;
      head.renderOrder = 7;
      this.group.add(mesh, head);
      this.ghosts.push({ mesh, head, matrices, material, age: LIFE });
    }
  }

  leave(hero: HeroActor): void {
    const g = this.ghosts[this.next];
    this.next = (this.next + 1) % COUNT;
    hero.copyPose(g.matrices, g.mesh.matrix);
    g.head.geometry = hero.wardrobe.head.geometry;
    g.head.matrix.copy(g.mesh.matrix);
    g.mesh.matrixWorldNeedsUpdate = g.head.matrixWorldNeedsUpdate = true;
    g.mesh.visible = g.head.visible = true;
    g.age = 0;
  }

  update(dt: number): void {
    for (const g of this.ghosts) {
      if (!g.mesh.visible) continue;
      g.age += dt;
      g.mesh.visible = g.head.visible = g.age < LIFE;
      g.material.uniforms.uPower.value = (1 - g.age / LIFE) ** 1.5;
    }
  }
}
