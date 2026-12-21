# Dashboard Realisasi Anggaran BKD Provinsi Kalimantan Timur

Dashboard web untuk memantau realisasi anggaran Badan Kepegawaian Daerah (BKD) Provinsi Kalimantan Timur: pagu, realisasi, sisa anggaran, rincian LRA bulanan, capaian per wewenang, dan prognosis SILPA.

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

**Ringkasan Eksekutif**
- Kartu Pagu, Realisasi, Sisa, dan Serapan (%) untuk bulan berjalan.
- Penanda APBD Perubahan (APBD-P) beserta selisihnya terhadap pagu murni.
- Pemilih tahun (2025 dan 2026) yang berlaku untuk seluruh dashboard.
- Auto-refresh 5 menit (opsional), cocok untuk layar monitor.

**Tab**

| Tab | Isi |
|---|---|
| Overview | Tren realisasi (miliar rupiah) dan persentase serapan per bulan |
| Kurva Target | Kurva S: target vs realisasi |
| Realisasi per Unit | Grafik dan tabel Pagu/Realisasi/Sisa untuk 6 Bidang |
| Capaian PA/KPA | Rincian berjenjang PPTK → Kegiatan → Sub Kegiatan, cetak dan Excel per PPTK |
| Rincian LRA Bulanan | Tabel LRA lengkap, pencarian, unduh Excel, cetak |
| Prognosis | Proyeksi serapan dan SILPA per kondisi (snapshot), data 2026 |

**Kontrol kualitas data**
- Baris dengan Realisasi > Pagu ditandai merah.
- Rekonsiliasi total tabel bulanan terhadap `Master_Realisasi`.
- Pemeriksaan keseimbangan Pagu, Serapan, dan SILPA pada tab Prognosis.

**Antarmuka**
- Responsif, dengan mode gelap/terang.
- Klik titik atau batang grafik untuk membuka rincian bulan tersebut.
- Tautan langsung ke tampilan tertentu: `?tahun=2026&tab=tabel&bulan=Juli`.
- Hasil pencarian tetap menampilkan baris Program/Kegiatan/Sub Kegiatan sebagai konteks, dengan subtotal dihitung ulang.

## Arsitektur

```mermaid
flowchart LR
    A[SIPD Kemendagri] -->|input manual| B[Google Sheets]
    B --> C[Google Apps Script Web App]
    C -->|JSON| D[index.html di GitHub Pages]
```

| Lapisan | Teknologi |
|---|---|
| Frontend | HTML, JavaScript, Tailwind CSS (CDN) |
| Grafik | Chart.js |
| Ekspor Excel | ExcelJS (LRA bulanan berformat), SheetJS (per PPTK) |
| Ikon dan font | Font Awesome, Outfit (Google Fonts) |
| Backend | Google Apps Script (`Code.gs`) |
| Basis data | Google Sheets |
| Hosting | GitHub Pages |

Tidak ada proses build.

**Perilaku backend**
- Cache memakai `CacheService` (TTL 5 menit), dibersihkan lewat `onEdit`.
- Rentang baris dibaca dinamis dengan `getLastRow()`.
- Waktu pembaruan data dicatat di sel `Z1`.

**Ketahanan frontend:** permintaan yang gagal dicoba ulang otomatis hingga 2 kali dengan jeda bertahap.

## Struktur Repositori

```
.
├── index.html      # Seluruh tampilan dan logika dashboard
├── logo-bkd.png    # Gambar pratinjau saat tautan dibagikan
└── README.md
```

## Struktur Data

Data bersumber dari [SIPD Kemendagri](https://sipd.kemendagri.go.id/penatausahaan/dashboard) dan dimasukkan secara manual ke Google Sheets.

### Sheet `Master_Realisasi`

Satu baris per bulan. Nama kolom:

| Kolom | Keterangan |
|---|---|
| `Bulan` | `Januari` s.d. `Desember`, serta `Oktober-P` |
| `Pagu`, `Realisasi`, `Sisa` | Nilai rupiah |
| `Persentase` | Serapan (%) |
| `Target` | Target kumulatif (%) untuk Kurva S |
| `Realisasi BKD`, `Realisasi UPTD` | Realisasi per unit |
| `Realisasi PA`, `Realisasi KPA 1`, `Realisasi KPA 2`, `Realisasi KPA 3` | Realisasi per wewenang |
| `Status Anggaran` | Opsional. Isi `Perubahan` untuk APBD-P |
| `Pagu Murni` | Opsional. Pagu sebelum perubahan |

### Sheet bulanan

Nama sheet memakai nama bulan (`Januari`, `Februari`, dan seterusnya). Oktober memiliki dua snapshot: `Oktober` (murni) dan `Oktober-P` (perubahan).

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

Setiap tab pada spreadsheet prognosis mewakili satu kondisi (snapshot).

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

Pembacaan berhenti pada baris `TOTAL` di kolom B.

## API Apps Script

Semua permintaan memakai `GET` dengan parameter `tahun`.

| Parameter tambahan | Respons |
|---|---|
| (tidak ada) | Data `Master_Realisasi`: array, atau `{ data, updatedAt }` |
| `bulan=Juli` | Array 2 dimensi isi sheet bulanan |
| `mode=prognosis` | Daftar `[{ sheet, kondisi }]` |
| `mode=prognosis&sheet=…` | `{ data }` isi tab prognosis |

Bila gagal, respons berisi `{ error }`.

## Pemetaan PA/KPA, PPTK, dan Bidang

Data tidak memiliki penanda wewenang. Aplikasi membaca tabel berurutan dari atas ke bawah sambil mengingat unit, kegiatan, dan sub kegiatan yang sedang dilalui.

Kode unit: BKD induk `5.03.0.00.0.00.01.0000`, UPTD `5.03.0.00.0.00.01.0002`.

**Wewenang**

| Wewenang | Cakupan |
|---|---|
| PA | Penyediaan Gaji dan Tunjangan ASN (`5.03.01.1.02.0001`) |
| KPA 1 | Sekretariat, PPI ASN, Pengembangan ASN |
| KPA 2 | Mutasi ASN, Pembinaan ASN |
| KPA 3 | UPTD Penilaian Kompetensi ASN |

**PPTK**

| PPTK | Kegiatan |
|---|---|
| 1 (Sekretariat) | `5.03.01.1.01` |
| 2 (Sekretariat) | `5.03.01.1.02` (selain gaji ASN), `.03`, `.06`, `.08`, `.09` |
| 3 (PPI ASN) | `5.03.02.1.01` |
| 4 (Pengembangan ASN) | `5.03.02.1.03` |
| 5 (Mutasi ASN) | `5.03.02.1.02` |
| 6 (Pembinaan ASN) | `5.03.02.1.04` |
| 7 (UPTD) | Seluruh kegiatan UPTD |

**Pengecualian:** sub kegiatan `5.03.02.1.01.0008` masuk PPTK 6, KPA 2, dan Bidang Pembinaan ASN.

**Bidang:** Sekretariat, PPI ASN, Mutasi ASN, Pengembangan ASN, Pembinaan ASN, UPTD.

## Instalasi dan Deployment

1. **Google Sheets:** siapkan sheet sesuai [Struktur Data](#struktur-data).
2. **Apps Script:** pasang `Code.gs`, lalu **Deploy → New deployment → Web app** dengan akses **Anyone**.
3. **Frontend:** ganti nilai `SCRIPT_URL` di `index.html` dengan URL web app Anda.
4. **GitHub Pages:** unggah berkas, lalu buka **Settings → Pages** dan pilih branch yang dipakai.
5. **Meta tag:** bila domain berubah, sesuaikan `og:url`, `og:image`, dan `twitter:image`.

Untuk uji lokal:

```bash
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Pemeliharaan

**Memperbarui data:** isi sheet bulanan, lalu perbarui baris bulan terkait di `Master_Realisasi`.

**Menambah tahun anggaran:**
1. Siapkan sheet tahun baru dan sesuaikan `Code.gs`.
2. Tambahkan tahun ke `TAHUN_TERSEDIA` di `index.html`.
3. Ubah nilai awal `currentTahun`.
4. Perbarui teks tahun yang ditulis langsung: `<title>`, meta description, Open Graph, dan keterangan tab Prognosis.
5. Periksa apakah kode Program/Kegiatan berubah. Bila ya, perbarui pemetaan.

**Mengubah pemetaan:** periksa fungsi `classifyPptk`, `computePaKpaBreakdown`, dan `classifyBidang`, serta konstanta di dekatnya.

**Memperbarui backend:** gunakan **Deploy → Manage deployments → Edit → New version** agar URL tidak berubah.

## Keamanan

- Web app berakses **Anyone** berarti data dapat dibaca siapa pun yang mengetahui URL-nya. Jangan menaruh data pribadi atau rahasia di sheet yang dilayani.
- Jangan commit token atau API key. Simpan di **Script Properties** Apps Script.
- Input data dari SIPD sengaja tidak diotomatisasi, karena memerlukan penanganan kredensial.

## Keterbatasan

- Data diinput manual, jadi akurasinya bergantung pada proses input. Ini bukan data real-time dari SIPD.
- Jika seluruh kolom `Realisasi PA` bernilai kosong atau nol, grafik PA/KPA menampilkan **angka simulasi** dengan label peringatan.
- Auto-refresh hanya memperbarui ringkasan dan grafik utama.
- Unduhan Excel LRA berisi seluruh data bulan, bukan hasil pencarian.
- Pemetaan wewenang ditulis langsung di kode.
- Pustaka dimuat dari CDN, sehingga memerlukan koneksi internet.

## Pemecahan Masalah

| Gejala | Yang perlu diperiksa |
|---|---|
| "Gagal Memuat Data" | `SCRIPT_URL` dan akses web app (**Anyone**) |
| Data lama masih tampil | Cache 5 menit, atau deployment belum versi terbaru |
| Bulan tidak bisa dimuat | Nama sheet harus sama persis |
| Selisih pada rekonsiliasi | `Master_Realisasi` dan sheet bulanan belum sinkron |
| Prognosis gagal dimuat | Deploy versi terbaru Apps Script dan cek format kolom |

## Rencana Pengembangan

- Landing page sebagai `index.html`, dengan angka terisi otomatis.
- Dashboard dipindah ke `dashboard.html`.
- Logika bersama dipisah ke `shared.js`.
