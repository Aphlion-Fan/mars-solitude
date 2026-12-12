import * as T from "three";

// A seamless height field. Derivatives encode small sunlit ridges independently
// of the mesh resolution. A second octave is sampled in world space below.
export function sediment() {
  const size = 512,
    heights = new Float32Array(size * size),
    rgba = new Uint8ClampedArray(size * size * 4);
  let seed = 1707;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let n = 4; n <= 512; n *= 2) {
    const noise = Float32Array.from({ length: n * n }, () => random() - 0.5);
    const at = (x: number, y: number) => noise[(y % n) * n + (x % n)];
    const amp = 0.75 / Math.pow(n, 0.31);
    for (let y = 0; y < size; y++) {
      const b = (y * n) / size,
        j = b | 0,
        v = b - j;
      for (let x = 0; x < size; x++) {
        const a = (x * n) / size,
          i = a | 0,
          u = a - i;
        heights[y * size + x] +=
          amp *
          ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
            (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v);
      }
    }
  }
  const h = (x: number, y: number) =>
    heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const grain = random();
      const relief = h(x + 1, y + 1) - h(x - 1, y - 1);
      const value =
        173 +
        165 * h(x, y) +
        relief * 530 +
        grain * 36 -
        (grain < 0.033 ? 93 : 0);
      const i = 4 * (y * size + x);
      rgba[i] = rgba[i + 1] = rgba[i + 2] = value;
      rgba[i + 3] = 255;
    }
  const map = new T.DataTexture(new Uint8Array(rgba.buffer), size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function weathered(map: T.Texture, metal = false) {
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    map,
    side: T.DoubleSide,
  });
  material.customProgramCacheKey = () => (metal ? "station" : "basin");
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 surface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsurface=position;",
      );
    shader.fragmentShader =
      "varying vec3 surface;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        metal
          ? `
 vec3 p=surface;
 vec2 uvw=p.xz+p.y*vec2(.71,.95);
 float age=texture2D(map,uvw*.41).r;
 float wear=texture2D(map,uvw*.071).g;
 float deck=1.-smoothstep(.02,.07,abs(p.y-1.82));
 float grid=step(.99,max(fract(p.x*.8),fract(p.z*.8)));
 diffuseColor.rgb*=(.57+.41*age+.12*wear)*(1.-deck*grid*.52);
 if(p.z< -294.&&p.z> -318.&&abs(p.x)<12.){
 vec2 dist=vec2(12.-abs(p.x),abs(p.z+308.));
 float beam=exp(-.13*p.x*p.x)*(.62+.38*cos(p.z*2.094));
 float pool=exp(-.18*(abs(p.x)-8.5)*(abs(p.x)-8.5))*(.55+.45*cos((p.z+301.)*.93));
 diffuseColor.rgb*=vec3(.58,.81,1.09)*(.55+1.17*beam+pool)*(.56+.44*smoothstep(0.,1.,min(dist.x,dist.y)));
 }
 `
          : `
 vec3 p=surface;
 vec2 st=p.xz+p.y*vec2(.48,.92);
 float vein=texture2D(map,st*.032).r;
 float grit=texture2D(map,st*.155).r;
 float fine=texture2D(map,st*.84).r;
 float bed=sin(p.y*12.+vein*6.+p.x*.42+p.z*.13);
 float ledge=smoothstep(.3,1.,1.-abs(normalize(cross(dFdx(p),dFdy(p))).y));
 float ripple=sin(st.y*17.+st.x*5.+vein*9.+grit*2.);
 float value=.98+.94*(vein-.74)+1.08*(grit-.74)+.95*(fine-.74)+ledge*(bed*.15-.12)+(1.-ledge)*ripple*.05;
 diffuseColor.rgb*=clamp(value,.28,1.55)*mix(vec3(.82,.87,.92),vec3(1.,.98,.93),vein);
 `,
      );
  };
  return material;
}
