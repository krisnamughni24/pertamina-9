// BEYOND THE QUEUE — Crisis Simulation Laboratory: pengendali antarmuka.
// Semua angka di layar dihitung dari engine.js atau diambil dari data PPT (diberi label sumber). Tidak ada hasil yang ditulis tangan.
import * as E from './engine.js';
import { LineChart, SERIES, STAGE_COL, UNKNOWN_COL, setChartTheme } from './charts.js';
import { View2D } from './view2d.js';
import { Tracker, tankerState, crewState, regionState } from './visstate.js';
import { CAMS } from './layout.js';
import { DOCS, md2html, SCENE_DOCS } from './docs.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d = 0) => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } } };
let toastT = 0; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }
const MOBILE = matchMedia('(max-width: 899px)').matches || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 820);
const PARAMS = new URLSearchParams(location.search);

// ---------- waktu
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const T = (d, h = 0, m = 0) => (d - 1) * 1440 + h * 60 + m;
const hhmm = t => { const m = ((Math.floor(t) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); };
const dayOf = t => Math.floor(t / 1440) + 1;
function dateStr(t, sc = ST.scenario) { const d = dayOf(t); return E.SCENARIOS[sc].historical ? `${HARI[(4 + d - 1) % 7]}, ${d} Okt 2026` : `Hari ke-${d}`; }
function stamp(t, sc = ST.scenario) { const d = dayOf(t); return (E.SCENARIOS[sc].historical ? `${d} Okt` : `H${d}`) + ' ' + hhmm(t); }
const dayLbl = (x, sc = ST.scenario) => E.SCENARIOS[sc].historical ? `${Math.floor(x)} Okt` : `H${Math.floor(x)}`;

// ---------- keadaan aplikasi
const RATES = [0.5, 1, 2, 5, 10, 20, 30, 40, 60, 120, 240];
const ST = { simple: true, theme: 'auto', mode: 1, scenario: 'bali', policy: 'baseline', stress: 0.8, rate: 5, running: false, view: '3d', cam: 'iso', pres: false, scene: -1, sceneT0: 0, demoT0: 0, loop: false,
  tab: 'atur', open: new Set(['g-perilaku']), info: new Set(), pend: new Set(), preset: null, wDirty: false }; // side panel: current tab, open sections, open explanations, pending edits
const STRESS = [{ v: 0, n: 'Tanpa (hasil kalibrasi)' }, { v: 0.8, n: 'Sedang (uji stres)' }, { v: 1.5, n: 'Tinggi (uji stres)' }];
let cfg = baseCfg();
function baseCfg() { const c = E.defaultConfig(); c.panicK = { media: ST.stress }; return c; }
let actions = [];      // tindakan operator yang direkam (untuk rewind dan pengulangan deterministik)
let sim = null, twin = null; // twin = baseline pembanding (mode 4)
let full = null;       // hasil lari penuh {b, p} untuk perbandingan
const tracker = new Tracker(), tracker2 = new Tracker();
const SHOCK = new Set(['supply', 'surge', 'panic', 'stockout', 'crew']);
// Field responses outside the cards apply to both policies so comparisons stay fair.
const FIELD = new Set(['backup', 'realloc', 'lanes', 'restrict']);

function replayTo(s, Tt) {
  const acts = actions.filter(a => a.t <= Tt).sort((a, b) => a.t - b.t);
  for (const a of acts) { s.advanceTo(a.t); if (a.scope === 'shock' || a.scope === 'both' || s.policy === a.policy) s.trigger(a.name, a.arg); }
  s.advanceTo(Tt);
}
// Full run that replays the recorded operator actions (same rule as the comparison table).
function runPol(c, pol, scenario = ST.scenario) { const s = new E.SPBUSim(c, scenario, pol); replayTo(s, s.sc.days * 1440); return s; }
function rebuild({ scenario = ST.scenario, policy = ST.policy, toT = 0, twinOn = ST.mode === 4 } = {}) {
  if (scenario !== ST.scenario) actions = [];
  ST.scenario = scenario; ST.policy = policy;
  sim = new E.SPBUSim(cfg, scenario, policy); replayTo(sim, toT);
  twin = twinOn ? new E.SPBUSim(cfg, scenario, 'baseline') : null; if (twin) replayTo(twin, toT);
  tracker.reset(); tracker2.reset(); lastSide = ''; logN = -1; chartsDirty = true;
  if (ST.mode === 4 || ST.open.has('cmp') || ST.open.has('kpi') || ST.open.has('opp')) scheduleFull();
}
function endT() { return sim.sc.days * 1440; }
function act(name, arg, label) {
  if (!sim) return;
  const shock = SHOCK.has(name), field = FIELD.has(name);
  const protoOnly = ['verify', 'escalate', 'card', 'propose', 'approve', 'reject'].includes(name);
  const target = sim; // main sim = with protocol in mode 4
  if (protoOnly && target.policy !== 'protocol') { toast('Tindakan ini bagian protokol. Pindah ke mode 3 atau pilih "Dengan protokol".'); return; }
  const ok = target.trigger(name, arg);
  if ((shock || field) && twin) twin.trigger(name, arg);
  actions.push({ t: sim.t, name, arg, scope: shock ? 'shock' : field ? 'both' : 'main', policy: target.policy });
  if (ok === false) toast('Tidak ada yang berubah: ' + (label || name) + ' belum memenuhi syarat.'); else if (label) toast(label + ' · ' + stamp(sim.t));
  lastSide = ''; logN = -1; if (ST.mode === 4 || ST.open.has('cmp')) scheduleFull();
}

// ---------- tampilan 3D / 2D
let V3 = null, V2 = null, VIN = null, THREE = null, ORBIT = null, FAIL = '';
const NATIVE_MAP = !!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'));
const imp = s => (!NATIVE_MAP && window.importShim) ? window.importShim(s) : import(s);
async function load3D() {
  if (PARAMS.has('2d')) { FAIL = 'param'; return false; }
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) { FAIL = 'webgl'; return false; } const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { FAIL = 'webgl'; return false; }
  try {
    const load = Promise.all([imp('three'), imp('three/addons/controls/OrbitControls.js'), imp('./view3d.js')]);
    const [three, orb, v3] = await Promise.race([load, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 12000))]);
    THREE = three; ORBIT = orb.OrbitControls;
    // optional addons: rounded geometry and studio reflections (the view falls back if they fail to load)
    const opt = async s => { try { return await imp(s); } catch (e) { return {}; } };
    const [rb, env] = await Promise.all([opt('three/addons/geometries/RoundedBoxGeometry.js'), opt('three/addons/environments/RoomEnvironment.js')]);
    V3 = v3.create3D($('#stage'), THREE, ORBIT, { lite: MOBILE || PARAMS.has('lite'), onLost: () => drop3D('lost'), addons: { RoundedBoxGeometry: rb.RoundedBoxGeometry, RoomEnvironment: env.RoomEnvironment } });
    return true;
  } catch (e) { FAIL = 'lib'; console.warn('3D tidak tersedia:', e); return false; }
}
const FAILTXT = { webgl: 'WebGL mati di perangkat/peramban ini', lib: 'pustaka 3D (CDN) tidak termuat', param: 'dipilih lewat alamat (?2d)', lost: 'memori grafis perangkat habis', err: 'galat saat menggambar 3D' };
function drop3D(why) { if (!V3) return; FAIL = why; try { V3.dispose(); } catch (e) { /* abaikan */ } V3 = null; setView('2d'); toast(`3D dihentikan (${FAILTXT[why]}); lanjut di 2D dengan engine yang sama.`); }
function v3status() {
  const el = $('#v3s'); if (!el) return;
  if (ST.loading3d) { el.textContent = 'Memuat 3D…'; el.className = 'chip warn show'; }
  else if (V3) { el.textContent = ''; el.className = 'chip'; }
  else { el.textContent = '2D · ' + (FAILTXT[FAIL] || '3D tidak tersedia'); el.className = 'chip red show'; el.title = 'Engine dan angka tetap sama; hanya tampilannya 2D.'; }
  $('#bV3').disabled = !V3 && !ST.loading3d; $('#bV3').setAttribute('aria-pressed', String(ST.view === '3d')); $('#bV2').setAttribute('aria-pressed', String(ST.view === '2d'));
  $('#bV3').title = V3 ? `3D${MOBILE || PARAMS.has('lite') ? ' (mode ringan)' : ''}` : (FAILTXT[FAIL] || 'Memuat');
}
function setView(v) {
  if (v === '3d' && !V3) { toast(ST.loading3d ? '3D sedang dimuat…' : `3D tidak tersedia: ${FAILTXT[FAIL] || 'alasan tidak diketahui'}. Tampilan 2D memakai engine yang sama.`); v = '2d'; }
  ST.view = v; $('#stage').classList.toggle('v2', v === '2d');
  setCam(ST.cam, false); v3status();
}
function setCam(id, anim = true) {
  ST.cam = id; const c = CAMS.find(x => x.id === id) || CAMS[0];
  if (ST.view === '3d' && V3) V3.setCam(id, anim); else V2.setCam(c.v2, anim);
  const sel = $('#camSel'); if (sel && sel.value !== id) sel.value = id;
}

// ---------- tujuh indikator: format, kepastian, penyebab
const TH = () => cfg.th;
const IND_FMT = { 1: v => (v >= 0 ? '+' : '') + nf(v, 0) + '%', 2: v => nf(v, 2) + '×', 3: v => nf(v, 1) + '×', 4: v => nf(v, 0) + '%', 5: v => nf(v, 2) + ' hari', 6: v => v >= 999 ? 'layanan berhenti' : nf(v, 0) + ' mnt', 7: v => nf(v, 0) + '% SPBU' };
const CERT = { 1: ['Asumsi', 'tgt'], 2: ['Asumsi', 'tgt'], 3: ['Asumsi', 'tgt'], 4: ['Teori', 'sim'], 5: ['Rumus + data', 'data'], 6: ['Teori', 'sim'], 7: ['Asumsi', 'tgt'] };
const DATAKEY = { 1: 'qr', 2: 'qr', 3: 'social', 4: 'txn', 5: 'atg', 6: 'txn', 7: 'regional' };
function thrTxt(k) { const t = TH()[k]; const f = IND_FMT[k]; if (k === 5) return `< ${nf(t.w, 2)}, BBM masuk < ${nf((t.inflow ?? 0.7) * 100)}%, atau terminal < ${nf(t.term ?? 3, 1)} hari / < ${nf(t.k, 2)} / < ${nf(t.d, 2)}`; if (k === 7) return `≥ ${t.w} / ≥ ${t.k} / ≥ ${t.d}%`; return `${f(t.w)} / ${f(t.k)} / ${f(t.d)}`; }
function cause(k, s) {
  const i = s.ind || {}; const c = s.cfg;
  switch (k) {
    case 1: return `Liter per transaksi 3 jam terakhir dibanding normal ${nf(s.meanVol, 1)} L (perilaku model)`;
    case 2: return 'Proporsi pembelian ulang dari model perilaku (data QR per nopol belum tersedia)';
    case 3: return 'Indeks percakapan dari model (stok kosong, antrean, pemberitaan); di lapangan: laporan SPBU + AI, SBM yang memutuskan';
    case 4: return `Jam tersibuk 24 jam: ${nf(i.busiest, 0)} kendaraan; kapasitas ${nf(i.cap, 0)}/jam (nozzle × 60 ÷ ${nf(i.svc, 1)} mnt). Rincian rumus di bawah.`;
    case 5: return `Bacaan ATG ${stamp(s.doiReadT)}: ${nf(s.doiRead * c.normalKL, 1)} KL ÷ ${c.normalKL} KL/hari normal${s.policy === 'protocol' && s.stage.ver >= 1 ? ' · dibaca per jam' : ''}${s.inflowRead != null ? ` · BBM masuk kemarin ${nf(s.inflowRead * 100)}% normal${s.inflowRead < (c.th[5].inflow ?? 0.7) ? ' (sinyal)' : ''}` : ''}${s.termRead != null ? ` · proyeksi stok terminal (S&D, 08.00) ${nf(s.termRead, 1)} hari${s.termRead < (c.th[5].term ?? 3) ? ' (sinyal)' : ''}` : ''}`;
    case 6: return 'Maks(rata-rata 40 kendaraan terakhir, antrean ÷ laju layanan) — Little’s Law';
    case 7: return 'Proksi model: SPBU tetangga kosong saat ketahanan stok rata-rata < 0,45 hari, ditambah SPBU ini bila kosong (7 SPBU)';
  }
}
const lvChip = l => l === E.UNKNOWN ? `<span class="lv" style="background:${UNKNOWN_COL}">Unknown</span>` : `<span class="lv" style="background:${STAGE_COL[l]}">${E.LEVELS[l]}</span>`;
function indHTML(s, compact) {
  const lv = s.indLv ? s.indLv() : {}; const v = s.ind || {}; const th = TH();
  let h = '';
  for (let k = 1; k <= 7; k++) {
    const l = lv[k] ?? 0, val = v['v' + k]; const col = l === E.UNKNOWN ? UNKNOWN_COL : STAGE_COL[l]; const t = th[k];
    const unk = l === E.UNKNOWN;
    h += `<div class="ind"><span class="n" style="background:${col}">${k}</span><b>${esc(t.n)}</b><span class="v num">${unk ? 'Unverified' : esc(IND_FMT[k](val ?? 0))}</span>`
      + `<span class="d">${lvChip(l)} Kel. ${t.grp} · ${t.time} · ambang ${esc(thrTxt(k))}${compact ? '' : `<br>Sumber: ${esc(t.data)} <span class="vs ${CERT[k][1]}">${CERT[k][0]}</span> · ${unk ? 'data tidak tersedia → tidak ikut menetapkan tahap' : esc(cause(k, s))}`}</span></div>`;
  }
  return h;
}
// Indicator 4 worked example (mentor 8 Dec): per hour and the daily KL equivalent against the normal daily plan
function load4HTML(s) {
  const i = s.ind || {}, c = s.cfg; if (!i.svc) return '';
  const staffed = Math.max(1, Math.min(c.positions, s.crewSize)), capH = staffed * 60 / i.svc, openH = c.open[1] - c.open[0];
  const capKL = capH * openH * s.meanVol / 1000, today = s.hours.slice((dayOf(s.t) - 1) * 24).reduce((a, h) => a + h.arr, 0) + (s.cur ? s.cur.arr : 0);
  return `<div class="callout"><b>Cara hitung indikator 4 (beban layanan)</b>Beban = kedatangan per jam ÷ kapasitas per jam; yang dipakai nilai tertinggi 24 jam terakhir.<br>Kapasitas per jam = nozzle diawaki × 60 ÷ waktu layanan rata-rata = ${staffed} × 60 ÷ ${nf(i.svc, 1)} mnt = <b>${nf(capH)} kendaraan/jam</b>.<br>Jam tersibuk: ${nf(i.busiest)} kendaraan → beban ${nf(i.v4 ?? 0)}% (ambang 70 / 85 / 100%). Di atas ±85% antrean naik tajam; di atas 100% antrean tidak habis sendiri.<br>Setara harian: kapasitas maks ±${nf(capKL)} KL/hari (${openH} jam buka × ${nf(s.meanVol, 1)} L/kendaraan) dibanding rencana penyaluran normal ${c.normalKL} KL/hari. Kedatangan hari ini sampai jam ini: ${nf(today)} kendaraan.</div>`;
}
function groupsHTML(s) {
  const g = s.groups || { A: 0, B: 0, C: 0 };
  const cell = (n, l, txt) => `<div><b>${n}</b>${lvChip(l)}<br><span class="note">${txt}</span></div>`;
  return `<div class="grp">${cell('A · Permintaan', g.A, '≥ 2 dari 3 sepakat')}${cell('B · Pasokan & layanan', g.B, 'maks indikator 4–5')}${cell('C · Dampak & wilayah', g.C, 'maks indikator 6–7')}</div>`;
}

// ---------- HUD
function stageView(s) {
  const st = s.stage; const proto = s.policy === 'protocol';
  const lvl = proto ? st.ver : st.det;
  let note;
  if (proto) note = st.pending ? `Terdeteksi ${E.LEVELS[st.pending.to]} — menunggu verifikasi SBM (${Math.round(s.t - st.pending.since)} mnt; batas ${s.cfg.verifyMin} mnt)` : (st.history.length ? `Ditetapkan ${stamp(st.history[st.history.length - 1].t)} · deteksi kini: ${E.LEVELS[st.det]}` : 'Pemantauan harian · tujuh indikator di bawah ambang');
  else note = lvl > 0 ? `Kondisi setara ${E.LEVELS[lvl]} · tanpa protokol: tidak dinyatakan resmi` : 'Tanpa protokol · kondisi normal';
  return { lvl, name: proto ? E.LEVELS[lvl].toUpperCase() : (lvl > 0 ? `SETARA ${E.LEVELS[lvl].toUpperCase()}` : 'NORMAL'), note };
}
let hudKey = '';
function updHUD() {
  const s = sim; const sv = stageView(s);
  $('#stageDot').style.background = STAGE_COL[sv.lvl]; $('#stageName').textContent = sv.name; $('#stageNote').textContent = sv.note;
  $('#stagePill').style.borderColor = STAGE_COL[sv.lvl];
  $('#clock').textContent = hhmm(s.t); $('#clockSub').textContent = `${dateStr(s.t)} · ${nf(ST.rate, ST.rate < 1 ? 1 : 0)} mnt/detik${ST.running ? '' : ' · jeda'}`;
  const f = s.flags, chips = [];
  chips.push(`<span class="chip ${s.policy === 'protocol' ? 'ok' : ''}">${s.policy === 'protocol' ? 'Dengan protokol' : 'Tanpa protokol'}</span>`);
  if (E.SCENARIOS[ST.scenario].id === 'fiktif') chips.push('<span class="chip warn">Skenario fiktif, bukan data</span>');
  if (s.stockL <= 0.5) chips.push('<span class="chip red">Stok habis</span>');
  else if (f.restrict) chips.push('<span class="chip red">Pembatasan Pemda berlaku</span>');
  else if (f.redirect) chips.push('<span class="chip">Konsumen diarahkan ke SPBU penyangga</span>');
  if (f.pertOps) chips.push('<span class="chip ok">Operator Pertamina (K6)</span>');
  if (cfg.panicK.media > 0 && (ST.scenario === 'bali' || ST.scenario === 'fiktif')) chips.push(`<span class="chip warn">Uji stres pemberitaan ${nf(cfg.panicK.media, 1)}</span>`);
  const ch = chips.join(''); if (ch !== hudKey) { $('#chips').innerHTML = ch; hudKey = ch; }
  const vis = s._vis || { qinfo: {} };
  const q = s.qLen(), onRoad = Object.values(vis.qinfo || {}).reduce((m, x) => Math.max(m, x.onRoad || 0), 0);
  const wait = s.ind.v6 ?? 0; const doi = s.stockL / s.normalL; const soldToday = s.hours.slice((dayOf(s.t) - 1) * 24).reduce((a, h) => a + h.sold, 0) + (s.cur ? s.cur.sold : 0);
  const tile = (lab, val, unit, col) => `<div class="tile"><small>${lab}</small><b class="num" style="color:${col || 'var(--ink)'}">${val}</b><em>${unit || ''}</em></div>`;
  const lv5 = E.levelOf(cfg.th[5], doi), lv6 = E.levelOf(cfg.th[6], wait);
  $('#hudBL').innerHTML = tile('Ketahanan stok (sekarang)', nf(doi, 2), 'hari', STAGE_COL[lv5]) + tile('Antrean', nf(q), onRoad > 1 ? `kendaraan · ${nf(onRoad)} m di jalan` : 'kendaraan') + tile('Waktu tunggu', wait >= 999 ? 'berhenti' : nf(wait), wait >= 999 ? '' : 'menit', STAGE_COL[lv6]) + tile('Terjual hari ini', nf(soldToday / s.normalL * 100), '% normal');
  // comparison inset: show the baseline's live numbers next to its label so the contrast reads without the side table
  if (twin && ST.mode === 4) { const tq = twin.qLen(), tOut = twin.stockL <= 0.5; const tt = `Tanpa protokol · antrean ${nf(tq)} · ${tOut ? 'stok habis' : 'stok ' + nf(twin.stockL / twin.normalL, 2) + ' hari'}`; const el = $('#insetTag'); if (el.textContent !== tt) { el.textContent = tt; el.className = 'chip tag' + (tOut || tq > 100 ? ' red' : ''); } }
}

// ---------- label 3D/2D
function updLabels(S) {
  const L = $('#labels'); const out = []; const proj = (x, y, z) => ST.view === '3d' && V3 ? V3.project(x, y, z) : (() => { const [a, b] = V2.toScreen(x, z); return { x: a, y: b, vis: true }; })();
  const W = L.clientWidth, H = L.clientHeight;
  const add = (x, y, z, txt, cls) => { const p = proj(x, y, z); if (!p.vis || p.x < 8 || p.y < 30 || p.x > W - 8 || p.y > H) return; out.push(`<div class="lbl ${cls || ''}" style="left:${p.x}px;top:${p.y}px">${esc(txt)}</div>`); };
  if (ST.cam === 'region') { if (ST.view === '3d') add(0, 14, -6, 'SPBU simulasi'); }
  else {
    for (const k of Object.keys(S.qinfo)) { const qi = S.qinfo[k]; if (qi.n > 0 && (qi.onRoad > 2 || S.overflow[k] > 0)) { const x = -24 - Math.min(qi.onRoad, 600); add(x, 3, 17.6, `${k === 'motor' ? 'Antrean motor' : k === 'car' ? 'Antrean mobil' : 'Antrean'} ${nf(qi.n)} · ${nf(qi.onRoad)} m di jalan`, 'y'); } }
    if (S.out) add(0, 7.6, -4, 'Stok habis — pelayanan berhenti', 'red');
    for (const t of S.tankers) add(t.x, 4.2, t.z, t.phase === 'bongkar' ? `Bongkar ${nf(t.kl, 1)} KL · ${t.src || ''}` : t.phase === 'datang' ? `Mobil tangki datang · ${nf(t.kl, 1)} KL` : 'Mobil tangki pergi', 'y');
  }
  const h = out.join(''); if (h !== L._h) { L.innerHTML = h; L._h = h; }
}

// ---------- grafik
let charts = [], chartsKey = '', chartsDirty = true, lastChartT = -1;
function setCharts(key, defs) {
  if (chartsKey === key) return; chartsKey = key; const box = $('#charts'); box.innerHTML = ''; charts = [];
  box.className = defs.length === 2 ? 'c2' : defs.length === 4 ? 'c4' : '';
  for (const d of defs) { const c = document.createElement('div'); c.className = 'cbox'; c.innerHTML = `<h4>${d.t}<span>${d.s || ''}</span></h4><div class="chart"></div>`; box.appendChild(c); charts.push(new LineChart(c.querySelector('.chart'), d.o || {})); }
}
function hourSeries(s, f, cur = true) { const hs = cur ? s.hours.concat([s.cur]) : s.hours; const out = []; hs.forEach((h, i) => { if (!h) return; const y = h === s.cur ? f({ ...h, stockL: s.stockL }, s) : f(h, s); out.push([1 + (i + 1) / 24, y]); }); return out; } // jam berjalan memakai stok saat ini
const qMaxH = h => h.qMax, waitH = h => h.waitN ? h.waitSum / h.waitN : null, doiH = (h, s) => (h.stockL || 0) / s.normalL;
function stageRibbon(s, key) { const items = []; let cur = null; s.hours.forEach((h, i) => { const l = h[key]; if (!cur || cur.l !== l) { cur = { l, x0: 1 + i / 24, x1: 1 + (i + 1) / 24 }; items.push(cur); } else cur.x1 = 1 + (i + 1) / 24; }); return items.map(it => ({ x0: it.x0, x1: it.x1, color: STAGE_COL[it.l], text: it.x1 - it.x0 > 0.8 ? E.LEVELS[it.l] : '' })); }
function updCharts(force) {
  const s = sim; if (!s) return;
  if (!force && !chartsDirty && Math.abs(s.t - lastChartT) < 30) return; lastChartT = s.t; chartsDirty = false;
  const days = s.sc.days, xr = { xMin: 1, xMax: days + 1, xStep: days > 16 ? 2 : 1, xFmt: x => dayLbl(x), tipX: x => stamp((x - 1) * 1440) };
  const th5 = cfg.th[5];
  const stockBands = { hlines: [{ y: th5.w, color: STAGE_COL[1], label: 'Waspada' }, { y: th5.k, color: STAGE_COL[2], label: 'Krisis' }, { y: th5.d, color: STAGE_COL[3], label: 'Darurat' }] };
  const waitLines = { hlines: [{ y: 10, color: STAGE_COL[1] }, { y: 30, color: STAGE_COL[2] }, { y: 60, color: STAGE_COL[3], label: '60 mnt' }] };
  const nowV = [{ x: 1 + s.t / 1440, color: '@ink', label: 'sekarang', dash: [3, 3], w: 1 }];
  if (ST.mode === 1) {
    setCharts('m1', [{ t: 'Data Bali: BBM masuk vs terjual (batang), sisa stok (garis)', s: 'KL/hari · seluruh SPBU Bali (D)' }, { t: 'Ketahanan stok (hari)', s: 'data Bali vs model SPBU representatif' }]);
    const B = E.BALI, rr = E.replayBali(th5).rows;
    charts[0].set({ series: [{ name: 'BBM masuk', short: 'Masuk', color: SERIES.aqua, bar: true, pts: B.days.map((d, i) => [d, B.inflow[i]]) }, { name: 'BBM terjual', short: 'Terjual', color: SERIES.orange, bar: true, pts: B.days.map((d, i) => [d, B.sold[i]]) }, { name: 'Sisa stok SPBU', short: 'Stok', color: SERIES.blue, w: 2.5, pts: B.days.map((d, i) => [d, B.stock[i]]), dots: true }],
      xMin: 0.5, xMax: 22.5, xStep: 1, xFmt: x => String(x), tipX: x => `${x} Okt 2026`, yFmt: v => nf(v / 1000, 1) + 'rb', tipY: v => nf(v) + ' KL', padL: 44,
      vlines: [{ x: dayOf(s.t), color: '@ink', dash: [3, 3], w: 1 }, { x: 4, color: STAGE_COL[1], label: '4 Okt: sinyal pertama', short: 'Sinyal', row: 0 }, { x: 12, color: '#4a90e2', label: '12 Okt: usulan ke Pemda (uji)', short: 'Usulan', align: 'right', row: 1 }, { x: 17, color: STAGE_COL[3], label: '17 Okt: pembatasan aktual', short: 'Pembatasan', row: 0 }],
      ribbons: [{ label: 'Tahap', items: rr.map(r => ({ x0: r.day - 0.5, x1: r.day + 0.5, color: STAGE_COL[r.stage], text: '' })) }] });
    charts[1].set({ series: [{ name: 'Data Bali (stok ÷ 3.027 KL)', short: 'Data Bali', color: SERIES.blue, pts: B.days.map((d, i) => [d + 1, B.stock[i] / B.dNormal]), dots: true }, { name: 'Model (SPBU representatif)', short: 'Model', color: SERIES.orange, pts: hourSeries(s, doiH) }],
      ...xr, xMin: 1, xMax: 23, yMin: 0, ...stockBands, vlines: nowV, tipY: v => nf(v, 2) + ' hari' });
    return;
  }
  if (ST.mode === 4 || ST.mode === 5) {
    setCharts('m45', [{ t: 'Antrean', s: 'maks per jam, kendaraan' }, { t: 'Waktu tunggu', s: 'rata-rata per jam, menit' }, { t: 'Ketahanan stok', s: 'hari' }, { t: 'Penjualan harian', s: '% normal' }]);
    if (!full) { charts.forEach(c => c.set({ series: [] })); return; }
    const two = f => [{ name: 'Tanpa protokol', short: 'Tanpa', color: SERIES.orange, pts: hourSeries(full.b, f, false) }, { name: 'Dengan protokol', short: 'Dengan', color: SERIES.blue, pts: hourSeries(full.p, f, false) }];
    const dd = r => r.dayStats.map(d => [d.day + 0.5, d.soldPct * 100]);
    charts[0].set({ series: two(qMaxH), ...xr, vlines: nowV, yFmt: v => nf(v), yInt: true, minTop: 20 });
    charts[1].set({ series: two(waitH), ...xr, vlines: nowV, ...waitLines, yFmt: v => nf(v) });
    charts[2].set({ series: two(doiH), ...xr, vlines: nowV, ...stockBands, yMin: 0, tipY: v => nf(v, 2) + ' hari' });
    charts[3].set({ series: [{ name: 'Tanpa protokol', short: 'Tanpa', color: SERIES.orange, pts: dd(full.b), dots: true }, { name: 'Dengan protokol', short: 'Dengan', color: SERIES.blue, pts: dd(full.p), dots: true }].concat(ST.scenario === 'bali' ? [{ name: 'Data Bali', short: 'Data', color: SERIES.aqua, pts: E.BALI.sold.map((v, i) => [i + 1.5, v / E.BALI.dNormal * 100]), dash: [4, 3] }] : []), ...xr, vlines: nowV, hlines: [{ y: 116, color: STAGE_COL[2], label: '+16%' }], yFmt: v => nf(v), tipY: v => nf(v) + '%' });
    return;
  }
  setCharts('live', [{ t: 'Ketahanan stok', s: 'hari · garis = ambang slide 9' }, { t: 'Antrean', s: 'maks per jam, kendaraan' }, { t: 'Waktu tunggu', s: 'menit · garis 10/30/60' }]);
  charts[0].set({ series: [{ name: 'Ketahanan stok', color: SERIES.blue, pts: hourSeries(s, doiH) }], ...xr, yMin: 0, ...stockBands, ribbons: s.policy === 'protocol' ? [{ label: 'Tahap', items: stageRibbon(s, 'ver') }] : [{ label: 'Setara', items: stageRibbon(s, 'det') }], tipY: v => nf(v, 2) + ' hari' });
  charts[1].set({ series: [{ name: 'Antrean', color: SERIES.orange, pts: hourSeries(s, qMaxH) }], ...xr, yFmt: v => nf(v), yInt: true, minTop: 20 });
  charts[2].set({ series: [{ name: 'Waktu tunggu', color: SERIES.aqua, pts: hourSeries(s, waitH) }], ...xr, ...waitLines, yFmt: v => nf(v), yInt: true });
}

// ---------- perbandingan penuh (lari deterministik sampai akhir skenario)
let fullTimer = 0, fullBusy = false;
function scheduleFull() { clearTimeout(fullTimer); full = null; chartsDirty = true; lastSide = ''; fullTimer = setTimeout(computeFull, 60); }
function computeFull() {
  if (!sim) return; fullBusy = true;
  const run = pol => runPol(cfg, pol);
  const t0 = performance.now(); const b = run('baseline'), p = run('protocol');
  full = { b, p, sb: b.summary(), sp: p.summary(), ms: performance.now() - t0 };
  fullBusy = false; chartsDirty = true; lastSide = ''; updCharts(true);
}
const METRICS = [
  ['Antrean maks', s => s.qMax, v => nf(v) + ' kend.', -1],
  ['Waktu tunggu maks (rata-rata per jam)', s => s.waitMaxHourly, v => v >= 60 ? nf(v / 60, 1) + ' jam' : nf(v) + ' mnt', -1],
  ['Ketahanan stok terendah', s => s.doiMin, v => nf(v, 2) + ' hari', 1],
  ['Kendaraan terlayani', s => s.served, v => nf(v), 1],
  ['Batal antre / berbalik', s => s.abandoned, v => nf(v), -1],
  ['Dialihkan ke SPBU penyangga (K2)', s => s.redirected, v => nf(v), 0],
  ['Durasi stok habis', s => s.stockoutH, v => nf(v, 1) + ' jam', -1],
  ['Hari pada tahap Krisis+', s => s.crisisDays, v => nf(v, 1) + ' hari', -1],
  ['Kenaikan penjualan puncak', s => s.peakSales * 100, v => (v >= 0 ? '+' : '') + nf(v) + '%', -1],
  ['Respons pertama', s => s.firstResponseT, v => v == null ? 'tidak ada' : stamp(v), 0],
  ['Pembatasan berlaku', s => s.restrictT, v => v == null ? 'tidak berlaku' : stamp(v), 0],
  ['Pulih ke Normal', s => s.recoveryT, v => v == null ? 'belum' : stamp(v), 0],
  ['Jam kerja berturut-turut maks', s => s.crewMax, v => nf(v, 1) + ' jam', -1],
  ['Jam tunggu konsumen (kendaraan-jam)', s => s.waitHoursTotal, v => nf(v), -1],
  ['Jam-orang operator Pertamina (K6)', s => s.pertOpsHours * cfg.pertOpsCrew, v => nf(v), 0],
];
function cmpTable(sb, sp) {
  return `<table><thead><tr><th>Ukuran (lari penuh, seed ${cfg.seed})</th><th class="r">Tanpa protokol</th><th class="r">Dengan protokol</th></tr></thead><tbody>` + METRICS.map(([n, f, fmt, dir]) => {
    const a = f(sb), b = f(sp); let mark = ''; if (dir && a != null && b != null && isFinite(a) && isFinite(b) && Math.abs(a - b) > 1e-6) mark = (dir < 0 ? b < a : b > a) ? ' <span class="vs data">lebih baik</span>' : ' <span class="vs tgt">lebih buruk</span>';
    return `<tr><td>${n}</td><td class="r">${fmt(a)}</td><td class="r">${fmt(b)}${mark}</td></tr>`;
  }).join('') + '</tbody></table>';
}

// ---------- opportunity loss (coach 7 Dec): consumer waiting hours x value of time
// Value of time from Bali UMP 2026 (Rp3,207,459/month, Kepgub Bali 1011/03-M/HK/2025) / 173 hours (PP 35/2021 hourly divisor).
const UMP_BALI_2026 = 3207459, WAGE_H = UMP_BALI_2026 / 173;
const VOT = [['Konservatif', 0.5, '0,5 × upah minimum per jam'], ['Moderat', 1, '1 × upah minimum per jam'], ['Optimistis', 1.5, '1,5 × (lebih dari satu orang per kendaraan)']];
function fmtRp(v) { const a = Math.abs(v), sg = v < 0 ? '−' : ''; return a >= 1e12 ? `${sg}Rp${nf(a / 1e12, 2)} triliun` : a >= 1e9 ? `${sg}Rp${nf(a / 1e9, 1)} miliar` : a >= 1e6 ? `${sg}Rp${nf(a / 1e6, 1)} juta` : `${sg}Rp${nf(a)}`; }
function regionScale() { return ST.scenario === 'bali' ? E.BALI.dNormal / cfg.normalKL : 1; }
function oppHTML(sb, sp) {
  const k = regionScale(), wb = sb.waitHoursTotal * k, wp = sp.waitHoursTotal * k, opsH = sp.pertOpsHours * cfg.pertOpsCrew * k;
  const unit = ST.scenario === 'bali' ? `wilayah Bali (×${nf(k)} SPBU setara: ${nf(E.BALI.dNormal)} ÷ ${cfg.normalKL} KL/hari)` : 'per SPBU representatif';
  const rows = VOT.map(([n, m, d]) => { const r = WAGE_H * m; return `<tr><td>${n}<br><span class="note">${d} = ${fmtRp(r)}/jam</span></td><td class="r">${fmtRp(wb * r)}</td><td class="r">${fmtRp(wp * r)}</td><td class="r"><b>${fmtRp((wb - wp) * r)}</b></td></tr>`; }).join('');
  return `<table><thead><tr><th>Opportunity loss konsumen</th><th class="r">Tanpa protokol</th><th class="r">Dengan protokol</th><th class="r">Manfaat</th></tr></thead><tbody>`
    + `<tr><td>Jam tunggu (kendaraan-jam), ${unit}</td><td class="r">${nf(wb)}</td><td class="r">${nf(wp)}</td><td class="r">${nf(wb - wp)}</td></tr>${rows}`
    + `<tr><td>Biaya operator Pertamina (K6), upah minimum</td><td class="r">—</td><td class="r">${fmtRp(opsH * WAGE_H)}</td><td class="r"></td></tr></tbody></table>`
    + `<p class="note">Rumus: (jam tunggu kendaraan yang dilayani + jam tunggu kendaraan yang batal antre) × nilai waktu. Nilai waktu dari UMP Bali 2026 ${fmtRp(UMP_BALI_2026)}/bulan ÷ 173 jam = ${fmtRp(WAGE_H)}/jam. Perjalanan yang berbalik tanpa antre tidak dihitung, jadi angka ini cenderung rendah. ${ST.scenario === 'bali' ? 'Skala wilayah menganggap semua SPBU Bali berperilaku seperti SPBU representatif (asumsi). ' : ''}Biaya operator Pertamina = jam aktif K6 × ${cfg.pertOpsCrew} operator × upah minimum per jam (belum termasuk lembur, transport, akomodasi). Hasil model, bukan data; skenario ${esc(E.SCENARIOS[ST.scenario].short)}, seed ${cfg.seed}${cfg.panicK.media ? ', pemberitaan ' + nf(cfg.panicK.media, 1) : ''}.</p>`;
}

// ---------- KPI (empat kolom: baseline historis, target usulan, hasil simulasi, status validasi)
function kpiRows() {
  const sb = full?.sb, sp = full?.sp; const fx = (s, f) => s ? f(s) : '…';
  return [
    ['Hasil', 'Waktu tunggu konsumen saat krisis', '4–8 jam (S)', '≤ 60 menit', fx(sp, s => METRICS[1][2](s.waitMaxHourly)) + ' <span class="note">(tanpa: ' + fx(sb, s => METRICS[1][2](s.waitMaxHourly)) + ')</span>', 'sim'],
    ['Hasil', 'Lama krisis (Krisis → Normal)', '13 hari (S)', '≤ 7 hari', fx(sp, s => nf(s.crisisDays, 1) + ' hari') + ' <span class="note">(tanpa: ' + fx(sb, s => nf(s.crisisDays, 1)) + ')</span>', 'sim'],
    ['Hasil', 'Kenaikan penjualan puncak', '+35% (D)', '≤ +16%', fx(sp, s => METRICS[8][2](s.peakSales * 100)) + ' <span class="note">(tanpa: ' + fx(sb, s => METRICS[8][2](s.peakSales * 100)) + ')</span>', 'sim'],
    ['Proses', 'Waktu dari sinyal sampai tahap dinyatakan', 'Tidak ada tahap', '≤ 2 jam', fx(sp, s => s.signalToStageMin == null ? 'tidak ada sinyal' : nf(s.signalToStageMin) + ' mnt'), 'sim'],
    ['Proses', 'Krisis sampai usulan ke Pemda', 'Tidak tercatat (pembatasan ±6 hari, S)', '≤ 24 jam', fx(sp, s => s.krisisToProposalH == null ? 'tidak ada usulan' : nf(s.krisisToProposalH, 1) + ' jam'), 'sim'],
    ['Proses', 'Kesepakatan awal dengan Pemda sejak tahap Normal', 'Tidak ada', 'Wilayah pilot', cfg.pemdaAgreement ? 'diasumsikan ada (masukan)' : 'tidak ada (masukan)', 'input'],
    ['Proses', 'Tindakan kartu aksi tepat waktu', 'Tidak ada kartu', '≥ 80%', fx(sp, s => s.cardsOnTime == null ? 'tidak ada kartu terpicu' : nf(s.cardsOnTime * 100) + '% dari ' + s.cardsDue), 'sim'],
    ['Proses', 'SPBU dengan daftar operator cadangan', 'Tidak ada', '100% wilayah pilot', cfg.backupList ? 'diasumsikan tersedia (masukan)' : 'tidak tersedia (masukan)', 'input'],
  ];
}
function kpiCompact() {
  return `<table class="kpi"><thead><tr><th>KPI · baseline Bali</th><th>Target</th><th>Hasil model</th></tr></thead><tbody>` + kpiRows().map(r => `<tr><td>${r[1]}<br><span class="note">${r[2]}</span></td><td><span class="vs tgt">${r[3]}</span></td><td>${r[4]}${r[5] === 'input' ? ' <span class="vs na">masukan</span>' : ''}</td></tr>`).join('') + `</tbody></table><p class="note">Status validasi: semua hasil = keluaran model, belum divalidasi lapangan. Tabel lengkap empat kolom: tombol KPI di atas.</p>`;
}
function kpiHTML() {
  const V = { sim: '<span class="vs sim">Hasil model · belum divalidasi lapangan</span>', input: '<span class="vs na">Masukan asumsi, bukan hasil</span>' };
  return `<table class="kpi"><thead><tr><th>KPI</th><th>Baseline historis (Bali)</th><th>Target usulan</th><th>Hasil simulasi (dengan protokol)</th><th>Status validasi</th></tr></thead><tbody>`
    + kpiRows().map(r => `<tr><td><span class="note">${r[0]}</span><br>${r[1]}</td><td>${r[2]}</td><td><span class="vs tgt">${r[3]}</span></td><td>${r[4]}</td><td>${V[r[5]]}</td></tr>`).join('')
    + `</tbody></table><p class="note">Baseline dan target dari slide 6 dan 12 (D = data internal, S = sumber sekunder). Pembatasan diputuskan Pemda; yang dijanjikan protokol adalah usulan ≤ 24 jam setelah Krisis. Hasil simulasi berasal dari lari penuh skenario ${esc(E.SCENARIOS[ST.scenario].short)} dengan seed ${cfg.seed}${cfg.panicK.media ? ' dan uji stres pemberitaan ' + nf(cfg.panicK.media, 1) : ''}; target tidak pernah dipakai sebagai hasil. Model SPBU representatif belum dikalibrasi dengan data per jam, sehingga hasil hanya ilustrasi mekanisme.</p>`;
}

// ---------- BCP (dokumen pendukung)
const DRA = [['SPBU-001', 'Pasokan ke SPBU berkurang atau terlambat', 20, 9], ['SPBU-002', 'Lonjakan pembelian (panic buying)', 20, 9], ['SPBU-007', 'Informasi stok simpang siur', 16, 6], ['SPBU-008', 'Pembatasan pembelian terlambat', 15, 8], ['SPBU-003', 'Pembelian tidak wajar (jeriken)', 12, 6], ['SPBU-004', 'Operator lelah, SPBU menolak 24 jam', 12, 4], ['SPBU-006', 'Armada mobil tangki tidak cukup', 12, 6], ['SPBU-005', 'SPBU tidak sanggup menebus BBM', 9, 4]];
const BIA = [['Penerimaan BBM di SPBU', 'RP-01', 24, 20, 'stok'], ['Penjualan dan pelayanan', 'RP-02', 24, 20, 'layanan'], ['Informasi publik', 'RP-03', 24, 20, 'info'], ['Koordinasi Pemda, aparat', 'RP-03*', 48, 20, 'pemda']];
const riskCol = v => v >= 16 ? '#dc3c3d' : v >= 12 ? '#f18a59' : v >= 6 ? '#fbb315' : '#0aac23';
function bcpTimers(s) {
  // lama gangguan berjalan per proses, dari keadaan engine (jam); terpisah dari durasi krisis wilayah
  const hs = s.hours; const runLen = pred => { let n = 0; for (let i = hs.length - 1; i >= 0 && pred(hs[i]); i--) n++; return n; };
  return { stok: runLen(h => h.out > 0), layanan: runLen(h => (h.waitN ? h.waitSum / h.waitN : 0) > 60 || h.out > 30), info: runLen(h => (h.lv?.[3] ?? 0) >= 2), pemda: s.policy === 'protocol' ? runLen(h => h.ver >= 2) : runLen(h => h.det >= 2) };
}
function bcpHTML(s) {
  const tm = s ? bcpTimers(s) : {};
  return `<h3>Disruptive Risk Assessment (P × D)</h3><table><thead><tr><th>ID</th><th>Kejadian gangguan</th><th class="r">Inherent</th><th class="r">Residual</th></tr></thead><tbody>${DRA.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="r"><span class="lv" style="background:${riskCol(r[2])}">${r[2]}</span></td><td class="r"><span class="lv" style="background:${riskCol(r[3])}">${r[3]}</span></td></tr>`).join('')}</tbody></table>
  <p class="note">Skala merah ≥ 16, oranye 12–15, kuning 6–11, hijau ≤ 5. Sumber: dokumen BCP SPBU Retail Bali (draf 24 Nov 2026) (D); skor usulan tim, perlu dinilai bersama SBM.</p>
  <h3>Business Impact Analysis dan Recovery Procedure</h3><table><thead><tr><th>Proses bisnis penting</th><th>RP</th><th class="r">MTPD</th><th class="r">RTO</th><th class="r">Gangguan berjalan (model)</th></tr></thead><tbody>${BIA.map(r => { const h = tm[r[4]] ?? 0; const col = h >= r[2] ? '#dc3c3d' : h >= r[3] ? '#f18a59' : h > 0 ? '#fbb315' : '#0aac23'; return `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="r">${r[2]} jam</td><td class="r">${r[3]} jam</td><td class="r"><span class="lv" style="background:${col}">${s ? nf(h) + ' jam' : '—'}</span></td></tr>`; }).join('')}</tbody></table>
  <p class="note">RTO dan MTPD adalah target pemulihan per proses (dokumen BCP SPBU), bukan durasi krisis wilayah. Kolom terakhir menghitung lama gangguan beruntun per proses di SPBU simulasi: stok habis (RP-01), tunggu &gt; 60 menit atau stok habis (RP-02), indikator 3 ≥ Krisis (RP-03), tahap Krisis+ (koordinasi). *Dokumen BCP menulis RP-03 untuk dua proses; dicatat di Catatan audit, tidak diubah.</p>
  <p class="note">Isi tiap RP (dokumen BCP SPBU): proses kritikal, kejadian dan penyebab, delapan jenis sumber daya, langkah pemulihan dengan PIC dan waktu, total RTO. Penebusan BBM oleh SPBU dinilai tidak penting (dampak tertinggi 3).</p>`;
}

// ---------- panel samping per mode
let lastSide = '', sideTimer = 0, logN = -1;
function logHTML(s, n = 60) { return `<div class="log" id="logBox">${s.log.slice(-n).reverse().map(l => `<div class="${l.kind}"><time>${stamp(l.t)}</time><b>${esc(l.who)}</b> · ${esc(l.msg)}</div>`).join('') || '<div class="note">Belum ada catatan.</div>'}</div>`; }
function cardsHTML(s, onlyActive) {
  const now = s.t; const stCol = { selesai: '#0aac23', aktif: '#fbb315', 'menunggu syarat': '#f18a59', 'menunggu Pemda': '#f18a59', ditolak: '#dc3c3d', 'terhambat (prasyarat)': '#dc3c3d', menunggu: '#4b5d78', siap: '#0aac23', 'tidak siap': '#dc3c3d' };
  const list = s.cards.filter(k => !onlyActive || ['aktif', 'menunggu syarat', 'menunggu Pemda', 'terhambat (prasyarat)'].includes(k.status) || (k.status === 'selesai' && now - (k.done ?? -1e9) < 360));
  if (!list.length) return '<p class="note">Belum ada kartu aktif. Kartu terpicu saat tahap diverifikasi SBM.</p>';
  return list.map(k => {
    const due = k.due != null ? k.due - now : null; const late = k.status === 'selesai' ? k.late : (due != null && due < 0);
    const timer = k.status === 'aktif' && due != null ? (due >= 0 ? `sisa ${fmtDur(due)}` : `<span style="color:var(--badInk)">lewat ${fmtDur(-due)}</span>`) : k.status === 'selesai' ? `selesai ${stamp(k.done)}${k.late ? ` · terlambat ${fmtDur(k.done - k.due)}` : ''}${k.manual ? ' · manual' : ''}` : '';
    const need = k.need ? ` · prasyarat: ${({ altSupply: 'terminal alternatif', bufferSPBU: 'SPBU penyangga', backupList: 'pool operator', approval: 'keputusan Pemda' })[k.need]} ${k.need === 'approval' ? '' : (s.cfg[k.need] ? '✓' : '✗')}` : '';
    const col = stCol[k.status] || '#4b5d78';
    return `<div class="card" style="border-left-color:${STAGE_COL[k.st]}"><div class="h"><b>${k.id} · ${esc(k.t)}</b><span class="st" style="color:${col}">${esc(k.status)}${late && k.status !== 'selesai' ? ' · terlambat' : ''}</span></div><div class="m">PIC ${esc(k.pic)} · batas ${k.dl ? '≤ ' + fmtDur(k.dl) : k.cond ? `saat syarat terpenuhi (24 jam tanpa rotasi ≥ ${s.cfg.pertOpsDays} hari, atau antrean ≥ ${s.cfg.pertOpsQueue} selama ${s.cfg.pertOpsQueueH} jam)` : k.st ? 'mengikuti Pemda' : 'harian'} · ind. ${esc(k.ind)}${need} · biaya: ${esc(k.cost || '—')}</div><div class="m">Efek di model: ${esc(k.eff)}${k.trig != null ? ` · picu ${stamp(k.trig)}` : ''}${timer ? ' · ' + timer : ''}</div>${k.status === 'aktif' || k.status === 'menunggu syarat' || k.status === 'menunggu' && k.st > 0 && s.policy === 'protocol' && s.stage.ver >= k.st ? `<button class="sbtn" data-card="${k.id}" type="button">Jalankan sekarang</button>` : ''}</div>`;
  }).join('');
}
function fmtDur(m) { m = Math.max(0, Math.round(m)); return m >= 60 ? `${Math.floor(m / 60)} j ${m % 60} m` : `${m} m`; }
function pemdaHTML(s) {
  const P = s.pemda, k = (on, n, t) => `<div class="${on ? 'on' : ''}"><b>${n}</b>${t}</div>`;
  return `<div class="flow">${k(P.informed != null, 'Info awal', P.informed != null ? stamp(P.informed) : '≤ 12 jam (W4)')}${k(P.proposal != null, 'Usulan', P.proposal != null ? stamp(P.proposal) : '≤ 24 jam (K4)')}${k(P.decision != null, 'Keputusan', P.decision != null ? (P.approved ? 'disetujui ' : 'ditolak ') + stamp(P.decision) : `jeda ${s.cfg.approveManual ? 'manual' : (P.informed != null ? s.cfg.approvalH : s.cfg.approvalNoInfoH) + ' jam'}`)}${k(P.effective != null, 'Berlaku', P.effective != null ? stamp(P.effective) : '06.00 setelah keputusan')}${k(P.lifted != null, 'Dicabut', P.lifted != null ? stamp(P.lifted) : '3 hari Normal')}</div>`;
}
function ladderHTML(s) {
  const L = [['Normal', 'Pengawas SPBU', 'Harian', 'PKD 0'], ['Waspada', 'SBM', 'Lapor SAM ≤ 30 mnt', 'PKD 0'], ['Krisis', 'SAM', 'Lapor EGM ≤ 30 mnt', 'PKD 1'], ['Darurat', 'EGM Regional', 'Lapor Pusat ≤ 60 mnt', 'PKD 2']];
  const cur = s.policy === 'protocol' ? s.stage.ver : s.stage.det;
  return `<div class="ladder">${L.map((l, i) => `<div class="${i === cur ? 'on' : ''}" style="${i === cur ? `background:${STAGE_COL[i]}` : `border-color:${STAGE_COL[i]}55`}"><b>${l[0]}</b>${l[1]}<br>${l[2]} · ${l[3]}</div>`).join('')}</div>`;
}
function retroTimeline() {
  const r = E.replayBali(cfg.th[5]); const rr = r.rows.slice(3, 22);
  const mark = d => d === r.firstSignal ? 'S' : d === r.firstKrisis ? 'K' : d === r.proposal ? 'U' : d === r.darurat1 ? 'D' : d === r.liftDay ? 'C' : '';
  return `<div class="tl"><div class="h">Tanggal</div>${rr.map(x => `<div class="h">${x.day}</div>`).join('')}
  <div class="h">Kejadian nyata</div>${rr.map(x => `<div style="background:${x.day === 17 ? '#dc3c3d' : x.day > 17 ? 'var(--badBg)' : 'var(--cardLine)'};font-weight:800">${x.day === 17 ? 'P' : ''}</div>`).join('')}
  <div class="h">Dengan protokol</div>${rr.map(x => `<div style="background:${STAGE_COL[x.stage]};color:#07111f;font-weight:800" title="${esc(x.note)}">${mark(x.day)}</div>`).join('')}</div>
  <p class="note">S = sinyal pertama (Waspada), K = Krisis dan Pemda diberi tahu, U = usulan pembatasan sampai ke Pemda, D = Darurat, C = usulan cabut, P = pembatasan aktual 17 Okt. Uji retrospektif slide 11 dihitung ulang dari data stok dan BBM masuk seluruh SPBU Bali (D); kelompok A dan C mengikuti slide 11.</p>
  <table><thead><tr><th>Ukuran</th><th>Kejadian nyata</th><th>Dengan protokol</th></tr></thead><tbody>
  <tr><td>Sinyal pertama · Krisis dinyatakan</td><td>Tidak ada</td><td>${r.firstSignal} Okt (Waspada) · ${r.firstKrisis} Okt (Krisis)</td></tr>
  <tr><td>Pemda diberi tahu</td><td>Setelah panic buying</td><td>${r.informed} Okt</td></tr>
  <tr><td>Usulan pembatasan sampai ke Pemda</td><td>Tidak tercatat (pembatasan 17 Okt)</td><td>${r.proposal} Okt · ≤ 24 jam setelah Krisis</td></tr></tbody></table>
  <p class="note">Keputusan pembatasan berada di Pemda; yang dijanjikan protokol adalah usulan ≤ 24 jam. Uji ini memakai data yang juga dipakai menyusun ambang, sehingga belum merupakan validasi.</p>`;
}
// ---------- side panel: four fixed tabs in every mode (Atur · Kerangka · Indikator · Metrik)
const SIDE_TABS = [['atur', 'Atur'], ['kerangka', 'Kerangka'], ['indikator', 'Indikator'], ['metrik', 'Metrik']];
// earlier tab ids (scenes, links, tests) → [new tab, section to open]
const TAB_ALIAS = { ringkas: ['atur'], param: ['atur'], lingkar: ['kerangka', 'loop'], data: ['metrik', 'data'], respons: ['kerangka'], alur: ['kerangka'], kartu: ['kerangka', 'kartu'], ind: ['indikator'], log: ['metrik', 'log'], banding: ['metrik', 'cmp', 'opp'], kpi: ['metrik', 'kpi', 'opp'], bcp: ['metrik', 'bcp'], tanya: ['metrik', 'tanya'], analisis: ['metrik', 'sweep'] };
function renderTabs() { const cur = ST.tab; $('#sideTabs').innerHTML = SIDE_TABS.map(([id, n]) => `<button role="tab" type="button" data-tab="${id}" aria-selected="${cur === id}">${n}</button>`).join(''); }
function setTab(id) { const a = TAB_ALIAS[id]; if (a) { id = a[0]; a.slice(1).forEach(x => ST.open.add(x)); } if (!SIDE_TABS.some(t => t[0] === id)) return; ST.tab = id; if (id === 'metrik' && (ST.open.has('cmp') || ST.open.has('kpi')) && !full && !fullBusy) scheduleFull(); renderTabs(); lastSide = ''; updSide(true); $('#sideBody').scrollTop = 0; }
const PIPE = [['Data masuk', 'ATG, QR/EDC, laporan SPBU'], ['Baca 7 indikator', 'A · B · C vs ambang'], ['SBM verifikasi', '≤ 30 menit'], ['Tetapkan tahap', 'naik cepat'], ['Kartu aksi', '≤ 2–24 jam'], ['Komunikasi & turun', 'turun pelan 24 jam']];
function pipeStep(s) { const st = s.stage; if (st.pending) return 2; if (s.cards.some(k => k.status === 'aktif')) return 4; if (st.lastBelow != null && st.ver > 0) return 5; if (st.ver > 0) return 4; return 1; }
function pipeHTML(s) { const a = pipeStep(s); return `<div class="pipe">${PIPE.map((p, i) => `<div class="${i === a ? 'on' : i < a ? 'done' : ''}"><b>${i + 1}</b>${p[0]}<br><span class="note" style="margin:0">${p[1]}</span></div>`).join('')}</div>`; }
// collapsible section; the open state survives re-renders; a function body is only built while open
function sec(id, title, body, badge = '') { const on = ST.open.has(id); return `<details class="sec" data-sec="${id}"${on ? ' open' : ''}><summary>${title}${badge ? ` <span class="badge">${badge}</span>` : ''}</summary><div class="secB">${typeof body === 'function' ? (on ? body() : '') : body}</div></details>`; }
const infoBtn = (id, label) => `<button class="info" type="button" data-info="${id}" aria-expanded="${ST.info.has(id)}" aria-label="Penjelasan ${esc(label)}">i</button>`;
const hint = (id, txt) => ST.info.has(id) ? `<p class="hint">${txt}</p>` : '';

// ----- Atur: scenario, policy, presets, variables in four groups
const DEF = (() => { const c = E.defaultConfig(); c.panicK = { media: 0.8 }; return c; })();
const VGROUPS = [['perilaku', 'Permintaan & perilaku'], ['pasokan', 'Pasokan'], ['layanan', 'Layanan SPBU'], ['aturan', 'Aturan protokol'], ['model', 'Data & model']];
// [id, group, label, get, set, min, max, step, decimals, explanation, format]
const VARS = [
  ['media', 'perilaku', 'Tekanan pemberitaan', c => c.panicK.media, (c, v) => { c.panicK.media = v; ST.stress = v; }, 0, 1.5, 0.1, 1, 'Seberapa kuat berita dan media sosial mendorong orang membeli lebih awal. 0 = hasil kalibrasi data penjualan Bali; nilai lain adalah uji stres.'],
  ['sens', 'perilaku', 'Sensitivitas panik', c => c.panicSens, (c, v) => c.panicSens = v, 0.3, 2, 0.1, 1, 'Seberapa cepat konsumen panik saat melihat antrean atau stok kosong. 1 = perilaku bawaan model.'],
  ['comm', 'perilaku', 'Efektivitas pesan resmi', c => c.commEff, (c, v) => c.commEff = v, 0, 1, 0.1, 1, 'Seberapa besar info resmi (papan stok, kanal resmi) meredam panik. 0 = tidak dipercaya, 1 = sangat dipercaya.'],
  ['dem', 'perilaku', 'Pengali kedatangan', c => c.demandScale ?? 1, (c, v) => c.demandScale = v, 0.6, 2, 0.05, 2, 'Mengalikan jumlah kendaraan yang datang per jam. 1,20 = 20% lebih ramai dari normal.'],
  ['vol', 'perilaku', 'Volume beli saat panik (× normal)', c => c.panicVolRatio, (c, v) => c.panicVolRatio = v, 1, 4, 0.1, 1, 'Berapa kali lipat liter per transaksi saat panik dibanding pembelian normal.'],
  ['sup', 'pasokan', 'Pengali pasokan (non-historis)', c => c.supplyScale ?? 1, (c, v) => c.supplyScale = v, 0.4, 2, 0.05, 2, 'Mengalikan kiriman BBM. Berlaku di skenario Makassar dan fiktif; skenario Bali memakai data kiriman asli.'],
  ['lt', 'pasokan', 'Lead time kiriman (hari)', c => c.leadTimeDays, (c, v) => { c.leadTimeDays = v; if (c.thFromLT) Object.assign(c.th[5], E.stockThresholds(v)); }, 0.3, 1.5, 0.05, 2, 'Jarak waktu dari pemesanan sampai BBM tiba di SPBU. Bila ambang mengikuti rumus lead time, ambang stok ikut berubah.'],
  ['term', 'pasokan', 'Ambang sinyal stok terminal (hari)', c => c.th[5].term ?? 3, (c, v) => c.th[5].term = v, 1, 5, 0.5, 1, 'Bila proyeksi stok terminal (data S&D) turun di bawah nilai ini, indikator 5 memberi sinyal Waspada lebih awal.'],
  ['svc', 'layanan', 'Pengali waktu layanan', c => c.svcScale ?? 1, (c, v) => c.svcScale = v, 0.5, 1.5, 0.05, 2, '0,60 berarti tiap kendaraan dilayani 40% lebih cepat, sehingga kapasitas per jam naik.'],
  ['pos', 'layanan', 'Nozzle terpasang', c => c.positions, (c, v) => c.positions = Math.round(v), 4, 8, 1, 0, 'Jumlah posisi pengisian di SPBU (bawaan 8: empat pulau, dua sisi).'],
  ['off', 'layanan', 'Nozzle aktif di luar jam sibuk', c => c.offPeakActive, (c, v) => c.offPeakActive = Math.round(v), 2, 8, 1, 0, 'Nozzle yang diawaki di luar jam sibuk; pada jam sibuk semua nozzle aktif.'],
  ['thw', 'aturan', 'Ambang stok Waspada (hari)', c => c.th[5].w, (c, v) => c.th[5].w = v, 0.4, 1.2, 0.01, 2, 'Ketahanan stok di bawah nilai ini (indikator 5) memicu Waspada: pemantauan ketat, biaya rendah.'],
  ['thk', 'aturan', 'Ambang stok Krisis (hari)', c => c.th[5].k, (c, v) => c.th[5].k = v, 0.3, 1.0, 0.01, 2, 'Di bawah nilai ini memicu Krisis. Pada data Bali titik terendah 0,53 hari, jadi ambang 0,5 membuat Krisis lolos.'],
  ['ver', 'aturan', 'Batas verifikasi SBM (menit)', c => c.verifyMin, (c, v) => c.verifyMin = Math.round(v), 5, 60, 5, 0, 'Waktu paling lama bagi SBM untuk memverifikasi tahap; lewat batas, tahap ditetapkan otomatis.'],
  ['appr', 'aturan', 'Jeda persetujuan Pemda (jam)', c => c.approvalH, (c, v) => c.approvalH = Math.round(v), 0, 96, 6, 0, 'Waktu dari usulan pembatasan sampai keputusan Pemda. Protokol menjanjikan usulan ≤ 24 jam; keputusan tetap di Pemda.'],
  ['comp', 'aturan', 'Kepatuhan kartu tepat waktu', c => c.compliance, (c, v) => c.compliance = v, 0.3, 1, 0.05, 2, 'Peluang kartu aksi dijalankan sebelum batas waktunya. 1 = selalu tepat waktu.'],
  ['k6d', 'aturan', 'K6: operator Pertamina setelah N hari tanpa rotasi', c => c.pertOpsDays, (c, v) => c.pertOpsDays = v, 1, 7, 0.5, 1, 'Setelah SPBU buka 24 jam tanpa rotasi selama N hari, Pertamina menurunkan operator (kartu K6).'],
  ['k6q', 'aturan', 'K6: antrean pemicu (kendaraan)', c => c.pertOpsQueue, (c, v) => c.pertOpsQueue = Math.round(v), 50, 400, 10, 0, 'Pemicu kedua K6: antrean setinggi ini bertahan 6 jam.'],
  ['seed', 'model', 'Seed acak', c => c.seed, (c, v) => c.seed = Math.round(v), 1, 99999, 1, 0, 'Seed yang sama memberi hasil acak yang sama, sehingga tanpa vs dengan protokol adil dibandingkan. Ubah untuk melihat variasi.', v => String(Math.round(v))],
];
// [key, group, label, explanation]; data toggles switch an indicator's source off (→ Unknown)
const TOGS = [
  ['altSupply', 'pasokan', 'Terminal lain siap kirim darurat (D1)', 'Bila tidak ada, kartu D1 (kiriman darurat dari terminal lain) terhambat.'],
  ['applyResid', 'pasokan', 'Penyesuaian selisih neraca data Bali', 'Menyelaraskan stok model dengan neraca harian Bali; selisih data dicatat di log.'],
  ['backupList', 'layanan', 'N2 · Pool operator lintas SPBU', 'Daftar operator cadangan. Tanpa ini SPBU yang buka 24 jam tidak bisa rotasi dan operator lelah.'],
  ['bufferSPBU', 'layanan', 'N3 · SPBU penyangga ditetapkan', 'Konsumen bisa dialihkan ke SPBU penyangga saat antrean panjang (kartu K2).'],
  ['pemdaAgreement', 'aturan', 'N4 · Kesepakatan awal dengan Pemda', 'Kesepakatan sejak tahap Normal mempercepat usulan dan keputusan pembatasan.'],
  ['approve', 'aturan', 'Pemda menyetujui usulan', 'Bila dimatikan, usulan pembatasan ditolak dan antrean harus ditangani tanpa pembatasan.'],
  ['thFromLT', 'aturan', 'Ambang stok mengikuti rumus lead time', 'Ambang Waspada dan Krisis dihitung dari lead time. Matikan untuk mengatur ambang secara manual.'],
];
const WDATA = [['qr', 'QR MyPertamina/EDC (ind. 1–2)'], ['social', 'Laporan SPBU + AI percakapan (ind. 3)'], ['txn', 'Transaksi per jam (ind. 4, 6)'], ['atg', 'ATG dan penerimaan BBM (ind. 5)'], ['terminal', 'Proyeksi stok terminal dari S&D (sinyal ind. 5)'], ['regional', 'Stok nol per SPBU di wilayah (ind. 7)']];
const PRESETS = [
  { id: 'normal', n: 'Normal', d: 'Perilaku terkalibrasi data Bali, tanpa uji stres pemberitaan.', set: c => { c.panicK.media = 0; } },
  { id: 'panik', n: 'Panik', d: 'Pemberitaan tinggi, konsumen cepat panik, beli 2,8× lebih banyak, pesan resmi lemah.', set: c => { c.panicK.media = 1.2; c.panicSens = 1.6; c.panicVolRatio = 2.8; c.commEff = 0.3; } },
  { id: 'pasokan', n: 'Pasokan terganggu', d: 'Lead time 1,2 hari, kiriman ×0,6 (skenario non-historis), tanpa terminal cadangan.', set: c => { c.leadTimeDays = 1.2; c.thFromLT = true; Object.assign(c.th[5], E.stockThresholds(1.2)); c.supplyScale = 0.6; c.altSupply = false; } },
];
const fmtV = (v, x) => v[10] ? v[10](x) : nf(x, v[8]);
const vChanged = v => Math.abs(v[3](cfg) - v[3](DEF)) > 1e-9;
const tChanged = k => !!cfg[k] !== !!DEF[k];
function markDirty(id) { ST.wDirty = true; if (id) ST.pend.add(id); ST.preset = null; const b = $('#wRun'); if (b) { b.classList.add('dirty'); b.textContent = `Terapkan ${ST.pend.size || ''} perubahan ▶`.replace('  ', ' '); } const p = $('#pendN'); if (p) p.textContent = `${ST.pend.size} perubahan belum diterapkan`; }
function varHTML(v) {
  const val = v[3](cfg), ch = vChanged(v);
  return `<div class="var${ch ? ' ch' : ''}"><div class="vh"><span>${ch ? '<i class="dot" title="Berbeda dari bawaan"></i>' : ''}${esc(v[2])}</span>${infoBtn(v[0], v[2])}<output>${fmtV(v, val)}</output></div><input type="range" data-v="${v[0]}" min="${v[5]}" max="${v[6]}" step="${v[7]}" value="${val}" aria-label="${esc(v[2])}">${hint(v[0], `${esc(v[9])} <span class="def">Bawaan ${fmtV(v, v[3](DEF))}.</span>`)}</div>`;
}
function togHTML([k, , n, d]) { return `<div class="tog${tChanged(k) ? ' ch' : ''}"><label><input type="checkbox" data-t="${k}" ${cfg[k] ? 'checked' : ''}> ${esc(n)}</label>${infoBtn('t-' + k, n)}${hint('t-' + k, `${esc(d)} <span class="def">Bawaan ${DEF[k] ? 'aktif' : 'mati'}.</span>`)}</div>`; }
function aturHTML(s) {
  const pol = ST.mode === 4 ? 'compare' : ST.mode === 3 ? 'protocol' : ST.mode === 2 ? 'baseline' : '';
  const seg = (attr, items, cur) => `<div class="seg" role="group">${items.map(([v, n, t]) => `<button type="button" ${attr}="${v}" aria-pressed="${cur === v}" title="${esc(t || n)}">${n}</button>`).join('')}</div>`;
  let h = `<h2>Atur simulasi</h2>`;
  h += `<div class="field"><span class="flab">Skenario</span><select id="selSc" class="sbtn">${Object.values(E.SCENARIOS).map(c => `<option value="${c.id}" ${c.id === ST.scenario ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div><p class="note keep">${esc(E.SCENARIOS[ST.scenario].note)}</p>`;
  h += `<div class="field"><span class="flab">Kebijakan</span>${seg('data-pol', [['baseline', 'Tanpa protokol', 'SPBU berjalan seperti kejadian nyata'], ['protocol', 'Dengan protokol', 'Tujuh indikator, verifikasi SBM, kartu aksi'], ['compare', 'Bandingkan', 'Dua lari dengan seed sama, berdampingan']], pol)}</div>`;
  if (ST.mode === 1) h += `<div class="callout"><b>Mode Replay data Bali</b>Data krisis 1–22 Okt diputar apa adanya. Pilih kebijakan di atas, preset, atau ubah variabel lalu Terapkan untuk mulai bereksperimen.</div>`;
  h += `<div class="field"><span class="flab">Preset</span>${seg('data-preset', PRESETS.map(p => [p.id, p.n, p.d]), ST.preset)}</div>`;
  h += `<p class="note keep">${ST.preset ? esc(PRESETS.find(p => p.id === ST.preset).d) : 'Preset mengisi beberapa variabel sekaligus dan langsung diterapkan. Ubahan manual menjadi pengaturan kustom.'}</p>`;
  for (const [g, gn] of VGROUPS) {
    if (g === 'model' && ST.simple) continue;
    const vs = VARS.filter(v => v[1] === g), ts = TOGS.filter(t => t[1] === g);
    const nch = vs.filter(vChanged).length + ts.filter(t => tChanged(t[0])).length + (g === 'model' ? WDATA.filter(([k]) => !cfg.data[k]).length : 0);
    let body = vs.map(varHTML).join('') + ts.map(togHTML).join('');
    if (g === 'model') body += `<h3>Ketersediaan data</h3><p class="note">Sumber yang dimatikan membuat indikatornya Unknown dan tidak ikut menetapkan tahap.</p>` + WDATA.map(([k, n]) => `<div class="tog${cfg.data[k] ? '' : ' ch'}"><label><input type="checkbox" data-d="${k}" ${cfg.data[k] ? 'checked' : ''}> ${n}</label></div>`).join('');
    h += sec('g-' + g, gn, body, nch ? `${nch} diubah` : '');
  }
  h += `<div class="applyBar"><span id="pendN" class="note">${ST.pend.size ? ST.pend.size + ' perubahan belum diterapkan' : 'Semua perubahan sudah diterapkan'}</span><div class="row"><button class="sbtn pri${ST.wDirty ? ' dirty' : ''}" id="wRun" type="button">${ST.wDirty ? `Terapkan ${ST.pend.size} perubahan ▶` : 'Terapkan ▶'}</button><button class="sbtn" id="wReset" type="button">Kembalikan bawaan</button></div></div>`;
  return h;
}
function applyCfg(msg) {
  ST.wDirty = false; ST.pend.clear();
  if (ST.mode === 1) setMode(2, true);
  rebuild({ policy: ST.mode === 2 ? 'baseline' : 'protocol', toT: sim.t, twinOn: ST.mode === 4 });
  if (ST.open.has('cmp') || ST.open.has('kpi')) scheduleFull();
  updAll(true); toast(msg || 'Diterapkan: simulasi dihitung ulang dari awal sampai jam sekarang.');
}
function setPolicy(p) { const m = { baseline: 2, protocol: 3, compare: 4 }[p]; if (m && m !== ST.mode) setMode(m); }

// ----- Kerangka: how the protocol works (or what happened, in Replay)
function loopHTML(s) { return `<p class="note">P = ${nf(s.P, 2)} · beli ${nf(s.freqMult(), 2)}× lebih sering · ${nf(s.volMult(), 2)}× lebih banyak · stok rumah tangga ${nf(s.H / 1000, 1)} KL</p><div class="row"><button class="sbtn" id="bLoop" type="button">${ST.loop ? 'Sembunyikan' : 'Tampilkan'} diagram lingkar di layar</button></div><p class="note">Antrean dan stok kosong menaikkan kecemasan, kecemasan menambah pembelian, pembelian memperpanjang antrean. Pesan resmi dan pembatasan memutus lingkar ini.</p>`; }
function kerangkaHTML(s) {
  let h = '';
  if (ST.mode === 1) {
    h += `<h2>Yang tercatat terjadi · Bali Okt 2026</h2><ul class="note" style="padding-left:18px;margin:4px 0">
      <li>4 Okt: BBM masuk 59% normal, belum terbaca sebagai tanda bahaya (D).</li><li>11 Okt: BBM masuk turun ke 49% normal; ketahanan stok 0,53 hari (D).</li><li>12–16 Okt: BBM masuk normal atau lebih (111–154%), tetapi penjualan naik hingga +35% sehingga stok tetap rendah (D).</li><li>Antrean 1–3 km, tunggu 4–8 jam; krisis 13 hari (S).</li><li>Respons ada tetapi mendadak: buka 24 jam tanpa persiapan, operator lelah, operator tambahan dari luar daerah (wawancara SBM, D).</li><li>Pembatasan terlambat karena belum ada kesepakatan dengan Pemda; gubernur bersedia setelah beberapa hari (VP Retail, D).</li><li>17 Okt: pembatasan pembelian berlaku; stok pulih (D).</li></ul>
      <div class="callout"><b>Akar masalah (slide 4)</b>Kekurangan pasokan hanya menjelaskan 11 Okt. Keputusan di SPBU tanpa pemicu terukur menjelaskan seluruh pembeda.</div>
      <h2>Kerangka yang diusulkan</h2>${pipeHTML(s)}${ladderHTML(s)}<p class="note">Pilih "Dengan protokol" di tab Atur untuk melihat kerangka ini bekerja pada data yang sama.</p>`;
    return h + sec('loop', 'Lingkar panic buying', () => loopHTML(s));
  }
  const st = s.stage;
  h += `<h2>Cara kerja protokol</h2>${pipeHTML(s)}${ladderHTML(s)}`;
  if (s.policy !== 'protocol') h += `<div class="callout"><b>Protokol tidak aktif di lari ini</b>Tahap di atas adalah kondisi setara hasil deteksi, tidak dinyatakan resmi dan tidak memicu kartu. Pilih "Dengan protokol" atau "Bandingkan" di tab Atur.</div>`;
  else {
    h += st.pending ? `<div class="callout" style="border-color:${STAGE_COL[st.pending.to]}"><b>Verifikasi SBM diperlukan: ${E.LEVELS[st.pending.to]}</b>${Math.round(s.t - st.pending.since)} dari ${cfg.verifyMin} menit. Tekan tombol oranye "Aksi" di bawah atau Y.</div>` : '';
    const act = s.cards.filter(k => k.status === 'aktif' || k.status === 'menunggu syarat' || k.status === 'menunggu Pemda');
    const justDone = s.cards.filter(k => k.status === 'selesai' && s.t - (k.done ?? -1e9) < 360).length;
    h += `<h3>Kartu berjalan (${act.length})${justDone ? ` · baru selesai (${justDone})` : ''}</h3>${act.length || justDone ? cardsHTML(s, true) : '<p class="note">Belum ada kartu berjalan. Kartu terpicu saat tahap diverifikasi SBM.</p>'}`;
    h += `<h3>Koordinasi Pemda</h3>${pemdaHTML(s)}<p class="note">Keputusan pembatasan ada di Pemda; protokol menjanjikan usulan ≤ 24 jam setelah Krisis.</p>`;
    h += `<label class="note" style="display:block;margin-top:8px"><input type="checkbox" id="cbManual" ${cfg.verifyMin >= 30 ? 'checked' : ''}> Verifikasi manual oleh operator (otomatis pada batas 30 menit)</label>`;
  }
  h += sec('kartu', 'Semua kartu aksi per tahap', () => `<p class="note">Pemicu, PIC, dan batas waktu dari slide 10. Kartu Normal adalah syarat kesiapan.</p>${cardsHTML(s, false)}`, `${E.CARDS.length} kartu`);
  h += sec('loop', 'Lingkar panic buying', () => loopHTML(s));
  return h;
}

// ----- Indikator
function indikatorHTML(s) {
  return `<h2>Tujuh indikator</h2><p class="note keep">Kelompok A membaca permintaan, B pasokan dan layanan, C dampak dan wilayah. Warna = tahap yang ditunjuk tiap indikator; tahap SPBU ditetapkan dari ketiga kelompok.</p>${groupsHTML(s)}${indHTML(s, ST.simple)}` + sec('rumus4', 'Cara hitung indikator 4 (beban layanan)', () => load4HTML(s));
}

// ----- Metrik: live numbers, then results and analyses on demand
function liveHTML(s) {
  const sm = s.summary(), doi = s.stockL / s.normalL, wait = s.ind.v6 ?? 0, lv5 = E.levelOf(cfg.th[5], doi);
  const m = (lab, val, sub, col) => `<div class="m"><small>${lab}</small><b class="num"${col ? ` style="color:${col}"` : ''}>${val}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
  const w = v => v >= 999 ? 'berhenti' : v >= 60 ? nf(v / 60, 1) + ' jam' : nf(v) + ' mnt';
  return `<div class="mgrid">${m('Ketahanan stok', nf(doi, 2) + ' hari', 'terendah ' + nf(sm.doiMin, 2), STAGE_COL[lv5])}${m('Antrean', nf(s.qLen()), 'maks ' + nf(sm.qMax))}${m('Waktu tunggu', w(wait), 'maks per jam ' + w(sm.waitMaxHourly))}${m('Terlayani', nf(sm.served), 'kendaraan')}${m('Batal antre', nf(sm.abandoned), 'kendaraan', sm.abandoned > 0 ? 'var(--badInk)' : '')}${m('Stok habis', nf(sm.stockoutH, 1) + ' jam', 'kumulatif', sm.stockoutH > 0 ? 'var(--badInk)' : '')}</div><p class="note keep">Sejak awal skenario sampai ${stamp(s.t)} · ${s.policy === 'protocol' ? 'dengan' : 'tanpa'} protokol.</p>`;
}
function metrikHTML(s) {
  let h = `<h2>Metrik sekarang</h2>${liveHTML(s)}`;
  if (ST.mode === 1) h += sec('data', 'Data harian Bali 1–22 Okt', () => { const rr = E.replayBali(cfg.th[5]).rows; const d = dayOf(s.t);
    return `<p class="note">Data seluruh SPBU Bali (slide 2, D). Kolom tahap = uji retrospektif bila protokol berlaku (slide 11). Klik baris untuk melompat ke tanggal itu.</p><table><thead><tr><th>Tgl</th><th class="r">Stok</th><th class="r">Masuk</th><th class="r">Terjual</th><th class="r">Hari</th><th>Tahap</th></tr></thead><tbody>${E.BALI.days.map((dd, i) => `<tr class="${dd === d ? 'cur' : ''}" data-day="${dd}" style="cursor:pointer"><td>${dd} Okt</td><td class="r">${nf(E.BALI.stock[i])}</td><td class="r" ${rr[i].sig ? 'style="color:var(--warnInk)"' : ''}>${nf(E.BALI.inflow[i])}</td><td class="r">${nf(E.BALI.sold[i])}</td><td class="r">${nf(E.BALI.stock[i] / E.BALI.dNormal, 2)}</td><td>${lvChip(rr[i].stage)}</td></tr>`).join('')}</tbody></table><p class="note">KL. Hari = stok ÷ 3.027 KL (penjualan normal 1–10 Okt). Angka kuning = BBM masuk &lt; 70% normal (sinyal Waspada).</p>`; }, '22 hari');
  if (ST.scenario === 'bali') h += sec('retro', 'Uji retrospektif data Bali', () => retroTimeline());
  h += sec('cmp', 'Tanpa vs dengan protokol (lari penuh)', () => full ? `<p class="note">Kondisi awal, gangguan, dan seed acak sama (${cfg.seed}). ${cfg.panicK.media ? `Uji stres pemberitaan ${nf(cfg.panicK.media, 1)} aktif.` : 'Tanpa uji stres (hasil kalibrasi).'}</p>${cmpTable(full.sb, full.sp)}${observations()}` : '<p class="note">Menghitung dua lari penuh…</p>', full ? 'siap' : '');
  h += sec('kpi', 'KPI protokol (slide 12)', () => full ? kpiCompact() + `<div class="row"><button class="sbtn" id="bKpiFull" type="button">Tabel lengkap empat kolom</button></div>` : '<p class="note">Menghitung…</p>');
  h += sec('opp', 'Opportunity loss (dirupiahkan)', () => full ? oppHTML(full.sb, full.sp) : '<p class="note">Menghitung…</p>');
  h += sec('tanya', 'Pertanyaan penilai (what-if)', () => `<p class="note">Klik satu pertanyaan. Simulator menyiapkan variabelnya, membuka mode Bandingkan (seed sama), dan melompat ke waktu yang relevan.</p>${WQ.map((w, i) => `<button class="qbtn" data-q="${i}" type="button">${esc(w.q)}</button>`).join('')}${wNote ? `<div class="callout"><b>Sedang dijalankan</b>${esc(wNote)}</div>` : ''}`, `${WQ.length}`);
  h += sec('robust', 'Uji ketahanan dan Monte Carlo', () => `<div class="row" style="margin:4px 0 8px"><select id="selStress" class="sbtn">${STRESS.map(x => `<option value="${x.v}" ${x.v === cfg.panicK.media ? 'selected' : ''}>Pemberitaan: ${x.n}</option>`).join('')}</select><button class="sbtn" id="bRobust" type="button">Uji ketahanan hasil</button><button class="sbtn" id="bMC" type="button">Monte Carlo 20 seed</button></div><div id="robust">${robustHTML}</div>`);
  if (!ST.simple) {
    h += sec('sweep', 'Sapuan parameter (model)', () => `<div class="row"><select id="swP" class="sbtn">${SWEEPS.map((x, i) => `<option value="${i}">${x.n}</option>`).join('')}</select><button class="sbtn" id="swRun" type="button">Jalankan sapuan</button><button class="sbtn" id="bMC2" type="button">Monte Carlo 20 seed</button></div><div id="sweepOut">${sweepHTML}</div>`);
    h += sec('sens', 'Sensitivitas ambang stok (data Bali)', () => sensTable());
  }
  h += sec('log', s.policy === 'protocol' ? 'Log audit protokol' : 'Log kejadian', () => logHTML(s, 120), `${s.log.length}`);
  h += sec('bcp', 'BCP SPBU (dokumen pendukung)', () => bcpHTML(s));
  return h;
}
function sideHTML() {
  const s = sim;
  switch (ST.tab) { case 'atur': return aturHTML(s); case 'kerangka': return kerangkaHTML(s); case 'indikator': return indikatorHTML(s); default: return metrikHTML(s); }
}
function updSide(force) {
  const now = performance.now(); if (!force && now - sideTimer < 400) return; sideTimer = now;
  const body = $('#sideBody'); const h = sideHTML(); if (h === lastSide) return;
  const a = document.activeElement; if (a && body.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'SELECT')) return;
  const sc = body.scrollTop; body.innerHTML = h; body.scrollTop = sc; lastSide = h;
}

// ---------- what-if
const WQ = [
  { q: 'Bagaimana jika stok aman tetapi beban layanan mencapai 100%?', sc: 'free', set: c => { c.demandScale = 1.75; c.supplyScale = 1.85; }, at: T(2, 6), note: 'Permintaan ×1,75 dan pasokan ×1,85: kelompok B naik lewat indikator 4 walau stok aman.' },
  { q: 'Bagaimana jika waktu tunggu mencapai 60 menit?', sc: 'free', set: c => { c.patienceMin = 90; }, acts: [{ t: T(2, 6), name: 'crew' }, { t: T(2, 7), name: 'surge' }], at: T(2, 6), note: 'Operator tinggal 3 selama 12 jam dan permintaan +30%; pelanggan bersedia menunggu hingga 90 menit. Indikator 6 (C) dan 4 (B, kapasitas turun) naik bersama.' },
  { q: 'Bagaimana jika Pemda menunda persetujuan pembatasan?', sc: 'bali', set: c => { c.approvalH = 72; c.panicK.media = 0.8; }, at: T(11, 4), note: 'Jeda persetujuan 72 jam (uji stres pemberitaan 0,8).' },
  { q: 'Bagaimana jika panic buying semakin meningkat?', sc: 'bali', set: c => { c.panicSens = 1.6; c.panicK.media = 1.2; c.panicVolRatio = 2.8; }, at: T(11, 4), note: 'Sensitivitas 1,6, pemberitaan 1,2, volume panik 2,8× normal.' },
  { q: 'Bagaimana jika operator cadangan tidak tersedia?', sc: 'bali', set: c => { c.backupList = false; c.panicK.media = 0.8; }, at: T(11, 4), note: 'Pool operator tidak ada: kartu D2 tetap membuka 24 jam tetapi tanpa rotasi, operator lelah.' },
  { q: 'Bagaimana jika lead time lebih panjang?', sc: 'bali', set: c => { c.leadTimeDays = 1.2; Object.assign(c.th[5], E.stockThresholds(1.2)); c.panicK.media = 0.8; }, at: T(10, 18), note: 'Lead time 1,2 hari: ambang dari rumus naik (Waspada ' + nf(E.stockThresholds(1.2).w, 2) + ', Krisis 1,2 hari); kiriman darurat lebih lambat.' },
  { q: 'Bagaimana jika ambang stok diturunkan menjadi 0,5 hari?', sc: 'bali', set: c => { c.th[5].k = 0.5; c.panicK.media = 0.8; }, at: T(11, 4), note: 'Ambang Krisis 0,5 hari. Pada data Bali (catatan slide 11) Krisis lolos karena titik terendah 0,53 hari.' },
  { q: 'Bagaimana jika jumlah nozzle efektif ditambah?', sc: 'bali', set: c => { c.offPeakActive = 8; c.panicK.media = 0.8; }, at: T(11, 4), note: 'Semua 8 nozzle aktif sepanjang jam buka (bukan 6 di luar jam sibuk).' },
  { q: 'Bagaimana jika waktu pelayanan dipercepat?', sc: 'bali', set: c => { c.svcScale = 0.6; c.panicK.media = 0.8; }, at: T(11, 4), note: 'Waktu layanan ×0,6 (mis. 2,5 → 1,5 menit; kapasitas +67%).' },
  { q: 'Bagaimana jika kasus terjadi di Makassar?', sc: 'makassar', set: () => { }, at: T(5, 12), note: 'Exploratory Scenario — Not Historical Validation.' },
  { q: 'Bagaimana jika kapal terlambat lalu muncul isu medsos (skenario fiktif)?', sc: 'fiktif', set: c => { c.panicK.media = 0.8; }, at: T(3, 6), note: 'Skenario fiktif rancangan kelompok: Hari 3 kapal terlambat 3 hari (sinyal terminal), Hari 7 isu medsos dan pemadaman listrik. Aksi pencegahan: koordinasi S&D (W5), RAE (K5).' },
  { q: 'Kapan Pertamina perlu menambah operator?', sc: 'makassar', set: c => { c.backupList = false; }, at: T(8, 6), note: 'Skenario Makassar eksploratif (kekurangan operator sejak Hari 6, pasokan cukup), tanpa pool operator lintas SPBU. Kartu K6 menurunkan operator Pertamina setelah SPBU buka 24 jam tanpa rotasi selama N hari (bawaan 2) atau antrean ≥ 150 kendaraan bertahan 6 jam. Sapuan nilai N ada di Metrik › Sapuan parameter (tampilan lengkap).' },
];
let wNote = '', sweepHTML = '';
// pengamatan otomatis dari hasil lari penuh (bukan teks tetap)
function observations() {
  const b = full.sb, p = full.sp, o = [], th = cfg.th[5];
  const w = v => v >= 60 ? nf(v / 60, 1) + ' jam' : nf(v) + ' menit';
  o.push(`Waktu tunggu maks: ${w(b.waitMaxHourly)} tanpa protokol, ${w(p.waitMaxHourly)} dengan protokol; target ≤ 60 menit ${p.waitMaxHourly <= 60 ? 'tercapai' : 'tidak tercapai'} di model.`);
  o.push(`Stok habis: ${nf(b.stockoutH, 1)} jam vs ${nf(p.stockoutH, 1)} jam.`);
  if (p.peakSales > 0.16) o.push(`Kenaikan penjualan puncak dengan protokol +${nf(p.peakSales * 100)}% (target ≤ +16% ${p.peakSales <= 0.16 ? 'tercapai' : 'tidak tercapai'}).${p.abandoned < b.abandoned && p.peakSales > b.peakSales ? ' Sebagian karena lebih banyak pelanggan terlayani (batal antre turun).' : ''}`);
  if (p.restrictT != null && p.doiMin >= th.w) o.push('Pembatasan Pemda terpicu walau ketahanan stok tidak pernah di bawah ambang Waspada: aturan Darurat lewat beban layanan mengaktifkan kartu D4. Bahan diskusi penyempurnaan syarat kartu D4.');
  if (p.restrictT == null && b.restrictT != null) o.push('Dengan protokol, tahap Darurat tidak tercapai sehingga pembatasan tidak diperlukan di model.');
  if (p.waitMaxHourly > b.waitMaxHourly * 1.05 || p.stockoutH > b.stockoutH + 1) o.push('Pada pengaturan ini protokol tidak lebih baik pada setidaknya satu ukuran utama.');
  return `<ul class="note" style="padding-left:18px;margin:6px 0">${o.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}
function sensTable() {
  const r = E.sensitivity();
  const w = cfg.th[5].w, k = cfg.th[5].k, tag = x => x.missed ? 'Krisis lolos (missed)' : Math.abs(x.th - w) < 0.005 ? 'Dipakai: Waspada (pemantauan ketat)' : Math.abs(x.th - k) < 0.005 ? 'Dipakai: Krisis' : Math.abs(x.th - 0.8) < 0.005 ? 'Titik pesan ulang (ROP 0,80)' : x.falseAlarm > 4 ? 'Hampir selalu menyala' : '';
  return `<table><thead><tr><th>Ambang stok</th><th>Terpicu pertama</th><th class="r">Hari Waspada sebelum krisis (1–10 Okt)</th><th class="r">Hari krisis tertangkap</th><th>Catatan</th></tr></thead><tbody>${r.map(x => `<tr><td>&lt; ${nf(x.th, 1)} hari</td><td>${x.first ? x.first + ' Okt' : 'Tidak terpicu'}</td><td class="r">${x.falseAlarm} hari</td><td class="r">${x.crisisHit} dari ${x.crisisDays}</td><td>${tag(x)}</td></tr>`).join('')}</tbody></table><p class="note">Dihitung ulang dari data stok harian Bali (D), hanya dari stok (tanpa sinyal BBM masuk). Menyala pada 1–10 Okt = peringatan sebelum krisis 11 Okt, dengan biaya murah bila tahap Waspada hanya berisi pemantauan ketat (masukan coach 7 Des). Hari krisis 11–16 Okt. Uji retrospektif pada data yang juga dipakai menyusun ambang, bukan validasi independen.</p>`;
}
const SWEEPS = [
  { n: 'Lead time (hari)', vals: [0.5, 0.7, 1.0, 1.3], set: (c, v) => { c.leadTimeDays = v; if (c.thFromLT) Object.assign(c.th[5], E.stockThresholds(v)); } },
  { n: 'Pengali waktu layanan', vals: [0.6, 0.8, 1.0, 1.2, 1.4], set: (c, v) => c.svcScale = v },
  { n: 'Pengali kedatangan', vals: [0.8, 1.0, 1.2, 1.4], set: (c, v) => c.demandScale = v },
  { n: 'Nozzle terpasang', vals: [4, 6, 8], set: (c, v) => c.positions = v },
  { n: 'Daftar operator cadangan', vals: [1, 0], set: (c, v) => c.backupList = !!v, fmt: v => v ? 'ada' : 'tidak ada' },
  { n: 'Sensitivitas panik', vals: [0.6, 1.0, 1.4, 1.8], set: (c, v) => c.panicSens = v },
  { n: 'Tekanan pemberitaan', vals: [0, 0.4, 0.8, 1.2], set: (c, v) => c.panicK.media = v },
  { n: 'Jeda persetujuan Pemda (jam)', vals: [6, 24, 48, 96], set: (c, v) => c.approvalH = v },
  { n: 'K6: operator Pertamina setelah 24 jam tanpa rotasi (hari) · Makassar, tanpa pool operator', sc: 'makassar', vals: [1, 2, 3, 5, 99], set: (c, v) => { c.backupList = false; c.pertOpsDays = v; c.pertOpsQueue = 1e9; }, fmt: v => v >= 99 ? 'tidak pernah' : nf(v) + ' hari',
    extra: [['Jam tunggu konsumen', s => nf(s.waitHoursTotal)], ['Batal antre', s => nf(s.abandoned)], ['Jam-orang operator Pertamina', s => nf(s.pertOpsHours * cfg.pertOpsCrew)]], note: 'Dijalankan pada skenario Makassar eksploratif, karena di sana tenaga (bukan stok) yang membatasi; di skenario Bali hasilnya hampir sama untuk semua N karena yang membatasi adalah pasokan. Pool operator lintas SPBU dimatikan dan pemicu antrean dinonaktifkan agar hanya pemicu hari yang diuji. Bandingkan manfaat dengan jam-orang operator yang ditanggung Pertamina.' },
];
function cloneCfg(c) { return JSON.parse(JSON.stringify(c)); }
function runSweep(i) {
  const sw = SWEEPS[i]; const out = $('#sweepOut'); const rows = []; let j = 0;
  const step = () => {
    if (j >= sw.vals.length) { sweepHTML = `<table><thead><tr><th>${esc(sw.n)}</th><th class="r">Tunggu maks (tanpa / dengan)</th><th class="r">Stok habis jam</th><th class="r">Hari Krisis+</th><th>Pembatasan</th>${(sw.extra || []).map(x => `<th class="r">${esc(x[0])} (dengan)</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table><p class="note">Skenario ${esc(E.SCENARIOS[sw.sc || ST.scenario].short)}, seed ${cfg.seed}; parameter lain mengikuti panel. ${sw.note ? esc(sw.note) + ' ' : ''}Hasil model, bukan validasi.</p>`; if (out) out.innerHTML = sweepHTML; lastSide = ''; return; }
    const v = sw.vals[j]; const c = cloneCfg(cfg); sw.set(c, v); const scn = sw.sc || ST.scenario;
    const run = pol => (scn === ST.scenario ? runPol(c, pol) : E.runFull(c, scn, pol)).summary();
    const b = run('baseline'), p = run('protocol');
    const w = s => s.waitMaxHourly >= 60 ? nf(s.waitMaxHourly / 60, 1) + ' j' : nf(s.waitMaxHourly) + ' m';
    rows.push(`<tr><td>${sw.fmt ? sw.fmt(v) : nf(v, 2)}</td><td class="r">${w(b)} / ${w(p)}</td><td class="r">${nf(b.stockoutH, 1)} / ${nf(p.stockoutH, 1)}</td><td class="r">${nf(b.crisisDays, 1)} / ${nf(p.crisisDays, 1)}</td><td>${b.restrictT != null ? stamp(b.restrictT) : '—'} / ${p.restrictT != null ? stamp(p.restrictT) : '—'}</td>${(sw.extra || []).map(x => `<td class="r">${x[1](p)}</td>`).join('')}</tr>`);
    if (out) out.innerHTML = `<p class="note">Menghitung ${j + 1} dari ${sw.vals.length}…</p>`; j++; setTimeout(step, 20);
  };
  step();
}
function runMC(target, n = 20) {
  const el = $(target); const res = { b: [], p: [] }; let i = 0;
  const step = () => {
    if (i >= n) {
      const q = (a, f, p) => E.quant(a.map(f), p);
      const rowsDef = [['Tunggu maks (mnt)', s => s.waitMaxHourly, 0], ['Stok habis (jam)', s => s.stockoutH, 1], ['Hari Krisis+', s => s.crisisDays, 1], ['Kenaikan penjualan puncak (%)', s => s.peakSales * 100, 0], ['Batal antre', s => s.abandoned, 0]];
      const better = res.p.filter((s, k) => s.waitMaxHourly <= res.b[k].waitMaxHourly).length;
      const html = `<table><thead><tr><th>Ukuran (p10 · p50 · p90)</th><th class="r">Tanpa protokol</th><th class="r">Dengan protokol</th></tr></thead><tbody>${rowsDef.map(([nm, f, d]) => `<tr><td>${nm}</td><td class="r">${[0.1, 0.5, 0.9].map(p => nf(q(res.b, f, p), d)).join(' · ')}</td><td class="r">${[0.1, 0.5, 0.9].map(p => nf(q(res.p, f, p), d)).join(' · ')}</td></tr>`).join('')}</tbody></table><p class="note">${n} seed (${cfg.seed} + k×7919). Protokol tidak lebih buruk pada tunggu maks di ${better} dari ${n} lari. Rentang menunjukkan ketidakpastian acak model, bukan ketidakpastian struktur model.</p>`;
      const e2 = $(target); if (e2) e2.innerHTML = html; if (target === '#robust') robustHTML = html; else sweepHTML = html; lastSide = ''; return;
    }
    const c = cloneCfg(cfg); c.seed = cfg.seed + i * 7919; res.b.push(runPol(c, 'baseline').summary()); res.p.push(runPol(c, 'protocol').summary());
    i++; const e2 = $(target); if (e2) e2.innerHTML = `<p class="note">Monte Carlo ${i} / ${n}…</p>`; setTimeout(step, 15);
  };
  if (el) el.innerHTML = '<p class="note">Memulai…</p>'; step();
}
let robustHTML = '';
function runRobust() {
  const el = $('#robust'); const rows = []; let i = 0;
  const step = () => {
    if (i >= STRESS.length) { robustHTML = `<table><thead><tr><th>Pemberitaan</th><th class="r">Tunggu maks (tanpa / dengan)</th><th class="r">Stok habis (jam)</th><th>Pembatasan</th></tr></thead><tbody>${rows.join('')}</tbody></table><p class="note">Kalibrasi pada penjualan harian Bali memilih bobot pemberitaan 0; nilai lain adalah uji stres. Kesimpulan yang hanya muncul pada satu pengaturan tidak boleh disajikan sebagai hasil pasti.</p>`; const e2 = $('#robust'); if (e2) e2.innerHTML = robustHTML; lastSide = ''; return; }
    const c = cloneCfg(cfg); c.panicK.media = STRESS[i].v; const b = runPol(c, 'baseline').summary(), p = runPol(c, 'protocol').summary();
    const w = s => s.waitMaxHourly >= 60 ? nf(s.waitMaxHourly / 60, 1) + ' j' : nf(s.waitMaxHourly) + ' m';
    rows.push(`<tr><td>${STRESS[i].n}</td><td class="r">${w(b)} / ${w(p)}</td><td class="r">${nf(b.stockoutH, 1)} / ${nf(p.stockoutH, 1)}</td><td>${b.restrictT != null ? stamp(b.restrictT) : '—'} / ${p.restrictT != null ? stamp(p.restrictT) : '—'}</td></tr>`);
    i++; if (el) el.innerHTML = `<p class="note">Menghitung ${i} / ${STRESS.length}…</p>`; setTimeout(step, 15);
  };
  step();
}

// ---------- adegan (storyboard 5 menit)
const SCENES = SCENE_DOCS;
function loadDur() { try { const j = JSON.parse(LS.get('btq.sim.dur') || 'null'); if (Array.isArray(j) && j.length === SCENES.length) j.forEach((d, i) => { if (d > 0) SCENES[i].dur = d; }); } catch (e) { /* abaikan */ } }
loadDur();
function goScene(i) {
  if (i >= SCENES.length) { toast('Demo selesai. Tekan ▶ Demo 5 menit untuk mengulang dari awal.'); return; }
  i = clamp(i, 0, SCENES.length - 1); const sc = SCENES[i]; ST.scene = i; ST.sceneT0 = performance.now(); if (i === 0 || !ST.demoT0) ST.demoT0 = performance.now();
  const fromT = sim ? sim.t : 0;
  actions = []; cfg = baseCfg(); cfg.panicK.media = sc.stress ?? 0.8; ST.stress = cfg.panicK.media; ST.wDirty = false; ST.pend.clear(); ST.preset = null;
  cfg.verifyMin = sc.manualVerify ? 30 : 20;
  closeDrawer(); closePops();
  setMode(sc.mode, true);
  const go = () => { rebuild({ scenario: sc.scenario, policy: sc.policy, toT: sc.at, twinOn: sc.mode === 4 }); ST.until = sc.until ?? null; setRate(sc.rate ?? 5); setRunning(!!sc.run); setCam(sc.cam); ST.loop = !!sc.loop; if (sc.tab) setTab(sc.tab); caption(sc); updAll(true); updBar(); };
  if (sc.fx === 'rewind') { setRunning(false); rewindFx(fromT, sc.at, go); } else go();
}
function caption(sc) { const c = $('#sceneCap'); if (!sc) { c.classList.remove('on'); return; } $('#capT').textContent = `Adegan ${SCENES.indexOf(sc) + 1} · ${sc.t}`; $('#capS').textContent = sc.cap; c.classList.add('on'); }
function rewindFx(from, to, done) {
  const fx = $('#fx'); fx.classList.add('on'); const t0 = performance.now(), D = 1700;
  const tick = () => { const k = Math.min(1, (performance.now() - t0) / D); const t = from + (to - from) * k; $('#fxT').textContent = `Memutar ulang ke ${stamp(t)} · gangguan dan seed yang sama, dengan protokol`; if (k < 1) requestAnimationFrame(tick); else { fx.classList.remove('on'); done(); } };
  tick();
}
const fmtS = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// bilah bawah: info adegan dan tombol aksi kontekstual
function nextAction(s) {
  if (!s) return null;
  if (s.policy === 'protocol') {
    const st = s.stage;
    if (st.pending) return { label: `Verifikasi SBM: ${E.LEVELS[st.pending.to]}`, key: 'Y', run: () => doAct('verify') };
    const P = s.pemda;
    if (P.proposal != null && P.decision == null && cfg.approveManual) return { label: 'Keputusan Pemda: setujui usulan', key: 'A', run: () => doAct('approve') };
    const act = s.cards.filter(k => k.status === 'aktif').sort((a, b) => (a.due ?? 1e18) - (b.due ?? 1e18));
    if (act.length) { const k = act[0]; const late = k.due != null && s.t > k.due; return { label: `${late ? 'Terlambat · ' : ''}Jalankan kartu ${k.id}: ${k.t}`, run: () => act0(k.id), soft: !late }; } // kartu berjalan sesuai jadwal model; menyala oranye hanya bila lewat batas
    return null;
  }
  if ((s.stage.det >= 2) && ST.mode !== 4) return { label: 'Putar ulang dengan protokol', key: 'R', run: () => rewind(), soft: true };
  return null;
}
function act0(id) { act('card', id, 'Kartu ' + id + ' dijalankan manual'); }
let actKey = '';
function updBar() {
  const b = $('#bAct'), a = nextAction(sim); const key = a ? a.label : '';
  if (key !== actKey) { actKey = key; b.textContent = a ? `${a.label}${a.key ? ' ⏎' : ''}` : 'Tidak ada aksi menunggu'; b.disabled = !a; b.classList.toggle('hot', !!a && !a.soft); b.title = a ? 'Aksi yang disarankan sekarang (Enter)' : 'Aksi akan muncul saat protokol meminta keputusan'; }
  if (ST.scene >= 0) {
    const sc = SCENES[ST.scene], e = (performance.now() - ST.sceneT0) / 1000, tot = (performance.now() - ST.demoT0) / 1000, plan = SCENES.reduce((x, y) => x + y.dur, 0);
    const col = e > sc.dur ? 'var(--badInk)' : e > sc.dur * 0.8 ? 'var(--warnInk)' : '';
    $('#scT').textContent = `Adegan ${ST.scene + 1}/${SCENES.length} · ${sc.t}`;
    const sp = $('#scS'); sp.textContent = `${fmtS(e)} / ${fmtS(sc.dur)} · total ${fmtS(tot)} / ${fmtS(plan)}`; sp.style.color = col;
    $('#bNext').textContent = ST.scene >= SCENES.length - 1 ? 'Selesai' : 'Lanjut ▶';
  } else { $('#scT').textContent = 'Bebas (bukan demo)'; const sp = $('#scS'); sp.textContent = 'Lanjut ▶ = mulai adegan 1'; sp.style.color = ''; $('#bNext').textContent = 'Lanjut ▶'; }
}

// ---------- mode, kecepatan, jalan
function setMode(m, fromScene) {
  if (m === 5) { ST.tab = 'metrik'; ST.open.add('tanya'); m = 4; } // What-if now lives in Metrik › Pertanyaan penilai
  const prev = ST.mode; ST.mode = m; $('#app').className = $('#app').className.replace(/\bm\d\b/g, '').trim() + ' m' + m;
  $$('#tabs button').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.m === m)));
  if (!fromScene) {
    ST.scene = -1; caption(null);
    const t = sim ? sim.t : T(11, 6);
    if (m === 1) rebuild({ scenario: 'bali', policy: 'baseline', toT: ST.scenario === 'bali' ? t : T(11, 6), twinOn: false });
    else if (m === 3) rebuild({ scenario: ST.scenario, policy: 'protocol', toT: t, twinOn: false });
    else if (m === 4) rebuild({ scenario: ST.scenario, policy: 'protocol', toT: t, twinOn: true });
    else if (m === 2) { if (prev === 4 || !sim || ST.policy !== 'baseline') rebuild({ scenario: ST.scenario, policy: 'baseline', toT: t, twinOn: false }); }
  }
  renderTabs(); chartsKey = ''; lastSide = ''; updAll(true);
}
function setRate(r) { ST.rate = r; const sel = $('#selRate'); if (sel) sel.value = String(r); }
function setRunning(on) { ST.running = on; const b = $('#bPlay'); if (b) { b.textContent = on ? '❚❚ Jeda' : '▶ Jalan'; b.classList.toggle('on', on); } }
function emergencyReset() { actions = []; cfg = baseCfg(); ST.wDirty = false; ST.scene = -1; ST.demoT0 = 0; ST.tab = 'atur'; ST.open = new Set(['g-perilaku']); ST.pend.clear(); ST.preset = null; caption(null); setRunning(false); closeDrawer(); closePops(); setMode(1, true); rebuild({ scenario: 'bali', policy: 'baseline', toT: T(1, 6), twinOn: false }); setRate(5); setCam('iso'); setView(V3 ? '3d' : '2d'); closeModal(); updBar(); toast('Reset darurat: kembali ke awal (1 Okt 06.00, Replay Bali).'); }
const ALABEL = { supply: 'Gangguan pasokan: separuh kiriman 24 jam ke depan batal', surge: 'Lonjakan permintaan +30% selama 12 jam', panic: 'Panic buying dipicu', stockout: 'Stok dipaksa habis (uji kondisi)', crew: 'Kekurangan operator 12 jam', verify: 'Verifikasi SBM', escalate: 'SBM menaikkan satu tahap', notify: 'Info awal ke Pemda', propose: 'Usulan pembatasan ke Pemda', approve: 'Pemda menyetujui (hipotetis)', reject: 'Pemda menolak (hipotetis)', restrict: 'Pembatasan diaktifkan manual (hipotetis)', backup: 'Operator cadangan dikerahkan', realloc: 'Alokasi ulang pasokan', lanes: 'Jalur motor dan mobil dipisah' };
function doAct(a) {
  if (a === 'escalate') return act('escalate', 'operator: alasan dicatat saat demo', ALABEL.escalate);
  if (a === 'verify' && !sim.stage.pending) return toast('Belum ada tahap yang menunggu verifikasi.');
  act(a, undefined, ALABEL[a]);
}
function rewind() {
  const sc = ST.scenario; const t0 = sc === 'bali' ? T(3, 22) : sc === 'fiktif' ? T(2, 22) : Math.max(0, (actions.filter(a => a.scope === 'shock').map(a => a.t).sort((a, b) => a - b)[0] ?? sim.t) - 120);
  const from = sim.t; ST.scene = -1; caption(null); setRunning(false); closeDrawer();
  rewindFx(from, t0, () => { setMode(4, true); rebuild({ scenario: sc, policy: 'protocol', toT: t0, twinOn: true }); setRunning(true); setRate(Math.max(ST.rate, 40)); renderTabs(); updAll(true); toast('Rewind: gangguan dan seed sama, kini dengan protokol; panel kecil = tanpa protokol.'); });
}
// ---------- laci kendali lengkap, menu, panduan
function drawerHTML() {
  const cards = E.CARDS.filter(k => k.st > 0);
  const g = (t, p, body) => `<div class="dg"><h3>${t}</h3><p>${p}</p><div class="row">${body}</div></div>`;
  const b = (a, n, k) => `<button class="sbtn" type="button" data-a="${a}">${n}${k ? `<kbd>${k}</kbd>` : ''}</button>`;
  return g('Jalannya simulasi', 'Kecepatan, mulai ulang skenario, atau putar ulang krisis dengan protokol.', `<select id="selRate2" class="sbtn" aria-label="Kecepatan">${RATES.map(r => `<option value="${r}" ${r === ST.rate ? 'selected' : ''}>${nf(r, r < 1 ? 1 : 0)} mnt/detik</option>`).join('')}</select><button class="sbtn" type="button" data-x="reset">Ulang skenario</button><button class="sbtn" type="button" data-x="rewind">⏪ Rewind krisis<kbd>R</kbd></button><button class="sbtn" type="button" data-x="compare">Bandingkan<kbd>B</kbd></button>`)
    + g('Tahap (SBM)', 'Verifikasi tahap yang terdeteksi, atau naikkan satu tahap dengan alasan tercatat.', b('verify', 'Verifikasi SBM', 'Y') + b('escalate', 'Naikkan satu tahap', 'E'))
    + g('Kartu aksi', 'Jalankan kartu lebih cepat dari jadwal model.', `<select id="selCard" class="sbtn" aria-label="Pilih kartu aksi">${cards.map(k => `<option value="${k.id}">${k.id} · ${esc(k.t)}</option>`).join('')}</select><button class="sbtn pri" type="button" data-x="card">Jalankan</button>`)
    + g('Pemda', 'Keputusan pembatasan ada di Pemda; tombol ini hipotetis untuk latihan.', b('notify', 'Info awal', 'I') + b('propose', 'Ajukan usulan', 'J') + b('approve', 'Setujui', 'A') + b('reject', 'Tolak', 'X') + `<select id="selApp" class="sbtn" aria-label="Jeda keputusan Pemda">${[0, 6, 12, 24, 48, 72, 96].map(v => `<option value="${v}" ${v === cfg.approvalH ? 'selected' : ''}>Jeda keputusan ${v} jam</option>`).join('')}</select>`)
    + g('Respons lapangan (manual)', 'Tindakan di luar kartu, berlaku di kedua kebijakan.', b('backup', 'Operator cadangan', 'Q') + b('realloc', 'Alokasi ulang pasokan', 'W') + b('lanes', 'Pisah jalur motor/mobil', 'Z') + b('restrict', 'Berlakukan pembatasan', 'L'))
    + g('Darurat saat presentasi', 'Kembali ke awal tanpa memuat ulang halaman.', `<button class="sbtn" type="button" data-x="emg" style="background:#8f1d22;border-color:#c22c33;color:#fff">Reset darurat<kbd>0 0</kbd></button><button class="sbtn" type="button" data-x="help">Daftar pintasan<kbd>H</kbd></button>`);
}
function openDrawer() { $('#drawerBody').innerHTML = drawerHTML(); $('#drawer').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false'); closePops(); }
function closeDrawer() { const d = $('#drawer'); if (!d) return; d.classList.remove('on'); d.setAttribute('aria-hidden', 'true'); }
function closePops() { $$('.pop').forEach(p => p.classList.remove('on')); $('#bMenu').setAttribute('aria-expanded', 'false'); $('#bGang').setAttribute('aria-expanded', 'false'); }
function togglePop(id, btn) { const p = $(id), on = !p.classList.contains('on'); closePops(); if (on) { p.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); p.querySelector('button')?.focus(); } }
function guideModal() {
  openModal('Panduan singkat', [{ t: 'Panduan', html: `<div class="guide">
    <div><i>1</i><span><b>Tekan "▶ Demo 5 menit"</b>Simulator menyiapkan adegan 1. Setelah itu cukup tekan <b>Lanjut ▶</b> (atau →) untuk adegan berikutnya. Setiap adegan mengatur sendiri tanggal, kamera, dan kecepatan.</span></div>
    <div><i>2</i><span><b>Ikuti tombol oranye "Aksi"</b>Saat protokol meminta keputusan (verifikasi SBM, kartu aksi), tombol di bilah bawah menyala oranye. Tekan tombol itu atau Enter.</span></div>
    <div><i>3</i><span><b>Sisanya ada di "⋯ Kendali" dan "⚡ Gangguan"</b>Gangguan pasokan, panic buying, tombol Pemda, respons lapangan, dan reset darurat tersimpan di sana supaya layar tetap bersih.</span></div>
    <div><i>4</i><span><b>Panel kanan: Atur · Kerangka · Indikator · Metrik</b>Atur memilih skenario, kebijakan, dan preset, lalu variabel per kelompok (tombol <b>i</b> menjelaskan tiap variabel). Kerangka menunjukkan alur protokol, Indikator tujuh indikator, Metrik angka sekarang serta hasil perbandingan. Empat tab ini sama di semua mode.</span></div></div>
    <p class="note">Tab di atas (Replay Bali, Tanpa protokol, Dengan protokol, Bandingkan) sama dengan pilihan Kebijakan di tab Atur. 3D/2D dan kamera ada di kanan atas visual.</p>
    <div class="row"><button class="sbtn go" type="button" id="gDemo">▶ Mulai demo 5 menit</button><button class="sbtn" type="button" id="gFree">Jelajahi sendiri</button></div>` , after: () => { $('#gDemo').onclick = () => { closeModal(); goScene(0); }; $('#gFree').onclick = closeModal; } }]);
  LS.set('btq.sim.guide2', '1');
}

// ---------- modal
function openModal(title, tabs, actsHtml) {
  $('#mtitle').textContent = title; $('#mact').innerHTML = actsHtml || ''; const mt = $('#mtabs'); mt.innerHTML = '';
  const show = i => { $$('button', mt).forEach((b, j) => b.setAttribute('aria-selected', String(i === j))); const t = tabs[i]; $('#mbody').innerHTML = typeof t.html === 'function' ? t.html() : t.html; $('#mbody').scrollTop = 0; if (t.after) t.after(); $('#modal').dataset.tab = i; };
  if (tabs.length > 1) tabs.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t.t; b.onclick = () => show(i); mt.appendChild(b); });
  $('#modal').classList.add('on'); show(0); $('#mclose').focus();
}
function closeModal() { $('#modal').classList.remove('on'); }
let DL = null; (async () => { try { if (window.claude && typeof window.claude.use === 'function') DL = await window.claude.use('downloads'); } catch (e) { DL = null; } })();
async function save(filename, data) {
  if (!DL) { toast('Unduhan tidak tersedia di tampilan ini. Gunakan tombol Salin bila ada.'); return false; }
  try { await DL.save({ filename, data }); toast('Berkas ' + filename + ' disimpan.'); return true; }
  catch (e) { const c = e && e.code; toast(c === 'declined' ? 'Penyimpanan dibatalkan.' : c === 'rate_limited' ? 'Tunggu sebentar, lalu coba lagi.' : c === 'host_unavailable' ? 'Aplikasi ini tidak bisa menyimpan berkas; buka di peramban.' : 'Berkas tidak dapat disimpan di sini.'); return false; }
}
function ymd() { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
function exportJSON() {
  const pick = s => s && { policy: s.policy, summary: s.summary(), days: s.dayStats, log: s.log, cards: s.cardArchive.concat(s.cards), pemda: s.pemdaHist.concat([s.pemda]) };
  const o = { app: 'beyond-the-queue-crisis-lab', version: 1, label: 'Prototipe Akademik ALP Kelompok 9 — Bukan Sistem Operasional Resmi Pertamina', created: new Date().toString(), scenario: ST.scenario, config: cfg, actions, live: pick(sim), comparison: full ? { baseline: pick(full.b), protocol: pick(full.p) } : null };
  return save(`btq-hasil-${ST.scenario}-${ymd()}.json`, JSON.stringify(o, null, 1));
}
function exportCSV() {
  const runs = full ? [['tanpa_protokol', full.b], ['dengan_protokol', full.p]] : [[sim.policy, sim]];
  const head = 'kebijakan,jam_ke,hari,jam,kedatangan,dilayani,terjual_L,batal,antrean_maks,tunggu_rata_mnt,stok_L,ketahanan_hari,tahap_terdeteksi,tahap_ditetapkan,ind1,ind2,ind3,ind4,ind5,ind6,ind7,P_persepsi,pembatasan';
  const lines = [head];
  for (const [n, s] of runs) s.hours.forEach((h, i) => { const iv = h.ind || {}; lines.push([n, i, Math.floor(i / 24) + 1, i % 24, h.arr, h.served, h.sold.toFixed(1), h.aband, h.qMax, h.waitN ? (h.waitSum / h.waitN).toFixed(1) : '', (h.stockL || 0).toFixed(0), ((h.stockL || 0) / s.normalL).toFixed(3), h.det, h.ver, ...[1, 2, 3, 4, 5, 6, 7].map(k => iv['v' + k] != null ? (+iv['v' + k]).toFixed(3) : ''), (h.P || 0).toFixed(3), h.restrict ? 1 : 0].join(',')); });
  return save(`btq-per-jam-${ST.scenario}-${ymd()}.csv`, lines.join('\n'));
}
async function screenshot() {
  let blob = null;
  if (ST.view === '3d' && V3) blob = await V3.shot(lastS); else blob = await new Promise(r => $('#cv2d').toBlob(r, 'image/png'));
  if (!blob) return toast('Tangkapan layar gagal.');
  const sc = ST.scene >= 0 ? `adegan${ST.scene + 1}-` : ''; return save(`btq-${sc}${ST.scenario}-${stamp(sim.t).replace(/[ .]/g, '')}.png`, blob);
}
async function saveStandalone() { try { const r = await fetch('standalone.html'); if (!r.ok) throw 0; const t = await r.text(); return save('beyond-the-queue-mandiri.html', t); } catch (e) { toast('Berkas mandiri tidak dapat dimuat.'); } }
function docsModal(start = 0) {
  const tabs = DOCS.map(d => ({ t: d.t, html: () => md2html(typeof d.md === 'function' ? d.md({ SCENES, cfg, E }) : d.md) + (d.id === 'cue' ? durEditor() : ''), after: d.id === 'cue' ? bindDur : null }));
  openModal('Paket pendukung simulasi', tabs, '<button class="sbtn" id="dlDoc" type="button">Unduh bagian ini (.md)</button><button class="sbtn" id="dlJson" type="button">Hasil (.json)</button><button class="sbtn" id="dlCsv" type="button">Per jam (.csv)</button><button class="sbtn" id="dlHtml" type="button">Versi mandiri (.html)</button>');
  $('#dlDoc').onclick = () => { const i = +($('#modal').dataset.tab || 0); const d = DOCS[i]; save(`btq-${d.id}.md`, typeof d.md === 'function' ? d.md({ SCENES, cfg, E }) : d.md); };
  $('#dlJson').onclick = exportJSON; $('#dlCsv').onclick = exportCSV; $('#dlHtml').onclick = saveStandalone;
  if (start) $$('#mtabs button')[start]?.click();
}
function durEditor() { return `<h2>Atur durasi adegan (detik)</h2><div class="row">${SCENES.map((s, i) => `<label class="note">${i + 1}. <input type="number" min="5" max="300" value="${s.dur}" data-dur="${i}" style="width:64px;height:32px;border-radius:7px;border:1px solid var(--line);background:var(--panel2);padding:0 6px"></label>`).join('')}</div><p class="note">Total: <b id="durTot">${fmtS(SCENES.reduce((a, s) => a + s.dur, 0))}</b>. Tersimpan di peramban ini; sesuaikan dengan rundown resmi.</p>`; }
function bindDur() { $$('[data-dur]').forEach(inp => inp.onchange = () => { SCENES[+inp.dataset.dur].dur = clamp(+inp.value || 30, 5, 300); LS.set('btq.sim.dur', JSON.stringify(SCENES.map(s => s.dur))); $('#durTot').textContent = fmtS(SCENES.reduce((a, s) => a + s.dur, 0)); }); }
// ---------- compact view and theme
// Compact view is the default: the same four side tabs, two charts, no technical notes or advanced analyses. The full view keeps everything.
function tabsFor() { return SIDE_TABS; }
function setSimple(on, quiet) {
  ST.simple = on; LS.set('btq.ui', on ? 'simple' : 'full'); $('#app').classList.toggle('simple', on);
  const mu = $('#mUi'); if (mu) mu.innerHTML = on ? 'Tampilan lengkap<small>Analisis lanjutan, grafik ketiga, catatan teknis</small>' : 'Tampilan ringkas<small>Empat tab yang sama, dua grafik, tanpa analisis lanjutan</small>';
  renderTabs(); chartsKey = ''; lastSide = ''; setTimeout(resize, 30); updAll(true);
  if (!quiet) toast(on ? 'Tampilan ringkas. Menu → Tampilan lengkap untuk analisis lanjutan.' : 'Tampilan lengkap: analisis lanjutan, grafik ketiga, dan catatan teknis.');
}
const THEME_TXT = { auto: 'otomatis', light: 'terang', dark: 'gelap' };
function isLight() {
  if (ST.theme === 'light') return true; if (ST.theme === 'dark') return false;
  const host = document.documentElement.getAttribute('data-theme'); if (host === 'light' || host === 'dark') return host === 'light';
  return matchMedia('(prefers-color-scheme: light)').matches;
}
function applyTheme() {
  const lt = isLight(); document.documentElement.classList.toggle('lt', lt); setChartTheme(lt);
  const mt = $('#mTheme'); if (mt) mt.innerHTML = `Tema: ${THEME_TXT[ST.theme]}<small>${ST.theme === 'auto' ? 'Ikuti perangkat · sekarang ' + (lt ? 'terang' : 'gelap') : 'Klik untuk ganti'}</small>`;
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = lt ? '#ffffff' : '#050d19';
  chartsKey = ''; updCharts(true);
}
function setTheme(t, quiet) { ST.theme = t; LS.set('btq.theme', t); applyTheme(); if (!quiet) toast('Tema ' + THEME_TXT[t] + (t === 'auto' ? ' (ikuti perangkat)' : '') + '.'); }
function cycleTheme() { setTheme({ auto: 'light', light: 'dark', dark: 'auto' }[ST.theme]); }
function flipTheme() { setTheme(isLight() ? 'dark' : 'light'); }

function helpHTML() {
  const K = [['Spasi', 'Jalan / jeda'], ['→ / ←', 'Adegan berikut / sebelumnya'], ['Enter', 'Jalankan tombol Aksi (oranye)'], ['1–4', 'Pindah mode (Replay, Tanpa, Dengan protokol, Bandingkan)'], ['+ / −', 'Kecepatan'], ['C', 'Kamera berikut'], ['V', '3D / 2D'], ['M', 'Buka/tutup ⋯ Kendali'], ['T', 'Mode presentasi'], ['N', 'Tema terang / gelap'], ['O', 'Tampilkan bilah kendali di mode presentasi'], ['F', 'Layar penuh'], ['G D U S K', 'Gangguan: pasokan, lonjakan, panic buying, stok habis, operator kurang'], ['Y E', 'Verifikasi SBM, naikkan tahap'], ['I J A X L', 'Info Pemda, ajukan usulan, setujui, tolak, pembatasan'], ['Q W Z', 'Operator cadangan, alokasi ulang, pisah jalur'], ['R', 'Rewind krisis'], ['B', 'Bandingkan'], ['P', 'Tangkapan layar'], ['0 0', 'Reset darurat (tekan 0 dua kali)'], ['H', 'Daftar pintasan'], ['Esc', 'Tutup jendela atau laci']];
  return `<table><tbody>${K.map(k => `<tr><td style="width:130px"><kbd>${k[0]}</kbd></td><td>${k[1]}</td></tr>`).join('')}</tbody></table>`;
}
function kpiModal() { if (!full) { clearTimeout(fullTimer); computeFull(); } openModal('KPI protokol: baseline, target, hasil, status', [{ t: 'KPI', html: () => kpiHTML() + `<h2>Manfaat dirupiahkan (opportunity loss)</h2>${oppHTML(full.sb, full.sp)}<h2>Perbandingan lengkap</h2>${cmpTable(full.sb, full.sp)}` }]); }

// ---------- ikat kejadian
function bind() {
  $$('#tabs button').forEach(b => b.onclick = () => setMode(+b.dataset.m));
  $('#bDemo').onclick = () => goScene(0);
  $('#bPres').onclick = togglePres; $('#opsTog').onclick = () => $('#app').classList.toggle('opsOn');
  $('#bMenu').onclick = e => { e.stopPropagation(); togglePop('#menuPop', $('#bMenu')); };
  $('#bTheme').onclick = flipTheme;
  $('#menuPop').onclick = e => { const b = e.target.closest('button'); if (!b) return; closePops(); ({ ui: () => setSimple(!ST.simple), theme: cycleTheme, pres: togglePres, guide: guideModal, kpi: kpiModal, bcp: () => openModal('BCP SPBU: DRA, BIA, prosedur pemulihan', [{ t: 'BCP', html: () => bcpHTML(sim) }]), docs: () => docsModal(0), shot: screenshot, fs: fullscreen, keys: () => openModal('Pintasan papan ketik', [{ t: 'Pintasan', html: helpHTML() }]), emg: emgPress })[b.dataset.menu]?.(); };
  $('#bGang').onclick = e => { e.stopPropagation(); togglePop('#gangPop', $('#bGang')); };
  $('#gangPop').onclick = e => { const b = e.target.closest('button'); if (!b) return; closePops(); doAct(b.dataset.a); };
  document.addEventListener('click', e => { if (!e.target.closest('.pop') && !e.target.closest('#bMenu') && !e.target.closest('#bGang')) closePops(); });
  $('#bMore').onclick = () => $('#drawer').classList.contains('on') ? closeDrawer() : openDrawer();
  $('#drawerClose').onclick = closeDrawer;
  $('#drawerBody').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a) return doAct(b.dataset.a);
    switch (b.dataset.x) {
      case 'reset': actions = []; rebuild({ toT: 0 }); setRunning(false); toast('Skenario diulang dari awal.'); break;
      case 'rewind': rewind(); break;
      case 'compare': closeDrawer(); setMode(4); break;
      case 'card': act0($('#selCard').value); break;
      case 'emg': emgPress(); break;
      case 'help': openModal('Pintasan papan ketik', [{ t: 'Pintasan', html: helpHTML() }]); break;
    }
  });
  $('#drawerBody').addEventListener('change', e => { if (e.target.id === 'selRate2') setRate(+e.target.value); if (e.target.id === 'selApp') { cfg.approvalH = +e.target.value; toast('Jeda keputusan Pemda: ' + cfg.approvalH + ' jam'); lastSide = ''; } });
  $('#selRate').innerHTML = RATES.map(r => `<option value="${r}">${nf(r, r < 1 ? 1 : 0)} mnt/detik</option>`).join(''); setRate(ST.rate);
  $('#selRate').onchange = e => setRate(+e.target.value);
  $('#bPlay').onclick = () => { if (sim.t >= endT()) rebuild({ toT: 0 }); setRunning(!ST.running); };
  $('#bPrev').onclick = () => goScene(ST.scene < 0 ? 0 : ST.scene - 1);
  $('#bNext').onclick = () => goScene(ST.scene + 1);
  $('#bAct').onclick = () => { const a = nextAction(sim); if (a) a.run(); actKey = ''; updBar(); };
  $('#bCharts').onclick = () => setChartsOn(!$('#dock').classList.contains('noCharts') ? false : true);
  $('#mclose').onclick = closeModal; $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  $('#camSel').innerHTML = CAMS.map((c, i) => `<option value="${c.id}">Kamera: ${c.n}</option>`).join('');
  $('#camSel').onchange = e => setCam(e.target.value);
  $('#bV3').onclick = () => setView('3d'); $('#bV2').onclick = () => setView('2d');
  $('#sideTabs').onclick = e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); };
  const side = $('#sideBody');
  side.addEventListener('click', e => {
    const b = e.target.closest('button, tr[data-day]'); if (!b) return;
    if (b.dataset.day) { const d = +b.dataset.day; rebuild({ scenario: 'bali', policy: 'baseline', toT: T(d, 7), twinOn: false }); setRunning(false); updAll(true); return; }
    if (b.dataset.card) return act0(b.dataset.card);
    if (b.dataset.q != null) return runQuestion(+b.dataset.q);
    if (b.dataset.info) { const k = b.dataset.info; if (ST.info.has(k)) ST.info.delete(k); else ST.info.add(k); lastSide = ''; return updSide(true); }
    if (b.dataset.pol) return setPolicy(b.dataset.pol);
    if (b.dataset.preset) { const p = PRESETS.find(x => x.id === b.dataset.preset); actions = []; ST.stress = 0.8; cfg = baseCfg(); p.set(cfg); ST.stress = cfg.panicK.media; ST.preset = p.id; return applyCfg(`Preset ${p.n} diterapkan: ${p.d}`); }
    switch (b.id) {
      case 'bLoop': ST.loop = !ST.loop; lastSide = ''; break;
      case 'bRobust': runRobust(); break;
      case 'bMC': runMC('#robust'); break;
      case 'bMC2': runMC('#sweepOut'); break;
      case 'swRun': runSweep(+$('#swP').value); break;
      case 'bKpiFull': kpiModal(); break;
      case 'wRun': applyCfg(); break;
      case 'wReset': ST.stress = 0.8; cfg = baseCfg(); ST.preset = null; applyCfg('Semua variabel kembali ke bawaan.'); break;
    }
  });
  side.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.v != null) { const v = VARS.find(x => x[0] === t.dataset.v); v[4](cfg, +t.value); const o = t.parentElement.querySelector('output'); if (o) o.textContent = fmtV(v, +t.value); markDirty(v[0]); }
  });
  side.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'selSc') { actions = []; if (ST.mode === 1 && t.value !== 'bali') setMode(2, true); rebuild({ scenario: t.value, policy: ST.mode === 2 || ST.mode === 1 ? 'baseline' : 'protocol', toT: t.value === 'bali' ? T(10, 6) : T(1, 6), twinOn: ST.mode === 4 }); updAll(true); toast('Skenario: ' + E.SCENARIOS[t.value].name); }
    if (t.id === 'selStress') { cfg.panicK.media = +t.value; ST.stress = +t.value; robustHTML = ''; rebuild({ toT: sim.t }); updAll(true); }
    if (t.id === 'cbManual') { cfg.verifyMin = t.checked ? 30 : 20; toast(t.checked ? 'Verifikasi manual: tekan tombol Aksi atau Y; otomatis pada batas 30 menit.' : 'Verifikasi otomatis setelah 20 menit.'); }
    if (t.dataset.t) { cfg[t.dataset.t] = t.checked; if (t.dataset.t === 'thFromLT' && t.checked) Object.assign(cfg.th[5], E.stockThresholds(cfg.leadTimeDays)); markDirty('t-' + t.dataset.t); }
    if (t.dataset.d) { cfg.data[t.dataset.d] = t.checked; markDirty('d-' + t.dataset.d); }
    if (t.dataset.v != null) { t.blur(); } // slider released: let the panel refresh its "diubah" marks
    lastSide = '';
  });
  // collapsible sections: remember which are open; the comparison is computed when first opened
  side.addEventListener('toggle', e => { const d = e.target; if (!d.matches || !d.matches('details.sec')) return; const id = d.dataset.sec; const was = ST.open.has(id); if (d.open) ST.open.add(id); else ST.open.delete(id); if (was === d.open) return; if (d.open && ['cmp', 'kpi', 'opp'].includes(id) && !full && !fullBusy) scheduleFull(); lastSide = ''; updSide(true); }, true);
  document.addEventListener('keydown', onKey);
  document.addEventListener('fullscreenchange', () => setTimeout(resize, 60));
  window.addEventListener('resize', resize);
}
function setChartsOn(on) { $('#dock').classList.toggle('noCharts', !on); $('#bCharts').setAttribute('aria-pressed', String(on)); $('#bCharts').textContent = on ? 'Grafik' : 'Grafik ▴'; LS.set('btq.sim.charts', on ? '1' : '0'); setTimeout(() => { resize(); chartsKey = ''; updCharts(true); }, 30); }
function applyWhatIf(scn, t) { rebuild({ scenario: scn, policy: 'protocol', toT: t, twinOn: false }); scheduleFull(); updAll(true); }
function runQuestion(i) {
  const w = WQ[i]; actions = []; cfg = baseCfg(); cfg.panicK.media = 0; w.set(cfg); ST.stress = cfg.panicK.media; ST.wDirty = false;
  (w.acts || []).forEach(a => actions.push({ t: a.t, name: a.name, arg: a.arg, scope: SHOCK.has(a.name) ? 'shock' : 'main', policy: a.pol || 'protocol' }));
  wNote = w.q + ' — ' + w.note;
  ST.scene = -1; caption(null); ST.preset = null; ST.pend.clear(); setMode(4, true); ST.tab = 'metrik'; ST.open.add('cmp'); ST.open.add('tanya'); renderTabs();
  rebuild({ scenario: w.sc, policy: 'protocol', toT: w.at, twinOn: true }); scheduleFull(); setRate(10); setRunning(true); updAll(true);
  toast('Pertanyaan dijalankan di mode Bandingkan; hasil di Metrik › Tanpa vs dengan protokol.');
}
let emgT = 0; function emgPress() { if (performance.now() - emgT < 2000) { emgT = 0; emergencyReset(); } else { emgT = performance.now(); toast('Tekan Reset darurat (atau 0) sekali lagi dalam 2 detik.'); } }
function onKey(e) {
  if (e.target.matches('input, select, textarea')) return; if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'Escape') { closeModal(); closeDrawer(); closePops(); return; }
  if ($('#modal').classList.contains('on') && k !== 'h' && k !== 'H') return;
  const map = { g: 'supply', d: 'surge', u: 'panic', s: 'stockout', k: 'crew', y: 'verify', e: 'escalate', i: 'notify', j: 'propose', a: 'approve', x: 'reject', l: 'restrict', q: 'backup', w: 'realloc', z: 'lanes' };
  const lk = k.toLowerCase();
  if (k === ' ') { if (e.target.closest('button')) return; e.preventDefault(); if (sim.t >= endT()) rebuild({ toT: 0 }); setRunning(!ST.running); }
  else if (k === 'Enter') { if (e.target.closest('button, a, [role=tab]')) return; const a = nextAction(sim); if (a) { e.preventDefault(); a.run(); actKey = ''; updBar(); } }
  else if (k === 'ArrowRight') { e.preventDefault(); goScene(ST.scene + 1); }
  else if (k === 'ArrowLeft') { e.preventDefault(); goScene(ST.scene < 0 ? 0 : ST.scene - 1); }
  else if ('1234'.includes(k)) setMode(+k);
  else if (k === '+' || k === '=') { const i = RATES.indexOf(ST.rate); setRate(RATES[Math.min(RATES.length - 1, i + 1)]); }
  else if (k === '-' || k === '_') { const i = RATES.indexOf(ST.rate); setRate(RATES[Math.max(0, i - 1)]); }
  else if (lk === 'c') { const i = CAMS.findIndex(c => c.id === ST.cam); setCam(CAMS[(i + 1) % CAMS.length].id); }
  else if (lk === 'v') setView(ST.view === '3d' ? '2d' : '3d');
  else if (lk === 'm') $('#drawer').classList.contains('on') ? closeDrawer() : openDrawer();
  else if (lk === 't') togglePres();
  else if (lk === 'n') flipTheme();
  else if (lk === 'o') $('#app').classList.toggle('opsOn');
  else if (lk === 'f') fullscreen();
  else if (lk === 'r') rewind();
  else if (lk === 'b') setMode(4);
  else if (lk === 'p') screenshot();
  else if (lk === 'h' || k === '?') openModal('Pintasan papan ketik', [{ t: 'Pintasan', html: helpHTML() }]);
  else if (k === '0') emgPress();
  else if (map[lk]) doAct(map[lk]);
}
function fullscreen() { const el = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => toast('Layar penuh tidak diizinkan di tampilan ini; gunakan F11 peramban.')); else toast('Layar penuh tidak didukung; gunakan F11.'); } catch (e) { toast('Layar penuh tidak diizinkan di tampilan ini.'); } }
function togglePres() { ST.pres = !ST.pres; $('#app').classList.toggle('pres', ST.pres); $('#bPres').textContent = ST.pres ? 'Keluar presentasi' : 'Presentasi'; chartsKey = ''; lastSide = ''; setTimeout(resize, 50); updAll(true); }
function resize() { if (V3) V3.resize(); charts.forEach(c => c.draw()); stageFit(); }
function stageFit() { const st = $('#stage'); if (!st || MOBILE) return; st.classList.toggle('short', st.clientHeight < 560); st.classList.toggle('narrow', st.clientWidth < 1150); }

// ---------- diagram lingkar panic buying
function loopSVG(s) {
  const a = s.outSum / 360 > 0.02 || s.qLen() > 40, b = s.P > 0.3, c = s.P > 0.3, d = s.stockL < 0.5 * s.normalL;
  const box = (hot, t) => `<div class="${hot ? 'hot' : ''}">${esc(t)}</div>`;
  return `<b style="font-size:13px">Lingkar panic buying (model)</b><div class="lp">${box(a, 'Kabar langka, stok kosong, antrean ' + nf(s.qLen()))}<span>→</span>${box(b, 'Persepsi kelangkaan P ' + nf(s.P, 2))}<span>↑</span><span></span><span>↓</span>${box(d, 'Stok ' + nf(s.stockL / s.normalL, 2) + ' hari; antrean memanjang')}<span>←</span>${box(c, 'Beli ' + nf(s.freqMult(), 1) + '× lebih sering, ' + nf(s.volMult(), 1) + '× lebih banyak')}</div><span class="note">FOMO: begitu antrean terlihat, yang tadinya tidak antre ikut antre (VP Retail). Pemutus: pesan resmi satu pintu, kuota QR, pembatasan Pemda, pasokan cepat.</span>`;
}

// ---------- bingkai
let lastS = null, lastFrame = performance.now(), hudT = 0, loopKey = '';
function buildS(s, vis) {
  const tod = (s.t % 1440) / 60; const night = tod < 5 ? 1 : tod < 6.5 ? 1 - (tod - 5) / 1.5 : tod < 17.5 ? 0 : tod < 19 ? (tod - 17.5) / 1.5 : 1; const dusk = tod > 16.5 && tod < 19 ? 1 - Math.abs(tod - 17.8) / 1.3 : 0;
  const rc = s.cfg.restrictCap;
  return { tod, vehicles: vis.vehicles, overflow: vis.overflow, qinfo: vis.qinfo, tankers: vis.tankers || tankerState(s), crew: crewState(s), region: regionState(s), lanes: s.flags.lanes, extraPts: s.flags.extraPts, aparat: s.flags.aparat, officialMsg: s.flags.officialMsg, restrict: s.flags.restrict, restrictTxt: `Motor ${rc.motor} L · Mobil ${rc.car} L / plat / hari`, out: s.stockL <= 0.5, doi: s.stockL / s.normalL, night, dusk };
}
function frame(now) {
  const raw = (now - lastFrame) / 1000; lastFrame = now;
  const dt = Math.min(0.1, raw), simDt = Math.min(0.5, raw); // simulated time keeps pace on slow devices; motion smoothing uses the short step
  if (sim) {
    if (ST.running) {
      let target = Math.min(endT(), sim.t + simDt * ST.rate);
      if (ST.until != null && target >= ST.until) { target = ST.until; ST.until = null; setRunning(false); }
      sim.advanceTo(target); if (twin) twin.advanceTo(target);
      if (sim.t >= endT()) { setRunning(false); toast('Skenario selesai. Tekan ▶ Jalan untuk mengulang.'); }
    }
    // adegan verifikasi manual: perlambat saat menunggu verifikasi agar operator sempat menekan Aksi
    if (ST.scene >= 0 && SCENES[ST.scene].manualVerify && sim.stage.pending) { if (ST.rate > 2) { ST.slowFrom = ST.rate; setRate(2); } }
    else if (ST.slowFrom) { setRate(ST.slowFrom); ST.slowFrom = 0; }
    const vis = tracker.update(sim, dt, ST.running ? ST.rate : 0); sim._vis = vis;
    const S = buildS(sim, vis); lastS = S;
    if (ST.view === '3d' && V3) { try { V3.render(S); } catch (e) { console.warn(e); drop3D('err'); } } else V2.render(S);
    if (twin && ST.mode === 4) { const v2 = tracker2.update(twin, dt, ST.running ? ST.rate : 0); VIN.render(buildS(twin, v2)); }
    if (now - hudT > 120) { hudT = now; updHUD(); updLabels(S); updBar(); }
    if (ST.loop) { const k = Math.round(now / 400); if (k !== loopKey) { loopKey = k; $('#loop').innerHTML = loopSVG(sim); } }
    $('#loop').classList.toggle('on', ST.loop);
    updCharts(); updSide();
  }
  requestAnimationFrame(frame);
}
function updAll(force) { if (!sim) return; chartsDirty = true; updHUD(); updCharts(force); updSide(force); }

// ---------- mulai
async function boot() {
  ST.theme = ['auto', 'light', 'dark'].includes(LS.get('btq.theme')) ? LS.get('btq.theme') : 'auto';
  ST.simple = PARAMS.has('full') ? false : LS.get('btq.ui') !== 'full'; $('#app').classList.toggle('simple', ST.simple);
  applyTheme();
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (ST.theme === 'auto') applyTheme(); });
  new MutationObserver(() => { if (ST.theme === 'auto') applyTheme(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  V2 = new View2D($('#cv2d'));
  VIN = new View2D($('#cvInset')); VIN.setCam({ cx: -34, cz: -2, w: 170 }, false); // wide enough to show the queue spilling onto the road
  bind(); setSimple(ST.simple, true);
  const stObs = new ResizeObserver(() => { stageFit(); if (V3) V3.resize(); }); stObs.observe($('#stage'));
  rebuild({ scenario: 'bali', policy: 'baseline', toT: T(1, 6), twinOn: false });
  setMode(1, true); setRate(5); setRunning(false);
  if (LS.get('btq.sim.charts') === '0' && !ST.simple) setChartsOn(false); // compact view always shows its two charts
  updAll(true); updBar();
  $('#boot').remove();
  requestAnimationFrame(frame);
  if (!LS.get('btq.sim.guide2') && !PARAMS.has('pres')) guideModal();
  ST.loading3d = true; setView('2d');
  const ok = await load3D(); ST.loading3d = false;
  setView(ok ? '3d' : '2d');
  if (!ok) toast(`3D tidak tersedia: ${FAILTXT[FAIL] || 'alasan tidak diketahui'}. Simulasi tetap berjalan di tampilan 2D dengan engine yang sama.`);
  if (PARAMS.has('pres')) togglePres();
  window.__btq = { ST, get lastS() { return lastS; }, get sim() { return sim; }, get twin() { return twin; }, get full() { return full; }, goScene, setMode, setTab, act, setView, setCam, rebuild, T, E, get cfg() { return cfg; }, emergencyReset, docsModal, runQuestion, rewind, SCENES, nextAction };
}
boot().catch(e => { console.error(e); const b = $('#boot'); if (b) b.innerHTML = '<div><b>Simulasi gagal dimuat</b>' + esc(e.message) + '</div>'; });
