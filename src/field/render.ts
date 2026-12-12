import { interactive } from "../traverse/base";
import { lab, blocked, type Trip } from "../traverse/sim";
import * as T from "three";
import { world } from "./land";
import { rover, astronaut } from "./models";
import { cos, sin, terrain, clamp, type Runner, type Car } from "./physics";

export function display(
  canvas: HTMLCanvasElement,
  ridge: boolean,
  night: boolean,
  dust: boolean,
  motion: boolean,
  explore = false,
) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl) throw Error("WebGL2 unavailable");
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const lite =
    !!info &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const renderer = new T.WebGLRenderer({ canvas, context: gl });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = lite ? T.BasicShadowMap : T.PCFShadowMap;
  const { scene, beacons, samples, light } = world(
    ridge,
    night,
    dust,
    lite,
    explore,
  );
  const update = explore ? interactive(scene) : null;
  const camera = new T.PerspectiveCamera(55, 1, 0.15, 940);
  const car = ridge ? null : rover(scene),
    person = ridge ? astronaut(scene) : null;
  const pilot = new T.Vector3();
  let aspect = 0;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w < 1 || h < 1) return;
    aspect = w / h;
    const scale = Math.min(
      1.5,
      devicePixelRatio,
      Math.sqrt((lite ? 270000 : 1800000) / (w * h)),
    );
    renderer.setSize(w * scale, h * scale, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const particles = new Float32Array(150);
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(particles, 3);
  geo.setAttribute("position", pos);
  const plume = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.21,
      color: 0xf5bb82,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  plume.frustumCulled = false;
  scene.add(plume);
  function draw(c: Car, r: Runner, view: number, trip?: Trip) {
    if (!aspect) return;
    if (car) {
      const { x, z, yaw, v } = c;
      const dx = sin(yaw),
        dz = cos(yaw),
        h = terrain(x, z);
      const sample = (u: number, w: number) =>
        terrain(x + u * dz + w * dx, z - u * dx + w * dz);
      const pitch = Math.atan((sample(0, 1.65) - sample(0, -1.65)) / 3.3);
      const tilt = Math.atan((sample(1.24, 0) - sample(-1.24, 0)) / 2.48);
      car.root.position.set(x, h, -z);
      car.root.rotation.set(pitch, -yaw, tilt, "YXZ");
      car.frame.rotation.z = motion ? c.steer * clamp(v / 350, -0.05, 0.05) : 0;
      car.forks.forEach((f, i) => {
        f.rotation.y =
          (i % 3 === 0 ? -1 : i % 3 === 2 ? 0.31 : 0) * c.steer * 0.4;
        f.position.y =
          0.64 +
          clamp(
            sample(f.position.x, -f.position.z) -
              h +
              f.position.z * pitch -
              f.position.x * tilt,
            -0.12,
            0.12,
          );
        car.wheels[i].rotation.x = -c.roll;
      });
      beacons.forEach((b, i) => {
        if (c.found & (1 << (i >> 1))) b.material.color.setHex(0x75f6ce);
      });
      const chase = view === 0,
        far = view === 1;
      let boom = chase ? 11.7 : far ? 18 : -2.7;
      if (trip && !trip.foot)
        for (let d = 3; d <= boom; d++) {
          if (blocked(trip, x - dx * d, z - dz * d, true)) {
            boom = Math.max(2.9, d - 1);
            break;
          }
        }
      const cx = x - dx * boom,
        cz = z - dz * boom;
      camera.position.set(
        cx,
        Math.max(terrain(cx, cz) + 1.1, h + (chase ? 5.9 : far ? 10 : 2.4)),
        -cz,
      );
      const ahead = far ? 11 : chase ? 6 : 23;
      camera.lookAt(
        x + dx * ahead,
        0.48 * h + 0.52 * sample(0, ahead) + (far ? 1.3 : chase ? 0.68 : 0.96),
        -z - dz * ahead,
      );
      light(x, h, -z);
      plume.visible = motion && Math.abs(v) > 2 && view !== 2;
      if (plume.visible) {
        for (let i = 0; i < 50; i++) {
          const t = (c.elapsed * 1.7 + i * 0.638) % 1,
            u = (i % 2 ? 1 : -1) * (1.18 + t * cos(i)),
            w = -(2 + t * v * 0.47);
          const a = x + u * dz + w * dx,
            b = z - u * dx + w * dz;
          pos.setXYZ(
            i,
            a,
            terrain(a, b) + 0.13 + t * (1 + sin(i * 53)) * 0.64,
            -b,
          );
        }
        pos.needsUpdate = true;
      }
    }
    if (person) {
      plume.visible = false;
      const { x, y, v, vy } = r;
      const air = r.ground === -1;
      person.root.position.set(x, y, 0);
      if (Math.abs(v) > 0.05) person.root.rotation.y = v < 0 ? Math.PI : 0;
      const stride = x * 2.34,
        amp = Math.abs(v) / 6.6;
      person.body.position.y =
        0.878 + (air ? 0 : 0.055 * Math.abs(sin(stride)) * amp);
      person.body.rotation.z = air ? -0.12 : -0.13 * amp;
      for (const { side, hip, knee, elbow, shoulder } of person.limbs) {
        const swing = sin(stride) * amp * side;
        hip.rotation.z = air ? 0.34 + side * 0.58 : 0.16 + 0.7 * swing;
        knee.rotation.z = air
          ? -0.84
          : -0.17 - 0.89 * Math.max(0, side * cos(stride)) * amp;
        shoulder.rotation.z = air ? 1.1 - side * 0.67 : -0.35 - 0.75 * swing;
        elbow.rotation.z = air ? 0.43 : 0.72 + amp * 0.37;
      }
      beacons.forEach((b, i) => {
        if (r.checkpoint > i * 3) b.material.color.setHex(0x72efc4);
      });
      samples.forEach((p, i) => {
        p.visible = !(r.found & (1 << i));
        p.rotation.y = motion ? 0.52 * sin(r.elapsed * 2) : 0;
      });
      const d = clamp(18 / aspect, 10, 28);
      const floor = Math.max(-0.25, Math.min(5, x * 0.043));
      pilot.set(x + Math.min(4.5, aspect * 3), floor + 2.2, 0);
      camera.position.set(pilot.x, pilot.y + 1.55, d);
      camera.lookAt(pilot);
      light(x, y, 0);
      if (!r.boost && air && vy > 0) {
        plume.visible = true;
        plume.material.color.setHex(0xb5edff);
        for (let i = 0; i < 50; i++) {
          const t = (r.elapsed * 3 + i * 0.234) % 1;
          pos.setXYZ(
            i,
            x - 0.34 + sin(i) * t * 0.21,
            y + 0.93 - t * 1.4,
            cos(i) * t * 0.19,
          );
        }
        pos.needsUpdate = true;
      }
    }
    if (trip && update) {
      update(trip, motion);
      if (trip.foot) {
        const { x, z, yaw, pitch } = trip;
        const h = lab(x, z)
          ? 1.84
          : Math.abs(x) < 2.1 && z > 288 && z < 294
            ? Math.max(terrain(x, z), 1.84 - (294 - z) * 0.44)
            : terrain(x, z);
        camera.position.set(x, h + 1.68, -z);
        camera.rotation.set(pitch, -yaw, 0, "YXZ");
        light(x, h, -z);
        plume.visible = false;
      }
    }
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      observer.disconnect();
      scene.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.Points) {
          m.geometry.dispose();
          const mat = m.material;
          mat.map?.dispose();
          mat.dispose();
          if (m instanceof T.InstancedMesh) m.dispose();
        }
        if (m instanceof T.DirectionalLight) m.shadow.dispose();
      });
      renderer.dispose();
    },
  };
}
