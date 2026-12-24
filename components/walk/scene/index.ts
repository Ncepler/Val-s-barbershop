// Lights, camera route and renderer for the shop model.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { materials, add, cyl, lathe } from "./kit";
import { buildRoom, CHAIR_FEET, CHAIR_X } from "./room";

type V3 = [number, number, number];
// aside: extra push to the right when the words sit beside the model.
export type View = { pos: V3; look: V3; fov: number; chair?: number; aside?: number; span?: number };

const chairView = (chair: number): View => {
  const z = -CHAIR_FEET[chair - 1];
  return { pos: [1.2, 6.3, z + 6.2], look: [-6.3, 3, z - 0.3], fov: 39, chair };
};

export const VIEWS = {
  door: { pos: [-1.6, 6, 13], look: [-3.6, 3.8, -12], fov: 44 } as View,
  register: { pos: [0.2, 6.6, -0.6], look: [-8.6, 3.3, -6.2], fov: 46 } as View,
  chair: chairView,
  shop: { pos: [36.3, 73.3, 16.3], look: [0, 0, -20], fov: 30, aside: 0.065, span: 1.73 } as View,
};

/** Points that HTML labels hang on. */
export const SPOTS = {
  door: [-3.6, 0.2, 0.6] as V3,
  register: [-8.6, 5.4, -3.8] as V3,
  waiting: [8.4, 4, -8] as V3,
  chair: (chair: number): V3 => [CHAIR_X + 0.6, 6, -CHAIR_FEET[chair - 1]],
};

export function createShop(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The room does not move, so shadows are drawn once.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#120b07");
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  const m = materials();
  const { room, front, east } = buildRoom(m);
  scene.add(room);

  scene.add(new THREE.HemisphereLight("#ffe9cc", "#2a160c", 0.55));
  // daylight from the street
  const day = new THREE.DirectionalLight("#dfe8ff", 0.55);
  day.position.set(6, 14, 18);
  day.target.position.set(-2, 0, -14);
  scene.add(day, day.target);

  const spot = (at: V3, to: V3, power: number, angle: number, shadow = true) => {
    const s = new THREE.SpotLight("#ffc988", power, 26, angle, 0.65, 1.5);
    s.position.set(...at);
    s.target.position.set(...to);
    s.castShadow = shadow;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0002;
    s.shadow.normalBias = 0.03;
    scene.add(s, s.target);
    return s;
  };

  // A brass pendant over every station
  for (const feet of CHAIR_FEET) {
    const z = -feet;
    add(room, lathe([[0.08, 0.7], [0.2, 0.62], [0.72, 0.06], [0.76, 0], [0.7, 0.02], [0.18, 0.55]], 40), m.brass, [-7, 8.3, z]).castShadow = false;
    add(room, cyl(0.025, 0.025, 2), m.lacquer, [-7, 10, z]).castShadow = false;
    add(room, new THREE.SphereGeometry(0.2, 16, 12), m.bulb, [-7, 8.45, z]).castShadow = false;
    spot([-6.6, 8.3, z], [-7.4, 0, z], 85, 0.95);
  }
  spot([-6, 9.5, -2], [-8.6, 3, -4.5], 55, 0.7);
  spot([3, 10.5, -7], [7, 0, -8], 90, 1.05);
  for (const feet of [20, 32]) spot([2, 10.8, -feet], [6, 0, -feet], 80, 1.1, false);
  for (const feet of [8, 24, 36]) {
    const p = new THREE.PointLight("#ffbd75", 14, 22, 1.6);
    p.position.set(0, 9, -feet);
    scene.add(p);
  }
  // The lamp that follows you: it lights the chair you have stopped at.
  const key = spot([0, 10, 0], [0, 0, 0], 0, 0.42, false);
  key.color.set("#fff0d8");
  key.penumbra = 0.8;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 200);
  const look = new THREE.Vector3();
  let width = 1;
  let height = 1;
  let shiftX = 0;
  let shiftY = 0;

  /** shift moves the subject right (x) or up (y), as a fraction of the frame. */
  function resize(w: number, h: number, ratio: number, shift: [number, number] = [0, 0]) {
    width = w;
    height = h;
    [shiftX, shiftY] = shift;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
  }

  /** Camera between two views, t from 0 to 1. */
  function render(a: View, b: View = a, t = 0) {
    const mix = (p: V3, q: V3, out: THREE.Vector3) => out.set(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
    mix(a.pos, b.pos, camera.position);
    mix(a.look, b.look, look);
    camera.lookAt(look);
    camera.aspect = width / height;
    // Keep the same width of room in view on narrower screens.
    const fov = a.fov + (b.fov - a.fov) * t;
    // The overhead view asks for its own width: more beside the words, less
    // on upright screens so the floor stays large.
    const span = (v: View) => (v.span ? (shiftX ? v.span : 1.15) : 1.5);
    const narrow = Math.max(1, (span(a) + (span(b) - span(a)) * t) / camera.aspect);
    camera.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * narrow) * 180) / Math.PI;
    const aside = shiftX ? (a.aside ?? 0) + ((b.aside ?? 0) - (a.aside ?? 0)) * t : 0;
    camera.setViewOffset(width, height, -(shiftX + aside) * width, shiftY * height, width, height);
    // Stepping through the door, the shopfront gets out of the way.
    front.visible = camera.position.y < 12 && camera.position.z > 0.8;
    east.visible = camera.position.x < 9.8;

    // Fade the key lamp out of the old chair and into the new one.
    const to = t < 0.5 ? a : b;
    if (to.chair) {
      const z = -CHAIR_FEET[to.chair - 1];
      key.position.set(-1.5, 9.8, z + 2.5);
      key.target.position.set(CHAIR_X, 2, z);
      key.target.updateMatrixWorld();
    }
    key.intensity = to.chair ? 340 * (a.chair === b.chair ? 1 : Math.abs(t - 0.5) * 2) : 0;
    renderer.render(scene, camera);
  }

  const v = new THREE.Vector3();
  /** Screen position, in CSS pixels, of a point in the room. */
  function project(p: V3) {
    v.set(...p).project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, behind: v.z > 1 };
  }

  function dispose() {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const mat of mats) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        mat.dispose();
      }
      (o as THREE.SpotLight).shadow?.dispose();
    });
    scene.environment?.dispose();
    renderer.dispose();
  }

  return { resize, render, project, dispose, info: renderer.info };
}
