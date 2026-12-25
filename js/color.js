/* Fitur Wajib 1: Konversi Warna (Grayscale, Biner, HSV, YCbCr) */
window.PCD = window.PCD || {};

PCD.color = (function () {
  'use strict';
  const { clampByte, rgbToGray, rgbToHsv, rgbToYcbcr, createImageData, otsuThreshold } = PCD.core;

  function toGrayscale(src, method = 'bt601') {
    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;
    for (let i = 0; i < s.length; i += 4) {
      const y = clampByte(rgbToGray(s[i], s[i + 1], s[i + 2], method));
      d[i] = y;
      d[i + 1] = y;
      d[i + 2] = y;
      d[i + 3] = 255;
    }
    return out;
  }

  function toBinary(src, threshold = 128, invert = false) {
    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;
    let white = 0;
    const total = src.width * src.height;
    for (let i = 0; i < s.length; i += 4) {
      const gray = rgbToGray(s[i], s[i + 1], s[i + 2], 'bt601');
      let v = gray >= threshold ? 255 : 0;
      if (invert) v = 255 - v;
      if (v === 255) white++;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    return { image: out, white, black: total - white, whitePct: (white / total) * 100 };
  }

  function toHSV(src, channel = 'composite', colorize = true) {
    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;
    let sumH = 0, sumS = 0, sumV = 0;
    const total = src.width * src.height;

    for (let i = 0; i < s.length; i += 4) {
      const { h, s: sat, v } = rgbToHsv(s[i], s[i + 1], s[i + 2]);
      sumH += h;
      sumS += sat;
      sumV += v;

      if (channel === 'h') {
        if (colorize) {
          const rgb = PCD.core.hsvToRgb(h, 1, 1);
          d[i] = rgb.r; d[i + 1] = rgb.g; d[i + 2] = rgb.b;
        } else {
          const hv = clampByte((h / 360) * 255);
          d[i] = hv; d[i + 1] = hv; d[i + 2] = hv;
        }
      } else if (channel === 's') {
        const sv = clampByte(sat * 255);
        d[i] = sv; d[i + 1] = sv; d[i + 2] = sv;
      } else if (channel === 'v') {
        const vv = clampByte(v * 255);
        d[i] = vv; d[i + 1] = vv; d[i + 2] = vv;
      } else {
        // Composite HSV channels encoded directly as R=H, G=S, B=V
        d[i] = clampByte((h / 360) * 255);
        d[i + 1] = clampByte(sat * 255);
        d[i + 2] = clampByte(v * 255);
      }
      d[i + 3] = 255;
    }

    return {
      image: out,
      avgH: sumH / total,
      avgS: (sumS / total) * 100,
      avgV: (sumV / total) * 100
    };
  }

  function toYCbCr(src, channel = 'composite', colorize = true) {
    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;
    let sumY = 0, sumCb = 0, sumCr = 0;
    const total = src.width * src.height;

    for (let i = 0; i < s.length; i += 4) {
      const { y, cb, cr } = rgbToYcbcr(s[i], s[i + 1], s[i + 2]);
      sumY += y;
      sumCb += cb;
      sumCr += cr;

      if (channel === 'y') {
        const yy = clampByte(y);
        d[i] = yy; d[i + 1] = yy; d[i + 2] = yy;
      } else if (channel === 'cb') {
        const cbb = clampByte(cb);
        if (colorize) {
          d[i] = clampByte(255 - cbb);
          d[i + 1] = clampByte(128 + (128 - cbb) * 0.25);
          d[i + 2] = cbb;
        } else {
          d[i] = cbb; d[i + 1] = cbb; d[i + 2] = cbb;
        }
      } else if (channel === 'cr') {
        const crr = clampByte(cr);
        if (colorize) {
          d[i] = crr;
          d[i + 1] = clampByte(255 - crr * 0.75);
          d[i + 2] = clampByte(255 - crr);
        } else {
          d[i] = crr; d[i + 1] = crr; d[i + 2] = crr;
        }
      } else {
        d[i] = clampByte(y);
        d[i + 1] = clampByte(cb);
        d[i + 2] = clampByte(cr);
      }
      d[i + 3] = 255;
    }

    return {
      image: out,
      avgY: sumY / total,
      avgCb: sumCb / total,
      avgCr: sumCr / total
    };
  }

  function process(src, params) {
    const t0 = performance.now();
    const m = params.method || 'grayscale';
    let result;
    let compareTiles = null;
    const meta = {};

    if (m === 'grayscale') {
      result = toGrayscale(src, params.grayFormula || 'bt601');
      meta.formula = params.grayFormula || 'bt601';
    } else if (m === 'binary') {
      const thresh = params.binThreshold ?? 128;
      const b = toBinary(src, thresh, !!params.binInvert);
      result = b.image;
      meta.threshold = thresh;
      meta.whitePct = b.whitePct;
      meta.white = b.white;
      meta.black = b.black;
      meta.otsu = otsuThreshold(src).threshold;
    } else if (m === 'hsv') {
      const h = toHSV(src, params.hsvChannel || 'composite', params.hsvColorize !== false);
      result = h.image;
      meta.avgH = h.avgH;
      meta.avgS = h.avgS;
      meta.avgV = h.avgV;
      compareTiles = [
        { title: 'Komposit HSV', sym: 'R=H G=S B=V', image: toHSV(src, 'composite', true).image, statL: `H̄ ${h.avgH.toFixed(1)}°`, statR: '3 kanal' },
        { title: 'Hue (H)', sym: '0°–360°', image: toHSV(src, 'h', params.hsvColorize !== false).image, statL: `Rata-rata`, statR: `${h.avgH.toFixed(1)}°` },
        { title: 'Saturation (S)', sym: '0%–100%', image: toHSV(src, 's', false).image, statL: 'Rata-rata', statR: `${h.avgS.toFixed(1)}%` },
        { title: 'Value (V)', sym: '0%–100%', image: toHSV(src, 'v', false).image, statL: 'Rata-rata', statR: `${h.avgV.toFixed(1)}%` }
      ];
    } else if (m === 'ycbcr') {
      const y = toYCbCr(src, params.ycbcrChannel || 'composite', params.ycbcrColorize !== false);
      result = y.image;
      meta.avgY = y.avgY;
      meta.avgCb = y.avgCb;
      meta.avgCr = y.avgCr;
      compareTiles = [
        { title: 'Komposit YCbCr', sym: 'R=Y G=Cb B=Cr', image: toYCbCr(src, 'composite', true).image, statL: `Ȳ ${y.avgY.toFixed(1)}`, statR: 'BT.601' },
        { title: 'Luminance (Y)', sym: 'Kecerahan', image: toYCbCr(src, 'y', false).image, statL: 'Rata-rata', statR: y.avgY.toFixed(1) },
        { title: 'Chrominance Cb', sym: 'Biru–Kuning', image: toYCbCr(src, 'cb', params.ycbcrColorize !== false).image, statL: 'Rata-rata', statR: y.avgCb.toFixed(1) },
        { title: 'Chrominance Cr', sym: 'Merah–Hijau', image: toYCbCr(src, 'cr', params.ycbcrColorize !== false).image, statL: 'Rata-rata', statR: y.avgCr.toFixed(1) }
      ];
    } else {
      result = toGrayscale(src, 'bt601');
    }

    return {
      image: result,
      compareTiles,
      compareTitle: m === 'hsv' ? 'Dekomposisi Kanal HSV' : 'Dekomposisi Kanal YCbCr',
      elapsedMs: performance.now() - t0,
      meta
    };
  }

  return { toGrayscale, toBinary, toHSV, toYCbCr, process };
})();
