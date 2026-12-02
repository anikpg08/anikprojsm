/*!
 * Animated ASCII Portrait — NOIR edition
 * ----------------------------------------------------------------------------
 * The person is cut out with a mask (images/portrait-mask.png) and drawn in
 * crisp, vivid characters (0 O o = - .) on a black background, with only a
 * faint grey "ghost" of the original background. Face, scarf and dress keep
 * their exact shape from the photo.
 * ----------------------------------------------------------------------------
 * Vanilla JavaScript (no libraries). Works as a static site: open index.html
 * through a local server or publish the folder on GitHub Pages.
 *
 * How it works, in short:
 *   1. The photograph (with its background) is fitted to the screen. Only
 *      the edges are trimmed to the screen's shape, keeping the face in
 *      view, so it is never stretched.
 *   2. The picture is divided into a fine grid of tiny cells. Every cell
 *      becomes one ASCII character: its brightness chooses the character
 *      (sparse → dense) and the cell's ORIGINAL colour is used to draw it.
 *   3. The still portrait is rendered once to an off-screen canvas. Each
 *      animation frame copies that image and adds lightweight effects on top:
 *      a shimmer band, gentle colour wash, sparkles and twinkles (never on
 *      the face), and natural eye blinks drawn exactly over the eye cells.
 *   4. Music is handled separately so audio and animation never affect
 *      each other.
 *
 * Handy URL options:
 *   ?calibrate  – click the eyes on a new photo to get the settings below
 *   ?debug      – outlines the eye and face areas on the portrait
 * Keyboard: press "B" to trigger a blink (useful when testing).
 * ----------------------------------------------------------------------------
 */
(() => {
  'use strict';

  /* ==========================================================================
   * 1. CONFIGURATION
   * ======================================================================== */
  const CONFIG = {
    image: {
      src: './images/portrait.jpg',
      // Cut-out of the person (white = person, black = background). Made from
      // the photo; if it is missing, the whole photo is drawn instead.
      mask: './images/portrait-mask.png',
      // Used ONLY when index.html is opened directly from disk (file://) and
      // the browser refuses to let JavaScript read the photo's pixels.
      embeddedScript: './images/portrait-embedded.js',
    },

    // Eye centres in the ORIGINAL photograph, as fractions of its width/height.
    // Measured on the supplied photo (1013 × 529 px): left eye ≈ (487, 173.5),
    // right eye ≈ (538, 170.5). Re-measure with index.html?calibrate if the
    // photo is replaced.
    eyes: {
      left: { x: 0.4808, y: 0.3280 },  // eye on the LEFT side of the picture
      right: { x: 0.5311, y: 0.3223 }, // eye on the RIGHT side of the picture
      width: 0.34,   // visible eye opening width,  × distance between the eyes
      height: 0.14,  // visible eye opening height, × distance between the eyes
    },

    // How the photograph (including its background) fills the screen:
    //   'cover'   – fills the whole screen. Edges of the photo are trimmed to
    //               match the screen shape, always keeping the face in view.
    //   'contain' – shows the entire photo, centred, with a small margin.
    // Either way the photo is only trimmed, never stretched or squashed.
    fit: 'cover',
    focusY: 0.34,          // 'cover': where the eyes sit vertically (0 = top, 1 = bottom)
    // Close-up framing like the reference: how much of the photo's height is
    // shown, in multiples of the distance between the eyes (smaller = closer).
    // Set to 0 to show the whole photo.
    closeUp: 7,
    // Optional: use only part of the photo, as fractions { x, y, w, h }.
    crop: null,

    grid: {
      targetCellPx: 2.6,   // on-screen width of one character in CSS px (smallest: maximum picture detail)
      minCols: 140,        // never fewer columns (keeps the face detailed on phones)
      maxCols: 1000,
      maxCells: 240000,    // upper limit of characters, for speed
      lowPowerMaxCells: 110000,
      maxCanvasPixels: 9e6, // limit for very large / high-resolution screens
      cellAspect: 1.72,    // character cell height ÷ width
    },

    // Characters ordered from least ink to most ink. At start-up the script
    // measures how much "ink" each character really has in the visitor's
    // font and builds an evenly spaced ramp from these (autoRamp). This
    // string is the fallback if measuring is not possible.
    ramp: " .-:=+oO0",     // the reference look: dots, dashes, equals and zeros
    autoRamp: true,
    rampSteps: 9,
    // Each cell also gets a soft, low-opacity wash of its own colour under the
    // character. This keeps the portrait's colours and the face readable at
    // small sizes, while the characters carry the detail.
    cellFill: 0.38,        // glow under the characters (helps the picture read clearly)
    glyphBoost: 1.5,       // characters are thin, so lift their brightness strongly (hue unchanged)
    edgeChars: false,      // (not used in this edition)
    edgeThreshold: 0.5,    // 0..1, higher = fewer edge characters
    charGamma: 0.9,        // < 1 = denser, brighter characters; > 1 = sparser, darker

    fontFamily: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", "Courier New", monospace',
    fontWeight: 700,

    gradientTint: 0,       // (not used in this edition)

    // ---- Noir look ----
    vivid: {
      saturation: 1.35,    // richer colours on the person (same hues)
      brightness: 1.3,     // maximum-brightness look
      contrast: 1.35,      // strong contrast: bright highlights, deep shadows
      detail: 1.6,         // local contrast for clearer features (0 = off)
      fabricDetail: 0.8,   // extra texture for scarf and dress folds/embroidery (never the face)
    },
    ghost: {
      opacity: 0.32,       // how visible the faint background is (0 = pure black)
      chars: ' .-',        // characters used for the background ghost
    },

    fps: 30,
    lowPowerFps: 24,

    // Touch / mouse waves: moving the mouse or a finger over the portrait
    // sends ripples through the characters under it, like a finger in water.
    // The picture always settles back exactly as it was.
    ripple: {
      enabled: true,
      amplitude: 8,        // how far the characters are pushed (CSS px)
      wavelength: 26,      // distance between wave crests (CSS px)
      speed: 210,          // how fast the rings spread out (CSS px per second)
      life: 1.1,           // how long one ring lasts (seconds)
      spacing: 16,         // a new ring every N px the pointer travels
      highlight: 0.5,      // brightness of the wave crests (0 = none)
      maxRings: 40,        // most rings alive at once
    },
    // Cinematic opening: characters fly in from every direction and assemble
    // the picture (outer areas first, the face last), while the "camera"
    // slowly pulls back. Times are in seconds except duration (ms).
    intro: {
      // 'lightshow' = drone light show: drones fly in, form one glowing circle,
      //               then spread out and build the portrait (default)
      // 'drone'     = 3D drone-camera flight over the picture
      // 'flyin'     = characters fly in from all sides
      style: 'lightshow',
      speed: 1,            // overall speed: 1 = normal, 1.5 = faster, 0.7 = slower
      duration: 1000,      // total length of the opening (ms)
      firstArrival: 0.08,  // when the first characters land
      assemble: 0.66,      // how long the picture takes to build up
      travel: [0.15, 0.4], // flight time of each character (min, max)
      fade: 0.1,           // how quickly each landed cell appears
      zoom: 0.12,          // camera pull-back amount (0 = none)
      flyers: 2400,        // max flying characters (fewer on small/low-power screens)
    },
    // 3D drone-view opening (used when intro.style is 'drone'). The camera
    // starts high and far, banking over the picture like a drone, then glides
    // down and levels out into the normal front view. During the flight the
    // picture becomes a 3D relief (brighter parts rise), which flattens back
    // exactly into the final image as the camera lands.
    // Drone light show (used when intro.style is 'lightshow'). Times in
    // seconds; all of them are divided by intro.speed.
    //  1. Drones enter from every side and corner toward the centre.
    //  2. They pack into ONE solid circular cluster, 50% of the screen width.
    //  3. They spread out of it, each to its exact spot in the portrait.
    //  4. The finished portrait lights up and holds.
    // Every character of the portrait is placed by its own drone (on very
    // large screens one drone carries a small group of 2 or 4 characters).
    lightshow: {
      enter: 2.6,          // stage 1: time for all drones to arrive in the cluster
      cluster: 1.2,        // stage 2: the cluster glows and holds steady
      build: 2.8,          // stage 3: time for all drones to reach their spots
      final: 2.6,          // stage 4: the finished portrait glows and holds
      diameter: 0.5,       // cluster diameter, × screen width (exactly 50%)
      maxDrones: 140000,   // above this, one drone carries 2 or 4 characters
      lowPowerMaxDrones: 45000,
      ledColor: [215, 236, 255],   // drone lights in flight (cool white LED)
      clusterColor: [255, 246, 228], // the glowing cluster
      glow: 1,             // strength of the light bloom around the drones
    },
    drone: {
      duration: 2400,      // length of the flight (ms); divided by intro.speed
      tilt: 58,            // starting camera tilt in degrees (how flat the view across the picture is)
      bank: -18,           // starting roll in degrees (the drone banking)
      yaw: 22,             // starting side angle in degrees
      slide: 0.22,         // the drone slides in from the side, × picture width
      distance: 0.8,       // starting distance, × picture height
      rise: 0.32,          // relief height of the brightest parts, × picture height
      layers: 6,           // relief layers (more = smoother 3D, a bit more work)
      reveal: 0.6,         // part of the flight during which the picture materialises
    },
    sparkle: { perSecondPer1000Cells: 2.2, life: 1300, max: 260 }, // soft character changes outside the face
    glints: { perMegapixel: 6, base: 1, max: 22 },                // star-like twinkles on bright background areas
    shimmer: { period: 8000, travel: 0.5, strength: 0.26 },
    particles: true,       // floating light specks over the background (never over the face)
    blink: {
      minGap: 2300,          // ms between blinks (randomised)
      maxGap: 6800,
      doubleChance: 0.14,    // sometimes people blink twice
      close: 75,             // ms for the lid to close
      hold: 45,              // ms fully closed
      open: 125,             // ms to open again
    },

    audio: { volume: 0.5 },

    // "Tap to begin" screen. Browsers block music with sound until the visitor
    // taps once, so when (and only when) the browser blocks it, this screen
    // appears; one tap starts the music and the opening together. When the
    // browser allows autoplay (installed app, returning visitor) it is skipped.
    // Set to false to never show it.
    enterScreen: true,
  };

  /* ==========================================================================
   * 2. SMALL HELPERS
   * ======================================================================== */
  const $ = (sel) => document.querySelector(sel);
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (min, max) => min + Math.random() * (max - min);
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const luma = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${Math.round(a * 1000) / 1000})`;

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [hue(h + 1 / 3) * 255, hue(h) * 255, hue(h - 1 / 3) * 255];
  }

  const hslCss = (h, s, l) => `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;

  /** Loads an image and resolves when it is ready (rejects if missing). */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(Object.assign(new Error('Image not found: ' + src), { code: 'missing' }));
      img.src = src;
    });
  }

  /** Loads an extra <script> on demand (used for the file:// fallback). */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Script not found: ' + src));
      document.head.appendChild(s);
    });
  }

  /** Returns true if the browser lets us read the image's pixels. */
  function canReadPixels(img) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, 1, 1);
      g.getImageData(0, 0, 1, 1);
      return true;
    } catch (err) {
      return false;
    }
  }

  /* ==========================================================================
   * 3. ENVIRONMENT
   * ======================================================================== */
  const params = new URLSearchParams(location.search);
  const DEBUG = params.has('debug');
  const CALIBRATE = params.has('calibrate');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const LOW_POWER =
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory || 8) <= 3 ||
    !!(navigator.connection && navigator.connection.saveData);

  const els = {};

  // Everything the renderer needs is kept in this one object.
  const state = {
    source: null,       // the loaded photo (HTMLImageElement)
    crop: null,         // crop rectangle in photo pixels
    eyes: null,         // eye centres + size in photo pixels
    palette: null,      // colours extracted from the photo
    grid: null,         // the current ASCII grid (rebuilt on resize)
    ctx: null,
    base: null, baseCtx: null,  // pre-rendered still portrait
    fx: null, fxCtx: null,      // effect layer (shimmer / colour wash)
    mask: null,                 // effect mask that excludes the face
    intro: null,        // cinematic opening state while it plays
    bloomStart: 0,
    shimmerOffset: 0,
    lastFrame: 0,
    lastTick: 0,
    fps: LOW_POWER ? CONFIG.lowPowerFps : CONFIG.fps,
    reducedMotion: reducedMotionQuery.matches,
    forcedClosure: null,        // testing hook: force eyelids to a position
    ramp: CONFIG.ramp,
    ready: false,
  };

  const blink = { active: false, start: 0, next: 0, durations: null, pendingDouble: false };
  const sparkles = [];
  let sparkleBudget = 0;

  /* ==========================================================================
   * 4. PHOTO GEOMETRY: eyes, crop, palette
   * ======================================================================== */

  /** Converts the normalised eye settings to photo pixels. */
  function computeEyes(img) {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    let a = { x: CONFIG.eyes.left.x * W, y: CONFIG.eyes.left.y * H };
    let b = { x: CONFIG.eyes.right.x * W, y: CONFIG.eyes.right.y * H };
    if (a.x > b.x) [a, b] = [b, a];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return {
      list: [a, b],
      d,
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      w: CONFIG.eyes.width * d,
      h: CONFIG.eyes.height * d,
    };
  }

  /** The usable part of the photo: the whole photo, or CONFIG.crop. */
  function computeRegion(img) {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    if (!CONFIG.crop) return { x: 0, y: 0, w: W, h: H };
    return { x: CONFIG.crop.x * W, y: CONFIG.crop.y * H, w: CONFIG.crop.w * W, h: CONFIG.crop.h * H };
  }

  /**
   * The largest part of the photo with the given shape (width ÷ height),
   * positioned so the face stays in view. Only trimming — never stretching.
   */
  function cropForAspect(aspect) {
    let R = state.region;
    // Close-up: limit the visible height around the face (never narrower
    // than about 5 eye-distances, so the scarf stays in view on phones).
    if (CONFIG.closeUp > 0) {
      const d = state.eyes.d;
      let h = CONFIG.closeUp * d;
      let w = Math.max(h * aspect, 5 * d);
      h = w / aspect;
      w = Math.min(w, R.w);
      h = Math.min(h, R.h);
      const x = clamp(state.eyes.mid.x - w / 2, R.x, R.x + R.w - w);
      const y = clamp(state.eyes.mid.y - h * CONFIG.focusY, R.y, R.y + R.h - h);
      R = { x, y, w, h };
    }
    let w = R.w;
    let h = w / aspect;
    if (h > R.h) { h = R.h; w = h * aspect; }
    const f = state.eyes.mid;
    const x = clamp(f.x - w / 2, R.x, R.x + R.w - w);
    const y = clamp(f.y - h * CONFIG.focusY, R.y, R.y + R.h - h);
    return { x, y, w, h };
  }

  /**
   * Finds the photo's main colours (by hue, weighted by saturation) and
   * applies them to the page background so the design matches the photo.
   */
  function extractPalette(img, crop) {
    const fallback = [[174, 0.34], [40, 0.48], [352, 0.40]];
    const sw = 64;
    const sh = Math.max(1, Math.round(sw * crop.h / crop.w));
    const c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, sw, sh);
    const data = g.getImageData(0, 0, sw, sh).data;

    const bins = Array.from({ length: 18 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    for (let i = 0; i < data.length; i += 4) {
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (s < 0.12 || l < 0.1 || l > 0.93) continue;
      const w = s * (1 - Math.abs(2 * l - 1));
      const bin = bins[Math.floor(h / 20) % 18];
      bin.w += w; bin.r += data[i] * w; bin.g += data[i + 1] * w; bin.b += data[i + 2] * w;
    }

    const ranked = bins
      .map((bin) => (bin.w > 0 ? { w: bin.w, hsl: rgbToHsl(bin.r / bin.w, bin.g / bin.w, bin.b / bin.w) } : null))
      .filter(Boolean)
      .sort((p, q) => q.w - p.w);

    // Pick up to three clearly different hues.
    const chosen = [];
    for (const p of ranked) {
      const far = chosen.every((q) => {
        const dh = Math.abs(p.hsl[0] - q.hsl[0]);
        return Math.min(dh, 360 - dh) > 35;
      });
      if (far) chosen.push(p);
      if (chosen.length === 3) break;
    }
    const hues = chosen.map((p) => [p.hsl[0], p.hsl[1]]);
    while (hues.length < 3) hues.push(fallback[hues.length]);

    const [h1, s1] = hues[0];
    const [h2, s2] = hues[1];
    const [h3, s3] = hues[2];
    const root = document.documentElement.style;
    root.setProperty('--bg-0', hslCss(h1, Math.min(s1, 0.35), 0.10));
    root.setProperty('--tint-1', hslCss(h1, Math.min(s1, 0.5), 0.34));
    root.setProperty('--tint-2', hslCss(h2, Math.min(s2, 0.55), 0.36));
    root.setProperty('--tint-3', hslCss(h3, Math.min(s3, 0.5), 0.32));
    root.setProperty('--accent', hslCss(h1, Math.min(s1, 0.45), 0.62));
    root.setProperty('--glow', hslCss(h1, Math.min(s1, 0.45), 0.40));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', '#000000');

    return {
      top: hslToRgb(h1, Math.min(s1, 0.5), 0.62),     // gradient colour at the top
      bottom: hslToRgb(h2, Math.min(s2, 0.55), 0.62), // gradient colour at the bottom
      lights: [hslToRgb(h1, 0.5, 0.8), hslToRgb(h2, 0.7, 0.78), hslToRgb(h3, 0.55, 0.8)],
    };
  }

  /* ==========================================================================
   * 5. LAYOUT: choose display size and grid resolution for this screen
   * ======================================================================== */
  function computeLayout() {
    const vw = els.stage.clientWidth;
    const vh = els.stage.clientHeight;
    let w;
    let h;
    if (CONFIG.fit === 'contain') {
      // Whole photo, centred with a small margin.
      state.crop = { ...state.region };
      const aspect = state.crop.w / state.crop.h;
      w = Math.min(vw * 0.96, vh * 0.92 * aspect);
      h = w / aspect;
    } else {
      // Fill the screen; trim the photo to the screen's shape around the face.
      w = vw;
      h = vh;
      state.crop = cropForAspect(w / h);
    }
    w = Math.max(120, Math.floor(w));
    h = Math.max(120, Math.floor(h));
    // Re-match the crop to the rounded size so proportions stay exact.
    if (CONFIG.fit !== 'contain') state.crop = cropForAspect(w / h);
    else h = Math.round(w * state.crop.h / state.crop.w);

    // Grid: tiny characters, within the speed limits.
    const g = CONFIG.grid;
    let cols = clamp(Math.round(w / g.targetCellPx), g.minCols, g.maxCols);
    let rows = Math.max(10, Math.round(h / ((w / cols) * g.cellAspect)));
    const maxCells = LOW_POWER ? g.lowPowerMaxCells : g.maxCells;
    if (cols * rows > maxCells) {
      const k = Math.sqrt((cols * rows) / maxCells);
      cols = Math.max(g.minCols, Math.round(cols / k));
      rows = Math.max(10, Math.round(h / ((w / cols) * g.cellAspect)));
    }
    const cellW = w / cols;
    const cellH = h / rows; // exact, so the grid covers the crop with no stretching

    // Sharp text on high-density screens, capped so huge screens stay fast.
    const maxPx = LOW_POWER ? g.maxCanvasPixels * 0.55 : g.maxCanvasPixels;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPx / (w * h))));
    return { w, h, cols, rows, cellW, cellH, dpr };
  }

  /* ==========================================================================
   * 6. ASCII CONVERSION
   * ======================================================================== */

  /** Averages the cropped photo into one RGB value per grid cell. */
  function sampleCells(cols, rows, src = state.source) {
    const K = 3; // sub-samples per cell side, averaged for a clean result
    const c = document.createElement('canvas');
    c.width = cols * K;
    c.height = rows * K;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const { x, y, w, h } = state.crop;
    g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height).data;

    const n = cols * rows;
    const rgb = new Float32Array(n * 3);
    const stride = c.width * 4;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let r = 0, gg = 0, b = 0;
        for (let sy = 0; sy < K; sy++) {
          let p = (row * K + sy) * stride + col * K * 4;
          for (let sx = 0; sx < K; sx++, p += 4) {
            r += data[p]; gg += data[p + 1]; b += data[p + 2];
          }
        }
        const i = (row * cols + col) * 3;
        rgb[i] = r / (K * K); rgb[i + 1] = gg / (K * K); rgb[i + 2] = b / (K * K);
      }
    }
    return rgb;
  }

  /**
   * Reads the person mask into one value per cell (0..1). Works with a
   * black-and-white mask (white = person) OR a "background removed" PNG
   * with transparency (visible = person), e.g. from remove.bg or Canva.
   */
  function sampleMask(cols, rows) {
    const K = 3;
    const c = makeCanvas(cols * K, rows * K);
    const g = c.getContext('2d', { willReadFrequently: true });
    const { x, y, w, h } = state.crop;
    g.drawImage(state.maskImg, x, y, w, h, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height).data;
    if (state.maskUsesAlpha === undefined) {
      // Decide once, on the whole mask: does it use transparency?
      const t = makeCanvas(64, 64);
      const tg = t.getContext('2d', { willReadFrequently: true });
      tg.drawImage(state.maskImg, 0, 0, 64, 64);
      const td = tg.getImageData(0, 0, 64, 64).data;
      let transparent = 0;
      for (let k = 3; k < td.length; k += 4) if (td[k] < 200) transparent++;
      state.maskUsesAlpha = transparent > 64 * 64 * 0.05;
    }
    const out = new Float32Array(cols * rows);
    const stride = c.width * 4;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let sum = 0;
        for (let sy = 0; sy < K; sy++) {
          let p = (row * K + sy) * stride + col * K * 4;
          for (let sx = 0; sx < K; sx++, p += 4) sum += state.maskUsesAlpha ? data[p + 3] : data[p];
        }
        out[row * cols + col] = sum / (K * K * 255);
      }
    }
    return out;
  }

  /**
   * Soft "knee": values below k pass unchanged; above k they approach 1
   * gradually instead of clipping, keeping detail in the brightest areas.
   */
  function softKnee(x, k) {
    if (x <= k) return x;
    const r = 1 - k;
    return k + r * (1 - Math.exp(-(x - k) / r));
  }

  /**
   * How much a character's colour can be brightened (up to glyphBoost)
   * without any channel exceeding 255, so the hue never shifts.
   */
  function boostFactor(r, g, b) {
    const peak = Math.max(r, g, b, 1);
    return Math.min(CONFIG.glyphBoost, 255 / peak);
  }

  /** Simple box blur of a cols × rows grid (rx, ry = radius in cells). */
  function boxBlur(src, cols, rows, rx, ry) {
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0, cnt = 0;
        for (let k = Math.max(0, x - rx); k <= Math.min(cols - 1, x + rx); k++) { sum += src[y * cols + k]; cnt++; }
        tmp[y * cols + x] = sum / cnt;
      }
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sum = 0, cnt = 0;
        for (let k = Math.max(0, y - ry); k <= Math.min(rows - 1, y + ry); k++) { sum += tmp[k * cols + x]; cnt++; }
        out[y * cols + x] = sum / cnt;
      }
    }
    return out;
  }

  /** Builds the complete grid: characters, colours, masks, eye cells. */
  function buildGrid(L) {
    const { cols, rows, cellW, cellH } = L;
    const n = cols * rows;
    const rgbF = sampleCells(cols, rows);
    const ramp = state.ramp;
    const rampMax = ramp.length - 1;

    // --- Subject mask: 1 = the person (face, scarf, dress), 0 = background
    const subj = new Float32Array(n).fill(1);
    if (state.maskImg) {
      const m = sampleMask(cols, rows);
      for (let i = 0; i < n; i++) subj[i] = clamp((m[i] - 0.15) / 0.7, 0, 1);
    }
    // Original brightness (used for the faint background ghost).
    const lum0 = new Float32Array(n);
    for (let i = 0; i < n; i++) lum0[i] = luma(rgbF[i * 3], rgbF[i * 3 + 1], rgbF[i * 3 + 2]);

    // --- Fabric detail: local contrast on the CLOTHING (never the face), so
    // folds and embroidery of the scarf and dress stay visible when brightened.
    const V = CONFIG.vivid;
    const blur0 = V.fabricDetail > 0 ? boxBlur(lum0, cols, rows, 4, 2) : null;
    const fcX = state.eyes.mid.x;
    const fcY = state.eyes.mid.y + 0.55 * state.eyes.d;
    const frX = 1.05 * state.eyes.d;
    const frY = 1.45 * state.eyes.d;

    // --- Vivid colours on the person: same hues, richer and brighter.
    for (let i = 0; i < n; i++) {
      if (subj[i] <= 0) continue;
      let r = rgbF[i * 3], g = rgbF[i * 3 + 1], b = rgbF[i * 3 + 2];
      if (blur0) {
        const px = state.crop.x + ((i % cols) + 0.5) * (state.crop.w / cols);
        const py = state.crop.y + (((i / cols) | 0) + 0.5) * (state.crop.h / rows);
        const faceW = 1 - smoothstep(0.8, 1.15, Math.hypot((px - fcX) / frX, (py - fcY) / frY));
        const gain = V.fabricDetail * (1 - faceW);
        if (gain > 0 && lum0[i] > 0.01) {
          const target = clamp(lum0[i] + gain * (lum0[i] - blur0[i]), 0, 1);
          const q = target / lum0[i];
          r *= q; g *= q; b *= q;
        }
      }
      const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // 1. Richer colour (saturation around the pixel's own brightness).
      let R = Y + (r - Y) * V.saturation;
      let Gc = Y + (g - Y) * V.saturation;
      let B = Y + (b - Y) * V.saturation;
      // 2. Brightness + contrast applied to LUMINANCE only, then the colour is
      //    scaled as a whole, so every hue (e.g. skin tone) stays true.
      // Highlights roll off softly instead of clipping, so bright fabric
      // (the pale pink dress) keeps its folds and embroidery.
      const Y2 = 255 * softKnee(Math.max(0, 128 + (Y * V.brightness - 128) * V.contrast) / 255, 0.72);
      const k = Y > 1 ? Y2 / Y : 1;
      R = Math.max(0, R * k); Gc = Math.max(0, Gc * k); B = Math.max(0, B * k);
      // 3. If a channel would exceed 255, scale all three down together (no hue shift).
      const peak = Math.max(R, Gc, B);
      if (peak > 255) { const q = 255 / peak; R *= q; Gc *= q; B *= q; }
      rgbF[i * 3] = lerp(r, R, subj[i]);
      rgbF[i * 3 + 1] = lerp(g, Gc, subj[i]);
      rgbF[i * 3 + 2] = lerp(b, B, subj[i]);
    }

    // --- Brightness scale taken from the FACE (2nd–98th percentile), so the
    // face gets the full range of characters and is the brightest, most
    // detailed part, like the reference. Brighter clothing simply reaches "0".
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = luma(rgbF[i * 3], rgbF[i * 3 + 1], rgbF[i * 3 + 2]);
    const fC = { x: state.eyes.mid.x, y: state.eyes.mid.y + 0.55 * state.eyes.d };
    const fR = { x: 0.9 * state.eyes.d, y: 1.25 * state.eyes.d };
    const subjLum = Array.from(lum).filter((v, i) => {
      const px = state.crop.x + ((i % cols) + 0.5) * (state.crop.w / cols);
      const py = state.crop.y + (((i / cols) | 0) + 0.5) * (state.crop.h / rows);
      return subj[i] > 0.5 && Math.hypot((px - fC.x) / fR.x, (py - fC.y) / fR.y) < 1;
    });
    const pool = subjLum.length > 60 ? Float32Array.from(subjLum) : Float32Array.from(lum);
    const sorted = pool.sort();
    const lo = sorted[Math.floor(sorted.length * 0.02)];
    const hi = sorted[Math.floor(sorted.length * 0.93)]; // more of the face reaches the brightest characters
    const span = Math.max(0.05, hi - lo);
    // Values above the face's range roll off softly (no flat white areas).
    const norm = (v) => softKnee(Math.max(0, (v - lo) / span), 0.8);
    const ln = lum.map(norm);

    // --- Detail boost (local contrast, like sharpening) on the person: makes
    // eyes, nose, lips and folds pick distinct characters, as in the
    // reference. It only changes shading, never shapes or positions.
    if (CONFIG.vivid.detail > 0) {
      const blur = boxBlur(ln, cols, rows, 3, 2);
      for (let i = 0; i < n; i++) {
        if (subj[i] < 0.5) continue;
        ln[i] = clamp(ln[i] + CONFIG.vivid.detail * (ln[i] - blur[i]), 0, 1);
      }
    }

    // --- Geometry helpers between photo pixels and grid cells
    const crop = state.crop;
    const cwImg = crop.w / cols;  // one cell's width in photo pixels
    const chImg = crop.h / rows;  // one cell's height in photo pixels
    const eyes = state.eyes;
    const d = eyes.d;

    // --- Face protection mask (1 = face). Effects and sparkles avoid it.
    const faceC = { x: eyes.mid.x, y: eyes.mid.y + 0.55 * d };
    const faceR = { x: 1.05 * d, y: 1.45 * d };
    const face = new Float32Array(n);
    const alpha = new Float32Array(n);
    const dist = new Float32Array(n);
    const faceCss = {
      x: (faceC.x - crop.x) / crop.w * L.w,
      y: (eyes.mid.y - crop.y) / crop.h * L.h,
    };
    let maxDist = 0;

    const chars = new Array(n);
    const rampIdx = new Int16Array(n);
    const rgb = new Uint8ClampedArray(n * 3);
    const colorStr = new Array(n);
    const top = state.palette.top;
    const bottom = state.palette.bottom;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const px = crop.x + (col + 0.5) * cwImg;
        const py = crop.y + (row + 0.5) * chImg;

        const fe = Math.hypot((px - faceC.x) / faceR.x, (py - faceC.y) / faceR.y);
        face[i] = 1 - smoothstep(0.8, 1.15, fe);

        alpha[i] = 1;

        const cx = (col + 0.5) * cellW;
        const cy = (row + 0.5) * cellH;
        dist[i] = Math.hypot(cx - faceCss.x, cy - faceCss.y);
        if (dist[i] > maxDist) maxDist = dist[i];

        // Character choice from brightness.
        let idx = Math.round(Math.pow(ln[i], CONFIG.charGamma) * rampMax);
        if (idx === 0 && ln[i] > 0.03) idx = 1;
        rampIdx[i] = idx;
        void top; void bottom;

        if (subj[i] >= 0.5) {
          // The person: vivid colour, characters by brightness.
          chars[i] = ramp[idx];
          rgb[i * 3] = rgbF[i * 3];
          rgb[i * 3 + 1] = rgbF[i * 3 + 1];
          rgb[i * 3 + 2] = rgbF[i * 3 + 2];
        } else {
          // Background: a faint grey ghost of the original scene.
          const G0 = CONFIG.ghost;
          const gl = lum0[i];
          chars[i] = G0.chars[Math.min(G0.chars.length - 1, Math.round(gl * (G0.chars.length - 1) + 0.2))];
          const grey = 70 + 120 * gl;
          rgb[i * 3] = grey; rgb[i * 3 + 1] = grey; rgb[i * 3 + 2] = grey * 1.03;
          alpha[i] = G0.opacity * (0.35 + 0.65 * gl) * (1 - subj[i] * 2 * 0.5) + subj[i];
          rampIdx[i] = 1;
        }
      }
    }

    // --- Edge characters (- / | \) where the photo has strong edges
    if (CONFIG.edgeChars) {
      const edgeOut = chars.slice();
      for (let row = 1; row < rows - 1; row++) {
        for (let col = 1; col < cols - 1; col++) {
          const i = row * cols + col;
          // Never on the face: edge strokes would outline the nose and
          // features like a drawing. The face uses pure brightness shading.
          if (ln[i] < 0.14 || face[i] > 0.02) continue;
          const tl = ln[i - cols - 1], tc = ln[i - cols], tr = ln[i - cols + 1];
          const ml = ln[i - 1], mr = ln[i + 1];
          const bl = ln[i + cols - 1], bc = ln[i + cols], br = ln[i + cols + 1];
          const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
          const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
          const mag = Math.hypot(gx, gy) / 4;
          if (mag < CONFIG.edgeThreshold) continue;
          const a = ((Math.atan2(gy, gx) * 180) / Math.PI + 180) % 180;
          edgeOut[i] = a < 22.5 || a >= 157.5 ? '|' : a < 67.5 ? '/' : a < 112.5 ? '-' : '\\';
        }
      }
      for (let i = 0; i < n; i++) chars[i] = edgeOut[i];
    }

    // Character colour = the cell's colour, slightly brightened (same hue)
    // because thin character strokes look darker than solid pixels.
    const boost = CONFIG.glyphBoost;
    for (let i = 0; i < n; i++) {
      const k = boostFactor(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
      colorStr[i] = rgba(rgb[i * 3] * k, rgb[i * 3 + 1] * k, rgb[i * 3 + 2] * k, alpha[i]);
    }
    void boost;

    // --- Eye cells and eyelid colours for blinking
    // A cell belongs to an eye when it overlaps the measured eye opening
    // enough. Only these cells change during a blink — nothing else moves.
    const eyeCells = [];
    const eyeBounds = [];
    eyes.list.forEach((e, eyeIndex) => {
      const rx = eyes.w / 2;
      const ry = eyes.h / 2;
      const picked = [];
      const c0 = Math.max(0, Math.floor((e.x - rx - crop.x) / cwImg) - 1);
      const c1 = Math.min(cols - 1, Math.ceil((e.x + rx - crop.x) / cwImg) + 1);
      const r0 = Math.max(0, Math.floor((e.y - ry - crop.y) / chImg) - 1);
      const r1 = Math.min(rows - 1, Math.ceil((e.y + ry - crop.y) / chImg) + 1);
      for (let row = r0; row <= r1; row++) {
        const y0 = crop.y + row * chImg;
        const y1 = y0 + chImg;
        const overlap = (Math.min(y1, e.y + ry) - Math.max(y0, e.y - ry)) / chImg;
        if (overlap < 0.3) continue;
        const yc = clamp(e.y, y0, y1); // point of this row closest to the eye centre
        const halfW = rx * Math.sqrt(Math.max(0, 1 - ((yc - e.y) / ry) ** 2));
        for (let col = c0; col <= c1; col++) {
          const px = crop.x + (col + 0.5) * cwImg;
          if (Math.abs(px - e.x) <= halfW + 0.35 * cwImg) picked.push({ row, col, y0, y1 });
        }
      }
      if (!picked.length) {
        const col = clamp(Math.floor((e.x - crop.x) / cwImg), 0, cols - 1);
        const row = clamp(Math.floor((e.y - crop.y) / chImg), 0, rows - 1);
        picked.push({ row, col, y0: crop.y + row * chImg, y1: crop.y + (row + 1) * chImg });
      }

      const yt = Math.min(...picked.map((c) => c.y0));
      const yb = Math.max(...picked.map((c) => c.y1));
      const m = yt + 0.6 * (yb - yt); // where the lids meet (slightly below centre)

      picked.forEach((cell) => {
        cell.i = cell.row * cols + cell.col;
        cell.eye = eyeIndex;
        cell.x = cell.col * cellW;
        cell.y = cell.row * cellH;
        const colCells = picked.filter((c) => c.col === cell.col);
        const minRow = Math.min(...colCells.map((c) => c.row));
        const maxRow = Math.max(...colCells.map((c) => c.row));
        // Eyelid colour: skin just above and below the eye in this column.
        const above = Math.max(0, minRow - 1) * cols + cell.col;
        const below = Math.min(rows - 1, maxRow + 1) * cols + cell.col;
        const lid = [0, 1, 2].map((k) => lerp(rgbF[above * 3 + k], rgbF[below * 3 + k], 0.6));
        const lash = lid.map((v, k) => lerp(v, [38, 24, 22][k], 0.62));
        const containsLine = cell.y0 <= m && m < cell.y1;
        const lineInColumn = colCells.some((c) => c.y0 <= m && m < c.y1);
        cell.isLash = containsLine || (!lineInColumn && cell.row === maxRow);
        cell.lidRGB = lid;
        cell.lashRGB = lash;
        const lidIdx = clamp(Math.round(norm(luma(lid[0], lid[1], lid[2])) * rampMax), 3, rampMax);
        cell.closedChar = cell.isLash ? ((m - cell.y0) / chImg > 0.66 ? '_' : '-') : ramp[lidIdx];
        cell.closedColor = cell.isLash
          ? rgba(lash[0], lash[1], lash[2], alpha[cell.i])
          : rgba(lid[0] * boost, lid[1] * boost, lid[2] * boost, alpha[cell.i]);
      });

      eyeBounds.push({ yt, yb, m });
      eyeCells.push(...picked);
    });

    // --- Cells allowed to "sparkle": visible, not face, not eyes
    const eyeSet = new Set(eyeCells.map((c) => c.i));
    const cand = [];
    const bright = [];
    for (let i = 0; i < n; i++) {
      if (face[i] > 0.02 || eyeSet.has(i) || subj[i] < 0.6) continue; // the person only, never the face
      if (chars[i] !== ' ') cand.push(i);
      if (ln[i] > 0.72) bright.push(i);
    }

    return {
      ...L, n, chars, rampIdx, rgb, colorStr, alpha, face, subj, dist, maxDist, faceCss,
      eyeCells, eyeBounds, candidates: Int32Array.from(cand), brightCells: Int32Array.from(bright),
      faceEllipse: {
        x: (faceC.x - crop.x) / crop.w * L.w,
        y: (faceC.y - crop.y) / crop.h * L.h,
        rx: faceR.x / crop.w * L.w,
        ry: faceR.y / crop.h * L.h,
      },
      cwImg, chImg,
      // Exact size (not rounded) so a row of characters spans exactly one row of cells.
      font: `${CONFIG.fontWeight} ${Math.min(cellW / state.advance, cellH * 0.98)}px ${CONFIG.fontFamily}`,
    };
  }

  /* ==========================================================================
   * 7. CANVASES + STILL PORTRAIT
   * ======================================================================== */
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function setupCanvases(G) {
    const bw = Math.round(G.w * G.dpr);
    const bh = Math.round(G.h * G.dpr);
    const canvas = els.canvas;
    canvas.width = bw;
    canvas.height = bh;
    canvas.style.width = G.w + 'px';
    canvas.style.height = G.h + 'px';
    state.ctx = canvas.getContext('2d');

    state.base = makeCanvas(bw, bh);
    state.baseCtx = state.base.getContext('2d');
    state.under = makeCanvas(bw, bh);   // soft colour wash under the characters
    state.closed = makeCanvas(bw, bh);  // the same portrait with closed eyes (for blinking)
    // Effects are smooth gradients, so half resolution is plenty (and faster).
    const fw = Math.max(1, Math.round(bw / 2));
    const fh = Math.max(1, Math.round(bh / 2));
    state.fx = makeCanvas(fw, fh);
    state.fxCtx = state.fx.getContext('2d');

    // Effect mask: white everywhere except a feathered hole over the face,
    // so shimmer and colour wash never change the face.
    state.mask = makeCanvas(fw, fh);
    const m = state.mask.getContext('2d');
    m.fillStyle = '#fff';
    m.fillRect(0, 0, fw, fh);
    m.globalCompositeOperation = 'destination-out';
    m.setTransform(fw / G.w, 0, 0, fh / G.h, 0, 0);
    const fe = G.faceEllipse;
    m.translate(fe.x, fe.y);
    m.scale(fe.rx, fe.ry);
    const rg = m.createRadialGradient(0, 0, 0, 0, 0, 1.2);
    rg.addColorStop(0, 'rgba(0,0,0,1)');
    rg.addColorStop(0.78, 'rgba(0,0,0,1)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = rg;
    m.beginPath();
    m.arc(0, 0, 1.2, 0, Math.PI * 2);
    m.fill();
  }

  /** Applies the standard text settings to a context. */
  function prepText(ctx, G) {
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.font = G.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  /**
   * Draws the still portrait once onto the off-screen "base" canvas:
   * first the soft colour wash (one pixel per cell, smoothly enlarged),
   * then every character in its own colour.
   */
  function renderBase(G) {
    // Colour wash: a tiny cols × rows image, scaled up with smoothing.
    const tiny = makeCanvas(G.cols, G.rows);
    const tctx = tiny.getContext('2d');
    const img = tctx.createImageData(G.cols, G.rows);
    for (let i = 0; i < G.n; i++) {
      img.data[i * 4] = G.rgb[i * 3];
      img.data[i * 4 + 1] = G.rgb[i * 3 + 1];
      img.data[i * 4 + 2] = G.rgb[i * 3 + 2];
      img.data[i * 4 + 3] = Math.round(255 * CONFIG.cellFill * G.subj[i]); // soft glow under the person only
    }
    tctx.putImageData(img, 0, 0);
    const u = state.under.getContext('2d');
    u.clearRect(0, 0, state.under.width, state.under.height);
    u.imageSmoothingEnabled = true;
    u.imageSmoothingQuality = 'high';
    u.drawImage(tiny, 0, 0, state.under.width, state.under.height);

    // Characters, drawn FAST. All characters in a monospace font have the
    // same width, and the font size is chosen so that width equals one cell.
    // So a whole row of the picture is drawn with ONE text call (about 150
    // calls instead of tens of thousands), in white; then every character is
    // coloured in one step with its own cell's colour.
    const d = G.dpr;
    const bw = state.base.width;
    const bh = state.base.height;
    const glyphs = makeCanvas(bw, bh);
    const gctx = glyphs.getContext('2d');
    prepText(gctx, G);
    gctx.fillStyle = '#fff';
    gctx.textAlign = 'left';
    // Browsers round character widths slightly at tiny sizes, so a long row
    // can drift. Measure the drift and draw each row in segments short enough
    // that every character stays within its cell (usually ~70 characters).
    const measured = gctx.measureText('M'.repeat(G.cols)).width / G.cols;
    const drift = Math.abs(measured - G.cellW);
    const seg = drift < 1e-6 ? G.cols : clamp(Math.floor((0.2 * G.cellW) / drift), 1, G.cols);
    for (let row = 0; row < G.rows; row++) {
      const y = (row + 0.5) * G.cellH;
      const base = row * G.cols;
      for (let c0 = 0; c0 < G.cols; c0 += seg) {
        const text = G.chars.slice(base + c0, base + Math.min(G.cols, c0 + seg)).join('');
        if (text.trim()) gctx.fillText(text, c0 * G.cellW + (G.cellW - measured) / 2, y);
      }
    }
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    G.textCalls = G.rows * Math.ceil(G.cols / seg);
    // Colour all glyphs at once: one pixel per cell, enlarged without smoothing.
    const colors = makeCanvas(G.cols, G.rows);
    const cctx = colors.getContext('2d');
    const cimg = cctx.createImageData(G.cols, G.rows);
    for (let i = 0; i < G.n; i++) {
      const k = boostFactor(G.rgb[i * 3], G.rgb[i * 3 + 1], G.rgb[i * 3 + 2]);
      cimg.data[i * 4] = G.rgb[i * 3] * k;
      cimg.data[i * 4 + 1] = G.rgb[i * 3 + 1] * k;
      cimg.data[i * 4 + 2] = G.rgb[i * 3 + 2] * k;
      cimg.data[i * 4 + 3] = 255 * G.alpha[i];
    }
    cctx.putImageData(cimg, 0, 0);
    gctx.globalCompositeOperation = 'source-in';
    gctx.imageSmoothingEnabled = false;
    gctx.drawImage(colors, 0, 0, bw, bh);

    const ctx = state.baseCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, bw, bh);
    ctx.drawImage(state.under, 0, 0);
    ctx.drawImage(glyphs, 0, 0);

    renderClosedEyes(G, img, tctx, tiny);
  }

  /**
   * Builds a copy of the portrait with the eyes closed. Only the small
   * areas around the eyes are redrawn: the open-eye cells get eyelid-coloured
   * characters and a dark lash line. A blink then simply reveals this copy
   * over the eyes, top-down like a real eyelid, and hides it again.
   */
  function renderClosedEyes(G, img, tctx, tiny) {
    // 1. Colour wash with eyelid colours in the eye cells.
    for (const cell of G.eyeCells) {
      const c = cell.isLash ? cell.lidRGB.map((v, k) => lerp(v, cell.lashRGB[k], 0.5)) : cell.lidRGB;
      img.data[cell.i * 4] = c[0];
      img.data[cell.i * 4 + 1] = c[1];
      img.data[cell.i * 4 + 2] = c[2];
    }
    tctx.putImageData(img, 0, 0);
    const closedUnder = makeCanvas(state.closed.width, state.closed.height);
    const cu = closedUnder.getContext('2d');
    cu.imageSmoothingEnabled = true;
    cu.imageSmoothingQuality = 'high';
    cu.drawImage(tiny, 0, 0, closedUnder.width, closedUnder.height);

    const ctx = state.closed.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, state.closed.width, state.closed.height);
    ctx.drawImage(state.base, 0, 0);

    // 2. Redraw each eye region (eye cells + a 2-cell margin) from scratch.
    const d = G.dpr;
    const byIndex = new Map(G.eyeCells.map((c) => [c.i, c]));
    G.eyeRegions = G.eyeBounds.map((bnd, eyeIndex) => {
      const cells = G.eyeCells.filter((c) => c.eye === eyeIndex);
      const c0 = Math.max(0, Math.min(...cells.map((c) => c.col)) - 2);
      const c1 = Math.min(G.cols - 1, Math.max(...cells.map((c) => c.col)) + 2);
      const r0 = Math.max(0, Math.min(...cells.map((c) => c.row)) - 2);
      const r1 = Math.min(G.rows - 1, Math.max(...cells.map((c) => c.row)) + 2);
      const x = Math.floor(c0 * G.cellW * d);
      const y = Math.floor(r0 * G.cellH * d);
      const w = Math.ceil((c1 + 1) * G.cellW * d) - x;
      const h = Math.ceil((r1 + 1) * G.cellH * d) - y;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(x, y, w, h);
      ctx.drawImage(closedUnder, x, y, w, h, x, y, w, h);
      prepText(ctx, G);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x / d, y / d, w / d, h / d);
      ctx.clip();
      for (let row = Math.max(0, r0 - 1); row <= Math.min(G.rows - 1, r1 + 1); row++) {
        for (let col = Math.max(0, c0 - 1); col <= Math.min(G.cols - 1, c1 + 1); col++) {
          const i = row * G.cols + col;
          const eyeCell = byIndex.get(i);
          const ch = eyeCell ? eyeCell.closedChar : G.chars[i];
          if (ch === ' ' || G.alpha[i] < 0.01) continue;
          ctx.fillStyle = eyeCell ? eyeCell.closedColor : G.colorStr[i];
          ctx.fillText(ch, (col + 0.5) * G.cellW, (row + 0.5) * G.cellH);
        }
      }
      ctx.restore();

      // Lid positions in canvas pixels.
      const toPx = (yy) => ((yy - state.crop.y) / state.crop.h) * G.h * d;
      return { x, y, w, h, yt: toPx(bnd.yt), yb: toPx(bnd.yb), m: toPx(bnd.m) };
    });
  }

  /** (Re)builds everything for the current screen size. */
  function rebuild() {
    if (!state.source) return;
    const t0 = performance.now();
    const L = computeLayout();
    const G = buildGrid(L);
    state.grid = G;
    setupCanvases(G);
    // Tell the floating specks where the face is on screen (after layout).
    requestAnimationFrame(() => {
      const r = els.canvas.getBoundingClientRect();
      const fe = G.faceEllipse;
      particles.face = { x: r.left + fe.x, y: r.top + fe.y, rx: fe.rx * 1.05, ry: fe.ry * 1.05 };
    });
    renderBase(G);
    state.buildMs = Math.round(performance.now() - t0); // time to generate the picture
    sparkles.length = 0;
    ripple.list.length = 0;
    ripple.has = false;
    if (state.intro) {
      // Screen changed mid-opening (rotation, toolbar): continue from the same moment.
      const now = performance.now();
      const elapsed = state.intro.started ? now - state.intro.start : 0;
      const frames = state.intro.frames;
      setupIntro(G, now);
      Object.assign(state.intro, { started: elapsed > 0, start: now - elapsed, frames });
    }
    drawPortrait(performance.now());
  }

  /* ==========================================================================
   * 8. ANIMATION
   * ======================================================================== */

  /** Returns how closed the eyelids are right now (0 = open, 1 = closed). */
  function blinkClosure(now) {
    if (state.forcedClosure !== null) return state.forcedClosure;
    const b = blink;
    if (!b.active) {
      // First run, or returning to the tab after a long pause: reschedule.
      if (b.next === 0 || now - b.next > 3000) b.next = now + rand(CONFIG.blink.minGap, CONFIG.blink.maxGap);
      if (now < b.next) return 0;
      b.active = true;
      b.start = now;
      // Small natural variation in speed for every blink.
      const v = rand(0.85, 1.2);
      b.durations = { close: CONFIG.blink.close * v, hold: CONFIG.blink.hold * rand(0.7, 1.4), open: CONFIG.blink.open * v };
    }
    const { close, hold, open } = b.durations;
    const t = now - b.start;
    if (t < close) { const x = t / close; return x * x; }        // lid accelerates down
    if (t < close + hold) return 1;
    if (t < close + hold + open) {                                // and eases open
      const x = (t - close - hold) / open;
      return (1 - x) * (1 - x);
    }
    // Blink finished: schedule the next one at an irregular interval.
    b.active = false;
    if (!b.pendingDouble && Math.random() < CONFIG.blink.doubleChance) {
      b.pendingDouble = true;
      b.next = now + rand(140, 260);
    } else {
      b.pendingDouble = false;
      b.next = now + rand(CONFIG.blink.minGap, CONFIG.blink.maxGap);
    }
    return 0;
  }

  /** Clears one cell on the main canvas and restores its colour wash. */
  function restoreCell(ctx, G, x, y) {
    const d = G.dpr;
    const sx = Math.floor(x * d);
    const sy = Math.floor(y * d);
    const sw = Math.ceil((x + G.cellW) * d) - sx;
    const sh = Math.ceil((y + G.cellH) * d) - sy;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(sx, sy, sw, sh);
    ctx.drawImage(state.under, sx, sy, sw, sh, sx, sy, sw, sh);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  /**
   * Blink: reveals the closed-eye copy over each eye. The upper lid comes
   * down and the lower lid rises slightly until they meet, so the eye area
   * changes smoothly and nothing outside the eyes moves.
   */
  function drawEyelids(ctx, G, c) {
    if (c <= 0.02 || !G.eyeRegions) return;
    const a = Math.min(1, c * 1.8); // cross-fade amount
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const E of G.eyeRegions) {
      const upper = E.yt + c * (E.m - E.yt);
      const lower = E.yb - c * (E.yb - E.m);
      ctx.save();
      ctx.beginPath();
      if (c >= 0.97) {
        ctx.rect(E.x, E.y, E.w, E.h);
      } else {
        ctx.rect(E.x, E.y, E.w, Math.max(0, upper - E.y));
        ctx.rect(E.x, lower, E.w, Math.max(0, E.y + E.h - lower));
      }
      ctx.clip();
      // Exact cross-fade between the open and the closed eye:
      // clear, add (1 - a) × open, then add a × closed.
      ctx.clearRect(E.x, E.y, E.w, E.h);
      ctx.globalAlpha = 1 - a;
      ctx.drawImage(state.base, E.x, E.y, E.w, E.h, E.x, E.y, E.w, E.h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.drawImage(state.closed, E.x, E.y, E.w, E.h, E.x, E.y, E.w, E.h);
      ctx.restore();
    }
    ctx.restore();
  }

  /** Occasional soft character changes outside the face. */
  function updateAndDrawSparkles(ctx, G, now, dt) {
    if (state.reducedMotion || !G.candidates.length) return;
    sparkleBudget += (dt / 1000) * (G.candidates.length / 1000) * CONFIG.sparkle.perSecondPer1000Cells;
    while (sparkleBudget >= 1) {
      sparkleBudget -= 1;
      if (sparkles.length >= CONFIG.sparkle.max) continue;
      const i = G.candidates[(Math.random() * G.candidates.length) | 0];
      const base = G.rampIdx[i];
      const alt = state.ramp[clamp(base + (Math.random() < 0.5 ? -1 : 1) * ((1 + Math.random() * 3) | 0), 1, state.ramp.length - 1)];
      sparkles.push({ i, alt, start: now, life: CONFIG.sparkle.life * rand(0.7, 1.3) });
    }

    for (let k = sparkles.length - 1; k >= 0; k--) {
      const s = sparkles[k];
      const p = (now - s.start) / s.life;
      if (p >= 1) { sparkles.splice(k, 1); continue; }
      const i = s.i;
      const col = i % G.cols;
      const row = (i / G.cols) | 0;
      const x = col * G.cellW;
      const y = row * G.cellH;
      const e = Math.sin(Math.PI * p);        // 0 → 1 → 0, smooth cross-fade
      const a = G.alpha[i];
      const kb = boostFactor(G.rgb[i * 3], G.rgb[i * 3 + 1], G.rgb[i * 3 + 2]);
      const r = G.rgb[i * 3] * kb;
      const g = G.rgb[i * 3 + 1] * kb;
      const b = G.rgb[i * 3 + 2] * kb;
      restoreCell(ctx, G, x, y);
      ctx.fillStyle = rgba(r, g, b, a * (1 - e));
      ctx.fillText(G.chars[i], x + G.cellW / 2, y + G.cellH / 2);
      ctx.fillStyle = rgba(lerp(r, 255, 0.6 * e), lerp(g, 250, 0.6 * e), lerp(b, 235, 0.6 * e), a * e);
      ctx.fillText(s.alt, x + G.cellW / 2, y + G.cellH / 2);
    }
  }

  /**
   * Twinkles: small star-like glints that appear and fade on the bright parts
   * of the background (lights, gold decoration, flowers). Never on the face.
   */
  const glints = [];
  let glintBudget = 0;
  function updateAndDrawGlints(ctx, G, now, dt) {
    if (state.reducedMotion || !G.brightCells.length) return;
    const perSecond = CONFIG.glints.perMegapixel * (G.w * G.h) / 1e6 + CONFIG.glints.base;
    glintBudget += (dt / 1000) * perSecond;
    while (glintBudget >= 1) {
      glintBudget -= 1;
      if (glints.length >= CONFIG.glints.max) continue;
      glints.push({
        i: G.brightCells[(Math.random() * G.brightCells.length) | 0],
        start: now,
        life: rand(900, 1700),
        size: rand(2.2, 4.2),
        ch: Math.random() < 0.6 ? '+' : '*',
      });
    }
    if (!glints.length) return;
    const fontPx = Math.min(G.cellW / state.advance, G.cellH);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = glints.length - 1; k >= 0; k--) {
      const s = glints[k];
      const p = (now - s.start) / s.life;
      if (p >= 1) { glints.splice(k, 1); continue; }
      const e = Math.pow(Math.sin(Math.PI * p), 2);
      const col = s.i % G.cols;
      const row = (s.i / G.cols) | 0;
      ctx.font = `${CONFIG.fontWeight} ${(fontPx * s.size).toFixed(1)}px ${CONFIG.fontFamily}`;
      ctx.fillStyle = `rgba(255,240,205,${(0.85 * e).toFixed(3)})`;
      ctx.fillText(s.ch, (col + 0.5) * G.cellW, (row + 0.5) * G.cellH);
    }
    ctx.restore();
  }

  /** Shimmer band + slow colour wash: brightens everything except the face. */
  function drawEffects(now) {
    const g = state.fxCtx;
    const W = state.fx.width;
    const H = state.fx.height;
    g.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);

    // Slow colour breathing between the photo's two main hues.
    const k = state.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 5200);
    const top = state.palette.top;
    const bottom = state.palette.bottom;
    const wash = g.createLinearGradient(0, 0, W * 0.4, H);
    wash.addColorStop(0, rgba(top[0], top[1], top[2], 0.06 + 0.07 * k));
    wash.addColorStop(1, rgba(bottom[0], bottom[1], bottom[2], 0.06 + 0.07 * (1 - k)));
    g.fillStyle = wash;
    g.fillRect(0, 0, W, H);

    // A soft band of light that sweeps diagonally across now and then.
    if (!state.reducedMotion) {
      const ts = Math.max(0, now - state.shimmerOffset);
      const p = ((ts % CONFIG.shimmer.period) / CONFIG.shimmer.period) / CONFIG.shimmer.travel;
      if (p < 1) {
        const ux = 0.88, uy = 0.48;                // direction of travel
        const band = Math.max(W, H) * 0.16;
        const len = W * ux + H * uy;
        const s = -band + p * (len + 2 * band);
        const gr = g.createLinearGradient((s - band) * ux, (s - band) * uy, (s + band) * ux, (s + band) * uy);
        gr.addColorStop(0, 'rgba(255,248,232,0)');
        gr.addColorStop(0.5, `rgba(255,248,232,${CONFIG.shimmer.strength})`);
        gr.addColorStop(1, 'rgba(255,248,232,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      }
    }

    // Soft bloom of light when the opening shot completes.
    if (state.bloomStart) {
      const bp = (now - state.bloomStart) / 450;
      if (bp >= 1) {
        state.bloomStart = 0;
      } else {
        const fe = state.grid.faceEllipse;
        const bx = (fe.x / state.grid.w) * W;
        const by = (fe.y / state.grid.h) * H;
        const bloom = g.createRadialGradient(bx, by, 0, bx, by, Math.max(W, H) * 0.75);
        const a = 0.55 * Math.pow(1 - bp, 2);
        bloom.addColorStop(0, `rgba(255,246,225,${a.toFixed(3)})`);
        bloom.addColorStop(1, 'rgba(255,246,225,0)');
        g.fillStyle = bloom;
        g.fillRect(0, 0, W, H);
      }
    }

    // Remove the face area from the effect layer…
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(state.mask, 0, 0);

    // …and apply it with "screen" blending, which can only brighten.
    const ctx = state.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop'; // only where characters are drawn: black stays black
    ctx.drawImage(state.fx, 0, 0, els.canvas.width, els.canvas.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ------------------------------------------------------------------------
   * CINEMATIC OPENING
   * Thousands of characters stream in from all sides (and a few drop in
   * from the "camera"), leave light trails, and land on their own spot in
   * the picture. Each cell of the portrait appears the moment its character
   * arrives: the outer background first, the face last. The view slowly
   * pulls back, then a soft bloom and a light sweep finish the shot.
   * ---------------------------------------------------------------------- */
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function setupIntro(G, now) {
    if (CONFIG.intro.style === 'lightshow') { setupLightshow(G, now); return; }
    if (CONFIG.intro.style === 'drone') { setupDrone(G, now); return; }
    const cfg = CONFIG.intro;
    const n = G.n;
    const sp = Math.max(0.1, cfg.speed || 1);
    const I = { start: now, setupAt: now, dur: cfg.duration / 1000 / sp, fade: cfg.fade / sp };

    // When each cell appears (seconds): far from the face early, face last.
    I.delay = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = G.dist[i] / G.maxDist;
      I.delay[i] = (cfg.firstArrival + (1 - f) * cfg.assemble * 0.6 + Math.random() * cfg.assemble * 0.4) / sp;
    }

    // Flying characters, each aimed at one cell.
    const count = clamp(Math.round((G.w * G.h) / 450), 300, LOW_POWER ? Math.round(cfg.flyers * 0.45) : cfg.flyers);
    const half = Math.max(1, (state.ramp.length / 2) | 0);
    const cx0 = G.w / 2;
    const cy0 = G.h / 2;
    const reach = Math.hypot(G.w, G.h) / 2;
    I.fly = [];
    for (let k = 0; k < count; k++) {
      let i = (Math.random() * n) | 0;
      for (let tries = 0; tries < 4 && G.chars[i] === ' '; tries++) i = (Math.random() * n) | 0;
      const col = i % G.cols;
      const row = (i / G.cols) | 0;
      const tx = (col + 0.5) * G.cellW;
      const ty = (row + 0.5) * G.cellH;
      const arrive = I.delay[i];
      const t0 = Math.max(0.02, arrive - rand(cfg.travel[0], cfg.travel[1]) / sp);
      const f = { i, tx, ty, t0, d: arrive - t0, ch: state.ramp[half + ((Math.random() * half) | 0)] };
      if (Math.random() < 0.18) {
        // Drops in from the camera: starts large near its spot and shrinks into place.
        f.sx = tx + rand(-0.08, 0.08) * G.w;
        f.sy = ty + rand(-0.08, 0.08) * G.h;
        f.cx = (f.sx + tx) / 2;
        f.cy = (f.sy + ty) / 2;
        f.s0 = rand(6, 11);
      } else {
        // Streams in from outside the screen, along a gentle curve.
        const a = rand(0, Math.PI * 2);
        const r = reach * rand(1.05, 1.5);
        f.sx = cx0 + Math.cos(a) * r;
        f.sy = cy0 + Math.sin(a) * r;
        const bend = rand(-0.35, 0.35);
        f.cx = (f.sx + tx) / 2 - (ty - f.sy) * bend;
        f.cy = (f.sy + ty) / 2 + (tx - f.sx) * bend;
        f.s0 = rand(1.8, 4.2);
      }
      I.fly.push(f);
    }

    // Reveal mask (one pixel per cell), the masked picture, and the trails.
    I.mask = makeCanvas(G.cols, G.rows);
    I.maskCtx = I.mask.getContext('2d');
    I.maskData = I.maskCtx.createImageData(G.cols, G.rows);
    for (let k = 0; k < I.maskData.data.length; k += 4) {
      I.maskData.data[k] = 255; I.maskData.data[k + 1] = 255; I.maskData.data[k + 2] = 255;
    }
    // The opening lasts only a second and is all motion, so it is composed at
    // half resolution (about 4× less work per frame); the sharp picture takes
    // over the moment it ends.
    const hw = Math.max(1, els.canvas.width >> 1);
    const hh = Math.max(1, els.canvas.height >> 1);
    I.trail = makeCanvas(hw, hh);
    I.trailCtx = I.trail.getContext('2d');
    I.view = makeCanvas(hw, hh);
    I.viewCtx = I.view.getContext('2d');
    I.baseHalf = makeCanvas(hw, hh);
    const bh2 = I.baseHalf.getContext('2d');
    bh2.imageSmoothingQuality = 'high';
    bh2.drawImage(state.base, 0, 0, hw, hh);

    state.intro = I;
    document.body.classList.remove('intro-done');
    document.body.classList.add('intro-playing');
  }

  /* ------------------------------------------------------------------------
   * DRONE LIGHT SHOW OPENING
   * Stage 1  Drones enter from all directions (sides and corners), each on
   *          its own curved path toward the exact centre of the screen.
   * Stage 2  They pack densely into one circular cluster, centred, with a
   *          diameter of 50% of the screen width; it glows and holds.
   * Stage 3  Every drone flies out of the cluster, on its own smooth path,
   *          to its exact spot. Each drone IS a character (or a tiny group)
   *          of the portrait: that character appears only when its drone
   *          lands there. Nothing fades in or morphs.
   * Stage 4  The completed portrait lights up brightly and holds.
   * Drones are drawn as single LED points into a pixel buffer, plus a soft
   * light bloom, so tens of thousands of them stay smooth.
   * ---------------------------------------------------------------------- */
  function setupLightshow(G, now) {
    const S = CONFIG.lightshow;
    const sp = Math.max(0.1, CONFIG.intro.speed || 1);
    document.querySelectorAll('.lightshow').forEach((el) => el.remove());

    const W = window.innerWidth;
    const H = window.innerHeight;
    const rect = els.canvas.getBoundingClientRect();
    const sx = rect.width / G.w;   // canvas CSS px -> screen px
    const sy = rect.height / G.h;

    // --- Which cells need a drone (anything visible), grouped if too many.
    const need = new Uint8Array(G.n);
    let count = 0;
    for (let i = 0; i < G.n; i++) {
      if ((G.subj && G.subj[i] >= 0.5) || G.chars[i] !== ' ') { need[i] = 1; count++; }
    }
    const cap = LOW_POWER ? S.lowPowerMaxDrones : S.maxDrones;
    let bw = 1, bh = 1;
    while (count / (bw * bh) > cap && bw * bh < 16) { if (bw === bh) bw *= 2; else bh *= 2; }
    const blocks = [];
    for (let r0 = 0; r0 < G.rows; r0 += bh) {
      for (let c0 = 0; c0 < G.cols; c0 += bw) {
        const cells = [];
        let R = 0, Gc = 0, B = 0, A = 0;
        for (let r = r0; r < Math.min(G.rows, r0 + bh); r++) {
          for (let c = c0; c < Math.min(G.cols, c0 + bw); c++) {
            const i = r * G.cols + c;
            if (!need[i]) continue;
            cells.push(i);
            const k = boostFactor(G.rgb[i * 3], G.rgb[i * 3 + 1], G.rgb[i * 3 + 2]);
            R += G.rgb[i * 3] * k; Gc += G.rgb[i * 3 + 1] * k; B += G.rgb[i * 3 + 2] * k; A += G.alpha[i];
          }
        }
        if (!cells.length) continue;
        const m = cells.length;
        blocks.push({
          cells,
          fx: rect.left + (c0 + Math.min(bw, G.cols - c0) / 2) * G.cellW * sx,
          fy: rect.top + (r0 + Math.min(bh, G.rows - r0) / 2) * G.cellH * sy,
          r: R / m, g: Gc / m, b: B / m, a: Math.min(1, A / m),
        });
      }
    }
    const N = blocks.length;

    // --- Typed arrays for speed.
    const f32 = () => new Float32Array(N);
    const D = {
      fx: f32(), fy: f32(), dx: f32(), dy: f32(), ax: f32(), ay: f32(),
      c1x: f32(), c1y: f32(), c3x: f32(), c3y: f32(),
      t1: f32(), d1: f32(), t3: f32(), d3: f32(), lum: f32(),
      col: new Uint32Array(N), landed: new Uint8Array(N),
    };
    const ccx = W / 2;            // exact centre of the screen
    const ccy = H / 2;
    let Rd = (S.diameter * W) / 2; // cluster radius: 50% of the width across
    Rd = Math.min(Rd, H * 0.47);   // (only on ultra-wide screens: keep it fully on screen)

    // Cluster slots: a PERFECTLY round, evenly filled disc. Drones are sorted
    // by the direction of their final spot and split into equal-count angular
    // sectors; inside each sector, nearer spots get inner slots. So every
    // drone sits in the disc on the side of its destination and later flies
    // outward to it, while the disc itself is uniform in every direction.
    const dist = new Float32Array(N);
    const angle = new Float32Array(N);
    blocks.forEach((bl, k) => {
      dist[k] = Math.hypot(bl.fx - ccx, bl.fy - ccy);
      angle[k] = Math.atan2(bl.fy - ccy, bl.fx - ccx);
    });
    const byAngle = Array.from({ length: N }, (_, k) => k).sort((p, q) => angle[p] - angle[q]);
    const K = Math.max(8, Math.round(Math.sqrt(N) / 2));   // number of sectors
    const slotA = new Float32Array(N);
    const slotR = new Float32Array(N);                       // 0..1, uniform by area
    const rank = new Float32Array(N);                        // 0 = innermost, 1 = outermost
    for (let g = 0; g < K; g++) {
      const from = Math.floor((g * N) / K);
      const to = Math.floor(((g + 1) * N) / K);
      const m = to - from;
      if (m <= 0) continue;
      const group = byAngle.slice(from, to);
      // Scatter m points evenly (by area) over this sector, sort them from the
      // centre outwards, and give them to the drones nearest-first. The cluster
      // looks naturally packed (no lines or grid), and each drone still sits on
      // the side of its destination, closer to the centre if its spot is.
      const pr = new Float32Array(m);
      for (let j = 0; j < m; j++) pr[j] = Math.sqrt((j + Math.random()) / m);
      group.slice().sort((p, q) => dist[p] - dist[q]).forEach((k, j) => {
        slotR[k] = pr[j];
        slotA[k] = -Math.PI + (2 * Math.PI * (g + Math.random())) / K;
        rank[k] = j / Math.max(1, m - 1);
      });
    }

    const enter = S.enter / sp;
    const hold = S.cluster / sp;
    const build = S.build / sp;
    const reach = Math.hypot(W, H) / 2;
    const packed = (r, g, b) => (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);

    for (let k = 0; k < N; k++) {
      const bl = blocks[k];
      D.fx[k] = bl.fx; D.fy[k] = bl.fy;
      // Cluster slot (uniform density inside a perfect circle).
      const sr = Rd * slotR[k];
      const sa = slotA[k];
      D.dx[k] = ccx + Math.cos(sa) * sr;
      D.dy[k] = ccy + Math.sin(sa) * sr;
      // Stage 1: enter from a random direction (sides AND corners), just off screen.
      const ea = Math.random() * Math.PI * 2;
      const ex = Math.cos(ea), ey = Math.sin(ea);
      const toEdge = Math.min(Math.abs((W / 2) / (ex || 1e-6)), Math.abs((H / 2) / (ey || 1e-6)));
      const out = toEdge + rand(20, 0.25 * reach);
      D.ax[k] = ccx + ex * out;
      D.ay[k] = ccy + ey * out;
      // Unique, natural curve: control point pushed sideways.
      const mx = (D.ax[k] + D.dx[k]) / 2, my = (D.ay[k] + D.dy[k]) / 2;
      const lx = D.dx[k] - D.ax[k], ly = D.dy[k] - D.ay[k];
      const bend1 = rand(-0.38, 0.38);
      D.c1x[k] = mx - ly * bend1; D.c1y[k] = my + lx * bend1;
      D.d1[k] = rand(0.45, 0.62) * enter;
      D.t1[k] = Math.random() * (enter - D.d1[k]);
      // Stage 3: from the cluster to the exact spot. Outer slots leave first,
      // so drones never have to pass through each other.
      const fx2 = (D.dx[k] + D.fx[k]) / 2, fy2 = (D.dy[k] + D.fy[k]) / 2;
      const lx3 = D.fx[k] - D.dx[k], ly3 = D.fy[k] - D.dy[k];
      const bend3 = rand(-0.22, 0.22);
      D.c3x[k] = fx2 - ly3 * bend3; D.c3y[k] = fy2 + lx3 * bend3;
      D.d3[k] = rand(0.42, 0.6) * build;
      D.t3[k] = enter + hold + (1 - rank[k]) * 0.25 * build + Math.random() * (build * 0.75 - D.d3[k] - 0.25 * build * (1 - rank[k]) + 0.0001) * 0.999;
      if (D.t3[k] + D.d3[k] > enter + hold + build) D.t3[k] = enter + hold + build - D.d3[k];
      D.col[k] = packed(bl.r | 0, bl.g | 0, bl.b | 0);
      D.lum[k] = 0.35 + 0.65 * bl.a;
    }

    // --- Canvases: pixel buffer (1 px = 1 drone), sky (display) and bloom.
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(3.2e6 / (W * H)));
    const bwid = Math.max(1, Math.round(W * scale));
    const bhei = Math.max(1, Math.round(H * scale));
    const buf = makeCanvas(bwid, bhei);
    const bctx = buf.getContext('2d');
    const img = bctx.createImageData(bwid, bhei);
    const px = new Uint32Array(img.data.buffer);
    const sky = makeCanvas(bwid, bhei);
    sky.className = 'lightshow';
    sky.setAttribute('aria-hidden', 'true');
    document.body.appendChild(sky);
    const bloom = makeCanvas(Math.max(1, bwid >> 2), Math.max(1, bhei >> 2));

    // Reveal mask: a cell appears the moment its drone lands (no fading).
    const mask = makeCanvas(G.cols, G.rows);
    const mctx = mask.getContext('2d');
    const mdata = mctx.createImageData(G.cols, G.rows);
    for (let i = 0; i < G.n; i++) {
      mdata.data[i * 4] = 255; mdata.data[i * 4 + 1] = 255; mdata.data[i * 4 + 2] = 255;
      mdata.data[i * 4 + 3] = need[i] ? 0 : 255; // empty cells have nothing to show
    }

    const I = {
      style: 'lightshow', lightshow: true, start: now, setupAt: now,
      enter, hold, build, final: S.final / sp,
      N, D, blocks, ccx, ccy, Rd, scale, buf, bctx, img, px, sky, sctx: sky.getContext('2d'),
      bloom, blctx: bloom.getContext('2d'), mask, mctx, mdata, landedCount: 0, allLandedAt: 0,
      ledPacked: packed(S.ledColor[0], S.ledColor[1], S.ledColor[2]),
    };
    I.dur = enter + hold + I.build + I.final;
    els.canvas.style.visibility = '';
    state.intro = I;
    document.body.classList.add('intro-playing', 'intro-done'); // full-screen: no letterbox bars
  }

  function drawLightshow(ctx, G, now) {
    const I = state.intro;
    if (!I.started) { I.started = true; I.start = now; I.setupLag = now - I.setupAt; }
    if (I.last && now - I.last > 1000) I.start += now - I.last - 33; // tab was hidden
    I.last = now;
    I.frames = (I.frames || 0) + 1;
    const t = (now - I.start) / 1000;
    const S = CONFIG.lightshow;
    const D = I.D;
    const N = I.N;
    const px = I.px;
    const bw = I.buf.width;
    const bh = I.buf.height;
    const sc = I.scale;
    px.fill(0);

    const tHold = I.enter;                 // cluster complete
    const tBuild = I.enter + I.hold;       // spreading starts
    const inHold = t >= tHold && t < tBuild;
    const holdGlow = inHold ? 0.6 + 0.4 * Math.sin(((t - tHold) / I.hold) * Math.PI) : 0;
    const ledR = S.ledColor[0], ledG = S.ledColor[1], ledB = S.ledColor[2];
    const clR = S.clusterColor[0], clG = S.clusterColor[1], clB = S.clusterColor[2];
    let maskDirty = false;

    for (let k = 0; k < N; k++) {
      if (D.landed[k]) continue;
      let x, y, r, g, b, bright = D.lum[k];
      if (t < D.t1[k]) continue;                       // not entered yet
      if (t < D.t1[k] + D.d1[k]) {
        // Stage 1: curved flight in from off screen.
        const p = easeInOutCubic((t - D.t1[k]) / D.d1[k]);
        const u = 1 - p;
        x = u * u * D.ax[k] + 2 * u * p * D.c1x[k] + p * p * D.dx[k];
        y = u * u * D.ay[k] + 2 * u * p * D.c1y[k] + p * p * D.dy[k];
        r = ledR; g = ledG; b = ledB;
        bright = 0.8 + 0.2 * p;
      } else if (t < D.t3[k]) {
        // Stage 2: in the cluster (bright, warm white, densely packed).
        x = D.dx[k]; y = D.dy[k];
        r = clR; g = clG; b = clB;
        bright = 0.85 + 0.15 * holdGlow;
      } else if (t < D.t3[k] + D.d3[k]) {
        // Stage 3: flying out to its exact spot; the light takes on its colour.
        const p = easeInOutCubic((t - D.t3[k]) / D.d3[k]);
        const u = 1 - p;
        x = u * u * D.dx[k] + 2 * u * p * D.c3x[k] + p * p * D.fx[k];
        y = u * u * D.dy[k] + 2 * u * p * D.c3y[k] + p * p * D.fy[k];
        const c = D.col[k];
        r = lerp(clR, c & 255, p); g = lerp(clG, (c >> 8) & 255, p); b = lerp(clB, (c >> 16) & 255, p);
        bright = lerp(0.95, D.lum[k], p);
      } else {
        // Landed: from now on its character is part of the portrait.
        D.landed[k] = 1;
        I.landedCount++;
        for (const i of I.blocks[k].cells) I.mdata.data[i * 4 + 3] = 255;
        maskDirty = true;
        continue;
      }
      const xi = (x * sc) | 0;
      const yi = (y * sc) | 0;
      if (xi < 0 || yi < 0 || xi >= bw - 1 || yi >= bh - 1) continue;
      const v = (255 << 24) | (((b * bright) & 255) << 16) | (((g * bright) & 255) << 8) | ((r * bright) & 255);
      const o = yi * bw + xi;
      px[o] = v;
      px[o + 1] = v; px[o + bw] = v; px[o + bw + 1] = v; // each drone is a 2×2 LED
    }
    if (maskDirty) I.mctx.putImageData(I.mdata, 0, 0);
    if (I.landedCount >= N && !I.allLandedAt) I.allLandedAt = t;

    // Sky: the LED points, plus a soft bloom of light around them.
    I.bctx.putImageData(I.img, 0, 0);
    const g2 = I.sctx;
    g2.globalCompositeOperation = 'source-over';
    g2.clearRect(0, 0, bw, bh);
    g2.drawImage(I.buf, 0, 0);
    const bl = I.blctx;
    bl.clearRect(0, 0, I.bloom.width, I.bloom.height);
    bl.imageSmoothingQuality = 'high';
    bl.drawImage(I.buf, 0, 0, I.bloom.width, I.bloom.height);
    g2.globalCompositeOperation = 'lighter';
    g2.globalAlpha = Math.min(1, S.glow * (0.9 + 1.1 * holdGlow));
    g2.imageSmoothingEnabled = true;
    g2.drawImage(I.bloom, 0, 0, bw, bh);
    g2.globalAlpha = Math.min(1, S.glow * (0.5 + 0.6 * holdGlow));
    g2.drawImage(I.bloom, -bw * 0.01, -bh * 0.01, bw * 1.02, bh * 1.02);
    g2.globalAlpha = 1;
    g2.globalCompositeOperation = 'source-over';

    // Portrait: only the characters whose drones have landed.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(state.base, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(I.mask, 0, 0, els.canvas.width, els.canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'source-over';
    // Stage 4: the completed portrait lights up brightly, then settles.
    if (I.allLandedAt) {
      const k = clamp((t - I.allLandedAt) / 1.2, 0, 1);
      const flash = Math.sin(Math.PI * Math.min(1, k * 1.6)) * (1 - k * 0.5);
      if (flash > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 * flash;
        ctx.drawImage(state.base, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    if (t >= I.dur || (I.allLandedAt && t - I.allLandedAt >= I.final)) finishIntro(now);
  }

  function endLightshow(I) {
    els.canvas.style.visibility = '';
    if (I.sky) {
      I.sky.classList.add('is-leaving');
      setTimeout(() => I.sky.remove(), 500);
    }
  }

  /* ------------------------------------------------------------------------
   * 3D DRONE-VIEW OPENING
   * The picture is split into relief layers by brightness (the faint
   * background at ground level, the person above it, brightest parts such
   * as the face highest). Each layer is a canvas placed in real 3D space
   * with CSS transforms, so the browser's graphics card renders a true
   * perspective camera flight smoothly. As the camera lands, every layer
   * returns to height 0, so the last frame is exactly the flat portrait.
   * ---------------------------------------------------------------------- */
  function setupDrone(G, now) {
    const D = CONFIG.drone;
    const sp = Math.max(0.1, CONFIG.intro.speed || 1);
    const n = G.n;
    const I = { style: 'drone', drone: true, start: now, setupAt: now, dur: D.duration / 1000 / sp };

    // When each cell materialises: outer areas first, the face last.
    I.delay = new Float32Array(n);
    const R = D.reveal * I.dur;
    for (let i = 0; i < n; i++) {
      const f = G.dist[i] / G.maxDist;
      I.delay[i] = R * ((1 - f) * 0.62 + Math.random() * 0.33); // outer areas visible from the first frame
    }
    I.fade = Math.max(0.05, 0.14 / sp);

    // Relief layer of each cell: 0 = faint background (ground level), then
    // the person by brightness (brighter = higher).
    const L = Math.max(2, D.layers | 0);
    const rampMax = Math.max(1, state.ramp.length - 1);
    I.band = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!G.subj || G.subj[i] < 0.5) { I.band[i] = 0; continue; }
      // The face always stays together on the top layer, so it moves as
      // one rigid piece: its features never separate, even mid-flight.
      if (G.face[i] > 0.02) { I.band[i] = L - 1; continue; }
      const b = G.rampIdx[i] / rampMax;
      I.band[i] = 1 + Math.min(L - 2, Math.floor(b * (L - 1)));
    }

    // Build the 3D stage: a container (the camera moves it) holding one
    // canvas per relief layer, positioned exactly over the portrait canvas.
    document.querySelectorAll('.drone').forEach((el) => el.remove());
    const fig = els.canvas.parentNode;
    const box = document.createElement('div');
    box.className = 'drone';
    box.setAttribute('aria-hidden', 'true');
    Object.assign(box.style, {
      left: els.canvas.offsetLeft + 'px',
      top: els.canvas.offsetTop + 'px',
      width: G.w + 'px',
      height: G.h + 'px',
      transformOrigin: `${G.faceCss.x}px ${G.faceCss.y}px`,
    });
    fig.style.perspective = Math.round(Math.max(G.w, G.h) * 0.85) + 'px'; // strong perspective = clear depth
    fig.style.perspectiveOrigin = `${els.canvas.offsetLeft + G.faceCss.x}px ${els.canvas.offsetTop + G.faceCss.y}px`;
    fig.appendChild(box);

    // Layers are drawn at half resolution (the camera is moving, so this is
    // invisible) to keep the flight smooth on phones.
    const hw = Math.max(1, els.canvas.width >> 1);
    const hh = Math.max(1, els.canvas.height >> 1);
    I.baseHalf = makeCanvas(hw, hh);
    const bctx = I.baseHalf.getContext('2d');
    bctx.imageSmoothingQuality = 'high';
    bctx.drawImage(state.base, 0, 0, hw, hh);
    I.layers = [];
    for (let k = 0; k < L; k++) {
      const c = makeCanvas(hw, hh);
      c.className = 'drone__layer';
      box.appendChild(c);
      const mask = makeCanvas(G.cols, G.rows);
      const mctx = mask.getContext('2d');
      const data = mctx.createImageData(G.cols, G.rows);
      for (let i = 0; i < n; i++) {
        data.data[i * 4] = 255; data.data[i * 4 + 1] = 255; data.data[i * 4 + 2] = 255; data.data[i * 4 + 3] = 0;
      }
      I.layers.push({ canvas: c, ctx: c.getContext('2d'), mask, mctx, data, z: k / (L - 1) });
    }
    I.box = box;
    I.fig = fig;
    I.G = G;
    I.L = L;

    els.canvas.style.visibility = 'hidden'; // the 3D layers show the picture during the flight
    state.intro = I;
    document.body.classList.remove('intro-done');
    document.body.classList.add('intro-playing');
  }

  function drawDrone(G, now) {
    const I = state.intro;
    if (!I.started) { I.started = true; I.start = now; I.setupLag = now - I.setupAt; }
    if (I.last && now - I.last > 1000) I.start += now - I.last - 33; // tab was hidden
    I.last = now;
    I.frames = (I.frames || 0) + 1;
    const t = (now - I.start) / 1000;
    const p = clamp(t / I.dur, 0, 1);
    const D = CONFIG.drone;

    // 1. Which cells have materialised, written into their own layer's mask.
    const n = G.n;
    for (let i = 0; i < n; i++) {
      const a = (t - I.delay[i]) / I.fade;
      I.layers[I.band[i]].data.data[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
    }
    for (const Ly of I.layers) {
      Ly.mctx.putImageData(Ly.data, 0, 0);
      const c = Ly.ctx;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, Ly.canvas.width, Ly.canvas.height);
      c.drawImage(I.baseHalf, 0, 0);
      c.globalCompositeOperation = 'destination-in';
      c.imageSmoothingEnabled = false;
      c.drawImage(Ly.mask, 0, 0, Ly.canvas.width, Ly.canvas.height);
      c.imageSmoothingEnabled = true;
    }

    // 2. Camera: high, far, banked and off to the side at first; it sweeps
    //    in, descends and levels out gradually, landing gently.
    const q = 1 - p;
    const tilt = D.tilt * Math.pow(q, 1.3);
    const bank = D.bank * Math.pow(q, 1.5);
    const yaw = D.yaw * Math.pow(q, 1.2);
    const slide = -D.slide * G.w * q * q;
    const dist = D.distance * G.h * Math.pow(q, 2.2);
    const lift = 0.1 * G.h * Math.pow(q, 1.5);
    I.box.style.transform =
      `translate3d(${slide.toFixed(1)}px, ${lift.toFixed(1)}px, ${(-dist).toFixed(1)}px) ` +
      `rotateX(${tilt.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg) rotateZ(${bank.toFixed(2)}deg)`;

    // 3. Relief: layers stand up during the flight and settle flat on landing.
    const settle = easeInOutCubic(clamp((p - 0.45) / 0.55, 0, 1));
    const rise = D.rise * G.h * (1 - settle);
    for (const Ly of I.layers) Ly.canvas.style.transform = `translateZ(${(Ly.z * rise).toFixed(1)}px)`;

    if (p >= 1) finishIntro(now);
  }

  /** Hands over from the 3D layers to the sharp flat portrait. */
  function endDrone(I) {
    els.canvas.style.visibility = '';
    const box = I.box;
    if (box) {
      box.style.transform = 'none';
      box.classList.add('is-leaving');
      setTimeout(() => box.remove(), 400);
    }
    if (I.fig) {
      I.fig.style.perspective = '';
      I.fig.style.perspectiveOrigin = '';
    }
  }

  function finishIntro(now) {
    const I = state.intro;
    if (I && I.drone) endDrone(I);
    if (I && I.lightshow) endLightshow(I);
    if (I) state.introStats = { lag: Math.round(I.setupLag || 0), frames: I.frames || 0, fps: Math.round(((I.frames || 0) / Math.max(0.001, (now - I.start) / 1000)) * 10) / 10 };
    state.intro = null;
    state.bloomStart = now;          // soft flash of light when the shot completes
    state.shimmerOffset = now - 200; // and a light sweep right after
    document.body.classList.remove('intro-playing');
    document.body.classList.add('intro-done');
  }

  function drawIntro(ctx, G, now) {
    if (state.intro.style === 'lightshow') { drawLightshow(ctx, G, now); return; }
    if (state.intro.style === 'drone') { drawDrone(G, now); return; }
    const I = state.intro;
    // The clock starts on the first drawn frame and runs in real time, so a
    // slow device never stretches the opening (it only pauses if the tab was hidden).
    if (!I.started) { I.started = true; I.start = now; I.setupLag = now - I.setupAt; }
    if (I.last && now - I.last > 1000) I.start += now - I.last - 33; // tab was hidden
    I.last = now;
    I.frames = (I.frames || 0) + 1;
    const t = (now - I.start) / 1000;
    const bw = els.canvas.width;
    const bh = els.canvas.height;

    // 1. Which cells have appeared so far (each fades in quickly).
    const data = I.maskData.data;
    for (let i = 0; i < G.n; i++) {
      const a = (t - I.delay[i]) / I.fade;
      data[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
    }
    I.maskCtx.putImageData(I.maskData, 0, 0);

    // 2. Flying characters with fading light trails.
    const T = I.trailCtx;
    const tw = I.trail.width;
    const k = tw / G.w;
    T.setTransform(1, 0, 0, 1, 0, 0);
    T.globalCompositeOperation = 'destination-out';
    T.fillStyle = 'rgba(0,0,0,0.3)';
    T.fillRect(0, 0, tw, I.trail.height);
    T.globalCompositeOperation = 'source-over';
    T.font = G.font;
    T.textAlign = 'center';
    T.textBaseline = 'middle';
    for (const f of I.fly) {
      const p = (t - f.t0) / f.d;
      if (p < 0 || p > 1) continue;
      const e = easeOutCubic(p);
      const u = 1 - e;
      const x = u * u * f.sx + 2 * u * e * f.cx + e * e * f.tx;
      const y = u * u * f.sy + 2 * u * e * f.cy + e * e * f.ty;
      const sc = lerp(f.s0, 1, e);
      const a = Math.min(1, p * 6) * (p > 0.9 ? (1 - p) * 10 : 1);
      const c = f.i * 3;
      const m = e * e; // colour shifts from warm white to the cell's own colour
      T.fillStyle = rgba(lerp(255, G.rgb[c] * CONFIG.glyphBoost, m), lerp(240, G.rgb[c + 1] * CONFIG.glyphBoost, m), lerp(205, G.rgb[c + 2] * CONFIG.glyphBoost, m), a);
      T.setTransform(k * sc, 0, 0, k * sc, x * k, y * k);
      T.fillText(p > 0.8 ? G.chars[f.i] : f.ch, 0, 0);
    }

    // 3. Compose with a slow camera pull-back centred on the face.
    const V = I.viewCtx;
    const vw = I.view.width;
    const vh = I.view.height;
    V.globalCompositeOperation = 'source-over';
    V.clearRect(0, 0, vw, vh);
    V.drawImage(I.baseHalf, 0, 0);
    V.globalCompositeOperation = 'destination-in';  // keep only the cells that have arrived
    V.imageSmoothingEnabled = false;                 // crisp, cell by cell
    V.drawImage(I.mask, 0, 0, vw, vh);
    V.imageSmoothingEnabled = true;
    V.globalCompositeOperation = 'lighter';
    V.drawImage(I.trail, 0, 0);
    V.globalCompositeOperation = 'source-over';

    const zoom = 1 + CONFIG.intro.zoom * (1 - easeInOutCubic(clamp(t / I.dur, 0, 1)));
    const fx = G.faceCss.x * G.dpr;
    const fy = G.faceCss.y * G.dpr;
    ctx.setTransform(zoom, 0, 0, zoom, fx * (1 - zoom), fy * (1 - zoom));
    ctx.drawImage(I.view, 0, 0, bw, bh);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (t >= I.dur) finishIntro(now);
  }

  /** Debug overlay (index.html?debug): eye ellipses, eye cells and face area. */
  function drawDebug(ctx, G) {
    const crop = state.crop;
    const sx = G.w / crop.w;
    const sy = G.h / crop.h;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,255,120,0.8)';
    G.eyeCells.forEach((c) => ctx.strokeRect(c.x + 0.5, c.y + 0.5, G.cellW - 1, G.cellH - 1));
    ctx.strokeStyle = 'rgba(255,60,60,0.95)';
    state.eyes.list.forEach((e) => {
      ctx.beginPath();
      ctx.ellipse((e.x - crop.x) * sx, (e.y - crop.y) * sy, (state.eyes.w / 2) * sx, (state.eyes.h / 2) * sy, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
    const fe = G.faceEllipse;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,220,0,0.8)';
    ctx.beginPath();
    ctx.ellipse(fe.x, fe.y, fe.rx, fe.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Draws one complete frame of the portrait. */
  /* ------------------------------------------------------------------------
   * TOUCH / MOUSE WAVES
   * Each pointer movement drops a ring at that spot. Rings spread outwards
   * as a short train of waves and die away. Every character cell under a
   * passing wave is pushed along the ring (in and out), and the crests catch
   * a little light. Only the cells a wave is passing through are touched,
   * so the rest of the picture is untouched and it settles back exactly.
   * ---------------------------------------------------------------------- */
  const ripple = {
    list: [],
    lastX: 0, lastY: 0, lastT: 0, has: false,
    scratch: null, sctx: null,
    ox: null, oy: null, cnt: 0,   // per-tile offsets (reused arrays)
  };

  function rippleEnabled() {
    return CONFIG.ripple && CONFIG.ripple.enabled && !state.reducedMotion && state.ready && !state.intro;
  }

  function addRipple(x, y, now, strength) {
    const max = CONFIG.ripple.maxRings;
    ripple.list.push({ x, y, t: now, s: strength });
    if (ripple.list.length > max) ripple.list.splice(0, ripple.list.length - max);
  }

  /** Pointer position → canvas pixels (handles CSS scaling and the breathing). */
  function pointerToCanvas(e) {
    const r = els.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const x = ((e.clientX - r.left) / r.width) * els.canvas.width;
    const y = ((e.clientY - r.top) / r.height) * els.canvas.height;
    if (x < 0 || y < 0 || x > els.canvas.width || y > els.canvas.height) return null;
    return { x, y, k: els.canvas.width / r.width }; // k: canvas px per CSS px
  }

  function onPointerMove(e) {
    if (!rippleEnabled()) { ripple.has = false; return; }
    const p = pointerToCanvas(e);
    if (!p) { ripple.has = false; return; }
    const now = performance.now();
    const step = CONFIG.ripple.spacing * p.k;
    if (!ripple.has) {
      ripple.has = true;
      ripple.lastX = p.x; ripple.lastY = p.y; ripple.lastT = now;
      addRipple(p.x, p.y, now, 0.7);
      return;
    }
    const dx = p.x - ripple.lastX;
    const dy = p.y - ripple.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < step) return;
    // Faster strokes make slightly stronger waves.
    const v = dist / p.k / Math.max(8, now - ripple.lastT); // CSS px per ms
    const strength = clamp(0.55 + v * 0.35, 0.55, 1.15);
    // Fill in the path of a fast stroke so the trail has no gaps.
    const n = Math.min(4, Math.floor(dist / step));
    for (let i = 1; i <= n; i++) {
      addRipple(ripple.lastX + (dx * i) / n, ripple.lastY + (dy * i) / n, now - (n - i) * 12, strength);
    }
    ripple.lastX = p.x; ripple.lastY = p.y; ripple.lastT = now;
  }

  function onPointerDown(e) {
    if (!rippleEnabled()) return;
    const p = pointerToCanvas(e);
    if (!p) return;
    const now = performance.now();
    addRipple(p.x, p.y, now, 1.25); // a tap makes one stronger splash
    ripple.has = true;
    ripple.lastX = p.x; ripple.lastY = p.y; ripple.lastT = now;
  }

  function onPointerEnd(e) {
    if (e.pointerType !== 'mouse') ripple.has = false; // next touch starts fresh
  }

  function initRipples() {
    const opts = { passive: true };
    window.addEventListener('pointermove', onPointerMove, opts);
    window.addEventListener('pointerdown', onPointerDown, opts);
    window.addEventListener('pointerup', onPointerEnd, opts);
    window.addEventListener('pointercancel', onPointerEnd, opts);
    document.addEventListener('mouseleave', () => { ripple.has = false; });
  }

  /* Smooth version on the graphics card (WebGL): every pixel is bent by the
   * waves, like looking through water, and the crests catch the light. Only
   * the area the waves cover is processed. Pixels outside the waves are
   * copied exactly, so the picture is untouched there. */
  const MAX_RINGS_GL = 48;
  const rippleGL = {
    tried: false, ok: false, gl: null, canvas: null, prog: null, tex: null, loc: null,
    region: null, rctx: null, data: new Float32Array(MAX_RINGS_GL * 4),
  };

  function initRippleGL() {
    rippleGL.tried = true;
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: true });
      if (!gl) return;
      const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
      const fs = `
        precision highp float;
        uniform sampler2D tex;
        uniform vec2 size;      // region size (px)
        uniform vec2 offset;    // region position on the canvas (px)
        uniform vec4 rings[${MAX_RINGS_GL}]; // x, y, radius, strength (px)
        uniform int count;
        uniform float lam;      // wavelength (px)
        uniform float light;    // crest brightness
        uniform float ampRef;   // full strength (px)
        const float TAU = 6.2831853;
        void main() {
          vec2 q = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) + offset;
          vec2 push = vec2(0.0);
          float h = 0.0;
          for (int i = 0; i < ${MAX_RINGS_GL}; i++) {
            if (i >= count) break;
            vec4 r = rings[i];
            vec2 d = q - r.xy;
            float dist = max(length(d), 0.001);
            float u = (dist - r.z) / lam;
            if (u < -2.6 || u > 1.1) continue;
            float e = exp(-(u + 0.75) * (u + 0.75) * 0.9);
            push += (d / dist) * (r.w * e * sin(u * TAU));
            h += e * cos(u * TAU) * (r.w / ampRef);
          }
          float m = length(push);                     // overlapping rings never tear the picture
          if (m > 1.4 * ampRef) push *= 1.4 * ampRef / m;
          vec2 src = q - push - offset;
          vec4 c = texture2D(tex, src / size);
          float lift = light * clamp(h, 0.0, 1.5);
          float shade = 1.0 + 0.25 * clamp(h, -1.0, 0.0);
          c.rgb = min(c.rgb * shade + vec3(lift) * c.a, vec3(c.a));
          gl_FragColor = c;
        }`;
      const mk = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        return sh;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, mk(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const ap = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(ap);
      gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      const loc = {};
      ['tex', 'size', 'offset', 'rings', 'count', 'lam', 'light', 'ampRef'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });
      gl.uniform1i(loc.tex, 0);
      c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); rippleGL.ok = false; });
      Object.assign(rippleGL, { ok: true, gl, canvas: c, prog, tex, loc });
      rippleGL.region = makeCanvas(1, 1);
      rippleGL.rctx = rippleGL.region.getContext('2d');
    } catch (err) {
      rippleGL.ok = false;
    }
  }

  /** Returns true if the GPU drew the waves. */
  function drawRipplesGL(ctx, live, box, lam, A) {
    if (!rippleGL.tried) initRippleGL();
    if (!rippleGL.ok) return false;
    const { gl, canvas: gc, loc } = rippleGL;
    const [x0, y0, x1, y1] = box;
    const w = x1 - x0;
    const h = y1 - y0;
    // Copy the wave area out of the portrait and upload it.
    const rc = rippleGL.region;
    if (rc.width !== w || rc.height !== h) { rc.width = w; rc.height = h; }
    const rctx = rippleGL.rctx;
    rctx.clearRect(0, 0, w, h);
    rctx.drawImage(els.canvas, x0, y0, w, h, 0, 0, w, h);
    if (gc.width !== w || gc.height !== h) { gc.width = w; gc.height = h; }
    gl.viewport(0, 0, w, h);
    gl.bindTexture(gl.TEXTURE_2D, rippleGL.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rc);
    const n = Math.min(MAX_RINGS_GL, live.length);
    const data = rippleGL.data;
    data.fill(0);
    const from = live.length - n; // the newest rings matter most
    for (let i = 0; i < n; i++) {
      const r = live[from + i];
      data[i * 4] = r.x; data[i * 4 + 1] = r.y; data[i * 4 + 2] = r.rad; data[i * 4 + 3] = r.amp;
    }
    gl.uniform4fv(loc.rings, data);
    gl.uniform1i(loc.count, n);
    gl.uniform2f(loc.size, w, h);
    gl.uniform2f(loc.offset, x0, y0);
    gl.uniform1f(loc.lam, lam);
    gl.uniform1f(loc.light, CONFIG.ripple.highlight);
    gl.uniform1f(loc.ampRef, A);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (gl.isContextLost()) { rippleGL.ok = false; return false; }
    // Put the rippled area back into the portrait.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(x0, y0, w, h);
    ctx.drawImage(gc, x0, y0);
    return true;
  }

  function drawRipples(ctx, G, now) {
    const S = CONFIG.ripple;
    const lifeMs = S.life * 1000;
    let list = ripple.list;
    if (!list.length) return;
    if (now - list[0].t >= lifeMs) {
      ripple.list = list = list.filter((r) => now - r.t < lifeMs);
      if (!list.length) return;
    }
    const canvas = els.canvas;
    const cw = canvas.width;
    const chh = canvas.height;
    const d = G.dpr;
    const lam = S.wavelength * d;
    const speed = S.speed * d;
    const A = S.amplitude * d;
    const TAU = Math.PI * 2;

    // Rings: radius, strength now, and the band where the waves are.
    let x0 = cw, y0 = chh, x1 = 0, y1 = 0, area = 0;
    const live = [];
    for (const r of list) {
      const age = (now - r.t) / 1000;
      if (age < 0) continue;
      const life = age / S.life;
      const amp = A * r.s * Math.pow(1 - life, 1.6) * (0.35 + 0.65 * Math.min(1, age / 0.08));
      if (amp < 0.25) continue;
      const rad = speed * age;
      const inner = Math.max(0, rad - 2.6 * lam);
      const outer = rad + 1.1 * lam;
      live.push({ x: r.x, y: r.y, rad, inner, outer, amp, life });
      x0 = Math.min(x0, r.x - outer); y0 = Math.min(y0, r.y - outer);
      x1 = Math.max(x1, r.x + outer); y1 = Math.max(y1, r.y + outer);
      area += Math.PI * (outer * outer - inner * inner);
    }
    if (!live.length) return;
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(cw, Math.ceil(x1)); y1 = Math.min(chh, Math.ceil(y1));
    if (x1 <= x0 || y1 <= y0) return;
    if (drawRipplesGL(ctx, live, [x0, y0, x1, y1], lam, A)) { ripple.mode = 'gpu'; return; }
    ripple.mode = 'tiles';

    // Tiles follow the character grid, so whole characters move. On big
    // waves, tiles of 2×2 (or more) characters keep it smooth.
    const cW = G.cellW * d;
    const cH = G.cellH * d;
    const budget = LOW_POWER ? 2500 : 5000;
    const est = Math.min(area, (x1 - x0) * (y1 - y0)) / (cW * cH);
    const kq = Math.max(1, Math.ceil(Math.sqrt(est / budget)));
    const tW = cW * kq;
    const tH = cH * kq;
    const c0 = Math.floor(x0 / tW), c1 = Math.ceil(x1 / tW);
    const r0 = Math.floor(y0 / tH), r1 = Math.ceil(y1 / tH);
    const nc = c1 - c0, nr = r1 - r0, nt = nc * nr;
    if (!ripple.ox || ripple.ox.length < nt) {
      ripple.ox = new Float32Array(nt * 1.5 | 0);
      ripple.oy = new Float32Array(nt * 1.5 | 0);
    }
    const OX = ripple.ox, OY = ripple.oy;
    OX.fill(0, 0, nt); OY.fill(0, 0, nt);

    // Add up every ring's push for the tiles in its band.
    for (const w of live) {
      const ca = Math.max(c0, Math.floor((w.x - w.outer) / tW));
      const cb = Math.min(c1 - 1, Math.floor((w.x + w.outer) / tW));
      const ra = Math.max(r0, Math.floor((w.y - w.outer) / tH));
      const rb = Math.min(r1 - 1, Math.floor((w.y + w.outer) / tH));
      const in2 = w.inner * w.inner, out2 = w.outer * w.outer;
      for (let rr = ra; rr <= rb; rr++) {
        const py = (rr + 0.5) * tH - w.y;
        const py2 = py * py;
        if (py2 > out2) continue;
        const base = (rr - r0) * nc - c0;
        for (let cc = ca; cc <= cb; cc++) {
          const px = (cc + 0.5) * tW - w.x;
          const q = px * px + py2;
          if (q > out2 || q < in2) continue;
          const dist = Math.sqrt(q) || 1;
          const u = (dist - w.rad) / lam;              // waves sit just behind the front
          const env = Math.exp(-(u + 0.75) * (u + 0.75) * 0.9);
          const push = (w.amp * env * Math.sin(u * TAU)) / dist;
          OX[base + cc] += px * push;
          OY[base + cc] += py * push;
        }
      }
    }

    // Copy the area, then move the cells a wave is passing through.
    if (!ripple.scratch || ripple.scratch.width !== cw || ripple.scratch.height !== chh) {
      ripple.scratch = makeCanvas(cw, chh);
      ripple.sctx = ripple.scratch.getContext('2d');
    }
    const sc = ripple.sctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    sc.clearRect(x0, y0, x1 - x0, y1 - y0);
    sc.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);

    const moved = [];
    ctx.beginPath();
    for (let rr = r0; rr < r1; rr++) {
      const sy = Math.round(rr * tH);
      const sh = Math.round((rr + 1) * tH) - sy;
      for (let cc = c0; cc < c1; cc++) {
        const i = (rr - r0) * nc + (cc - c0);
        const ox = Math.round(OX[i]);
        const oy = Math.round(OY[i]);
        if (!ox && !oy) continue;
        const sx = Math.round(cc * tW);
        const sw = Math.round((cc + 1) * tW) - sx;
        ctx.rect(sx, sy, sw, sh);
        moved.push(sx, sy, sw, sh, ox, oy);
      }
    }
    if (moved.length) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();                                   // lift the moving cells out…
      ctx.globalCompositeOperation = 'source-over';
      for (let j = 0; j < moved.length; j += 6) {   // …and put them down shifted
        const sx = moved[j], sy = moved[j + 1], sw = moved[j + 2], sh = moved[j + 3];
        ctx.drawImage(ripple.scratch, sx, sy, sw, sh, sx + moved[j + 4], sy + moved[j + 5], sw, sh);
      }
    }

    // Light on the crests (only on the characters, black stays black).
    if (S.highlight > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      for (const w of live) {
        const r1g = w.outer;
        const r0g = w.inner;
        const g = ctx.createRadialGradient(w.x, w.y, r0g, w.x, w.y, r1g);
        const steps = 14;
        for (let k = 0; k <= steps; k++) {
          const f = k / steps;
          const dist = r0g + f * (r1g - r0g);
          const u = (dist - w.rad) / lam;
          const env = Math.exp(-(u + 0.75) * (u + 0.75) * 0.9);
          const crest = Math.max(0, Math.cos(u * TAU - Math.PI / 2 + 0.6)); // just ahead of the push
          const a = S.highlight * env * crest * Math.min(1, w.amp / (A * 0.9));
          g.addColorStop(f, `rgba(255,250,238,${a.toFixed(3)})`);
        }
        ctx.fillStyle = g;
        ctx.fillRect(w.x - r1g, w.y - r1g, r1g * 2, r1g * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ripple.lastTiles = moved.length / 6;
  }

  function drawPortrait(now) {
    const G = state.grid;
    const ctx = state.ctx;
    if (!G || !ctx) return;
    const dt = state.lastTick ? Math.min(100, now - state.lastTick) : 16;
    state.lastTick = now;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);

    if (state.intro) {
      drawIntro(ctx, G, now);
      if (state.intro) return; // still playing; the normal effects start afterwards
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(state.base, 0, 0);
    prepText(ctx, G);
    updateAndDrawSparkles(ctx, G, now, dt);
    drawEyelids(ctx, G, blinkClosure(now));
    drawEffects(now);
    prepText(ctx, G);
    updateAndDrawGlints(ctx, G, now, dt);
    drawRipples(ctx, G, now);
    if (DEBUG) {
      prepText(ctx, G);
      drawDebug(ctx, G);
    }
  }

  /* ==========================================================================
   * 9. BACKGROUND PARTICLES (tiny drifting characters)
   * ======================================================================== */
  const particles = {
    items: [],
    ctx: null,
    w: 0,
    h: 0,
    colors: [[150, 220, 210], [255, 214, 140], [255, 175, 185], [255, 244, 220]],
    face: null,   // face area in screen pixels; specks fade out there

    init() {
      const c = $('#fx-particles');
      if (!c) return;
      this.canvas = c;
      this.ctx = c.getContext('2d');
      this.resize();
    },

    resize() {
      if (!this.ctx) return;
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = this.w;    // 1× resolution is plenty for soft particles
      this.canvas.height = this.h;
      const count = clamp(Math.round((this.w * this.h) / 26000), 14, LOW_POWER ? 34 : 64);
      const glyphs = ".:+*'`";
      this.items = Array.from({ length: count }, () => ({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        size: [10, 13, 16][(Math.random() * 3) | 0],
        speed: rand(5, 16),
        sway: rand(6, 20),
        phase: rand(0, Math.PI * 2),
        alpha: rand(0.22, 0.6),
        ch: glyphs[(Math.random() * glyphs.length) | 0],
        color: (Math.random() * 4) | 0,
      })).sort((a, b) => a.size - b.size);
      this.draw(performance.now(), 0);
    },

    draw(now, dt) {
      const g = this.ctx;
      if (!g) return;
      g.clearRect(0, 0, this.w, this.h);
      let font = 0;
      for (const p of this.items) {
        if (!state.reducedMotion) {
          p.y -= (p.speed * dt) / 1000;
          if (p.y < -20) { p.y = this.h + 20; p.x = Math.random() * this.w; }
        }
        if (p.size !== font) {
          font = p.size;
          g.font = `${font}px ui-monospace, Menlo, Consolas, monospace`;
        }
        const x = p.x + (state.reducedMotion ? 0 : Math.sin(now / 3000 + p.phase) * p.sway);
        const tw = state.reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(now / 1700 + p.phase * 3);
        // Fade out over the face so nothing ever covers the facial features.
        let keep = 1;
        if (this.face) {
          const fe = Math.hypot((x - this.face.x) / this.face.rx, (p.y - this.face.y) / this.face.ry);
          keep = smoothstep(1.0, 1.5, fe);
          if (keep <= 0) continue;
        }
        const c = this.colors[p.color];
        g.fillStyle = rgba(c[0], c[1], c[2], p.alpha * tw * keep);
        g.fillText(p.ch, x, p.y);
      }
    },
  };

  /* ==========================================================================
   * 10. MAIN LOOP (one requestAnimationFrame for everything visual)
   * ======================================================================== */
  let lastBgTick = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    // Run at full speed only while the intro or a blink is happening,
    // otherwise cap the frame rate to save battery.
    const busy = !!state.intro || blink.active || (blink.next && blink.next - now < 30) || ripple.list.length > 0;
    if (!busy && now - state.lastFrame < 1000 / state.fps - 1) return;
    state.lastFrame = now;

    const dt = lastBgTick ? Math.min(100, now - lastBgTick) : 16;
    lastBgTick = now;
    if (!state.reducedMotion) particles.draw(now, dt);
    if (state.ready) {
      const t0 = performance.now();
      drawPortrait(now);
      // Average drawing time per frame (ms), visible via asciiPortrait.state.frameMs
      state.frameMs = state.frameMs ? state.frameMs * 0.9 + (performance.now() - t0) * 0.1 : performance.now() - t0;
    }
  }

  /* ==========================================================================
   * 11. MUSIC (independent from the animation)
   * ======================================================================== */
  function initAudio() {
    const audio = $('#bgm');
    const ui = $('#music');
    const toggle = $('#music-toggle');
    const mute = $('#music-mute');
    const volume = $('#music-volume');
    const hint = $('#music-hint');
    if (!audio || !ui) return { decision: Promise.resolve('error'), play() {}, audio: null, allowHint() {}, available: () => Promise.resolve(false) };

    let status = 'loading';
    let userPaused = false;
    let hintTimer = 0;
    let hintAllowed = !CONFIG.enterScreen;  // the "Tap to begin" screen replaces the hint

    // Resolves once we know whether the browser lets the music start by itself.
    let decide;
    const decision = new Promise((resolve) => {
      decide = (v) => { if (resolve) { resolve(v); resolve = null; } };
    });
    setTimeout(() => decide('pending'), 1500); // still loading: assume it is allowed
    try {
      if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('mediaelement') === 'disallowed') decide('blocked');
    } catch (err) { /* not supported */ }

    audio.loop = true;
    audio.volume = CONFIG.audio.volume;
    if (volume) volume.value = String(Math.round(CONFIG.audio.volume * 100));

    function setStatus(s) {
      status = s;
      ui.dataset.state = s;
      const playing = s === 'playing';
      toggle.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
      if (s === 'error') {
        toggle.disabled = true;
        mute.disabled = true;
        ui.title = 'Music file not found (audio/anik.mp3)';
      }
    }

    function syncMute() {
      ui.dataset.muted = String(audio.muted);
      mute.setAttribute('aria-pressed', String(audio.muted));
      mute.setAttribute('aria-label', audio.muted ? 'Unmute music' : 'Mute music');
    }

    function showHint() {
      if (!hint || !hintAllowed) return;
      hint.textContent = (coarsePointer ? 'Tap' : 'Click') + ' anywhere to start the music ♪';
      hint.hidden = false;
      requestAnimationFrame(() => hint.classList.add('is-visible'));
      clearTimeout(hintTimer);
      hintTimer = setTimeout(hideHint, 7000);
    }

    function hideHint() {
      if (!hint) return;
      hint.classList.remove('is-visible');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => { hint.hidden = true; }, 450);
    }

    // After the browser blocked autoplay, the first tap/click/key starts it.
    // (Only real taps, clicks and key presses count as permission for sound.)
    const gestureEvents = ['pointerdown', 'mousedown', 'pointerup', 'touchend', 'click', 'keydown'];
    function onGesture(e) {
      if (e.target && e.target.closest && e.target.closest('#music')) return; // the buttons handle themselves
      if (userPaused || status !== 'blocked') return;
      attemptPlay();
    }
    function bindGesture() {
      gestureEvents.forEach((t) => window.addEventListener(t, onGesture, { capture: true, passive: true }));
    }
    function unbindGesture() {
      gestureEvents.forEach((t) => window.removeEventListener(t, onGesture, { capture: true }));
    }

    function markError() {
      decide('error');
      setStatus('error');
      hideHint();
      unbindGesture();
      console.warn('Background music could not be loaded. Check that audio/anik.mp3 exists (file names are case-sensitive).');
    }

    /** Tries to start playback. Never tries to bypass browser autoplay rules. */
    function attemptPlay() {
      if (status === 'error') return;
      let p;
      try { p = audio.play(); } catch (err) { p = Promise.reject(err); }
      Promise.resolve(p)
        .then(() => {
          decide('playing');
          setStatus('playing');
          hideHint();
          unbindGesture();
        })
        .catch((err) => {
          const name = err && err.name;
          if (name === 'NotAllowedError') {
            // Autoplay with sound was blocked: wait politely for the visitor.
            decide('blocked');
            if (status !== 'blocked') {
              setStatus('blocked');
              showHint();
              bindGesture();
            }
          } else if (name === 'AbortError') {
            // play() was interrupted by pause(); nothing to do.
          } else if (audio.error || name === 'NotSupportedError') {
            markError();
          }
        });
    }

    toggle.addEventListener('click', () => {
      if (status === 'playing') {
        userPaused = true;
        audio.pause();
      } else {
        userPaused = false;
        attemptPlay();
      }
    });

    mute.addEventListener('click', () => {
      audio.muted = !audio.muted;
      if (status === 'blocked' && !userPaused) attemptPlay(); // this click counts as permission
    });

    if (volume) {
      volume.addEventListener('input', () => {
        audio.volume = Number(volume.value) / 100;
        if (audio.volume > 0 && audio.muted) audio.muted = false;
      });
    }

    audio.addEventListener('playing', () => setStatus('playing'));
    audio.addEventListener('pause', () => { if (status === 'playing') setStatus('paused'); });
    audio.addEventListener('volumechange', syncMute);
    audio.addEventListener('error', markError);

    syncMute();
    setStatus('loading');
    if (audio.error) markError();
    else attemptPlay(); // try to start straight away

    return {
      decision,
      audio,
      play() { userPaused = false; attemptPlay(); },
      allowHint() {
        hintAllowed = true;
        setTimeout(() => { if (status === 'blocked') showHint(); }, 900); // only if sound is STILL blocked
      },
      /** Resolves true when the music file is available, false if it is missing. */
      available(maxWait) {
        return new Promise((resolve) => {
          if (status === 'error' || audio.error) return resolve(false);
          if (audio.readyState >= 1) return resolve(true);
          const done = (v) => {
            audio.removeEventListener('loadedmetadata', yes);
            audio.removeEventListener('error', no);
            resolve(v);
          };
          const yes = () => done(true);
          const no = () => done(false);
          audio.addEventListener('loadedmetadata', yes);
          audio.addEventListener('error', no);
          setTimeout(() => done(status !== 'error'), maxWait);
        });
      },
    };
  }

  /**
   * Cinematic "Tap to begin" screen, shown only when the browser blocked the
   * music. The tap is the visitor's permission for sound, so the music and
   * the opening start together. Resolves when the visitor has tapped.
   */
  function showEnterScreen(audioCtl) {
    return new Promise((resolve) => {
      const verb = coarsePointer ? 'TAP' : 'CLICK';
      const el = document.createElement('div');
      el.className = 'enter';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'Start');
      el.innerHTML = `
        <button class="enter__btn" type="button" aria-label="${verb.toLowerCase()} to begin, with music">
          <span class="enter__ring" aria-hidden="true"></span>
          <span class="enter__ring enter__ring--2" aria-hidden="true"></span>
          <svg class="enter__play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>
        </button>
        <p class="enter__text" aria-hidden="true">${verb} TO BEGIN<span class="enter__cursor">_</span></p>
        <p class="enter__sub" aria-hidden="true">sound on</p>`;
      document.body.appendChild(el);
      document.body.classList.add('is-entering');
      requestAnimationFrame(() => el.classList.add('is-visible'));
      const btn = el.querySelector('button');
      try { btn.focus({ preventScroll: true }); } catch (err) { /* older browsers */ }

      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        audioCtl.play();                 // inside the tap: the browser allows sound now
        el.classList.add('is-leaving');
        document.body.classList.remove('is-entering');
        window.removeEventListener('keydown', onKey);
        if (audioCtl.audio) audioCtl.audio.removeEventListener('playing', go);
        setTimeout(() => el.remove(), 800);
        audioCtl.allowHint();            // fallback hint if sound is still blocked
        resolve();
      };
      const onKey = (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); go(); }
      };
      el.addEventListener('click', go);
      window.addEventListener('keydown', onKey);
      // Started from the music button instead? Then continue as well.
      if (audioCtl.audio) audioCtl.audio.addEventListener('playing', go);
    });
  }

  /* ==========================================================================
   * 12. MESSAGES + FILE:// FALLBACK
   * ======================================================================== */
  function showMessage(html) {
    document.body.classList.add('intro-done');
    els.message.innerHTML = html;
    els.message.hidden = false;
    els.canvas.style.display = 'none';
  }

  /**
   * When index.html is opened straight from disk, some browsers (Chrome,
   * Edge) refuse to let scripts read image pixels. In that case only, a
   * base64 copy of the photo (images/portrait-embedded.js) is used.
   * It is checked against the real photo's size so an outdated copy is
   * never shown after the photo has been replaced.
   */
  async function loadEmbeddedCopy(original) {
    if (location.protocol !== 'file:') throw Object.assign(new Error('Pixels unreadable'), { code: 'tainted' });
    try {
      await loadScript(CONFIG.image.embeddedScript);
    } catch (err) {
      throw Object.assign(new Error('No embedded copy'), { code: 'file' });
    }
    const emb = window.PORTRAIT_EMBEDDED;
    if (!emb || !emb.dataUrl) throw Object.assign(new Error('No embedded copy'), { code: 'file' });
    if (emb.width !== original.naturalWidth || emb.height !== original.naturalHeight) {
      throw Object.assign(new Error('Embedded copy is out of date'), { code: 'file' });
    }
    return loadImage(emb.dataUrl);
  }

  function messageFor(err) {
    if (err && err.code === 'missing') {
      return 'The portrait photo could not be found.<br>Place your photo at <code>images/portrait.jpg</code> (the name is case-sensitive).';
    }
    if (err && err.code === 'file') {
      return 'Your browser does not allow reading the photo when <code>index.html</code> is opened directly from a folder.<br>' +
        'Start a small local server instead (see README, “Run locally”), or regenerate <code>images/portrait-embedded.js</code> ' +
        'with <code>tools/embed-portrait.html</code>. On GitHub Pages this works automatically.';
    }
    return 'The portrait could not be displayed in this browser.';
  }

  /* ==========================================================================
   * 13. CALIBRATION HELPER (index.html?calibrate)
   *     Click both eyes on a new photo to get the CONFIG.eyes values.
   * ======================================================================== */
  function runCalibrator(img) {
    document.body.classList.add('is-calibrating', 'intro-done');
    const wrap = document.createElement('section');
    wrap.className = 'calibrator';
    wrap.innerHTML = `
      <h2>Eye calibration</h2>
      <p id="cal-step"></p>
      <canvas id="cal-canvas" aria-label="Photo for eye calibration"></canvas>
      <div class="calibrator__actions">
        <button type="button" id="cal-reset">Start again</button>
        <button type="button" id="cal-copy" disabled>Copy settings</button>
        <a href="./">View portrait</a>
      </div>
      <pre id="cal-output">// Your settings will appear here.</pre>
      <p>Paste the result over the <strong>eyes: { … }</strong> block near the top of <strong>script.js</strong>, save, and reload the page.
      Zoom the browser in for more precision.</p>`;
    document.body.appendChild(wrap);

    const canvas = $('#cal-canvas');
    const g = canvas.getContext('2d');
    const step = $('#cal-step');
    const out = $('#cal-output');
    const copyBtn = $('#cal-copy');
    let points = [];
    let scale = 1;

    function draw() {
      const maxW = Math.min(940, wrap.clientWidth - 8);
      scale = Math.min(maxW / img.naturalWidth, 2.5);
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Preview of the eyes, plus (dashed) the part a phone held upright shows.
      let eyes = null;
      if (points.length === 2) {
        const [a, b] = points[0].x <= points[1].x ? points : [points[1], points[0]];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        eyes = { list: [a, b], d, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, w: CONFIG.eyes.width * d, h: CONFIG.eyes.height * d };
      } else if (points.length === 0) {
        eyes = computeEyes(img);
      }
      if (eyes) {
        const R = computeRegion(img);
        const ph = R.h;
        const pw = Math.min(R.w, ph * (390 / 844));
        const crop = {
          x: clamp(eyes.mid.x - pw / 2, R.x, R.x + R.w - pw),
          y: R.y, w: pw, h: ph,
        };
        g.save();
        g.setLineDash([6, 5]);
        g.lineWidth = 2;
        g.strokeStyle = points.length === 2 ? 'rgba(255,220,0,0.95)' : 'rgba(255,255,255,0.55)';
        g.strokeRect(crop.x * scale, crop.y * scale, crop.w * scale, crop.h * scale);
        g.setLineDash([]);
        g.strokeStyle = points.length === 2 ? 'rgba(0,255,120,0.95)' : 'rgba(255,255,255,0.6)';
        eyes.list.forEach((e) => {
          g.beginPath();
          g.ellipse(e.x * scale, e.y * scale, (eyes.w / 2) * scale, (eyes.h / 2) * scale, 0, 0, Math.PI * 2);
          g.stroke();
        });
        g.restore();
      }
      points.forEach((p) => {
        g.fillStyle = '#ff3b3b';
        g.beginPath();
        g.arc(p.x * scale, p.y * scale, 4, 0, Math.PI * 2);
        g.fill();
      });

      step.innerHTML = points.length === 0
        ? 'Click the <strong>centre of the eye on the LEFT side of the picture</strong>. (Dashed shapes show the current settings.)'
        : points.length === 1
          ? 'Now click the <strong>centre of the eye on the RIGHT side of the picture</strong>.'
          : 'Done! Check that the green ellipses sit on the eyes (the yellow frame is what a phone shows), then copy the settings.';
    }

    function output() {
      const [a, b] = points[0].x <= points[1].x ? points : [points[1], points[0]];
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      const f = (v) => v.toFixed(4);
      out.textContent =
        'eyes: {\n' +
        `  left: { x: ${f(a.x / W)}, y: ${f(a.y / H)} },\n` +
        `  right: { x: ${f(b.x / W)}, y: ${f(b.y / H)} },\n` +
        `  width: ${CONFIG.eyes.width},\n` +
        `  height: ${CONFIG.eyes.height},\n` +
        '},';
      copyBtn.disabled = false;
    }

    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width / scale;
      const y = ((e.clientY - r.top) / r.height) * canvas.height / scale;
      if (points.length === 2) points = [];
      points.push({ x, y });
      if (points.length === 2) output();
      draw();
    });

    $('#cal-reset').addEventListener('click', () => {
      points = [];
      copyBtn.disabled = true;
      out.textContent = '// Your settings will appear here.';
      draw();
    });

    copyBtn.addEventListener('click', () => {
      const text = out.textContent;
      const done = () => { copyBtn.textContent = 'Copied ✓'; setTimeout(() => { copyBtn.textContent = 'Copy settings'; }, 1600); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy these settings:', text));
      } else {
        window.prompt('Copy these settings:', text);
      }
    });

    window.addEventListener('resize', draw);
    draw();
  }

  /* ==========================================================================
   * 14. START-UP
   * ======================================================================== */
  /**
   * Measures the real "ink coverage" of every candidate character in the
   * visitor's monospace font and returns a ramp of evenly spaced steps
   * (sparse → dense). This makes brightness mapping accurate on every OS.
   */
  function buildRamp() {
    if (!CONFIG.autoRamp) return CONFIG.ramp;
    try {
      const size = 40;
      const c = makeCanvas(size, size);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.font = `${CONFIG.fontWeight} ${size * 0.8}px ${CONFIG.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const candidates = [...new Set(CONFIG.ramp.replace(/\s/g, ''))];
      const measured = candidates.map((ch) => {
        g.clearRect(0, 0, size, size);
        g.fillStyle = '#000';
        g.fillText(ch, size / 2, size / 2);
        const d = g.getImageData(0, 0, size, size).data;
        let ink = 0;
        for (let k = 3; k < d.length; k += 4) ink += d[k];
        return { ch, ink };
      });
      const max = Math.max(...measured.map((m) => m.ink));
      if (!(max > 0)) return CONFIG.ramp;
      measured.forEach((m) => { m.ink /= max; });
      measured.sort((a, b) => a.ink - b.ink);

      // Pick the character closest to each evenly spaced target.
      const steps = CONFIG.rampSteps;
      const picked = new Map();
      for (let k = 1; k < steps; k++) {
        const target = k / (steps - 1);
        let best = null;
        for (const m of measured) {
          if (picked.has(m.ch)) continue;
          if (!best || Math.abs(m.ink - target) < Math.abs(best.ink - target)) best = m;
        }
        if (best) picked.set(best.ch, best.ink);
      }
      const sortedPicks = [...picked.entries()].sort((a, b) => a[1] - b[1]).map((e) => e[0]);
      return ' ' + sortedPicks.join('');
    } catch (err) {
      return CONFIG.ramp;
    }
  }

  function measureAdvance() {
    const c = document.createElement('canvas').getContext('2d');
    c.font = `${CONFIG.fontWeight} 100px ${CONFIG.fontFamily}`;
    const w = c.measureText('M'.repeat(100)).width / 10000; // average advance, very precise
    return w > 0.3 && w < 1 ? w : 0.6;
  }

  /**
   * Installable app. Browsers allow sound to start automatically when the
   * site is opened from the home screen / as an installed app (Chrome, Edge,
   * Android), so this is the one reliable way to get truly automatic music.
   */
  function initInstall() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const btn = $('#app-install');
    let deferred = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferred = e;
      if (btn) btn.hidden = false;
    });
    window.addEventListener('appinstalled', () => { if (btn) btn.hidden = true; });
    if (btn) {
      btn.addEventListener('click', () => {
        if (!deferred) return;
        deferred.prompt();
        deferred.userChoice.finally(() => { deferred = null; btn.hidden = true; });
      });
    }
  }

  async function start() {
    initInstall();
    els.stage = $('#stage');
    els.canvas = $('#ascii-canvas');
    els.message = $('#portrait-message');

    // Music first: autoplay is attempted immediately, independent of the image.
    const audioCtl = initAudio();
    // If the browser blocks the music, wait for one tap on "Tap to begin";
    // the picture keeps preparing in the meantime.
    const entry = (async () => {
      if (CALIBRATE || !CONFIG.enterScreen) return;
      if ((await audioCtl.decision) === 'blocked' && (await audioCtl.available(2500))) {
        await showEnterScreen(audioCtl); // (skipped if the music file is missing)
      } else {
        audioCtl.allowHint(); // no screen: fall back to the small hint if ever needed
      }
    })();

    particles.init();
    initRipples();
    document.body.classList.add('is-ready');
    requestAnimationFrame(loop);

    let img;
    try {
      img = await loadImage(CONFIG.image.src);
    } catch (err) {
      showMessage(messageFor(err));
      return;
    }

    if (CALIBRATE) {
      runCalibrator(img);
      return;
    }

    try {
      if (!canReadPixels(img)) img = await loadEmbeddedCopy(img);
      if (!canReadPixels(img)) throw Object.assign(new Error('Pixels unreadable'), { code: 'file' });

      state.source = img;
      state.advance = measureAdvance();
      state.ramp = buildRamp();
      state.eyes = computeEyes(img);
      state.region = computeRegion(img);
      state.palette = extractPalette(img, state.region);
      // The person's cut-out mask (optional).
      try {
        const m = await loadImage(CONFIG.image.mask);
        state.maskImg = canReadPixels(m) && m.naturalWidth === img.naturalWidth && m.naturalHeight === img.naturalHeight ? m : null;
      } catch (err) {
        state.maskImg = null;
        console.warn('No portrait-mask.png found: drawing the whole photo.');
      }
      particles.colors = state.palette.lights.concat([[255, 244, 220]]);

      rebuild();
      lastSize = `${window.innerWidth}x${window.innerHeight}`;

      await entry; // start together with the music (immediately if no tap is needed)
      if (`${window.innerWidth}x${window.innerHeight}` !== lastSize) {
        rebuild(); // the screen changed (e.g. rotated) while waiting
        lastSize = `${window.innerWidth}x${window.innerHeight}`;
      }
      if (state.reducedMotion) document.body.classList.add('intro-done');
      else setupIntro(state.grid, performance.now());
      state.ready = true;
      els.canvas.classList.add('is-visible');
    } catch (err) {
      console.error(err);
      showMessage(messageFor(err));
    }
  }

  // Rebuild after resizing / rotating (debounced so it happens once).
  let resizeTimer = 0;
  let lastSize = '';
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const size = `${window.innerWidth}x${window.innerHeight}`;
      if (size === lastSize) return;
      lastSize = size;
      particles.resize();
      if (state.ready) rebuild();
    }, 160);
  });

  reducedMotionQuery.addEventListener && reducedMotionQuery.addEventListener('change', (e) => {
    state.reducedMotion = e.matches;
  });

  // "B" triggers a blink — handy for checking the eye alignment.
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey && state.ready && !blink.active) {
      blink.next = performance.now();
    }
  });

  // Small API for testing from the browser console.
  window.asciiPortrait = {
    blink() { if (!blink.active) blink.next = performance.now(); },
    setBlinkClosure(v) { state.forcedClosure = v === null ? null : clamp(Number(v), 0, 1); },
    get state() { return state; },
    get ripples() { return { rings: ripple.list.length, mode: ripple.mode || '', tiles: ripple.lastTiles || 0 }; },
    config: CONFIG,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
