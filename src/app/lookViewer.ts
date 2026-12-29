import * as THREE from 'three';
import { PLAIN_LOOK } from '../content/appearance.ts';
import { CLASSES } from '../content/classes.ts';
import { COSMETIC, COSMETICS, noWears } from '../content/cosmetics.ts';
import { firstGear, PIECES, TIERS } from '../content/gear.ts';
import { RAIL_HUB } from '../content/rooms.ts';
import type { Attire } from '../render/characters/outfit.ts';
import { createReflections } from '../render/environment.ts';
import { DETAIL_GLSL, TextureLab } from '../render/materials/textureLab.ts';
import { ModelLibrary } from '../render/models/library.ts';
import { Portraits } from '../render/portraits.ts';
import { cleanLook } from '../save/items.ts';
import { RoomField } from '../sim/room/field.ts';
import { World } from '../sim/world.ts';

/** Somebody in words: `viking,body:female,face:2,hair:braids,skin:3,wears:henHat+keyBack,tier:3,rank:2,helmet:0`. */
export function whoIs(words: string): Attire {
  const parts = words.split(',');
  const wish = Object.fromEntries(parts.map((w) => w.split(':')));
  const number = (key: string, usual: number): number => Number(wish[key] ?? usual);
  const wears = noWears();
  for (const id of COSMETICS.filter((c) => wish.wears?.split('+').includes(c))) wears[COSMETIC[id].slot] = id;
  return {
    hero: CLASSES.find((c) => parts.includes(c)) ?? 'knight',
    look: cleanLook({
      ...{ ...PLAIN_LOOK, ...wish, helmet: wish.helmet === '1' },
      ...{ face: number('face', 0), skin: number('skin', 1), eyes: number('eyes', 0) },
      hairColour: number('hairColour', 1),
    }),
    gear: firstGear(number('tier', 1), number('rank', 2)),
    wears,
  };
}

/**
 * Developer page for judging the hero in the niche: `?looks=assassin,face:1;viking,body:female&close=1&turn=-20`.
 * Every group of words between two semicolons is one picture. `icons=weapon` shows that piece of all classes for all
 * stages instead, as it lies in the interface, and `icons=wears` all costumes.
 */
export async function startLookViewer(params: URLSearchParams): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const all = (params.get('looks') ?? '').split(';').map(whoIs);
  const columns = Number(params.get('columns') ?? Math.min(all.length, 6));
  const [w, h] = [
    Math.floor(innerWidth / columns),
    Math.floor(innerHeight / Math.ceil(all.length / columns)),
  ];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  const library = new ModelLibrary();
  for (const group of [1, 7, 0, 2, 3, 4, 5]) await library.need(group);
  const detail = new TextureLab(renderer).plain(512, DETAIL_GLSL);
  const portraits = new Portraits(renderer, library, detail, createReflections(renderer), new Map());
  const { player } = new World(1, RAIL_HUB, new RoomField(RAIL_HUB));
  portraits.close = Number(params.get('close') ?? 0);
  portraits.turn = (Number(params.get('turn') ?? -24) * Math.PI) / 180;
  const sheet = document.createElement('div');
  sheet.style.cssText = `position:fixed;inset:0;display:grid;grid-template-columns:repeat(${columns},${w}px);background:#000`;
  document.body.append(sheet);
  const pieces = params.get('icons');
  if (pieces) {
    const side = innerWidth / (pieces === 'wears' ? 8 : pieces.split('+').length * TIERS);
    const lay = (url: string | null): void => {
      const picture = new Image(side, side);
      picture.src = url ?? '';
      sheet.append(picture);
    };
    sheet.style.gridTemplateColumns = `repeat(auto-fill,${side}px)`;
    sheet.style.background = '#3a332d';
    if (pieces === 'wears') for (const id of COSMETICS) lay(portraits.wearIcon(id));
    else
      for (const hero of CLASSES)
        for (const piece of PIECES.filter((p) => pieces.split('+').includes(p)))
          for (let tier = 1; tier <= TIERS; tier++) lay(portraits.icon(hero, piece, tier));
    document.title = 'ready';
    return;
  }
  for (const [i, who] of all.entries()) {
    const picture = document.createElement('canvas');
    picture.style.cssText = `width:${w}px;height:${h}px`;
    sheet.append(picture);
    for (let k = 0; k < 24; k++) portraits.update(player, 1 / 20, { ...who, version: -2 - i });
    portraits.show(picture);
  }
  document.title = 'ready';
}
