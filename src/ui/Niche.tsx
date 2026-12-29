import { useEffect, useRef } from 'react';
import type { Game } from '../app/game.ts';
import { TEXT } from '../content/text/en.ts';

/** The hero on a stone. The mouse turns them around. */
export function Niche({ game, className }: { game: Game; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    game.niche = ref.current;
    return () => {
      game.niche = null;
    };
  }, [game]);
  return (
    <canvas
      ref={ref}
      className={className}
      title={TEXT.item.turn}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons & 1)
          game.view.portraits.turn += (e.movementX / Math.max(1, e.currentTarget.clientWidth)) * 4.4;
      }}
    />
  );
}
