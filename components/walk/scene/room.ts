// The floor of the shop, to the same plan as before: stations down the left,
// waiting chairs and a long mirror down the right, the register by the door.
//
// x runs across (-10 station wall, +10 mirror wall), y is up, and the room runs
// from the storefront (z = 0) to the back wall (z = -40). Plan positions are
// given as "feet back from the door", so z = -feet.
//
// Walls are one-sided planes that face in. Seen from outside they drop away,
// which gives the cutaway view without any extra work.
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { barberChair } from "./chair";
import { add, cyl, lathe, poleTexture, printTexture, rand, rbox, tube, type Materials } from "./kit";

export const CHAIR_FEET = [10, 16.5, 23, 29.5]; // counting back from the door
export const CHAIR_X = -5.2;
const BAY = 6.5;
const H = 11;

function plane(parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, at: [number, number, number], rot: [number, number, number]) {
  const p = add(parent, new THREE.PlaneGeometry(w, h), mat, at, rot);
  p.castShadow = false;
  return p;
}

/** Flat silvered panes sharing one reflection pass. All face +z before `rot`. */
function mirror(panes: [number, number, number, number][], resolution: number) {
  const geos = panes.map(([x, y, w, h]) => new THREE.PlaneGeometry(w, h).translate(x, y, 0));
  return new Reflector(mergeGeometries(geos), {
    color: new THREE.Color("#9aa09d"),
    textureWidth: resolution,
    textureHeight: resolution,
    multisample: 4,
  });
}

function bottles(parent: THREE.Object3D, m: Materials, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const at: [number, number, number] = [x + (rand() - 0.5) * 0.3, y, z + (i - (n - 1) / 2) * 0.32 + (rand() - 0.5) * 0.08];
    const kind = rand();
    if (kind < 0.45) {
      add(parent, lathe([[0, 0], [0.12, 0], [0.13, 0.42], [0.05, 0.52], [0.04, 0.66], [0, 0.66]], 16), rand() < 0.5 ? m.bottle : m.amber, at);
      add(parent, cyl(0.05, 0.05, 0.07, 12), m.chrome, [at[0], y + 0.69, at[2]]);
    } else if (kind < 0.8) {
      add(parent, cyl(0.15, 0.15, 0.2, 20), m.bottle, [at[0], y + 0.1, at[2]]);
      add(parent, cyl(0.155, 0.155, 0.05, 20), m.brass, [at[0], y + 0.22, at[2]]);
    } else {
      add(parent, lathe([[0, 0], [0.09, 0], [0.1, 0.55], [0.04, 0.62], [0, 0.62]], 16), m.bottle, at);
    }
  }
}

function stations(room: THREE.Group, m: Materials) {
  const edges = [CHAIR_FEET[0] - BAY / 2, ...CHAIR_FEET.map((f) => f + BAY / 2)];

  // Shelving towers between the mirrors
  for (const feet of edges) {
    const z = -feet;
    add(room, rbox(1.5, 3, 1.35, 0.04), m.wood, [-9.2, 1.5, z]);
    add(room, rbox(1.62, 0.14, 1.47, 0.03), m.stone, [-9.18, 3.07, z]);
    for (const [y, h] of [[0.75, 0.9], [1.75, 0.75], [2.55, 0.6]]) {
      add(room, rbox(0.05, h, 1.05, 0.02), m.woodDark, [-8.43, y, z]);
      add(room, rbox(0.08, 0.07, 0.4, 0.02), m.brass, [-8.38, y + h / 2 - 0.16, z]);
    }
    add(room, rbox(0.12, 5, 1.35, 0.02), m.woodDark, [-9.9, 5.6, z]);
    for (const side of [-0.62, 0.62]) add(room, rbox(0.95, 5, 0.11, 0.02), m.wood, [-9.45, 5.6, z + side]);
    add(room, rbox(1.2, 0.22, 1.55, 0.05), m.wood, [-9.38, 8.2, z]);
    for (const y of [3.14, 4.75, 6.35]) {
      add(room, rbox(0.92, 0.08, 1.15, 0.02), m.wood, [-9.45, y, z]);
      bottles(room, m, -9.35, y + 0.04, z, 3);
    }
  }

  // Counter, mirror frame, tools and mat at each chair
  const panes: [number, number, number, number][] = [];
  CHAIR_FEET.forEach((feet, i) => {
    const z = -feet;
    add(room, rbox(1.7, 0.16, BAY - 1.3, 0.04), m.stone, [-9.12, 3.02, z]);
    add(room, rbox(1.5, 0.55, BAY - 1.45, 0.03), m.wood, [-9.2, 2.68, z]);
    for (const dz of [-1.2, 1.2]) add(room, rbox(0.07, 0.07, 0.7, 0.02), m.brass, [-8.4, 2.68, z + dz]);

    panes.push([feet, 5.6, 4.8, 3.9]);
    for (const [y, dz, h, w] of [[7.62, 0, 0.14, 5.08], [3.58, 0, 0.14, 5.08], [5.6, -2.47, 4.1, 0.14], [5.6, 2.47, 4.1, 0.14]]) {
      add(room, rbox(0.16, h, w, 0.04), m.brass, [-9.9, y, z + dz]);
    }

    // tonic jar with combs, rolled towels, brush
    const jar = -feet + 1.7;
    add(room, cyl(0.21, 0.21, 0.66, 24), m.glass, [-9.0, 3.45, jar]);
    add(room, cyl(0.19, 0.19, 0.46, 24), m.tonic, [-9.0, 3.34, jar]);
    add(room, cyl(0.22, 0.22, 0.08, 24), m.chrome, [-9.0, 3.83, jar]);
    for (const [dx, lean] of [[-0.06, 0.16], [0.07, -0.12]]) add(room, rbox(0.04, 0.86, 0.09, 0.01), m.lacquer, [-9 + dx, 3.6, jar], [lean, 0, lean]);
    for (const [dy, dz] of [[0, 0], [0, 0.44], [0.36, 0.22]]) {
      add(room, cyl(0.2, 0.2, 0.75, 20), m.cloth, [-9.05, 3.3 + dy, z - 1.9 + dz], [0, 0, Math.PI / 2]);
    }
    add(room, rbox(0.5, 0.14, 0.26, 0.05), m.chrome, [-8.75, 3.17, z - 0.3], [0, 0.5, 0]);
    add(room, lathe([[0, 0], [0.11, 0], [0.08, 0.2], [0.16, 0.45], [0.1, 0.55], [0, 0.55]], 20), m.brass, [-8.9, 3.1, z + 0.35]);

    // half-round mat
    const mat = add(room, new THREE.CylinderGeometry(2.9, 2.9, 0.07, 48, 1, false, 0, Math.PI), m.rubber, [-6.3, 0.035, z]);
    mat.castShadow = false;

    const chair = barberChair(m);
    chair.position.set(CHAIR_X, 0.07, z);
    // Faces the mirror, turned a touch so each one reads as used.
    chair.rotation.y = Math.PI + [0.06, -0.1, 0.12, -0.05][i];
    room.add(chair);
  });

  const glass = mirror(panes, 1536);
  // local +x becomes "feet back from the door" once turned to face the room
  glass.rotation.y = Math.PI / 2;
  glass.position.x = -9.93;
  room.add(glass);
}

function register(room: THREE.Group, m: Materials) {
  add(room, rbox(2.3, 3.5, 5, 0.05), m.wood, [-8.5, 1.75, -3.8]);
  add(room, rbox(2.6, 0.18, 5.3, 0.06), m.stone, [-8.45, 3.59, -3.8]);
  for (const dz of [-1.6, 0, 1.6]) add(room, rbox(0.06, 2.4, 1.3, 0.02), m.woodDark, [-7.33, 1.75, -3.8 + dz]);
  add(room, tube([[-7.2, 0.45, -1.4], [-7.2, 0.45, -6.2]], 0.06), m.brass);
  // brass till
  const till = new THREE.Group();
  till.position.set(-8.6, 3.68, -3.4);
  room.add(till);
  add(till, rbox(1.1, 0.35, 1.2, 0.06), m.brass, [0, 0.18, 0]);
  add(till, rbox(0.8, 0.55, 1.1, 0.14), m.brass, [-0.12, 0.6, 0]);
  add(till, rbox(0.1, 0.3, 0.7, 0.03), m.paper, [-0.1, 1.05, 0]);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) add(till, cyl(0.055, 0.055, 0.08, 10), m.lacquer, [0.2 + r * 0.14, 0.52 - r * 0.07, -0.42 + c * 0.17]);
  // banker's lamp
  add(room, cyl(0.24, 0.3, 0.1), m.brass, [-8.6, 3.73, -5.3]);
  add(room, cyl(0.035, 0.035, 0.8), m.brass, [-8.6, 4.15, -5.3]);
  add(room, cyl(0.16, 0.34, 0.3, 24), m.oxblood, [-8.6, 4.66, -5.3]);
  add(room, new THREE.SphereGeometry(0.1, 12, 8), m.bulb, [-8.6, 4.5, -5.3]).castShadow = false;
}

function waitingChair(m: Materials) {
  const g = new THREE.Group(); // faces +x
  add(g, rbox(1.7, 0.38, 1.85, 0.16), m.oxblood, [0.05, 1.55, 0]);
  add(g, rbox(0.34, 1.55, 1.85, 0.15), m.oxblood, [-0.78, 2.5, 0], [0, 0, 0.12]);
  for (const z of [-0.98, 0.98]) {
    add(g, tube([[0.8, 0, z], [0.82, 2.2, z], [0.2, 2.34, z], [-0.75, 2.3, z], [-0.9, 0, z]], 0.07), m.brass);
    add(g, rbox(1.3, 0.14, 0.24, 0.06), m.wood, [-0.02, 2.4, z]);
  }
  add(g, rbox(1.6, 0.12, 1.85, 0.03), m.woodDark, [0, 1.32, 0]);
  return g;
}

function waiting(room: THREE.Group, m: Materials) {
  for (const feet of [4.4, 6.9, 9.4, 11.9]) {
    const c = waitingChair(m);
    c.position.set(8.6, 0, -feet);
    c.rotation.y = Math.PI;
    room.add(c);
  }
  for (const x of [1.8, 4.3]) {
    const c = waitingChair(m);
    c.position.set(x, 0, -1.5);
    c.rotation.y = Math.PI / 2;
    room.add(c);
  }
  add(room, cyl(1.15, 1.15, 0.12, 48), m.wood, [4.6, 1.55, -7]);
  add(room, cyl(0.1, 0.1, 1.5), m.brass, [4.6, 0.77, -7]);
  add(room, cyl(0.6, 0.7, 0.08), m.brass, [4.6, 0.04, -7]);
  [[0.1, -0.2, 0.3], [-0.15, 0.15, -0.5], [0.3, 0.3, 1.1]].forEach(([x, z, r], i) =>
    add(room, rbox(0.7, 0.04, 0.9, 0.01), i === 1 ? m.oxblood : m.paper, [4.6 + x, 1.64 + i * 0.045, -7 + z], [0, r, 0]),
  );
  // coat rack
  add(room, cyl(0.55, 0.65, 0.1), m.woodDark, [8.6, 0.05, -15.5]);
  add(room, cyl(0.08, 0.1, 6.4), m.woodDark, [8.6, 3.2, -15.5]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(room, tube([[8.6, 5.7, -15.5], [8.6 + Math.cos(a) * 0.45, 5.9, -15.5 + Math.sin(a) * 0.45], [8.6 + Math.cos(a) * 0.55, 6.25, -15.5 + Math.sin(a) * 0.55]], 0.04), m.brass);
  }
}

function plant(room: THREE.Group, m: Materials, x: number, z: number) {
  const leaf = new THREE.MeshStandardMaterial({ color: "#2f4a2c", roughness: 0.6, side: THREE.DoubleSide });
  add(room, lathe([[0, 0], [0.55, 0], [0.75, 1.4], [0.68, 1.45], [0, 1.3]], 32), m.brass, [x, 0, z]);
  const blade = new THREE.SphereGeometry(0.5, 12, 8);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const h = 1.6 + (i / 46) * 2.6;
    const r = 0.25 + Math.sin((i / 46) * Math.PI) * 0.75;
    const l = add(room, blade, leaf, [x + Math.cos(a) * r, h, z + Math.sin(a) * r], [rand() - 0.5, -a, 0.5 + rand() * 0.5]);
    l.scale.set(1, 0.07, 0.42);
  }
}

function walls(room: THREE.Group, m: Materials) {
  const east = new THREE.Group();
  room.add(east);
  const floor = plane(room, 20, 40, m.floor, [0, 0, -20], [-Math.PI / 2, 0, 0]);
  floor.receiveShadow = true;
  plane(room, 40, H, m.wall, [-10, H / 2, -20], [0, Math.PI / 2, 0]);
  plane(room, 40, H, m.plaster, [10, H / 2, -20], [0, -Math.PI / 2, 0]);
  plane(room, 20, H, m.wall, [0, H / 2, -40], [0, 0, 0]);
  plane(room, 20, 40, m.ceiling, [0, H, -20], [Math.PI / 2, 0, 0]);

  // Wainscot, rails and baseboard on the right and back walls
  add(east, rbox(0.12, 3, 40, 0.02), m.panel, [9.94, 1.5, -20]);
  add(east, rbox(0.22, 0.16, 40, 0.04), m.wood, [9.9, 3.05, -20]);
  for (let feet = 1.5; feet < 40; feet += 3) add(east, rbox(0.06, 2.1, 2.3, 0.03), m.woodDark, [9.86, 1.55, -feet]);
  add(room, rbox(20, 3, 0.12, 0.02), m.panel, [0, 1.5, -39.94]);
  add(room, rbox(20, 0.16, 0.22, 0.04), m.wood, [0, 3.05, -39.9]);
  for (let x = -8.5; x < 10; x += 3.4) add(room, rbox(2.6, 2.1, 0.06, 0.03), m.woodDark, [x, 1.55, -39.86]);

  // Back wall: framed prints around a panelled door
  add(room, rbox(3.4, 7.4, 0.16, 0.04), m.wood, [2.5, 3.7, -39.85]);
  for (const y of [2.1, 5.2]) add(room, rbox(2.3, 2.5, 0.06, 0.03), m.woodDark, [2.5, y, -39.74]);
  add(room, new THREE.SphereGeometry(0.14, 16, 12), m.brass, [1.2, 3.6, -39.68]);
  [-6.8, -3.4, 6.8].forEach((x, i) => {
    add(room, rbox(2.3, 2.9, 0.14, 0.03), m.brass, [x, 6, -39.88]);
    plane(room, 2.05, 2.65, new THREE.MeshStandardMaterial({ map: printTexture(i), roughness: 0.8 }), [x, 6, -39.79], [0, 0, 0]);
  });

  // Long mirror down the right wall, prints above it
  const long = mirror([[0, 0, 24, 3.4]], 1024);
  long.rotation.y = -Math.PI / 2;
  long.position.set(9.88, 5.35, -18);
  east.add(long);
  for (const y of [3.6, 7.1]) add(east, rbox(0.18, 0.14, 24.2, 0.04), m.brass, [9.86, y, -18]);
  for (let i = 0; i <= 4; i++) add(east, rbox(0.18, 3.5, 0.14, 0.04), m.brass, [9.86, 5.35, -6 - i * 6]);
  for (let i = 0; i < 8; i++) {
    const z = -(7.5 + i * 3);
    add(east, rbox(0.1, 2.05, 1.6, 0.02), m.lacquer, [9.93, 8.6, z]);
    plane(east, 1.35, 1.8, new THREE.MeshStandardMaterial({ map: printTexture(i + 1), roughness: 0.8 }), [9.87, 8.6, z], [0, -Math.PI / 2, 0]);
  }
  return east;
}

/** Door frame, shop windows and barber pole. Hidden in the overhead view. */
function storefront(m: Materials) {
  const front = new THREE.Group();
  const frame = (w: number, h: number, x: number, y: number) => add(front, rbox(w, h, 0.4, 0.05), m.lacquer, [x, y, 0.1]);
  // the door opening runs from x = -5.6 to -1.6
  frame(0.35, 9, -5.75, 4.5);
  frame(0.35, 9, -1.45, 4.5);
  frame(4.65, 0.35, -3.6, 9.1);
  add(front, rbox(20.4, 1.8, 0.4, 0.05), m.woodDark, [0, 10.15, 0.1]);
  for (const [x0, x1] of [[-10.2, -5.9], [-1.3, 10.2]]) {
    frame(x1 - x0, 1.9, (x0 + x1) / 2, 0.95);
    for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / Math.round((x1 - x0) / 3.8)) frame(0.2, 7.4, x, 5.6);
    add(front, new THREE.PlaneGeometry(x1 - x0, 7.4), m.glass, [(x0 + x1) / 2, 5.6, 0.1]).castShadow = false;
  }
  add(front, rbox(21, 0.2, 2.2, 0.05), m.stone, [0, -0.12, 1.2]);
  // barber pole beside the door
  const pole = new THREE.MeshStandardMaterial({ map: poleTexture(), roughness: 0.3, emissive: "#ffffff", emissiveIntensity: 0.12 });
  pole.emissiveMap = pole.map;
  add(front, cyl(0.34, 0.34, 2.2), pole, [-6.5, 5.4, 0.75]);
  for (const y of [4.15, 6.65]) add(front, cyl(0.44, 0.44, 0.3), m.chrome, [-6.5, y, 0.75]);
  add(front, new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.chrome, [-6.5, 6.8, 0.75]);
  return front;
}

/** Joins everything in a group that shares a material, to keep drawing cheap. */
function merge(group: THREE.Group, skip: THREE.Object3D[] = []) {
  group.updateMatrixWorld(true);
  const sets = new Map<string, { mat: THREE.Material; cast: boolean; meshes: THREE.Mesh[] }>();
  const visit = (o: THREE.Object3D) => {
    if (skip.includes(o) || o instanceof Reflector) return;
    if (o instanceof THREE.Mesh) {
      const key = `${(o.material as THREE.Material).uuid}:${o.castShadow}`;
      if (!sets.has(key)) sets.set(key, { mat: o.material as THREE.Material, cast: o.castShadow, meshes: [] });
      sets.get(key)!.meshes.push(o);
    }
    o.children.forEach(visit);
  };
  group.children.forEach(visit);
  for (const { mat, cast, meshes } of sets.values()) {
    const geos = meshes.map((mesh) => {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      g.clearGroups();
      return g;
    });
    const merged = add(group, mergeGeometries(geos), mat);
    merged.castShadow = cast;
    geos.forEach((g) => g.dispose());
    meshes.forEach((mesh) => mesh.removeFromParent());
  }
}

export function buildRoom(m: Materials) {
  const room = new THREE.Group();
  const east = walls(room, m);
  stations(room, m);
  register(room, m);
  waiting(room, m);
  plant(room, m, 8.4, -34);
  plant(room, m, -8.4, -36.5);
  const front = storefront(m);
  room.add(front);
  merge(front);
  merge(east);
  merge(room, [front, east]);
  return { room, front, east };
}
