'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PieceType, Team } from '@/domain/chess';

import {
	createRenderer,
	createSceneAndCamera,
	createLights,
	createTable,
	createBoard,
	createPawn,
	createRook,
	createKnight,
	createBishop,
	createQueen,
	createKing,
	createPieceMaterial,
	positionPiece,
	applyStudioEnvironment,
  fitBoardCamera,
  boardCameraTarget,
  disposeSceneMaterials,
  type FixedCameraMode,
	SQUARE_SIZE,
	BOARD_TOP_Y,
} from '@/chess-scene';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { updateMarkers } from '@/chess-scene/markers';
import { deriveBoardCoordsFromObject } from '@/chess-scene/picking';

interface ChessSceneProps {
	initialPieces: Array<{
		id: string;
		type: PieceType;
		team: 'WHITE' | 'BLACK';
		position: { row: number; column: number };
	}>;
  currentTurn: Team;
  cameraMode: 'player' | 'studio' | 'free';
  onPickSquare?: (row: number, column: number, originKey?: string) => void;
  selectedSquareKey?: string | null;
  availableDestinations?: Set<string>;
  captureDestinations?: Set<string>;
  inCheckSquareKey?: string | null;
  checkmateSquareKey?: string | null;
}

const factoryByType: Record<PieceType, (m: THREE.Material) => THREE.Object3D> =
	{
		[PieceType.Pawn]: createPawn,
		[PieceType.Rook]: createRook,
		[PieceType.Knight]: createKnight,
		[PieceType.Bishop]: createBishop,
		[PieceType.Queen]: createQueen,
		[PieceType.King]: createKing,
	};

export default function ChessScene({
  initialPieces,
  currentTurn,
  cameraMode,
  onPickSquare,
  selectedSquareKey = null,
  availableDestinations = new Set(),
  captureDestinations = new Set(),
  inCheckSquareKey = null,
  checkmateSquareKey = null,
}: ChessSceneProps) {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const invalidateRef = useRef<(() => void) | null>(null);
	const sceneRef = useRef<THREE.Scene | null>(null);
	const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const fixedCameraRef = useRef<{ mode: FixedCameraMode; team: Team } | null>(null);
	const piecesRef = useRef<Map<string, THREE.Object3D>>(new Map());
	const controlsRef = useRef<OrbitControls | null>(null);
	const materialsRef = useRef<Map<'WHITE' | 'BLACK', THREE.Material> | null>(null);
	const boardSquaresRef = useRef<THREE.Object3D[]>([]);
	const raycasterRef = useRef<THREE.Raycaster | null>(null);
	const mouseRef = useRef<THREE.Vector2 | null>(null);
  const markersRootRef = useRef<THREE.Group | null>(null);
  const animationsRef = useRef<
    Map<
      string,
      { from: THREE.Vector3; to: THREE.Vector3; startedAt: number; duration: number }
    >
  >(new Map());
  const isOrbitingRef = useRef(false);
  const lastPointerDownRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  // Keep latest props/state snapshots to avoid stale closures inside handlers
  const onPickSquareRef = useRef<((row: number, column: number, originKey?: string) => void) | null>(null);
  const allowedKeysRef = useRef<Set<string>>(new Set());
  const selectedKeyRef = useRef<string | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const renderer = createRenderer(canvas);
		const { scene, camera } = createSceneAndCamera(canvas);
		const disposeEnvironment = applyStudioEnvironment(renderer, scene);
		const { ambient, hemi, dirLight, warmLight } = createLights();
		scene.add(ambient, hemi, dirLight, warmLight, warmLight.target);

		scene.add(createTable());
		const board = createBoard();
		scene.add(board);
		boardSquaresRef.current = board.children.filter(
			(child) => child.userData?.instanceToCell || typeof child.userData?.row === 'number',
		);

		materialsRef.current = new Map<'WHITE' | 'BLACK', THREE.Material>([
			['WHITE', createPieceMaterial('WHITE')],
			['BLACK', createPieceMaterial('BLACK')],
		]);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.target.copy(boardCameraTarget());
    controls.update();
    controls.addEventListener('start', () => (isOrbitingRef.current = true));
    controls.addEventListener('end', () => (isOrbitingRef.current = false));
    controlsRef.current = controls;

		rendererRef.current = renderer;
		sceneRef.current = scene;
		cameraRef.current = camera;

		const onResize = () => {
			if (!canvas || !rendererRef.current || !cameraRef.current) return;
			const { clientWidth, clientHeight } = canvas;
			if (clientWidth === 0 || clientHeight === 0) return;
      rendererRef.current.setSize(clientWidth, clientHeight, false);
			cameraRef.current.aspect = clientWidth / clientHeight;
			const fixed = fixedCameraRef.current;
      if (fixed) {
        fitBoardCamera(cameraRef.current, fixed.mode, fixed.team);
        controlsRef.current?.update();
      } else {
        cameraRef.current.updateProjectionMatrix();
      }
      invalidateRef.current?.();
		};

		const observer = new ResizeObserver(onResize);
		observer.observe(canvas);

    const raycaster = new THREE.Raycaster();
    raycasterRef.current = raycaster;
    mouseRef.current = new THREE.Vector2();

    // Root for selection/destination markers
    const markersRoot = new THREE.Group();
    markersRoot.name = 'markers-root';
    scene.add(markersRoot);
    markersRootRef.current = markersRoot;

    const onPointerDown = (ev: PointerEvent) => {
      lastPointerDownRef.current = { x: ev.clientX, y: ev.clientY };
    };

    const onClick = (ev: MouseEvent) => {
      if (!cameraRef.current || !rendererRef.current) return;
      // Ignore if drag distance is significant (orbiting/pan)
      const dx = ev.clientX - lastPointerDownRef.current.x;
      const dy = ev.clientY - lastPointerDownRef.current.y;
      if (Math.hypot(dx, dy) > 6) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      mouseRef.current!.set(x, y);
      raycaster.setFromCamera(mouseRef.current!, cameraRef.current);
      const pieceObjects = Array.from(piecesRef.current.values());
      const markerObjects = markersRootRef.current ? markersRootRef.current.children : [];
      const targets = [
        ...boardSquaresRef.current,
        ...pieceObjects,
        ...markerObjects,
      ];
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        const firstHit = hits[0];
        const hit = firstHit.object as THREE.Object3D;
        const { row, col } = deriveBoardCoordsFromObject(hit, {
          instanceId: firstHit.instanceId ?? undefined,
          point: firstHit.point,
        });
        const fn = onPickSquareRef.current;
        if (fn) fn(row, col, selectedKeyRef.current ?? undefined);
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('click', onClick);

		const applyAnimations = () => {
			const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
			animationsRef.current.forEach((anim, id) => {
				const obj = piecesRef.current.get(id);
				if (!obj) {
					animationsRef.current.delete(id);
					return;
				}
				const t = Math.min(1, (now - anim.startedAt) / anim.duration);
				const eased = t * t * (3 - 2 * t);
				obj.position.lerpVectors(anim.from, anim.to, eased);
				if (t >= 1) {
					animationsRef.current.delete(id);
				}
			});
		};

    // Render only on changes. Damping dispatches change while the camera is moving;
    // piece animations request additional frames until complete.
    let raf: number | null = null;
    function invalidate() {
      if (raf === null) raf = requestAnimationFrame(animate);
    }
    function animate() {
      raf = null;
      if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
      controlsRef.current?.update();
      applyAnimations();
      rendererRef.current.render(sceneRef.current, cameraRef.current);
      if (animationsRef.current.size > 0) invalidate();
    }
    invalidateRef.current = invalidate;
    controls.addEventListener('change', invalidate);
    invalidate();
		const current = piecesRef.current;
    const currentAnimations = animationsRef.current;
		
		return () => {
			observer.disconnect();
			if (raf !== null) cancelAnimationFrame(raf);
      invalidateRef.current = null;
      controls.removeEventListener('change', invalidate);
			const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        }
      });
      materialsRef.current?.forEach(material => materials.add(material));
      geometries.forEach(geometry => geometry.dispose());
      disposeSceneMaterials(materials);
      dirLight.shadow.dispose();
      disposeEnvironment();
      current.clear();
      currentAnimations.clear();
      controls.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('click', onClick);
		};
	}, []);

  // Orientar la camara segun el turno (modo fijo)
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const isFree = cameraMode === 'free';
    controls.enabled = isFree;
    controls.enableRotate = isFree;
    controls.enableZoom = isFree;
    controls.enablePan = isFree;
    if (cameraMode === 'free') {
      fixedCameraRef.current = null;
      return;
    }
    fixedCameraRef.current = { mode: cameraMode, team: currentTurn };
    fitBoardCamera(camera, cameraMode, currentTurn);
    controls.target.copy(boardCameraTarget());
    controls.update();
    invalidateRef.current?.();
  }, [cameraMode, currentTurn]);

  // Sync changing props into refs for handlers
  useEffect(() => { onPickSquareRef.current = onPickSquare ?? null; }, [onPickSquare]);
  useEffect(() => { allowedKeysRef.current = availableDestinations ?? new Set(); }, [availableDestinations]);
  useEffect(() => { selectedKeyRef.current = selectedSquareKey ?? null; }, [selectedSquareKey]);




	// Marcadores de seleccion y destinos permitidos (capturas en rojo)
	useEffect(() => {
		const scene = sceneRef.current;
		if (!scene) return;
		let root = markersRootRef.current;
		if (!root) {
			root = new THREE.Group();
			root.name = 'markers-root';
			scene.add(root);
			markersRootRef.current = root;
		}
		updateMarkers(
      root,
      selectedSquareKey,
      availableDestinations,
      captureDestinations,
      inCheckSquareKey,
      checkmateSquareKey,
    );
    invalidateRef.current?.();
	}, [selectedSquareKey, availableDestinations, captureDestinations, inCheckSquareKey, checkmateSquareKey]);

	const targetPosition = (row: number, col: number): THREE.Vector3 =>
		new THREE.Vector3(
			(col - 3.5) * SQUARE_SIZE,
			BOARD_TOP_Y + 0.01,
			(row - 3.5) * SQUARE_SIZE,
		);

	useEffect(() => {
		const scene = sceneRef.current;
		const materials = materialsRef.current;
		if (!scene || !materials) return;

		const piecesMap = piecesRef.current;
		const remaining = new Set(piecesMap.keys());
		const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
		const duration = 220;
  const disposePiece = (object: THREE.Object3D) => {
    const teamMaterials = new Set(materials.values());
    const geometry = new Set<THREE.BufferGeometry>();
    const ownedMaterials = new Set<THREE.Material>();
    object.traverse(child => {
      if (child instanceof THREE.Mesh) {
        geometry.add(child.geometry);
        for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
          if (!teamMaterials.has(material)) ownedMaterials.add(material);
        }
      }
    });
    geometry.forEach(value => value.dispose());
    ownedMaterials.forEach(value => value.dispose());
  };



		initialPieces.forEach((p) => {
			const material = materials.get(p.team)!;
			let obj = piecesMap.get(p.id);
      if (obj && (obj.userData?.pieceType !== p.type || obj.userData?.team !== p.team)) {
        scene.remove(obj);
        disposePiece(obj);
        piecesMap.delete(p.id);
        animationsRef.current.delete(p.id);
        obj = undefined;
      }
			if (!obj) {
				const make = factoryByType[p.type] ?? createPawn;
				obj = make(material);
        // Show the carved knight in profile, angled toward the opposing ranks.
        if (p.type === PieceType.Knight) {
          obj.rotation.y = p.team === 'WHITE' ? -Math.PI / 4 : 3 * Math.PI / 4;
        }
				obj.name = p.id;
        obj.userData = { ...(obj.userData ?? {}), pieceType: p.type, team: p.team };
				scene.add(obj);
				piecesMap.set(p.id, obj);
				positionPiece(obj, p.position.row, p.position.column);
			}
			const target = targetPosition(p.position.row, p.position.column);
			if (obj.position.distanceTo(target) > 0.001) {
				animationsRef.current.set(p.id, {
					from: obj.position.clone(),
					to: target,
					startedAt: now,
					duration,
				});
			} else {
				obj.position.copy(target);
				animationsRef.current.delete(p.id);
			}
			remaining.delete(p.id);
		});

		remaining.forEach((id) => {
			const obj = piecesMap.get(id);
			if (obj) {
        scene.remove(obj);
        disposePiece(obj);
      }
      piecesMap.delete(id);
      animationsRef.current.delete(id);
		});
    invalidateRef.current?.();
	}, [initialPieces]);

	return (
		<canvas
			ref={canvasRef}
			className="block h-full w-full"
		/>
	);
}


















