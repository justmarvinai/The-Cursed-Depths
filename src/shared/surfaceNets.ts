export interface RawMesh {
  /** In grid units. */
  positions: Float32Array;
  indices: Uint32Array;
}

/** Part of the grid to build. Neighbouring parts that share their border cells fit together without a seam. */
export interface Section {
  i0: number;
  i1: number;
  k0: number;
  k1: number;
  /** Columns to leave out, one entry for every i and k. */
  skip?: Uint8Array;
}

/** Turns a grid of distances into a mesh: one vertex per cell that the surface passes through. */
export function surfaceNets(f: Float32Array, nx: number, ny: number, nz: number, part?: Section): RawMesh {
  const { i0, i1, k0, k1, skip } = part ?? { i0: 0, i1: nx - 2, k0: 0, k1: nz - 2 };
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  let pos = new Float32Array(1 << 16);
  let count = 0;
  const step = [1, nx, nx * ny];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const v = new Float32Array(8);
  for (let k = k0; k <= k1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = i0; i <= i1; i++) {
        if (skip?.[i + nx * k]) continue;
        const o = i + nx * (j + ny * k);
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = f[o + corner[c]];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let x = 0;
        let y = 0;
        let z = 0;
        let n = 0;
        for (let e = 0; e < 24; e += 2) {
          const a = edges[e];
          const b = edges[e + 1];
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          x += (a & 1) + ((b & 1) - (a & 1)) * t;
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          n++;
        }
        if (count * 3 + 3 > pos.length) {
          const bigger = new Float32Array(pos.length * 2);
          bigger.set(pos);
          pos = bigger;
        }
        cell[o] = count;
        pos[count * 3] = i + x / n;
        pos[count * 3 + 1] = j + y / n;
        pos[count * 3 + 2] = k + z / n;
        count++;
      }

  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, b, c, d);
    else idx.push(a, b, c, b, d, c);
  };
  const [sx, sy, sz] = step;
  for (let k = k0 + 1; k <= k1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = i0 + 1; i <= i1; i++) {
        const o = i + nx * (j + ny * k);
        const inside = f[o] < 0;
        if (inside !== f[o + sx] < 0) quad(cell[o - sy - sz], cell[o - sz], cell[o - sy], cell[o], !inside);
        if (inside !== f[o + sy] < 0) quad(cell[o - sx - sz], cell[o - sx], cell[o - sz], cell[o], !inside);
        if (inside !== f[o + sz] < 0) quad(cell[o - sx - sy], cell[o - sy], cell[o - sx], cell[o], !inside);
      }
  return { positions: pos.slice(0, count * 3), indices: new Uint32Array(idx) };
}
