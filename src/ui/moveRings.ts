import type { GameView } from '../render/gameView.ts';
import type { World } from '../sim/world.ts';

/** Metres from the hero to the arcs, and never fewer pixels than this. */
const RADIUS = 1.02;
const SMALLEST = 46;
/** Degrees that one arc covers, and how far it is turned towards the camera. */
const WIDE = 96;
const TURNED = 8;
/** Seconds that an arc shines when its move is ready again. */
const SHINES = 0.38;
/** Seconds that the arcs stay after a fight. */
const LINGERS = 1.6;

const SVG = 'http://www.w3.org/2000/svg';
type Move = 'heavy' | 'dash';

interface Arc {
  side: -1 | 1;
  track: SVGPathElement;
  fill: SVGPathElement;
  sign: HTMLElement;
  group: SVGGElement;
  share: number;
  shines: number;
}

/**
 * Two thin arcs around the hero: the heavy attack on the left, the dash on the right, as at the bottom of the
 * screen. They fill up from below, so the eyes can stay in the fight.
 */
export class MoveRings {
  private readonly root = document.createElement('div');
  private readonly svg = document.createElementNS(SVG, 'svg');
  private readonly arcs: Record<Move, Arc>;
  private stays = 0;
  private seen = 0;

  constructor(parent: HTMLElement) {
    this.root.className = 'move-rings';
    this.root.append(this.svg);
    this.arcs = { heavy: this.arc('heavy', -1), dash: this.arc('dash', 1) };
    parent.append(this.root);
  }

  private arc(move: Move, side: -1 | 1): Arc {
    const group = document.createElementNS(SVG, 'g');
    const back = document.createElementNS(SVG, 'path');
    const fill = document.createElementNS(SVG, 'path');
    group.setAttribute('class', move);
    back.setAttribute('class', 'track');
    fill.setAttribute('class', 'fill');
    group.append(back, fill);
    this.svg.append(group);
    const sign = document.createElement('i');
    sign.className = move;
    this.root.append(sign);
    return { side, track: back, fill, sign, group, share: 1, shines: 0 };
  }

  /** The key was pressed too early. */
  refuse(move: Move): void {
    const { group } = this.arcs[move];
    group.classList.remove('refused');
    // Reading the size starts the animation again.
    void this.root.offsetWidth;
    group.classList.add('refused');
  }

  update(world: World, view: GameView, dt: number): void {
    const { player: p } = world;
    const now: Record<Move, number> = {
      heavy: whirlLeft(p) ?? ready(p.heavyCooldown, p.weapon.heavyCooldown),
      dash: ready(p.dashCooldown, p.stats.dashCooldown),
    };
    const busy = now.heavy < 1 || now.dash < 1;
    this.stays = world.fighting || busy ? LINGERS : this.stays - dt;
    const goal = this.stays > 0 && p.state !== 'dead' ? 1 : 0;
    this.seen += (goal - this.seen) * Math.min(1, dt * (goal ? 14 : 5));
    this.root.style.opacity = this.seen < 0.01 ? '0' : String(this.seen);
    if (this.seen < 0.01) return;

    // The camera looks down at an angle, so a circle on the ground is an ellipse on the screen.
    const { x, y } = view.project(p.x, 0.05, p.z);
    const rx = Math.max(SMALLEST, view.project(p.x + RADIUS, 0.05, p.z).x - x);
    const down = view.project(p.x, 0.05, p.z + RADIUS).y - y;
    const ry = Math.max(SMALLEST * 0.7, down);
    this.root.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    for (const move of ['heavy', 'dash'] as const) this.draw(this.arcs[move], now[move], rx, ry, dt);
  }

  private draw(arc: Arc, share: number, rx: number, ry: number, dt: number): void {
    if (share >= 1 && arc.share < 1) arc.shines = SHINES;
    arc.share = share;
    arc.shines = Math.max(0, arc.shines - dt);
    const from = TURNED + WIDE / 2;
    const path = (part: number): string => {
      const at = (deg: number): string => {
        const a = (deg * Math.PI) / 180;
        return `${(Math.cos(a) * rx * arc.side).toFixed(1)} ${(Math.sin(a) * ry).toFixed(1)}`;
      };
      const to = from - WIDE * part;
      return `M${at(from)}A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 ${arc.side > 0 ? 0 : 1} ${at(to)}`;
    };
    arc.track.setAttribute('d', path(1));
    arc.fill.setAttribute('d', share > 0.01 ? path(share) : '');
    arc.group.classList.toggle('ready', share >= 1);
    arc.group.classList.toggle('shines', arc.shines > 0);
    const a = (TURNED * Math.PI) / 180;
    const out = 1.24;
    arc.sign.style.transform = `translate(${Math.cos(a) * rx * out * arc.side}px, ${Math.sin(a) * ry * out}px) translate(-50%, -50%)`;
    arc.sign.style.opacity = share < 1 ? '1' : '0';
  }
}

/** While the hammers whirl, the arc runs empty with them. */
const whirlLeft = (p: World['player']): number | null =>
  p.state === 'attack' && p.attack?.whirl
    ? Math.min(1, Math.max(0, 1 - (p.t - p.attack.windup) / p.attack.active))
    : null;

const ready = (left: number, whole: number): number => (left > 0 && whole > 0 ? 1 - left / whole : 1);
