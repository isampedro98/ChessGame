import * as THREE from 'three';
import { createTableMaterials } from './materials';
import { BOARD_BOTTOM_Y } from './constants';
import { beveledSlab } from './geometries';

export const createTable = () => {
    const materials = createTableMaterials();
    const base = new THREE.Mesh(beveledSlab(10.3, 10.3, BOARD_BOTTOM_Y - .23, .23, .065), materials.base);
    const apron = new THREE.Mesh(beveledSlab(10.05, 10.05, BOARD_BOTTOM_Y - .34, .11, .025), materials.apron);
    const table = new THREE.Group();
    table.add(base, apron);
    table.traverse((o) => { if (o instanceof THREE.Mesh) o.receiveShadow = true; });
    return table;
};
