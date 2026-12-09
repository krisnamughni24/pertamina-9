// 3D view of the station in a "realistic anime" style (Three.js r160).
// Look: toon shading with a soft bluish shade, ink outlines of constant screen width, a painted sky with cumulus
// clouds and distant mountains, warm sun that follows the simulated hour, glowing lamps at night.
// Set: a representative Pertamina station of the Bali pilot (fictional number, no logo). Balinese architecture as required
// by Perda Bali 5/2005: red-brick and sandstone columns, gate pillars and compound walls, a minimarket under a two-tier
// tiled hip roof, a bale bengong, a pelinggih with poleng cloth, offerings (canang) on the islands. Around it: a divided
// bypass road with a planted median, Balinese shophouses, a village temple with a split gate and meru, Gunung Agung.
// All motion comes from the engine via visstate; nothing here changes the model.
import { SIDE, ISLANDS, CANOPY, ROAD, SITE, BUILDING, TANKS, TANKER_PARK, PYLON, STOCKBOARD, POS, QPATH, REGION, EXTRA_Z, CAMS, INFOBOARD, RESTRICTBOARD, APARAT as APARAT_POS, LOCALS as LOCAL_POS, BALE, PELINGGIH, JEPUN, BACK_PURA, FRONT_PURA } from './layout.js';

export function create3D(host, THREE, OrbitControls, { lite = false, onLost = null, addons = {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement); renderer.domElement.className = 'cv3d'; renderer.domElement.style.display = ''; // three.js sets display:block inline; the 2D/3D switch is done in CSS
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (onLost) onLost(); });
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(42, 1, 0.3, 7000);
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.maxPolarAngle = Math.PI * 0.495; ctl.minDistance = 1.5; ctl.maxDistance = 1400; ctl.screenSpacePanning = true;

  // ================= helpers =================
  let seed = 20261011; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
  const XO = new THREE.Object3D();
  const xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { XO.position.set(x, y, z); XO.rotation.set(rx, ry, rz); XO.scale.set(sx, sy, sz); XO.updateMatrix(); const q = g.clone(); q.applyMatrix4(XO.matrix); return q; };
  const RB = (w, h, d, r = 0.06) => (addons.RoundedBoxGeometry && r > 0) ? new addons.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)) : new THREE.BoxGeometry(w, h, d);
  const box = (w, h, d, x, y, z, r = 0, ry = 0) => xf(r ? RB(w, h, d, r) : new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry);
  const cyl = (rt, rb, h, x, y, z, seg = 14) => xf(new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z);
  const sph = (r, x, y, z, sx = 1, sy = 1, sz = 1, ws = 14, hs = 10) => xf(new THREE.SphereGeometry(r, ws, hs), x, y, z, 0, 0, 0, sx, sy, sz);
  const UP = new THREE.Vector3(0, 1, 0);
  const between = (g, a, b) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()); g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
  const rod = (r, a, b, seg = 8) => between(new THREE.CylinderGeometry(r, r, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), seg), a, b);
  const caps = (r, a, b) => between(new THREE.CapsuleGeometry(r, Math.max(0.005, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])), 3, 8), a, b);
  // a flat bar between two points in the x-y plane, at depth z (window pillars, rails)
  const bar = (ax, ay, bx, by, z, t = 0.08, d = 0.06) => xf(new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay), t, d), (ax + bx) / 2, (ay + by) / 2, z, 0, 0, Math.atan2(by - ay, bx - ax));
  function tint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
  const tintAll = (list, hex) => list.map(g => tint(g, hex));
  function merge(list, { uv = false, color = false } = {}) {
    const parts = list.map(g => (g.index ? g.toNonIndexed() : g)); let n = 0; for (const g of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uvs = uv ? new Float32Array(n * 2) : null, col = color ? new Float32Array(n * 3).fill(1) : null; let o = 0;
    for (const g of parts) {
      if (!g.attributes.normal) g.computeVertexNormals(); const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      if (uvs && g.attributes.uv) uvs.set(g.attributes.uv.array, o * 2); if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3); o += c;
    }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.computeBoundingSphere(); return out;
  }
  // outline direction: normals averaged over coincident vertices, so the ink hull has no gaps at hard edges
  function withONorm(g) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, acc = new Map(), keys = new Array(n);
    for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 200) + ',' + Math.round(P[i * 3 + 1] * 200) + ',' + Math.round(P[i * 3 + 2] * 200); keys[i] = k; let a = acc.get(k); if (!a) acc.set(k, a = [0, 0, 0]); a[0] += N[i * 3]; a[1] += N[i * 3 + 1]; a[2] += N[i * 3 + 2]; }
    const o = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = acc.get(keys[i]); const l = Math.hypot(a[0], a[1], a[2]) || 1; o[i * 3] = a[0] / l; o[i * 3 + 1] = a[1] / l; o[i * 3 + 2] = a[2] / l; }
    g.setAttribute('onorm', new THREE.BufferAttribute(o, 3)); return g;
  }
  // texture coordinates that run diagonally across glass, for anime window streaks
  function diagUV(g, k = 0.75) { const P = g.attributes.position.array, n = P.length / 3, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = (P[i * 3] * 0.9 + P[i * 3 + 1] * 1.1 + P[i * 3 + 2] * 0.12) * k; uv[i * 2 + 1] = P[i * 3 + 1] * k; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }

  // ---------- canvas textures
  const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
  function canvasTex(w, h, draw, opt = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (opt.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.redrawWith = d => { d(g, w, h); t.needsUpdate = true; }; return t; }
  function noiseTex(base, amp, size = 256, extra) {
    const R = parseInt(base.slice(1, 3), 16), G = parseInt(base.slice(3, 5), 16), B = parseInt(base.slice(5, 7), 16);
    return canvasTex(size, size, (g, sz) => { const img = g.createImageData(sz, sz); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < sz * sz; i++) { const n = (r() - 0.5) * amp; img.data[i * 4] = R + n; img.data[i * 4 + 1] = G + n; img.data[i * 4 + 2] = B + n; img.data[i * 4 + 3] = 255; }
      g.putImageData(img, 0, 0); if (extra) extra(g, sz); }, { repeat: true });
  }
  const rep = (t, rx, ry) => { const q = t.clone(); q.repeat.set(rx, ry); q.needsUpdate = true; return q; };
  function label(lines, w, h, bg, fg, opt = {}) {
    return canvasTex(w, h, (g) => {
      g.clearRect(0, 0, w, h); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
      if (opt.stripe) { const sw = w / 3; ['#0a6ebd', '#4ca72e', '#d6262d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * sw, h - opt.stripe, sw, opt.stripe); }); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; const n = lines.length;
      lines.forEach((l, i) => { const [txt, sz, col] = Array.isArray(l) ? l : [l]; g.font = `800 ${sz || Math.floor(h / (n + 1.1))}px ${FONT}`; g.fillStyle = col || fg; g.fillText(txt, w / 2, (h - (opt.stripe || 0)) * (i + 0.5) / n); });
    });
  }
  const asphaltT = noiseTex('#6a707b', 22), concreteT = noiseTex('#d4d6d8', 12, 256, (g, s) => { g.strokeStyle = 'rgba(90,96,104,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s / 2, s); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke(); });
  const grassT = noiseTex('#78b25a', 34, 256, (g, s) => { for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(40,90,40,.25)' : 'rgba(170,220,120,.25)'; g.fillRect(Math.random() * s, Math.random() * s, 2, 5); } });
  const hazardT = canvasTex(64, 64, (g) => { g.fillStyle = '#f5c518'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#1b1b1b'; for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 80, 64); g.lineTo(i + 64, 64); g.fill(); } }, { repeat: true });
  const curbT = canvasTex(64, 8, (g) => { g.fillStyle = '#f2f2f0'; g.fillRect(0, 0, 32, 8); g.fillStyle = '#1e1f22'; g.fillRect(32, 0, 32, 8); }, { repeat: true });
  const glassT = canvasTex(128, 128, (g) => { const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, '#24394f'); gr.addColorStop(1, '#5f86a8'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(22, 0, 14, 128); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(44, 0, 5, 128); g.fillStyle = 'rgba(190,230,255,.18)'; g.fillRect(90, 0, 22, 128); }, { repeat: true });
  const glowT = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,240,210,.6)'); r.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const shadowT = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 6, 32, 32, 32); r.addColorStop(0, 'rgba(20,24,40,.6)'); r.addColorStop(1, 'rgba(20,24,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  function cloudTex(variant) {
    return canvasTex(512, 256, (g, w, h) => {
      let sd = 31 + variant * 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const blobs = []; const n = 14 + variant * 3;
      for (let i = 0; i < n; i++) { const t = i / (n - 1); const x = 70 + t * (w - 140) + (r() - 0.5) * 40; const big = Math.sin(t * Math.PI); const rad = 30 + big * 62 + r() * 20; blobs.push([x, h - 40 - rad * 0.55 - big * 40 * r(), rad]); }
      for (const [x, y, rad] of blobs) { const gr = g.createRadialGradient(x - rad * 0.25, y - rad * 0.35, rad * 0.1, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.62, 'rgba(246,248,255,0.98)'); gr.addColorStop(0.9, 'rgba(214,222,244,0.9)'); gr.addColorStop(1, 'rgba(214,222,244,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, h * 0.35, 0, h); sh.addColorStop(0, 'rgba(160,170,215,0)'); sh.addColorStop(1, 'rgba(150,160,210,.55)'); g.fillStyle = sh; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    });
  }

  // ---------- materials: toon shading with three bands; ink outlines
  const grad = new THREE.DataTexture(new Uint8Array([96, 96, 96, 255, 182, 182, 182, 255, 255, 255, 255, 255]), 3, 1); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const nightMats = [], tcache = new Map();
  const TT = c => { let m = tcache.get(c); if (!m) tcache.set(c, m = T(c)); return m; };
  const T = (c, o = {}) => { const m = new THREE.MeshToonMaterial({ color: c, gradientMap: grad, map: o.map || null, emissive: o.e || '#000000', emissiveMap: o.emap || null, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.t ?? 1, vertexColors: !!o.vc, side: o.ds ? THREE.DoubleSide : THREE.FrontSide }); if (o.night) nightMats.push([m, o.night[0], o.night[1]]); return m; };
  const Bm = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, map: o.map || null, transparent: !!o.t, opacity: o.t ?? 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, depthWrite: o.dw ?? !o.t, fog: o.fog ?? true, polygonOffset: !!o.po, polygonOffsetFactor: o.po ? -2 : 0, polygonOffsetUnits: o.po ? -2 : 0, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const olMats = [];
  function olMat(px = 1.5) {
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { px: { value: px }, res: { value: new THREE.Vector2(1, 1) }, col: { value: new THREE.Color('#252938') } }]),
      side: THREE.BackSide, fog: true,
      vertexShader: `attribute vec3 onorm; uniform float px; uniform vec2 res;
#include <fog_pars_vertex>
void main(){ vec4 p = vec4(position, 1.0); vec3 n = onorm;
#ifdef USE_INSTANCING
 p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
#endif
 vec4 mv = modelViewMatrix * p; vec3 vn = normalize(normalMatrix * n); vec4 cp = projectionMatrix * mv;
 vec2 d = (projectionMatrix * vec4(vn, 0.0)).xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0);
 float k = clamp(38.0 / max(cp.w, 1.0), 0.28, 1.0);
 cp.xy += d * px * k * 2.0 / res * cp.w; gl_Position = cp;
#ifdef USE_FOG
 vFogDepth = -mv.z;
#endif
}`,
      fragmentShader: `uniform vec3 col;
#include <fog_pars_fragment>
void main(){ gl_FragColor = vec4(col, 1.0);
#include <colorspace_fragment>
#include <fog_fragment>
}`
    });
    olMats.push(m); m.basePx = px; return m;
  }
  const OL_STATIC = olMat(1.4), OL_VEH = olMat(1.3), OL_PPL = olMat(1.2);

  // ---------- static batching: geometry is grouped per material and merged once, outlines merged into one hull
  const batches = new Map(), hulls = [];
  const put = (mat, g, { ol = true, cast = true } = {}) => { let b = batches.get(mat); if (!b) batches.set(mat, b = { list: [], cast: false }); b.list.push(g); b.cast = b.cast || cast; if (ol) hulls.push(g); return g; };
  const putAll = (mat, list, opt) => list.forEach(g => put(mat, g, opt));
  function flush() {
    for (const [mat, b] of batches) { const m = new THREE.Mesh(merge(b.list, { uv: !!(mat.map || mat.emissiveMap), color: !!mat.vertexColors }), mat); if (!lite) { m.castShadow = b.cast; m.receiveShadow = true; } scene.add(m); }
    if (hulls.length) { const h = new THREE.Mesh(withONorm(merge(hulls)), OL_STATIC); h.frustumCulled = false; scene.add(h); }
    batches.clear(); hulls.length = 0;
  }
  // a stand-alone mesh (for objects that can be hidden), with its own outline
  function solo(geo, mat, parent = scene, { ol = true, cast = true } = {}) { const m = new THREE.Mesh(geo, mat); if (!lite && cast) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); if (ol) { const o = new THREE.Mesh(withONorm(merge([geo])), OL_STATIC); parent.add(o); } return m; }
  const decal = (mat, w, d, x, z, ry = 0, y = 0.03) => put(mat, xf(new THREE.PlaneGeometry(w, d), x, y, z, -Math.PI / 2, 0, ry), { ol: false, cast: false });
  const VC = T('#ffffff', { vc: true }), VC2 = T('#ffffff', { vc: true, ds: true });
  const RED = '#d6262d', BLUE = '#0a6ebd', GREEN = '#43a52e', NAVY = '#17305a';
  // products in the ALP scope; prices are the Bali–NTB–NTT list for October 2026
  const PROD = [{ n: 'PERTALITE', c: '#2f9e44', t: '#ffffff', p: '10.000' }, { n: 'PERTAMAX', c: '#1c64c8', t: '#ffffff', p: '15.950' }, { n: 'BIOSOLAR', c: '#f2b705', t: '#1b1b1b', p: '6.800' }];

  // ---------- Balinese architecture kit: red brick (bata) with sandstone (paras) bands, terracotta tile, palm-fibre (ijuk) or straw roofs
  const BATA = '#b4553d', PARAS = '#d8cdb4', BATU = '#6a655d', GENTENG = '#b5532e', IJUK = '#2e2925', ALANG = '#b9955a', PRADA = '#d9a72c', KAYU = '#7a4f2e';
  const brickT = canvasTex(128, 128, (g) => { g.fillStyle = '#e6d9c0'; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { const x = c * 32 + (r % 2) * 16, y = r * 16; g.fillStyle = ['#b4553d', '#a94c36', '#bf6045', '#9f4632'][(r * 3 + c * 5 + 8) % 4]; g.fillRect(x + 1.5, y + 1.5, 29, 13); } }, { repeat: true });
  const genT = canvasTex(64, 64, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); for (let r = 0; r < 2; r++) { g.fillStyle = 'rgba(70,25,10,.42)'; g.fillRect(0, r * 32 + 25, 64, 7); g.fillStyle = 'rgba(255,235,215,.35)'; g.fillRect(0, r * 32, 64, 5); for (let c = 0; c < 4; c++) { g.fillStyle = 'rgba(90,35,15,.22)'; g.fillRect(c * 16 + (r % 2) * 8, r * 32, 2, 25); } } }, { repeat: true });
  const polengT = canvasTex(64, 64, (g) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#f4f2ec' : '#1d1d1f'; g.fillRect(c * 16, r * 16, 16, 16); } }, { repeat: true });
  const bataM = T('#ffffff', { map: brickT }), genVC = T('#ffffff', { map: genT, vc: true }), polengM = T('#ffffff', { map: polengT });
  // world-space UVs (box projection), so bricks keep their real size on every piece
  function wuv(g, su, sv) { const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const ax = Math.abs(N[i * 3]), ay = Math.abs(N[i * 3 + 1]), az = Math.abs(N[i * 3 + 2]), x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      const u = ay >= ax && ay >= az ? x : ax >= az ? z : x, v = ay >= ax && ay >= az ? z : y; uv[i * 2] = u * su; uv[i * 2 + 1] = v * sv; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
  const bata = (w, h, d, x, y, z, ry = 0) => put(bataM, wuv(box(w, h, d, x, y, z, 0, ry), 1.1, 2.0));
  const paras = (w, h, d, x, y, z, ry = 0) => put(TT(PARAS), box(w, h, d, x, y, z, 0.02, ry));
  // hip roof: eaves ±hx × ±hz at y0, ridge along x at y0 + h with half length rx (a pyramid when rx = 0); tile courses follow the eaves
  function hipRoof(hx, hz, h, y0 = 0, rx = Math.max(0, hx - hz)) {
    const A = [-hx, y0, -hz], B = [hx, y0, -hz], Cc = [hx, y0, hz], D = [-hx, y0, hz], R1 = [-rx, y0 + h, 0], R2 = [rx, y0 + h, 0];
    const tris = rx > 0 ? [D, Cc, R2, D, R2, R1, B, A, R1, B, R1, R2, Cc, B, R2, A, D, R1, A, B, Cc, A, Cc, D] : [D, Cc, R1, B, A, R1, Cc, B, R1, A, D, R1, A, B, Cc, A, Cc, D];
    const v = new Float32Array(tris.flat()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.computeVertexNormals();
    const uv = new Float32Array(v.length / 3 * 2); for (let i = 0; i < v.length / 3; i++) { uv[i * 2] = (v[i * 3] + v[i * 3 + 2]) / 0.64; uv[i * 2 + 1] = v[i * 3 + 1] / 0.56; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
  const tiled = (g, hex = GENTENG) => put(genVC, tint(g, hex));
  function canang(x, y, z) { // daily offering: a palm-leaf tray with red, yellow, white and purple flowers
    put(VC, tint(box(0.16, 0.03, 0.16, x, y + 0.015, z), '#9fbf4a'), { ol: false });
    for (const [c, dx, dz] of [['#d63a3a', -0.035, -0.035], ['#f2c230', 0.035, -0.035], ['#f7f4ea', -0.035, 0.035], ['#8a4fbf', 0.035, 0.035]]) put(VC, tint(box(0.06, 0.04, 0.06, x + dx, y + 0.05, z + dz), c), { ol: false });
  }
  function tugu(x, z, s = 1) { // gate pillar: sandstone-banded brick with a stepped top and a gilded tip
    paras(1.0 * s, 0.4 * s, 1.0 * s, x, 0.2 * s, z); bata(0.84 * s, 1.6 * s, 0.84 * s, x, 1.2 * s, z); paras(0.98 * s, 0.2 * s, 0.98 * s, x, 2.1 * s, z);
    bata(0.7 * s, 0.45 * s, 0.7 * s, x, 2.42 * s, z); paras(0.8 * s, 0.12 * s, 0.8 * s, x, 2.7 * s, z); bata(0.52 * s, 0.38 * s, 0.52 * s, x, 2.95 * s, z); paras(0.6 * s, 0.1 * s, 0.6 * s, x, 3.19 * s, z);
    put(TT(PARAS), xf(new THREE.ConeGeometry(0.2 * s, 0.55 * s, 8), x, 3.5 * s, z)); put(TT(PRADA), sph(0.07 * s, x, 3.82 * s, z), { ol: false });
  }
  function tembok(x0, z0, x1, z1, h, pier = 3.6) { // compound wall (penyengker): stone footing, brick body, sandstone coping, piers
    const ax = (x1 - x0) >= (z1 - z0), L = ax ? x1 - x0 : z1 - z0, t = ax ? z1 - z0 : x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const B3 = (l, hh, tt, y) => ax ? [l, hh, tt, cx, y, cz] : [tt, hh, l, cx, y, cz];
    paras(...B3(L, 0.25, t + 0.06, 0.125)); bata(...B3(L, h - 0.4, t, 0.25 + (h - 0.4) / 2)); paras(...B3(L, 0.15, t + 0.1, h - 0.075));
    const n = Math.max(1, Math.round(L / pier));
    for (let i = 0; i <= n; i++) { const q = (ax ? x0 : z0) + L * i / n, px = ax ? q : cx, pz = ax ? cz : q;
      bata(t + 0.1, h + 0.2, t + 0.1, px, (h + 0.2) / 2, pz); paras(t + 0.12, 0.12, t + 0.12, px, h + 0.26, pz); put(TT(PARAS), xf(new THREE.ConeGeometry(0.15, 0.32, 4), px, h + 0.48, pz, 0, Math.PI / 4)); }
  }
  const CB_TIERS = [[2.8, 0.5, 2.4, 'p'], [2.5, 1.8, 2.0, 'b'], [2.62, 0.2, 2.12, 'p'], [2.2, 0.9, 1.8, 'b'], [2.3, 0.15, 1.9, 'p'], [1.8, 0.8, 1.5, 'b'], [1.9, 0.12, 1.6, 'p'], [1.4, 0.7, 1.2, 'b'], [1.5, 0.1, 1.3, 'p'], [1.0, 0.6, 0.9, 'b'], [1.1, 0.1, 1.0, 'p'], [0.6, 0.5, 0.6, 'b'], [0.3, 0.45, 0.3, 'p']];
  function candiBentar(cx, z, face, gap = 3, s = 1) { // split gate: two mirrored stepped towers, steps on the outer side
    for (const sd of [-1, 1]) { let y = 0; for (const [w, h, d, m] of CB_TIERS) { const a = [w * s, h * s, d * s, cx + sd * (gap / 2 + w * s / 2), y + h * s / 2, z]; if (m === 'p') paras(...a); else bata(...a); y += h * s; } put(TT(PRADA), sph(0.1 * s, cx + sd * (gap / 2 + 0.15 * s), y + 0.08 * s, z), { ol: false }); }
    for (let k = 0; k < 3; k++) paras(gap + 0.2, 0.16 * (3 - k), 0.5, cx, 0.08 * (3 - k), z + face * (1.2 * s + 0.25 + 0.5 * k));
    canang(cx - 0.6, 0.48, z + face * 1.5 * s); canang(cx + 0.6, 0.48, z + face * 1.5 * s);
  }
  function meru(x, z, tiers, s = 1) { // tiered shrine: stone base, wooden cella, stacked palm-fibre roofs, gilded finial
    paras(3.4 * s, 0.5 * s, 3.4 * s, x, 0.25 * s, z); bata(3.0 * s, 1.1 * s, 3.0 * s, x, 1.05 * s, z); paras(3.2 * s, 0.18 * s, 3.2 * s, x, 1.69 * s, z);
    put(TT(KAYU), box(2.0 * s, 1.5 * s, 2.0 * s, x, 2.53 * s, z)); put(TT(PRADA), box(0.7 * s, 1.0 * s, 0.06, x, 2.4 * s, z + 1.01 * s), { ol: false });
    let y = 3.28 * s;
    for (let i = 0; i < tiers; i++) { const hx = (2.5 - i * (1.6 / Math.max(1, tiers - 1))) * s;
      put(TT(IJUK), box(hx * 2, 0.22 * s, hx * 2, x, y + 0.11 * s, z)); put(TT(IJUK), xf(hipRoof(hx, hx, 0.62 * s, 0, 0), x, y + 0.22 * s, z));
      if (i < tiers - 1) put(TT(KAYU), box(hx * 0.9, 0.5 * s, hx * 0.9, x, y + 0.6 * s, z), { ol: false }); y += 0.78 * s; }
    put(TT(PRADA), xf(new THREE.ConeGeometry(0.22 * s, 0.9 * s, 8), x, y + 0.45 * s, z)); put(TT(PRADA), sph(0.12 * s, x, y + 0.95 * s, z), { ol: false });
  }
  function bale(x, z, w, d, { thatch = false, roof = GENTENG } = {}) { // open pavilion on a raised plinth
    paras(w + 0.3, 0.55, d + 0.3, x, 0.275, z); put(TT('#8a5a35'), box(w, 0.08, d, x, 0.59, z), { ol: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = x + sx * (w / 2 - 0.25), pz = z + sz * (d / 2 - 0.25); put(TT(PARAS), box(0.26, 0.2, 0.26, px, 0.73, pz)); put(TT(KAYU), cyl(0.075, 0.075, 1.95, px, 1.8, pz, 8)); }
    put(TT(KAYU), box(w - 0.3, 0.12, d - 0.3, x, 2.72, z), { ol: false });
    const g = xf(hipRoof(w / 2 + 0.5, d / 2 + 0.5, thatch ? 1.6 : 1.25, 2.72), x, 0, z); if (thatch) put(TT(ALANG), g); else tiled(g, roof);
    put(TT(thatch ? IJUK : PARAS), xf(new THREE.ConeGeometry(0.14, 0.45, 8), x, 2.72 + (thatch ? 1.6 : 1.25) + 0.2, z));
  }
  function kulkul(x, z) { // drum tower: brick base, open wooden top, slit drum
    paras(2.6, 0.4, 2.6, x, 0.2, z); bata(2.2, 3.0, 2.2, x, 1.9, z); paras(2.36, 0.2, 2.36, x, 1.5, z); paras(2.5, 0.22, 2.5, x, 3.51, z);
    for (const dx of [-0.85, 0.85]) for (const dz of [-0.85, 0.85]) put(TT(KAYU), cyl(0.07, 0.07, 1.7, x + dx, 4.47, z + dz, 8));
    put(TT(KAYU), xf(new THREE.CylinderGeometry(0.17, 0.17, 1.0, 10), x, 4.3, z)); put(TT(ALANG), xf(hipRoof(1.5, 1.5, 1.2, 5.3, 0), x, 0, z)); put(TT(IJUK), xf(new THREE.ConeGeometry(0.12, 0.4, 8), x, 6.7, z));
  }
  function tedung(x, z, hex = '#f2c230') { // ceremonial umbrella
    put(TT(KAYU), cyl(0.03, 0.03, 2.6, x, 1.3, z, 6), { ol: false }); put(VC2, tint(xf(new THREE.ConeGeometry(0.55, 0.32, 14, 1, true), x, 2.62, z), hex)); put(VC2, tint(xf(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 14, 1, true), x, 2.36, z), '#f7f4ea'), { ol: false });
  }
  function pelinggih(x, z) { // house-guardian shrine (penunggun karang), wrapped in poleng cloth
    paras(1.8, 0.35, 1.8, x, 0.175, z); put(TT(BATU), box(1.5, 0.3, 1.5, x, 0.5, z, 0.02)); bata(1.0, 1.0, 1.0, x, 1.15, z); put(polengM, box(1.08, 0.6, 1.08, x, 1.0, z), { ol: false });
    paras(1.2, 0.16, 1.2, x, 1.73, z); paras(0.9, 0.7, 0.9, x, 2.16, z); put(TT('#2a2320'), box(0.5, 0.45, 0.04, x, 2.12, z + 0.46), { ol: false }); put(TT(PRADA), box(0.34, 0.32, 0.05, x, 2.12, z + 0.47), { ol: false });
    put(TT(IJUK), box(1.36, 0.16, 1.36, x, 2.59, z)); put(TT(IJUK), xf(hipRoof(0.72, 0.72, 0.78, 2.67, 0), x, 0, z)); put(TT(PRADA), xf(new THREE.ConeGeometry(0.09, 0.38, 8), x, 3.62, z));
    canang(x - 0.3, 0.35, z + 0.78); canang(x + 0.3, 0.35, z + 0.78);
  }
  function beringin(x, z) { // banyan with aerial roots, its trunk wrapped in poleng
    put(TT('#6b5a48'), cyl(0.55, 0.85, 3.6, x, 1.8, z, 12)); put(polengM, cyl(0.88, 0.9, 0.8, x, 1.15, z, 16), { ol: false });
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + 0.4; put(TT('#6b5a48'), rod(0.22 - i * 0.02, [x, 3.0, z], [x + Math.cos(a) * 2.6, 4.6 + (i % 2) * 0.6, z + Math.sin(a) * 2.6], 8)); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; put(TT('#7a6a58'), rod(0.05, [x + Math.cos(a) * 2.3, 4.2, z + Math.sin(a) * 2.3], [x + Math.cos(a) * 2.5, 0, z + Math.sin(a) * 2.5], 5), { ol: false }); }
    for (const [dx, y, dz, r, c] of [[0, 6.2, 0, 3.0, '#3f7a35'], [2.2, 5.4, 0.8, 2.2, '#4b8a3c'], [-2.0, 5.5, -0.6, 2.3, '#3a7032'], [0.6, 5.2, -2.2, 2.0, '#4b8a3c'], [-0.8, 5.3, 2.1, 2.1, '#447f38'], [0.2, 7.4, 0.3, 2.0, '#5c9a45']]) put(VC, tint(xf(new THREE.IcosahedronGeometry(r, 1), x + dx, y, z + dz, 0, 0, 0, 1, 0.72, 1), c));
  }
  function bunga(x, y, z, r = 0.6, hex = '#d1307a') { // bougainvillea clump
    put(VC, tint(xf(new THREE.IcosahedronGeometry(r, 1), x, y, z, 0, rnd() * 3, 0, 1.25, 0.62, 1), rnd() < 0.5 ? '#4f8f3a' : '#5d9a42'), { ol: false });
    for (let i = 0; i < 4; i++) { const a = rnd() * 6.28; put(VC, tint(xf(new THREE.IcosahedronGeometry(r * (0.26 + rnd() * 0.12), 0), x + Math.cos(a) * r * 0.75, y + r * (0.25 + rnd() * 0.2), z + Math.sin(a) * r * 0.6), hex), { ol: false }); }
  }

  // ================= sky, clouds, mountains, lights =================
  const skyG = new THREE.Group(); scene.add(skyG);
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunVis: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform float sunVis; varying vec3 vD;
void main(){ float h = vD.y; vec3 c = mix(mid, top, smoothstep(0.02, 0.6, h)); c = mix(bot, c, smoothstep(-0.03, 0.16, h));
 float s = max(dot(normalize(vD), normalize(sunDir)), 0.0);
 c += sunVis * (vec3(1.0, 0.97, 0.88) * smoothstep(0.99935, 0.9997, s) * 1.6 + vec3(1.0, 0.86, 0.62) * pow(s, 28.0) * 0.32 + vec3(1.0, 0.9, 0.75) * pow(s, 5.0) * 0.07);
 gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}`
  }));
  sky.renderOrder = -3; skyG.add(sky);
  const stars = (() => { const n = 700, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const th = rnd() * Math.PI * 2, y = 0.08 + rnd() * 0.9, r = Math.sqrt(1 - y * y); p[i * 3] = Math.cos(th) * r * 4000; p[i * 3 + 1] = y * 4000; p[i * 3 + 2] = Math.sin(th) * r * 4000; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.renderOrder = -2; skyG.add(m); return m; })();
  const mountMat = new THREE.MeshBasicMaterial({ color: '#9fb9d6', fog: false, vertexColors: true });
  { const list = [];
    // Gunung Agung (a concave stratovolcano with a broken rim) behind the station, Batur and lower ridges beside it
    for (const [ang, dist, h, r, volc] of [[-2.36, 3600, 820, 1750, 1], [-1.9, 3300, 360, 950, 1], [-1.2, 3300, 260, 900], [-2.9, 3400, 230, 800], [-0.6, 3600, 240, 800], [2.2, 3600, 220, 900], [1.2, 3700, 200, 700]]) {
      const g = volc ? new THREE.CylinderGeometry(r * 0.05, r, h, 24, 8) : new THREE.ConeGeometry(r, h, 14, 4); const c = new THREE.Color(); const P = g.attributes.position; const col = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (volc) { const t = (y + h / 2) / h, lin = (1 - t) + 0.05 * t, want = Math.pow(1 - t, 1.7) * 0.95 + 0.05; const k = want / lin * (1 + (hash(i * 13 + 5) - 0.5) * 0.06); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); if (t > 0.99) P.setY(i, y - hash(i * 7) * h * 0.03); continue; }
        if (y > h / 2 - 1 || y < -h / 2 + 1) continue; const k = 1 + (Math.sin(P.getX(i) * 0.013 + P.getZ(i) * 0.009) * 0.5 + (hash(i * 31 + Math.round(h)) - 0.5)) * 0.22; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); P.setY(i, y + (hash(i * 17 + 3) - 0.5) * h * 0.08); }
      g.computeVertexNormals();
      for (let i = 0; i < P.count; i++) { const t = (P.getY(i) + h / 2) / h; c.setRGB(0.86 + 0.14 * t, 0.9 + 0.1 * t, 0.96 + 0.04 * t); col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); list.push(xf(g, Math.cos(ang) * dist, h / 2 - 70, Math.sin(ang) * dist, 0, rnd() * 3));
    }
    const m = new THREE.Mesh(merge(list, { color: true }), mountMat); m.renderOrder = -1; skyG.add(m); }
  const cloudMats = [0, 1, 2].map(v => new THREE.MeshBasicMaterial({ map: cloudTex(v), transparent: true, depthWrite: false, fog: false }));
  const clouds = new THREE.Group(); skyG.add(clouds);
  for (let i = 0; i < (lite ? 12 : 24); i++) { const a = rnd() * Math.PI * 2, R = 2400 + rnd() * 1000, s = 650 + rnd() * 750; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), cloudMats[i % 3]); m.scale.set(s, s, 1); m.position.set(Math.cos(a) * R, 140 + rnd() * 480, Math.sin(a) * R); m.lookAt(0, m.position.y, 0); m.renderOrder = -1; clouds.add(m); }
  scene.fog = new THREE.Fog('#cfe6f6', 140, 1500);
  const hemi = new THREE.HemisphereLight('#bcd3ff', '#bfae90', 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3e0', 2.3); sun.position.set(60, 90, 40); scene.add(sun); sun.target.position.set(0, 0, -6); scene.add(sun.target);
  if (!lite) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 5; sc.far = 420; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; }
  const canopyLights = ISLANDS.map(z => { const l = new THREE.PointLight('#fff6e6', 0, 24, 1.5); l.position.set(0, 5.5, z); scene.add(l); return l; });
  const glowPts = []; // positions of lamp glows (additive sprites at night)

  // ================= ground, road, forecourt =================
  const grassM = T('#ffffff', { map: rep(grassT, 600, 600) });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), grassM); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; if (!lite) ground.receiveShadow = true; scene.add(ground);
  const poleMed = T('#bfc3c8'), lampMed = T('#fffaf0', { e: '#ffe2a8', ei: 0, night: [0, 2.2] });
  const roadM = T('#ffffff', { map: rep(asphaltT, 300, 3) }); put(roadM, xf(new THREE.PlaneGeometry(ROAD.x1 - ROAD.x0, ROAD.z1 - ROAD.z0), 0, 0, (ROAD.z0 + ROAD.z1) / 2, -Math.PI / 2), { ol: false, cast: false });
  const walkM = T('#ffffff', { map: rep(concreteT, 350, 1) });
  put(walkM, xf(new THREE.BoxGeometry(ROAD.x1 - ROAD.x0, 0.16, 2.2), 0, 0.06, ROAD.z0 - 1.1), { ol: false, cast: false });
  put(walkM, xf(new THREE.BoxGeometry(ROAD.x1 - ROAD.x0, 0.16, 2.6), 0, 0.06, ROAD.z1 + 1.3), { ol: false, cast: false });
  const curbM = T('#ffffff', { map: rep(curbT, (SITE.x1 - SITE.x0) / 1.0, 1) }), curbG = T('#c9ccd0');
  put(curbM, box(SITE.x1 - SITE.x0, 0.2, 0.22, (SITE.x0 + SITE.x1) / 2, 0.1, ROAD.z0), { ol: false }); // painted kerb along the station frontage
  put(curbG, box(SITE.x0 - ROAD.x0, 0.2, 0.22, (ROAD.x0 + SITE.x0) / 2, 0.1, ROAD.z0), { ol: false }); put(curbG, box(ROAD.x1 - SITE.x1, 0.2, 0.22, (ROAD.x1 + SITE.x1) / 2, 0.1, ROAD.z0), { ol: false });
  put(curbG, box(ROAD.x1 - ROAD.x0, 0.2, 0.22, 0, 0.1, ROAD.z1), { ol: false });
  const paintW = Bm('#f3f1e7', { po: true }), paintY = Bm('#f2c230', { po: true });
  const [m0, m1] = ROAD.median, [g0, g1] = ROAD.gap, farEdge = ROAD.farOut + 1.75;
  for (const zl of [(ROAD.near + ROAD.right) / 2, (ROAD.far + ROAD.farOut) / 2]) for (let x = ROAD.x0 + 3; x < ROAD.x1; x += 9) decal(paintW, 4.5, 0.15, x, zl, 0, 0.012); // lane dividers
  for (const zl of [ROAD.z0 + 0.45, m0 - 0.25, m1 + 0.25, farEdge]) decal(paintW, ROAD.x1 - ROAD.x0, 0.14, 0, zl, 0, 0.012);           // edge lines
  { // median: black-and-white kerb, grass, bougainvillea and frangipani, double-arm lamps; open at the U-turn gap
    const medGrass = T('#ffffff', { map: rep(grassT, 140, 0.5) }), medCurb = T('#ffffff', { map: rep(curbT, 700, 1) }), mw = m1 - m0, mz = (m0 + m1) / 2;
    for (const [a, b] of [[ROAD.x0, g0], [g1, ROAD.x1]]) { const L = b - a, cx2 = (a + b) / 2;
      put(medGrass, box(L, 0.24, mw - 0.3, cx2, 0.12, mz), { ol: false, cast: false });
      for (const zz of [m0 + 0.1, m1 - 0.1]) put(medCurb, box(L, 0.28, 0.2, cx2, 0.14, zz), { ol: false });
      put(VC, tint(box(L, 0.55, 0.7, cx2, 0.5, mz), '#3f7d36'), { ol: false, cast: false }); }
    for (const xe of [g0, g1]) put(curbG, cyl(mw / 2, mw / 2, 0.28, xe, 0.14, mz, 18), { ol: false });
    for (let x = -260; x <= 320; x += 4.2) { if (x > g0 - 2 && x < g1 + 2) continue; const k = Math.round(x * 7) % 5; if (k === 0) continue; bunga(x + rnd(), 0.75, mz + (rnd() - 0.5) * 0.6, 0.55, k === 2 ? '#e05a9a' : '#c9286f'); }
    for (let x = -330; x <= 360; x += 32) { if (x > g0 - 4 && x < g1 + 4) continue; put(poleMed, cyl(0.09, 0.14, 9.2, x, 4.6, mz, 8));
      for (const s of [-1, 1]) { put(poleMed, rod(0.05, [x, 8.6, mz], [x, 9.1, mz + s * 2.3], 6)); put(lampMed, box(0.32, 0.14, 0.7, x, 9.05, mz + s * 2.5, 0.05)); glowPts.push([x, 8.9, mz + s * 2.5, 3.2]); } }
  }
  const siteM = T('#ffffff', { map: rep(concreteT, (SITE.x1 - SITE.x0) / 4, (SITE.z1 - SITE.z0) / 4) });
  put(siteM, xf(new THREE.PlaneGeometry(SITE.x1 - SITE.x0, SITE.z1 - SITE.z0 - 2.2), (SITE.x0 + SITE.x1) / 2, 0.02, (SITE.z0 + SITE.z1 - 2.2) / 2, -Math.PI / 2), { ol: false, cast: false });
  for (const [w, x] of [[11, -24], [9, 22], [8.6, 33]]) put(siteM, xf(new THREE.PlaneGeometry(w, 2.4), x, 0.15, ROAD.z0 - 1.1, -Math.PI / 2), { ol: false, cast: false }); // driveways over the sidewalk
  // painted arrows and words
  const arrowT = canvasTex(128, 256, (g) => { g.fillStyle = '#f3f1e7'; g.beginPath(); g.moveTo(64, 8); g.lineTo(118, 92); g.lineTo(80, 92); g.lineTo(80, 248); g.lineTo(48, 248); g.lineTo(48, 92); g.lineTo(10, 92); g.closePath(); g.fill(); });
  const arrowM = Bm('#ffffff', { map: arrowT, t: 1, po: true });
  for (const z of ISLANDS) for (const x of [-7.5, 7.5]) for (const sz of [-1, 1]) decal(arrowM, 1.0, 2.0, x, z + sz * SIDE, -Math.PI / 2, 0.035);
  const wordM = (txt) => Bm('#ffffff', { map: label([[txt, 86, '#f3f1e7']], 512, 120, null, '#fff'), t: 1, po: true });
  decal(wordM('MASUK'), 4.2, 1.0, -23.5, 11.4, 0, 0.035); decal(wordM('KELUAR'), 4.2, 1.0, 22, 11.4, 0, 0.035);
  // queue lane markings: mixed or separated
  const laneMk = {};
  for (const k of ['mix', 'motor', 'car']) {
    const P = QPATH[k].pts, list = []; const mat = Bm(k === 'motor' ? '#8fc1ff' : k === 'car' ? '#ffb0b0' : '#f3f1e7', { t: 0.75, po: true });
    for (let i = 1; i < P.length - 1; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i]; const l = Math.hypot(bx - ax, bz - az); for (let s = 0; s < l - 0.5; s += 2.2) { const f = (s + 0.6) / l; list.push(xf(new THREE.PlaneGeometry(1.2, 0.13), ax + (bx - ax) * f, 0.036, az + (bz - az) * f, -Math.PI / 2, 0, -Math.atan2(bz - az, bx - ax))); } }
    const m = new THREE.Mesh(merge(list, { uv: true }), mat); scene.add(m); laneMk[k] = m;
  }
  const paintLbl = (txt, col, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.4), Bm('#ffffff', { map: label([[txt, 80, col]], 512, 120, null, col), t: 1, po: true })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, z); scene.add(m); return m; };
  const paintMotor = paintLbl('JALUR MOTOR', '#cfe4ff', -26.8, -4), paintCar = paintLbl('JALUR MOBIL', '#ffd2d2', -22.5, -1); paintMotor.rotation.z = paintCar.rotation.z = Math.PI / 2;

  // ================= canopy =================
  const cW = CANOPY.x1 - CANOPY.x0, cD = CANOPY.z1 - CANOPY.z0, cx = (CANOPY.x0 + CANOPY.x1) / 2, cz = (CANOPY.z0 + CANOPY.z1) / 2, H = CANOPY.h;
  const white = T('#f7f8fa'), offW = T('#e6e9ee'), grey = T('#9aa1aa'), dark = T('#2a2e36'), steel = T('#c3c9d0');
  put(white, box(cW + 0.3, 1.15, cD + 0.3, cx, H + 0.6, cz, 0.12));                           // fascia block
  put(TT('#eef0f3'), box(cW - 0.6, 0.5, cD - 0.6, cx, H + 1.35, cz, 0.08), { ol: false });     // roof deck
  { // tricolour band along the lower edge of the fascia, all four sides
    const segs = [[BLUE, 0], [GREEN, 1], [RED, 2]]; const y = H + 0.16;
    for (const [c, i] of segs) { const m = TT(c); put(m, box(cW / 3 + 0.1, 0.3, 0.06, CANOPY.x0 + cW / 6 + i * cW / 3, y, CANOPY.z1 + 0.18), { ol: false }); put(m, box(cW / 3 + 0.1, 0.3, 0.06, CANOPY.x0 + cW / 6 + i * cW / 3, y, CANOPY.z0 - 0.18), { ol: false }); put(m, box(0.06, 0.3, cD / 3 + 0.1, CANOPY.x0 - 0.18, y, CANOPY.z0 + cD / 6 + i * cD / 3), { ol: false }); put(m, box(0.06, 0.3, cD / 3 + 0.1, CANOPY.x1 + 0.18, y, CANOPY.z0 + cD / 6 + i * cD / 3), { ol: false }); }
  }
  { // carved trim (gold scrolls on dark teak) along the top of the fascia, sandstone finials at the corners
    const ukirT = canvasTex(256, 32, (g) => { g.fillStyle = '#5a3520'; g.fillRect(0, 0, 256, 32); g.strokeStyle = '#d9a72c'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { const x = i * 32 + 16; g.beginPath(); g.arc(x - 6, 16, 7, Math.PI * 0.2, Math.PI * 1.6); g.stroke(); g.beginPath(); g.arc(x + 6, 16, 7, Math.PI * 1.2, Math.PI * 2.6); g.stroke(); g.fillStyle = '#d9a72c'; g.fillRect(x - 1.5, 4, 3, 24); } g.fillRect(0, 0, 256, 3); g.fillRect(0, 29, 256, 3); }, { repeat: true });
    const um = (len) => T('#ffffff', { map: rep(ukirT, Math.round(len / 1.2), 1) });
    for (const [w, d, x, z] of [[cW + 0.34, 0.04, cx, CANOPY.z1 + 0.19], [cW + 0.34, 0.04, cx, CANOPY.z0 - 0.19]]) put(um(cW), box(w, 0.2, d, x, H + 1.07, z), { ol: false });
    for (const [w, d, x, z] of [[0.04, cD + 0.34, CANOPY.x0 - 0.19, cz], [0.04, cD + 0.34, CANOPY.x1 + 0.19, cz]]) put(um(cD), xf(new THREE.BoxGeometry(cD + 0.34, 0.2, 0.04), x, H + 1.07, z, 0, Math.PI / 2), { ol: false });
    for (const x of [CANOPY.x0 - 0.05, CANOPY.x1 + 0.05]) for (const z of [CANOPY.z0 - 0.05, CANOPY.z1 + 0.05]) { paras(0.7, 0.3, 0.7, x, H + 1.32, z); bata(0.5, 0.35, 0.5, x, H + 1.64, z); paras(0.56, 0.1, 0.56, x, H + 1.86, z); put(TT(PARAS), xf(new THREE.ConeGeometry(0.2, 0.5, 8), x, H + 2.16, z)); put(TT(PRADA), sph(0.07, x, H + 2.45, z), { ol: false }); }
  }
  const fasciaT = label([['SPBU 00.000.00', 64, NAVY]], 1024, 96, '#f7f8fa', NAVY);
  for (const [z, ry] of [[CANOPY.z1 + 0.17, 0], [CANOPY.z0 - 0.17, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.68), T('#ffffff', { map: fasciaT })); m.position.set(cx, H + 0.68, z); m.rotation.y = ry; scene.add(m); }
  for (const [x, ry] of [[CANOPY.x0 - 0.17, -Math.PI / 2], [CANOPY.x1 + 0.17, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.68), T('#ffffff', { map: fasciaT })); m.position.set(x, H + 0.68, cz); m.rotation.y = ry; scene.add(m); }
  put(T('#f4f6f8', { e: '#ffffff', ei: 0.42, night: [0.42, 0.55] }), xf(new THREE.PlaneGeometry(cW - 0.1, cD - 0.1), cx, H - 0.005, cz, Math.PI / 2), { ol: false, cast: false }); // ceiling, lit from the panels
  const panelM = T('#ffffff', { e: '#fff6e0', ei: 0.2, night: [0.25, 1.6] });
  for (const z of ISLANDS) for (const dz of [-SIDE, SIDE]) { put(panelM, xf(new THREE.PlaneGeometry(7.5, 0.7), 0, H - 0.0, z + dz, Math.PI / 2), { ol: false, cast: false }); for (const x of [-2.5, 0, 2.5]) glowPts.push([x, H - 0.1, z + dz, 1.4]); }
  for (const z of ISLANDS) for (const x of [-3.9, 3.9]) { // columns: sandstone plinth, red-brick shaft with sandstone bands, stepped capital, white steel above
    paras(0.9, 0.3, 0.9, x, 0.39, z); paras(0.8, 0.18, 0.8, x, 0.63, z); bata(0.7, 2.1, 0.7, x, 1.77, z);
    paras(0.78, 0.12, 0.78, x, 1.3, z); paras(0.78, 0.12, 0.78, x, 2.1, z); paras(0.86, 0.18, 0.86, x, 2.91, z); paras(0.96, 0.14, 0.96, x, 3.07, z); bata(0.6, 0.22, 0.6, x, 3.25, z);
    put(white, box(0.46, H - 3.36, 0.46, x, 3.36 + (H - 3.36) / 2, z, 0.08)); put(TT(BLUE), box(0.48, 0.28, 0.48, x, H - 0.55, z, 0.04), { ol: false });
  }

  // ================= islands and dispensers =================
  const islM = T('#d0d3d6'), hazM = T('#ffffff', { map: rep(hazardT, 1, 1) }), yel = T('#f5c518'), lcdM = new THREE.MeshBasicMaterial({ map: canvasTex(256, 160, (g) => { g.fillStyle = '#11231a'; g.fillRect(0, 0, 256, 160); g.font = `700 18px ${FONT}`; g.fillStyle = '#8fd8b0'; g.fillText('TOTAL Rp', 14, 26); g.fillText('LITER', 14, 76); g.fillText('HARGA/L', 14, 126); g.font = `700 34px monospace`; g.fillStyle = '#c8ffe0'; g.textAlign = 'right'; g.fillText('50.000', 240, 34); g.fillText('5,00', 240, 84); g.fillText('10.000', 240, 134); }) });
  const prodT = PROD.map(p => label([[p.n, 54, p.t]], 512, 96, p.c, p.t));
  const islandProd = [[0, 1], [0, 1], [0, 2], [1, 2]];
  const hoseM = T('#22252b'), extM = T('#d62828');
  for (let k = 0; k < 4; k++) {
    const z = ISLANDS[k];
    put(islM, box(8.6, 0.24, 1.4, 0, 0.12, z, 0.1)); put(hazM, box(0.36, 0.26, 1.42, -4.4, 0.13, z, 0.02)); put(hazM, box(0.36, 0.26, 1.42, 4.4, 0.13, z, 0.02));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(yel, rod(0.075, [sx * 4.75, 0, sz * 0.5 + z], [sx * 4.75, 0.95, sz * 0.5 + z], 10)); // guard posts
    for (const sx of [-1, 1]) put(yel, rod(0.06, [sx * 4.75, 0.92, z - 0.5], [sx * 4.75, 0.92, z + 0.5], 8));
    // dispenser
    put(steel, box(1.35, 0.14, 0.82, 0, 0.31, z, 0.03));
    put(white, box(1.12, 1.3, 0.64, 0, 1.02, z, 0.08)); put(white, box(1.18, 0.74, 0.68, 0, 2.04, z, 0.06));
    const pa = PROD[islandProd[k][0]], pb = PROD[islandProd[k][1]];
    for (const sz of [-1, 1]) { put(TT(pa.c), box(0.06, 2.05, 0.06, -0.57, 1.36, z + sz * 0.315, 0.02), { ol: false }); put(TT(pb.c), box(0.06, 2.05, 0.06, 0.57, 1.36, z + sz * 0.315, 0.02), { ol: false }); }
    put(TT(NAVY), box(1.36, 0.5, 0.74, 0, 2.66, z, 0.06));
    for (const s of [-1, 1]) {
      const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.48), lcdM); lcd.position.set(0, 2.06, z + s * 0.345); if (s < 0) lcd.rotation.y = Math.PI; scene.add(lcd);
      for (const [i, p] of [[0, pa], [1, pb]]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), T('#ffffff', { map: prodT[PROD.indexOf(p)] })); h.position.set(-0.33 + i * 0.66, 2.57, z + s * 0.375); if (s < 0) h.rotation.y = Math.PI; scene.add(h); }
      for (const sx of [-1, 1]) { // nozzles and hoses
        put(dark, box(0.16, 0.22, 0.08, sx * 0.36, 1.32, z + s * 0.36, 0.02));
        put(TT((sx < 0 ? pa : pb).c), box(0.07, 0.24, 0.07, sx * 0.36, 1.24, z + s * 0.42, 0.02));
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 0.42, 2.35, z + s * 0.3), new THREE.Vector3(sx * 0.62, 1.8, z + s * 0.5), new THREE.Vector3(sx * 0.58, 0.95, z + s * 0.56), new THREE.Vector3(sx * 0.4, 1.12, z + s * 0.44)]);
        put(hoseM, new THREE.TubeGeometry(curve, 16, 0.024, 6, false), { ol: false });
      }
    }
    const num = label([[`${k * 2 + 1}  ·  ${k * 2 + 2}`, 64, '#ffffff']], 256, 90, NAVY, '#fff');
    for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13), T('#ffffff', { map: num })); n.position.set(0, 2.8, z + s * 0.375); if (s < 0) n.rotation.y = Math.PI; scene.add(n); }
    put(extM, cyl(0.11, 0.11, 0.55, -3.3, 0.52, z + 0.45, 12)); put(dark, cyl(0.05, 0.05, 0.08, -3.3, 0.83, z + 0.45, 8)); // fire extinguisher
    put(TT('#2f8f4e'), cyl(0.2, 0.17, 0.62, 3.3, 0.55, z - 0.4, 12));                                               // bin
    canang(-3.85, 0.24, z - 0.45); canang(3.85, 0.24, z + 0.45);                                                      // offerings at the column feet
  }
  // rule signs on the columns (no smoking / engine off / no phone)
  const ruleTex = (txt, icon) => canvasTex(256, 320, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 320); g.strokeStyle = '#c62828'; g.lineWidth = 20; g.beginPath(); g.arc(128, 120, 86, 0, 7); g.stroke(); g.fillStyle = '#1b1b1b';
    if (icon === 'rokok') { g.fillRect(58, 108, 120, 22); g.fillStyle = '#e07b2a'; g.fillRect(178, 108, 22, 22); } else if (icon === 'hp') { g.fillRect(100, 62, 56, 112); g.fillStyle = '#9ad'; g.fillRect(108, 74, 40, 72); } else { g.beginPath(); g.arc(128, 120, 38, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(122, 76, 12, 44); }
    g.strokeStyle = '#c62828'; g.lineWidth = 18; g.beginPath(); g.moveTo(68, 60); g.lineTo(188, 180); g.stroke(); g.fillStyle = '#c62828'; g.font = `800 30px ${FONT}`; g.textAlign = 'center'; txt.split('|').forEach((l, i) => g.fillText(l, 128, 256 + i * 34)); });
  const rules = [ruleTex('DILARANG|MEROKOK', 'rokok'), ruleTex('MATIKAN|MESIN', 'mesin'), ruleTex('DILARANG|PAKAI HP', 'hp')];
  ISLANDS.forEach((z, k) => { for (const [x, ry] of [[-4.16, -Math.PI / 2], [4.16, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), T('#ffffff', { map: rules[(k + (x > 0 ? 1 : 0)) % 3] })); m.position.set(x, 2.3, z); m.rotation.y = ry; scene.add(m); } });
  // lane boards hanging from the canopy edge (separated lanes)
  const laneBoards = new THREE.Group(); scene.add(laneBoards);
  for (const [k, txt, col] of [[0, 'JALUR MOTOR', '#1c64c8'], [1, 'JALUR MOTOR', '#1c64c8'], [2, 'JALUR MOBIL', '#c62828'], [3, 'JALUR MOBIL', '#c62828']]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.62), T('#ffffff', { map: label([[txt, 64, '#fff']], 512, 120, col, '#fff'), ds: true })); m.position.set(CANOPY.x0 - 0.2, H - 0.75, ISLANDS[k]); m.rotation.y = -Math.PI / 2; laneBoards.add(m);
    laneBoards.add(new THREE.Mesh(rod(0.02, [CANOPY.x0 - 0.2, H - 0.44, ISLANDS[k] - 1], [CANOPY.x0 - 0.2, H, ISLANDS[k] - 1]), dark), new THREE.Mesh(rod(0.02, [CANOPY.x0 - 0.2, H - 0.44, ISLANDS[k] + 1], [CANOPY.x0 - 0.2, H, ISLANDS[k] + 1]), dark));
  }
  // extra service points (temporary tent, motor only)
  const extra = new THREE.Group(); scene.add(extra);
  for (const i of [8, 9]) { const P = POS[i]; solo(box(0.75, 1.3, 0.55, P.x, 0.65, EXTRA_Z - 1.8, 0.06), T('#f7f8fa'), extra); solo(box(0.78, 0.22, 0.58, P.x, 1.38, EXTRA_Z - 1.8, 0.04), T(BLUE), extra); }
  solo(xf(new THREE.ConeGeometry(6.2, 1.4, 4, 1), 0, 3.9, EXTRA_Z - 0.6, 0, Math.PI / 4, 0, 1.1, 1, 0.55), T('#f4f6f8'), extra);
  for (const x of [-4.6, 4.6]) for (const z of [EXTRA_Z - 3.1, EXTRA_Z + 1.9]) solo(cyl(0.06, 0.06, 3.2, x, 1.6, z, 8), steel, extra, { ol: false });
  extra.visible = false;

  // ================= minimarket, prayer room, ATM, air pump =================
  const bW = BUILDING.x1 - BUILDING.x0, bD = BUILDING.z1 - BUILDING.z0, bx = (BUILDING.x0 + BUILDING.x1) / 2, bz = (BUILDING.z0 + BUILDING.z1) / 2, bH = BUILDING.h;
  bata(bW, bH, bD, bx, bH / 2, bz);                                                                     // red-brick walls
  paras(bW + 0.12, 0.45, bD + 0.12, bx, 0.225, bz); paras(bW + 0.14, 0.3, bD + 0.14, bx, bH - 0.15, bz);         // sandstone footing and top band
  for (const x of [BUILDING.x0, BUILDING.x1]) for (const z of [BUILDING.z0, BUILDING.z1]) paras(0.62, bH, 0.62, x, bH / 2, z); // corner pilasters
  { // two-tier hip roof (terracotta), raised clerestory between the tiers, sandstone finial on the ridge
    tiled(xf(hipRoof(bW / 2 + 1.25, bD / 2 + 1.25, 2.0, 0), bx, bH, bz)); put(TT('#5a3520'), box(bW + 2.5, 0.18, bD + 2.5, bx, bH - 0.04, bz), { ol: false });
    bata(6.4, 0.9, 4.6, bx, bH + 1.25, bz); tiled(xf(hipRoof(3.6, 2.8, 1.55, 0), bx, bH + 1.7, bz));
    paras(0.5, 0.4, 0.5, bx, bH + 3.45, bz); put(TT(PRADA), xf(new THREE.ConeGeometry(0.18, 0.6, 8), bx, bH + 3.95, bz));
  }
  tiled(xf(hipRoof(bW / 2 - 0.3, 1.15, 0.55, 0, bW / 2 - 1.45), bx - 0.5, 2.95, BUILDING.z1 + 1.0)); for (const x of [BUILDING.x0 + 0.8, bx - 0.5, BUILDING.x1 - 1.8]) { paras(0.36, 0.5, 0.36, x, 0.25, BUILDING.z1 + 1.85); put(TT(KAYU), cyl(0.1, 0.1, 2.5, x, 1.75, BUILDING.z1 + 1.85, 8)); } // teras on carved posts
  canang(bx - 3, 0.02, BUILDING.z1 + 0.35); canang(BUILDING.x0 + 1.4, 0.02, BUILDING.z1 + 0.35);
  const shopT = canvasTex(512, 256, (g) => { g.fillStyle = '#25384a'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 6; i++) { g.fillStyle = '#f5f0d8'; g.fillRect(10 + i * 86, 14, 60, 6); } for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) { g.fillStyle = ['#e85d5d', '#f2c14e', '#5fb36b', '#4e8fd9', '#f08a3c', '#c86bd1', '#ffffff'][(i * 7 + r * 3) % 7]; g.fillRect(8 + i * 19.5, 62 + r * 44, 15, 26); } g.fillStyle = '#3c4e60'; for (let r = 0; r < 4; r++) g.fillRect(0, 90 + r * 44, 512, 6); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(60, 0, 26, 256); g.fillRect(100, 0, 8, 256); g.fillRect(330, 0, 30, 256); });
  const shopM = T('#ffffff', { map: shopT, emap: shopT, e: '#ffffff', ei: 0.15, night: [0.15, 0.9] });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(bW - 3.2, 2.5), shopM); m.position.set(bx - 1.2, 1.5, BUILDING.z1 + 0.02); scene.add(m); }
  for (let x = BUILDING.x0 + 0.4; x <= BUILDING.x1 - 2.8; x += 2.15) put(dark, box(0.08, 2.6, 0.08, x, 1.5, BUILDING.z1 + 0.05), { ol: false });
  { const t = label([['MINIMARKET  ·  24 JAM', 58, NAVY]], 1024, 110, '#ffffff', NAVY, { stripe: 12 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(bW - 3, 0.72), T('#ffffff', { map: t, emap: t, e: '#ffffff', ei: 0, night: [0, 0.6] })); m.position.set(bx - 1.2, 3.55, BUILDING.z1 + 0.03); scene.add(m); }
  for (const x of [20.5, 24, 27.5]) { put(TT('#2c3a4c'), box(1.4, 0.8, 0.06, x, 2.6, BUILDING.z0 - 0.02), { ol: false }); put(TT('#e3e6ea'), box(0.8, 0.55, 0.3, x, 0.6, BUILDING.z0 - 0.2, 0.04)); put(TT('#8d949c'), cyl(0.2, 0.2, 0.05, x - 0.15, 0.6, BUILDING.z0 - 0.36, 14), { ol: false }); }
  // ATM corner
  put(TT('#1d5fae'), box(1.6, 3.0, 1.2, BUILDING.x1 - 0.9, 1.5, BUILDING.z1 + 0.45, 0.06));
  { const t = canvasTex(256, 384, (g) => { g.fillStyle = '#1d5fae'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#fff'; g.font = `800 72px ${FONT}`; g.textAlign = 'center'; g.fillText('ATM', 128, 80); g.fillStyle = '#dfe7f2'; g.fillRect(48, 130, 160, 220); g.fillStyle = '#2b4a6e'; g.fillRect(70, 150, 116, 70); g.fillStyle = '#9aa8b8'; for (let i = 0; i < 9; i++) g.fillRect(78 + (i % 3) * 36, 240 + Math.floor(i / 3) * 30, 26, 20); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), T('#ffffff', { map: t, emap: t, e: '#ffffff', ei: 0.05, night: [0.05, 0.7] })); m.position.set(BUILDING.x1 - 0.9, 1.45, BUILDING.z1 + 1.06); scene.add(m); }
  // west wall: toilet and prayer room doors with signs
  for (const [z, txt, col] of [[-10.6, 'TOILET', '#1d5fae'], [-6.2, 'MUSHOLLA', '#1f8a4c']]) {
    put(TT('#8b6a4a'), box(0.08, 2.2, 1.1, BUILDING.x0 - 0.03, 1.1, z), { ol: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.42), T('#ffffff', { map: label([[txt, 64, '#fff']], 384, 108, col, '#fff') })); m.position.set(BUILDING.x0 - 0.05, 2.65, z); m.rotation.y = -Math.PI / 2; scene.add(m);
  }
  for (let i = 0; i < 4; i++) put(T(['#c2453d', '#3c6fb0', '#e0a52b', '#5b9a54'][i]), box(0.22, 0.05, 0.1, BUILDING.x0 - 0.5, 0.05, -5.7 + i * 0.3), { ol: false }); // sandals at the door
  // air pump
  put(TT('#1d5fae'), box(0.42, 1.15, 0.32, 31.2, 0.58, 1.5, 0.05)); put(white, cyl(0.14, 0.14, 0.05, 31.2, 0.95, 1.68, 14)); put(hoseM, xf(new THREE.TorusGeometry(0.18, 0.025, 6, 16), 31.2, 0.5, 1.7));
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), T('#ffffff', { map: label([['ANGIN · NITROGEN', 46, '#fff']], 512, 128, '#2f9e44', '#fff'), ds: true })); p.position.set(31.2, 2.4, 1.5); p.rotation.y = Math.PI / 2; scene.add(p); put(steel, cyl(0.04, 0.04, 2.2, 31.2, 1.1, 1.0, 6)); }

  // ================= unloading bay and underground tanks =================
  put(TT('#b8bcc1'), xf(new THREE.PlaneGeometry(TANKS.x1 - TANKS.x0, TANKS.z1 - TANKS.z0), (TANKS.x0 + TANKS.x1) / 2, 0.03, (TANKS.z0 + TANKS.z1) / 2, -Math.PI / 2), { ol: false, cast: false });
  { const t = canvasTex(256, 64, (g) => { g.clearRect(0, 0, 256, 64); g.strokeStyle = '#f2c230'; g.lineWidth = 10; for (let i = -64; i < 320; i += 32) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 40, 0); g.stroke(); } g.strokeRect(4, 4, 248, 56); }); decal(Bm('#ffffff', { map: t, t: 1, po: true }), 12, 3.4, TANKER_PARK.x, TANKER_PARK.z, 0, 0.04); }
  PROD.slice(0, 4).forEach((p, i) => { put(TT(p.c), cyl(0.5, 0.5, 0.07, TANKS.x0 + 1.8 + i * 2.2, 0.07, TANKS.z1 - 2.2, 18)); put(steel, cyl(0.36, 0.36, 0.09, TANKS.x0 + 1.8 + i * 2.2, 0.08, TANKS.z1 - 2.2, 16), { ol: false }); });
  for (let i = 0; i < 3; i++) { put(steel, cyl(0.06, 0.06, 4.6, TANKS.x1 - 0.6, 2.3, TANKS.z0 + 1.4 + i * 0.7, 8)); put(dark, cyl(0.12, 0.08, 0.18, TANKS.x1 - 0.6, 4.65, TANKS.z0 + 1.4 + i * 0.7, 8)); }
  for (const x of [TANKS.x0, TANKS.x1]) put(steel, box(0.06, 0.06, TANKS.z1 - TANKS.z0, x, 0.9, (TANKS.z0 + TANKS.z1) / 2), { ol: false });
  put(steel, box(TANKS.x1 - TANKS.x0, 0.06, 0.06, (TANKS.x0 + TANKS.x1) / 2, 0.9, TANKS.z0), { ol: false });
  for (let x = TANKS.x0; x <= TANKS.x1; x += 2) put(yel, cyl(0.04, 0.04, 0.9, x, 0.45, TANKS.z0, 6), { ol: false });
  for (let z = TANKS.z0 + 2; z <= TANKS.z1; z += 2) { put(yel, cyl(0.04, 0.04, 0.9, TANKS.x0, 0.45, z, 6), { ol: false }); put(yel, cyl(0.04, 0.04, 0.9, TANKS.x1, 0.45, z, 6), { ol: false }); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.7), T('#ffffff', { map: label([['AREA BONGKAR BBM', 50, '#1b1b1b']], 640, 100, '#f2c230', '#1b1b1b') })); m.position.set((TANKS.x0 + TANKS.x1) / 2, 1.5, TANKS.z0 + 0.05); scene.add(m); put(steel, cyl(0.04, 0.04, 1.6, (TANKS.x0 + TANKS.x1) / 2 - 2, 0.8, TANKS.z0 + 0.02, 6)); put(steel, cyl(0.04, 0.04, 1.6, (TANKS.x0 + TANKS.x1) / 2 + 2, 0.8, TANKS.z0 + 0.02, 6)); }
  put(TT('#c62828'), box(0.9, 0.7, 0.6, TANKS.x0 + 0.8, 0.35, TANKS.z0 + 1.0, 0.05)); // spill kit

  // ================= price pylon, stock board, notice boards =================
  paras(3.0, 0.35, 1.3, PYLON.x, 0.175, PYLON.z); bata(2.6, 0.9, 1.0, PYLON.x, 0.8, PYLON.z); paras(2.8, 0.16, 1.15, PYLON.x, 1.33, PYLON.z); canang(PYLON.x - 0.6, 0.35, PYLON.z + 0.55);
  put(TT(NAVY), box(0.5, 8.4, 2.3, PYLON.x, 5.6, PYLON.z, 0.08));
  { const t = canvasTex(256, 896, (g) => { g.fillStyle = NAVY; g.fillRect(0, 0, 256, 896); ['#0a6ebd', '#43a52e', '#d6262d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 85, 0, 86, 22); }); g.fillStyle = '#fff'; g.font = `800 92px ${FONT}`; g.textAlign = 'center'; g.fillText('SPBU', 128, 130); g.font = `700 26px ${FONT}`; g.fillText('00.000.00', 128, 172);
      g.fillStyle = '#ffffff'; g.fillRect(14, 206, 228, 560); PROD.forEach((p, i) => { const y = 224 + i * 182; g.fillStyle = p.c; g.fillRect(24, y, 208, 48); g.fillStyle = p.t; g.font = `800 30px ${FONT}`; g.fillText(p.n, 128, y + 35); g.fillStyle = '#17305a'; g.font = `800 56px ${FONT}`; g.fillText(p.p, 128, y + 118); g.font = `700 18px ${FONT}`; g.fillText('Rp / liter', 128, y + 146); });
      g.fillStyle = '#9fb3d1'; g.font = `700 22px ${FONT}`; g.fillText('HARGA OKT 2026', 128, 812); g.fillText('BALI · NTB · NTT', 128, 842); });
    const mat = T('#ffffff', { map: t, emap: t, e: '#ffffff', ei: 0, night: [0, 0.7] });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 7.0), mat); m.position.set(PYLON.x + s * 0.26, 5.6, PYLON.z); m.rotation.y = s * Math.PI / 2; scene.add(m); } }
  put(steel, box(0.16, 2.8, 0.16, STOCKBOARD.x - 1.5, 1.4, STOCKBOARD.z)); put(steel, box(0.16, 2.8, 0.16, STOCKBOARD.x + 1.5, 1.4, STOCKBOARD.z)); put(TT(NAVY), box(3.5, 1.9, 0.18, STOCKBOARD.x, 2.35, STOCKBOARD.z - 0.02, 0.05));
  const drawStock = (txt, bg) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); ['#0a6ebd', '#43a52e', '#d6262d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 3, 0, w / 3 + 1, 14); }); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 52px ${FONT}`; g.fillText('INFO STOK', w / 2, 92); g.font = `800 74px ${FONT}`; g.fillText(txt, w / 2, 196); };
  const stockTex = canvasTex(512, 256, drawStock('TERSEDIA', '#17305a'));
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), T('#ffffff', { map: stockTex, emap: stockTex, e: '#ffffff', ei: 0.1, night: [0.1, 0.8] })); m.position.set(STOCKBOARD.x, 2.35, STOCKBOARD.z + 0.08); scene.add(m); }
  const restrictTex = label(['PEMBATASAN PEMBELIAN', 'per plat per hari'], 640, 220, '#c62828', '#ffffff');
  const restrictBoard = new THREE.Group(); scene.add(restrictBoard);
  solo(box(0.14, 2.8, 0.14, RESTRICTBOARD.x - 1.5, 1.4, RESTRICTBOARD.z), steel, restrictBoard, { ol: false }); solo(box(0.14, 2.8, 0.14, RESTRICTBOARD.x + 1.5, 1.4, RESTRICTBOARD.z), steel, restrictBoard, { ol: false });
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.2), T('#ffffff', { map: restrictTex, ds: true })); p.position.set(RESTRICTBOARD.x, 2.5, RESTRICTBOARD.z + 0.08); restrictBoard.add(p); }
  restrictBoard.visible = false;
  const infoBoard = new THREE.Group(); scene.add(infoBoard);
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.0), T('#ffffff', { map: label(['INFO RESMI', 'cek stok di kanal resmi'], 600, 220, '#0a6ebd', '#ffffff'), ds: true })); p.position.set(INFOBOARD.x, 2.6, INFOBOARD.z); p.rotation.y = Math.PI / 2; infoBoard.add(p); solo(box(0.12, 2.2, 0.12, INFOBOARD.x, 1.1, INFOBOARD.z), steel, infoBoard, { ol: false }); }
  infoBoard.visible = false;

  // ================= street: power lines, lamps, shophouses, houses, trees, palms =================
  const poleM = T('#bfc3c8'), lampM = T('#fffaf0', { e: '#ffe2a8', ei: 0, night: [0, 2.2] });
  const lines = [];
  const poleZ = ROAD.z1 + 1.9, poles = [];
  for (let x = -420; x <= 420; x += 34) { if (x > 12 && x < 50) continue; poles.push(x);
    put(poleM, cyl(0.1, 0.15, 9.5, x, 4.75, poleZ, 8)); put(poleM, box(0.1, 0.12, 2.2, x, 8.9, poleZ)); put(dark, cyl(0.05, 0.05, 0.16, x, 9.0, poleZ - 0.9, 6), { ol: false }); put(dark, cyl(0.05, 0.05, 0.16, x, 9.0, poleZ + 0.9, 6), { ol: false });
    put(poleM, rod(0.05, [x, 7.4, poleZ], [x, 7.9, poleZ - 2.6], 6)); put(lampM, box(0.7, 0.14, 0.32, x, 7.85, poleZ - 2.8, 0.05)); glowPts.push([x, 7.7, poleZ - 2.8, 3.2]);
    if (Math.abs(x) % 136 < 34) put(TT('#8d949c'), cyl(0.35, 0.35, 1.0, x, 6.6, poleZ + 0.45, 12)); // transformer
  }
  for (let i = 0; i < poles.length - 1; i++) { const a = poles[i], b = poles[i + 1]; for (const [dz, y, sag] of [[-0.9, 8.95, 0.55], [0.9, 8.95, 0.55], [0, 8.6, 0.7], [-0.3, 6.4, 0.9], [0.25, 6.2, 1.1]]) { let px = a, py = y; for (let s = 1; s <= 10; s++) { const t = s / 10, nx = a + (b - a) * t, ny = y - sag * 4 * t * (1 - t); lines.push(px, py, poleZ + dz, nx, ny, poleZ + dz); px = nx; py = ny; } } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lines), 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#22262e' }))); }
  // shophouses (ruko): vertex-coloured bodies in one batch, signs from one atlas
  const SHOPS = ['WARUNG NASI', 'RENTAL MOTOR', 'MONEY CHANGER', 'BENGKEL MOTOR', 'APOTEK', 'OLEH-OLEH BALI', 'LAUNDRY', 'WARUNG KOPI', 'ART SHOP', 'TOKO SEMBAKO', 'SURF SHOP', 'TOKO BANGUNAN'];
  const SIGN_BG = ['#c62828', '#1d5fae', '#2f9e44', '#f2b705', '#7b3fa0', '#e0702a', '#17305a', '#b3261e', '#d84f8a', '#0f8a8a', '#8a5a2b', '#3d6db0'];
  const atlasT = canvasTex(1024, 768, (g) => { SHOPS.forEach((s, i) => { const cx2 = (i % 2) * 512, cy2 = Math.floor(i / 2) * 128; g.fillStyle = SIGN_BG[i]; g.fillRect(cx2, cy2, 512, 128); g.fillStyle = SIGN_BG[i] === '#f2b705' ? '#1b1b1b' : '#ffffff'; g.font = `800 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, cx2 + 256, cy2 + 66); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(cx2, cy2 + 6, 512, 5); }); });
  const signM = T('#ffffff', { map: atlasT, emap: atlasT, e: '#ffffff', ei: 0, night: [0, 0.75] }), winLit = T('#3b5068', { e: '#ffcf8a', ei: 0, night: [0, 0.95] }), winDark = T('#2c3a4c');
  const WALL = ['#f3ead8', '#e8d7b9', '#d9e8e1', '#f2d6c4', '#dfe6f0', '#f6f0c8', '#ebebeb', '#cfe3c8', '#f4dccd', '#e3d5ef'], AWN = ['#c62828', '#1d5fae', '#2f9e44', '#e0702a', '#7a8594', '#d84f8a'];
  function signUV(g, i) { const uv = g.attributes.uv, col = i % 2, row = Math.floor(i / 2); for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / 2, 1 - (row + 1) / 6 + uv.getY(k) / 6); return g; }
  function ruko(x0, zFront, facing, w) { // facing +1: front faces +z (near side), -1: faces -z (far side)
    const floors = rnd() < 0.55 ? 2 : 3, fh = 3.3, Ht = floors * fh, D = 10, wall = WALL[Math.floor(rnd() * WALL.length)];
    const ry = facing > 0 ? 0 : Math.PI, place = g => xf(g, x0, 0, zFront, 0, ry);
    const L = (g, hex, ol = false) => put(VC, place(tint(g, hex)), { ol });
    L(box(w - 0.06, Ht, D, 0, Ht / 2, -D / 2), wall, true);
    for (const sx of [-1, 1]) { L(box(0.36, Ht, 0.3, sx * (w / 2 - 0.2), Ht / 2, 0.05), PARAS, true); L(box(0.18, Ht - 0.6, 0.08, sx * (w / 2 - 0.2), Ht / 2, 0.22), BATA); } // sandstone pilasters with brick inlay
    const open = rnd() < 0.65;
    if (open) { L(box(w - 0.7, 2.6, 0.2, 0, 1.4, 0.02), '#3b3430'); for (let i = 0; i < 3; i++) L(box(0.6 + rnd() * 0.4, 0.5 + rnd() * 0.5, 0.5, -w / 2 + 0.9 + i * (w - 1.6) / 2.2, 0.4, 0.35), AWN[Math.floor(rnd() * AWN.length)]); }
    else { L(box(w - 0.7, 2.6, 0.12, 0, 1.4, 0.03), '#a4aab1'); for (let i = 0; i < 6; i++) L(box(w - 0.7, 0.03, 0.14, 0, 0.35 + i * 0.4, 0.04), '#7d838b'); }
    L(xf(new THREE.BoxGeometry(w, 0.08, 1.3), 0, 2.95, 0.55, 0.25), AWN[Math.floor(rnd() * AWN.length)], true);
    const si = Math.floor(rnd() * SHOPS.length); put(signM, place(signUV(xf(new THREE.PlaneGeometry(w - 0.5, 0.85), 0, 3.55, 0.16), si)), { ol: false });
    L(box(w - 0.3, 1.0, 0.1, 0, 3.55, 0.08), '#2c2f36');
    for (let f = 1; f < floors; f++) { const y = f * fh + 1.5; for (const sx of [-1, 1]) { L(box(w * 0.32, 1.5, 0.08, sx * w * 0.22, y, 0.02), '#f7f7f5'); put(rnd() < 0.4 ? winLit : winDark, place(box(w * 0.27, 1.3, 0.06, sx * w * 0.22, y, 0.05)), { ol: false }); } L(box(w - 0.1, 0.12, 0.7, 0, f * fh + 0.08, 0.35), '#e2e2df'); L(box(w - 0.1, 0.7, 0.05, 0, f * fh + 0.45, 0.7), '#5b6470'); }
    if (rnd() < 0.7) put(genVC, place(tint(xf(hipRoof(D / 2 + 0.45, w / 2 + 0.3, 1.7, 0), 0, Ht, -D / 2, 0, Math.PI / 2), rnd() < 0.5 ? GENTENG : '#9a4b32')));
    else { L(box(w, 0.6, 0.24, 0, Ht + 0.3, 0.0), PARAS, true); for (const sx of [-1, 1]) L(xf(new THREE.ConeGeometry(0.22, 0.6, 4), sx * (w / 2 - 0.3), Ht + 0.9, 0, 0, Math.PI / 4), PARAS, true); }
  }
  const RUKO_X = lite ? 140 : 260;
  for (let x = -RUKO_X; x < RUKO_X;) { const w = 4.2 + rnd() * 1.4; if (!(x + w > 5 && x < 48)) ruko(x + w / 2, ROAD.z1 + 3.4, -1, w); x += w + (rnd() < 0.12 ? 3 : 0); }
  for (const [a, b] of [[-RUKO_X, -36], [46, RUKO_X]]) for (let x = a; x < b;) { const w = 4.2 + rnd() * 1.4; if (x + w > b) break; ruko(x + w / 2, ROAD.z0 - 2.6, 1, w); x += w + (rnd() < 0.15 ? 3 : 0); }
  // a warung with a tarp roof in the lot across the street
  { const wx = 9.5, wz = ROAD.z1 + 6.5; put(VC, tint(box(5, 0.1, 3.2, wx, 2.5, wz), '#2e7bd1')); for (const dx of [-2.2, 2.2]) for (const dz of [-1.4, 1.4]) put(VC, tint(cyl(0.06, 0.06, 2.5, wx + dx, 1.25, wz + dz, 6), '#8d6e4f'));
    put(VC, tint(box(3.2, 0.9, 0.8, wx, 0.45, wz - 0.9, 0.04), '#9a6a3d')); put(VC, tint(box(2.4, 0.45, 0.35, wx, 0.22, wz - 2.0, 0.02), '#7a4f2a')); }
  // village temples (pura): across the street, and behind the station on the line of sight to Gunung Agung
  function pura(P, face) {
    const gz = face > 0 ? P.z1 : P.z0, gx = (P.x0 + P.x1) / 2, back = face > 0 ? P.z0 : P.z1, t = 0.55;
    paras(P.x1 - P.x0 + 1, 0.06, 3.2, gx, 0.03, gz + face * 1.6);                                             // stone forecourt
    tembok(P.x0, gz - t / 2, gx - 1.5, gz + t / 2, 1.9); tembok(gx + 1.5, gz - t / 2, P.x1, gz + t / 2, 1.9); tembok(P.x0, back - t / 2, P.x1, back + t / 2, 1.9);
    tembok(P.x0 - t / 2, Math.min(gz, back), P.x0 + t / 2, Math.max(gz, back), 1.9); tembok(P.x1 - t / 2, Math.min(gz, back), P.x1 + t / 2, Math.max(gz, back), 1.9);
    candiBentar(gx, gz, face, 3, 1);
    const inn = (fx, fz) => [P.x0 + (P.x1 - P.x0) * fx, back + (gz - back) * fz];
    meru(...inn(0.22, 0.3), P.meru, P.meruS || 1); meru(...inn(0.72, 0.25), 3, 0.8); kulkul(...inn(0.9, 0.82)); bale(...inn(0.42, 0.62), 4.2, 3.0, { roof: '#9a4b32' });
    tedung(...inn(0.32, 0.42), '#f2c230'); tedung(...inn(0.12, 0.42), '#f7f4ea'); tedung(...inn(0.62, 0.36), '#f2c230');
  }
  pura(FRONT_PURA, -1); pura(BACK_PURA, 1);
  // houses behind the station
  const ROOF = [GENTENG, '#9a4b32', '#c4643c', '#a8482c'], HWALL = ['#efe7d6', '#e2d6bd', '#f3ead8', '#d9c9a8', '#eee3cc'];
  const nearPura = (x, z) => [BACK_PURA, FRONT_PURA].some(P => x > P.x0 - 9 && x < P.x1 + 9 && z > P.z0 - 9 && z < P.z1 + 9);
  for (let i = 0; i < (lite ? 16 : 40); i++) { const x = -150 + rnd() * 300, z = -45 - rnd() * 90; if ((x > SITE.x0 - 8 && x < SITE.x1 + 8 && z > -55) || nearPura(x, z)) continue; const w = 7 + rnd() * 4, d = 7 + rnd() * 4, h = 3.2 + rnd() * 0.6;
    put(VC, tint(box(w, h, d, x, h / 2, z), HWALL[Math.floor(rnd() * HWALL.length)])); put(VC, tint(box(w + 0.1, 0.4, d + 0.1, x, 0.2, z), BATA)); put(genVC, tint(xf(hipRoof(w / 2 + 0.6, d / 2 + 0.6, 2.0, 0), x, h, z), ROOF[Math.floor(rnd() * ROOF.length)]));
    put(winDark, box(1.2, 1.1, 0.06, x - w * 0.2, 1.7, z + d / 2 + 0.02), { ol: false }); put(VC, tint(box(0.9, 2.0, 0.06, x + w * 0.2, 1.0, z + d / 2 + 0.02), '#7a5536'));
    if (i % 2 === 0) { const gz = z + d / 2 + 3; bata(1.6, 2.2, 0.8, x, 1.1, gz); put(TT('#3b2a20'), box(0.9, 1.9, 0.84, x, 0.95, gz), { ol: false }); tiled(xf(hipRoof(1.15, 0.75, 0.7, 0), x, 2.2, gz)); } } // angkul-angkul gate
  // trees (rounded clumps) and coconut palms, instanced
  const treeSpots = [], palmSpots = [];
  const clear = (x, z) => !((x > 24 && x < 50 && z > -50 && z < -28) || (x > -46 && x < -12 && z > -52 && z < -26) || (Math.abs(x + 58) < 10 && z > 22 && z < 34) || (x > SITE.x0 - 1 && x < SITE.x1 + 1 && z > SITE.z0 - 1 && z < SITE.z1) || nearPura(x, z));
  for (let x = SITE.x0 - 4; x <= SITE.x1 + 8; x += 6.5) { const z = SITE.z0 - 4.5 - rnd() * 3; if (clear(x, z)) (rnd() < 0.4 ? palmSpots : treeSpots).push([x + rnd() * 2, z]); }
  for (let z = SITE.z0 + 12; z <= 6; z += 9) { if (clear(SITE.x0 - 4, z)) palmSpots.push([SITE.x0 - 3.5 - rnd() * 1.5, z]); if (clear(SITE.x1 + 6, z)) treeSpots.push([SITE.x1 + 7 + rnd() * 2, z]); }
  for (let i = 0; i < (lite ? 30 : 90); i++) { const x = -260 + rnd() * 520, z = -40 - rnd() * 130; if (clear(x, z)) (rnd() < 0.45 ? palmSpots : treeSpots).push([x, z]); }
  palmSpots.push([-31.5, 12.6], [40.2, 13.4]);
  { const trunk = merge([tint(new THREE.CylinderGeometry(0.2, 0.3, 3.0, 8).translate(0, 1.5, 0), '#6e5236')]);
    const crownParts = []; for (const [x, y, z, r] of [[0, 4.1, 0, 2.2], [1.2, 3.7, 0.4, 1.5], [-1.1, 3.8, -0.3, 1.6], [0.2, 3.6, 1.2, 1.4], [-0.3, 3.5, -1.2, 1.5], [0.3, 5.0, 0.1, 1.4]]) crownParts.push(tint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), y > 4.5 ? '#86c45a' : '#5c9a40'));
    const crown = merge(crownParts, { color: true }); const n = treeSpots.length;
    const ti = new THREE.InstancedMesh(trunk, T('#6e5236'), n), ci = new THREE.InstancedMesh(crown, T('#ffffff', { vc: true }), n), oi = new THREE.InstancedMesh(withONorm(merge([trunk, crown])), OL_STATIC, n); oi.instanceMatrix = ci.instanceMatrix;
    treeSpots.forEach(([x, z], i) => { const s = 0.8 + rnd() * 0.6; XO.position.set(x, 0, z); XO.rotation.set(0, rnd() * 6, 0); XO.scale.set(s, s * (0.9 + rnd() * 0.3), s); XO.updateMatrix(); ti.setMatrixAt(i, XO.matrix); ci.setMatrixAt(i, XO.matrix); ci.setColorAt(i, new THREE.Color().setHSL(0.26 + rnd() * 0.06, 0.25, 0.75 + rnd() * 0.25)); });
    ti.instanceMatrix = ci.instanceMatrix; if (!lite) { ti.castShadow = ci.castShadow = true; } for (const m of [ti, ci, oi]) m.frustumCulled = false; scene.add(ti, ci, oi); }
  { const parts = []; const bend = [];
    for (let s = 0; s < 8; s++) { const t0 = s / 8, t1 = (s + 1) / 8; const a = [Math.sin(t0 * 1.2) * 0.9, t0 * 8.5, 0], b = [Math.sin(t1 * 1.2) * 0.9, t1 * 8.5, 0]; parts.push(tint(rod(0.2 - t0 * 0.06, a, b, 8), s % 2 ? '#8a6a48' : '#7a5c3c')); bend.push(b); }
    const top = bend[bend.length - 1];
    for (let f = 0; f < 9; f++) { const ang = f / 9 * Math.PI * 2, pts = []; for (let s = 0; s <= 6; s++) { const t = s / 6; pts.push([top[0] + Math.cos(ang) * t * 3.6, top[1] + 0.3 + t * 0.9 - t * t * 2.6, top[2] + Math.sin(ang) * t * 3.6]); }
      for (let s = 0; s < 6; s++) { const [ax, ay, az] = pts[s], [bx2, by2, bz2] = pts[s + 1]; const w0 = 0.55 * Math.sin((s + 0.5) / 6 * Math.PI) + 0.08; const nx = -Math.sin(ang) * w0, nz = Math.cos(ang) * w0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([ax - nx, ay, az - nz, ax + nx, ay, az + nz, bx2 + nx, by2 - 0.12, bz2 + nz, ax - nx, ay, az - nz, bx2 + nx, by2 - 0.12, bz2 + nz, bx2 - nx, by2, bz2 - nz]), 3)); g.computeVertexNormals(); parts.push(tint(g, f % 2 ? '#4f9a3a' : '#69b34a')); } }
    parts.push(tint(sph(0.35, top[0], top[1] - 0.1, top[2], 1, 0.8, 1, 8, 6), '#6b8a2e'));
    const palm = merge(parts, { color: true }); const n = palmSpots.length;
    const pi = new THREE.InstancedMesh(palm, T('#ffffff', { vc: true, ds: true }), n), po = new THREE.InstancedMesh(withONorm(merge(parts.slice(0, 8))), OL_STATIC, n); po.instanceMatrix = pi.instanceMatrix;
    palmSpots.forEach(([x, z], i) => { const s = 0.85 + rnd() * 0.35; XO.position.set(x, 0, z); XO.rotation.set(0, rnd() * 6.28, 0); XO.scale.set(s, s, s); XO.updateMatrix(); pi.setMatrixAt(i, XO.matrix); });
    if (!lite) pi.castShadow = true; pi.frustumCulled = po.frustumCulled = false; scene.add(pi, po); }
  { // frangipani (jepun): crooked grey branches, leaf rosettes, white-and-yellow blossoms
    const parts = [], br = [[0, 1.3, 0, 0.9, 2.6, 0.5], [0, 1.3, 0, -0.8, 2.4, 0.6], [0, 1.3, 0, 0.1, 2.7, -0.9], [0, 1.3, 0, -0.3, 3.0, 0.1]];
    parts.push(tint(rod(0.13, [0, 0, 0], [0, 1.35, 0], 8), '#8b8478'));
    for (const [ax, ay, az, bx2, by2, bz2] of br) { parts.push(tint(rod(0.07, [ax, ay, az], [bx2, by2, bz2], 6), '#8b8478')); parts.push(tint(xf(new THREE.IcosahedronGeometry(0.5, 0), bx2, by2 + 0.25, bz2, 0, 0, 0, 1.2, 0.55, 1.2), '#3f7f3a'));
      for (let f = 0; f < 5; f++) { const a = f / 5 * 6.28; parts.push(tint(xf(new THREE.IcosahedronGeometry(0.09, 0), bx2 + Math.cos(a) * 0.32, by2 + 0.52, bz2 + Math.sin(a) * 0.32), f % 2 ? '#fff8e6' : '#f7e27a')); } }
    const geo = merge(parts, { color: true }), spots = JEPUN.map(([x, z]) => [x, z]);
    for (const P of [FRONT_PURA, BACK_PURA]) for (const [fx, fz] of [[0.08, 0.85], [0.55, 0.12], [0.88, 0.4], [0.32, 0.88]]) spots.push([P.x0 + (P.x1 - P.x0) * fx, P.z0 + (P.z1 - P.z0) * fz]);
    for (let x = -26; x <= 34; x += 9) spots.push([x + rnd() * 2, SITE.z0 - 2.2]);                                             // behind the north wall
    const im = new THREE.InstancedMesh(geo, T('#ffffff', { vc: true }), spots.length), io = new THREE.InstancedMesh(withONorm(merge(parts)), OL_STATIC, spots.length); io.instanceMatrix = im.instanceMatrix;
    spots.forEach(([x, z], i) => { const s = 0.9 + rnd() * 0.35; XO.position.set(x, 0, z); XO.rotation.set(0, rnd() * 6.28, 0); XO.scale.set(s, s, s); XO.updateMatrix(); im.setMatrixAt(i, XO.matrix); });
    if (!lite) im.castShadow = true; im.frustumCulled = io.frustumCulled = false; scene.add(im, io); }
  // compound walls, gate pillars, gazebo, shrine with its banyan, offerings, bougainvillea over the walls
  tembok(-9, 12.1, 16, 12.75, 0.95, 3.2);
  tembok(-30.6, -32.4, -30.0, 12.2, 1.8); tembok(-30.6, -32.6, 38.6, -32.0, 2.0); tembok(38.0, -32.4, 38.6, 12.2, 1.8);
  for (const [x, z] of [[-30.4, 12.7], [-17.4, 12.7], [16.6, 12.7], [28.1, 12.7], [37.9, 12.7]]) { tugu(x, z); canang(x + 0.62, 0.02, z + 0.35); }
  bale(BALE.x, BALE.z, 2.7, 2.7, { thatch: true }); canang(BALE.x, 0.63, BALE.z);
  pelinggih(PELINGGIH.x, PELINGGIH.z); beringin(30.6, -30.6); tedung(PELINGGIH.x + 1.25, PELINGGIH.z + 0.5, '#f2c230'); tedung(PELINGGIH.x - 1.25, PELINGGIH.z + 0.5, '#f7f4ea');
  for (let z = -28; z < 8; z += 7.5) { bunga(-30.3, 1.95, z, 0.65); bunga(38.3, 1.95, z + 3, 0.65); }
  for (let x = -26; x < 34; x += 8.5) bunga(x, 2.15, -32.3, 0.7);
  for (const x of [-6, 2.5, 10]) bunga(x, 1.05, 12.45, 0.55, '#e05a9a');

  // ================= people (attendants, officers, customers) =================
  const SKIN = '#f0c9a6', HAIR = '#2b2320', PANTS = '#2a3040', SHOE = '#1d1f24';
  function humanGeo(busy) {
    const fixed = [], shirt = [], cap = [];
    for (const s of [-1, 1]) {
      fixed.push(tint(caps(0.078, [0, 0.86, s * 0.1], [0.02, 0.48, s * 0.1]), PANTS), tint(caps(0.066, [0.02, 0.47, s * 0.1], [0, 0.11, s * 0.1]), PANTS), tint(box(0.25, 0.09, 0.12, 0.05, 0.045, s * 0.1, 0.03), SHOE));
    }
    fixed.push(tint(caps(0.13, [0, 0.93, -0.08], [0, 0.93, 0.08]), PANTS));
    shirt.push(xf(new THREE.CapsuleGeometry(0.16, 0.26, 3, 10), 0, 1.15, 0, 0, 0, 0, 0.82, 1, 1.12), caps(0.088, [0, 1.34, -0.17], [0, 1.34, 0.17]));
    fixed.push(tint(rod(0.05, [0, 1.38, 0], [0, 1.48, 0]), SKIN), tint(sph(0.118, 0.01, 1.585, 0, 1, 1.04, 0.96), SKIN), tint(sph(0.124, -0.025, 1.615, 0, 1, 0.98, 1.02), HAIR));
    fixed.push(tint(box(0.02, 0.046, 0.017, 0.126, 1.585, 0.045), '#2a2030'), tint(box(0.02, 0.046, 0.017, 0.126, 1.585, -0.045), '#2a2030'));
    cap.push(sph(0.13, -0.01, 1.64, 0, 1, 0.62, 1, 14, 8), xf(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12, 1, false, 0, Math.PI), 0.06, 1.655, 0));
    for (const s of [-1, 1]) {
      const sh = [0, 1.33, s * 0.205];
      if (busy && s > 0) { const el = [0.2, 1.15, 0.25], wr = [0.4, 1.08, 0.2]; shirt.push(caps(0.058, sh, el)); fixed.push(tint(caps(0.046, el, wr), SKIN), tint(sph(0.05, wr[0] + 0.03, wr[1], wr[2]), SKIN), tint(box(0.26, 0.07, 0.06, 0.52, 1.07, 0.2, 0.02), '#1f2328')); }
      else { const el = [0.02, 1.08, s * 0.235], wr = [0.05, 0.86, s * 0.225]; shirt.push(caps(0.058, sh, el)); fixed.push(tint(caps(0.046, el, wr), SKIN), tint(sph(0.05, wr[0], wr[1] - 0.04, wr[2]), SKIN)); }
    }
    return { fixed: merge(fixed, { color: true }), shirt: merge(shirt), cap: merge(cap), all: merge([...fixed, ...shirt]) };
  }
  const PEOPLE = 40, people = {};
  for (const k of ['idle', 'busy']) {
    const G = humanGeo(k === 'busy'), mat = new THREE.InstancedBufferAttribute(new Float32Array(PEOPLE * 16), 16); mat.setUsage(THREE.DynamicDrawUsage);
    const mk = (geo, m, shadow = true) => { const im = new THREE.InstancedMesh(geo, m, PEOPLE); im.instanceMatrix = mat; im.count = 0; im.frustumCulled = false; if (!lite && shadow) im.castShadow = true; scene.add(im); return im; };
    const P = { mat, n: 0, fixed: mk(G.fixed, VC), shirt: mk(G.shirt, T('#ffffff')), cap: mk(G.cap, T('#ffffff')), ol: mk(withONorm(G.all), OL_PPL, false) };
    P.shirt.setColorAt(0, new THREE.Color()); P.cap.setColorAt(0, new THREE.Color()); people[k] = P;
  }
  const APARAT = APARAT_POS.map(([x, z, a], i) => [x, z, a, i < 2 ? '#7d6145' : '#1f1f22', i < 2 ? '#4a3a2a' : '#f4f2ec']); // police at the lanes, a pecalang (village guard) at the exit
  const LOCALS = LOCAL_POS.map(([x, z, a], i) => [x, z, a, ['#e9e4d8', '#5b7fb8', '#c25a5a', '#f0d27a', '#8fbf8f'][i], i === 3 ? '#2b2b2b' : null]);

  // ================= vehicles (local space: +x = front, y up, z = right) =================
  const glassM = T('#ffffff', { map: glassT }), paintM = () => T('#ffffff'), headM = T('#f6f4ea', { e: '#fff3d2', ei: 0, night: [0.1, 2.4] }), tailM = T('#8f1a1a', { e: '#ff3322', ei: 0, night: [0.15, 1.7] });
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff2c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beamGeo = (x, y, len, w) => xf(new THREE.ConeGeometry(w, len, 16, 1, true), x + len / 2, y, 0, 0, 0, Math.PI / 2, 1, 1, 0.42);
  function carModel(p) {
    const { L, W, H, belt, hood, wsx, rfx, rrx, rearTop, wr, wb, suv, plate } = p, hl = L / 2, fx = wb / 2 + 0.06, rx = -wb / 2 + 0.06, R = wr + 0.08, gy = 0.27;
    const s = new THREE.Shape(); s.moveTo(-hl + 0.12, gy); s.lineTo(rx - R, gy); s.absarc(rx, gy, R, Math.PI, 0, true); s.lineTo(fx - R, gy); s.absarc(fx, gy, R, Math.PI, 0, true);
    s.lineTo(hl - 0.15, gy); s.quadraticCurveTo(hl + 0.03, gy + 0.03, hl + 0.01, 0.52); s.quadraticCurveTo(hl - 0.01, hood - 0.04, hl - 0.3, hood); s.lineTo(wsx, belt); s.lineTo(-hl + 0.12, belt + 0.02); s.quadraticCurveTo(-hl - 0.01, belt, -hl, belt - 0.22); s.lineTo(-hl, gy + 0.18); s.quadraticCurveTo(-hl, gy, -hl + 0.12, gy);
    const body = new THREE.ExtrudeGeometry(s, { depth: W - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 10 }); body.translate(0, 0, -(W - 0.12) / 2);
    const gs = new THREE.Shape(); gs.moveTo(wsx + 0.02, belt - 0.02); gs.lineTo(rfx, H - 0.05); gs.lineTo(rrx, H - 0.05); gs.lineTo(-hl + 0.1, rearTop); gs.lineTo(-hl + 0.1, belt - 0.02);
    const glass = new THREE.ExtrudeGeometry(gs, { depth: W - 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }); glass.translate(0, 0, -(W - 0.2) / 2); diagUV(glass);
    const paint = [body, box(rfx - rrx + 0.08, 0.08, W - 0.1, (rfx + rrx) / 2, H - 0.02, 0, 0.035)];
    for (const zz of [-1, 1]) { const z = zz * (W / 2 - 0.08); paint.push(bar(wsx + 0.02, belt, rfx, H - 0.03, z, 0.07), bar(rrx, H - 0.03, -hl + 0.1, rearTop, z, 0.09), bar(-hl + 0.1, rearTop, -hl + 0.1, belt, z, 0.1), bar(rfx - (rfx - rrx) * 0.42, belt, rfx - (rfx - rrx) * 0.42, H - 0.03, z, 0.08)); if (suv || p.mpv) paint.push(bar(rrx + 0.55, belt, rrx + 0.45, H - 0.03, z, 0.08)); }
    const fixed = [tint(box(0.16, 0.24, W - 0.24, hl - 0.02, 0.42, 0, 0.05), '#2a2d33'), tint(box(0.06, 0.13, W * 0.48, hl + 0.01, 0.68, 0, 0.02), '#15171b'), tint(box(0.16, 0.22, W - 0.24, -hl + 0.02, 0.42, 0, 0.05), '#2a2d33'),
      tint(box(0.02, 0.13, 0.42, hl + 0.09, 0.42, 0), plate), tint(box(0.02, 0.13, 0.42, -hl - 0.09, 0.56, 0), plate), tint(box(L - 0.7, 0.12, W - 0.3, 0, 0.3, 0), '#1d1f23')];
    for (const zz of [-1, 1]) fixed.push(tint(box(0.13, 0.1, 0.17, wsx - 0.12, belt + 0.12, zz * (W / 2 + 0.06), 0.03), '#1d1f23'));
    for (const x of [fx, rx]) fixed.push(tint(xf(new THREE.CylinderGeometry(R - 0.06, R - 0.06, W - 0.44, 12), x, gy + 0.08, 0, Math.PI / 2), '#121317'));
    if (suv) for (const zz of [-1, 1]) fixed.push(tint(box(rfx - rrx - 0.2, 0.05, 0.05, (rfx + rrx) / 2, H + 0.06, zz * (W / 2 - 0.2)), '#b9bfc6'));
    const head = [box(0.08, 0.12, 0.36, hl - 0.05, hood - 0.14, W / 2 - 0.27, 0.03), box(0.08, 0.12, 0.36, hl - 0.05, hood - 0.14, -(W / 2 - 0.27), 0.03)];
    const tail = [box(0.06, 0.26, 0.16, -hl - 0.01, belt - 0.14, W / 2 - 0.13, 0.03), box(0.06, 0.26, 0.16, -hl - 0.01, belt - 0.14, -(W / 2 - 0.13), 0.03)];
    return { cls: 'car', paint, fixed, glass: [glass], head, tail, beam: [beamGeo(hl, 0.62, 7, 1.3)], wheels: [[fx, wr, W / 2 - 0.13], [fx, wr, -(W / 2 - 0.13)], [rx, wr, W / 2 - 0.13], [rx, wr, -(W / 2 - 0.13)]], wr, shadow: [L * 0.58, W * 0.72] };
  }
  function seated(x0, fixed, shirt, helmet, o = {}) {
    const hy = o.hy || 0.93; fixed.push(tint(caps(0.12, [x0, hy, -0.08], [x0, hy, 0.08]), o.pants || PANTS));
    shirt.push(caps(0.15, [x0 + 0.01, hy + 0.08, 0], [x0 + 0.09, hy + 0.36, 0]), caps(0.085, [x0 + 0.1, hy + 0.4, -0.16], [x0 + 0.1, hy + 0.4, 0.16]));
    fixed.push(tint(sph(0.098, x0 + 0.16, hy + 0.6, 0), SKIN)); helmet.push(sph(0.148, x0 + 0.12, hy + 0.64, 0, 1.1, 1, 1)); fixed.push(tint(box(0.06, 0.09, 0.22, x0 + 0.25, hy + 0.63, 0, 0.03), '#1a1c22'));
    for (const s of [-1, 1]) {
      const sh = [x0 + 0.1, hy + 0.38, s * 0.17], el = o.hold ? [x0 + 0.25, hy + 0.2, s * 0.2] : [x0 + 0.33, hy + 0.24, s * 0.22], wr = o.hold ? [x0 + 0.37, hy + 0.12, s * 0.15] : [0.5, 1.15, s * 0.27];
      shirt.push(caps(0.055, sh, el)); fixed.push(tint(caps(0.045, el, wr), o.sleeve || SKIN), tint(sph(0.048, wr[0], wr[1], wr[2]), SKIN));
      const kn = o.knee ? [o.knee[0], o.knee[1], s * o.knee[2]] : [x0 + 0.4, hy, s * 0.16], an = o.ankle ? [o.ankle[0], o.ankle[1], s * o.ankle[2]] : [x0 + 0.36, 0.46, s * 0.15];
      fixed.push(tint(caps(0.075, [x0 + 0.02, hy - 0.02, s * 0.1], kn), o.pants || PANTS), tint(caps(0.062, kn, an), o.pants || PANTS), tint(box(0.22, 0.08, 0.1, an[0] + 0.06, an[1] - 0.04, an[2], 0.02), SHOE));
    }
  }
  function motorModel(kind, pillion) {
    const big = kind === 'bebek', r = big ? 0.3 : 0.26, fx = big ? 0.68 : 0.64, rx = big ? -0.66 : -0.62, paint = [], fixed = [], shirt = [], helmet = [];
    if (big) { paint.push(xf(RB(0.5, 0.22, 0.22, 0.08), 0.18, 0.74, 0, 0, 0, -0.35), xf(RB(0.28, 0.22, 0.3, 0.08), 0.6, 1.02, 0, 0, 0, -0.3), xf(RB(0.7, 0.26, 0.26, 0.1), -0.38, 0.68, 0), xf(RB(0.42, 0.06, 0.14, 0.03), fx, r * 2 + 0.05, 0, 0, 0, 0.2)); }
    else { paint.push(xf(RB(0.18, 0.72, 0.42, 0.07), 0.5, 0.74, 0, 0, 0, -0.28), xf(RB(0.34, 0.24, 0.36, 0.09), 0.56, 1.04, 0, 0, 0, -0.2), xf(RB(0.46, 0.07, 0.16, 0.03), fx - 0.02, r * 2 + 0.06, 0, 0, 0, 0.15), xf(RB(0.8, 0.34, 0.3, 0.12), -0.38, 0.62, 0), xf(RB(0.3, 0.2, 0.22, 0.08), -0.8, 0.74, 0, 0, 0, 0.25)); fixed.push(tint(box(0.6, 0.08, 0.3, 0.06, 0.37, 0, 0.03), '#2b2d31')); }
    fixed.push(tint(box(0.7, 0.11, 0.28, -0.32, big ? 0.86 : 0.84, 0, 0.05), '#1c1d20'), tint(rod(0.022, [0.52, 1.16, -0.33], [0.52, 1.16, 0.33]), '#2a2c30'));
    for (const zz of [-1, 1]) fixed.push(tint(rod(0.028, [fx, r, zz * 0.06], [0.5, 0.97, zz * 0.06]), '#8d939a'), tint(rod(0.012, [0.5, 1.16, zz * 0.22], [0.46, 1.4, zz * 0.28]), '#2a2c30'), tint(box(0.03, 0.07, 0.1, 0.46, 1.42, zz * 0.29, 0.01), '#2a2c30'));
    fixed.push(tint(box(0.55, 0.2, 0.16, -0.36, 0.36, 0.05, 0.05), '#45484d'), tint(rod(0.045, [-0.2, 0.32, 0.17], [-0.78, 0.44, 0.17]), '#a8adb3'));
    if (big) fixed.push(tint(box(0.36, 0.3, 0.2, 0.0, 0.42, 0, 0.05), '#3b3e44'));
    seated(-0.24, fixed, shirt, helmet, big ? { knee: [0.18, 0.9, 0.2], ankle: [0.08, 0.42, 0.2] } : {});
    if (pillion) { const ps = [], ph = []; seated(-0.64, fixed, ps, ph, { hy: 0.98, hold: true, knee: [-0.42, 0.92, 0.2], ankle: [-0.5, 0.5, 0.22], pants: '#4a4f5c' }); fixed.push(...tintAll(ps, '#d07a8f'), ...tintAll(ph, '#f2f2f2')); }
    return { cls: 'motor', paint, fixed, shirt, helmet, head: [xf(RB(0.05, 0.1, 0.2, 0.02), 0.74, 1.02, 0, 0, 0, -0.2)], tail: [box(0.04, 0.06, 0.16, -0.96, 0.78, 0, 0.01)], beam: [beamGeo(0.76, 1.0, 5, 0.9)], wheels: [[fx, r, 0], [rx, r, 0]], wr: r, shadow: [1.25, 0.45] };
  }
  function pickupModel() {
    const L = 4.3, W = 1.7, hl = L / 2, paint = [box(1.15, 1.55, W, hl - 0.6, 1.18, 0, 0.14), box(0.12, 0.42, W, -hl + 0.08, 1.02, 0, 0.02)], fixed = [], glass = [];
    for (const zz of [-1, 1]) paint.push(box(3.0, 0.42, 0.06, -0.55, 1.02, zz * (W / 2 - 0.03), 0.02));
    glass.push(diagUV(box(0.06, 0.62, W - 0.22, hl - 0.02, 1.58, 0, 0.02)), diagUV(box(0.8, 0.5, W + 0.01, hl - 0.6, 1.58, 0, 0.02)));
    fixed.push(tint(box(3.1, 0.1, W - 0.05, -0.55, 0.78, 0), '#3d4148'), tint(box(L - 0.4, 0.2, 1.2, 0, 0.55, 0), '#1d1f23'), tint(box(0.1, 0.24, W - 0.2, hl + 0.02, 0.62, 0, 0.04), '#2a2d33'), tint(box(0.02, 0.14, 0.42, hl + 0.08, 0.62, 0), '#f2c230'), tint(box(0.02, 0.14, 0.42, -hl - 0.0, 0.75, 0), '#f2c230'));
    for (let i = 0; i < 4; i++) fixed.push(tint(box(0.55, 0.35, 0.5, -1.6 + (i % 2) * 0.65, 1.02 + Math.floor(i / 2) * 0.35, (i % 2 ? 0.3 : -0.3), 0.08), ['#d8c39a', '#c9a874', '#d8c39a', '#b08a55'][i]));
    for (const x of [1.45, -1.3]) fixed.push(tint(xf(new THREE.CylinderGeometry(0.36, 0.36, W - 0.4, 12), x, 0.42, 0, Math.PI / 2), '#121317'));
    return { cls: 'niaga', paint, fixed, glass, head: [box(0.05, 0.12, 0.3, hl + 0.01, 0.9, 0.6, 0.02), box(0.05, 0.12, 0.3, hl + 0.01, 0.9, -0.6, 0.02)], tail: [box(0.05, 0.18, 0.14, -hl - 0.02, 0.88, 0.7), box(0.05, 0.18, 0.14, -hl - 0.02, 0.88, -0.7)], beam: [beamGeo(hl, 0.9, 7, 1.3)], wheels: [[1.45, 0.34, 0.7], [1.45, 0.34, -0.7], [-1.3, 0.34, 0.7], [-1.3, 0.34, -0.7]], wr: 0.34, shadow: [2.4, 1.0] };
  }
  function boxTruckModel() {
    const L = 6.2, W = 2.0, hl = L / 2, paint = [box(1.3, 1.8, W, hl - 0.68, 1.42, 0, 0.16)], glass = [diagUV(box(0.06, 0.72, W - 0.24, hl - 0.03, 1.86, 0, 0.02)), diagUV(box(0.85, 0.55, W + 0.01, hl - 0.66, 1.86, 0, 0.02))];
    const fixed = [tint(box(4.6, 2.2, W + 0.04, -0.75, 2.02, 0, 0.05), '#dfe3e8'), tint(box(L - 0.4, 0.26, 1.3, 0, 0.66, 0), '#1d1f23'), tint(box(0.12, 0.3, W - 0.2, hl + 0.02, 0.72, 0, 0.04), '#2a2d33'), tint(box(0.02, 0.14, 0.42, hl + 0.09, 0.72, 0), '#f2c230'), tint(box(0.02, 0.14, 0.42, -hl + 0.1, 0.78, 0), '#f2c230')];
    for (let i = 0; i < 5; i++) fixed.push(tint(box(0.05, 2.15, W + 0.07, -2.9 + i * 1.08, 2.02, 0), '#c5cad1'));
    for (const x of [2.3, -1.8]) fixed.push(tint(xf(new THREE.CylinderGeometry(0.44, 0.44, W - 0.5, 12), x, 0.52, 0, Math.PI / 2), '#121317'));
    return { cls: 'niaga', paint, fixed, glass, head: [box(0.05, 0.14, 0.32, hl + 0.01, 1.0, 0.7, 0.02), box(0.05, 0.14, 0.32, hl + 0.01, 1.0, -0.7, 0.02)], tail: [box(0.05, 0.2, 0.14, -hl + 0.08, 0.95, 0.82), box(0.05, 0.2, 0.14, -hl + 0.08, 0.95, -0.82)], beam: [beamGeo(hl, 1.0, 8, 1.4)], wheels: [[2.3, 0.42, 0.82], [2.3, 0.42, -0.82], [-1.8, 0.42, 0.82], [-1.8, 0.42, -0.82]], wr: 0.42, shadow: [3.4, 1.2] };
  }
  function busModel(mini) {
    const L = mini ? 5.6 : 8.2, W = mini ? 1.9 : 2.28, Hh = mini ? 2.4 : 3.15, hl = L / 2, paint = [box(L, Hh - 0.38, W, 0, 0.38 + (Hh - 0.38) / 2, 0, mini ? 0.2 : 0.28)];
    const glass = [diagUV(box(L - 0.7, mini ? 0.7 : 0.95, W + 0.012, -0.15, Hh - (mini ? 0.62 : 0.8), 0, 0.03)), diagUV(xf(RB(0.08, mini ? 0.85 : 1.55, W - 0.25, 0.03), hl - 0.02, Hh - (mini ? 0.66 : 1.15), 0, 0, 0, -0.06))];
    const acc = mini ? '#f2b705' : '#e0702a', fixed = [tint(box(L + 0.012, 0.12, W + 0.014, 0, mini ? 1.05 : 1.2, 0), acc), tint(box(L * 0.6, 0.1, W + 0.016, -L * 0.18, mini ? 1.22 : 1.4, 0), '#c62828'), tint(box(L - 0.6, 0.28, W - 0.3, 0, 0.42, 0), '#1d1f23'), tint(box(0.1, 0.3, W - 0.3, hl + 0.02, 0.55, 0, 0.04), '#2a2d33'), tint(box(0.02, 0.15, 0.44, hl + 0.08, 0.55, 0), '#f2c230')];
    if (!mini) { fixed.push(tint(box(0.06, 0.22, W - 0.5, hl + 0.01, Hh - 0.18, 0), '#15171b')); for (const zz of [-1, 1]) fixed.push(tint(rod(0.025, [hl - 0.2, Hh - 0.3, zz * (W / 2 - 0.1)], [hl + 0.22, Hh - 0.5, zz * (W / 2 - 0.02)]), '#2a2c30'), tint(box(0.06, 0.34, 0.16, hl + 0.24, Hh - 0.75, zz * (W / 2 - 0.04), 0.02), '#2a2c30')); }
    for (const x of mini ? [1.8, -1.6] : [2.65, -2.55]) fixed.push(tint(xf(new THREE.CylinderGeometry(mini ? 0.42 : 0.55, mini ? 0.42 : 0.55, W - 0.5, 12), x, mini ? 0.45 : 0.55, 0, Math.PI / 2), '#121317'));
    const wr = mini ? 0.38 : 0.5, wx = mini ? [1.8, -1.6] : [2.65, -2.55];
    return { cls: 'wisata', paint, fixed, glass, head: [box(0.05, 0.16, 0.38, hl + 0.01, 0.95, W / 2 - 0.3, 0.02), box(0.05, 0.16, 0.38, hl + 0.01, 0.95, -(W / 2 - 0.3), 0.02)], tail: [box(0.05, 0.3, 0.2, -hl - 0.01, 1.0, W / 2 - 0.15), box(0.05, 0.3, 0.2, -hl - 0.01, 1.0, -(W / 2 - 0.15))], beam: [beamGeo(hl, 1.0, 8, 1.5)], wheels: [[wx[0], wr, W / 2 - 0.2], [wx[0], wr, -(W / 2 - 0.2)], [wx[1], wr, W / 2 - 0.2], [wx[1], wr, -(W / 2 - 0.2)]], wr, shadow: [L * 0.56, W * 0.7] };
  }
  const MODELS = {
    mpv: carModel({ L: 4.4, W: 1.74, H: 1.72, belt: 1.02, hood: 0.92, wsx: 1.25, rfx: 0.42, rrx: -1.95, rearTop: 1.6, wr: 0.31, wb: 2.7, plate: '#f4f4f2', mpv: true }),
    hatch: carModel({ L: 3.75, W: 1.66, H: 1.52, belt: 0.95, hood: 0.86, wsx: 1.0, rfx: 0.25, rrx: -1.45, rearTop: 1.36, wr: 0.29, wb: 2.45, plate: '#f4f4f2' }),
    suv: carModel({ L: 4.65, W: 1.86, H: 1.84, belt: 1.12, hood: 1.04, wsx: 1.35, rfx: 0.55, rrx: -2.05, rearTop: 1.74, wr: 0.36, wb: 2.75, suv: true, plate: '#f4f4f2' }),
    scoot: motorModel('scoot', false), scootP: motorModel('scoot', true), bebek: motorModel('bebek', false), bebekP: motorModel('bebek', true),
    pickup: pickupModel(), boxtruck: boxTruckModel(), minibus: busModel(true), bus: busModel(false),
  };
  const CAP = { car: 520, motor: 620, niaga: 160, wisata: 120 };
  const ONE = new THREE.Vector3(1, 1, 1);
  const mkI = (geo, mat, n, mtx, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, n); if (mtx) m.instanceMatrix = mtx; m.count = 0; m.frustumCulled = false; if (!lite && shadow) m.castShadow = true; scene.add(m); return m; };
  for (const [key, G] of Object.entries(MODELS)) {
    const n = CAP[G.cls], mtx = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); mtx.setUsage(THREE.DynamicDrawUsage);
    const D = { G, n: 0, cap: n, mtx, parts: [] };
    D.paint = mkI(merge(G.paint), paintM(), n, mtx); D.paint.setColorAt(0, new THREE.Color()); D.parts.push(D.paint);
    D.parts.push(mkI(merge(G.fixed, { color: true }), VC, n, mtx));
    if (G.glass) D.parts.push(mkI(merge(G.glass, { uv: true }), glassM, n, mtx));
    D.parts.push(mkI(merge(G.head), headM, n, mtx, false), mkI(merge(G.tail), tailM, n, mtx, false));
    if (G.shirt) { D.shirt = mkI(merge(G.shirt), T('#ffffff'), n, mtx); D.helmet = mkI(merge(G.helmet), T('#ffffff'), n, mtx); D.shirt.setColorAt(0, new THREE.Color()); D.helmet.setColorAt(0, new THREE.Color()); D.parts.push(D.shirt, D.helmet); }
    D.beam = mkI(merge(G.beam), beamM, n, mtx, false); D.parts.push(D.beam);
    D.parts.push(mkI(withONorm(merge([...G.paint, ...G.fixed, ...(G.glass || []), ...(G.shirt || []), ...(G.helmet || [])])), OL_VEH, n, mtx, false));
    MODELS[key] = D;
  }
  const WHEEL = {}; // one instanced wheel per class, scaled by each model's wheel radius
  for (const [cls, r, w, moto] of [['car', 0.31, 0.21, false], ['motor', 0.26, 0.1, true], ['niaga', 0.4, 0.26, false], ['wisata', 0.48, 0.3, false]]) {
    const parts = moto ? [tint(new THREE.TorusGeometry(r - 0.06, 0.065, 8, 20), '#18191c'), tint(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.05, 16).rotateX(Math.PI / 2), '#b9bec5'), ...[0, 1, 2].map(i => tint(new THREE.BoxGeometry(0.04, r * 1.2, 0.06).rotateZ(i * Math.PI / 3), '#d5d9de'))]
      : [tint(new THREE.CylinderGeometry(r, r, w, 22).rotateX(Math.PI / 2), '#18191c'), tint(new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.01, 16).rotateX(Math.PI / 2), '#c4c9cf'), tint(new THREE.CylinderGeometry(r * 0.16, r * 0.16, w + 0.03, 10).rotateX(Math.PI / 2), '#5d636b'), ...[0, 1, 2, 3, 4].map(i => tint(new THREE.BoxGeometry(r * 0.12, r * 1.18, w + 0.02).rotateZ(i * Math.PI * 2 / 5), '#e3e6ea'))];
    const nw = CAP[cls] * (cls === 'motor' ? 2 : 4); WHEEL[cls] = { im: mkI(merge(parts, { color: true }), VC, nw), r, n: 0 };
  }
  const SHD = {}; for (const cls of Object.keys(CAP)) { SHD[cls] = mkI(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), Bm('#ffffff', { map: shadowT, t: 1, po: true }), CAP[cls], null, false); SHD[cls].renderOrder = 1; }
  const ring = mkI(new THREE.RingGeometry(0.84, 1, 40).rotateX(-Math.PI / 2), Bm('#ffffff', { t: 0.55, po: true }), 40, null, false); ring.setColorAt(0, new THREE.Color());
  const RING_C = { refuel: new THREE.Color('#0aac23'), pay: new THREE.Color('#338ced'), abandoned: new THREE.Color('#dc3c3d') };
  const OJOL = '#2c9a4a', HELM = ['#1b1c1f', '#f2f2f2', '#c62828', '#1d5fae', '#2c9a4a', '#f2b705', '#7a8594'];
  function modelOf(v) {
    const h = hash(v.id * 13 + 5);
    if (v.type === 'motor') return h < 0.52 ? 'scoot' : h < 0.75 ? 'scootP' : h < 0.9 ? 'bebek' : 'bebekP';
    if (v.type === 'niaga') return h < 0.6 ? 'pickup' : 'boxtruck';
    if (v.type === 'wisata') return h < 0.55 ? 'minibus' : 'bus';
    return h < 0.5 ? 'mpv' : h < 0.8 ? 'hatch' : 'suv';
  }

  // ================= tanker trucks (2 units) =================
  const tankers = [0, 1].map(() => {
    const g = new THREE.Group(); scene.add(g); const wheels = [];
    const add = (geo, mat, ol = true) => solo(geo, mat, g, { ol });
    add(box(9.4, 0.36, 1.2, -1.2, 0.78, 0), T('#1d1f23'), false);
    add(merge([xf(new THREE.CylinderGeometry(1.12, 1.12, 6.8, 28), -1.9, 2.15, 0, 0, 0, Math.PI / 2), sph(1.12, 1.5, 2.15, 0, 0.42, 1, 1, 24, 12), sph(1.12, -5.3, 2.15, 0, 0.42, 1, 1, 24, 12)]), T('#f1f3f5'));
    for (const [c, y] of [[BLUE, 1.78], [GREEN, 1.63], [RED, 1.48]]) { const zz = Math.sqrt(1.12 * 1.12 - (2.15 - y) * (2.15 - y)) + 0.012; add(merge([box(6.4, 0.13, 0.04, -1.9, y, zz), box(6.4, 0.13, 0.04, -1.9, y, -zz)]), TT(c), false); }
    add(box(6.4, 0.08, 0.7, -1.9, 3.32, 0), T('#9aa1aa'), false); for (let i = 0; i < 3; i++) add(cyl(0.3, 0.3, 0.14, -4 + i * 2, 3.3, 0, 14), T('#c3c9d0'), false);
    add(box(2.3, 2.35, 2.35, 3.25, 1.95, 0, 0.28), T('#f4f5f7')); add(box(2.32, 0.7, 2.37, 3.25, 1.12, 0, 0.12), T(RED)); add(box(2.33, 0.12, 2.38, 3.25, 1.52, 0, 0.03), T(BLUE), false);
    add(diagUV(box(0.08, 0.85, 2.0, 4.4, 2.45, 0, 0.03)), glassM, false); for (const zz of [-1, 1]) add(diagUV(box(0.9, 0.6, 0.06, 3.3, 2.5, zz * 1.18, 0.02)), glassM, false);
    add(merge([box(0.06, 0.14, 0.32, 4.43, 1.0, 0.85, 0.02), box(0.06, 0.14, 0.32, 4.43, 1.0, -0.85, 0.02)]), headM, false);
    const plac = label([['MUDAH', 40, '#fff'], ['TERBAKAR', 40, '#fff']], 256, 256, '#c62828', '#fff');
    for (const [x, z, ry] of [[-5.75, 0, -Math.PI / 2], [-1.9, 1.13, 0], [-1.9, -1.13, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), T('#ffffff', { map: plac, ds: true })); m.position.set(x, 2.2, z); m.rotation.set(0, ry, Math.PI / 4); g.add(m); }
    for (const zz of [-1, 1]) add(box(4.2, 0.12, 0.06, -1.5, 0.75, zz * 1.1), T('#f5c518'), false);
    for (const [x, z] of [[3.5, 0.98], [3.5, -0.98], [-2.9, 0.98], [-2.9, -0.98], [-4.2, 0.98], [-4.2, -0.98]]) { const w = new THREE.Group(); w.position.set(x, 0.5, z); g.add(w); const wm = new THREE.Mesh(merge([tint(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 22).rotateX(Math.PI / 2), '#18191c'), tint(new THREE.CylinderGeometry(0.32, 0.32, 0.34, 14).rotateX(Math.PI / 2), '#c4c9cf'), ...[0, 1, 2, 3, 4].map(i => tint(new THREE.BoxGeometry(0.06, 0.58, 0.35).rotateZ(i * Math.PI * 2 / 5), '#e3e6ea'))], { color: true }), VC); if (!lite) wm.castShadow = true; w.add(wm); wheels.push(w); }
    g.visible = false; return { g, wheels };
  });
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(TANKER_PARK.x - 1.5, 0.9, TANKER_PARK.z - 1.0), new THREE.Vector3(TANKER_PARK.x - 1.2, 0.12, TANKER_PARK.z - 2.4), new THREE.Vector3(TANKER_PARK.x - 2.0, 0.08, TANKER_PARK.z - 3.6), new THREE.Vector3(TANKS.x0 + 1.8, 0.1, TANKS.z1 - 2.2)]), 24, 0.07, 8), T('#1b1b1b')); hose.visible = false; scene.add(hose);

  // ================= region overview (proxy, illustration) =================
  const regionG = new THREE.Group(); scene.add(regionG);
  const roadMat = T('#4b505a');
  const mkRoad = (ax, az, bx2, bz2) => { const l = Math.hypot(bx2 - ax, bz2 - az); const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 7), roadMat); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(bz2 - az, bx2 - ax); m.position.set((ax + bx2) / 2, 0.01, (az + bz2) / 2); regionG.add(m); };
  for (const s of REGION.spbu) mkRoad(REGION.depot.x, REGION.depot.z, s.x, s.z);
  mkRoad(REGION.depot.x, REGION.depot.z, 30, 20);
  { const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), T('#3d8fd1')); sea.rotation.x = -Math.PI / 2; sea.position.set(REGION.port.x + 380, 0.03, REGION.port.z - 120); regionG.add(sea); }
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 12, 28), T('#e6e9ec')); m.position.set(REGION.depot.x - 14 + (i % 2) * 26, 6, REGION.depot.z - 12 + Math.floor(i / 2) * 26); regionG.add(m); }
  { const ship = new THREE.Group(); const a = new THREE.Mesh(RB(60, 6, 12, 1.5), T('#3b4652')); a.position.y = 3; const b = new THREE.Mesh(RB(10, 8, 10, 0.6), T('#e9ecef')); b.position.set(-22, 10, 0); ship.add(a, b); ship.position.set(REGION.port.x + 80, 0, REGION.port.z - 60); regionG.add(ship); }
  const depotLbl = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), Bm('#ffffff', { map: label([['TERMINAL BBM · ILUSTRASI', 54]], 900, 140, NAVY, '#ffffff'), ds: true })); depotLbl.position.set(REGION.depot.x, 26, REGION.depot.z + 30); regionG.add(depotLbl);
  const nb = REGION.spbu.map(s => {
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z); regionG.add(g);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), T('#c9ccd0')); p.rotation.x = -Math.PI / 2; p.position.y = 0.05; g.add(p);
    const c = new THREE.Mesh(RB(16, 0.8, 12, 0.2), T('#f7f8fa')); c.position.y = 6; g.add(c); for (const x of [-6, 6]) for (const z of [-4, 4]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 10), white); k.position.set(x, 3, z); g.add(k); }
    const halo = new THREE.Mesh(new THREE.RingGeometry(16, 20, 48), new THREE.MeshBasicMaterial({ color: '#0aac23', transparent: true, opacity: 0.8, side: THREE.DoubleSide })); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.2; g.add(halo);
    return { g, halo };
  });
  { const h = new THREE.Mesh(new THREE.RingGeometry(70, 76, 72), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, side: THREE.DoubleSide })); h.rotation.x = -Math.PI / 2; h.position.set(2, 0.3, -8); regionG.add(h); }

  flush();
  // lamp glows (one draw call), brighter at night
  const glowMat = new THREE.PointsMaterial({ map: glowT, size: 2.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe7b8' });
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(glowPts.flatMap(p => [p[0], p[1], p[2]])), 3)); scene.add(new THREE.Points(g, glowMat)); }

  // ================= camera =================
  let tween = null;
  function setCam(id, anim = true) {
    const p = CAMS.find(c => c.id === id) || CAMS[0];
    const to = { pos: new THREE.Vector3(...p.pos), tgt: new THREE.Vector3(...p.tgt) };
    if (!anim) { cam.position.copy(to.pos); ctl.target.copy(to.tgt); ctl.update(); tween = null; return; }
    tween = { from: { pos: cam.position.clone(), tgt: ctl.target.clone() }, to, t0: performance.now(), d: 1700 };
  }
  setCam('iso', false);
  ctl.addEventListener('start', () => { tween = null; });
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix();
    const pr = renderer.getPixelRatio(); for (const m of olMats) { m.uniforms.res.value.set(w * pr, h * pr); m.uniforms.px.value = m.basePx * Math.max(1, pr * 0.85); }
    glowMat.size = 2.6;
  }
  resize();

  // ================= per-frame update =================
  const C = new THREE.Color(), Mv = new THREE.Matrix4(), Ml = new THREE.Matrix4(), Mw = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qs = new THREE.Quaternion(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0);
  const PAL = { day: ['#2f6fd6', '#6aaaec', '#d2e9f7'], dusk: ['#34488f', '#d98ea6', '#ffc99a'], night: ['#050b20', '#0e1b3c', '#1c2a4e'] };
  const kT = PAL.day.map(h => new THREE.Color(h)), kD = PAL.dusk.map(h => new THREE.Color(h)), kN = PAL.night.map(h => new THREE.Color(h));
  const OUT_DAY = new THREE.Color('#252938'), OUT_NIGHT = new THREE.Color('#0b0f1e'), MT_DAY = new THREE.Color('#a9c3de'), MT_DUSK = new THREE.Color('#a493b8'), MT_NIGHT = new THREE.Color('#1a2442');
  const HEMI_SKY = [new THREE.Color('#bcd3ff'), new THREE.Color('#f0c0b4'), new THREE.Color('#3a5088')], HEMI_GND = [new THREE.Color('#c2b090'), new THREE.Color('#b08a7a'), new THREE.Color('#1c2236')];
  const SUN_DAY = new THREE.Color('#fff3e0'), SUN_DUSK = new THREE.Color('#ffa86a');
  const CL_DAY = new THREE.Color('#ffffff'), CL_DUSK = new THREE.Color('#ffc3a6'), CL_NIGHT = new THREE.Color('#33405f');
  let lastStock = '', lastRestrict = '', lastNight = -1, t0 = performance.now();
  // adaptive quality: if frames stay slow, step down resolution, then shadows, so motion stays smooth on weak GPUs
  let qLevel = 0, qN = 0, qSum = 0, qLast = performance.now();
  const BASE_PR = renderer.getPixelRatio();
  function adapt() {
    const t = performance.now(), d = t - qLast; qLast = t; if (d > 250) return; qSum += d; qN++;
    if (qN < 90) return; const avg = qSum / qN; qN = 0; qSum = 0;
    if (avg > 40 && qLevel < 3) { qLevel++; if (qLevel === 1) renderer.setPixelRatio(Math.min(1, BASE_PR)); if (qLevel === 2) sun.castShadow = false; if (qLevel === 3) renderer.setPixelRatio(0.75); resize(); }
  }
  function person(kind, x, z, a, shirtCol, capCol, sway, bob = 0) {
    const P = people[kind]; if (P.n >= PEOPLE) return; const k = P.n++;
    Q.setFromAxisAngle(AY, -a + sway); Vp.set(x, bob, z); Mv.compose(Vp, Q, ONE); Mv.toArray(P.mat.array, k * 16);
    P.shirt.setColorAt(k, C.set(shirtCol)); P.cap.setColorAt(k, C.set(capCol || HAIR));
  }
  function render(S) {
    adapt();
    const now = (performance.now() - t0) / 1000;
    if (tween) { const k = Math.min(1, (performance.now() - tween.t0) / tween.d), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; cam.position.lerpVectors(tween.from.pos, tween.to.pos, e); ctl.target.lerpVectors(tween.from.tgt, tween.to.tgt, e); if (k >= 1) tween = null; }
    ctl.update(); skyG.position.copy(cam.position); clouds.rotation.y = now * 0.0015;
    // time of day
    const n = S.night, du = (S.dusk || 0) * (1 - n), tod = S.tod ?? 12, ang = (tod - 6) / 12 * Math.PI, el = Math.sin(ang);
    Vp.set(Math.cos(ang) * 160, Math.max(10, el * 170), -60); sun.position.copy(Vp).add(sun.target.position);
    skyU.sunDir.value.copy(Vp).normalize(); skyU.sunVis.value = Math.max(0, Math.min(1, el * 4)) * (1 - n);
    skyU.top.value.copy(kT[0]).lerp(kD[0], du).lerp(kN[0], n); skyU.mid.value.copy(kT[1]).lerp(kD[1], du).lerp(kN[1], n); skyU.bot.value.copy(kT[2]).lerp(kD[2], du).lerp(kN[2], n);
    scene.fog.color.copy(skyU.bot.value); renderer.setClearColor(skyU.bot.value);
    sun.intensity = 2.75 * Math.max(0, Math.min(1, el * 2.5)) * (1 - n) + 0.03; sun.color.copy(SUN_DAY).lerp(SUN_DUSK, du);
    hemi.color.copy(HEMI_SKY[0]).lerp(HEMI_SKY[1], du).lerp(HEMI_SKY[2], n); hemi.groundColor.copy(HEMI_GND[0]).lerp(HEMI_GND[1], du).lerp(HEMI_GND[2], n); hemi.intensity = 1.15 * (1 - n) + 0.75 * n;
    if (Math.abs(n - lastNight) > 0.01) {
      lastNight = n; for (const [m, a, b] of nightMats) m.emissiveIntensity = a + (b - a) * n;
      for (const m of olMats) m.uniforms.col.value.copy(OUT_DAY).lerp(OUT_NIGHT, n);
      mountMat.color.copy(MT_DAY).lerp(MT_DUSK, du).lerp(MT_NIGHT, n); for (const m of cloudMats) { m.color.copy(CL_DAY).lerp(CL_DUSK, du).lerp(CL_NIGHT, n); m.opacity = 1 - 0.45 * n; }
      stars.material.opacity = Math.max(0, n - 0.3) * 1.2; glowMat.opacity = Math.min(1, n * 1.2); beamM.opacity = 0.16 * n;
    }
    canopyLights.forEach(l => l.intensity = 55 * n);
    const far = cam.position.length() > 300; scene.fog.near = far ? 1600 : 140; scene.fog.far = far ? 6000 : 1500; depotLbl.visible = far;
    laneMk.mix.visible = !S.lanes; laneMk.motor.visible = S.lanes; laneMk.car.visible = S.lanes; paintMotor.visible = S.lanes; paintCar.visible = S.lanes; laneBoards.visible = !!S.lanes;
    extra.visible = !!S.extraPts; infoBoard.visible = !!S.officialMsg; restrictBoard.visible = !!S.restrict;
    const sk = S.out ? 'HABIS' : S.doi < 0.33 ? 'TERBATAS' : 'TERSEDIA';
    if (sk !== lastStock) { lastStock = sk; stockTex.redrawWith(drawStock(sk, S.out ? '#8f1d22' : sk === 'TERBATAS' ? '#8a5a08' : '#17305a')); }
    if (S.restrict && S.restrictTxt !== lastRestrict) { lastRestrict = S.restrictTxt; restrictTex.redrawWith((g, w, h) => { g.fillStyle = '#c62828'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 52px ${FONT}`; g.fillText('PEMBATASAN PEMBELIAN', w / 2, h * 0.32); g.font = `700 40px ${FONT}`; g.fillText(S.restrictTxt, w / 2, h * 0.72); }); }
    // people
    people.idle.n = people.busy.n = 0;
    for (const o of S.crew) person(o.busy ? 'busy' : 'idle', o.x, o.z, o.a, o.backup ? '#1f6fd1' : '#d32f2f', o.backup ? '#1a4f9a' : '#d32f2f', o.busy ? 0 : Math.sin(now * 0.6 + o.i) * 0.35, o.y || 0);
    if (S.aparat) for (const [x, z, a, sc, cc] of APARAT) person('idle', x, z, a, sc, cc, Math.sin(now * 0.4 + x) * 0.25, 0);
    for (const [x, z, a, sc, cc] of LOCALS) person('idle', x, z, a, sc, cc, Math.sin(now * 0.5 + x * 3) * 0.3, 0);
    for (const P of Object.values(people)) { for (const m of [P.fixed, P.shirt, P.cap, P.ol]) m.count = P.n; P.mat.needsUpdate = true; P.shirt.instanceColor.needsUpdate = true; P.cap.instanceColor.needsUpdate = true; }
    // vehicles: one shared matrix per vehicle for all of its parts, one per wheel (spinning)
    for (const D of Object.values(MODELS)) D.n = 0; for (const W of Object.values(WHEEL)) W.n = 0; const cc = { car: 0, motor: 0, niaga: 0, wisata: 0 }; let rc = 0;
    for (const v of S.vehicles) {
      const D = MODELS[modelOf(v)], cls = D.G.cls; if (cc[cls] >= CAP[cls]) continue; cc[cls]++; const k = D.n++;
      const vsc = v.sc ?? 1; Q.setFromAxisAngle(AY, -v.a); Vp.set(v.x, 0, v.z); Mv.compose(Vp, Q, vsc < 1 ? Vs.set(vsc, vsc, vsc) : ONE); Mv.toArray(D.mtx.array, k * 16);
      D.paint.setColorAt(k, C.set(v.col));
      if (D.shirt) { const h = hash(v.id * 7 + 11); D.shirt.setColorAt(k, C.set(h < 0.16 ? OJOL : (v.shirt || '#3b5b8c'))); D.helmet.setColorAt(k, C.set(h < 0.16 ? OJOL : HELM[Math.floor(hash(v.id * 3 + 1) * HELM.length)])); }
      const sh = D.G.shadow, SH = SHD[cls]; XO.position.set(v.x, 0.02, v.z); XO.rotation.set(0, -v.a, 0); XO.scale.set(sh[0] * 2 * vsc + 1e-3, 1, sh[1] * 2 * vsc + 1e-3); XO.updateMatrix(); SH.setMatrixAt(cc[cls] - 1, XO.matrix);
      const W = WHEEL[cls], s = D.G.wr / W.r; Qs.setFromAxisAngle(AZ, -(v.wh || 0) * (W.r / D.G.wr));
      for (const [wx, wy, wz] of D.G.wheels) { Ml.compose(Vp.set(wx, wy, wz), Qs, Vs.set(s, s, 1)); Mw.multiplyMatrices(Mv, Ml); W.im.setMatrixAt(W.n++, Mw); }
      const rcCol = RING_C[v.st]; if (rcCol && rc < 40) { const r = cls === 'motor' ? 1.4 : cls === 'car' ? 3.0 : 4.6; XO.position.set(v.x, 0.05, v.z); XO.rotation.set(0, 0, 0); XO.scale.set(r, 1, r); XO.updateMatrix(); ring.setMatrixAt(rc, XO.matrix); ring.setColorAt(rc, rcCol); rc++; }
    }
    for (const D of Object.values(MODELS)) { for (const p of D.parts) p.count = D.n; D.mtx.needsUpdate = true; D.paint.instanceColor.needsUpdate = true; if (D.shirt) { D.shirt.instanceColor.needsUpdate = true; D.helmet.instanceColor.needsUpdate = true; } D.beam.visible = n > 0.05; }
    for (const W of Object.values(WHEEL)) { W.im.count = W.n; W.im.instanceMatrix.needsUpdate = true; }
    for (const cls of Object.keys(SHD)) { SHD[cls].count = cc[cls]; SHD[cls].instanceMatrix.needsUpdate = true; }
    ring.count = rc; ring.instanceMatrix.needsUpdate = true; if (ring.instanceColor) ring.instanceColor.needsUpdate = true;
    // tankers
    tankers.forEach((T2, j) => { const t = S.tankers[j]; T2.g.visible = !!t; if (t) { T2.g.position.set(t.x, 0, t.z); T2.g.rotation.y = -t.a; T2.wheels.forEach(w => { w.rotation.z = -(t.wh || 0); }); } });
    hose.visible = S.tankers.some(t => t.phase === 'bongkar');
    S.region.forEach((s, j) => { nb[j].halo.material.color.set(s.empty ? '#dc3c3d' : '#0aac23'); });
    renderer.render(scene, cam);
  }
  function project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(cam); const w = host.clientWidth, h = host.clientHeight; return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, vis: v.z < 1 && v.z > -1 }; }
  function shot(S) { render(S); return new Promise(r => renderer.domElement.toBlob(b => r(b), 'image/png')); }
  function dispose() { renderer.dispose(); renderer.domElement.remove(); }
  return { render, setCam, resize, project, shot, dispose, canvas: renderer.domElement, controls: ctl, get quality() { return qLevel; } };
}
