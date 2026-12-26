'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { orientSquares, adjacentSquareIndex } from '@/app/chess-ui/boardPresentation';
import type { SquareInfo } from '@/app/hooks/useChessUI';
import { useTranslation } from '@/app/i18n/TranslationProvider';
import { ChessPieceIcon } from '@/app/components/ChessPieceIcon';
import { useBoardDrag } from '@/app/hooks/useBoardDrag';
import { useBoardMotion } from '@/app/hooks/useBoardMotion';
import { ANIMATION_MS, type AnimationSpeed, type PieceStyle } from '@/application/chess/uiPreferences';
import type { Position, Team } from '@/domain/chess';
import type { BoardTheme } from '@/application/chess/boardTheme';

interface BoardGridProps {
  squares: SquareInfo[];
  availableDestinations: Set<string>;
  captureDestinations: Set<string>;
  selectedSquareKey: string | null;
  inCheckSquareKey?: string | null;
  checkmateSquareKey?: string | null;
  lastMoveKeys?: readonly string[];
  flipped: boolean;
  theme: BoardTheme;
  onPickSquare: (row: number, column: number) => void;
  onDrop: (from: Position, to: Position) => boolean;
  onCancel: () => void;
  canInteract: boolean;
  currentTurn: Team;
  sessionId: string;
  revision: number;
  ply: number;
  pieceStyle: PieceStyle;
  animationSpeed: AnimationSpeed;
}

export function BoardGrid({
  squares, availableDestinations, captureDestinations, selectedSquareKey,
  inCheckSquareKey, checkmateSquareKey, lastMoveKeys = [], flipped, theme, onPickSquare, onDrop, onCancel, canInteract, currentTurn, sessionId, revision, ply, pieceStyle, animationSpeed,
}: BoardGridProps) {
  const { t } = useTranslation();
  const [focusKey, setFocusKey] = useState('e2');
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const ordered = orientSquares(squares, flipped);
  const drag = useBoardDrag({ squares, stamp: `${sessionId}:${revision}:${flipped}`, enabled: canInteract,
    turn: currentTurn, selectedKey: selectedSquareKey, onPick: onPickSquare, onDrop, onCancel });
  const captured = useBoardMotion({ squares, sessionId, ply, flipped, revision, speed: animationSpeed, refs, skip: drag.skipAnimation });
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
    <div className="cg-board-wrap" ref={drag.wrapperRef}>
    <div className="cg-board" data-theme={theme} role="group" aria-label={t('board.title')}>
      {ordered.map((square, index) => {
        const key = square.position.toKey();
        const selected = selectedSquareKey === key;
        const target = availableDestinations.has(key);
        const isCapture = captureDestinations.has(key);
        const check = inCheckSquareKey === key || checkmateSquareKey === key;
        const piece = square.piece;
        const label = piece
          ? t('board.pieceAria', { id: square.id, team: t(`team.${piece.team.toLowerCase()}`), piece: t(`piece.${piece.type.toLowerCase()}`) })
          : t('board.squareAria', { id: square.id });
        return (
          <button key={square.id} type="button" className="cg-square"
            ref={el => { if (el) refs.current.set(square.id, el); else refs.current.delete(square.id); }}
            data-draggable={canInteract && piece?.team === currentTurn}
            data-dragging={drag.preview?.square === square.id}
            data-square={square.id} data-dark={square.isDark}
            data-selected={selected} data-target={target} data-capture={target && isCapture}
            data-check={check} data-last={lastMoveKeys.includes(key)}
            aria-label={label + (target ? `, ${t(isCapture ? 'board.captureTarget' : 'board.legalTarget')}` : '') + (check ? `, ${t('status.state.check')}` : '')}
            aria-pressed={selected} tabIndex={square.id === focused ? 0 : -1}
            onFocus={() => setFocusKey(square.id)}
            onKeyDown={event => navigate(event, index)}
            onPointerDown={event => drag.pointerDown(event, square)}
            onPointerMove={drag.pointerMove} onPointerUp={drag.pointerUp}
            onPointerCancel={drag.pointerCancel} onLostPointerCapture={drag.pointerCancel}
            onClick={event => { if (!drag.shouldSkipClick(event.detail)) onPickSquare(square.position.row, square.position.column); }}>
            {index % 8 === 0 && <span aria-hidden="true" className="cg-coordinate left-1 top-1">{square.id[1]}</span>}
            {index >= 56 && <span aria-hidden="true" className="cg-coordinate bottom-1 right-1">{square.id[0]}</span>}
            {piece && <ChessPieceIcon className="cg-piece" team={piece.team} type={piece.type} style={pieceStyle} />}
            {captured.filter(item => item.square === square.id).map(item => (
              <span key={item.id} className="cg-capture-ghost" style={{ animationDuration: `${ANIMATION_MS[animationSpeed]}ms` }}>
                <ChessPieceIcon className="h-full w-full" team={item.team} type={item.type} style={pieceStyle} />
              </span>
            ))}
          </button>
        );
      })}
    </div>
    {drag.preview && <div aria-hidden="true" className="cg-drag-preview"
      style={{ left: drag.preview.x, top: drag.preview.y, width: drag.preview.width, height: drag.preview.width }}>
      <ChessPieceIcon className="h-full w-full" team={drag.preview.team} type={drag.preview.type} style={pieceStyle} />
    </div>}
    </div>
  );
}
