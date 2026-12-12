import { ride, wake, damp } from "./dynamics";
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
    antialias: !/HeadlessChrome/.test(navigator.userAgent),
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
  const follow = ride(),
    trail = car ? wake(scene) : null;
  let step = 0,
    strideSpeed = 0,
    px = 0,
    pz = 0,
    lastWalk = -1,
    eye = 0,
    arm = 0,
    prevView = -1;
  function lens(fov: number) {
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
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
      Math.sqrt((lite ? 360000 : 1800000) / (w * h)),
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
      const dyn = follow(c, motion),
        speed = motion ? Math.min(1, Math.abs(v) / 19) : 0;
      car.frame.rotation.z = dyn.turn * 0.062;
      car.frame.rotation.x = dyn.weight * 0.0035;
      car.frame.position.y =
        clamp((dyn.heave - h) * 0.28, -0.095, 0.095) +
        speed * 0.019 * sin(c.roll * 2.7);
      for (const lamp of car.stops)
        lamp.material.color.setHex(dyn.weight < -5 ? 0xffc1a2 : 0xea4326);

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
      const angle = view === 2 ? yaw : dyn.yaw - dyn.turn * 0.13;
      const ax = sin(angle),
        az = cos(angle);
      let boom = chase ? 10.85 + speed * 1.1 : far ? 18 : -2.7;
      if (trip && !trip.foot)
        for (let d = 3; d <= boom; d++) {
          if (blocked(trip, x - ax * d, z - az * d, true)) {
            boom = Math.max(3, d - 1);
            break;
          }
        }
      arm =
        !motion || prevView !== view || boom < arm
          ? boom
          : damp(arm, boom, 4, dyn.dt);
      prevView = trip?.foot ? -1 : view;
      const cx = x - ax * arm,
        cz = z - az * arm;
      const shudder = dyn.impact * sin(c.elapsed * 55) * 0.125;
      lens((chase ? 56 : far ? 55 : 69) + speed * 7);
      camera.position.set(
        cx,
        Math.max(
          terrain(cx, cz) + 1.15,
          dyn.heave + (chase ? 4.23 + speed * 0.65 : far ? 10 : 2.36) + shudder,
        ),
        -cz,
      );
      const ahead = far ? 11 : chase ? 7 : 23;
      camera.lookAt(
        x + dx * ahead,
        dyn.heave * 0.6 +
          sample(0, ahead) * 0.4 +
          (far ? 1.3 : chase ? 0.88 : 1.22),
        -z - dz * ahead,
      );
      camera.rotateZ(-dyn.turn * 0.024 + shudder * 0.09);
      light(x, h, -z);
      trail?.(c, camera, motion, pitch, tilt);
      plume.visible = false;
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
      if (motion) {
        lens(55 + Math.abs(v) * 0.48);
        camera.rotateZ(-clamp(vy, -6, 6) * 0.002);
      }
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
        const dt = trip.seconds - lastWalk,
          travel = Math.hypot(x - px, z - pz);
        if (lastWalk < 0 || dt < 0 || dt > 0.22 || travel > 1.5 || !motion) {
          eye = h;
          strideSpeed = step = 0;
        } else if (dt > 0) {
          step += travel * 3.23;
          strideSpeed = damp(
            strideSpeed,
            Math.min(1, travel / (dt * 5)),
            11,
            dt,
          );
          eye = damp(eye, h, 16, dt);
        }
        const sway = sin(step) * 0.033 * strideSpeed;
        lens(71 + strideSpeed * 3);
        camera.position.set(
          x + sway * cos(yaw),
          eye + 1.68 + 0.034 * strideSpeed * sin(step * 2),
          -z + sway * sin(yaw),
        );
        camera.rotation.set(pitch, -yaw, -sway * 0.24, "YXZ");
        lastWalk = trip.seconds;
        px = x;
        pz = z;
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
