import * as THREE from 'three';
import type { GameMap } from '../../content/map.ts';

/** A tiny picture of the world: one pixel for each place, with the colour of its rock. */
export interface StoneMap {
  map: THREE.IUniform<THREE.Texture>;
  /** Number of places from left to right and from top to bottom, then 1 / width and 1 / depth of one place. */
  area: THREE.IUniform<THREE.Vector4>;
}

const NEUTRAL = 0xcc;

export const createStoneMap = (): StoneMap => ({
  map: { value: picture(1, 1, new Uint8Array([NEUTRAL, NEUTRAL, NEUTRAL, 0])) },
  area: { value: new THREE.Vector4(1, 1, 1e-4, 1e-4) },
});

function picture(w: number, h: number, data: Uint8Array<ArrayBuffer>): THREE.Texture {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Practice rooms keep the plain rock. */
export function paintStone(stone: StoneMap, map: GameMap): void {
  stone.map.value.dispose();
  const places = map.realm?.places;
  if (!places) {
    Object.assign(stone.map, createStoneMap().map);
    stone.area.value.set(1, 1, 1e-4, 1e-4);
    return;
  }
  const [x0, z0, x1, z1] = places[0].area;
  const [w, d] = [x1 - x0, z1 - z0];
  const cols = Math.round(Math.max(...places.map((p) => p.area[2])) / w);
  const rows = Math.round(Math.max(...places.map((p) => p.area[3])) / d);
  const data = new Uint8Array(cols * rows * 4);
  for (const { area, stone: c, veins } of places) {
    const i = (Math.round(area[1] / d) * cols + Math.round(area[0] / w)) * 4;
    data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, veins * 255], i);
  }
  stone.map.value = picture(cols, rows, data);
  stone.area.value.set(cols, rows, 1 / w, 1 / d);
}

/** Rock colour at a point of the world, and in `a` how far the curse has grown. The border is soft but short. */
export const STONE_GLSL = /* glsl */ `
  uniform sampler2D uStone; uniform vec4 uStoneArea;
  vec4 stoneAt(vec2 w){
    vec2 p=w*uStoneArea.zw-.5; vec2 f=fract(p); vec2 q=floor(p)+smoothstep(.36,.64,f)+.5;
    vec4 t=texture2D(uStone,q/uStoneArea.xy); return vec4(t.rgb*1.25,t.a);
  }`;
