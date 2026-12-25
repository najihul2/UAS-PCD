/* Procedural high-quality built-in sample images (100% offline, zero CORS) */
window.PCD = window.PCD || {};

PCD.samples = (function () {
  'use strict';

  const W = 640;
  const H = 480;

  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeCanvas(w = W, h = H) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  /* 1. Arsitektur Malam — Hero dark-blue & champagne-gold cityscape */
  function drawSkyline() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const rand = seededRandom(42);

    // Night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    sky.addColorStop(0, '#040a18');
    sky.addColorStop(0.5, '#0b1e42');
    sky.addColorStop(0.85, '#193a72');
    sky.addColorStop(1, '#31548e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Soft atmospheric nebula glow
    const moonGlow = ctx.createRadialGradient(485, 118, 12, 485, 118, 190);
    moonGlow.addColorStop(0, 'rgba(255, 244, 214, 0.92)');
    moonGlow.addColorStop(0.18, 'rgba(229, 199, 134, 0.36)');
    moonGlow.addColorStop(0.55, 'rgba(96, 165, 250, 0.14)');
    moonGlow.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(0, 0, W, H * 0.72);

    // Crisp moon disc
    ctx.beginPath();
    ctx.arc(485, 118, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#fdf3d6';
    ctx.fill();

    // Subtle stars
    for (let i = 0; i < 85; i++) {
      const x = rand() * W;
      const y = rand() * H * 0.45;
      const r = 0.6 + rand() * 1.4;
      ctx.fillStyle = `rgba(235, 243, 255, ${0.25 + rand() * 0.7})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Horizon mist
    const mist = ctx.createLinearGradient(0, 260, 0, 345);
    mist.addColorStop(0, 'rgba(147, 197, 253, 0)');
    mist.addColorStop(1, 'rgba(147, 197, 253, 0.28)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 260, W, 85);

    // Buildings silhouette + illuminated windows
    const buildings = [
      { x: 18, w: 68, h: 175, c: '#08142b' },
      { x: 80, w: 54, h: 225, c: '#0c1c3a' },
      { x: 132, w: 72, h: 150, c: '#091630' },
      { x: 196, w: 62, h: 270, c: '#0d2044', spire: true },
      { x: 256, w: 80, h: 210, c: '#0a1936' },
      { x: 332, w: 58, h: 245, c: '#0f234a' },
      { x: 388, w: 70, h: 180, c: '#0a1833' },
      { x: 454, w: 64, h: 140, c: '#09162e' },
      { x: 516, w: 66, h: 205, c: '#0e2042' },
      { x: 576, w: 62, h: 158, c: '#08142b' }
    ];

    const horizonY = 338;
    buildings.forEach((b) => {
      const top = horizonY - b.h;
      ctx.fillStyle = b.c;
      ctx.fillRect(b.x, top, b.w, b.h);

      // Glass edge highlight
      ctx.fillStyle = 'rgba(147, 197, 253, 0.14)';
      ctx.fillRect(b.x, top, 2, b.h);

      if (b.spire) {
        ctx.fillStyle = '#0d2044';
        ctx.fillRect(b.x + b.w / 2 - 2, top - 42, 4, 42);
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, top - 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm gold & cool blue windows
      for (let wy = top + 12; wy < horizonY - 12; wy += 13) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 11) {
          const lit = rand();
          if (lit > 0.56) {
            ctx.fillStyle = lit > 0.8 ? '#f4d593' : '#7cb6ff';
            ctx.fillRect(wx, wy, 5, 7);
          } else {
            ctx.fillStyle = 'rgba(20, 40, 80, 0.45)';
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
    });

    // Water plane with reflection
    const water = ctx.createLinearGradient(0, horizonY, 0, H);
    water.addColorStop(0, '#102447');
    water.addColorStop(0.5, '#091731');
    water.addColorStop(1, '#040a17');
    ctx.fillStyle = water;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Shimmer ripples reflecting moon & buildings
    for (let y = horizonY + 4; y < H; y += 5) {
      const t = (y - horizonY) / (H - horizonY);
      const spread = 24 + t * 56;
      const mx = 485 + Math.sin(y * 0.25) * 14;
      ctx.fillStyle = `rgba(244, 213, 147, ${(1 - t) * 0.28})`;
      ctx.fillRect(mx - spread / 2, y, spread, 2.2);

      for (let k = 0; k < 10; k++) {
        const rx = rand() * W;
        const rw = 12 + rand() * 38;
        ctx.fillStyle = k % 3 === 0
          ? `rgba(212, 180, 117, ${(1 - t) * 0.16})`
          : `rgba(96, 165, 250, ${(1 - t) * 0.14})`;
        ctx.fillRect(rx, y, rw, 1.5);
      }
    }

    // Smooth curved bridge arc foreground
    ctx.strokeStyle = '#d4b475';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 355);
    ctx.quadraticCurveTo(320, 316, 640, 355);
    ctx.stroke();

    return ctx.getImageData(0, 0, W, H);
  }

  /* 2. Spektrum Warna & Geometri — rich hues for HSV / YCbCr / Geometry */
  function drawSpectrum() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#09152f');
    bg.addColorStop(0.5, '#132a57');
    bg.addColorStop(1, '#081124');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Rainbow bar along top
    const barGrad = ctx.createLinearGradient(44, 0, W - 44, 0);
    barGrad.addColorStop(0.0, '#ef4444');
    barGrad.addColorStop(0.2, '#f59e0b');
    barGrad.addColorStop(0.4, '#22c55e');
    barGrad.addColorStop(0.6, '#06b6d4');
    barGrad.addColorStop(0.8, '#3b82f6');
    barGrad.addColorStop(1.0, '#a855f7');
    ctx.fillStyle = barGrad;
    ctx.fillRect(44, 34, W - 88, 28);

    // Overlapping RGB circles (additive look)
    const cx = 215, cy = 248, r = 92;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.arc(cx, cy - 42, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.arc(cx - 46, cy + 36, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2563eb';
    ctx.beginPath(); ctx.arc(cx + 46, cy + 36, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Luxury prism diamond & grayscale ramp on right
    const prism = ctx.createLinearGradient(390, 120, 560, 320);
    prism.addColorStop(0, '#f8fafc');
    prism.addColorStop(0.4, '#60a5fa');
    prism.addColorStop(0.75, '#d4b475');
    prism.addColorStop(1, '#0f172a');
    ctx.fillStyle = prism;
    ctx.beginPath();
    ctx.moveTo(475, 118);
    ctx.lineTo(578, 232);
    ctx.lineTo(475, 346);
    ctx.lineTo(372, 232);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Grayscale step wedge at bottom
    const steps = 10;
    const sw = (W - 88) / steps;
    for (let i = 0; i < steps; i++) {
      const v = Math.round((i / (steps - 1)) * 255);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(44 + i * sw, 408, sw - 2, 38);
    }

    return ctx.getImageData(0, 0, W, H);
  }

  /* 3. Siluet Morfologi — crisp shapes with intentional pinholes & speckles! */
  function drawMorphology() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');
    const rand = seededRandom(2042);

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#f8fafc';

    // Large rounded rectangle with tiny interior dark pinholes (perfect to showcase Closing)
    ctx.beginPath();
    ctx.roundRect(56, 70, 195, 150, 22);
    ctx.fill();

    // Ring / Donut shape
    ctx.beginPath();
    ctx.arc(415, 150, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070b14';
    ctx.beginPath();
    ctx.arc(415, 150, 38, 0, Math.PI * 2);
    ctx.fill();

    // Bold geometric letterform "PCD" / shapes row
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(68, 275, 165, 28);
    ctx.fillRect(68, 326, 165, 28);
    ctx.fillRect(68, 377, 165, 28);

    // Thin bridge connecting two squares (demonstrates Erosion breaking bridges!)
    ctx.fillRect(300, 295, 86, 86);
    ctx.fillRect(464, 295, 86, 86);
    ctx.fillRect(384, 336, 82, 4); // thin 4px bridge

    // Cross emblem
    ctx.fillRect(545, 92, 26, 108);
    ctx.fillRect(504, 133, 108, 26);

    // Intentional black pinholes inside white shapes (removed by Closing!)
    ctx.fillStyle = '#070b14';
    const holes = [
      [96, 108, 3], [138, 124, 2.5], [182, 98, 2.5], [212, 165, 3],
      [114, 180, 2.5], [158, 168, 2], [202, 126, 2],
      [345, 118, 2.5], [472, 175, 2.5], [330, 335, 2.5], [505, 340, 2.5]
    ];
    holes.forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Intentional small white salt noise speckles in background (removed by Opening!)
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 65; i++) {
      const x = 18 + rand() * (W - 36);
      const y = 18 + rand() * (H - 36);
      const s = rand() > 0.65 ? 3 : 2;
      ctx.fillRect(x, y, s, s);
    }

    return ctx.getImageData(0, 0, W, H);
  }

  /* 4. Kontras Rendah (Berkabut) — narrow histogram [68..178] for Histogram Stretching/Matching */
  function drawLowContrast() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#9fa9ba');
    bg.addColorStop(0.55, '#8c97a8');
    bg.addColorStop(1, '#687385');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Sun halo
    const sun = ctx.createRadialGradient(450, 125, 10, 450, 125, 140);
    sun.addColorStop(0, 'rgba(195, 200, 208, 0.9)');
    sun.addColorStop(1, 'rgba(150, 158, 172, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);

    // Layered foggy mountains
    const layers = [
      { y: 245, amp: 58, freq: 0.008, color: '#7d8899' },
      { y: 295, amp: 46, freq: 0.011, color: '#6b7586' },
      { y: 345, amp: 34, freq: 0.015, color: '#586272' },
      { y: 398, amp: 20, freq: 0.02, color: '#47505e' }
    ];
    layers.forEach((l, idx) => {
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 4) {
        const yy = l.y
          - Math.abs(Math.sin(x * l.freq + idx * 1.4)) * l.amp
          - Math.sin(x * l.freq * 2.3 + idx) * (l.amp * 0.25);
        ctx.lineTo(x, yy);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    });

    // Subtle mist veil
    ctx.fillStyle = 'rgba(160, 168, 180, 0.24)';
    ctx.fillRect(0, 0, W, H);

    return ctx.getImageData(0, 0, W, H);
  }

  /* 5. Pola Geometri B — ideal second operand for Arithmetic & Logic */
  function drawPatternB() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#060c1a';
    ctx.fillRect(0, 0, W, H);

    // Concentric radial gradient glow
    const rg = ctx.createRadialGradient(W / 2, H / 2, 24, W / 2, H / 2, 260);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.45, '#60a5fa');
    rg.addColorStop(0.8, '#1e3a8a');
    rg.addColorStop(1, '#060c1a');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 210, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal mask bands
    ctx.strokeStyle = '#060c1a';
    ctx.lineWidth = 18;
    for (let i = -H; i < W + H; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - H * 0.6, H);
      ctx.stroke();
    }

    return ctx.getImageData(0, 0, W, H);
  }

  /* 6. Cahaya Studio (High Contrast Target for Histogram Matching) */
  function drawHighContrast() {
    const c = makeCanvas();
    const ctx = c.getContext('2d');

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, 380);
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(0.32, '#94b3e8');
    bg.addColorStop(0.65, '#1e3a6d');
    bg.addColorStop(1, '#02050c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Gold crescent arc
    ctx.fillStyle = '#e7cfa0';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.5, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#050b18';
    ctx.beginPath();
    ctx.arc(W * 0.5 + 34, H * 0.5 - 16, 102, 0, Math.PI * 2);
    ctx.fill();

    // Deep blacks & pure highlights
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 72, H);
    ctx.fillRect(W - 72, 0, 72, H);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(W * 0.5 - 78, H * 0.5 + 14, 20, 0, Math.PI * 2);
    ctx.fill();

    return ctx.getImageData(0, 0, W, H);
  }

  const catalog = [
    {
      id: 'skyline',
      name: 'Arsitektur Malam',
      desc: 'Dominan biru gelap & aksen emas, ideal untuk warna & intensitas.',
      render: drawSkyline
    },
    {
      id: 'spectrum',
      name: 'Spektrum & Geometri',
      desc: 'Kaya hue & garis tegas untuk HSV, YCbCr, dan transformasi geometri.',
      render: drawSpectrum
    },
    {
      id: 'morphology',
      name: 'Siluet Morfologi',
      desc: 'Bentuk biner dengan noise & lubang kecil — ideal untuk fitur NPM 2517051042.',
      render: drawMorphology
    },
    {
      id: 'lowcontrast',
      name: 'Kontras Rendah',
      desc: 'Histogram sempit berkabut untuk demo Histogram Stretching & Matching.',
      render: drawLowContrast
    },
    {
      id: 'patternB',
      name: 'Pola Geometri (B)',
      desc: 'Ideal sebagai Citra kedua pada Operasi Aritmetika & Logika.',
      render: drawPatternB
    },
    {
      id: 'highcontrast',
      name: 'Cahaya Studio',
      desc: 'Rentang dinamis penuh, bagus sebagai target Histogram Matching.',
      render: drawHighContrast
    }
  ];

  const cache = {};

  function get(id) {
    if (!cache[id]) {
      const entry = catalog.find((s) => s.id === id) || catalog[0];
      cache[id] = entry.render();
    }
    return PCD.core.cloneImageData(cache[id]);
  }

  return { catalog, get, W, H };
})();
