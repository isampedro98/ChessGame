import * as THREE from 'three';

export const SQUARE_SIZE = 1;
export const BOARD_THICKNESS = 0.05;
export const BOARD_TOP_Y = BOARD_THICKNESS / 2;
export const BOARD_BOTTOM_Y = -0.24;
export const BACKGROUND_COLOR = new THREE.Color("#161923");

// Artist-defined world proportions in square widths, not certified FIDE dimensions.
export const PIECE_DIMENSIONS = {
  pawn: { height: 0.76, diameter: 0.48 },
  rook: { height: 0.90, diameter: 0.60 },
  knight: { height: 1.05, diameter: 0.62 },
  bishop: { height: 1.12, diameter: 0.60 },
  queen: { height: 1.27, diameter: 0.66 },
  king: { height: 1.42, diameter: 0.70 },
} as const;
