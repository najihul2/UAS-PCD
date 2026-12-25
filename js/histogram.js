/* Fitur Wajib 3: Histogram Citra (Grayscale, RGB, Normalisasi, Stretching, Matching) */
window.PCD = window.PCD || {};

PCD.histogram = (function () {
  'use strict';
  const { clampByte, computeHistograms, createImageData } = PCD.core;

  /* Target synthetic CDF presets for Histogram Matching */
  function buildPresetCDF(preset) {
    const pdf = new Float64Array(256);
    let sum = 0;
    for (let k = 0; k < 256; k++) {
      const x = k / 255;
      let w = 1;
      if (preset === 'highcontrast') {
        // U-shaped / bimodal emphasizing shadows & highlights
        w = 0.25 + Math.exp(-Math.pow((x - 0.14) / 0.12, 2)) * 1.4
                 + Math.exp(-Math.pow((x - 0.86) / 0.12, 2)) * 1.4;
      } else if (preset === 'gaussian') {
        w = Math.exp(-Math.pow((x - 0.5) / 0.22, 2));
      } else if (preset === 'bright') {
        w = Math.exp(-Math.pow((x - 0.72) / 0.2, 2)) + 0.04;
      } else if (preset === 'dark') {
        w = Math.exp(-Math.pow((x - 0.26) / 0.18, 2)) + 0.04;
      } else if (preset === 'equal') {
        w = 1;
      }
      pdf[k] = w;
      sum += w;
    }
    const cdf = new Float64Array(256);
    let acc = 0;
    for (let k = 0; k < 256; k++) {
      pdf[k] /= sum;
      acc += pdf[k];
      cdf[k] = acc;
    }
    return { pdf, cdf };
  }

  function percentileRange(histGray, total, pctLow = 1, pctHigh = 99) {
    const lowTarget = total * (pctLow / 100);
    const highTarget = total * (pctHigh / 100);
    let acc = 0;
    let rMin = 0;
    let rMax = 255;
    let foundMin = false;
    for (let k = 0; k < 256; k++) {
      acc += histGray[k];
      if (!foundMin && acc >= lowTarget) { rMin = k; foundMin = true; }
      if (acc >= highTarget) { rMax = k; break; }
    }
    if (rMax <= rMin) { rMin = 0; rMax = 255; }
    return { rMin, rMax };
  }

  function stretch(src, opts = {}) {
    const h = computeHistograms(src);
    let rMin = opts.stretchMin ?? h.min;
    let rMax = opts.stretchMax ?? h.max;

    if (opts.stretchMode === 'auto') {
      rMin = h.min;
      rMax = h.max;
    } else if (opts.stretchMode === 'percentile') {
      const pr = percentileRange(h.histGray, h.total, opts.stretchPct ?? 1, 100 - (opts.stretchPct ?? 1));
      rMin = pr.rMin;
      rMax = pr.rMax;
    }

    const denom = Math.max(1, rMax - rMin);
    const lut = new Uint8Array(256);
    for (let k = 0; k < 256; k++) {
      lut[k] = clampByte(((k - rMin) / denom) * 255);
    }

    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;
    for (let i = 0; i < s.length; i += 4) {
      d[i] = lut[s[i]];
      d[i + 1] = lut[s[i + 1]];
      d[i + 2] = lut[s[i + 2]];
      d[i + 3] = 255;
    }
    return { image: out, before: h, after: computeHistograms(out), rMin, rMax, lut };
  }

  function buildMatchLUT(srcCDF, targetCDF) {
    const lut = new Uint8Array(256);
    let j = 0;
    for (let i = 0; i < 256; i++) {
      while (j < 255 && targetCDF[j] < srcCDF[i]) j++;
      if (j > 0 && Math.abs(targetCDF[j - 1] - srcCDF[i]) < Math.abs(targetCDF[j] - srcCDF[i])) {
        lut[i] = j - 1;
      } else {
        lut[i] = j;
      }
    }
    return lut;
  }

  function matching(src, refImg, preset = 'highcontrast', useRefImage = false, matchRGB = true) {
    const before = computeHistograms(src);
    let targetPDF;
    let targetCDF;
    let refHist = null;

    if (useRefImage && refImg) {
      refHist = computeHistograms(refImg);
      targetPDF = refHist.pdf;
      targetCDF = refHist.cdf;
    } else {
      const p = buildPresetCDF(preset);
      targetPDF = p.pdf;
      targetCDF = p.cdf;
    }

    const lutGray = buildMatchLUT(before.cdf, targetCDF);
    const out = createImageData(src.width, src.height);
    const s = src.data;
    const d = out.data;

    if (matchRGB && useRefImage && refHist) {
      const buildChannelCDF = (arr, total) => {
        const c = new Float64Array(256);
        let acc = 0;
        for (let k = 0; k < 256; k++) { acc += arr[k] / total; c[k] = acc; }
        return c;
      };
      const lutR = buildMatchLUT(buildChannelCDF(before.histR, before.total), buildChannelCDF(refHist.histR, refHist.total));
      const lutG = buildMatchLUT(buildChannelCDF(before.histG, before.total), buildChannelCDF(refHist.histG, refHist.total));
      const lutB = buildMatchLUT(buildChannelCDF(before.histB, before.total), buildChannelCDF(refHist.histB, refHist.total));
      for (let i = 0; i < s.length; i += 4) {
        d[i] = lutR[s[i]];
        d[i + 1] = lutG[s[i + 1]];
        d[i + 2] = lutB[s[i + 2]];
        d[i + 3] = 255;
      }
    } else {
      // Match luminance preserving hue proportions cleanly
      for (let i = 0; i < s.length; i += 4) {
        if (matchRGB) {
          d[i] = lutGray[s[i]];
          d[i + 1] = lutGray[s[i + 1]];
          d[i + 2] = lutGray[s[i + 2]];
        } else {
          const g = clampByte(0.299 * s[i] + 0.587 * s[i + 1] + 0.114 * s[i + 2]);
          const mg = lutGray[g];
          d[i] = mg; d[i + 1] = mg; d[i + 2] = mg;
        }
        d[i + 3] = 255;
      }
    }

    return {
      image: out,
      before,
      after: computeHistograms(out),
      targetPDF,
      targetCDF,
      lut: lutGray,
      usedRefImage: !!(useRefImage && refImg)
    };
  }

  function process(src, refImg, params) {
    const t0 = performance.now();
    const m = params.method || 'gray';
    const meta = {};
    let image;
    let charts = {};

    if (m === 'gray') {
      image = PCD.color.toGrayscale(src, 'bt601');
      const h = computeHistograms(src);
      charts = { type: 'gray', hist: h, showCDF: !!params.showCDF };
      meta.stats = h;
    } else if (m === 'rgb') {
      image = PCD.core.cloneImageData(src);
      const h = computeHistograms(src);
      charts = {
        type: 'rgb',
        hist: h,
        channels: {
          r: params.showR !== false,
          g: params.showG !== false,
          b: params.showB !== false
        }
      };
      meta.stats = h;
    } else if (m === 'normalized') {
      image = PCD.color.toGrayscale(src, 'bt601');
      const h = computeHistograms(src);
      let pdfSum = 0;
      for (let k = 0; k < 256; k++) pdfSum += h.pdf[k];
      charts = { type: 'normalized', hist: h, showCDF: params.showCDF !== false };
      meta.stats = h;
      meta.pdfSum = pdfSum;
    } else if (m === 'stretching') {
      const r = stretch(src, params);
      image = r.image;
      charts = { type: 'compare', before: r.before, after: r.after, lut: r.lut, labelAfter: 'Sesudah Stretching' };
      meta.rMin = r.rMin;
      meta.rMax = r.rMax;
      meta.before = r.before;
      meta.after = r.after;
    } else if (m === 'matching') {
      const useRef = params.matchSource === 'image';
      const r = matching(src, refImg, params.matchPreset || 'highcontrast', useRef, params.matchColor !== false);
      image = r.image;
      charts = {
        type: 'matching',
        before: r.before,
        after: r.after,
        targetPDF: r.targetPDF,
        targetCDF: r.targetCDF,
        lut: r.lut
      };
      meta.before = r.before;
      meta.after = r.after;
      meta.preset = useRef ? 'Citra Referensi' : (params.matchPreset || 'highcontrast');
    }

    return {
      image,
      secondary: (m === 'matching' && params.matchSource === 'image' && refImg) ? refImg : null,
      charts,
      elapsedMs: performance.now() - t0,
      meta
    };
  }

  /* Crisp DPR-aware HTML5 Canvas Chart Renderer */
  function renderHistogramCanvas(canvas, dataArr, opts = {}) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.round(rect.width || 420));
    const height = Math.max(150, Math.round(rect.height || 190));
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const pad = { top: 12, right: 12, bottom: 24, left: opts.normalized ? 44 : 40 };
    const pw = width - pad.left - pad.right;
    const ph = height - pad.top - pad.bottom;

    ctx.clearRect(0, 0, width, height);

    // Subtle horizontal grid
    ctx.strokeStyle = 'rgba(148, 179, 232, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (ph / 4) * i;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
    }

    // Series handling
    const seriesList = Array.isArray(opts.series)
      ? opts.series
      : [{ data: dataArr, color: opts.color || '#60a5fa', fill: opts.fill || 'rgba(96, 165, 250, 0.25)' }];

    let maxVal = 0;
    seriesList.forEach((s) => {
      for (let k = 0; k < 256; k++) if (s.data[k] > maxVal) maxVal = s.data[k];
    });
    if (maxVal === 0) maxVal = 1;

    // Y axis labels
    ctx.fillStyle = '#657ca0';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 2; i++) {
      const val = maxVal * (1 - i / 2);
      const y = pad.top + (ph / 2) * i;
      const txt = opts.normalized ? val.toFixed(3) : (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val).toString());
      ctx.fillText(txt, pad.left - 6, y);
    }

    // X axis labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    [0, 64, 128, 192, 255].forEach((k) => {
      const x = pad.left + (k / 255) * pw;
      ctx.fillText(String(k), x, height - pad.bottom + 6);
    });

    // Plot bars or smooth curves
    const barW = Math.max(1, pw / 256);
    seriesList.forEach((s) => {
      if (opts.mode === 'line' || s.lineOnly) {
        ctx.beginPath();
        for (let k = 0; k < 256; k++) {
          const x = pad.left + (k / 255) * pw;
          const y = pad.top + ph - (s.data[k] / maxVal) * ph;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (s.fill) {
          ctx.lineTo(pad.left + pw, pad.top + ph);
          ctx.lineTo(pad.left, pad.top + ph);
          ctx.closePath();
          ctx.fillStyle = s.fill;
          ctx.fill();
        }
      } else {
        ctx.fillStyle = s.fill || s.color;
        for (let k = 0; k < 256; k++) {
          const hVal = (s.data[k] / maxVal) * ph;
          const x = pad.left + (k / 255) * pw;
          ctx.fillRect(x, pad.top + ph - hVal, barW + 0.4, hVal);
        }
      }
    });

    // Optional CDF overlay
    if (opts.cdf) {
      ctx.beginPath();
      for (let k = 0; k < 256; k++) {
        const x = pad.left + (k / 255) * pw;
        const y = pad.top + ph - opts.cdf[k] * ph;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#d4b475';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Store geometry for hover tooltip
    canvas._chartMeta = { pad, pw, ph, maxVal, seriesList, normalized: !!opts.normalized };
  }

  function renderCurveCanvas(canvas, lut, titleColor = '#60a5fa') {
    if (!canvas || !lut) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(220, Math.round(rect.width || 380));
    const height = Math.max(150, Math.round(rect.height || 180));
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const pad = { top: 12, right: 16, bottom: 26, left: 36 };
    const pw = width - pad.left - pad.right;
    const ph = height - pad.top - pad.bottom;

    ctx.strokeStyle = 'rgba(148, 179, 232, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (ph / 4) * i;
      const x = pad.left + (pw / 4) * i;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, pad.top); ctx.lineTo(x, height - pad.bottom); ctx.stroke();
    }

    // Identity reference line
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top + ph);
    ctx.lineTo(pad.left + pw, pad.top);
    ctx.strokeStyle = 'rgba(148, 179, 232, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active LUT transfer curve
    ctx.beginPath();
    for (let k = 0; k < 256; k++) {
      const x = pad.left + (k / 255) * pw;
      const y = pad.top + ph - (lut[k] / 255) * ph;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = titleColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#657ca0';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('0', pad.left, height - 8);
    ctx.fillText('128', pad.left + pw / 2, height - 8);
    ctx.fillText('255', pad.left + pw, height - 8);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('255', pad.left - 6, pad.top);
    ctx.fillText('128', pad.left - 6, pad.top + ph / 2);
    ctx.fillText('0', pad.left - 6, pad.top + ph);
  }

  return { stretch, matching, buildPresetCDF, process, renderHistogramCanvas, renderCurveCanvas };
})();
