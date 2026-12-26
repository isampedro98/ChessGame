import * as THREE from 'three';

export type SquareMaterials = {
    light: THREE.MeshPhysicalMaterial;
    dark: THREE.MeshPhysicalMaterial;
};

// Original, tileable wood grain generated locally. No texture downloads or DOM APIs.
// The muted luminance modulation leaves the two square colors easy to distinguish.
export const createWoodGrain = (repeatX = 1, repeatY = 1) => {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const u = x / size * Math.PI * 2;
            const v = y / size * Math.PI * 2;
            const warp = .55 * Math.sin(v) + .21 * Math.sin(3 * v + u);
            const grain = Math.sin(11 * u + warp) + .48 * Math.sin(23 * u + 2 * warp);
            const fine = Math.sin(47 * u + 3 * v) * .25;
            const value = Math.round(235 + 9 * grain + 4 * fine + 3 * Math.cos(3 * u + v));
            const offset = (y * size + x) * 4;
            data.set([value, value, value, 255], offset);
        }
    }
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
};

export const createSquareMaterials = (): SquareMaterials => {
    const map = createWoodGrain();
    const common = {
        map, metalness: 0, roughness: .48, clearcoat: .22,
        clearcoatRoughness: .42, envMapIntensity: .35,
    };
    return {
        light: new THREE.MeshPhysicalMaterial({ ...common, color: '#d3b58b' }),
        dark: new THREE.MeshPhysicalMaterial({ ...common, color: '#795034', roughness: .53 }),
    };
};

// Satin boxwood and polished ebony. Black is lifted slightly to retain sculpted detail.
export const createPieceMaterial = (team: 'WHITE' | 'BLACK') =>
    new THREE.MeshPhysicalMaterial({
        color: team === 'WHITE' ? '#f0dfbd' : '#292728',
        metalness: 0,
        roughness: team === 'WHITE' ? .38 : .31,
        clearcoat: team === 'WHITE' ? .28 : .40,
        clearcoatRoughness: .32,
        envMapIntensity: .4,
    });

export const createFrameMaterial = () => new THREE.MeshPhysicalMaterial({
    color: '#704629', map: createWoodGrain(.65, .28),
    roughness: .52, metalness: 0, clearcoat: .18, envMapIntensity: .3,
});

export const createTableMaterials = () => {
    const map = createWoodGrain(.42, .22);
    return {
        base: new THREE.MeshStandardMaterial({ color: '#483328', map, roughness: .73, metalness: 0, envMapIntensity: .25 }),
        apron: new THREE.MeshStandardMaterial({ color: '#65462f', map, roughness: .62, metalness: 0, envMapIntensity: .25 }),
    };
};
