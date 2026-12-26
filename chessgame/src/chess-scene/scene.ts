import * as THREE from 'three';
import { BACKGROUND_COLOR, BOARD_BOTTOM_Y, BOARD_TOP_Y, PIECE_DIMENSIONS, SQUARE_SIZE } from './constants';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const createRenderer = (canvas: HTMLCanvasElement) => {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .88;
    return renderer;
};

export type FixedCameraMode = 'player' | 'studio';

export const boardCameraTarget = () => new THREE.Vector3(0, .3, 0);

// Fit the board and the tallest piece within the frustum, even on a narrow canvas.
// The table is background scenery and can be cropped; playable squares cannot.
export const boardFramingCorners = () => {
    const points: THREE.Vector3[] = [];
    for (const x of [-4.34, 4.34]) {
        for (const z of [-4.34, 4.34]) {
            for (const y of [BOARD_BOTTOM_Y, BOARD_TOP_Y + .01 + PIECE_DIMENSIONS.king.height * SQUARE_SIZE]) {
                points.push(new THREE.Vector3(x, y, z));
            }
        }
    }
    return points;
};

export const fitBoardCamera = (camera: THREE.PerspectiveCamera, mode: FixedCameraMode, team: 'WHITE' | 'BLACK') => {
    const side = team === 'WHITE' ? 1 : -1;
    const back = mode === 'studio'
        ? new THREE.Vector3(7.5 * side, 10.5, -9.5 * side)
        : new THREE.Vector3(0, 10, -8 * side);
    back.normalize();
    const right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
    const up = new THREE.Vector3().crossVectors(back, right).normalize();
    const target = boardCameraTarget();
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * .9;
    const tanH = tanV * Math.max(camera.aspect, .05);
    let distance = 0;
    for (const point of boardFramingCorners()) {
        const offset = point.sub(target);
        distance = Math.max(distance, offset.dot(back) + Math.max(
            Math.abs(offset.dot(right)) / tanH, Math.abs(offset.dot(up)) / tanV,
        ));
    }
    camera.position.copy(target).addScaledVector(back, distance);
    camera.far = Math.max(100, distance + 30);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
};

export const createSceneAndCamera = (canvas: HTMLCanvasElement) => {
    const scene = new THREE.Scene();
    scene.background = BACKGROUND_COLOR;
    const camera = new THREE.PerspectiveCamera(42, Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight), .1, 100);
    fitBoardCamera(camera, 'studio', 'WHITE');
    return { scene, camera };
};

export const applyStudioEnvironment = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, .03);
    scene.environment = target.texture;
    room.dispose();
    pmrem.dispose();
    return () => { scene.environment = null; target.dispose(); };
};

// Maps shared between sibling materials are disposed once with the scene, not with a single piece.
export const disposeSceneMaterials = (materials: Iterable<THREE.Material>) => {
    const uniqueMaterials = new Set(materials);
    const textures = new Set<THREE.Texture>();
    for (const material of uniqueMaterials) {
        if (material instanceof THREE.MeshStandardMaterial && material.map) textures.add(material.map);
        material.dispose();
    }
    textures.forEach(texture => texture.dispose());
};
