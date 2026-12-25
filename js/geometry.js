/* Fitur Wajib 4: Transformasi Geometri (Translasi, Rotasi, Scaling, Flipping) */
window.PCD = window.PCD || {};

PCD.geometry = (function () {
  'use strict';
  const { createImageData, clamp } = PCD.core;

  function sampleNearest(src, sx, sy, edgeMode) {
    const w = src.width;
    const h = src.height;
    let x = Math.round(sx);
    let y = Math.round(sy);
    if (edgeMode === 'wrap') {
      x = ((x % w) + w) % w;
      y = ((y % h) + h) % h;
    } else if (edgeMode === 'clamp') {
      x = clamp(x, 0, w - 1);
      y = clamp(y, 0, h - 1);
    } else if (x < 0 || x >= w || y < 0 || y >= h) {
      return [5, 11, 24, 255];
    }
    const p = (y * w + x) * 4;
    return [src.data[p], src.data[p + 1], src.data[p + 2], 255];
  }

  function sampleBilinear(src, sx, sy, edgeMode) {
    const w = src.width;
    const h = src.height;
    if (edgeMode === 'black' && (sx < 0 || sx > w - 1 || sy < 0 || sy > h - 1)) {
      return [5, 11, 24, 255];
    }
    const wrap = (v, m) => ((v % m) + m) % m;
    const x0f = Math.floor(sx);
    const y0f = Math.floor(sy);
    const fx = sx - x0f;
    const fy = sy - y0f;

    const x0 = edgeMode === 'wrap' ? wrap(x0f, w) : clamp(x0f, 0, w - 1);
    const x1 = edgeMode === 'wrap' ? wrap(x0f + 1, w) : clamp(x0f + 1, 0, w - 1);
    const y0 = edgeMode === 'wrap' ? wrap(y0f, h) : clamp(y0f, 0, h - 1);
    const y1 = edgeMode === 'wrap' ? wrap(y0f + 1, h) : clamp(y0f + 1, 0, h - 1);

    const d = src.data;
    const p00 = (y0 * w + x0) * 4;
    const p10 = (y0 * w + x1) * 4;
    const p01 = (y1 * w + x0) * 4;
    const p11 = (y1 * w + x1) * 4;

    const out = [0, 0, 0, 255];
    for (let c = 0; c < 3; c++) {
      const top = d[p00 + c] * (1 - fx) + d[p10 + c] * fx;
      const bot = d[p01 + c] * (1 - fx) + d[p11 + c] * fx;
      out[c] = Math.round(top * (1 - fy) + bot * fy);
    }
    return out;
  }

  function process(src, params) {
    const t0 = performance.now();
    const w = src.width;
    const h = src.height;
    const m = params.method || 'translate';
    const interp = params.interp || 'bilinear';
    const edgeMode = params.edgeMode || 'black';
    const sampler = interp === 'nearest' ? sampleNearest : sampleBilinear;

    let outW = w;
    let outH = h;
    let matrix = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1]
    ];
    let out;

    if (m === 'translate') {
      const dx = params.tx ?? 60;
      const dy = params.ty ?? -35;
      matrix = [
        [1, 0, dx],
        [0, 1, dy],
        [0, 0, 1]
      ];
      out = createImageData(w, h);
      const d = out.data;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const [r, g, b, a] = sampler(src, x - dx, y - dy, edgeMode);
          const p = (y * w + x) * 4;
          d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = a;
        }
      }
    } else if (m === 'rotate') {
      const deg = params.angle ?? 30;
      const rad = (deg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const fit = !!params.rotateFit;

      if (fit) {
        outW = Math.max(1, Math.round(Math.abs(w * cos) + Math.abs(h * sin)));
        outH = Math.max(1, Math.round(Math.abs(w * sin) + Math.abs(h * cos)));
      }
      const cxIn = w / 2;
      const cyIn = h / 2;
      const cxOut = outW / 2;
      const cyOut = outH / 2;

      matrix = [
        [cos, -sin, cxOut - cos * cxIn + sin * cyIn],
        [sin, cos, cyOut - sin * cxIn - cos * cyIn],
        [0, 0, 1]
      ];

      out = createImageData(outW, outH);
      const d = out.data;
      for (let y = 0; y < outH; y++) {
        const dy = y - cyOut;
        for (let x = 0; x < outW; x++) {
          const dx = x - cxOut;
          const sx = cos * dx + sin * dy + cxIn;
          const sy = -sin * dx + cos * dy + cyIn;
          const [r, g, b, a] = sampler(src, sx, sy, edgeMode);
          const p = (y * outW + x) * 4;
          d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = a;
        }
      }
    } else if (m === 'scale') {
      const sxF = Math.max(0.2, Math.min(3.0, params.scaleX ?? 1.25));
      const syF = params.scaleLock !== false ? sxF : Math.max(0.2, Math.min(3.0, params.scaleY ?? 1.0));
      const resizeCanvas = !!params.scaleResize;

      matrix = [
        [sxF, 0, 0],
        [0, syF, 0],
        [0, 0, 1]
      ];

      if (resizeCanvas) {
        outW = Math.max(16, Math.round(w * sxF));
        outH = Math.max(16, Math.round(h * syF));
        // Cap extreme canvas sizes safely for responsive performance
        const maxSide = 1280;
        if (outW > maxSide || outH > maxSide) {
          const k = Math.min(maxSide / outW, maxSide / outH);
          outW = Math.round(outW * k);
          outH = Math.round(outH * k);
        }
        out = createImageData(outW, outH);
        const d = out.data;
        const invX = w / outW;
        const invY = h / outH;
        for (let y = 0; y < outH; y++) {
          for (let x = 0; x < outW; x++) {
            const [r, g, b, a] = sampler(src, x * invX, y * invY, edgeMode);
            const p = (y * outW + x) * 4;
            d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = a;
          }
        }
      } else {
        out = createImageData(w, h);
        const d = out.data;
        const cx = w / 2;
        const cy = h / 2;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const srcX = (x - cx) / sxF + cx;
            const srcY = (y - cy) / syF + cy;
            const [r, g, b, a] = sampler(src, srcX, srcY, edgeMode);
            const p = (y * w + x) * 4;
            d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = a;
          }
        }
      }
    } else if (m === 'flip') {
      const mode = params.flipMode || 'horizontal';
      const fh = mode === 'horizontal' || mode === 'both';
      const fv = mode === 'vertical' || mode === 'both';
      matrix = [
        [fh ? -1 : 1, 0, fh ? w - 1 : 0],
        [0, fv ? -1 : 1, fv ? h - 1 : 0],
        [0, 0, 1]
      ];
      out = createImageData(w, h);
      const s = src.data;
      const d = out.data;
      for (let y = 0; y < h; y++) {
        const sy = fv ? (h - 1 - y) : y;
        for (let x = 0; x < w; x++) {
          const sx = fh ? (w - 1 - x) : x;
          const sp = (sy * w + sx) * 4;
          const dp = (y * w + x) * 4;
          d[dp] = s[sp]; d[dp + 1] = s[sp + 1]; d[dp + 2] = s[sp + 2]; d[dp + 3] = 255;
        }
      }
    }

    return {
      image: out,
      elapsedMs: performance.now() - t0,
      meta: { method: m, matrix, outW, outH, inW: w, inH: h, interp, edgeMode }
    };
  }

  return { process };
})();
