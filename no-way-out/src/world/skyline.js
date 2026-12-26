// Nachthimmel und brennende Stadt rund um das Spielfeld. Die Häuser werden im Shader als echtes 3D-Raster verfolgt
// (Strahl gegen Blockraster): richtige Parallaxe beim Gehen und aus jeder Höhe, aber nur ein einziger Zeichenaufruf.
// Dasselbe Material steckt in den Wohnungsfenstern – der Blick hinaus passt damit immer zum Blick vom Dach.
import * as THREE from 'three';

const FRAG = /* glsl */`
uniform float uTime, uStreet, uFlash, uPix, uDim; uniform vec2 uRiver; uniform vec4 uHole; uniform vec4 uFire[3]; uniform vec3 uBeam;
varying vec3 vDir; varying float vStart; varying vec2 vUv2;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * n2(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
float flick(float s){ return 0.75 + 0.25 * sin(uTime * 7.0 + s) * sin(uTime * 11.3 + s * 2.1); }
vec3 horizon(vec3 d){
  vec3 g = vec3(0.060, 0.042, 0.032);
  for (int i = 0; i < 3; i++) { vec2 f = normalize(uFire[i].xz - cameraPosition.xz); float k = max(0.0, dot(normalize(d.xz + 1e-4), f)); g += uFire[i].w * pow(k, 14.0) * vec3(0.34, 0.115, 0.03) * flick(float(i) * 3.0); }
  return g;
}
vec3 sky(vec3 d){
  float e = max(d.y, 0.0); vec2 p = d.xz / (e + 0.2);
  float c = fbm(p * 0.85 + uTime * vec2(0.010, 0.004)), c2 = fbm(p * 2.3 - uTime * vec2(0.006, 0.010) + 5.0);
  float cl = smoothstep(0.28, 0.78, c * 0.72 + c2 * 0.34);
  vec3 col = mix(vec3(0.012, 0.016, 0.026), vec3(0.052, 0.058, 0.074), cl);
  col += horizon(d) * exp(-e * 4.2) * (0.55 + 1.1 * cl);
  col += uFlash * vec3(0.42, 0.48, 0.66) * (0.12 + cl * cl * 1.4);
  return col;
}
// Hauswand: Fensterraster mit einzelnen Lichtern, brennenden Etagen und Schein von der Straße
vec3 wall(vec2 uv, float seed, vec3 n, float t){
  float aa = t * uPix / 1.6, hgt = uv.y; vec2 g = uv / vec2(2.7, 3.0), c = floor(g), f = fract(g);
  float shade = 0.75 + 0.25 * abs(n.x);
  vec3 col = mix(vec3(0.030, 0.032, 0.037), vec3(0.042, 0.037, 0.032), h1(seed)) * shade;
  col += vec3(0.075, 0.040, 0.016) * exp(-hgt / 7.0) + uFlash * 0.05 * shade;
  float w = smoothstep(0.2 - aa, 0.2 + aa, f.x) * smoothstep(0.8 + aa, 0.8 - aa, f.x) * smoothstep(0.28 - aa, 0.28 + aa, f.y) * smoothstep(0.82 + aa, 0.82 - aa, f.y);
  float lit = h1(seed * 7.3) > 0.55 ? 0.15 : 0.025, r = h2(c + seed * 13.7), on = step(1.0 - lit, r);
  vec3 lc = mix(vec3(1.0, 0.60, 0.26), vec3(0.50, 0.68, 1.0), step(0.84, fract(r * 37.0))) * (0.25 + 0.75 * fract(r * 91.0));
  float far = clamp((aa - 0.22) / 0.5, 0.0, 1.0);
  col = mix(col, mix(vec3(0.012, 0.014, 0.018), lc * 0.62, on), w * (1.0 - far)); col += lc * lit * 0.2 * far * vec3(1.0, 0.8, 0.6);
  // Etagenbrand
  if (h1(seed * 3.9) < 0.085) { float fl = 2.0 + floor(h1(seed * 5.1) * 5.0), k = exp(-abs(c.y - fl) * 1.1) * step(0.35, h2(vec2(floor(c.x * 0.5), seed))); float fr = n2(vec2(g.x * 2.2, g.y * 1.6 - uTime * 2.2) + seed); col += k * (w * 1.7 + 0.22) * vec3(1.0, 0.36, 0.08) * (0.4 + fr) * flick(seed); }
  return col;
}
vec3 ground(vec3 p, float t){
  vec2 q = abs(fract(p.xz / BLOCK) - 0.5) * BLOCK; float street = max(smoothstep(BLOCK * 0.5 - 6.5, BLOCK * 0.5 - 6.0, q.x), smoothstep(BLOCK * 0.5 - 6.5, BLOCK * 0.5 - 6.0, q.y));
  vec3 col = mix(vec3(0.020, 0.022, 0.020), vec3(0.030, 0.030, 0.034) * (0.7 + 0.6 * n2(p.xz * 0.7)), street);
  vec2 lg = p.xz / (BLOCK * 0.5), li = floor(lg), lf = (fract(lg) - 0.5) * BLOCK * 0.5; float on = step(0.42, h2(li + 3.0)); col += on * vec3(0.34, 0.185, 0.07) * exp(-dot(lf, lf) / 16.0) * (0.35 + street);
  vec2 bi = floor(p.xz / BLOCK + 0.5), bf = (fract(p.xz / BLOCK + 0.5) - 0.5) * BLOCK; if (h2(bi + 9.0) < 0.16) col += vec3(1.3, 0.42, 0.09) * exp(-dot(bf, bf) / 9.0) * flick(h2(bi) * 9.0) + vec3(0.20, 0.07, 0.02) * exp(-dot(bf, bf) / 90.0);
  return col;
}
// Fluss (uRiver: Bereich in z): spiegelt Himmel, Brände und die Häuser am anderen Ufer, von Wellen verzogen
vec3 water(vec3 p, vec3 rd, float t){
  float k = 0.16 / (1.0 + t * 0.03) + 0.035; vec2 w = vec2(n2(p.xz * vec2(0.8, 2.0) + uTime * vec2(0.25, 0.6)), n2(p.xz * vec2(1.9, 4.6) - uTime * vec2(0.35, 0.9))) - 0.5;
  vec3 r = normalize(vec3(rd.x + w.x * k, max(-rd.y, 0.01) + abs(w.y) * k, rd.z + w.y * k)); vec3 c = sky(r) * 0.62;
  if (r.z < -0.02) { float d = (uRiver.x - p.z) / r.z, x = p.x + r.x * d, y = r.y * d, s = floor(x / 17.0), H = 9.0 + 24.0 * h2(vec2(s, 5.0));
    if (y < H) c = vec3(0.016, 0.016, 0.019) + vec3(0.62, 0.36, 0.14) * step(0.9, h2(vec2(floor(x / 2.7), floor(y / 3.0) + s))) + horizon(r) * 0.12; }
  float fr = 0.25 + 0.75 * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 3.0);
  return c * fr + vec3(0.004, 0.006, 0.009);
}
vec3 city(vec3 ro, vec3 rd, float t0){
  float tHit = 1e5; vec3 col = sky(rd), hit = vec3(0.0), lights = vec3(0.0); float tg = rd.y < -0.002 ? (uStreet - ro.y) / rd.y : 1e6;
  vec2 r2 = rd.xz + step(abs(rd.xz), vec2(1e-5)) * 2e-5, s = sign(r2), inv = 1.0 / abs(r2), cell = floor(ro.xz / BLOCK); vec2 tm = ((cell + max(s, 0.0)) * BLOCK - ro.xz) / r2, td = BLOCK * inv; float t = 0.0;
  for (int i = 0; i < STEPS; i++) {
    vec2 a = cell * BLOCK, b = a + BLOCK; bool hole = (b.x > uHole.x && a.x < uHole.z && b.y > uHole.y && a.y < uHole.w) || (b.y > uRiver.x && a.y < uRiver.y);
    if (!hole) {
      float s1 = h2(cell), s2 = h2(cell + 41.0), s3 = h2(cell + 77.0); vec2 hw = vec2(8.0 + s1 * 5.0, 8.0 + s2 * 5.0); float H = 9.0 + floor(s3 * s3 * 13.0) * 3.0 + (s1 > 0.93 ? 27.0 : 0.0);
      vec3 c = vec3(a.x + BLOCK * 0.5, uStreet + H * 0.5, a.y + BLOCK * 0.5), hh = vec3(hw.x, H * 0.5, hw.y), rr = vec3(r2.x, abs(rd.y) < 1e-5 ? 1e-5 : rd.y, r2.y), o = ro - c, iv = 1.0 / rr;
      vec3 k = abs(iv) * hh, t1 = -iv * o - k, t2 = -iv * o + k; float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z);
      if (H > 34.0) { vec3 top = c + vec3(0.0, H * 0.5 + 2.0, 0.0) - ro; float tl = dot(top, rd); if (tl > 0.0) lights += vec3(1.0, 0.07, 0.03) * smoothstep(1.0, 0.0, length(top - rd * tl) / (0.35 + tl * uPix * 2.4)) * smoothstep(0.1, 0.6, sin(uTime * 2.0 + s1 * 40.0)); }
      if (tn < tf && tn > t0) {
        vec3 p = ro + rd * tn; float seed = s1 * 97.0 + s2 * 13.0; tHit = tn;
        if (t1.y > t1.x && t1.y > t1.z) hit = vec3(0.026, 0.028, 0.033) + uFlash * 0.12; else { bool fx = t1.x > t1.z; hit = wall(vec2(fx ? p.z : p.x, p.y - uStreet), seed + (fx ? 3.0 : 0.0), fx ? vec3(1, 0, 0) : vec3(0, 0, 1), tn); }
        break;
      }
    }
    if (tm.x < tm.y) { t = tm.x; tm.x += td.x; cell.x += s.x; } else { t = tm.y; tm.y += td.y; cell.y += s.y; }
    if (t > tg || ro.y + rd.y * t > uStreet + 80.0) break;   // Boden erreicht oder über allen Dächern: fertig
  }
  if (tg < tHit && tg > t0 && tg < 1e5) { tHit = tg; vec3 gp = ro + rd * tg; hit = gp.z > uRiver.x && gp.z < uRiver.y ? water(gp, rd, tg) : ground(gp, tg); }
  if (tHit < 1e5) { float f = 1.0 - exp(-tHit * 0.0052); vec3 hz = sky(normalize(vec3(rd.x, 0.02, rd.z))) * 0.9; col = mix(hit, hz, f); }
  col += lights * step(tHit, 1e6) * 0.9;
  // Rauchsäulen über den großen Bränden
  for (int i = 0; i < 3; i++) {
    vec3 F = uFire[i].xyz - ro; float D = length(F.xz); if (D > tHit + 14.0) continue; vec2 dn = normalize(rd.xz + 1e-5), fn = F.xz / D; float cs = dot(dn, fn); if (cs < 0.6) continue; float th = D / max(1e-3, length(rd.xz)), y = ro.y + rd.y * th - uFire[i].y, lat = (dn.x * fn.y - dn.y * fn.x) * D; if (y < -2.0) continue;
    float w = 3.0 + y * 0.20, cx = lat + y * 0.24, d = fbm(vec2(cx * 0.10, y * 0.075 - uTime * 0.30) + float(i) * 7.0), a = smoothstep(1.0, 0.15, abs(cx) / w) * smoothstep(0.24, 0.62, d) * exp(-y / 85.0) * uFire[i].w;
    vec3 sc = mix(vec3(0.030, 0.027, 0.026), vec3(1.25, 0.42, 0.10) * flick(float(i)), exp(-y / 9.0)); col = mix(col, sc, clamp(a, 0.0, 0.93));
  }
  // Suchscheinwerfer am Kontrollpunkt
  for (int i = 0; i < 2; i++) { float fi = float(i), an = uTime * (0.16 + fi * 0.07) + fi * 2.4; vec3 dd = normalize(vec3(sin(an) * 0.42, 1.0, cos(an * 0.8) * 0.42)), P = uBeam + vec3(fi * 9.0, 0.0, 0.0), w0 = ro - P; float b = dot(rd, dd), d = dot(rd, w0), e = dot(dd, w0), dn = max(1e-3, 1.0 - b * b), sc = (b * e - d) / dn, tc = (e - b * d) / dn; if (sc > 0.0 && tc > 0.0 && sc < tHit) { float w = 0.9 + tc * 0.035, q = length(w0 + rd * sc - dd * tc) / w; col += vec3(0.62, 0.72, 0.85) * exp(-q * q * 2.0) * exp(-tc * 0.011) * 0.16; } }
  return col;
}
void main(){
  vec3 rd = normalize(vDir);
  #ifdef GLASS
    // Regentropfen und Schlieren auf der Scheibe brechen den Blick
    vec2 g = vUv2 * vec2(26.0, 30.0), id = floor(g), f = fract(g) - 0.5; float r = h2(id), sl = n2(vec2(vUv2.x * 40.0, vUv2.y * 2.0 - uTime * 0.12)); vec2 off = f - (vec2(h2(id + 3.0), h2(id + 9.0)) - 0.5) * 0.5; float drop = step(0.52, r) * smoothstep(0.22, 0.10, length(off) * (1.0 + r));
    rd = normalize(rd + vec3(off.x, -off.y, off.x) * drop * 0.9 + vec3((sl - 0.5) * 0.035, 0.0, (sl - 0.5) * 0.035));
    vec3 c = city(cameraPosition, rd, vStart) * (0.78 + drop * 0.5) + vec3(0.004, 0.005, 0.007);
  #else
    vec3 c = city(cameraPosition, rd, vStart);
  #endif
  gl_FragColor = vec4(c * uDim, 1.0);
}`;
const VERT_DOME = /* glsl */`varying vec3 vDir; varying float vStart; varying vec2 vUv2; void main(){ vDir = position; vStart = 0.0; vUv2 = vec2(0.0); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww * vec4(1.0, 1.0, 0.999995, 1.0); }`;
const VERT_PANE = /* glsl */`varying vec3 vDir; varying float vStart; varying vec2 vUv2; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz - cameraPosition; vStart = length(vDir) + 6.0; vUv2 = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;

const U = { uTime: { value: 0 }, uStreet: { value: 0 }, uFlash: { value: 0 }, uPix: { value: 0.0016 }, uDim: { value: 1 }, uRiver: { value: new THREE.Vector2(1e6, 1e6) }, uHole: { value: new THREE.Vector4() }, uFire: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uBeam: { value: new THREE.Vector3() } };
const DEF = { STEPS: 13, OCT: 4, BLOCK: '34.0' };
let paneMat = null;
// Glasscheibe mit Blick auf die Stadt (Wohnungsfenster)
export function cityPaneMat() { if (!paneMat) { paneMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_PANE, fragmentShader: FRAG, defines: { ...DEF, STEPS: 8, OCT: 2, GLASS: 1 } }); paneMat.name = 'citypane'; } return paneMat; }

// Himmelskuppel mit der Stadt; die Stufe bestimmt, wie weit die Strahlen laufen und wie fein die Wolken sind
export function cityDome(quality) {
  const q = { low: [8, 2], medium: [11, 3], high: [16, 4], ultra: [20, 4] }[quality] || [11, 3];
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT_DOME, fragmentShader: FRAG, defines: { ...DEF, STEPS: q[0], OCT: q[1] }, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), mat); dome.frustumCulled = false; dome.renderOrder = 60; dome.name = 'skyline'; return dome;
}
// Aufbau der Stadt: Straßenhöhe, Fluss, freie Fläche, drei Großbrände [Winkel, Entfernung, Stärke] um cx/cz, Suchscheinwerfer
export function setCity(o) {
  U.uStreet.value = o.street ?? 0; U.uDim.value = o.dim ?? 1; U.uRiver.value.set(...(o.river || [1e6, 1e6])); U.uHole.value.set(...o.hole);
  (o.fires || [[0.5, 150, 1], [2.6, 210, 0.9], [4.4, 120, 0.8]]).forEach(([az, r, w], i) => U.uFire.value[i].set(o.cx + Math.sin(az) * r, (o.street ?? 0) + 6, o.cz + Math.cos(az) * r, w));
  const b = o.beam || [3.0, 260]; U.uBeam.value.set(o.cx + Math.sin(b[0]) * b[1], o.street ?? 0, o.cz + Math.cos(b[0]) * b[1]);
}
export const CITY = U;

export class Skyline {
  constructor(level, o = {}) {
    this.level = level; this.o = o; const g = level.grid; this.game = level.game;
    const m = o.margin ?? 4; setCity({ ...o, hole: o.hole || [-m, -m, g.w + m, g.h + m], cx: g.w / 2, cz: g.h / 2 });
    this.dome = cityDome(this.game.settings.quality); this.mat = this.dome.material; level.root.add(this.dome);
    this.next = 14; this.flash = 0;
  }
  // Wetterleuchten: hellt Wolken, Fassaden und (im Freien) die Szene kurz auf
  lightning(p = 1) { this.flash = p; const a = this.game.audio; if (a) setTimeout(() => a.play('thunder', { vol: 0.5 + p * 0.3, bus: 'amb' }), 700 + Math.random() * 1600); }
  update(dt, time) {
    U.uTime.value = time; const cam = this.game.camera, H = this.game.renderer.r.domElement.height || 720; U.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / H;
    if (this.o.storm !== false) { this.next -= dt; if (this.next <= 0) { this.next = 16 + Math.random() * 24; this.lightning(0.5 + Math.random() * 0.5); } }
    this.flash = Math.max(0, this.flash - dt * (this.flash > 0.45 ? 5 : 1.1)); const f = this.flash * (this.game.settings.calmLights ? 0.3 : 1) * (0.8 + 0.2 * Math.sin(time * 60)); U.uFlash.value = f;
    const c = cam.position, r = this.level.def.rooms[this.level.grid.room[this.level.grid.idx(Math.floor(c.x), Math.floor(c.z))]], out = r && r.outdoor; const h = this.game.hemi; this.outK = (this.outK ?? (out ? 1 : 0)) + ((out ? 1 : 0) - (this.outK ?? 0)) * Math.min(1, dt * 1.5);
    if (h) h.intensity = (this.game.chapter.env.hemi ?? 0.05) + this.outK * ((this.o.hemi ?? 0) + f * 0.9);   // draußen heller als in den Wohnungen
  }
}
