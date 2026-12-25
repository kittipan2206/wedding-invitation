// The couple's seal: a puddle of wax pressed with their "&". One height field
// makes everything, so the light finds each edge: the thick rim that ran over,
// the wall the die left, the thin ring, and the letter standing up inside.
import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  DataTexture,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ObjectSpaceNormalMap,
  SRGBColorSpace,
} from "three";

// pearl wax: rose gold, or blue steel at the groom's home
export const WAX = { rose: 0xc9a08f, blue: 0x93a9c9 };
const SEAL_R = 25; // the puddle, in envelope units
const DIE = 17.6; // the stamp
const BOX = 60; // what the textures cover
const N = 256;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// how far the wax ran, by direction (seeded by hand: the same seal for everyone)
const reach = (a) =>
  SEAL_R *
  (1 +
    0.045 * Math.sin(2 * a + 0.9) +
    0.04 * Math.sin(3 * a + 4.1) +
    0.018 * Math.sin(5 * a + 2.2) +
    0.01 * Math.sin(9 * a + 1.3));

// height of the wax without the letter
function wax(x, y) {
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x);
  const inside = reach(a) - r;
  if (inside <= 0) return 0;
  const lip = Math.min(1, inside / 3.6);
  let h = 3.7 * Math.sqrt(1 - (1 - lip) ** 2); // rounded over by its own weight
  h += 0.34 * Math.sin(3 * a + 1.1) * lip + 0.2 * Math.sin(7 * a + r * 0.25) * lip;
  const d = Math.hypot(x - 0.5, y + 0.4); // nobody presses dead centre
  const pressed = 1 - smooth(DIE - 0.5, DIE + 1.1, d);
  const floor = 1.35 + 0.0011 * d * d + 0.5 * smooth(0.55, 0.1, Math.abs(d - DIE + 2.3));
  return h + (floor - h) * pressed;
}

// three passes of a box are as good as a gaussian
function blur(src, r) {
  let a = src;
  for (let pass = 0; pass < 2; pass++)
    for (const [step, line] of [[1, N], [N, 1]]) {
      const b = new Float32Array(N * N);
      for (let l = 0; l < N; l++) {
        const at = (i) => a[l * line + Math.min(N - 1, Math.max(0, i)) * step];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < N; i++) {
          b[l * line + i * step] = sum / (2 * r + 1);
          sum += at(i + r + 1) - at(i - r);
        }
      }
      a = b;
    }
  return a;
}

// `letter(ctx)` draws the mark in white, in envelope units around 0,0
export function createSeal({ color, letter, metalness = 0.8, roughness = 0.34 }) {
  const k = N / BOX;
  const mark = document.createElement("canvas");
  mark.width = mark.height = N;
  const m = mark.getContext("2d", { willReadFrequently: true });
  m.translate(N / 2 + 0.5 * k, N / 2 + 0.4 * k);
  m.scale(k, k);
  m.fillStyle = m.strokeStyle = "#fff";
  letter(m);
  const ink = m.getImageData(0, 0, N, N).data;

  const h = new Float32Array(N * N);
  const l = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) l[i] = ink[i * 4 + 3] / 255;
  const soft = blur(l, 1);
  for (let j = 0, i = 0; j < N; j++)
    for (let x = 0; x < N; x++, i++)
      h[i] =
        wax((x + 0.5) / k - BOX / 2, BOX / 2 - (j + 0.5) / k) +
        1.5 * smooth(0.12, 0.8, soft[i]) +
        0.006 * Math.random(); // a grain, or the flat parts show steps

  // normals from the slope; colour from how deep a spot lies among its neighbours
  const near = blur(h, 4);
  const wide = blur(h, 11);
  const normals = new Uint8Array(N * N * 4);
  const shade = m.createImageData(N, N);
  const rgb = [16, 8, 0].map((s) => (color >> s) & 255);
  for (let j = 0, i = 0; j < N; j++)
    for (let x = 0; x < N; x++, i++) {
      const dx = (h[i + (x < N - 1)] - h[i - (x > 0)]) * k * 0.5;
      const dy = (h[i - (j > 0 ? N : 0)] - h[i + (j < N - 1 ? N : 0)]) * k * 0.5;
      const q = 127.5 / Math.hypot(dx, dy, 1);
      const o = ((N - 1 - j) * N + x) * 4; // data textures start at the bottom
      normals.set([127.5 - dx * q, 127.5 - dy * q, 127.5 + q, 255], o);
      const deep = (h[i] - near[i]) * 0.2 + (h[i] - wide[i]) * 0.09;
      const thin = 0.12 * smooth(1.9, 0.3, h[i]) * (h[i] > 0); // light comes through the edge
      const f = 1 + Math.max(-0.5, Math.min(0.28, deep)) + thin;
      const lit = 0.4 * smooth(0.55, 0.95, soft[i]); // rubbed with a paler gold, as printers do
      shade.data.set(rgb.map((v) => (v + (255 - v) * lit) * f).concat(255), i * 4);
    }
  m.putImageData(shade, 0, 0);
  const map = new CanvasTexture(mark);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const normalMap = new DataTexture(normals, N, N);
  normalMap.magFilter = LinearFilter;
  normalMap.minFilter = LinearMipmapLinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.needsUpdate = true;

  // a round grid lifted to the same heights, for the outline and the thickness
  const RINGS = 26;
  const SEG = 90;
  const pos = [];
  const uv = [];
  const index = [];
  for (let ring = 0; ring <= RINGS; ring++)
    for (let s = 0; s <= SEG; s++) {
      const a = (s / SEG) * Math.PI * 2;
      const r = reach(a) * Math.sin(((ring / RINGS) * Math.PI) / 2); // closer together at the edge
      const x = r * Math.cos(a);
      const y = r * Math.sin(a);
      pos.push(x, y, wax(x, y));
      uv.push(x / BOX + 0.5, y / BOX + 0.5);
      if (ring < RINGS && s < SEG) {
        const p = ring * (SEG + 1) + s;
        const q = p + SEG + 1;
        index.push(p, q, q + 1, p, q + 1, p + 1);
      }
    }
  const top = new BufferGeometry();
  top.setAttribute("position", new Float32BufferAttribute(pos, 3));
  top.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  top.setIndex(index);
  top.computeVertexNormals();
  const material = new MeshPhysicalMaterial({
    map,
    normalMap,
    normalMapType: ObjectSpaceNormalMap,
    metalness,
    roughness,
    specularIntensity: 0.9,
  });
  // underneath it is flat, and duller
  const under = new BufferGeometry();
  under.setAttribute("position", new Float32BufferAttribute(pos.map((v, i) => (i % 3 === 2 ? 0 : v)), 3));
  under.setAttribute("normal", new Float32BufferAttribute(pos.map((v, i) => (i % 3 === 2 ? 1 : -v / SEAL_R)), 3));
  under.setIndex(index);
  const back = new MeshStandardMaterial({ color, metalness: metalness * 0.3, roughness: 0.5, side: BackSide });
  const seal = new Group();
  seal.add(new Mesh(top, material), new Mesh(under, back));
  seal.dispose = () => [top, under, material, back, map, normalMap].forEach((d) => d.dispose());
  return seal;
}
