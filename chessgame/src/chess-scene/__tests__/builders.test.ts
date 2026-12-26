import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import {
  pawnGeometry,
  bishopGeometry,
  queenGeometry,
  kingGeometry,
  rookBody,
} from '@/chess-scene/geometries';
import { createLights } from '@/chess-scene/lighting';

describe('geometry builders', () => {
  test('lathe geometries are defined and have vertices', () => {
    [pawnGeometry, bishopGeometry, queenGeometry, kingGeometry].forEach((g) => {
      expect(g).toBeInstanceOf(THREE.LatheGeometry);
      expect((g as THREE.BufferGeometry).attributes.position.count).toBeGreaterThan(0);
    });
  });

  test('rook body is a cylinder geometry', () => {
    expect(rookBody).toBeInstanceOf(THREE.CylinderGeometry);
    expect((rookBody as THREE.CylinderGeometry).parameters.height).toBeGreaterThan(0.5);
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
  test('a1 is dark and h1 light, with 32 squares of each color', async () => {
    const { createBoard } = await import('@/chess-scene/board');
    const board = createBoard();
    const [dark, light] = board.children;
    expect(dark.userData.instanceToCell).toHaveLength(32);
    expect(light.userData.instanceToCell).toHaveLength(32);
    expect(dark.userData.instanceToCell).toContainEqual({ row: 0, col: 0 });
    expect(light.userData.instanceToCell).toContainEqual({ row: 0, col: 7 });
  });
});
