import type { Game } from '../app/game.ts';
import { lampOf, type MapMark } from './mapPainter.ts';

/** What a shut door may have asked for. */
const ASKED: ReadonlySet<MapMark> = new Set([
  ...(['strong', 'keepsake', 'works', 'buried', 'relic', 'riddle', 'horn'] as const),
]);

/** A map that moves along with the hero, while the game goes on. */
export interface LiveMap {
  /** Pixels of the canvas, and how many of them are a metre. */
  width: number;
  height: number;
  scale: number;
  /** Half the height of a sign, of the arrow, and of a dot, in pixels. */
  sign: number;
  arrow: number;
  dot: number;
  look: 'dark' | 'glass';
}

/** The surroundings of the hero as light on dark: rock, enemies, signs, and an arrow in the middle. */
export function drawLive(ctx: CanvasRenderingContext2D, game: Game, map: LiveMap): void {
  const { painter, world } = game;
  const { realm, player: p, enemies } = world;
  if (!realm) return;
  const { width: w, height: h, scale } = map;
  const [cx, cy] = painter.at(p.x, p.z);
  const [ex] = painter.at(p.x + 1, p.z);
  const k = (ex - cx) / scale;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(painter.view(realm, map.look), cx - (w / 2) * k, cy - (h / 2) * k, w * k, h * k, 0, 0, w, h);
  /** 0 in the middle, 1 on the rim. The rim is round. */
  const out = (x: number, z: number): number =>
    Math.hypot(((x - p.x) * scale) / (w / 2), ((z - p.z) * scale) / (h / 2));
  const at = (x: number, z: number, near = 1): [number, number] => [
    w / 2 + (x - p.x) * scale * near,
    h / 2 + (z - p.z) * scale * near,
  ];
  ctx.fillStyle = '#ff5a3c';
  for (const e of enemies) {
    if (!e.engaged || e.state === 'dead' || e.state === 'spawn') continue;
    const [x, y] = at(e.x, e.z);
    ctx.beginPath();
    ctx.arc(x, y, map.dot * (e.elite ? 1.5 : 1), 0, 7);
    ctx.fill();
  }
  const { ready } = realm.goals;
  for (const m of painter.marks(world, lampOf(p))) {
    const far = out(m.x, m.z);
    // The door that waits shows its direction on the rim. So does everything that a shut door has asked for.
    const pinned = m.pinned || (m.kind === 'door' && ready) || (realm.wanting && ASKED.has(m.kind));
    if (far > 1 && !pinned) continue;
    painter.sign(ctx, m.kind, ...at(m.x, m.z, pinned ? Math.min(1, 0.9 / far) : 1), map.sign, 'dark');
  }
  painter.arrow(ctx, w / 2, h / 2, p.facing, map.arrow, 'dark');
}
