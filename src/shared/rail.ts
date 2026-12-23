export interface RailPoint {
  x: number;
  z: number;
}

/** A smooth track through a few hand-set points. The rules and the visible rails use the same one. */
export class RailPath {
  readonly length: number;
  readonly points: readonly RailPoint[];
  private readonly step: number;

  constructor(nodes: readonly (readonly [number, number])[], count = 160) {
    const raw: RailPoint[] = [];
    const per = 24;
    for (let i = 0; i < nodes.length - 1; i++) {
      const p0 = nodes[Math.max(0, i - 1)];
      const p1 = nodes[i];
      const p2 = nodes[i + 1];
      const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
      for (let k = i === 0 ? 0 : 1; k <= per; k++) {
        const t = k / per;
        const f = (a: number, b: number, c: number, d: number): number =>
          0.5 *
          (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
        raw.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) });
      }
    }
    // Space the points evenly, so distance along the track is a simple lookup.
    const at: number[] = [0];
    for (let i = 1; i < raw.length; i++)
      at.push(at[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z));
    this.length = at[at.length - 1];
    this.step = this.length / (count - 1);
    const even: RailPoint[] = [];
    let j = 0;
    for (let i = 0; i < count; i++) {
      const s = Math.min(this.length, i * this.step);
      while (j < at.length - 2 && at[j + 1] < s) j++;
      const f = (s - at[j]) / Math.max(1e-6, at[j + 1] - at[j]);
      even.push({
        x: raw[j].x + (raw[j + 1].x - raw[j].x) * f,
        z: raw[j].z + (raw[j + 1].z - raw[j].z) * f,
      });
    }
    this.points = even;
  }

  /** Position after `s` metres, and the direction of travel as an angle. */
  at(s: number, out: { x: number; z: number; angle: number }): void {
    const f = Math.max(0, Math.min(this.points.length - 1.001, s / this.step));
    const i = Math.floor(f);
    const a = this.points[i];
    const b = this.points[i + 1];
    out.x = a.x + (b.x - a.x) * (f - i);
    out.z = a.z + (b.z - a.z) * (f - i);
    out.angle = Math.atan2(b.x - a.x, b.z - a.z);
  }
}
