import type { PieceStyle } from '@/application/chess/uiPreferences';
import { PieceType, Team } from '@/domain/chess';

/**
 * Original ChessGame silhouettes, drawn on a shared 64 × 64 artboard.
 * The square/button owns the accessible name; the art is decorative.
 */
export function ChessPieceIcon({ type, team, className = '', style = 'classic' }: {
  type: PieceType;
  team: Team;
  className?: string;
  style?: PieceStyle;
}) {
  const white = team === Team.White;
  const palettes = {
    classic: { white: ['#fff4dc', '#352e27', '#79694f'], black: ['#252c32', '#f4e7cc', '#b5c1c5'] },
    porcelain: { white: ['#ffffff', '#252d3b', '#66788f'], black: ['#182a47', '#eff6ff', '#95b0da'] },
    walnut: { white: ['#f5d6aa', '#462b20', '#926541'], black: ['#4a2520', '#f7dfb6', '#c69866'] },
  };
  const [fill, outline, detail] = palettes[style][white ? 'white' : 'black'];
  const shapes = {
    [PieceType.Pawn]: <>
      <circle cx="32" cy="18" r="10" />
      <path d="M25 28h14l-2 6c0 8 5 11 9 15H18c4-4 9-7 9-15z" />
    </>,
    [PieceType.Rook]: <>
      <path d="M15 9h8v8h5V9h8v8h5V9h8v17l-6 5 3 18H18l3-18-6-5z" />
      <path d="M21 31h22M18 25h28" stroke={detail} fill="none" />
    </>,
    [PieceType.Knight]: <>
      <path d="M18 49c2-11 6-18 16-25l-13 6-11-7 8-12 11-2 7-6 4 9c14 7 17 19 9 37z" />
      <path d="M36 13c6 5 9 14 7 23M16 23l6 3" stroke={detail} fill="none"/>
      <circle cx="24" cy="17" r="2" fill={outline} stroke="none"/>
    </>,
    [PieceType.Bishop]: <>
      <circle cx="32" cy="7" r="4" />
      <path d="M32 11c-4 8-13 13-13 22 0 4 3 7 7 8l-5 8h22l-5-8c4-1 7-4 7-8 0-9-9-14-13-22z" />
      <path d="m35 19-8 14M24 40h16" stroke={detail} fill="none" strokeWidth="3" />
    </>,
    [PieceType.Queen]: <>
      <path d="m12 17 10 12 3-17 7 15 7-15 3 17 10-12-8 26 2 6H18l2-6z" />
      <circle cx="12" cy="13" r="4" /><circle cx="25" cy="8" r="4" />
      <circle cx="39" cy="8" r="4" /><circle cx="52" cy="13" r="4" />
      <path d="M20 43h24" stroke={detail} fill="none" />
    </>,
    [PieceType.King]: <>
      <path d="M29 4h6v6h7v6h-7v8h-6v-8h-7v-6h7z" />
      <path d="M32 24c-8-10-21-5-20 5 1 7 8 10 10 14l-3 6h26l-3-6c2-4 9-7 10-14 1-10-12-15-20-5z" />
      <path d="M32 24v14m-10 5h20" stroke={detail} fill="none"/>
    </>,
  };
  return (
    <svg className={className} data-piece={type} data-team={team} data-piece-style={style} viewBox="0 0 64 64"
      aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
      <g fill={fill} stroke={outline} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        {shapes[type]}
        <path d="M19 49h26l4 5v5H15v-5z" />
        <path d="M17 54h30" stroke={detail} fill="none" />
      </g>
    </svg>
  );
}
