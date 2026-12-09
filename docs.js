// Paket pendukung: manual operator, cue sheet, paket artist, checklist gladi, fallback, kamus data,
// register asumsi, matriks keterlacakan, catatan audit, laporan uji, kode sumber. Semua dalam Bahasa Indonesia.
import { TESTS } from './tests.js';

const T = (d, h = 0, m = 0) => (d - 1) * 1440 + h * 60 + m;

// ---------- storyboard 5 menit (durasi dapat diubah di aplikasi)
export const SCENE_DOCS = [
  { t: 'Operasi normal', dur: 20, mode: 2, tab: 'ringkas', scenario: 'bali', policy: 'baseline', at: T(3, 6, 30), until: T(3, 9, 30), rate: 5, run: true, cam: 'iso', stress: 0.8,
    cap: '3 Okt 2026 · SPBU representatif beroperasi normal. Antrean wajar; ketahanan stok di atas ambang Waspada 0,90 hari.',
    cue: { op: 'Tekan ▶ Demo 5 menit (atau Lanjut ▶). Biarkan berjalan; tidak ada tombol lain.', pr: 'Perkenalkan SPBU representatif: 8 nozzle, mobil tangki, papan stok. Tekankan: prototipe akademik, bukan sistem resmi.', ar: '(Opsional) Dua artist di posisi "pembeli" dan "operator", gerak rutin pelan.', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Tanda yang terlewat · 4 Okt', dur: 20, mode: 1, tab: 'data', scenario: 'bali', policy: 'baseline', at: T(4, 9), until: T(4, 22, 30), rate: 40, run: true, cam: 'tanker', stress: 0.8,
    cap: '4 Okt: BBM masuk ke SPBU Bali hanya 59% normal (data). Tanpa protokol, sinyal ini belum terbaca sebagai tanda bahaya.',
    cue: { op: 'Tekan Lanjut ▶. Tabel kanan menyorot 4 Okt; angka BBM masuk berwarna kuning.', pr: 'Tunjuk batang BBM masuk yang turun pada 4 Okt, lalu garis stok yang di bawah 0,9 hari pada 5–6 Okt: tanda sebelum krisis 11 Okt.', ar: '(Opsional) Artist "sopir tangki" membawa papan "Kiriman dipotong".', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Krisis 11 Okt dan panic buying', dur: 40, mode: 2, tab: 'lingkar', scenario: 'bali', policy: 'baseline', at: T(11, 17), until: T(12, 19), rate: 40, run: true, cam: 'spill', stress: 0.8, loop: true,
    cap: '11 Okt: BBM masuk 49%, ketahanan stok 0,53 hari. Sejak 12 Okt pasokan normal, tetapi penjualan naik hingga +35%: begitu antrean terlihat, orang ikut antre.',
    cue: { op: 'Tekan Lanjut ▶. Diagram lingkar muncul di kiri; antrean meluber ke jalan.', pr: 'Jelaskan lingkar: kabar langka → beli lebih sering dan banyak → stok cepat habis → antrean → makin panik. "Menambah pasokan saja seperti menyiram air di pasir."', ar: '(Opsional) Artist "pembeli panik" membawa jeriken kardus kosong.', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Respons historis', dur: 20, mode: 1, tab: 'respons', scenario: 'bali', policy: 'baseline', at: T(16, 20), until: T(17, 10), rate: 40, run: true, cam: 'region', stress: 0.8,
    cap: 'Respons ada tetapi mendadak: buka 24 jam tanpa persiapan, operator dari luar daerah. Pembatasan Pemda baru berlaku 17 Okt.',
    cue: { op: 'Tekan Lanjut ▶. Kamera wilayah: SPBU sekitar merah (proksi kelangkaan).', pr: 'Tegaskan Pertamina sudah merespons; masalahnya belum ada pemicu terukur dan langkah baku.', ar: '(Opsional) Artist "Pemda" mengangkat kartu "Pembatasan 17 Okt".', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Rewind', dur: 12, mode: 3, tab: 'alur', scenario: 'bali', policy: 'protocol', at: T(3, 22), run: false, cam: 'bird', stress: 0.8, fx: 'rewind',
    cap: 'Putar ulang ke 3 Okt: gangguan, kondisi awal, dan seed acak yang sama — kini dengan protokol empat tahap.',
    cue: { op: 'Tekan Lanjut ▶. Efek REWIND 1,7 detik; jam kembali ke 3 Okt 22.00 dalam keadaan jeda.', pr: '"Mari kita putar ulang krisis yang sama, kali ini dengan protokol."', ar: '(Opsional) Artist berjalan mundur ke posisi awal.', tk: 'Bila tertinggal > 20 detik, adegan ini boleh dilewati.' } },
  { t: 'Sinyal pertama · Waspada 4 Okt', dur: 40, mode: 3, tab: 'alur', scenario: 'bali', policy: 'protocol', at: T(4, 19, 30), until: T(5, 6), rate: 20, run: true, cam: 'disp', stress: 0.8, manualVerify: true,
    cap: '4 Okt 22.00: bacaan ATG mencatat BBM masuk 59% (< 70%) → indikator 5 Waspada. SBM memverifikasi ≤ 30 menit; kartu Waspada berjalan.',
    cue: { op: 'Tekan Lanjut ▶. Saat tombol Aksi di bawah menyala oranye ("Verifikasi SBM: Waspada"), tekan tombol itu atau Enter. Bila lupa, sistem memverifikasi pada batas 30 menit.', pr: 'Tunjuk alur 6 langkah di panel kanan: data → 7 indikator → verifikasi SBM → tahap → kartu aksi → komunikasi. "Naik cepat: tanda dibaca 7 hari sebelum krisis."', ar: '(Opsional) Artist "SBM" mengangkat kartu "Terverifikasi: Waspada" saat operator menekan Aksi.', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Krisis · usulan ke Pemda ≤ 24 jam', dur: 40, mode: 3, tab: 'alur', scenario: 'bali', policy: 'protocol', at: T(11, 16), until: T(12, 18), rate: 40, run: true, cam: 'iso', stress: 0.8,
    cap: 'Krisis: alokasi ulang kiriman, arahkan konsumen ke SPBU penyangga, kuota per kendaraan dari QR. Usulan pembatasan sampai ke Pemda ≤ 24 jam; keputusan tetap di Pemda.',
    cue: { op: 'Tekan Lanjut ▶. Panel kanan menampilkan kartu berjalan dan alur Pemda. Tidak perlu menekan apa pun.', pr: 'Sebut tiga kartu Krisis beserta PIC (SAM) dan tunjuk alur Pemda: info awal → usulan → keputusan.', ar: '(Opsional) Artist mengarahkan barisan ke "SPBU penyangga" dengan papan panah.', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Perbedaan terukur', dur: 40, mode: 4, tab: 'banding', scenario: 'bali', policy: 'protocol', at: T(15, 12), until: T(16, 12), rate: 40, run: true, cam: 'iso', stress: 0.8,
    cap: 'Uji retrospektif data Bali: Waspada sejak 4 Okt (BBM masuk 59%; stok < 0,9 hari 5–6 Okt), Krisis 11 Okt, usulan ke Pemda 12 Okt — lebih cepat dari pembatasan nyata 17 Okt. Eksperimen model: bandingkan antrean, tunggu, stok, dan jam tunggu yang dirupiahkan.',
    cue: { op: 'Tekan Lanjut ▶. Visual besar = dengan protokol (SPBU tenang); panel kecil kanan atas = tanpa protokol (antrean meluber ke jalan).', pr: 'Bedakan dua hal: (1) uji retrospektif data: usulan 12 Okt vs pembatasan 17 Okt; (2) hasil model di tabel. Pembatasan tetap keputusan Pemda.', ar: '(Opsional) Artist di dua sisi panggung: "tanpa" dan "dengan protokol".', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'Skenario buatan · dicegah sejak tanda awal', dur: 40, mode: 4, tab: 'banding', scenario: 'fiktif', policy: 'protocol', at: T(3, 6), until: T(9, 6), rate: 240, run: true, cam: 'iso', stress: 0.8,
    cap: 'Skenario fiktif rancangan kelompok (bukan data). Hari 3: S&D melaporkan kapal terlambat 3 hari → sinyal terminal, Waspada; SBM berkoordinasi dengan S&D untuk percepatan/belokkan kapal (W5). Hari 7 isu medsos memicu lonjakan; SAM meminta RAE (K5). Panel kecil: tanpa protokol, SPBU kosong sejak Hari 7 sore.',
    cue: { op: 'Tekan Lanjut ▶. Visual besar = dengan protokol; panel kecil kanan atas = tanpa protokol. Tidak perlu menekan apa pun.', pr: 'Jawaban atas masukan mentor: gangguan dirancang sendiri, dan aksi di tahap leading (koordinasi S&D, RAE) membuat SPBU tidak sampai kosong. Tunjuk tabel kanan: jam tunggu dan opportunity loss.', ar: '(Opsional) Artist "S&D" mengangkat papan "Kapal dipercepat".', tk: 'Tanda 5 detik sebelum habis.' } },
  { t: 'KPI dan rekomendasi', dur: 33, mode: 4, tab: 'kpi', scenario: 'bali', policy: 'protocol', at: T(20, 12), run: false, cam: 'iso', stress: 0.8,
    cap: 'Versi pertama: baru indikator 5 yang diuji data aktual. Rekomendasi: sahkan sebagai turunan PKD, lengkapi data, uji bertahap di Bali, siapkan kesepakatan dengan Pemda sejak masa normal.',
    cue: { op: 'Tekan Lanjut ▶. Panel kanan membuka tab KPI.', pr: 'Tutup dengan keterbatasan dan empat rekomendasi; jadwal bulan 1–5.', ar: '(Opsional) Semua artist kembali ke posisi normal; satu memegang kartu "Uji coba bayangan".', tk: 'Tanda selesai.' } },
];

// ---------- markdown sederhana → HTML
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inl = s => escH(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
export function md2html(md) {
  const L = md.split('\n'); let h = '', i = 0;
  while (i < L.length) {
    const l = L[i];
    if (/^\s*$/.test(l)) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,3}) (.*)/))) { h += `<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`; i++; continue; }
    if (l.startsWith('|')) { const rows = []; while (i < L.length && L[i].startsWith('|')) { rows.push(L[i]); i++; } const cells = r => r.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim()); const head = cells(rows[0]); const body = rows.slice(2).map(cells); h += `<div style="overflow-x:auto"><table><thead><tr>${head.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; continue; }
    if (/^\s*[-*] /.test(l)) { h += '<ul>'; while (i < L.length && /^\s*[-*] /.test(L[i])) { h += `<li>${inl(L[i].replace(/^\s*[-*] /, ''))}</li>`; i++; } h += '</ul>'; continue; }
    if (/^\s*\d+\. /.test(l)) { h += '<ol>'; while (i < L.length && /^\s*\d+\. /.test(L[i])) { h += `<li>${inl(L[i].replace(/^\s*\d+\. /, ''))}</li>`; i++; } h += '</ol>'; continue; }
    if (l.startsWith('> ')) { h += `<p class="note">${inl(l.slice(2))}</p>`; i++; continue; }
    let p = l; i++; while (i < L.length && L[i].trim() && !/^(#|\||\s*[-*] |\s*\d+\. |> )/.test(L[i])) { p += ' ' + L[i]; i++; } h += `<p>${inl(p)}</p>`;
  }
  return h;
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const MANUAL = `# Manual operator (Irsan, cadangan: Krisna)

> Prototipe Akademik ALP Kelompok 9 — Bukan Sistem Operasional Resmi Pertamina. Angka hasil simulasi adalah keluaran model SPBU representatif, bukan data operasional.

## 1. Prinsip layar: satu tombol utama
- **Empat mode di atas**: Replay Bali (data apa adanya), Tanpa protokol, Dengan protokol, Bandingkan. Pilihan yang sama muncul sebagai **Kebijakan** di tab Atur.
- **Panel kanan selalu empat tab, di semua mode**: **Atur** (skenario, kebijakan, preset Normal/Panik/Pasokan terganggu, variabel dalam kelompok Permintaan & perilaku, Pasokan, Layanan SPBU, Aturan protokol; tombol **i** menjelaskan tiap variabel beserta nilai bawaannya; ubahan ditandai titik kuning dan baru berlaku setelah **Terapkan**), **Kerangka** (alur protokol, tangga tahap, kartu berjalan, koordinasi Pemda; di Replay: yang tercatat terjadi), **Indikator** (tujuh indikator, kelompok A/B/C, rumus indikator 4), **Metrik** (angka sekarang, lalu bagian lipat: tanpa vs dengan protokol, KPI, opportunity loss, pertanyaan penilai, uji ketahanan, log, BCP).
- **Tampilan ringkas** (bawaan): empat tab yang sama, dua grafik, tanpa catatan teknis dan analisis lanjutan. **☰ Menu → Tampilan lengkap** menambah kelompok Data & model, sapuan parameter, sensitivitas ambang, grafik ketiga dan keempat. Pilihan tersimpan di peramban.
- **Tema terang dan gelap**: tombol ◐ di kanan atas atau tombol **N**. ☰ Menu → Tema berganti otomatis (ikut perangkat) → terang → gelap.
- **Bilah bawah** berisi semua yang dibutuhkan saat demo: ▶ Jalan/Jeda, kecepatan, ◀ adegan, **Lanjut ▶**, tombol **Aksi**, ⚡ Gangguan, ⋯ Kendali (dan Grafik di tampilan lengkap).
- **Tombol Aksi** menyala oranye hanya ketika protokol meminta keputusan (verifikasi SBM, kartu aksi). Tekan tombol itu atau Enter. Saat tidak ada yang perlu dilakukan, tombol redup.
- **⚡ Gangguan** berisi lima pemicu: pasokan, lonjakan permintaan, panic buying, stok habis, operator kurang.
- **⋯ Kendali** membuka laci berisi semua tombol lain, dikelompokkan dan diberi penjelasan: tahap (SBM), kartu aksi, Pemda, respons lapangan, reset darurat.
- **☰ Menu** di kanan atas: tampilan ringkas/lengkap, tema, mode presentasi, panduan, KPI, BCP, paket dan unduhan, tangkapan layar, layar penuh, pintasan, reset darurat.

## 2. Persiapan (15 menit sebelum tampil)
1. Buka tautan artefak di Chrome atau Edge terbaru; zoom peramban 100%; resolusi 1920×1080.
2. Tunggu "Menyiapkan simulasi…" hilang. Tombol 3D di kanan atas visual aktif bila 3D berjalan; bila muncul label merah "2D · alasan", tampilan 2D dipakai dengan engine yang sama.
3. Pilih tema yang paling terbaca di proyektor (◐ atau **N**; ruang terang biasanya lebih cocok tema terang). Tekan **T** (mode presentasi) lalu **F** (layar penuh). Di mode presentasi bilah bawah tersembunyi; tekan **O** untuk memunculkannya.
4. Tekan **0** dua kali (reset darurat) agar keadaan awal bersih.

## 3. Menjalankan demo 5 menit
1. Tekan **▶ Demo 5 menit** di kanan atas (atau Lanjut ▶ di bawah).
2. Setiap adegan menyiapkan mode, tanggal, kamera, kecepatan, dan tab panel kanan, lalu berhenti sendiri di akhir rentangnya.
3. Tekan **Lanjut ▶** (atau →) untuk adegan berikutnya; ◀ (atau ←) untuk kembali.
4. Adegan 6: simulasi melambat saat tombol Aksi menyala "Verifikasi SBM: Waspada". Tekan tombol itu atau Enter. Bila lupa, verifikasi otomatis pada batas 30 menit protokol.
5. Penghitung waktu ada di tengah bilah bawah: kuning pada 80%, merah bila lewat. Durasi dapat diubah di ☰ Menu → Paket dan unduhan → Cue sheet.

## 4. Empat mode dan empat tab panel (untuk menjelajah)
Mode dipilih hanya di bilah atas. Panel kanan selalu berisi empat tab yang sama, di semua mode dan di tampilan ringkas maupun lengkap. Bilah bawah hanya berisi ▶ Jalan, kecepatan, tombol Aksi (muncul saat protokol meminta keputusan), dan ⚡ Intervensi; tombol adegan muncul saat demo berjalan.

| Mode | Isi |
|---|---|
| 1 Replay Bali | Data harian 1–22 Okt (slide 2) diputar apa adanya, tahap uji retrospektif (slide 11) |
| 2 Tanpa protokol | SPBU berjalan seperti kejadian nyata; bisa diganggu sendiri; lingkar panic buying |
| 3 Dengan protokol | Alur 6 langkah, tujuh indikator, verifikasi SBM, kartu aksi, koordinasi Pemda |
| 4 Bandingkan | Dua lari dengan seed sama berdampingan (panel kecil = tanpa protokol), KPI, opportunity loss |

| Tab panel | Isi |
|---|---|
| Atur | Skenario, preset (Normal, Panik, Pasokan terganggu), lima variabel kunci (tekanan pemberitaan, pengali kedatangan, lead time kiriman, jeda persetujuan Pemda, pool operator), lalu **Variabel lainnya** terlipat. Klik nama variabel untuk penjelasan dan nilai bawaannya. Ubahan diberi titik kuning dan berlaku setelah **Terapkan**; preset langsung berlaku. |
| Kerangka | Alur 6 langkah, tangga tahap, verifikasi yang menunggu, kartu berjalan, koordinasi Pemda; bagian lipat: kendali manual (verifikasi SBM, naikkan tahap, jalankan kartu, tombol Pemda), semua kartu aksi, lingkar panic buying. Di Replay: yang tercatat terjadi dan akar masalah. |
| Indikator | Kelompok A/B/C dan tujuh indikator dengan ambang; bagian lipat: cara hitung indikator 4. |
| Metrik | Angka sekarang (stok, antrean, tunggu, terlayani, batal antre, stok habis), lalu lima bagian lipat: Data Bali dan uji retrospektif; Hasil tanpa vs dengan protokol (tabel, KPI, opportunity loss); 12 pertanyaan penilai (dijalankan di mode Bandingkan); Analisis lanjutan (uji ketahanan, Monte Carlo; sapuan dan sensitivitas di tampilan lengkap); Log dan BCP. |

## 5. Membaca tahap dan indikator
- Waspada: salah satu kelompok di ambang Waspada (kelompok A dihitung bila 2 dari 3 indikator sepakat). Indikator 5 Waspada bila ketahanan stok < 0,90 hari, BBM masuk < 70% normal, atau proyeksi stok terminal dari S&D < 3 hari. Isi tahap Waspada sengaja murah: pemantauan ketat dan koordinasi.
- Krisis: indikator 4 atau 5 Krisis, atau dua kelompok Krisis. Darurat: indikator 4 atau 5 Darurat, atau 4/5 Krisis dan kelompok lain Darurat.
- Tahap diverifikasi SBM ≤ 30 menit; turun satu tahap setelah 24 jam di bawah ambang; usulan cabut pembatasan setelah 3 hari Normal.
- Tanpa protokol, layar menulis "SETARA …" karena tahap tidak dinyatakan resmi.
- Indikator dengan data dimatikan (tab What-if → Parameter) tampil "Unverified" dan tidak ikut menetapkan tahap.

## 6. Pintasan
| Tombol | Fungsi |
|---|---|
| Spasi | Jalan / jeda |
| → / ← | Adegan berikut / sebelumnya |
| Enter | Jalankan tombol Aksi |
| G D U S K | Gangguan: pasokan, lonjakan, panic buying, stok habis, operator kurang |
| Y E | Verifikasi SBM, naikkan tahap |
| I J A X L | Info Pemda, usulan, setujui, tolak, pembatasan |
| Q W Z | Operator cadangan, alokasi ulang, pisah jalur |
| M | Buka/tutup ⋯ Kendali |
| C V | Kamera berikut, 3D/2D |
| R B | Rewind, Bandingkan |
| T O F P | Presentasi, bilah di presentasi, layar penuh, tangkapan layar |
| N | Tema terang / gelap |
| 0 0 | Reset darurat |

## 7. Menjawab penilai
Tab 5 What-if → Pertanyaan: klik salah satu dari 12 pertanyaan. Simulator menjalankan dua lari penuh (seed sama), menampilkan hasil dan pengamatan otomatis, lalu melompat ke waktu yang relevan.

## 7a. Adegan 9: skenario buatan sendiri
Adegan 9 memakai skenario fiktif rancangan kelompok (kapal terlambat Hari 3, isu medsos Hari 7) sesuai masukan mentor 8 Des. Label "Skenario fiktif, bukan data" tampil di layar. Visual besar = dengan protokol; panel kecil = tanpa protokol. Tabel kanan memuat jam tunggu dan opportunity loss.

## 8. Bila ada masalah
Lihat Fallback darurat. Urutan cepat: tombol 2D → 0 0 → muat ulang halaman → versi mandiri → tangkapan layar per adegan.`;

const ARTIST = `# Paket pendukung artist (Anggit, Ratu, Rizka)

> Usulan teknis dari tim simulasi. Peran, karakter, dan tugas final artist menunggu keputusan konseptor acara dan panitia; dokumen ini tidak menetapkannya.

## 1. Kebutuhan aset visual
| Aset | Isi | Cara mendapatkan dari simulator |
|---|---|---|
| Model kendaraan | Motor, mobil, niaga, bus wisata | Pilih kamera "Antrean mobil" / "Antrean motor" di kanan atas, tekan P |
| Model SPBU | Kanopi putih dengan pita tiga warna, 4 pulau pompa, 8 nozzle, minimarket (toilet, musala, ATM), pos angin, tiang harga, area bongkar | Kamera "Sudut jalan" dan "Pandangan atas" |
| Model operator | Rompi oranye (reguler), biru muda (cadangan) | Kamera "Operator" |
| Mobil tangki | Datang, bongkar, pergi | Kamera "Mobil tangki" saat label "Bongkar … KL" tampil |
| Signage | Papan info stok, papan pembatasan, info resmi | Muncul otomatis mengikuti keadaan engine |
| Grafik krisis | Data Bali 1–22 Okt, ketahanan stok, perbandingan | Mode 1 dan 4 (grafik bawah) |
| Background | Langit siang/malam mengikuti jam simulasi | Pilih jam 18.00–19.00 untuk suasana senja |
| Ikon indikator | Angka 1–7 berwarna tahap | Tab Protokol → Indikator |
| Animasi perpindahan tahap | Warna tahap, alur 6 langkah, pita "Tahap" di grafik stok | Adegan 6 |
| Transisi Rewind | Efek garis dan jam mundur | Adegan 5 atau tombol R |
| Visual kartu aksi | Kartu dengan PIC, batas waktu, hitung mundur | Tab Protokol → Kartu aksi |
| Screenshot tiap adegan | 10 PNG | Jalankan tiap adegan, tekan P di titik puncak |

Tidak ada logo resmi Pertamina di simulator; warna merah-biru-hijau hanya terinspirasi identitas visual. Aset yang dibuat ulang sebaiknya juga tanpa logo resmi kecuali panitia memperoleh izin.

## 2. Bila artist melakukan peragaan langsung (opsional)
| Adegan | Posisi | Gerakan | Dialog singkat (usulan) | Properti simbolis | Sinkronisasi layar |
|---|---|---|---|---|---|
| 1 | Kiri panggung: pembeli; tengah: operator | Antre pelan, satu per satu | — | Nozzle mainan, papan "SPBU" kardus | Mulai saat jam 06.30 tampil |
| 2 | Sopir tangki masuk dari kanan | Berhenti, angkat papan | "Kiriman hari ini dipotong." | Papan "Kiriman dipotong" | Saat baris 4 Okt tersorot |
| 3 | Pembeli bertambah | Satu per satu ikut antre (FOMO), tanpa kontak | "Katanya besok habis!" | Jeriken kardus kosong | Saat diagram lingkar muncul |
| 4 | Pemda di sisi kanan | Angkat kartu | "Pembatasan berlaku 17 Oktober." | Kartu "Pembatasan 17 Okt" | Saat garis 17 Okt di grafik |
| 5 | Semua | Berjalan mundur ke posisi awal | — | — | Mengikuti efek REWIND |
| 6 | SBM di tengah | Angkat kartu | "Terverifikasi: Waspada." | Kartu "Terverifikasi" | Saat operator menekan tombol Aksi |
| 7 | Pengawas di pintu masuk | Arahkan sebagian barisan ke papan "SPBU penyangga" | "Stok tersedia di SPBU sebelah, silakan." | Papan panah "SPBU penyangga" | Saat kartu K2 berjalan |
| 8 | Dua sisi panggung | Diam, menunjuk layar | — | Papan "Tanpa" dan "Dengan protokol" | Saat panel kecil tampil |
| 9 | Kembali normal | Membungkuk penutup | — | Kartu "Uji coba bayangan" | Saat KPI tampil |

## 3. Keselamatan
- Dilarang memakai BBM asli, api, korek, alat pengisian sungguhan, atau jeriken berisi cairan.
- Properti dari kardus, kertas, atau plastik kosong; tanpa ujung tajam; jalur jalan penonton tetap bebas.
- Tidak ada kontak fisik dalam adegan "berdesakan".`;

const REHEARSAL = `# Checklist gladi teknis

## H-1
- [ ] Buka artefak di laptop presentasi dan laptop cadangan; catat hasil 3D atau 2D di masing-masing.
- [ ] Jalankan 10 adegan dengan ▶ Demo 5 menit lalu Lanjut ▶; catat waktu nyata tiap adegan; sesuaikan durasi di ☰ Menu → Paket → Cue sheet.
- [ ] Uji mode presentasi (T), layar penuh (F), bilah kendali di presentasi (O), tombol Aksi oranye di adegan 6.
- [ ] Uji reset darurat (0 0) di tengah adegan 7.
- [ ] Uji tampilan 2D (V) dan semua 10 preset kamera (C).
- [ ] Simpan tangkapan layar tiap adegan (P) dan unduh versi mandiri (.html) ke laptop.
- [ ] Unduh hasil (.json) dan data per jam (.csv) sebagai cadangan grafik.
- [ ] Cetak cue sheet untuk operator, presenter, dan pencatat waktu.

## H-0, 2 jam sebelum
- [ ] Proyektor 1920×1080, mode extend atau mirror sesuai panitia; zoom peramban 100%.
- [ ] Notifikasi sistem dimatikan; daya laptop tersambung; mode tidur dimatikan.
- [ ] Koneksi internet dicek; bila tidak stabil, siapkan versi mandiri (tampilan 2D luring).
- [ ] Baca baris jarak jauh dari meja penilai terjauh: tahap, jam, empat ubin angka.

## 15 menit sebelum
- [ ] Muat ulang halaman, tunggu siap, tekan T lalu F, tekan 0 0.
- [ ] Tes satu tombol dan satu pintasan (Spasi lalu Spasi).
- [ ] Pencatat waktu siap dengan stopwatch; presenter memegang cue sheet.

## Sesudah tampil
- [ ] Simpan tangkapan layar hasil akhir dan unduh .json untuk dokumentasi.
- [ ] Catat pertanyaan penilai dan parameter what-if yang dipakai.`;

const FALLBACK = `# Fallback darurat

| Tingkat | Gejala | Tindakan | Waktu |
|---|---|---|---|
| 1 | 3D tersendat atau kosong | Tekan V (tampilan 2D, engine sama) | 2 detik |
| 2 | Keadaan kacau, tombol salah tekan | Tekan 0 dua kali (reset darurat), lalu → ke adegan yang sedang berjalan | 5 detik |
| 3 | Halaman macet | Muat ulang halaman; adegan dipilih ulang dengan → | 20 detik |
| 4 | Artefak tidak terbuka / internet putus | Buka berkas versi mandiri (.html) yang sudah diunduh; tampilan 2D berjalan tanpa internet | 30 detik |
| 5 | Laptop gagal total | Tayangkan tangkapan layar per adegan dari laptop cadangan atau flashdisk | 1 menit |
| 6 | Semua layar gagal | Presenter memakai cue sheet cetak dan tabel KPI cetak; narasi tanpa layar | segera |

## Bahan cadangan yang disiapkan sebelum hari H
- Versi mandiri: ☰ Menu → Paket dan unduhan → "Versi mandiri (.html)".
- Tangkapan layar 10 adegan (P di tiap adegan).
- Grafik before-after statis: tangkapan layar mode 4 dan berkas .csv per jam.
- Cue sheet cetak.

## Catatan uji luring
Versi mandiri diuji di Chromium tanpa akses internet: lihat Laporan pengujian. Mesin 3D dimuat dari CDN sehingga saat luring tampilan otomatis 2D.`;

const DICT = `# Kamus data

## Data historis Bali (slide 2, label D)
| Kolom | Satuan | Definisi | Sumber |
|---|---|---|---|
| Tanggal | 1–22 Okt 2026 | Hari kalender | Grafik slide 2 |
| Stok di SPBU | KL | Stok seluruh SPBU Bali | Data internal (D) |
| BBM masuk ke SPBU | KL | Penerimaan BBM seluruh SPBU Bali | Data internal (D) |
| BBM terjual | KL | Penjualan seluruh SPBU Bali | Data internal (D) |
| Ketahanan stok | hari | Stok ÷ penjualan normal 3.027 KL/hari (rata-rata 1–10 Okt); normal Bali 0,85–1,44 hari | Turunan, slide 6 |
| BBM masuk (% normal) | % | BBM masuk ÷ 3.003 KL/hari | Turunan, slide 2 |

## Ambang dari rumus (slide 9)
| Ambang | Rumus | Hasil |
|---|---|---|
| Titik pesan ulang (ROP) | (d × LT + z σ √LT) ÷ d | 0,80 hari |
| Stok Waspada | ROP + 0,1 hari margin pemantauan (masukan coach 7 Des) | < 0,90 hari, BBM masuk < 70%, atau proyeksi stok terminal < 3 hari |
| Stok Krisis | d × LT ÷ d | < 0,70 hari |
| Stok Darurat | tidak cukup sampai ritase berikut | < 0,33 hari |
| Indikator 1–3 | μ + 2σ / 3σ / 4σ per SPBU | angka tabel dipakai bila data historis belum cukup |
| KPI kenaikan penjualan | μ + 3σ | ≤ +16% |

## Tujuh indikator (slide 9)
| No | Indikator | Satuan | Waspada / Krisis / Darurat | Data | Waktu | Dasar |
|---|---|---|---|---|---|---|
| 1 | Volume per transaksi vs normal | % | +10 / +25 / +50 | QR MyPertamina, EDC | Leading | Asumsi |
| 2 | Frekuensi beli per kendaraan | × normal | 1,2 / 1,5 / 2 | QR MyPertamina | Leading | Asumsi |
| 3 | Laporan SPBU + cek AI percakapan publik | × normal | 2 / 5 / 10 (+ % panik, luas wilayah) | Laporan SPBU; AI kata kunci milik SBM | Leading | Asumsi |
| 4 | Beban layanan | % kapasitas | 70 / 85 / 100 | Transaksi per jam, nozzle | Leading | Teori antrean |
| 5 | Ketahanan stok + sinyal pasokan | hari | < 0,90, masuk < 70%, atau terminal < 3 hari / < 0,70 / < 0,33 | ATG, penerimaan BBM, proyeksi stok terminal (S&D) | Leading | Rumus + data |
| 6 | Waktu tunggu konsumen | menit | 10 / 30 / 60 | Hitungan pengawas | Lagging | Little's Law |
| 7 | SPBU kosong atau tutup di wilayah | % SPBU | ≥ 5 / ≥ 15 / ≥ 30 | ATG stok nol, laporan SPBU | Lagging | Asumsi |

Cara simulator menghitung: indikator 1–3 dari model perilaku (data QR dan percakapan belum tersedia; bagian "% panik" dan luas wilayah pada indikator 3 tidak dimodelkan); 4 dari kedatangan per jam ÷ (nozzle × 60 ÷ waktu layanan); 5 dari bacaan stok pukul 22.00 (per jam saat Waspada+), BBM masuk hari itu, dan proyeksi stok terminal dari S&D pukul 08.00 (hanya skenario yang memilikinya; skenario Bali tidak punya data terminal); 6 dari maks(rata-rata 40 kendaraan terakhir, Little's Law); 7 dari proksi kelangkaan wilayah (SPBU tetangga kosong saat ketahanan stok rata-rata < 0,45 hari) ditambah SPBU simulasi bila kosong, dari 7 SPBU.

## Keluaran per jam (.csv)
| Kolom | Arti |
|---|---|
| kebijakan | tanpa_protokol / dengan_protokol |
| jam_ke, hari, jam | indeks waktu simulasi |
| kedatangan, dilayani, batal | jumlah kendaraan |
| terjual_L | liter terjual pada jam itu |
| antrean_maks | antrean terpanjang pada jam itu |
| tunggu_rata_mnt | rata-rata tunggu kendaraan yang mulai dilayani |
| stok_L, ketahanan_hari | stok akhir jam dan stok ÷ penjualan normal |
| tahap_terdeteksi | 0–3 dari aturan tahap (tanpa verifikasi) |
| tahap_ditetapkan | 0–3 setelah verifikasi SBM (hanya protokol) |
| ind1–ind7 | nilai indikator akhir jam |
| P_persepsi | persepsi kelangkaan model (0–1) |
| pembatasan | 1 bila pembatasan Pemda berlaku |

## Kartu aksi
Kolom: ID, tahap, PIC, batas waktu (menit sejak terpicu), indikator terkait, efek di model, prasyarat, status (menunggu, aktif, selesai, terlambat, terhambat prasyarat, menunggu Pemda, ditolak), waktu picu, waktu selesai, manual/otomatis. Kartu D4 tidak punya batas waktu karena mengikuti keputusan Pemda, sehingga tidak dihitung dalam KPI ketepatan waktu.`;

const ASSUME = ({ cfg }) => `# Register asumsi

Label: **Data** (D/S dari PPT), **Rumus**, **Teori**, **Asumsi** (usulan tim atau pilihan model), **Kalibrasi** (dipilih agar model mendekati data Bali).

| ID | Komponen | Nilai di model | Label | Sumber / alasan | Cara memperkuat |
|---|---|---|---|---|---|
| A01 | SPBU representatif | ${cfg.normalKL} KL/hari, ${cfg.positions} nozzle, buka ${cfg.open[0]}–${cfg.open[1]} | Asumsi | Bukan SPBU nyata | Data per SPBU Bali |
| A02 | Pasokan harian | rasio BBM masuk Bali × penjualan normal SPBU | Data + asumsi | Slide 2 | Data kiriman per SPBU |
| A03 | Selisih neraca data | diterapkan 23.59 (bisa dimatikan) | Asumsi | Data stok tidak menutup neraca (lihat Catatan audit) | Klarifikasi definisi stok |
| A04 | Lead time | ${cfg.leadTimeDays} hari | Data (kunjungan) | Slide 3, 9: pesan 12.00–13.15, tiba ritase berikut (±17 jam) | Lead time per SPBU Bali |
| A05 | Ritase | 5 slot (04, 08, 12, 16, 20) | Asumsi | Ritase bergilir (slide 3) | Jadwal depo |
| A06 | Waktu layanan | overhead + volume ÷ ${cfg.flowLpm} L/mnt (±2 mnt) | Asumsi | Tidak ada di PPT | Ukur di SPBU |
| A07 | Komposisi kendaraan | motor 70%, mobil 23%, niaga 4%, wisata 3% | Asumsi | Tidak ada di PPT | Data transaksi QR |
| A08 | Volume normal | motor 3,5 L, mobil 25 L, niaga 45 L, wisata 35 L | Asumsi | Tidak ada di PPT | Data EDC |
| A09 | Profil kedatangan per jam | puncak 07–09, 16–19 | Asumsi | Pola umum | Data transaksi per jam |
| A10 | Volume saat panik | ${cfg.panicVolRatio}× normal pada P = 1 | Data lapangan (gambaran) | Slide 3: 15 L → 30–40 L | Data QR |
| A11 | Frekuensi saat panik | maks ${cfg.panicFreqMax}× | Kalibrasi | Slide 3: 1× → 2–3× per minggu | Data QR per nopol |
| A12 | Lingkar panic buying | g 0,10; sinyal stok kosong, antrean > 40, kabar, percakapan, kelangkaan wilayah | Kalibrasi | Grid search terhadap penjualan harian Bali; FOMO (slide 3) | Data per jam dan percakapan publik |
| A13 | Tekanan pemberitaan | 0 (kalibrasi); 0,8 dan 1,5 sebagai uji stres | Kalibrasi / uji stres | Media 11–23 Okt | Social listening |
| A14 | Kesabaran pelanggan | ${cfg.patienceMin} mnt; pindah SPBU ${cfg.reroute * 100}% | Asumsi | Teori antrean | Survei |
| A15 | Stok rumah tangga | menekan permintaan sesudah krisis (maks 25%) | Asumsi | Penjualan 19–22 Okt di bawah normal (slide 2) | Data penjualan |
| A16 | Pesan resmi satu pintu | efektivitas ${cfg.commEff}; juru bicara (D3) penuh | Asumsi | Slide 10: Comrel, angka terverifikasi | Uji komunikasi |
| A17 | Kepatuhan kartu tepat waktu | ${cfg.compliance * 100}%; jeda ${cfg.cardDelayFrac} × batas | Asumsi | Target ≥ 80% (slide 12) | Simulasi meja |
| A18 | Keputusan Pemda | ${cfg.approvalH} jam setelah usulan bila ada kesepakatan awal (N4) dan info awal (W4); ${cfg.approvalNoInfoH} jam bila tidak; berlaku 06.00 berikutnya | Asumsi | Slide 3: gubernur bersedia setelah beberapa hari tanpa kesepakatan | Kesepakatan dengan Pemda |
| A19 | Batas pembatasan Pemda | motor ${cfg.restrictCap.motor} L, mobil ${cfg.restrictCap.car} L per plat per hari; ganjil-genap ×${cfg.gangenFactor} | Asumsi | Tidak ada angka di PPT | Peraturan Pemda |
| A20 | Kuota per kendaraan dari QR (K3) | motor ${cfg.spbuCap.motor} L, mobil ${cfg.spbuCap.car} L per transaksi; niaga dikecualikan | Asumsi | Slide 10 tanpa angka; pengecualian layanan darurat dan logistik pangan | Kebijakan Retail |
| A21 | SPBU penyangga (K2) | hingga ${cfg.redirectShare * 100}% kendaraan baru dialihkan saat antrean > 25, berkurang bila wilayah langka | Asumsi | Slide 10 tanpa angka | Data SPBU penyangga |
| A22 | Respons historis (baseline) | prioritas kiriman 24 jam setelah stok habis; buka 24 jam mendadak; operator tambahan ±72 jam; pembatasan 17 Okt (Bali) | Data + asumsi | Slide 3, 4 | Kronologi resmi |
| A23 | Agregasi kelompok | A: ≥ 2 dari 3; B, C: maksimum | Data (aturan) + asumsi | Slide 8 (A); B, C pilihan model | Telaah ahli |
| A24 | Bacaan ATG | 22.00 harian; per jam saat Waspada+ | Data (aturan) | Slide 7 | Data ATG per jam |
| A25 | Sinyal BBM masuk | penerimaan hari itu ÷ penjualan normal < 70% | Data (aturan) | Slide 9 | Data penerimaan per SPBU |
| A26 | Indikator 7 | proksi kelangkaan wilayah, 7 SPBU | Asumsi | Model satu SPBU, bukan wilayah | Data stok nol per SPBU |
| A27 | Verifikasi SBM | ${cfg.verifyMin} mnt; mengonfirmasi kondisi saat diperiksa | Asumsi | Slide 8: ≤ 30 mnt | Simulasi meja |
| A28 | Episode krisis | kartu siaga ulang setelah kembali Normal | Asumsi | Tidak dibahas di PPT | Telaah ahli |
| A29 | Tampilan wilayah | SPBU tetangga kosong ∝ kelangkaan | Ilustrasi | Proksi, bukan lokasi nyata | Data SPBU wilayah |
| A30 | Ambang Waspada | ${cfg.th[5].w} hari = ROP 0,80 + margin 0,1 hari | Asumsi (masukan coach 7 Des) | Waspada hanya pemantauan ketat, jadi menyala lebih awal berbiaya kecil | Uji mundur kasus lain |
| A31 | Sinyal stok terminal | proyeksi stok terminal < ${cfg.th[5].term ?? 3} hari, dibaca 08.00 | Asumsi | Masukan Pak Daniel 8 Des; wawancara SBM Bali: ±1 Okt depot melapor stok tidak aman (kualitatif, tidak dipakai di skenario Bali) | Data harian stok terminal Manggis/Sanggaran |
| A32 | Efek W5 (percepat/belokkan kapal) | ${cfg.w5Restore * 100}% pasokan yang terpotong pulih mulai ${cfg.w5LeadDays} hari setelah kartu; hanya skenario non-historis | Asumsi | Contoh nyata: kapal tujuan NTB dibelokkan ke Bali (wawancara SBM) | Data planner S&D |
| A33 | Efek K5 (RAE) | +${cfg.raeTrucksPerDay} mobil tangki/hari selama ${cfg.raeDays} hari, mulai ${cfg.raeLeadH} jam setelah kartu; hanya skenario non-historis | Asumsi | Masukan Pak Daniel 8 Des | Data RAE S&D |
| A34 | Pemicu K6 operator Pertamina | buka 24 jam tanpa rotasi ≥ ${cfg.pertOpsDays} hari atau antrean ≥ ${cfg.pertOpsQueue} kendaraan selama ${cfg.pertOpsQueueH} jam; ${cfg.pertOpsCrew} operator | Asumsi | Mentor: 24 jam 1–2 hari masuk akal, seminggu perlu tambahan manpower; ambang ditentukan lewat simulasi (sapuan di Metrik › Sapuan parameter, skenario Makassar karena di sana tenaga yang membatasi) | Kesepakatan Retail |
| A35 | Kelelahan kumulatif | buka 24 jam tanpa rotasi lebih dari ${cfg.fatigueFreeDays} hari: waktu layanan +${cfg.fatigueSvcPerDay * 100}%/hari (maks +40%), nozzle diawaki −${cfg.fatiguePosPerDay * 100}%/hari (min 50%) | Asumsi | Wawancara SBM: operator kelelahan, sebagian SPBU menolak 24 jam | Data jam kerja operator |
| A36 | Nilai waktu konsumen | UMP Bali 2026 Rp3.207.459/bulan ÷ 173 jam; skenario 0,5× / 1× / 1,5× | Data publik + asumsi | Kepgub Bali 1011/03-M/HK/2025; pembagi 173 jam (PP 35/2021) | Survei nilai waktu |
| A37 | Skala wilayah opportunity loss | penjualan normal Bali ÷ penjualan normal SPBU representatif (±189 SPBU setara) | Asumsi | Semua SPBU dianggap berperilaku seperti SPBU representatif | Data per SPBU |
| A38 | Skenario fiktif | pasokan Hari 6–8 dipotong (70%, 55%, 55%), kapal terlambat diumumkan Hari 3, isu medsos Hari 7 | Fiktif (rancangan) | Masukan Pak Pram 8 Des: skenario buatan sendiri; pola Makassar (FOMO + pemadaman listrik) dari Pak Daniel | — |`;

const TRACE = `# Matriks keterlacakan slide → fitur (deck 13 slide)

| Slide | Isi | Fitur di simulator |
|---|---|---|
| 1 | Judul, project owner, mentor | Label prototipe akademik di setiap layar |
| 2 | Krisis BBM Bali dalam data; tahap bila protokol berlaku | Dataset BALI, tab 1 Replay Bali (grafik, tabel, sinyal BBM masuk), adegan 2–3 |
| 3 | Temuan lapangan dan wawancara | Lead time, ritase, parameter panik (15 → 30–40 L; 1× → 2–3×), FOMO di lingkar panic buying, respons historis |
| 4 | Kepner-Tregoe, PKD eksisting | Tab Respons aktual (akar masalah), baseline tanpa tahap dan kartu |
| 5 | Bow-tie | Pemicu di menu ⚡ Gangguan; pengaman = tahap dan kartu aksi |
| 6 | Pernyataan masalah, HMW, baseline | Kolom baseline KPI; definisi ketahanan stok |
| 7 | Cara kerja protokol (6 langkah) | Alur 6 langkah di tab Protokol → Alur; bacaan ATG per jam saat Waspada |
| 8 | Empat tahap dan aturan penetapan | Tangga tahap, verifikasi SBM ≤ 30 menit, turun 1 tahap setelah 24 jam |
| 9 | Tujuh indikator dan dasar ambang | Mesin indikator; indikator 5 + sinyal BBM masuk dan stok terminal; rincian rumus indikator 4; indikator 7 SPBU kosong di wilayah; status Unknown |
| 10 | Kartu aksi per tahap | 19 kartu (N1–D4, termasuk W5 koordinasi S&D, K5 RAE, K6 operator Pertamina) dengan PIC, batas waktu, efek, prasyarat, dan penanggung biaya |
| 11 | Uji retrospektif data Bali | replayBali, tab Bandingkan → Perbandingan bagian 1 |
| 12 | KPI | Dasbor KPI (hasil dan proses), empat kolom |
| 13 | Batas kajian dan rekomendasi | Adegan 10, register asumsi, laporan pengujian |
| Mentoring 8 Des (Pak Pram, Pak Daniel) | Grafik bar + garis; rumus indikator 4; skenario buatan sendiri; aksi leading lintas fungsi; titik penambahan operator Pertamina | Grafik Replay Bali; kotak rumus di tab Indikator; skenario fiktif dan adegan 9; kartu W5, K5; kartu K6 dan sapuan hari |
| Coaching 7 Des (Pak Yulianto) | Klaim "dini"; ambang 0,9; at whose cost; opportunity loss | Ambang Waspada 0,90; tabel sensitivitas tanpa "alarm palsu"; label biaya di kartu; opportunity loss dirupiahkan |
| Dokumen pendukung | BCP SPBU (DRA, BIA, RP) | Tab Bandingkan → BCP dan Menu → BCP |`;

const AUDIT = `# Catatan audit

Catatan perubahan, temuan data, dan keputusan model. Tidak ada data historis yang diubah; semua penyesuaian dicatat di sini.

## Tampilan dirampingkan (9 Des 2026, malam)
Permintaan: tombol dan panel jangan terlalu banyak. Semua fungsi tetap ada; yang berubah hanya letaknya. Engine, data, dan angka hasil tidak berubah.
1. **Bilah atas**: mode, Demo 5 menit, ☰ Menu. Tombol tema pindah ke Menu (tombol N tetap), tombol Presentasi hanya muncul untuk keluar dari mode presentasi.
2. **Visual**: satu pilihan tampilan berisi kamera 3D dan "2D · Denah" menggantikan tombol 3D/2D plus daftar kamera. Chip "Tanpa/Dengan protokol" dihapus karena mode sudah terlihat di bilah atas.
3. **Bilah bawah**: dari delapan kendali menjadi empat. Tombol adegan (◀, Lanjut ▶) hanya muncul saat demo atau presentasi; tombol Aksi hanya muncul bila ada keputusan menunggu. Laci "⋯ Kendali" dihapus: gangguan dan respons lapangan digabung dalam satu menu **⚡ Intervensi**; verifikasi SBM, naikkan tahap, jalankan kartu, dan tombol Pemda pindah ke tab Kerangka (bagian Kendali manual, tombol M); ulang skenario dan rewind pindah ke Menu. Tombol Grafik pindah ke Menu.
4. **Grafik**: tampilan ringkas menampilkan satu grafik dengan pilihan di judulnya (mis. Stok · Antrean · Tunggu); tampilan lengkap tetap menampilkan semua berdampingan.
5. **Tab Atur**: pilihan Kebijakan dihapus (sama dengan bilah atas); lima variabel kunci tampil, 21 lainnya terlipat dalam satu bagian. Tombol i diganti nama variabel yang bisa diklik; "Kembalikan bawaan" menjadi tautan.
6. **Tab Metrik**: sebelas bagian lipat diringkas menjadi lima.

## Peta SPBU pilot Bali dan panel empat tab (9 Des 2026, siang)
Engine, data historis, ambang bawaan, dan angka hasil model tidak berubah. Yang berubah: peta dan aset 3D/2D, serta susunan panel kanan.
1. **SPBU representatif wilayah pilot Bali**, bukan salinan satu SPBU nyata: nomor fiktif "00.000.00", tanpa logo. Arsitektur mengikuti ketentuan bangunan berarsitektur Bali (Perda Provinsi Bali No. 5 Tahun 2005): tiang kanopi berlapis bata merah dengan pita dan kepala paras, hiasan ukiran pada lis kanopi dan menara kecil di sudutnya, minimarket bata dengan atap limasan genteng dua susun, teras bertiang kayu, tembok penyengker (rendah di depan, 1,8–2 m di sisi dan belakang), tugu gerbang di kedua sisi pintu masuk, keluar, dan gerbang servis, bale bengong beratap alang-alang, pelinggih penunggun karang berkain poleng dengan tedung, pohon beringin berkain poleng, canang di pulau pompa, gerbang, dan tiang harga.
2. **Produk sesuai cakupan ALP**: Pertalite, Pertamax, Biosolar. Tiang harga memakai harga Oktober 2026 wilayah Bali–NTB–NTT: Pertalite Rp10.000, Pertamax Rp15.950, Biosolar Rp6.800 per liter (Pertamina Patra Niaga, dikutip media 1–31 Okt 2026). Harga ini hanya tampilan; engine menghitung liter, bukan rupiah per produk.
3. **Jalan raya dua jalur bermedian** seperti jalan by pass di Bali, lalu lintas lajur kiri: jalur dekat ke timur (dua lajur), median bertanam bugenvil dengan lampu dua lengan, bukaan median di depan pintu keluar dan gerbang servis (x 22–47) untuk mobil tangki yang datang dari timur. Kendaraan yang batal antre di jalan kini menepi ke lajur kanan dan melaju ke timur (tidak bisa memutar melintasi median).
4. **Lingkungan**: ruko dengan pilaster paras dan atap limasan, papan toko fiktif khas jalan wisata, rumah dengan angkul-angkul, pohon jepun (kamboja) dan kelapa, pura desa di seberang jalan dan di belakang SPBU (candi bentar, meru tumpang lima dan tujuh, bale kulkul, tedung), Gunung Agung dan Batur di cakrawala. Salah satu titik aparat kini pecalang (baju hitam, udeng putih); dua lainnya polisi. Penjor tidak dipasang karena Oktober 2026 bukan masa Galungan.
5. **Area blocking baru**: tembok penyengker, tugu gerbang, bale bengong, pelinggih, beringin, delapan pohon jepun, median, dan tiang harga (kini di luar tembok timur, x 43) masuk daftar area blocking. Lokasi diperlebar ke x 38 agar mobil tangki leluasa; kamera Mobil tangki dipindah ke dalam tembok.
6. **Panel kanan empat tab tetap di semua mode**: Atur · Kerangka · Indikator · Metrik (lihat Manual operator bagian 4). Mode What-if dihapus dari navigasi; isinya pindah ke Atur (variabel) dan Metrik (pertanyaan penilai, sapuan, Monte Carlo). Pertanyaan penilai kini dijalankan di mode Bandingkan agar hasilnya langsung berdampingan. Mode 2 dan 3 dinamai ulang "Tanpa protokol" dan "Dengan protokol" sesuai pilihan kebijakan. Penggeser panik di mode 2 tidak lagi langsung menghitung ulang; semua variabel kini berlaku lewat Terapkan (preset langsung berlaku).

## Area blocking: kendaraan dan aset tidak lagi tumpang tindih (9 Des 2026, pagi)
Engine, data, ambang, dan angka hasil model tidak berubah. Yang berubah adalah cara posisi kendaraan digambar.
1. **Setiap kendaraan punya persegi blocking** seukuran model 3D terbesar di kelasnya: motor 2,05 × 0,82 m, mobil 4,8 × 1,9 m, niaga 6,45 × 2,12 m, bus 8,6 × 2,3 m, mobil tangki 11,3 × 2,6 m. Tampilan 2D menggambar kendaraan persis seukuran persegi ini.
2. **Setiap aset tetap punya area blocking**: pulau pompa (termasuk tiang pelindung, dispenser, tiang kanopi, dan operator yang berdiri di atasnya), minimarket, ATM, tiang teras, pompa angin, tiang harga, papan info stok, papan pembatasan, papan info resmi, tanaman depan, pagar tangki pendam, tenda dan dispenser tambahan, aparat, warga, pohon kelapa di tepi lokasi, dan deret ruko.
3. **Aturan gerak**: kendaraan hanya maju bila persegi di depannya (ditambah jarak aman yang membesar dengan kecepatan) kosong; antrean hanya merayap ke ruang kosong; kendaraan baru hanya muncul di tempat kosong. Kendaraan yang menuju pompa mengikuti lajur antreannya sampai kepala antrean, tidak lagi memotong lurus melintasi lokasi.
4. **Tata letak disesuaikan agar setiap lintasan bebas aset**: kepala antrean dipindah ke ujung utara lajur pembagi (x = -14,5 untuk mobil dan campuran, -10 untuk motor) dan menghadap selatan, sehingga setiap lajur pompa dicapai dengan satu belokan; putaran balik antrean campuran dilebarkan menjadi 9 m agar bus muat; jarak lajur pompa dari sumbu pulau 2,0 m (sebelumnya 1,9 m); belokan keluar digeser ke x = 14,5 agar ekor bus sudah lewat ujung pulau; pagar tangki pendam, tiang harga, papan info resmi, papan pembatasan, dan aparat dipindah; operator berdiri di atas pulau di samping dispenser.
5. **Waktu yang dipadatkan**: pada 2 menit simulasi per detik, sekitar 3 kendaraan selesai dilayani tiap detik, lebih banyak daripada yang muat di lajur keluar. Kendaraan yang sudah selesai dilayani tetapi tidak mendapat celah dalam 0,6 detik memudar (0,4 detik) alih-alih menembus kendaraan lain. Pada uji 150 detik di 2 menit/detik, 124 dari 489 kendaraan yang dilayani memudar; sisanya melaju keluar. Kendaraan yang membatalkan antre di dalam lokasi juga memudar; yang di jalan berputar balik ke lajur seberang bila ada ruang.
6. **Angka "m di jalan" sedikit berubah** karena panjang antrean yang muat di dalam lokasi berubah: campuran ±77 → ±61 m, mobil ±23 → ±44 m, motor ±77 → ±66 m. Jumlah kendaraan antre dari engine tidak berubah.

## Aset 3D gaya anime realistis (9 Des 2026)
Tidak ada perubahan pada engine, data, ambang, atau angka hasil model. Yang berubah hanya tampilan 3D dan posisi kamera.
1. **Gaya visual**: bayangan bertingkat (cel shading) dengan bayangan kebiruan, garis tepi gelap selebar tetap di layar, langit bergradasi dengan awan kumulus, gunung di kejauhan, kabut tipis, bintang dan cahaya lampu di malam hari, lampu depan kendaraan menyorot saat gelap.
2. **Ciri SPBU Indonesia**: kanopi putih dengan pita biru-hijau-merah dan nomor SPBU fiktif "00.000.00" (tanpa logo); dispenser dengan papan produk (kini Pertalite, Pertamax, Biosolar; lihat catatan 9 Des siang), layar total-liter-harga, nozzle dan selang; pelindung pulau kuning dan ujung pulau bergaris kuning-hitam; APAR dan tempat sampah di tiap pulau; rambu dilarang merokok, matikan mesin, dan dilarang memakai HP; panah arah, tulisan MASUK dan KELUAR; trotoar bercat hitam-putih; minimarket 24 jam dengan ATM, pintu toilet dan musala (kubah kecil); pos angin dan nitrogen; tiang harga dengan harga ilustrasi; area bongkar dengan tutup tangki berwarna, pipa ventilasi, dan garis kuning.
3. **Lingkungan**: deret ruko dua-tiga lantai dengan papan nama toko fiktif, tiang listrik dan kabel, lampu jalan, warung tenda di seberang, rumah beratap genteng, pohon dan kelapa.
4. **Kendaraan dan orang**: MPV, hatchback, SUV, pikap bermuatan, truk boks, minibus, bus pariwisata, motor matic dan bebek dengan pengendara berhelm (sebagian berboncengan, sebagian berjaket hijau ojek daring tanpa logo), pelat kuning untuk kendaraan niaga; operator berseragam merah, operator cadangan biru, aparat, dan beberapa warga.
5. **Kamera lebih rendah dan sinematik**: kamera utama kini "Sudut jalan" (tinggi 11 m, sebelumnya 40 m); kamera antrean, dispenser, operator, dan tangki setinggi mata atau sedikit di atasnya. Kamera "Pandangan atas" dan "Wilayah" tetap dari atas.
6. Harga di tiang harga hanya ilustrasi; nama toko, nomor SPBU, dan seluruh bangunan fiktif.

## Tampilan ringkas, gerak mulus, model 3D realistis (8 Des 2026, larut malam)
Tidak ada perubahan pada engine, data, ambang, atau angka hasil model (uji bagian E dijalankan ulang, keluaran sama). Yang berubah tampilan dan animasi.
1. **Tampilan ringkas menjadi bawaan**: tab What-if, tab panel ketiga dan seterusnya (Log, Kartu aksi, BCP, Analisis), grafik ketiga dan keempat, catatan teknis, dan tombol Presentasi disembunyikan. Semua fitur tetap ada lewat ☰ Menu → Tampilan lengkap. Adegan demo hanya memakai dua tab pertama, jadi demo tidak terpengaruh.
2. **Tema terang dan gelap**, mengikuti perangkat (atau tema penampil artefak) bila tidak dipilih. Grafik ikut menyesuaikan warna teks dan label ambang.
3. **Gerak kendaraan dihaluskan**: posisi tidak lagi dilompatkan pada kecepatan demo; sudut lintasan dibulatkan; kendaraan berakselerasi dan mengerem; arah hadap mengikuti lintasan; roda berputar sesuai jarak tempuh. Lompatan hanya terjadi saat waktu simulasi diloncat (rewind, pilih tanggal, ganti adegan).
4. **Mobil tangki dianimasikan dalam waktu nyata** (datang, bongkar, pergi) agar tidak berkedip pada 40–240 mnt/detik. Konsekuensinya, lama bongkar di layar dipadatkan (1,6–6 detik) dan tidak sebanding dengan waktu simulasi. Kapan dan berapa KL BBM masuk tetap dari engine.
5. **Model 3D prosedural**: sedan dengan kaca dan lampu, motor dengan pengendara berhelm, truk, bus, mobil tangki berwarna merah-biru-hijau (tanpa logo), petugas berbentuk manusia, pohon, lampu jalan, langit bergradasi dengan matahari yang bergerak mengikuti jam simulasi, lampu kanopi dan lampu kendaraan menyala malam hari. Kualitas turun otomatis (resolusi, lalu bayangan) bila perangkat lambat.
6. Waktu simulasi kini tetap mengikuti kecepatan yang dipilih pada perangkat lambat (sebelumnya melambat bila frame rate rendah). Visual tetap dihaluskan.
7. Kamera "Mobil tangki" dipindah ke sisi tenggara agar tidak terhalang gedung dan pohon.
8. Tampilan 2D: kendaraan bersudut membulat dengan kaca, atap, dan bayangan; mobil tangki memiliki kabin dan tangki terpisah.

## Masukan mentoring 8 Des dan coaching 7 Des (8 Des 2026, malam)
Perubahan ini mengubah angka hasil model; laporan pengujian bagian E memuat hasil sesudahnya.
1. **Ambang Waspada ketahanan stok 0,90 hari** (sebelumnya 0,80 = titik pesan ulang). Diputuskan pemilik proyek simulator mengikuti saran coach: Waspada berisi pemantauan ketat dan koordinasi, sehingga menyala lebih awal berbiaya kecil. Deck slide 9 masih menulis 0,80 dan perlu diselaraskan tim.
2. Tabel sensitivitas tidak lagi memakai istilah "alarm palsu"; kolomnya kini "hari Waspada sebelum krisis".
3. Indikator 5 mendapat sinyal ketiga: proyeksi stok terminal dari S&D < 3 hari (masukan Pak Daniel: pasokan terminal terkendala sebagai indikator leading). Hanya skenario yang memiliki data terminal; skenario Bali tidak diubah karena data terminal harian belum ada.
4. Kartu baru: W5 (berkoordinasi dengan S&D untuk percepatan/belokkan kapal), K5 (berkoordinasi untuk RAE), K6 (Pertamina menambah operator bila SPBU buka 24 jam tanpa rotasi ≥ N hari atau antrean panjang bertahan; rotasi dari pool operator tetap biaya SPBU). Di skenario Bali, W5 dan K5 tidak menambah pasokan karena pasokan mengikuti data.
5. Setiap kartu kini mencantumkan penanggung biaya (SPBU, Pertamina Retail, Pertamina S&D, Comrel, atau Pemda), mengikuti jawaban Pak Daniel: biaya operasional SPBU default ditanggung SPBU.
6. Kelelahan kumulatif ditambahkan: SPBU buka 24 jam tanpa rotasi lebih dari 2 hari melambat. Ini memengaruhi baseline dan protokol.
7. Skenario fiktif "kapal terlambat + isu medsos" dan adegan demo 9 (masukan Pak Pram: simulasi dengan gangguan rancangan sendiri). Diberi label "Skenario fiktif, bukan data".
8. Opportunity loss dirupiahkan (jam tunggu × nilai waktu dari UMP Bali 2026) di tab Bandingkan dan KPI (masukan coach).
9. Grafik data Bali kini batang (BBM masuk vs terjual) dan garis (sisa stok), serta kotak rumus indikator 4 dengan angka langsung (masukan Pak Pram).
10. Durasi adegan disesuaikan agar total tetap ±5 menit (5:05) dengan 10 adegan.
11. **Perlu dicek tim:** jam pembacaan ATG pada data stok Bali belum diketahui (pertanyaan Pak Pram). Hasil uji retrospektif bergantung pada jam itu.

## Perbaikan alur dan UI/UX (8 Des 2026, malam)
Tidak ada perubahan pada engine, data, ambang, atau angka hasil model. Yang berubah hanya tampilan dan alur.
1. KPI "Kenaikan penjualan puncak" sebelumnya tertulis dalam "hari"; kini dalam persen.
2. Pilihan kecepatan 30 mnt/detik ditambahkan; sebelumnya adegan 8 menampilkan pilihan kecepatan kosong.
3. Kotak "Berlaku" di alur Pemda tidak lagi menulis "hari ke-2 Darurat" (aturan lama, lihat no. 5 bagian berikut); kini "06.00 setelah keputusan".
4. Catatan BCP menyebut "dokumen BCP", bukan "slide 19".
5. Respons lapangan di laci Kendali (operator cadangan, alokasi ulang, pisah jalur, pembatasan manual) kini benar-benar berlaku di kedua kebijakan, termasuk lari pembanding, sesuai teks di laci.
6. Sapuan parameter, Monte Carlo, dan uji ketahanan kini memutar ulang tindakan operator yang tercatat, sama seperti tabel Perbandingan.
7. Penggeser di tab Simulasi (pemberitaan, sensitivitas panik, pesan resmi) kini menghitung ulang simulasi dari awal sampai jam sekarang. Sebelumnya tekanan pemberitaan baru berpengaruh setelah simulasi dimuat ulang.
8. What-if → Parameter: tombol menjadi "Terapkan perubahan ▶" (oranye) bila ada parameter yang diubah tetapi belum dijalankan; seed tampil tanpa titik ribuan.
9. Adegan 3 dimulai 11 Okt 17.00 (40 mnt/detik) agar antrean meluber sejak awal; adegan 6 dimulai 19.30 agar muat 40 detik; adegan 7 memakai 40 mnt/detik dan kamera isometrik; adegan 8 memakai kamera isometrik (SPBU dengan protokol), panel pembanding diperlebar sampai bahu jalan dan labelnya menampilkan antrean serta stok tanpa protokol.
10. Grafik: label ambang tidak lagi bertumpuk, legenda memakai nama pendek atau dua baris bila sempit, label tanggal tetap di dalam grafik.
11. Panel Alur: enam langkah protokol tampil 3 × 2 agar terbaca; judul kartu berjalan ikut menghitung kartu yang baru selesai.
12. Ponsel: label prototipe akademik menjadi pita di atas visual sehingga tidak menutupi tombol 3D/2D.
13. Tampilan 2D: label gedung dan tangki menyesuaikan ukuran sehingga tidak terpotong di panel kecil.

## Pembaruan ke deck 13 slide (8 Des 2026)
1. Indikator 5 kini mencakup sinyal BBM masuk < 70% (slide 9); replay harian menghasilkan Waspada 4 Okt seperti slide 2 dan 11.
2. Indikator 7 berganti dari kesiapan operator menjadi SPBU kosong atau tutup di wilayah (slide 9). Kesiapan personel menjadi syarat tahap Normal (kartu N2), bukan indikator.
3. Kartu aksi diganti sesuai slide 10 (SPBU penyangga, kuota QR, kiriman darurat dari terminal lain, satu juru bicara). Kartu D4 tidak lagi "hari ke-2 Darurat"; pembatasan mengikuti keputusan Pemda.
4. Perbandingan 1 tidak lagi memakai klaim "pembatasan 14 Okt, 3 hari lebih awal". Yang dibandingkan sesuai slide 11: sinyal pertama, Krisis dinyatakan, Pemda diberi tahu, dan usulan pembatasan sampai ke Pemda (12 Okt vs pembatasan nyata 17 Okt).
5. KPI proses mengikuti slide 12: "Pembatasan berlaku hari ke-2 Darurat" dihapus; "Kesepakatan awal dengan Pemda sejak tahap Normal" ditambahkan (masukan, bukan hasil).
6. Bacaan ATG saat Waspada+ menjadi per jam (slide 7), sebelumnya tiap 6 jam.
7. **Perlu diselaraskan tim:** slide 10 (kartu W4: info awal ke Pemda ≤ 12 jam saat Waspada) berbeda dengan slide 11 (Pemda diberi tahu 11 Okt, padahal Waspada sudah 4 Okt). Replay harian mengikuti tabel slide 11; simulator dinamis menjalankan kartu slide 10, sehingga di model Pemda sudah diberi tahu sejak 4 Okt.
8. **Penafsiran:** slide 8 menulis "Waspada: cukup 1 sinyal", slide 10 menulis "salah satu kelompok di ambang Waspada". Simulator memakai rumusan kelompok (kelompok A tetap 2 dari 3).
9. "Wilayah naik bila ≥ 5% SPBU Krisis" tidak dimodelkan karena simulator mewakili satu SPBU.
10. BCP tidak lagi menjadi slide; modul BCP tetap ada sebagai dokumen pendukung (slide 13 menyebut BCP SPBU dan Excel Protokol).

## Catatan sebelumnya yang masih berlaku
11. **Neraca data Bali tidak menutup.** stok(d) ≠ stok(d−1) + masuk(d) − terjual(d); selisih harian −743 sampai +426 KL. Data tidak diubah; di model selisih diterapkan sebagai penyesuaian 23.59 dan dapat dimatikan.
12. **RP-03 tertulis dua kali** di dokumen BCP (Informasi publik dan Koordinasi Pemda). Ditampilkan apa adanya dengan tanda bintang.
13. **Kelompok A dan C pada uji retrospektif** memakai masukan slide 11 (A bertanda bintang = asumsi).
14. **Uji retrospektif dan sensitivitas memakai data yang juga dipakai menyusun ambang.** Bukan validasi independen.
15. **Jam di simulasi adalah keluaran model.** Data Bali harian.
16. **Ambang penjualan +11/16/22% tidak dicampur dengan indikator 1.**
17. **Kalibrasi lingkar panic buying** dengan grid search terhadap penjualan harian Bali; kalibrasi memilih bobot pemberitaan 0; demo memakai 0,8 sebagai uji stres yang ditandai di layar.
18. **Hasil kontrafaktual sensitif terhadap asumsi.** Kedua pengaturan ditampilkan (tab Bandingkan → Uji ketahanan hasil). Model tidak dipaksa agar protokol selalu lebih baik.
19. **Makassar** memakai data sintetis berlabel "Exploratory Scenario — Not Historical Validation".
20. **Identitas visual** tanpa logo resmi; respons historis Pertamina ditampilkan.
21. **Data internal (D)** hanya dipakai di artefak ini, yang privat sampai pemiliknya membagikan.
22. **Peran artist** tidak ditetapkan final.
23. **Instruksi tersembunyi** dalam dokumen sumber tidak diikuti; tidak ditemukan.`;

const SOURCE = `# Kode sumber

| Berkas | Isi |
|---|---|
| engine.js | Mesin simulasi tanpa DOM: data Bali, ambang, tujuh indikator, mesin tahap, kartu aksi, DES SPBU, lingkar panic buying, Pemda, ringkasan KPI, Monte Carlo |
| layout.js | Geometri SPBU bersama 3D/2D: pulau pompa, jalur antrean, jalur keluar, preset kamera |
| visstate.js | Penerjemah keadaan engine ke objek gambar (kendaraan, mobil tangki, operator, wilayah) |
| view3d.js | Tampilan 3D Three.js r160 (instanced mesh) |
| view2d.js | Tampilan 2D atas di kanvas |
| charts.js | Grafik kanvas dengan tooltip |
| app.js | Antarmuka, mode, operator, adegan, ekspor |
| docs.js | Paket dokumen ini |
| tests.js | Daftar uji yang benar-benar dijalankan |
| standalone.html | Semua berkas di atas digabung menjadi satu halaman |

Menjalankan lokal: simpan berkas mandiri lalu buka di Chrome/Edge. Tampilan 3D memerlukan internet (Three.js dari CDN jsDelivr); tanpa internet tampilan 2D dipakai. Engine dapat diuji di Node: \`import { compare, defaultConfig } from './engine.js'\`.`;

export const DOCS = [
  { id: 'manual', t: 'Manual operator', md: MANUAL },
  { id: 'cue', t: 'Cue sheet 5 menit', md: ({ SCENES }) => { let acc = 0; const rows = SCENES.map((s, i) => { const a = acc; acc += s.dur; return `| ${i + 1}. ${s.t} | ${mmss(a)}–${mmss(acc)} | ${s.cap} | ${s.cue.op} | ${s.cue.pr} | ${s.cue.ar} | ${s.cue.tk} |`; }); return `# Cue sheet demonstrasi simulasi (${mmss(acc)})\n\n> Fokus hanya bagian demonstrasi simulasi; bukan naskah presentasi kelompok. Operator: Irsan. Presenter: Krisna dan Ananda (sesuai rundown). Cue artist bersifat opsional dan menunggu konfirmasi konseptor acara.\n\n| Adegan | Waktu | Keterangan di layar | Operator (Irsan) | Presenter | Artist (opsional) | Pencatat waktu |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n## Aturan pencatat waktu\n- Beri tanda 5 detik sebelum adegan selesai; penghitung di tengah bilah bawah berubah kuning pada 80% dan merah bila lewat.\n- Bila tertinggal > 20 detik, operator boleh melewati adegan 5 (Rewind) dengan menekan Lanjut ▶ dua kali; adegan 6 tetap dijalankan.`; } },
  { id: 'artist', t: 'Paket artist', md: ARTIST },
  { id: 'rehearsal', t: 'Checklist gladi', md: REHEARSAL },
  { id: 'fallback', t: 'Fallback darurat', md: FALLBACK },
  { id: 'dict', t: 'Kamus data', md: DICT },
  { id: 'assume', t: 'Register asumsi', md: ASSUME },
  { id: 'trace', t: 'Keterlacakan', md: TRACE },
  { id: 'audit', t: 'Catatan audit', md: AUDIT },
  { id: 'tests', t: 'Laporan pengujian', md: () => TESTS },
  { id: 'source', t: 'Kode sumber', md: SOURCE },
];
