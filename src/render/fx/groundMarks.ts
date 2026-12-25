import * as THREE from 'three';
import { dirX, dirZ } from '../../shared/math.ts';
import type { RoomField } from '../../sim/room/field.ts';
import { groundHeight } from '../scene/ground.ts';

export const MARK = {
  /** Danger: a slice of a circle, or a whole one when no arc is given. */
  sector: 0,
  ring: 1,
  ash: 2,
  crack: 3,
  burst: 4,
  curse: 5,
  /** Danger: a rectangle in one direction. */
  lane: 6,
  /** Cursed ground that slows. */
  mire: 7,
  /** Reach of a supporter. */
  aura: 8,
  /** A spider's web on the floor. */
  web: 9,
  /** Ice that lies there for a while. */
  ice: 10,
  /** The hero's own: the way that something would take if they pushed it. */
  way: 11,
} as const;

export interface MarkOptions {
  power?: number;
  angle?: number;
  arc?: number;
  owner?: number;
  /** Lanes: half of the length. The mark starts at the given point and reaches forward. */
  length?: number;
  /** Lanes that turn with their owner: they reach this far, or to the next wall. */
  until?: number;
  /** Slices: share of the radius that is safe in the middle. */
  inner?: number;
  /** Added to the angle, for several lanes of one owner. */
  offset?: number;
}

/** Metres from here to the next wall in this direction, but at most `until`. */
export function freeWay(field: RoomField, x: number, z: number, angle: number, until: number): number {
  let far = 1;
  while (far < until && field.distance(x + dirX(angle) * far, z + dirZ(angle) * far) > 0.08) far += 0.25;
  return Math.min(far, until);
}

interface Mark {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  age: number;
  life: number;
  owner: number;
}

const COMMON = /* glsl */ `
varying vec2 vUv; uniform float uKind; uniform float uT; uniform float uArc; uniform vec3 uColor; uniform float uPower; uniform float uSeed; uniform float uAge; uniform vec2 uSize; uniform float uInner;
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
          uInner: { value: 0 },
          uColor: { value: new THREE.Color() },
          uPower: { value: 1 },
          uSeed: { value: i * 3.7 },
          uAge: { value: 0 },
          uSize: { value: new THREE.Vector2(1, 1) },
        };
        const material = new THREE.ShaderMaterial({
          uniforms,
          // Passes only where the floor has been drawn: nothing shines on the void behind the walls.
          depthFunc: THREE.GreaterDepth,
          depthWrite: false,
          transparent: false,
          blending: THREE.CustomBlending,
          blendSrc: stain ? THREE.ZeroFactor : THREE.OneFactor,
          blendDst: stain ? THREE.SrcColorFactor : THREE.OneFactor,
          vertexShader:
            'varying vec2 vUv; void main(){ vUv=vec2(position.x,position.z); vec4 p=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*p; p.y-=.6; vec4 low=projectionMatrix*viewMatrix*p; gl_Position.z=low.z/low.w*gl_Position.w; }',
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
                  float half_=uArc*.5; float edgeA=uArc>6.2?1.:(half_-abs(ang))*d; if(d>1.||edgeA<0.||d<uInner) discard;
                  float q=(d-uInner)/(1.-uInner);
                  float rim=smoothstep(.05,.0,1.-d)+smoothstep(.035,.0,edgeA)*smoothstep(.02,.2,d)+step(.01,uInner)*smoothstep(.05,.0,d-uInner);
                  float fill=smoothstep(uT+.015,uT-.03,q); float front=smoothstep(.09,.0,abs(q-uT))*step(q,uT+.09);
                  float stripes=.72+.28*step(.5,fract(d*7.-uT*3.));
                  c=uColor*(.13*stripes+fill*.34+rim*1.15+front*.8)*smoothstep(0.,.12,uT)*uPower;
                } else if(uKind<1.5){
                  float r=uT; float w=.16*(1.-uT)+.02; float a=smoothstep(w,.0,abs(d-r*(1.-w)))*(1.-uT); c=uColor*a*uPower;
                } else if(uKind<4.5){
                  float k=f3(vec2(ang*3.,d*2.-uT)+uSeed); float a=smoothstep(1.,.0,d)*(1.-uT)*(1.-uT)*(.5+k); c=uColor*a*uPower;
                } else if(uKind<5.5){
                  /* Curse breaking the ground open before something climbs out. */
                  vec2 p=vUv*3.+uSeed; float w=abs(f3(p)-.5); float vein=smoothstep(.055,.0,w)*smoothstep(1.,.25,d);
                  float env=smoothstep(0.,.25,uT)*smoothstep(1.,.65,uT); c=uColor*(vein*1.8+smoothstep(.8,.0,d)*.3)*env*uPower;
                } else if(uKind<6.5){
                  /* Danger lane: arrows run along it, the light fills it until the blow comes. */
                  vec2 m=(1.-abs(vUv))*uSize; float edge=min(m.x,m.y); float along=vUv.y*.5+.5;
                  float rim=smoothstep(.07,.0,edge); float len=uSize.y*2.;
                  float arrow=smoothstep(.5,.62,fract(along*len*.9+abs(vUv.x)*.45-uAge*2.6))*smoothstep(.95,.8,fract(along*len*.9+abs(vUv.x)*.45-uAge*2.6));
                  float fill=smoothstep(uT+.02,uT-.05,along);
                  c=uColor*(.12+fill*.3+rim*.95+arrow*.5*smoothstep(.02,.15,m.x))*smoothstep(0.,.12,uT)*uPower;
                } else if(uKind<7.5){
                  vec2 p=vUv*2.4+uSeed; float n1=f3(p+vec2(uAge*.12,-uAge*.09)); float w=abs(f3(p*1.6-uAge*.1)-.5);
                  float shape=smoothstep(1.,.78,d+(n1-.5)*.5); float env=smoothstep(0.,.05,uT)*smoothstep(1.,.86,uT);
                  float bubble=smoothstep(.09,.05,abs(length(fract(p*1.3+vec2(0.,uAge*.2))-.5)-.16-.08*sin(uAge*3.+uSeed)));
                  c=uColor*shape*env*(.16+smoothstep(.07,.0,w)*.75+bubble*.18+smoothstep(.7,1.,d)*.35)*uPower;
                } else if(uKind<8.5){
                  float dash=step(.42,fract(ang*3.8197+uAge*.35)); float line=smoothstep(.022,.0,abs(d-.965))*dash;
                  float inner=smoothstep(.012,.0,abs(d-.915)); float env=smoothstep(0.,.6,uAge);
                  c=uColor*(line*1.3+inner*.45+smoothstep(.55,1.,d)*step(d,.98)*.1*(.8+.2*sin(uAge*2.2)))*env*uPower;
                } else if(uKind<9.5){
                  /* Threads from the middle to the rim, and between them arcs that sag. */
                  float a=ang*1.7507+uSeed; float cell=fract(a)-.5; float wob=(n(vec2(floor(a),uSeed))-.5)*.16;
                  float spoke=smoothstep(.03,.0,abs(cell+wob)*d);
                  float sag=d*(1.+.22*cell*cell*4.)+(n(vec2(floor(a)*3.1,uSeed))-.5)*.05;
                  float turn_=smoothstep(.13,.0,abs(fract(sag*6.5)-.5)*smoothstep(0.,.2,d)-.0);
                  float hole=step(.16,h(vec2(floor(a),floor(sag*6.5)+uSeed)));
                  float env=smoothstep(0.,.02,uT)*smoothstep(1.,.86,uT);
                  c=uColor*(spoke*.9+turn_*hole*.62+smoothstep(.12,.0,d)*.8+.05)*smoothstep(1.,.93,sag)*env*uPower;
                } else if(uKind>10.5){
                  float along=vUv.y*.5+.5; float x=abs(vUv.x); float v=fract(along*uSize.y*1.5+x*.5-uAge*1.1);
                  float chevron=smoothstep(.55,.68,v)*smoothstep(.96,.84,v)*smoothstep(.98,.8,x);
                  c=uColor*chevron*smoothstep(1.,.35,along)*smoothstep(0.,.08,along)*smoothstep(0.,.25,uAge)*uPower;
                } else {
                  float big=min(1.,uAge*3.2+.25); vec2 p=vUv*2.2+uSeed; float rag=f3(p*1.3);
                  float shape=smoothstep(big,big-.09,d+(rag-.5)*.34);
                  float w=abs(f3(p*1.15+7.)-.5); float w2=abs(f3(p*2.6)-.5);
                  float env=smoothstep(1.,.82,uT);
                  float rim=smoothstep(.2,.0,abs(d+(rag-.5)*.34-big+.07));
                  c=uColor*shape*env*(.13+rag*.12+smoothstep(.022,.0,w)*.85+smoothstep(.016,.0,w2)*.3+rim*.42)*uPower;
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
    make(this.lights, 48, false);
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
    options: MarkOptions = {},
  ): void {
    const m = this.take(kind === MARK.ash || kind === MARK.crack ? this.stains : this.lights);
    m.age = 0;
    m.life = life;
    m.owner = options.owner ?? -1;
    m.mesh.visible = true;
    const length = options.length ?? 0;
    m.mesh.userData.until = options.until ?? 0;
    m.mesh.userData.length = length;
    const offset = options.offset ?? 0;
    m.mesh.userData.offset = offset;
    m.mesh.rotation.y = (options.angle ?? Math.random() * 6) + offset;
    this.put(m, x, z);
    m.mesh.scale.set(radius, 1, length || radius);
    (m.uniforms.uSize.value as THREE.Vector2).set(radius, length || radius);
    m.uniforms.uAge.value = 0;
    m.uniforms.uKind.value = kind;
    m.uniforms.uT.value = 0;
    m.uniforms.uArc.value = options.arc ?? 7;
    m.uniforms.uInner.value = options.inner ?? 0;
    (m.uniforms.uColor.value as THREE.Color).setHex(color);
    m.uniforms.uPower.value = options.power ?? 1;
    m.uniforms.uSeed.value = Math.random() * 60;
    m.mesh.userData.power = options.power ?? 1;
    m.mesh.userData.kind = kind;
  }

  private put(m: Mark, x: number, z: number): void {
    const l = m.mesh.userData.length as number;
    const a = m.mesh.rotation.y;
    m.mesh.position.set(x + dirX(a) * l, groundHeight(x, z) + 0.015, z + dirZ(a) * l);
  }

  /** Moves the danger marker of an enemy that is still turning. A lane ends at the wall that it points at now. */
  follow(owner: number, x: number, z: number, angle: number, field?: RoomField): void {
    for (const m of this.lights)
      if (m.mesh.visible && m.owner === owner) {
        m.mesh.rotation.y = angle + (m.mesh.userData.offset as number);
        const { until } = m.mesh.userData as { until: number };
        if (until > 0 && field) {
          const length = freeWay(field, x, z, m.mesh.rotation.y, until) / 2;
          m.mesh.userData.length = m.mesh.scale.z = length;
          (m.uniforms.uSize.value as THREE.Vector2).y = length;
        }
        this.put(m, x, z);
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
      m.uniforms.uAge.value = m.age;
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
