import * as THREE from 'three';
import { SQUARE_SIZE } from './constants';

type HitContext = {
  instanceId?: number;
  point?: THREE.Vector3;
};

export const deriveBoardCoordsFromObject = (
  obj: THREE.Object3D,
  hit?: HitContext,
): { row: number; col: number } => {
  if (typeof hit?.instanceId === 'number') {
    const map = obj.userData?.instanceToCell as Array<{ row: number; col: number }> | undefined;
    const cell = map?.[hit.instanceId];
    if (cell) {
      return { row: cell.row, col: cell.col };
    }
  }

  // Walk up to find explicit userData indices
  let current: THREE.Object3D | null = obj;
  for (let i = 0; i < 5 && current; i += 1) {
    const ud = current.userData || {};
    if (typeof ud.row === 'number' && typeof ud.col === 'number') {
      return { row: ud.row, col: ud.col };
    }
    current = current.parent;
  }

  // Fallback: use hit point if provided
  if (hit?.point) {
    const col = Math.round(hit.point.x / SQUARE_SIZE + 3.5);
    const row = Math.round(hit.point.z / SQUARE_SIZE + 3.5);
    return { row, col };
  }

  // Fallback: world position snap
  const world = new THREE.Vector3();
  obj.getWorldPosition(world);
  const col = Math.round(world.x / SQUARE_SIZE + 3.5);
  const row = Math.round(world.z / SQUARE_SIZE + 3.5);
  return { row, col };
};

/** Only squares and piece geometry participate in picking. Visual rings/dots
 * can overhang a cell, and must never change the user's logical target. */
export const pickBoardSquare = (
  raycaster: THREE.Raycaster, squares: readonly THREE.Object3D[], pieces: readonly THREE.Object3D[],
): { row: number; col: number } | null => {
  const [hit] = raycaster.intersectObjects([...squares, ...pieces], true);
  if (!hit) return null;
  const cell = deriveBoardCoordsFromObject(hit.object, { instanceId: hit.instanceId, point: hit.point });
  return [cell.row, cell.col].every(value => Number.isInteger(value) && value >= 0 && value < 8) ? cell : null;
};

export const setPieceBoardCoords = (piece: THREE.Object3D, row: number, col: number) => {
  piece.userData.row = row;
  piece.userData.col = col;
};
