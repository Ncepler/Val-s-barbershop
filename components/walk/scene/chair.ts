// One hydraulic barber chair, modeled after the chair photo: tall rounded back
// with a notched headrest, glossy side panels, padded arms, chrome footrest and
// a round chrome base. It faces +x, sits on y = 0 and is centered on its pump.
import * as THREE from "three";
import { add, cyl, lathe, rbox, tube, type Materials } from "./kit";

/** A flat outline pushed into a soft, padded solid. */
function pad(shape: THREE.Shape, depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 6,
    curveSegments: 24,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

export function barberChair(m: Materials) {
  const chair = new THREE.Group();

  // Base and pump
  add(chair, lathe([[0, 0], [1.22, 0], [1.24, 0.07], [1.12, 0.16], [0.62, 0.24], [0.42, 0.34], [0, 0.34]]), m.chrome);
  add(chair, cyl(0.34, 0.38, 0.5), m.chrome, [0, 0.55, 0]);
  add(chair, cyl(0.25, 0.25, 0.75), m.chrome, [0, 1.1, 0]);
  add(chair, cyl(0.31, 0.31, 0.09), m.lacquer, [0, 0.82, 0]);
  add(chair, tube([[0, 0.55, 0.3], [0.15, 0.45, 0.95], [0.3, 0.55, 1.45]], 0.05), m.chrome);
  add(chair, rbox(0.34, 0.1, 0.16), m.rubber, [0.33, 0.57, 1.53]);

  // Seat on its frame
  add(chair, rbox(1.9, 0.28, 2.0, 0.1), m.lacquer, [0.05, 1.56, 0]);
  add(chair, rbox(1.85, 0.46, 1.7, 0.2), m.leather, [0.14, 1.9, 0]);
  add(chair, tube([[1.02, 2.06, -0.8], [1.02, 2.06, 0.8]], 0.022), m.lacquer);

  // Back: broad shoulders, rounded top, notch for the headrest
  const s = new THREE.Shape();
  s.moveTo(-0.72, 0);
  s.lineTo(0.72, 0);
  s.bezierCurveTo(0.84, 0.7, 1.06, 1.15, 1.03, 1.72);
  s.bezierCurveTo(1.0, 2.3, 0.62, 2.48, 0.38, 2.46);
  s.bezierCurveTo(0.3, 2.46, 0.3, 2.22, 0.2, 2.22);
  s.lineTo(-0.2, 2.22);
  s.bezierCurveTo(-0.3, 2.22, -0.3, 2.46, -0.38, 2.46);
  s.bezierCurveTo(-0.62, 2.48, -1.0, 2.3, -1.03, 1.72);
  s.bezierCurveTo(-1.06, 1.15, -0.84, 0.7, -0.72, 0);
  const back = new THREE.Group();
  back.position.set(-0.72, 1.98, 0);
  back.rotation.z = 0.14; // recline
  chair.add(back);
  add(back, pad(s, 0.5, 0.2), m.leather, [0, 0, 0], [0, Math.PI / 2, 0]);
  add(back, tube([[0.26, 1.5, -0.86], [0.26, 1.18, -0.45], [0.26, 1.1, 0], [0.26, 1.18, 0.45], [0.26, 1.5, 0.86]], 0.018), m.lacquer);
  // headrest on two chrome posts
  for (const z of [-0.12, 0.12]) add(back, cyl(0.035, 0.035, 0.5), m.chrome, [0, 2.32, z]);
  add(back, rbox(0.36, 0.4, 0.72, 0.17), m.leather, [0.02, 2.62, 0]);
  // chrome plate on the rear
  add(back, rbox(0.05, 0.14, 0.5, 0.02), m.chrome, [-0.27, 1.95, 0]);
  add(back, rbox(0.05, 0.42, 0.2, 0.02), m.chrome, [-0.27, 1.66, 0]);

  // Sides and arms
  const side = new THREE.Shape();
  side.moveTo(-0.85, 0);
  side.lineTo(0.72, 0);
  side.bezierCurveTo(1.05, 0, 1.12, 0.34, 0.96, 0.52);
  side.bezierCurveTo(0.82, 0.68, 0.9, 0.9, 0.98, 1.02);
  side.lineTo(-0.82, 1.14);
  side.bezierCurveTo(-1.02, 0.8, -1.0, 0.3, -0.85, 0);
  for (const z of [-1.06, 1.06]) {
    add(chair, pad(side, 0.26, 0.09), m.lacquer, [0.02, 1.5, z]);
    add(chair, rbox(1.75, 0.24, 0.42, 0.11), m.leather, [0.1, 2.74, z]);
    add(chair, cyl(0.07, 0.07, 0.1), m.chrome, [0.72, 1.82, z + Math.sign(z) * 0.13], [Math.PI / 2, 0, 0]);
    add(chair, tube([[0.9, 2.63, z], [1.02, 2.55, z], [1.0, 2.2, z]], 0.045), m.chrome);
  }

  // Leg rest and footrest
  add(chair, rbox(0.34, 1.05, 1.55, 0.15), m.leather, [1.22, 1.45, 0], [0, 0, 0.22]);
  for (const z of [-0.72, 0.72]) add(chair, tube([[0.7, 1.45, z], [1.4, 1.15, z], [1.62, 0.62, z], [1.95, 0.52, z]], 0.06), m.chrome);
  const plate = new THREE.Group();
  plate.position.set(2.02, 0.56, 0);
  plate.rotation.z = 0.12;
  chair.add(plate);
  add(plate, rbox(0.85, 0.1, 1.62, 0.04), m.chrome);
  add(plate, rbox(0.66, 0.05, 1.42, 0.02), m.rubber, [0, 0.06, 0]);
  for (let i = -3; i <= 3; i++) add(plate, rbox(0.035, 0.03, 1.4, 0.01), m.chrome, [i * 0.09, 0.1, 0]);

  return chair;
}
