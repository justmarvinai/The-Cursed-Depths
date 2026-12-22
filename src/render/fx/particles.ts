import * as THREE from 'three';

export const SHAPE = { dot: 0, smoke: 1, spark: 2, shard: 3 } as const;

export interface ParticleSpec {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  /** Size at the end of life, as a share of the start. */
  grow: number;
  /** Red, green, blue in linear light. Above 1 glows. */
  color: readonly [number, number, number];
  alpha: number;
  gravity: number;
  drag: number;
  shape: number;
  /** Draws the particle as a streak along its flight. */
  streak: number;
  bounce: number;
}

const STRIDE = 20;

/** One draw call for hundreds of small flying things. Movement is computed here, drawing on the graphics card. */
export class Particles {
  readonly mesh: THREE.Mesh;
  private readonly data: Float32Array;
  private readonly capacity: number;
  private next = 0;
  private readonly position: THREE.InstancedBufferAttribute;
  private readonly velocity: THREE.InstancedBufferAttribute;
  private readonly color: THREE.InstancedBufferAttribute;
  private readonly shape: THREE.InstancedBufferAttribute;
  private readonly geometry = new THREE.InstancedBufferGeometry();

  constructor(capacity: number, glowing: boolean) {
    this.capacity = capacity;
    this.data = new Float32Array(capacity * STRIDE);
    const attribute = (n: number): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.position = attribute(4);
    this.velocity = attribute(4);
    this.color = attribute(4);
    this.shape = attribute(2);
    const g = this.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPosition', this.position);
    g.setAttribute('iVelocity', this.velocity);
    g.setAttribute('iColor', this.color);
    g.setAttribute('iShape', this.shape);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: glowing ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: /* glsl */ `
          attribute vec4 iPosition; attribute vec4 iVelocity; attribute vec4 iColor; attribute vec2 iShape;
          varying vec2 vUv; varying vec4 vColor; varying float vShape; varying float vSeed;
          void main(){
            vUv=position.xy; vColor=iColor; vShape=iShape.x; vSeed=iShape.y;
            vec4 mv=viewMatrix*vec4(iPosition.xyz,1.);
            vec3 v=(viewMatrix*vec4(iVelocity.xyz,0.)).xyz;
            float s=iPosition.w;
            if(iVelocity.w>0.){
              float l=length(v.xy)+1e-4; vec2 d=v.xy/l; vec2 n=vec2(-d.y,d.x);
              mv.xy+=d*position.y*(s+l*iVelocity.w)+n*position.x*s*.5;
            } else {
              float a=iShape.y*6.283; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
              mv.xy+=r*position.xy*s;
            }
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying vec4 vColor; varying float vShape; varying float vSeed;
          float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          void main(){
            float d=length(vUv); float a;
            if(vShape<.5) a=pow(max(0.,1.-d),1.6);
            else if(vShape<1.5){ vec2 p=vUv*1.7+vSeed*37.; float k=n(p*1.3)*.6+n(p*3.1)*.4; a=smoothstep(1.,.15,d+(k-.5)*.9)*(.45+k*.55); }
            else if(vShape<2.5) a=pow(max(0.,1.-abs(vUv.x)),1.5)*pow(max(0.,1.-abs(vUv.y)),.7);
            else a=step(abs(vUv.x)*1.7+abs(vUv.y),.92);
            if(a*vColor.a<.004) discard;
            gl_FragColor=vec4(vColor.rgb*${glowing ? 'a*vColor.a' : '1.'},${glowing ? '1.' : 'a*vColor.a'});
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = glowing ? 9 : 8;
  }

  emit(p: ParticleSpec): void {
    const o = this.next * STRIDE;
    this.next = (this.next + 1) % this.capacity;
    const d = this.data;
    d[o] = p.x;
    d[o + 1] = p.y;
    d[o + 2] = p.z;
    d[o + 3] = p.vx;
    d[o + 4] = p.vy;
    d[o + 5] = p.vz;
    d[o + 6] = p.life;
    d[o + 7] = p.life;
    d[o + 8] = p.size;
    d[o + 9] = p.grow;
    d[o + 10] = p.color[0];
    d[o + 11] = p.color[1];
    d[o + 12] = p.color[2];
    d[o + 13] = p.alpha;
    d[o + 14] = p.gravity;
    d[o + 15] = p.drag;
    d[o + 16] = p.shape;
    d[o + 17] = p.streak;
    d[o + 18] = p.bounce;
    d[o + 19] = Math.random();
  }

  clear(): void {
    this.data.fill(0);
  }

  update(dt: number): void {
    const d = this.data;
    let n = 0;
    for (let i = 0; i < this.capacity; i++) {
      const o = i * STRIDE;
      if (d[o + 6] <= 0) continue;
      d[o + 6] -= dt;
      if (d[o + 6] <= 0) continue;
      const drag = Math.exp(-d[o + 15] * dt);
      d[o + 3] *= drag;
      d[o + 4] = d[o + 4] * drag - d[o + 14] * dt;
      d[o + 5] *= drag;
      d[o] += d[o + 3] * dt;
      d[o + 1] += d[o + 4] * dt;
      d[o + 2] += d[o + 5] * dt;
      if (d[o + 1] < 0.04 && d[o + 4] < 0 && d[o + 18] > 0) {
        d[o + 1] = 0.04;
        d[o + 4] *= -d[o + 18];
        d[o + 3] *= 0.6;
        d[o + 5] *= 0.6;
      }
      const t = 1 - d[o + 6] / d[o + 7];
      const fade = d[o + 16] === SHAPE.smoke ? Math.min(1, t * 9) * (1 - t) ** 1.3 : 1 - t * t;
      this.position.setXYZW(n, d[o], d[o + 1], d[o + 2], d[o + 8] * (1 + (d[o + 9] - 1) * t));
      this.velocity.setXYZW(n, d[o + 3], d[o + 4], d[o + 5], d[o + 17]);
      this.color.setXYZW(n, d[o + 10], d[o + 11], d[o + 12], d[o + 13] * fade);
      this.shape.setXY(n, d[o + 16], d[o + 19]);
      n++;
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of [this.position, this.velocity, this.color, this.shape]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
