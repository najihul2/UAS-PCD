/* Core mathematical & ImageData utilities — Pengolahan Citra Digital */
window.PCD = window.PCD || {};

PCD.core = (function () {
  'use strict';

  function clamp(v, min = 0, max = 255) {
    return v < min ? min : (v > max ? max : v);
  }

  function clampByte(v) {
    const r = Math.round(v);
    return r < 0 ? 0 : (r > 255 ? 255 : r);
  }

  function cloneImageData(imgData) {
    return new ImageData(new Uint8ClampedArray(imgData.data), imgData.width, imgData.height);
  }

  function createImageData(width, height) {
    return new ImageData(width, height);
  }

  function rgbToGray(r, g, b, method = 'bt601') {
    if (method === 'bt709') return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (method === 'average') return (r + g + b) / 3;
    return 0.299 * r + 0.587 * g + 0.114 * b; // ITU-R BT.601
  }

  function rgbToHsv(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;

    let h = 0;
    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : d / max;
    const v = max;
    return { h, s, v }; // h: 0..360, s: 0..1, v: 0..1
  }

  function hsvToRgb(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return {
      r: clampByte((r + m) * 255),
      g: clampByte((g + m) * 255),
      b: clampByte((b + m) * 255)
    };
  }

  function rgbToYcbcr(r, g, b) {
    // ITU-R BT.601 full-range conversion
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    return {
      y: clamp(y),
      cb: clamp(cb),
      cr: clamp(cr)
    };
  }

  function computeGrayArray(imgData, method = 'bt601') {
    const { data, width, height } = imgData;
    const out = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < out.length; i++, p += 4) {
      out[i] = clampByte(rgbToGray(data[p], data[p + 1], data[p + 2], method));
    }
    return out;
  }

  function computeHistograms(imgData) {
    const histGray = new Uint32Array(256);
    const histR = new Uint32Array(256);
    const histG = new Uint32Array(256);
    const histB = new Uint32Array(256);
    const data = imgData.data;
    const total = imgData.width * imgData.height;

    let sum = 0;
    let min = 255;
    let max = 0;
    let whiteCount = 0;

    for (let p = 0; p < data.length; p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const gray = clampByte(0.299 * r + 0.587 * g + 0.114 * b);
      histR[r]++;
      histG[g]++;
      histB[b]++;
      histGray[gray]++;
      sum += gray;
      if (gray < min) min = gray;
      if (gray > max) max = gray;
      if (gray >= 128) whiteCount++;
    }

    const mean = sum / Math.max(1, total);
    let variance = 0;
    let entropy = 0;
    let cumulative = 0;
    let median = 0;
    let medianFound = false;
    const pdf = new Float64Array(256);
    const cdf = new Float64Array(256);

    for (let k = 0; k < 256; k++) {
      const count = histGray[k];
      const p = count / Math.max(1, total);
      pdf[k] = p;
      cumulative += p;
      cdf[k] = cumulative;
      if (count > 0) {
        variance += p * (k - mean) * (k - mean);
        entropy -= p * Math.log2(p);
      }
      if (!medianFound && cumulative >= 0.5) {
        median = k;
        medianFound = true;
      }
    }

    return {
      total,
      histGray,
      histR,
      histG,
      histB,
      pdf,
      cdf,
      mean,
      std: Math.sqrt(variance),
      min,
      max,
      median,
      entropy,
      dynamicRange: max - min,
      whiteCount,
      whitePct: (whiteCount / Math.max(1, total)) * 100
    };
  }

  function otsuThreshold(grayOrImgData) {
    let hist;
    let total;
    if (grayOrImgData instanceof Uint8Array) {
      hist = new Uint32Array(256);
      total = grayOrImgData.length;
      for (let i = 0; i < total; i++) hist[grayOrImgData[i]]++;
    } else {
      const h = computeHistograms(grayOrImgData);
      hist = h.histGray;
      total = h.total;
    }

    let sumTotal = 0;
    for (let t = 0; t < 256; t++) sumTotal += t * hist[t];

    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let threshold = 128;

    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = total - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sumTotal - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar) {
        maxVar = between;
        threshold = t;
      }
    }
    return { threshold, maxVar: maxVar / (total * total) };
  }

  function computeMSEAndPSNR(imgA, imgB) {
    if (!imgA || !imgB || imgA.width !== imgB.width || imgA.height !== imgB.height) {
      return { mse: null, psnr: null };
    }
    const a = imgA.data;
    const b = imgB.data;
    const n = imgA.width * imgA.height * 3;
    let sumSq = 0;
    for (let p = 0; p < a.length; p += 4) {
      const dr = a[p] - b[p];
      const dg = a[p + 1] - b[p + 1];
      const db = a[p + 2] - b[p + 2];
      sumSq += dr * dr + dg * dg + db * db;
    }
    const mse = sumSq / Math.max(1, n);
    const psnr = mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
    return { mse, psnr };
  }

  function resizeImageData(imgData, targetW, targetH) {
    if (imgData.width === targetW && imgData.height === targetH) return imgData;
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = imgData.width;
    srcCanvas.height = imgData.height;
    srcCanvas.getContext('2d').putImageData(imgData, 0, 0);

    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = targetW;
    dstCanvas.height = targetH;
    const ctx = dstCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);
    return ctx.getImageData(0, 0, targetW, targetH);
  }

  function drawToCanvas(canvas, imgData) {
    if (!canvas || !imgData) return;
    if (canvas.width !== imgData.width || canvas.height !== imgData.height) {
      canvas.width = imgData.width;
      canvas.height = imgData.height;
    }
    canvas.getContext('2d').putImageData(imgData, 0, 0);
  }

  function fmt(num, digits = 2) {
    if (num === null || num === undefined || Number.isNaN(num)) return '—';
    if (!Number.isFinite(num)) return '∞';
    return num.toFixed(digits);
  }

  function fmtInt(num) {
    return Math.round(num).toLocaleString('id-ID');
  }

  return {
    clamp,
    clampByte,
    cloneImageData,
    createImageData,
    rgbToGray,
    rgbToHsv,
    hsvToRgb,
    rgbToYcbcr,
    computeGrayArray,
    computeHistograms,
    otsuThreshold,
    computeMSEAndPSNR,
    resizeImageData,
    drawToCanvas,
    fmt,
    fmtInt
  };
})();
