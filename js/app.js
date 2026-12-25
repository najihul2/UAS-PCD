/* Main UI Controller & State Orchestrator — Pengolahan Citra Digital */
(function () {
  'use strict';

  const { core, samples, color, pixel, histogram, geometry, morphology, theory } = window.PCD;

  const MODULES = {
    color: {
      eyebrow: 'Fitur Wajib · 01',
      title: 'Konversi Warna',
      desc: 'Transformasi citra RGB ke ruang warna Grayscale, Biner (Thresholding), HSV, dan YCbCr.',
      methods: [
        { id: 'grayscale', label: 'RGB ke Grayscale' },
        { id: 'binary', label: 'RGB ke Biner' },
        { id: 'hsv', label: 'RGB ke HSV' },
        { id: 'ycbcr', label: 'RGB ke YCbCr' }
      ]
    },
    pixel: {
      eyebrow: 'Fitur Wajib · 02',
      title: 'Operasi Piksel',
      desc: 'Operasi Aritmetika, Logika, Intensitas, dan Ambang (Global & Adaptive Thresholding).',
      methods: [
        { id: 'arithmetic', label: 'Aritmetika' },
        { id: 'logic', label: 'Logika' },
        { id: 'intensity', label: 'Intensitas' },
        { id: 'threshold', label: 'Operasi Ambang' }
      ]
    },
    histogram: {
      eyebrow: 'Fitur Wajib · 03',
      title: 'Histogram Citra',
      desc: 'Analisis distribusi intensitas (Grayscale, RGB, Normalisasi) serta Stretching dan Matching.',
      methods: [
        { id: 'gray', label: 'Histogram Grayscale' },
        { id: 'rgb', label: 'Histogram RGB' },
        { id: 'normalized', label: 'Normalisasi (PDF)' },
        { id: 'stretching', label: 'Histogram Stretching' },
        { id: 'matching', label: 'Histogram Matching' }
      ]
    },
    geometry: {
      eyebrow: 'Fitur Wajib · 04',
      title: 'Transformasi Geometri',
      desc: 'Manipulasi spasial koordinat citra: Translasi, Rotasi, Scaling, dan Flipping beserta matriks 3×3.',
      methods: [
        { id: 'translate', label: 'Translasi' },
        { id: 'rotate', label: 'Rotasi' },
        { id: 'scale', label: 'Scaling' },
        { id: 'flip', label: 'Flipping' }
      ]
    },
    morphology: {
      eyebrow: 'Fitur Pilihan · NPM 2517051042 (Digit 2)',
      gold: true,
      title: 'Morfologi Citra',
      desc: 'Bandingkan Erosion, Dilation, Opening, dan Closing dengan satu Structuring Element pilihan (3×3, 5×5, 7×7).',
      methods: [
        { id: 'compare', label: 'Bandingkan Semua (4 Operasi)' },
        { id: 'erosion', label: 'Erosion' },
        { id: 'dilation', label: 'Dilation' },
        { id: 'opening', label: 'Opening' },
        { id: 'closing', label: 'Closing' }
      ]
    }
  };

  function defaultParams() {
    return {
      color: {
        method: 'grayscale',
        grayFormula: 'bt601',
        binThreshold: 128,
        binInvert: false,
        hsvChannel: 'composite',
        hsvColorize: true,
        ycbcrChannel: 'composite',
        ycbcrColorize: true
      },
      pixel: {
        method: 'arithmetic',
        arithOp: 'add',
        arithBlend: true,
        arithAlpha: 0.55,
        arithAbs: true,
        arithScale: 128,
        logicOp: 'and',
        logicBitwise: false,
        logicThA: 110,
        logicThB: 100,
        intensityMode: 'brightness',
        brightness: 35,
        contrast: 1.45,
        intensityCombined: false,
        thType: 'global',
        globalTh: 128,
        globalInvert: false,
        adaptMethod: 'mean',
        adaptBlock: 15,
        adaptC: 8
      },
      histogram: {
        method: 'gray',
        showCDF: true,
        showR: true,
        showG: true,
        showB: true,
        stretchMode: 'percentile',
        stretchPct: 1,
        stretchMin: 60,
        stretchMax: 185,
        matchSource: 'preset',
        matchPreset: 'highcontrast',
        matchColor: true
      },
      geometry: {
        method: 'rotate',
        tx: 64,
        ty: -36,
        angle: 28,
        rotateFit: false,
        scaleX: 1.35,
        scaleY: 1.0,
        scaleLock: true,
        scaleResize: false,
        flipMode: 'horizontal',
        interp: 'bilinear',
        edgeMode: 'black'
      },
      morphology: {
        method: 'compare',
        morphThreshold: 128,
        morphInvert: false,
        morphShowDiff: true,
        seSize: 5,
        seShape: 'cross',
        seLineAngle: 0
      }
    };
  }

  const state = {
    module: 'color',
    view: 'side-by-side',
    params: defaultParams(),
    sourceImg: null,
    sourceInitial: null,
    sourceName: 'Arsitektur Malam',
    secondaryImg: null,
    secondaryName: 'Pola Geometri (B)',
    refImg: null,
    refName: 'Cahaya Studio',
    lastResult: null,
    lastInputDisplay: null,
    zoomPayload: null,
    rafPending: false,
    splitPct: 50
  };

  /* DOM Cache */
  const el = {
    sidebar: document.getElementById('sidebar'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    navItems: document.querySelectorAll('.nav-item'),
    moduleEyebrow: document.getElementById('moduleEyebrow'),
    moduleTitle: document.getElementById('moduleTitle'),
    moduleDesc: document.getElementById('moduleDesc'),
    methodTabs: document.getElementById('methodTabs'),
    viewBtns: document.querySelectorAll('.view-switcher .seg-btn'),
    btnViewCompare: document.getElementById('btnViewCompare'),
    viewSideBySide: document.getElementById('viewSideBySide'),
    viewSplit: document.getElementById('viewSplit'),
    viewCompare: document.getElementById('viewCompare'),
    secondaryPane: document.getElementById('secondaryPane'),
    secondaryLabel: document.getElementById('secondaryLabel'),
    originalLabel: document.getElementById('originalLabel'),
    originalMeta: document.getElementById('originalMeta'),
    resultLabel: document.getElementById('resultLabel'),
    resultMeta: document.getElementById('resultMeta'),
    canvasOriginal: document.getElementById('canvasOriginal'),
    canvasSecondary: document.getElementById('canvasSecondary'),
    canvasResult: document.getElementById('canvasResult'),
    canvasSplitOriginal: document.getElementById('canvasSplitOriginal'),
    canvasSplitResult: document.getElementById('canvasSplitResult'),
    splitContainer: document.getElementById('splitContainer'),
    splitOverlay: document.getElementById('splitOverlay'),
    splitDivider: document.getElementById('splitDivider'),
    splitPctLabel: document.getElementById('splitPctLabel'),
    splitRightTag: document.getElementById('splitRightTag'),
    compareTitle: document.getElementById('compareTitle'),
    compareGrid: document.getElementById('compareGrid'),
    btnDownloadCompare: document.getElementById('btnDownloadCompare'),
    controlsBody: document.getElementById('controlsBody'),
    procTimeBadge: document.getElementById('procTimeBadge'),
    metricsRow: document.getElementById('metricsRow'),
    vizCard: document.getElementById('vizCard'),
    vizTitle: document.getElementById('vizTitle'),
    vizLegend: document.getElementById('vizLegend'),
    vizBody: document.getElementById('vizBody'),
    theoryTitle: document.getElementById('theoryTitle'),
    theoryFormula: document.getElementById('theoryFormula'),
    theoryDesc: document.getElementById('theoryDesc'),
    theoryAnalysis: document.getElementById('theoryAnalysis'),
    sourceThumb: document.getElementById('sourceThumb'),
    sourceDims: document.getElementById('sourceDims'),
    sourceName: document.getElementById('sourceName'),
    uploadPrimary: document.getElementById('uploadPrimary'),
    uploadSecondary: document.getElementById('uploadSecondary'),
    uploadReference: document.getElementById('uploadReference'),
    btnUploadPrimary: document.getElementById('btnUploadPrimary'),
    btnQuickUploadB: document.getElementById('btnQuickUploadB'),
    btnSamplePicker: document.getElementById('btnSamplePicker'),
    btnUseAsInput: document.getElementById('btnUseAsInput'),
    btnDownload: document.getElementById('btnDownload'),
    btnResetParams: document.getElementById('btnResetParams'),
    btnRestoreOriginal: document.getElementById('btnRestoreOriginal'),
    sampleModal: document.getElementById('sampleModal'),
    sampleGrid: document.getElementById('sampleGrid'),
    closeSampleModal: document.getElementById('closeSampleModal'),
    zoomModal: document.getElementById('zoomModal'),
    zoomModalTitle: document.getElementById('zoomModalTitle'),
    zoomModalSub: document.getElementById('zoomModalSub'),
    zoomCanvas: document.getElementById('zoomCanvas'),
    closeZoomModal: document.getElementById('closeZoomModal'),
    btnDownloadZoom: document.getElementById('btnDownloadZoom'),
    dropOverlay: document.getElementById('dropOverlay'),
    toastHost: document.getElementById('toastHost'),
    inspSwatch: document.getElementById('inspectorSwatch'),
    inspXY: document.getElementById('inspXY'),
    inspRGB: document.getElementById('inspRGB'),
    inspGray: document.getElementById('inspGray'),
    inspHSV: document.getElementById('inspHSV'),
    inspYCbCr: document.getElementById('inspYCbCr')
  };

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    el.toastHost.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transition = 'opacity 0.25s ease';
      setTimeout(() => t.remove(), 260);
    }, 2400);
  }

  function updateSourceThumb() {
    if (!state.sourceImg) return;
    const w = state.sourceImg.width;
    const h = state.sourceImg.height;
    el.sourceDims.textContent = `${w}×${h}`;
    el.sourceName.textContent = state.sourceName;

    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(state.sourceImg, 0, 0);

    const ctx = el.sourceThumb.getContext('2d');
    ctx.clearRect(0, 0, el.sourceThumb.width, el.sourceThumb.height);
    const scale = Math.max(el.sourceThumb.width / w, el.sourceThumb.height / h);
    const dw = w * scale;
    const dh = h * scale;
    ctx.drawImage(c, (el.sourceThumb.width - dw) / 2, (el.sourceThumb.height - dh) / 2, dw, dh);
  }

  function loadSample(id, target = 'primary') {
    const entry = samples.catalog.find((s) => s.id === id) || samples.catalog[0];
    const data = samples.get(entry.id);
    if (target === 'primary') {
      state.sourceImg = data;
      state.sourceInitial = core.cloneImageData(data);
      state.sourceName = entry.name;
      updateSourceThumb();
      toast(`Sampel dimuat: ${entry.name}`);
    } else if (target === 'secondary') {
      state.secondaryImg = data;
      state.secondaryName = entry.name;
      toast(`Citra B diganti: ${entry.name}`);
    } else if (target === 'reference') {
      state.refImg = data;
      state.refName = entry.name;
      toast(`Citra referensi diganti: ${entry.name}`);
    }
    scheduleProcess();
  }

  function readUploadedFile(file, target = 'primary') {
    if (!file || !file.type.startsWith('image/')) {
      toast('Format file tidak didukung. Gunakan PNG, JPG, atau WebP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        // Resize gently if enormous (> 960px max side) so interactive sliders stay ultra snappy
        const maxSide = 960;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (w > maxSide || h > maxSide) {
          const k = Math.min(maxSide / w, maxSide / h);
          w = Math.round(w * k);
          h = Math.round(h * k);
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);

        if (target === 'primary') {
          state.sourceImg = data;
          state.sourceInitial = core.cloneImageData(data);
          state.sourceName = file.name.replace(/\.[^.]+$/, '');
          updateSourceThumb();
          toast(`Citra diunggah: ${state.sourceName} (${w}×${h})`);
        } else if (target === 'secondary') {
          state.secondaryImg = data;
          state.secondaryName = file.name.replace(/\.[^.]+$/, '');
          toast(`Citra B diunggah: ${state.secondaryName}`);
        } else if (target === 'reference') {
          state.refImg = data;
          state.refName = file.name.replace(/\.[^.]+$/, '');
          toast(`Referensi diunggah: ${state.refName}`);
        }
        scheduleProcess();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  /* ===== Navigation & Header Sync ===== */
  function setModule(modId) {
    state.module = modId;
    el.navItems.forEach((btn) => btn.classList.toggle('active', btn.dataset.module === modId));
    const mod = MODULES[modId];
    el.moduleEyebrow.textContent = mod.eyebrow;
    el.moduleEyebrow.classList.toggle('gold', !!mod.gold);
    el.moduleTitle.textContent = mod.title;
    el.moduleDesc.textContent = mod.desc;

    // Smart default view for Morphology compare mode
    if (modId === 'morphology' && state.params.morphology.method === 'compare') {
      state.view = 'compare';
    } else if (state.view === 'compare' && modId !== 'morphology') {
      state.view = 'side-by-side';
    }

    renderMethodTabs();
    renderControls();
    updateViewButtons();
    scheduleProcess();
    el.sidebar.classList.remove('open');
  }

  function renderMethodTabs() {
    const mod = MODULES[state.module];
    const active = state.params[state.module].method;
    el.methodTabs.innerHTML = '';
    mod.methods.forEach((m) => {
      const b = document.createElement('button');
      b.className = 'method-tab' + (m.id === active ? ' active' : '') + (mod.gold ? ' gold' : '');
      b.setAttribute('role', 'tab');
      b.textContent = m.label;
      b.onclick = () => {
        state.params[state.module].method = m.id;
        if (state.module === 'morphology') {
          state.view = m.id === 'compare' ? 'compare' : (state.view === 'compare' ? 'side-by-side' : state.view);
        } else if (state.view === 'compare' && !(state.module === 'color' && (m.id === 'hsv' || m.id === 'ycbcr'))) {
          state.view = 'side-by-side';
        }
        renderMethodTabs();
        renderControls();
        updateViewButtons();
        scheduleProcess();
      };
      el.methodTabs.appendChild(b);
    });
  }

  function supportsCompareView() {
    const p = state.params[state.module];
    if (state.module === 'morphology') return true;
    if (state.module === 'color' && (p.method === 'hsv' || p.method === 'ycbcr')) return true;
    return false;
  }

  function updateViewButtons() {
    const canCompare = supportsCompareView();
    el.btnViewCompare.hidden = !canCompare;
    if (!canCompare && state.view === 'compare') state.view = 'side-by-side';

    el.viewBtns.forEach((b) => b.classList.toggle('active', b.dataset.view === state.view));
    el.viewSideBySide.hidden = state.view !== 'side-by-side';
    el.viewSplit.hidden = state.view !== 'split';
    el.viewCompare.hidden = state.view !== 'compare';
  }

  /* ===== Control Building Helpers ===== */
  function addSlider({ label, value, min, max, step = 1, format = (v) => v, gold = false, onChange }) {
    const g = document.createElement('div');
    g.className = 'ctrl-group';
    const row = document.createElement('div');
    row.className = 'ctrl-label-row';
    const lbl = document.createElement('span');
    lbl.className = 'ctrl-label';
    lbl.textContent = label;
    const valEl = document.createElement('span');
    valEl.className = 'ctrl-val' + (gold ? ' gold' : '');
    valEl.textContent = format(value);
    row.append(lbl, valEl);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = value;
    input.oninput = () => {
      const v = Number(input.value);
      valEl.textContent = format(v);
      onChange(v);
      scheduleProcess();
    };
    g.append(row, input);
    return { el: g, input, valEl };
  }

  function addPills({ label, options, value, cols = 2, gold = false, onChange }) {
    const g = document.createElement('div');
    g.className = 'ctrl-group';
    if (label) {
      const lbl = document.createElement('span');
      lbl.className = 'ctrl-label';
      lbl.textContent = label;
      g.appendChild(lbl);
    }
    const grid = document.createElement('div');
    grid.className = `pill-grid cols-${cols}`;
    options.forEach((opt) => {
      const b = document.createElement('button');
      b.className = 'pill-opt' + (opt.value === value ? ' active' : '') + (gold ? ' gold' : '');
      b.textContent = opt.label;
      b.onclick = () => {
        onChange(opt.value);
        renderControls();
        scheduleProcess();
      };
      grid.appendChild(b);
    });
    g.appendChild(grid);
    return g;
  }

  function addToggle({ label, checked, onChange }) {
    const row = document.createElement('div');
    row.className = 'toggle-row';
    const lbl = document.createElement('span');
    lbl.className = 'toggle-label';
    lbl.textContent = label;
    const wrap = document.createElement('label');
    wrap.className = 'toggle';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!checked;
    input.onchange = () => {
      onChange(input.checked);
      renderControls();
      scheduleProcess();
    };
    const slider = document.createElement('span');
    slider.className = 'toggle-slider';
    wrap.append(input, slider);
    row.append(lbl, wrap);
    return row;
  }

  function addNote(text, gold = false) {
    const n = document.createElement('div');
    n.className = 'ctrl-note' + (gold ? ' gold' : '');
    n.innerHTML = text;
    return n;
  }

  function addDivider() {
    const d = document.createElement('div');
    d.className = 'ctrl-divider';
    return d;
  }

  function buildSEVisual(se) {
    const box = document.createElement('div');
    box.className = 'se-preview-box';
    const meta = document.createElement('div');
    meta.className = 'se-preview-meta';
    meta.innerHTML = `<span>Matriks SE ${se.size}×${se.size}</span><span class="mono" style="color:var(--gold-300)">${se.activeCount}/${se.size * se.size} aktif</span>`;

    const grid = document.createElement('div');
    grid.className = 'se-grid';
    grid.style.gridTemplateColumns = `repeat(${se.size}, 1fr)`;
    const c = (se.size - 1) >> 1;

    for (let y = 0; y < se.size; y++) {
      for (let x = 0; x < se.size; x++) {
        const cell = document.createElement('div');
        const on = se.matrix[y][x] === 1;
        cell.className = 'se-cell' + (on ? ' on' : '') + (x === c && y === c ? ' center' : '');
        cell.textContent = on ? '1' : '0';
        grid.appendChild(cell);
      }
    }
    box.append(meta, grid);
    return box;
  }

  /* ===== Render Dynamic Controls per Module ===== */
  function renderControls() {
    const body = el.controlsBody;
    body.innerHTML = '';
    const mod = state.module;
    const p = state.params[mod];

    if (mod === 'color') {
      if (p.method === 'grayscale') {
        body.appendChild(addPills({
          label: 'Standar Pembobotan Luminansi',
          cols: 1,
          value: p.grayFormula,
          options: [
            { value: 'bt601', label: 'ITU-R BT.601  (0.299R + 0.587G + 0.114B)' },
            { value: 'bt709', label: 'ITU-R BT.709  (0.213R + 0.715G + 0.072B)' },
            { value: 'average', label: 'Rata-rata Linear  ((R + G + B) / 3)' }
          ],
          onChange: (v) => { p.grayFormula = v; }
        }));
        body.appendChild(addNote('Untuk demo warna kaya, coba sampel <b>Spektrum & Geometri</b> di tombol Sampel.'));
      } else if (p.method === 'binary') {
        const s = addSlider({
          label: 'Nilai Ambang (Threshold T)',
          min: 0, max: 255, value: p.binThreshold,
          onChange: (v) => { p.binThreshold = v; }
        });
        body.appendChild(s.el);
        const btnRow = document.createElement('div');
        btnRow.className = 'ctrl-btn-row';
        const otsuBtn = document.createElement('button');
        otsuBtn.className = 'btn btn-gold btn-sm';
        otsuBtn.textContent = 'Otsu Otomatis';
        otsuBtn.onclick = () => {
          const r = core.otsuThreshold(state.sourceImg);
          p.binThreshold = r.threshold;
          s.input.value = r.threshold;
          s.valEl.textContent = r.threshold;
          toast(`Ambang Otsu optimal: T* = ${r.threshold}`);
          scheduleProcess();
        };
        btnRow.appendChild(otsuBtn);
        body.appendChild(btnRow);
        body.appendChild(addToggle({ label: 'Balik Foreground (Inversi)', checked: p.binInvert, onChange: (v) => { p.binInvert = v; } }));
      } else if (p.method === 'hsv') {
        body.appendChild(addPills({
          label: 'Kanal yang Ditampilkan',
          cols: 2,
          value: p.hsvChannel,
          options: [
            { value: 'composite', label: 'Komposit HSV' },
            { value: 'h', label: 'Hue (H)' },
            { value: 's', label: 'Saturation (S)' },
            { value: 'v', label: 'Value (V)' }
          ],
          onChange: (v) => { p.hsvChannel = v; }
        }));
        body.appendChild(addToggle({ label: 'Pewarnaan Spektrum Hue', checked: p.hsvColorize, onChange: (v) => { p.hsvColorize = v; } }));
        body.appendChild(addNote('Klik tab <b>Perbandingan</b> di kanan atas untuk melihat keempat kanal HSV sekaligus.'));
      } else if (p.method === 'ycbcr') {
        body.appendChild(addPills({
          label: 'Kanal yang Ditampilkan',
          cols: 2,
          value: p.ycbcrChannel,
          options: [
            { value: 'composite', label: 'Komposit YCbCr' },
            { value: 'y', label: 'Luminance (Y)' },
            { value: 'cb', label: 'Chroma Cb' },
            { value: 'cr', label: 'Chroma Cr' }
          ],
          onChange: (v) => { p.ycbcrChannel = v; }
        }));
        body.appendChild(addToggle({ label: 'Visualisasi Warna Cb/Cr', checked: p.ycbcrColorize, onChange: (v) => { p.ycbcrColorize = v; } }));
        body.appendChild(addNote('Klik tab <b>Perbandingan</b> untuk melihat dekomposisi Y, Cb, Cr berdampingan.'));
      }
    }

    else if (mod === 'pixel') {
      if (p.method === 'arithmetic') {
        body.appendChild(addPills({
          label: 'Jenis Operasi Aritmetika',
          cols: 2,
          value: p.arithOp,
          options: [
            { value: 'add', label: 'Penjumlahan (+)' },
            { value: 'sub', label: 'Pengurangan (−)' },
            { value: 'mul', label: 'Perkalian (×)' },
            { value: 'div', label: 'Pembagian (÷)' }
          ],
          onChange: (v) => { p.arithOp = v; }
        }));
        if (p.arithOp === 'add') {
          body.appendChild(addToggle({ label: 'Mode Alpha Blend (Berbobot)', checked: p.arithBlend, onChange: (v) => { p.arithBlend = v; } }));
          if (p.arithBlend) {
            body.appendChild(addSlider({
              label: 'Bobot Citra A (α)',
              min: 0, max: 1, step: 0.05, value: p.arithAlpha,
              format: (v) => v.toFixed(2),
              onChange: (v) => { p.arithAlpha = v; }
            }).el);
          }
        }
        if (p.arithOp === 'sub') {
          body.appendChild(addToggle({ label: 'Selisih Absolut |A − B|', checked: p.arithAbs, onChange: (v) => { p.arithAbs = v; } }));
        }
        if (p.arithOp === 'div') {
          body.appendChild(addSlider({
            label: 'Faktor Skala Pembagian',
            min: 32, max: 255, value: p.arithScale,
            onChange: (v) => { p.arithScale = v; }
          }).el);
        }
        body.appendChild(addDivider());
        const bRow = document.createElement('div');
        bRow.className = 'ctrl-btn-row';
        const btnB = document.createElement('button');
        btnB.className = 'btn btn-secondary btn-sm';
        btnB.textContent = 'Unggah Citra B';
        btnB.onclick = () => el.uploadSecondary.click();
        const btnBSample = document.createElement('button');
        btnBSample.className = 'btn btn-ghost btn-sm';
        btnBSample.textContent = 'Sampel B';
        btnBSample.onclick = () => loadSample(state.secondaryName.includes('Pola') ? 'spectrum' : 'patternB', 'secondary');
        bRow.append(btnB, btnBSample);
        body.appendChild(bRow);
      } else if (p.method === 'logic') {
        body.appendChild(addPills({
          label: 'Gerbang Logika',
          cols: 4,
          value: p.logicOp,
          options: [
            { value: 'and', label: 'AND' },
            { value: 'or', label: 'OR' },
            { value: 'not', label: 'NOT' },
            { value: 'xor', label: 'XOR' }
          ],
          onChange: (v) => { p.logicOp = v; }
        }));
        body.appendChild(addToggle({ label: 'Mode Bitwise RGB (8-bit)', checked: p.logicBitwise, onChange: (v) => { p.logicBitwise = v; } }));
        if (!p.logicBitwise) {
          body.appendChild(addSlider({
            label: 'Ambang Biner Citra A',
            min: 0, max: 255, value: p.logicThA,
            onChange: (v) => { p.logicThA = v; }
          }).el);
          if (p.logicOp !== 'not') {
            body.appendChild(addSlider({
              label: 'Ambang Biner Citra B',
              min: 0, max: 255, value: p.logicThB,
              onChange: (v) => { p.logicThB = v; }
            }).el);
          }
        }
        if (p.logicOp !== 'not') {
          const btnB = document.createElement('button');
          btnB.className = 'btn btn-secondary btn-sm';
          btnB.textContent = `Ganti Citra B (${state.secondaryName})`;
          btnB.onclick = () => el.uploadSecondary.click();
          body.appendChild(btnB);
        }
      } else if (p.method === 'intensity') {
        body.appendChild(addPills({
          label: 'Mode Operasi Intensitas',
          cols: 3,
          value: p.intensityMode,
          options: [
            { value: 'brightness', label: 'Brightness' },
            { value: 'contrast', label: 'Contrast' },
            { value: 'negative', label: 'Negative' }
          ],
          onChange: (v) => { p.intensityMode = v; }
        }));
        if (p.intensityMode === 'brightness' || (p.intensityCombined && p.intensityMode !== 'negative')) {
          body.appendChild(addSlider({
            label: 'Brightness Offset (b)',
            min: -150, max: 150, value: p.brightness,
            format: (v) => (v > 0 ? `+${v}` : v),
            onChange: (v) => { p.brightness = v; }
          }).el);
        }
        if (p.intensityMode === 'contrast' || (p.intensityCombined && p.intensityMode !== 'negative')) {
          body.appendChild(addSlider({
            label: 'Contrast Gain (a)',
            min: 0.2, max: 3.0, step: 0.05, value: p.contrast,
            format: (v) => `${v.toFixed(2)}×`,
            onChange: (v) => { p.contrast = v; }
          }).el);
        }
        if (p.intensityMode !== 'negative') {
          body.appendChild(addToggle({ label: 'Gabungkan Brightness + Contrast', checked: p.intensityCombined, onChange: (v) => { p.intensityCombined = v; } }));
        }
      } else if (p.method === 'threshold') {
        body.appendChild(addPills({
          label: 'Metode Ambang (Thresholding)',
          cols: 2,
          value: p.thType,
          options: [
            { value: 'global', label: 'Global Threshold' },
            { value: 'adaptive', label: 'Adaptive Threshold' }
          ],
          onChange: (v) => { p.thType = v; }
        }));
        if (p.thType === 'global') {
          const s = addSlider({
            label: 'Nilai Ambang Global (T)',
            min: 0, max: 255, value: p.globalTh,
            onChange: (v) => { p.globalTh = v; }
          });
          body.appendChild(s.el);
          const otsuBtn = document.createElement('button');
          otsuBtn.className = 'btn btn-gold btn-sm';
          otsuBtn.textContent = 'Hitung Otsu Optimal (T*)';
          otsuBtn.onclick = () => {
            const r = core.otsuThreshold(state.sourceImg);
            p.globalTh = r.threshold;
            s.input.value = r.threshold;
            s.valEl.textContent = r.threshold;
            toast(`Ambang Otsu optimal: T* = ${r.threshold}`);
            scheduleProcess();
          };
          body.appendChild(otsuBtn);
          body.appendChild(addToggle({ label: 'Balik Hitam/Putih', checked: p.globalInvert, onChange: (v) => { p.globalInvert = v; } }));
        } else {
          body.appendChild(addPills({
            label: 'Pembobotan Lokal',
            cols: 2,
            value: p.adaptMethod,
            options: [
              { value: 'mean', label: 'Local Mean' },
              { value: 'gaussian', label: 'Gaussian Weight' }
            ],
            onChange: (v) => { p.adaptMethod = v; }
          }));
          body.appendChild(addSlider({
            label: 'Ukuran Jendela (Block Size)',
            min: 3, max: 41, step: 2, value: p.adaptBlock,
            format: (v) => `${v}×${v}`,
            onChange: (v) => { p.adaptBlock = v; }
          }).el);
          body.appendChild(addSlider({
            label: 'Konstanta Pengurang (C)',
            min: -25, max: 35, value: p.adaptC,
            onChange: (v) => { p.adaptC = v; }
          }).el);
        }
      }
    }

    else if (mod === 'histogram') {
      if (p.method === 'gray' || p.method === 'normalized') {
        body.appendChild(addToggle({ label: 'Tampilkan Kurva CDF (Garis Emas)', checked: p.showCDF, onChange: (v) => { p.showCDF = v; } }));
        body.appendChild(addNote('Arahkan kursor pada grafik histogram di bawah kanvas untuk membaca nilai frekuensi & probabilitas tiap bin intensitas.'));
      } else if (p.method === 'rgb') {
        body.appendChild(addToggle({ label: 'Kanal Red (R)', checked: p.showR, onChange: (v) => { p.showR = v; } }));
        body.appendChild(addToggle({ label: 'Kanal Green (G)', checked: p.showG, onChange: (v) => { p.showG = v; } }));
        body.appendChild(addToggle({ label: 'Kanal Blue (B)', checked: p.showB, onChange: (v) => { p.showB = v; } }));
      } else if (p.method === 'stretching') {
        body.appendChild(addPills({
          label: 'Mode Rentang Stretching',
          cols: 3,
          value: p.stretchMode,
          options: [
            { value: 'auto', label: 'Min–Max' },
            { value: 'percentile', label: 'Persentil' },
            { value: 'manual', label: 'Manual' }
          ],
          onChange: (v) => { p.stretchMode = v; }
        }));
        if (p.stretchMode === 'percentile') {
          body.appendChild(addSlider({
            label: 'Potong Outlier (Persentil)',
            min: 0.5, max: 8, step: 0.5, value: p.stretchPct,
            format: (v) => `${v}%–${100 - v}%`,
            onChange: (v) => { p.stretchPct = v; }
          }).el);
        } else if (p.stretchMode === 'manual') {
          body.appendChild(addSlider({
            label: 'Batas Bawah (r_min)',
            min: 0, max: 200, value: p.stretchMin,
            onChange: (v) => { p.stretchMin = Math.min(v, p.stretchMax - 5); }
          }).el);
          body.appendChild(addSlider({
            label: 'Batas Atas (r_max)',
            min: 55, max: 255, value: p.stretchMax,
            onChange: (v) => { p.stretchMax = Math.max(v, p.stretchMin + 5); }
          }).el);
        }
        const lowBtn = document.createElement('button');
        lowBtn.className = 'btn btn-gold btn-sm';
        lowBtn.textContent = 'Coba Sampel Kontras Rendah';
        lowBtn.onclick = () => loadSample('lowcontrast', 'primary');
        body.appendChild(lowBtn);
      } else if (p.method === 'matching') {
        body.appendChild(addPills({
          label: 'Sumber Histogram Target',
          cols: 2,
          value: p.matchSource,
          options: [
            { value: 'preset', label: 'Preset Distribusi' },
            { value: 'image', label: 'Citra Referensi' }
          ],
          onChange: (v) => { p.matchSource = v; }
        }));
        if (p.matchSource === 'preset') {
          body.appendChild(addPills({
            label: 'Bentuk Distribusi Target',
            cols: 2,
            value: p.matchPreset,
            options: [
              { value: 'highcontrast', label: 'High Contrast' },
              { value: 'gaussian', label: 'Gaussian / Bell' },
              { value: 'bright', label: 'Bright Key' },
              { value: 'dark', label: 'Low Key (Gelap)' },
              { value: 'equal', label: 'Uniform (Flat)' }
            ],
            onChange: (v) => { p.matchPreset = v; }
          }));
        } else {
          const btnRef = document.createElement('button');
          btnRef.className = 'btn btn-secondary btn-sm';
          btnRef.textContent = `Unggah Referensi (${state.refName})`;
          btnRef.onclick = () => el.uploadReference.click();
          body.appendChild(btnRef);
        }
        body.appendChild(addToggle({ label: 'Pertahankan Warna RGB', checked: p.matchColor, onChange: (v) => { p.matchColor = v; } }));
        const lowBtn = document.createElement('button');
        lowBtn.className = 'btn btn-gold btn-sm';
        lowBtn.textContent = 'Coba Sampel Kontras Rendah';
        lowBtn.onclick = () => loadSample('lowcontrast', 'primary');
        body.appendChild(lowBtn);
      }
    }

    else if (mod === 'geometry') {
      if (p.method === 'translate') {
        body.appendChild(addSlider({
          label: 'Pergeseran Horizontal (tx)',
          min: -260, max: 260, value: p.tx,
          format: (v) => `${v > 0 ? '+' : ''}${v} px`,
          onChange: (v) => { p.tx = v; }
        }).el);
        body.appendChild(addSlider({
          label: 'Pergeseran Vertikal (ty)',
          min: -220, max: 220, value: p.ty,
          format: (v) => `${v > 0 ? '+' : ''}${v} px`,
          onChange: (v) => { p.ty = v; }
        }).el);
      } else if (p.method === 'rotate') {
        body.appendChild(addSlider({
          label: 'Sudut Rotasi (θ)',
          min: -180, max: 180, value: p.angle,
          format: (v) => `${v}°`,
          onChange: (v) => { p.angle = v; }
        }).el);
        body.appendChild(addPills({
          label: 'Preset Sudut Cepat',
          cols: 4,
          value: p.angle,
          options: [
            { value: -90, label: '−90°' },
            { value: 45, label: '45°' },
            { value: 90, label: '90°' },
            { value: 180, label: '180°' }
          ],
          onChange: (v) => { p.angle = v; }
        }));
        body.appendChild(addToggle({ label: 'Perluas Kanvas (Anti-Crop)', checked: p.rotateFit, onChange: (v) => { p.rotateFit = v; } }));
      } else if (p.method === 'scale') {
        body.appendChild(addSlider({
          label: 'Skala Horizontal (sx)',
          min: 0.25, max: 2.5, step: 0.05, value: p.scaleX,
          format: (v) => `${v.toFixed(2)}×`,
          onChange: (v) => { p.scaleX = v; }
        }).el);
        body.appendChild(addToggle({ label: 'Kunci Rasio Aspek (sx = sy)', checked: p.scaleLock, onChange: (v) => { p.scaleLock = v; } }));
        if (!p.scaleLock) {
          body.appendChild(addSlider({
            label: 'Skala Vertikal (sy)',
            min: 0.25, max: 2.5, step: 0.05, value: p.scaleY,
            format: (v) => `${v.toFixed(2)}×`,
            onChange: (v) => { p.scaleY = v; }
          }).el);
        }
        body.appendChild(addToggle({ label: 'Ubah Dimensi Kanvas Output', checked: p.scaleResize, onChange: (v) => { p.scaleResize = v; } }));
      } else if (p.method === 'flip') {
        body.appendChild(addPills({
          label: 'Arah Pencerminan',
          cols: 3,
          value: p.flipMode,
          options: [
            { value: 'horizontal', label: 'Horizontal' },
            { value: 'vertical', label: 'Vertikal' },
            { value: 'both', label: 'Keduanya' }
          ],
          onChange: (v) => { p.flipMode = v; }
        }));
      }

      if (p.method !== 'flip') {
        body.appendChild(addDivider());
        body.appendChild(addPills({
          label: 'Interpolasi Piksel',
          cols: 2,
          value: p.interp,
          options: [
            { value: 'bilinear', label: 'Bilinear (Halus)' },
            { value: 'nearest', label: 'Nearest Neighbor' }
          ],
          onChange: (v) => { p.interp = v; }
        }));
        body.appendChild(addPills({
          label: 'Penanganan Tepi',
          cols: 3,
          value: p.edgeMode,
          options: [
            { value: 'black', label: 'Gelap' },
            { value: 'wrap', label: 'Wrap' },
            { value: 'clamp', label: 'Replicate' }
          ],
          onChange: (v) => { p.edgeMode = v; }
        }));
      }
    }

    else if (mod === 'morphology') {
      body.appendChild(addNote('<b>NPM 2517051042</b> — Pilih satu Structuring Element (SE) untuk membandingkan Erosion, Dilation, Opening, dan Closing secara serentak.', true));

      body.appendChild(addPills({
        label: 'Ukuran Structuring Element',
        cols: 3,
        gold: true,
        value: p.seSize,
        options: [
          { value: 3, label: '3 × 3' },
          { value: 5, label: '5 × 5' },
          { value: 7, label: '7 × 7' }
        ],
        onChange: (v) => { p.seSize = Number(v); }
      }));

      body.appendChild(addPills({
        label: 'Jenis Structuring Element (SE)',
        cols: 3,
        gold: true,
        value: p.seShape,
        options: [
          { value: 'square', label: 'Square' },
          { value: 'rectangle', label: 'Rectangle' },
          { value: 'cross', label: 'Cross' },
          { value: 'diamond', label: 'Diamond' },
          { value: 'line', label: 'Line' }
        ],
        onChange: (v) => { p.seShape = v; }
      }));

      if (p.seShape === 'line') {
        body.appendChild(addPills({
          label: 'Orientasi SE Line',
          cols: 4,
          gold: true,
          value: p.seLineAngle,
          options: [
            { value: 0, label: '0°' },
            { value: 45, label: '45°' },
            { value: 90, label: '90°' },
            { value: 135, label: '135°' }
          ],
          onChange: (v) => { p.seLineAngle = Number(v); }
        }));
      }

      // Live SE Matrix Preview
      const seObj = morphology.buildStructuringElement(p.seSize, p.seShape, p.seLineAngle);
      body.appendChild(buildSEVisual(seObj));

      body.appendChild(addDivider());
      const thS = addSlider({
        label: 'Ambang Binerisasi Input (T)',
        min: 0, max: 255, value: p.morphThreshold, gold: true,
        onChange: (v) => { p.morphThreshold = v; }
      });
      body.appendChild(thS.el);

      const btnRow = document.createElement('div');
      btnRow.className = 'ctrl-btn-row';
      const otsuBtn = document.createElement('button');
      otsuBtn.className = 'btn btn-secondary btn-sm';
      otsuBtn.textContent = 'Otsu Auto';
      otsuBtn.onclick = () => {
        const r = core.otsuThreshold(state.sourceImg);
        p.morphThreshold = r.threshold;
        thS.input.value = r.threshold;
        thS.valEl.textContent = r.threshold;
        toast(`Ambang Otsu: T* = ${r.threshold}`);
        scheduleProcess();
      };
      const sampleBtn = document.createElement('button');
      sampleBtn.className = 'btn btn-gold btn-sm';
      sampleBtn.textContent = 'Siluet Morfologi';
      sampleBtn.onclick = () => loadSample('morphology', 'primary');
      btnRow.append(otsuBtn, sampleBtn);
      body.appendChild(btnRow);

      body.appendChild(addToggle({ label: 'Inversi Objek (Hitam ↔ Putih)', checked: p.morphInvert, onChange: (v) => { p.morphInvert = v; } }));
      body.appendChild(addToggle({ label: 'Sorot Piksel Berubah (Diff Map)', checked: p.morphShowDiff, onChange: (v) => { p.morphShowDiff = v; } }));
      if (p.morphShowDiff) {
        body.appendChild(addNote('<span style="color:#34d399">■ Hijau</span> = piksel ditambah · <span style="color:#fb7185">■ Merah</span> = piksel dihapus dibanding biner awal.', true));
      }
    }
  }

  /* ===== Pipeline Processing ===== */
  function scheduleProcess() {
    if (state.rafPending) return;
    state.rafPending = true;
    requestAnimationFrame(() => {
      state.rafPending = false;
      runProcess();
    });
  }

  function runProcess() {
    if (!state.sourceImg) return;
    const mod = state.module;
    const p = state.params[mod];
    let res;

    if (mod === 'color') res = color.process(state.sourceImg, p);
    else if (mod === 'pixel') res = pixel.process(state.sourceImg, state.secondaryImg, p);
    else if (mod === 'histogram') res = histogram.process(state.sourceImg, state.refImg, p);
    else if (mod === 'geometry') res = geometry.process(state.sourceImg, p);
    else if (mod === 'morphology') res = morphology.process(state.sourceImg, p);

    state.lastResult = res;
    state.lastInputDisplay = res.originalDisplay || state.sourceImg;

    // Render Stage Canvases
    core.drawToCanvas(el.canvasOriginal, state.lastInputDisplay);
    core.drawToCanvas(el.canvasResult, res.image);
    core.drawToCanvas(el.canvasSplitOriginal, state.lastInputDisplay);
    core.drawToCanvas(el.canvasSplitResult, res.image);

    el.originalLabel.textContent = mod === 'morphology' ? 'Citra Biner Awal' : 'Citra Asli';
    el.originalMeta.textContent = `${state.lastInputDisplay.width}×${state.lastInputDisplay.height}`;
    el.resultMeta.textContent = `${res.image.width}×${res.image.height}`;
    el.procTimeBadge.textContent = `${res.elapsedMs.toFixed(1)} ms`;

    // Result label
    const activeTab = MODULES[mod].methods.find((x) => x.id === p.method);
    el.resultLabel.textContent = activeTab ? `Hasil — ${activeTab.label}` : 'Hasil Pemrosesan';
    el.splitRightTag.textContent = activeTab ? activeTab.label : 'Hasil';

    // Secondary pane (Citra B / Referensi)
    const showSec = !!res.secondary;
    el.secondaryPane.hidden = !showSec;
    el.viewSideBySide.classList.toggle('has-secondary', showSec);
    if (showSec) {
      core.drawToCanvas(el.canvasSecondary, res.secondary);
      el.secondaryLabel.textContent = mod === 'histogram' ? 'Citra Referensi' : 'Citra Kedua (B)';
    }

    // Compare Grid
    if (res.compareTiles && res.compareTiles.length > 0) {
      el.compareTitle.textContent = res.compareTitle || 'Perbandingan';
      el.compareGrid.innerHTML = '';
      res.compareTiles.forEach((tile) => {
        const card = document.createElement('div');
        card.className = 'compare-tile';
        card.innerHTML = `
          <div class="compare-tile-top">
            <span class="compare-tile-title">${tile.title}</span>
            <span class="compare-tile-sym">${tile.sym}</span>
          </div>
          <div class="compare-tile-canvas"><canvas></canvas></div>
          <div class="compare-tile-stats">
            <span class="mono">${tile.statL || ''}</span>
            <span class="mono ${tile.statRClass || ''}">${tile.statR || ''}</span>
          </div>
        `;
        const c = card.querySelector('canvas');
        core.drawToCanvas(c, tile.image);
        card.onclick = () => openZoom(tile.title, tile.subtitle || tile.sym, tile.image);
        el.compareGrid.appendChild(card);
      });
    }

    // Compute stats
    const statsIn = core.computeHistograms(state.lastInputDisplay);
    const statsOut = core.computeHistograms(res.image);
    const err = core.computeMSEAndPSNR(state.lastInputDisplay, res.image);

    renderMetrics(mod, res, statsIn, statsOut, err);
    renderVizCard(mod, res, statsIn, statsOut);

    // Update Theory & Live Analysis Card
    const th = theory.get(mod, p, res.meta, statsIn, statsOut);
    el.theoryTitle.textContent = th.title;
    el.theoryFormula.textContent = th.formula;
    el.theoryDesc.textContent = th.desc;
    el.theoryAnalysis.innerHTML = th.analysis;

    updateViewButtons();
    applySplitRatio(state.splitPct);
  }

  function renderMetrics(mod, res, statsIn, statsOut, err) {
    let cards = [];
    if (mod === 'morphology') {
      const st = res.meta.stats;
      const se = res.meta.se;
      cards = [
        { label: 'Structuring Element', val: `${se.size}×${se.size} ${res.meta.seLabel}`, sub: `${se.activeCount} piksel aktif`, cls: 'gold' },
        { label: 'Biner Awal (Putih)', val: `${core.fmt(st.original.pct, 1)}%`, sub: `${core.fmtInt(st.original.white)} px`, cls: '' },
        { label: 'Erosion / Dilation', val: `${core.fmt(st.erosion.pct, 1)}% / ${core.fmt(st.dilation.pct, 1)}%`, sub: 'Proporsi foreground', cls: 'blue' },
        { label: 'Opening / Closing', val: `${core.fmt(st.opening.pct, 1)}% / ${core.fmt(st.closing.pct, 1)}%`, sub: `Total waktu ${res.elapsedMs.toFixed(1)} ms`, cls: '' }
      ];
    } else if (mod === 'histogram') {
      const s = res.meta.after || res.meta.stats || statsOut;
      cards = [
        { label: 'Mean Intensitas (μ)', val: core.fmt(s.mean, 2), sub: `Awal: ${core.fmt(statsIn.mean, 2)}`, cls: 'blue' },
        { label: 'Std Deviasi (σ)', val: core.fmt(s.std, 2), sub: `Awal: ${core.fmt(statsIn.std, 2)}`, cls: 'gold' },
        { label: 'Rentang Dinamis', val: `${s.dynamicRange}`, sub: `[${s.min} .. ${s.max}]`, cls: '' },
        { label: 'Entropi Citra', val: `${core.fmt(s.entropy, 2)} bit`, sub: `Median: ${s.median}`, cls: '' }
      ];
    } else {
      cards = [
        { label: 'Mean Output (μ)', val: core.fmt(statsOut.mean, 1), sub: `Awal: ${core.fmt(statsIn.mean, 1)}`, cls: 'blue' },
        { label: 'Entropi', val: `${core.fmt(statsOut.entropy, 2)} bit`, sub: `Std: ${core.fmt(statsOut.std, 1)}`, cls: '' },
        { label: 'MSE', val: err.mse === null ? 'Beda ukuran' : core.fmt(err.mse, 1), sub: 'Mean Squared Error', cls: '' },
        { label: 'PSNR', val: err.psnr === null ? '—' : `${core.fmt(err.psnr, 2)} dB`, sub: 'Peak SNR', cls: 'gold' }
      ];
    }

    el.metricsRow.innerHTML = cards.map((c) => `
      <div class="metric-card">
        <div class="metric-label">${c.label}</div>
        <div class="metric-value ${c.cls}">${c.val}</div>
        <div class="metric-sub">${c.sub}</div>
      </div>
    `).join('');
  }

  function renderVizCard(mod, res) {
    el.vizCard.hidden = true;
    el.vizBody.innerHTML = '';
    el.vizLegend.innerHTML = '';

    // Histogram Charts
    if (mod === 'histogram' && res.charts) {
      el.vizCard.hidden = false;
      const ch = res.charts;

      if (ch.type === 'gray') {
        el.vizTitle.textContent = 'Grafik Histogram Grayscale';
        el.vizLegend.innerHTML = `<span class="legend-dot"><i style="background:#60a5fa"></i>Frekuensi</span>` +
          (ch.showCDF ? `<span class="legend-dot"><i style="background:#d4b475"></i>CDF</span>` : '');
        const box = makeChartBox('Distribusi Intensitas (0–255)', 'n_k piksel');
        el.vizBody.innerHTML = '<div class="chart-grid single"></div>';
        el.vizBody.firstChild.appendChild(box);
        const cv = box.querySelector('canvas');
        histogram.renderHistogramCanvas(cv, ch.hist.histGray, {
          fill: 'rgba(96, 165, 250, 0.72)',
          cdf: ch.showCDF ? ch.hist.cdf : null
        });
        attachChartTooltip(cv, box);
      } else if (ch.type === 'rgb') {
        el.vizTitle.textContent = 'Grafik Histogram RGB';
        el.vizLegend.innerHTML = `
          <span class="legend-dot"><i style="background:#fb7185"></i>Red</span>
          <span class="legend-dot"><i style="background:#34d399"></i>Green</span>
          <span class="legend-dot"><i style="background:#60a5fa"></i>Blue</span>`;
        const box = makeChartBox('Overlay Distribusi Kanal R, G, B', 'n_k piksel');
        el.vizBody.innerHTML = '<div class="chart-grid single"></div>';
        el.vizBody.firstChild.appendChild(box);
        const series = [];
        if (ch.channels.r) series.push({ name: 'R', data: ch.hist.histR, color: '#fb7185', fill: 'rgba(251,113,133,0.16)', lineOnly: true });
        if (ch.channels.g) series.push({ name: 'G', data: ch.hist.histG, color: '#34d399', fill: 'rgba(52,211,153,0.16)', lineOnly: true });
        if (ch.channels.b) series.push({ name: 'B', data: ch.hist.histB, color: '#60a5fa', fill: 'rgba(96,165,250,0.16)', lineOnly: true });
        const cv = box.querySelector('canvas');
        histogram.renderHistogramCanvas(cv, null, { mode: 'line', series });
        attachChartTooltip(cv, box);
      } else if (ch.type === 'normalized') {
        el.vizTitle.textContent = 'Histogram Normalisasi (PDF & CDF)';
        el.vizLegend.innerHTML = `<span class="legend-dot"><i style="background:#93c5fd"></i>PDF p(r_k)</span>` +
          (ch.showCDF ? `<span class="legend-dot"><i style="background:#d4b475"></i>CDF Kumulatif</span>` : '');
        const box = makeChartBox('Probability Density Function (∑ p = 1.0000)', 'p(r_k)');
        el.vizBody.innerHTML = '<div class="chart-grid single"></div>';
        el.vizBody.firstChild.appendChild(box);
        const cv = box.querySelector('canvas');
        histogram.renderHistogramCanvas(cv, ch.hist.pdf, {
          normalized: true,
          fill: 'rgba(147, 197, 253, 0.72)',
          cdf: ch.showCDF ? ch.hist.cdf : null
        });
        attachChartTooltip(cv, box);
      } else if (ch.type === 'compare') {
        el.vizTitle.textContent = 'Perbandingan Histogram Sebelum vs Sesudah Stretching';
        const grid = document.createElement('div');
        grid.className = 'chart-grid';
        const b1 = makeChartBox('Sebelum (Citra Asli)', `μ=${ch.before.mean.toFixed(1)}`);
        const b2 = makeChartBox(ch.labelAfter, `μ=${ch.after.mean.toFixed(1)}`);
        grid.append(b1, b2);
        el.vizBody.appendChild(grid);
        histogram.renderHistogramCanvas(b1.querySelector('canvas'), ch.before.histGray, { fill: 'rgba(148,179,232,0.58)' });
        histogram.renderHistogramCanvas(b2.querySelector('canvas'), ch.after.histGray, { fill: 'rgba(212,180,117,0.78)', cdf: ch.after.cdf });
        attachChartTooltip(b1.querySelector('canvas'), b1);
        attachChartTooltip(b2.querySelector('canvas'), b2);
      } else if (ch.type === 'matching') {
        el.vizTitle.textContent = 'Histogram & CDF — Sebelum, Target, dan Hasil Matching';
        el.vizLegend.innerHTML = `<span class="legend-dot"><i style="background:#60a5fa"></i>Output PDF</span><span class="legend-dot"><i style="background:#d4b475"></i>Target CDF</span>`;
        const grid = document.createElement('div');
        grid.className = 'chart-grid';
        const b1 = makeChartBox('Asli vs Target (PDF)', 'Biru: Asli · Emas: Target');
        const b2 = makeChartBox('Hasil Matching vs Target CDF', `μ=${ch.after.mean.toFixed(1)}`);
        grid.append(b1, b2);
        el.vizBody.appendChild(grid);
        histogram.renderHistogramCanvas(b1.querySelector('canvas'), null, {
          normalized: true,
          mode: 'line',
          series: [
            { name: 'Asli', data: ch.before.pdf, color: '#60a5fa', fill: 'rgba(96,165,250,0.2)', lineOnly: true },
            { name: 'Target', data: ch.targetPDF, color: '#d4b475', fill: 'rgba(212,180,117,0.16)', lineOnly: true }
          ]
        });
        histogram.renderHistogramCanvas(b2.querySelector('canvas'), ch.after.pdf, {
          normalized: true,
          fill: 'rgba(96,165,250,0.7)',
          cdf: ch.targetCDF
        });
        attachChartTooltip(b1.querySelector('canvas'), b1);
        attachChartTooltip(b2.querySelector('canvas'), b2);
      }
      return;
    }

    // Transfer Curve for Pixel Intensity
    if (mod === 'pixel' && res.lut) {
      el.vizCard.hidden = false;
      el.vizTitle.textContent = 'Kurva Fungsi Transformasi Intensitas s = T(r)';
      el.vizLegend.innerHTML = `<span class="legend-dot"><i style="background:#60a5fa"></i>Kurva Aktif</span><span class="legend-dot"><i style="background:rgba(148,179,232,0.5)"></i>Identitas (s=r)</span>`;
      const box = makeChartBox('Input (r: 0–255) → Output (s: 0–255)', 'LUT 256');
      el.vizBody.innerHTML = '<div class="chart-grid single"></div>';
      el.vizBody.firstChild.appendChild(box);
      histogram.renderCurveCanvas(box.querySelector('canvas'), res.lut, '#60a5fa');
      return;
    }

    // Transformation Matrix for Geometry
    if (mod === 'geometry' && res.meta && res.meta.matrix) {
      el.vizCard.hidden = false;
      el.vizTitle.textContent = 'Matriks Transformasi Homogen (3 × 3)';
      const m = res.meta.matrix;
      el.vizBody.innerHTML = `
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
          <div class="matrix-display">
            <span style="color:var(--gold-300)">M =</span>
            <div class="matrix-brackets">
              ${m.flat().map((v) => `<span>${v.toFixed(3)}</span>`).join('')}
            </div>
          </div>
          <p style="margin:0;font-size:12px;color:var(--text-secondary);max-width:460px">
            Koordinat homogen <span class="mono">[x', y', 1]ᵀ = M · [x, y, 1]ᵀ</span>. Implementasi menggunakan <b>inverse mapping</b> agar tidak terjadi celah piksel kosong.
          </p>
        </div>
      `;
    }
  }

  function makeChartBox(title, sub) {
    const box = document.createElement('div');
    box.className = 'chart-box';
    box.innerHTML = `
      <div class="chart-box-title"><span>${title}</span><span class="mono" style="color:var(--text-muted)">${sub}</span></div>
      <canvas></canvas>
      <div class="chart-tooltip" hidden></div>
    `;
    return box;
  }

  function attachChartTooltip(canvas, box) {
    const tip = box.querySelector('.chart-tooltip');
    canvas.onmousemove = (e) => {
      const meta = canvas._chartMeta;
      if (!meta) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const rel = (x - meta.pad.left) / meta.pw;
      if (rel < 0 || rel > 1) { tip.hidden = true; return; }
      const bin = Math.max(0, Math.min(255, Math.round(rel * 255)));
      const lines = [`r = ${bin}`];
      meta.seriesList.forEach((s, idx) => {
        const v = s.data[bin];
        const tag = s.name ? `${s.name}: ` : (meta.normalized ? 'p: ' : 'n: ');
        lines.push(`${tag}${meta.normalized ? v.toFixed(4) : Math.round(v).toLocaleString('id-ID')}`);
      });
      tip.textContent = lines.join('  |  ');
      tip.hidden = false;
      tip.style.left = `${Math.min(rect.width - 170, Math.max(8, x + 12))}px`;
      tip.style.top = '38px';
    };
    canvas.onmouseleave = () => { tip.hidden = true; };
  }

  /* ===== Split Comparison Slider ===== */
  function applySplitRatio(pct) {
    const p = Math.max(2, Math.min(98, pct));
    state.splitPct = p;
    el.splitOverlay.style.width = '100%';
    el.splitOverlay.style.clipPath = `inset(0 ${100 - p}% 0 0)`;
    el.splitDivider.style.left = `${p}%`;
    el.splitPctLabel.textContent = `${Math.round(p)}%`;
  }

  function initSplitDrag() {
    let dragging = false;
    const updateFromClientX = (clientX) => {
      const rect = el.splitContainer.getBoundingClientRect();
      if (!rect.width) return;
      applySplitRatio(((clientX - rect.left) / rect.width) * 100);
    };
    el.splitContainer.addEventListener('pointerdown', (e) => {
      dragging = true;
      el.splitContainer.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    });
    el.splitContainer.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });
    const stop = () => { dragging = false; };
    el.splitContainer.addEventListener('pointerup', stop);
    el.splitContainer.addEventListener('pointercancel', stop);
  }

  /* ===== Live Pixel Inspector ===== */
  function attachPixelInspector(canvas) {
    canvas.addEventListener('mousemove', (e) => {
      if (!canvas.width || !canvas.height) return;
      const rect = canvas.getBoundingClientRect();
      const cx = (e.clientX - rect.left) / rect.width;
      const cy = (e.clientY - rect.top) / rect.height;
      const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(cx * canvas.width)));
      const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(cy * canvas.height)));
      const d = canvas.getContext('2d').getImageData(x, y, 1, 1).data;
      const r = d[0], g = d[1], b = d[2];
      const gray = Math.round(core.rgbToGray(r, g, b));
      const hsv = core.rgbToHsv(r, g, b);
      const ycc = core.rgbToYcbcr(r, g, b);

      el.inspSwatch.style.background = `rgb(${r},${g},${b})`;
      el.inspXY.textContent = `(${x}, ${y})`;
      el.inspRGB.textContent = `${r}, ${g}, ${b}`;
      el.inspGray.textContent = `${gray}`;
      el.inspHSV.textContent = `${Math.round(hsv.h)}°, ${Math.round(hsv.s * 100)}%, ${Math.round(hsv.v * 100)}%`;
      el.inspYCbCr.textContent = `${Math.round(ycc.y)}, ${Math.round(ycc.cb)}, ${Math.round(ycc.cr)}`;
    });
  }

  /* ===== Sample Picker & Zoom Modals ===== */
  function openSampleModal() {
    el.sampleGrid.innerHTML = '';
    samples.catalog.forEach((s) => {
      const btn = document.createElement('button');
      btn.className = 'sample-item';
      btn.innerHTML = `<canvas></canvas><div class="sample-item-info"><strong>${s.name}</strong><span>${s.desc}</span></div>`;
      core.drawToCanvas(btn.querySelector('canvas'), samples.get(s.id));
      btn.onclick = () => {
        loadSample(s.id, 'primary');
        el.sampleModal.hidden = true;
      };
      el.sampleGrid.appendChild(btn);
    });
    el.sampleModal.hidden = false;
  }

  function openZoom(title, sub, imgData) {
    state.zoomPayload = { title, imgData };
    el.zoomModalTitle.textContent = title;
    el.zoomModalSub.textContent = sub;
    core.drawToCanvas(el.zoomCanvas, imgData);
    el.zoomModal.hidden = false;
  }

  function downloadCanvasData(imgData, filename) {
    const c = document.createElement('canvas');
    c.width = imgData.width;
    c.height = imgData.height;
    c.getContext('2d').putImageData(imgData, 0, 0);
    const a = document.createElement('a');
    a.download = filename;
    a.href = c.toDataURL('image/png');
    a.click();
    toast(`Mengunduh ${filename}`);
  }

  /* Export publication-grade 2x2 comparison sheet PNG */
  function downloadCompareSheet() {
    if (!state.lastResult || !state.lastResult.compareTiles) return;
    const tiles = state.lastResult.compareTiles;
    const tileW = tiles[0].image.width;
    const tileH = tiles[0].image.height;
    const pad = 28;
    const headerH = 82;
    const labelH = 48;
    const sheetW = tileW * 2 + pad * 3;
    const sheetH = headerH + tileH * 2 + labelH * 2 + pad * 3;

    const sheet = document.createElement('canvas');
    sheet.width = sheetW;
    sheet.height = sheetH;
    const ctx = sheet.getContext('2d');

    ctx.fillStyle = '#060d1c';
    ctx.fillRect(0, 0, sheetW, sheetH);

    // Header bar
    ctx.fillStyle = '#eef3fb';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(state.lastResult.compareTitle || 'Perbandingan Hasil', pad, 42);
    ctx.fillStyle = '#d4b475';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(`Pengolahan Citra Digital · Citra: ${state.sourceName} · NPM 2517051042`, pad, 68);

    tiles.forEach((tile, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = pad + col * (tileW + pad);
      const y = headerH + pad + row * (tileH + labelH + pad);

      ctx.fillStyle = '#0f1d3a';
      ctx.fillRect(x, y, tileW, tileH + labelH);
      ctx.strokeStyle = 'rgba(212, 180, 117, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, tileW, tileH + labelH);

      ctx.fillStyle = '#eef3fb';
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${tile.title}  (${tile.sym})`, x + 14, y + 26);

      ctx.fillStyle = '#9bb0cf';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillText(`${tile.statL}  ·  ${tile.statR}`, x + 14, y + 43);

      const tc = document.createElement('canvas');
      core.drawToCanvas(tc, tile.image);
      ctx.drawImage(tc, x, y + labelH);
    });

    const a = document.createElement('a');
    a.download = `pcd-${state.module}-perbandingan.png`;
    a.href = sheet.toDataURL('image/png');
    a.click();
    toast('Lembar perbandingan PNG berhasil diunduh!');
  }

  /* ===== Event Wiring ===== */
  function bindEvents() {
    el.navItems.forEach((btn) => {
      btn.addEventListener('click', () => setModule(btn.dataset.module));
    });

    el.viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.view = btn.dataset.view;
        updateViewButtons();
        scheduleProcess();
      });
    });

    el.mobileMenuBtn.onclick = () => el.sidebar.classList.toggle('open');

    el.btnSamplePicker.onclick = openSampleModal;
    el.closeSampleModal.onclick = () => { el.sampleModal.hidden = true; };
    el.sampleModal.onclick = (e) => { if (e.target === el.sampleModal) el.sampleModal.hidden = true; };

    el.closeZoomModal.onclick = () => { el.zoomModal.hidden = true; };
    el.zoomModal.onclick = (e) => { if (e.target === el.zoomModal) el.zoomModal.hidden = true; };
    el.btnDownloadZoom.onclick = () => {
      if (state.zoomPayload) downloadCanvasData(state.zoomPayload.imgData, `pcd-${state.zoomPayload.title.toLowerCase().replace(/\s+/g, '-')}.png`);
    };

    el.btnUploadPrimary.onclick = () => el.uploadPrimary.click();
    el.btnQuickUploadB.onclick = () => {
      if (state.module === 'histogram') el.uploadReference.click();
      else el.uploadSecondary.click();
    };

    el.uploadPrimary.onchange = (e) => { readUploadedFile(e.target.files[0], 'primary'); e.target.value = ''; };
    el.uploadSecondary.onchange = (e) => { readUploadedFile(e.target.files[0], 'secondary'); e.target.value = ''; };
    el.uploadReference.onchange = (e) => { readUploadedFile(e.target.files[0], 'reference'); e.target.value = ''; };

    el.btnUseAsInput.onclick = () => {
      if (!state.lastResult || !state.lastResult.image) return;
      state.sourceImg = core.cloneImageData(state.lastResult.image);
      state.sourceName = `${state.sourceName} (hasil)`;
      updateSourceThumb();
      toast('Citra hasil dijadikan input baru.');
      scheduleProcess();
    };

    el.btnDownload.onclick = () => {
      if (!state.lastResult) return;
      downloadCanvasData(state.lastResult.image, `pcd-${state.module}-${state.params[state.module].method}.png`);
    };

    el.btnDownloadCompare.onclick = downloadCompareSheet;

    el.btnResetParams.onclick = () => {
      const def = defaultParams();
      const currentMethod = state.params[state.module].method;
      state.params[state.module] = { ...def[state.module], method: currentMethod };
      renderControls();
      scheduleProcess();
      toast('Parameter modul dikembalikan ke default.');
    };

    el.btnRestoreOriginal.onclick = () => {
      if (!state.sourceInitial) return;
      state.sourceImg = core.cloneImageData(state.sourceInitial);
      state.sourceName = state.sourceName.replace(/\s*\(hasil\)+$/g, '');
      updateSourceThumb();
      scheduleProcess();
      toast('Citra awal dipulihkan.');
    };

    // Drag & Drop support
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      el.dropOverlay.hidden = false;
    });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter <= 0) { dragCounter = 0; el.dropOverlay.hidden = true; }
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      el.dropOverlay.hidden = true;
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) readUploadedFile(f, 'primary');
    });

    // Resize redraw charts crisply
    window.addEventListener('resize', () => {
      if (state.lastResult) {
        renderVizCard(state.module, state.lastResult);
      }
    });

    // Pixel inspector on main canvases
    [el.canvasOriginal, el.canvasSecondary, el.canvasResult].forEach(attachPixelInspector);
    initSplitDrag();

    // ESC closes modals
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        el.sampleModal.hidden = true;
        el.zoomModal.hidden = true;
        el.sidebar.classList.remove('open');
      }
    });
  }

  function init() {
    state.sourceImg = samples.get('skyline');
    state.sourceInitial = core.cloneImageData(state.sourceImg);
    state.secondaryImg = samples.get('patternB');
    state.refImg = samples.get('highcontrast');
    updateSourceThumb();
    bindEvents();
    setModule('color');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
