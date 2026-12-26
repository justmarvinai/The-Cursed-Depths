import * as THREE from 'three';
import { FIELD_CELL, type RoomField } from '../../../sim/room/field.ts';
import type { Tide } from '../../../sim/works/moods.ts';
import { LAVA_LOOK } from '../../materials/lavaMaterials.ts';
import { evenGround } from '../ground.ts';

/** Edge length of a square of the melt. */
const CELL = 0.4;
/** Metres below the ground at which it waits in the pits, and how high it stands when it comes up. */
export const MELT_DEPTH = 2.1;
const RISES = 0.3;
/** Behind the front of a tide nobody needs more of it than this, in metres. */
const TAIL = 46;

const EMPTY = (): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(0.01, 0.01).rotateX(-Math.PI / 2);
  g.setAttribute('aMelt', new THREE.Float32BufferAttribute(new Float32Array(8), 2));
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return g;
};

/** Melted rock: far below in the pits, or as a wall that comes up a lane. */
export class MeltView {
  readonly group = new THREE.Group();
  /** The light of its front: place and strength. */
  readonly lamp = new THREE.Vector4(0, -50, 0, 0);
  private readonly material: THREE.ShaderMaterial;
  /** Metres along the lane that it has come. */
  private readonly front: THREE.IUniform<number> = { value: 0 };
  private pits: THREE.Mesh | null = null;
  private lanes: { mesh: THREE.Mesh; tide: Tide }[] = [];

  constructor(time: THREE.IUniform<number>) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: time, uFront: this.front },
      vertexShader: /* glsl */ `
        attribute vec2 aMelt; varying vec2 vMelt; varying vec3 vW; uniform float uFront; uniform float uTime;
        void main(){
          vMelt=aMelt; vec3 p=position;
          if(aMelt.y>-50.){
            /* Low at its front, thick behind it, and never quite still. */
            float back=uFront-aMelt.y;
            p.y+=smoothstep(-.3,2.6,back)*${RISES.toFixed(2)}+sin(back*1.7+uTime*2.1+p.x)*.035*smoothstep(0.,2.,back)-smoothstep(.2,-.6,back)*.5;
          }
          vW=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vMelt; varying vec3 vW; uniform float uTime; uniform float uFront;
        ${LAVA_LOOK}
        float mh(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float mn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y); }
        /* Distance to the seams between plates of crust. */
        float seams(vec2 p){
          vec2 i=floor(p),f=fract(p); float a=9.,b=9.;
          for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(mh(i+g),mh(i+g+17.3)); vec2 r=g+o*.86-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; }
          return sqrt(b)-sqrt(a);
        }
        void main(){
          vec2 w=vW.xz; bool tide=vMelt.y>-50.; float back=uFront-vMelt.y;
          float rag=(mn(w*1.3+uTime*.2)-.5)*1.1+(mn(w*3.7-uTime*.3)-.5)*.45;
          if(tide&&(back+rag<0.||vMelt.y+rag*1.5<-1.4)) discard;
          if(tide&&back>${TAIL.toFixed(1)}) discard;
          vec2 flow=vec2(uTime*.05,uTime*.03);
          vec2 bend=vec2(mn(w*.45+flow),mn(w*.45-flow+9.))*1.6;
          vec2 warp=vec2(mn(w*2.3+3.),mn(w*2.3+19.))*.5;
          float melt=mn(w*.33-flow*.8)*.62+mn(w*1.1+flow)*.38;
          /* Large plates that drift, torn open here and closed there, with thin cracks inside. */
          float wide=mix(.05,.3,smoothstep(.35,.75,melt));
          float s1=seams(w*.42+bend*.8+warp+flow), s2=seams(w*1.25-bend*.5+warp*1.6-flow*1.6);
          float crust=smoothstep(0.,wide,s1)*(1.-.5*smoothstep(.09,.0,s2)*smoothstep(.4,.7,mn(w*.7+40.)));
          crust*=1.-.35*smoothstep(.62,.85,melt);
          /* Hot where it moves: at its front, and where it licks at the rock. */
          float hem=tide?smoothstep(2.6,.1,back+rag):smoothstep(.55,.05,vMelt.x+rag*.25)*.4;
          crust*=1.-hem*.8;
          /* Behind the front it cools, but it never closes. */
          float cools=tide?mix(1.,.7,smoothstep(3.,16.,back)):.8;
          float t=clamp((1.-crust)*(.5+melt*.34)*cools+hem*.16,0.,.92);
          float grain=mn(w*5.)*.5+mn(w*11.)*.5;
          vec3 c=mix(vec3(.026,.015,.012)*(.35+grain*1.3),vec3(0.),1.-crust)+hot(t)*.8;
          c+=vec3(1.,.15,.01)*(tide?.05:.09)*(.7+.3*sin(uTime*1.1+w.x*.4));
          gl_FragColor=vec4(c,1.);
        }`,
      side: THREE.DoubleSide,
    });
    // Something has to be there from the start, or the shader would come too late.
    this.group.add(new THREE.Mesh(EMPTY(), this.material));
  }

  place(field: RoomField, molten: boolean, tides: readonly Tide[]): void {
    for (const mesh of [this.pits, ...this.lanes.map((l) => l.mesh)]) {
      if (!mesh) continue;
      this.group.remove(mesh);
      mesh.geometry.dispose();
    }
    this.pits = null;
    const add = (geometry: THREE.BufferGeometry): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, this.material);
      this.group.add(mesh);
      return mesh;
    };
    if (molten && field.chasm) {
      const { chasm, walls } = field;
      this.pits = add(
        sheet(field, [0, 0, field.cols, field.rows], (i, x, z) =>
          chasm[i] > -0.35 && walls[i] > -0.55 ? [evenGround(x, z) - MELT_DEPTH, chasm[i], -100] : null,
        ),
      );
    }
    this.lanes = tides.map((tide) => {
      const { x, z, to, half } = tide.spot;
      const by = half + 4;
      const at = (vx: number, vz: number): [number, number] => [
        Math.round((vx - field.x0) / FIELD_CELL),
        Math.round((vz - field.z0) / FIELD_CELL),
      ];
      const [c0, r0] = at(Math.min(x, to[0]) - by, Math.min(z, to[1]) - by);
      const [c1, r1] = at(Math.max(x, to[0]) + by, Math.max(z, to[1]) + by);
      const area = [Math.max(0, c0), Math.max(0, r0), Math.min(field.cols, c1), Math.min(field.rows, r1)];
      const mesh = add(
        sheet(field, area as [number, number, number, number], (i, vx, vz) =>
          field.walls[i] > -0.7 && tide.along(vx, vz) > -3
            ? [evenGround(vx, vz), field.walls[i], tide.along(vx, vz)]
            : null,
        ),
      );
      mesh.visible = false;
      mesh.renderOrder = 2;
      return { mesh, tide };
    });
  }

  /** Shows whichever tide is coming, and throws flames along its front. */
  update(alpha: number, fires: { x: number; y: number; z: number; size: number }[], time: number): void {
    this.lamp.w = 0;
    for (const { mesh, tide } of this.lanes) {
      const s = tide.pfront + (tide.front - tide.pfront) * alpha;
      mesh.visible = s > 0.05;
      if (!mesh.visible) continue;
      this.front.value = s;
      const [x, z] = tide.edge();
      const { spot } = tide;
      const l = Math.hypot(spot.to[0] - spot.x, spot.to[1] - spot.z);
      const [ux, uz] = [(spot.to[0] - spot.x) / l, (spot.to[1] - spot.z) / l];
      this.lamp.set(x - ux * 0.6, 1.5, z - uz * 0.6, 1);
      for (let i = 0; i < 4; i++) {
        const side = ((i + 0.5) / 4 - 0.5) * spot.half * 1.9;
        const jump = Math.max(0, Math.sin(time * (2.1 + i * 0.37) + i * 2.4));
        fires.push({
          x: x - ux * (0.8 + jump * 0.5) - uz * side,
          y: 0.22,
          z: z - uz * (0.8 + jump * 0.5) + ux * side,
          size: 0.35 + jump * 0.5,
        });
      }
    }
  }
}

type Corner = readonly [y: number, edge: number, along: number];

/** A surface over all cells that `at` knows something about. */
function sheet(
  field: RoomField,
  [c0, r0, c1, r1]: readonly [number, number, number, number],
  at: (i: number, x: number, z: number) => Corner | null,
): THREE.BufferGeometry {
  const step = Math.max(1, Math.round(CELL / FIELD_CELL));
  const [cols, rows] = [Math.floor((c1 - c0) / step), Math.floor((r1 - r0) / step)];
  const slot = new Int32Array(cols * rows).fill(-1);
  const position: number[] = [];
  const melt: number[] = [];
  const index: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [gc, gr] = [c0 + c * step, r0 + r * step];
      const [x, z] = [field.x0 + gc * FIELD_CELL, field.z0 + gr * FIELD_CELL];
      const v = at(gr * field.cols + gc, x, z);
      if (!v) continue;
      slot[r * cols + c] = position.length / 3;
      position.push(x, v[0], z);
      melt.push(v[1], v[2]);
    }
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const o = r * cols + c;
      const [a, b, d, e] = [slot[o], slot[o + 1], slot[o + cols], slot[o + cols + 1]];
      if (a < 0 || b < 0 || d < 0 || e < 0) continue;
      index.push(a, d, b, b, d, e);
    }
  if (index.length === 0) return EMPTY();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aMelt', new THREE.Float32BufferAttribute(melt, 2));
  g.setIndex(index);
  return g;
}
