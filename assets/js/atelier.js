(function () {
  const pageType = document.body.dataset.page || 'home';
  const postId = document.body.dataset.postId || '';

  const dock = document.getElementById('dock');
  const cmdBackdrop = document.getElementById('cmdBackdrop');
  const cmdInput = document.getElementById('cmdInput');
  const cmdList = document.getElementById('cmdList');
  const toastEl = document.getElementById('toast');
  const dockSound = document.getElementById('dockSound');
  const dockTheme = document.getElementById('dockTheme');
  const soundIconSvg = document.getElementById('soundIconSvg');
  const soundTip = document.getElementById('soundTip');
  const themeIconSvg = document.getElementById('themeIconSvg');
  const themeTip = document.getElementById('themeTip');

  const EMAIL = 'kekun4txzs@163.com';
  let PROJECTS = Array.isArray(window.ATELIER_PROJECTS) ? window.ATELIER_PROJECTS : [];
  const PROJECTS_CONFIG = window.ATELIER_PROJECTS_CONFIG || { githubUser: 'gosleeper', maxBento: 4, maxVisible: 4, excludeRepos: ['gosleeper', 'gosleeper.github.io'] };
  const PROJECTS_OVERRIDES = window.ATELIER_PROJECTS_OVERRIDES || {};
  let SITE_PULSE = window.ATELIER_SITE_PULSE || null;
  const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  const shortcutLabel = isApplePlatform ? '⌘K' : 'Ctrl K';
  const cmdKbdHint = document.getElementById('cmdKbdHint');
  if (cmdKbdHint) cmdKbdHint.textContent = shortcutLabel;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICONS = {
    arrowUpRight: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
    copy: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    doc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    spark: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
    branch: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19C9 15 11.5 11.5 14 5"/><path d="M10.5 13.5c2.2 0 4.2-.8 6-2.5"/><path d="M8.5 16c-1.5-2-1.8-4.2-1.2-6.5"/><circle cx="14.5" cy="4.5" r="1.3"/><circle cx="17.2" cy="10.5" r="1.1"/></svg>'
  };

  const SEASON_DURATION = 26;
  const seasonAutoInit = localStorage.getItem('craft_season_auto') !== 'off';
  let initialSeasonTime = 0.08;
  try {
    const savedSeason = JSON.parse(sessionStorage.getItem('craft_season_state') || 'null');
    if (savedSeason && typeof savedSeason.t === 'number') {
      const elapsed = seasonAutoInit && savedSeason.ts ? Math.max(0, (Date.now() - savedSeason.ts) / 1000) : 0;
      initialSeasonTime = (savedSeason.t + elapsed / SEASON_DURATION) % 4;
    }
  } catch (_) {}

  const shortNotes = Array.isArray(window.ATELIER_SHORT_NOTES) ? window.ATELIER_SHORT_NOTES : [];

  const state = {
    lang: document.documentElement.dataset.lang === 'en' ? 'en' : 'zh',
    sound: localStorage.getItem('craft_sound') !== 'off',
    clicks: Number(localStorage.getItem('craft_clicks') || 0),
    stackOrder: shortNotes.map(p => p.id),
    seasonTime: initialSeasonTime,
    seasonAuto: seasonAutoInit,
    cmdOpen: false,
    cmdIdx: 0
  };
  const isEn = () => state.lang === 'en';
  const dockCmdTip = document.querySelector('#dockCmd .dock-tooltip');
  if (dockCmdTip) dockCmdTip.textContent = isEn() ? `Command ${shortcutLabel}` : `命令盘 ${shortcutLabel}`;

  function persistSeasonState() {
    try {
      sessionStorage.setItem('craft_season_state', JSON.stringify({ t: state.seasonTime, ts: Date.now() }));
    } catch (_) {}
  }

  // ========================================
  // 1. SPRING PHYSICS SOLVER
  // ========================================
  function stepSpring(s, target, stiffness = 320, damping = 26, dt = 0.016) {
    const force = (target - s.v) * stiffness;
    s.vel = (s.vel + force * dt) * Math.exp(-damping * dt * 0.5);
    s.v += s.vel * dt;
    return Math.abs(target - s.v) > 0.05 || Math.abs(s.vel) > 0.05;
  }

  // ========================================
  // 2. MECHANICAL & BOTANICAL AUDIO (Web Audio)
  // ========================================
  let audioCtx = null;
  function playTick(freq = 1400, gainAmt = 0.055) {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + 0.014);
      g.gain.setValueAtTime(gainAmt, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
      osc.connect(g).connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.02);
    } catch (_) {}
  }

  function playChime(multi = false) {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const scale = [523.25, 587.33, 659.25, 783.99, 880];
      const picks = multi ? [scale[0], scale[2], scale[4]] : [scale[Math.floor(Math.random() * scale.length)]];
      picks.forEach((freq, i) => {
        const t = audioCtx.currentTime + i * 0.065;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(g).connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } catch (_) {}
  }

  function playWaterDrop() {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const base = 440 + Math.random() * 220;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.075);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.026, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      osc.connect(g).connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch (_) {}
  }

  function playMascotBoing(special = false) {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(special ? 420 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(special ? 860 : 660, now + 0.095);
      osc.frequency.exponentialRampToValueAtTime(special ? 640 : 480, now + 0.19);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.042, now + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
      osc.connect(g).connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch (_) {}
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }

  // ========================================
  // 3. CONTINUOUS FOUR-SEASON BOTANICAL ENGINE
  // ========================================
  const plumCanvas = document.getElementById('plumCanvas');
  const plumCtx = plumCanvas?.getContext('2d');
  const fxCanvas = document.getElementById('fxCanvas');
  const fxCtx = fxCanvas?.getContext('2d');

  const SEASONS = [
    {
      name: '春 · 早樱',
      nameEn: 'Spring · Sakura',
      shape: 'plum',
      weather: 'petal',
      bgLight: [252, 251, 249],
      bgDark: [15, 14, 14],
      accentLight: [217, 91, 110],
      accentDark: [240, 138, 155],
      washLight: [255, 218, 228, 0.28],
      washDark: [232, 116, 138, 0.085],
      inkLight: [32, 24, 24, 0.35],
      inkDark: [242, 232, 232, 0.28],
      accents: ['#E8748A', '#F3A5B5', '#E85D2A']
    },
    {
      name: '夏 · 青竹',
      nameEn: 'Summer · Bamboo',
      shape: 'bamboo',
      weather: 'firefly',
      bgLight: [248, 251, 249],
      bgDark: [12, 15, 14],
      accentLight: [43, 122, 88],
      accentDark: [95, 196, 151],
      washLight: [204, 238, 220, 0.28],
      washDark: [62, 168, 120, 0.09],
      inkLight: [20, 36, 28, 0.36],
      inkDark: [214, 238, 224, 0.28],
      accents: ['#2B7A58', '#4FA07B', '#7DC2A0']
    },
    {
      name: '秋 · 银杏',
      nameEn: 'Autumn · Ginkgo',
      shape: 'ginkgo',
      weather: 'leaf',
      bgLight: [252, 249, 244],
      bgDark: [16, 14, 12],
      accentLight: [201, 106, 36],
      accentDark: [230, 155, 86],
      washLight: [248, 222, 182, 0.32],
      washDark: [218, 146, 58, 0.09],
      inkLight: [44, 33, 22, 0.36],
      inkDark: [244, 232, 212, 0.28],
      accents: ['#D99026', '#EAB64D', '#C8552A']
    },
    {
      name: '冬 · 细雪',
      nameEn: 'Winter · Snow',
      shape: 'snow',
      weather: 'snow',
      bgLight: [248, 250, 252],
      bgDark: [12, 14, 17],
      accentLight: [71, 104, 133],
      accentDark: [142, 179, 212],
      washLight: [210, 228, 245, 0.32],
      washDark: [120, 164, 210, 0.095],
      inkLight: [24, 30, 38, 0.38],
      inkDark: [224, 234, 245, 0.30],
      accents: ['#D64531', '#A6C2D8', '#E2ECF5']
    }
  ];

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let trees = [];
  let petals = [];
  let ambientMotes = [];
  let ripples = [];
  let shockwaves = [];
  let botanicalRaf = null;
  let lastBotanicalTs = 0;
  let lastSeasonUiSync = 0;
  let lastIntegerSeason = Math.floor(((state.seasonTime % 4) + 4) % 4);
  let ambientSpawnTimer = 0.4;
  let mouseX = -9999;
  let mouseY = -9999;
  let mouseVX = 0;
  let mouseVY = 0;
  let scrollAccum = 0;
  let lastScrollLeafTs = 0;
  let lastScrollY = window.scrollY;
  let downX = 0;
  let downY = 0;

  function currentSeasonIdx() {
    return Math.floor(((state.seasonTime % 4) + 4) % 4);
  }

  function smoothstep(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  function lerpChannel(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRGB(a, b, t) {
    return `rgb(${Math.round(lerpChannel(a[0], b[0], t))}, ${Math.round(lerpChannel(a[1], b[1], t))}, ${Math.round(lerpChannel(a[2], b[2], t))})`;
  }

  function lerpRGBA(a, b, t, alphaOverride = null) {
    const r = Math.round(lerpChannel(a[0], b[0], t));
    const g = Math.round(lerpChannel(a[1], b[1], t));
    const bl = Math.round(lerpChannel(a[2], b[2], t));
    const al = alphaOverride !== null ? alphaOverride : lerpChannel(a[3] ?? 1, b[3] ?? 1, t);
    return `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`;
  }

  function getSeasonBlend() {
    const norm = ((state.seasonTime % 4) + 4) % 4;
    const idx = Math.floor(norm) % 4;
    const nextIdx = (idx + 1) % 4;
    const frac = norm - Math.floor(norm);
    const blend = frac <= 0.62 ? 0 : smoothstep((frac - 0.62) / 0.38);
    return { idx, nextIdx, frac, blend, cur: SEASONS[idx], next: SEASONS[nextIdx] };
  }

  function syncSeasonUI(force = false) {
    const now = performance.now();
    if (!force && now - lastSeasonUiSync < 100) return;
    lastSeasonUiSync = now;

    const { frac, blend, cur, next } = getSeasonBlend();
    const isDark = document.documentElement.dataset.theme === 'dark';
    const rootStyle = document.documentElement.style;

    const bgCol = lerpRGB(isDark ? cur.bgDark : cur.bgLight, isDark ? next.bgDark : next.bgLight, blend);
    const accA = isDark ? cur.accentDark : cur.accentLight;
    const accB = isDark ? next.accentDark : next.accentLight;
    const accentCol = lerpRGB(accA, accB, blend);
    const accentSoft = lerpRGBA(accA, accB, blend, isDark ? 0.15 : 0.11);
    const washCol = lerpRGBA(isDark ? cur.washDark : cur.washLight, isDark ? next.washDark : next.washLight, blend);

    rootStyle.setProperty('--bg', bgCol);
    rootStyle.setProperty('--accent', accentCol);
    rootStyle.setProperty('--accent-soft', accentSoft);
    rootStyle.setProperty('--season-wash', washCol);

    const labelEl = document.getElementById('seasonLabel');
    const seasonTitle = isEn() ? cur.nameEn : cur.name;
    if (labelEl && labelEl.textContent !== seasonTitle) {
      labelEl.textContent = seasonTitle;
      labelEl.animate?.([
        { transform: 'scale(0.9)', opacity: 0.5 },
        { transform: 'scale(1.06)', opacity: 1 },
        { transform: 'scale(1)', opacity: 1 }
      ], { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    const ringEl = document.getElementById('seasonRingFill');
    if (ringEl) {
      const circ = 40.84;
      ringEl.style.strokeDashoffset = (circ * (1 - frac)).toFixed(2);
    }
  }

  function syncCanvasSize() {
    if (!plumCanvas || !fxCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    plumCanvas.width = Math.round(viewW * dpr);
    plumCanvas.height = Math.round(viewH * dpr);
    plumCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCanvas.width = Math.round(viewW * dpr);
    fxCanvas.height = Math.round(viewH * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getReadingBounds() {
    const colW = Math.min(720, viewW - 40);
    const left = (viewW - colW) / 2 - 22;
    const right = (viewW + colW) / 2 + 22;
    return { left, right, marginW: Math.max(0, left) };
  }

  function steerAngle(currentAngle, targetAngle, weight) {
    const diff = Math.atan2(Math.sin(targetAngle - currentAngle), Math.cos(targetAngle - currentAngle));
    return currentAngle + diff * weight;
  }

  function createBranchNode(x, y, baseAngle, len, depth, maxDepth, bend, season, seasonIdx, sideHint, verticalDir, targetPoint, budget) {
    budget.left -= 1;
    const endX = x + Math.cos(baseAngle) * len;
    const endY = y + Math.sin(baseAngle) * len;
    const node = {
      x,
      y,
      endX,
      endY,
      baseAngle,
      len,
      depth,
      maxDepth,
      width: Math.max(0.5, 3.4 - depth * 0.42),
      bend,
      progress: 0,
      speed: 1.45 + Math.random() * 0.85,
      sway: 0,
      swayVel: 0,
      children: [],
      blooms: []
    };

    if (depth >= 3 && Math.random() < (depth >= 4 ? 0.62 : 0.36)) {
      const count = depth === maxDepth ? (Math.random() < 0.45 ? 2 : 1) : 1;
      for (let i = 0; i < count; i++) {
        const isTinyBud = depth === 3 || Math.random() < 0.25;
        node.blooms.push({
          t: 0.45 + Math.random() * 0.5,
          offsetAng: (Math.random() - 0.5) * 1.4,
          dist: 2 + Math.random() * 5,
          size: isTinyBud ? 2.4 + Math.random() * 1.2 : ((season.shape === 'plum' ? 4.3 : 5.5) + Math.random() * 2.8),
          color: season.accents[Math.floor(Math.random() * season.accents.length)],
          rot: Math.random() * Math.PI * 2,
          scale: 0,
          attached: true,
          bud: isTinyBud,
          shape: season.shape,
          bornSeason: seasonIdx
        });
      }
    }

    if (depth < maxDepth && budget.left > 0) {
      const bounds = getReadingBounds();
      let nextAngle = baseAngle + (Math.random() * 0.30 - 0.15);
      let mainLen = len * (0.83 + Math.random() * 0.07);

      if (targetPoint) {
        const desired = Math.atan2(targetPoint.y - endY, targetPoint.x - endX);
        nextAngle = steerAngle(nextAngle, desired, 0.34);
      }

      if (sideHint === 'left' && endX > bounds.left - 34 && endY > 72 && endY < viewH - 72) {
        const hugAngle = verticalDir > 0 ? Math.PI * 0.5 + 0.14 : -Math.PI * 0.5 - 0.14;
        nextAngle = steerAngle(nextAngle, hugAngle, endX > bounds.left ? 0.65 : 0.42);
        if (endX > bounds.left + 12) mainLen *= 0.84;
      } else if (sideHint === 'right' && endX < bounds.right + 34 && endY > 72 && endY < viewH - 72) {
        const hugAngle = verticalDir > 0 ? Math.PI * 0.5 - 0.14 : -Math.PI * 0.5 + 0.14;
        nextAngle = steerAngle(nextAngle, hugAngle, endX < bounds.right ? 0.65 : 0.42);
        if (endX < bounds.right - 12) mainLen *= 0.84;
      }

      if (endY < 34) nextAngle = steerAngle(nextAngle, Math.PI * 0.38, 0.45);
      else if (endY > viewH - 34) nextAngle = steerAngle(nextAngle, -Math.PI * 0.38, 0.45);

      node.children.push(createBranchNode(
        endX, endY, nextAngle, mainLen, depth + 1, maxDepth,
        (Math.random() - 0.5) * 0.24, season, seasonIdx, sideHint, verticalDir, targetPoint, budget
      ));

      const splitProb = depth < 2 ? 0.72 : (depth < 4 ? 0.42 : 0.20);
      if (budget.left > 0 && Math.random() < splitProb) {
        const sideSign = Math.random() < 0.5 ? 1 : -1;
        let forkAngle = nextAngle + sideSign * (0.30 + Math.random() * 0.34);
        if (sideHint === 'left' && endX > bounds.left - 30) {
          forkAngle = steerAngle(forkAngle, Math.PI * (verticalDir > 0 ? 0.62 : -0.62), 0.48);
        } else if (sideHint === 'right' && endX < bounds.right + 30) {
          forkAngle = steerAngle(forkAngle, Math.PI * (verticalDir > 0 ? 0.38 : -0.38), 0.48);
        }
        node.children.push(createBranchNode(
          endX, endY, forkAngle, len * (0.64 + Math.random() * 0.14),
          depth + 1, maxDepth, (Math.random() - 0.5) * 0.22, season, seasonIdx, sideHint, verticalDir, null, budget
        ));
      }
    }

    return node;
  }

  function createBranchTree(rootX, rootY, startAngle, initLen, maxDepth, sideHint, verticalDir, targetPoint = null, segmentCap = 68) {
    const sIdx = currentSeasonIdx();
    const season = SEASONS[sIdx];
    const budget = { left: segmentCap };
    return createBranchNode(
      rootX, rootY, startAngle, initLen, 0, maxDepth,
      (Math.random() - 0.5) * 0.22, season, sIdx, sideHint, verticalDir, targetPoint, budget
    );
  }

  function setTreeStaticComplete(node) {
    node.progress = 1;
    node.sway = 0;
    node.swayVel = 0;
    node.blooms.forEach(b => { b.scale = 1; });
    node.children.forEach(setTreeStaticComplete);
  }

  function rebirthBlooms(node, newSeason, newIdx) {
    for (const b of node.blooms) {
      if (b.bornSeason !== newIdx) {
        b.attached = true;
        b.scale = 0;
        b.shape = newSeason.shape;
        b.color = newSeason.accents[Math.floor(Math.random() * newSeason.accents.length)];
        b.bornSeason = newIdx;
        b.size = b.bud ? 2.4 + Math.random() * 1.2 : ((newSeason.shape === 'plum' ? 4.3 : 5.5) + Math.random() * 2.8);
      }
    }
    for (const c of node.children) rebirthBlooms(c, newSeason, newIdx);
  }

  function getBloomPos(node, b) {
    const ang = node.baseAngle + node.sway;
    const bx = node.x + Math.cos(ang) * node.len * b.t;
    const by = node.y + Math.sin(ang) * node.len * b.t;
    return {
      x: bx + Math.cos(ang + b.offsetAng) * b.dist,
      y: by + Math.sin(ang + b.offsetAng) * b.dist
    };
  }

  function shedOneSeasonBloom(node, fromSeasonIdx, limitObj) {
    if (limitObj.done) return;
    for (const b of node.blooms) {
      if (limitObj.done) break;
      if (b.attached && b.scale > 0.5 && b.bornSeason === fromSeasonIdx && Math.random() < 0.18) {
        b.attached = false;
        const pos = getBloomPos(node, b);
        petals.push({
          x: pos.x,
          y: pos.y,
          vx: (Math.random() - 0.3) * 48,
          vy: -12 + Math.random() * 24,
          size: b.size,
          color: b.color,
          rot: b.rot,
          vRot: (Math.random() - 0.5) * 3.8,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.9,
          shape: b.shape,
          bud: b.bud
        });
        limitObj.done = true;
        return;
      }
    }
    for (const c of node.children) shedOneSeasonBloom(c, fromSeasonIdx, limitObj);
  }

  function buildCornerTrees() {
    const w = viewW;
    const h = viewH;
    if (w < 480) return [];
    const baseLen = Math.min(96, Math.max(60, h * 0.105));
    const depth = 6;
    const sIdx = currentSeasonIdx();
    let cfg;
    if (sIdx === 0) {
      cfg = { x: w + 6, y: h * 0.14, angle: Math.PI - 0.28 - Math.random() * 0.12, side: 'right', vdir: 1 };
    } else if (sIdx === 1) {
      cfg = { x: -6, y: h * 0.84, angle: -0.34 - Math.random() * 0.14, side: 'left', vdir: -1 };
    } else if (sIdx === 2) {
      cfg = { x: -6, y: h * 0.15, angle: 0.24 + Math.random() * 0.14, side: 'left', vdir: 1 };
    } else {
      cfg = { x: w + 6, y: h * 0.82, angle: Math.PI + 0.26 + Math.random() * 0.14, side: 'right', vdir: -1 };
    }
    return [
      {
        node: createBranchTree(cfg.x, cfg.y, cfg.angle, baseLen, depth, cfg.side, cfg.vdir, null, 46),
        planted: false, opacity: 1, fading: false
      }
    ];
  }

  function detachBloomsAsPetals(node, gustVx, gustVy, limitObj) {
    if (limitObj.count >= limitObj.max) return;
    for (const b of node.blooms) {
      if (limitObj.count >= limitObj.max) break;
      if (!b.attached || b.scale < 0.25) continue;
      b.attached = false;
      const pos = getBloomPos(node, b);
      petals.push({
        x: pos.x,
        y: pos.y,
        vx: gustVx + (Math.random() - 0.5) * 90,
        vy: gustVy + (Math.random() - 0.5) * 60 - 20,
        size: b.size,
        color: b.color,
        rot: b.rot,
        vRot: (Math.random() - 0.5) * 4.5,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.92,
        shape: b.shape,
        bud: b.bud
      });
      limitObj.count++;
    }
    for (const child of node.children) {
      detachBloomsAsPetals(child, gustVx, gustVy, limitObj);
    }
  }

  function drawBotanicalShape(ctx, x, y, size, rot, color, alpha, shape, isBud = false, phase = 0) {
    if (size <= 0.2 || alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;

    if (isBud) {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (shape === 'firefly') {
      const glow = 0.55 + 0.45 * Math.sin(phase * 1.4);
      const rad = size * (1.2 + glow * 0.5);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
      g.addColorStop(0, color);
      g.addColorStop(0.4, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * glow;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'snow') {
      if (color === '#D64531') {
        for (let i = 0; i < 5; i++) {
          const a = (Math.PI * 2 * i) / 5;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * size * 0.44, Math.sin(a) * size * 0.44, size * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF6DF';
        ctx.fill();
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        const r = size * 0.85;
        for (let i = 0; i < 3; i++) {
          const a = (Math.PI * i) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -r, Math.sin(a) * -r);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'plum') {
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * size * 0.48, Math.sin(a) * size * 0.48, size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF6DF';
      ctx.fill();
    } else if (shape === 'bamboo') {
      for (let s = -1; s <= 1; s += 2) {
        ctx.save();
        ctx.rotate(s * 0.34);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(size * 0.7, -size * 0.34, size * 1.65, 0);
        ctx.quadraticCurveTo(size * 0.7, size * 0.34, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-size * 0.85, -size * 0.92);
      ctx.quadraticCurveTo(-size * 0.25, -size * 1.25, -size * 0.05, -size * 0.95);
      ctx.lineTo(0, -size * 0.65);
      ctx.lineTo(size * 0.05, -size * 0.95);
      ctx.quadraticCurveTo(size * 0.25, -size * 1.25, size * 0.85, -size * 0.92);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function updateAndDrawBranch(node, startX, startY, parentSway, parentProgress, dt, inkCol, reduced, speedNow, treeOpacity) {
    node.x = startX;
    node.y = startY;

    if (!reduced) {
      if (parentProgress >= 0.72 && node.progress < 1) {
        node.progress = Math.min(1, node.progress + node.speed * dt);
      }

      const midX = node.x + Math.cos(node.baseAngle + node.sway) * node.len * 0.55;
      const midY = node.y + Math.sin(node.baseAngle + node.sway) * node.len * 0.55;
      const dist = Math.hypot(midX - mouseX, midY - mouseY);
      if (dist < 155 && speedNow > 0.6) {
        const falloff = 1 - dist / 155;
        const torque = (mouseVX * -Math.sin(node.baseAngle) + mouseVY * Math.cos(node.baseAngle)) * 0.0022 * falloff * (0.4 + node.depth * 0.28);
        node.swayVel += Math.max(-2.6, Math.min(2.6, torque));

        if (speedNow > 6.5 && node.progress >= 0.95 && petals.length < 110) {
          for (const b of node.blooms) {
            if (b.attached && b.scale > 0.65 && Math.random() < 0.24 * falloff) {
              b.attached = false;
              const bp = getBloomPos(node, b);
              petals.push({
                x: bp.x,
                y: bp.y,
                vx: mouseVX * 1.6 + (Math.random() - 0.5) * 45,
                vy: mouseVY * 1.2 - 15 + Math.random() * 25,
                size: b.size,
                color: b.color,
                rot: b.rot,
                vRot: (Math.random() - 0.5) * 4,
                phase: Math.random() * Math.PI * 2,
                alpha: 0.92,
                shape: b.shape,
                bud: b.bud
              });
            }
          }
        }
      }

      for (const wave of shockwaves) {
        const wDist = Math.hypot(midX - wave.x, midY - wave.y);
        if (Math.abs(wDist - wave.radius) < 28 && wDist > 1) {
          const rx = (midX - wave.x) / wDist;
          const ry = (midY - wave.y) / wDist;
          const wTorque = (rx * -Math.sin(node.baseAngle) + ry * Math.cos(node.baseAngle)) * 0.42 * wave.alpha * (0.5 + node.depth * 0.25);
          node.swayVel += wTorque;
          if (node.progress >= 0.95 && petals.length < 110 && Math.random() < 0.08) {
            for (const b of node.blooms) {
              if (b.attached && b.scale > 0.65) {
                b.attached = false;
                const bp = getBloomPos(node, b);
                petals.push({
                  x: bp.x,
                  y: bp.y,
                  vx: rx * 65 + (Math.random() - 0.5) * 30,
                  vy: ry * 45 - 20 + Math.random() * 20,
                  size: b.size,
                  color: b.color,
                  rot: b.rot,
                  vRot: (Math.random() - 0.5) * 4,
                  phase: Math.random() * Math.PI * 2,
                  alpha: 0.9,
                  shape: b.shape,
                  bud: b.bud
                });
                break;
              }
            }
          }
        }
      }

      node.swayVel += (-node.sway * 18 - node.swayVel * 4.2) * dt;
      node.sway = Math.max(-0.48, Math.min(0.48, node.sway + node.swayVel * dt));
    }

    const totalAngle = node.baseAngle + parentSway * 0.55 + node.sway;
    const drawnLen = node.len * node.progress;
    const endX = node.x + Math.cos(totalAngle) * drawnLen;
    const endY = node.y + Math.sin(totalAngle) * drawnLen;
    node.endX = endX;
    node.endY = endY;

    if (node.progress > 0.01) {
      const ctrlAng = totalAngle + node.bend;
      const ctrlX = node.x + Math.cos(ctrlAng) * drawnLen * 0.52;
      const ctrlY = node.y + Math.sin(ctrlAng) * drawnLen * 0.52;

      plumCtx.save();
      plumCtx.globalAlpha = treeOpacity;
      plumCtx.beginPath();
      plumCtx.moveTo(node.x, node.y);
      plumCtx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      plumCtx.strokeStyle = inkCol;
      plumCtx.lineWidth = node.width;
      plumCtx.lineCap = 'round';
      plumCtx.stroke();
      plumCtx.restore();
    }

    if (node.progress >= 0.85) {
      for (const b of node.blooms) {
        if (!b.attached) continue;
        if (!reduced && b.scale < 1) {
          b.scale = Math.min(1, b.scale + dt * 3.8);
        }
        const bx = node.x + Math.cos(totalAngle) * node.len * b.t;
        const by = node.y + Math.sin(totalAngle) * node.len * b.t;
        const px = bx + Math.cos(totalAngle + b.offsetAng) * b.dist;
        const py = by + Math.sin(totalAngle + b.offsetAng) * b.dist;
        const easePop = 1 - Math.pow(1 - b.scale, 3);
        drawBotanicalShape(plumCtx, px, py, b.size * easePop, b.rot + node.sway * 1.4, b.color, 0.86 * easePop * treeOpacity, b.shape, b.bud);
      }
    }

    for (const child of node.children) {
      updateAndDrawBranch(child, endX, endY, parentSway * 0.55 + node.sway, node.progress, dt, inkCol, reduced, speedNow, treeOpacity);
    }
  }

  function applyCenterReadingMask() {
    const colHalf = Math.min(380, viewW * 0.44);
    const feather = 100;
    const cx = viewW / 2;
    const leftEdge = Math.max(0, cx - colHalf - feather);
    const rightEdge = Math.min(viewW, cx + colHalf + feather);
    if (rightEdge <= leftEdge) return;

    const span = rightEdge - leftEdge;
    const grad = plumCtx.createLinearGradient(leftEdge, 0, rightEdge, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(Math.min(0.45, feather / span), 'rgba(0,0,0,0.78)');
    grad.addColorStop(Math.max(0.55, 1 - feather / span), 'rgba(0,0,0,0.78)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    plumCtx.save();
    plumCtx.globalCompositeOperation = 'destination-out';
    plumCtx.fillStyle = grad;
    plumCtx.fillRect(leftEdge, 0, span, viewH);
    plumCtx.restore();
  }

  function spawnAmbientMote(curSeason, isDark) {
    const onLeft = Math.random() < 0.5;
    const marginBand = Math.max(80, viewW * 0.28);
    const x = onLeft ? Math.random() * marginBand : viewW - Math.random() * marginBand;

    if (curSeason.weather === 'firefly') {
      ambientMotes.push({
        x,
        y: viewH * (0.18 + Math.random() * 0.68),
        vx: (Math.random() - 0.5) * 18,
        vy: -6 - Math.random() * 14,
        size: 3.4 + Math.random() * 2.4,
        color: isDark ? '#E8C568' : '#4FA07B',
        rot: 0,
        vRot: 0,
        phase: Math.random() * Math.PI * 2,
        alpha: 0,
        life: 0,
        maxLife: 4.5 + Math.random() * 3,
        shape: 'firefly'
      });
    } else if (curSeason.weather === 'snow') {
      ambientMotes.push({
        x: Math.random() < 0.8 ? x : Math.random() * viewW,
        y: -14,
        vx: -10 + Math.random() * 22,
        vy: 26 + Math.random() * 24,
        size: 3.8 + Math.random() * 2.8,
        color: isDark ? '#E2ECF5' : '#8BA9C4',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.4,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.72,
        life: 0,
        maxLife: 12,
        shape: 'snow'
      });
    } else {
      ambientMotes.push({
        x,
        y: -14,
        vx: (onLeft ? 12 : -12) + (Math.random() - 0.5) * 18,
        vy: 24 + Math.random() * 20,
        size: (curSeason.shape === 'plum' ? 3.8 : 4.8) + Math.random() * 2,
        color: curSeason.accents[Math.floor(Math.random() * curSeason.accents.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.6,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.78,
        life: 0,
        maxLife: 11,
        shape: curSeason.shape
      });
    }
  }

  let lastPersistTs = 0;
  function renderBotanicalFrame(ts) {
    if (!plumCanvas || !fxCanvas) return;
    if (document.hidden) {
      botanicalRaf = null;
      return;
    }
    const dt = lastBotanicalTs ? Math.min(0.04, (ts - lastBotanicalTs) / 1000) : 0.016;
    lastBotanicalTs = ts;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && state.seasonAuto) {
      state.seasonTime = (state.seasonTime + dt / SEASON_DURATION) % 4;
    }
    if (ts - lastPersistTs > 2000) {
      lastPersistTs = ts;
      persistSeasonState();
    }

    const { idx, frac, blend, cur, next } = getSeasonBlend();
    if (idx !== lastIntegerSeason) {
      lastIntegerSeason = idx;
      trees.forEach(entry => rebirthBlooms(entry.node, cur, idx));
      syncSeasonUI(true);
    } else {
      syncSeasonUI(false);
    }

    if (!reduced && state.seasonAuto && frac > 0.70 && Math.random() < dt * 2.2 && petals.length < 110) {
      const limitObj = { done: false };
      for (const entry of trees) {
        shedOneSeasonBloom(entry.node, idx, limitObj);
      }
    }

    const isDark = document.documentElement.dataset.theme === 'dark';
    const inkCol = lerpRGBA(isDark ? cur.inkDark : cur.inkLight, isDark ? next.inkDark : next.inkLight, blend);
    const speedNow = Math.hypot(mouseVX, mouseVY);

    plumCtx.clearRect(0, 0, viewW, viewH);
    fxCtx.clearRect(0, 0, viewW, viewH);

    for (let i = trees.length - 1; i >= 0; i--) {
      const entry = trees[i];
      if (entry.fading) {
        entry.opacity -= dt * 0.85;
        if (entry.opacity <= 0.02) {
          trees.splice(i, 1);
          continue;
        }
      }
      updateAndDrawBranch(entry.node, entry.node.x, entry.node.y, 0, 1, dt, inkCol, reduced, speedNow, entry.opacity);
    }

    applyCenterReadingMask();

    if (!reduced) {
      ambientSpawnTimer -= dt;
      if (ambientSpawnTimer <= 0 && ambientMotes.length < 12) {
        spawnAmbientMote(cur, isDark);
        ambientSpawnTimer = cur.weather === 'snow' ? 0.65 : (cur.weather === 'firefly' ? 1.2 : 1.5);
      }
    }

    for (let i = ambientMotes.length - 1; i >= 0; i--) {
      const m = ambientMotes[i];
      m.life += dt;
      m.phase += dt * 2.2;
      if (m.shape === 'firefly') {
        m.x += (m.vx + Math.sin(m.phase) * 12) * dt;
        m.y += (m.vy + Math.cos(m.phase * 0.8) * 8) * dt;
        const env = Math.sin(Math.min(1, m.life / m.maxLife) * Math.PI);
        m.alpha = env * 0.78;
      } else {
        m.x += (m.vx + Math.sin(m.phase) * 16) * dt;
        m.y += m.vy * dt;
        m.rot += m.vRot * dt;
        if (m.y > viewH * 0.86) m.alpha -= dt * 0.75;
      }
      if (m.life >= m.maxLife || m.alpha <= 0.02 || m.y > viewH + 24 || m.x < -30 || m.x > viewW + 30) {
        ambientMotes.splice(i, 1);
        continue;
      }
      drawBotanicalShape(fxCtx, m.x, m.y, m.size, m.rot, m.color, m.alpha, m.shape, false, m.phase);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const w = shockwaves[i];
      w.radius += w.speed * dt;
      w.alpha -= dt * 0.36;
      if (w.alpha <= 0.01 || w.radius >= w.maxRadius) {
        shockwaves.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      fxCtx.strokeStyle = isDark ? `rgba(242, 241, 236, ${w.alpha * 0.25})` : `rgba(20, 20, 19, ${w.alpha * 0.16})`;
      fxCtx.lineWidth = 1;
      fxCtx.stroke();
      fxCtx.restore();
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 7);
      r.alpha -= dt * 1.45;
      if (r.alpha <= 0.01) {
        ripples.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      fxCtx.strokeStyle = isDark ? `rgba(242, 241, 236, ${r.alpha * 0.45})` : `rgba(20, 20, 19, ${r.alpha * 0.35})`;
      fxCtx.lineWidth = 1.25;
      fxCtx.stroke();
      fxCtx.restore();
    }

    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.phase += dt * 3.4;
      p.vx += (Math.sin(p.phase) * 28 - p.vx * 0.55) * dt;
      p.vy += (42 - p.vy * 0.45) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;
      if (p.y > viewH * 0.85) p.alpha -= dt * 0.85;
      else p.alpha -= dt * 0.14;

      if (p.alpha <= 0.02 || p.y > viewH + 30 || p.x < -40 || p.x > viewW + 40) {
        petals.splice(i, 1);
        continue;
      }
      drawBotanicalShape(fxCtx, p.x, p.y, p.size, p.rot, p.color, p.alpha, p.shape, p.bud);
    }

    mouseVX *= 0.78;
    mouseVY *= 0.78;

    if (!reduced) {
      botanicalRaf = requestAnimationFrame(renderBotanicalFrame);
    } else {
      botanicalRaf = null;
    }
  }

  function ensureBotanicalLoop() {
    if (!botanicalRaf && !document.hidden) {
      lastBotanicalTs = 0;
      botanicalRaf = requestAnimationFrame(renderBotanicalFrame);
    }
  }

  function regrowBranches(cycleSeason = false) {
    if (cycleSeason) {
      advanceSeason(true);
      return;
    }
    syncCanvasSize();
    syncSeasonUI(true);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    trees = buildCornerTrees();
    if (reduced) {
      trees.forEach(entry => setTreeStaticComplete(entry.node));
      renderBotanicalFrame(performance.now());
      return;
    }
    ensureBotanicalLoop();
  }

  function advanceSeason(withRegrow = true) {
    const nextIdx = (currentSeasonIdx() + 1) % 4;
    jumpToSeason(nextIdx, withRegrow);
  }

  function jumpToSeason(targetIdx, withRegrow = true) {
    syncCanvasSize();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const limitObj = { count: 0, max: 55 };
    for (const entry of trees) {
      detachBloomsAsPetals(entry.node, (Math.random() - 0.5) * 110 + 35, -30, limitObj);
    }
    if (petals.length > 110) petals.splice(0, petals.length - 110);

    state.seasonTime = ((targetIdx % 4) + 4) % 4 + 0.04;
    lastIntegerSeason = targetIdx;
    persistSeasonState();
    ambientMotes = [];
    ambientSpawnTimer = 0.2;
    playChime(true);
    syncSeasonUI(true);
    const season = SEASONS[targetIdx];
    const seasonTitle = isEn() ? season.nameEn : season.name;
    showToast(isEn() ? `Season · ${seasonTitle}` : `岁时流转 · ${seasonTitle}（点正文落英 · 点页边种枝 · 按 R 切季）`);

    if (withRegrow) trees = buildCornerTrees();
    else trees.forEach(entry => rebirthBlooms(entry.node, season, targetIdx));

    if (reduced) {
      trees.forEach(entry => setTreeStaticComplete(entry.node));
      renderBotanicalFrame(performance.now());
      return;
    }
    ensureBotanicalLoop();
  }

  function toggleSeasonAuto() {
    state.seasonAuto = !state.seasonAuto;
    localStorage.setItem('craft_season_auto', state.seasonAuto ? 'on' : 'off');
    persistSeasonState();
    syncFlowBtn();
    showToast(isEn()
      ? (state.seasonAuto ? 'Seasonal flow enabled' : 'Seasonal flow paused')
      : (state.seasonAuto ? '岁时流转已开启：四季随时间自然更替' : '岁时流转已暂停：定格在当前季节'));
  }

  function syncFlowBtn() {
    const btn = document.getElementById('seasonFlowBtn');
    if (btn) btn.textContent = isEn()
      ? (state.seasonAuto ? 'Seasons: Flowing' : 'Seasons: Paused')
      : (state.seasonAuto ? '岁时：流转中' : '岁时：已暂停');
  }

  function clearBranches() {
    const limitObj = { count: 0, max: 60 };
    for (const entry of trees) {
      entry.fading = true;
      detachBloomsAsPetals(entry.node, (Math.random() - 0.5) * 90 + 25, -24, limitObj);
    }
    if (petals.length > 110) petals.splice(0, petals.length - 110);
    playChime(false);
    showToast(isEn() ? 'Cleared margin branches (press R to regrow)' : '已清空页边枝丫（点空白页边可再种，按 R 重新生长）');
    ensureBotanicalLoop();
  }

  function burstClickBlossoms(clientX, clientY) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const season = SEASONS[currentSeasonIdx()];
    const burst = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < burst; i++) {
      if (petals.length >= 110) petals.shift();
      const ang = (Math.PI * 2 * i) / burst + (Math.random() * 0.6 - 0.3);
      const spd = 28 + Math.random() * 48;
      petals.push({
        x: clientX + Math.cos(ang) * 4,
        y: clientY + Math.sin(ang) * 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 36,
        size: (season.shape === 'plum' ? 4.2 : 5.2) + Math.random() * 2.4,
        color: season.accents[Math.floor(Math.random() * season.accents.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 4.5,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.92,
        shape: season.shape,
        bud: false
      });
    }
  }

  function plantBranchAt(clientX, clientY) {
    if (viewW < 480) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const edges = [
      { x: -6, y: Math.max(24, Math.min(viewH - 24, clientY + (Math.random() * 60 - 30))), dist: clientX, side: 'left', vdir: clientY > viewH / 2 ? -1 : 1 },
      { x: viewW + 6, y: Math.max(24, Math.min(viewH - 24, clientY + (Math.random() * 60 - 30))), dist: viewW - clientX, side: 'right', vdir: clientY > viewH / 2 ? -1 : 1 },
      { x: Math.max(24, Math.min(viewW - 24, clientX + (Math.random() * 80 - 40))), y: -6, dist: clientY, side: clientX < viewW / 2 ? 'left' : 'right', vdir: 1 },
      { x: Math.max(24, Math.min(viewW - 24, clientX + (Math.random() * 80 - 40))), y: viewH + 6, dist: viewH - clientY, side: clientX < viewW / 2 ? 'left' : 'right', vdir: -1 }
    ];
    edges.sort((a, b) => a.dist - b.dist);
    const start = edges[0];
    const angle = Math.atan2(clientY - start.y, clientX - start.x);
    const distToClick = Math.hypot(clientX - start.x, clientY - start.y);
    const initLen = Math.min(84, Math.max(46, distToClick * 0.36));

    ripples.push({ x: clientX, y: clientY, radius: 3, maxRadius: 28, alpha: 0.9 });
    ripples.push({ x: clientX, y: clientY, radius: 1, maxRadius: 46, alpha: 0.55 });
    burstClickBlossoms(clientX, clientY);
    const newNode = createBranchTree(start.x, start.y, angle, initLen, 5, start.side, start.vdir, { x: clientX, y: clientY }, 34);
    if (reduced) setTreeStaticComplete(newNode);
    trees.push({ node: newNode, planted: true, opacity: 1, fading: false });

    const activePlanted = trees.filter(t => t.planted && !t.fading);
    if (activePlanted.length > 3) {
      const oldest = activePlanted[0];
      oldest.fading = true;
      detachBloomsAsPetals(oldest.node, (Math.random() - 0.5) * 70, -24, { count: 0, max: 10 });
      if (petals.length > 110) petals.splice(0, petals.length - 110);
    }

    playChime(false);
    if (reduced) renderBotanicalFrame(performance.now());
    else ensureBotanicalLoop();
  }

  function triggerPaperClick(clientX, clientY) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ripples.push({ x: clientX, y: clientY, radius: 3, maxRadius: 28, alpha: 0.85 });
    ripples.push({ x: clientX, y: clientY, radius: 1, maxRadius: 48, alpha: 0.52 });
    burstClickBlossoms(clientX, clientY);

    if (!reduced) {
      if (shockwaves.length >= 4) shockwaves.shift();
      shockwaves.push({
        x: clientX,
        y: clientY,
        radius: 12,
        maxRadius: Math.hypot(viewW, viewH) * 0.72,
        speed: 640,
        alpha: 0.24
      });
    }

    playWaterDrop();
    if (reduced) renderBotanicalFrame(performance.now());
    else ensureBotanicalLoop();
  }

  function syncReadingQuiet() {
    if (!plumCanvas) return;
    plumCanvas.classList.toggle('reading-quiet', pageType === 'post' && window.scrollY > 140);
  }

  function releaseOneScrollLeaf(scrollDelta) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || petals.length >= 110) return;

    const curIdx = currentSeasonIdx();
    const beforeLen = petals.length;
    const limitObj = { done: false };
    for (const entry of trees) {
      shedOneSeasonBloom(entry.node, curIdx, limitObj);
      if (limitObj.done) break;
    }
    if (petals.length > beforeLen) {
      const released = petals[petals.length - 1];
      released.vx = (Math.random() - 0.5) * 26;
      released.vy = scrollDelta > 0 ? -10 : 18;
      return;
    }

    const season = SEASONS[curIdx];
    const bounds = getReadingBounds();
    const useLeft = bounds.left > 48 && (Math.random() < 0.5 || viewW - bounds.right <= 48);
    const marginX = useLeft
      ? 18 + Math.random() * Math.max(20, bounds.left - 34)
      : (bounds.right + 16 < viewW - 18
          ? bounds.right + 16 + Math.random() * Math.max(20, viewW - bounds.right - 34)
          : (Math.random() < 0.5 ? 24 : viewW - 24));
    petals.push({
      x: marginX,
      y: scrollDelta > 0 ? viewH * (0.14 + Math.random() * 0.28) : viewH * (0.58 + Math.random() * 0.24),
      vx: (Math.random() - 0.5) * 24,
      vy: scrollDelta > 0 ? -8 : 16,
      size: (season.shape === 'plum' ? 4.0 : 5.0) + Math.random() * 2.0,
      color: season.accents[Math.floor(Math.random() * season.accents.length)],
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 3.2,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.86,
      shape: season.shape,
      bud: false
    });
  }

  window.addEventListener('pointermove', e => {
    if (mouseX > -9000) {
      mouseVX = Math.max(-42, Math.min(42, e.clientX - mouseX));
      mouseVY = Math.max(-42, Math.min(42, e.clientY - mouseY));
    }
    mouseX = e.clientX;
    mouseY = e.clientY;
  }, { passive: true });

  window.addEventListener('scroll', () => {
    const curY = window.scrollY;
    const delta = curY - lastScrollY;
    lastScrollY = curY;
    syncReadingQuiet();
    scrollAccum += Math.abs(delta);
    const now = performance.now();
    if (scrollAccum >= 280 && now - lastScrollLeafTs > 480) {
      scrollAccum = 0;
      lastScrollLeafTs = now;
      releaseOneScrollLeaf(delta);
    }
  }, { passive: true });

  document.addEventListener('pointerdown', e => {
    downX = e.clientX;
    downY = e.clientY;
  }, { passive: true });

  document.addEventListener('pointerup', e => {
    if (e.button !== 0 || state.cmdOpen) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    if (window.getSelection()?.toString().trim().length > 0) return;

    if (e.target === document.body || e.target === document.documentElement) {
      plantBranchAt(e.clientX, e.clientY);
    } else if (!e.target.closest('button, a, input, textarea, summary, .dock, .cmd-modal, .note-card, .writing-row, .outline-popover, .discussion-section, .mascot-tile, .post-mascot, .post-demo')) {
      triggerPaperClick(e.clientX, e.clientY);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ensureBotanicalLoop();
  });
  window.addEventListener('pagehide', persistSeasonState);

  // ========================================
  // 4. THEME & SOUND SYNC
  // ========================================
  function getGiscusTheme(t) {
    const mode = t === 'dark' ? 'dark' : 'light';
    if (window.location.hostname === 'gosleeper.github.io') {
      return `https://gosleeper.github.io/assets/css/giscus-${mode}.css?v=2`;
    }
    return mode === 'dark' ? 'noborder_dark' : 'noborder_light';
  }

  function syncGiscusTheme(t) {
    const iframe = document.querySelector('iframe.giscus-frame');
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage(
      { giscus: { setConfig: { theme: getGiscusTheme(t) } } },
      'https://giscus.app'
    );
  }

  function syncGiscusLang(lang) {
    const iframe = document.querySelector('iframe.giscus-frame');
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage(
      { giscus: { setConfig: { lang: lang === 'en' ? 'en' : 'zh-CN' } } },
      'https://giscus.app'
    );
  }

  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem('craft_theme', t);
    const themeSvg = t === 'dark'
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
      : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    if (themeIconSvg) themeIconSvg.innerHTML = themeSvg;
    const lockThemeIcon = document.getElementById('lockThemeIcon');
    if (lockThemeIcon) lockThemeIcon.innerHTML = themeSvg;
    if (themeTip) {
      themeTip.textContent = t === 'dark'
        ? (isEn() ? 'Light Paper' : '浅色纸感')
        : (isEn() ? 'Dark Room' : '深色模式');
    }
    syncSeasonUI(true);
    syncGiscusTheme(t);
  }

  function applySound(on) {
    state.sound = on;
    localStorage.setItem('craft_sound', on ? 'on' : 'off');
    if (dockSound) dockSound.classList.toggle('sound-on', on);
    if (soundTip) {
      soundTip.textContent = on
        ? (isEn() ? 'Sound: On' : '音效：开')
        : (isEn() ? 'Sound: Off' : '音效：关');
    }
    if (soundIconSvg) {
      soundIconSvg.innerHTML = on
        ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
        : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
    }
  }

  applyTheme(localStorage.getItem('craft_theme') === 'dark' ? 'dark' : 'light');
  applySound(state.sound);
  syncFlowBtn();

  dockTheme?.addEventListener('click', () => {
    playTick(1100);
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  dockSound?.addEventListener('click', () => {
    applySound(!state.sound);
    if (state.sound) playTick(1500);
  });
  document.getElementById('seasonFlowBtn')?.addEventListener('click', () => {
    playTick(1200);
    toggleSeasonAuto();
  });
  document.getElementById('regrowBtn')?.addEventListener('click', () => {
    playTick(1250);
    advanceSeason(true);
  });
  document.getElementById('seasonPill')?.addEventListener('click', () => {
    playTick(1250);
    advanceSeason(true);
  });
  document.getElementById('openCmdTop')?.addEventListener('click', () => {
    playTick(1300);
    openCmd();
  });

  // ========================================
  // 5. LIVE BEIJING TIME STATUS
  // ========================================
  function getBeijingStatus() {
    const now = new Date();
    const bj = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }));
    const hh = bj.getHours();
    const mm = String(bj.getMinutes()).padStart(2, '0');
    const hhStr = String(hh).padStart(2, '0');
    const en = isEn();

    const top = PROJECTS[0] || (SITE_PULSE && SITE_PULSE.activeProject) || null;
    const topTs = top && top.pushedAt ? Date.parse(top.pushedAt) : NaN;
    if (top && Number.isFinite(topTs) && (Date.now() - topTs) <= 14 * 86400000) {
      const rawName = en ? (top.shortNameEn || top.nameEn || top.name) : (top.shortName || top.name);
      const shortName = String(rawName || '').split(/\s*[·—-]\s*/)[0].trim() || rawName;
      const ver = top.latestRelease ? ` ${top.latestRelease}` : '';
      const rel = formatRelActivity(top, en);
      return en
        ? `Beijing ${hhStr}:${mm} · Building ${shortName}${ver} (${rel})`
        : `北京 ${hhStr}:${mm} · 正在迭代 ${shortName}${ver}（${rel}）`;
    }

    if (en) {
      let mood = 'still writing or daydreaming';
      if (hh >= 0 && hh < 6) mood = 'late night, probably just closed the editor';
      else if (hh < 9) mood = 'just woke up, hunting for coffee';
      else if (hh < 12) mood = 'morning, keys clicking smoothly';
      else if (hh < 14) mood = 'lunch break and a quiet pause';
      else if (hh < 18) mood = 'afternoon, building tools or writing notes';
      else if (hh < 22) mood = 'evening walk, films, or tinkering';
      return `Beijing ${hhStr}:${mm} · ${mood}`;
    }
    let mood = '还在写代码或发呆';
    if (hh >= 0 && hh < 6) mood = '夜深了，可能刚关掉编辑器';
    else if (hh < 9) mood = '刚醒，在找咖啡或醒神';
    else if (hh < 12) mood = '上午，键盘敲得正顺';
    else if (hh < 14) mood = '午饭和短暂放空时间';
    else if (hh < 18) mood = '下午，写项目或者记点笔记';
    else if (hh < 22) mood = '傍晚散步、看剧或折腾小工具';
    return `北京 ${hhStr}:${mm} · ${mood}`;
  }

  function syncLockStatsPill() {
    const pill = document.getElementById('lockStatsPill');
    if (!pill) return;
    const en = isEn();
    const noteCount = shortNotes.length;
    const projCount = PROJECTS.length;
    const stars = PROJECTS.reduce((sum, p) => sum + (Number(p.stars) || 0), 0);
    pill.textContent = en
      ? `${noteCount} Notes · ${projCount} Open-Source Repos${stars > 0 ? ` · ★ ${stars}` : ''}`
      : `${noteCount} 篇笔记 · ${projCount} 个开源项目${stars > 0 ? ` · ★ ${stars}` : ''}`;
  }

  function getBeijingLockClock() {
    const bj = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }));
    const hhStr = String(bj.getHours()).padStart(2, '0');
    const mmStr = String(bj.getMinutes()).padStart(2, '0');
    if (isEn()) {
      const weekdaysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return `${hhStr}:${mmStr} · ${weekdaysEn[bj.getDay()]} · Beijing`;
    }
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${hhStr}:${mmStr} · ${weekdays[bj.getDay()]} · 北京`;
  }

  const liveStatusEl = document.getElementById('liveStatusText');
  const lockStatusEl = document.getElementById('lockStatusText');
  const lockClockEl = document.getElementById('lockClock');
  function syncBeijingStatus() {
    const statusText = getBeijingStatus();
    if (liveStatusEl) liveStatusEl.textContent = statusText;
    if (lockStatusEl) lockStatusEl.textContent = statusText;
    if (lockClockEl) lockClockEl.textContent = getBeijingLockClock();
    syncLockStatsPill();
  }
  if (liveStatusEl || lockStatusEl || lockClockEl) {
    syncBeijingStatus();
    setInterval(syncBeijingStatus, 30000);
  }

  // ========================================
  // 5B. HOME LOCK SCREEN COVER
  // ========================================
  const lockScreen = document.getElementById('lockScreen');
  const isLocked = () => Boolean(lockScreen) && document.documentElement.classList.contains('has-lock');
  let lockUnlocking = false;
  let unlockDoneTs = 0;
  let relockDoneTs = 0;

  function setLockPull(ratio) {
    if (!lockScreen) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = Math.max(0, Math.min(1, ratio));
    if (p <= 0 || reduced) {
      document.documentElement.classList.remove('is-pulling');
      lockScreen.style.removeProperty('--lock-pull-y');
      lockScreen.style.removeProperty('--lock-pull-scale');
      lockScreen.style.removeProperty('--lock-pull-opacity');
      return;
    }
    const damped = 1 - Math.pow(1 - p, 2);
    document.documentElement.classList.add('is-pulling');
    lockScreen.style.setProperty('--lock-pull-y', `${(-damped * 26).toFixed(1)}px`);
    lockScreen.style.setProperty('--lock-pull-scale', (1 - damped * 0.014).toFixed(4));
    lockScreen.style.setProperty('--lock-pull-opacity', (1 - damped * 0.16).toFixed(3));
  }

  function unlockBlog(afterUnlock) {
    if (!isLocked() || lockUnlocking) return;
    lockUnlocking = true;
    unlockDoneTs = performance.now();
    setLockPull(0);
    try {
      sessionStorage.setItem('craft_unlocked', '1');
    } catch (_) {}
    if (location.search && new URLSearchParams(location.search).has('lock')) {
      try {
        history.replaceState(null, '', location.pathname + location.hash);
      } catch (_) {}
    }
    playChime(true);
    burstClickBlossoms(viewW * 0.5, viewH * 0.54);
    ensureBotanicalLoop();
    document.documentElement.classList.remove('has-lock');
    document.documentElement.classList.add('is-unlocking');
    lockScreen.setAttribute('aria-hidden', 'true');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      document.documentElement.classList.remove('is-unlocking');
      lockUnlocking = false;
      unlockDoneTs = performance.now();
      if (typeof afterUnlock === 'function') afterUnlock();
    }, reduced ? 20 : 680);
  }

  let relockTimer = null;
  function engageLockScreen() {
    try {
      sessionStorage.removeItem('craft_unlocked');
    } catch (_) {}
    if (!lockScreen) {
      window.location.href = '/?lock';
      return;
    }
    relockDoneTs = performance.now();
    setLockPull(0);
    if (state.cmdOpen) closeCmd();
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.documentElement.classList.remove('is-unlocking');
    document.documentElement.classList.add('has-lock', 'is-relocking');
    clearTimeout(relockTimer);
    relockTimer = setTimeout(() => {
      document.documentElement.classList.remove('is-relocking');
    }, 380);
    lockScreen.setAttribute('aria-hidden', 'false');
    playTick(980);
  }

  document.getElementById('dockLock')?.addEventListener('click', () => engageLockScreen());

  if (pageType === 'home' && lockScreen) {
    const homeIdentity = document.querySelector('header .identity');
    if (homeIdentity) {
      homeIdentity.setAttribute('title', '点击回到锁屏封面');
      homeIdentity.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        engageLockScreen();
      });
    }
  }

  if (lockScreen) {
    lockScreen.setAttribute('aria-hidden', isLocked() ? 'false' : 'true');
    document.getElementById('lockEnterBtn')?.addEventListener('click', () => unlockBlog());
    document.getElementById('lockThemeBtn')?.addEventListener('click', () => {
      playTick(1100);
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    const lockAvatarBtn = document.getElementById('lockAvatarBtn');
    let lockBounceTimer = null;
    lockAvatarBtn?.addEventListener('click', () => {
      playMascotBoing(false);
      lockAvatarBtn.classList.remove('bounced');
      void lockAvatarBtn.offsetWidth;
      lockAvatarBtn.classList.add('bounced');
      clearTimeout(lockBounceTimer);
      lockBounceTimer = setTimeout(() => lockAvatarBtn.classList.remove('bounced'), 440);
      const rect = lockAvatarBtn.getBoundingClientRect();
      burstClickBlossoms(rect.left + rect.width / 2, rect.top + rect.height / 2);
      ensureBotanicalLoop();
    });
    document.getElementById('relockBtn')?.addEventListener('click', () => engageLockScreen());

    let wheelAccum = 0;
    let downWheelTicks = 0;
    let wheelTimer = null;
    let upWheelAccum = 0;
    let upWheelTicks = 0;
    let upWheelTimer = null;
    let lastNonTopTs = 0;
    window.addEventListener('scroll', () => {
      if (window.scrollY > 1) lastNonTopTs = performance.now();
    }, { passive: true });

    window.addEventListener('wheel', e => {
      if (isLocked()) {
        if (e.deltaY <= 0) {
          wheelAccum = 0;
          downWheelTicks = 0;
          clearTimeout(wheelTimer);
          setLockPull(0);
          return;
        }
        if (performance.now() - relockDoneTs < 360) return;
        wheelAccum += e.deltaY;
        downWheelTicks += 1;
        setLockPull(wheelAccum / 260);
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => {
          wheelAccum = 0;
          downWheelTicks = 0;
          setLockPull(0);
        }, 480);
        if (wheelAccum >= 260 && downWheelTicks >= 2) {
          wheelAccum = 0;
          downWheelTicks = 0;
          clearTimeout(wheelTimer);
          setLockPull(0);
          unlockBlog();
        }
        return;
      }
      if (e.deltaY > 0) {
        upWheelAccum = 0;
        upWheelTicks = 0;
        return;
      }
      if (lockUnlocking || state.cmdOpen || window.scrollY > 1 || e.deltaY >= 0) return;
      if (e.target?.closest?.('.cmd-modal')) return;
      const now = performance.now();
      if (now - lastNonTopTs < 450 || now - unlockDoneTs < 600) return;
      upWheelAccum += -e.deltaY;
      upWheelTicks += 1;
      clearTimeout(upWheelTimer);
      upWheelTimer = setTimeout(() => {
        upWheelAccum = 0;
        upWheelTicks = 0;
      }, 550);
      if (upWheelAccum >= 380 && upWheelTicks >= 3) {
        upWheelAccum = 0;
        upWheelTicks = 0;
        clearTimeout(upWheelTimer);
        engageLockScreen();
      }
    }, { passive: true });

    let lockTouchY = null;
    lockScreen.addEventListener('touchstart', e => {
      if (!isLocked() || e.touches.length !== 1) return;
      lockTouchY = e.touches[0].clientY;
    }, { passive: true });
    lockScreen.addEventListener('touchmove', e => {
      if (!isLocked() || lockTouchY === null || e.touches.length !== 1) return;
      const dy = lockTouchY - e.touches[0].clientY;
      setLockPull(dy > 0 ? dy / 110 : 0);
    }, { passive: true });
    lockScreen.addEventListener('touchend', e => {
      setLockPull(0);
      if (!isLocked() || lockTouchY === null || !e.changedTouches.length) {
        lockTouchY = null;
        return;
      }
      const dy = lockTouchY - e.changedTouches[0].clientY;
      lockTouchY = null;
      if (dy > 95) unlockBlog();
    }, { passive: true });

    let topPullStartY = null;
    document.addEventListener('touchstart', e => {
      if (isLocked() || lockUnlocking || state.cmdOpen || window.scrollY > 1 || e.touches.length !== 1) {
        topPullStartY = null;
        return;
      }
      if (e.target?.closest?.('.stack-stage, .note-card, .cmd-modal, .dock')) {
        topPullStartY = null;
        return;
      }
      topPullStartY = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener('touchend', e => {
      if (topPullStartY === null || isLocked() || window.scrollY > 1 || !e.changedTouches.length) {
        topPullStartY = null;
        return;
      }
      const dy = e.changedTouches[0].clientY - topPullStartY;
      topPullStartY = null;
      if (dy > 130 && performance.now() - lastNonTopTs >= 450 && performance.now() - unlockDoneTs >= 600) {
        engageLockScreen();
      }
    }, { passive: true });
  }

  // ========================================
  // 6. HOME BENTO & MAGNETIC WRITING LIST
  // ========================================
  let rerenderStack = null;
  const stackStage = document.getElementById('stackStage');
  const stackCounter = document.getElementById('stackCounter');
  if (stackStage && stackCounter && shortNotes.length) {
    const shortMap = Object.fromEntries(shortNotes.map(p => [p.id, p]));
    const initialOrder = shortNotes.map(p => p.id);

    if (shortNotes.length > 1 && stackCounter.parentElement && !stackCounter.parentElement.querySelector('.stack-nav-btn')) {
      const wrap = document.createElement('div');
      wrap.className = 'stack-head-right';
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'stack-nav-btn';
      prevBtn.setAttribute('aria-label', isEn() ? 'Previous post' : '上一篇');
      prevBtn.textContent = '‹';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'stack-nav-btn';
      nextBtn.setAttribute('aria-label', isEn() ? 'Next post' : '下一篇');
      nextBtn.textContent = '›';
      stackCounter.parentElement.replaceChild(wrap, stackCounter);
      wrap.append(prevBtn, stackCounter, nextBtn);
      prevBtn.addEventListener('click', () => {
        playTick(840, 0.055);
        const last = state.stackOrder.pop();
        state.stackOrder.unshift(last);
        renderStack();
      });
      nextBtn.addEventListener('click', () => {
        playTick(920, 0.055);
        const first = state.stackOrder.shift();
        state.stackOrder.push(first);
        renderStack();
      });
    }

    function renderStack() {
      const total = state.stackOrder.length;
      const curNum = Math.max(1, initialOrder.indexOf(state.stackOrder[0]) + 1);
      stackCounter.textContent = `${curNum} / ${total}`;
      const ordered = [...state.stackOrder].reverse();
      const en = isEn();
      stackStage.innerHTML = ordered.map((id, revIdx) => {
        const pos = ordered.length - 1 - revIdx;
        const p = shortMap[id];
        const rot = pos === 0 ? 0 : (pos === 1 ? 2.6 : -2.4);
        const ty = pos * 5;
        const sc = 1 - pos * 0.045;
        const tagText = en ? (p.categoryEn || p.rawTag) : p.rawTag;
        const cardTitle = en ? (p.titleEn || p.title) : p.title;
        const cardExcerpt = en ? (p.excerptEn || p.plainText) : p.plainText;
        const readLabel = en ? 'Read' : '看全文';
        return `
          <div class="note-card" data-pos="${pos}" data-card-id="${esc(p.id)}"
               style="z-index:${10 - pos};transform:translateY(${ty}px) scale(${sc}) rotate(${rot}deg);opacity:${pos > 2 ? 0 : 1}">
            <div>
              <div class="note-card-top">
                <span>${esc(tagText)}</span>
                <span>${esc(p.date)}</span>
              </div>
              <div class="note-card-title">${esc(cardTitle)}</div>
              <p class="note-card-text">${esc(cardExcerpt)}</p>
            </div>
            <div class="note-card-foot">
              <a class="note-open-btn" href="${esc(p.url)}" data-read-card="${esc(p.id)}">${readLabel} ${ICONS.arrowUpRight}</a>
            </div>
          </div>
        `;
      }).join('');

      const topCard = stackStage.querySelector('[data-pos="0"]');
      if (!topCard) return;

      topCard.querySelector('[data-read-card]')?.addEventListener('click', () => {
        playTick(1150);
      });

      let dragging = false, startX = 0, startY = 0, dx = 0, dy = 0, moved = false;
      let springRaf = null;
      const sx = { v: 0, vel: 0 }, sy = { v: 0, vel: 0 };

      function cycleTop(dirX) {
        playTick(920, 0.065);
        const outX = dirX >= 0 ? 240 : -240;
        topCard.style.transition = 'transform 0.28s cubic-bezier(0.22,1,0.36,1), opacity 0.24s ease';
        topCard.style.transform = `translate(${outX}px, -18px) rotate(${dirX >= 0 ? 16 : -16}deg)`;
        topCard.style.opacity = '0';
        setTimeout(() => {
          const first = state.stackOrder.shift();
          state.stackOrder.push(first);
          renderStack();
        }, 220);
      }

      function springBack() {
        const a = stepSpring(sx, 0, 340, 22);
        const b = stepSpring(sy, 0, 340, 22);
        topCard.style.transform = `translate(${sx.v.toFixed(1)}px, ${sy.v.toFixed(1)}px) rotate(${(sx.v * 0.08).toFixed(2)}deg)`;
        if (a || b) springRaf = requestAnimationFrame(springBack);
        else springRaf = null;
      }

      topCard.addEventListener('pointerdown', e => {
        if (e.target.closest('[data-read-card]')) return;
        if (springRaf) cancelAnimationFrame(springRaf);
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        dx = 0; dy = 0;
        topCard.style.transition = 'none';
        topCard.setPointerCapture(e.pointerId);
      });

      topCard.addEventListener('pointermove', e => {
        if (!dragging) return;
        dx = e.clientX - startX;
        dy = (e.clientY - startY) * 0.45;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        topCard.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.08}deg)`;
      });

      const finishDrag = () => {
        if (!dragging) return;
        dragging = false;
        if (!moved) {
          cycleTop(1);
        } else if (Math.abs(dx) >= 55) {
          cycleTop(dx);
        } else {
          sx.v = dx; sx.vel = 0;
          sy.v = dy; sy.vel = 0;
          springRaf = requestAnimationFrame(springBack);
        }
      };
      topCard.addEventListener('pointerup', finishDrag);
      topCard.addEventListener('pointercancel', finishDrag);
    }
    rerenderStack = renderStack;
    renderStack();
  }

  // ========================================
  // 6B. LIVING MONOCHROME MASCOT & QUOTES (HOME + POSTS)
  // ========================================
  const quoteBundle = window.ATELIER_QUOTES || {};
  const QUOTES = Array.isArray(quoteBundle.quotes) && quoteBundle.quotes.length
    ? quoteBundle.quotes
    : [{ type: 'lit', text: '世间所有的相遇，都是久别重逢。', source: '《一代宗师》' }];

  const HIDDEN_QUOTES = Array.isArray(quoteBundle.hidden) && quoteBundle.hidden.length
    ? quoteBundle.hidden
    : [{ type: 'hidden', text: '把慢下来的这半秒，留给窗外和自己。', source: '珍藏签' }];

  const MILESTONE_QUOTES = Array.isArray(quoteBundle.milestones) && quoteBundle.milestones.length
    ? quoteBundle.milestones
    : [{ type: 'milestone', text: '第 {n} 下了，手指头还好吗？', source: '@gosleeper' }];

  const QUOTES_EN = Array.isArray(quoteBundle.quotesEn) && quoteBundle.quotesEn.length
    ? quoteBundle.quotesEn
    : [{ type: 'lit', text: 'Every encounter in this world is a reunion after a long parting.', source: 'The Grandmaster' }];

  const HIDDEN_QUOTES_EN = Array.isArray(quoteBundle.hiddenEn) && quoteBundle.hiddenEn.length
    ? quoteBundle.hiddenEn
    : [{ type: 'hidden', text: 'Keep this quiet half-second for the window outside and yourself.', source: 'Keepsake' }];

  const MILESTONE_QUOTES_EN = Array.isArray(quoteBundle.milestonesEn) && quoteBundle.milestonesEn.length
    ? quoteBundle.milestonesEn
    : [{ type: 'milestone', text: 'Tap #{n} already — how is that finger holding up?', source: '@gosleeper' }];

  const nextMilestoneDeck = createQuoteDeck(MILESTONE_QUOTES);
  const nextMilestoneDeckEn = createQuoteDeck(MILESTONE_QUOTES_EN);

  function createQuoteDeck(pool) {
    let bag = [];
    let last = null;
    return function nextQuote() {
      if (!bag.length) {
        bag = pool.slice();
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        if (last && bag[bag.length - 1] === last && bag.length > 1) {
          bag.unshift(bag.pop());
        }
      }
      last = bag.pop();
      return last;
    };
  }

  function createHitokotoBuffer() {
    const ENDPOINT = 'https://v1.hitokoto.cn/?c=d&c=h&c=i&c=k&max_length=24&encode=json';
    const CACHE_KEY = 'craft_hitokoto_cache';
    const SEEN_KEY = 'craft_hitokoto_seen';
    const TTL_MS = 30 * 60 * 1000;
    const TARGET_SIZE = 6;
    const MAX_SEEN = 200;

    let seenHistory = [];
    try {
      const savedSeen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
      if (Array.isArray(savedSeen)) {
        seenHistory = savedSeen.filter(t => typeof t === 'string' && t.length > 0).slice(-MAX_SEEN);
      }
    } catch (_) {}

    const seen = new Set([...QUOTES.map(q => q.text), ...seenHistory]);
    const queue = [];
    let inFlight = false;
    let lastFetchTs = 0;

    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.items) && Date.now() - (cached.ts || 0) < TTL_MS) {
        cached.items.forEach(item => {
          if (item && item.text && !seen.has(item.text)) {
            seen.add(item.text);
            queue.push(item);
          }
        });
      }
    } catch (_) {}

    function persistCache() {
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), items: queue }));
      } catch (_) {}
    }

    function recordSeen(text) {
      if (!text) return;
      seen.add(text);
      if (seenHistory[seenHistory.length - 1] !== text) {
        seenHistory.push(text);
        if (seenHistory.length > MAX_SEEN) seenHistory = seenHistory.slice(-MAX_SEEN);
        try {
          localStorage.setItem(SEEN_KEY, JSON.stringify(seenHistory));
        } catch (_) {}
      }
    }

    function formatSource(data) {
      const from = String(data.from || '').trim();
      const who = String(data.from_who || '').trim();
      if (from && who && from.length + who.length <= 14) return `${who}《${from}》`;
      if (from) return `《${from}》`;
      if (who) return who;
      return '一言';
    }

    async function fetchOne() {
      if (inFlight || queue.length >= TARGET_SIZE) return;
      const now = Date.now();
      if (now - lastFetchTs < 1200) return;
      inFlight = true;
      lastFetchTs = now;
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
      try {
        const res = await fetch(ENDPOINT, { signal: ctrl?.signal, mode: 'cors' });
        if (res.ok) {
          const data = await res.json();
          const text = String(data?.hitokoto || '').replace(/\s+/g, ' ').trim();
          if (text.length >= 6 && text.length <= 24 && !/https?:\/\//i.test(text) && !seen.has(text)) {
            seen.add(text);
            queue.push({ type: 'lit', text, source: formatSource(data) });
            persistCache();
          }
        }
      } catch (_) {
        // Silent offline / rate-limit fallback to local quote pool
      } finally {
        if (timer) clearTimeout(timer);
        inFlight = false;
      }
      if (queue.length < TARGET_SIZE) {
        setTimeout(() => { fetchOne(); }, 1200);
      }
    }

    return {
      warmup() {
        if (queue.length < TARGET_SIZE) {
          setTimeout(() => { fetchOne(); }, 800);
        }
      },
      take() {
        const item = queue.shift() || null;
        if (item) {
          recordSeen(item.text);
          persistCache();
        }
        if (queue.length < 3) fetchOne();
        return item;
      }
    };
  }

  function createBlendedDeck(localPool, hitokotoBuf) {
    const localNext = createQuoteDeck(localPool);
    return function nextBlended() {
      if (hitokotoBuf && Math.random() < 0.5) {
        const online = hitokotoBuf.take();
        if (online) return online;
      }
      return localNext();
    };
  }

  const hitokotoBuf = (pageType === 'home' || pageType === 'post') ? createHitokotoBuffer() : null;
  if (hitokotoBuf) hitokotoBuf.warmup();

  function stampFor(q) {
    if (isEn()) {
      if (q.stampEn) return q.stampEn;
      if (q.type === 'hidden') return 'H';
      if (q.type === 'milestone') return 'X';
      return q.type === 'self' ? 'N' : 'L';
    }
    if (q.stamp) return q.stamp;
    if (q.type === 'hidden') return '藏';
    if (q.type === 'milestone') return '拾';
    return q.type === 'self' ? '记' : '句';
  }

  function isBeijingLateNight() {
    try {
      const hh = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', hour: 'numeric', hour12: false }).format(new Date()));
      return hh >= 0 && hh < 6;
    } catch (_) {
      return false;
    }
  }

  function pulseMarginBranches(el, strong = false) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    burstClickBlossoms(cx, cy);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      if (shockwaves.length >= 4) shockwaves.shift();
      shockwaves.push({
        x: cx,
        y: cy,
        radius: 16,
        maxRadius: Math.hypot(viewW, viewH) * (strong ? 0.82 : 0.62),
        speed: strong ? 720 : 580,
        alpha: strong ? 0.34 : 0.22
      });
    }
    ensureBotanicalLoop();
  }

  function emitTileRipple(tileEl, x = '50%', y = '72%') {
    if (!tileEl) return;
    const ring = document.createElement('span');
    ring.className = 'mascot-ripple';
    ring.style.left = x;
    ring.style.top = y;
    ring.style.width = '18px';
    ring.style.height = '18px';
    tileEl.appendChild(ring);
    ring.animate([
      { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0.45 },
      { transform: 'translate(-50%, -50%) scale(15)', opacity: 0 }
    ], { duration: 760, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).onfinish = () => ring.remove();
  }

  function pushSlipQuote(winEl, q) {
    const viewport = winEl.querySelector('.slip-viewport');
    const textEl = winEl.querySelector('.slip-text');
    const srcEl = winEl.querySelector('.slip-src');
    const sealEl = winEl.querySelector('.slip-seal');
    if (textEl && textEl.textContent && viewport) {
      const ghost = document.createElement('p');
      ghost.className = 'slip-ghost';
      ghost.textContent = textEl.textContent;
      viewport.appendChild(ghost);
      ghost.animate([
        { transform: 'translateY(-50%)', opacity: 0.95 },
        { transform: 'translateY(calc(-50% - 18px))', opacity: 0 }
      ], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).onfinish = () => ghost.remove();
    }
    if (textEl) {
      textEl.textContent = q.text;
      textEl.animate([
        { transform: 'translateY(16px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 }
      ], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    if (srcEl) srcEl.textContent = `—— ${q.source}`;
    if (sealEl) {
      sealEl.textContent = stampFor(q);
      sealEl.classList.toggle('is-hidden-egg', q.type === 'hidden' || Boolean(q.highlightSeal));
      sealEl.animate([
        { transform: 'scale(1.4) rotate(-14deg)' },
        { transform: 'scale(1) rotate(0deg)' }
      ], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
  }

  const MASCOT_EXPR = {
    calm: '<g class="m-eyes"><circle cx="38" cy="40" r="2.3" fill="currentColor"/><circle cx="62" cy="40" r="2.3" fill="currentColor"/></g><path d="M41 51 Q50 56 59 51" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    happy: '<path d="M34 40 Q38 35 42 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M58 40 Q62 35 66 40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M39 50 Q50 58 61 50" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    curious: '<g class="m-eyes"><circle cx="38" cy="40" r="2.8" fill="currentColor"/><circle cx="62" cy="39.5" r="2.2" fill="currentColor"/></g><circle cx="50" cy="52" r="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>',
    star: '<path d="M38 35 L39.5 39 L43.5 40 L39.5 41 L38 45 L36.5 41 L32.5 40 L36.5 39 Z" fill="currentColor"/><path d="M62 35 L63.5 39 L67.5 40 L63.5 41 L62 45 L60.5 41 L56.5 40 L60.5 39 Z" fill="currentColor"/><path d="M40 50 Q50 57 60 50" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    dizzy: '<path d="M35 37 L41 43 M41 37 L35 43" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M59 37 L65 43 M65 37 L59 43" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M41 53 Q45.5 49 50 53 T59 53" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
    sleepy: '<path d="M34 40.5 Q38 43 42 40.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M58 40.5 Q62 43 66 40.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M45 52 Q50 50.5 55 52" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
    charge: '<path d="M34 38 L42 41 L34 43" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 38 L58 41 L66 43" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 52 L56 52" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'
  };
  const MASCOT_COMBO = ['calm', 'happy', 'curious', 'star'];

  function createLivingMascot(svgEl) {
    const ant = svgEl.querySelector('.m-antenna');
    const face = svgEl.querySelector('.m-face');
    const waves = Array.from(svgEl.querySelectorAll('.m-wave'));
    const ang = { v: 0, vel: 0 };
    let eyeX = 0, eyeY = 0;
    let sleeping = isBeijingLateNight();
    let curExpr = sleeping ? 'sleepy' : 'calm';
    let combo = 0;
    let lastPoke = 0;
    let resetTimer = null;

    function setExpr(name) {
      curExpr = name;
      face.innerHTML = MASCOT_EXPR[name];
      svgEl.classList.toggle('is-sleeping', name === 'sleepy');
    }
    setExpr(curExpr);

    function emitWaves(big = false) {
      waves.forEach((w, idx) => {
        w.animate?.([
          { opacity: 0.85, transform: 'scale(0.8)' },
          { opacity: 0, transform: `scale(${big ? 1.55 : 1.28})` }
        ], { duration: big ? 480 : 340, delay: idx * 75, easing: 'cubic-bezier(0.22,1,0.36,1)' });
      });
    }

    function tickLoop() {
      const rect = svgEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const hasPtr = mouseX > -9000;
      const dx = hasPtr ? mouseX - cx : 0;
      const dy = hasPtr ? mouseY - cy : 0;
      const near = hasPtr && Math.hypot(dx, dy) < 170 ? Math.max(-6, Math.min(6, dx * 0.035)) : 0;
      const breeze = Math.sin(performance.now() * 0.0022) * 2.2 + near;
      stepSpring(ang, breeze, 250, 11);
      if (ant) ant.style.transform = `rotate(${ang.v.toFixed(2)}deg)`;

      const eyes = face.querySelector('.m-eyes');
      if (eyes) {
        const tx = hasPtr ? Math.max(-2.6, Math.min(2.6, dx * 0.012)) : 0;
        const ty = hasPtr ? Math.max(-1.8, Math.min(1.8, dy * 0.01)) : 0;
        eyeX += (tx - eyeX) * 0.16;
        eyeY += (ty - eyeY) * 0.16;
        eyes.setAttribute('transform', `translate(${eyeX.toFixed(2)}, ${eyeY.toFixed(2)})`);
      }
      requestAnimationFrame(tickLoop);
    }
    requestAnimationFrame(tickLoop);

    setInterval(() => {
      if (!sleeping && curExpr === 'calm' && !svgEl.classList.contains('is-charging')) {
        face.innerHTML = MASCOT_EXPR.sleepy;
        setTimeout(() => {
          if (curExpr === 'calm' && !svgEl.classList.contains('is-charging')) {
            face.innerHTML = MASCOT_EXPR.calm;
          }
        }, 135);
      }
    }, 4300);

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion) {
      let mischiefStep = 0;
      const scheduleMischief = () => {
        setTimeout(() => {
          const canPlay = !sleeping && curExpr === 'calm' && !svgEl.classList.contains('is-charging') && !document.documentElement.classList.contains('has-lock');
          if (canPlay) {
            const action = mischiefStep % 3;
            mischiefStep += 1;
            if (action === 0) {
              svgEl.animate?.([
                { transform: 'translateY(0) scale(1, 1)' },
                { transform: 'translateY(-6px) scale(0.97, 1.04)', offset: 0.42 },
                { transform: 'translateY(0) scale(1.05, 0.95)', offset: 0.78 },
                { transform: 'translateY(0) scale(1, 1)' }
              ], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
              ang.vel += (Math.random() < 0.5 ? -1 : 1) * 240;
              emitWaves(false);
            } else if (action === 1) {
              const dir = Math.random() < 0.5 ? -7 : 7;
              svgEl.animate?.([
                { transform: 'rotate(0deg) translateY(0)' },
                { transform: `rotate(${dir}deg) translateY(-2px)`, offset: 0.45 },
                { transform: 'rotate(0deg) translateY(0)' }
              ], { duration: 780, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
              face.innerHTML = MASCOT_EXPR.curious;
              setTimeout(() => {
                if (!sleeping && curExpr === 'calm' && !svgEl.classList.contains('is-charging')) {
                  face.innerHTML = MASCOT_EXPR.calm;
                }
              }, 750);
            } else {
              ang.vel += 300;
              emitWaves(false);
              face.innerHTML = MASCOT_EXPR.happy;
              setTimeout(() => {
                if (!sleeping && curExpr === 'calm' && !svgEl.classList.contains('is-charging')) {
                  face.innerHTML = MASCOT_EXPR.calm;
                }
              }, 650);
            }
          }
          scheduleMischief();
        }, 5500 + Math.floor(Math.random() * 3000));
      };
      scheduleMischief();
    }

    return {
      isSleeping: () => sleeping,
      wakeUp() {
        sleeping = false;
        setExpr('curious');
        ang.vel += 280;
        emitWaves(false);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => setExpr('calm'), 2200);
      },
      setCharging(on) {
        svgEl.classList.toggle('is-charging', on);
        if (on) {
          face.innerHTML = MASCOT_EXPR.charge;
          emitWaves(true);
        } else {
          setExpr(curExpr === 'sleepy' ? 'calm' : curExpr);
        }
      },
      react({ milestone = false, hiddenEgg = false } = {}) {
        sleeping = false;
        const now = performance.now();
        combo = now - lastPoke < 1200 ? combo + 1 : 1;
        lastPoke = now;
        svgEl.animate?.([
          { transform: 'scale(1, 1)' },
          { transform: 'scale(1.1, 0.86)', offset: 0.22 },
          { transform: 'scale(0.94, 1.07)', offset: 0.56 },
          { transform: 'scale(1, 1)' }
        ], { duration: 360, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        ang.vel += (Math.random() < 0.5 ? -1 : 1) * (hiddenEgg || milestone ? 420 : 290);
        emitWaves(hiddenEgg || milestone);
        clearTimeout(resetTimer);
        if (hiddenEgg || milestone) {
          setExpr('star');
          resetTimer = setTimeout(() => setExpr('calm'), 2200);
        } else if (combo >= 8) {
          setExpr('dizzy');
          combo = 0;
          resetTimer = setTimeout(() => setExpr('calm'), 1800);
          return true;
        } else {
          setExpr(MASCOT_COMBO[Math.min(combo, MASCOT_COMBO.length - 1)]);
          resetTimer = setTimeout(() => setExpr('calm'), 1600);
        }
        return false;
      },
      flashStar() {
        sleeping = false;
        setExpr('star');
        ang.vel += 180;
        emitWaves(false);
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => setExpr('calm'), 1100);
      },
      somersault() {
        sleeping = false;
        setExpr('star');
        ang.vel += 520;
        emitWaves(true);
        svgEl.animate?.([
          { transform: 'translateY(0) rotate(0deg) scale(1, 1)' },
          { transform: 'translateY(-16px) rotate(190deg) scale(0.95, 1.05)', offset: 0.42 },
          { transform: 'translateY(-4px) rotate(360deg) scale(1, 1)', offset: 0.78 },
          { transform: 'translateY(0) rotate(360deg) scale(1.12, 0.88)', offset: 0.89 },
          { transform: 'translateY(0) rotate(360deg) scale(1, 1)' }
        ], { duration: 640, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => setExpr('calm'), 2200);
      },
      headTilt() {
        sleeping = false;
        setExpr('happy');
        ang.vel -= 380;
        emitWaves(true);
        svgEl.animate?.([
          { transform: 'rotate(0deg)' },
          { transform: 'rotate(-13deg)', offset: 0.25 },
          { transform: 'rotate(11deg)', offset: 0.56 },
          { transform: 'rotate(-6deg)', offset: 0.8 },
          { transform: 'rotate(0deg)' }
        ], { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => setExpr('calm'), 2000);
      }
    };
  }

  function runMilestoneSurprise({ cnt, mascotCtrl, anchorEl, tileEl, allowPageFx, nextMain, nextHidden }) {
    const mode = Math.floor(cnt / 10) % 5;
    if (tileEl) emitTileRipple(tileEl, '50%', '72%');

    if (mode === 0) {
      mascotCtrl.somersault();
      playChime(true);
      pulseMarginBranches(anchorEl, true);
      showToast(isEn() ? `Tap #${cnt} · Did a flip for you` : `第 ${cnt} 下 · 给你翻了个跟头`);
      return { ...nextMain(), stamp: '拾', stampEn: 'X', highlightSeal: true };
    }
    if (mode === 1) {
      if (allowPageFx) {
        mascotCtrl.headTilt();
        advanceSeason(true);
        showToast(isEn() ? `Tap #${cnt} · Breeze from the next season` : `第 ${cnt} 下 · 吹来下一季的风`);
      } else {
        mascotCtrl.somersault();
        playChime(true);
        pulseMarginBranches(anchorEl, true);
      }
      return { ...nextMain(), stamp: '季', stampEn: 'S', highlightSeal: true };
    }
    if (mode === 2) {
      mascotCtrl.react({ milestone: true });
      const rect = anchorEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      [0, 120, 240].forEach((d, idx) => {
        setTimeout(() => {
          burstClickBlossoms(cx + (idx - 1) * 46, cy - idx * 14);
          ensureBotanicalLoop();
        }, d);
      });
      playChime(true);
      showToast(isEn() ? `Tap #${cnt} · Found a keepsake line` : `第 ${cnt} 下 · 掉出一张珍藏签`);
      return nextHidden();
    }
    if (mode === 3) {
      mascotCtrl.headTilt();
      playMascotBoing(true);
      pulseMarginBranches(anchorEl, false);
      const raw = isEn() ? nextMilestoneDeckEn() : nextMilestoneDeck();
      return { ...raw, text: raw.text.replace(/\{n\}/g, String(cnt)), stamp: '拾', stampEn: 'X', highlightSeal: true };
    }

    if (allowPageFx && viewW >= 900) {
      mascotCtrl.react({ milestone: true });
      const onLeft = Math.random() < 0.5;
      const bounds = getReadingBounds();
      const tx = onLeft ? Math.max(24, bounds.left * 0.45) : Math.min(viewW - 24, bounds.right + (viewW - bounds.right) * 0.55);
      const ty = viewH * (0.25 + Math.random() * 0.45);
      plantBranchAt(tx, ty);
      showToast(isEn() ? `Tap #${cnt} · Grew a twig in the margin` : `第 ${cnt} 下 · 页边悄悄长了一枝`);
    } else {
      mascotCtrl.somersault();
      playChime(true);
      pulseMarginBranches(anchorEl, true);
    }
    return { ...nextMain(), stamp: '枝', stampEn: 'B', highlightSeal: true };
  }

  function wirePressAndHold(targetEl, { onShortTap, onHoldStart, onLongRelease, onCancel }) {
    let down = false;
    let holdFired = false;
    let holdTimer = null;
    let prepTimer = null;

    const cleanup = () => {
      clearTimeout(holdTimer);
      clearTimeout(prepTimer);
    };

    targetEl.addEventListener('pointerdown', e => {
      if (e.button && e.button !== 0) return;
      down = true;
      holdFired = false;
      prepTimer = setTimeout(() => {
        if (down) onHoldStart?.();
      }, 150);
      holdTimer = setTimeout(() => {
        holdFired = true;
      }, 480);
    });

    const release = commit => {
      if (!down) return;
      down = false;
      cleanup();
      if (!commit) { onCancel?.(); return; }
      if (holdFired) onLongRelease?.();
      else onShortTap?.();
    };

    targetEl.addEventListener('pointerup', () => release(true));
    targetEl.addEventListener('pointerleave', () => { if (down) release(false); });
    targetEl.addEventListener('pointercancel', () => release(false));
    targetEl.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onShortTap?.();
      }
    });
  }

  function bumpGlobalClicks() {
    state.clicks += 1;
    localStorage.setItem('craft_clicks', String(state.clicks));
    const el = document.getElementById('mascotCount');
    if (el) el.textContent = String(state.clicks);
    return state.clicks;
  }

  // Home Tile 3 (Scheme 2 Pro)
  let refreshHomeSlipLang = null;
  const mascotTile = document.getElementById('mascotTile');
  const mascotSlip = document.getElementById('mascotSlip');
  const mascotBtn = document.getElementById('mascotBtn');
  const mascotCount = document.getElementById('mascotCount');
  if (mascotTile && mascotSlip && mascotBtn && mascotCount) {
    const nextMainZh = createBlendedDeck(QUOTES, hitokotoBuf);
    const nextHiddenZh = createQuoteDeck(HIDDEN_QUOTES);
    const nextMainEn = createQuoteDeck(QUOTES_EN);
    const nextHiddenEn = createQuoteDeck(HIDDEN_QUOTES_EN);
    const pickMain = () => (isEn() ? nextMainEn() : nextMainZh());
    const pickHidden = () => (isEn() ? nextHiddenEn() : nextHiddenZh());
    let currentQuote = pickMain();
    pushSlipQuote(mascotSlip, currentQuote);
    mascotCount.textContent = String(state.clicks);
    refreshHomeSlipLang = () => {
      currentQuote = pickMain();
      pushSlipQuote(mascotSlip, currentQuote);
    };

    const homeMascot = createLivingMascot(mascotBtn.querySelector('.mascot-svg'));

    mascotSlip.addEventListener('click', () => {
      playTick(1350);
      navigator.clipboard?.writeText(`${currentQuote.text} —— ${currentQuote.source}`);
      homeMascot.flashStar();
      showToast(isEn() ? 'Copied to clipboard' : '已复制这句话');
    });

    function triggerHome(isLong) {
      const cnt = bumpGlobalClicks();
      if (homeMascot.isSleeping() && !isLong) {
        homeMascot.wakeUp();
        currentQuote = isEn()
          ? { type: 'self', text: 'Huh? Still awake so late — I was just dozing off…', source: '@gosleeper' }
          : { type: 'self', text: '嗯？这么晚还没睡呀，我刚打个盹…', source: '@gosleeper' };
        pushSlipQuote(mascotSlip, currentQuote);
        playMascotBoing(false);
        pulseMarginBranches(mascotBtn, false);
        return;
      }
      const milestone = cnt % 10 === 0 && !isLong;
      if (milestone) {
        currentQuote = runMilestoneSurprise({
          cnt,
          mascotCtrl: homeMascot,
          anchorEl: mascotBtn,
          tileEl: mascotTile,
          allowPageFx: true,
          nextMain: pickMain,
          nextHidden: pickHidden
        });
        pushSlipQuote(mascotSlip, currentQuote);
        return;
      }
      const dizzy = homeMascot.react({ milestone: false, hiddenEgg: isLong });
      if (isLong) currentQuote = pickHidden();
      else if (dizzy) {
        currentQuote = isEn()
          ? { type: 'self', text: 'Easy on the pokes — my antenna is getting tangled…', source: '@gosleeper' }
          : { type: 'self', text: '别连戳啦，头顶天线都要打结了…', source: '@gosleeper' };
      } else currentQuote = pickMain();

      pushSlipQuote(mascotSlip, currentQuote);
      emitTileRipple(mascotTile, '50%', '72%');
      pulseMarginBranches(mascotBtn, isLong);
      playMascotBoing(isLong);
    }

    wirePressAndHold(mascotBtn, {
      onHoldStart: () => homeMascot.setCharging(true),
      onShortTap: () => { homeMascot.setCharging(false); triggerHome(false); },
      onLongRelease: () => { homeMascot.setCharging(false); triggerHome(true); },
      onCancel: () => homeMascot.setCharging(false)
    });
  }

  // Article Companion Mascot (all post pages)
  const postMascot = document.getElementById('postMascot');
  const postMascotBtn = document.getElementById('postMascotBtn');
  const postMascotBubble = document.getElementById('postMascotBubble');
  if (postMascot && postMascotBtn && postMascotBubble) {
    const nextPostMainZh = createBlendedDeck(QUOTES, hitokotoBuf);
    const nextPostHiddenZh = createQuoteDeck(HIDDEN_QUOTES);
    const nextPostMainEn = createQuoteDeck(QUOTES_EN);
    const nextPostHiddenEn = createQuoteDeck(HIDDEN_QUOTES_EN);
    const pickPostMain = () => (isEn() ? nextPostMainEn() : nextPostMainZh());
    const pickPostHidden = () => (isEn() ? nextPostHiddenEn() : nextPostHiddenZh());
    const pmText = document.getElementById('postMascotText');
    const pmSrc = document.getElementById('postMascotSrc');
    const pmSeal = document.getElementById('postMascotSeal');
    const postMascotCtrl = createLivingMascot(postMascotBtn.querySelector('.mascot-svg'));
    let curPostQuote = pickPostMain();
    let hideBubbleTimer = null;

    function showPostBubble(q) {
      curPostQuote = q;
      if (pmText) pmText.textContent = q.text;
      if (pmSrc) pmSrc.textContent = `—— ${q.source}`;
      if (pmSeal) {
        pmSeal.textContent = stampFor(q);
        pmSeal.classList.toggle('is-hidden-egg', q.type === 'hidden' || Boolean(q.highlightSeal));
      }
      postMascotBubble.hidden = false;
      requestAnimationFrame(() => postMascotBubble.classList.add('open'));
      clearTimeout(hideBubbleTimer);
      hideBubbleTimer = setTimeout(() => {
        postMascotBubble.classList.remove('open');
        setTimeout(() => {
          if (!postMascotBubble.classList.contains('open')) postMascotBubble.hidden = true;
        }, 260);
      }, 4600);
    }

    postMascotBubble.addEventListener('mouseenter', () => clearTimeout(hideBubbleTimer));
    postMascotBubble.addEventListener('click', () => {
      playTick(1350);
      navigator.clipboard?.writeText(`${curPostQuote.text} —— ${curPostQuote.source}`);
      postMascotCtrl.flashStar();
      showToast(isEn() ? 'Copied to clipboard' : '已复制这句话');
    });

    function triggerPost(isLong) {
      const cnt = bumpGlobalClicks();
      if (postMascotCtrl.isSleeping() && !isLong) {
        postMascotCtrl.wakeUp();
        showPostBubble(isEn()
          ? { type: 'self', text: 'Still reading late at night? I will keep you company…', source: '@gosleeper' }
          : { type: 'self', text: '嗯？这么晚还没睡呀，我陪你继续看…', source: '@gosleeper' });
        playMascotBoing(false);
        pulseMarginBranches(postMascotBtn, false);
        return;
      }
      const milestone = cnt % 10 === 0 && !isLong;
      if (milestone) {
        const q = runMilestoneSurprise({
          cnt,
          mascotCtrl: postMascotCtrl,
          anchorEl: postMascotBtn,
          tileEl: null,
          allowPageFx: false,
          nextMain: pickPostMain,
          nextHidden: pickPostHidden
        });
        showPostBubble(q);
        return;
      }
      const dizzy = postMascotCtrl.react({ milestone: false, hiddenEgg: isLong });
      const q = isLong
        ? pickPostHidden()
        : dizzy
          ? (isEn()
              ? { type: 'self', text: 'Whoa, easy — back to the article for a bit…', source: '@gosleeper' }
              : { type: 'self', text: '别连戳啦，先专心看文章吧…', source: '@gosleeper' })
          : pickPostMain();
      showPostBubble(q);
      pulseMarginBranches(postMascotBtn, isLong);
      playMascotBoing(isLong);
    }

    wirePressAndHold(postMascotBtn, {
      onHoldStart: () => postMascotCtrl.setCharging(true),
      onShortTap: () => { postMascotCtrl.setCharging(false); triggerPost(false); },
      onLongRelease: () => { postMascotCtrl.setCharging(false); triggerPost(true); },
      onCancel: () => postMascotCtrl.setCharging(false)
    });
  }

  // Category Tabs & Magnetic Writing Highlight
  let resyncCatGlider = null;
  const catTabs = document.getElementById('catTabs');
  const catGlider = document.getElementById('catGlider');
  const writingList = document.getElementById('writingList');
  const writingHighlight = document.getElementById('writingHighlight');
  const writingCountEl = document.getElementById('writingCount');

  if (writingList && writingHighlight) {
    const sy = { v: 0, vel: 0 }, sh = { v: 46, vel: 0 }, so = { v: 0, vel: 0 };
    let ty = 0, th = 46, to = 0, raf = null;

    function tickHighlight() {
      const a = stepSpring(sy, ty, 380, 30);
      const b = stepSpring(sh, th, 380, 30);
      const c = stepSpring(so, to, 340, 28);
      writingHighlight.style.transform = `translateY(${sy.v.toFixed(2)}px)`;
      writingHighlight.style.height = `${sh.v.toFixed(2)}px`;
      writingHighlight.style.opacity = so.v.toFixed(3);
      if (a || b || c) raf = requestAnimationFrame(tickHighlight);
      else raf = null;
    }
    function ensureRaf() { if (!raf) raf = requestAnimationFrame(tickHighlight); }

    const rows = Array.from(writingList.querySelectorAll('.writing-row'));
    rows.forEach(row => {
      row.addEventListener('mouseenter', () => {
        rows.forEach(r => r.classList.toggle('is-hovered', r === row));
        if (to === 0) {
          sy.v = row.offsetTop;
          sh.v = row.offsetHeight;
        }
        ty = row.offsetTop;
        th = row.offsetHeight;
        to = 1;
        ensureRaf();
      });
      row.addEventListener('click', () => playTick(1100));
    });
    writingList.addEventListener('mouseleave', () => {
      rows.forEach(r => r.classList.remove('is-hovered'));
      to = 0;
      ensureRaf();
    });

    if (catTabs && catGlider) {
      const gamesPanel = document.getElementById('gamesPanel');
      const syncGlider = (btn) => {
        if (!btn) return;
        catGlider.style.width = btn.offsetWidth + 'px';
        catGlider.style.height = btn.offsetHeight + 'px';
        catGlider.style.transform = `translate3d(${btn.offsetLeft}px, ${btn.offsetTop}px, 0)`;
      };
      const activateCat = (cat, withSound = false) => {
        const targetBtn = catTabs.querySelector(`.cat-tab[data-cat="${cat}"]`) || catTabs.querySelector('.cat-tab[data-cat="全部"]');
        if (!targetBtn) return;
        const activeCat = targetBtn.dataset.cat;
        if (withSound) playTick(1350);
        catTabs.querySelectorAll('.cat-tab').forEach(b => b.classList.toggle('active', b === targetBtn));
        syncGlider(targetBtn);
        if (activeCat === '游戏' && gamesPanel) {
          writingList.hidden = true;
          gamesPanel.hidden = false;
          if (writingCountEl) writingCountEl.textContent = String(gamesPanel.querySelectorAll('.game-card').length);
        } else {
          writingList.hidden = false;
          if (gamesPanel) gamesPanel.hidden = true;
          let shown = 0;
          rows.forEach(row => {
            const match = activeCat === '全部' || row.dataset.category === activeCat;
            row.hidden = !match;
            if (match) shown++;
          });
          if (writingCountEl) writingCountEl.textContent = String(shown);
        }
        to = 0;
        ensureRaf();
      };
      resyncCatGlider = () => syncGlider(catTabs.querySelector('.cat-tab.active'));
      resyncCatGlider();
      catTabs.querySelectorAll('.cat-tab').forEach(btn => {
        btn.addEventListener('click', () => activateCat(btn.dataset.cat, true));
      });
      const applyHashTab = () => {
        if (location.hash === '#games' || new URLSearchParams(location.search).get('tab') === 'games') {
          activateCat('游戏', false);
          document.getElementById('writing')?.scrollIntoView({ behavior: 'auto' });
        }
      };
      applyHashTab();
      window.addEventListener('hashchange', applyHashTab);
      window.addEventListener('resize', () => resyncCatGlider?.());
    }
  }

  // ========================================
  // 6C. DYNAMIC PROJECT HEAT & LIVE GITHUB HYDRATION
  // ========================================
  function computeProjectHeat(p, nowMs = Date.now()) {
    const ref = p.pushedAt || (p.year ? `${p.year}-01-01T00:00:00Z` : '');
    const ts = ref ? Date.parse(ref) : NaN;
    const daysAgo = Number.isFinite(ts) ? Math.max(0, (nowMs - ts) / 86400000) : 365;
    const recency = 100 * Math.exp(-daysAgo / 35);
    const community = Math.min(35, (Number(p.stars) || 0) * 8 + (Number(p.forks) || 0) * 5);
    const releaseBonus = p.latestRelease ? 12 : 0;
    const boost = Number(p.heatBoost) || 0;
    return Math.round((recency + community + releaseBonus + boost) * 10) / 10;
  }

  function formatRelActivity(p, en) {
    const ts = p.pushedAt ? Date.parse(p.pushedAt) : NaN;
    if (!Number.isFinite(ts)) return String(p.year || '');
    const days = Math.max(0, Math.floor((Date.now() - ts) / 86400000));
    if (days <= 1) return en ? 'Active today' : '今日活跃';
    if (days < 30) return en ? `${days}d ago` : `${days} 天前`;
    const months = Math.floor(days / 30);
    if (months < 12) return en ? `${months}mo ago` : `${months} 个月前`;
    return String(p.year || `${Math.floor(months / 12)}y ago`);
  }

  function renderDynamicProjects() {
    const miniProjList = document.getElementById('miniProjList');
    const projCards = document.getElementById('projCards');
    const projectsCount = document.getElementById('projectsCount');
    const bentoProjHint = document.getElementById('bentoProjHint');
    if (!miniProjList && !projCards) return;

    const en = isEn();
    const maxVisible = Math.max(1, Number(PROJECTS_CONFIG.maxVisible) || 4);
    const maxBento = Math.max(1, Number(PROJECTS_CONFIG.maxBento) || 4);
    const nowMs = Date.now();
    const sorted = PROJECTS
      .map(p => ({ ...p, heatScore: computeProjectHeat(p, nowMs) }))
      .sort((a, b) => (b.heatScore - a.heatScore) || String(b.pushedAt || '').localeCompare(String(a.pushedAt || '')))
      .slice(0, maxVisible);
    PROJECTS = sorted;

    if (projectsCount) projectsCount.textContent = String(sorted.length);
    if (bentoProjHint) {
      bentoProjHint.textContent = en ? `${sorted.length} · by activity` : `${sorted.length} 个项目 · 按热度`;
    }

    if (miniProjList) {
      miniProjList.innerHTML = sorted.slice(0, maxBento).map((p, idx) => {
        const name = en ? (p.nameEn || p.name) : p.name;
        const badge = p.latestRelease || formatRelActivity(p, en);
        return `<a class="mini-proj-item ${idx === 0 ? 'is-hot' : ''}" href="${esc(p.url)}" target="_blank" rel="noopener"><span class="mini-proj-name">${idx === 0 ? '<span class="pulse-dot" aria-hidden="true"></span>' : ''}<span>${esc(name)}</span></span><span class="mini-proj-right">${idx === 0 ? `<span class="mini-proj-badge">${esc(badge)}</span>` : `<span>${esc(badge)}</span>`}<span class="mini-proj-arrow">${ICONS.arrowUpRight}</span></span></a>`;
      }).join('');
    }

    if (projCards) {
      projCards.innerHTML = sorted.map((p, idx) => {
        const name = en ? (p.nameEn || p.name) : p.name;
        const desc = en ? (p.descEn || p.desc) : p.desc;
        const tech = en ? (p.techEn || p.tech) : p.tech;
        const act = formatRelActivity(p, en);
        if (idx === 0) {
          const starsHtml = Number(p.stars) > 0 ? `<span class="proj-stat-text">★ ${Number(p.stars)}</span>` : '';
          const dlLabel = en ? `Download ${p.latestRelease || 'Latest'}` : `下载 ${p.latestRelease || '最新版'}`;
          const repoLabel = 'GitHub';
          return `<article class="proj-card proj-card-featured">
            <div class="proj-featured-kicker">
              <span class="proj-hot-pill"><span class="pulse-dot" aria-hidden="true"></span><span>${en ? 'Active Build' : '主力迭代'}</span></span>
              ${p.latestRelease ? `<span class="proj-ver-pill">${esc(p.latestRelease)}</span>` : ''}
              <span class="proj-stat-text">${esc(act)}</span>
              ${starsHtml}
            </div>
            <div class="proj-card-top"><h3><a class="proj-featured-title-link" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(name)}</a></h3><span class="proj-card-year">${esc(p.year || '')}</span></div>
            <p>${esc(desc)}</p>
            <div class="proj-featured-foot">
              <code>${esc(tech)}</code>
              <div class="proj-featured-actions">
                ${p.releaseUrl ? `<a class="proj-cta-primary" href="${esc(p.releaseUrl)}" target="_blank" rel="noopener"><span>${esc(dlLabel)}</span> ${ICONS.arrowUpRight}</a>` : ''}
                <a class="proj-cta-ghost" href="${esc(p.url)}" target="_blank" rel="noopener"><span>${esc(repoLabel)}</span> ${ICONS.arrowUpRight}</a>
              </div>
            </div>
          </article>`;
        }
        const metaParts = [
          p.latestRelease ? esc(p.latestRelease) : '',
          Number(p.stars) > 0 ? `★ ${Number(p.stars)}` : ''
        ].filter(Boolean);
        return `<a class="proj-card" href="${esc(p.url)}" target="_blank" rel="noopener">
          <div class="proj-card-top"><h3>${esc(name)}</h3><span class="proj-card-year">${esc(act)} ${ICONS.arrowUpRight}</span></div>
          <p>${esc(desc)}</p>
          <div class="proj-card-foot"><code>${esc(tech)}</code>${metaParts.length ? `<span class="proj-card-meta">${metaParts.join(' · ')}</span>` : ''}</div>
        </a>`;
      }).join('');
    }
  }

  function applyGitHubReposSnapshot(repos) {
    if (!Array.isArray(repos)) return;
    const excludes = new Set((PROJECTS_CONFIG.excludeRepos || ['gosleeper', 'gosleeper.github.io']).map(r => String(r).toLowerCase()));
    const active = repos.filter(r =>
      r && !r.private && !r.fork && !r.archived &&
      !excludes.has(String(r.name || '').toLowerCase()) &&
      !excludes.has(String(r.full_name || '').toLowerCase())
    );
    if (!active.length) return;

    const prevMap = new Map();
    PROJECTS.forEach(item => {
      if (item.repo) prevMap.set(String(item.repo).toLowerCase(), item);
    });

    const rebuilt = active.map(r => {
      const fullLower = String(r.full_name || '').toLowerCase();
      const prev = prevMap.get(fullLower) || {};
      const ov = PROJECTS_OVERRIDES[fullLower] || {};
      const pushedYear = r.pushed_at ? String(new Date(r.pushed_at).getUTCFullYear()) : '';
      const topics = Array.isArray(r.topics) ? r.topics.slice(0, 2) : [];
      const defaultTech = [r.language, ...topics, '开源项目'].filter(Boolean).join(' · ') || 'Open Source';
      const defaultTechEn = [r.language, ...topics, 'Open Source'].filter(Boolean).join(' · ') || 'Open Source';
      const webHome = r.homepage && !/^https?:\/\/github\.com\//i.test(r.homepage) ? r.homepage : '';
      return {
        repo: r.full_name,
        name: ov.name || prev.name || r.name,
        nameEn: ov.nameEn || ov.name || prev.nameEn || prev.name || r.name,
        tech: ov.tech || prev.tech || defaultTech,
        techEn: ov.techEn || ov.tech || prev.techEn || prev.tech || defaultTechEn,
        language: r.language || prev.language || '',
        year: pushedYear || prev.year || String(new Date().getFullYear()),
        pushedAt: r.pushed_at || prev.pushedAt || '',
        stars: Number(r.stargazers_count) || 0,
        forks: Number(r.forks_count) || 0,
        ...(prev.latestRelease ? { latestRelease: prev.latestRelease, releaseUrl: prev.releaseUrl } : {}),
        desc: ov.desc || prev.desc || r.description || `${r.name} 开源项目。`,
        descEn: ov.descEn || prev.descEn || r.description || `Open-source project ${r.name}.`,
        url: ov.url || webHome || r.html_url,
        repoUrl: r.html_url,
        ...(ov.heatBoost ? { heatBoost: Number(ov.heatBoost) } : {})
      };
    });

    PROJECTS = rebuilt;
    SITE_PULSE = {
      ...(SITE_PULSE || {}),
      publicRepos: rebuilt.length,
      totalStars: rebuilt.reduce((s, p) => s + (Number(p.stars) || 0), 0),
      activeProject: rebuilt[0] || null
    };
    renderDynamicProjects();
    syncBeijingStatus();
  }

  async function hydrateProjectsFromGitHub() {
    if (!document.getElementById('miniProjList') && !document.getElementById('projCards')) return;
    const CACHE_KEY = 'craft_gh_projects_v1';
    const TTL_MS = 30 * 60 * 1000;
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.repos) && Date.now() - (cached.ts || 0) < TTL_MS) {
        applyGitHubReposSnapshot(cached.repos);
        return;
      }
    } catch (_) {}

    const user = PROJECTS_CONFIG.githubUser || 'gosleeper';
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;
    try {
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=pushed&direction=desc&per_page=30&type=owner`, {
        headers: { 'Accept': 'application/vnd.github+json' },
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res.ok) return;
      const repos = await res.json();
      if (!Array.isArray(repos)) return;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), repos }));
      } catch (_) {}
      applyGitHubReposSnapshot(repos);
    } catch (_) {
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  hydrateProjectsFromGitHub();

  // ========================================
  // 7. ARTICLE READER INTERACTIONS
  // ========================================
  const savedProse = localStorage.getItem('craft_prose') === 'serif' ? 'serif' : 'sans';
  document.documentElement.dataset.prose = savedProse;

  const readerSticky = document.getElementById('readerSticky');
  const readerProse = document.getElementById('readerProse');
  const articleH1 = document.getElementById('articleH1');
  const progressRing = document.getElementById('progressRing');
  const proseFontBtn = document.getElementById('proseFontBtn');
  const outlineBtn = document.getElementById('outlineBtn');
  const outlinePopover = document.getElementById('outlinePopover');

  function syncProseBtnLabel() {
    if (!proseFontBtn) return;
    const isSerif = document.documentElement.dataset.prose === 'serif';
    proseFontBtn.textContent = isSerif ? (isEn() ? 'Serif' : '衬线') : (isEn() ? 'Sans' : '无衬线');
    proseFontBtn.classList.toggle('active', isSerif);
  }

  if (proseFontBtn) {
    syncProseBtnLabel();
    proseFontBtn.addEventListener('click', () => {
      playTick(1280);
      const nextFont = document.documentElement.dataset.prose === 'serif' ? 'sans' : 'serif';
      document.documentElement.dataset.prose = nextFont;
      localStorage.setItem('craft_prose', nextFont);
      syncProseBtnLabel();
    });
  }

  if (readerProse) {
    readerProse.querySelectorAll('pre').forEach(pre => {
      const frame = document.createElement('div');
      frame.className = 'code-frame';
      frame.innerHTML = `<div class="code-bar"><div class="code-dots"><span></span><span></span><span></span></div><button type="button" class="copy-code">${ICONS.copy}<span data-zh="复制" data-en="Copy">${isEn() ? 'Copy' : '复制'}</span></button></div>`;
      pre.parentNode.insertBefore(frame, pre);
      frame.appendChild(pre);
      const btn = frame.querySelector('.copy-code');
      btn.addEventListener('click', () => {
        playTick(1480);
        navigator.clipboard?.writeText(pre.innerText);
        btn.innerHTML = `${ICONS.check}<span>${isEn() ? 'Copied' : '已复制'}</span>`;
        setTimeout(() => { btn.innerHTML = `${ICONS.copy}<span data-zh="复制" data-en="Copy">${isEn() ? 'Copy' : '复制'}</span>`; }, 1400);
      });
    });
  }

  if (outlineBtn && outlinePopover) {
    outlineBtn.addEventListener('click', e => {
      e.stopPropagation();
      playTick(1220);
      outlinePopover.hidden = !outlinePopover.hidden;
      outlineBtn.classList.toggle('active', !outlinePopover.hidden);
    });
    outlinePopover.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        playTick(1350);
        outlinePopover.hidden = true;
        outlineBtn.classList.remove('active');
      });
    });
    document.addEventListener('click', e => {
      if (!outlinePopover.hidden && !outlinePopover.contains(e.target) && e.target !== outlineBtn) {
        outlinePopover.hidden = true;
        outlineBtn.classList.remove('active');
      }
    });
  }

  function initGiscus() {
    const mount = document.getElementById('giscusMount');
    if (!mount) return;

    const attrMap = {
      repo: 'data-repo',
      repoId: 'data-repo-id',
      category: 'data-category',
      categoryId: 'data-category-id',
      mapping: 'data-mapping',
      strict: 'data-strict',
      reactionsEnabled: 'data-reactions-enabled',
      emitMetadata: 'data-emit-metadata',
      inputPosition: 'data-input-position',
      lang: 'data-lang'
    };

    const initialTheme = document.documentElement.dataset.theme || 'light';
    const initialLang = isEn() ? 'en' : 'zh-CN';
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    Object.entries(attrMap).forEach(([key, attr]) => {
      if (mount.dataset[key] !== undefined) {
        script.setAttribute(attr, mount.dataset[key]);
      }
    });
    script.setAttribute('data-theme', getGiscusTheme(initialTheme));
    script.setAttribute('data-lang', initialLang);
    script.addEventListener('error', () => {
      mount.classList.add('is-loaded');
    });
    mount.appendChild(script);

    let loaded = false;
    window.addEventListener('message', event => {
      if (event.origin !== 'https://giscus.app') return;
      if (typeof event.data !== 'object' || !event.data || !event.data.giscus) return;
      if (!loaded) {
        loaded = true;
        mount.classList.add('is-loaded');
        const curTheme = document.documentElement.dataset.theme || 'light';
        if (curTheme !== initialTheme) syncGiscusTheme(curTheme);
        const curLang = isEn() ? 'en' : 'zh-CN';
        if (curLang !== initialLang) syncGiscusLang(state.lang);
      }
    });
  }
  initGiscus();

  if (readerSticky || progressRing) {
    const circ = 2 * Math.PI * 8;
    const syncReaderScroll = () => {
      if (articleH1 && readerSticky) {
        const rect = articleH1.getBoundingClientRect();
        readerSticky.classList.toggle('scrolled', rect.bottom < 72);
      }
      if (progressRing) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
        progressRing.style.strokeDashoffset = String((circ * (1 - ratio)).toFixed(2));
      }
    };
    window.addEventListener('scroll', syncReaderScroll, { passive: true });
    syncReaderScroll();
  }

  // ========================================
  // 8. BOTTOM DOCK MAGNIFICATION
  // ========================================
  if (dock) {
    dock.querySelectorAll('a.dock-item').forEach(link => {
      link.addEventListener('pointerdown', () => playTick(1180));
    });
    const dockItems = Array.from(dock.querySelectorAll('.dock-item'));
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (finePointer) {
      dock.addEventListener('mousemove', e => {
        if (window.innerWidth <= 680) return;
        dockItems.forEach(item => {
          const rect = item.getBoundingClientRect();
          const center = rect.left + rect.width / 2;
          const dist = Math.abs(e.clientX - center);
          const influence = Math.max(0, 1 - dist / 110);
          const eased = Math.cos((1 - influence) * Math.PI * 0.5);
          const size = 40 + eased * 15;
          const lift = eased * -6;
          item.style.width = size.toFixed(1) + 'px';
          item.style.height = size.toFixed(1) + 'px';
          item.style.transform = `translateY(${lift.toFixed(1)}px)`;
        });
      });
      dock.addEventListener('mouseleave', () => {
        dockItems.forEach(item => {
          item.style.width = '';
          item.style.height = '';
          item.style.transform = '';
        });
      });
    }
  }

  // ========================================
  // 9. RAYCAST / LINEAR COMMAND PALETTE (⌘K)
  // ========================================
  let cachedPosts = null;
  let searchPromise = null;
  let currentCmdItems = [];

  async function ensureSearchPosts() {
    if (cachedPosts) return cachedPosts;
    if (searchPromise) return searchPromise;
    searchPromise = (async () => {
      try {
        const res = await fetch('/search.json');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            cachedPosts = data;
            return cachedPosts;
          }
        }
      } catch (_) {}
      searchPromise = null;
      return shortNotes;
    })();
    return searchPromise;
  }
  setTimeout(() => { ensureSearchPosts(); }, 100);

  function buildCmdItems(q, postsList) {
    const query = q.trim().toLowerCase();
    const en = isEn();
    const gAct = en ? 'Quick Actions' : '快捷操作';
    const gSea = en ? 'Seasons' : '岁时跳跃';
    const gPost = en ? 'Posts' : '文章';
    const gProj = en ? 'Projects' : '项目';
    const actions = [
      { group: gAct, title: en ? 'Switch to Chinese (中文)' : 'Switch to English (英文)', search: 'lang language english chinese 语言 英文 中文', right: 'LANG', icon: ICONS.spark, run: () => toggleLang() },
      { group: gAct, title: en ? 'Back to Lock Screen' : '回到锁屏封面', right: 'LOCK', icon: ICONS.spark, run: () => engageLockScreen() },
      ...(pageType === 'post' && document.getElementById('comments') ? [{ group: gAct, title: en ? 'Jump to Likes & Comments' : '跳到点赞与评论区', right: 'COMMENTS', icon: ICONS.doc, run: () => document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' }) }] : []),
      { group: gAct, title: en ? 'Next Season · Regrow (R)' : '下一季 · 重画枝丫 (R)', right: 'SEASON', icon: ICONS.branch, run: () => advanceSeason(true) },
      { group: gAct, title: en ? 'Clear Margin Branches' : '清空页边枝丫', right: 'CLEAR', icon: ICONS.spark, run: () => clearBranches() },
      { group: gAct, title: state.seasonAuto ? (en ? 'Pause Seasonal Flow' : '暂停四季自动流转') : (en ? 'Resume Seasonal Flow' : '开启四季自动流转'), right: 'FLOW', icon: ICONS.spark, run: () => toggleSeasonAuto() },
      { group: gAct, title: document.documentElement.dataset.theme === 'dark' ? (en ? 'Switch to Light Paper' : '切换为浅色纸感模式') : (en ? 'Switch to Dark Room' : '切换为深色暗房模式'), right: 'THEME', icon: ICONS.spark, run: () => dockTheme?.click() },
      { group: gAct, title: state.sound ? (en ? 'Mute Interaction Sounds' : '关闭微交互音效') : (en ? 'Enable Interaction Sounds' : '开启微交互音效'), right: 'AUDIO', icon: ICONS.spark, run: () => dockSound?.click() },
      {
        group: gAct,
        title: en ? 'Read a Random Post' : '随机读一篇文章',
        right: 'RANDOM',
        icon: ICONS.doc,
        run: () => {
          if (postsList.length) {
            const p = postsList[Math.floor(Math.random() * postsList.length)];
            window.location.href = p.url;
          }
        }
      },
      { group: gAct, title: en ? `Copy Email (${EMAIL})` : `复制邮箱地址 (${EMAIL})`, right: 'COPY', icon: ICONS.copy, run: () => { navigator.clipboard?.writeText(EMAIL); showToast((en ? 'Copied email: ' : '已复制邮箱：') + EMAIL); } },
      ...SEASONS.map((s, idx) => ({
        group: gSea,
        title: en ? `Jump to ${s.nameEn}` : `切到 ${s.name}`,
        search: `${s.name} ${s.nameEn} 春 夏 秋 冬 季节 spring summer autumn winter season`.toLowerCase(),
        right: `0${idx + 1}`,
        icon: ICONS.branch,
        run: () => jumpToSeason(idx, true)
      }))
    ];
    const postItems = postsList.map(p => ({
      group: gPost,
      title: en ? (p.titleEn || p.title) : p.title,
      search: `${p.title} ${p.titleEn || ''} ${p.category || ''} ${p.categoryEn || ''} ${p.tag || p.rawTag || ''} ${p.excerpt || p.plainText || ''} ${p.excerptEn || ''}`.toLowerCase(),
      right: p.date,
      icon: ICONS.doc,
      run: () => { window.location.href = p.url; }
    }));
    const projItems = PROJECTS.map(p => ({
      group: gProj,
      title: `${en ? (p.nameEn || p.name) : p.name} — ${en ? (p.techEn || p.tech) : p.tech}`,
      search: `${p.name} ${p.nameEn || ''} ${p.tech} ${p.techEn || ''} ${p.desc} ${p.descEn || ''}`.toLowerCase(),
      right: p.year + ' ↗',
      icon: ICONS.arrowUpRight,
      run: () => window.open(p.url, '_blank', 'noopener')
    }));

    const all = [...postItems, ...projItems, ...actions];
    if (!query) return [...actions.slice(0, 4), ...postItems.slice(0, 5), ...projItems];
    return all.filter(it => (it.search || it.title.toLowerCase()).includes(query));
  }

  function renderCmdList(postsList) {
    if (!cmdList || !cmdInput) return;
    currentCmdItems = buildCmdItems(cmdInput.value, postsList || []);
    if (state.cmdIdx >= currentCmdItems.length) state.cmdIdx = 0;
    if (!currentCmdItems.length) {
      cmdList.innerHTML = `<div class="cmd-group-label" style="padding:18px 12px;text-align:center">${isEn() ? 'No matching posts or commands' : '没有找到匹配的文章或指令'}</div>`;
      return;
    }
    let html = '';
    let lastGroup = '';
    currentCmdItems.forEach((item, i) => {
      if (item.group !== lastGroup) {
        html += `<div class="cmd-group-label">${esc(item.group)}</div>`;
        lastGroup = item.group;
      }
      html += `
        <button type="button" class="cmd-option ${i === state.cmdIdx ? 'selected' : ''}" data-cmd-idx="${i}">
          <span class="cmd-opt-left">${item.icon}<span class="cmd-opt-title">${esc(item.title)}</span></span>
          <span class="cmd-opt-right">${esc(item.right)}</span>
        </button>
      `;
    });
    cmdList.innerHTML = html;
    cmdList.querySelectorAll('[data-cmd-idx]').forEach(btn => {
      btn.addEventListener('mouseenter', () => {
        state.cmdIdx = Number(btn.dataset.cmdIdx);
        cmdList.querySelectorAll('.cmd-option').forEach((b, k) => b.classList.toggle('selected', k === state.cmdIdx));
      });
      btn.addEventListener('click', () => runCmdIdx(Number(btn.dataset.cmdIdx)));
    });
  }

  function runCmdIdx(idx) {
    const item = currentCmdItems[idx];
    if (!item) return;
    playTick(1400);
    closeCmd();
    item.run();
  }

  async function openCmd() {
    if (!cmdBackdrop || !cmdInput) return;
    state.cmdOpen = true;
    state.cmdIdx = 0;
    cmdInput.value = '';
    cmdBackdrop.classList.add('open');
    cmdBackdrop.setAttribute('aria-hidden', 'false');
    renderCmdList(cachedPosts || shortNotes);
    setTimeout(() => cmdInput.focus(), 40);
    if (!cachedPosts) {
      const postsList = await ensureSearchPosts();
      if (state.cmdOpen) renderCmdList(postsList);
    }
  }

  function closeCmd() {
    if (!cmdBackdrop) return;
    state.cmdOpen = false;
    cmdBackdrop.classList.remove('open');
    cmdBackdrop.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('dockCmd')?.addEventListener('click', () => {
    playTick(1300);
    openCmd();
  });
  document.getElementById('cmdCloseBtn')?.addEventListener('click', closeCmd);
  cmdBackdrop?.addEventListener('click', e => {
    if (e.target === cmdBackdrop) closeCmd();
  });
  cmdInput?.addEventListener('input', () => {
    state.cmdIdx = 0;
    renderCmdList(cachedPosts || shortNotes);
  });

  document.addEventListener('keydown', e => {
    if (isLocked()) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        unlockBlog(() => openCmd());
      } else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        unlockBlog();
      }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      playTick(1300);
      state.cmdOpen ? closeCmd() : openCmd();
      return;
    }
    if (state.cmdOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeCmd(); }
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (currentCmdItems.length) {
          state.cmdIdx = (state.cmdIdx + 1) % currentCmdItems.length;
          renderCmdList(cachedPosts || shortNotes);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentCmdItems.length) {
          state.cmdIdx = (state.cmdIdx - 1 + currentCmdItems.length) % currentCmdItems.length;
          renderCmdList(cachedPosts || shortNotes);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        runCmdIdx(state.cmdIdx);
      }
      return;
    }
    if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      openCmd();
    } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault();
      playTick(1250);
      advanceSeason(true);
    } else if (e.key === 'Escape' && pageType === 'post') {
      window.location.href = '/';
    }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      regrowBranches(false);
      syncSeasonUI(true);
    }, 240);
  });

  // ========================================
  // 10. BILINGUAL SWITCH (ZH <-> EN)
  // ========================================
  function applyLang(lang, announce = false) {
    state.lang = lang === 'en' ? 'en' : 'zh';
    const en = isEn();
    document.documentElement.dataset.lang = state.lang;
    document.documentElement.lang = en ? 'en' : 'zh-CN';
    try {
      localStorage.setItem('craft_lang', state.lang);
    } catch (_) {}

    document.querySelectorAll('[data-zh][data-en]').forEach(el => {
      el.textContent = en ? el.dataset.en : el.dataset.zh;
    });
    document.querySelectorAll('[data-zh-html][data-en-html]').forEach(el => {
      el.innerHTML = en ? el.dataset.enHtml : el.dataset.zhHtml;
    });
    document.querySelectorAll('[data-zh-placeholder][data-en-placeholder]').forEach(el => {
      el.setAttribute('placeholder', en ? el.dataset.enPlaceholder : el.dataset.zhPlaceholder);
    });
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
      btn.textContent = en ? '中文' : 'EN';
      btn.setAttribute('aria-label', en ? '切换到中文' : 'Switch to English');
    });

    if (dockCmdTip) dockCmdTip.textContent = en ? `Command ${shortcutLabel}` : `命令盘 ${shortcutLabel}`;
    syncFlowBtn();
    syncSeasonUI(true);
    syncBeijingStatus();
    if (themeTip) {
      const dark = document.documentElement.dataset.theme === 'dark';
      themeTip.textContent = dark ? (en ? 'Light Paper' : '浅色纸感') : (en ? 'Dark Room' : '深色模式');
    }
    if (soundTip) soundTip.textContent = state.sound ? (en ? 'Sound: On' : '音效：开') : (en ? 'Sound: Off' : '音效：关');
    if (typeof rerenderStack === 'function') rerenderStack();
    if (typeof renderDynamicProjects === 'function') renderDynamicProjects();
    if (typeof refreshHomeSlipLang === 'function' && announce) refreshHomeSlipLang();
    if (typeof resyncCatGlider === 'function') requestAnimationFrame(resyncCatGlider);
    syncProseBtnLabel();
    syncGiscusLang(state.lang);
    if (state.cmdOpen) renderCmdList(cachedPosts || shortNotes);
    window.dispatchEvent(new CustomEvent('atelier:langchange', { detail: { lang: state.lang } }));
    if (announce) showToast(en ? 'Switched to English' : '已切换为中文');
  }

  function toggleLang() {
    playTick(1320);
    applyLang(isEn() ? 'zh' : 'en', true);
  }

  document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
    btn.addEventListener('click', toggleLang);
  });

  document.querySelectorAll('.game-copy-prompt').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.dataset.copyPrompt || '';
      if (!prompt) return;
      navigator.clipboard?.writeText(prompt);
      playTick(1350);
      showToast(isEn() ? 'Prompt copied' : '已复制提示词');
    });
  });

  if (state.lang === 'en') {
    applyLang('en', false);
    if (typeof refreshHomeSlipLang === 'function') refreshHomeSlipLang();
  }

  syncReadingQuiet();
  regrowBranches(false);
})();
