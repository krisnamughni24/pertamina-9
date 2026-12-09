// Tampilan 2D atas (fallback dan opsi): menggambar keadaan yang sama dengan 3D dari engine yang sama.
import { ISLANDS, SIDE, CANOPY, ROAD, SITE, BUILDING, TANKS, TANKER_PARK, PYLON, STOCKBOARD, POS, LEN, WID, QPATH, REGION, EXTRA_Z, APARAT, FOOT, BALI_PROPS, BALE, PELINGGIH, JEPUN } from './layout.js';

const STAGE_COL = ['#0aac23', '#fbb315', '#f18a59', '#dc3c3d'];
function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export class View2D {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d');
    this.cam = { cx: 0, cz: -6, w: 92 }; this.to = null;
    let drag = null; const pts = new Map();
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, cx: this.cam.cx, cz: this.cam.cz }; this.to = null; });
    canvas.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.pinch) this.cam.w = Math.max(10, Math.min(900, this.pinch.w * this.pinch.d / d)); else this.pinch = { d, w: this.cam.w }; return; }
      if (drag) { const s = this.cam.w / canvas.clientWidth; this.cam.cx = drag.cx - (e.clientX - drag.x) * s; this.cam.cz = drag.cz - (e.clientY - drag.y) * s; }
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) this.pinch = null; if (!pts.size) drag = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.to = null; this.cam.w = Math.max(10, Math.min(900, this.cam.w * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  }
  setCam(v, anim = true) { if (!anim) { this.cam = { ...v }; this.to = null; } else this.to = { from: { ...this.cam }, v: { ...v }, t0: performance.now(), d: 1100 }; }
  resize() { const dpr = Math.min(2, window.devicePixelRatio || 1), W = this.cv.clientWidth, H = this.cv.clientHeight; if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) { this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); } return { W, H, dpr }; }
  render(S) {
    if (this.to) { const k = Math.min(1, (performance.now() - this.to.t0) / this.to.d), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; const a = this.to.from, b = this.to.v; this.cam = { cx: a.cx + (b.cx - a.cx) * e, cz: a.cz + (b.cz - a.cz) * e, w: Math.exp(Math.log(a.w) + (Math.log(b.w) - Math.log(a.w)) * e) }; if (k >= 1) this.to = null; }
    const { W, H, dpr } = this.resize(); if (W < 10) return;
    const g = this.g, c = this.cam, s = W / c.w; this.s = s;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#1a2a22'; g.fillRect(0, 0, W, H);
    g.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - c.cx * s), dpr * (H / 2 - c.cz * s));
    const px = 1 / s; // 1 piksel layar dalam meter
    const R = (x0, z0, x1, z1, f) => { g.fillStyle = f; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
    // wilayah (tampilan jauh)
    if (c.w > 260) this.region(g, S, px);
    // jalan
    R(ROAD.x0, ROAD.z0 - 1.6, ROAD.x1, ROAD.z0, '#8d9196');
    R(ROAD.x0, ROAD.z0, ROAD.x1, ROAD.z1, '#30343a');
    // divided road: planted median with a U-turn gap, dashed lane dividers, solid edge lines
    const [m0, m1] = ROAD.median, [g0, g1] = ROAD.gap; R(ROAD.x0, m0, g0, m1, '#3f6b3a'); R(g1, m0, ROAD.x1, m1, '#3f6b3a');
    g.strokeStyle = '#d8d8d0'; g.lineWidth = 0.15; g.setLineDash([3, 4]); g.beginPath();
    for (const zl of [(ROAD.near + ROAD.right) / 2, (ROAD.far + ROAD.farOut) / 2]) { g.moveTo(ROAD.x0, zl); g.lineTo(ROAD.x1, zl); } g.stroke(); g.setLineDash([]);
    g.beginPath(); for (const zl of [ROAD.z0 + 0.45, m0 - 0.25, m1 + 0.25, ROAD.farOut + 1.75]) { g.moveTo(ROAD.x0, zl); g.lineTo(ROAD.x1, zl); } g.stroke();
    // lokasi SPBU
    R(SITE.x0, SITE.z0, SITE.x1, SITE.z1, '#5d636b');
    R(-29.5, 13, -18.5, ROAD.z0, '#5d636b'); R(17.5, 13, 26.5, ROAD.z0, '#5d636b'); R(28.6, 13, 37.4, ROAD.z0, '#5d636b');
    // marka jalur antrean
    g.lineWidth = 0.12; g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([1.2, 1.2]);
    for (const k of S.lanes ? ['motor', 'car'] : ['mix']) { const P = QPATH[k].pts; g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) g.lineTo(P[i][0], P[i][1]); g.stroke(); }
    g.setLineDash([]);
    // tangki pendam, gedung
    R(TANKS.x0, TANKS.z0, TANKS.x1, TANKS.z1, '#6e747b');
    for (let i = 0; i < 3; i++) { g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(TANKS.x0 + 2.5 + i * 3.6, TANKS.z0 + 4, 1.1, 0, 7); g.fill(); g.strokeStyle = '#c8102e'; g.lineWidth = 0.2; g.stroke(); }
    R(BUILDING.x0, BUILDING.z0, BUILDING.x1, BUILDING.z1, '#d9dde2'); R(BUILDING.x0, BUILDING.z1 - 1.2, BUILDING.x1, BUILDING.z1, '#c8102e');
    this.text(g, 'Kantor · Kasir · Kios', (BUILDING.x0 + BUILDING.x1) / 2, (BUILDING.z0 + BUILDING.z1) / 2, px, '#1d2633', 12, BUILDING.x1 - BUILDING.x0 - 1);
    this.text(g, 'Tangki pendam', (TANKS.x0 + TANKS.x1) / 2, TANKS.z0 + 1.3, px, '#e8edf3', 11, TANKS.x1 - TANKS.x0 - 1); // above the tanks, clear of the tanker label
    g.strokeStyle = '#f2c230'; g.lineWidth = 0.15; g.strokeRect(TANKER_PARK.x - 1, TANKER_PARK.z - 1.4, 12, 2.8);
    // Balinese walls, gate pillars, gazebo, shrine, banyan and frangipani (each drawn at its blocking area)
    R(-9, 12.1, 16, 12.75, '#b4553d');
    for (const [n, x0, z0, x1, z1] of BALI_PROPS) { const col = n.startsWith('tembok') ? '#b4553d' : n.startsWith('tugu') ? '#d8cdb4' : n.startsWith('pohon') ? '#3f7a35' : n.startsWith('bale') ? '#b9955a' : '#2e2925'; R(x0, z0, x1, z1, col); }
    g.fillStyle = '#5b9a45'; for (const [x, z] of JEPUN) { g.beginPath(); g.arc(x, z, 1.1, 0, 7); g.fill(); }
    this.text(g, 'Bale bengong', BALE.x, BALE.z + 2.6, px, '#f3e6c8', 10); this.text(g, 'Pelinggih', PELINGGIH.x, PELINGGIH.z + 2.0, px, '#f3e6c8', 10);
    // pulau pompa + dispenser
    for (let k = 0; k < 4; k++) { const z = ISLANDS[k]; R(-4.5, z - 0.7, 4.5, z + 0.7, '#cfd3d8'); R(-0.6, z - 0.45, 0.6, z + 0.45, '#e9ecef'); g.fillStyle = k < 2 && S.lanes ? '#2f6fbf' : '#c8102e'; g.fillRect(-0.6, z - 0.45, 1.2, 0.2); }
    if (S.extraPts) for (const i of [8, 9]) { const P = POS[i]; R(P.x - 0.5, EXTRA_Z - 2.2, P.x + 0.5, EXTRA_Z - 1.4, '#e9ecef'); }
    // nomor posisi
    for (let i = 0; i < 8; i++) { const P = POS[i]; this.text(g, String(i + 1), -3.6, P.z, px, 'rgba(255,255,255,.6)', 10); }
    // kendaraan
    for (const v of S.vehicles) this.vehicle(g, v, px);
    for (const t of S.tankers) this.tanker(g, t, px);
    // operator
    for (const o of S.crew) { g.fillStyle = o.backup ? '#33c0e8' : '#f08a24'; g.beginPath(); g.arc(o.x, o.z, Math.max(0.32, 2.5 * px), 0, 7); g.fill(); }
    if (S.aparat) for (const [x, z] of APARAT) { g.fillStyle = '#4a5a3a'; g.beginPath(); g.arc(x, z, Math.max(0.35, 2.5 * px), 0, 7); g.fill(); }
    // kanopi (atap tembus pandang)
    g.fillStyle = 'rgba(240,244,248,.10)'; g.fillRect(CANOPY.x0, CANOPY.z0, CANOPY.x1 - CANOPY.x0, CANOPY.z1 - CANOPY.z0);
    g.strokeStyle = '#e6e9ee'; g.lineWidth = Math.max(0.15, 1.5 * px); g.strokeRect(CANOPY.x0, CANOPY.z0, CANOPY.x1 - CANOPY.x0, CANOPY.z1 - CANOPY.z0);
    g.fillStyle = '#c8102e'; g.fillRect(CANOPY.x0, CANOPY.z1 - 0.5, (CANOPY.x1 - CANOPY.x0) / 3, 0.5); g.fillStyle = '#0a6ebd'; g.fillRect(CANOPY.x0 + (CANOPY.x1 - CANOPY.x0) / 3, CANOPY.z1 - 0.5, (CANOPY.x1 - CANOPY.x0) / 3, 0.5); g.fillStyle = '#4ca72e'; g.fillRect(CANOPY.x0 + 2 * (CANOPY.x1 - CANOPY.x0) / 3, CANOPY.z1 - 0.5, (CANOPY.x1 - CANOPY.x0) / 3, 0.5);
    // papan
    R(PYLON.x - 1.2, PYLON.z - 0.4, PYLON.x + 1.2, PYLON.z + 0.4, '#c8102e');
    R(STOCKBOARD.x - 1.6, STOCKBOARD.z - 0.3, STOCKBOARD.x + 1.6, STOCKBOARD.z + 0.3, S.out ? '#dc3c3d' : '#0aac23');
    this.text(g, S.out ? 'STOK HABIS' : 'STOK TERSEDIA', STOCKBOARD.x, STOCKBOARD.z - 1.3, px, '#fff', 11);
    if (S.lanes) { this.text(g, 'JALUR MOTOR', -26.8, -6, px, '#9cc8ff', 11); this.text(g, 'JALUR MOBIL', -22.5, 2, px, '#ffb3b3', 11); }
    // malam
    if (S.night > 0) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = `rgba(4,10,24,${0.42 * S.night})`; g.fillRect(0, 0, W, H); }
    this.lastW = W; this.lastH = H;
  }
  // maxW (metres, optional): shrink the label to fit, or skip it when it would be unreadably small
  text(g, t, x, z, px, col, size, maxW) { g.save(); g.font = `600 ${size}px system-ui, sans-serif`; if (maxW) { const w = g.measureText(t).width * px; if (w > maxW) { size = size * maxW / w; if (size < 7) { g.restore(); return; } } } g.translate(x, z); g.scale(px, px); g.font = `600 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); }
  // Top-down vehicles: rounded bodies with a soft shadow, glass and roof shading (no plain rectangles).
  vehicle(g, v, px) {
    const [L, Wd] = FOOT[v.type] || FOOT.car, sc = v.sc ?? 1; // drawn at the blocking footprint if (sc <= 0.01) return;
    g.save(); g.translate(v.x, v.z); g.rotate(v.a); if (sc < 1) { g.globalAlpha = sc; g.scale(sc, sc); }
    const l = Math.max(L, 3 * px), w = Math.max(Wd, 2 * px), hl = l / 2, hw = w / 2;
    g.fillStyle = 'rgba(0,0,0,.28)'; rr(g, -hl + 0.12, -hw + 0.18, l, w, Math.min(hw, 0.7)); g.fill();
    if (v.type === 'motor') {
      g.fillStyle = '#26282c'; rr(g, -hl, -0.16, l, 0.32, 0.16); g.fill();                         // wheels and frame
      g.fillStyle = v.col; rr(g, -hl * 0.55, -hw * 0.7, l * 0.62, hw * 1.4, 0.25); g.fill(); // body panels
      g.fillStyle = v.shirt || '#3b5b8c'; g.beginPath(); g.ellipse(-0.12, 0, 0.26, 0.34, 0, 0, 7); g.fill(); // rider shoulders
      g.fillStyle = v.col; g.beginPath(); g.arc(0.05, 0, 0.17, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.05; g.stroke(); // helmet
      g.strokeStyle = '#26282c'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(hl * 0.55, -0.34); g.lineTo(hl * 0.55, 0.34); g.stroke(); // handlebar
    } else {
      g.fillStyle = v.col; rr(g, -hl, -hw, l, w, Math.min(hw * 0.8, v.type === 'car' ? 0.55 : 0.4)); g.fill();
      const glass = 'rgba(18,28,42,.82)';
      if (v.type === 'car') {
        g.fillStyle = glass; rr(g, l * 0.1, -hw + 0.18, l * 0.17, w - 0.36, 0.18); g.fill();          // windscreen
        g.fillStyle = 'rgba(255,255,255,.13)'; rr(g, -l * 0.24, -hw + 0.2, l * 0.33, w - 0.4, 0.2); g.fill(); // roof
        g.fillStyle = glass; rr(g, -l * 0.36, -hw + 0.22, l * 0.11, w - 0.44, 0.15); g.fill();      // rear window
      } else if (v.type === 'niaga') {
        g.fillStyle = '#eef0f2'; rr(g, hl - l * 0.27, -hw + 0.05, l * 0.27, w - 0.1, 0.35); g.fill(); // cab
        g.fillStyle = glass; rr(g, hl - 0.55, -hw + 0.22, 0.32, w - 0.44, 0.1); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.06; g.strokeRect(-hl + 0.15, -hw + 0.15, l * 0.7, w - 0.3); // cargo roof seam
      } else {
        g.fillStyle = glass; rr(g, hl - 0.7, -hw + 0.18, 0.45, w - 0.36, 0.14); g.fill();               // bus windscreen
        g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, -hl + 0.5, -hw + 0.35, l - 1.6, w - 0.7, 0.2); g.fill(); // roof panel
        g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 3; i++) { rr(g, -hl + 1.2 + i * 2.2, -0.35, 0.9, 0.7, 0.12); g.fill(); } // roof vents
      }
    }
    const ring = v.st === 'refuel' ? '#0aac23' : v.st === 'pay' ? '#338ced' : v.st === 'abandoned' ? '#dc3c3d' : null;
    if (ring) { g.strokeStyle = ring; g.lineWidth = Math.max(0.15, 1.6 * px); rr(g, -hl - 0.25, -hw - 0.25, l + 0.5, w + 0.5, Math.min(hw + 0.25, 0.8)); g.stroke(); }
    g.restore();
  }
  tanker(g, t, px) {
    g.save(); g.translate(t.x, t.z); g.rotate(t.a);
    g.fillStyle = 'rgba(0,0,0,.28)'; rr(g, -5.4, -1.0, 10.6, 2.5, 0.9); g.fill();
    g.fillStyle = '#e8eaec'; rr(g, -5.6, -1.2, 8.3, 2.4, 1.1); g.fill();
    [['#c8102e', -3.6], ['#0a6ebd', -1.6], ['#4ca72e', 0.4]].forEach(([c, x]) => { g.fillStyle = c; g.fillRect(x, -1.2, 0.45, 2.4); });
    g.fillStyle = '#0a6ebd'; rr(g, 2.9, -1.15, 2.4, 2.3, 0.5); g.fill();
    g.fillStyle = 'rgba(18,28,42,.82)'; rr(g, 4.6, -0.9, 0.42, 1.8, 0.12); g.fill();
    g.restore();
    this.text(g, t.phase === 'bongkar' ? `Bongkar ${t.kl.toFixed(1)} KL` : 'Mobil tangki', t.x, t.z - 2.6, px, '#ffe08a', 12);
  }
  region(g, S, px) {
    g.strokeStyle = '#30343a'; g.lineWidth = Math.max(3, 3 * px);
    for (const s of REGION.spbu) { g.beginPath(); g.moveTo(REGION.depot.x, REGION.depot.z); g.lineTo(s.x, s.z); g.stroke(); }
    g.beginPath(); g.moveTo(REGION.depot.x, REGION.depot.z); g.lineTo(0, 0); g.stroke();
    g.fillStyle = '#1d4e7a'; g.fillRect(REGION.port.x - 60, REGION.port.z - 40, 160, 100);
    g.fillStyle = '#9aa0a6'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(REGION.depot.x - 18 + (i % 2) * 22, REGION.depot.z - 10 + Math.floor(i / 2) * 22, 8, 0, 7); g.fill(); }
    this.text(g, REGION.depot.label, REGION.depot.x, REGION.depot.z + 30, px, '#e8edf3', 13);
    this.text(g, 'Pasokan lewat laut', REGION.port.x + 20, REGION.port.z + 10, px, '#cde3ff', 12);
    for (const s of S.region) {
      g.fillStyle = s.empty ? 'rgba(220,60,61,.35)' : 'rgba(10,172,35,.25)'; g.beginPath(); g.arc(s.x, s.z, 22, 0, 7); g.fill();
      g.fillStyle = '#d0d4d9'; g.fillRect(s.x - 9, s.z - 6, 18, 12);
      this.text(g, s.empty ? 'Kosong' : 'Buka', s.x, s.z + 30, px, s.empty ? '#ffb3b3' : '#b6f0bf', 12);
    }
    this.text(g, 'SPBU simulasi', 0, 34, px, '#fff', 13);
  }
  // titik dunia → layar (untuk label HTML)
  toScreen(x, z) { const c = this.cam, s = this.s || 1; return [(x - c.cx) * s + (this.lastW || 0) / 2, (z - c.cz) * s + (this.lastH || 0) / 2]; }
}
export { STAGE_COL };
