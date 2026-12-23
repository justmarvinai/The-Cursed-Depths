import { FOG } from '../../content/realm.ts';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Which squares of the map the player has already seen. */
export class Fog {
  readonly cols: number;
  readonly rows: number;
  readonly seen: Uint8Array;
  /** Goes up whenever something new is uncovered. */
  version = 0;
  private readonly x0: number;
  private readonly z0: number;

  constructor(bounds: readonly [number, number, number, number]) {
    [this.x0, this.z0] = bounds;
    this.cols = Math.ceil((bounds[2] - this.x0) / FOG.cell);
    this.rows = Math.ceil((bounds[3] - this.z0) / FOG.cell);
    this.seen = new Uint8Array(this.cols * this.rows);
  }

  at(x: number, z: number): boolean {
    const c = Math.floor((x - this.x0) / FOG.cell);
    const r = Math.floor((z - this.z0) / FOG.cell);
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.seen[r * this.cols + c] === 1;
  }

  /** Uncovers the surroundings. The view is wider than it is deep. */
  reveal(x: number, z: number): void {
    const cx = (x - this.x0) / FOG.cell;
    const cz = (z - this.z0) / FOG.cell;
    const w = FOG.reach / FOG.cell;
    const d = w * 0.72;
    for (let r = Math.max(0, Math.floor(cz - d)); r <= Math.min(this.rows - 1, cz + d); r++)
      for (let c = Math.max(0, Math.floor(cx - w)); c <= Math.min(this.cols - 1, cx + w); c++) {
        if (((c + 0.5 - cx) / w) ** 2 + ((r + 0.5 - cz) / d) ** 2 > 1) continue;
        const i = r * this.cols + c;
        if (this.seen[i] === 1) continue;
        this.seen[i] = 1;
        this.version++;
      }
  }

  revealAll(): void {
    this.seen.fill(1);
    this.version++;
  }

  /** Six squares in one letter. */
  save(): string {
    let out = '';
    for (let i = 0; i < this.seen.length; i += 6) {
      let v = 0;
      for (let b = 0; b < 6; b++) if (this.seen[i + b] === 1) v |= 1 << b;
      out += ALPHABET[v];
    }
    return out;
  }

  load(text: string): void {
    this.seen.fill(0);
    if (text.length === Math.ceil(this.seen.length / 6))
      for (let i = 0; i < text.length; i++) {
        const v = Math.max(0, ALPHABET.indexOf(text[i]));
        for (let b = 0; b < 6 && i * 6 + b < this.seen.length; b++) this.seen[i * 6 + b] = (v >> b) & 1;
      }
    this.version++;
  }
}
