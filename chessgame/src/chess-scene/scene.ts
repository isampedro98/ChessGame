import * as THREE from 'three';
import { BACKGROUND_COLOR } from './constants';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const createRenderer = (canvas: HTMLCanvasElement) => {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Use physically correct lighting model (Three r169+: renderer.useLegacyLights exists)
    if ('useLegacyLights' in (renderer as unknown as Record<string, unknown>)) {
        (renderer as unknown as { useLegacyLights?: boolean }).useLegacyLights = false;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    return renderer;
};

export const createSceneAndCamera = (canvas: HTMLCanvasElement) => {
    const scene = new THREE.Scene();
    scene.background = BACKGROUND_COLOR;

    const camera = new THREE.PerspectiveCamera(
        42,
        canvas.clientWidth / canvas.clientHeight,
        0.1,
        100,
    );
    camera.position.set(6, 9, 9);
    camera.lookAt(0, 0, 0);

    return { scene, camera };
};

export const applyStudioEnvironment = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    room.dispose();
    pmrem.dispose();
    return () => { scene.environment = null; target.dispose(); };
};
