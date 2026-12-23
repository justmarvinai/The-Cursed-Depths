import type { Action, KeyMap } from '../save/settings.ts';
import type { PlayerInput } from '../sim/core/input.ts';

const mouseCode = (button: number): string => `Mouse${button}`;

/** Reads keyboard and mouse and turns them into what the player wants to do. */
export class InputReader {
  keys: KeyMap;
  /** Mouse position from -1 to 1. */
  ndcX = 0;
  ndcY = -0.3;
  /** Called for a key that is not part of the fight. Return true if it was used. */
  onKey: ((code: string) => boolean) | null = null;
  onBlur: (() => void) | null = null;
  enabled = false;
  private readonly down = new Set<string>();
  /** Presses since the last simulation step. A quick click between two steps is never lost. */
  private readonly pressed = new Set<Action>();

  constructor(keys: KeyMap, surface: HTMLElement) {
    this.keys = keys;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (this.enabled && e.code !== 'F5' && e.code !== 'F12') e.preventDefault();
        return;
      }
      if (this.onKey?.(e.code)) {
        e.preventDefault();
        return;
      }
      if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      this.press(e.code);
      if (Object.values(this.keys).includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    surface.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      this.move(e);
      this.press(mouseCode(e.button));
      e.preventDefault();
    });
    window.addEventListener('mouseup', (e) => this.down.delete(mouseCode(e.button)));
    window.addEventListener('mousemove', (e) => this.move(e));
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => {
      this.release();
      this.onBlur?.();
    });
  }

  private move(e: MouseEvent): void {
    this.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
    this.ndcY = 1 - (e.clientY / window.innerHeight) * 2;
  }

  private press(code: string): void {
    this.down.add(code);
    for (const [action, key] of Object.entries(this.keys))
      if (key === code) this.pressed.add(action as Action);
  }

  release(): void {
    this.down.clear();
    this.pressed.clear();
  }

  private held(a: Action): boolean {
    return this.down.has(this.keys[a]);
  }

  /** Fills the input for one simulation step. Presses count once. */
  read(out: PlayerInput, aimX: number, aimZ: number): void {
    out.moveX = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    out.moveZ = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
    out.aimX = aimX;
    out.aimZ = aimZ;
    out.attack = this.pressed.has('attack');
    out.heavy = this.pressed.has('heavy');
    out.dash = this.pressed.has('dash');
    out.potion = this.pressed.has('potion');
    out.interact = this.pressed.has('interact');
    out.holdAttack = this.held('attack');
    out.holdHeavy = this.held('heavy');
    this.pressed.clear();
  }
}
