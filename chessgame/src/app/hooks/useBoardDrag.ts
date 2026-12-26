'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { crossedDragThreshold } from '@/app/chess-ui/boardPresentation';
import type { SquareInfo } from '@/app/hooks/useChessUI';
import type { PieceType, Position, Team } from '@/domain/chess';

type Drag = {
  pointer: number; origin: SquareInfo; x0: number; y0: number;
  width: number; active: boolean; stamp: string; element: HTMLButtonElement;
};
export type DragPreview = { square: string; x: number; y: number; width: number; type: PieceType; team: Team };

export function useBoardDrag({ squares, stamp, enabled, turn, selectedKey, onPick, onDrop, onCancel }: {
  squares: readonly SquareInfo[]; stamp: string; enabled: boolean; turn: Team; selectedKey: string | null;
  onPick: (row: number, column: number) => void;
  onDrop: (from: Position, to: Position) => boolean;
  onCancel: () => void;
}) {
  const drag = useRef<Drag | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);
  const skipAnimation = useRef<{ id: string; destination: string } | null>(null);
  const [preview, setPreview] = useState<DragPreview | null>(null);

  function reset() {
    const current = drag.current;
    drag.current = null;
    setPreview(null);
    if (current?.element.hasPointerCapture(current.pointer)) current.element.releasePointerCapture(current.pointer);
    return current;
  }

  // The gesture cannot survive a move, undo, import, flip or turn-lock transition.
  useEffect(() => {
    const current = drag.current;
    if (current && (current.stamp !== stamp || !enabled)) {
      drag.current = null;
      setPreview(null);
      suppressClick.current = true;
      if (current.element.hasPointerCapture(current.pointer)) current.element.releasePointerCapture(current.pointer);
    }
  }, [stamp, enabled]);

  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !drag.current) return;
      const current = drag.current;
      drag.current = null;
      setPreview(null);
      suppressClick.current = true;
      if (current.element.hasPointerCapture(current.pointer)) current.element.releasePointerCapture(current.pointer);
      if (current.active) onCancel();
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [onCancel]);

  function pointerDown(event: PointerEvent<HTMLButtonElement>, square: SquareInfo) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    suppressClick.current = false;
    if (!enabled || square.piece?.team !== turn) return;
    const element = event.currentTarget;
    drag.current = { pointer: event.pointerId, origin: square, x0: event.clientX, y0: event.clientY,
      width: element.getBoundingClientRect().width, active: false, stamp, element };
    element.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId || current.stamp !== stamp || !enabled) return;
    if (!current.active) {
      if (!crossedDragThreshold({ x: current.x0, y: current.y0 }, { x: event.clientX, y: event.clientY })) return;
      current.active = true;
      suppressClick.current = true;
      if (selectedKey !== current.origin.position.toKey()) onPick(current.origin.position.row, current.origin.position.column);
    }
    const bounds = wrapperRef.current?.getBoundingClientRect();
    const piece = current.origin.piece;
    if (bounds && piece) setPreview({ square: current.origin.id, x: event.clientX - bounds.left, y: event.clientY - bounds.top,
      width: current.width, type: piece.type, team: piece.team });
  }
  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    reset();
    if (!current.active) {
      // Some touch browsers suppress the compatibility click on a captured pointer.
      // Handle the tap explicitly and consume a subsequent synthesized click if present.
      if (event.pointerType === 'touch' && current.stamp === stamp && enabled) {
        suppressClick.current = true;
        event.preventDefault();
        onPick(current.origin.position.row, current.origin.position.column);
      }
      return;
    }
    event.preventDefault();
    suppressClick.current = true;
    if (current.stamp !== stamp || !enabled) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLButtonElement>('[data-square]');
    const destination = target && wrapperRef.current?.contains(target) ? squares.find(square => square.id === target.dataset.square) : undefined;
    if (!destination || destination.id === current.origin.id) { onCancel(); return; }
    if (current.origin.piece) skipAnimation.current = { id: current.origin.piece.id, destination: destination.id };
    if (!onDrop(current.origin.position, destination.position)) skipAnimation.current = null;
  }
  function pointerCancel(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    const current = reset();
    suppressClick.current = true;
    if (current?.active && current.stamp === stamp) onCancel();
  }
  function shouldSkipClick(detail: number) {
    // Keyboard/screen-reader activation has detail 0 and must remain usable.
    if (!suppressClick.current || detail === 0) return false;
    suppressClick.current = false;
    return true;
  }
  return { wrapperRef, preview, pointerDown, pointerMove, pointerUp, pointerCancel, shouldSkipClick, skipAnimation };
}
