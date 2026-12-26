import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { createPawn, createRook, createKnight, createBishop, createQueen, createKing, positionPiece } from '@/chess-scene/pieces';
import { BOARD_TOP_Y, BOARD_BOTTOM_Y, BOARD_THICKNESS, PIECE_DIMENSIONS } from '@/chess-scene/constants';
import { createBoard } from '@/chess-scene/board';
import { createTable } from '@/chess-scene/table';
import { deriveBoardCoordsFromObject } from '@/chess-scene/picking';
import { createLights } from '@/chess-scene/lighting';

const factories = {
  pawn: createPawn, rook: createRook, knight: createKnight,
  bishop: createBishop, queen: createQueen, king: createKing,
};

describe('rendered piece geometry', () => {
  test.each(Object.entries(factories))('%s has the designed proportions and finite geometry', (name, factory) => {
    const material = new THREE.MeshStandardMaterial();
    const piece = factory(material);
    const target = PIECE_DIMENSIONS[name as keyof typeof PIECE_DIMENSIONS];
    const bounds = new THREE.Box3().setFromObject(piece, true);
    const size = bounds.getSize(new THREE.Vector3());
    expect(bounds.min.y).toBeCloseTo(0, 5);
    expect(Math.abs(size.y - target.height)).toBeLessThan(.025);
    expect(size.x).toBeGreaterThanOrEqual(target.diameter - .015);
    expect(size.x).toBeLessThan(.8);
    expect(size.z).toBeLessThan(.8);
    let triangles = 0;
    piece.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      expect(object.material).toBe(material);
      expect(object.castShadow && object.receiveShadow).toBe(true);
      const { position, normal } = object.geometry.attributes;
      expect(position.count).toBeGreaterThan(0);
      expect(normal.count).toBe(position.count);
      expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(normal.array).every(Number.isFinite)).toBe(true);
      triangles += (object.geometry.index?.count ?? position.count) / 3;
      object.geometry.dispose();
    });
    expect(triangles).toBeLessThan(6000);
    material.dispose();
  });

  test('piece geometry is independently disposable and square placement is unchanged', () => {
    const material = new THREE.MeshStandardMaterial();
    const a = createKnight(material), b = createKnight(material);
    expect((a.children[0] as THREE.Mesh).geometry).not.toBe((b.children[0] as THREE.Mesh).geometry);
    positionPiece(a, 7, 3);
    expect(a.position.toArray()).toEqual([-.5, BOARD_TOP_Y + .01, 3.5]);
    a.rotation.y = -Math.PI / 4;
    const bounds = new THREE.Box3().setFromObject(a, true);
    expect(bounds.min.x).toBeGreaterThan(-1);
    expect(bounds.max.x).toBeLessThan(0);
    expect(bounds.min.z).toBeGreaterThan(3);
    expect(bounds.max.z).toBeLessThan(4);
  });
});

describe('lighting builder', () => {
  test('returns expected light set', () => {
    const { ambient, hemi, dirLight, warmLight } = createLights();
    expect(ambient).toBeInstanceOf(THREE.AmbientLight);
    expect(hemi).toBeInstanceOf(THREE.HemisphereLight);
    expect(dirLight).toBeInstanceOf(THREE.DirectionalLight);
    expect(warmLight).toBeInstanceOf(THREE.SpotLight);
  });
});

describe('board presentation', () => {
  test('a1 is dark and h1 light, with 32 squares of each color', () => {
    const board = createBoard();
    const [dark, light] = board.children;
    expect(dark.userData.instanceToCell).toHaveLength(32);
    expect(light.userData.instanceToCell).toHaveLength(32);
    expect(dark.userData.instanceToCell).toContainEqual({ row: 0, col: 0 });
    expect(light.userData.instanceToCell).toContainEqual({ row: 0, col: 7 });
    const squareGeometry = (dark as THREE.InstancedMesh).geometry;
    squareGeometry.computeBoundingBox();
    const squareSize = squareGeometry.boundingBox!.getSize(new THREE.Vector3());
    expect(squareSize.x).toBeCloseTo(1);
    expect(squareSize.z).toBeCloseTo(1);
    expect(squareSize.y).toBeCloseTo(BOARD_THICKNESS);
    const matrix = new THREE.Matrix4();
    const covered = new Set<string>();
    for (const mesh of [dark, light] as THREE.InstancedMesh[]) {
      for (let i = 0; i < mesh.count; i++) {
        const { row, col } = deriveBoardCoordsFromObject(mesh, { instanceId: i });
        mesh.getMatrixAt(i, matrix);
        expect(new THREE.Vector3().setFromMatrixPosition(matrix).toArray()).toEqual([col - 3.5, 0, row - 3.5]);
        covered.add(`${row},${col}`);
      }
    }
    expect(covered.size).toBe(64);
  });

  test('beveled frame and table support the squares without intersecting them', () => {
    const board = createBoard();
    const table = createTable();
    const tableBounds = new THREE.Box3().setFromObject(table, true);
    const frameBounds = new THREE.Box3();
    for (const frame of board.children.slice(2)) {
      expect(frame.userData.instanceToCell).toBeUndefined();
      frameBounds.union(new THREE.Box3().setFromObject(frame, true));
    }
    expect(frameBounds.min.y).toBeCloseTo(BOARD_BOTTOM_Y, 5);
    expect(frameBounds.max.y).toBeCloseTo(BOARD_TOP_Y - BOARD_THICKNESS, 5);
    expect(tableBounds.max.y).toBeCloseTo(BOARD_BOTTOM_Y, 5);
    expect(tableBounds.max.x).toBeGreaterThan(frameBounds.max.x);
  });
});
