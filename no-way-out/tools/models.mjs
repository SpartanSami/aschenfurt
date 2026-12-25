// 3D-Modelle (Poly Haven, CC0) fürs Spiel aufbereiten – Teil 1: Geometrie.
// Aufruf: node tools/models.mjs <roh-ordner> <ausgabe-ordner> [--nodes] [name …]
// Liest glTF, fasst Teile zusammen, verringert die Dreiecke (zwei Stufen) und schreibt gepackte, komprimierte Zahlenreihen.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { MeshoptSimplifier } from 'meshoptimizer';
const [raw, out, ...rest] = process.argv.slice(2), showNodes = rest.includes('--nodes'), only = rest.filter((a) => !a.startsWith('--'));
const list = JSON.parse(fs.readFileSync(new URL('./model_list.json', import.meta.url), 'utf8'));
fs.mkdirSync(out, { recursive: true }); await MeshoptSimplifier.ready;
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], [p, q, r] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, p, q, r, 1];
};
const COMP = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function load(id) {
  const dir = path.join(raw, id), j = JSON.parse(fs.readFileSync(path.join(dir, id + '.gltf'), 'utf8'));
  const bufs = j.buffers.map((b) => { const p = path.normalize(path.join(dir, b.uri)); if (!p.startsWith(path.normalize(dir) + path.sep)) throw new Error('Pfad'); const d = fs.readFileSync(p); return d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength); });
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], [T, mx] = COMP[a.componentType], n = NUM[a.type], st = v.byteStride || T.BYTES_PER_ELEMENT * n, base = (v.byteOffset || 0) + (a.byteOffset || 0), o = new Float64Array(a.count * n);
    for (let k = 0; k < a.count; k++) { const t = new T(bufs[v.buffer].slice(base + k * st, base + k * st + T.BYTES_PER_ELEMENT * n)); for (let c = 0; c < n; c++) o[k * n + c] = a.normalized ? t[c] / mx : t[c]; }
    return o;
  };
  const prims = [], walk = (i, m) => {
    const n = j.nodes[i], w = mul(m, trs(n));
    if (n.mesh !== undefined) for (const p of j.meshes[n.mesh].primitives) prims.push({ node: n.name || '', w, pos: acc(p.attributes.POSITION), nrm: acc(p.attributes.NORMAL), uv: p.attributes.TEXCOORD_0 !== undefined ? acc(p.attributes.TEXCOORD_0) : null, idx: acc(p.indices), mat: p.material ?? 0 });
    for (const c of n.children || []) walk(c, w);
  };
  for (const r of j.scenes[j.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return { j, prims };
}
const zz = (d) => ((d << 1) ^ (d >> 31)) & 0xffff;
const planes = (arr) => { const n = arr.length, o = Buffer.alloc(n * 2); let p = 0; for (let i = 0; i < n; i++) { const d = ((arr[i] - p + 98304) & 0xffff) - 32768, v = zz(d); p = arr[i]; o[i] = v & 255; o[n + i] = v >> 8; } return o; };   // Differenzen, Zickzack, Bytes getrennt
const names = Object.keys(list).filter((k) => k !== '_' && (!only.length || only.includes(k))); const info = {};
for (const name of names) {
  const [id, t0, t1, tex, o = {}] = list[name]; const { j, prims } = load(id);
  const bb = (p) => { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < p.pos.length; k += 3) for (let c = 0; c < 3; c++) { const v = p.w[c] * p.pos[k] + p.w[4 + c] * p.pos[k + 1] + p.w[8 + c] * p.pos[k + 2] + p.w[12 + c]; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); } return [lo, hi]; };
  if (showNodes) { console.log('##', name, id); for (const p of prims) { const [l, h] = bb(p); console.log('  ', p.node, 'mat', p.mat, j.materials[p.mat].name, j.materials[p.mat].alphaMode || '', (p.idx.length / 3) + ' Dr.', l.map((v) => v.toFixed(2)).join(','), '→', h.map((v) => v.toFixed(2)).join(',')); } continue; }
  let use = prims.filter((p) => (!o.node || new RegExp(o.node).test(p.node)) && !(o.not && new RegExp(o.not).test(p.node + '|' + j.materials[p.mat].name)) && (o.blend || (j.materials[p.mat].alphaMode || 'OPAQUE') !== 'BLEND'));
  const mats = [...new Set(use.map((p) => p.mat))];
  // Teile zu einem Netz verbinden (Weltlage eingerechnet); mehrere Materialien liegen nebeneinander im Bild (u-Bereich je Zelle)
  const P = [], N = [], U = [], I = []; let warn = '';
  for (const p of use) {
    const b = P.length / 3, w = p.w, det = w[0] * (w[5] * w[10] - w[6] * w[9]) - w[4] * (w[1] * w[10] - w[2] * w[9]) + w[8] * (w[1] * w[6] - w[2] * w[5]), cell = mats.indexOf(p.mat);
    for (let k = 0; k < p.pos.length; k += 3) {
      for (let c = 0; c < 3; c++) P.push(w[c] * p.pos[k] + w[4 + c] * p.pos[k + 1] + w[8 + c] * p.pos[k + 2] + w[12 + c]);
      const v = [0, 1, 2].map((c) => w[c] * p.nrm[k] + w[4 + c] * p.nrm[k + 1] + w[8 + c] * p.nrm[k + 2]), l = Math.hypot(...v) || 1; N.push(v[0] / l, v[1] / l, v[2] / l);
      let u = p.uv ? p.uv[k / 3 * 2] : 0, q = p.uv ? p.uv[k / 3 * 2 + 1] : 0;
      if (mats.length > 1) { if (u < -0.02 || u > 1.02 || q < -0.02 || q > 1.02) warn = ' UV außerhalb der Zelle'; u = (Math.min(0.998, Math.max(0.002, u - Math.floor(Math.min(u, 0.9999)))) + cell) / mats.length; }
      U.push(u, 1 - q);
    }
    for (let k = 0; k < p.idx.length; k += 3) { const [a, c, d] = [p.idx[k], p.idx[k + 1], p.idx[k + 2]]; if (det < 0) I.push(b + a, b + d, b + c); else I.push(b + a, b + c, b + d); }
  }
  if (o.cut) { const keep = []; for (let k = 0; k < I.length; k += 3) if ((P[I[k] * 3 + 1] + P[I[k + 1] * 3 + 1] + P[I[k + 2] * 3 + 1]) / 3 > o.cut) keep.push(I[k], I[k + 1], I[k + 2]); I.length = 0; for (const i of keep) I.push(i); const seen = new Set(I); for (let k = 0; k < P.length / 3; k++) if (!seen.has(k)) P[k * 3 + 1] = Math.max(P[k * 3 + 1], o.cut); }   // Sockel abschneiden
  // Verschweißen gleicher Eckpunkte, Ursprung: Mitte am Boden
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < P.length; k++) { lo[k % 3] = Math.min(lo[k % 3], P[k]); hi[k % 3] = Math.max(hi[k % 3], P[k]); }
  const key = new Map(), re = [], p2 = [], a2 = [];
  for (let k = 0; k < P.length / 3; k++) {
    const s = [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]].map((v) => Math.round(v * 1e5)).join() + '|' + [N[k * 3], N[k * 3 + 1], N[k * 3 + 2]].map((v) => Math.round(v * 50)).join() + '|' + [U[k * 2], U[k * 2 + 1]].map((v) => Math.round(v * 4096)).join();
    let i = key.get(s); if (i === undefined) { i = p2.length / 3; key.set(s, i); p2.push(P[k * 3] - (o.raw ? 0 : (lo[0] + hi[0]) / 2), P[k * 3 + 1] - (o.raw ? 0 : lo[1]), P[k * 3 + 2] - (o.raw ? 0 : (lo[2] + hi[2]) / 2)); a2.push(N[k * 3], N[k * 3 + 1], N[k * 3 + 2], U[k * 2], U[k * 2 + 1]); } re.push(i);
  }
  let idx = new Uint32Array(I.map((i) => re[i])); const pos = new Float32Array(p2), att = new Float32Array(a2), span = Math.max(...hi.map((h, c) => h - lo[c]));
  const simp = (ix, tris, err) => { const [r, e] = MeshoptSimplifier.simplifyWithAttributes(ix, pos, 3, att, 5, [0.5 * (o.nw ?? 1), 0.5 * (o.nw ?? 1), 0.5 * (o.nw ?? 1), 0.6, 0.6], null, tris * 3, err, o.prune === false ? [] : ['Prune']); return [r, e]; };
  const before = idx.length / 3; let e0 = 0, e1 = 0; if (before > t0) [idx, e0] = simp(idx, t0, o.err || 0.06);
  let idy = idx; if (idx.length / 3 > t1) [idy, e1] = simp(idx, t1, (o.err || 0.06) * 2);
  // nur benutzte Eckpunkte behalten, in Reihenfolge der Benutzung
  const map = new Map(), order = []; for (const i of idx) if (!map.has(i)) { map.set(i, order.length); order.push(i); } for (const i of idy) if (!map.has(i)) { map.set(i, order.length); order.push(i); }
  const n = order.length; if (n > 65535) throw new Error(name + ': zu viele Eckpunkte');
  const pl = [1e9, 1e9, 1e9], ph = [-1e9, -1e9, -1e9], ul = [1e9, 1e9], uh = [-1e9, -1e9];
  for (const i of order) { for (let c = 0; c < 3; c++) { pl[c] = Math.min(pl[c], pos[i * 3 + c]); ph[c] = Math.max(ph[c], pos[i * 3 + c]); } for (let c = 0; c < 2; c++) { ul[c] = Math.min(ul[c], att[i * 5 + 3 + c]); uh[c] = Math.max(uh[c], att[i * 5 + 3 + c]); } }
  const q = (v, l, h) => Math.round((v - l) / Math.max(1e-6, h - l) * 65535), oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z); x /= s; y /= s; if (z < 0) { const t = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = t; } return [Math.round((x + 1) * 127.5), Math.round((y + 1) * 127.5)]; };
  const parts = []; for (let c = 0; c < 3; c++) parts.push(planes(order.map((i) => q(pos[i * 3 + c], pl[c], ph[c])))); for (let c = 0; c < 2; c++) parts.push(planes(order.map((i) => q(att[i * 5 + 3 + c], ul[c], uh[c]))));
  const oc = order.map((i) => oct(att[i * 5], att[i * 5 + 1], att[i * 5 + 2])); parts.push(Buffer.from(oc.map((v) => v[0])), Buffer.from(oc.map((v) => v[1])));
  parts.push(planes([...idx].map((i) => map.get(i))), planes([...idy].map((i) => map.get(i))));
  const bin = zlib.deflateRawSync(Buffer.concat(parts), { level: 9 }); fs.writeFileSync(path.join(out, name + '.bin'), bin);
  const r5 = (v) => Math.round(v * 1e5) / 1e5, img = (t) => (t ? j.images[j.textures[t.index].source].uri : null);
  info[name] = { id, n, i0: idx.length, i1: idy.length, p: [...pl, ...ph].map(r5), u: [...ul, ...uh].map(r5), tex, opt: o,
    mats: mats.map((m) => { const x = j.materials[m], b = x.pbrMetallicRoughness || {}; return { c: img(b.baseColorTexture), cf: b.baseColorFactor || null, mr: img(b.metallicRoughnessTexture), rf: b.roughnessFactor ?? 1, mf: b.metallicFactor ?? 1, n: img(x.normalTexture), ns: x.normalTexture?.scale ?? 1, ao: img(x.occlusionTexture), alpha: x.alphaMode === 'BLEND' ? 'MASK' : x.alphaMode || 'OPAQUE' }; }) };
  console.log(name.padEnd(12), `${before} → ${idx.length / 3} / ${idy.length / 3} Dr., Fehler ${e0.toFixed(3)}/${e1.toFixed(3)}, ${n} Ecken, ${(bin.length / 1024).toFixed(0)} KB, Größe ${ph.map((h, c) => (h - pl[c]).toFixed(2)).join('×')}, Mat ${mats.length}${warn}`);
}
if (!showNodes) { const f = path.join(out, 'info.json'), old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; fs.writeFileSync(f, JSON.stringify({ ...old, ...info })); }
