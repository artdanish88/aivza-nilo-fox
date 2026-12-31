/* =====================================================================================
   NILO, the little fox cub  -  hero.js  (Three.js, no lights, no background, no files)
   =====================================================================================
   import { createHero } from './hero.js';
   const nilo = createHero();          // a THREE.Group: feet on y = 0, about 1 unit tall, looks to +Z
   scene.add(nilo);                    // move / turn / scale the group itself to place him in the scene

   HOW TO POSE HIM (three ways, all end in the same place)
     nilo.pose({ happy:1, armLUp:1 })  // everything you do NOT name goes back to its rest value
     nilo.set({ blink:1 })             // changes only what you name, keeps the rest
     nilo.handles.blink = 1; nilo.update();   // by hand; call update() once after your changes
   For film work use pose({...}) once per frame. Nothing is remembered and there is no random and no
   clock inside: the same values always give the same pose. HANDLES (exported) lists all names,
   rest values and ranges. Values may go a little outside the range, but look at the result.
   "L" is HIS left (+X, on the right of the picture when he looks at us), "R" is his right.

   HEAD    headTurn   -1..1   turn to his right (-) / his left (+), 1 = 57 degrees
           headNod    -1..1   look up (-) / look down (+)
           headTilt   -1..1   lay the head to his right (-) / his left (+)
   EYES    lookX      -1..1   eyes to his right (-) / his left (+)
           lookY      -1..1   eyes down (-) / up (+)
           blink       0..1   both eyes, 1 = shut.  blinkL, blinkR 0..1 = one eye (wink)
   MOUTH   mouth       0..1   opens the mouth, 1 = wide. For speech wobble it between 0 and 0.6
   MOODS   happy       0..1   big smile, cheeks and lower lids up, rosy. happy:1 + blink:1 = laughing eyes
           surprised   0..1   big eyes, small round mouth, brows and ears up
           sad         0..1   mouth down, worried brows, heavy lids, ears and tail sink
           (moods may be mixed and cross-faded, for example surprised 1 -> 0 while happy 0 -> 1)
   EARS    ears       -1..1   both: laid down (-) / pricked up (+).  earL, earR are added to it
   ARMS    armLUp,      armRUp       0..1   lift the arm beside the head
           armLForward, armRForward  0..1   stretch the arm to the front (hug, reach, point)
           armLWave,    armRWave     0..1   lifts the arm and waves; needs a running waveTime
           waveTime    seconds   feed the film time; 1.6 waves a second
   LEGS    walkAmount  0..1   how strong he walks (fade it in and out)
           walk        cycles: 1 = one left and one right step. Move the group 0.34 forward per cycle
                              (times walkAmount) and the feet do not slide. Natural speed 1.5 a second
           sit         0..1   sits down on his bottom, legs to the front
   BODY    leanForward -1..1, leanSide -1..1 (+ = to his left)
           squash     -1..1   + = squashed flat (landing), - = stretched long (jump). Volume is kept
           lift        0..    raises him off the ground (jump), in units
   TAIL    tailWag    -1..1   to his right (-) / his left (+). Wag: Math.sin(t*9)*0.6
           tailLift   -1..1   hanging low (-) / high up (+)
           tailCurl   -1..1   straighter (-) / rolled in (+)
   SCARF   wind        0..1   how strong the scarf blows
           windDir     radians, where the wind blows TO in his own space: 0 = +Z (front),
                              1.57 = his left, 3.14 = behind him. Best looking: 1.4 .. 3.1
           windTime    seconds, feed the film time, it makes the cloth ripple
   SLEEP   curl        0..1   lies down curled up, tail round to the nose. Add blink:1 to sleep.
                              He then lies 1.1 wide along X; use slow squash 0..0.06 to breathe.
                              Let the other body handles be 0 while curl is 1.

   Good to know:  createHero({ shells: 18 }) = layers of fur; 10 is faster, 24 is finer.
   He casts and receives shadows if your lights do. Building him takes about a second: build him once.
   nilo.dispose() frees the memory. Turn on antialias in the renderer, it makes the fur softer.
   ===================================================================================== */
import * as THREE from 'three';

export const HANDLES = {
  headTurn: [0, -1, 1], headNod: [0, -1, 1], headTilt: [0, -1, 1],
  lookX: [0, -1, 1], lookY: [0, -1, 1], blink: [0, 0, 1], blinkL: [0, 0, 1], blinkR: [0, 0, 1],
  mouth: [0, 0, 1], happy: [0, 0, 1], surprised: [0, 0, 1], sad: [0, 0, 1],
  ears: [0, -1, 1], earL: [0, -1, 1], earR: [0, -1, 1],
  armLUp: [0, 0, 1], armRUp: [0, 0, 1], armLForward: [0, 0, 1], armRForward: [0, 0, 1],
  armLWave: [0, 0, 1], armRWave: [0, 0, 1], waveTime: [0, 0, 1e6],
  walk: [0, 0, 1e6], walkAmount: [0, 0, 1], sit: [0, 0, 1],
  leanForward: [0, -1, 1], leanSide: [0, -1, 1], squash: [0, -1, 1], lift: [0, 0, 10],
  tailWag: [0, -1, 1], tailLift: [0, -1, 1], tailCurl: [0, -1, 1],
  wind: [0, 0, 1], windDir: [2.2, 0, 6.283], windTime: [0, 0, 1e6], curl: [0, 0, 1],
};

/* ---------- small maths ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  x -= cx; y -= cy; z -= cz;
  const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
const cone = (x, y, z, a, b, r1, r2) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; x -= a[0]; y -= a[1]; z -= a[2];
  const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(x - bx * t, y - by * t, z - bz * t) - mix(r1, r2, t);
};
const hash = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const vnoise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const c = (a, b, d) => hash(i + a, j + b, k + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
};

/* ---------- the body as one soft sculpture (all measures in units, rest pose) ---------- */
const SH = [0.125, 0.365, 0.015], HA = [0.262, 0.232, 0.055];                    // shoulder, hand (left)
const LEG = [0.085, 0.165, 0], FOOT = [0.095, 0.06, 0.005];
const T0 = [0, 0.17, -0.105], TAX = [0, 0.2425, -0.9701], TL = 0.6, TN = 7, TSEG = 0.085;
const TR = [0.042, 0.056, 0.083, 0.108, 0.124, 0.122, 0.098, 0.056, 0.008];
const E0 = V(0.158, 0.805, -0.01), EA = V(0.36, 1, -0.06).normalize();
const EF = V(0.28, 0, 1); EF.addScaledVector(EA, -EF.dot(EA)).normalize(); const EB = V(0, 0, 0).crossVectors(EA, EF);
const tailR = (s) => { const f = clamp(s, 0, 0.9999) * 8, i = Math.floor(f), t = f - i, a = TR[Math.max(i - 1, 0)], b = TR[i], c = TR[i + 1], d = TR[Math.min(i + 2, 8)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
const P = new Float64Array(6);                                                    // torso, head, ear, arm, leg, tail
let EYE = null;
const socket = (x, y, z) => {                                                      // keeps the skin off the eyeball
  x -= EYE.c.x; y -= EYE.c.y; z -= EYE.c.z; const { n, a, b } = EYE, w = x * n.x + y * n.y + z * n.z - 0.058;
  return ell(x * a.x + y * a.y + z * a.z, x * b.x + y * b.y + z * b.z, w, 0, 0, 0, 0.083, 0.099, 0.063);
};
function headD(ax, x, y, z) {
  let h = ell(ax, y, z, 0, 0.66, 0.005, 0.285, 0.245, 0.24);
  h = smin(h, Math.hypot(ax - 0.155, y - 0.585, z - 0.075) - 0.125, 0.06);         // cheeks
  h = smin(h, cone(ax, y, z, [0.2, 0.595, 0.03], [0.302, 0.548, 0.0], 0.085, 0.018), 0.05);  // cheek tuft
  h = smin(h, ell(ax, y, z, 0, 0.588, 0.222, 0.098, 0.074, 0.088), 0.05);          // muzzle
  h = smin(h, cone(x, y, z, [-0.012, 0.88, 0.06], [0.048, 0.972, 0.082], 0.042, 0.004), 0.03); // hair tuft
  h = smin(h, cone(x, y, z, [-0.03, 0.878, 0.06], [-0.012, 0.955, 0.1], 0.036, 0.004), 0.018);
  return EYE ? smax(h, -socket(ax, y, z), 0.014) : h;
}
function sdf(x, y, z) {
  const ax = Math.abs(x);
  let t = ell(ax, y, z, 0, 0.25, 0, 0.168, 0.168, 0.15);
  t = smin(t, ell(ax, y, z, 0, 0.37, 0, 0.12, 0.12, 0.108), 0.08);
  const h = headD(ax, x, y, z);
  const ex = ax - E0.x, ey = y - E0.y, ez = z - E0.z;
  const u = ex * EA.x + ey * EA.y + ez * EA.z, v = ex * EB.x + ey * EB.y + ez * EB.z, w = (ex * EF.x + ey * EF.y + ez * EF.z) * 1.7;
  let e = cone(u, v, w, [0, 0, 0], [0.232, 0, 0], 0.098, 0.017);
  e = smax(e, -cone(u, v, w, [0.05, 0, 0.092], [0.2, 0, 0.046], 0.07, 0.01), 0.02) * 0.7;
  let a = cone(ax, y, z, SH, HA, 0.05, 0.043);
  a = smin(a, ell(ax, y, z, HA[0], HA[1], HA[2], 0.054, 0.056, 0.054), 0.03);
  let l = cone(ax, y, z, [0.085, 0.16, 0.005], [0.095, 0.06, 0.008], 0.072, 0.056);
  l = smin(l, ell(ax, y, z, 0.098, 0.044, 0.045, 0.062, 0.05, 0.085), 0.035);
  l = smax(l, 0.004 - y, 0.02);
  const s = clamp((y - T0[1]) * TAX[1] + (z - T0[2]) * TAX[2], 0, TL);
  const q = (Math.hypot(x, y - T0[1] - s * TAX[1], z - T0[2] - s * TAX[2]) - tailR(s / TL)) * 0.85;
  P[0] = t; P[1] = h; P[2] = e; P[3] = a; P[4] = l; P[5] = q;
  let d = smin(t, l, 0.035); d = smin(d, a, 0.03); d = smin(d, q, 0.04);
  return smin(d, smin(h, e, 0.035), 0.03);
}
function gradient(x, y, z, out, e = 0.003) {
  out.set(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e));
  const l = out.length() || 1; out.multiplyScalar(1 / l); return l / (2 * e);
}
function faceZ(x, y) { let z = 0.5; for (let i = 0; i < 80; i++) z -= headD(Math.abs(x), x, y, z) * 0.7; return z; }

/* eyes: place on the face */
EYE = (() => {
  const x = 0.128, y = 0.69, z = faceZ(x, y), n = V(0, 0, 0), e = 0.02, f = (a, b, c) => headD(Math.abs(a), a, b, c);
  n.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
  return { n, a: V(1, 0, 0).applyQuaternion(q), b: V(0, 1, 0).applyQuaternion(q), r: V(0.077, 0.092, 0.05), c: V(x, y, z).addScaledVector(n, -0.021) };
})();

/* bones: name, parent, place in the rest pose */
const BONES = [['hips', -1, [0, 0.2, 0]], ['chest', 0, [0, 0.29, 0]], ['head', 1, [0, 0.44, 0]],
  ['earL', 2, [E0.x, E0.y, E0.z]], ['earR', 2, [-E0.x, E0.y, E0.z]]];
for (const s of [1, -1]) {
  const n = s > 0 ? 'L' : 'R', b = BONES.length;
  BONES.push(['arm' + n, 1, [s * SH[0], SH[1], SH[2]]], ['elbow' + n, b, [s * mix(SH[0], HA[0], 0.5), mix(SH[1], HA[1], 0.5), mix(SH[2], HA[2], 0.5)]],
    ['hand' + n, b + 1, [s * HA[0], HA[1], HA[2]]], ['leg' + n, 0, [s * LEG[0], LEG[1], LEG[2]]], ['foot' + n, b + 3, [s * FOOT[0], FOOT[1], FOOT[2]]]);
}
for (let i = 0; i < TN; i++) BONES.push(['tail' + i, i ? BONES.length - 1 : 0, T0.map((v, k) => v + TAX[k] * TSEG * i)]);
const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const C = { orange: lin('#f8994a'), deep: lin('#ec7f33'), cream: lin('#fff6e6'), brown: lin('#5a3322'), ear: lin('#ffd9bd') };

let CACHE = null;
function sculpt() {
  if (CACHE) return CACHE;
  const H = 0.0088, mn = [-0.37, -0.035, -0.75], B = 8, nb = [11, 17, 17];
  const n = nb.map((b) => b * B + 1), val = new Float32Array(n[0] * n[1] * n[2]).fill(NaN), id = (i, j, k) => i + n[0] * (j + n[1] * k);
  for (let c = 0; c < nb[2]; c++) for (let b = 0; b < nb[1]; b++) for (let a = 0; a < nb[0]; a++) {
    const d = sdf(mn[0] + (a + 0.5) * B * H, mn[1] + (b + 0.5) * B * H, mn[2] + (c + 0.5) * B * H), far = Math.abs(d) > B * H * 1.35;
    for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) {
      const q = id(a * B + i, b * B + j, c * B + k);
      if (!far) val[q] = sdf(mn[0] + (a * B + i) * H, mn[1] + (b * B + j) * H, mn[2] + (c * B + k) * H);
      else if (val[q] !== val[q]) val[q] = d;
    }
  }
  const pos = [], idx = [], cell = new Int32Array(val.length).fill(-1), g = V(0, 0, 0);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0; const v = [];
    for (let c = 0; c < 8; c++) { v[c] = val[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) {
      if (c & (1 << ax)) continue; const e = c | (1 << ax); if ((v[c] < 0) === (v[e] < 0)) continue;
      const t = v[c] / (v[c] - v[e]); sx += (c & 1) + (ax === 0 ? t : 0); sy += ((c >> 1) & 1) + (ax === 1 ? t : 0); sz += (c >> 2) + (ax === 2 ? t : 0); cnt++;
    }
    let x = mn[0] + (i + sx / cnt) * H, y = mn[1] + (j + sy / cnt) * H, z = mn[2] + (k + sz / cnt) * H;
    for (let r = 0; r < 2; r++) { const d = sdf(x, y, z), l = gradient(x, y, z, g), s = clamp(d / Math.max(l, 0.3), -H * 0.5, H * 0.5); x -= g.x * s; y -= g.y * s; z -= g.z * s; }
    cell[id(i, j, k)] = pos.length / 3; pos.push(x, y, z);
  }
  const st = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const q = id(i, j, k), s0 = val[q] < 0;
    for (let ax = 0; ax < 3; ax++) {
      if (s0 === (val[q + st[ax]] < 0)) continue;
      const u = st[(ax + 1) % 3], w = st[(ax + 2) % 3], a = cell[q - u - w], b = cell[q - w], c = cell[q], d = cell[q - u];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (s0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    }
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), comb = new Float32Array(N * 4), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  const nose = V(0, 0.62, 0.3), cv = V(0, 0, 0), eI = EYE;
  const eyeQ = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), eI.n).invert(), tmp = V(0, 0, 0);
  for (let i = 0; i < N; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ax = Math.abs(x), sd = x >= 0 ? 'L' : 'R';
    gradient(x, y, z, g, 0.004); nor.set([g.x, g.y, g.z], i * 3);
    sdf(x, y, z); const D = Array.from(P), lo = Math.min(...D), W = D.map((d) => Math.exp(-(d - lo) / 0.015)), S = W.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 6; k++) W[k] /= S;
    /* skin weights */
    const w = new Map(), add = (nm, v) => { if (v > 1e-4) w.set(BI[nm], (w.get(BI[nm]) || 0) + v); };
    const up = sstep(0.2, 0.36, y); add('hips', W[0] * (1 - up)); add('chest', W[0] * up);
    const eu = (ax - E0.x) * EA.x + (y - E0.y) * EA.y + (z - E0.z) * EA.z, ew = sstep(0.02, 0.1, eu);
    add('head', W[1] + W[2] * (1 - ew)); add('ear' + sd, W[2] * ew);
    const at = clamp(((ax - SH[0]) * (HA[0] - SH[0]) + (y - SH[1]) * (HA[1] - SH[1]) + (z - SH[2]) * (HA[2] - SH[2])) / 0.038, 0, 1);
    const a1 = sstep(0.1, 0.6, at), a2 = sstep(0.5, 1, at); add('arm' + sd, W[3] * (1 - a1)); add('elbow' + sd, W[3] * a1 * (1 - a2)); add('hand' + sd, W[3] * a1 * a2);
    const f = sstep(0.115, 0.055, y); add('leg' + sd, W[4] * (1 - f)); add('foot' + sd, W[4] * f);
    const ts = clamp((y - T0[1]) * TAX[1] + (z - T0[2]) * TAX[2], 0, TL), tb = clamp(ts / TSEG - 0.5, 0, TN - 1), ti = Math.min(Math.floor(tb), TN - 2), tf = tb - ti;
    add('tail' + ti, W[5] * (1 - tf)); add('tail' + (ti + 1), W[5] * tf);
    const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0);
    top.forEach((t, k) => { si[i * 4 + k] = t[0]; sw[i * 4 + k] = t[1] / sum; });
    /* colours */
    const nz = vnoise(x * 45, y * 45, z * 45) - 0.5, big = vnoise(x * 9 + 7, y * 9, z * 9), hd = W[1] + W[2], c = C.orange.slice();
    const blend = (k, t) => { for (let q = 0; q < 3; q++) c[q] = mix(c[q], k[q], clamp(t, 0, 1)); };
    blend(C.deep, 0.25 * big + 0.35 * sstep(0.1, 1, g.y) * W[1] * sstep(0.74, 0.9, y) + 0.3 * sstep(0, -0.12, z) * (1 - W[5]));
    const yb = 0.612 + 0.03 * sstep(0.05, 0, ax) + 0.055 * sstep(0.16, 0.28, ax) - 0.15 * sstep(0.05, -0.12, z) + nz * 0.022;
    blend(C.cream, W[1] * sstep(yb + 0.012, yb - 0.012, y));
    const bd = Math.hypot(x / 0.108, (y - 0.26) / 0.17) + nz * 0.12; blend(C.cream, W[0] * sstep(1.06, 0.9, bd) * sstep(0.02, 0.06, z));
    blend(C.brown, W[3] * sstep(0.6, 0.74, at + nz * 0.12)); blend(C.brown, W[4] * sstep(0.092, 0.07, y + nz * 0.018));
    blend(C.cream, W[5] * sstep(0.35, 0.39, ts + nz * 0.07 + 0.018 * Math.sin(Math.atan2(x, y - T0[1] - ts * TAX[1]) * 6)));
    const ev = (ax - E0.x) * EF.x + (y - E0.y) * EF.y + (z - E0.z) * EF.z, eb = (ax - E0.x) * EB.x + (y - E0.y) * EB.y + (z - E0.z) * EB.z;
    const inner = W[2] * sstep(0.004, 0.014, ev) * sstep(0.062, 0.045, Math.abs(eb) + eu * 0.2) * sstep(0.05, 0.075, eu); blend(C.ear, inner);
    const ao = clamp(sdf(x + g.x * 0.07, y + g.y * 0.07, z + g.z * 0.07) / 0.062, 0, 1), sh = mix(0.70, 1, ao);
    c[1] *= mix(0.9, 1, ao); c[2] *= mix(0.82, 1, ao); for (let q = 0; q < 3; q++) col[i * 3 + q] = c[q] * sh;
    /* fur: length and the way it is combed */
    tmp.set(ax, y, z).sub(eI.c).applyQuaternion(eyeQ).divide(eI.r); const eyeD = (tmp.length() - 1) * 0.08;
    let fl = W[0] * 0.02 + W[1] * mix(0.016, 0.03, sstep(0.15, 0.27, ax) * sstep(0.72, 0.6, y)) + W[2] * mix(0.013, 0.018, inner) + W[3] * mix(0.016, 0.009, sstep(0.55, 0.8, at)) + W[4] * mix(0.006, 0.016, sstep(0.05, 0.12, y)) + W[5] * mix(0.022, 0.05, sstep(0.05, 0.3, ts)) * mix(1, 0.75, sstep(0.5, 0.6, ts));
    fl *= mix(1, mix(0.1, 1, sstep(0.004, 0.05, eyeD)), hd);
    fl *= 1 - 0.98 * W[1] * sstep(0.12, 0.06, Math.hypot(ax * 0.8, (y - 0.58) * 1.1)) * sstep(0.16, 0.22, z);
    const nk = Math.hypot(Math.hypot(x, z) - 0.13, y - 0.415); fl *= mix(0.15, 1, sstep(0.045, 0.075, nk) );
    if (y < 0.012) fl *= 0.1;
    cv.set(0, -1, 0).multiplyScalar(W[0] + W[4]);
    tmp.set(x, y, z).sub(nose).normalize(); tmp.y -= 0.35; cv.addScaledVector(tmp, W[1]);
    tmp.copy(EA); if (x < 0) tmp.x *= -1; cv.addScaledVector(tmp, W[2]);
    tmp.set(HA[0] - SH[0], HA[1] - SH[1], HA[2] - SH[2]).normalize(); if (x < 0) tmp.x *= -1; cv.addScaledVector(tmp, W[3]);
    cv.addScaledVector(tmp.set(...TAX), W[5] * 1.3); cv.addScaledVector(g, -cv.dot(g));
    comb.set([cv.x, cv.y, cv.z, fl], i * 4);
  }
  /* strand texture: little cones in a repeating 3D grid */
  const T = 64, Q = 14, tex = new Uint8Array(T * T * T * 2), pt = (i, j, k, s) => hash(((i + Q) % Q) + 31 * s, (j + Q) % Q, (k + Q) % Q);
  for (let k = 0, o = 0; k < T; k++) for (let j = 0; j < T; j++) for (let i = 0; i < T; i++, o += 2) {
    const x = (i + 0.5) / T * Q, y = (j + 0.5) / T * Q, z = (k + 0.5) / T * Q, a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let m = 9, r = 0;
    for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const A = a + dx, B2 = b + dy, C2 = c + dz, d = (A + pt(A, B2, C2, 1) - x) ** 2 + (B2 + pt(A, B2, C2, 2) - y) ** 2 + (C2 + pt(A, B2, C2, 3) - z) ** 2;
      if (d < m) { m = d; r = pt(A, B2, C2, 4); }
    }
    tex[o] = 255 * clamp(1 - Math.sqrt(m) / 0.95, 0, 1); tex[o + 1] = 255 * r;
  }
  return (CACHE = { pos: new Float32Array(pos), nor, col, comb, si, sw, idx: new Uint32Array(idx), tex, T });
}

/* ---------- fur + painted face (mouth, brows, blush are drawn on the skin, so they can never float) ---------- */
const FACE = /* glsl */`
uniform float uOpen,uSmile,uWide,uRound,uBrowY,uBrowTilt,uBlush,uHappy;
const float MY=.5765;
vec2 lips(float s){ float e=sqrt(max(0.,1.-s*s));
  float t=MY+uSmile*.021*s*s-.0075*sin(3.1416*min(s,1.))*(1.-uRound)*(1.-.6*uOpen)+uRound*uOpen*.014*e;
  return vec2(t,t-uOpen*mix(.043,.046,uRound)*e); }
`;
function furMaterial(U, shells) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'nilo-fur-' + shells;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 comb; ${shells ? 'attribute float shell;' : 'const float shell=0.;'} varying vec3 vBind; varying vec2 vFur;${FACE}`)
      .replace('#include <begin_vertex>', `vec3 transformed=position; vBind=position; vFur=vec2(shell,comb.w);
{ float ax=abs(position.x),y=position.y,z=position.z;
  float zone=smoothstep(.14,.23,z)*smoothstep(.45,.49,y);
  if(zone>0.){ float s=ax/uWide; vec2 l=lips(s);
    float jaw=smoothstep(MY+.006,MY-.026,y)*smoothstep(.13,.03,ax)*zone;
    transformed.y-=uOpen*.045*jaw; transformed.z-=uOpen*.012*jaw;
    float in_=smoothstep(0.,.022,min(l.x-y,y-l.y))*zone; transformed.z-=.03*uOpen*in_; }
  float g=exp(-(pow(ax-.15,2.)+pow(y-.595,2.))/.0036)*smoothstep(.04,.12,z); transformed+=vec3(sign(position.x)*.003,.010,.007)*uHappy*g;
}
transformed+=normal*comb.w*shell+comb.xyz*comb.w*shell*shell*.75;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler3D uTex; varying vec3 vBind; varying vec2 vFur;${FACE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float aa=max(fwidth(vBind.y),.0006); vec2 n=texture(uTex,vBind*10.5).rg; float cl=texture(uTex,vBind*2.1+.37).r; float h=vFur.x,len=vFur.y;
  ${shells ? 'if(len<.0009) discard; float L=(.62+.38*n.g)*(.72+.75*cl); if(n.r<mix(.10,.92,h/L)) discard;' : ''}
  float deep=smoothstep(.002,.014,len);
  diffuseColor.rgb*=mix(1.,mix(.72,1.12,pow(h,.75))*(.93+.14*n.g)*(.92+.22*cl),deep);
  vec3 p=vBind; float ax=abs(p.x);
  if(p.z>.05&&p.y>.47){
    float b=exp(-(pow((ax-.198)/.045,2.)+pow((p.y-.588)/.032,2.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.36,.24),b*uBlush);
    float bx=(ax-.118)/.040, by=p.y-(.803+uBrowY+uBrowTilt*(ax-.118)-.007*bx*bx);
    float br=smoothstep(1.25,.75,length(vec2(bx,by/.0095))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.065,.018),br*.8);
  }
  if(p.z>.2&&p.y>.49){
    float s=ax/uWide; vec2 l=lips(s);
    float in_=min(l.x-p.y,p.y-l.y);
    float ln=smoothstep(.0033+aa,.0033-aa,abs(p.y-l.x)*(1.+.35*s))*smoothstep(1.06,.98,s);
    ln=max(ln,smoothstep(.0033+aa,.0033-aa,abs(p.y-l.y))*step(.02,uOpen)*smoothstep(1.02,.96,s));
    ln=max(ln,smoothstep(.0024+aa,.0024-aa,ax)*step(l.x,p.y)*smoothstep(.612,.606,p.y)*(1.-uRound));
    if(uOpen>.02&&in_>0.&&s<1.){ ${shells ? 'discard;' : `
      vec3 mc=mix(vec3(.10,.012,.014),vec3(.30,.04,.04),smoothstep(l.x,l.y,p.y));
      float tg=length(vec2(p.x/(uWide*.62),(p.y-l.y+.002)/(.024*uOpen+.001)));
      mc=mix(mc,vec3(.90,.25,.24)*(1.08-.35*tg),smoothstep(1.05,.92,tg)); diffuseColor.rgb=mc;`} }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.018,.012),ln);
  }
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
diffuseColor.rgb*=1.+.5*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.5);`);
  };
  return m;
}
/* shiny things with a painted glint, so that they shine in any light */
function glossy(params, body, uniforms, key) {
  const m = new THREE.MeshStandardMaterial(params);
  m.customProgramCacheKey = () => 'nilo-' + key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;\nuniform vec2 uLook; uniform float uIris; uniform float uWet;\nfloat spot(vec2 q,vec2 c,vec2 r,float a){return smoothstep(1.+a,1.-a,length((q-c)/r));}')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + body);
  };
  return m;
}
const EYE_GLSL = `{ vec3 d=normalize(vP); vec2 q=d.xy; vec2 c=uLook*vec2(.30,.24); vec2 e=q-c; float r=length(e);
  float ir=smoothstep(uIris+.02,uIris-.02,r);
  vec3 iris=mix(vec3(.050,.020,.012),vec3(.36,.135,.042),smoothstep(.15,-.75,e.y)*smoothstep(.12,.6,r));
  iris=mix(iris,vec3(.008,.004,.004),smoothstep(.52,.36,r)); iris*=mix(1.,.25,smoothstep(uIris-.16,uIris,r));
  vec3 white=vec3(.93,.88,.82)*(.72+.28*smoothstep(.7,-.2,q.y));
  float g=spot(q,vec2(-.27,.35)+c*.6,vec2(.215,.235),.07); g=max(g,.92*spot(q,vec2(.27,-.30)+c*.8,vec2(.10+.05*uWet),.12));
  g=max(g,.8*spot(q,vec2(.10,.50)+c*.6,vec2(.06),.18));
  iris+=vec3(.42,.15,.04)*smoothstep(.45,.70,r)*smoothstep(.92,.74,r)*smoothstep(-.2,-.62,e.y);
  diffuseColor.rgb=mix(white,iris,ir)*(1.-g); totalEmissiveRadiance+=vec3(1.,.985,.95)*g*.95+iris*ir*.35; }`;

/* ---------- parts made of cloth and metal ---------- */
function knitTexture() {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / n, a = Math.abs(u * 2 - 1), ph = ((y + 0.5) / n * 2 + a * 0.9) % 1;                   // V-stitches
    const v = Math.pow(Math.sin(Math.PI * ph), 0.6) * (1 - Math.pow(Math.abs(a * 2 - 1), 4)), c = 255 * (0.66 + 0.34 * v), o = (y * n + x) * 4;
    d[o] = d[o + 1] = d[o + 2] = c; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function wrapGeometry(R, y0, rr, ry, tilt, ph) {
  const A = 120, S = 22, p = [], uv = [], ix = [];
  for (let i = 0; i <= A; i++) for (let j = 0; j <= S; j++) {
    const f = i / A * Math.PI * 2, t = j / S * Math.PI * 2, k = 1 + 0.10 * Math.sin(t * 3 + f * 2 + ph) + 0.05 * Math.sin(f * 5 + ph * 2), r = R + 0.004 * Math.sin(f * 3 + ph) + Math.cos(t) * rr * k;
    p.push(Math.sin(f) * r, y0 + Math.sin(t) * ry * k - tilt * Math.cos(f), Math.cos(f) * r * 0.96); uv.push(j / S * 9, i / A * 30);
    if (i < A && j < S) { const a = i * (S + 1) + j, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const nr = g.attributes.normal, v = V(0, 0, 0), w = V(0, 0, 0), join = (a, b) => { v.fromBufferAttribute(nr, a).add(w.fromBufferAttribute(nr, b)).normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(b, v.x, v.y, v.z); };
  for (let i = 0; i <= A; i++) join(i * (S + 1), i * (S + 1) + S); for (let j = 0; j <= S; j++) join(j, A * (S + 1) + j);
  return g;
}
const ROWS = 30, SIDE = 14, FR = 8, FS = 5, FH = 5;
class Ribbon {                                                                    // one hanging scarf end with fringe
  constructor(mat, len, wid) {
    this.len = len; this.wid = wid; const nv = (ROWS + 1) * (SIDE + 1) + FR * (FH + 1) * (FS + 1), uv = [], col = [], ix = [];
    const base = [1, 1, 1], pale = [3.2, 1.45, 1.35];
    for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= SIDE; j++) {
      const t = i / ROWS, st = (t > 0.70 && t < 0.765) || (t > 0.83 && t < 0.895); uv.push(j / SIDE * 14, t * len / 0.026); col.push(...(st ? pale : base));
      if (i < ROWS && j < SIDE) { const a = i * (SIDE + 1) + j, b = a + SIDE + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    let o = (ROWS + 1) * (SIDE + 1);
    for (let f = 0; f < FR; f++, o += (FH + 1) * (FS + 1)) for (let i = 0; i <= FH; i++) for (let j = 0; j <= FS; j++) {
      uv.push(j / FS, i / 2); col.push(...base); if (i < FH && j < FS) { const a = o + i * (FS + 1) + j, b = a + FS + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(nv * 3); this.n = new Float32Array(nv * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.pts = Array.from({ length: ROWS + 1 }, () => V(0, 0, 0)); this.sd = Array.from({ length: ROWS + 1 }, () => V(0, 0, 0));
  }
  write(T, side0, out0) {
    const { p, n, pts, sd } = this, t = V(0, 0, 0), s = V(0, 0, 0), m = V(0, 0, 0); let o = 0; const put = (x, y, z, a, b, c) => { p[o] = x; p[o + 1] = y; p[o + 2] = z; n[o] = a; n[o + 1] = b; n[o + 2] = c; o += 3; };
    for (let i = 0; i <= ROWS; i++) {
      t.subVectors(pts[Math.min(i + 1, ROWS)], pts[Math.max(i - 1, 0)]).normalize(); s.copy(sd[i]).addScaledVector(t, -sd[i].dot(t)).normalize(); m.crossVectors(s, t).normalize();
      const k = i / ROWS, hw = this.wid * 0.5 * (0.72 + 0.28 * sstep(0, 0.35, k)), th = 0.0085 * (1 + 0.6 * sstep(0.2, 0, k)); this.last = [t.clone(), s.clone(), m.clone(), hw];
      for (let j = 0; j <= SIDE; j++) {
        const a = -j / SIDE * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), cx = Math.sign(c) * Math.pow(Math.abs(c), 0.45) * hw, bow = 0.006 * (1 - (cx / hw) ** 2), qy = Math.sign(q) * Math.pow(Math.abs(q), 0.6) * th + bow;
        const nx = Math.sign(c) * Math.pow(Math.abs(c), 3), ny = q, l = Math.hypot(nx, ny) || 1;
        put(pts[i].x + s.x * cx + m.x * qy, pts[i].y + s.y * cx + m.y * qy, pts[i].z + s.z * cx + m.z * qy, (s.x * nx + m.x * ny) / l, (s.y * nx + m.y * ny) / l, (s.z * nx + m.z * ny) / l);
      }
    }
    const [tt, ss, mm, hw] = this.last, e = pts[ROWS], c = V(0, 0, 0);
    for (let f = 0; f < FR; f++) for (let i = 0; i <= FH; i++) {
      const u = ((f + 0.5) / FR * 2 - 1) * hw * 0.93, k = i / FH, r = 0.0062 * (1 - 0.55 * k * k) * (i === FH ? 0.2 : 1), L = 0.036 + 0.005 * Math.sin(f * 2.3);
      c.copy(e).addScaledVector(ss, u * (1 + 0.12 * k)).addScaledVector(tt, k * L - 0.005).addScaledVector(mm, 0.003 * Math.sin(f * 1.7 + k * 2)); c.y = Math.max(c.y, 0.007);
      for (let j = 0; j <= FS; j++) { const a = -j / FS * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); const nx = ss.x * x + mm.x * y, ny = ss.y * x + mm.y * y, nz = ss.z * x + mm.z * y; put(c.x + nx * r, c.y + ny * r, c.z + nz * r, nx, ny, nz); }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}
/* soft bodies the scarf must stay outside of: bone, middle, radii (rest pose) */
const HIT = [['hips', [0, 0.25, 0], [0.168, 0.168, 0.15]], ['chest', [0, 0.36, 0], [0.13, 0.12, 0.112]], ['head', [0, 0.65, 0.01], [0.28, 0.225, 0.24]], ['head', [0, 0.585, 0.222], [0.095, 0.07, 0.08]]];
for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R';
  HIT.push(['arm' + n, [s * 0.15, 0.335, 0.022], [0.05, 0.05, 0.05]], ['elbow' + n, [s * 0.2, 0.292, 0.035], [0.05, 0.05, 0.05]], ['hand' + n, HA.map((v, i) => i ? v : v * s), [0.056, 0.058, 0.056]],
    ['leg' + n, [s * 0.09, 0.11, 0.006], [0.066, 0.07, 0.066]], ['foot' + n, [s * 0.098, 0.044, 0.045], [0.062, 0.05, 0.085]]); }
for (let i = 1; i < TN; i++) { const r = tailR((i + 0.4) * TSEG / TL); HIT.push(['tail' + i, T0.map((v, k) => v + TAX[k] * TSEG * (i + 0.4)), [r, r, r]]); }

/* where the tail lies when he is curled up (directions in his own space, one per tail bone) */
const CURL_HIPS = { p: V(0.17, 0.185, -0.03), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.4, -1.4, 0, 'YXZ')) };
const CURL_HEAD = { p: V(-0.255, 0.04, 0.06), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.16, 0.2, 'YXZ')) };
const CURL_TAIL = (() => {
  const dirs = [[1, 0.0, 0.15], [0.62, -0.55, 0.55], [0.12, -0.6, 0.8], [-0.5, -0.2, 0.85], [-0.93, 0, 0.36], [-1, 0, 0.02], [-1, -0.05, -0.12]], out = []; let Q = CURL_HIPS.q.clone();
  for (const d of dirs) { const cur = V(...TAX).applyQuaternion(Q), N = new THREE.Quaternion().setFromUnitVectors(cur, V(...d).normalize()).multiply(Q); out.push(Q.clone().invert().multiply(N)); Q = N; }
  return out;
})();

export function createHero({ shells = 18 } = {}) {
  const S = sculpt(), hero = new THREE.Group(), root = new THREE.Group(); hero.name = 'Nilo'; hero.add(root);
  /* skeleton */
  const bones = BONES.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; }), rest = [];
  BONES.forEach(([, p, at], i) => { const q = p < 0 ? [0, 0, 0] : BONES[p][2]; rest[i] = V(at[0] - q[0], at[1] - q[1], at[2] - q[2]); bones[i].position.copy(rest[i]); (p < 0 ? root : bones[p]).add(bones[i]); });
  const bone = (n) => bones[BI[n]], R = (n) => rest[BI[n]];
  const inv = BONES.map(([, , a]) => new THREE.Matrix4().makeTranslation(-a[0], -a[1], -a[2])), skeleton = new THREE.Skeleton(bones, inv);
  /* skin and fur */
  const tex = new THREE.Data3DTexture(S.tex, S.T, S.T, S.T); tex.format = THREE.RGFormat; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const U = { uTex: { value: tex } }; for (const k of ['uOpen', 'uSmile', 'uWide', 'uRound', 'uBrowY', 'uBrowTilt', 'uBlush', 'uHappy']) U[k] = { value: 0 };
  const fill = (g) => { g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(S.col, 3)); g.setAttribute('comb', new THREE.BufferAttribute(S.comb, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(S.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(S.sw, 4)); g.setIndex(new THREE.BufferAttribute(S.idx, 1)); g.boundingSphere = new THREE.Sphere(V(0, 0.5, -0.1), 1.2); return g; };
  const skin = new THREE.SkinnedMesh(fill(new THREE.BufferGeometry()), furMaterial(U, 0));
  const fg = fill(new THREE.InstancedBufferGeometry()); fg.instanceCount = shells; fg.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(shells).map((_, i) => (i + 1) / shells), 1));
  const fur = new THREE.SkinnedMesh(fg, furMaterial(U, 1)); skin.name = 'skin'; fur.name = 'fur';
  for (const m of [skin, fur]) { m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(V(0, 0.5, 0), 1.6); root.add(m); }
  skin.castShadow = true;
  /* eyes */
  const none = { uLook: { value: new THREE.Vector2() }, uIris: { value: 1 }, uWet: { value: 0 } }, EU = { uLook: { value: new THREE.Vector2() }, uIris: { value: 0.95 }, uWet: { value: 0 } };
  const eyeM = glossy({ roughness: 0.12, metalness: 0 }, EYE_GLSL, EU, 'eye'), headAt = BONES[BI.head][2];
  const lashM = new THREE.MeshLambertMaterial({ color: '#2a130c' });
  const ballG = new THREE.SphereGeometry(1, 48, 32), lashG = new THREE.TorusGeometry(1.06, 0.042, 10, 56, Math.PI).rotateX(Math.PI / 2);
  { const p = lashG.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 0.12 + 0.88 * Math.pow(Math.max(Math.sin(a), 0), 0.5), x = Math.cos(a) * 1.06, z = Math.sin(a) * 1.06; p.setXYZ(i, x + (p.getX(i) - x) * k, p.getY(i) * k, z + (p.getZ(i) - z) * k); } }
  const LS = 0.085, lidG = (inst, low) => {                                             // lids in true size, with the same fur as the head
    const b = new THREE.SphereGeometry(1.05 * LS, 48, 22, 0, Math.PI * 2, 0, Math.PI / 2), g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), n = b.attributes.position.count, co = new Float32Array(n * 3), cb = new Float32Array(n * 4), nn = b.attributes.normal;
    for (let i = 0; i < n; i++) { const y = nn.getY(i); co.set(C.orange, i * 3); const h = Math.sqrt(Math.max(1 - y * y, 0)) || 1; cb.set([nn.getX(i) * y / h, -h, nn.getZ(i) * y / h, 0.0032 * sstep(0, 0.3, y) + 0.001], i * 4); }
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, b.attributes[k]); g.setAttribute('color', new THREE.BufferAttribute(co, 3)); g.setAttribute('comb', new THREE.BufferAttribute(cb, 4)); g.setIndex(b.index);
    if (inst) { g.instanceCount = 9; g.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(9).map((_, i) => (i + 1) / 9), 1)); } return g;
  }, lidA = [lidG(false, 0), lidG(false, 1)], lidB = [lidG(true, 0), lidG(true, 1)], lidSkin = furMaterial(U, 0); lidSkin.side = THREE.DoubleSide;
  const lid = (w) => { const g = new THREE.Group(), b = new THREE.Mesh(lidB[w], fur.material); b.frustumCulled = false; g.add(new THREE.Mesh(lidA[w], lidSkin), b); g.scale.setScalar(1 / LS); return g; };
  const paintLow = (rx) => {                                                       // the lower lid takes the colour of the face behind it: orange above, cream below
    const p = lidA[1].attributes.position, c = Math.cos(rx), n = Math.sin(rx);
    for (const g of [lidA[1], lidB[1]]) { const a = g.attributes.color; for (let i = 0; i < p.count; i++) { const m = sstep(-0.62, -0.86, (p.getY(i) * c - p.getZ(i) * n) / (1.05 * LS)); a.setXYZ(i, mix(C.orange[0], C.cream[0], m), mix(C.orange[1], C.cream[1], m), mix(C.orange[2], C.cream[2], m)); } a.needsUpdate = true; }
  };
  const eyes = [1, -1].map((s) => {
    const g = new THREE.Group(), n = EYE.n.clone(); n.x *= s; g.position.set(EYE.c.x * s, EYE.c.y - headAt[1], EYE.c.z); g.quaternion.setFromUnitVectors(V(0, 0, 1), n);
    const ball = new THREE.Mesh(ballG, eyeM), up = new THREE.Group(), lo = new THREE.Group(), l2 = lid(1); up.add(lid(0), new THREE.Mesh(lashG, lashM)); l2.rotation.x = Math.PI; lo.add(l2);
    g.add(ball, up, lo); bone('head').add(g); return { g, up, lo, l2 };
  });
  /* nose */
  const ng = new THREE.SphereGeometry(1, 32, 24), np = ng.attributes.position; for (let i = 0; i < np.count; i++) np.setX(i, np.getX(i) * (0.80 + 0.26 * np.getY(i)));
  ng.computeVertexNormals();
  const noseM = glossy({ color: '#1d1113', roughness: 0.3 }, 'totalEmissiveRadiance+=vec3(1.,.95,.92)*.65*spot(vP.xy,vec2(-.22,.42),vec2(.30,.17),.35)*step(0.,vP.z);', none, 'nose');
  const nose = new THREE.Mesh(ng, noseM); nose.scale.set(0.034, 0.0225, 0.021); nose.position.set(0, 0.627 - headAt[1], faceZ(0, 0.627) - 0.002); nose.rotation.x = -0.3; bone('head').add(nose);
  /* scarf */
  const knit = knitTexture(), cloth = new THREE.MeshStandardMaterial({ color: '#19a39b', roughness: 0.95, map: knit, bumpMap: knit, bumpScale: 1.2 }), clothV = cloth.clone(); clothV.vertexColors = true;
  const scarf = new THREE.Group(), cAt = BONES[BI.chest][2]; scarf.position.set(0, 0.412 - cAt[1], 0.002); bone('chest').add(scarf);
  const kg = new THREE.SphereGeometry(1, 28, 20); { const p = kg.attributes.position, uv = kg.attributes.uv; for (let i = 0; i < p.count; i++) { const k = 1 + 0.07 * Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 3 + p.getZ(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 5); } kg.computeVertexNormals(); }
  const knot = new THREE.Mesh(kg, cloth); knot.scale.set(0.043, 0.046, 0.032); knot.position.set(0.078, -0.022, 0.142); knot.rotation.set(0.1, 0.45, 0.2);
  const cloths = [new THREE.Mesh(wrapGeometry(0.130, -0.014, 0.046, 0.036, 0.012, 0), cloth), new THREE.Mesh(wrapGeometry(0.124, 0.022, 0.044, 0.030, 0.006, 2.1), cloth), knot];
  cloths.forEach((m) => { m.castShadow = m.receiveShadow = true; scarf.add(m); });
  /* bell */
  const bell = new THREE.Group(); bell.position.set(-0.004, -0.046, 0.166); scarf.add(bell);
  const gold = glossy({ color: '#f7b52c', roughness: 0.3, metalness: 0.25, emissive: '#5a3000', emissiveIntensity: 0.5 }, 'totalEmissiveRadiance+=vec3(1.,.93,.7)*.8*spot(vP.xy,vec2(-.38,.42),vec2(.24,.2),.4)*step(0.,vP.z);', none, 'bell'), goldP = new THREE.MeshStandardMaterial({ color: '#e59c1a', roughness: 0.35, metalness: 0.25, emissive: '#5a3000', emissiveIntensity: 0.5 }), dark = new THREE.MeshStandardMaterial({ color: '#3a1d08', roughness: 0.8 });
  const bb = (g, m, x, y, z, s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(...s); o.castShadow = true; bell.add(o); return o; };
  const ringG = new THREE.TorusGeometry(0.011, 0.0035, 10, 24), bandG = new THREE.TorusGeometry(1, 0.09, 10, 40).rotateX(Math.PI / 2);
  bb(ringG, goldP, 0, -0.004, 0, [1, 1, 1]); bb(ballG, gold, 0, -0.042, 0, [0.031, 0.031, 0.031]); bb(bandG, goldP, 0, -0.042, 0, [0.0312, 0.0312, 0.0312]);
  bb(ballG, dark, 0, -0.0555, 0.0258, [0.0058, 0.0058, 0.004]); bb(ballG, dark, 0, -0.064, 0.0205, [0.0022, 0.010, 0.0045]).rotation.x = 0.65;
  const ends = [new Ribbon(clothV, 0.27, 0.078), new Ribbon(clothV, 0.33, 0.082)]; ends.forEach((e) => root.add(e.mesh));
  const START = [{ p: V(0.082, -0.035, 0.150), s: V(1, 0, 0), o: V(0.1, 0, 1), sc: 1 }, { p: V(0.082, -0.005, -0.128), s: V(-1, 0, 0), o: V(0.1, 0, -1), sc: 1 }];

  /* ---------- posing ---------- */
  const H = (hero.handles = {}); for (const k in HANDLES) H[k] = HANDLES[k][0];
  const E = new THREE.Euler(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qa = new THREE.Quaternion(), va = V(0, 0, 0), vb = V(0, 0, 0), m1 = new THREE.Matrix4();
  const eul = (x, y, z, o = 'YXZ', t = q1) => t.setFromEuler(E.set(x, y, z, o));
  const rel = bones.map(() => new THREE.Matrix4()), relUpdate = () => BONES.forEach(([, p], i) => { bones[i].updateMatrix(); p < 0 ? rel[i].copy(bones[i].matrix) : rel[i].multiplyMatrices(rel[p], bones[i].matrix); });
  const slerpDir = (a, b, t, out) => { const w = Math.acos(clamp(a.dot(b), -1, 1)), s = Math.sin(w); if (s < 1e-4) return out.copy(t < 0.5 ? a : b); const k = Math.sin((1 - t) * w) / s, l = Math.sin(t * w) / s; return out.set(a.x * k + b.x * l, a.y * k + b.y * l, a.z * k + b.z * l).normalize(); };
  const ARM = [1, -1].map((s) => ({ bind: V(s * (HA[0] - SH[0]), HA[1] - SH[1], HA[2] - SH[2]).normalize(), rest: V(s * 0.58, -0.79, 0.24).normalize(), fwd: V(s * 0.02, 0.06, 1).normalize(), up: V(s * 0.78, 0.60, 0.36).normalize(), curl: (s > 0 ? V(0.62, 0.66, 0.36) : V(-0.35, 0.9, 0.3)).normalize() }));

  hero.update = () => {
    const h = H, c = sstep(0, 1, h.curl), awake = 1 - c, sit = h.sit * awake, wk = h.walkAmount * awake * (1 - sit), ph = h.walk * Math.PI * 2;
    const { happy, sad, surprised: sur } = h, sq = clamp(h.squash, -1.5, 1.5), sy = sq > 0 ? 1 / (1 + 0.42 * sq) : 1 - 0.32 * sq;
    root.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); root.position.y = h.lift;
    /* hips and chest */
    const sw = Math.sin(ph) * 0.55 * wk, hips = bone('hips'), chest = bone('chest'), head = bone('head');
    hips.position.set(0, 0.2 - 0.072 * sit - 0.16 * (1 - Math.cos(sw)), 0).lerp(CURL_HIPS.p, c);
    hips.quaternion.copy(eul(h.leanForward * 0.12 * (1 - sit) - 0.06 * sit + 0.05 * wk, Math.sin(ph) * 0.10 * wk, -h.leanSide * 0.10 + Math.cos(ph) * 0.045 * wk)).slerp(CURL_HIPS.q, c);
    chest.quaternion.copy(eul(h.leanForward * 0.32 + 0.05 * sad - 0.05 * sur, -Math.sin(ph) * 0.18 * wk, -h.leanSide * 0.22 - Math.cos(ph) * 0.05 * wk)); chest.quaternion.slerp(q2.identity(), c);
    /* head */
    head.position.copy(R('head')); head.quaternion.copy(eul(h.headNod * 0.5 + 0.12 * sad - 0.07 * sur - 0.05 * happy - h.leanForward * 0.22, h.headTurn, -h.headTilt * 0.42 + h.leanSide * 0.14));
    if (c > 0) {
      m1.compose(hips.position, hips.quaternion, va.set(1, 1, 1)).multiply(qaMat(R('chest'), chest.quaternion)); const cp = CURL_HEAD.p.clone().applyMatrix4(m1.clone().invert()); qa.setFromRotationMatrix(m1).invert().multiply(CURL_HEAD.q);
      head.position.lerp(cp, c); q2.copy(head.quaternion); head.quaternion.slerp(qa.multiply(q2), c);
    }
    /* ears */
    [['earL', 1], ['earR', -1]].forEach(([n, s]) => {
      const e = clamp(h.ears + h[n] + 0.25 * happy + 0.7 * sur - 0.85 * sad - 0.25 * c, -1.3, 1.3), d = Math.max(-e, 0), u = Math.max(e, 0);
      bone(n).quaternion.copy(eul(-0.45 * d + 0.06 * u, s * 0.25 * d, -s * (0.75 * d - 0.16 * u), 'ZXY')); bone(n).position.copy(R(n)).addScaledVector(EA, 0).setY(R(n).y + 0.008 * u - 0.006 * d);
    });
    /* arms */
    [['L', 1], ['R', -1]].forEach(([n, s], k) => {
      const A = ARM[k], wave = h['arm' + n + 'Wave'], up = Math.max(h['arm' + n + 'Up'], wave), fw = h['arm' + n + 'Forward'], sn = Math.sin(h.waveTime * Math.PI * 3.2) * wave;
      slerpDir(A.rest, A.fwd, fw, va); slerpDir(va, A.up, up, vb);
      const sg = -Math.sin(ph) * s * 0.55 * wk * (1 - up) * (1 - fw); vb.applyQuaternion(eul(sg, 0, -s * sn * 0.16)); vb.applyQuaternion(eul(-0.25 * sit * (1 - up) * (1 - fw), 0, 0)); if (c > 0) slerpDir(va.copy(vb), A.curl, c, vb);
      bone('arm' + n).quaternion.setFromUnitVectors(A.bind, vb); bone('arm' + n).position.copy(R('arm' + n)); bone('arm' + n).position.y += 0.022 * up * awake; bone('arm' + n).position.x += s * 0.006 * up;
      const st = 1 + awake * (0.34 * up + 0.16 * fw * (1 - up)) + 0.3 * c;
      const bend = bone('elbow' + n); bend.position.copy(R('elbow' + n)).multiplyScalar(st); bend.quaternion.copy(eul(0, 0, 0)); bone('hand' + n).position.copy(R('hand' + n)).multiplyScalar(st);
      if (wave) { va.set(0, 0, 1).applyQuaternion(qa.copy(bone('arm' + n).quaternion).invert()); bend.quaternion.setFromAxisAngle(va, -s * sn * 0.45); }
    });
    /* legs */
    [['L', 1], ['R', -1]].forEach(([n, s]) => {
      const a = -sw * s, L = bone('leg' + n), F = bone('foot' + n), li = Math.max(0, Math.cos(ph) * s) * wk; L.position.copy(R('leg' + n)); L.position.y += 0.04 * li - 0.004 * sit; L.position.z += 0.062 * sit; L.position.x += s * 0.012 * sit;
      const fold = Math.max(sit * 1.42, c * 1.4); L.quaternion.copy(eul(a - fold, s * 0.30 * sit, 0)); F.position.copy(R('foot' + n)); F.quaternion.copy(eul(-a + 0.25 * li + 0.12 * sit, 0, 0));
    });
    /* tail */
    const lift = h.tailLift + 0.25 * happy + 0.2 * sur - 0.6 * sad, B0 = [0.12, 0.24, 0.33, 0.34, 0.24, 0.02, -0.22];
    for (let i = 0; i < TN; i++) {
      const b = bone('tail' + i), wag = h.tailWag * (i ? 0.17 : 0.45) + Math.sin(ph - i * 0.5) * 0.07 * wk;
      b.position.copy(R('tail' + i)); if (i) b.position.multiplyScalar(1 + 0.42 * c);
      b.quaternion.copy(eul(B0[i] + lift * (i < 4 ? 0.13 : 0.02) + h.tailCurl * (i > 1 ? 0.24 : 0) + sit * (i === 0 ? 0.22 : i === 1 ? 0.1 : 0), (i ? 0.085 : 0.42) - wag, 0)).slerp(CURL_TAIL[i], c);
    }
    /* face */
    U.uOpen.value = clamp(h.mouth + 0.38 * happy * (1 - sur) + 0.62 * sur, 0, 1.15); U.uSmile.value = clamp(0.95 + 0.75 * happy - 2.2 * sad - 0.75 * sur, -1.4, 1.9); U.uRound.value = clamp(sur, 0, 1);
    U.uWide.value = 0.047 + 0.013 * happy - 0.006 * sad - 0.017 * sur + 0.004 * h.mouth; U.uBrowY.value = 0.036 * sur + 0.012 * happy + 0.004 * sad; U.uBrowTilt.value = -0.12 - 0.62 * sad - 0.12 * happy; U.uBlush.value = 0.30 + 0.28 * happy; U.uHappy.value = happy;
    EU.uLook.value.set(clamp(h.lookX, -1.3, 1.3), clamp(h.lookY, -1.3, 1.3)); EU.uIris.value = 0.95 - 0.17 * clamp(sur, 0, 1); EU.uWet.value = sad;
    eyes.forEach((e, k) => {
      const b = clamp(h.blink + (k ? h.blinkR : h.blinkL), 0, 1), k2 = 1 + 0.10 * sur; e.g.scale.set(EYE.r.x * k2, EYE.r.y * k2, EYE.r.z * (1 + 0.04 * sur) * (1 - 0.30 * sstep(0.45, 1, b)));
      const shut = mix(-0.42, 0.42, clamp(happy, 0, 1)), oU = 1.24 - 0.42 * sad - 0.08 * happy + 0.1 * sur + 0.25 * Math.min(h.lookY, 0), oL = -1.35 + 0.55 * happy + 0.1 * sad;
      e.up.rotation.x = -mix(oU, shut, b); e.lo.rotation.x = -mix(oL, shut - 0.03, b); e.up.rotation.z = (k ? 1 : -1) * 0.16 * sad * (1 - b);
    });
    paintLow(eyes[0].lo.rotation.x + Math.PI);
    /* scarf: rings on the chest, ends hang by gravity and wind */
    scarf.rotation.set(0, 2.1 * c, 0); scarf.updateMatrix(); relUpdate();
    const cq = new THREE.Quaternion().setFromRotationMatrix(rel[BI.chest]).multiply(scarf.quaternion), toRoot = m1.multiplyMatrices(rel[BI.chest], scarf.matrix).clone();
    const wt = h.windTime * 6.4, wd = va.set(Math.sin(h.windDir), 0, Math.cos(h.windDir)).clone(), wn = clamp(h.wind, 0, 1.3);
    vb.set(0, -1, 0).addScaledVector(wd, 0.35 * wn * (1 + 0.4 * Math.sin(wt))).normalize().applyQuaternion(q2.copy(cq).invert()); if (vb.z < -0.1) { vb.z = -0.1; vb.normalize(); } bell.quaternion.setFromUnitVectors(va.set(0, -1, 0), vb);
    const hits = HIT.map(([n, m, r]) => { const M = rel[BI[n]].clone().multiply(inv[BI[n]]); return { M, I: M.clone().invert(), m, r }; });
    ends.forEach((e, k) => {
      const A = START[k], p = A.p.clone().applyMatrix4(toRoot), side = A.s.clone().applyQuaternion(cq), out = A.o.clone().applyQuaternion(cq), seg = e.len / ROWS, d = V(0, 0, 0), t = V(0, 0, 0);
      out.y *= awake; for (let i = 0; i <= ROWS; i++) {
        const f = i / ROWS, w = wn * sstep(-0.1, 0.45, f), rip = Math.sin(wt - i * 0.34 + k * 1.9);
        if (i) {
          d.set(0, -1, 0).multiplyScalar(1 - 0.86 * Math.min(w, 1)).addScaledVector(wd, w * 1.05); d.y += w * (0.06 + 0.42 * rip * (0.4 + 0.6 * f)); d.addScaledVector(out, 0.10 * sstep(0.2, 0, f) + 0.25 * w * (0.4 + rip * 0.5) * (1 - f * 0.4)); d.addScaledVector(out, 0.16 * Math.sin(i * 0.3 + k * 1.3 - 0.6) * (1 - Math.min(w, 1)) * awake); d.normalize();
          if (c > 0) d.add(t.set(k ? 0.8 : 1.5, 0.15, k ? -0.5 : 0.35).multiplyScalar(c)).normalize();
          p.addScaledVector(d, seg);
          for (let it = 0; it < 2; it++) for (const o of hits) {
            t.copy(p).applyMatrix4(o.I); const mg = 0.033 * sstep(0, 0.2, f), a = o.r[0] + mg, b = o.r[1] + mg, g = o.r[2] + mg, x = (t.x - o.m[0]) / a, y = (t.y - o.m[1]) / b, z = (t.z - o.m[2]) / g, l = Math.hypot(x, y, z);
            if (l < 1 && l > 1e-3) { t.set(o.m[0] + x / l * a, o.m[1] + y / l * b, o.m[2] + z / l * g).applyMatrix4(o.M); p.lerp(t, sstep(0, 0.15, f)); }
          }
          p.y = Math.max(p.y, 0.012);
        }
        e.pts[i].copy(p); e.sd[i].copy(side).applyQuaternion(eul(0, (k ? 0.55 : -0.42) * f * awake, 0)).multiplyScalar(1 - Math.min(w, 1) + Math.abs(wd.z) * w).add(t.set(0, side.x >= 0 ? wd.x : -wd.x, 0).multiplyScalar(w));
      }
      for (let r = 0; r < 3; r++) for (let i = 1; i < ROWS; i++) e.pts[i].lerp(t.addVectors(e.pts[i - 1], e.pts[i + 1]).multiplyScalar(0.5), 0.5);
      e.write();
    });
    return hero;
  };
  function qaMat(p, q) { return new THREE.Matrix4().compose(p, q, V(1, 1, 1)); }
  hero.set = (v = {}) => { for (const k in v) { if (!(k in HANDLES)) throw new Error('Nilo has no handle "' + k + '". Handles: ' + Object.keys(HANDLES).join(', ')); H[k] = v[k]; } return hero.update(); };
  hero.pose = (v = {}) => { for (const k in HANDLES) H[k] = HANDLES[k][0]; return hero.set(v); };
  hero.dispose = () => { hero.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); tex.dispose(); knit.dispose(); skeleton.dispose(); };
  hero.userData.skin = skin; hero.userData.bones = Object.fromEntries(bones.map((b) => [b.name, b]));
  hero.pose({}); return hero;
}
