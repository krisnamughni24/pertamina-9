/* =====================================================================
   BEYOND THE QUEUE — mesin simulasi (tanpa DOM; dipakai di peramban dan Node)
   Sumber: ALP9_Presentasi_Lengkap_Final.pptx (slide 3–24). Lihat ASUMSI.
   ===================================================================== */

// ---------- data historis Bali (slide 4, grafik: seluruh SPBU Bali, agregat harian)
export const BALI = {
  days: Array.from({ length: 22 }, (_, i) => i + 1),
  stock: [4355, 4113, 3820, 3061, 2701, 2679, 3174, 2686, 2821, 2585, 1613, 1756, 2032, 1654, 1881, 2040, 2757, 3631, 4613, 5734, 5656, 5631],
  inflow: [3217, 3128, 3281, 1785, 2808, 2725, 3647, 2838, 3752, 2853, 1471, 2992, 3991, 3321, 3889, 4631, 4545, 4521, 3990, 3842, 2641, 2807],
  sold: [3024, 3240, 3134, 2970, 2736, 2841, 3056, 3237, 2925, 3102, 2796, 2106, 3398, 3418, 3368, 4074, 3523, 3121, 2497, 2487, 2493, 2535],
  dNormal: 3027, inNormal: 3003, sigma: 163, LT: 0.7,
  // masukan kelompok A dan C untuk uji retrospektif (slide 20): A diasumsikan (tanda *), C dari berita (S) dan wawancara SBM (D)
  retroA: { 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1, 17: 0, 19: 0 },
  retroC: { 11: 0, 12: 1, 13: 3, 14: 3, 15: 3, 16: 3, 17: 1, 19: 0 },
  restrictActual: 17,
};
// selisih neraca data: stok(d) − [stok(d−1) + masuk(d) − terjual(d)] — data stok tidak menutup neraca (catatan audit)
BALI.resid = BALI.stock.map((s, i) => i === 0 ? 0 : s - (BALI.stock[i - 1] + BALI.inflow[i] - BALI.sold[i]));
export const LEVELS = ['Normal', 'Waspada', 'Krisis', 'Darurat'];
export const UNKNOWN = -1;

// ---------- ambang tujuh indikator (slide 13) — dapat diubah lewat panel
export function defaultThresholds() {
  return {
    1: { n: 'Volume per transaksi', unit: '% vs normal', w: 10, k: 25, d: 50, dir: 'up', grp: 'A', time: 'Leading', data: 'QR MyPertamina, EDC', basis: 'Asumsi' },
    2: { n: 'Frekuensi beli per kendaraan', unit: '× normal', w: 1.2, k: 1.5, d: 2, dir: 'up', grp: 'A', time: 'Leading', data: 'QR MyPertamina', basis: 'Asumsi' },
    3: { n: 'Laporan SPBU + cek AI percakapan publik', unit: '× normal', w: 2, k: 5, d: 10, dir: 'up', grp: 'A', time: 'Leading', data: 'Laporan SPBU; AI kata kunci milik SBM', basis: 'Asumsi' },
    4: { n: 'Beban layanan', unit: '% kapasitas', w: 70, k: 85, d: 100, dir: 'up', grp: 'B', time: 'Leading', data: 'Transaksi per jam, nozzle', basis: 'Teori antrean' },
    5: { n: 'Ketahanan stok + sinyal pasokan', unit: 'hari', w: 0.90, k: 0.70, d: 0.33, dir: 'down', grp: 'B', time: 'Leading', data: 'ATG, penerimaan BBM, proyeksi stok terminal (S&D)', basis: 'Rumus + data', inflow: 0.70, term: 3 },
    6: { n: 'Waktu tunggu', unit: 'menit', w: 10, k: 30, d: 60, dir: 'up', grp: 'C', time: 'Lagging', data: 'Hitungan pengawas', basis: "Little's Law" },
    7: { n: 'SPBU kosong atau tutup di wilayah', unit: '% SPBU', w: 5, k: 15, d: 30, dir: 'up', grp: 'C', time: 'Lagging', data: 'ATG stok nol, laporan SPBU', basis: 'Asumsi' },
  };
}
export function levelOf(th, v) {
  if (v == null || Number.isNaN(v)) return UNKNOWN;
  if (th.dir === 'down') return v < th.d ? 3 : v < th.k ? 2 : v < th.w ? 1 : 0;
  if (th.dir === 'gt') return v > th.d ? 3 : v > th.k ? 2 : v > th.w ? 1 : 0;
  return v >= th.d ? 3 : v >= th.k ? 2 : v >= th.w ? 1 : 0;
}
// kelompok A: berlaku bila minimal 2 dari 3 indikator sepakat (slide 16)
export function groupA(l1, l2, l3) {
  const k = [l1, l2, l3].filter(x => x !== UNKNOWN).sort((a, b) => b - a);
  return k.length < 2 ? UNKNOWN : k[1];
}
// kelompok B dan C: tingkat tertinggi dari indikatornya (ASUMSI agregasi; slide 16 menulis "indikator 4 atau 5")
export function groupMax(a, b) { const k = [a, b].filter(x => x !== UNKNOWN); return k.length ? Math.max(...k) : UNKNOWN; }
// aturan penetapan tahap (slide 12, 16)
export function detectStage(A, B, C) {
  const g = [A, B, C].map(x => x === UNKNOWN ? -1 : x);
  const [a, b, c] = g;
  if (b >= 3 || (b >= 2 && (a >= 3 || c >= 3))) return 3;
  if (b >= 2 || g.filter(x => x >= 2).length >= 2) return 2;
  if (g.some(x => x >= 1)) return 1;
  return 0;
}

// ---------- uji retrospektif harian (slide 20) dan sensitivitas (slide 21)
export function replayBali(th5 = { w: 0.90, k: 0.70, d: 0.33, inflow: 0.70 }) {
  // aturan tahap harian pada data stok dan BBM masuk seluruh SPBU Bali (slide 11): naik langsung, turun satu tahap per hari
  const D = BALI.dNormal, rows = []; let stage = 0, normalRun = 0, firstSignal = null, firstKrisis = null, informed = null, proposal = null, darurat1 = null, liftDay = null;
  const inf = th5.inflow ?? 0.70;
  for (let i = 0; i < 22; i++) {
    const day = i + 1, doi = BALI.stock[i] / D, inPct = BALI.inflow[i] / BALI.inNormal;
    const Bs = doi < th5.d ? 3 : doi < th5.k ? 2 : doi < th5.w ? 1 : 0, sig = inPct < inf;
    const B = Math.max(Bs, sig ? 1 : 0);
    const A = day <= 10 ? 0 : (BALI.retroA[day] ?? UNKNOWN);
    const C = day <= 10 ? 0 : (BALI.retroC[day] ?? UNKNOWN);
    const det = detectStage(A, B, C);
    const prev = stage; const note = [];
    if (det > stage) stage = det; else if (det < stage) { stage = stage - 1; note.push('Turun satu tahap'); }
    if (stage >= 1 && firstSignal == null) { firstSignal = day; note.push(sig && Bs === 0 ? `Sinyal pasokan: BBM masuk ${Math.round(inPct * 100)}% (< ${Math.round(inf * 100)}%) → Waspada; pantau ketat, cek kesiapan` : 'Waspada: sinyal pertama'); }
    if (stage >= 2 && firstKrisis == null) { firstKrisis = day; informed = day; note.push('Krisis: alokasi ulang, info resmi, Pemda diberi tahu'); }
    else if (firstKrisis != null && proposal == null && day >= firstKrisis + 1) { proposal = day; note.push('Usulan pembatasan ke Pemda (≤ 24 jam setelah Krisis)'); }
    if (stage === 3 && darurat1 == null) { darurat1 = day; note.push('Darurat: SPBU penyangga, operator pool, juru bicara'); }
    else if (stage === 3 && darurat1 != null && day > darurat1) note.push('Pembatasan mengikuti keputusan Pemda');
    normalRun = stage === 0 && firstKrisis != null ? normalRun + 1 : 0;
    if (normalRun === 3 && liftDay == null) { liftDay = day + 1; note.push('3 hari Normal → usulan cabut ' + (day + 1) + ' Okt'); }
    const unver = (A === UNKNOWN || C === UNKNOWN) && day > 10;
    rows.push({ day, doi, A, B, Bs, sig, C, det, stage, prev, note: note.join(' · '), unverified: unver, inPct, soldPct: BALI.sold[i] / D });
  }
  return { rows, firstSignal, firstKrisis, informed, proposal, darurat1, liftDay };
}
export function sensitivity(list = [0.9, 0.8, 0.7, 0.6, 0.5]) {
  const D = BALI.dNormal;
  return list.map(th => {
    const trig = BALI.stock.map((s, i) => s / D < th ? i + 1 : null).filter(Boolean);
    const fa = trig.filter(d => d <= 10), hit = trig.filter(d => d >= 11 && d <= 16);
    return { th, first: trig[0] || null, falseAlarm: fa.length, crisisHit: hit.length, crisisDays: 6, missed: hit.length === 0 };
  });
}
export function inventoryFormulas(d = BALI.dNormal, sigma = BALI.sigma, LT = BALI.LT, z = 2.33) {
  const ss = z * sigma * Math.sqrt(LT), rop = d * LT + ss;
  return { ss, rop, ropDays: rop / d, krisisKL: d * LT, krisisDays: LT, sales2: (2 * sigma) / d, sales3: (3 * sigma) / d, sales4: (4 * sigma) / d };
}

// ---------- RNG yang dapat direproduksi
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function stream(seed, k) { return mulberry((seed * 2654435761 + k * 40503) >>> 0); }
const expo = (r, m) => -Math.log(1 - r()) * m;
function normal(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function lognorm(r, mean, cv) { const s = Math.sqrt(Math.log(1 + cv * cv)), mu = Math.log(mean) - s * s / 2; return Math.exp(mu + s * normal(r)); }
function poisson(r, lam) { if (lam <= 0) return 0; if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * normal(r))); const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; }

// ---------- parameter model SPBU representatif (ASUMSI, dapat diubah)
// Stock thresholds from the lead time (days): reorder point ROP = LT + z·(σ/d)·√LT; Waspada = ROP + 0.1-day monitoring margin
// (0.90 at LT 0.7, coach 7 Dec: cheap, tighter monitoring); Krisis = LT; Darurat fixed at 0.33.
export const WASPADA_MARGIN = 0.10;
export function stockThresholds(LT = BALI.LT, z = 2.33, sr = BALI.sigma / BALI.dNormal) { const rop = LT + z * sr * Math.sqrt(LT); return { w: Math.round((rop + WASPADA_MARGIN) * 100) / 100, k: LT, d: 0.33, rop }; }
export function defaultConfig() {
  return {
    seed: 20261011, applyResid: true,
    normalKL: 16, positions: 8, offPeakActive: 6, peakHours: [7, 8, 16, 17, 18],
    mix: { motor: 0.70, car: 0.23, niaga: 0.04, wisata: 0.03 },
    vol: { motor: 3.5, car: 25, niaga: 45, wisata: 35 },
    volMax: { motor: 4.5, car: 45, niaga: 70, wisata: 60 },
    overhead: { motor: 0.8, car: 1.2, niaga: 1.5, wisata: 1.3 },
    pay: { motor: 0.3, car: 0.5, niaga: 0.6, wisata: 0.5 },
    flowLpm: 35, mixPenalty: 0.25, gapMin: 0.2,
    open: [6, 22], tankKL: 40, initDOI: 1.2,
    truckKL: 8, unloadMin: 40, settleMin: 15,
    leadTimeDays: 0.7, sigmaRatio: BALI.sigma / BALI.dNormal,
    // perilaku (gambaran lapangan slide 6: 15 L → 30–40 L; 1× → 2–3× per minggu)
    panicVolRatio: 2.33, panicFreqMax: 1.8, panicSens: 1.0, commEff: 0.5,
    patienceMin: 45, reroute: 0.35, rerouteIn: 0.3, scarceAt: 0.45, switchShare: 0, retryProb: 0.6,
    hoardK: 5,
    // protokol (slide 12, 16, 17, 18)
    verifyMin: 20, approve: true, approvalH: 24, approvalNoInfoH: 72, backupList: true, miniDispenser: true, altSupply: true, bufferSPBU: true, pemdaAgreement: true, redirectShare: 0.25,
    compliance: 0.9, cardDelayFrac: 0.6, autoVerify: true,
    restrictCap: { motor: 5, car: 35, niaga: 60, wisata: 40 }, spbuCap: { motor: 4.5, car: 25, niaga: 45, wisata: 35 },
    gangenFactor: 0.9,
    // cross-function actions (mentoring 8 Dec): W5 S&D speeds up / diverts a ship, K5 RAE from the nearest depot
    w5LeadDays: 2, w5Restore: 0.7, raeTrucksPerDay: 1, raeDays: 3, raeLeadH: 12,
    // K6: Pertamina adds operators when 24-hour operation lasts N days or the queue stays long (mentoring 8 Dec)
    pertOpsDays: 2, pertOpsQueue: 150, pertOpsQueueH: 6, pertOpsCrew: 4,
    // cumulative fatigue when a station runs 24 h without relief beyond fatigueFreeDays (SBM interview; mentor: 1-2 days acceptable)
    fatigueFreeDays: 2, fatigueSvcPerDay: 0.08, fatiguePosPerDay: 0.10,
    // respons historis (baseline)
    baseRestrictDelayD: 6, baseBackupDelayH: 72, basePriorityDelayH: 24, baseInfoDelayH: 72, base24hQueue: 25,
    // data yang tersedia (status Unknown bila mati)
    data: { qr: true, social: true, atg: true, txn: true, regional: true, terminal: true },
    th: defaultThresholds(),
  };
}

// ---------- skenario
const HOURLY = [0.6, 0.4, 0.3, 0.3, 0.5, 1.5, 4.5, 7.5, 7.8, 6.5, 5.6, 5.5, 5.8, 5.5, 5.4, 6.0, 7.2, 7.6, 6.4, 4.8, 3.6, 2.6, 1.7, 1.0];
const HSUM = HOURLY.reduce((a, b) => a + b, 0);
export const SCENARIOS = {
  bali: {
    id: 'bali', name: 'Bali, 1–22 Okt 2026', short: 'Bali', days: 22, label: d => d + ' Okt', historical: true,
    supply: d => BALI.inflow[Math.min(21, d - 1)] / BALI.dNormal, demand: () => 1, crew: () => null, pengepul: () => 0,
    resid: d => (BALI.resid[d - 1] || 0) / BALI.dNormal,
    // pemberitaan media tentang kelangkaan BBM Bali 11–23 Okt (slide 3: CNN Indonesia, AP, detikBali, dll.) — sinyal eksogen, tidak dikendalikan kebijakan
    media: d => (d >= 11 && d <= 16) ? 1 : 0,
    note: 'Pasokan harian mengikuti rasio BBM masuk agregat Bali (slide 2). SPBU adalah model representatif, bukan data satu SPBU.'
  },
  makassar: {
    id: 'makassar', name: 'Makassar / Sulawesi — Exploratory Scenario', short: 'Makassar', days: 24, label: d => 'Hari ' + d, historical: false,
    supply: d => d < 5 ? 1 : 1 + Math.min(0.40, (d - 4) * 0.035), demand: d => 1 + Math.min(0.28, Math.max(0, (d - 4) * 0.025)), crew: d => (d >= 6 ? 3 : null), pengepul: d => Math.min(0.04, Math.max(0, (d - 5) * 0.005)),
    note: 'Exploratory Scenario — Not Historical Validation. Data sintetis: pasokan cukup, permintaan naik bertahap (perpindahan konsumsi, pengepul), operator kurang. Bukan salinan data Bali.'
  },
  fiktif: {
    id: 'fiktif', name: 'Skenario fiktif: kapal terlambat + isu medsos', short: 'Fiktif', days: 14, label: d => 'Hari ' + d, historical: false,
    // supply to the station without intervention: terminal spreads its stock (days 6-8), late ship refills (days 10-11)
    supply: d => [1, 1, 1, 1, 1, 0.7, 0.55, 0.55, 0.9, 1.25, 1.25, 1, 1, 1][d - 1] ?? 1,
    // projected terminal stock cover (days) reported by S&D every morning; the ship delay is known on day 3
    terminal: d => [6, 5.5, 2.8, 2.5, 2, 1.2, 0.8, 0.8, 3.5, 5, 5.5, 6, 6, 6][d - 1] ?? 6,
    demand: () => 1, crew: () => null, pengepul: () => 0,
    // day 7: social-media rumour and a power outage trigger a buying spike (Makassar pattern, Pak Daniel 8 Dec)
    events: [{ t: (7 - 1) * 1440 + 6 * 60, name: 'surge' }, { t: (7 - 1) * 1440 + 12 * 60, name: 'panic' }],
    note: 'Skenario fiktif rancangan kelompok, bukan data. Hari 3: S&D melaporkan kapal terlambat 3 hari (proyeksi stok terminal < 3 hari). Tanpa tindakan, pasokan ke SPBU dipotong Hari 6–8. Hari 7: isu medsos dan pemadaman listrik memicu lonjakan pembelian.'
  },
  free: {
    id: 'free', name: 'Latihan bebas (operator memicu gangguan)', short: 'Latihan', days: 14, label: d => 'Hari ' + d, historical: false,
    supply: () => 1, demand: () => 1, crew: () => null, pengepul: () => 0,
    note: 'Kondisi normal; gangguan dipicu manual dari panel operator.'
  },
};

// ---------- kartu aksi (slide 17) dengan efek ke model
export const CARDS = [
  { id: 'N1', st: 0, pic: 'Pengawas SPBU', dl: 0, t: 'Pesan BBM menurut titik pesan ulang, bukan hitung manual', ind: '5', eff: 'Rutin; di skenario Bali pasokan mengikuti data', cost: 'SPBU' },
  { id: 'N2', st: 0, pic: 'Pengawas SPBU', dl: 0, t: 'Syarat kesiapan: personel minimum 24 jam dan pool operator lintas SPBU', ind: '—', eff: 'Prasyarat SPBU penyangga buka 24 jam dengan operator pool', cfg: 'backupList', cost: 'SPBU (pool dikoordinasi SBM)' },
  { id: 'N3', st: 0, pic: 'Pengawas SPBU', dl: 0, t: 'Tetapkan SPBU penyangga untuk tiap SPBU rawan', ind: '4, 6', eff: 'Prasyarat pengalihan konsumen (K2)', cfg: 'bufferSPBU', cost: 'SPBU' },
  { id: 'N4', st: 0, pic: 'SBM', dl: 0, t: 'Kesepakatan awal dan kontak Pemda', ind: '—', eff: 'Keputusan Pemda lebih cepat', cfg: 'pemdaAgreement', cost: 'Pertamina Retail' },
  { id: 'W1', st: 1, pic: 'SBM', dl: 30, t: 'Cek laporan SPBU dan tingkat keparahan AI; nyatakan tahap', ind: '3', eff: 'Tahap dinyatakan; log krisis dibuka', cost: 'Pertamina Retail' },
  { id: 'W2', st: 1, pic: 'SBM', dl: 120, t: 'Pesanan tambahan untuk SPBU di bawah titik pesan ulang', ind: '5', eff: 'Kiriman berikut dipercepat (skenario Bali: tanpa menambah total); skenario lain: +1 mobil tangki', cost: 'SPBU (menebus BBM)' },
  { id: 'W3', st: 1, pic: 'SBM', dl: 360, t: 'Cek ulang daftar SPBU siap 24 jam; SPBU penyangga dipantau', ind: '4, 7', eff: 'Siap buka 24 jam dengan rotasi bila pool tersedia', cost: 'Pertamina Retail' },
  { id: 'W4', st: 1, pic: 'SBM, Comrel', dl: 720, t: 'Pesan resmi siap; info awal ke Pemda', ind: '3', eff: 'Pesan resmi satu pintu; Pemda diberi tahu', cost: 'Pertamina (Comrel)' },
  { id: 'W5', st: 1, pic: 'SBM → S&D', dl: 360, t: 'Berkoordinasi dengan fungsi S&D: percepatan atau belokkan kapal (divert) bila pasokan terminal terkendala', ind: '5', eff: 'Skenario non-historis: 70% pasokan yang terpotong dipulihkan mulai 2 hari setelah kartu dijalankan; skenario Bali: pasokan mengikuti data', cost: 'Pertamina (S&D)' },
  { id: 'K1', st: 2, pic: 'SAM', dl: 120, t: 'Alokasi ulang kiriman menurut peringkat ketahanan stok', ind: '5', eff: 'Kiriman berikut ditarik maju (tanpa menambah total)', cost: 'Pertamina (S&D)' },
  { id: 'K2', st: 2, pic: 'SAM', dl: 360, t: 'Arahkan konsumen ke SPBU penyangga lewat info stok terkini', ind: '4, 6, 7', eff: 'Sebagian kendaraan baru dialihkan saat antrean > 25', need: 'bufferSPBU', cost: 'Pertamina Retail' },
  { id: 'K3', st: 2, pic: 'SAM', dl: 360, t: 'Kuota per kendaraan dari data QR (kecuali layanan darurat, logistik pangan)', ind: '1, 2', eff: 'Batas liter per transaksi; niaga dikecualikan', cost: 'Pertamina Retail (sistem QR)' },
  { id: 'K4', st: 2, pic: 'SAM', dl: 1440, t: 'Usulan pembatasan ke Pemda beserta data wilayah', ind: '1, 2', eff: 'Usulan resmi; menunggu keputusan Pemda', cost: 'Pertamina Retail' },
  { id: 'K5', st: 2, pic: 'SAM → S&D', dl: 360, t: 'Berkoordinasi dengan fungsi S&D untuk RAE: depot terdekat ikut menyuplai saat lonjakan permintaan', ind: '1, 2, 4', eff: 'Skenario non-historis: +1 mobil tangki per hari selama 3 hari, mulai 12 jam setelah kartu dijalankan; skenario Bali: pasokan mengikuti data', cost: 'Pertamina (S&D)' },
  { id: 'K6', st: 2, pic: 'SAM / EGM', dl: 0, t: 'Pertamina menambah operator bila SPBU buka 24 jam tanpa rotasi lebih dari N hari atau antrean panjang bertahan', ind: '4, 6', eff: 'Saat syarat terpenuhi: operator Pertamina mengisi kekurangan dan memungkinkan rotasi 3 shift', cost: 'Pertamina (Retail)', cond: 'pertOps' },
  { id: 'D1', st: 3, pic: 'EGM Regional', dl: 360, t: 'Kiriman darurat dari terminal lain', ind: '5', eff: '+1 mobil tangki dari terminal lain', need: 'altSupply', cost: 'Pertamina (S&D)' },
  { id: 'D2', st: 3, pic: 'EGM Regional', dl: 360, t: 'SPBU penyangga buka 24 jam dengan operator dari pool', ind: '4, 7', eff: 'Buka 24 jam; rotasi operator pool', need: 'backupList', cost: 'SPBU (kontrak: wajib ikut standar operasi)' },
  { id: 'D3', st: 3, pic: 'EGM Regional, Comrel', dl: 720, t: 'Satu juru bicara; info stok terbuka per SPBU', ind: '3, 6', eff: 'Komunikasi satu pintu penuh', cost: 'Pertamina (Comrel)' },
  { id: 'D4', st: 3, pic: 'Pemda', dl: 0, t: 'Pembatasan mengikuti keputusan Pemda; laporan harian', ind: '1, 2', eff: 'Batas per plat per hari (QR), ganjil-genap bila Pemda memutuskan', need: 'approval', cost: 'Pemda' },
];

// ---------- simulasi SPBU (discrete-event + detak menit untuk kedatangan)
class Heap { constructor() { this.a = []; } push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].t <= x.t) break; a[i] = a[p]; i = p; } a[i] = x; } pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { let i = 0; for (; ;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l].t < (m === i ? last.t : a[m].t)) m = l; if (r < a.length && a[r].t < (m === i ? last.t : a[m].t)) m = r; if (m === i) break; a[i] = a[m]; i = m; } a[i] = last; } return top; } peek() { return this.a[0]; } get size() { return this.a.length; } }
const TYPES = ['motor', 'car', 'niaga', 'wisata'];

export class SPBUSim {
  constructor(cfg, scenario, policy) {
    this.cfg = cfg; this.sc = typeof scenario === 'string' ? SCENARIOS[scenario] : scenario; this.policy = policy; // 'baseline' | 'protocol'
    this.reset();
  }
  reset() {
    const c = this.cfg;
    this.R = { arr: stream(c.seed, 1), typ: stream(c.seed, 2), vol: stream(c.seed, 3), svc: stream(c.seed, 4), pat: stream(c.seed, 5), misc: stream(c.seed, 6), cmp: stream(c.seed, 7) };
    this.t = 0; this.heap = new Heap(); this.vid = 0;
    this.meanVol = TYPES.reduce((s, k) => s + c.mix[k] * c.vol[k], 0);
    const openShare = HOURLY.reduce((s, v, h) => s + (h >= c.open[0] && h < c.open[1] ? v : 0), 0) / HSUM;
    this.N0 = c.normalKL * 1000 / this.meanVol / openShare; // transaksi/hari bila buka 24 jam
    this.stockL = (this.sc.historical ? BALI.stock[0] / BALI.dNormal : c.initDOI) * c.normalKL * 1000; this.normalL = c.normalKL * 1000;
    this.pos = Array.from({ length: c.positions + 2 }, (_, i) => ({ i, v: null, extra: i >= c.positions }));
    this.queue = { mix: [], motor: [], car: [] };
    this.P = 0; this.T = 0; this.H = 0; this.retry = []; this.surge = []; this.supplyCut = []; this.crewCut = [];
    this.flags = { pertOps: false, open24: false, backup: false, backupAt: null, allNozzle: false, fast: false, lanes: false, switching: false, spbuCap: false, restrict: false, comms: 0, extraPts: false, officialMsg: false, pemdaInfo: false, spokes: false, aparat: false, priority: false };
    this.crewStart = this.c06(0); this.crewHours = 0; this.crewSize = c.positions; this.shiftNo = 0;
    this.unloadUntil = -1; this.deliveries = []; this.planDeliveries();
    this.n = { arrived: 0, balked: 0, reneged: 0, served: 0, inSys: 0, repeatArr: 0, trucks: 0, redirected: 0 };
    this.inv = { start: this.stockL, delivered: 0, dispensed: 0, returned: 0 };
    this.hours = []; this.cur = this.newHour(0); this.waitsH = []; this.dayWaits = [];
    this.stage = { det: 0, ver: 0, pending: null, firstSignal: null, lastBelow: null, history: [], verifyTimes: [], report: [] };
    this.firstStockout = null; this.firstKrisisCond = null; this.stockoutMin = 0; this.outWindow = new Array(360).fill(0); this.outIdx = 0; this.outSum = 0;
    this.cards = CARDS.map(k => ({ ...k, status: k.st === 0 ? (k.cfg && !this.cfg[k.cfg] ? 'tidak siap' : 'siap') : 'menunggu', trig: null, due: null, done: null, late: false, plannedAt: null }));
    this.pemda = { informed: null, proposal: null, decision: null, approved: null, effective: null, lifted: null, liftProposal: null };
    this.episode = 1; this.cardArchive = []; this.pemdaHist = [];
    this.log = []; this.normalSince = null;
    this.ind = {}; this.lastEval = -1; this.dayStats = [];
    this.manual = []; this.base = { priorityAt: null, open24At: null, backupAt: null, infoAt: null, restrictAt: null };
    this.lastServeWaits = [];
    this.pk = { g: 0.10, out: 1.5, q: 0.8, news: 0.15, talk: 0.35, scarce: 0.2, media: 0, relax: 0.12, relaxBad: 0.015, restrictCalm: 1.5, tg: 0.6, td: 0.3, ...(this.cfg.panicK || {}) };
    this.doiRead = this.stockL / this.normalL; this.doiReadT = 0; this.dayRecv = []; this.inflowRead = null;
    this.termRead = this.sc.terminal ? this.sc.terminal(1) : null; this.evIdx = 0; this.w5Day = null;
    this.open24Min = 0; this.qHighMin = 0; this.noReliefMin = 0; this.pertOpsMin = 0; this.k6At = null;
    this.heap.push({ t: 0, type: 'tick' });
  }
  c06(day) { return day * 1440 + this.cfg.open[0] * 60; }
  newHour(h) { return { h, arr: 0, served: 0, sold: 0, waitSum: 0, waitN: 0, abandWait: 0, qMax: 0, qSum: 0, qN: 0, aband: 0, stockL: 0, out: 0, posOpen: 0, svcSum: 0, svcN: 0 }; }
  addLog(msg, who = 'Sistem', kind = 'info') { this.log.push({ t: this.t, msg, who, kind }); }
  get day() { return Math.floor(this.t / 1440) + 1; }
  // jadwal kiriman: jumlah mobil tangki per hari = bulatkan(2 × rasio pasokan)
  planDeliveries() {
    const c = this.cfg, S = this.sc;
    const slots = [12 * 60, 20 * 60, 4 * 60, 8 * 60, 16 * 60];
    for (let d = 1; d <= S.days + 1; d++) {
      let kl = S.supply(Math.min(d, S.days)) * c.normalKL * (S.historical ? 1 : (c.supplyScale ?? 1)), k = 0; // volume harian proporsional rasio pasokan; muatan terakhir boleh parsial
      while (kl > 0.05) { const load = Math.min(c.truckKL, kl); this.deliveries.push({ t: (d - 1) * 1440 + slots[k % slots.length] + (k >= slots.length ? 60 : 0), kl: load, src: 'jadwal' }); kl -= load; k++; }
    }
    this.deliveries.sort((a, b) => a.t - b.t);
  }
  // ---------- laju kedatangan (per menit)
  hourShare(h) { return HOURLY[h] / HSUM; }
  isOpen(t) { const h = Math.floor((t % 1440) / 60); return this.flags.open24 || (h >= this.cfg.open[0] && h < this.cfg.open[1]); }
  demandMult(t) {
    const c = this.cfg, d = Math.floor(t / 1440) + 1, S = this.sc;
    let m = S.demand(Math.min(d, S.days)) * (c.demandScale ?? 1) * (1 + c.switchShare) * (1 + c.rerouteIn * this.scarcity() * (1 - (this.flags.restrict ? 0.6 : 0)));
    for (const s of this.surge) if (t >= s.a && t < s.b) m *= s.m;
    const freq = this.freqMult();
    const hoard = Math.min(0.25, this.H / (c.hoardK * this.normalL));
    m *= freq * (1 - hoard);
    if (this.flags.restrict) m *= c.gangenFactor;
    return m;
  }
  // kelangkaan wilayah (proksi): SPBU representatif mewakili rata-rata; saat ketahanan rata-rata < 0,6 hari sebagian SPBU di sekitarnya sudah kosong (ASUMSI)
  scarcity() { const doi = this.stockL / this.normalL; return Math.min(1, Math.max(0, (this.cfg.scarceAt - doi) / 0.45)); }
  // indikator 7 (proksi): % SPBU kosong di wilayah = (SPBU tetangga kosong dari kelangkaan wilayah + SPBU ini bila kosong) ÷ 7 SPBU
  regionalEmptyPct() { return 100 * (this.scarcity() * 6 + (this.stockL <= 0.5 ? 1 : 0)) / 7; }
  freqMult() { const c = this.cfg; let f = 1 + (c.panicFreqMax - 1) * this.P; if (this.flags.restrict) f = Math.min(f, 1.05); return f; }
  volMult() { return 1 + (this.cfg.panicVolRatio - 1) * this.P; }
  // ---------- detak per menit
  tick() {
    const c = this.cfg, t = this.t, h = Math.floor((t % 1440) / 60);
    // scripted scenario events (fictional scenario); applied to both policies
    const ev = this.sc.events; if (ev) while (this.evIdx < ev.length && ev[this.evIdx].t <= t) { const e = ev[this.evIdx++]; const n = this.log.length; this.trigger(e.name, e.arg); for (let i = n; i < this.log.length; i++) this.log[i].who = 'Skenario'; }
    // kedatangan
    if (this.isOpen(t)) {
      const lam = this.N0 * this.hourShare(h) / 60 * this.demandMult(t);
      const k = poisson(this.R.arr, lam);
      for (let i = 0; i < k; i++) this.arrive(false);
      const peng = this.sc.pengepul(Math.min(this.day, this.sc.days));
      if (peng > 0 && this.R.arr() < peng * lam) this.arrive(false, 'niaga', true);
    }
    while (this.retry.length && this.retry[0] <= t) { this.retry.shift(); if (this.isOpen(t)) this.arrive(true); }
    // tutup: antrean bubar
    if (!this.isOpen(t) && (this.queue.mix.length + this.queue.motor.length + this.queue.car.length)) {
      for (const q of Object.values(this.queue)) while (q.length) { const v = q.pop(); v.state = 'abandoned'; this.n.reneged++; this.n.inSys--; this.cur.aband++; this.cur.abandWait += t - v.tArr; }
    }
    // kesabaran (dicek tiap 5 menit)
    if (t % 5 === 0) this.renege();
    // stok kosong
    const empty = this.stockL <= 0.5;
    if (empty) { this.stockoutMin++; if (this.firstStockout == null) { this.firstStockout = t; this.addLog('Stok habis: pelayanan berhenti', 'SPBU', 'warn'); } }
    this.outSum += (empty ? 1 : 0) - this.outWindow[this.outIdx]; this.outWindow[this.outIdx] = empty ? 1 : 0; this.outIdx = (this.outIdx + 1) % 360;
    // kepanikan dan percakapan publik (gambaran lapangan, ASUMSI)
    this.panicStep(1 / 60);
    // hoard berkurang karena konsumsi tertunda
    const baseRate = this.N0 * this.hourShare(h) / 60 * this.meanVol;
    const hoard = Math.min(0.25, this.H / (c.hoardK * this.normalL));
    this.H = Math.max(0, this.H - baseRate * hoard * (this.isOpen(t) ? 1 : 0) - this.normalL / 1440 * 0.15);
    // shift dan kelelahan operator
    this.crewStep();
    // kiriman
    while (this.deliveries.length && this.deliveries[0].t <= t) this.deliver(this.deliveries.shift());
    // penyesuaian selisih neraca data harian (hanya skenario historis, bila diaktifkan) pada 23.59
    if (this.cfg.applyResid && this.sc.resid && t % 1440 === 1439) {
      const want = this.sc.resid(this.day) * this.normalL, adj = Math.max(-this.stockL, Math.min(want, c.tankKL * 1000 - this.stockL));
      this.stockL += adj; this.inv.adjust = (this.inv.adjust || 0) + adj;
    }
    // bacaan ATG indikator 5: harian 22.00; per jam bila tahap ≥ Waspada (slide 7). Sinyal BBM masuk: penerimaan hari itu ÷ penjualan normal
    const mm = t % 1440, hourly = this.policy === 'protocol' && this.stage.ver >= 1 && mm % 60 === 0;
    if (mm === 22 * 60 || hourly) { this.doiRead = this.stockL / this.normalL; this.doiReadT = t; }
    if (mm === 22 * 60 && t >= 1440) this.inflowRead = (this.dayRecv[Math.floor(t / 1440)] || 0) / this.normalL;
    if (mm === 8 * 60 && this.sc.terminal) { let tv = this.sc.terminal(Math.min(this.day, this.sc.days)); if (this.w5Day != null && this.day >= this.w5Day - 1) tv = Math.max(tv, (c.th[5].term ?? 3) + 0.5); this.termRead = tv; }
    // respons: protokol atau historis
    if (t % 15 === 0) { this.evaluate(); if (this.policy === 'protocol') this.protocolStep(); else this.baselineStep(); }
    // pencatatan jam
    const q = this.qLen();
    this.cur.qMax = Math.max(this.cur.qMax, q); this.cur.qSum += q; this.cur.qN++; this.cur.out += empty ? 1 : 0;
    this.cur.posOpen += this.openPositions(); this.cur.capPos = Math.max(this.cur.capPos || 0, Math.max(1, Math.min(c.positions, this.crewSize) + (this.flags.extraPts ? 2 : 0)));
    if ((t + 1) % 60 === 0) { this.cur.stockL = this.stockL; this.cur.ind = { ...this.indVals() }; this.cur.lv = { ...this.indLv() }; this.cur.det = this.stage.det; this.cur.ver = this.stage.ver; this.cur.P = this.P; this.cur.T = this.talkIdx(); this.cur.crewH = this.crewHours; this.cur.restrict = this.flags.restrict; this.cur.open24 = this.flags.open24; this.hours.push(this.cur); this.cur = this.newHour(this.hours.length); }
    if ((t + 1) % 1440 === 0) this.closeDay();
    this.assignAll();
    this.heap.push({ t: t + 1, type: 'tick' });
  }
  qLen() { return this.queue.mix.length + this.queue.motor.length + this.queue.car.length; }
  talkIdx() { return 1 + 14 * this.T; }
  // lingkar kepanikan (slide 6, 9, 11): gangguan → persepsi kelangkaan → beli berlebih → stok turun → antrean → persepsi memburuk
  panicStep(dt) {
    const c = this.cfg, d = Math.min(this.day, this.sc.days), K = this.pk;
    const out6 = this.outSum / 360, qs = Math.min(1, Math.max(0, this.qLen() - 40) / 150), news = (this.sc.supply(d) < 0.8 && out6 > 0.02) ? 1 : 0; // kabar kelangkaan baru berpengaruh saat SPBU benar-benar kosong
    const scarce = this.scarcity();
    const comms = Math.min(1, this.flags.comms) * c.commEff, talkN = Math.min(1, (this.talkIdx() - 1) / 9);
    const media = Math.max(this.sc.media ? this.sc.media(d) : 0, this.rumor > this.t ? 1 : 0);
    const sig = K.out * out6 + K.q * qs + K.news * news + K.talk * talkN + K.scarce * scarce + K.media * media;
    const grow = K.g * c.panicSens * sig * (1 - this.P) * (1 - 0.7 * comms);
    const calmBase = (this.stockL > 0.5 * this.normalL && this.qLen() < 25) ? K.relax : K.relaxBad;
    const calm = calmBase * (1 + (this.flags.restrict ? K.restrictCalm : 0) + comms);
    this.P = Math.min(1, Math.max(0, this.P + (grow - calm * this.P) * dt));
    const tg = K.tg * (out6 + 0.5 * qs + 0.2 * news + 0.3 * this.P + 0.6 * scarce) * (1 - 0.6 * comms);
    this.T = Math.min(1, Math.max(0, this.T + (tg * (1 - this.T) - K.td * this.T) * dt));
  }
  crewStep() {
    const c = this.cfg, t = this.t, m = t % 1440;
    const sc = this.sc.crew(Math.min(this.day, this.sc.days)); let size = sc ?? c.positions;
    for (const x of this.crewCut) if (t >= x.a && t < x.b) size = Math.min(size, x.n);
    if (this.flags.backup && sc != null) size = Math.max(size, c.positions);
    if (this.flags.pertOps) size = c.positions; // Pertamina operators fill any shortage
    this.crewSize = size;
    this.open24Min = this.flags.open24 ? this.open24Min + 1 : 0;
    this.qHighMin = this.qLen() >= c.pertOpsQueue ? this.qHighMin + 1 : 0;
    this.noReliefMin = this.flags.open24 && !this.flags.backup && !this.flags.pertOps ? this.noReliefMin + 1 : 0;
    if (this.flags.pertOps) this.pertOpsMin++;
    const change = (hh) => { this.crewStart = t; this.shiftNo++; };
    if (m === c.open[0] * 60) change(); // 06.00 shift pagi
    else if (m === 14 * 60) change(); // 14.00 shift siang
    else if (m === 22 * 60 && this.flags.open24 && this.flags.backup) change(); // 22.00 shift malam hanya bila ada cadangan
    const working = this.isOpen(t) || this.flags.open24;
    this.crewHours = working ? (t - this.crewStart) / 60 : 0;
  }
  fatigue() {
    const h = this.crewHours, f = h > 16 ? { svc: 1.3, pos: 0.5 } : h > 12 ? { svc: 1.15, pos: 0.75 } : { svc: 1, pos: 1 };
    // cumulative fatigue: 24-hour operation without relief beyond fatigueFreeDays slows service and thins staffed nozzles
    const c = this.cfg, extra = Math.max(0, this.noReliefMin / 1440 - c.fatigueFreeDays);
    if (extra > 0) { f.svc *= 1 + Math.min(0.4, c.fatigueSvcPerDay * extra); f.pos *= Math.max(0.5, 1 - c.fatiguePosPerDay * extra); }
    return f;
  }
  openPositions() {
    const c = this.cfg, h = Math.floor((this.t % 1440) / 60);
    if (!this.isOpen(this.t)) return 0;
    let n = (this.flags.allNozzle || c.peakHours.includes(h)) ? c.positions : c.offPeakActive;
    n = Math.min(n, this.crewSize);
    n = Math.floor(n * this.fatigue().pos);
    if (this.flags.extraPts) n += 2;
    return Math.max(1, n);
  }
  // ---------- kendaraan
  arrive(isRetry, forceType, pengepul) {
    const c = this.cfg, r = this.R.typ();
    let type = forceType; if (!type) { let acc = 0; type = 'wisata'; for (const k of TYPES) { acc += c.mix[k]; if (r < acc) { type = k; break; } } }
    const repeat = isRetry || this.R.misc() < (1 - 1 / this.freqMult());
    let vol = lognorm(this.R.vol, c.vol[type] * (pengepul ? 3 : 1) * this.volMult(), 0.3);
    vol = Math.min(vol, c.volMax[type] * (pengepul ? 4 : 1));
    if (this.flags.restrict) vol = Math.min(vol, c.restrictCap[type]);
    if (this.flags.spbuCap && type !== 'niaga') vol = Math.min(vol, c.spbuCap[type]); // layanan darurat dan logistik pangan dikecualikan (slide 10)
    const v = { id: ++this.vid, type, vol, tArr: this.t, state: 'queue', repeat, pengepul: !!pengepul, lane: null, pos: null, tSvc: null, dur: null };
    this.n.arrived++; this.cur.arr++; if (repeat) this.n.repeatArr++;
    // pindah SPBU (rerouting) bila kosong atau antrean panjang
    const q = this.qLen(), empty = this.stockL <= 0.5;
    const pBalk = empty ? c.reroute * (1 - 0.4 * this.P) : Math.min(0.9, c.reroute * Math.max(0, q - 20) / 120 * (1 - 0.6 * this.P));
    if (this.R.misc() < pBalk) { v.state = 'balked'; this.n.balked++; this.cur.aband++; this.lastBalk = v; return; }
    if (this.flags.redirect && q > 25 && this.R.misc() < c.redirectShare * (1 - this.scarcity()) * Math.min(1, (q - 25) / 100)) { v.state = 'redirected'; this.n.redirected++; return; }
    v.patience = this.t + expo(this.R.pat, c.patienceMin * (1 + 3 * this.P));
    v.lane = this.flags.lanes ? (type === 'motor' ? 'motor' : 'car') : 'mix';
    this.queue[v.lane].push(v); this.n.inSys++;
  }
  renege() {
    const c = this.cfg;
    for (const k of ['mix', 'motor', 'car']) {
      const q = this.queue[k]; if (!q.length) continue;
      const keep = [];
      for (let i = 0; i < q.length; i++) {
        const v = q[i];
        if (i > 1 && this.t > v.patience) { v.state = 'abandoned'; this.n.reneged++; this.n.inSys--; this.cur.aband++; this.cur.abandWait += this.t - v.tArr; if (this.R.misc() < c.retryProb) this.retry.push(this.t + 60 + this.R.misc() * 180); }
        else keep.push(v);
      }
      if (keep.length !== q.length) { this.queue[k] = keep; this.retry.sort((a, b) => a - b); }
    }
  }
  laneOf(p) { const c = this.cfg; if (p.extra) return this.flags.lanes ? 'motor' : 'mix'; if (!this.flags.lanes) return 'mix'; return p.i < Math.round(c.positions * 0.5) ? 'motor' : 'car'; }
  assignAll() {
    if (this.stockL <= 0.5) return;
    if (this.t < this.unloadUntil && !this.flags.switching) return;
    const open = this.openPositions();
    let opened = 0;
    for (const p of this.pos) {
      const avail = p.extra ? this.flags.extraPts : opened < Math.min(open, this.cfg.positions);
      if (!p.extra) opened++;
      if (!avail || p.v) continue;
      const lane = this.laneOf(p); const q = this.queue[lane];
      if (!q.length) continue;
      if (p.extra && lane === 'mix') { const k = q.slice(0, 30).findIndex(x => x.type === 'motor'); if (k < 0) continue; this.startService(p, q.splice(k, 1)[0]); continue; } // titik layanan tambahan khusus motor
      const v = q.shift(); this.startService(p, v);
    }
  }
  startService(p, v) {
    const c = this.cfg, f = this.fatigue();
    v.state = 'refuel'; v.pos = p.i; p.v = v; v.tSvc = this.t;
    const wait = this.t - v.tArr; this.cur.waitSum += wait; this.cur.waitN++; this.lastServeWaits.push(wait); if (this.lastServeWaits.length > 40) this.lastServeWaits.shift();
    let ref = (c.overhead[v.type] + v.vol / c.flowLpm) * f.svc * (c.svcScale ?? 1);
    if (this.flags.fast) ref *= 0.8;
    if (!this.flags.lanes) ref += c.mixPenalty;
    ref *= 0.85 + 0.3 * this.R.svc();
    const pay = c.pay[v.type] * (0.8 + 0.4 * this.R.svc());
    v.dur = ref + pay; this.cur.svcSum += v.dur + c.gapMin; this.cur.svcN++;
    this.heap.push({ t: this.t + ref, type: 'refEnd', v, p });
    this.heap.push({ t: this.t + ref + pay, type: 'payEnd', v, p });
  }
  refEnd(v) {
    const got = Math.min(v.vol, this.stockL); this.stockL -= got; this.inv.dispensed += got; this.cur.sold += got; v.got = got;
    if (!v.repeat) this.H += Math.max(0, got - this.cfg.vol[v.type]); else this.H += got * 0.7;
    v.state = 'pay';
  }
  payEnd(v, p) { v.state = 'depart'; this.n.served++; this.n.inSys--; this.cur.served++; this.heap.push({ t: this.t + this.cfg.gapMin, type: 'free', p }); }
  // ---------- pasokan
  deliver(d) {
    if (d.cancel) return;
    const room = this.cfg.tankKL * 1000 - this.stockL, L = Math.min(d.kl * 1000, Math.max(0, room));
    this.stockL += L; this.inv.delivered += L; this.inv.returned += d.kl * 1000 - L; this.n.trucks++;
    const di = Math.floor(this.t / 1440); this.dayRecv[di] = (this.dayRecv[di] || 0) + L;
    this.unloadUntil = this.t + this.cfg.settleMin; this.lastTruck = { t: this.t, kl: L / 1000, src: d.src };
    this.addLog(`Mobil tangki tiba (${(L / 1000).toFixed(1)} KL, ${d.src})`, 'Depot', 'ok');
  }
  pullForward(src, delay) {
    const next = this.deliveries.find(x => x.t > this.t + 1440 * 0.5 && !x.moved);
    if (!next) return false;
    next.t = this.t + delay; next.moved = true; next.src = src; this.deliveries.sort((a, b) => a.t - b.t); return true;
  }
  // ---------- indikator (dihitung tiap 15 menit)
  indVals() {
    const c = this.cfg, hs = this.hours.slice(-24);
    const recent = hs.slice(-3).concat([this.cur]);
    const sold = recent.reduce((s, h) => s + h.sold, 0), served = recent.reduce((s, h) => s + h.served, 0);
    const v1 = served > 5 ? (sold / served / this.meanVol - 1) * 100 : (this.ind.v1 ?? 0);
    const v2 = this.freqMult();
    const v3 = this.talkIdx();
    // beban: permintaan jam tersibuk 24 jam terakhir ÷ kapasitas efektif
    // beban layanan = permintaan jam tersibuk (24 jam terakhir) ÷ kapasitas jam itu (posisi buka × 60 ÷ waktu layanan)
    const svc = recent.reduce((s, h) => s + h.svcSum, 0) / Math.max(1, recent.reduce((s, h) => s + h.svcN, 0)) || 2.1;
    // kapasitas mengikuti rumus slide 11: nozzle terpasang yang dapat diawaki × 60 ÷ waktu layanan (jeda bongkar dan pola shift tidak mengurangi kapasitas terpasang)
    const into = this.t % 60, capPos = () => Math.max(1, Math.min(c.positions, this.crewSize) + (this.flags.extraPts ? 2 : 0)), capNow = capPos() * 60 / svc;
    const loads = hs.filter(h => h.posOpen > 0).map(h => h.arr / Math.max(1, (h.capPos || c.positions) * 60 / (h.svcN ? h.svcSum / h.svcN : svc)));
    // jendela bergulir 60 menit: jam berjalan + porsi sisa jam sebelumnya (menghindari ekstrapolasi sampel pendek yang bising)
    const prev = hs[hs.length - 1];
    if (into >= 10 && this.isOpen(this.t) && prev) loads.push((this.cur.arr + prev.arr * (60 - into) / 60) / capNow);
    const busiest = Math.max(0, ...hs.map(h => h.arr)), cap = capNow;
    const v4 = loads.length ? Math.max(...loads) * 100 : (this.ind.v4 ?? 0);
    const v5 = this.doiRead;
    const w = this.lastServeWaits.length ? this.lastServeWaits.reduce((a, b) => a + b, 0) / this.lastServeWaits.length : 0;
    const thru = this.stockL > 0.5 && this.isOpen(this.t) ? this.openPositions() / svc : 0;
    const little = this.qLen() > 0 ? (thru > 0 ? this.qLen() / thru : 999) : 0;
    const v6 = Math.max(w, little);
    const v7 = this.regionalEmptyPct();
    return { v1, v2, v3, v4, v5, v6, v7, cap, busiest, svc, inflow: this.inflowRead, term: this.termRead };
  }
  indLv() {
    const th = this.cfg.th, d = this.cfg.data, v = this.ind;
    const L = (k, val, ok) => ok ? levelOf(th[k], val) : UNKNOWN;
    const l5 = L(5, v.v5, d.atg), sig = (d.atg && v.inflow != null && v.inflow < (th[5].inflow ?? 0.7)) || (d.terminal !== false && v.term != null && v.term < (th[5].term ?? 3));
    return { 1: L(1, v.v1, d.qr), 2: L(2, v.v2, d.qr), 3: L(3, v.v3, d.social), 4: L(4, v.v4, d.txn), 5: l5 === UNKNOWN ? l5 : Math.max(l5, sig ? 1 : 0), 6: L(6, v.v6, d.txn), 7: L(7, v.v7, d.regional) };
  }
  evaluate() {
    this.ind = this.indVals(); const l = this.indLv();
    const A = groupA(l[1], l[2], l[3]), B = groupMax(l[4], l[5]), C = groupMax(l[6], l[7]);
    this.groups = { A, B, C };
    const det = detectStage(A, B, C), s = this.stage;
    if (det >= 1 && s.firstSignal == null) s.firstSignal = this.t;
    if (det >= 2 && this.firstKrisisCond == null) this.firstKrisisCond = this.t;
    s.det = det;
    if (det > s.ver) { if (!s.pending) { s.pending = { to: det, since: this.t }; if (this.policy === 'protocol') this.addLog(`Tahap terdeteksi: ${LEVELS[det]} — menunggu verifikasi SBM`, 'Sistem', 'warn'); else if (det > (this.lastDetLogged ?? 0)) { this.lastDetLogged = det; this.addLog(`Kondisi setara ${LEVELS[det]} (tanpa protokol: tidak dinyatakan)`, 'Sistem', 'warn'); } } else s.pending.to = Math.max(s.pending.to, det); s.lastBelow = null; }
    else if (det < s.ver) { if (s.lastBelow == null) s.lastBelow = this.t; s.pending = null; }
    else { s.lastBelow = null; s.pending = null; }
    // pemantauan (baseline) tetap dicatat untuk perbandingan, tetapi tidak menimbulkan tindakan
  }
  verify(manual) {
    const s = this.stage; if (!s.pending) return false;
    // SBM memeriksa kondisi saat verifikasi (ATG, lapangan): yang dikonfirmasi adalah kondisi saat ini, bukan sinyal sesaat
    const conf = Math.min(s.pending.to, s.det);
    if (conf <= s.ver) { s.falseAlarms = (s.falseAlarms || 0) + 1; s.verifyTimes.push({ t: this.t, from: s.ver, to: s.ver, wait: this.t - s.pending.since, manual: !!manual, rejected: true }); this.addLog(`SBM: sinyal ${LEVELS[s.pending.to]} tidak terkonfirmasi saat diperiksa — tahap tetap ${LEVELS[s.ver]} (dicatat sebagai alarm palsu)`, 'SBM', 'info'); s.pending = null; return false; }
    s.pending.to = conf;
    const from = s.ver; s.ver = s.pending.to; s.verifyTimes.push({ t: this.t, from, to: s.ver, wait: this.t - s.pending.since, manual: !!manual }); s.pending = null; s.lastBelow = null;
    s.history.push({ t: this.t, to: s.ver, why: 'naik' });
    this.addLog(`SBM memverifikasi tahap ${LEVELS[s.ver]}`, 'SBM', 'stage');
    const chain = { 1: 'SBM → SAM ≤ 30 menit', 2: 'SAM → EGM ≤ 30 menit', 3: 'EGM → Pusat ≤ 60 menit' }[s.ver];
    if (chain) { s.report.push({ t: this.t, chain }); this.addLog('Lapor berjenjang: ' + chain, LEVELS[s.ver] === 'Krisis' ? 'SAM' : 'EGM', 'info'); }
    for (let st = 1; st <= s.ver; st++) this.triggerCards(st);
    return true;
  }
  escalate(reason) {
    const s = this.stage; if (s.ver >= 3) return false;
    s.ver++; s.history.push({ t: this.t, to: s.ver, why: 'SBM menaikkan: ' + (reason || 'alasan tercatat') }); s.pending = null;
    this.addLog(`SBM menaikkan satu tahap ke ${LEVELS[s.ver]} (${reason || 'alasan tercatat'})`, 'SBM', 'stage');
    for (let st = 1; st <= s.ver; st++) this.triggerCards(st); return true;
  }
  triggerCards(st) {
    for (const k of this.cards) if (k.st === st && k.status === 'menunggu') {
      k.trig = this.t; k.due = this.t + k.dl; k.status = 'aktif';
      if (k.need === 'approval') { if (this.flags.restrict) { k.status = 'selesai'; k.done = this.t; } else k.status = 'menunggu Pemda'; continue; }
      if (k.cond) { k.status = 'menunggu syarat'; k.due = null; continue; }
      const ok = !k.need || this.cfg[k.need];
      const comply = this.R.cmp() < this.cfg.compliance;
      const frac = this.cfg.cardDelayFrac * (0.5 + this.R.cmp());
      k.plannedAt = ok ? this.t + (comply ? k.dl * frac : k.dl * (1.2 + this.R.cmp())) : (k.need === 'backupList' ? this.t + this.cfg.baseBackupDelayH * 60 : null);
      if (!ok && k.plannedAt == null) k.status = 'terhambat (prasyarat)';
    }
  }
  protocolStep() {
    const s = this.stage, f = this.flags;
    if (!f.open24 && (this.t % 1440) === 21 * 60 + 45 && this.qLen() >= this.cfg.base24hQueue && s.ver >= 1) { f.open24 = true; if (f.ready24 || f.backup) { f.backup = true; this.addLog('SPBU buka 24 jam dengan rotasi operator cadangan', 'SBM', 'ok'); } else this.addLog('SPBU buka 24 jam tanpa daftar cadangan', 'SBM', 'warn'); }
    if (s.pending && this.cfg.autoVerify && this.t - s.pending.since >= this.cfg.verifyMin) this.verify(false);
    // turun pelan: 24 jam di bawah ambang → turun satu tahap
    if (s.lastBelow != null && this.t - s.lastBelow >= 1440 && s.ver > 0) { s.ver--; s.lastBelow = s.det < s.ver ? this.t : null; s.history.push({ t: this.t, to: s.ver, why: 'turun' }); this.addLog(`Turun satu tahap ke ${LEVELS[s.ver]} (24 jam di bawah ambang)`, 'SBM', 'stage'); if (s.ver === 0 && !this.flags.restrict) this.endEpisode(); }
    // K6: Pertamina adds operators once 24-hour operation reaches N days or a long queue persists
    const k6 = this.cards.find(k => k.id === 'K6');
    // day rule counts 24-hour operation without relief (no pool rotation): relief by the station's own pool stays at the station's cost
    if (k6 && k6.status === 'menunggu syarat' && !f.pertOps && (this.noReliefMin >= this.cfg.pertOpsDays * 1440 || this.qHighMin >= this.cfg.pertOpsQueueH * 60)) this.execCard(k6, false);
    // kartu aksi dijalankan pada waktu yang direncanakan
    for (const k of this.cards) if (k.status === 'aktif' && k.plannedAt != null && this.t >= k.plannedAt) this.execCard(k, false);
    this.pemdaStep();
    // pencabutan: 3 hari Normal
    if (s.ver === 0 && this.flags.restrict) { if (this.normalSince == null) this.normalSince = this.t; if (this.t - this.normalSince >= 3 * 1440 && !this.pemda.liftProposal) { this.pemda.liftProposal = this.t; this.addLog('3 hari Normal: usulan pencabutan pembatasan ke Pemda', 'EGM', 'info'); } }
    else if (s.ver > 0) this.normalSince = null;
    if (this.pemda.liftProposal && !this.pemda.lifted && this.t - this.pemda.liftProposal >= 720) { this.flags.restrict = false; this.pemda.lifted = this.t; this.addLog('Pembatasan dicabut', 'Pemda', 'ok'); if (s.ver === 0) this.endEpisode(); }
  }
  // episode krisis selesai: langkah krisis dinonaktifkan, kartu kembali siaga untuk episode berikutnya (riwayat disimpan)
  endEpisode() {
    if (!this.cards.some(k => k.st > 0 && k.trig != null)) return;
    for (const k of this.cards) if (k.st > 0) { if (k.trig != null) this.cardArchive.push({ ...k, ep: this.episode }); Object.assign(k, { status: 'menunggu', trig: null, due: null, done: null, late: false, plannedAt: null, manual: false }); }
    this.pemdaHist.push({ ...this.pemda, ep: this.episode });
    this.pemda = { informed: null, proposal: null, decision: null, approved: null, effective: null, lifted: null, liftProposal: null };
    Object.assign(this.flags, { pertOps: false, open24: false, backup: false, allNozzle: false, fast: false, switching: false, spbuCap: false, comms: 0, extraPts: false, officialMsg: false, spokes: false, aparat: false, ready24: false, redirect: false });
    this.normalSince = null;
    this.addLog(`Episode krisis ${this.episode} ditutup: kembali Normal; langkah krisis dihentikan, kartu siaga ulang`, 'SBM', 'info');
    this.episode++;
  }
  pemdaStep() {
    const P = this.pemda, d4 = this.cards.find(k => k.id === 'D4');
    if (P.proposal != null && P.decision == null) {
      // jeda keputusan: lebih pendek bila ada kesepakatan awal (N4) dan Pemda sudah diberi tahu (W4); keputusan tetap di Pemda
      const fast = this.cfg.pemdaAgreement && P.informed != null;
      const delay = (fast ? this.cfg.approvalH : this.cfg.approvalNoInfoH) * 60;
      if (this.t - P.proposal >= delay && !this.cfg.approveManual) this.decide(this.cfg.approve);
    }
    if (P.approved && !this.flags.restrict && !P.lifted) {
      const eff = Math.floor(P.decision / 1440) * 1440 + 6 * 60 + (P.decision % 1440 >= 6 * 60 ? 1440 : 0); // berlaku 06.00 setelah keputusan
      if (this.t >= eff || P.forceNow) { this.flags.restrict = true; P.effective = this.t; this.addLog('Pembatasan Pemda berlaku: batas per plat per hari, ganjil-genap', 'Pemda', 'stage'); if (d4.status === 'menunggu Pemda') { d4.status = 'selesai'; d4.done = this.t; } }
    }
  }
  decide(ok) {
    const P = this.pemda; if (P.proposal == null || P.decision != null) return false;
    P.decision = this.t; P.approved = ok; this.addLog(ok ? 'Pemda menyetujui usulan pembatasan' : 'Pemda menolak usulan pembatasan', 'Pemda', ok ? 'ok' : 'warn');
    if (!ok) { const d4 = this.cards.find(k => k.id === 'D4'); d4.status = 'ditolak'; }
    return true;
  }
  execCard(k, manual) {
    if (k.status === 'selesai') return false;
    const f = this.flags, c = this.cfg;
    switch (k.id) {
      case 'W1': break;
      case 'W2': if (this.sc.historical) this.pullForward('pesanan tambahan', 120); else { this.deliveries.push({ t: this.t + c.leadTimeDays * 1440, kl: c.truckKL, src: 'pesanan tambahan' }); this.deliveries.sort((a, b) => a.t - b.t); } break;
      case 'W3': f.ready24 = !!c.backupList; break;
      case 'W4': f.officialMsg = true; f.comms = Math.max(f.comms, 0.5); if (this.pemda.informed == null) this.pemda.informed = this.t; break;
      case 'K1': this.pullForward('alokasi ulang', 120); break;
      case 'K2': if (c.bufferSPBU) f.redirect = true; break;
      case 'K3': f.spbuCap = true; break;
      case 'K4': if (this.pemda.proposal == null) this.pemda.proposal = this.t; break;
      case 'W5': {
        if (this.sc.historical) { this.addLog('W5: koordinasi S&D tercatat; skenario historis, pasokan tetap mengikuti data', k.pic, 'info'); break; }
        if (this.w5Day != null) { this.addLog('W5: percepatan kapal sudah diminta sebelumnya; tidak ada tambahan', k.pic, 'info'); break; }
        const start = Math.floor((this.t + c.w5LeadDays * 1440) / 1440) + 1; this.w5Day = start;
        for (let d = start; d <= this.sc.days; d++) { let kl = c.w5Restore * Math.max(0, 1 - this.sc.supply(d)) * c.normalKL * (c.supplyScale ?? 1); let i = 0; while (kl > 0.05) { const load = Math.min(c.truckKL, kl); this.deliveries.push({ t: (d - 1) * 1440 + 10 * 60 + i * 240, kl: load, src: 'kapal dipercepat (S&D)' }); kl -= load; i++; } }
        this.deliveries.sort((a, b) => a.t - b.t); break;
      }
      case 'K5': {
        if (this.sc.historical) { this.addLog('K5: permintaan RAE tercatat; skenario historis, pasokan tetap mengikuti data', k.pic, 'info'); break; }
        for (let i = 0; i < c.raeDays; i++) for (let j = 0; j < c.raeTrucksPerDay; j++) this.deliveries.push({ t: this.t + c.raeLeadH * 60 + i * 1440 + j * 180, kl: c.truckKL, src: 'RAE depot terdekat' });
        this.deliveries.sort((a, b) => a.t - b.t); break;
      }
      case 'K6': f.pertOps = true; f.backup = true; this.k6At = this.t; break;
      case 'D1': if (c.altSupply) this.deliveries.push({ t: this.t + 30 + Math.max(0, (c.leadTimeDays - 0.7) * 600), kl: c.truckKL, src: 'kiriman darurat' }), this.deliveries.sort((a, b) => a.t - b.t); break;
      case 'D2': f.open24 = true; if (c.backupList) f.backup = true; break;
      case 'D3': f.officialMsg = true; f.comms = 1; f.spokes = true; break;
      case 'D4': return false;
      default: break;
    }
    k.status = 'selesai'; k.done = this.t; k.late = k.due != null && this.t > k.due; k.manual = !!manual;
    this.addLog(`Kartu ${k.id} selesai: ${k.t}${k.late ? ' (terlambat)' : ''}`, k.pic, 'ok');
    return true;
  }
  separateLanes() {
    if (this.flags.lanes) return; this.flags.lanes = true;
    const all = this.queue.mix.splice(0); for (const v of all) { v.lane = v.type === 'motor' ? 'motor' : 'car'; this.queue[v.lane].push(v); }
    this.addLog('Jalur motor dan mobil dipisah', 'Pengawas SPBU', 'ok');
  }
  // respons historis (baseline): tindakan ad hoc dengan jeda, dikalibrasi dari kasus Bali (slide 5, 6)
  baselineStep() {
    const c = this.cfg, B = this.base, f = this.flags, t = this.t;
    if (this.firstStockout != null && B.priorityAt == null && t - this.firstStockout >= c.basePriorityDelayH * 60) { B.priorityAt = t; this.pullForward('prioritas kiriman (SBM)', 180); this.addLog('Respons historis: SBM memprioritaskan kiriman', 'SBM', 'info'); }
    if (!f.open24 && this.firstStockout != null && (t % 1440) === 21 * 60 + 45 && this.qLen() >= c.base24hQueue) { f.open24 = true; B.open24At = t; this.addLog('Respons historis: SPBU buka 24 jam mendadak, tanpa operator cadangan', 'SBM', 'warn'); }
    if (f.open24 && !f.backup && B.open24At != null && t - B.open24At >= c.baseBackupDelayH * 60) { f.backup = true; B.backupAt = t; this.addLog('Respons historis: operator tambahan dari luar daerah tiba', 'SBM', 'info'); }
    if (this.firstStockout != null && B.infoAt == null && t - this.firstStockout >= c.baseInfoDelayH * 60) { B.infoAt = t; f.comms = Math.max(f.comms, 0.5); this.addLog('Respons historis: info stok wajib dipasang di SPBU', 'Pertamina', 'info'); }
    const startK = this.sc.historical ? 10 * 1440 : this.firstKrisisCond;
    if (startK != null && B.restrictAt == null && t >= (this.sc.historical ? (BALI.restrictActual - 1) * 1440 + 6 * 60 : startK + c.baseRestrictDelayD * 1440)) { B.restrictAt = t; f.restrict = true; this.addLog('Respons historis: pembatasan pembelian Pemda berlaku', 'Pemda', 'stage'); }
  }
  closeDay() {
    const hs = this.hours.slice(-24);
    const sold = hs.reduce((s, h) => s + h.sold, 0), arr = hs.reduce((s, h) => s + h.arr, 0), served = hs.reduce((s, h) => s + h.served, 0);
    const wN = hs.reduce((s, h) => s + h.waitN, 0), wS = hs.reduce((s, h) => s + h.waitSum, 0);
    this.dayStats.push({ day: this.dayStats.length + 1, soldL: sold, soldPct: sold / this.normalL, arr, served, aband: hs.reduce((s, h) => s + h.aband, 0), waitAvg: wN ? wS / wN : 0, waitMaxH: Math.max(0, ...hs.map(h => h.waitN ? h.waitSum / h.waitN : 0)), qMax: Math.max(0, ...hs.map(h => h.qMax)), outMin: hs.reduce((s, h) => s + h.out, 0), stockEnd: this.stockL / this.normalL, det: Math.max(...hs.map(h => h.det)), ver: Math.max(...hs.map(h => h.ver)), crewMax: Math.max(...hs.map(h => h.crewH)), P: Math.max(...hs.map(h => h.P)), restrict: hs.some(h => h.restrict) });
  }
  // ---------- jalankan
  step(e) {
    this.t = e.t;
    switch (e.type) {
      case 'tick': this.tick(); break;
      case 'refEnd': this.refEnd(e.v); break;
      case 'payEnd': this.payEnd(e.v, e.p); break;
      case 'free': e.p.v = null; this.assignAll(); break;
    }
  }
  advanceTo(t) {
    const end = Math.min(t, this.sc.days * 1440);
    while (this.heap.size && this.heap.peek().t <= end) this.step(this.heap.pop());
    this.t = Math.max(this.t, end);
  }
  done() { return this.t >= this.sc.days * 1440 - 1; }
  // ---------- pemicu manual (panel operator)
  trigger(name, arg) {
    const t = this.t, c = this.cfg;
    const L = (m) => this.addLog(m, 'Operator', 'warn');
    switch (name) {
      case 'supply': { const tomorrow = this.deliveries.filter(d => d.t > t && d.t < t + 1440); tomorrow.slice(0, Math.ceil(tomorrow.length / 2)).forEach(d => d.cancel = true); L('Gangguan pasokan: separuh kiriman 24 jam ke depan batal'); break; }
      case 'surge': this.surge.push({ a: t, b: t + 720, m: 1.3 }); L('Lonjakan permintaan +30% selama 12 jam'); break;
      case 'panic': this.P = Math.min(1, this.P + 0.35); this.T = Math.min(1, this.T + 0.3); this.rumor = Math.max(this.rumor || 0, t + 12 * 60); L('Panic buying dipicu: kabar kelangkaan beredar 12 jam (persepsi naik)'); break;
      case 'stockout': this.inv.dispensed += 0; this.inv.returned += 0; this.inv.removed = (this.inv.removed || 0) + this.stockL; this.stockL = 0; L('Stok dipaksa habis (uji kondisi)'); break;
      case 'crew': this.crewCut.push({ a: t, b: t + 720, n: 3 }); L('Kekurangan operator: hanya 3 operator selama 12 jam'); break;
      case 'verify': return this.verify(true);
      case 'escalate': return this.escalate(arg);
      case 'notify': this.pemda.informed = this.pemda.informed ?? t; this.addLog('Pemda diberi informasi awal', 'SAM', 'info'); break;
      case 'propose': if (this.pemda.proposal == null) { this.pemda.proposal = t; const k = this.cards.find(x => x.id === 'K4'); if (k.status !== 'selesai') { k.status = 'selesai'; k.done = t; k.trig = k.trig ?? t; k.manual = true; } this.addLog('Usulan pembatasan diajukan ke Pemda', 'EGM', 'info'); } break;
      case 'approve': return this.decide(true);
      case 'reject': return this.decide(false);
      case 'restrict': if (!this.flags.restrict) { this.flags.restrict = true; this.pemda.effective = t; this.pemda.forceNow = true; this.addLog('Pembatasan diaktifkan manual (hipotetis)', 'Operator', 'stage'); } break;
      case 'backup': this.flags.backup = true; this.flags.open24 = true; this.addLog('Operator cadangan dikerahkan; rotasi 3 shift', 'SBM', 'ok'); break;
      case 'realloc': this.pullForward('alokasi ulang (manual)', 120) ? this.addLog('Kiriman berikutnya ditarik maju', 'SAM', 'ok') : this.addLog('Tidak ada kiriman yang bisa ditarik maju', 'SAM', 'warn'); break;
      case 'lanes': this.separateLanes(); break;
      case 'card': { const k = this.cards.find(x => x.id === arg); if (k && k.status !== 'selesai') { if (k.status === 'menunggu') { k.trig = t; k.due = t + k.dl; } return this.execCard(k, true); } return false; }
      default: return false;
    }
    void c; return true;
  }
  // ---------- ringkasan untuk perbandingan dan KPI
  summary() {
    const hs = this.hours, ds = this.dayStats, s = this.stage;
    const waits = hs.filter(h => h.waitN).map(h => h.waitSum / h.waitN);
    const crisisH = hs.filter(h => h.det >= 2);
    const firstK = hs.findIndex(h => (this.policy === 'protocol' ? h.ver : h.det) >= 2);
    let normalBack = null; if (firstK >= 0) { for (let i = firstK; i < hs.length; i++) { const lvl = this.policy === 'protocol' ? hs[i].ver : hs[i].det; if (lvl === 0 && hs.slice(i, i + 24).every(h => (this.policy === 'protocol' ? h.ver : h.det) === 0) && i + 24 <= hs.length) { normalBack = i; break; } } }
    const cardsDue = this.cardArchive.concat(this.cards.filter(k => k.st > 0 && k.trig != null)).filter(k => k.st > 0 && k.dl > 0);
    const onTime = cardsDue.filter(k => k.status === 'selesai' && !k.late).length;
    const verify = s.verifyTimes.length ? s.verifyTimes[0] : null;
    return {
      policy: this.policy,
      waitMaxHourly: waits.length ? Math.max(...waits) : 0,
      waitAvgCrisis: crisisH.length ? crisisH.reduce((a, h) => a + (h.waitN ? h.waitSum / h.waitN : 0), 0) / crisisH.length : 0,
      qMax: Math.max(0, ...hs.map(h => h.qMax)), qAvg: hs.reduce((a, h) => a + h.qSum / Math.max(1, h.qN), 0) / Math.max(1, hs.length),
      doiMin: Math.min(...hs.map(h => h.stockL / this.normalL)),
      served: this.n.served, arrived: this.n.arrived, abandoned: this.n.balked + this.n.reneged, redirected: this.n.redirected,
      stockoutH: this.stockoutMin / 60,
      crisisDays: hs.filter(h => (this.policy === 'protocol' ? h.ver : h.det) >= 2).length / 24, crisisOpen: hs.length > 0 && (this.policy === 'protocol' ? hs[hs.length - 1].ver : hs[hs.length - 1].det) >= 2,
      firstEpisodeDays: firstK >= 0 ? ((normalBack ?? hs.length) - firstK) / 24 : 0,
      peakSales: ds.length ? Math.max(...ds.map(d => d.soldPct)) - 1 : 0,
      signalToStageMin: verify && s.firstSignal != null ? verify.t - s.firstSignal : null,
      firstVerifyT: verify ? verify.t : null,
      krisisToProposalH: (this.pemdaHist.find(p => p.proposal != null)?.proposal ?? this.pemda.proposal) != null && this.firstKrisisCond != null ? ((this.pemdaHist.find(p => p.proposal != null)?.proposal ?? this.pemda.proposal) - (s.verifyTimes.find(v => v.to >= 2)?.t ?? this.firstKrisisCond)) / 60 : null,
      restrictT: this.policy === 'protocol' ? (this.pemdaHist.find(p => p.effective != null)?.effective ?? this.pemda.effective) : this.base.restrictAt,
      episodes: this.policy === 'protocol' ? this.pemdaHist.length + (this.cards.some(k => k.st > 0 && k.trig != null) ? 1 : 0) : null,
      cardsOnTime: cardsDue.length ? onTime / cardsDue.length : null, cardsDue: cardsDue.length, cardsDone: cardsDue.filter(k => k.status === 'selesai').length,
      crewMax: Math.max(0, ...hs.map(h => h.crewH)),
      firstResponseT: this.policy === 'protocol' ? (verify ? verify.t : null) : (this.base.priorityAt ?? this.base.infoAt ?? this.base.open24At),
      recoveryT: normalBack != null ? normalBack * 60 : null,
      backupList: this.cfg.backupList,
      waitHoursServed: hs.reduce((a, h) => a + h.waitSum, 0) / 60, waitHoursAband: hs.reduce((a, h) => a + (h.abandWait || 0), 0) / 60,
      waitHoursTotal: hs.reduce((a, h) => a + h.waitSum + (h.abandWait || 0), 0) / 60,
      pertOpsHours: this.pertOpsMin / 60, k6At: this.k6At,
    };
  }
  conservation() {
    const n = this.n, inv = this.inv;
    const atPos = this.pos.filter(p => p.v && p.v.state !== 'depart').length;
    return {
      vehiclesOk: n.arrived === n.balked + n.reneged + n.served + n.inSys + n.redirected && n.inSys === this.qLen() + atPos,
      stockOk: Math.abs((inv.start + inv.delivered - inv.dispensed - (inv.removed || 0) + (inv.adjust || 0)) - this.stockL) < 1e-6 && this.stockL >= 0,
      n, inv, stockL: this.stockL, atPos,
    };
  }
}

// ---------- jalankan penuh (dipakai perbandingan, KPI, sensitivitas, Monte Carlo)
export function runFull(cfg, scenario, policy) {
  const s = new SPBUSim(cfg, scenario, policy); s.advanceTo(s.sc.days * 1440); return s;
}
export function compare(cfg, scenario) {
  const b = runFull(cfg, scenario, 'baseline'), p = runFull(cfg, scenario, 'protocol');
  return { b, p, sb: b.summary(), sp: p.summary() };
}
export function monteCarlo(cfg, scenario, n = 20, onProgress) {
  const out = { b: [], p: [] };
  for (let i = 0; i < n; i++) {
    const c = { ...cfg, seed: cfg.seed + i * 7919 };
    out.b.push(runFull(c, scenario, 'baseline').summary()); out.p.push(runFull(c, scenario, 'protocol').summary());
    if (onProgress) onProgress(i + 1, n);
  }
  return out;
}
export function quant(arr, q) { const a = arr.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!a.length) return null; const i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); }
