# Pengolahan Citra Digital — Aplikasi Web (UAS)

Aplikasi pengolahan citra digital berbasis web yang dibangun secara mandiri menggunakan **HTML5, CSS3, dan Vanilla JavaScript (Canvas API)** tanpa ketergantungan framework eksternal maupun proses build. Seluruh pemrosesan citra dijalankan 100% di sisi klien (*client-side*).

- **NPM**: `2517051042` (digit terakhir `2`) → **Fitur Pilihan: Morfologi Citra**
- **Desain**: Minimalis & modern bernuansa biru gelap (*Midnight Sapphire*) dengan aksen *Champagne Gold*.

---

## Daftar Fitur

### Fitur Wajib
1. **Konversi Warna**
   - RGB ke Grayscale (`ITU-R BT.601`, `ITU-R BT.709`, dan `Average`)
   - RGB ke Biner (Thresholding manual, **Otsu Auto-Threshold**, dan opsi inversi)
   - RGB ke HSV (komposit + kanal individual `H`, `S`, `V` + tampilan perbandingan 4 kanal)
   - RGB ke YCbCr (komposit + kanal individual `Y`, `Cb`, `Cr` + tampilan perbandingan 4 kanal)
2. **Operasi Piksel**
   - **Aritmetika**: Penjumlahan (biasa & *alpha blend*), Pengurangan (biasa & absolut `|A−B|`), Perkalian, dan Pembagian
   - **Logika**: `AND`, `OR`, `NOT`, dan `XOR` (mode **Biner** maupun **Bitwise RGB 8-bit**)
   - **Intensitas**: *Brightness*, *Contrast*, dan *Image Negative* (dilengkapi kurva transformasi `s = T(r)`)
   - **Operasi Ambang**: *Global Thresholding* (manual / Otsu) dan *Adaptive Thresholding* (*Local Mean* dengan *integral image* & *Gaussian Weight*)
3. **Histogram Citra**
   - **Analisis**: Histogram Grayscale, Histogram RGB (toggle kanal R/G/B), dan Histogram Normalisasi (PDF `∑ p = 1.0` + kurva CDF)
   - **Pengolahan**: *Histogram Stretching* (Auto Min-Max, Persentil, Manual) dan *Histogram Matching / Specification* (preset distribusi & citra referensi)
4. **Transformasi Geometri**
   - Translasi, Rotasi (dengan opsi anti-crop), Scaling (kunci rasio aspek & ubah dimensi), dan Flipping (Horizontal, Vertikal, Keduanya)
   - Pilihan interpolasi **Bilinear** & **Nearest Neighbor**, penanganan tepi (*Gelap*, *Wrap*, *Replicate*), serta tampilan **Matriks Homogen 3×3**

### Fitur Pilihan (`NPM[9] = 2` · `2517051042` → Morfologi Citra)
- **Operasi Dasar**: *Erosion* (`A ⊖ B`) dan *Dilation* (`A ⊕ B`)
- **Operasi Kombinasi**: *Opening* (`A ∘ B`) dan *Closing* (`A • B`)
- **Structuring Element (SE)**:
  - Ukuran: `3×3`, `5×5`, `7×7`
  - Jenis: `Square`, `Rectangle`, `Cross`, `Diamond`, dan `Line` (sudut `0°`, `45°`, `90°`, `135°`)
- **Visualisasi**:
  - Pratinjau matriks biner SE interaktif beserta titik pusat (*origin*)
  - Mode **Perbandingan Semua (4 Operasi)** serentak menggunakan SE yang sama
  - *Diff Map* (hijau = piksel ditambah, merah = piksel dihapus)
  - Ekspor **Lembar Perbandingan PNG** siap pakai untuk laporan atau presentasi video

### Fitur Pendukung
- Mode tampilan **Berdampingan**, **Split Slider** (geser pembatas asli vs hasil), dan **Perbandingan**
- **Pixel Inspector** *real-time* (`XY`, `RGB`, `Gray`, `HSV`, `YCbCr`)
- **Panel Teori, Rumus & Analisis** otomatis di setiap metode (memudahkan rekaman video penjelasan)
- **6 Citra Sampel Prosedural** bawaan (bekerja 100% offline), termasuk *Siluet Morfologi* dan *Kontras Rendah*
- Dukungan **Upload Drag & Drop**, **Jadikan Hasil sebagai Input**, dan **Unduh PNG**

---

## Struktur Folder

```text
UAS/
├── index.html          # Kerangka utama aplikasi
├── css/
│   └── styles.css      # Sistem desain Midnight Sapphire & Champagne Gold
├── js/
│   ├── core.js         # Utilitas matematis, konversi warna dasar, Otsu, MSE/PSNR, statistik
│   ├── samples.js      # Generator citra sampel prosedural (Canvas)
│   ├── color.js        # Modul Konversi Warna
│   ├── pixel.js        # Modul Operasi Piksel
│   ├── histogram.js    # Modul Histogram & renderer grafik interaktif
│   ├── geometry.js     # Modul Transformasi Geometri & matriks 3×3
│   ├── morphology.js   # Modul Morfologi Citra (Fitur Pilihan NPM 042)
│   ├── theory.js       # Teori, rumus & analisis otomatis per fitur
│   └── app.js          # Orkestrator UI, state, event, split slider, ekspor PNG
└── README.md
```

---

## Cara Menjalankan Secara Lokal

1. Buka folder `UAS`
2. Klik dua kali file **`index.html`** — aplikasi langsung berjalan di browser (Chrome, Edge, Firefox) tanpa perlu server atau instalasi tambahan.

## Cara Deploy untuk Pengumpulan (Tautan Web & Kode Program)

1. Buat repository baru di **GitHub** (misal `pcd-uas-2517051042`), lalu upload seluruh isi folder `UAS` (bisa langsung lewat tombol *Add file → Upload files* di GitHub atau `git push`).
   - URL repository menjadi **Tautan Kode Program**.
2. Di repository GitHub, buka **Settings → Pages → Build and deployment**:
   - *Source*: `Deploy from a branch`
   - *Branch*: `main` / `/ (root)` → klik **Save**.
3. Tunggu 1–2 menit; link `https://<username>.github.io/pcd-uas-2517051042/` menjadi **Tautan Web**.
