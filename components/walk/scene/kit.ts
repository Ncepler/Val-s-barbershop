// Materials, painted textures and small mesh helpers for the shop model.
// Units are feet.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Small seeded noise so every render of the room is the same.
let seed = 7;
export const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Long grain streaks over a base color, drawn along the canvas height. */
function grain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hue: number, light: number) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = `hsl(${hue} 52% ${light}%)`;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < w * 0.9; i++) {
    const px = x + rand() * w;
    const wob = (rand() - 0.5) * 14;
    g.strokeStyle = `hsl(${hue - 4 + rand() * 8} 55% ${light + (rand() - 0.55) * 14}% / ${0.15 + rand() * 0.45})`;
    g.lineWidth = 0.5 + rand() * 2.2;
    g.beginPath();
    g.moveTo(px, y);
    g.bezierCurveTo(px + wob, y + h * 0.33, px - wob, y + h * 0.66, px + wob * 0.4, y + h);
    g.stroke();
  }
  g.restore();
}

export function floorTexture() {
  const t = canvas(1024, 1024, (g) => {
    const plank = 1024 / 12;
    for (let i = 0; i < 12; i++) {
      let y = -rand() * 500;
      while (y < 1024) {
        const len = 300 + rand() * 500;
        grain(g, i * plank, y, plank, len, 17 + rand() * 6, 17 + rand() * 8);
        g.fillStyle = "rgb(10 4 2 / .75)";
        g.fillRect(i * plank, y, plank, 2);
        y += len;
      }
      g.fillStyle = "rgb(10 4 2 / .75)";
      g.fillRect(i * plank, 0, 2, 1024);
    }
  });
  t.repeat.set(20 / 8, 40 / 8);
  return t;
}

export function woodTexture() {
  return canvas(512, 512, (g) => grain(g, 0, 0, 512, 512, 18, 19));
}

/** Diagonal red, white and blue bands for the barber pole. */
export function poleTexture() {
  const t = canvas(256, 256, (g) => {
    const colors = ["#a92528", "#f2ead9", "#1f3f78", "#f2ead9"];
    for (let i = -8; i < 16; i++) {
      g.fillStyle = colors[((i % 4) + 4) % 4];
      g.beginPath();
      g.moveTo(0, i * 32);
      g.lineTo(256, i * 32 + 256);
      g.lineTo(256, i * 32 + 288);
      g.lineTo(0, i * 32 + 32);
      g.fill();
    }
  });
  t.repeat.set(1, 2);
  return t;
}

/** A framed print of plain barber tools. No faces, no lettering. */
export function printTexture(kind: number) {
  return canvas(192, 256, (g) => {
    g.fillStyle = "#e9dec6";
    g.fillRect(0, 0, 192, 256);
    g.strokeStyle = g.fillStyle = ["#6e1f22", "#1e140d", "#7a5a2a"][kind % 3];
    g.lineWidth = 7;
    g.lineCap = "round";
    g.strokeRect(14, 14, 164, 228);
    g.beginPath();
    if (kind % 3 === 0) {
      // scissors
      g.moveTo(64, 60);
      g.lineTo(122, 176);
      g.moveTo(128, 60);
      g.lineTo(70, 176);
      g.stroke();
      for (const x of [60, 132]) {
        g.beginPath();
        g.arc(x, 194, 19, 0, Math.PI * 2);
        g.stroke();
      }
    } else if (kind % 3 === 1) {
      // comb
      g.fillRect(52, 62, 26, 132);
      for (let y = 66; y < 194; y += 14) g.fillRect(78, y, 56, 6);
    } else {
      // razor
      g.moveTo(52, 80);
      g.lineTo(138, 164);
      g.lineTo(120, 190);
      g.stroke();
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(120, 190);
      g.lineTo(70, 190);
      g.stroke();
    }
  });
}

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);

export function materials() {
  const wood = woodTexture();
  return {
    floor: std({ map: floorTexture(), roughness: 0.38, metalness: 0 }),
    wood: std({ map: wood, roughness: 0.42 }),
    woodDark: std({ map: wood, color: "#8d7a70", roughness: 0.5 }),
    stone: std({ color: "#1a1512", roughness: 0.18, metalness: 0.15 }),
    wall: std({ color: "#33241c", roughness: 0.92 }),
    panel: std({ color: "#2a1b13", roughness: 0.6 }),
    plaster: std({ color: "#6e1f22", roughness: 0.9 }),
    ceiling: std({ color: "#1c130e", roughness: 1 }),
    leather: new THREE.MeshPhysicalMaterial({ color: "#14100f", roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
    oxblood: new THREE.MeshPhysicalMaterial({ color: "#64191d", roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    lacquer: new THREE.MeshPhysicalMaterial({ color: "#0b0909", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }),
    rubber: std({ color: "#171412", roughness: 0.85 }),
    chrome: std({ color: "#e8e4dc", roughness: 0.14, metalness: 1 }),
    brass: std({ color: "#c59a55", roughness: 0.28, metalness: 1 }),
    cloth: std({ color: "#efe8da", roughness: 1 }),
    paper: std({ color: "#d9ccb0", roughness: 0.9 }),
    bottle: std({ color: "#171310", roughness: 0.15, metalness: 0.2 }),
    amber: std({ color: "#8a4a16", roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 }),
    tonic: std({ color: "#1d5f8c", roughness: 0.08, transparent: true, opacity: 0.8 }),
    glass: std({ color: "#cfe0dd", roughness: 0.04, metalness: 0.4, transparent: true, opacity: 0.12, depthWrite: false }),
    bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd9a0").multiplyScalar(3) }),
    sky: new THREE.MeshBasicMaterial({ color: "#120b07" }),
  };
}
export type Materials = ReturnType<typeof materials>;

type V3 = [number, number, number];

export function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at);
  m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const rbox = (w: number, h: number, d: number, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r1: number, r2: number, h: number, seg = 32) => new THREE.CylinderGeometry(r1, r2, h, seg);
export const lathe = (profile: [number, number][], seg = 48) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const tube = (points: V3[], r: number, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", 0.2), 64, r, 12, closed);
