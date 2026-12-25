/* Fitur Wajib 2: Operasi Piksel (Aritmetika, Logika, Intensitas, Ambang) */
window.PCD = window.PCD || {};

PCD.pixel = (function () {
  'use strict';
  const { clampByte, rgbToGray, createImageData, resizeImageData, otsuThreshold } = PCD.core;

  function arithmeticOp(srcA, srcB, op = 'add', opts = {}) {
    const b = resizeImageData(srcB, srcA.width, srcA.height);
    const out = createImageData(srcA.width, srcA.height);
    const a = srcA.data;
    const bd = b.data;
    const d = out.data;

    const alpha = opts.arithAlpha ?? 0.5;
    const useAbs = opts.arithAbs !== false;
    const divScale = opts.arithScale ?? 128;
    const useAlphaBlend = !!opts.arithBlend;

    let clipHigh = 0;
    let clipLow = 0;
    const totalChannels = srcA.width * srcA.height * 3;

    for (let i = 0; i < a.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const va = a[i + c];
        const vb = bd[i + c];
        let v = 0;
        if (op === 'add') {
          v = useAlphaBlend ? (alpha * va + (1 - alpha) * vb) : (va + vb);
        } else if (op === 'sub') {
          v = useAbs ? Math.abs(va - vb) : (va - vb);
        } else if (op === 'mul') {
          v = (va * vb) / 255;
        } else if (op === 'div') {
          v = (va / (vb + 1)) * divScale;
        }
        if (v > 255) clipHigh++;
        if (v < 0) clipLow++;
        d[i + c] = clampByte(v);
      }
      d[i + 3] = 255;
    }

    return {
      image: out,
      secondary: b,
      clipHighPct: (clipHigh / totalChannels) * 100,
      clipLowPct: (clipLow / totalChannels) * 100
    };
  }

  function logicOp(srcA, srcB, op = 'and', opts = {}) {
    const bitwise = !!opts.logicBitwise;
    const thA = opts.logicThA ?? 120;
    const thB = opts.logicThB ?? 120;
    const b = op === 'not' ? null : resizeImageData(srcB, srcA.width, srcA.height);
    const out = createImageData(srcA.width, srcA.height);
    const a = srcA.data;
    const bd = b ? b.data : null;
    const d = out.data;

    let whiteCount = 0;
    const total = srcA.width * srcA.height;

    for (let i = 0; i < a.length; i += 4) {
      if (bitwise) {
        for (let c = 0; c < 3; c++) {
          const va = a[i + c];
          const vb = bd ? bd[i + c] : 0;
          let v = 0;
          if (op === 'and') v = va & vb;
          else if (op === 'or') v = va | vb;
          else if (op === 'not') v = 255 - va;
          else if (op === 'xor') v = va ^ vb;
          d[i + c] = v;
        }
        if (rgbToGray(d[i], d[i + 1], d[i + 2]) >= 128) whiteCount++;
      } else {
        const ba = rgbToGray(a[i], a[i + 1], a[i + 2]) >= thA ? 1 : 0;
        const bb = bd ? (rgbToGray(bd[i], bd[i + 1], bd[i + 2]) >= thB ? 1 : 0) : 0;
        let r = 0;
        if (op === 'and') r = ba & bb;
        else if (op === 'or') r = ba | bb;
        else if (op === 'not') r = ba ? 0 : 1;
        else if (op === 'xor') r = ba ^ bb;
        const v = r ? 255 : 0;
        if (r) whiteCount++;
        d[i] = v; d[i + 1] = v; d[i + 2] = v;
      }
      d[i + 3] = 255;
    }

    return {
      image: out,
      secondary: b,
      whitePct: (whiteCount / total) * 100
    };
  }

  function intensityOp(src, mode = 'brightness', opts = {}) {
    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;

    const brightness = opts.brightness ?? 30;
    const contrast = opts.contrast ?? 1.4;
    const applyCombined = !!opts.intensityCombined;

    const lut = new Uint8Array(256);
    for (let k = 0; k < 256; k++) {
      let v = k;
      if (mode === 'negative') {
        v = 255 - k;
      } else if (applyCombined) {
        v = contrast * (k - 128) + 128 + brightness;
      } else if (mode === 'brightness') {
        v = k + brightness;
      } else if (mode === 'contrast') {
        v = contrast * (k - 128) + 128;
      }
      lut[k] = clampByte(v);
    }

    let clipped = 0;
    for (let i = 0; i < s.length; i += 4) {
      d[i] = lut[s[i]];
      d[i + 1] = lut[s[i + 1]];
      d[i + 2] = lut[s[i + 2]];
      d[i + 3] = 255;
      if (d[i] === 0 || d[i] === 255 || d[i + 1] === 0 || d[i + 1] === 255 || d[i + 2] === 0 || d[i + 2] === 255) {
        clipped++;
      }
    }

    return {
      image: out,
      lut,
      clippedPct: (clipped / (src.width * src.height)) * 100
    };
  }

  /* Fast Adaptive Thresholding using Integral Image (Summed-Area Table) */
  function adaptiveThreshold(src, blockSize = 15, cConst = 8, method = 'mean') {
    const w = src.width;
    const h = src.height;
    const total = w * h;
    const gray = PCD.core.computeGrayArray(src, 'bt601');
    const out = createImageData(w, h);
    const d = out.data;

    let size = Math.max(3, Math.round(blockSize));
    if (size % 2 === 0) size += 1;
    const r = (size - 1) >> 1;

    let whiteCount = 0;

    if (method === 'gaussian') {
      // Separable Gaussian blur of grayscale as local threshold reference
      const sigma = 0.3 * ((size - 1) * 0.5 - 1) + 0.8;
      const kernel = new Float32Array(size);
      let ksum = 0;
      for (let i = -r; i <= r; i++) {
        const val = Math.exp(-(i * i) / (2 * sigma * sigma));
        kernel[i + r] = val;
        ksum += val;
      }
      for (let i = 0; i < size; i++) kernel[i] /= ksum;

      const tmp = new Float32Array(total);
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          let acc = 0;
          for (let k = -r; k <= r; k++) {
            const xx = x + k < 0 ? 0 : (x + k >= w ? w - 1 : x + k);
            acc += gray[row + xx] * kernel[k + r];
          }
          tmp[row + x] = acc;
        }
      }
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          let acc = 0;
          for (let k = -r; k <= r; k++) {
            const yy = y + k < 0 ? 0 : (y + k >= h ? h - 1 : y + k);
            acc += tmp[yy * w + x] * kernel[k + r];
          }
          const idx = row + x;
          const v = gray[idx] >= (acc - cConst) ? 255 : 0;
          if (v === 255) whiteCount++;
          const p = idx * 4;
          d[p] = v; d[p + 1] = v; d[p + 2] = v; d[p + 3] = 255;
        }
      }
    } else {
      // Mean adaptive threshold via Integral Image O(W * H)
      const iw = w + 1;
      const integral = new Float64Array(iw * (h + 1));
      for (let y = 0; y < h; y++) {
        let rowSum = 0;
        const gRow = y * w;
        const iRow = (y + 1) * iw;
        const iPrev = y * iw;
        for (let x = 0; x < w; x++) {
          rowSum += gray[gRow + x];
          integral[iRow + x + 1] = integral[iPrev + x + 1] + rowSum;
        }
      }

      for (let y = 0; y < h; y++) {
        const y1 = Math.max(0, y - r);
        const y2 = Math.min(h - 1, y + r);
        for (let x = 0; x < w; x++) {
          const x1 = Math.max(0, x - r);
          const x2 = Math.min(w - 1, x + r);
          const area = (x2 - x1 + 1) * (y2 - y1 + 1);
          const sum =
            integral[(y2 + 1) * iw + (x2 + 1)]
            - integral[y1 * iw + (x2 + 1)]
            - integral[(y2 + 1) * iw + x1]
            + integral[y1 * iw + x1];
          const localMean = sum / area;
          const idx = y * w + x;
          const v = gray[idx] >= (localMean - cConst) ? 255 : 0;
          if (v === 255) whiteCount++;
          const p = idx * 4;
          d[p] = v; d[p + 1] = v; d[p + 2] = v; d[p + 3] = 255;
        }
      }
    }

    return {
      image: out,
      whitePct: (whiteCount / total) * 100,
      blockSize: size
    };
  }

  function globalThreshold(src, threshold = 128, invert = false) {
    return PCD.color.toBinary(src, threshold, invert);
  }

  function process(srcA, srcB, params) {
    const t0 = performance.now();
    const m = params.method || 'arithmetic';
    const meta = {};
    let image = srcA;
    let secondary = null;
    let lut = null;

    if (m === 'arithmetic') {
      const r = arithmeticOp(srcA, srcB, params.arithOp || 'add', params);
      image = r.image;
      secondary = r.secondary;
      meta.op = params.arithOp || 'add';
      meta.clipHighPct = r.clipHighPct;
      meta.clipLowPct = r.clipLowPct;
    } else if (m === 'logic') {
      const r = logicOp(srcA, srcB, params.logicOp || 'and', params);
      image = r.image;
      secondary = r.secondary;
      meta.op = params.logicOp || 'and';
      meta.whitePct = r.whitePct;
      meta.bitwise = !!params.logicBitwise;
    } else if (m === 'intensity') {
      const r = intensityOp(srcA, params.intensityMode || 'brightness', params);
      image = r.image;
      lut = r.lut;
      meta.mode = params.intensityMode || 'brightness';
      meta.clippedPct = r.clippedPct;
    } else if (m === 'threshold') {
      if ((params.thType || 'global') === 'adaptive') {
        const r = adaptiveThreshold(srcA, params.adaptBlock ?? 15, params.adaptC ?? 8, params.adaptMethod || 'mean');
        image = r.image;
        meta.type = 'adaptive';
        meta.whitePct = r.whitePct;
        meta.blockSize = r.blockSize;
        meta.adaptMethod = params.adaptMethod || 'mean';
      } else {
        const r = globalThreshold(srcA, params.globalTh ?? 128, !!params.globalInvert);
        image = r.image;
        meta.type = 'global';
        meta.threshold = params.globalTh ?? 128;
        meta.whitePct = r.whitePct;
        meta.otsu = otsuThreshold(srcA).threshold;
      }
    }

    return {
      image,
      secondary,
      lut,
      elapsedMs: performance.now() - t0,
      meta
    };
  }

  return { arithmeticOp, logicOp, intensityOp, globalThreshold, adaptiveThreshold, process };
})();
