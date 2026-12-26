import * as THREE from 'three';

export type ProfilePoint = readonly [radius: number, height: number];

/** Indexed, closed turned profiles in units of base radius and total height. */
export const turnedGeometry = (profile: readonly ProfilePoint[], radius: number, height: number) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * radius, y * height)), 40);

/** A symmetrical sculpted silhouette, centered on the XY plane. */
export const sculptedGeometry = (shape: THREE.Shape, depth: number, bevel: number) => {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 3, curveSegments: 10, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
};

/** Closed, hollow crown; successive rings run from the outer wall to the inner wall. */
export const crownGeometry = (
  rings: readonly { radius: number; height: (angle: number) => number }[],
  segments = 80,
) => {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const ring of rings) {
    for (let i = 0; i < segments; i++) {
      const angle = i * Math.PI * 2 / segments;
      positions.push(ring.radius * Math.sin(angle), ring.height(angle), ring.radius * Math.cos(angle));
    }
  }
  for (let j = 0; j < rings.length; j++) {
    const next = (j + 1) % rings.length;
    for (let i = 0; i < segments; i++) {
      const k = (i + 1) % segments;
      const a = j * segments + i, b = j * segments + k;
      const c = next * segments + i, d = next * segments + k;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/** A solid table/board layer, with its top and bottom specified in world units. */
export const beveledSlab = (width: number, depth: number, bottom: number, height: number, bevel: number) => {
  const x = width / 2 - bevel, z = depth / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -z); shape.lineTo(x, -z);
  shape.lineTo(x, z); shape.lineTo(-x, z); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: true, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: 2, steps: 1,
  });
  geometry.rotateX(-Math.PI / 2).translate(0, bottom + bevel, 0);
  return geometry;
};
