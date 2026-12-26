export const PIECE_STYLES = ['classic', 'porcelain', 'walnut'] as const;
export const ANIMATION_SPEEDS = ['off', 'fast', 'normal', 'slow'] as const;
export type PieceStyle = typeof PIECE_STYLES[number];
export type AnimationSpeed = typeof ANIMATION_SPEEDS[number];
export type UiPreferences = { schemaVersion: 1; pieceStyle: PieceStyle; animationSpeed: AnimationSpeed; sound: boolean; volume: number };
export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  schemaVersion: 1, pieceStyle: 'classic', animationSpeed: 'normal', sound: false, volume: 0.5,
};
export const ANIMATION_MS: Record<AnimationSpeed, number> = { off: 0, fast: 100, normal: 200, slow: 360 };

export function isPieceStyle(value: unknown): value is PieceStyle {
  return PIECE_STYLES.some(style => style === value);
}
export function isAnimationSpeed(value: unknown): value is AnimationSpeed {
  return ANIMATION_SPEEDS.some(speed => speed === value);
}
export function isUiPreferences(value: unknown): value is UiPreferences {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<UiPreferences>;
  return v.schemaVersion === 1 && isPieceStyle(v.pieceStyle) && isAnimationSpeed(v.animationSpeed)
    && typeof v.sound === 'boolean' && typeof v.volume === 'number' && Number.isFinite(v.volume)
    && v.volume >= 0 && v.volume <= 1;
}
