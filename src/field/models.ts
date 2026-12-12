import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const white = 0xe9e1cd,
  orange = 0xe46920,
  rubber = 0x29272a,
  steel = 0x867b6b,
  glass = 0x293641;
export function mount(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function solid(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
) {
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color,
      roughness: color === glass ? 0.17 : 0.78,
      metalness: color === steel ? 0.52 : 0.08,
    }),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function block(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  return solid(
    p,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    c,
    x,
    y,
    z,
  );
}
export function rod(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  n = 16,
) {
  return solid(p, new T.CylinderGeometry(r, r, h, n), c, x, y, z);
}
export function orb(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = solid(p, new T.SphereGeometry(1, 20, 14), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function glow(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = new T.Mesh(
    new T.BoxGeometry(w, h, d),
    new T.MeshBasicMaterial({ color: c }),
  );
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
export function rover(parent: T.Object3D) {
  const root = mount(parent),
    frame = mount(root);
  const stops = [];
  const wheels: T.Group[] = [],
    forks: T.Group[] = [];
  block(frame, rubber, 0, 0.9, 0, 2.2, 0.46, 4.65, 0.15);
  block(frame, white, 0, 1.91, 0, 2.35, 1.77, 4.83, 0.47);
  block(frame, orange, 0, 1.82, 0, 2.38, 0.18, 4.85, 0.085);
  block(frame, glass, 0, 2.18, -1.72, 2.39, 0.85, 1.56, 0.26);
  block(frame, white, 0, 2.66, -1.6, 2.22, 0.14, 1.24, 0.07);
  block(frame, steel, 0, 2.67, 0, 2.02, 0.22, 0.9, 0.08);
  block(frame, white, 0, 2.82, 0, 2.24, 0.14, 1.04, 0.06);
  for (let i = 0; i < 5; i++)
    block(frame, glass, (i - 2) * 0.43, 2.896, 0, 0.405, 0.018, 0.94);
  for (const side of [-1, 1]) {
    block(frame, steel, side * 1.14, 1.48, 0, 0.18, 0.14, 4.36, 0.05);
    block(frame, rubber, side * 1.186, 2.2, 0.24, 0.05, 0.58, 0.94, 0.025);
    block(frame, white, side * 1.194, 2.2, 0.24, 0.05, 0.48, 0.83, 0.025);
    block(frame, rubber, side * 0.78, 1.92, 2.3, 0.47, 1.24, 0.45, 0.1);
    block(frame, white, side * 0.78, 1.96, 2.37, 0.42, 1.12, 0.43, 0.08);
    for (let i = 0; i < 5; i++)
      block(
        frame,
        rubber,
        side * 0.78,
        2.11 + i * 0.064,
        2.598,
        0.32,
        0.039,
        0.02,
      );
    block(frame, orange, side * 0.78, 1.83, 2.59, 0.42, 0.15, 0.04);
    stops.push(
      glow(frame, 0xff4125, side * 0.78, 1.53, 2.6, 0.35, 0.088, 0.04),
    );
    block(frame, rubber, side * 0.99, 2.36, 1.28, 0.085, 0.88, 1.76);
    for (const z of [0.74, 1.8])
      rod(frame, steel, side * 1.04, 2.84, z, 0.037, 0.34);
    rod(frame, steel, side * 1.04, 3, 1.27, 0.04, 1.46).rotation.x =
      Math.PI / 2;
    block(frame, steel, side * 0.48, 2.82, 1.52, 0.76, 0.21, 1.02, 0.04);
    for (let i = 0; i < 6; i++)
      block(
        frame,
        rubber,
        side * 0.48,
        2.93,
        1.16 + i * 0.14,
        0.62,
        0.024,
        0.055,
      );
    block(frame, rubber, side * 1.27, 1.41, 1.66, 0.64, 0.067, 1.26);
    for (let j = 0; j < 3; j++)
      block(
        frame,
        steel,
        side * 1.18,
        1.08,
        2.13,
        0.054,
        0.58,
        0.045,
      ).rotation.z = 0.45 * side * (j - 1);

    glow(frame, 0xffefd2, side * 0.77, 1.42, -2.35, 0.37, 0.16, 0.12);
    for (const z of [-1.65, 0, 1.65]) {
      const fork = mount(root, side * 1.24, 0.64, z);
      const wheel = mount(fork);
      forks.push(fork);
      wheels.push(wheel);
      rod(wheel, rubber, 0, 0, 0, 0.62, 0.54, 24).rotation.z = Math.PI / 2;
      rod(wheel, steel, 0.28 * side, 0, 0, 0.375, 0.04).rotation.z =
        Math.PI / 2;
      rod(wheel, rubber, 0.31 * side, 0, 0, 0.29, 0.04).rotation.z =
        Math.PI / 2;
      rod(wheel, white, 0.34 * side, 0, 0, 0.19, 0.06).rotation.z = Math.PI / 2;
      const tread = new T.InstancedMesh(
        new T.BoxGeometry(0.57, 0.055, 0.105),
        new T.MeshLambertMaterial({ color: 0x3b3633 }),
        20,
      );
      for (let i = 0; i < 20; i++)
        tread.setMatrixAt(
          i,
          new T.Matrix4()
            .makeRotationX((i * Math.PI) / 10)
            .multiply(new T.Matrix4().makeTranslation(0, 0.62, 0)),
        );
      wheel.add(tread);
      block(frame, white, side * 1.29, 1.35, z, 0.62, 0.103, 1.24, 0.04);
    }
  }
  block(frame, steel, 0, 1.91, 2.406, 1.04, 1.57, 0.17, 0.08);
  block(frame, white, 0, 1.91, 2.46, 0.92, 1.44, 0.19, 0.09);
  block(frame, rubber, 0, 2.1, 2.58, 0.71, 0.49, 0.08, 0.04);
  block(frame, glass, 0, 2.1, 2.61, 0.62, 0.41, 0.07, 0.033);
  block(frame, orange, 0, 1.76, 2.56, 0.89, 0.125, 0.035);
  block(frame, rubber, 0, 1.43, 2.569, 0.39, 0.075, 0.1);
  block(frame, steel, 0, 0.94, 2.49, 2.15, 0.18, 0.33, 0.06);
  for (let i = 0; i < 3; i++)
    block(frame, steel, 0, 1.18 - i * 0.2, 2.6 + i * 0.1, 1, 0.055, 0.22);
  rod(frame, rubber, -0.84, 3.13, 1.47, 0.025, 1.25);
  rod(frame, orange, -0.84, 3.76, 1.47, 0.04, 0.14);
  rod(frame, steel, 0.7, 2.86, 1.36, 0.07, 0.41);
  const dish = orb(frame, white, 0.7, 3.1, 1.36, 0.45, 0.095, 0.45);
  dish.rotation.x = 0.64;
  glow(frame, 0xffb844, 0, 2.85, -1.3, 0.4, 0.11, 0.17);
  const stencil = document.createElement("canvas");
  stencil.width = 256;
  stencil.height = 64;
  const ink = stencil.getContext("2d")!;
  ink.fillStyle = "#29272a";
  ink.fillRect(0, 0, 256, 64);
  ink.fillStyle = "#f5ecdb";
  ink.font = "bold 42px monospace";
  ink.fillText("MRV · 02", 25, 47);
  const badge = new T.CanvasTexture(stencil);
  badge.colorSpace = T.SRGBColorSpace;
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.83, 0.208),
    new T.MeshBasicMaterial({ map: badge }),
  );
  plate.position.set(0, 2.51, 2.59);
  frame.add(plate);
  for (const side of [-1, 1]) {
    rod(frame, steel, side * 0.49, 1.95, 2.595, 0.031, 1.4);
    for (const y of [1.33, 1.78, 2.44])
      block(frame, rubber, side * 0.49, y, 2.6, 0.07, 0.063, 0.09);
  }
  root.traverse((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  return { root, frame, wheels, forks, stops };
}
export function astronaut(parent: T.Object3D) {
  const root = mount(parent),
    body = mount(root, 0, 0.87);
  block(body, white, 0, 0.31, 0, 0.43, 0.61, 0.49, 0.14);
  block(body, rubber, 0, 0.09, 0, 0.45, 0.1, 0.51, 0.045);
  block(body, steel, -0.27, 0.36, 0, 0.23, 0.64, 0.45, 0.075);
  block(body, white, -0.32, 0.36, 0, 0.19, 0.56, 0.43, 0.06);
  block(body, orange, -0.344, 0.38, 0, 0.16, 0.095, 0.44, 0.03);
  rod(body, rubber, 0, 0.607, 0, 0.211, 0.108);
  orb(body, white, 0.03, 0.849, 0, 0.265, 0.273, 0.262);
  orb(body, glass, 0.15, 0.85, 0, 0.21, 0.208, 0.255);
  const limbs = [-1, 1].map((side) => {
    rod(body, steel, -0.044, 0.845, side * 0.257, 0.072, 0.04).rotation.x =
      Math.PI / 2;
    const hip = mount(body, 0, 0.02, side * 0.129);
    block(hip, white, 0, -0.2, 0, 0.232, 0.435, 0.213, 0.088);
    const knee = mount(hip, 0, -0.4, 0);
    orb(knee, rubber, 0, 0, 0, 0.116, 0.11, 0.11);
    block(knee, white, 0, -0.196, 0, 0.205, 0.33, 0.205, 0.08);
    block(knee, orange, 0, -0.25, 0, 0.21, 0.059, 0.211);
    block(knee, rubber, 0.045, -0.401, 0, 0.326, 0.165, 0.237, 0.057);
    const shoulder = mount(body, 0, 0.51, side * 0.316);
    block(shoulder, white, 0, -0.111, 0, 0.203, 0.355, 0.204, 0.09);
    block(shoulder, orange, 0, -0.1, 0, 0.21, 0.076, 0.211, 0.036);
    const elbow = mount(shoulder, 0, -0.276, 0);
    block(elbow, white, 0, -0.137, 0, 0.174, 0.308, 0.182, 0.065);
    orb(elbow, rubber, 0, -0.334, 0, 0.095, 0.12, 0.095);
    return { side, hip, knee, shoulder, elbow };
  });
  root.traverse((m) => {
    m.castShadow = true;
  });
  return { root, body, limbs };
}
