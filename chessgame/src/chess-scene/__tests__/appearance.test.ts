import * as THREE from 'three';
import { describe, expect, test, vi } from 'vitest';
import { createWoodGrain, createSquareMaterials, createPieceMaterial, createTableMaterials } from '@/chess-scene/materials';
import { boardFramingCorners, fitBoardCamera, disposeSceneMaterials } from '@/chess-scene/scene';
import { createLights } from '@/chess-scene/lighting';

describe('procedural materials', () => {
    test('wood texture is deterministic, opaque, locally generated and mipmapped', () => {
        const a = createWoodGrain(), b = createWoodGrain();
        expect(a.image.width).toBe(128);
        expect(a.image.height).toBe(128);
        expect(a.image.data).toEqual(b.image.data);
        expect(a.colorSpace).toBe(THREE.SRGBColorSpace);
        expect(a.generateMipmaps).toBe(true);
        expect(a.wrapS).toBe(THREE.RepeatWrapping);
        const red = Array.from(a.image.data as Uint8Array).filter((_, i) => i % 4 === 0);
        expect(Math.max(...red) - Math.min(...red)).toBeGreaterThan(15);
        expect(Array.from(a.image.data as Uint8Array).filter((_, i) => i % 4 === 3).every(v => v === 255)).toBe(true);
        a.dispose(); b.dispose();
    });

    test('team and square contrast is preserved; shared textures are disposed once', () => {
        const { light, dark } = createSquareMaterials();
        const white = createPieceMaterial('WHITE'), black = createPieceMaterial('BLACK');
        const table = createTableMaterials();
        expect(light.color.r).toBeGreaterThan(dark.color.r);
        expect(white.color.r).toBeGreaterThan(black.color.r);
        expect(light.map).toBe(dark.map);
        expect(table.base.map).toBe(table.apron.map);
        expect(table.base.map).not.toBe(light.map);
        const dispose = vi.spyOn(light.map!, 'dispose');
        disposeSceneMaterials([light, dark, light, white, black, table.base, table.apron]);
        expect(dispose).toHaveBeenCalledTimes(1);
    });
});

describe('camera framing and shadows', () => {
    test.each([.45, .75, 1, 1.77, 2.4])('fixed cameras fit all board corners at aspect %s', aspect => {
        for (const mode of ['player', 'studio'] as const) {
            for (const team of ['WHITE', 'BLACK'] as const) {
                const camera = new THREE.PerspectiveCamera(42, aspect, .1, 100);
                fitBoardCamera(camera, mode, team);
                for (const corner of boardFramingCorners()) {
                    const ndc = corner.project(camera);
                    expect(Math.abs(ndc.x)).toBeLessThan(.901);
                    expect(Math.abs(ndc.y)).toBeLessThan(.901);
                    expect(Math.abs(ndc.z)).toBeLessThan(1);
                }
                expect(Math.sign(camera.position.z)).toBe(team === 'WHITE' ? -1 : 1);
            }
        }
    });

    test('one shadow pass covers the board and tallest pieces', () => {
        const { dirLight, warmLight } = createLights();
        expect(dirLight.castShadow).toBe(true);
        expect(warmLight.castShadow).toBe(false);
        dirLight.updateMatrixWorld();
        dirLight.target.updateMatrixWorld();
        dirLight.shadow.updateMatrices(dirLight);
        for (const corner of boardFramingCorners()) {
            const ndc = corner.project(dirLight.shadow.camera);
            expect(Math.abs(ndc.x)).toBeLessThan(1);
            expect(Math.abs(ndc.y)).toBeLessThan(1);
            expect(Math.abs(ndc.z)).toBeLessThan(1);
        }
    });
});
