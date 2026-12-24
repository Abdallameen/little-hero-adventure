/* =========================================================
   مغامرة البطلة الصغيرة - 2D Adventure Platformer
   Playable on Laptop (Keyboard) & Mobile (Touch Controls)
   ========================================================= */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const container3d = document.getElementById('game-3d-container');
const btnUp = document.getElementById('btn-up');
const btnDown = document.getElementById('btn-down');
const btnSwitch = document.getElementById('btn-switch');
const switchCharBtn = document.getElementById('switch-char-btn');
const bossHud = document.getElementById('boss-hud');
const bossBarFill = document.getElementById('boss-bar-fill');
const storyToast = document.getElementById('story-toast');

// UI Elements
const hudEl = document.getElementById('hud');
const heartsEl = document.getElementById('hearts-display');
const starsCountEl = document.getElementById('stars-count');
const levelNameEl = document.getElementById('level-name');
const startScreen = document.getElementById('start-screen');
const winScreen = document.getElementById('win-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const touchControls = document.getElementById('touch-controls');
const previewImg = document.getElementById('preview-img');

const playBtn = document.getElementById('play-btn');
const nextLevelBtn = document.getElementById('next-level-btn');
const retryBtn = document.getElementById('retry-btn');
const soundBtn = document.getElementById('sound-btn');
const restartBtn = document.getElementById('restart-btn');
const charToggleBtn = document.getElementById('char-toggle-btn');
const pickCartoonBtn = document.getElementById('pick-cartoon');
const pickPhotoBtn = document.getElementById('pick-photo');

// =========================================================
// Web Audio Synthesizer (Cheerful Kid-Friendly SFX)
// =========================================================
let audioCtx = null;
let soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) audioCtx = new AudioContext();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playTone(freq, duration, type = 'sine', volume = 0.16, slideTo = null) {
  if (!soundEnabled || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
    }
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

const sfx = {
  jump: () => playTone(320, 0.16, 'sine', 0.18, 620),
  doubleJump: () => playTone(480, 0.18, 'triangle', 0.18, 880),
  bounce: () => playTone(260, 0.25, 'sine', 0.22, 920),
  star: () => {
    playTone(784, 0.1, 'sine', 0.15);
    setTimeout(() => playTone(1046, 0.16, 'sine', 0.15), 70);
  },
  heart: () => {
    playTone(523, 0.12, 'triangle', 0.16);
    setTimeout(() => playTone(659, 0.12, 'triangle', 0.16), 80);
    setTimeout(() => playTone(784, 0.2, 'triangle', 0.16), 160);
  },
  stomp: () => playTone(400, 0.14, 'square', 0.1, 180),
  magic: () => {
    playTone(880, 0.08, 'sine', 0.14, 1320);
    setTimeout(() => playTone(1174, 0.12, 'triangle', 0.12, 1760), 40);
  },
  hurt: () => playTone(220, 0.22, 'sawtooth', 0.12, 110),
  win: () => {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => playTone(n, 0.24, 'triangle', 0.18), i * 110));
  }
};

// =========================================================
// Character Sprite Processing (Chroma-key + Clean Photo Crop)
// =========================================================
const sprites = {
  cartoon: null,
  cartoonRun1: null,
  cartoonRun2: null,
  cartoonJump: null,
  photo: null,
  aisha: null,
  aishaRun1: null,
  aishaRun2: null,
  aishaJump: null,
  mode: 'cartoon' // 'cartoon' or 'photo'
};

function processSprite(img, type) {
  const off = document.createElement('canvas');
  const octx = off.getContext('2d');

  // For the real photo, crop the left 58% to exclude the stray flag piece on the right
  const sx = 0;
  const sy = 0;
  const sw = type === 'photo' ? Math.floor(img.width * 0.58) : img.width;
  const sh = img.height;

  off.width = sw;
  off.height = sh;
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = octx.getImageData(0, 0, sw, sh);
  const d = imgData.data;

  // Detect background color from top-left pixel
  const bgR = d[0], bgG = d[1], bgB = d[2];
  const isGreenScreen = type === 'cartoon' && bgG > 160 && bgR < 110 && bgB < 110;

  let minX = sw, minY = sh, maxX = 0, maxY = 0;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];

      let transparent = false;
      if (isGreenScreen) {
        // Chroma key bright green
        if (g > 140 && g > r * 1.35 && g > b * 1.35) {
          d[i + 3] = 0;
          transparent = true;
        }
      } else {
        // White / near-white background removal
        if (r > 238 && g > 238 && b > 238) {
          d[i + 3] = 0;
          transparent = true;
        }
      }

      if (!transparent && d[i + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  octx.putImageData(imgData, 0, 0);

  // Trim to tight bounding box
  if (maxX > minX && maxY > minY) {
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const trimmed = document.createElement('canvas');
    trimmed.width = tw;
    trimmed.height = th;
    trimmed.getContext('2d').drawImage(off, minX, minY, tw, th, 0, 0, tw, th);
    return trimmed;
  }
  return off;
}

function synthesizeAnimFrames(baseCanvas) {
  if (!baseCanvas) return null;
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const pad = Math.ceil(w * 0.25);
  const fw = w + pad * 2;
  const fh = h + Math.ceil(h * 0.12);

  // Split sprite horizontally into Head (0..38%), Torso (38..68%), Legs/Skirt (68..100%)
  const headY = Math.floor(h * 0.38);
  const legY = Math.floor(h * 0.68);

  const makeFrame = (cfg) => {
    const c = document.createElement('canvas');
    c.width = fw;
    c.height = fh;
    const xctx = c.getContext('2d');
    const cx = fw / 2;

    // 1. Left & Right Leg / Skirt halves articulated independently
    const halfW = Math.floor(w / 2);
    // Back leg
    xctx.save();
    xctx.translate(cx, legY + cfg.bodyY);
    xctx.rotate(cfg.backLegRot);
    xctx.drawImage(baseCanvas, 0, legY, halfW, h - legY, -halfW, 0, halfW, h - legY);
    xctx.restore();

    // Front leg
    xctx.save();
    xctx.translate(cx, legY + cfg.bodyY);
    xctx.rotate(cfg.frontLegRot);
    xctx.drawImage(baseCanvas, halfW, legY, w - halfW, h - legY, 0, 0, w - halfW, h - legY);
    xctx.restore();

    // 2. Torso with forward lean
    xctx.save();
    xctx.translate(cx, legY + cfg.bodyY);
    xctx.rotate(cfg.torsoRot);
    xctx.drawImage(baseCanvas, 0, headY, w, legY - headY + 4, -w / 2, -(legY - headY), w, legY - headY + 4);
    xctx.restore();

    // 3. Head with slight bounce & joyful tilt
    xctx.save();
    xctx.translate(cx + cfg.headX, headY + cfg.bodyY + cfg.headY);
    xctx.rotate(cfg.headRot);
    xctx.drawImage(baseCanvas, 0, 0, w, headY + 4, -w / 2, -headY, w, headY + 4);
    xctx.restore();

    return c;
  };

  return {
    idle: baseCanvas,
    run1: makeFrame({ bodyY: -4, torsoRot: 0.12, headRot: -0.05, headX: 4, headY: -2, frontLegRot: -0.34, backLegRot: 0.32 }),
    run2: makeFrame({ bodyY: -4, torsoRot: 0.12, headRot: 0.04, headX: 4, headY: -2, frontLegRot: 0.32, backLegRot: -0.34 }),
    jump: makeFrame({ bodyY: -10, torsoRot: -0.08, headRot: -0.08, headX: -2, headY: -4, frontLegRot: -0.45, backLegRot: 0.42 })
  };
}

function loadSprites() {
  const cartoonImg = new Image();
  cartoonImg.onload = () => {
    const clean = processSprite(cartoonImg, 'cartoon');
    const anim = synthesizeAnimFrames(clean);
    sprites.cartoon = anim.idle;
    sprites.cartoonRun1 = anim.run1;
    sprites.cartoonRun2 = anim.run2;
    sprites.cartoonJump = anim.jump;
    if (sprites.mode === 'cartoon') {
      previewImg.src = sprites.cartoon.toDataURL();
    }
  };
  cartoonImg.onerror = () => {
    sprites.mode = 'photo';
    updatePickerUI();
  };
  cartoonImg.src = 'assets/hero.png';

  const photoImg = new Image();
  photoImg.onload = () => {
    const clean = processSprite(photoImg, 'photo');
    const anim = synthesizeAnimFrames(clean);
    sprites.photo = anim.idle;
    sprites.photoRun1 = anim.run1;
    sprites.photoRun2 = anim.run2;
    sprites.photoJump = anim.jump;
    if (sprites.mode === 'photo' || !sprites.cartoon) {
      previewImg.src = sprites.photo.toDataURL();
    }
  };
  photoImg.src = 'assets/photo.jpg';

  const aishaImg = new Image();
  aishaImg.onload = () => {
    const clean = processSprite(aishaImg, 'cartoon');
    const anim = synthesizeAnimFrames(clean);
    sprites.aisha = anim.idle;
    sprites.aishaRun1 = anim.run1;
    sprites.aishaRun2 = anim.run2;
    sprites.aishaJump = anim.jump;
  };
  aishaImg.src = 'assets/aisha.png';
}

function getAishaFrames() {
  const idle = sprites.aisha || sprites.cartoon || sprites.photo;
  return {
    idle,
    run1: sprites.aishaRun1 || idle,
    run2: sprites.aishaRun2 || idle,
    jump: sprites.aishaJump || idle
  };
}

function getHeroFrames() {
  if (sprites.mode === 'photo' && sprites.photo) {
    return {
      idle: sprites.photo,
      run1: sprites.photoRun1 || sprites.photo,
      run2: sprites.photoRun2 || sprites.photo,
      jump: sprites.photoJump || sprites.photo
    };
  }
  const idle = sprites.cartoon || sprites.photo;
  return {
    idle,
    run1: sprites.cartoonRun1 || idle,
    run2: sprites.cartoonRun2 || idle,
    jump: sprites.cartoonJump || idle
  };
}

function updatePickerUI() {
  pickCartoonBtn.classList.toggle('active', sprites.mode === 'cartoon');
  pickPhotoBtn.classList.toggle('active', sprites.mode === 'photo');
  const active = sprites[sprites.mode] || sprites.photo || sprites.cartoon;
  if (active) previewImg.src = active.toDataURL();
}

// =========================================================
// Level Definitions (3 Magical Worlds)
// =========================================================
const GROUND_Y = 460;

const LEVELS = [
  {
    name: 'الحديقة السحرية 🌸',
    skyTop: '#56ccf2',
    skyBottom: '#d4f3ff',
    hillColor1: '#7ed957',
    hillColor2: '#5cb85c',
    groundTop: '#4caf50',
    groundBody: '#8d5524',
    length: 3400,
    theme: 'garden',
    platforms: [
      { x: 0, y: GROUND_Y, w: 950, h: 160 },
      { x: 320, y: 360, w: 150, h: 24 },
      { x: 560, y: 290, w: 150, h: 24 },
      { x: 1050, y: GROUND_Y, w: 620, h: 160 },
      { x: 1180, y: 350, w: 140, h: 24 },
      { x: 1420, y: 280, w: 150, h: 24 },
      { x: 1780, y: 380, w: 180, h: 24, moveX: 120, speed: 1.4 },
      { x: 2100, y: GROUND_Y, w: 600, h: 160 },
      { x: 2250, y: 330, w: 150, h: 24 },
      { x: 2480, y: 250, w: 150, h: 24 },
      { x: 2800, y: GROUND_Y, w: 650, h: 160 }
    ],
    bouncers: [
      { x: 850, y: GROUND_Y - 28 },
      { x: 1600, y: GROUND_Y - 28 },
      { x: 2630, y: GROUND_Y - 28 }
    ],
    stars: [
      { x: 240, y: 400 }, { x: 360, y: 310 }, { x: 420, y: 310 },
      { x: 610, y: 240 }, { x: 660, y: 240 }, { x: 870, y: 260 },
      { x: 1120, y: 400 }, { x: 1230, y: 300 }, { x: 1470, y: 230 },
      { x: 1850, y: 310 }, { x: 1910, y: 310 }, { x: 2180, y: 400 },
      { x: 2310, y: 280 }, { x: 2540, y: 200 }, { x: 2920, y: 400 },
      { x: 3000, y: 370 }, { x: 3080, y: 400 }
    ],
    hearts: [
      { x: 1490, y: 220 },
      { x: 2550, y: 190 }
    ],
    enemies: [
      { x: 650, y: GROUND_Y - 36, minX: 480, maxX: 800, speed: 1.4, color: '#ff6b9d' },
      { x: 1300, y: GROUND_Y - 36, minX: 1100, maxX: 1520, speed: 1.6, color: '#a855f7' },
      { x: 2350, y: GROUND_Y - 36, minX: 2140, maxX: 2580, speed: 1.7, color: '#ff6b9d' }
    ],
    goalX: 3220
  },
  {
    name: 'الواحة الذهبية 🌴',
    skyTop: '#ff9a56',
    skyBottom: '#ffe699',
    hillColor1: '#f4b942',
    hillColor2: '#e09f3e',
    groundTop: '#f59e0b',
    groundBody: '#b45309',
    length: 3600,
    theme: 'oasis',
    platforms: [
      { x: 0, y: GROUND_Y, w: 720, h: 160 },
      { x: 260, y: 350, w: 140, h: 24 },
      { x: 480, y: 270, w: 140, h: 24 },
      { x: 840, y: 390, w: 160, h: 24, moveX: 110, speed: 1.7 },
      { x: 1160, y: GROUND_Y, w: 580, h: 160 },
      { x: 1320, y: 330, w: 150, h: 24 },
      { x: 1560, y: 250, w: 140, h: 24 },
      { x: 1860, y: 360, w: 160, h: 24, moveY: 70, speed: 1.6 },
      { x: 2140, y: GROUND_Y, w: 560, h: 160 },
      { x: 2300, y: 340, w: 150, h: 24 },
      { x: 2800, y: 370, w: 160, h: 24, moveX: 100, speed: 1.8 },
      { x: 3060, y: GROUND_Y, w: 600, h: 160 }
    ],
    bouncers: [
      { x: 640, y: GROUND_Y - 28 },
      { x: 1670, y: GROUND_Y - 28 },
      { x: 2620, y: GROUND_Y - 28 }
    ],
    stars: [
      { x: 310, y: 300 }, { x: 530, y: 220 }, { x: 660, y: 240 },
      { x: 920, y: 320 }, { x: 1240, y: 400 }, { x: 1380, y: 280 },
      { x: 1610, y: 200 }, { x: 1920, y: 240 }, { x: 2220, y: 400 },
      { x: 2360, y: 290 }, { x: 2640, y: 240 }, { x: 2880, y: 300 },
      { x: 3180, y: 400 }, { x: 3250, y: 360 }, { x: 3320, y: 400 }
    ],
    hearts: [
      { x: 1620, y: 190 },
      { x: 2370, y: 280 }
    ],
    enemies: [
      { x: 450, y: GROUND_Y - 36, minX: 280, maxX: 600, speed: 1.8, color: '#ef4444' },
      { x: 1400, y: GROUND_Y - 36, minX: 1200, maxX: 1620, speed: 2.0, color: '#f97316' },
      { x: 2380, y: GROUND_Y - 36, minX: 2180, maxX: 2560, speed: 2.1, color: '#ef4444' }
    ],
    goalX: 3440
  },
  {
    name: 'قلعة الغيوم 🌈',
    skyTop: '#a78bfa',
    skyBottom: '#fbcfe8',
    hillColor1: '#f9a8d4',
    hillColor2: '#c4b5fd',
    groundTop: '#ffffff',
    groundBody: '#ddd6fe',
    length: 3700,
    theme: 'clouds',
    platforms: [
      { x: 0, y: GROUND_Y, w: 620, h: 160 },
      { x: 300, y: 350, w: 140, h: 26 },
      { x: 740, y: 400, w: 170, h: 26, moveY: 60, speed: 1.8 },
      { x: 1020, y: 330, w: 170, h: 26, moveX: 110, speed: 1.9 },
      { x: 1360, y: GROUND_Y, w: 540, h: 160 },
      { x: 1520, y: 320, w: 150, h: 26 },
      { x: 2020, y: 380, w: 170, h: 26, moveX: 120, speed: 2.0 },
      { x: 2360, y: 310, w: 160, h: 26, moveY: 65, speed: 1.9 },
      { x: 2660, y: GROUND_Y, w: 420, h: 160 },
      { x: 3180, y: GROUND_Y, w: 620, h: 160 }
    ],
    bouncers: [
      { x: 540, y: GROUND_Y - 28 },
      { x: 1810, y: GROUND_Y - 28 },
      { x: 2980, y: GROUND_Y - 28 }
    ],
    stars: [
      { x: 350, y: 290 }, { x: 560, y: 240 }, { x: 810, y: 280 },
      { x: 1090, y: 250 }, { x: 1450, y: 400 }, { x: 1580, y: 260 },
      { x: 1830, y: 230 }, { x: 2100, y: 300 }, { x: 2420, y: 210 },
      { x: 2760, y: 400 }, { x: 2840, y: 360 }, { x: 3000, y: 240 },
      { x: 3280, y: 400 }, { x: 3360, y: 360 }, { x: 3440, y: 400 }
    ],
    hearts: [
      { x: 1590, y: 250 },
      { x: 2840, y: 350 }
    ],
    enemies: [
      { x: 1550, y: GROUND_Y - 36, minX: 1400, maxX: 1760, speed: 2.1, color: '#ec4899' },
      { x: 2800, y: GROUND_Y - 36, minX: 2690, maxX: 2940, speed: 2.2, color: '#8b5cf6' }
    ],
    goalX: 3560
  },
  // Level 4 (index 3) is 3D in level3d.js, placeholder here so indices align!
  null,
  // Level 5 (index 4): Longer Enchanted Forest — Meet Little Sister Aisha!
  {
    name: 'غابة الفراشات — لقاء عائشة 🦋👧',
    skyTop: '#f472b6',
    skyBottom: '#fef3c7',
    hillColor1: '#34d399',
    hillColor2: '#10b981',
    groundTop: '#22c55e',
    groundBody: '#78350f',
    length: 5400,
    theme: 'garden',
    aishaMeetX: 1850,
    platforms: [
      { x: 0, y: GROUND_Y, w: 900, h: 160 },
      { x: 340, y: 350, w: 150, h: 24 },
      { x: 600, y: 270, w: 150, h: 24 },
      { x: 1020, y: 380, w: 170, h: 24, moveX: 100, speed: 1.5 },
      { x: 1320, y: GROUND_Y, w: 850, h: 160 },
      { x: 1520, y: 340, w: 150, h: 24 },
      { x: 2290, y: 370, w: 170, h: 24, moveY: 60, speed: 1.6 },
      { x: 2580, y: GROUND_Y, w: 720, h: 160 },
      { x: 2760, y: 330, w: 150, h: 24 },
      { x: 3000, y: 250, w: 160, h: 24 },
      { x: 3420, y: 380, w: 180, h: 24, moveX: 110, speed: 1.7 },
      { x: 3760, y: GROUND_Y, w: 760, h: 160 },
      { x: 3960, y: 330, w: 150, h: 24 },
      { x: 4220, y: 250, w: 150, h: 24 },
      { x: 4640, y: GROUND_Y, w: 800, h: 160 }
    ],
    bouncers: [
      { x: 820, y: GROUND_Y - 28 },
      { x: 2080, y: GROUND_Y - 28 },
      { x: 3200, y: GROUND_Y - 28 },
      { x: 4440, y: GROUND_Y - 28 }
    ],
    stars: [
      { x: 250, y: 400 }, { x: 400, y: 300 }, { x: 660, y: 220 },
      { x: 1100, y: 310 }, { x: 1450, y: 400 }, { x: 1590, y: 290 },
      { x: 1960, y: 390 }, { x: 2360, y: 260 }, { x: 2680, y: 400 },
      { x: 2820, y: 280 }, { x: 3070, y: 200 }, { x: 3500, y: 310 },
      { x: 3880, y: 400 }, { x: 4020, y: 280 }, { x: 4280, y: 200 },
      { x: 4780, y: 400 }, { x: 4860, y: 360 }, { x: 4940, y: 400 }
    ],
    hearts: [
      { x: 1600, y: 280 },
      { x: 3080, y: 190 },
      { x: 4290, y: 190 }
    ],
    enemies: [
      { x: 520, y: GROUND_Y - 36, minX: 380, maxX: 780, speed: 1.6, color: '#ff6b9d' },
      { x: 1550, y: GROUND_Y - 36, minX: 1360, maxX: 1720, speed: 1.7, color: '#a855f7' },
      { x: 2850, y: GROUND_Y - 36, minX: 2620, maxX: 3120, speed: 1.9, color: '#ec4899' },
      { x: 4050, y: GROUND_Y - 36, minX: 3800, maxX: 4380, speed: 2.0, color: '#ef4444' },
      { x: 4850, y: GROUND_Y - 36, minX: 4680, maxX: 5060, speed: 2.0, color: '#8b5cf6' }
    ],
    goalX: 5220
  },
  // Level 6 (index 5): Giant Boss Battle with Both Sisters!
  {
    name: 'معركة الوحش العملاق 🐉🔥',
    skyTop: '#312e81',
    skyBottom: '#7e22ce',
    hillColor1: '#581c87',
    hillColor2: '#3b0764',
    groundTop: '#c084fc',
    groundBody: '#4c1d95',
    length: 1200,
    theme: 'boss',
    isBossLevel: true,
    platforms: [
      { x: 0, y: GROUND_Y, w: 1200, h: 160 },
      { x: 180, y: 340, w: 170, h: 24 },
      { x: 510, y: 270, w: 180, h: 24 },
      { x: 850, y: 340, w: 170, h: 24 }
    ],
    bouncers: [
      { x: 80, y: GROUND_Y - 28 },
      { x: 1060, y: GROUND_Y - 28 }
    ],
    stars: [
      { x: 260, y: 290 }, { x: 600, y: 220 }, { x: 930, y: 290 }
    ],
    hearts: [
      { x: 260, y: 290 },
      { x: 930, y: 290 }
    ],
    enemies: [],
    goalX: 99999
  }
];

// =========================================================
// Game State
// =========================================================
const VIEW_H = 600;
let viewW = 960;
let gameState = 'start'; // 'start' | 'playing' | 'win' | 'gameover'
let currentLevelIdx = 0;
let selectedStartLevel = 0;
let totalStars = 0;
let timeSec = 0;
let is3DMode = false;
let projectiles2D = [];
let shootCooldown2D = 0;

// Duo Sisters & Boss State
let activeChar = 'hero'; // 'hero' | 'aisha'
let companionJoined = false;
let aishaWaiting = null;
let leaderTrail = [];
const companion = { x: 40, y: 340, facing: 1, onGround: true, walkAnim: 0 };
let boss = null;
let bossProjectiles = [];
let toastTimer = null;

function showToast(msg, durationMs = 4500) {
  storyToast.textContent = msg;
  storyToast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => storyToast.classList.add('hidden'), durationMs);
}

function updateSwitchUI() {
  const show = companionJoined && !is3DMode;
  switchCharBtn.classList.toggle('hidden', !show);
  btnSwitch.classList.toggle('hidden', !show);
}

function switchActiveCharacter() {
  if (!companionJoined || is3DMode || gameState !== 'playing') return;
  activeChar = activeChar === 'hero' ? 'aisha' : 'hero';
  const oldX = player.x, oldY = player.y;
  player.x = companion.x;
  player.y = companion.y;
  companion.x = oldX;
  companion.y = oldY;
  sfx.heart();
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#f472b6', 14, 4);
  showToast(activeChar === 'aisha' ? '👧 أنتِ الآن تلعبين بعائشة الصغيرة! 💖' : '✨ أنتِ الآن تلعبين بالبطلة الكبرى! 🪄', 2000);
}

let levelData = null;
let platforms = [];
let bouncers = [];
let stars = [];
let hearts = [];
let enemies = [];
let particles = [];
let cameraX = 0;

const player = {
  x: 80,
  y: 340,
  w: 52,
  h: 78,
  vx: 0,
  vy: 0,
  facing: 1,
  onGround: false,
  jumpsLeft: 2,
  hearts: 5,
  maxHearts: 5,
  invulnTimer: 0,
  walkAnim: 0,
  coyoteTimer: 0,
  scaleX: 1,
  scaleY: 1,
  wasOnGround: false
};

// Input state
const keys = { left: false, right: false, up: false, down: false, jump: false, attack: false };
let jumpPressedThisFrame = false;
let attackPressedThisFrame = false;

// =========================================================
// Resize & Coordinate System
// =========================================================
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  viewW = Math.max(640, (rect.width / rect.height) * VIEW_H);
}
window.addEventListener('resize', resize);
resize();

// =========================================================
// Level Loading
// =========================================================
function loadLevel(idx) {
  currentLevelIdx = idx;
  projectiles2D = [];
  shootCooldown2D = 0;

  if (idx === 0) {
    player.hearts = player.maxHearts;
    totalStars = 0;
  }

  // Level 4 is the 3D Crystal World!
  if (idx === 3) {
    is3DMode = true;
    canvas.classList.add('hidden');
    container3d.classList.remove('hidden');
    btnUp.classList.remove('hidden');
    btnDown.classList.remove('hidden');
    levelNameEl.textContent = 'عالم الكريستال 3D 💎';
    updateHUD();

    const heroFrames = getHeroFrames();
    if (window.Level3D && heroFrames.idle) {
      window.Level3D.start(container3d, heroFrames, {
        getInput: () => {
          const inp = {
            left: keys.left,
            right: keys.right,
            up: keys.up,
            down: keys.down,
            jumpPressed: jumpPressedThisFrame,
            attackPressed: attackPressedThisFrame
          };
          jumpPressedThisFrame = false;
          attackPressedThisFrame = false;
          return inp;
        },
        onJump: (isDouble) => (isDouble ? sfx.doubleJump() : sfx.jump()),
        onShoot: () => sfx.magic(),
        onStar: (n) => {
          totalStars += n;
          updateHUD();
          sfx.star();
        },
        onEnemyDefeat: () => {
          totalStars += 2;
          updateHUD();
          sfx.stomp();
        },
        onHurt: () => hurtPlayer(),
        onWin: () => winLevel()
      });
    }
    return;
  }

  // 2D Levels (0, 1, 2, 4, 5)
  is3DMode = false;
  if (window.Level3D) window.Level3D.stop();
  container3d.classList.add('hidden');
  canvas.classList.remove('hidden');
  btnUp.classList.add('hidden');
  btnDown.classList.add('hidden');

  const tpl = LEVELS[idx];
  levelData = tpl;

  // Duo & Boss setup
  activeChar = 'hero';
  leaderTrail = [];
  bossProjectiles = [];
  boss = null;
  bossHud.classList.add('hidden');

  if (tpl.aishaMeetX) {
    companionJoined = false;
    aishaWaiting = { x: tpl.aishaMeetX, y: GROUND_Y - 64 };
  } else if (tpl.isBossLevel) {
    companionJoined = true;
    aishaWaiting = null;
    boss = {
      x: 920,
      y: GROUND_Y - 120,
      w: 115,
      h: 120,
      vx: -2.2,
      vy: 0,
      hp: 20,
      maxHp: 20,
      shootTimer: 1.8,
      jumpTimer: 2.5,
      flashTimer: 0,
      alive: true
    };
    bossHud.classList.remove('hidden');
    bossBarFill.style.width = '100%';
    showToast('🐉 الوحش العملاق! اضرباه بالعصا السحرية معاً أو اقفزا فوق رأسه!', 4500);
  } else {
    companionJoined = false;
    aishaWaiting = null;
  }
  updateSwitchUI();

  platforms = tpl.platforms.map(p => ({
    ...p,
    baseX: p.x,
    baseY: p.y,
    prevX: p.x,
    prevY: p.y
  }));
  bouncers = tpl.bouncers.map(b => ({ ...b, bounceAnim: 0 }));
  stars = tpl.stars.map(s => ({ ...s, collected: false, bob: Math.random() * 6 }));
  hearts = tpl.hearts.map(h => ({ ...h, collected: false }));
  enemies = tpl.enemies.map(e => ({
    ...e,
    w: 42,
    h: 36,
    dir: 1,
    alive: true
  }));
  particles = [];

  player.x = 80;
  player.y = GROUND_Y - player.h - 10;
  companion.x = 26;
  companion.y = player.y;
  player.vx = 0;
  player.vy = 0;
  player.facing = 1;
  player.onGround = false;
  player.jumpsLeft = 2;
  player.invulnTimer = 0;

  cameraX = 0;
  levelNameEl.textContent = tpl.name;
  updateHUD();
}

function updateHUD() {
  heartsEl.textContent = '❤️'.repeat(Math.max(0, player.hearts)) + '🤍'.repeat(Math.max(0, player.maxHearts - player.hearts));
  starsCountEl.textContent = totalStars;
}

// =========================================================
// Particles
// =========================================================
function spawnParticles(x, y, color, count = 12, speed = 4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (0.4 + Math.random() * 0.8) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 1.5,
      size: 4 + Math.random() * 5,
      color,
      life: 1,
      decay: 0.02 + Math.random() * 0.02
    });
  }
}

// =========================================================
// Input Handling (Keyboard + Mobile Multi-Touch)
// =========================================================
window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'KeyA'].includes(e.code)) keys.left = true;
  if (['ArrowRight', 'KeyD'].includes(e.code)) keys.right = true;
  if (['ArrowUp', 'KeyW'].includes(e.code)) {
    keys.up = true;
    if (!is3DMode) {
      if (!keys.jump) jumpPressedThisFrame = true;
      keys.jump = true;
    }
    e.preventDefault();
  }
  if (['ArrowDown', 'KeyS'].includes(e.code)) {
    keys.down = true;
    e.preventDefault();
  }
  if (e.code === 'Space') {
    if (!keys.jump) jumpPressedThisFrame = true;
    keys.jump = true;
    e.preventDefault();
  }
  if (['KeyF', 'KeyX', 'ShiftLeft', 'ShiftRight', 'Enter'].includes(e.code)) {
    if (e.code === 'Enter') e.preventDefault();
    if (!keys.attack) attackPressedThisFrame = true;
    keys.attack = true;
  }
  if (['KeyQ', 'Tab'].includes(e.code)) {
    e.preventDefault();
    switchActiveCharacter();
  }
});

window.addEventListener('keyup', (e) => {
  if (['ArrowLeft', 'KeyA'].includes(e.code)) keys.left = false;
  if (['ArrowRight', 'KeyD'].includes(e.code)) keys.right = false;
  if (['ArrowUp', 'KeyW'].includes(e.code)) {
    keys.up = false;
    if (!is3DMode) keys.jump = false;
  }
  if (['ArrowDown', 'KeyS'].includes(e.code)) keys.down = false;
  if (e.code === 'Space') keys.jump = false;
  if (['KeyF', 'KeyX', 'ShiftLeft', 'ShiftRight', 'Enter'].includes(e.code)) keys.attack = false;
});

function bindTouchButton(btnId, onDown, onUp) {
  const el = document.getElementById(btnId);
  const start = (e) => {
    e.preventDefault();
    initAudio();
    el.classList.add('pressed');
    onDown();
  };
  const end = (e) => {
    e.preventDefault();
    el.classList.remove('pressed');
    onUp();
  };
  el.addEventListener('touchstart', start, { passive: false });
  el.addEventListener('touchend', end, { passive: false });
  el.addEventListener('touchcancel', end, { passive: false });
  el.addEventListener('mousedown', start);
  el.addEventListener('mouseup', end);
  el.addEventListener('mouseleave', end);
}

bindTouchButton('btn-left', () => (keys.left = true), () => (keys.left = false));
bindTouchButton('btn-right', () => (keys.right = true), () => (keys.right = false));
bindTouchButton('btn-up', () => (keys.up = true), () => (keys.up = false));
bindTouchButton('btn-down', () => (keys.down = true), () => (keys.down = false));
bindTouchButton(
  'btn-jump',
  () => {
    if (!keys.jump) jumpPressedThisFrame = true;
    keys.jump = true;
  },
  () => (keys.jump = false)
);
bindTouchButton(
  'btn-attack',
  () => {
    attackPressedThisFrame = true;
    keys.attack = true;
  },
  () => (keys.attack = false)
);
bindTouchButton('btn-switch', () => switchActiveCharacter(), () => {});
switchCharBtn.addEventListener('click', () => {
  switchCharBtn.blur();
  switchActiveCharacter();
});

// Level picker on start screen
document.querySelectorAll('.lvl-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lvl-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedStartLevel = Number(btn.dataset.level);
  });
});

// UI Buttons
pickCartoonBtn.addEventListener('click', () => {
  sprites.mode = 'cartoon';
  updatePickerUI();
});
pickPhotoBtn.addEventListener('click', () => {
  sprites.mode = 'photo';
  updatePickerUI();
});

charToggleBtn.addEventListener('click', () => {
  sprites.mode = sprites.mode === 'cartoon' ? 'photo' : 'cartoon';
  updatePickerUI();
  if (is3DMode && window.Level3D) {
    const heroFrames = getHeroFrames();
    if (heroFrames.idle) window.Level3D.updateFrames(heroFrames);
  }
});

soundBtn.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
});

restartBtn.addEventListener('click', () => {
  loadLevel(currentLevelIdx);
});

playBtn.addEventListener('click', () => {
  playBtn.blur();
  initAudio();
  startScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');
  touchControls.classList.remove('hidden');
  loadLevel(selectedStartLevel);
  gameState = 'playing';
});

nextLevelBtn.addEventListener('click', () => {
  nextLevelBtn.blur();
  winScreen.classList.add('hidden');
  if (currentLevelIdx + 1 < 6) {
    loadLevel(currentLevelIdx + 1);
  } else {
    loadLevel(0);
  }
  gameState = 'playing';
});

retryBtn.addEventListener('click', () => {
  gameoverScreen.classList.add('hidden');
  player.hearts = player.maxHearts;
  loadLevel(currentLevelIdx);
  gameState = 'playing';
});

// =========================================================
// Physics & Update Loop
// =========================================================
function update(dt) {
  timeSec += dt;
  if (gameState !== 'playing' || is3DMode) return;

  if (shootCooldown2D > 0) shootCooldown2D -= dt;
  if (attackPressedThisFrame && shootCooldown2D <= 0) {
    shootCooldown2D = 0.28;
    sfx.magic();
    const px = player.x + (player.facing > 0 ? player.w + 8 : -8);
    const py = player.y + player.h * 0.45;
    projectiles2D.push({
      x: px,
      y: py,
      vx: player.facing * 12,
      life: 1.5,
      type: activeChar === 'aisha' ? 'heart' : 'star'
    });
    spawnParticles(px, py, activeChar === 'aisha' ? '#ff4d6d' : '#ffd166', 8, 3);
  }
  attackPressedThisFrame = false;

  // Update moving platforms
  for (const p of platforms) {
    p.prevX = p.x;
    p.prevY = p.y;
    if (p.moveX) p.x = p.baseX + Math.sin(timeSec * p.speed) * p.moveX;
    if (p.moveY) p.y = p.baseY + Math.sin(timeSec * p.speed) * p.moveY;
  }

  // Horizontal movement (Aisha is slightly faster!)
  const moveSpeed = activeChar === 'aisha' ? 6.0 : 5.4;
  if (keys.left) {
    player.vx = -moveSpeed;
    player.facing = -1;
    player.walkAnim += dt * 12;
  } else if (keys.right) {
    player.vx = moveSpeed;
    player.facing = 1;
    player.walkAnim += dt * 12;
  } else {
    player.vx *= 0.75;
    if (Math.abs(player.vx) < 0.2) player.vx = 0;
  }

  // Coyote time
  if (player.onGround) {
    player.coyoteTimer = 0.12;
    player.jumpsLeft = 2;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Jump & Double Jump
  if (jumpPressedThisFrame) {
    if (player.coyoteTimer > 0) {
      player.vy = -13.2;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpsLeft = 1;
      player.scaleX = 0.84;
      player.scaleY = 1.18;
      sfx.jump();
      spawnParticles(player.x + player.w / 2, player.y + player.h, '#ffffff', 6, 2.5);
    } else if (player.jumpsLeft > 0) {
      player.vy = -12.0;
      player.jumpsLeft--;
      player.scaleX = 0.82;
      player.scaleY = 1.2;
      sfx.doubleJump();
      spawnParticles(player.x + player.w / 2, player.y + player.h, '#ffd166', 10, 3.5);
    }
  }
  jumpPressedThisFrame = false;

  // Smooth squash & stretch recovery
  player.scaleX += (1 - player.scaleX) * 0.18;
  player.scaleY += (1 - player.scaleY) * 0.18;

  // Gravity
  player.vy += 0.58;
  if (player.vy > 15) player.vy = 15;

  // Apply X
  player.x += player.vx;
  if (player.x < 10) player.x = 10;
  if (player.x > levelData.length - player.w) player.x = levelData.length - player.w;

  // Apply Y & Platform collisions
  const prevBottom = player.y + player.h;
  player.y += player.vy;
  player.wasOnGround = player.onGround;
  player.onGround = false;

  for (const p of platforms) {
    const withinX = player.x + player.w - 10 > p.x && player.x + 10 < p.x + p.w;
    if (withinX && player.vy >= 0 && prevBottom <= p.prevY + 14 && player.y + player.h >= p.y) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
      if (!player.wasOnGround) {
        player.scaleX = 1.18;
        player.scaleY = 0.84;
      }
      // Carry with moving platform
      player.x += p.x - p.prevX;
    }
  }

  // Bouncers (Mushrooms / Springs)
  for (const b of bouncers) {
    if (b.bounceAnim > 0) b.bounceAnim = Math.max(0, b.bounceAnim - dt * 5);
    if (
      player.vy >= 0 &&
      player.x + player.w > b.x - 10 &&
      player.x < b.x + 54 &&
      player.y + player.h >= b.y &&
      player.y + player.h <= b.y + 34
    ) {
      player.vy = -17.5;
      player.onGround = false;
      player.jumpsLeft = 1;
      b.bounceAnim = 1;
      sfx.bounce();
      spawnParticles(b.x + 22, b.y, '#ff6b9d', 12, 4);
    }
  }

  // Collect Stars
  for (const s of stars) {
    if (s.collected) continue;
    const dx = player.x + player.w / 2 - s.x;
    const dy = player.y + player.h / 2 - s.y;
    if (Math.hypot(dx, dy) < 42) {
      s.collected = true;
      totalStars++;
      updateHUD();
      sfx.star();
      spawnParticles(s.x, s.y, '#ffd166', 12, 4);
    }
  }

  // Collect Hearts
  for (const h of hearts) {
    if (h.collected) continue;
    const dx = player.x + player.w / 2 - h.x;
    const dy = player.y + player.h / 2 - h.y;
    if (Math.hypot(dx, dy) < 42) {
      h.collected = true;
      if (player.hearts < player.maxHearts) player.hearts++;
      updateHUD();
      sfx.heart();
      spawnParticles(h.x, h.y, '#ff4d6d', 14, 4.5);
    }
  }

  // Enemies
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  for (const e of enemies) {
    if (!e.alive) continue;
    e.x += e.speed * e.dir;
    if (e.x < e.minX) e.dir = 1;
    if (e.x > e.maxX) e.dir = -1;

    const overlap =
      player.x + player.w - 8 > e.x &&
      player.x + 8 < e.x + e.w &&
      player.y + player.h > e.y &&
      player.y < e.y + e.h;

    if (overlap) {
      // Stomp from above
      if (player.vy > 0 && player.y + player.h - player.vy <= e.y + 18) {
        e.alive = false;
        player.vy = -10.5;
        totalStars += 2;
        updateHUD();
        sfx.stomp();
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 16, 5);
      } else if (player.invulnTimer <= 0) {
        hurtPlayer();
      }
    }
  }

  // Fell into a gap -> gentle rescue!
  if (player.y > VIEW_H + 100) {
    hurtPlayer();
    if (gameState === 'playing') {
      // Respawn safely on nearest platform behind
      const safe = platforms.find(p => p.x <= player.x && p.x + p.w >= player.x - 250) || platforms[0];
      player.x = Math.max(40, safe.x + 40);
      player.y = safe.y - player.h - 20;
      player.vy = 0;
    }
  }

  // Check Goal
  if (player.x + player.w >= levelData.goalX) {
    winLevel();
  }

  // Smooth Camera
  const targetCam = player.x - viewW * 0.35;
  cameraX += (Math.max(0, Math.min(levelData.length - viewW, targetCam)) - cameraX) * 0.1;

  // Meet Aisha in Level 5!
  if (aishaWaiting && !companionJoined) {
    if (Math.abs(player.x - aishaWaiting.x) < 70 && Math.abs(player.y - aishaWaiting.y) < 90) {
      companionJoined = true;
      companion.x = aishaWaiting.x;
      companion.y = aishaWaiting.y;
      aishaWaiting = null;
      updateSwitchUI();
      sfx.win();
      spawnParticles(companion.x + 24, companion.y + 30, '#ff6b9d', 28, 6);
      spawnParticles(companion.x + 24, companion.y + 30, '#ffd166', 24, 6);
      showToast('🎉 وجدتِ أختك الصغيرة عائشة! الآن أنتما فريق واحد — اضغطي Q أو زر 🔄 للتبديل بينكما!', 5500);
    }
  }

  // Companion follows smoothly behind the leader
  if (companionJoined) {
    leaderTrail.push({
      x: player.x,
      y: player.y,
      facing: player.facing,
      onGround: player.onGround,
      walkAnim: player.walkAnim
    });
    if (leaderTrail.length > 18) {
      const target = leaderTrail.shift();
      companion.x += (target.x - player.facing * 48 - companion.x) * 0.22;
      companion.y += (target.y - companion.y) * 0.25;
      companion.facing = target.facing;
      companion.onGround = target.onGround;
      companion.walkAnim = target.walkAnim;
    }
  }

  // Boss Battle Logic (Level 6)
  if (boss && boss.alive) {
    if (boss.flashTimer > 0) boss.flashTimer -= dt;
    boss.x += boss.vx;
    if (boss.x < 120) boss.vx = Math.abs(boss.vx);
    if (boss.x + boss.w > levelData.length - 120) boss.vx = -Math.abs(boss.vx);

    boss.jumpTimer -= dt;
    if (boss.jumpTimer <= 0 && boss.y + boss.h >= GROUND_Y - 2) {
      boss.vy = -12.5;
      boss.jumpTimer = 2.6 + Math.random() * 1.4;
    }
    boss.vy += 0.55;
    boss.y += boss.vy;
    if (boss.y + boss.h > GROUND_Y) {
      boss.y = GROUND_Y - boss.h;
      boss.vy = 0;
    }

    boss.shootTimer -= dt;
    if (boss.shootTimer <= 0) {
      boss.shootTimer = 2.1;
      const dir = player.x < boss.x ? -1 : 1;
      bossProjectiles.push({
        x: boss.x + boss.w / 2,
        y: boss.y + boss.h * 0.65,
        vx: dir * 5.2,
        life: 3.5
      });
    }

    const bOverlap =
      player.x + player.w - 8 > boss.x &&
      player.x + 8 < boss.x + boss.w &&
      player.y + player.h > boss.y &&
      player.y < boss.y + boss.h;
    if (bOverlap) {
      if (player.vy > 0 && player.y + player.h - player.vy <= boss.y + 30) {
        player.vy = -13;
        damageBoss(2);
      } else if (player.invulnTimer <= 0) {
        hurtPlayer();
      }
    }

    for (let i = bossProjectiles.length - 1; i >= 0; i--) {
      const bp = bossProjectiles[i];
      bp.x += bp.vx;
      bp.life -= dt;
      if (
        player.invulnTimer <= 0 &&
        Math.hypot(bp.x - (player.x + player.w / 2), bp.y - (player.y + player.h / 2)) < 32
      ) {
        hurtPlayer();
        bossProjectiles.splice(i, 1);
        continue;
      }
      if (bp.life <= 0) bossProjectiles.splice(i, 1);
    }
  }

  // Update 2D Magic Projectiles
  for (let i = projectiles2D.length - 1; i >= 0; i--) {
    const pr = projectiles2D[i];
    pr.x += pr.vx;
    pr.life -= dt;
    let hit = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(pr.x - (e.x + e.w / 2), pr.y - (e.y + e.h / 2)) < 34) {
        e.alive = false;
        hit = true;
        totalStars += 2;
        updateHUD();
        sfx.stomp();
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 18, 5);
        break;
      }
    }
    if (!hit && boss && boss.alive) {
      if (
        pr.x > boss.x &&
        pr.x < boss.x + boss.w &&
        pr.y > boss.y &&
        pr.y < boss.y + boss.h
      ) {
        hit = true;
        damageBoss(1);
      }
    }
    if (hit || pr.life <= 0) projectiles2D.splice(i, 1);
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vy += 0.12;
    pt.life -= pt.decay;
    if (pt.life <= 0) particles.splice(i, 1);
  }
}

function hurtPlayer() {
  player.hearts--;
  player.invulnTimer = 1.6;
  player.vy = -8;
  updateHUD();
  sfx.hurt();
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ff4d6d', 12, 4);

  if (player.hearts <= 0) {
    gameState = 'gameover';
    gameoverScreen.classList.remove('hidden');
  }
}

function damageBoss(amount) {
  if (!boss || !boss.alive) return;
  boss.hp = Math.max(0, boss.hp - amount);
  boss.flashTimer = 0.25;
  bossBarFill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
  sfx.stomp();
  spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, '#ffd166', 18, 5);
  if (boss.hp <= 0) {
    boss.alive = false;
    bossHud.classList.add('hidden');
    totalStars += 25;
    updateHUD();
    spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, '#ff6b9d', 40, 8);
    spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, '#38bdf8', 40, 8);
    setTimeout(() => winLevel(), 600);
  }
}

function winLevel() {
  gameState = 'win';
  sfx.win();
  const isFinal = currentLevelIdx === 5;
  document.getElementById('win-emoji').textContent = isFinal ? '👑👧👧' : '🎉';
  document.getElementById('win-title').textContent = isFinal
    ? 'هزمتما الوحش العملاق معاً! 👑✨'
    : 'أحسنتِ يا بطلة! 🌟';
  document.getElementById('win-subtitle').textContent = isFinal
    ? 'أحسنتما يا بطلتين! لقد أنقذتما المملكة معاً مع أختك الصغيرة عائشة!'
    : currentLevelIdx === 2
    ? 'استعدي الآن للمرحلة الرابعة ثلاثية الأبعاد 3D! 💎'
    : currentLevelIdx === 3
    ? 'المرحلة القادمة: غابة الفراشات حيث ستقابلين أختك الصغيرة عائشة! 👧🦋'
    : currentLevelIdx === 4
    ? 'استعدا الآن معاً لمعركة الوحش العملاق! 🐉🔥'
    : `لقد أكملتِ ${levelData.name} بنجاح!`;
  document.getElementById('win-stars').textContent = totalStars;
  nextLevelBtn.textContent = isFinal
    ? 'العب مرة أخرى 🔄'
    : currentLevelIdx === 2
    ? 'ادخلي عالم الـ 3D 💎➡️'
    : currentLevelIdx === 3
    ? 'اذهبي للقاء عائشة 👧🦋➡️'
    : currentLevelIdx === 4
    ? 'معركة الوحش العملاق 🐉➡️'
    : 'المرحلة التالية ➡️';
  winScreen.classList.remove('hidden');
}

// =========================================================
// Rendering
// =========================================================
function draw() {
  if (is3DMode) return;
  const scale = canvas.height / VIEW_H;
  ctx.save();
  ctx.scale(scale, scale);

  const lvl = levelData || LEVELS[0];

  // Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  skyGrad.addColorStop(0, lvl.skyTop);
  skyGrad.addColorStop(1, lvl.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, VIEW_H);

  // Sun / Rainbow
  if (lvl.theme === 'clouds') {
    drawRainbow(viewW * 0.7 - cameraX * 0.05, 360);
  } else {
    ctx.fillStyle = lvl.theme === 'oasis' ? '#ffeb3b' : '#fff59d';
    ctx.beginPath();
    ctx.arc(viewW - 120, 90, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fluffy Clouds (Parallax)
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 280 - cameraX * 0.2) % (viewW + 300) + viewW + 300) % (viewW + 300) - 150;
    const cy = 70 + (i % 3) * 45;
    drawCloud(cx, cy, 34 + (i % 2) * 10);
  }

  // Background Hills (Parallax)
  drawHills(lvl.hillColor2, 0.25, 380, 90);
  drawHills(lvl.hillColor1, 0.45, 430, 70);

  // World Space
  ctx.save();
  ctx.translate(-cameraX, 0);

  // Platforms
  for (const p of platforms) {
    drawPlatform(p, lvl);
  }

  // Bouncers
  for (const b of bouncers) {
    drawBouncer(b);
  }

  // Goal Castle / Portal
  drawGoal(lvl.goalX, GROUND_Y, lvl.theme);

  // Stars
  for (const s of stars) {
    if (s.collected) continue;
    const by = s.y + Math.sin(timeSec * 4 + s.bob) * 6;
    drawStar(s.x, by, 16, '#ffd166', '#ff9f1c');
  }

  // Hearts
  for (const h of hearts) {
    if (h.collected) continue;
    const by = h.y + Math.sin(timeSec * 3.5) * 6;
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❤️', h.x, by);
  }

  // Enemies (Cute bouncy slimes)
  for (const e of enemies) {
    if (!e.alive) continue;
    drawSlime(e);
  }

  // Waiting Aisha in Level 5
  if (aishaWaiting && !companionJoined) {
    drawWaitingAisha(aishaWaiting.x, aishaWaiting.y);
  }

  // Boss (Level 6)
  if (boss && boss.alive) {
    drawBoss(boss);
  }
  for (const bp of bossProjectiles) {
    ctx.fillStyle = '#c026d3';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Companion Sister (walks behind leader!)
  if (companionJoined) {
    drawSister(
      activeChar === 'hero' ? 'aisha' : 'hero',
      companion.x,
      companion.y,
      companion.facing,
      companion.onGround,
      companion.walkAnim,
      1,
      1,
      false
    );
  }

  // Active Player Sister
  drawPlayer();

  // Magic Projectiles
  for (const pr of projectiles2D) {
    if (pr.type === 'heart') {
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💖', pr.x, pr.y);
    } else {
      drawStar(pr.x, pr.y, 13, '#38bdf8', '#ffffff');
    }
  }

  // Particles
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  ctx.restore();
}

function drawCloud(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.8, y - r * 0.2, r * 0.85, 0, Math.PI * 2);
  ctx.arc(x + r * 1.6, y, r * 0.75, 0, Math.PI * 2);
  ctx.fill();
}

function drawRainbow(cx, cy) {
  const colors = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#b5179e'];
  colors.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 14;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, 220 - i * 14, Math.PI, 0);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}

function drawHills(color, parallax, baseY, amp) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= viewW + 40; x += 40) {
    const wx = x + cameraX * parallax;
    const y = baseY + Math.sin(wx * 0.004) * amp + Math.cos(wx * 0.009) * (amp * 0.4);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(viewW, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawPlatform(p, lvl) {
  // Body
  ctx.fillStyle = lvl.groundBody;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();

  // Top grass / sand / cloud frosting
  ctx.fillStyle = lvl.groundTop;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, Math.min(20, p.h), [14, 14, 6, 6]);
  ctx.fill();

  // Cute decorative flowers on garden ground
  if (lvl.theme === 'garden' && p.h > 40) {
    for (let fx = p.x + 40; fx < p.x + p.w - 40; fx += 140) {
      ctx.fillStyle = '#ff6b9d';
      ctx.beginPath();
      ctx.arc(fx, p.y - 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(fx, p.y - 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBouncer(b) {
  const squash = 1 + b.bounceAnim * 0.3;
  ctx.save();
  ctx.translate(b.x + 22, b.y + 28);
  ctx.scale(squash, 1 / squash);
  // Stem
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(-8, -16, 16, 16);
  // Mushroom cap
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.arc(0, -14, 22, Math.PI, 0);
  ctx.fill();
  // Dots
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-8, -22, 4, 0, Math.PI * 2);
  ctx.arc(8, -20, 3.5, 0, Math.PI * 2);
  ctx.arc(0, -28, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(cx, cy, r, fill, stroke) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(timeSec * 3) * 0.15);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSlime(e) {
  const squish = Math.sin(timeSec * 8 + e.x * 0.05) * 3;
  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h);
  ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.ellipse(0, -16 + squish * 0.5, 22 + squish * 0.5, 18 - squish * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cute eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-7, -18, 5, 0, Math.PI * 2);
  ctx.arc(7, -18, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(-7 + e.dir * 1.5, -18, 2.5, 0, Math.PI * 2);
  ctx.arc(7 + e.dir * 1.5, -18, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoal(x, groundY, theme) {
  ctx.save();
  ctx.translate(x, groundY);
  // Castle / Gate
  ctx.fillStyle = theme === 'clouds' ? '#f472b6' : '#8b5cf6';
  ctx.fillRect(-35, -120, 70, 120);
  // Roof
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(-45, -120);
  ctx.lineTo(0, -175);
  ctx.lineTo(45, -120);
  ctx.closePath();
  ctx.fill();
  // Door
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, -35, 22, Math.PI, 0);
  ctx.lineTo(22, 0);
  ctx.lineTo(-22, 0);
  ctx.closePath();
  ctx.fill();
  // Flag
  ctx.fillStyle = '#10b981';
  ctx.fillRect(-2, -205, 4, 34);
  ctx.beginPath();
  ctx.moveTo(2, -205);
  ctx.lineTo(32, -193);
  ctx.lineTo(2, -181);
  ctx.fill();
  ctx.restore();
}

function drawWaitingAisha(x, y) {
  const frames = getAishaFrames();
  const bob = Math.sin(timeSec * 4) * 5;
  ctx.save();
  ctx.translate(x + 24, y + 64 + bob);
  ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
  ctx.beginPath();
  ctx.arc(0, -32, 42, 0, Math.PI * 2);
  ctx.fill();
  if (frames.idle) {
    const aspect = frames.idle.width / frames.idle.height;
    const drawH = 66;
    const drawW = drawH * aspect;
    ctx.drawImage(frames.idle, -drawW / 2, -drawH, drawW, drawH);
  }
  ctx.font = 'bold 18px Cairo, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#be185d';
  ctx.lineWidth = 4;
  ctx.textAlign = 'center';
  ctx.strokeText('💖 عائشة 💖', 0, -76);
  ctx.fillText('💖 عائشة 💖', 0, -76);
  ctx.restore();
}

function drawBoss(b) {
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h);
  const squish = Math.sin(timeSec * 6) * 5;
  ctx.fillStyle = b.flashTimer > 0 ? '#ffffff' : '#7c3aed';
  ctx.beginPath();
  ctx.ellipse(0, -b.h / 2 + squish * 0.5, b.w / 2 + squish, b.h / 2 - squish * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(-30, -b.h + 10);
  ctx.lineTo(-22, -b.h - 18);
  ctx.lineTo(-6, -b.h + 2);
  ctx.lineTo(0, -b.h - 24);
  ctx.lineTo(6, -b.h + 2);
  ctx.lineTo(22, -b.h - 18);
  ctx.lineTo(30, -b.h + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-22, -b.h * 0.58, 14, 0, Math.PI * 2);
  ctx.arc(22, -b.h * 0.58, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(-22, -b.h * 0.58, 6, 0, Math.PI * 2);
  ctx.arc(22, -b.h * 0.58, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSister(who, x, y, facing, onGround, walkAnim, scaleX, scaleY, isLeader) {
  const frames = who === 'aisha' ? getAishaFrames() : getHeroFrames();
  const isMoving = Math.abs(player.vx) > 0.5 && onGround;

  let sprite = frames.idle;
  if (!onGround) {
    sprite = frames.jump;
  } else if (isMoving) {
    const step = Math.floor(walkAnim * 0.9) % 4;
    sprite = step === 0 ? frames.run1 : step === 2 ? frames.run2 : frames.idle;
  }

  const cx = x + player.w / 2;
  const cy = y + player.h;

  ctx.save();
  ctx.translate(cx, cy);

  const breathe = !isMoving && onGround ? Math.sin(timeSec * 4) * 0.025 : 0;
  const bob = isMoving ? Math.abs(Math.sin(walkAnim)) * -4 : 0;

  ctx.translate(0, bob);
  ctx.scale(facing * scaleX, scaleY + breathe);

  if (sprite) {
    const aspect = sprite.width / sprite.height;
    const drawH = who === 'aisha' ? 68 : player.h + 10;
    const drawW = drawH * aspect;
    ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);
  }

  if (isLeader) {
    ctx.save();
    ctx.translate(16, who === 'aisha' ? -30 : -38);
    ctx.rotate(shootCooldown2D > 0.1 ? 0.5 : -0.25);
    ctx.strokeStyle = who === 'aisha' ? '#ec4899' : '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(12, -12);
    ctx.stroke();
    drawStar(14, -16, 8, who === 'aisha' ? '#f472b6' : '#ff6b9d', '#ffd166');
    ctx.restore();
  }

  ctx.restore();
}

function drawPlayer() {
  if (player.invulnTimer > 0 && Math.floor(timeSec * 14) % 2 === 0) return;
  drawSister(
    activeChar,
    player.x,
    player.y,
    player.facing,
    player.onGround,
    player.walkAnim,
    player.scaleX,
    player.scaleY,
    true
  );
}

// =========================================================
// Main Loop
// =========================================================
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

loadSprites();
loadLevel(0);
requestAnimationFrame(loop);
