import type { GameView } from '../render/gameView.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { World } from '../sim/world.ts';

interface NumberSlot {
  el: HTMLElement;
  x: number;
  y: number;
  z: number;
  driftX: number;
  age: number;
  life: number;
  size: number;
}

interface BarSlot {
  el: HTMLElement;
  fill: HTMLElement;
  lag: HTMLElement;
  enemy: number;
  shown: number;
  slow: number;
}

/** Damage numbers and health bars that follow things in the room. Plain elements, reused all the time. */
export class Overlay {
  numbersOn = true;
  private readonly numbers: NumberSlot[] = [];
  private readonly bars: BarSlot[] = [];
  private next = 0;
  private readonly root: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'overlay';
    this.root.setAttribute('aria-hidden', 'true');
    parent.prepend(this.root);
    for (let i = 0; i < 12; i++) {
      const el = document.createElement('div');
      el.className = 'enemy-bar';
      const lag = document.createElement('i');
      const fill = document.createElement('b');
      el.append(lag, fill);
      this.root.append(el);
      this.bars.push({ el, fill, lag, enemy: -1, shown: 0, slow: 1 });
    }
    for (let i = 0; i < 40; i++) {
      const el = document.createElement('div');
      el.className = 'number';
      this.root.append(el);
      this.numbers.push({ el, x: 0, y: 0, z: 0, driftX: 0, age: 1, life: 0, size: 1 });
    }
  }

  clear(): void {
    for (const n of this.numbers) {
      n.age = n.life;
      n.el.style.opacity = '0';
    }
    for (const b of this.bars) {
      b.enemy = -1;
      b.el.style.opacity = '0';
    }
  }

  set visible(on: boolean) {
    this.root.style.display = on ? '' : 'none';
  }

  private number(
    text: string,
    kind: string,
    x: number,
    y: number,
    z: number,
    size: number,
    life: number,
  ): void {
    const n = this.numbers[this.next];
    this.next = (this.next + 1) % this.numbers.length;
    n.el.textContent = text;
    n.el.className = `number ${kind}`;
    Object.assign(n, { x, y, z, driftX: (Math.random() - 0.5) * 46, age: 0, life, size });
  }

  handle(e: SimEvent): void {
    if (e.type === 'hit') {
      if (this.numbersOn) {
        const kind = e.crit ? 'crit' : e.weight === 'light' ? '' : 'strong';
        this.number(
          String(e.amount),
          kind,
          e.x,
          e.kind === 'rat' ? 0.9 : 2.2,
          e.z,
          e.crit ? 1.45 : e.weight === 'light' ? 1 : 1.22,
          0.75,
        );
      }
      const bar = this.bars.find((b) => b.enemy === e.enemy) ?? this.bars.find((b) => b.enemy === -1);
      if (bar) {
        if (bar.enemy !== e.enemy) bar.slow = 1;
        bar.enemy = e.enemy;
        bar.shown = 3.2;
      }
    } else if (e.type === 'playerHurt' && this.numbersOn)
      this.number(`−${e.amount}`, 'hurt', e.x, 2.3, e.z, 1.2, 0.9);
    else if (e.type === 'heal' && this.numbersOn && e.amount >= 1)
      this.number(`+${Math.round(e.amount)}`, 'heal', e.x, 2.4, e.z, 1.15, 1.2);
  }

  update(world: World, view: GameView, dt: number): void {
    for (const n of this.numbers) {
      if (n.age >= n.life) continue;
      n.age += dt;
      const t = Math.min(1, n.age / n.life);
      const p = view.project(n.x, n.y, n.z);
      const pop = t < 0.14 ? 0.6 + (t / 0.14) * 0.75 : 1.35 - Math.min(1, (t - 0.14) / 0.14) * 0.35;
      const rise = 46 * (1 - (1 - t) ** 2.4);
      n.el.style.opacity = t >= 1 ? '0' : String(Math.min(1, (1 - t) * 2.6));
      n.el.style.transform = `translate3d(${p.x + n.driftX * t}px, ${p.y - rise}px, 0) translate(-50%, -50%) scale(${pop * n.size})`;
    }
    for (const b of this.bars) {
      if (b.enemy === -1) continue;
      const e = world.enemies.find((n) => n.id === b.enemy);
      b.shown -= dt;
      if (!e || e.state === 'dead' || b.shown <= 0) {
        b.enemy = -1;
        b.el.style.opacity = '0';
        continue;
      }
      const share = Math.max(0, e.health / e.maxHealth);
      b.slow += (share - b.slow) * Math.min(1, dt * 5);
      const p = view.project(e.x, e.def.kind === 'rat' ? 0.95 : 2.45, e.z);
      b.el.style.opacity = String(Math.min(1, b.shown * 2.5));
      b.el.style.width = e.def.kind === 'rat' ? '34px' : '56px';
      b.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%)`;
      b.fill.style.transform = `scaleX(${share})`;
      b.lag.style.transform = `scaleX(${Math.max(share, b.slow)})`;
    }
  }
}
