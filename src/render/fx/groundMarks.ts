import * as THREE from 'three';
import { groundHeight } from '../scene/roomMesh.ts';

export const MARK = { sector: 0, ring: 1, ash: 2, crack: 3, burst: 4, curse: 5 } as const;

interface Mark {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  age: number;
  life: number;
  owner: number;
}

const COMMON = /* glsl */ `
varying vec2 vUv; uniform float uKind; uniform float uT; uniform float uArc; uniform vec3 uColor; uniform float uPower; uniform float uSeed;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float f3(vec2 p){ return n(p)*.55+n(p*2.1)*.3+n(p*4.3)*.15; }
`;

/**
 * Everything painted on the floor: danger markers, shock rings, ash of the dead, cracks.
 * They are drawn right after the floor, so characters always stand on top of them.
 */
export class GroundMarks {
  readonly group = new THREE.Group();
  private readonly lights: Mark[] = [];
  private readonly stains: Mark[] = [];

  constructor() {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const make = (list: Mark[], count: number, stain: boolean): void => {
      for (let i = 0; i < count; i++) {
        const uniforms = {
          uKind: { value: 0 },
          uT: { value: 0 },
          uArc: { value: 1 },
          uColor: { value: new THREE.Color() },
          uPower: { value: 1 },
          uSeed: { value: i * 3.7 },
        };
        const material = new THREE.ShaderMaterial({
          uniforms,
          depthTest: false,
          depthWrite: false,
          transparent: false,
          blending: THREE.CustomBlending,
          blendSrc: stain ? THREE.ZeroFactor : THREE.OneFactor,
          blendDst: stain ? THREE.SrcColorFactor : THREE.OneFactor,
          vertexShader:
            'varying vec2 vUv; void main(){ vUv=vec2(position.x,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: stain
            ? `${COMMON} void main(){
                float d=length(vUv); vec2 p=vUv*2.6+uSeed; float a;
                if(uKind<2.5){ a=smoothstep(1.,.2,d+(f3(p*1.4)-.5)*1.1)*(.55+f3(p*3.)*.6)*.72; }
                else {
                  float ang=atan(vUv.x,vUv.y); float w=(f3(vec2(ang*2.4+uSeed,d*2.5))-.5)*.9;
                  float ray=abs(fract((ang+w)*1.115+uSeed)-.5)*2.; float line=smoothstep(.09+.05*(1.-d),.0,ray*d)*smoothstep(1.,.45,d+(n(vec2(floor((ang+w)*1.115+uSeed),uSeed))-.5)*.7);
                  a=max(line*.9,smoothstep(.34,.0,d+(f3(p*2.)-.5)*.3)*.75);
                }
                a*=uPower; gl_FragColor=vec4(mix(vec3(1.),uColor,clamp(a,0.,.94)),1.);
              }`
            : `${COMMON} void main(){
                float d=length(vUv); float ang=atan(vUv.x,vUv.y); vec3 c=vec3(0.);
                if(uKind<.5){
                  /* Danger zone: fills from the inside until the blow lands. */
                  float half_=uArc*.5; float edgeA=(half_-abs(ang))*d; if(d>1.||edgeA<0.) discard;
                  float rim=smoothstep(.05,.0,1.-d)+smoothstep(.035,.0,edgeA)*smoothstep(.02,.2,d);
                  float fill=smoothstep(uT+.015,uT-.03,d); float front=smoothstep(.09,.0,abs(d-uT))*step(d,uT+.09);
                  float stripes=.72+.28*step(.5,fract(d*7.-uT*3.));
                  c=uColor*(.13*stripes+fill*.34+rim*1.15+front*.8)*smoothstep(0.,.12,uT)*uPower;
                } else if(uKind<1.5){
                  float r=uT; float w=.16*(1.-uT)+.02; float a=smoothstep(w,.0,abs(d-r*(1.-w)))*(1.-uT); c=uColor*a*uPower;
                } else if(uKind<4.5){
                  float k=f3(vec2(ang*3.,d*2.-uT)+uSeed); float a=smoothstep(1.,.0,d)*(1.-uT)*(1.-uT)*(.5+k); c=uColor*a*uPower;
                } else {
                  /* Curse breaking the ground open before something climbs out. */
                  vec2 p=vUv*3.+uSeed; float w=abs(f3(p)-.5); float vein=smoothstep(.055,.0,w)*smoothstep(1.,.25,d);
                  float env=smoothstep(0.,.25,uT)*smoothstep(1.,.65,uT); c=uColor*(vein*1.8+smoothstep(.8,.0,d)*.3)*env*uPower;
                }
                gl_FragColor=vec4(c,1.);
              }`,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = stain ? -9 : -8;
        this.group.add(mesh);
        list.push({ mesh, uniforms, age: 0, life: 0, owner: -1 });
      }
    };
    make(this.lights, 26, false);
    make(this.stains, 26, true);
  }

  private take(list: Mark[]): Mark {
    let best = list[0];
    for (const m of list) {
      if (!m.mesh.visible) return m;
      if (m.life - m.age < best.life - best.age) best = m;
    }
    return best;
  }

  add(
    kind: number,
    x: number,
    z: number,
    radius: number,
    life: number,
    color: number,
    options: { power?: number; angle?: number; arc?: number; owner?: number } = {},
  ): void {
    const m = this.take(kind === MARK.ash || kind === MARK.crack ? this.stains : this.lights);
    m.age = 0;
    m.life = life;
    m.owner = options.owner ?? -1;
    m.mesh.visible = true;
    m.mesh.position.set(x, groundHeight(x, z) + 0.015, z);
    m.mesh.rotation.y = options.angle ?? Math.random() * 6;
    m.mesh.scale.set(radius, 1, radius);
    m.uniforms.uKind.value = kind;
    m.uniforms.uT.value = 0;
    m.uniforms.uArc.value = options.arc ?? 1;
    (m.uniforms.uColor.value as THREE.Color).setHex(color);
    m.uniforms.uPower.value = options.power ?? 1;
    m.uniforms.uSeed.value = Math.random() * 60;
    m.mesh.userData.power = options.power ?? 1;
    m.mesh.userData.kind = kind;
  }

  /** Moves the danger marker of an enemy that is still turning. */
  follow(owner: number, x: number, z: number, angle: number): void {
    for (const m of this.lights)
      if (m.mesh.visible && m.owner === owner) {
        m.mesh.position.set(x, groundHeight(x, z) + 0.015, z);
        m.mesh.rotation.y = angle;
      }
  }

  /** Removes the danger marker of an enemy that was interrupted. */
  cancel(owner: number): void {
    for (const m of this.lights) if (m.owner === owner) m.mesh.visible = false;
  }

  clear(): void {
    for (const m of [...this.lights, ...this.stains]) m.mesh.visible = false;
  }

  update(dt: number): void {
    for (const m of this.lights) {
      if (!m.mesh.visible) continue;
      m.age += dt;
      if (m.age >= m.life) m.mesh.visible = false;
      m.uniforms.uT.value = Math.min(1, m.age / m.life);
    }
    for (const m of this.stains) {
      if (!m.mesh.visible) continue;
      m.age += dt;
      if (m.age >= m.life) m.mesh.visible = false;
      const t = m.age / m.life;
      const grow = m.mesh.userData.kind === MARK.ash ? Math.min(1, m.age * 1.6) : 1;
      m.uniforms.uPower.value = (m.mesh.userData.power as number) * grow * (1 - Math.max(0, (t - 0.6) / 0.4));
    }
  }
}
