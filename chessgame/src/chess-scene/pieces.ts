import * as THREE from 'three';
import { BOARD_TOP_Y, SQUARE_SIZE, PIECE_DIMENSIONS } from './constants';
import { turnedGeometry, sculptedGeometry, crownGeometry, type ProfilePoint } from './geometries';

type Model = keyof typeof PIECE_DIMENSIONS;
const dimensions = (piece: Model) => ({
  h: PIECE_DIMENSIONS[piece].height * SQUARE_SIZE,
  r: PIECE_DIMENSIONS[piece].diameter * SQUARE_SIZE / 2,
});

export const createMesh = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

export const positionPiece = (obj: THREE.Object3D, row: number, col: number) => {
  obj.position.set((col - 3.5) * SQUARE_SIZE, BOARD_TOP_Y + 0.01, (row - 3.5) * SQUARE_SIZE);
};

// A shared turned pedestal. Every profile begins at the ground and closes at the axis.
const base: readonly ProfilePoint[] = [
  [0, 0], [.87, 0], [.96, .018], [1, .045], [1, .075],
  [.97, .095], [.87, .11], [.87, .135], [.93, .15],
  [.89, .175], [.73, .20], [.61, .23],
];
const stem: readonly ProfilePoint[] = [
  [.54, .28], [.47, .36], [.42, .45], [.40, .54],
  [.44, .59], [.57, .615], [.64, .635], [.64, .66],
  [.51, .68],
];
const turned = (piece: Model, material: THREE.Material, profile: readonly ProfilePoint[]) => {
  const { h, r } = dimensions(piece);
  const group = new THREE.Group();
  group.add(createMesh(turnedGeometry([...base, ...profile], r, h), material));
  return group;
};

export const createPawn = (material: THREE.Material) =>
  turned('pawn', material, [
    ...stem, [.37, .70], [.43, .72], [.57, .75],
    [.66, .80], [.68, .85], [.62, .91], [.46, .96], [.24, .99], [0, 1],
  ]);

export const createRook = (material: THREE.Material) => {
  const { h, r } = dimensions('rook');
  const group = turned('rook', material, [
    [.60, .26], [.60, .66], [.67, .70], [.77, .72], [.77, .76],
    [.69, .78], [.84, .80], [.84, .84], [.54, .84], [.54, .72], [0, .72],
  ]);
  // Six substantial merlons extending the hollow rim, with actual gaps between them.
  for (let i = 0; i < 6; i++) {
    const shape = new THREE.Shape();
    const outer = r * .83, inner = r * .55, sweep = Math.PI / 9;
    shape.absarc(0, 0, outer, -sweep, sweep, false);
    shape.lineTo(inner * Math.cos(sweep), inner * Math.sin(sweep));
    shape.absarc(0, 0, inner, sweep, -sweep, true);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: h * .16, bevelEnabled: false, curveSegments: 6 });
    geometry.rotateX(-Math.PI / 2).rotateY(i * Math.PI / 3).translate(0, h * .84, 0);
    group.add(createMesh(geometry, material));
  }
  return group;
};

export const createBishop = (material: THREE.Material) => {
  const { h } = dimensions('bishop');
  const group = turned('bishop', material, [...stem, [.42, .72], [.36, .735], [0, .735]]);
  // Miter with a real diagonal notch in its silhouette, rather than a painted stripe.
  const shape = new THREE.Shape();
  shape.moveTo(-.08*h, .70*h);
  shape.bezierCurveTo(-.19*h, .77*h, -.105*h, .91*h, -.022*h, .985*h);
  shape.quadraticCurveTo(0, .995*h, .027*h, .965*h);
  shape.lineTo(.078*h, .904*h);
  shape.lineTo(-.012*h, .837*h);
  shape.lineTo(.008*h, .811*h);
  shape.lineTo(.108*h, .868*h);
  shape.bezierCurveTo(.16*h, .79*h, .105*h, .72*h, .08*h, .70*h);
  shape.closePath();
  group.add(createMesh(sculptedGeometry(shape, .13*h, .005*h), material));
  return group;
};

export const createQueen = (material: THREE.Material) => {
  const { h, r } = dimensions('queen');
  const group = turned('queen', material, [
    ...stem, [.43, .73], [.50, .76], [.62, .78], [.62, .80], [0, .80],
  ]);
  // Eight sculpted peaks integral to the crown rim. The interior remains hollow.
  const peak = (a: number) => h * (.90 + .075 * Math.pow((1 + Math.cos(a * 8)) / 2, 1.5));
  group.add(createMesh(crownGeometry([
    { radius: .57*r, height: () => .78*h },
    { radius: .85*r, height: peak },
    { radius: .67*r, height: a => peak(a) - .015*h },
    { radius: .43*r, height: () => .80*h },
  ]), material));
  const jewel = createMesh(new THREE.SphereGeometry(.067*h, 24, 16), material);
  jewel.position.y = .933*h;
  group.add(jewel);
  group.add(createMesh(turnedGeometry([[0,.79],[.24,.79],[.24,.89],[0,.89]], r, h), material));
  return group;
};

export const createKing = (material: THREE.Material) => {
  const { h } = dimensions('king');
  const group = turned('king', material, [
    ...stem, [.50, .71], [.67, .75], [.65, .78], [.47, .81],
    [.31, .83], [.23, .855], [0, .855],
  ]);
  const cross = new THREE.Shape();
  const points = [
    [-.027,.825],[.027,.825],[.027,.887],[.077,.887],[.077,.932],
    [.027,.932],[.027,.992],[-.027,.992],[-.027,.932],
    [-.077,.932],[-.077,.887],[-.027,.887],
  ];
  points.forEach(([x,y], i) => i === 0 ? cross.moveTo(x*h,y*h) : cross.lineTo(x*h,y*h));
  cross.closePath();
  group.add(createMesh(sculptedGeometry(cross, .052*h, .008*h), material));
  return group;
};

export const createKnight = (material: THREE.Material) => {
  const { h } = dimensions('knight');
  const group = turned('knight', material, [[.65,.25],[.65,.29],[.54,.31],[0,.31]]);
  // A carved horse profile: arched mane, pointed ears, muzzle and undercut jaw.
  const shape = new THREE.Shape();
  shape.moveTo(-.16*h,.27*h);
  shape.bezierCurveTo(-.25*h,.39*h,-.30*h,.69*h,-.14*h,.88*h);
  shape.lineTo(-.11*h,.98*h);
  shape.lineTo(-.045*h,.90*h);
  shape.lineTo(.025*h,.96*h);
  shape.lineTo(.05*h,.85*h);
  shape.bezierCurveTo(.13*h,.81*h,.17*h,.72*h,.26*h,.64*h);
  shape.quadraticCurveTo(.30*h,.58*h,.235*h,.53*h);
  shape.lineTo(.115*h,.56*h);
  shape.quadraticCurveTo(.09*h,.60*h,.04*h,.64*h);
  shape.bezierCurveTo(.015*h,.49*h,.16*h,.40*h,.14*h,.27*h);
  shape.closePath();
  group.add(createMesh(sculptedGeometry(shape, .19*h, .02*h), material));
  // Low raised eyes on both carved faces; use the same team material.
  for (const side of [-1, 1]) {
    const eye = createMesh(new THREE.SphereGeometry(.025*h, 16, 10), material);
    eye.scale.set(1.2, .8, .45);
    eye.position.set(.045*h, .765*h, side*.114*h);
    group.add(eye);
  }
  return group;
};
