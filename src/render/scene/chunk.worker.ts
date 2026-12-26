import { ChunkMesher, type ChunkPart, type GroundPlan, type RockChange } from './chunkMesher.ts';

/** Either a new map, or a change in its rock, or one square of a map that is already known. */
export type ChunkOrder =
  | { map: string; plan: GroundPlan }
  | { map: string; change: RockChange }
  | { map: string; cx: number; cz: number };
export interface ChunkReply {
  map: string;
  cx: number;
  cz: number;
  part: ChunkPart;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ChunkOrder>) => void) | null;
  postMessage: (message: ChunkReply, transfer: Transferable[]) => void;
};
const maps = new Map<string, ChunkMesher>();

scope.onmessage = ({ data }) => {
  if ('plan' in data) {
    maps.set(data.map, new ChunkMesher(data.plan));
    return;
  }
  const { map } = data;
  const mesher = maps.get(map);
  if (!mesher) throw new Error(`Unknown map "${map}"`);
  if ('change' in data) {
    mesher.change(data.change);
    return;
  }
  const { cx, cz } = data;
  const part = mesher.build(cx, cz);
  const transfer: ArrayBufferLike[] = [part.pebbles.matrix.buffer, part.pebbles.shade.buffer];
  if (part.rock)
    transfer.push(
      part.rock.position.buffer,
      part.rock.normal.buffer,
      part.rock.data.buffer,
      part.rock.index.buffer,
    );
  if (part.floor)
    transfer.push(
      part.floor.position.buffer,
      part.floor.zone.buffer,
      part.floor.land.buffer,
      part.floor.normal.buffer,
      part.floor.index.buffer,
    );
  scope.postMessage({ map, cx, cz, part }, transfer as Transferable[]);
};
