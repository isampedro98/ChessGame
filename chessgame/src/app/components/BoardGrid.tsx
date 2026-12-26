'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { orientSquares, adjacentSquareIndex } from '@/app/chess-ui/boardPresentation';
import type { SquareInfo } from '@/app/hooks/useChessUI';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import { PieceType, Team } from '@/domain/chess';

const glyphs: Record<PieceType, string> = {
  [PieceType.King]: '♚', [PieceType.Queen]: '♛', [PieceType.Rook]: '♜',
  [PieceType.Bishop]: '♝', [PieceType.Knight]: '♞', [PieceType.Pawn]: '♟',
};

interface BoardGridProps {
  squares: SquareInfo[];
  availableDestinations: Set<string>;
  captureDestinations: Set<string>;
  selectedSquareKey: string | null;
  inCheckSquareKey?: string | null;
  checkmateSquareKey?: string | null;
  lastMoveKeys?: readonly string[];
  flipped: boolean;
  onPickSquare: (row: number, column: number) => void;
}

export function BoardGrid({
  squares, availableDestinations, captureDestinations, selectedSquareKey,
  inCheckSquareKey, checkmateSquareKey, lastMoveKeys = [], flipped, onPickSquare,
}: BoardGridProps) {
  const { t } = useTranslation();
  const [focusKey, setFocusKey] = useState('e2');
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const ordered = orientSquares(squares, flipped);
  const focused = ordered.some(s => s.id === focusKey) ? focusKey : ordered[0]?.id;

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const targetIndex = adjacentSquareIndex(index, event.key);
    const next = targetIndex === null ? undefined : ordered[targetIndex];
    if (!next) return;
    event.preventDefault();
    setFocusKey(next.id);
    refs.current.get(next.id)?.focus();
  }

  return (
    <div className="cg-board" role="group" aria-label={t('board.title')}>
      {ordered.map((square, index) => {
        const key = square.position.toKey();
        const selected = selectedSquareKey === key;
        const target = availableDestinations.has(key);
        const captured = captureDestinations.has(key);
        const check = inCheckSquareKey === key || checkmateSquareKey === key;
        const piece = square.piece;
        const label = piece
          ? t('board.pieceAria', { id: square.id, team: t(`team.${piece.team.toLowerCase()}`), piece: t(`piece.${piece.type.toLowerCase()}`) })
          : t('board.squareAria', { id: square.id });
        return (
          <button key={square.id} type="button" className="cg-square"
            ref={el => { if (el) refs.current.set(square.id, el); else refs.current.delete(square.id); }}
            data-square={square.id} data-dark={square.isDark}
            data-selected={selected} data-target={target} data-capture={target && captured}
            data-check={check} data-last={lastMoveKeys.includes(key)}
            aria-label={label + (target ? `, ${t(captured ? 'board.captureTarget' : 'board.legalTarget')}` : '') + (check ? `, ${t('status.state.check')}` : '')}
            aria-pressed={selected} tabIndex={square.id === focused ? 0 : -1}
            onFocus={() => setFocusKey(square.id)}
            onKeyDown={event => navigate(event, index)}
            onClick={() => onPickSquare(square.position.row, square.position.column)}>
            {index % 8 === 0 && <span aria-hidden="true" className="cg-coordinate left-1 top-1">{square.id[1]}</span>}
            {index >= 56 && <span aria-hidden="true" className="cg-coordinate bottom-1 right-1">{square.id[0]}</span>}
            {piece && <span aria-hidden="true" className="cg-piece" data-team={piece.team === Team.White ? 'WHITE' : 'BLACK'}>{glyphs[piece.type]}</span>}
          </button>
        );
      })}
    </div>
  );
}
