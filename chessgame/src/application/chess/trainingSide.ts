import { Team, oppositeTeam } from '@/domain/chess';

export const HUMAN_SIDES = ['WHITE', 'BLACK', 'RANDOM'] as const;
export type HumanSide = typeof HUMAN_SIDES[number];
export const isHumanSide = (value: unknown): value is HumanSide => HUMAN_SIDES.some(side => side === value);

export function resolveBotSide(choice: HumanSide, random: () => number = Math.random): Team {
  if (choice === 'RANDOM') return random() < 0.5 ? Team.White : Team.Black;
  return oppositeTeam(choice === 'WHITE' ? Team.White : Team.Black);
}
