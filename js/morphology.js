/* Fitur Pilihan (NPM 2517051042, digit terakhir = 2): Morfologi Citra
   Operasi Dasar: Erosion, Dilation
   Operasi Kombinasi: Opening, Closing
   Structuring Element: 3x3, 5x5, 7x7 | Square, Rectangle, Cross, Diamond, Line */
window.PCD = window.PCD || {};

PCD.morphology = (function () {
  'use strict';
  const { createImageData, rgbToGray, otsuThreshold } = PCD.core;

  function buildStructuringElement(size = 3, shape = 'square', lineAngle = 0) {
    const n = [3, 5, 7].includes(Number(size)) ? Number(size) : 3;
    const r = (n - 1) >> 1;
    const matrix = [];
    const offsets = [];
    let activeCount = 0;

    for (let y = -r; y <= r; y++) {
      const row = [];
      for (let x = -r; x <= r; x++) {
        let on = 0;
        if (shape === 'square') {
          on = 1;
        } else if (shape === 'rectangle') {
          // Distinct rectangular footprint at every size: 3x2, 5x3, 7x3
          if (n === 3) on = (y === 0 || y === -1) ? 1 : 0;
          else on = Math.abs(y) <= 1 ? 1 : 0;
        } else if (shape === 'cross') {
          on = (x === 0 || y === 0) ? 1 : 0;
        } else if (shape === 'diamond') {
          on = (Math.abs(x) + Math.abs(y)) <= r ? 1 : 0;
        } else if (shape === 'line') {
          if (lineAngle === 0) on = y === 0 ? 1 : 0;
          else if (lineAngle === 90) on = x === 0 ? 1 : 0;
          else if (lineAngle === 45) on = (x + y === 0) ? 1 : 0;
          else if (lineAngle === 135) on = (x === y) ? 1 : 0;
          else on = y === 0 ? 1 : 0;
        }
        row.push(on);
        if (on) {
          offsets.push([x, y]);
          activeCount++;
        }
      }
      matrix.push(row);
    }

    return { size: n, shape, lineAngle, matrix, offsets, activeCount };
  }

  function toBinaryMask(src, threshold = 128, invert = false) {
    const w = src.width;
    const h = src.height;
    const mask = new Uint8Array(w * h);
    const s = src.data;
    let white = 0;
    for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
      const gray = rgbToGray(s[p], s[p + 1], s[p + 2], 'bt601');
      let v = gray >= threshold ? 1 : 0;
      if (invert) v = 1 - v;
      mask[i] = v;
      white += v;
    }
    return { mask, white, total: w * h };
  }

  function erodeMask(srcMask, w, h, offsets) {
    const dst = new Uint8Array(w * h);
    const kLen = offsets.length;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let hit = 1;
        for (let k = 0; k < kLen; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h || srcMask[ny * w + nx] === 0) {
            hit = 0;
            break;
          }
        }
        dst[row + x] = hit;
      }
    }
    return dst;
  }

  function dilateMask(srcMask, w, h, offsets) {
    // Uses reflected structuring element B̂ = {-b | b ∈ B} for exact duality with erosion
    const dst = new Uint8Array(w * h);
    const kLen = offsets.length;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let hit = 0;
        for (let k = 0; k < kLen; k++) {
          const nx = x - offsets[k][0];
          const ny = y - offsets[k][1];
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && srcMask[ny * w + nx] === 1) {
            hit = 1;
            break;
          }
        }
        dst[row + x] = hit;
      }
    }
    return dst;
  }

  function countOnes(mask) {
    let c = 0;
    for (let i = 0; i < mask.length; i++) c += mask[i];
    return c;
  }

  function maskToImage(mask, w, h, baseMask = null, showDiff = false) {
    const out = createImageData(w, h);
    const d = out.data;
    for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
      const m = mask[i];
      if (showDiff && baseMask) {
        const b = baseMask[i];
        if (m === 1 && b === 1) {
          // Unchanged foreground
          d[p] = 226; d[p + 1] = 234; d[p + 2] = 247;
        } else if (m === 1 && b === 0) {
          // Added by dilation/closing (Emerald)
          d[p] = 52; d[p + 1] = 211; d[p + 2] = 153;
        } else if (m === 0 && b === 1) {
          // Removed by erosion/opening (Rose)
          d[p] = 251; d[p + 1] = 113; d[p + 2] = 133;
        } else {
          // Background
          d[p] = 7; d[p + 1] = 14; d[p + 2] = 28;
        }
      } else {
        const v = m ? 255 : 0;
        d[p] = v; d[p + 1] = v; d[p + 2] = v;
      }
      d[p + 3] = 255;
    }
    return out;
  }

  function shapeLabel(shape, lineAngle) {
    const map = {
      square: 'Square',
      rectangle: 'Rectangle',
      cross: 'Cross',
      diamond: 'Diamond',
      line: `Line (${lineAngle}°)`
    };
    return map[shape] || shape;
  }

  function process(src, params) {
    const t0 = performance.now();
    const w = src.width;
    const h = src.height;
    const total = w * h;
    const threshold = params.morphThreshold ?? 128;
    const invert = !!params.morphInvert;
    const showDiff = !!params.morphShowDiff;
    const seSize = Number(params.seSize ?? 3);
    const seShape = params.seShape || 'square';
    const seLineAngle = Number(params.seLineAngle ?? 0);
    const op = params.method || 'compare';

    const se = buildStructuringElement(seSize, seShape, seLineAngle);
    const { mask: origMask, white: origWhite } = toBinaryMask(src, threshold, invert);
    const origBinaryImg = maskToImage(origMask, w, h, null, false);

    // Compute all 4 operations from the exact same SE (for complete comparison)
    const tE0 = performance.now();
    const erosionMask = erodeMask(origMask, w, h, se.offsets);
    const tE = performance.now() - tE0;

    const tD0 = performance.now();
    const dilationMask = dilateMask(origMask, w, h, se.offsets);
    const tD = performance.now() - tD0;

    const tO0 = performance.now();
    const openingMask = dilateMask(erosionMask, w, h, se.offsets);
    const tO = performance.now() - tO0;

    const tC0 = performance.now();
    const closingMask = erodeMask(dilationMask, w, h, se.offsets);
    const tC = performance.now() - tC0;

    const makeStat = (mask, timeMs) => {
      const white = countOnes(mask);
      const pct = (white / total) * 100;
      const diffPx = white - origWhite;
      const diffPct = origWhite === 0 ? 0 : (diffPx / origWhite) * 100;
      let added = 0, removed = 0;
      for (let i = 0; i < total; i++) {
        if (mask[i] === 1 && origMask[i] === 0) added++;
        else if (mask[i] === 0 && origMask[i] === 1) removed++;
      }
      return { white, pct, diffPx, diffPct, added, removed, timeMs };
    };

    const stats = {
      original: { white: origWhite, pct: (origWhite / total) * 100, diffPx: 0, diffPct: 0, added: 0, removed: 0, timeMs: 0 },
      erosion: makeStat(erosionMask, tE),
      dilation: makeStat(dilationMask, tD),
      opening: makeStat(openingMask, tO),
      closing: makeStat(closingMask, tC)
    };

    const erosionImg = maskToImage(erosionMask, w, h, origMask, showDiff);
    const dilationImg = maskToImage(dilationMask, w, h, origMask, showDiff);
    const openingImg = maskToImage(openingMask, w, h, origMask, showDiff);
    const closingImg = maskToImage(closingMask, w, h, origMask, showDiff);

    const fmtDelta = (d) => `${d >= 0 ? '+' : ''}${d.toFixed(1)}%`;

    const compareTiles = [
      {
        title: '1. Erosion',
        sym: 'A ⊖ B',
        image: erosionImg,
        statL: `Putih: ${stats.erosion.pct.toFixed(1)}%`,
        statR: `Δ ${fmtDelta(stats.erosion.diffPct)}`,
        statRClass: stats.erosion.diffPx < 0 ? 'neg' : '',
        subtitle: `SE ${se.size}×${se.size} ${shapeLabel(se.shape, se.lineAngle)} · ${tE.toFixed(1)} ms · -${stats.erosion.removed.toLocaleString('id-ID')} piksel`
      },
      {
        title: '2. Dilation',
        sym: 'A ⊕ B',
        image: dilationImg,
        statL: `Putih: ${stats.dilation.pct.toFixed(1)}%`,
        statR: `Δ ${fmtDelta(stats.dilation.diffPct)}`,
        statRClass: stats.dilation.diffPx > 0 ? 'pos' : '',
        subtitle: `SE ${se.size}×${se.size} ${shapeLabel(se.shape, se.lineAngle)} · ${tD.toFixed(1)} ms · +${stats.dilation.added.toLocaleString('id-ID')} piksel`
      },
      {
        title: '3. Opening',
        sym: 'A ∘ B = (A ⊖ B) ⊕ B',
        image: openingImg,
        statL: `Putih: ${stats.opening.pct.toFixed(1)}%`,
        statR: `Δ ${fmtDelta(stats.opening.diffPct)}`,
        statRClass: stats.opening.diffPx < 0 ? 'neg' : '',
        subtitle: `SE ${se.size}×${se.size} ${shapeLabel(se.shape, se.lineAngle)} · ${tO.toFixed(1)} ms · +${stats.opening.added} / -${stats.opening.removed} piksel`
      },
      {
        title: '4. Closing',
        sym: 'A • B = (A ⊕ B) ⊖ B',
        image: closingImg,
        statL: `Putih: ${stats.closing.pct.toFixed(1)}%`,
        statR: `Δ ${fmtDelta(stats.closing.diffPct)}`,
        statRClass: stats.closing.diffPx > 0 ? 'pos' : '',
        subtitle: `SE ${se.size}×${se.size} ${shapeLabel(se.shape, se.lineAngle)} · ${tC.toFixed(1)} ms · +${stats.closing.added} / -${stats.closing.removed} piksel`
      }
    ];

    let activeImage = openingImg;
    if (op === 'erosion') activeImage = erosionImg;
    else if (op === 'dilation') activeImage = dilationImg;
    else if (op === 'opening') activeImage = openingImg;
    else if (op === 'closing') activeImage = closingImg;
    else activeImage = openingImg; // default single export fallback

    return {
      image: activeImage,
      originalDisplay: origBinaryImg,
      compareTiles,
      compareTitle: `Perbandingan 4 Operasi Morfologi — SE ${se.size}×${se.size} ${shapeLabel(se.shape, se.lineAngle)}`,
      elapsedMs: performance.now() - t0,
      meta: {
        op,
        se,
        seLabel: shapeLabel(se.shape, se.lineAngle),
        threshold,
        invert,
        showDiff,
        stats,
        otsu: otsuThreshold(src).threshold
      }
    };
  }

  return { buildStructuringElement, process, shapeLabel };
})();
