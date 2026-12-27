import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { createBoard } from '@/chess-scene/board';
import { createPawn, positionPiece } from '@/chess-scene/pieces';
import { fitBoardCamera } from '@/chess-scene/scene';
import { pickBoardSquare, setPieceBoardCoords } from '@/chess-scene/picking';
import { updateMarkers } from '@/chess-scene/markers';
import { BOARD_TOP_Y } from '@/chess-scene/constants';

describe('actual 3D raycast', () => {
  test.each(['player', 'studio'] as const)('all 64 cells in %s camera, both turns and narrow/wide aspect', mode => {
    const board = createBoard();
    board.updateMatrixWorld(true);
    for (const aspect of [.7, 1.5]) {
      for (const team of ['WHITE', 'BLACK'] as const) {
        const camera = new THREE.PerspectiveCamera(42, aspect, .1, 100);
        fitBoardCamera(camera, mode, team);
        const ray = new THREE.Raycaster();
        for (let row = 0; row < 8; row++) {
          for (let col = 0; col < 8; col++) {
            const screen = new THREE.Vector3(col - 3.5, BOARD_TOP_Y, row - 3.5).project(camera);
            ray.setFromCamera(new THREE.Vector2(screen.x, screen.y), camera);
            expect(pickBoardSquare(ray, board.children.slice(0, 2), [])).toEqual({ row, col });
          }
        }
      }
    }
  });

  test('in-flight piece resolves to canonical destination and decorative rings do not intercept', () => {
    const board = createBoard();
    const pawn = createPawn(new THREE.MeshStandardMaterial());
    positionPiece(pawn, 1, 4);
    setPieceBoardCoords(pawn, 3, 4);
    pawn.updateMatrixWorld(true);
    board.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(.5, 5, -2.5), new THREE.Vector3(0, -1, 0));
    expect(pickBoardSquare(ray, board.children.slice(0, 2), [pawn])).toEqual({ row: 3, col: 4 });
    const markers = new THREE.Group();
    updateMarkers(markers, null, new Set(), new Set(), null, '3,4');
    markers.updateMatrixWorld(true);
    // The checkmate ring extends .62 squares and crosses into the next cell.
    ray.set(new THREE.Vector3(1.07, 5, -.5), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObjects(markers.children, true)).not.toHaveLength(0);
    expect(pickBoardSquare(ray, board.children.slice(0, 2), [pawn])).toEqual({ row: 3, col: 5 });
    ray.set(new THREE.Vector3(5, 5, 5), new THREE.Vector3(0, -1, 0));
    expect(pickBoardSquare(ray, board.children.slice(0, 2), [pawn])).toBeNull();
  });
});
