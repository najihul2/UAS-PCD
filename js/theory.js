/* Panel Teori, Rumus Matematika & Analisis Dinamis Otomatis (Bahan Presentasi Video) */
window.PCD = window.PCD || {};

PCD.theory = (function () {
  'use strict';
  const { fmt, fmtInt } = PCD.core;

  function get(module, params, meta, statsIn, statsOut) {
    const m = params.method;

    // 1. KONVERSI WARNA
    if (module === 'color') {
      if (m === 'grayscale') {
        const formulas = {
          bt601: 'Y = 0.299·R + 0.587·G + 0.114·B   (ITU-R BT.601)',
          bt709: 'Y = 0.2126·R + 0.7152·G + 0.0722·B   (ITU-R BT.709)',
          average: 'Y = (R + G + B) / 3   (Rata-rata Linear)'
        };
        const f = meta.formula || 'bt601';
        return {
          title: 'RGB ke Grayscale',
          formula: formulas[f],
          desc: 'Menggabungkan tiga kanal warna (R, G, B) menjadi satu kanal intensitas keabuan [0–255]. Bobot hijau terbesar pada BT.601/BT.709 karena mata manusia paling sensitif terhadap spektrum hijau.',
          analysis: `Rata-rata intensitas berubah dari <b>${fmt(statsIn.mean, 1)}</b> menjadi <b>${fmt(statsOut.mean, 1)}</b> dengan entropi <b>${fmt(statsOut.entropy, 2)} bit</b>. Ukuran representasi kanal berkurang 3× (dari 24-bit menjadi 8-bit per piksel).`
        };
      }
      if (m === 'binary') {
        return {
          title: 'RGB ke Citra Biner (Thresholding)',
          formula: `g(x,y) = 255  jika f(x,y) ≥ T\ng(x,y) = 0    jika f(x,y) < T   (T = ${meta.threshold})`,
          desc: 'Mengubah citra grayscale menjadi dua tingkat intensitas saja: hitam (0, latar belakang) dan putih (255, objek foreground) berdasarkan nilai ambang T. Metode Otsu mencari T* otomatis yang memaksimalkan variansi antar-kelas.',
          analysis: `Dengan T = <b>${meta.threshold}</b> (saran Otsu: <b>${meta.otsu}</b>), terdapat <b>${fmt(meta.whitePct, 1)}%</b> piksel putih (${fmtInt(meta.white)} px) dan <b>${fmt(100 - meta.whitePct, 1)}%</b> piksel hitam (${fmtInt(meta.black)} px).`
        };
      }
      if (m === 'hsv') {
        return {
          title: 'RGB ke HSV (Hue, Saturation, Value)',
          formula: 'Cmax = max(R\', G\', B\'),  Δ = Cmax − Cmin\nH = sudut warna (0°–360°),  S = Δ / Cmax,  V = Cmax',
          desc: 'Memisahkan informasi warna murni (Hue), tingkat kejenuhan warna (Saturation), dan kecerahan (Value). Ruang HSV jauh lebih tahan terhadap perubahan pencahayaan sehingga populer untuk segmentasi warna.',
          analysis: `Rata-rata citra: Hue <b>${fmt(meta.avgH, 1)}°</b>, Saturation <b>${fmt(meta.avgS, 1)}%</b>, Value <b>${fmt(meta.avgV, 1)}%</b>. Gunakan tab <b>Perbandingan</b> untuk melihat dekomposisi ketiga kanal secara bersamaan.`
        };
      }
      if (m === 'ycbcr') {
        return {
          title: 'RGB ke YCbCr (ITU-R BT.601)',
          formula: 'Y  = 0.299R + 0.587G + 0.114B\nCb = 128 − 0.1687R − 0.3313G + 0.5B\nCr = 128 + 0.5R − 0.4187G − 0.0813B',
          desc: 'Memisahkan komponen luminansi (Y) dari komponen krominansi biru-kuning (Cb) dan merah-hijau (Cr). Format ini menjadi fondasi kompresi video/JPEG dan deteksi warna kulit.',
          analysis: `Rata-rata kanal: Y = <b>${fmt(meta.avgY, 1)}</b>, Cb = <b>${fmt(meta.avgCb, 1)}</b>, Cr = <b>${fmt(meta.avgCr, 1)}</b>. Sebagian besar detail struktur objek terkonsentrasi pada kanal Y.`
        };
      }
    }

    // 2. OPERASI PIKSEL
    if (module === 'pixel') {
      if (m === 'arithmetic') {
        const opMap = {
          add: {
            t: 'Aritmetika — Penjumlahan Citra',
            f: params.arithBlend
              ? `g(x,y) = α·A(x,y) + (1−α)·B(x,y)   (α = ${fmt(params.arithAlpha ?? 0.5, 2)})`
              : 'g(x,y) = clamp(A(x,y) + B(x,y), 0, 255)',
            d: 'Menjumlahkan nilai intensitas dua citra pada koordinat piksel yang sama. Digunakan untuk blending, double exposure, atau mengurangi noise acak lewat rata-rata beberapa frame.'
          },
          sub: {
            t: 'Aritmetika — Pengurangan Citra',
            f: params.arithAbs !== false
              ? 'g(x,y) = |A(x,y) − B(x,y)|   (Selisih Absolut)'
              : 'g(x,y) = clamp(A(x,y) − B(x,y), 0, 255)',
            d: 'Menghitung perbedaan intensitas antara citra A dan B. Umum dipakai dalam deteksi gerakan (background subtraction) dan mendeteksi perubahan objek.'
          },
          mul: {
            t: 'Aritmetika — Perkalian Citra',
            f: 'g(x,y) = (A(x,y) × B(x,y)) / 255',
            d: 'Mengalikan intensitas kedua citra yang dinormalisasi [0,1]. Area gelap pada citra B akan meredam intensitas citra A (masking & vignette).'
          },
          div: {
            t: 'Aritmetika — Pembagian Citra',
            f: `g(x,y) = clamp((A(x,y) / (B(x,y) + 1)) × ${params.arithScale ?? 128}, 0, 255)`,
            d: 'Membagi intensitas citra A terhadap B (dengan +1 untuk mencegah pembagian nol). Efektif untuk normalisasi pencahayaan tidak merata (flat-field correction).'
          }
        };
        const info = opMap[meta.op || 'add'];
        return {
          title: info.t,
          formula: info.f,
          desc: info.d,
          analysis: `Clipping atas (>255): <b>${fmt(meta.clipHighPct, 2)}%</b>, clipping bawah (<0): <b>${fmt(meta.clipLowPct, 2)}%</b>. Mean output: <b>${fmt(statsOut.mean, 1)}</b> (awal: ${fmt(statsIn.mean, 1)}).`
        };
      }
      if (m === 'logic') {
        const syms = { and: 'A ∧ B (AND)', or: 'A ∨ B (OR)', not: '¬A (NOT)', xor: 'A ⊕ B (XOR)' };
        return {
          title: `Operasi Logika — ${(meta.op || 'and').toUpperCase()}`,
          formula: meta.bitwise
            ? (meta.op === 'not'
                ? 'Bitwise 8-bit per kanal: g_c(x,y) = 255 − A_c(x,y)'
                : `Bitwise 8-bit per kanal: g_c(x,y) = A_c ${meta.op.toUpperCase()} B_c`)
            : `Biner: g(x,y) = ${syms[meta.op || 'and']}`,
          desc: meta.bitwise
            ? 'Menerapkan gerbang logika bit-demi-bit pada nilai 8-bit setiap kanal RGB, menghasilkan efek masking maupun pola warna interferensi.'
            : 'Operasi aljabar Boolean pada citra biner. AND dipakai untuk irisan/ROI masking, OR untuk penggabungan objek, NOT untuk inversi, dan XOR untuk mendeteksi perbedaan biner.',
          analysis: `Mode aktif: <b>${meta.bitwise ? 'Bitwise RGB (8-bit)' : 'Logika Biner'}</b>. Proporsi area terang/aktif pada output: <b>${fmt(meta.whitePct, 1)}%</b>.`
        };
      }
      if (m === 'intensity') {
        const mode = meta.mode || 'brightness';
        const info = {
          brightness: {
            t: 'Operasi Intensitas — Brightness',
            f: `g(x,y) = clamp(f(x,y) + b, 0, 255)   (b = ${params.brightness ?? 30})`,
            d: 'Menggeser seluruh histogram ke kanan (lebih terang, b > 0) atau ke kiri (lebih gelap, b < 0) secara seragam tanpa mengubah bentuk distribusi relatif.'
          },
          contrast: {
            t: 'Operasi Intensitas — Contrast',
            f: `g(x,y) = clamp(a·(f(x,y) − 128) + 128, 0, 255)   (a = ${fmt(params.contrast ?? 1.4, 2)})`,
            d: 'Mengatur kemiringan (slope) kurva transformasi di sekitar nilai tengah 128. Nilai a > 1 melebarkan jarak antar intensitas sehingga detail lebih tegas.'
          },
          negative: {
            t: 'Operasi Intensitas — Image Negative',
            f: 'g(x,y) = 255 − f(x,y)',
            d: 'Membalik seluruh rentang intensitas sehingga gelap menjadi terang dan sebaliknya. Berguna untuk menonjolkan detail putih/abu pada latar gelap (mis. citra medis/X-ray).'
          }
        }[mode];
        return {
          title: info.t,
          formula: info.f,
          desc: info.d,
          analysis: `Mean bergeser <b>${fmt(statsIn.mean, 1)} → ${fmt(statsOut.mean, 1)}</b>, std deviasi <b>${fmt(statsIn.std, 1)} → ${fmt(statsOut.std, 1)}</b>. Piksel tersaturasi (0 atau 255): <b>${fmt(meta.clippedPct, 2)}%</b>.`
        };
      }
      if (m === 'threshold') {
        if (meta.type === 'adaptive') {
          return {
            title: `Adaptive Thresholding (${meta.adaptMethod === 'gaussian' ? 'Gaussian' : 'Mean'})`,
            formula: `T(x,y) = ${meta.adaptMethod === 'gaussian' ? 'G_σ' : 'Mean'}(window ${meta.blockSize}×${meta.blockSize}) − C   (C = ${params.adaptC ?? 8})`,
            desc: 'Menghitung nilai ambang berbeda di setiap piksel berdasarkan rata-rata atau bobot Gaussian lingkungan lokalnya. Sangat unggul pada citra dengan pencahayaan tidak merata atau bayangan.',
            analysis: `Dengan jendela <b>${meta.blockSize}×${meta.blockSize}</b> dan konstanta C = <b>${params.adaptC ?? 8}</b>, area putih terdeteksi sebesar <b>${fmt(meta.whitePct, 1)}%</b>.`
          };
        }
        return {
          title: 'Global Thresholding',
          formula: `g(x,y) = 255 jika f(x,y) ≥ ${meta.threshold}, selain itu 0`,
          desc: 'Menggunakan satu nilai ambang konstan T untuk seluruh piksel citra. Efektif bila kontras objek dan latar belakang seragam serta histogramnya bersifat bimodal.',
          analysis: `Ambang manual: <b>${meta.threshold}</b> (rekomendasi otomatis Otsu: <b>${meta.otsu}</b>). Menghasilkan <b>${fmt(meta.whitePct, 1)}%</b> piksel putih.`
        };
      }
    }

    // 3. HISTOGRAM CITRA
    if (module === 'histogram') {
      if (m === 'gray') {
        const s = meta.stats || statsIn;
        return {
          title: 'Analisis Histogram Grayscale',
          formula: 'h(r_k) = n_k   untuk k = 0, 1, …, 255',
          desc: 'Menghitung frekuensi kemunculan setiap tingkat keabuan (0–255). Distribusi menumpuk di kiri berarti citra gelap, di kanan berarti terang, dan sempit di tengah berarti kontras rendah.',
          analysis: `Mean <b>${fmt(s.mean, 1)}</b>, Std <b>${fmt(s.std, 1)}</b>, Rentang Dinamis <b>${s.dynamicRange}</b> ([${s.min}..${s.max}]), Entropi <b>${fmt(s.entropy, 2)} bit</b>.`
        };
      }
      if (m === 'rgb') {
        const s = meta.stats || statsIn;
        return {
          title: 'Analisis Histogram RGB',
          formula: 'h_R(k), h_G(k), h_B(k)  dihitung terpisah per kanal',
          desc: 'Menampilkan distribusi intensitas masing-masing kanal merah, hijau, dan biru secara bersamaan untuk menganalisis dominansi warna (color cast) maupun clipping per kanal.',
          analysis: `Total piksel dianalisis: <b>${fmtInt(s.total)}</b>. Pergeseran puncak salah satu kanal menandakan warna tersebut lebih dominan pada citra.`
        };
      }
      if (m === 'normalized') {
        const s = meta.stats || statsIn;
        return {
          title: 'Histogram Normalisasi (PDF & CDF)',
          formula: 'p(r_k) = n_k / (M × N),   ∑ p(r_k) = 1.0\nCDF(r_k) = ∑_{j=0..k} p(r_j)',
          desc: 'Membagi setiap bin frekuensi dengan total jumlah piksel agar merepresentasikan probabilitas kemunculan intensitas (Probability Density Function), sehingga dapat dibandingkan lintas resolusi.',
          analysis: `Verifikasi total probabilitas: <b>∑ p(r_k) = ${fmt(meta.pdfSum, 4)}</b>. Entropi informasi citra: <b>${fmt(s.entropy, 2)} bit</b> (maks. 8.00 bit).`
        };
      }
      if (m === 'stretching') {
        const b = meta.before, a = meta.after;
        return {
          title: 'Histogram Stretching (Contrast Stretching)',
          formula: `s = ((r − ${meta.rMin}) / (${meta.rMax} − ${meta.rMin})) × 255`,
          desc: 'Meregangkan secara linear rentang intensitas sempit [r_min, r_max] agar memenuhi seluruh rentang dinamis [0, 255] sehingga kontras citra meningkat tanpa mengubah urutan intensitas.',
          analysis: `Rentang dinamis meningkat dari <b>${b.dynamicRange}</b> ([${b.min}..${b.max}]) → <b>${a.dynamicRange}</b> ([${a.min}..${a.max}]). Standar deviasi kontras: <b>${fmt(b.std, 1)} → ${fmt(a.std, 1)}</b>.`
        };
      }
      if (m === 'matching') {
        const b = meta.before, a = meta.after;
        return {
          title: 'Histogram Matching (Specification)',
          formula: 's_k = T(r_k) = CDF_src(r_k)\nz_q = G⁻¹(s_k)  sehingga CDF_out ≈ CDF_target',
          desc: 'Memetakan distribusi intensitas citra sumber agar menyerupai bentuk histogram target tertentu (preset atau citra referensi) menggunakan invers fungsi distribusi kumulatif (CDF).',
          analysis: `Target aktif: <b>${meta.preset}</b>. Mean berubah <b>${fmt(b.mean, 1)} → ${fmt(a.mean, 1)}</b> dan std deviasi <b>${fmt(b.std, 1)} → ${fmt(a.std, 1)}</b> mengikuti kurva target (garis putus-putus emas).`
        };
      }
    }

    // 4. TRANSFORMASI GEOMETRI
    if (module === 'geometry') {
      const mat = meta.matrix || [[1,0,0],[0,1,0],[0,0,1]];
      const matStr = mat.map(r => `[ ${r.map(v => v.toFixed(2).padStart(6, ' ')).join('  ')} ]`).join('\n');
      const info = {
        translate: {
          t: 'Transformasi Geometri — Translasi',
          f: `x' = x + ${params.tx ?? 60},   y' = y + ${params.ty ?? -35}\n${matStr}`,
          d: 'Menggeser posisi seluruh piksel secara sejajar sejauh vektor (tx, ty) tanpa mengubah ukuran, orientasi, maupun bentuk objek.'
        },
        rotate: {
          t: 'Transformasi Geometri — Rotasi',
          f: `x' = x·cos(θ) − y·sin(θ),   y' = x·sin(θ) + y·cos(θ)   (θ = ${params.angle ?? 30}°)\n${matStr}`,
          d: 'Memutar citra terhadap titik pusat menggunakan pemetaan balik (inverse mapping) agar tidak timbul lubang kosong (holes) pada hasil.'
        },
        scale: {
          t: 'Transformasi Geometri — Scaling',
          f: `x' = ${fmt(params.scaleX ?? 1.25, 2)}·x,   y' = ${fmt(params.scaleLock !== false ? (params.scaleX ?? 1.25) : (params.scaleY ?? 1), 2)}·y\n${matStr}`,
          d: 'Memperbesar (upsampling) atau memperkecil (downsampling) dimensi citra. Interpolasi Bilinear menghasilkan tepi lebih halus dibanding Nearest Neighbor.'
        },
        flip: {
          t: `Transformasi Geometri — Flipping (${params.flipMode || 'horizontal'})`,
          f: `Refleksi cermin terhadap sumbu citra\n${matStr}`,
          d: 'Membalik orientasi piksel secara horizontal (cermin kiri-kanan), vertikal (atas-bawah), atau keduanya (setara rotasi 180°).'
        }
      }[m || 'translate'];
      return {
        title: info.t,
        formula: info.f,
        desc: info.d,
        analysis: `Resolusi input <b>${meta.inW}×${meta.inH}</b> → output <b>${meta.outW}×${meta.outH}</b>. Interpolasi: <b>${meta.interp === 'nearest' ? 'Nearest Neighbor' : 'Bilinear'}</b>.`
      };
    }

    // 5. MORFOLOGI CITRA (FITUR PILIHAN NPM 2517051042)
    if (module === 'morphology') {
      const se = meta.se;
      const st = meta.stats;
      const opInfo = {
        compare: {
          t: 'Perbandingan 4 Operasi Morfologi',
          f: `Erosion:  A ⊖ B = { z | B_z ⊆ A }\nDilation: A ⊕ B = { z | B̂_z ∩ A ≠ ∅ }\nOpening:  A ∘ B = (A ⊖ B) ⊕ B\nClosing:  A • B = (A ⊕ B) ⊖ B`,
          d: 'Keempat operasi morfologi dijalankan serentak menggunakan Structuring Element (SE) yang sama persis agar perbedaan efek penyusutan, pelebaran, pembersihan noise, dan penutupan lubang tampak jelas.',
          a: `SE aktif: <b>${se.size}×${se.size} ${meta.seLabel}</b> (${se.activeCount} piksel aktif). Perubahan luas putih dibanding biner awal (${fmt(st.original.pct, 1)}%): Erosion <b>${fmt(st.erosion.diffPct, 1)}%</b>, Dilation <b>+${fmt(Math.max(0, st.dilation.diffPct), 1)}%</b>, Opening <b>${fmt(st.opening.diffPct, 1)}%</b>, Closing <b>${st.closing.diffPct >= 0 ? '+' : ''}${fmt(st.closing.diffPct, 1)}%</b>.`
        },
        erosion: {
          t: 'Operasi Dasar — Erosion (Erosi)',
          f: 'A ⊖ B = { z | (B)_z ⊆ A }',
          d: 'Mengikis batas objek putih. Piksel bernilai 1 hanya jika seluruh elemen aktif SE berada di dalam area objek putih. Efektif memutus jembatan tipis dan menghilangkan bintik kecil.',
          a: `Dengan SE <b>${se.size}×${se.size} ${meta.seLabel}</b>, piksel putih berkurang <b>${fmtInt(st.erosion.removed)} px</b> (${fmt(st.erosion.diffPct, 1)}%). Area foreground turun dari ${fmt(st.original.pct, 1)}% → ${fmt(st.erosion.pct, 1)}%.`
        },
        dilation: {
          t: 'Operasi Dasar — Dilation (Dilasi)',
          f: 'A ⊕ B = { z | (B̂)_z ∩ A ≠ ∅ }',
          d: 'Melebarkan batas objek putih. Piksel bernilai 1 jika minimal satu elemen aktif SE menyentuh objek putih. Efektif menyambung bagian terputus dan menutup celah sempit.',
          a: `Dengan SE <b>${se.size}×${se.size} ${meta.seLabel}</b>, piksel putih bertambah <b>+${fmtInt(st.dilation.added)} px</b> (+${fmt(st.dilation.diffPct, 1)}%). Area foreground naik dari ${fmt(st.original.pct, 1)}% → ${fmt(st.dilation.pct, 1)}%.`
        },
        opening: {
          t: 'Operasi Kombinasi — Opening',
          f: 'A ∘ B = (A ⊖ B) ⊕ B',
          d: 'Melakukan Erosi lalu diikuti Dilasi dengan SE yang sama. Menghilangkan noise bintik putih kecil (salt noise) dan tonjolan tipis sambil tetap mempertahankan ukuran utama objek.',
          a: `SE <b>${se.size}×${se.size} ${meta.seLabel}</b> menghapus <b>${fmtInt(st.opening.removed)} px</b> noise dan memulihkan <b>${fmtInt(st.opening.added)} px</b> batas objek (perubahan bersih: <b>${fmt(st.opening.diffPct, 1)}%</b>).`
        },
        closing: {
          t: 'Operasi Kombinasi — Closing',
          f: 'A • B = (A ⊕ B) ⊖ B',
          d: 'Melakukan Dilasi lalu diikuti Erosi dengan SE yang sama. Menutup lubang-lubang hitam kecil (pinholes) dan menyambungkan celah sempit di dalam objek tanpa banyak mengubah ukuran luar.',
          a: `SE <b>${se.size}×${se.size} ${meta.seLabel}</b> menutup celah sebanyak <b>+${fmtInt(st.closing.added)} px</b> dan memangkas <b>${fmtInt(st.closing.removed)} px</b> (perubahan bersih: <b>${st.closing.diffPct >= 0 ? '+' : ''}${fmt(st.closing.diffPct, 1)}%</b>).`
        }
      }[m || 'compare'];
      return { title: opInfo.t, formula: opInfo.f, desc: opInfo.d, analysis: opInfo.a };
    }

    return { title: 'Pengolahan Citra Digital', formula: '—', desc: '', analysis: '' };
  }

  return { get };
})();
