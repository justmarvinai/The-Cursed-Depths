import { buildRock, type RockRequest } from './rockMesher.ts';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<RockRequest>) => void) | null;
  postMessage: (message: unknown, transfer: Transferable[]) => void;
};
scope.onmessage = (e) => {
  const r = buildRock(e.data);
  scope.postMessage(r, [r.position.buffer, r.normal.buffer, r.data.buffer, r.index.buffer]);
};
