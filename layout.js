// Geometri SPBU bersama untuk tampilan 3D dan 2D (satuan meter).
// Sumbu: x = barat(-) / timur(+), z = utara(-) / selatan(+, arah jalan), y = atas.
// Jalan raya dua jalur bermedian ala By Pass di Bali, lalu lintas lajur kiri: jalur dekat (z 15–22) ke timur, jalur seberang (z 24,5–34) ke barat.
// Kendaraan masuk dari barat, keluar ke timur. Median terbuka di x 22–47 (bukaan di depan pintu keluar dan gerbang servis) untuk mobil tangki yang datang dari timur.

export const ISLANDS = [-14, -7, 0, 7];          // pulau pompa (z); 0–1 motor, 2–3 mobil bila jalur dipisah
export const SIDE = 2.0;                          // jarak lajur dari sumbu pulau
export const CANOPY = { x0: -9, x1: 9, z0: -18, z1: 10.5, h: 6 };
export const ROAD = { z0: 15, z1: 34, near: 16.75, right: 20.25, median: [22, 24.5], far: 26.25, farOut: 29.75, gap: [22, 47], x0: -700, x1: 700 };
export const SITE = { x0: -30, x1: 38, z0: -32, z1: 15 };
export const BUILDING = { x0: 18, x1: 30, z0: -13, z1: -3, h: 4.2 };       // kantor, kasir, kios
export const TANKS = { x0: 18, x1: 28, z0: -30.5, z1: -20.6 };                // tangki pendam + titik bongkar
export const TANKER_PARK = { x: 24, z: -16.2, rot: Math.PI };            // menghadap barat
export const PYLON = { x: 43, z: 12.5 };
export const STOCKBOARD = { x: -11, z: 13.2 };
export const EXTRA_Z = -22.5;

// posisi layanan (indeks sesuai engine): 0–7 dispenser, 8–9 titik tambahan (dispenser mini, khusus motor)
export const POS = [];
for (let i = 0; i < 8; i++) { const isl = i >> 1, side = i & 1; POS.push({ i, x: 0, z: ISLANDS[isl] + (side ? SIDE : -SIDE), isl, side, extra: false }); }
POS.push({ i: 8, x: -3.2, z: EXTRA_Z, extra: true }, { i: 9, x: 3.2, z: EXTRA_Z, extra: true });

export const LEN = { motor: 2.3, car: 4.9, niaga: 6.6, wisata: 8.4, tanker: 11 };
export const WID = { motor: 0.8, car: 1.8, niaga: 2.1, wisata: 2.3, tanker: 2.5 };
export const GAP = { motor: 0.45, car: 0.9, niaga: 1.0, wisata: 1.0 };
// Blocking footprint of each vehicle class (length, width in m): the largest 3D model of that class plus mirrors and plates.
// Every drawn vehicle occupies this rectangle; no two rectangles may overlap, and none may enter a static blocking area.
export const FOOT = { motor: [2.05, 0.82], car: [4.8, 1.9], niaga: [6.45, 2.12], wisata: [8.6, 2.3], tanker: [11.3, 2.6] };

// jalur antrean (dari kepala antrean ke belakang); bagian akhir menyusuri bahu jalan ke barat
const mk = pts => { const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; const l = Math.hypot(bx - ax, bz - az); seg.push({ ax, az, bx, bz, l, L0: L }); L += l; } return { pts, seg, len: L }; };
// Kepala antrean berada di ujung utara lajur pembagi (x = -14,5 untuk mobil/campuran, -10 untuk motor) dan menghadap selatan, sehingga setiap lajur pompa
// dicapai dengan satu belokan ke timur. Antrean tidak pernah berada di lajur pembagi, jadi kendaraan yang menuju pompa tidak
// pernah harus melewati kendaraan yang sedang antre.
export const QPATH = {
  mix: mk([[-14.5, -21], [-14.5, -27.5], [-24, -27.5], [-24, 13.5], [-24, ROAD.near], [ROAD.x0, ROAD.near]]),
  car: mk([[-14.5, -6.5], [-14.5, -12], [-22.5, -12], [-22.5, 13.5], [-22.5, ROAD.near + 0.6], [ROAD.x0, ROAD.near + 0.6]]),
  motor: mk([[-10, -26], [-10, -29.5], [-26.8, -29.5], [-26.8, 14.5], [-26.8, ROAD.near - 1.1], [ROAD.x0, ROAD.near - 1.1]]),
};
// panjang bagian antrean yang masih di dalam lokasi SPBU (sebelum bahu jalan)
for (const k of Object.keys(QPATH)) { const p = QPATH[k]; const last = p.seg[p.seg.length - 1]; p.siteLen = last.L0; }

export function along(path, d) {
  if (d <= 0) { const s = path.seg[0]; return { x: s.ax, z: s.az, a: Math.atan2(s.az - s.bz, s.ax - s.bx) }; }
  for (const s of path.seg) if (d <= s.L0 + s.l) { const f = (d - s.L0) / s.l; return { x: s.ax + (s.bx - s.ax) * f, z: s.az + (s.bz - s.az) * f, a: Math.atan2(s.az - s.bz, s.ax - s.bx) }; }
  const s = path.seg[path.seg.length - 1]; const over = d - path.len; const ux = (s.bx - s.ax) / s.l, uz = (s.bz - s.az) / s.l;
  return { x: s.bx + ux * over, z: s.bz + uz * over, a: Math.atan2(-uz, -ux) };
}
// lintasan masuk: kepala antrean → lurus ke selatan di lajur pembagi → belok ke timur ke lajur pompa → titik henti.
// Titik yang terlalu dekat kepala antrean (hanya titik tambahan khusus motor) dicapai lewat lengkung S pendek.
export function approachPts(lane, p) {
  const [hx, hz] = QPATH[lane].pts[0], tz = p.extra ? EXTRA_Z : p.z;
  if (tz - hz < 4.2) return [[hx, hz], [hx + 3.5, tz], [p.x, tz]];
  return [[hx, hz], [hx, tz], [p.x, tz]];
}
// lintasan keluar: titik henti → timur sampai bus melewati ujung pulau → lajur pengumpul (x ≈ 14,5–15,6) → gerbang keluar → jalan
export function departPts(p) {
  const out = [[p.x, p.z], [14.5, p.z]];
  if (p.z < 7.5) out.push([15.6, 7.5]);
  return out.concat([[20.5, 13], [23, ROAD.near], [ROAD.x1, ROAD.near]]);
}
// kendaraan yang membatalkan antre: putar ke jalan lalu menjauh ke barat (lajur jauh)
// kendaraan yang membatalkan antre di jalan: keluar ke lajur kanan lalu melaju ke timur (median tidak bisa dilintasi)
export function abandonPts(x, z) { return [[x, z], [x + 6, z], [x + 19, ROAD.right], [x + 27, ROAD.right], [ROAD.x1, ROAD.right]]; }
// rute mobil tangki: dari timur (lajur jauh) masuk gerbang servis, parkir di titik bongkar
export const TANKER_IN = mk([[ROAD.x1, ROAD.far], [40, ROAD.far], [33.5, 14], [33.5, -16.5], [TANKER_PARK.x, TANKER_PARK.z]]);
export function polyAt(pts, f) {
  let tot = 0; const ls = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); ls.push(l); tot += l; }
  let d = Math.max(0, Math.min(1, f)) * tot;
  for (let i = 1; i < pts.length; i++) { if (d <= ls[i - 1] || i === pts.length - 1) { const g = ls[i - 1] ? Math.min(1, d / ls[i - 1]) : 1; const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; return { x: ax + (bx - ax) * g, z: az + (bz - az) * g, a: Math.atan2(bz - az, bx - ax) }; } d -= ls[i - 1]; }
  const [x, z] = pts[pts.length - 1]; return { x, z, a: 0 };
}
export function polyLen(pts) { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; }

// ---------- blocking areas (static obstacles) ----------
// Oriented rectangle: centre (x, z), heading a (rad), half length hl along the heading, half width hw.
export function obb(x, z, a, L, W) { return { x, z, c: Math.cos(a), s: Math.sin(a), hl: L / 2, hw: W / 2 }; }
// separating-axis test for two oriented rectangles
export function obbHit(A, B) {
  const dx = B.x - A.x, dz = B.z - A.z;
  let ux = A.c, uz = A.s; if (Math.abs(dx * ux + dz * uz) > A.hl + B.hl * Math.abs(B.c * ux + B.s * uz) + B.hw * Math.abs(-B.s * ux + B.c * uz)) return false;
  ux = -A.s; uz = A.c; if (Math.abs(dx * ux + dz * uz) > A.hw + B.hl * Math.abs(B.c * ux + B.s * uz) + B.hw * Math.abs(-B.s * ux + B.c * uz)) return false;
  ux = B.c; uz = B.s; if (Math.abs(dx * ux + dz * uz) > B.hl + A.hl * Math.abs(A.c * ux + A.s * uz) + A.hw * Math.abs(-A.s * ux + A.c * uz)) return false;
  ux = -B.s; uz = B.c; if (Math.abs(dx * ux + dz * uz) > B.hw + A.hl * Math.abs(A.c * ux + A.s * uz) + A.hw * Math.abs(-A.s * ux + A.c * uz)) return false;
  return true;
}
// Bali-specific props with a blocking area: shrine (pelinggih penunggun karang) with its tree, gazebo (bale bengong), gate pillars
export const PELINGGIH = { x: 33.6, z: -29.2 };
export const BALE = { x: 27.5, z: 7.2 };
// frangipani (jepun) trunks on the sidewalk and the strips beside the site; temples (pura) across the road and behind the station
export const JEPUN = [[-4, 13.9], [5.5, 13.9], [13, 13.9], [-33.4, 9], [-33.4, -1], [41.5, 7.5], [41.5, -2], [30.9, 9.7]];
export const FRONT_PURA = { x0: 14, x1: 46, z0: 38.6, z1: 62, meru: 5 };
export const BACK_PURA = { x0: -38, x1: -12, z0: -72, z1: -48, meru: 7, meruS: 1.25 };
export const BALI_PROPS = [
  ['pelinggih penunggun karang', PELINGGIH.x - 1.0, PELINGGIH.z - 1.0, PELINGGIH.x + 1.0, PELINGGIH.z + 1.0], ['pohon beringin berkain poleng', 29.8, -31.4, 31.4, -29.8],
  ['bale bengong', BALE.x - 1.7, BALE.z - 1.7, BALE.x + 1.7, BALE.z + 1.7],
  ['tugu gerbang', -30.9, 12.2, -29.9, 13.2], ['tugu gerbang', -17.9, 12.2, -16.9, 13.2], ['tugu gerbang', 16.1, 12.2, 17.1, 13.2], ['tugu gerbang', 27.6, 12.2, 28.6, 13.2], ['tugu gerbang', 37.4, 12.2, 38.4, 13.2],
  ...JEPUN.map(([x, z]) => ['pohon jepun', x - 0.35, z - 0.35, x + 0.35, z + 0.35]),
  ['tembok penyengker barat', -30.6, -32.4, -30.0, 12.2], ['tembok penyengker utara', -30.6, -32.6, 38.6, -32.0], ['tembok penyengker timur', 38.0, -32.4, 38.6, 12.2],
];
export const INFOBOARD = { x: -28.6, z: -12 };
export const RESTRICTBOARD = { x: -33, z: 13.9 };                                     // purchase-limit board on the sidewalk west of the entry                                         // official-info board (shown when active)
export const APARAT = [[-7.0, -20.5, Math.PI], [-28.5, 9, 0], [28, 13.8, -Math.PI / 2]]; // officers (x, z, facing)
export const LOCALS = [[20.6, -1.2, 0.3], [24.8, -1.4, -0.4], [9.9, 40.6, 1.6], [8.5, 40.8, 1.3], [27.2, -1.0, 2.6]]; // customers standing around, two at the warung across the road
const box = (name, x0, z0, x1, z1) => ({ name, ...obb((x0 + x1) / 2, (z0 + z1) / 2, 0, x1 - x0, z1 - z0) });
const dot = (name, x, z, r = 0.32) => box(name, x - r, z - r, x + r, z + r);
export const OBSTACLES = [
  ...ISLANDS.map((z, i) => box('pulau pompa ' + (i + 1), -4.9, z - 0.72, 4.9, z + 0.72)),        // island, guards, dispenser, columns, attendants
  box('minimarket', BUILDING.x0, BUILDING.z0, BUILDING.x1, BUILDING.z1), box('ATM', 28.3, -3.15, 29.9, -1.95),
  ...[18.8, 23.5, 28.2].map(x => dot('tiang teras', x, BUILDING.z1 + 1.85, 0.12)),
  box('pompa angin', 30.95, 0.9, 31.45, 1.7), box('tiang harga', PYLON.x - 1.5, PYLON.z - 0.65, PYLON.x + 1.5, PYLON.z + 0.65),
  box('papan info stok', STOCKBOARD.x - 1.75, STOCKBOARD.z - 0.15, STOCKBOARD.x + 1.75, STOCKBOARD.z + 0.2), box('tembok penyengker depan', -9, 12.1, 16, 12.75),
  box('pagar tangki pendam', TANKS.x0, TANKS.z0, TANKS.x1, TANKS.z1),
  dot('tiang papan pembatasan', RESTRICTBOARD.x - 1.5, RESTRICTBOARD.z, 0.1), dot('tiang papan pembatasan', RESTRICTBOARD.x + 1.5, RESTRICTBOARD.z, 0.1), box('papan info resmi', INFOBOARD.x - 0.1, INFOBOARD.z - 1.2, INFOBOARD.x + 0.1, INFOBOARD.z + 1.2),
  ...[-1, 1].flatMap(sx => [dot('tiang tenda', sx * 4.6, EXTRA_Z - 3.1, 0.1), dot('tiang tenda', sx * 4.6, EXTRA_Z + 1.9, 0.1), box('dispenser tambahan', sx * 3.2 - 0.4, EXTRA_Z - 2.1, sx * 3.2 + 0.4, EXTRA_Z - 1.5)]),
  ...APARAT.map(([x, z]) => dot('aparat', x, z)), ...LOCALS.map(([x, z]) => dot('warga', x, z)),
  dot('pohon kelapa', -31.5, 12.6, 0.35), dot('pohon kelapa', 38.5, 13.4, 0.35),
  box('ruko barat', -700, ROAD.z0 - 12.6, -36, ROAD.z0 - 2.6), box('ruko timur', 46, ROAD.z0 - 12.6, 700, ROAD.z0 - 2.6), box('ruko seberang', -700, ROAD.z1 + 3.4, 700, ROAD.z1 + 14), box('median', ROAD.x0, ROAD.median[0], ROAD.gap[0], ROAD.median[1]), box('median', ROAD.gap[1], ROAD.median[0], ROAD.x1, ROAD.median[1]),
  ...BALI_PROPS.map(([n, x0, z0, x1, z1]) => box(n, x0, z0, x1, z1)),
];

// SPBU tetangga untuk tampilan wilayah (proksi kelangkaan, bukan lokasi nyata)
export const REGION = {
  depot: { x: 260, z: -230, label: 'Terminal BBM (ilustrasi)' },
  port: { x: 330, z: -300 },
  spbu: [[-260, -120], [-180, 140], [130, 190], [240, 40], [-60, -260], [300, -90]].map(([x, z], i) => ({ x, z, id: i })),
};

// preset kamera: posisi (x,y,z) dan target; 2D memakai pusat dan lebar pandang
export const CAMS = [
  { id: 'iso', n: 'Sudut jalan', pos: [36, 11, 33], tgt: [-4, 2, -6], v2: { cx: 0, cz: -6, w: 92 } },
  { id: 'bird', n: 'Pandangan atas', pos: [0.1, 95, 2], tgt: [0, 0, -6], v2: { cx: 2, cz: -6, w: 110 } },
  { id: 'entry', n: 'Pintu masuk', pos: [-44, 4.2, 24], tgt: [-14, 2, 0], v2: { cx: -28, cz: 6, w: 70 } },
  { id: 'motor', n: 'Antrean motor', pos: [-37, 5.5, -40], tgt: [-18, 1.2, -12], v2: { cx: -18, cz: -16, w: 50 } },
  { id: 'car', n: 'Antrean mobil', pos: [-40, 4.2, 27], tgt: [-14, 1.2, 5], v2: { cx: -16, cz: 6, w: 50 } },
  { id: 'disp', n: 'Dispenser', pos: [10.5, 3.0, 9.5], tgt: [0, 1.7, -1.5], v2: { cx: 0, cz: -3.5, w: 34 } },
  { id: 'oper', n: 'Operator', pos: [4.6, 1.65, 3.6], tgt: [0, 1.35, 0], v2: { cx: 0, cz: 0, w: 14 } },
  { id: 'tanker', n: 'Mobil tangki', pos: [10, 8.5, -30.5], tgt: [25, 1.0, -16.5], v2: { cx: 24, cz: -14, w: 46 } },
  { id: 'spill', n: 'Antrean meluber', pos: [-58, 7.5, 28.2], tgt: [-115, 0.8, 16.5], v2: { cx: -90, cz: 6, w: 190 } },
  { id: 'region', n: 'Wilayah', pos: [60, 430, 330], tgt: [20, 0, -40], v2: { cx: 20, cz: -40, w: 760 } },
];
