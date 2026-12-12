import * as T from "three";
import { block, rod, glow, mount } from "../field/models";
import { terrain, clamp } from "../field/physics";
import { poi, walls, got, here, lab, type Trip } from "./sim";
const ivory = 0xded6c8,
  steel = 0x414049,
  black = 0x21252d,
  gold = 0xf87121,
  mint = 0x96ded3;
function sign(
  g: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  text: string,
  reverse = false,
) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 112;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#20242b";
  ctx.fillRect(0, 0, 768, 112);
  ctx.fillStyle = "#ff863d";
  ctx.fillRect(0, 0, 16, 112);
  ctx.fillStyle = "#fff0d9";
  ctx.font = "bold 64px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 384, 79, 710);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, (w * 112) / 768),
    new T.MeshBasicMaterial({ map }),
  );
  mesh.rotation.y = reverse ? Math.PI : 0;
  mesh.position.set(x, y, z);
  g.add(mesh);
}
export function outpost(scene: T.Scene) {
  const bay = mount(scene, 0, 1.8, -294);
  block(bay, steel, 0, -1.6, -12, 24, 3.2, 24);
  block(bay, ivory, 0, 5, -12, 24.6, 0.5, 24.5, 0.2);
  for (const [x, z, w, d] of walls.slice(0, 7)) {
    block(bay, ivory, x, 2.4, 294 - z, w, 4.8, d);
    block(bay, gold, x, 2.85, 294 - z, w + 0.04, 0.45, d + 0.04);
    block(bay, steel, x, 0.42, 294 - z, w + 0.05, 0.84, d + 0.05);
  }
  for (let i = 0; i <= 24; i += 3) {
    for (const side of [-1, 1]) {
      block(bay, steel, side * 12, 2.4, -i, 0.85, 5, 0.33);
      block(bay, black, side * 11.7, 2.04, -i, 0.8, 2.7, 0.49);
      block(bay, ivory, side * 12, 4.8, -i, 1.2, 0.66, 0.54);
      glow(bay, mint, side * 1.68, 0.04, -i, 0.12, 0.05, 1.4);
    }
    block(bay, black, 0, 0.005, -i, 24, 0.01, 0.035);
    block(bay, steel, 0, 4.55, -i, 23.9, 0.42, 0.38);
    glow(bay, 0xffefd3, 0, 4.29, -i, 6, 0.08, 0.22);
  }
  for (const x of [-10, -7, -4, 4, 7, 10]) {
    block(bay, steel, x, 2, 0.26, 2.38, 1.44, 0.14, 0.06);
    block(bay, 0x192637, x, 2, 0.36, 2.14, 1.2, 0.08);
    block(bay, steel, x, 2.35, 0.42, 2.15, 0.075, 0.08);
    block(bay, ivory, x, 1, -23.5, 2.45, 2, 0.75, 0.08);
    block(bay, black, x, 1.4, -23.09, 2.32, 0.84, 0.1);
    for (let j = 0; j < 4; j++)
      glow(bay, mint, x - 0.9 + j * 0.21, 1.58, -23, 0.12, 0.06, 0.05);
  }
  for (const z of [0, -14]) {
    block(bay, steel, 0, 4, z, 4.6, 1.72, 0.86);
    for (const x of [-2, 2]) {
      block(bay, steel, x, 1.6, z, 0.39, 3.2, 0.84);
      glow(bay, mint, x, 1.6, z + 0.44, 0.1, 3, 0.08);
      glow(bay, mint, x, 1.6, z - 0.44, 0.1, 3, 0.08);
    }
    sign(
      bay,
      0,
      3.89,
      z + 0.45,
      4.4,
      z ? "03  /  ARCHIVE" : "白鹭站  /  EGRET",
    );
    sign(bay, 0, 3.89, z - 0.45, 4.4, "↓  EXIT    /    南门", true);
  }
  // Cable trays, ventilation panels and recessed storage along the bulkheads.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const pipe = rod(
        bay,
        i === 0 ? gold : 0x897f75,
        side * (3.72 + i * 0.3),
        4.14,
        -12,
        0.096,
        23.3,
        8,
      );
      pipe.rotation.x = Math.PI / 2;
    }
    for (const x of [3.5, 5.6, 7.7, 9.8]) {
      block(bay, steel, side * x, 1.52, -13.64, 1.95, 1.98, 0.14, 0.05);
      block(bay, 0xa59b8c, side * x, 1.55, -13.53, 1.76, 1.76, 0.1, 0.06);
      block(bay, black, side * x + 0.56, 1.4, -13.44, 0.12, 0.44, 0.07);
      for (let j = 0; j < 4; j++)
        block(
          bay,
          steel,
          side * x,
          2.21 - j * 0.105,
          -13.455,
          1.34,
          0.043,
          0.05,
        );
    }
    for (let j = 0; j < 20; j++)
      block(bay, 0xfdb174, side * 1.46, 0.025, -j * 1.16, 0.04, 0.035, 1.11);
  }
  const ramp = block(bay, steel, 0, -1.26, 3, 4.05, 0.15, 6.6);
  ramp.rotation.x = 0.414;
  for (let j = 0; j < 14; j++)
    block(bay, 0xb2a797, 0, -j * 0.18 + 0.04, j * 0.41, 4, 0.06, 0.09);
  for (const x of [-6, 6])
    for (const z of [-4, -10, -19]) {
      block(bay, 0x918c82, x, 0.018, z, 5.9, 0.025, 5.86);
    }
  sign(bay, -6, 3.64, -13.69, 5.8, "01   /   POWER");
  sign(bay, 6, 3.64, -13.69, 5.8, "02   /   WATCH");
  const mast = (g: T.Object3D, x: number, y: number, z: number) => {
    rod(g, steel, x, y + 4, z, 0.13, 8);
    for (let j = 0; j < 4; j++) rod(g, gold, x, y + j * 2, z, 0.15, 0.65);
    const dish = new T.Mesh(
      new T.SphereGeometry(2.65, 22, 10, 0, Math.PI * 2, 0, 1),
      new T.MeshStandardMaterial({ color: ivory, side: T.DoubleSide }),
    );
    dish.position.set(x, y + 7, z);
    dish.rotation.x = 2.25;
    g.add(dish);
    glow(g, mint, x, y + 8.2, z, 0.26, 0.26, 0.26);
  };
  mast(bay, -8, 5, -7);
  block(bay, ivory, 5, 5.8, -3, 9, 1.45, 4, 0.28);
  sign(bay, 5, 5.85, -0.98, 7, "ARES   /   LAB   04");
  const home = mount(scene, -16, terrain(-16, -12), 12);
  block(home, ivory, 0, 2, 0, 14, 6, 8, 0.9);
  block(home, gold, 0, 3, 0, 14.05, 0.48, 8.05);
  sign(home, 0, 2, -4.1, 9, "HAB  07   /   BASE", true);
  mast(home, 4, 5, 0);
  for (const x of [-7, 7])
    for (const z of [-6, 6]) {
      rod(scene, steel, x, terrain(x, z) + 1, -z, 0.13, 3);
      glow(scene, mint, x, terrain(x, z) + 2.5, -z, 0.16, 0.72, 0.16);
    }
  const solar = mount(scene, 53, terrain(53, 128), -128);
  for (const x of [-5, 0, 5]) {
    rod(solar, ivory, x, 1, 0, 0.24, 4);
    const plate = mount(solar, x, 3, 0);
    plate.rotation.x = -0.9;
    block(plate, ivory, 0, 0, 0, 4.9, 5.4, 0.25);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 4; i++)
        block(
          plate,
          0x243451,
          (i - 1.5) * 1.19,
          (j - 2) * 1.05,
          0.14,
          1.14,
          1,
          0.05,
        );
  }
  const wreck = mount(scene, -60, terrain(-60, 160), -160);
  wreck.rotation.z = -0.25;
  block(wreck, ivory, 0, 1.1, 0, 9, 4.3, 4.5, 1);
  block(wreck, black, -2, 1.6, 2.14, 3, 1.55, 0.42, 0.2);
  block(wreck, gold, 2, 1.2, 0, 1, 4.4, 4.58);
  for (const x of [-3, 0, 3]) rod(wreck, steel, x, 3.3, 0, 0.8, 1);
  sign(wreck, 1, 1.34, 2.35, 3, "MV  /  16");
  mast(scene, -65, terrain(-65, 270), -270);
  for (const side of [-1, 1])
    for (let j = 1; j < 19; j++) {
      const z = j * 15,
        x =
          (z < 48 || z > 227 ? 0 : 53 * Math.sin((Math.PI * (z - 48)) / 179)) +
          side * 6;
      const h = terrain(x, z);
      rod(scene, black, x, h + 0.6, -z, 0.08, 1.4, 6);
      glow(scene, mint, x, h + 1.39, -z, 0.105, 0.28, 0.105);
    }
}
export function interactive(scene: T.Scene) {
  const door = block(scene, steel, 0, 3.38, -308, 3.68, 3.18, 0.28);
  const stripe = glow(scene, gold, 0, 3.53, -307.84, 3.66, 0.16, 0.04);
  const units = (
    ["east", "west", "air", "ice", "log", "power", "core", "relay"] as const
  ).map((id) => {
    const [x, z] = poi[id],
      g = mount(scene, x, lab(x, z) ? 1.84 : terrain(x, z), -z);
    block(g, black, 0, 0.59, 0, 1.42, 1.33, 1, 0.14);
    block(g, ivory, 0, 0.85, 0, 1.48, 0.64, 1.08, 0.08);
    block(g, gold, 0, 0.78, 0, 1.5, 0.2, 1.12);
    if (id === "power" || id === "log") {
      block(g, steel, 0, 0.62, 0, 2.38, 1.24, 0.98, 0.07);
      block(g, ivory, 0, 1.27, 0, 2.49, 0.12, 1.38, 0.04);
      const screen = mount(g, 0, 1.78, -0.26);
      screen.rotation.x = -0.14;
      block(screen, black, 0, 0, 0, 1.92, 0.84, 0.12, 0.04);
      block(screen, 0x10303d, 0, 0, 0.066, 1.78, 0.72, 0.025);
      for (let j = 0; j < 11; j++) {
        const height =
          id === "log"
            ? 0.15 + Math.abs(Math.sin(j * 0.86)) * 0.35
            : 0.12 + 0.038 * j;
        glow(
          screen,
          j < 7 ? mint : gold,
          -0.73 + j * 0.145,
          -0.26 + height / 2,
          0.094,
          0.09,
          height,
          0.015,
        );
      }
      for (let j = 0; j < 6; j++)
        block(
          g,
          j < 4 ? black : gold,
          -0.87 + j * 0.34,
          1.366,
          0.34,
          0.22,
          0.09,
          0.26,
        );
    } else if (id === "air") {
      for (const x of [-0.5, 0, 0.5]) rod(g, ivory, x, 1.02, -0.49, 0.2, 1.92);
    } else if (id === "core") {
      block(g, black, 0, 0.34, 0, 2.8, 0.68, 1.32, 0.12);
      for (const x of [-1, 1])
        for (let j = 0; j < 3; j++)
          glow(g, mint, x, 0.78 + j * 0.16, 0, 0.34, 0.052, 0.55);
    }
    const light = glow(g, 0xffb345, 0, 1.33, 0, 1.18, 0.18, 0.78);
    const ring = new T.Mesh(
      new T.OctahedronGeometry(0.32),
      new T.MeshBasicMaterial({ color: 0xffb750, wireframe: true }),
    );
    g.add(ring);
    const tag = {
      log: "02 / WATCH",
      power: "01 / POWER",
      core: "03 / DATA",
      east: "SOLAR",
      west: "NAV",
      ice: "H₂O",
      air: "O₂",
      relay: "ECHO",
    }[id];
    sign(g, 0, 1, 0.58, 1.38, tag);
    return { id, light, ring };
  });
  const fog = scene.fog as T.FogExp2;
  const base = fog.density;
  const sand = new T.BufferGeometry(),
    a = new Float32Array(1200);
  sand.setAttribute("position", new T.BufferAttribute(a, 3));
  const cloud = new T.Points(
    sand,
    new T.PointsMaterial({
      color: 0xffdba0,
      size: 0.065,
      transparent: true,
      opacity: 0.65,
    }),
  );
  cloud.frustumCulled = false;
  scene.add(cloud);
  return (s: Trip, motion: boolean) => {
    door.visible = stripe.visible = !got(s, "power");
    for (const { id, light, ring } of units) {
      ring.visible = !got(s, id);
      light.material.color.setHex(ring.visible ? 0xffb345 : mint);
      ring.position.y =
        (id === "power" || id === "log" ? 2.76 : 2.2) +
        (motion ? 0.15 * Math.sin(s.seconds * 2) : 0);
      ring.rotation.y = motion ? s.seconds : 0;
    }
    const { x, z } = here(s),
      strength = clamp(s.storm / 25, 0, 1);
    fog.density = base + strength * 0.036;
    cloud.visible = strength > 0 && motion && !lab(x, z);
    if (cloud.visible) {
      cloud.position.set(x, terrain(x, z), -z);
      for (let i = 0; i < 400; i++) {
        a[i * 3] = ((i * 7.16 + s.storm * 19) % 30) - 15;
        a[i * 3 + 1] = (i * 3.138) % 12;
        a[i * 3 + 2] = ((i * 8.392) % 30) - 15;
      }
      sand.attributes.position.needsUpdate = true;
    }
  };
}
