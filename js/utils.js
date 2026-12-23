"use strict";
/* ------------------------------------------------------------------
   utils.js
   Small helpers used by every other file.
------------------------------------------------------------------- */

const TAU = Math.PI * 2;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* Move a towards b at a steady feel, whatever the frame rate is. */
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (lo = 0, hi = 1) => lo + Math.random() * (hi - lo);
const pick = list => list[Math.floor(Math.random() * list.length)];

/* Shortest signed difference between two angles. */
function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/* 1380 minutes -> "11:00 PM" */
function clockText(minutes) {
  const m = Math.floor(minutes);
  let h = Math.floor(m / 60) % 24;
  const pm = h >= 12;
  h = h % 12 || 12;
  return h + ":" + String(m % 60).padStart(2, "0") + (pm ? " PM" : " AM");
}

/* Shared scratch vectors, so the game does not create garbage every frame. */
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(),
      V4 = new THREE.Vector3(), V5 = new THREE.Vector3();
const M1 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0), FORWARD = new THREE.Vector3(0, 0, 1);

function randomUnit(out = new THREE.Vector3()) {
  const z = rand(-1, 1), a = rand(0, TAU), r = Math.sqrt(1 - z * z);
  return out.set(r * Math.cos(a), r * Math.sin(a), z);
}

/* Remembers settings and unlocked levels in this browser. Some browsers
   block storage for local files, so every call is protected. */
const Save = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem("plaque." + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("plaque." + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }
};

/* Join several simple geometries into one, so they draw in a single call.
   Every part must have position and normal. "tag" fills an extra number
   per vertex that the shaders use to tell the parts apart. */
function mergeParts(parts) {
  let count = 0, indexCount = 0;
  const flat = parts.map(p => {
    const g = p.geometry.index ? p.geometry : (() => {
      const n = p.geometry.attributes.position.count, idx = new Uint32Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      p.geometry.setIndex(new THREE.BufferAttribute(idx, 1));
      return p.geometry;
    })();
    if (p.matrix) g.applyMatrix4(p.matrix);
    count += g.attributes.position.count;
    indexCount += g.index.count;
    return { g, tag: p.tag || 0, color: p.color ? new THREE.Color(p.color) : null, tagFn: p.tagFn };
  });
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), tag = new Float32Array(count);
  const col = new Float32Array(count * 3).fill(1), index = new Uint32Array(indexCount);
  let v = 0, i = 0;
  for (const { g, tag: t, color, tagFn } of flat) {
    const p = g.attributes.position, n = g.attributes.normal;
    pos.set(p.array.subarray(0, p.count * 3), v * 3);
    nor.set(n.array.subarray(0, n.count * 3), v * 3);
    for (let k = 0; k < p.count; k++) {
      tag[v + k] = tagFn ? tagFn(p.getX(k), p.getY(k), p.getZ(k), k) : t;
      if (color) color.toArray(col, (v + k) * 3);
    }
    for (let k = 0; k < g.index.count; k++) index[i + k] = g.index.getX(k) + v;
    v += p.count; i += g.index.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("aTag", new THREE.BufferAttribute(tag, 1));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/* A tube that follows a curve and changes thickness. radius(t) gives the
   thickness from 0 (start) to 1 (end). Used for arms, legs, spikes, vessels. */
function taperedTube(points, segments, sides, radius) {
  const curve = points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points);
  const f = curve.computeFrenetFrames(segments, false);
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, c = curve.getPointAt(t), r = radius(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU;
      V1.copy(f.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a));
      nor.push(V1.x, V1.y, V1.z);
      pos.push(c.x + V1.x * r, c.y + V1.y * r, c.z + V1.z * r);
    }
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/* Evenly spread directions over a ball. */
function spreadDirections(n) {
  const out = [], golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) * 2 / n, r = Math.sqrt(1 - y * y);
    out.push(new THREE.Vector3(Math.cos(golden * i) * r, y, Math.sin(golden * i) * r));
  }
  return out;
}

/* Shortest distance between two line pieces, p to p+d and a to b. */
function segmentDistance(p, d, a, b) {
  const u = V1.copy(d), v = V2.subVectors(b, a), w = V3.subVectors(p, a);
  const uu = u.dot(u), uv = u.dot(v), vv = v.dot(v), uw = u.dot(w), vw = v.dot(w);
  const D = uu * vv - uv * uv;
  let s = D < 1e-6 ? 0 : clamp((uv * vw - vv * uw) / D, 0, 1);
  const t = vv < 1e-6 ? 0 : clamp((uv * s + vw) / vv, 0, 1);
  s = uu < 1e-6 ? 0 : clamp((uv * t - uw) / uu, 0, 1);
  return V4.copy(w).addScaledVector(u, s).addScaledVector(v, -t).length();
}
