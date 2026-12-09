// Translates engine state into drawable objects shared by the 3D and 2D views.
// Motion is smoothed in real time (rounded corners, eased acceleration and braking, heading that follows the path),
// so vehicles glide even when the simulation runs at 40–240 sim-minutes per second. Only a large time jump snaps.
import { QPATH, POS, LEN, GAP, FOOT, OBSTACLES, obb, obbHit, ROAD, approachPts, departPts, abandonPts, TANKER_IN, TANKER_PARK, REGION } from './layout.js';

const CAR_COL = ['#e8ebef', '#c3c8cf', '#2b2f36', '#8f1d22', '#1f4f8f', '#6c737c', '#d9d4c7', '#3a5b45', '#f2f2f0', '#9aa1aa'];
const MOTOR_COL = ['#c0262d', '#1d1f24', '#2457a6', '#e9e9ea', '#5b6470', '#e0b43a'];
const NIAGA_COL = ['#f1f1ef', '#d8d2c2', '#2d5a87', '#c9cdd2'];
const BUS_COL = ['#f3f0e8', '#1e6fb5', '#c43a2c', '#e0b43a'];
const SHIRT_COL = ['#3b5b8c', '#2f2f35', '#8c3b3b', '#4c7a4c', '#c7b48a', '#6a4c8c', '#d9d9d9'];
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
export function colorOf(v) {
  const h = hash(v.id);
  if (v.pengepul) return '#7a5a2a';
  if (v.type === 'motor') return MOTOR_COL[Math.floor(h * MOTOR_COL.length)];
  if (v.type === 'niaga') return NIAGA_COL[Math.floor(h * NIAGA_COL.length)];
  if (v.type === 'wisata') return BUS_COL[Math.floor(h * BUS_COL.length)];
  return CAR_COL[Math.floor(h * CAR_COL.length)];
}
const shirtOf = id => SHIRT_COL[Math.floor(hash(id * 7 + 3) * SHIRT_COL.length)];

export const RENDER_CAP = 240; // queued vehicles drawn per lane; the rest is summarised as queue length

// ---------- paths with rounded corners
function roundCorners(pts, rMax = 2.6, steps = 7) {
  if (pts.length < 3) return pts.map(p => [p[0], p[1]]);
  const out = [[pts[0][0], pts[0][1]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1];
    const l1 = Math.hypot(bx - ax, bz - az), l2 = Math.hypot(cx - bx, cz - bz);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const r = Math.min(rMax, l1 * 0.45, l2 * 0.45);
    const p0 = [bx - (bx - ax) / l1 * r, bz - (bz - az) / l1 * r], p2 = [bx + (cx - bx) / l2 * r, bz + (cz - bz) / l2 * r];
    for (let s = 0; s <= steps; s++) { const t = s / steps, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * bx + t * t * p2[0], u * u * p0[1] + 2 * u * t * bz + t * t * p2[1]]); }
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}
function mkPath(pts) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; const l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue; seg.push({ ax, az, bx, bz, l, L0: L }); L += l; }
  return { pts, seg, len: L };
}
// position at arc length d (extends straight beyond the end)
function posAt(path, d) {
  const sg = path.seg; if (!sg.length) return { x: path.pts[0][0], z: path.pts[0][1] };
  if (d <= 0) { const s = sg[0]; const ux = (s.bx - s.ax) / s.l, uz = (s.bz - s.az) / s.l; return { x: s.ax + ux * d, z: s.az + uz * d }; }
  let lo = 0, hi = sg.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sg[m].L0 + sg[m].l < d) lo = m + 1; else hi = m; }
  const s = sg[lo]; const f = (d - s.L0) / s.l; return { x: s.ax + (s.bx - s.ax) * f, z: s.az + (s.bz - s.az) * f };
}
// queue paths run from the head (pump side) backwards; heading points toward the head (direction of travel)
const QS = {}; for (const k of Object.keys(QPATH)) { const p = mkPath(roundCorners(QPATH[k].pts, 2.4)); const last = QPATH[k].pts[QPATH[k].pts.length - 2]; let best = 0, bd = 1e9; p.seg.forEach(s => { const dd = Math.hypot(s.ax - last[0], s.az - last[1]); if (dd < bd) { bd = dd; best = s.L0; } }); p.siteLen = best; QS[k] = p; }
function queuePose(path, d, half) { const a = posAt(path, d - half), b = posAt(path, d + half), c = posAt(path, d); return { x: c.x, z: c.z, a: Math.atan2(a.z - b.z, a.x - b.x) }; }
// travel along an open polyline in its own direction
function travelPose(path, s, half) { const a = posAt(path, s + half), b = posAt(path, Math.max(0, s - half)), c = posAt(path, s); return { x: c.x, z: c.z, a: Math.atan2(a.z - b.z, a.x - b.x) }; }
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const WHEEL_R = { car: 0.33, motor: 0.3, niaga: 0.45, wisata: 0.48 };

// ---------- blocking: every drawn vehicle owns a rectangle (FOOT) that nothing else may enter
const MARGIN = 0.12;                 // clearance kept between two vehicles (m)
const FADE_S = 0.4;                  // seconds a vehicle takes to fade out when it cannot leave without overlapping
const STUCK_S = 0.6;                 // a leaving vehicle blocked this long fades out instead of pushing through
const footOf = t => FOOT[t] || FOOT.car;
const fpOf = (t, x, z, a, extra = MARGIN, ahead = 0) => { const [L, W] = footOf(t); const c = Math.cos(a), s = Math.sin(a); return obb(x + c * ahead / 2, z + s * ahead / 2, a, L + extra + ahead, W + extra); };
class Grid { // uniform spatial hash for fast overlap queries
  constructor(cell = 10) { this.c = cell; this.m = new Map(); }
  clear() { this.m.clear(); }
  keys(f) { const rx = Math.abs(f.c) * f.hl + Math.abs(f.s) * f.hw, rz = Math.abs(f.s) * f.hl + Math.abs(f.c) * f.hw, c = this.c, out = [];
    for (let i = Math.floor((f.x - rx) / c); i <= Math.floor((f.x + rx) / c); i++) for (let j = Math.floor((f.z - rz) / c); j <= Math.floor((f.z + rz) / c); j++) out.push((i + 5000) * 10000 + (j + 5000)); return out; }
  add(o) { o._k = this.keys(o.fp); for (const k of o._k) { let b = this.m.get(k); if (!b) this.m.set(k, b = new Set()); b.add(o); } }
  remove(o) { if (o._k) for (const k of o._k) { const b = this.m.get(k); if (b) b.delete(o); } o._k = null; }
  move(o, fp) { this.remove(o); o.fp = fp; this.add(o); }
  hit(fp, self) { for (const k of this.keys(fp)) { const b = this.m.get(k); if (b) for (const o of b) if (o !== self && obbHit(fp, o.fp)) return o; } return null; }
}
const STATIC = new Grid(8); for (const o of OBSTACLES) STATIC.add({ fp: o, name: o.name, stat: true });
export const staticHit = fp => STATIC.hit(fp, null);

export class Tracker {
  constructor() { this.m = new Map(); this.leaving = []; this.simT = -1; this.tank = []; this.lastTruckT = null; this.clock = 0; this.g = new Grid(10); }
  reset() { this.m.clear(); this.leaving = []; this.simT = -1; this.tank = []; this.lastTruckT = null; this.g.clear(); }
  // the clearance margin applies between vehicles; against static blocking areas the bare footprint counts
  free(fp, self) { return !this.g.hit(fp, self) && !STATIC.hit({ ...fp, hl: fp.hl - MARGIN / 2, hw: fp.hw - MARGIN / 2 }, null); }
  place(e, x, z, a, dt) { // set pose, record wheel spin and speed, keep the blocking rectangle in the grid
    if (e.x != null) { const dd = Math.hypot(x - e.x, z - e.z); e.wh = (e.wh || 0) + dd / (WHEEL_R[e.type] || 0.33); e.spd = dd / Math.max(dt, 1e-3); }
    e.x = x; e.z = z; e.a = a; if (e.type !== 'tanker') this.g.move(e, fpOf(e.type, x, z, a));
  }
  // dt = real seconds; rate = simulated minutes per real second
  update(sim, dt, rate) {
    dt = Math.min(0.1, Math.max(0, dt)); this.clock += dt;
    const jump = this.simT < 0 || Math.abs(sim.t - this.simT) > 240; // big time jump (scene change): place directly
    this.simT = sim.t;
    if (jump) { this.g.clear(); for (const e of this.m.values()) { e._k = null; e.x = null; } this.leaving = []; }
    const vmax = Math.min(60, Math.max(7, 4 + rate * 0.5)); // m/s cap, faster when the simulation runs faster
    const ease = 1 - Math.exp(-dt * 2.6);
    const lanes = sim.flags.lanes ? ['motor', 'car'] : ['mix'];
    const seen = new Set(), queued = [], svc = [];
    // 1. bind engine vehicles to tracked entities
    for (const ln of lanes) { const q = sim.queue[ln], n = Math.min(q.length, RENDER_CAP); for (let i = 0; i < n; i++) { const v = q[i]; seen.add(v.id); queued.push([ln, i, v]); } }
    for (const p of sim.pos) { const v = p.v; if (!v || !POS[p.i]) continue; seen.add(v.id); svc.push([p, v]); }
    for (const [id, e] of this.m) if (!seen.has(id)) { // left the engine: served (drive off) or reneged
      this.m.delete(id);
      if (jump || e.x == null || e.hidden) { this.g.remove(e); continue; }
      if (e.mode === 'dep' || e.mode === 'svc') {
        if (e.mode !== 'dep') { e.path = departPath(e, POS[e.pos] || POS[0]); e.s = 0; e.v = e.v || 0; }
        e.mode = 'dep'; e.st = 'depart'; e.blocked = 0; if (this.leaving.length > 90) { e.fade = 1; e.why = 'cap'; } this.leaving.push(e);
      } else {
        e.st = 'abandoned'; e.blocked = 0; const QP = QS[e.lane];
        if (QP && e.d > QP.siteLen + 2 && this.leaving.length <= 90) { e.mode = 'ab'; e.path = mkPath(roundCorners(uTurnPts(e.x, e.z), 4)); e.s = 0; e.v = 0; } // on the road: pull out and drive on
        else { e.mode = 'ab'; e.path = null; e.fade = 1; e.why = 'batal-di-lokasi'; }                                                                            // inside the site: no free way out
        this.leaving.push(e);
      }
    }
    // 2. tankers first (largest, highest priority)
    const tankOut = this.tankers(sim, dt, rate, jump);
    // 3. moving vehicles, in priority order: departing (closest to the exit first), then approaching pumps, then reneging
    for (const [p, veh] of svc) {
      const P = POS[p.i]; let e = this.m.get(veh.id); const ln = sim.flags.lanes ? (veh.type === 'motor' ? 'motor' : 'car') : 'mix';
      if (!e) { e = { id: veh.id, type: veh.type, col: colorOf(veh), shirt: shirtOf(veh.id), mode: 'new', lane: ln }; this.m.set(veh.id, e); }
      e.veh = veh; e.pos = p.i; e.st = veh.state;
      if (veh.state === 'depart' && !(e.mode === 'svc' && e.path && e.x != null && e.s < e.path.len - 0.5)) { if (e.mode !== 'dep') { e.mode = 'dep'; e.path = departPath(e, P); e.s = 0; e.v = 0; } }
      else if (e.mode !== 'svc') { e.path = approachPath(e, e.lane || ln, P); e.s = 0; e.v = 0; e.mode = 'svc'; }
    }
    const movers = [...this.m.values()].filter(e => e.mode === 'dep' || e.mode === 'svc').concat(this.leaving);
    const rank = e => (e.mode === 'dep' ? 0 : e.mode === 'svc' ? 1 : 2) * 1e4 - (e.path ? e.s : 0);
    movers.sort((a, b) => rank(a) - rank(b));
    for (const e of movers) {
      if (e.fade != null) { e.fade -= dt / FADE_S; continue; }
      if (e.x == null) { // first appearance: only where its rectangle is free, otherwise stay hidden this frame
        const s0 = jump && e.mode === 'svc' ? e.path.len : jump && e.mode === 'dep' ? e.path.len : 0, p0 = travelPose(e.path, s0, half(e));
        if (this.free(fpOf(e.type, p0.x, p0.z, p0.a), e)) { e.hidden = false; e.s = s0; this.place(e, p0.x, p0.z, p0.a, dt); } else { e.hidden = true; continue; }
      }
      const gone = !this.m.has(e.id); // already left the engine: drive off briskly so the exit lane keeps up with compressed time
      this.advance(e, dt, gone ? Math.max(22, vmax * 1.5) : vmax, jump, gone, gone ? 14 : 6);
      if (e.blocked > STUCK_S && !this.m.has(e.id)) { e.fade = 1; e.why = e.mode === 'ab' ? 'batal-tertahan' : 'keluar-tertahan'; } // a vehicle that already left the engine gives way by fading out
    }
    // 4. queues: creep forward, never into the vehicle ahead or into a mover
    const out = [], overflow = {}, qinfo = {};
    for (const ln of lanes) {
      const q = sim.queue[ln], path = QS[ln]; let d = 0, prevD = -1e9, prevL = 0; const n = Math.min(q.length, RENDER_CAP);
      for (let i = 0; i < n; i++) {
        const veh = q[i]; const L = LEN[veh.type] || 4.5, G = GAP[veh.type] || 0.8; const dTarget = d + L / 2; d += L + G;
        const sp = prevL / 2 + L / 2 + G; let e = this.m.get(veh.id);
        if (!e) { e = { id: veh.id, type: veh.type, col: colorOf(veh), shirt: shirtOf(veh.id), mode: 'q', lane: ln, d: jump ? dTarget : Math.max(dTarget + 30, path.siteLen + 25, prevD + sp) }; this.m.set(veh.id, e); }
        if (e.mode !== 'q' || e.lane !== ln) { e.mode = 'q'; e.lane = ln; e.d = e.x == null ? Math.max(dTarget + 30, prevD + sp) : Math.max(dTarget + 6, prevD + sp); }
        e.veh = veh; e.st = 'queue';
        let nd;
        if (jump || e.x == null) nd = Math.max(jump ? dTarget : e.d, prevD + sp);
        else { nd = e.d; if (nd > dTarget) { const gap = nd - dTarget; nd -= Math.min(gap, vmax * dt, Math.max(1.2 * dt, gap * ease)); } else nd = dTarget; nd = Math.max(nd, prevD + sp); }
        const hl = Math.max(0.8, L * 0.35);
        let pq = queuePose(path, nd, hl), ok = this.free(fpOf(e.type, pq.x, pq.z, pq.a), e);
        if (!ok && e.x != null && !e.hidden && e.d >= prevD + sp) { const ph = queuePose(path, e.d, hl); if (this.free(fpOf(e.type, ph.x, ph.z, ph.a), e)) { nd = e.d; pq = ph; ok = true; } } // hold position
        for (let k = 0; !ok && k < 240; k++) { nd += 0.8; pq = queuePose(path, nd, hl); ok = this.free(fpOf(e.type, pq.x, pq.z, pq.a), e); } // find room further back
        e.d = nd; prevD = nd; prevL = L;
        if (!ok) { e.hidden = true; this.g.remove(e); continue; }
        const a = e.a == null || jump || e.hidden ? pq.a : e.a + angDiff(pq.a, e.a) * Math.min(1, 1 - Math.exp(-dt * 9));
        this.place(e, pq.x, pq.z, a, dt); e.hidden = false;
      }
      overflow[ln] = q.length - n;
      qinfo[ln] = { n: q.length, len: d, onRoad: Math.max(0, d - path.siteLen) };
      if (q.length > n) { let extra = 0; for (let i = n; i < q.length; i++) extra += (LEN[q[i].type] || 4.5) + (GAP[q[i].type] || 0.8); qinfo[ln].len += extra; qinfo[ln].onRoad = Math.max(0, qinfo[ln].len - path.siteLen); }
    }
    // 5. output; finished or faded vehicles release their rectangle
    for (const e of this.m.values()) if (!e.hidden && e.x != null) out.push(e);
    const keep = [];
    for (const e of this.leaving) {
      const done = e.fade != null ? e.fade <= 0 : (!e.path || e.s >= e.path.len - 0.5 || e.s > 240 || e.x > 80 || e.x < -170); // out of the scene
      if (done) { this.g.remove(e); continue; }
      keep.push(e); out.push(e);
    }
    this.leaving = keep;
    for (const e of out) e.sc = e.fade != null ? Math.max(0, e.fade) * (2 - Math.max(0, e.fade)) : 1;
    return { vehicles: out, overflow, qinfo, tankers: tankOut };
  }
  // motion along e.path: accelerate, cruise, brake; a step is taken only if the rectangle ahead is free
  advance(e, dt, vmax, jump, cruise = false, accel = 6) {
    const P = e.path; if (!P) return;
    const hl = half(e);
    if (jump) { e.s = P.len; const p = travelPose(P, e.s, hl); this.place(e, p.x, p.z, p.a, dt); return; }
    const remain = P.len - e.s, acc = accel, brake = 7;
    const vStop = cruise ? vmax : Math.sqrt(Math.max(0, 2 * brake * remain));
    const v = Math.min(vmax, vStop, (e.v || 0) + acc * dt), ds = Math.min(remain, v * dt);
    const look = Math.min(3, 0.4 + v * 0.3); // keep a gap that grows with speed
    let moved = 0;
    for (const f of [1, 0.5, 0.25]) {
      if (ds * f < 1e-4) break;
      const s1 = e.s + ds * f, p = travelPose(P, s1, hl);
      const a = e.a == null ? p.a : e.a + angDiff(p.a, e.a) * Math.min(1, 1 - Math.exp(-dt * 10));
      const probe = fpOf(e.type, p.x, p.z, a, MARGIN, Math.min(look, Math.max(0, P.len - s1) + (cruise ? look : 0)));
      if (this.free(probe, e) || this.overlapsNow(e)) { e.s = s1; this.place(e, p.x, p.z, a, dt); moved = ds * f; break; }
    }
    e.v = moved / Math.max(dt, 1e-3); e.blocked = moved > 0 || ds < 1e-4 ? 0 : (e.blocked || 0) + dt;
    if (!moved && e.x != null) { e.spd = 0; }
  }
  // escape hatch: a vehicle that already overlaps something (should not happen) may move out of it
  overlapsNow(e) { return e.fp ? !this.free(e.fp, e) : false; }
  // tanker trucks play a real-time sequence (arrive, unload, leave) so they stay visible at any simulation speed
  tankers(sim, dt, rate, jump) {
    const lt = sim.lastTruck, c = sim.cfg;
    if (jump) { for (const k of this.tank) this.g.remove(k); this.tank = []; this.lastTruckT = lt ? lt.t : null; }
    else if (lt && lt.t !== this.lastTruckT) {
      this.lastTruckT = lt.t;
      if (this.tank.length < 2) this.tank.push({ type: 'tanker', phase: 'datang', s: 0, v: 12, kl: lt.kl, src: lt.src, hold: Math.max(1.6, Math.min(6, c.unloadMin / Math.max(rate, 1))), t: 0, path: TANK_IN });
    }
    const out = [];
    this.tank = this.tank.filter(k => {
      if (k.phase === 'datang') { this.advanceTank(k, dt, false); if (k.s >= k.path.len - 0.05) { k.phase = 'bongkar'; k.t = 0; } }
      else if (k.phase === 'bongkar') { k.t += dt; if (k.t >= k.hold) { k.phase = 'pergi'; k.path = TANK_OUT; k.s = 0; k.v = 0; } }
      else { this.advanceTank(k, dt, true); if (k.s >= k.path.len - 1) { this.g.remove(k); return false; } }
      if (k.x == null) return true; // waiting for a free spot to appear
      out.push({ x: k.x, z: k.z, a: k.phase === 'bongkar' ? PARK_A : k.a, phase: k.phase, kl: k.kl, src: k.src, f: k.phase === 'bongkar' ? k.t / k.hold : 0, wh: (k.s || 0) / 0.5 });
      return true;
    });
    return out;
  }
  advanceTank(k, dt, cruise) {
    const remain = k.path.len - k.s; const vStop = cruise ? 16 : Math.sqrt(Math.max(0, 2 * 3.2 * remain));
    const v = Math.min(16, vStop, (k.v || 0) + 3.5 * dt), ds = Math.min(remain, Math.max(cruise ? 0.5 : 0.2, v) * dt);
    let moved = 0;
    for (const f of [1, 0.5, 0.25, 0]) {
      const s1 = k.s + ds * f, p = travelPose(k.path, s1, 3.5); const a = k.a == null ? p.a : k.a + angDiff(p.a, k.a) * Math.min(1, 1 - Math.exp(-dt * 6));
      const look = f > 0 ? Math.min(3, 0.6 + v * 0.3) : 0, fp = fpOf('tanker', p.x, p.z, a, MARGIN, Math.min(look, Math.max(0, k.path.len - s1)));
      if (f === 0) break;
      if (this.free(fp, k)) { k.s = s1; k.x = p.x; k.z = p.z; k.a = a; this.g.move(k, fpOf('tanker', p.x, p.z, k.phase === 'bongkar' ? PARK_A : a)); moved = ds * f; break; }
    }
    k.v = moved / Math.max(dt, 1e-3);
  }
}
const half = e => Math.max(0.6, (LEN[e.type] || 4.5) * 0.35);
// remaining points of a path from arc length s
function restPts(path, s) { const p0 = posAt(path, s), out = [[p0.x, p0.z]]; for (const sg of path.seg) if (sg.L0 > s + 0.05) out.push([sg.ax, sg.az]); const l = path.seg[path.seg.length - 1]; if (l) out.push([l.bx, l.bz]); return out; }
// leave the pump to the east; if the vehicle has not reached its pump yet, it first finishes the way in
function departPath(e, P) {
  const dp = departPts(P);
  if (e.x == null) return mkPath(roundCorners(dp, 3));
  if (e.mode === 'svc' && e.path && e.s < e.path.len - 0.5) return mkPath(roundCorners([...restPts(e.path, e.s), ...dp.slice(1)], 3));
  return mkPath(roundCorners([[e.x, e.z], ...dp.slice(1)], 3));
}
// from where the vehicle stands: forward along its queue lane to the head, then to the pump (never a straight cut across the site)
function approachPath(e, lane, P) {
  const ap = approachPts(lane, P);
  if (e.x == null) return mkPath(roundCorners(ap, 2.2));
  const Q = QS[lane], pts = [[e.x, e.z]];
  if (e.mode === 'q' && Q && e.d != null) { const ahead = Q.seg.filter(sg => sg.L0 > 0.3 && sg.L0 < e.d - 0.3).sort((a, b) => b.L0 - a.L0); for (const sg of ahead) pts.push([sg.ax, sg.az]); }
  return mkPath(roundCorners(pts.length > 1 ? pts.concat(ap) : [pts[0], ...ap.slice(1)], 2.2));
}
// reneging on the road: pull out into the right lane and drive on to the east
function uTurnPts(x, z) { return abandonPts(x, z); }
// tanker routes: enter from the east via the service gate, park facing west, leave back to the far lane
const TANK_IN = mkPath(roundCorners(TANKER_IN.pts.slice().map(p => [p[0], p[1]]).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.1).map((p, i, a) => i === 0 ? [Math.min(p[0], 62), p[1]] : p), 5));
const TANK_OUT = mkPath(roundCorners([[TANKER_PARK.x, TANKER_PARK.z], [TANKER_PARK.x - 8, TANKER_PARK.z], [11.5, TANKER_PARK.z], [11.5, -2], [15.6, 7.5], [20.5, 13], [25.5, 19.4], [36, ROAD.right], [160, ROAD.right]], 5));
const PARK_A = Math.PI;

// legacy sim-time tanker state (used when no tracker is available)
export function tankerState(sim) {
  const c = sim.cfg, t = sim.t, res = [];
  const lt = sim.lastTruck;
  if (lt && t - lt.t <= c.unloadMin) res.push({ x: TANKER_PARK.x, z: TANKER_PARK.z, a: PARK_A, phase: 'bongkar', kl: lt.kl, src: lt.src, f: (t - lt.t) / c.unloadMin });
  return res;
}

// pump attendants; relief crews wear a different vest colour; they turn toward a vehicle being refuelled
export function crewState(sim) {
  const open = sim.isOpen(sim.t) ? sim.openPositions() : 0, out = [];
  for (let i = 0; i < Math.min(8, open); i++) { const P = POS[i]; const busy = !!(sim.pos[i] && sim.pos[i].v && sim.pos[i].v.state === 'refuel'); out.push({ x: P.x + 1.05, z: P.z + (P.side ? -1.5 : 1.5), y: 0.24, a: P.side ? Math.PI / 2 : -Math.PI / 2, busy, backup: sim.flags.backup && i % 2 === 1, i }); }
  if (sim.flags.extraPts) for (const i of [8, 9]) { const P = POS[i]; out.push({ x: P.x + 1.1, z: P.z - 1.1, a: Math.PI / 2, busy: false, backup: true, i }); }
  return out;
}

export function regionState(sim) {
  const sc = Math.max(0, Math.min(1, sim.scarcity ? sim.scarcity() : 0));
  const nEmpty = Math.round(sc * REGION.spbu.length);
  return REGION.spbu.map((s, i) => ({ ...s, empty: i < nEmpty, queue: i < nEmpty ? 0.2 : Math.min(1, sim.P * 1.2 + (sc > 0 ? 0.3 : 0)) }));
}

// internals exposed for the blocking tests (tests.js report, section H)
export const _debug = { QS, mkPath, roundCorners, travelPose, queuePose, TANK_IN, TANK_OUT, uTurnPts, fpOf, STATIC };
