// Grafik kanvas ringan dengan garis bidik dan tooltip (satu sumbu y; tanpa sumbu ganda).
// Warna seri mengikuti palet kategorikal tervalidasi (mode gelap): biru, oranye, aqua.
export const SERIES = { blue: '#338ced', orange: '#e76624', aqua: '#00a888' };
export const STAGE_COL = ['#0aac23', '#fbb315', '#f18a59', '#dc3c3d'];
export const UNKNOWN_COL = '#8792a2';
let INK = '#e9eef6', MUTE = '#9fb0c8', GRID = 'rgba(159,176,200,.14)', AXIS = 'rgba(159,176,200,.35)', TIPBG = 'rgba(10,20,36,.85)', CARD = '#0b1424';
// Chart ink follows the page theme; '@ink' as a line colour means "the current text colour".
export function setChartTheme(light) {
  LIGHT = !!light;
  if (light) { INK = '#14233a'; MUTE = '#5b6b82'; GRID = 'rgba(40,60,90,.10)'; AXIS = 'rgba(40,60,90,.3)'; TIPBG = 'rgba(255,255,255,.92)'; CARD = '#ffffff'; }
  else { INK = '#e9eef6'; MUTE = '#9fb0c8'; GRID = 'rgba(159,176,200,.14)'; AXIS = 'rgba(159,176,200,.35)'; TIPBG = 'rgba(10,20,36,.85)'; CARD = '#0b1424'; }
}
let LIGHT = false;
const ink = c => (c === '@ink' ? INK : c);
// on a light background, bright stage colours are darkened so threshold labels stay readable
const deep = c => { if (!LIGHT || !/^#[0-9a-f]{6}$/i.test(c || '')) return c; const n = parseInt(c.slice(1), 16), f = v => Math.round(v * 0.62); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function niceStep(range, n) { const raw = range / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }

export class LineChart {
  constructor(el, opts = {}) {
    this.el = el; this.o = opts; el.classList.add('chart');
    this.cv = document.createElement('canvas'); this.tip = document.createElement('div'); this.tip.className = 'ctip';
    el.append(this.cv, this.tip);
    this.hx = null;
    const move = e => { const r = this.cv.getBoundingClientRect(); const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; this.hx = cx; this.draw(); };
    this.cv.addEventListener('pointermove', move); this.cv.addEventListener('pointerdown', move);
    this.cv.addEventListener('pointerleave', () => { this.hx = null; this.tip.style.opacity = 0; this.draw(); });
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(el);
  }
  set(opts) { this.o = { ...this.o, ...opts }; this.draw(); }
  draw() {
    const o = this.o, el = this.el, cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = el.clientWidth, H = el.clientHeight; if (W < 20 || H < 20) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const fs = o.fs || 11; g.font = `${fs}px system-ui, sans-serif`;
    const ser = (o.series || []).filter(s => s.pts && s.pts.length);
    const rib = o.ribbons || [];
    // legend: lay out first so it can wrap to extra rows instead of being clipped
    const legItems = []; let legRows = 0;
    if (ser.length > 1 && o.legend !== false) {
      const lx0 = 8, maxX = W - 6, start = o.padL ?? 40;
      const tot = k => ser.reduce((a, s) => a + 30 + g.measureText(k(s)).width, -10);
      const nameOf = start + tot(s => s.name) > maxX && ser.every(s => s.short) ? (s => s.short) : (s => s.name); // short names before wrapping
      let lx = start, row = 0; for (const s of ser) { const nm = nameOf(s), w = 20 + g.measureText(nm).width; if (lx + w > maxX && lx > lx0 + 1) { row++; lx = lx0; } legItems.push({ s, nm, x: lx, row }); lx += w + 10; } legRows = row + 1;
    }
    const legendH = legRows ? legRows * (fs + 6) + 4 : 0;
    const ribH = rib.length * (fs + 8);
    const padL = o.padL ?? 40, padR = o.padR ?? 12, padT = 8 + legendH, padB = (o.xlabels === false ? 6 : fs + 10) + ribH;
    const pw = W - padL - padR, ph = H - padT - padB; if (pw < 10 || ph < 10) return;
    let xs = [], ys = []; for (const s of ser) for (const [x, y] of s.pts) { if (y != null && isFinite(y)) { xs.push(x); ys.push(y); } }
    const x0 = o.xMin ?? Math.min(...xs), x1 = o.xMax ?? Math.max(...xs);
    let y0 = o.yMin ?? Math.min(0, ...ys), y1 = o.yMax ?? Math.max(...ys, ...(o.hlines || []).map(h => h.y));
    if (!isFinite(y0)) y0 = 0; if (!isFinite(y1) || y1 <= y0) y1 = y0 + 1;
    if (o.minTop != null) y1 = Math.max(y1, o.minTop);
    if (o.yMax == null) y1 = y1 + (y1 - y0) * 0.08;
    const X = x => padL + (x - x0) / Math.max(1e-9, x1 - x0) * pw, Y = y => padT + ph - (Math.min(y1, Math.max(y0, y)) - y0) / (y1 - y0) * ph;
    this.geo = { X, Y, x0, x1, padL, pw, padT, ph };
    // pita ambang (warna tahap, sangat samar)
    for (const b of o.bands || []) { g.fillStyle = b.color; const a = Y(Math.min(y1, b.y1)), c = Y(Math.max(y0, b.y0)); g.fillRect(padL, a, pw, c - a); }
    // grid dan sumbu y
    let st = niceStep(y1 - y0, Math.max(3, Math.floor(ph / 30))); if (o.yInt) st = Math.max(1, Math.round(st));
    g.strokeStyle = GRID; g.lineWidth = 1; g.fillStyle = MUTE; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(y0 / st) * st; v <= y1 + 1e-9; v += st) { const yy = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(padL, yy); g.lineTo(padL + pw, yy); g.stroke(); g.fillText((o.yFmt || (z => +z.toFixed(2)))(v), padL - 5, yy); }
    // sumbu x
    g.textAlign = 'center'; g.textBaseline = 'top';
    if (o.xlabels !== false) {
      const lw = g.measureText((o.xFmt || String)(Math.round((x0 + x1) / 2))).width + 12; const fit = Math.max(2, Math.floor(pw / lw));
      const xt = o.xTicks || (() => { let s = o.xStep || niceStep(x1 - x0, fit); while ((x1 - x0) / s > fit) s *= 2; const a = []; for (let v = Math.ceil(x0 / s) * s; v <= x1 + 1e-9; v += s) a.push(v); return a; })();
      for (const v of xt) { const xx = X(v); if (xx < padL - 1 || xx > padL + pw + 1) continue; g.fillStyle = MUTE; g.fillText((o.xFmt || String)(v), xx, padT + ph + 4); g.strokeStyle = GRID; g.beginPath(); g.moveTo(Math.round(xx) + .5, padT); g.lineTo(Math.round(xx) + .5, padT + ph); g.stroke(); }
    }
    g.strokeStyle = AXIS; g.beginPath(); g.moveTo(padL, padT + ph + .5); g.lineTo(padL + pw, padT + ph + .5); g.stroke();
    // garis ambang dan penanda waktu
    const hBoxes = [];
    for (const h of o.hlines || []) {
      const yy = Math.round(Y(h.y)) + .5; g.strokeStyle = h.color; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(padL, yy); g.lineTo(padL + pw, yy); g.stroke(); g.setLineDash([]);
      if (!h.label) continue;
      const tw = g.measureText(h.label).width, bh = fs + 2, x1b = padL + pw - 2;
      const cand = [[yy - 2 - bh, yy - 2], [yy + 2, yy + 2 + bh]].filter(([a, b]) => a >= padT - 2 && b <= padT + ph + 2);
      const pick = cand.find(([a, b]) => !hBoxes.some(([c, d]) => a < d && b > c));
      if (!pick) continue; hBoxes.push(pick);
      g.fillStyle = TIPBG; g.fillRect(x1b - tw - 3, pick[0], tw + 5, bh);
      g.fillStyle = deep(h.color) || MUTE; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(h.label, x1b, pick[0] + 1);
    }
    const vBoxes = [], maxRows = Math.max(1, Math.floor((ph - 4) / (fs + 5)));
    for (const v of o.vlines || []) {
      const xx = Math.round(X(v.x)) + .5; if (xx < padL || xx > padL + pw) continue; g.strokeStyle = ink(v.color) || INK; g.lineWidth = v.w || 1.5; g.setLineDash(v.dash || []); g.beginPath(); g.moveTo(xx, padT); g.lineTo(xx, padT + ph); g.stroke(); g.setLineDash([]); g.lineWidth = 1;
      if (!v.label) continue;
      const lab = ph < 80 && v.short ? v.short : v.label, tw = g.measureText(lab).width; // short label on low charts
      let right = v.align === 'right'; if (!right && xx + 4 + tw > padL + pw) right = true; if (right && xx - 4 - tw < padL) right = false;
      const bx0 = right ? xx - 4 - tw - 3 : xx + 2, bx1 = bx0 + tw + 5;
      let row = Math.min(v.row || 0, maxRows - 1); for (let k = 0; k < maxRows; k++) { const r = (row + k) % maxRows; if (!vBoxes.some(b => b.r === r && bx0 < b.x1 && bx1 > b.x0)) { row = r; break; } }
      vBoxes.push({ r: row, x0: bx0, x1: bx1 });
      const ty = padT + 2 + row * (fs + 5);
      g.fillStyle = TIPBG; g.fillRect(bx0, ty, tw + 5, fs + 4); g.fillStyle = INK; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'top'; g.fillText(lab, right ? xx - 4 : xx + 4, ty + 2);
    }
    // bars: series with bar:true are drawn as grouped columns per x (unit spacing), beneath the lines
    const bars = ser.filter(s => s.bar);
    if (bars.length) { const unit = Math.abs(X(x0 + 1) - X(x0)), bw = Math.max(2, unit * 0.78 / bars.length), base = Y(Math.max(y0, 0));
      bars.forEach((s, bi) => { g.fillStyle = s.color; for (const [x, y] of s.pts) { if (y == null || !isFinite(y)) continue; const cx = X(x) + (bi - (bars.length - 1) / 2) * bw, yy = Y(y); g.fillRect(cx - bw / 2 + 0.5, Math.min(yy, base), bw - 1, Math.abs(base - yy)); } }); }
    // seri
    for (const s of ser) {
      if (s.bar) continue;
      g.strokeStyle = s.color; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []); g.lineJoin = 'round'; g.beginPath(); let pen = false, py = null;
      for (const [x, y] of s.pts) { if (y == null || !isFinite(y)) { pen = false; continue; } const xx = X(x), yy = Y(y); if (!pen) { g.moveTo(xx, yy); pen = true; } else if (s.step) { g.lineTo(xx, py); g.lineTo(xx, yy); } else g.lineTo(xx, yy); py = yy; }
      g.stroke(); g.setLineDash([]);
      if (s.dots) { g.fillStyle = s.color; for (const [x, y] of s.pts) if (y != null) { g.beginPath(); g.arc(X(x), Y(y), 2.6, 0, 7); g.fill(); } }
      if (s.label && ser.length <= 4) { const last = [...s.pts].reverse().find(p => p[1] != null); if (last) { g.fillStyle = INK; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(s.label, Math.min(padL + pw - 2, X(last[0]) - 3), Y(last[1]) - 3); } }
    }
    // legenda (≥ 2 seri)
    if (legendH) { g.textAlign = 'left'; g.textBaseline = 'middle'; for (const { s, nm, x: lx, row } of legItems) { const ly = 8 + fs / 2 + row * (fs + 6); if (s.bar) { g.fillStyle = s.color; g.fillRect(lx + 3, ly - 5, 10, 10); } else { g.strokeStyle = s.color; g.lineWidth = 2.5; g.setLineDash(s.dash || []); g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + 16, ly); g.stroke(); g.setLineDash([]); } g.fillStyle = INK; g.fillText(nm, lx + 20, ly); } g.lineWidth = 1; }
    // pita tahap di bawah grafik
    rib.forEach((r, i) => {
      const yy = padT + ph + (o.xlabels === false ? 6 : fs + 10) + i * (fs + 8);
      g.fillStyle = MUTE; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(r.label || '', padL - 5, yy + (fs + 4) / 2);
      for (const it of r.items) { const a = X(it.x0), b = X(it.x1); g.fillStyle = it.color; g.fillRect(a + 1, yy, Math.max(1, b - a - 2), fs + 4); if (it.text && b - a > g.measureText(it.text).width + 6) { g.fillStyle = '#0b1424'; g.textAlign = 'center'; g.fillText(it.text, (a + b) / 2, yy + (fs + 4) / 2 + 0.5); } }
    });
    // garis bidik + tooltip
    if (this.hx != null && this.hx >= padL && this.hx <= padL + pw) {
      const xv = x0 + (this.hx - padL) / pw * (x1 - x0);
      g.strokeStyle = 'rgba(233,238,246,.5)'; g.beginPath(); g.moveTo(Math.round(this.hx) + .5, padT); g.lineTo(Math.round(this.hx) + .5, padT + ph); g.stroke();
      const rows = []; let snapX = null;
      for (const s of ser) { let best = null, bd = 1e18; for (const p of s.pts) { const d = Math.abs(p[0] - xv); if (d < bd) { bd = d; best = p; } } if (best && best[1] != null) { rows.push([s, best]); snapX = best[0]; g.fillStyle = s.color; g.beginPath(); g.arc(X(best[0]), Y(best[1]), 4, 0, 7); g.fill(); g.strokeStyle = CARD; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; } }
      if (rows.length) {
        const fx = o.tipX || o.xFmt || String, fy = o.tipY || o.yFmt || (v => +v.toFixed(2));
        this.tip.innerHTML = `<b>${fx(snapX)}</b>` + rows.map(([s, p]) => `<div><i style="background:${s.color}"></i>${s.name}: <b>${fy(p[1], s)}</b></div>`).join('') + (o.tipExtra ? o.tipExtra(snapX) : '');
        this.tip.style.opacity = 1; const tw = this.tip.offsetWidth; let left = this.hx + 12; if (left + tw > W - 4) left = this.hx - tw - 12; this.tip.style.left = Math.max(2, left) + 'px'; this.tip.style.top = padT + 'px';
      }
    }
  }
}
