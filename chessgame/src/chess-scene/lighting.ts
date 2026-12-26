import * as THREE from 'three';

export const createLights = () => {
    const ambient = new THREE.AmbientLight('#e8ecf5', .18);
    const hemi = new THREE.HemisphereLight('#f0f4ff', '#625044', .60);

    const dirLight = new THREE.DirectionalLight('#fff1db', 2.2);
    dirLight.position.set(5, 11, 4);
    dirLight.castShadow = true;
    // One shadow-casting key, with an orthographic volume covering the entire board.
    dirLight.shadow.mapSize.set(2048, 2048);
    Object.assign(dirLight.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .5, far: 26 });
    dirLight.shadow.camera.updateProjectionMatrix();
    dirLight.shadow.bias = -.00015;
    dirLight.shadow.normalBias = .018;

    // Back/fill light reveals dark-piece silhouettes without another shadow pass.
    const warm = new THREE.SpotLight('#d9e6ff', 72, 25, Math.PI / 3, .65, 2);
    warm.position.set(-7, 8, -5);
    warm.target.position.set(0, 0, 0);
    warm.castShadow = false;
    return { ambient, hemi, dirLight, warmLight: warm };
};
