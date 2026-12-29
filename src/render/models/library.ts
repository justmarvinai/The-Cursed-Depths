import * as THREE from 'three';
import { COSMETICS } from '../../content/cosmetics.ts';
import { STAGE } from '../../content/realm.ts';
import { ARMS } from '../../content/wardrobe.ts';
import { decodeModel } from '../../shared/modelFormat.ts';
import { markShadowRange } from './shadowRange.ts';

const urls = import.meta.glob('/baked/*.bin', { query: '?url', import: 'default', eager: true }) as Record<
  string,
  string
>;

export interface LoadedModel {
  geometry: THREE.BufferGeometry;
  bones: string[];
}

/** People and things that nobody meets in the first minutes, and what can be bought but is of no use. */
export const TREASURES = 0;
/** The layer whose people come from everywhere. */
const LAST = 5;
/** Levers, traps, bridges and all the other machines. The very first level has none. */
export const WORKS = 6;
/** Faces, hair, and the armour of everybody but the knight, who stands behind the title. The creator needs them. */
export const LOOKS = 7;

/** Things that belong to the tales of a deeper layer. */
const LATER: Readonly<Record<number, readonly string[]>> = {
  // Nobody meets them in the very first level.
  [TREASURES]: [
    ...['magpie', 'soulWinch', 'tinSoldier', 'soulLamp'],
    ...['forgeHearth', 'forgeAnvil', 'forgeRack'],
  ],
  2: ['critterHare', 'soulHearth', 'sledBell', 'songIce', 'bellPiece'],
  3: ['critterNewt', 'glassBird', 'songAnvil'],
  4: ['critterFrog', 'moonSeed', 'songFlower', 'soulBlossom', 'herbPage'],
  5: ['critterBeetle', 'namePlate', 'soulShrine', 'crownPiece'],
  // The way down behind a boss.
  [WORKS]: ['deepShaft'],
};

/** Which group holds the things of a stage: the groups follow the looks, not the order of the stages. */
const GROUP: Readonly<Record<number, number>> = {
  [STAGE.mine]: TREASURES,
  [STAGE.jungle]: 4,
  [STAGE.frost]: 2,
  [STAGE.lava]: 3,
  [STAGE.tombs]: LAST,
};

/** Runa makes the weapons of a stage out of what lies around there. The first ones everybody has at once. */
const ARM_GROUP = new Map(
  Object.values(ARMS).flatMap((names) =>
    names.flatMap((name, i): [string, number][] => (i === 0 ? [] : [[name, GROUP[i + 1]]])),
  ),
);

/** The first download holds only what the first minutes need. The rest follows while somebody plays. */
const groupOf = (name: string): number => {
  if ((COSMETICS as readonly string[]).includes(name)) return TREASURES;
  for (const [group, names] of Object.entries(LATER)) if (names.includes(name)) return Number(group);
  if (/^(work|ride)/.test(name)) return WORKS;
  if (/^(head|hair|beard|leather|chain|fur|scale|vow)-/.test(name) || /^hero(Bare|Arms)$/.test(name))
    return LOOKS;
  const arm = ARM_GROUP.get(name);
  if (arm !== undefined) return arm;
  return /^frost/.test(name)
    ? 2
    : /^lava/.test(name)
      ? 3
      : /^jungle/.test(name)
        ? 4
        : /^tomb/.test(name)
          ? 5
          : 1;
};

function groupsFor(layer: number, level: number, tier: number): number[] {
  if (layer === STAGE.mine && level === 1 && tier === 1) return [1, LOOKS];
  // Whoever climbs up again still wears what they have found further down.
  const last = Math.min(STAGE.tombs, Math.max(tier, level > 7 ? layer + 1 : layer));
  return [1, LOOKS, WORKS, ...Array.from({ length: last }, (_, i) => GROUP[i + 1])];
}

/** Loads the baked models once and hands out their geometry. */
export class ModelLibrary {
  private readonly models = new Map<string, LoadedModel>();
  private readonly groups = new Map<number, Promise<void>>();
  private readonly here = new Set<number>();

  /** Models of one layer, or the treasures. What is not special to a deeper layer belongs to the first. */
  need(layer: number, onProgress?: (share: number) => void): Promise<void> {
    // Everything ends where it began: the tomb remembers all the other layers.
    if (layer === LAST) return this.all([2, 3, 4, LAST, WORKS]);
    return this.group(layer, onProgress);
  }

  /**
   * Everything that one level can show: the looks of all stages down to this one, and of the next one where
   * both grow into each other. The very first level only needs the hero besides the first download.
   */
  needFor(layer: number, level: number, tier: number): Promise<void> {
    return this.all(groupsFor(layer, level, tier));
  }

  /** Is all of that here already? */
  hasFor(layer: number, level: number, tier: number): boolean {
    return groupsFor(layer, level, tier).every((g) => this.here.has(g));
  }

  private async all(layers: readonly number[]): Promise<void> {
    await Promise.all(layers.map((l) => this.group(l)));
  }

  private group(layer: number, onProgress?: (share: number) => void): Promise<void> {
    let group = this.groups.get(layer);
    if (!group) {
      group = this.load(layer, onProgress);
      this.groups.set(layer, group);
      // Whoever comes back later may try again.
      group.then(
        () => this.here.add(layer),
        () => this.groups.delete(layer),
      );
    }
    return group;
  }

  private async load(layer: number, onProgress?: (share: number) => void): Promise<void> {
    const entries = Object.entries(urls)
      .map(([path, url]) => ({ name: path.replace(/^.*\/(.*)\.bin$/, '$1'), url }))
      .filter(({ name }) => groupOf(name) === layer);
    let done = 0;
    await Promise.all(
      entries.map(async ({ name, url }) => {
        const response = await fetch(url);
        if (!response.ok || !response.body) throw new Error(`Model "${name}" could not be loaded`);
        const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
        this.models.set(name, build(await new Response(stream).arrayBuffer()));
        done++;
        onProgress?.(done / entries.length);
      }),
    );
  }

  get(name: string): LoadedModel {
    const m = this.models.get(name);
    if (!m) throw new Error(`Unknown model "${name}"`);
    return m;
  }

  has(name: string): boolean {
    return this.models.has(name);
  }

  /** All models that are here and are called like this. */
  names(like: RegExp): string[] {
    return [...this.models.keys()].filter((n) => like.test(n));
  }
}

function build(buffer: ArrayBuffer): LoadedModel {
  const m = decodeModel(buffer);
  const n = m.header.vertices;
  const k = m.header.size / m.header.steps;
  const position = new Float32Array(n * 3);
  const detail = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // The shader draws the lines of a surface along y, so the grain and y change places.
    const grain = m.position[i * 4 + 3];
    for (let c = 0; c < 3; c++) {
      position[i * 3 + c] = m.position[i * 4 + c] * k + m.header.min[c];
      detail[i * 3 + c] = m.position[i * 4 + (c === 1 ? grain : c === grain ? 1 : c)] * k;
      normal[i * 3 + c] = m.normal[i * 4 + c] / 127;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('aDetail', new THREE.BufferAttribute(detail, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(m.color.slice(), 4, true));
  g.setAttribute('aSurface', new THREE.BufferAttribute(m.surface.slice(), 4, true));
  if (m.header.bones.length > 0) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(m.skinIndex.slice(), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight.slice(), 4, true));
  }
  // All sets of triangles share one buffer. Only the first is drawn, except in crowds and into shadow maps.
  const count = m.index.length + m.shadow.length + m.crowd.length;
  const all = n < 65536 ? new Uint16Array(count) : new Uint32Array(count);
  all.set(m.index);
  all.set(m.shadow, m.index.length);
  all.set(m.crowd, m.index.length + m.shadow.length);
  g.setIndex(new THREE.BufferAttribute(all, 1));
  markShadowRange(g, m.index.length, m.shadow.length, m.crowd.length);
  return { geometry: g, bones: m.header.bones };
}
