import * as THREE from 'three';
import { FIELD_CELL, type RoomField } from '../../../sim/room/field.ts';
import { evenGround } from '../ground.ts';
import type { SkinLook } from './skins.ts';

/** Edge length of a square of the surface. */
const CELL = 0.4;
/** The surface lies a little below the dry ground. */
export const SURFACE = 0.07;
/** The surface reaches so far over the bank, where the ground hides it. */
const OVER = 0.6;

const EMPTY = (): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(0.01, 0.01).rotateX(-Math.PI / 2);
  g.setAttribute('aBed', new THREE.Float32BufferAttribute(new Float32Array(8), 2));
  g.setAttribute('aRun', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.deleteAttribute('uv');
  return g;
};

/** Where a point lies on the river: metres along it, and metres beside its middle. */
export type Along = (x: number, z: number) => readonly [number, number];

interface Pool {
  mesh: THREE.Mesh;
  basin: RoomField['basins'][number];
}

/** Deep water: a surface that sinks when somebody lets it out. Lamps are mirrored in it. */
export class WaterView {
  readonly group = new THREE.Group();
  private readonly material: THREE.MeshStandardMaterial;
  private readonly pools: Pool[] = [];
  private readonly tint: THREE.IUniform<THREE.Vector4> = { value: new THREE.Vector4() };
  /** Where somebody makes waves, and how strong they are. */
  private readonly stir: THREE.IUniform<THREE.Vector4> = { value: new THREE.Vector4() };

  constructor(time: THREE.IUniform<number>) {
    const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.08 });
    m.customProgramCacheKey = () => 'deep-water';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: time, uTint: this.tint, uStir: this.stir });
      s.vertexShader = `attribute vec2 aBed; attribute vec3 aRun; varying vec3 vRun; varying vec2 vBed; varying vec3 vWorld; varying float vDrop;\n${s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvBed=aBed; vRun=aRun; vWorld=(modelMatrix*vec4(position,1.)).xyz; vDrop=${SURFACE.toFixed(2)}-modelMatrix[3].y;`,
      )}`;
      s.fragmentShader =
        /* glsl */ `
        varying vec2 vBed; varying vec3 vRun; varying vec3 vWorld; varying float vDrop; uniform float uTime; uniform vec4 uTint,uStir;
        float wh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); }
        /* Many small waves from every side. Noise alone would look like islands. */
        float swell(vec2 p){
          float t=uTime; p+=vec2(wn(p*.6+t*.11),wn(p*.6+31.-t*.09))*1.3;
          float h=sin(dot(p,vec2(1.1,.7))*2.1+t*1.3)*.3+sin(dot(p,vec2(-.8,1.2))*3.1-t*1.6)*.2+sin(dot(p,vec2(1.3,-.5))*5.3+t*2.1)*.11+sin(dot(p,vec2(-.4,-1.4))*8.7-t*2.7)*.055+sin(dot(p,vec2(1.5,.9))*14.-t*3.6)*.025;
          h+=sin(length(vWorld.xz-uStir.xy)*8.-t*8.)*exp(-length(vWorld.xz-uStir.xy)*1.1)*uStir.z*.6;
          return h;
        }
        ` +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            /* glsl */ `
            vec2 w=vWorld.xz; float deep=max(0.,vBed.x-vDrop);
            float murk=wn(w*.7+uTime*.05)*.5+wn(w*1.9-uTime*.04)*.5;
            vec3 body=uTint.rgb*(.55+murk*.9);
            /* A bright hem where it licks at the bank. */
            float lick=wn(w*4.5+vec2(uTime*.6,-uTime*.4)); float foam=smoothstep(.16,.0,deep-lick*.1)*smoothstep(-.02,.03,deep);
            float under=vBed.y;
            body=mix(body,uTint.rgb*.35,under);
            diffuseColor.rgb=body+vec3(.16,.2,.2)*foam*.7;
            if(vRun.z>.01){
              /* A river: long torn threads of foam that run along it, faster in its middle. */
              float t=uTime*2.6; float s=vRun.x, q=vRun.y; float fast=smoothstep(.1,1.6,deep);
              float thread=wn(vec2(s*.42-t,q*2.3))*.55+wn(vec2(s*.95-t*1.5,q*4.7+5.))*.45;
              float curl=wn(vec2(s*1.6-t*1.9,q*1.7))*wn(vec2(s*.7-t*1.2,q*3.1+3.));
              float white=(smoothstep(.56,.8,thread)*.75+smoothstep(.34,.6,curl)*.6)*vRun.z*(.5+fast*.6);
              white+=smoothstep(1.1,.15,deep)*smoothstep(-.02,.1,deep)*(.35+thread*.7)*vRun.z;
              body=mix(body,vec3(.2,.27,.25),clamp(white,0.,.92)); foam=max(foam,white*.7);
            }
            diffuseColor.rgb=mix(diffuseColor.rgb,body+vec3(.16,.2,.2)*foam*.35,step(.01,vRun.z));
            diffuseColor.a=clamp(mix(.3,.93,smoothstep(.0,uTint.a*2.2,deep))+foam*.35+under*.1,0.,.965);`,
          )
          .replace(
            '#include <normal_fragment_maps>',
            /* glsl */ `
            float h0=swell(vWorld.xz); vec3 wave=vec3(h0-swell(vWorld.xz+vec2(.05,0.)),.3,h0-swell(vWorld.xz+vec2(0.,.05)));
            normal=normalize((viewMatrix*vec4(normalize(wave),0.)).xyz);`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            /* glsl */ `
            /* Light that dances on the ground. */
            float ca=abs(wn(w*3.4+uTime*.25)-wn(w*3.4-uTime*.21+7.3)); totalEmissiveRadiance+=uTint.rgb*.8*smoothstep(.12,.0,ca)*smoothstep(.05,.5,deep)*smoothstep(1.6,.5,deep);`,
          );
    };
    this.material = m;
    // Something has to be there from the start, or the shader would come too late.
    this.group.add(this.sheet(EMPTY()));
  }

  private sheet(geometry: THREE.BufferGeometry): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    return mesh;
  }

  /** `along`: metres along a river and beside its middle, for basins in which nobody can swim. */
  place(field: RoomField, look: SkinLook, along: Along | null): void {
    for (const { mesh } of this.pools.splice(0)) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
    }
    this.tint.value.set(...look.water, look.clear);
    for (const basin of field.basins) {
      const mesh = this.sheet(surface(field, basin, along));
      this.group.add(mesh);
      this.pools.push({ mesh, basin });
    }
  }

  update(x: number, z: number, stir: number): void {
    this.stir.value.set(x, z, stir, 0);
    for (const { mesh, basin } of this.pools) {
      mesh.visible = basin.level > 0.01;
      mesh.position.y = -(1 - basin.level) * basin.depth;
    }
  }
}

function surface(
  field: RoomField,
  { map, depth, slope, dives, rapid }: RoomField['basins'][number],
  along: Along | null,
): THREE.BufferGeometry {
  const step = Math.max(1, Math.round(CELL / FIELD_CELL));
  const [cols, rows] = [Math.floor(field.cols / step), Math.floor(field.rows / step)];
  const slot = new Int32Array(cols * rows).fill(-1);
  const position: number[] = [];
  const bed: number[] = [];
  const run: number[] = [];
  const index: number[] = [];
  // The bowl may reach further than the cave: behind the rock nobody looks at water.
  const at = (c: number, r: number): number => map[r * step * field.cols + c * step];
  const wet = (c: number, r: number): number => {
    const i = r * step * field.cols + c * step;
    return Math.min(map[i], field.walls[i]);
  };
  const corner = (c: number, r: number): number => {
    const o = r * cols + c;
    if (slot[o] >= 0) return slot[o];
    const x = field.x0 + c * step * FIELD_CELL;
    const z = field.z0 + r * step * FIELD_CELL;
    slot[o] = position.length / 3;
    position.push(x, evenGround(x, z) - SURFACE, z);
    const d = at(c, r);
    bed.push(
      d > 0 ? Math.min(depth, d * slope) : d * 0.4,
      dives && dives[r * step * field.cols + c * step] > 0 ? 1 : 0,
    );
    const [s, side] = rapid && along ? along(x, z) : [0, 0];
    run.push(s, side, rapid && along ? 1 : 0);
    return slot[o];
  };
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      if (Math.max(wet(c, r), wet(c + 1, r), wet(c, r + 1), wet(c + 1, r + 1)) < -OVER) continue;
      const [a, b, d, e] = [corner(c, r), corner(c + 1, r), corner(c, r + 1), corner(c + 1, r + 1)];
      index.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const up = new Float32Array(position.length);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
  g.setAttribute('aBed', new THREE.Float32BufferAttribute(bed, 2));
  g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
  g.setIndex(index);
  return g;
}
