# Chess Scene (Three.js)

## Overview
This package contains the Three.js building blocks used to render the 3D chess scene inside the Next.js app. Each file focuses on a single responsibility so the scene can be composed, extended, and tested in isolation.

## Module Layout
```
chess-scene/
  board.ts        Board mesh with alternating squares and trim
  constants.ts    Shared numeric constants, colours, and z-levels
  geometries.ts   Indexed turned profiles, sculpted silhouettes, crowns, beveled slabs
  lighting.ts     Ambient, hemisphere, directional, and spot lights
  materials.ts    Materials for board, table, and team-specific pieces
  pieces.ts       Piece factories that combine geometries and materials
  scene.ts        Scene, camera, and renderer helpers
  table.ts        Wooden table that holds the board
  index.ts        Barrel exports so consumers can import from '@/chess-scene'
```

## Usage Example
```tsx
import { useEffect, useRef } from 'react';
import {
  createRenderer,
  createSceneAndCamera,
  createLights,
  createTable,
  createBoard,
  createPieceMaterial,
  createPawn,
  createRook,
  createKnight,
  createBishop,
  createQueen,
  createKing,
  positionPiece,
} from '@/chess-scene';
import { PieceType } from '@/domain/chess';

export function ChessScene({ initialPieces }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) {
      return;
    }

    const renderer = createRenderer(canvasRef.current);
    const { scene, camera } = createSceneAndCamera(canvasRef.current);

    const { ambient, hemi, dirLight, warmLight } = createLights();
    scene.add(ambient, hemi, dirLight, warmLight, warmLight.target);

    scene.add(createTable(), createBoard());

    const materials = {
      WHITE: createPieceMaterial('WHITE'),
      BLACK: createPieceMaterial('BLACK'),
    };

    initialPieces.forEach(({ id, type, team, position }) => {
      const factory = {
        [PieceType.Pawn]: createPawn,
        [PieceType.Rook]: createRook,
        [PieceType.Knight]: createKnight,
        [PieceType.Bishop]: createBishop,
        [PieceType.Queen]: createQueen,
        [PieceType.King]: createKing,
      }[type];

      const mesh = factory(materials[team]);
      positionPiece(mesh, position.row, position.column);
      mesh.name = id;
      scene.add(mesh);
    });

    const animate = () => {
      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };
    animate();

    return () => renderer.dispose();
  }, [initialPieces]);

  return <canvas ref={canvasRef} className="h-full w-full" />;
}
```

## Geometry conventions
All models are original procedural geometry with no asset downloads. Heights and base diameters are in square widths, defined in `PIECE_DIMENSIONS` (pawn .76/.48, rook .90/.60, knight 1.05/.62, bishop 1.12/.60, queen 1.27/.66, king 1.42/.70). These are artistic proportions, not certified FIDE measurements. Every model has its origin at the center of the base at y = 0; `positionPiece` preserves the square-centered world mapping and existing .01 clearance. The knight is angled toward the opposing ranks in the React scene.

The board has 64 full-size instanced squares and two underlying beveled layers; only the square meshes participate in board picking. The table top meets the bottom of the board. Geometry is owned by each factory result, not shared globally, so individual piece disposal cannot invalidate other models. Team materials are supplied by the caller.

`__tests__/builders.test.ts` exercises the actual factories, bounds, finite normals/positions and triangle budget, all 64 square indices, frame and tabletop heights. Hardware rendering and interaction verification are tracked separately.

## Appearance conventions
The alpha uses a deterministic 128×128 RGBA wood-grain DataTexture with mipmaps and sRGB color encoding. Square colors remain distinct; the frame and table are tinted using the same procedural technique. Pieces use satin physical materials. Textures are scene-local and shared only between sibling materials; cleanup disposes each map once. The lighting rig uses one directional shadow map with a board-sized frustum plus non-shadowing fill and hemisphere light. The studio environment is generated in memory.

Fixed player/studio cameras fit the board frame and tallest piece envelope at the current aspect ratio; free orbit is not refitted on resize. Rendering still invalidates on changes rather than running continuously. Real GPU profiling and full device validation remain separate tasks.

## Core Concepts
- Layered helpers keep rendering concerns (geometry, materials, lighting) independent.
- All geometry builders are pure functions, which makes cloning and testing easier.
- TypeScript types document the public surface and ensure call sites stay in sync.
- Consumers assemble the scene explicitly, so features like custom cameras or themes can be added without touching internals.

## Roadmap
- Add OrbitControls support for interactive camera movement.
- Add raycasting helpers to pick pieces by clicking the board.
- Animate piece movement using tweens when a move is played.
- Add coordinate labels around the board edges for debugging and UX.
