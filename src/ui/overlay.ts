import type { EnemyKind } from '../content/enemies.ts';
import type { Item } from '../content/items/types.ts';
import { TEXT } from '../content/text/en.ts';
import type { GameView } from '../render/gameView.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Enemy } from '../sim/entities/enemy.ts';
import { isBetter } from '../sim/items/actions.ts';
import type { Target } from '../sim/realm/realm.ts';
import type { World } from '../sim/world.ts';
import { keyWords } from './errandText.ts';
import { nameOf } from './itemText.ts';
import { MoveRings } from './moveRings.ts';
import { promptHeight } from './promptHeight.ts';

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
  shield: HTMLElement;
  name: HTMLElement;
  enemy: number;
  shown: number;
  slow: number;
  /** How wide it is, in rem. */
  wide: number;
  /** 0 = in the open, 1 = behind the map and the goals, where it would make both unreadable. */
  covered: number;
}

/** Where bars and numbers float above each kind, in metres, and how wide the bar is, in rem. */
const LABEL: Record<EnemyKind, { bar: number; number: number; width: number }> = {
  rat: { bar: 0.95, number: 0.9, width: 2.4 },
  miner: { bar: 2.45, number: 2.2, width: 3.6 },
  bat: { bar: 2.15, number: 1.8, width: 2.4 },
  powder: { bar: 2.5, number: 2.2, width: 3.4 },
  guard: { bar: 2.75, number: 2.4, width: 4.8 },
  fuseRat: { bar: 1.05, number: 1, width: 2.4 },
  driller: { bar: 2.55, number: 2.3, width: 3.8 },
  dowser: { bar: 2.25, number: 2, width: 3.2 },
  crawler: { bar: 1.35, number: 1.25, width: 2.8 },
  lantern: { bar: 2.6, number: 2.2, width: 3.6 },
  frostling: { bar: 1.35, number: 1.25, width: 2.4 },
  frozenMiner: { bar: 2.5, number: 2.25, width: 3.8 },
  frostSpider: { bar: 1.4, number: 1.3, width: 2.9 },
  iceHunter: { bar: 2.6, number: 2.25, width: 3.4 },
  iceGolem: { bar: 3.25, number: 2.8, width: 5.2 },
  frostWraith: { bar: 2.75, number: 2.3, width: 3.4 },
  magmaTick: { bar: 1.25, number: 1.15, width: 2.4 },
  salamander: { bar: 1.45, number: 1.3, width: 3.8 },
  fireDemon: { bar: 2.65, number: 2.25, width: 3.4 },
  ashHound: { bar: 1.6, number: 1.4, width: 3 },
  lavaGolem: { bar: 3.2, number: 2.75, width: 5.4 },
  cinderPriest: { bar: 2.65, number: 2.25, width: 3.4 },
  foreman: { bar: 3.6, number: 3, width: 6 },
  frostWarden: { bar: 3.3, number: 2.7, width: 6 },
  flameColossus: { bar: 6.5, number: 3.4, width: 9 },
  colossusHand: { bar: 2, number: 1.9, width: 3 },
  thornling: { bar: 1.35, number: 1.25, width: 2.4 },
  rootwalker: { bar: 2.75, number: 2.4, width: 4.2 },
  spittingBloom: { bar: 2.15, number: 1.9, width: 3.2 },
  bladeMantis: { bar: 2.5, number: 2.1, width: 3.6 },
  hornedBeetle: { bar: 1.95, number: 1.75, width: 4.8 },
  sporeMother: { bar: 2.75, number: 2.4, width: 4 },
  graveHand: { bar: 1.25, number: 1.1, width: 2.4 },
  delver: { bar: 2.5, number: 2.2, width: 3.8 },
  shade: { bar: 2.65, number: 2.2, width: 3.4 },
  shardCaster: { bar: 2.75, number: 2.25, width: 3.4 },
  tombGuardian: { bar: 3.15, number: 2.7, width: 5.2 },
  graveSinger: { bar: 2.9, number: 2.4, width: 3.8 },
  ancientRoot: { bar: 5, number: 4, width: 7 },
  gravedigger: { bar: 3.7, number: 2.9, width: 6 },
  unquietOne: { bar: 2.6, number: 2.2, width: 3 },
  bossEcho: { bar: 3, number: 2.3, width: 3 },
  rootNode: { bar: 1.8, number: 1.5, width: 3 },
};

interface TagSlot {
  el: HTMLElement;
  item: Item | null;
  gear: number;
}
/** Names of things on the ground: how many, how far away, and how high above the floor. */
const TAGS = 12;
const TAG_REACH = 10.5;
const TAG_HEIGHT = 1.05;
const ELITE_BAR = 9;
/** The map and the goals do not move. Asking for their place every half second is enough. */
const MEASURE_EVERY = 0.5;
/** Metres above the ground: over the head and over the damage numbers. */
const THOUGHT = 3.05;

/** What an elite is called. A champion has its name at the top of the screen, so here it says what it can do. */
const eliteName = (e: Enemy): string => {
  const words = e.elite?.modifiers.map((m) => TEXT.elite[m]) ?? [];
  return e.elite?.champion ? words.join(' · ') : `${words.join(' ')} ${TEXT.enemy[e.def.kind]}`;
};

/** Damage numbers, health bars and names that follow things in the room. Plain elements, reused all the time. */
export class Overlay {
  numbersOn = true;
  /** The key that uses things, as the player knows it. */
  useKey = '';
  /** What the hero thinks, above the head. */
  private readonly thought = document.createElement('div');
  private thinks = 0;
  private readonly prompt = document.createElement('div');
  private readonly promptKey = document.createElement('kbd');
  private readonly promptText = document.createElement('span');
  private target: Target | null = null;
  private readonly numbers: NumberSlot[] = [];
  private readonly bars: BarSlot[] = [];
  private readonly tags: TagSlot[] = [];
  private next = 0;
  private readonly root: HTMLElement;
  private readonly moves: MoveRings;
  private readonly parent: HTMLElement;
  /** Where the map and the goals are written, in pixels. */
  private corner: DOMRect | null = null;
  private rem = 16;
  private measured = MEASURE_EVERY;

  constructor(parent: HTMLElement) {
    this.parent = parent;
    this.root = document.createElement('div');
    this.root.className = 'overlay';
    this.root.setAttribute('aria-hidden', 'true');
    parent.prepend(this.root);
    this.moves = new MoveRings(this.root);
    this.prompt.className = 'use-prompt';
    this.prompt.append(this.promptKey, this.promptText);
    this.thought.className = 'thought';
    this.root.append(this.prompt, this.thought);
    for (let i = 0; i < TAGS; i++) {
      const el = document.createElement('div');
      el.className = 'loot-tag';
      this.root.append(el);
      this.tags.push({ el, item: null, gear: -1 });
    }
    for (let i = 0; i < 14; i++) {
      const el = document.createElement('div');
      const [name, lag, fill, shield] = ['span', 'i', 'b', 'u'].map((tag) => document.createElement(tag));
      el.append(name, lag, fill, shield);
      el.style.opacity = '0';
      this.root.append(el);
      this.bars.push({ el, fill, lag, shield, name, enemy: -1, shown: 0, slow: 1, wide: 1, covered: 0 });
    }
    for (let i = 0; i < 40; i++) {
      const el = document.createElement('div');
      el.className = 'number';
      this.root.append(el);
      this.numbers.push({ el, x: 0, y: 0, z: 0, driftX: 0, age: 1, life: 0, size: 1 });
    }
  }

  clear(): void {
    this.hush();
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

  /** Gives an enemy a bar, or keeps the one it has. Elites show theirs all the time. */
  private bar(e: Enemy, shown: number): void {
    let b = this.bars.find((n) => n.enemy === e.id);
    if (!b) {
      b = this.bars.find((n) => n.enemy === -1);
      if (!b) return;
      b.enemy = e.id;
      b.slow = 1;
      b.covered = 0;
      b.wide = e.elite ? ELITE_BAR : LABEL[e.def.kind].width;
      b.el.className = `enemy-bar ${e.elite ? 'elite' : ''}`;
      b.el.style.setProperty('--wide', String(b.wide));
      b.name.textContent = e.elite ? eliteName(e) : '';
    }
    b.shown = shown;
  }

  handle(e: SimEvent, world: World): void {
    const words = (text: string, kind: string, x: number, z: number, life = 1, y = 2.5): void => {
      if (this.numbersOn) this.number(text, `word ${kind}`, x, y, z, 1, life);
    };
    switch (e.type) {
      case 'hit': {
        const enemy = world.enemies.find((n) => n.id === e.enemy);
        // A boss has his own bar at the top.
        if (enemy && enemy.state !== 'dead' && enemy.def.role !== 'boss') this.bar(enemy, 3.2);
        // Nobody strikes the last blow against the Unquiet One. It falls asleep.
        if (!this.numbersOn || (e.killed && e.kind === 'unquietOne')) break;
        const strong = e.weight !== 'light';
        const y = LABEL[e.kind].number;
        if (e.by === 'status') this.number(String(e.amount), e.element ?? '', e.x, y, e.z, 0.82, 0.7);
        else if (e.shielded) this.number(String(e.amount), 'shielded', e.x, y, e.z, 1, 0.7);
        else if (e.by === 'hazard') this.number(String(e.amount), 'hazard', e.x, y, e.z, 1.3, 0.9);
        else
          this.number(
            String(e.amount),
            e.crit ? 'crit' : strong ? 'strong' : '',
            e.x,
            y,
            e.z,
            e.crit ? 1.45 : strong ? 1.22 : 1,
            0.75,
          );
        break;
      }
      case 'playerHurt':
        if (this.numbersOn) this.number(`−${e.amount}`, 'hurt', e.x, 2.3, e.z, 1.2, 0.9);
        break;
      case 'heal':
        if (this.numbersOn && e.amount >= 1)
          this.number(`+${Math.round(e.amount)}`, 'heal', e.x, 2.4, e.z, 1.15, 1.2);
        break;
      case 'block':
        words(TEXT.blocked, 'dull', e.x, e.z, 0.7);
        break;
      case 'guardBreak':
        words(TEXT.guardBroken, 'good', e.x, e.z);
        break;
      case 'edge':
        // Above the number of the blow.
        if (e.edge === 'fell') words(TEXT.felled, 'good', e.x, e.z, 1.1, 3.4);
        break;
      case 'status':
        if (e.frozen) words(TEXT.frozen, 'frost', e.x, e.z, 1, 3.4);
        break;
      case 'notice':
        this.number('!', 'alert', e.x, LABEL[e.kind].bar + 0.3, e.z, 1, 0.8);
        break;
      case 'gold':
        this.number(`+${e.amount}`, 'gold', e.x, 1.6, e.z, 1.05, 1);
        break;
      case 'shards':
        this.number(TEXT.shardsFound(e.amount), 'gem', e.x, 1.9, e.z, 1.05, 1.2);
        break;
      case 'heavyNotReady':
        this.moves.refuse('heavy');
        break;
      case 'noPotion':
        words(TEXT.noPotion, 'dull', world.player.x, world.player.z);
        break;
    }
  }

  /** A few words above the hero. */
  think(text: string, stays: number): void {
    this.thought.textContent = text;
    this.thought.classList.add('said');
    this.thinks = stays;
  }

  hush(): void {
    this.thinks = 0;
    this.thought.classList.remove('said');
  }

  private showThought(world: World, view: GameView, dt: number): void {
    if (this.thinks <= 0) return;
    this.thinks -= dt;
    if (this.thinks <= 0 || world.player.state === 'dead') this.hush();
    const { player: p } = world;
    const at = view.project(p.x, THOUGHT, p.z);
    this.thought.style.transform = `translate3d(${Math.round(at.x)}px, ${Math.round(at.y)}px, 0) translate(-50%, -100%)`;
  }

  /** Says what the key does here. */
  private showPrompt(world: World, view: GameView): void {
    const near = world.realm?.near ?? (world.prologue?.speaker ? null : world.prologue?.near) ?? null;
    const shown = near !== null && world.player.state !== 'dead';
    if (near && near !== this.target) {
      this.promptText.textContent = keyWords(world, near);
      this.promptKey.textContent = TEXT.keyName(this.useKey);
      this.target = near;
    }
    this.prompt.style.opacity = shown ? '1' : '0';
    if (!this.target) return;
    const p = view.project(this.target.x, promptHeight(this.target.use), this.target.z);
    this.prompt.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%)`;
  }

  /** The names of everything that lies near the hero, in the colour of its rarity. */
  private showTags(world: World, view: GameView): void {
    const { player: p, loot } = world;
    let n = 0;
    const placed: { x: number; y: number }[] = [];
    for (const it of loot.list) {
      if (n >= TAGS) break;
      if (Math.hypot(it.x - p.x, it.z - p.z) > TAG_REACH || it.t < 0.4) continue;
      const tag = this.tags[n++];
      if (tag.item !== it.item || tag.gear !== p.gear.version) {
        tag.item = it.item;
        tag.gear = p.gear.version;
        tag.el.textContent = nameOf(it.item);
        tag.el.className = `loot-tag ${it.item.rarity} ${isBetter(world, it.item) ? 'better' : ''}`;
      }
      const at = view.project(it.x, TAG_HEIGHT, it.z);
      const x = at.x;
      let { y } = at;
      // Names never lie on top of each other.
      for (const q of placed) if (Math.abs(q.x - x) < 170 && Math.abs(q.y - y) < 21) y = q.y - 21;
      placed.push({ x, y });
      tag.el.style.opacity = String(Math.min(1, (it.t - 0.4) * 5));
      tag.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
    }
    for (let i = n; i < TAGS; i++)
      if (this.tags[i].item) {
        this.tags[i].item = null;
        this.tags[i].el.style.opacity = '0';
      }
  }

  private measure(dt: number): void {
    this.measured += dt;
    if (this.measured < MEASURE_EVERY) return;
    this.measured = 0;
    this.corner = this.parent.querySelector('[data-corner]')?.getBoundingClientRect() ?? null;
    this.rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  }

  /** Would a bar at this point lie on the map or the goals? Names are a little wider and stand above it. */
  private covers(x: number, y: number, b: BarSlot): boolean {
    const c = this.corner;
    if (!c) return false;
    const half = b.wide * this.rem * 0.62;
    return x + half > c.left && x - half < c.right && y + this.rem > c.top && y - this.rem * 2.6 < c.bottom;
  }

  update(world: World, view: GameView, dt: number): void {
    this.measure(dt);
    this.moves.update(world, view, dt);
    this.showPrompt(world, view);
    this.showTags(world, view);
    this.showThought(world, view, dt);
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
    for (const e of world.enemies) if (e.elite && e.state !== 'dead' && e.state !== 'spawn') this.bar(e, 1);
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
      const p = view.project(e.x, LABEL[e.def.kind].bar * e.size, e.z);
      const goal = this.covers(p.x, p.y, b) ? 1 : 0;
      b.covered += (goal - b.covered) * Math.min(1, dt * 12);
      b.el.style.opacity = String(Math.min(1, b.shown * 2.5) * (1 - b.covered));
      b.el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%)`;
      b.fill.style.transform = `scaleX(${share})`;
      b.lag.style.transform = `scaleX(${Math.max(share, b.slow)})`;
      b.shield.style.transform = `scaleX(${e.elite && e.elite.maxShield > 0 ? e.elite.shield / e.elite.maxShield : 0})`;
    }
  }
}
