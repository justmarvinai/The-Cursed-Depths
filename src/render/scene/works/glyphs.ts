import * as THREE from 'three';

type Line = readonly [number, number, number, number];
/** Circle: middle and radius. */
type Ring = readonly [number, number, number];
interface Sign {
  lines?: readonly Line[];
  rings?: readonly Ring[];
  dots?: readonly Ring[];
}

/** Signs that miners scratch into stone. Nobody should have to learn them, only to tell them apart. */
const SIGNS: readonly Sign[] = [
  // Pickaxe
  {
    lines: [
      [0, -0.7, 0, 0.45],
      [-0.65, 0.2, -0.3, 0.5],
      [-0.3, 0.5, 0.3, 0.5],
      [0.3, 0.5, 0.65, 0.2],
    ],
  },
  // Lamp
  {
    lines: [
      [-0.35, -0.6, 0.35, -0.6],
      [-0.35, -0.6, -0.35, 0.15],
      [0.35, -0.6, 0.35, 0.15],
      [-0.35, 0.15, 0, 0.5],
      [0.35, 0.15, 0, 0.5],
      [0, 0.5, 0, 0.75],
    ],
    dots: [[0, -0.2, 0.13]],
  },
  // Water
  {
    lines: [
      [-0.65, 0.35, -0.3, 0.6],
      [-0.3, 0.6, 0.05, 0.35],
      [0.05, 0.35, 0.35, 0.6],
      [0.35, 0.6, 0.65, 0.35],
      [-0.65, -0.05, -0.3, 0.2],
      [-0.3, 0.2, 0.05, -0.05],
      [0.05, -0.05, 0.35, 0.2],
      [0.35, 0.2, 0.65, -0.05],
      [-0.65, -0.45, -0.3, -0.2],
      [-0.3, -0.2, 0.05, -0.45],
      [0.05, -0.45, 0.35, -0.2],
      [0.35, -0.2, 0.65, -0.45],
    ],
  },
  // Fire
  {
    lines: [
      [-0.5, -0.55, 0.5, -0.55],
      [-0.5, -0.55, -0.45, 0],
      [-0.45, 0, -0.15, 0.3],
      [-0.15, 0.3, 0, 0.75],
      [0, 0.75, 0.2, 0.2],
      [0.2, 0.2, 0.45, 0.1],
      [0.45, 0.1, 0.5, -0.55],
      [0, -0.5, 0, -0.05],
    ],
  },
  // Moon
  {
    rings: [[0, 0, 0.6]],
    lines: [
      [-0.12, 0.58, 0.2, 0.2],
      [0.2, 0.2, 0.2, -0.2],
      [0.2, -0.2, -0.12, -0.58],
    ],
  },
  // Eye
  {
    lines: [
      [-0.72, 0, 0, 0.45],
      [0, 0.45, 0.72, 0],
      [0.72, 0, 0, -0.45],
      [0, -0.45, -0.72, 0],
    ],
    dots: [[0, 0, 0.17]],
  },
  // Tree
  {
    lines: [
      [0, -0.7, 0, 0.7],
      [0, -0.1, -0.5, 0.3],
      [0, -0.1, 0.5, 0.3],
      [0, 0.25, -0.35, 0.6],
      [0, 0.25, 0.35, 0.6],
      [-0.3, -0.7, 0.3, -0.7],
    ],
  },
  // Hand of a clock
  {
    rings: [[0, 0, 0.62]],
    lines: [
      [0, 0, 0, 0.42],
      [0, 0, 0.3, -0.18],
    ],
    dots: [[0, 0, 0.1]],
  },
  // Star
  {
    lines: [
      [0, -0.7, 0, 0.7],
      [-0.6, -0.35, 0.6, 0.35],
      [-0.6, 0.35, 0.6, -0.35],
    ],
  },
  // Key
  {
    rings: [[0, 0.4, 0.27]],
    lines: [
      [0, 0.13, 0, -0.7],
      [0, -0.7, 0.3, -0.7],
      [0, -0.42, 0.22, -0.42],
    ],
  },
  // Mountain
  {
    lines: [
      [-0.72, -0.5, -0.15, 0.55],
      [-0.15, 0.55, 0.15, 0],
      [0.15, 0, 0.32, 0.25],
      [0.32, 0.25, 0.72, -0.5],
      [-0.72, -0.5, 0.72, -0.5],
    ],
  },
  // Heart that has stopped
  {
    lines: [
      [0, -0.65, -0.55, 0.05],
      [-0.55, 0.05, -0.5, 0.42],
      [-0.5, 0.42, -0.2, 0.5],
      [-0.2, 0.5, 0, 0.25],
      [0, 0.25, 0.2, 0.5],
      [0.2, 0.5, 0.5, 0.42],
      [0.5, 0.42, 0.55, 0.05],
      [0.55, 0.05, 0, -0.65],
      [-0.3, 0.05, 0.3, 0.05],
    ],
  },
];
/** Painted on boards above a fork. */
const BOARDS: readonly Sign[] = [
  // Arrow
  {
    lines: [
      [0, -0.6, 0, 0.6],
      [0, 0.6, -0.42, 0.14],
      [0, 0.6, 0.42, 0.14],
    ],
  },
  // Here nobody comes out again
  {
    lines: [
      [-0.55, -0.55, 0.55, 0.55],
      [-0.55, 0.55, 0.55, -0.55],
    ],
  },
  // Three coins
  {
    rings: [
      [-0.32, -0.28, 0.27],
      [0.34, -0.28, 0.27],
      [0, 0.32, 0.27],
    ],
    dots: [
      [-0.32, -0.28, 0.1],
      [0.34, -0.28, 0.1],
      [0, 0.32, 0.1],
    ],
  },
];
const N = SIGNS.length;
/** After the signs: a full tile, an empty one, a large ring, and what stands on boards. */
export const GLYPH = { full: N, empty: N + 1, ring: N + 2, way: N + 3, end: N + 4, gold: N + 5 } as const;
const COUNT = N + 3 + BOARDS.length;
const SIZE = 64;
const WIDE = 0.075;

const toLine = (x: number, y: number, [ax, ay, bx, by]: Line): number => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) - WIDE;
};
const box = (x: number, y: number, half: number): number => Math.max(Math.abs(x), Math.abs(y)) - half;

function distance(sign: number, x: number, y: number): number {
  if (sign === GLYPH.full) return box(x, y, 0.72);
  if (sign === GLYPH.empty) return Math.abs(box(x, y, 0.68)) - 0.05;
  if (sign === GLYPH.ring) return Math.abs(Math.hypot(x, y) - 0.72) - 0.06;
  const { lines = [], rings = [], dots = [] } = SIGNS[sign] ?? BOARDS[sign - N - 3];
  let d = 9;
  for (const l of lines) d = Math.min(d, toLine(x, y, l));
  for (const [cx, cy, r] of rings) d = Math.min(d, Math.abs(Math.hypot(x - cx, y - cy) - r) - WIDE);
  for (const [cx, cy, r] of dots) d = Math.min(d, Math.hypot(x - cx, y - cy) - r);
  return d;
}

/** All signs next to each other. Each pixel knows how far away the next line is. */
function atlas(): THREE.Texture {
  const data = new Uint8Array(SIZE * COUNT * SIZE);
  for (let s = 0; s < COUNT; s++)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const d = distance(s, ((x + 0.5) / SIZE) * 2 - 1, ((y + 0.5) / SIZE) * 2 - 1);
        data[y * SIZE * COUNT + s * SIZE + x] = Math.round(Math.min(1, Math.max(0, 0.5 - d * 1.6)) * 255);
      }
  const t = new THREE.DataTexture(data, SIZE * COUNT, SIZE, THREE.RedFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Signs on stone, all in one draw call. Those that are off are dark lines, the others glow. */
export class GlyphField {
  readonly mesh: THREE.Mesh;
  private readonly place: THREE.InstancedBufferAttribute;
  private readonly side: THREE.InstancedBufferAttribute;
  private readonly tone: THREE.InstancedBufferAttribute;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly most: number;
  private n = 0;

  constructor(most: number, time: THREE.IUniform<number>) {
    this.most = most;
    const four = (): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.place = four();
    this.side = four();
    this.tone = four();
    const g = this.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPlace', this.place);
    g.setAttribute('iSide', this.side);
    g.setAttribute('iTone', this.tone);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
        uniforms: { uSigns: { value: atlas() }, uTime: time },
        vertexShader: /* glsl */ `
          attribute vec4 iPlace,iSide,iTone; varying vec2 vUv; varying vec4 vTone; varying float vSign;
          void main(){
            vUv=position.xy; vTone=iTone; vSign=iSide.w;
            /* Right goes along the ground. Up leans back by an angle: 0 is a wall, a quarter turn is the floor. */
            float s=sin(iSide.x), c=cos(iSide.x), a=sin(iSide.y), b=cos(iSide.y);
            vec3 right=vec3(c,0.,-s), up=vec3(-s*a,b,-c*a);
            vec3 p=iPlace.xyz+(right*position.x+up*position.y*iSide.z)*iPlace.w;
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying vec4 vTone; varying float vSign; uniform sampler2D uSigns; uniform float uTime;
          void main(){
            vec2 uv=clamp(vUv*.5+.5,.01,.99); float d=texture2D(uSigns,vec2((vSign+uv.x)/${COUNT}.,uv.y)).r;
            float w=max(fwidth(d),.02); float line=smoothstep(.5-w,.5+w,d); float halo=smoothstep(.0,.55,d);
            float on=vTone.a; float breath=.86+.14*sin(uTime*2.3+vSign);
            vec3 lit=vTone.rgb*(line+halo*halo*.16)*breath;
            float edge=smoothstep(1.,.93,max(abs(vUv.x),abs(vUv.y)));
            gl_FragColor=vec4(mix(vec3(.008,.007,.009),lit,on),mix(line*.72,clamp(line+halo*halo*.3,0.,1.),on)*edge);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  begin(): void {
    this.n = 0;
  }

  /** `turn`: where it looks. `lean`: 0 stands upright, PI / 2 lies on the ground. `on`: 0 to 1. */
  put(
    sign: number,
    x: number,
    y: number,
    z: number,
    size: number,
    turn: number,
    lean: number,
    tone: readonly [number, number, number],
    on: number,
    tall = 1,
  ): void {
    if (this.n >= this.most) return;
    const i = this.n++;
    this.place.setXYZW(i, x, y, z, size);
    this.side.setXYZW(i, turn, lean, tall, sign);
    this.tone.setXYZW(i, tone[0], tone[1], tone[2], on);
  }

  end(): void {
    this.geometry.instanceCount = this.n;
    if (this.n === 0) return;
    this.place.needsUpdate = this.side.needsUpdate = this.tone.needsUpdate = true;
  }
}
