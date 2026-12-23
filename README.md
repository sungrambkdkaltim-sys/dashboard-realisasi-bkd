# Dashboard Realisasi Anggaran BKD Provinsi Kalimantan Timur

Dashboard web untuk memantau realisasi anggaran Badan Kepegawaian Daerah (BKD) Provinsi Kalimantan Timur: pagu, realisasi, sisa anggaran, rincian LRA bulanan, capaian per wewenang, dan prognosis SILPA. Mendukung tahun anggaran 2025, 2026, dan 2027.

**Demo:** https://sungrambkdkaltim-sys.github.io/dashboard-realisasi-bkd/

## Daftar Isi

- [Fitur](#fitur)
- [Arsitektur](#arsitektur)
- [Struktur Repositori](#struktur-repositori)
- [Struktur Data](#struktur-data)
- [API Apps Script](#api-apps-script)
- [Pemetaan PA/KPA, PPTK, dan Bidang](#pemetaan-pakpa-pptk-dan-bidang)
- [Instalasi dan Deployment](#instalasi-dan-deployment)
- [Pemeliharaan](#pemeliharaan)
- [Keamanan](#keamanan)
- [Keterbatasan](#keterbatasan)
- [Pemecahan Masalah](#pemecahan-masalah)
- [Rencana Pengembangan](#rencana-pengembangan)

## Fitur

**Landing page (`index.html`)**
- Ringkasan angka terbaru, grafik tren bulanan, serapan per bidang, dan kewenangan PA/KPA.
- Menampilkan data tahun 2026 (`TAHUN` di `landing.js`); belum berganti otomatis mengikuti tahun kalender.
- Bila gagal memuat data, angka bawaan HTML tetap tampil.

**Dashboard: Ringkasan Eksekutif**
- Kartu Pagu, Realisasi, Sisa, dan Serapan (%) untuk bulan berjalan. Untuk tahun lampau dipakai bulan terakhir yang berisi realisasi; untuk tahun yang belum berjalan dipakai Januari.
- Penanda APBD Perubahan (APBD-P) beserta selisihnya terhadap pagu murni.
- Pemilih tahun (2025, 2026, 2027) yang berlaku untuk seluruh dashboard. Tahun awal mengikuti tahun kalender.
- Auto-refresh 5 menit (opsional), cocok untuk layar monitor.

**Tab**

| Tab | Isi |
|---|---|
| Overview | Tren realisasi (miliar rupiah) dan persentase serapan per bulan |
| Kurva Target | Kurva S: target vs realisasi |
| Realisasi per Unit | Grafik dan tabel Pagu/Realisasi/Sisa untuk 6 Bidang |
| Capaian PA/KPA | Rincian berjenjang PPTK → Kegiatan → Sub Kegiatan, cetak dan Excel per PPTK. Pemetaan berbeda per tahun anggaran |
| Rincian LRA Bulanan | Tabel LRA lengkap, pencarian, unduh Excel, cetak |
| Prognosis | Proyeksi serapan dan SILPA per kondisi (snapshot). Hanya untuk tahun di `TAHUN_PROGNOSIS` (saat ini 2026); tahun lain menampilkan "masih dalam perhitungan" |
| Perbandingan | Pagu dan realisasi antar tahun per kode rekening, grafik, dan unduh Excel |

**Kontrol kualitas data**
- Baris dengan Realisasi > Pagu ditandai merah.
- Rekonsiliasi total tabel bulanan terhadap `Master_Realisasi`.
- Pemeriksaan keseimbangan Pagu, Serapan, dan SILPA pada tab Prognosis.

**Antarmuka**
- Responsif, dengan mode gelap/terang.
- Panel **Tampilan** (ikon palet di navbar): mode gelap dan 10 template warna. Landing page mengikuti warna yang dipilih. Template warna dashboard berlaku saat mode terang; warna grafik tidak ikut berubah.
- Klik titik atau batang grafik untuk membuka rincian bulan tersebut.
- Tautan langsung ke tampilan tertentu: `dashboard.html?tahun=2027&tab=tabel&bulan=Januari`.
- Hasil pencarian tetap menampilkan baris Program/Kegiatan/Sub Kegiatan sebagai konteks, dengan subtotal dihitung ulang.

## Arsitektur

```mermaid
flowchart LR
    A[SIPD Kemendagri] -->|input manual| B[Google Sheets]
    B --> C[Google Apps Script Web App]
    C -->|JSON| D[index.html + dashboard.html di GitHub Pages]
```

| Lapisan | Teknologi |
|---|---|
| Frontend | HTML, JavaScript, Tailwind CSS (CDN) |
| Grafik | Chart.js |
| Ekspor Excel | ExcelJS (LRA bulanan berformat), SheetJS (per PPTK) |
| Ikon dan font | Font Awesome, Plus Jakarta Sans dan Space Grotesk (Google Fonts) |
| Backend | Google Apps Script (`Code.gs`) |
| Basis data | Google Sheets |
| Hosting | GitHub Pages |

Tidak ada proses build.

**Perilaku backend**
- Cache memakai `CacheService` (30 menit) per sheet. Cache sheet yang diedit dihapus otomatis lewat `onEdit`.
- Cache prognosis hanya 5 menit, karena `onEdit` tidak menangkap edit di spreadsheet lain.
- Rentang baris dibaca dinamis dengan `getLastRow()`.
- Waktu pembaruan data dicatat di sel `Z1` pada sheet `Master_Realisasi*`.

**Ketahanan frontend:** permintaan yang gagal dicoba ulang otomatis hingga 2 kali dengan jeda bertahap.

## Struktur Repositori

```
.
├── index.html        # Landing page
├── landing.js        # Pengisian data landing page
├── dashboard.html    # Dashboard (tampilan dan logika)
├── shared.js         # Logika bersama: SCRIPT_URL, parser, pemetaan PA/KPA/PPTK/Bidang
├── perbandingan.js   # Tab Perbandingan antar tahun
├── theme.css         # Gaya dashboard (tidak memengaruhi cetak)
├── tema.js           # Daftar template warna (dipakai dashboard dan landing page)
├── theme-panel.js    # Panel Tampilan di dashboard
├── landing-theme.js  # Penerapan warna pilihan di landing page
├── assets/           # Foto untuk landing page
├── logo-bkd.png      # Gambar pratinjau saat tautan dibagikan
├── logo-header.png   # Logo navbar dan footer landing page
└── README.md
```

`Code.gs` berada di proyek Apps Script, bukan di repositori ini.

## Struktur Data

Data bersumber dari [SIPD Kemendagri](https://sipd.kemendagri.go.id/penatausahaan/dashboard) dan dimasukkan secara manual ke Google Sheets.

### Penamaan sheet per tahun

| Tahun | Master | Sheet bulanan |
|---|---|---|
| 2026 | `Master_Realisasi` | `Januari` … `Desember` |
| Tahun lain (2025, 2027, dst.) | `Master_Realisasi_<tahun>` | `<tahun>-Januari` … `<tahun>-Desember` |

Nama sheet harus persis. Pada 2026, Oktober memiliki dua snapshot: `Oktober` (murni) dan `Oktober-P` (perubahan).

### Sheet Master

Satu baris per bulan. Dashboard mencocokkan nama kolom secara longgar (tidak peka huruf besar/kecil, boleh ada tambahan seperti `(%)` atau `(Rp)`).

| Kolom | Keterangan |
|---|---|
| `Bulan` | `Januari` s.d. `Desember`, serta `Oktober-P` bila ada |
| `Pagu`, `Realisasi`, `Sisa` | Nilai rupiah |
| `Persentase` | Serapan (%) |
| `Target` | Target kumulatif (%) untuk Kurva S |
| `Realisasi BKD`, `Realisasi UPTD` | Realisasi per unit |
| `Realisasi PA`, `Realisasi KPA 1`, `Realisasi KPA 2` | Realisasi per wewenang |
| `Realisasi KPA 3` | Hanya untuk tahun dengan pemetaan v2026 (2025 dan 2026). Dihapus untuk 2027 |
| `Status Anggaran` | Opsional. Isi `Perubahan` untuk APBD-P |
| `Pagu Murni` | Opsional. Pagu sebelum perubahan |

Pada pemetaan v2027, `Realisasi KPA 1` diisi realisasi BKD induk di luar Penyediaan Gaji dan Tunjangan ASN, dan `Realisasi KPA 2` diisi realisasi UPTD.

### Sheet bulanan

| Baris | Isi |
|---|---|
| 1 | Judul laporan |
| 2 | Nama instansi |
| 3 | Header kolom |
| 4 dst. | Data |

| Kolom | A | B | C | D | E | F |
|---|---|---|---|---|---|---|
| Isi | Kode Rekening | Uraian | Pagu | Realisasi | Sisa | % |

Tingkat hierarki ditentukan dari bentuk kode rekening:

| Pola kode | Tingkat |
|---|---|
| `5.03` | Total |
| `5.03.0.00…` | Unit organisasi |
| 7 karakter | Program |
| 12 karakter | Kegiatan |
| ≥ 16 karakter, diawali `5.03` | Sub Kegiatan |
| Lainnya (mis. `5.1.…`) | Rincian belanja |

Hanya baris rincian belanja yang dijumlahkan, sehingga tidak terjadi hitung ganda.

### Data Prognosis

Setiap tahun anggaran yang memiliki prognosis punya spreadsheet sendiri (ID didaftarkan di `PROGNOSIS_SS_IDS` pada `Code.gs`). Setiap tab mewakili satu kondisi (snapshot).

| Kolom | Isi |
|---|---|
| B–F | Penanda hierarki (jenis belanja, program, kegiatan, sub kegiatan, rekening) |
| G | Pagu |
| H | Potensi serapan |
| J | Potensi tidak terserap (SILPA) |
| L | Tidak dapat dilaksanakan |
| N | Tidak selesai |
| P | Sisa kontrak |
| M, O, Q | Keterangan |

Pembacaan berhenti pada baris `TOTAL` di kolom B. Tahun yang tidak ada di `TAHUN_PROGNOSIS` (`shared.js`) menampilkan kartu "masih dalam perhitungan" di dashboard dan landing page, tanpa memanggil backend. Format prognosis tahun baru belum tentu sama dengan 2026; sesuaikan `parsePrognosis` bila berbeda.

## API Apps Script

Semua permintaan memakai `GET` dengan parameter `tahun`.

| Parameter tambahan | Respons |
|---|---|
| (tidak ada) | Data Master: array, atau `{ data, updatedAt }` |
| `bulan=Juli` | Array 2 dimensi isi sheet bulanan |
| `mode=prognosis` | Daftar `[{ sheet, kondisi }]` untuk tahun tersebut |
| `mode=prognosis&sheet=…` | `{ data }` isi tab prognosis |

Bila gagal (termasuk sheet atau prognosis tahun itu belum ada), respons berisi `{ error }`.

## Pemetaan PA/KPA, PPTK, dan Bidang

Data tidak memiliki penanda wewenang. Aplikasi membaca tabel berurutan dari atas ke bawah sambil mengingat unit, kegiatan, dan sub kegiatan yang sedang dilalui. Pemetaan wewenang dan PPTK berbeda per tahun anggaran (`versiPemetaan` di `shared.js`: **v2026** untuk 2025–2026, **v2027** untuk 2027 dan seterusnya). Pemetaan Bidang sama untuk semua tahun.

Kode unit: BKD induk `5.03.0.00.0.00.01.0000`, UPTD `5.03.0.00.0.00.01.0002`.

### Wewenang

| Wewenang | v2026 | v2027 |
|---|---|---|
| PA | Penyediaan Gaji dan Tunjangan ASN (`5.03.01.1.02.0001`) | Sama |
| KPA 1 | Sekretariat, PPI ASN, Pengembangan ASN | Seluruh BKD induk selain PA (Sekretariat, PPI, Pengembangan, Mutasi, Pembinaan) |
| KPA 2 | Mutasi ASN, Pembinaan ASN | Seluruh UPTD |
| KPA 3 | UPTD Penilaian Kompetensi ASN | Tidak ada |

### PPTK

| PPTK | v2026 | v2027 |
|---|---|---|
| 1 | Sekretariat: `5.03.01.1.01` | Sekretariat: seluruh kegiatan `5.03.01` |
| 2 | Sekretariat: `5.03.01.1.02` (selain gaji ASN), `.03`, `.06`, `.08`, `.09` | PPI ASN: `5.03.02.1.01` |
| 3 | PPI ASN: `5.03.02.1.01` | Pengembangan ASN: `5.03.02.1.03` |
| 4 | Pengembangan ASN: `5.03.02.1.03` | Mutasi ASN: `5.03.02.1.02` |
| 5 | Mutasi ASN: `5.03.02.1.02` | Pembinaan ASN: `5.03.02.1.04` dan sub kegiatan `5.03.02.1.01.0008` |
| 6 | Pembinaan ASN: `5.03.02.1.04` dan sub kegiatan `5.03.02.1.01.0008` | UPTD: seluruh kegiatan UPTD |
| 7 | UPTD: seluruh kegiatan UPTD | Tidak ada |

**Pengecualian:** sub kegiatan `5.03.02.1.01.0008` selalu masuk Bidang Pembinaan ASN. Pada v2026 ia juga masuk KPA 2; pada v2027 ia masuk KPA 1.

**Bidang:** Sekretariat, PPI ASN, Mutasi ASN, Pengembangan ASN, Pembinaan ASN, UPTD.

## Instalasi dan Deployment

1. **Google Sheets:** siapkan sheet sesuai [Struktur Data](#struktur-data).
2. **Apps Script:** pasang `Code.gs`, lalu **Deploy → New deployment → Web app** dengan akses **Anyone**.
3. **Frontend:** ganti nilai `SCRIPT_URL` di `shared.js` dengan URL web app Anda.
4. **GitHub Pages:** unggah berkas, lalu buka **Settings → Pages** dan pilih branch yang dipakai.
5. **Meta tag:** bila domain berubah, sesuaikan `og:url`, `og:image`, dan `twitter:image` di `index.html` dan `dashboard.html`.

Untuk uji lokal:

```bash
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Pemeliharaan

**Memperbarui data:** isi sheet bulanan, lalu perbarui baris bulan terkait di Master tahun tersebut.

**Menambah tahun anggaran:**
1. Siapkan `Master_Realisasi_<tahun>` dan `<tahun>-Januari` … `<tahun>-Desember`. `Code.gs` tidak perlu diubah.
2. Tambahkan tahun ke `TAHUN_TERSEDIA` di `dashboard.html`.
3. Periksa apakah kode Program/Kegiatan atau pembagian wewenang berubah dibanding tahun sebelumnya. Bila ya, tambahkan versi pemetaan baru (lihat di bawah). Bila pembagiannya sama dengan versi terakhir, cukup sesuaikan ambang di `versiPemetaan`.
4. Prognosis (opsional): buat spreadsheet prognosisnya, tambahkan ID ke `PROGNOSIS_SS_IDS` di `Code.gs`, dan tambahkan tahunnya ke `TAHUN_PROGNOSIS` di `shared.js`. Cek dulu apakah formatnya sama dengan `parsePrognosis`.
5. Perbarui teks tahun yang ditulis langsung: `<title>`, meta description, dan Open Graph.

**Mengubah pemetaan:** ubah `WEWENANG`, `PPTK`, dan `KETERANGAN_WEWENANG` di `shared.js`. Untuk struktur baru, tambahkan versi baru (mis. `v2028`) dan sesuaikan `versiPemetaan`; jangan mengubah versi lama agar data tahun lampau tetap benar. Pemetaan Bidang ada di `classifyBidang`.

**Menambah template warna:** tambahkan satu baris di `TEMA` pada `tema.js`, dengan urutan nama, keterangan, warna navbar, aksen, latar lembut, dan warna sorot.

**Memperbarui backend:** gunakan **Deploy → Manage deployments → Edit → New version** agar URL tidak berubah.

## Keamanan

- Web app berakses **Anyone** berarti data dapat dibaca siapa pun yang mengetahui URL-nya. Jangan menaruh data pribadi atau rahasia di sheet yang dilayani.
- Jangan commit token atau API key. Simpan di **Script Properties** Apps Script.
- Input data dari SIPD sengaja tidak diotomatisasi, karena memerlukan penanganan kredensial.

## Keterbatasan

- Data diinput manual, jadi akurasinya bergantung pada proses input. Ini bukan data real-time dari SIPD.
- Bila kolom `Realisasi PA/KPA` kosong, grafik PA/KPA menampilkan nol (tidak ada data simulasi).
- Awal tahun, sebelum realisasi diinput, dashboard menampilkan nol; landing page tetap menampilkan tahun yang tertulis di `landing.js`.
- Prognosis hanya tersedia untuk tahun di `TAHUN_PROGNOSIS`; 2027 menunggu prognosis pertengahan tahun.
- Auto-refresh hanya memperbarui ringkasan dan grafik utama.
- Unduhan Excel LRA berisi seluruh data bulan, bukan hasil pencarian.
- Pemetaan wewenang ditulis langsung di kode (`shared.js`).
- Pilihan tampilan tersimpan di browser masing-masing (`localStorage`), tidak tersinkron antar perangkat. Template warna memakai `color-mix()` di landing page, sehingga memerlukan browser versi baru.
- Pustaka dimuat dari CDN, sehingga memerlukan koneksi internet.

## Pemecahan Masalah

| Gejala | Yang perlu diperiksa |
|---|---|
| "Gagal Memuat Data" | `SCRIPT_URL` dan akses web app (**Anyone**) |
| "Data '…' tidak ditemukan" | Nama sheet tahun tersebut harus persis sesuai [penamaan](#penamaan-sheet-per-tahun) |
| Data lama masih tampil | Cache, atau deployment belum versi terbaru |
| Bulan tidak bisa dimuat | Nama sheet harus sama persis |
| Selisih pada rekonsiliasi | Master dan sheet bulanan belum sinkron |
| Kartu PA/KPA tidak sama dengan rincian | Kolom `Realisasi KPA 1/2` di Master belum sesuai pemetaan tahun itu |
| Prognosis gagal dimuat | Deploy versi terbaru Apps Script, cek format kolom, dan cek ID di `PROGNOSIS_SS_IDS` |

## Rencana Pengembangan

- Prognosis 2027, setelah snapshot pertama tersedia dan formatnya diketahui.
- Pemilih tahun di landing page.
