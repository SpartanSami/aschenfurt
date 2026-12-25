(() => { const g = window.NWO, R = g.renderer.r, gl = R.getContext(), V = g.level.vision, G = g.level.grid, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4);
g.noAutoPause = true; g.godInvisible = true; g.player.mode = 'normal'; g.player.forcedLook = null; g.fx.fade = 0; g.fx.fadeTo(0, 0.01);
let seed = SEED; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
if (DOORS) for (const d of g.level.doors) { d.locked = false; d.isOpen = d.open = true; d.target = 1; d.amount = 1; if (d.leaf) d.amount = 1; } for (let i = 0; i < 6; i++) g.level.update(0.2, g.camera.position);
const cells = []; for (let j = 1; j < G.h - 1; j++) for (let i = 1; i < G.w - 1; i++) { const f = G.f[G.idx(i, j)]; if ((f & 2) && !(f & 1) && !(f & 8) && !(f & 4)) cells.push([i, j]); }
const out = [], t0 = performance.now(); let n = 0, calls = [0, 0];
const shot = (buf) => { let c = 0; const o = R.renderBufferDirect; R.renderBufferDirect = function (...a) { c++; return o.apply(R, a); }; g.render(0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); R.renderBufferDirect = o; return c; };
while (performance.now() - t0 < LIMIT) { const c = cells[Math.floor(rnd() * cells.length)], yaw = rnd() * 6.283; g.player.spawn(c[0] + 0.3 + rnd() * 0.4, c[1] + 0.3 + rnd() * 0.4, yaw); g.player.pitch = (rnd() - 0.5) * 0.5; g.player.flashlight = rnd() < 0.5; g.hands.setFlashlight(g.player.flashlight); g.player.updateCamera(0.001); for (let q = 0; q < 2; q++) g._world ? g.level.lights.update?.(0.3, g.camera) : 0;
V.on = true; V.key = ''; g.render(0); calls[0] += shot(A); V.disable(); calls[1] += shot(B); V.on = true; V.key = ''; n++;
let mx = 0, big = 0, sum = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d > mx) mx = d; if (d > 14) big++; sum += d; }
if (big > 12) out.push([+(g.player.pos.x).toFixed(2), +(g.player.pos.z).toFixed(2), +yaw.toFixed(2), +g.player.pitch.toFixed(2), g.player.flashlight ? 1 : 0, mx, big]); }
return { n, calls: calls.map((c) => Math.round(c / n)), out: out.sort((a, b) => b[6] - a[6]).slice(0, 8), schlecht: out.length }; })()
