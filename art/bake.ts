/**
 * Generates every 3D model of the game. Unchanged models come from the cache.
 * Usage: node art/bake.ts [name ...]
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { constants, gzipSync } from 'node:zlib';
import { encodeModel } from '../src/shared/modelFormat.ts';
import type { Sculpt } from './lib/sculpt.ts';
import { buildModel } from './lib/sculpt.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'baked');
const CACHE = join(ROOT, 'node_modules/.cache/bake');

interface Job {
  name: string;
  file: string;
  hash: string;
}
/** Small blocks and few long matches suit numbers that are differences. Two percent less than the usual settings. */
const PACK = { level: 9, memLevel: 6, strategy: constants.Z_FILTERED } as const;

interface Report {
  name: string;
  ms: number;
  vertices: number;
  triangles: number;
  bytes: number;
}

if (isMainThread) await main();
else
  parentPort?.on('message', async (job: Job) => {
    const start = performance.now();
    const models = (await import(job.file)) as { MODELS: Record<string, () => Sculpt> };
    const data = await buildModel(models.MODELS[job.name]());
    const bytes = gzipSync(encodeModel(data), PACK);
    writeFileSync(join(CACHE, `${job.name}-${job.hash}.bin`), bytes);
    parentPort?.postMessage({
      name: job.name,
      ms: Math.round(performance.now() - start),
      vertices: data.header.vertices,
      triangles: data.header.indices / 3,
      bytes: bytes.length,
    } satisfies Report);
  });

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  mkdirSync(CACHE, { recursive: true });
  const only = process.argv.slice(2);
  const read = (f: string): string => readFileSync(join(ROOT, f), 'utf8');
  const list = (dir: string): string[] =>
    readdirSync(join(ROOT, dir))
      .filter((f) => f.endsWith('.ts'))
      .sort()
      .map((f) => `${dir}/${f}`);
  const shared = [
    ...list('art/lib'),
    ...['math', 'noise', 'rng', 'sdf', 'surfaceNets', 'modelFormat'].map((f) => `src/shared/${f}.ts`),
  ];
  const base = createHash('sha1');
  base.update(JSON.stringify(PACK));
  for (const f of shared) base.update(read(f));
  const baseHash = base.digest('hex');

  const jobs: Job[] = [];
  const wanted = new Set<string>();
  for (const file of list('art/models')) {
    const path = join(ROOT, file);
    const { MODELS } = (await import(path)) as { MODELS: Record<string, () => Sculpt> };
    const text = read(file);
    const key = createHash('sha1').update(baseHash).update(text);
    for (const [, part] of text.matchAll(/from '\.\.\/(parts\/\w+\.ts)'/g)) key.update(read(`art/${part}`));
    const source = key.digest('hex');
    for (const name of Object.keys(MODELS)) {
      wanted.add(`${name}.bin`);
      if (only.length > 0 && !only.includes(name)) continue;
      // A model depends on its own skeleton, not on those of all others.
      const hash = createHash('sha1')
        .update(source)
        .update(JSON.stringify(MODELS[name]().rig ?? null))
        .digest('hex')
        .slice(0, 12);
      jobs.push({ name, file: path, hash });
    }
  }
  const todo = jobs.filter((j) => !existsSync(join(CACHE, `${j.name}-${j.hash}.bin`)));
  const start = performance.now();
  if (todo.length > 0) {
    const queue = [...todo];
    const reports: Report[] = [];
    const workers = Math.min(availableParallelism(), queue.length);
    await Promise.all(
      Array.from(
        { length: workers },
        () =>
          new Promise<void>((resolve, reject) => {
            const worker = new Worker(fileURLToPath(import.meta.url));
            const next = (): void => {
              const job = queue.shift();
              if (job) worker.postMessage(job);
              else void worker.terminate().then(() => resolve());
            };
            worker.on('message', (r: Report) => {
              reports.push(r);
              next();
            });
            worker.on('error', reject);
            next();
          }),
      ),
    );
    for (const r of reports.sort((a, b) => b.ms - a.ms))
      console.log(
        `  ${r.name.padEnd(14)} ${String(r.vertices).padStart(6)} vertices  ${(r.bytes / 1024).toFixed(0).padStart(4)} KB  ${r.ms} ms`,
      );
  }
  for (const j of jobs)
    writeFileSync(join(OUT, `${j.name}.bin`), readFileSync(join(CACHE, `${j.name}-${j.hash}.bin`)));
  for (const f of readdirSync(OUT)) if (!wanted.has(f)) rmSync(join(OUT, f));
  console.log(
    `baked ${todo.length} of ${jobs.length} models in ${((performance.now() - start) / 1000).toFixed(1)} s`,
  );
}
