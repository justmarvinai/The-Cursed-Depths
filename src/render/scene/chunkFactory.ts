import type { ChunkOrder, ChunkReply } from './chunk.worker.ts';
import type { ChunkPart, GroundPlan, RockChange } from './chunkMesher.ts';

interface Job {
  map: string;
  cx: number;
  cz: number;
  /** The smallest number is built first. Asked again whenever a worker is free. */
  urgency: () => number;
  done: (part: ChunkPart) => void;
  failed: (reason: Error) => void;
}

/** Background workers that build squares of the world while the game goes on. */
export class ChunkFactory {
  private readonly workers: { worker: Worker; job: Job | null }[] = [];
  private jobs: Job[] = [];

  constructor(count = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1))) {
    for (let i = 0; i < count; i++) {
      const slot = {
        worker: new Worker(new URL('./chunk.worker.ts', import.meta.url), { type: 'module' }),
        job: null as Job | null,
      };
      slot.worker.onmessage = (e: MessageEvent<ChunkReply>) => {
        const { job } = slot;
        slot.job = null;
        this.dispatch();
        job?.done(e.data.part);
      };
      slot.worker.onerror = (e) => {
        const { job } = slot;
        slot.job = null;
        job?.failed(new Error(e.message || 'The rock builder failed'));
      };
      this.workers.push(slot);
    }
  }

  private send(worker: Worker, order: ChunkOrder): void {
    worker.postMessage(order);
  }

  learn(map: string, plan: GroundPlan): void {
    for (const { worker } of this.workers) this.send(worker, { map, plan });
  }

  /** The rock of a map has changed. Squares that are ordered after this know about it. */
  change(map: string, change: RockChange): void {
    for (const { worker } of this.workers) this.send(worker, { map, change });
  }

  build(job: Job): void {
    this.jobs.push(job);
    this.dispatch();
  }

  /** Drops everything that has not been started yet for this map. */
  cancel(map: string): void {
    this.jobs = this.jobs.filter((j) => j.map !== map);
  }

  private dispatch(): void {
    for (const slot of this.workers) {
      if (slot.job || this.jobs.length === 0) continue;
      let best = 0;
      let least = Number.POSITIVE_INFINITY;
      this.jobs.forEach((j, i) => {
        const u = j.urgency();
        if (u >= least) return;
        least = u;
        best = i;
      });
      const [job] = this.jobs.splice(best, 1);
      slot.job = job;
      this.send(slot.worker, { map: job.map, cx: job.cx, cz: job.cz });
    }
  }

  dispose(): void {
    this.jobs = [];
    for (const { worker } of this.workers) worker.terminate();
  }
}
