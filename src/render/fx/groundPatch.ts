import * as THREE from 'three';
import { groundHeight } from '../scene/ground.ts';

export const PATCH_NOISE = /* glsl */ `
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float f3(vec2 p){ return n(p)*.55+n(p*2.1)*.3+n(p*4.3)*.15; }
/* What lies below everything: slow light, far too deep. */
vec3 below(vec2 p, float t){
  vec2 w=vec2(f3(p*.7+t*.05),f3(p*.7+9.-t*.04)); float fog=f3(p*1.1+w*2.2+t*.03);
  vec2 c=floor(p*5.), g=fract(p*5.)-.5; float star=smoothstep(.12,.0,length(g+(h(c)-.5)*.6))*step(.82,h(c+3.))*(.5+.5*sin(t*1.4+h(c)*40.));
  return vec3(.05,.016,.17)*smoothstep(.34,.8,fog)+vec3(.24,.08,.75)*pow(max(0.,1.-abs(fog-.55)*7.),3.)*.35+vec3(.5,.4,1.2)*star;
}`;

/** One thing painted on the floor that changes its shape all the time. */
export interface Patch {
  readonly mesh: THREE.Mesh;
  readonly u: Record<string, THREE.IUniform>;
}

/**
 * Paintings on the ground that can also cover it: holes, shadows, whirls. Their colour already contains their
 * strength, so one of them can be dark and shine at the same time. There is a fixed number of each kind.
 */
export class Patches {
  readonly list: Patch[] = [];
  private used = 0;

  /**
   * `body` sets `col` and `a`. It knows vUv (-1 to 1), uSize (half of it, in metres), vWorld, uT, uA, uB, uC and uTime.
   * What the three letters mean is up to it.
   */
  constructor(count: number, order: number, time: THREE.IUniform<number>, body: string, parent: THREE.Group) {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const u: Patch['u'] = {
        uTime: time,
        uSize: { value: new THREE.Vector2(1, 1) },
        uT: { value: 0 },
        uA: { value: 0 },
        uB: { value: 0 },
        uC: { value: 0 },
        uSeed: { value: i * 5.3 },
      };
      const material = new THREE.ShaderMaterial({
        uniforms: u,
        // Passes only where the floor has been drawn, like all marks on the ground.
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        transparent: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: /* glsl */ `
          varying vec2 vUv; varying vec3 vWorld;
          void main(){
            vUv=vec2(position.x,position.z); vec4 p=modelMatrix*vec4(position,1.); vWorld=p.xyz;
            gl_Position=projectionMatrix*viewMatrix*p; p.y-=.6; vec4 low=projectionMatrix*viewMatrix*p; gl_Position.z=low.z/low.w*gl_Position.w;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying vec3 vWorld;
          uniform float uTime; uniform vec2 uSize; uniform float uT; uniform float uA; uniform float uB; uniform float uC; uniform float uSeed;
          ${PATCH_NOISE}
          void main(){
            vec3 ray=normalize(vWorld-cameraPosition); vec2 deep=ray.xz/max(.25,-ray.y);
            vec3 col=vec3(0.); float a=0.;
            ${body}
            gl_FragColor=vec4(col,clamp(a,0.,1.));
          }`,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      parent.add(mesh);
      this.list.push({ mesh, u });
    }
  }

  begin(): void {
    this.used = 0;
  }

  /** The next free one, or null when all of them are in use. */
  put(x: number, z: number, wide: number, long: number, turn: number, seed: number): Patch | null {
    const p = this.list[this.used];
    if (!p) return null;
    this.used++;
    p.mesh.visible = true;
    p.mesh.position.set(x, groundHeight(x, z) + 0.012, z);
    p.mesh.rotation.y = turn;
    p.mesh.scale.set(wide, 1, long);
    (p.u.uSize.value as THREE.Vector2).set(wide, long);
    p.u.uSeed.value = seed;
    return p;
  }

  end(): void {
    for (let i = this.used; i < this.list.length; i++) this.list[i].mesh.visible = false;
  }
}
