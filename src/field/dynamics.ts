import * as T from "three";
import { clamp, cos, sin, terrain, wrap, type Car } from "./physics";

export const damp = (a: number, b: number, rate: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-dt * rate));
export function ride() {
  let last = -1,
    yaw = 0,
    heave = 0,
    velocity = 0,
    weight = 0,
    turn = 0,
    impact = 0,
    hits = 0;
  return (c: Car, enabled: boolean) => {
    const dt = clamp(c.elapsed - last, 0, 0.18);
    const reset =
      last < 0 ||
      last > c.elapsed ||
      Math.abs(wrap(c.yaw - yaw)) > 1 ||
      !enabled;
    const height = terrain(c.x, c.z);
    const force = dt ? clamp((c.v - velocity) / dt, -22, 10) : 0;
    yaw = reset ? c.yaw : wrap(yaw + wrap(c.yaw - yaw) * damp(0, 1, 6.8, dt));
    heave = reset ? height : damp(heave, height, 7.4, dt);
    weight = reset ? 0 : damp(weight, force, 8, dt);
    turn = reset ? 0 : damp(turn, c.steer * clamp(c.v / 12, -1, 1), 6, dt);
    impact = reset ? 0 : c.hits !== hits ? 1 : damp(impact, 0, 9, dt);
    velocity = c.v;
    last = c.elapsed;
    hits = c.hits;
    return { yaw, heave, weight, turn, impact, dt };
  };
}

function fadeTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const ctx = cv.getContext("2d")!,
    r = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#fff");
  r.addColorStop(0.45, "#ffffff80");
  r.addColorStop(1, "#ffffff00");
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(cv);
}
export function wake(scene: T.Scene) {
  const fade = fadeTexture();
  const shadow = new T.Mesh(
    new T.PlaneGeometry(5.7, 8.3),
    new T.MeshBasicMaterial({
      map: fade,
      color: 0x160e0a,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
    }),
  );
  shadow.geometry.rotateX(-Math.PI / 2);
  scene.add(shadow);
  // Each wheel deposits dust in world space, so the wake stays behind on a bend.
  const n = 86,
    capacity = 500;
  const puffs = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      color: 0xe2ad82,
      map: fade,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
    }),
    n,
  );
  const track = new T.InstancedMesh(
    new T.PlaneGeometry(0.54, 0.14),
    new T.MeshBasicMaterial({
      color: 0x31160d,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
    capacity,
  );
  track.geometry.rotateX(-Math.PI / 2);
  track.frustumCulled = puffs.frustumCulled = false;
  track.count = puffs.count = 0;
  scene.add(track, puffs);
  const stream = Array.from({ length: n }, () => ({
    x: 0,
    y: 0,
    z: 0,
    t: -99,
    v: 0,
  }));
  let stamp = 0,
    particle = 0,
    roll = 0,
    last = -1,
    oldX = 0,
    oldZ = 0,
    oldYaw = 0,
    carry = 0;
  const tmp = new T.Object3D();
  return (
    c: Car,
    camera: T.Camera,
    animate: boolean,
    pitch: number,
    bank: number,
  ) => {
    const { x, z, elapsed: t, yaw, v } = c,
      h = terrain(x, z);
    shadow.position.set(x, h + 0.095, -z);
    shadow.rotation.set(pitch, -yaw, bank, "YXZ");
    const len = Math.hypot(x - oldX, z - oldZ);
    if (last < 0 || last > t || len > 5) {
      track.count = stamp = particle = 0;
      stream.forEach((p) => (p.t = -99));
      roll = c.roll;
    } else if (len > 0.001) {
      const step = 0.28,
        travel = Math.abs(c.roll - roll) * 0.63;
      for (let d = step; d <= travel; d += step) {
        const f = d / travel,
          a = oldYaw + wrap(yaw - oldYaw) * f;
        for (const side of [-1, 1]) {
          const u =
            oldX + (x - oldX) * f + side * 1.24 * cos(a) - 1.65 * sin(a);
          const w =
            oldZ + (z - oldZ) * f - side * 1.24 * sin(a) - 1.65 * cos(a);
          tmp.position.set(u, terrain(u, w) + 0.052, -w);
          tmp.rotation.set(pitch, -a, bank, "YXZ");
          tmp.scale.setScalar(1);
          tmp.updateMatrix();
          track.setMatrixAt(stamp++ % capacity, tmp.matrix);
        }
      }
      track.count = Math.min(stamp, capacity);
      track.instanceMatrix.needsUpdate = true;
      roll = c.roll - (Math.sign(v) * (travel % step)) / 0.63;
      if (animate && Math.abs(v) > 1.3) {
        carry += len * 3.4;
        while (carry >= 1) {
          carry--;
          const p = stream[particle % n],
            side = particle++ % 2 ? 1 : -1;
          p.x = x + side * 1.26 * cos(yaw) - 1.85 * sin(yaw);
          p.z = z - side * 1.26 * sin(yaw) - 1.85 * cos(yaw);
          p.y = terrain(p.x, p.z) + 0.16;
          p.t = t;
          p.v = Math.abs(v);
        }
      }
    }
    last = t;
    oldX = x;
    oldZ = z;
    oldYaw = yaw;
    puffs.count = 0;
    for (let i = 0; i < n; i++) {
      const p = stream[i],
        age = (t - p.t) / 1.24;
      if (age < 0 || age > 1) continue;
      tmp.position.set(
        p.x + age * (sin(i * 31) * 1.8 + 0.55),
        p.y + age * (0.35 + 0.05 * p.v),
        -p.z + age * cos(i * 17),
      );
      tmp.quaternion.copy(camera.quaternion);
      tmp.scale.setScalar(
        (0.46 + age * 5.4) * (1 - age) * Math.min(1, p.v / 9),
      );
      tmp.updateMatrix();
      puffs.setMatrixAt(puffs.count++, tmp.matrix);
    }
    puffs.instanceMatrix.needsUpdate = true;
  };
}
