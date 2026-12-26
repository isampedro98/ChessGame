'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { pieceTransitions, type VisualPiece } from '@/app/chess-ui/boardPresentation';
import type { SquareInfo } from '@/app/hooks/useChessUI';
import { ANIMATION_MS, type AnimationSpeed } from '@/application/chess/uiPreferences';
import type { PieceType, Team } from '@/domain/chess';

type Snapshot = { pieces: VisualPiece[]; sessionId: string; ply: number; flipped: boolean; revision: number };
export type CapturedVisual = { id: string; square: string; type: PieceType; team: Team };

export function useBoardMotion({ squares, sessionId, ply, flipped, revision, speed, refs, skip }: {
  squares: readonly SquareInfo[]; sessionId: string; ply: number; flipped: boolean; revision: number; speed: AnimationSpeed;
  refs: RefObject<Map<string, HTMLButtonElement>>;
  skip: RefObject<{ id: string; destination: string } | null>;
}) {
  const previous = useRef<Snapshot | null>(null);
  const animations = useRef<Animation[]>([]);
  const [captured, setCaptured] = useState<CapturedVisual[]>([]);
  useLayoutEffect(() => {
    const snapshot: Snapshot = { sessionId, ply, flipped, revision, pieces: squares.flatMap(square => square.piece
      ? [{ id: square.piece.id, square: square.id, type: square.piece.type, team: square.piece.team }] : []) };
    const old = previous.current;
    previous.current = snapshot;
    const duration = ANIMATION_MS[speed];
    const canAnimate = old && old.sessionId === sessionId && old.flipped === flipped && ply === old.ply + 1
      && revision === old.revision + 1 && duration > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    animations.current.forEach(animation => animation.cancel());
    animations.current = [];
    setCaptured([]);
    if (!canAnimate) { if (old?.revision !== revision || old?.sessionId !== sessionId) skip.current = null; return; }
    const transitions = pieceTransitions(old.pieces, snapshot.pieces);
    for (const transition of transitions.moved) {
      const from = refs.current.get(transition.before.square);
      const to = refs.current.get(transition.after.square);
      const icon = to?.querySelector<SVGElement>('.cg-piece');
      if (!from || !to || !icon || typeof icon.animate !== 'function') continue;
      const source = from.getBoundingClientRect();
      const destination = to.getBoundingClientRect();
      const wasDragged = skip.current?.id === transition.after.id && skip.current.destination === transition.after.square;
      if (wasDragged && !transition.promoted) continue;
      const x = wasDragged ? 0 : source.left - destination.left;
      const y = wasDragged ? 0 : source.top - destination.top;
      const frames = transition.promoted
        ? [{ transform: `translate(${x}px,${y}px) scale(.83)`, opacity: .65 }, { transform: 'translate(0,0) scale(1.08)', opacity: 1, offset: .8 }, { transform: 'none', opacity: 1 }]
        : [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }];
      animations.current.push(icon.animate(frames, { duration, easing: 'cubic-bezier(.2,.75,.3,1)' }));
    }
    skip.current = null;
    if (transitions.captured.length) setCaptured(transitions.captured.map(piece => ({ ...piece, type: piece.type as PieceType, team: piece.team as Team })));
    const timer = window.setTimeout(() => setCaptured([]), duration);
    return () => {
      window.clearTimeout(timer);
      animations.current.forEach(animation => animation.cancel());
      animations.current = [];
    };
  }, [squares, sessionId, ply, flipped, revision, speed, refs, skip]);
  return captured;
}
