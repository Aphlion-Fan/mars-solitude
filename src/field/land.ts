import { sediment, weathered } from "./surface";
import { outpost } from "../traverse/base";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  terrain,
  ledges,
  hazards,
  saves,
  stations,
  pickups,
  sin,
  cos,
  dist,
} from "./physics";
import { mount, block, rod, glow } from "./models";
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function world(
  ridge: boolean,
  night: boolean,
  dust: boolean,
  lite: boolean,
  explore = false,
) {
  const scene = new T.Scene(),
    rand = random(940);
  const horizon = night ? 0x836970 : dust ? 0xd98b55 : 0xe1b28a;
  scene.fog = new T.FogExp2(horizon, dust ? 0.009 : ridge ? 0.0054 : 0.00395);
  const dome = new T.Mesh(
    new T.SphereGeometry(780, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color(night ? 0x141724 : 0x473f44) },
        edge: { value: new T.Color(horizon) },
        light: { value: night ? 0 : 1 },
      },
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 ray;uniform vec3 zenith,edge;uniform float light;
 void main(){vec3 d=normalize(ray);float s=max(0.,dot(d,normalize(vec3(.38,.185,-1.))));
 vec3 col=mix(edge,zenith,pow(max(0.,d.y),.39));
 col+=light*vec3(1.,.83,.58)*(.32*pow(s,14.)+.48*pow(s,210.)+1.1*smoothstep(.9998,.99987,s));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(dome);
  const sun = new T.DirectionalLight(0xffdfbc, night ? 0.62 : 3.16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 512 : 2048, lite ? 512 : 2048);
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 1,
    far: 100,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00035;
  scene.add(
    sun,
    sun.target,
    new T.HemisphereLight(
      night ? 0xbecfff : 0xc1d1ea,
      0x845d51,
      night ? 1.03 : 1.32,
    ),
  );
  const map = sediment();
  if (lite) map.anisotropy = 1;
  const stone = weathered(map);
  const batch: T.BufferGeometry[] = [];
  // Weathered sandstone with stepped strata and independently fractured silhouettes.
  function mesa(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    shade: number,
  ) {
    const n = lite ? 9 : 19,
      verts: number[] = [],
      cols: number[] = [],
      uv: number[] = [],
      faces: number[] = [];
    const edge = Array.from({ length: n }, () => 0.73 + rand() * 0.48);
    const rings = [
      [0, 1.4],
      [0.33, 1],
      [0.36, 0.87],
      [0.58, 0.82],
      [0.6, 0.89],
      [0.73, 0.8],
      [0.92, 0.78],
      [1, 0.69],
      [1, 0],
    ];
    const base = new T.Color(shade);
    for (const [j, [dy, w]] of rings.entries()) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          rad =
            r *
            w *
            (r > 8 ? 1.18 - 0.48 * dy : 1.12 - 0.28 * dy) *
            edge[i] *
            (0.92 + rand() * 0.16);
        const px = cos(a) * rad,
          pz = sin(a) * rad;
        verts.push(
          x + px,
          y +
            h *
              dy *
              (w === 0
                ? 1
                : 1 +
                  (0.35 + 0.18 * sin(x)) * (edge[i] - 1) +
                  0.08 * cos(a * 3 + z)),
          z + pz,
        );
        const col = base
          .clone()
          .multiplyScalar(
            (0.78 + rand() * 0.28) *
              (j === 1 || j === 4 ? 0.64 : j >= 7 ? 1.3 : 1),
          );
        cols.push(col.r, col.g, col.b);
        uv.push((px + pz) * 0.21, dy * h * 0.21);
        if (j) {
          const k = j * n + i,
            l = j * n + ((i + 1) % n);
          faces.push(k - n, k, l, l, l - n, k - n);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(faces);
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    batch.push(flat);
  }
  for (let i = 0; i < (lite ? 38 : 67); i++) {
    const a = i * 2.4,
      r = 205 + rand() * 220;
    let x = sin(a) * r,
      z = cos(a) * r - 148;
    if (ridge) {
      x = rand() * 500 - 180;
      z = -120 - rand() * 220;
    } else if (Math.abs(z + 148) < 225 && Math.abs(x) < 170) continue;
    mesa(
      x,
      -18,
      z,
      15 + rand() * 52,
      ridge ? 18 + rand() ** 2 * 44 : 23 + rand() ** 2 * 69,
      0x945c47,
    );
  }
  if (!ridge) {
    for (let i = 0; i < 40; i++) {
      const x = (i % 2 ? -1 : 1) * (157 + rand() * 25);
      mesa(x, -5, -i * 11 + 60, 8 + rand() * 20, 11 + rand() * 30, 0x995e46);
    }
    for (const [x, z, r] of hazards)
      mesa(x, terrain(x, z) - 1, -z, r * 0.84, r * 0.82 + 1, 0x8c4934);
    // Longer escarpment beyond the basin, with distinct ridgeline frequencies.
    for (let i = 0; i < 68; i += lite ? 2 : 1) {
      const a = i * 0.093,
        r = 270 + rand() * 43;
      mesa(
        Math.sin(a) * r,
        -15,
        -148 + Math.cos(a) * r,
        36 + rand() * 27,
        34 + rand() * 26 + 21 * Math.cos(a * 7) + 9 * Math.sin(a * 23),
        0x77463c,
      );
    }
    const ground = new T.PlaneGeometry(
      460,
      550,
      lite ? 108 : 245,
      lite ? 138 : 271,
    );
    ground.rotateX(-Math.PI / 2);
    ground.translate(0, 0, -150);
    const pos = ground.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = -pos.getZ(i),
        h = terrain(x, z);
      pos.setY(i, Math.min(10, h));
      const v = 0.74 + 0.17 * sin(x * 0.14 + cos(z * 0.05) * 2) + rand() * 0.15;
      const cover = hazards.reduce(
        (f, p) =>
          Math.min(f, Math.max(0.36, (dist(x, z, p) / p[2] - 0.67) * 1.85)),
        1,
      );
      const col = new T.Color(0xb77756).multiplyScalar(v * cover);
      colors.push(col.r, col.g, col.b);
      ground.attributes.uv.setXY(i, x * 0.22, z * 0.22);
    }
    ground.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    ground.computeVertexNormals();
    const soil = new T.Mesh(ground, stone);
    soil.receiveShadow = true;
    scene.add(soil);
    // Compression marks curve around outcrops between the navigation stations.
    for (const sign of [-1, 1]) {
      const pts = [],
        indices = [];
      for (let i = 0; i <= 740; i++) {
        const z = i * 0.5 - 35;
        const path =
          z < 48 || z > 227 ? 0 : 53 * sin((Math.PI * (z - 48)) / 179);
        for (const v of [-1, 1]) {
          const x = path + sign * 1.17 + v * 0.23;
          pts.push(x, terrain(x, z) + 0.09, -z);
        }
        if (i) {
          const k = i * 2;
          indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
      g.setIndex(indices);
      scene.add(
        new T.Mesh(
          g,
          new T.MeshBasicMaterial({
            color: 0x733e28,
            transparent: true,
            opacity: 0.19,
            side: T.DoubleSide,
          }),
        ),
      );
    }
  } else {
    for (const [a, b, y] of ledges) {
      const w = b - a;
      block(
        scene,
        0x834832,
        (a + b) / 2,
        y - 5.1,
        0,
        w,
        10,
        3.5,
        0.2,
      ).receiveShadow = true;
      for (let i = 0; i < w; i++)
        mesa(a + i, -10, -1.5, 0.77, 10 + y - rand() * 0.5, 0x9b4e33);
      block(
        scene,
        0xce804d,
        (a + b) / 2,
        y - 0.15,
        0,
        w,
        0.3,
        3.7,
        0.07,
      ).receiveShadow = true;
      for (const x of [a + 0.22, b - 0.22])
        glow(scene, 0xffc45b, x, y - 0.12, 0, 0.26, 0.21, 3.74);
      for (let i = 0; i < 5; i++)
        block(
          scene,
          0x5b3426,
          (a + b) / 2,
          y - 1 - rand() * 5,
          1.76,
          w * (0.6 + rand() * 0.38),
          rand() * 0.21 + 0.05,
          0.045,
        );
    }
    for (let i = 0; i < 17; i++)
      mesa(
        rand() * 215 - 44,
        -24,
        -28 - rand() * 36,
        5 + rand() * 7,
        13 + rand() * 15,
        0xa2583d,
      );
  }
  // Fractured shoulders emphasize the safe tops of the foreground pillars.
  if (ridge)
    for (const [a, b, h] of ledges) {
      for (let i = 0; i < b - a; i += 1.25)
        mesa(a + i + 0.4, h - 8, 1.36, 0.66, 7.3 - rand() * 2.8, 0x90462a);
    }
  // Lateral scree and fractured blocks break up the lip of each outcrop.
  if (!ridge)
    for (const [x, z, r] of hazards) {
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          d = r * (0.55 + 0.49 * rand()),
          u = x + d * sin(a),
          v = z + d * cos(a);
        mesa(
          u,
          terrain(u, v) - 0.32,
          -v,
          r * (0.07 + 0.19 * rand()),
          0.55 + r * (0.08 + rand() * 0.33),
          0x8e5139,
        );
      }
    }
  const cliffs = new T.Mesh(mergeGeometries(batch), stone);
  cliffs.castShadow = cliffs.receiveShadow = true;
  scene.add(cliffs);
  const n = ridge ? (lite ? 160 : 600) : lite ? 2000 : 12800,
    rocks = new T.InstancedMesh(
      lite ? new T.OctahedronGeometry(1) : new T.DodecahedronGeometry(1),
      new T.MeshLambertMaterial(),
      n,
    );
  const temp = new T.Object3D();
  for (let i = 0; i < n; i++) {
    let x = rand() * 288 - 144,
      z = rand() * 424 - 58,
      y = terrain(x, z);
    let size = 0.04 + rand() ** 7 * 0.57;
    if (ridge) {
      const [a, b, h] = ledges[i % ledges.length];
      x = a + rand() * (b - a);
      z = (rand() > 0.5 ? 1 : -1) * (1.1 + rand() * 0.65);
      y = h;
      size *= 0.34;
    } else if (stations.some((p) => dist(x, z, p) < 10)) size *= 0.15;
    temp.position.set(x, y - 0.06 * size, -z);
    temp.rotation.set(rand(), rand() * 6, rand());
    temp.scale.set(size, size * 0.52, size * 0.84);
    temp.updateMatrix();
    rocks.setMatrixAt(i, temp.matrix);
    rocks.setColorAt(
      i,
      new T.Color(0x734638).multiplyScalar(0.38 + rand() * 1.08),
    );
  }
  rocks.castShadow = !lite;
  rocks.receiveShadow = !lite;
  scene.add(rocks);
  function flag(x: number, y: number, z: number, size: number) {
    const pole = mount(scene, x, y, z);
    pole.scale.setScalar(size);
    rod(pole, 0x352c2a, 0, 1.65, 0, 0.045, 3.3);
    block(pole, 0xe9dabc, 0, 0.33, 0, 0.38, 0.66, 0.38, 0.07);
    const banner = glow(pole, 0xff9f27, 0.53, 2.84, 0, 1.08, 0.65, 0.035);
    glow(pole, 0xffedbb, 0, 3.3, 0, 0.13, 0.13, 0.13);
    return banner;
  }
  const beacons: T.Mesh<T.BoxGeometry, T.MeshBasicMaterial>[] = [],
    samples: T.Group[] = [];
  if (ridge) {
    for (const i of [...saves, ledges.length - 1]) {
      const [a, , h] = ledges[i];
      beacons.push(flag(a + (i === 12 ? 4 : 2), h, -1.5, 1));
    }
    for (const [x, y] of pickups) {
      const s = mount(scene, x, y, 0);
      block(s, 0xe4d8b9, 0, 0, 0, 0.33, 0.5, 0.34, 0.05);
      glow(s, 0xff9428, 0, 0, 0, 0.35, 0.19, 0.35);
      s.add(
        new T.Mesh(
          new T.TorusGeometry(0.48, 0.026, 6, 24),
          new T.MeshBasicMaterial({ color: 0xffef9f }),
        ),
      );
      samples.push(s);
    }
  } else if (explore) {
    outpost(scene);
  } else {
    for (const [i, [x, z]] of stations.entries()) {
      const h = terrain(x, z);
      const gate = mount(scene, x, h, -z);
      const width = i === 4 ? 11 : 8;
      for (const side of [-1, 1]) {
        const p = mount(gate, width * side, 0, 0);
        rod(p, 0x493934, 0, 3.25, 0, 0.155, 9);
        for (let j = 0; j < 4; j++)
          rod(p, 0xddd7be, 0, 0.85 + j * 1.6, 0, 0.172, 0.95);
        const mark = glow(
          p,
          i === 4 ? 0xb7ffe2 : 0xff7b20,
          0,
          6.62,
          0,
          0.98,
          3.1,
          0.42,
        );
        beacons.push(mark);
        glow(p, 0xffefc2, 0, 8.35, 0, 0.42, 0.4, 0.4);
        block(p, 0x413932, 0, 0, 0, 1.5, 1.65, 1.4, 0.18);
      }
      for (let j = 0; j < 13; j++) {
        const px = x + (width * (j - 6)) / 6;
        glow(
          scene,
          i === 4 ? 0xb7ffe2 : 0xffc67f,
          px,
          terrain(px, z) + 0.085,
          -z,
          0.57,
          0.09,
          0.32,
        );
      }
    }
    for (const [x, z] of [
      [20, 322],
      [-18, -17],
      [-85, 143],
    ]) {
      const camp = mount(scene, x, terrain(x, z), -z);
      block(camp, 0xeee0c4, 0, 2, 0, 12, 4.5, 6, 1.3);
      block(camp, 0xc35428, 0, 2.4, 0, 12.08, 0.38, 6.08);
      block(camp, 0x37393e, 0, 1.55, 3, 2.1, 3, 0.36);
      rod(camp, 0x55463c, 3, 6, 0, 0.15, 12);
      const dish = new T.Mesh(
        new T.SphereGeometry(3.3, 18, 10, 0, Math.PI * 2, 0, 1.08),
        new T.MeshLambertMaterial({ color: 0xffecd2, side: T.DoubleSide }),
      );
      dish.position.set(3, 12, 0);
      dish.rotation.z = 2.35;
      camp.add(dish);
    }
  }
  // Bake static equipment into one draw call.
  const pieces: T.BufferGeometry[] = [],
    dispose: T.Mesh[] = [];
  scene.updateMatrixWorld();
  scene.traverse((m) => {
    if (
      m instanceof T.Mesh &&
      !(m instanceof T.InstancedMesh) &&
      m.material instanceof T.MeshStandardMaterial
    ) {
      const geo = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      geo.applyMatrix4(m.matrixWorld);
      const color = m.material.color,
        values = [];
      for (let i = 0; i < geo.attributes.position.count; i++)
        values.push(color.r, color.g, color.b);
      geo.setAttribute("color", new T.Float32BufferAttribute(values, 3));
      geo.deleteAttribute("uv");
      pieces.push(geo);
      dispose.push(m);
    }
  });
  dispose.forEach((m) => {
    m.removeFromParent();
    m.geometry.dispose();
    if (!Array.isArray(m.material)) m.material.dispose();
  });
  const buildings = new T.Mesh(mergeGeometries(pieces), weathered(map, true));
  buildings.receiveShadow = buildings.castShadow = true;
  scene.add(buildings);
  return {
    scene,
    beacons,
    samples,
    light: (x: number, y: number, z: number) => {
      dome.position.set(x, y, z);
      sun.position.set(x + 19, y + 19, z - 36);
      sun.target.position.set(x, y, z);
    },
  };
}
