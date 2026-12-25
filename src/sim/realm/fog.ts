import { FOG } from '../../content/realm.ts';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Squares of a saved map that has since become wider. Everything new is still dark. */
export function widen(text: string, rows: number, from: number, to: number): string {
  if (text.length !== Math.ceil((rows * from) / 6)) return '';
  const seen = new Uint8Array(rows * to);
  for (let i = 0; i < rows * from; i++)
    if ((ALPHABET.indexOf(text[Math.floor(i / 6)]) >> (i % 6)) & 1)
      seen[Math.floor(i / from) * to + (i % from)] = 1;
  return pack(seen);
}

/** Many yes or no answers as a short text: six in one letter. */
export function pack(seen: Uint8Array): string {
  let out = '';
  for (let i = 0; i < seen.length; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) if (seen[i + b] === 1) v |= 1 << b;
    out += ALPHABET[v];
  }
  return out;
}

/** The other way round. Nothing if the text belongs to a list of another length. */
export function unpack(text: string, length: number): Uint8Array | null {
  if (text.length !== Math.ceil(length / 6)) return null;
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++)
    out[i] = (Math.max(0, ALPHABET.indexOf(text[Math.floor(i / 6)])) >> (i % 6)) & 1;
  return out;
}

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

  save(): string {
    return pack(this.seen);
  }

  load(text: string): void {
    const seen = unpack(text, this.seen.length);
    if (seen) this.seen.set(seen);
    else this.seen.fill(0);
    this.version++;
  }
}
