/* =========================================================
   مغامرة سارة وعائشة - 2D & 3D Family Adventure Platformer
   Features:
   - 10 Levels (8 in 2D + 2 Full 3D Worlds in Three.js)
   - Sara & Aisha Duo Switching + Team Combo Rainbow Beam
   - Baba (E, 20s CD) & Mama (R, 30s CD) Summon Assist System
   - Checkpoints, Secret Treasure Chests, Auto-Save (localStorage)
   - Swimming Physics (Level 8), Candy Jelly & Slippery Floor (Level 7)
   - 2 Boss Battles: Giant Monster (Level 6) & Ice Dragon (Level 10)
   ========================================================= */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const container3d = document.getElementById('game-3d-container');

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
const statusBadges = document.getElementById('status-badges');
const badgeShield = document.getElementById('badge-shield');
const shieldTimerEl = document.getElementById('shield-timer');
const badgeSpeed = document.getElementById('badge-speed');
const speedTimerEl = document.getElementById('speed-timer');
const bossHud = document.getElementById('boss-hud');
const bossLabelEl = document.getElementById('boss-label');
const bossBarFill = document.getElementById('boss-bar-fill');
const storyToast = document.getElementById('story-toast');

// Assist UI
const hudBabaBtn = document.getElementById('hud-baba-btn');
const hudBabaCd = document.getElementById('hud-baba-cd');
const hudBabaImg = document.getElementById('hud-baba-img');
const hudMamaBtn = document.getElementById('hud-mama-btn');
const hudMamaCd = document.getElementById('hud-mama-cd');
const hudMamaImg = document.getElementById('hud-mama-img');
const btnBaba = document.getElementById('btn-baba');
const btnBabaCd = document.getElementById('btn-baba-cd');
const btnMama = document.getElementById('btn-mama');
const btnMamaCd = document.getElementById('btn-mama-cd');

// Buttons
const playBtn = document.getElementById('play-btn');
const continueBtn = document.getElementById('continue-btn');
const saveBanner = document.getElementById('save-banner');
const saveInfoEl = document.getElementById('save-info');
const nextLevelBtn = document.getElementById('next-level-btn');
const retryBtn = document.getElementById('retry-btn');
const soundBtn = document.getElementById('sound-btn');
const restartBtn = document.getElementById('restart-btn');
const charToggleBtn = document.getElementById('char-toggle-btn');
const switchCharBtn = document.getElementById('switch-char-btn');
const pickCartoonBtn = document.getElementById('pick-cartoon');
const pickPhotoBtn = document.getElementById('pick-photo');
const btnUp = document.getElementById('btn-up');
const btnDown = document.getElementById('btn-down');
const btnSwitch = document.getElementById('btn-switch');

const TOTAL_LEVELS = 10;
const SAVE_KEY = 'sara_aisha_adventure_save_v1';

// =========================================================
// Auto-Save (localStorage)
// =========================================================
let saveData = { unlockedLevel: 0, bestStars: 0 };

function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      saveData.unlockedLevel = Math.min(TOTAL_LEVELS - 1, Math.max(0, Number(parsed.unlockedLevel) || 0));
      saveData.bestStars = Math.max(0, Number(parsed.bestStars) || 0);
    }
  } catch (_) {}
  updateSaveBanner();
}

function persistSave(levelIdxJustReached) {
  saveData.unlockedLevel = Math.max(saveData.unlockedLevel, Math.min(TOTAL_LEVELS - 1, levelIdxJustReached));
  saveData.bestStars = Math.max(saveData.bestStars, totalStars);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  } catch (_) {}
  updateSaveBanner();
}

function updateSaveBanner() {
  if (saveData.unlockedLevel > 0 || saveData.bestStars > 0) {
    saveBanner.classList.remove('hidden');
    saveInfoEl.textContent = `المرحلة ${saveData.unlockedLevel + 1} • ⭐ ${saveData.bestStars}`;
  } else {
    saveBanner.classList.add('hidden');
  }
}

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
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function playTone(freq, duration, type = 'sine', volume = 0.16, slideTo = null) {
  if (!soundEnabled || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

const sfx = {
  jump: () => playTone(320, 0.16, 'sine', 0.16, 620),
  swim: () => playTone(260, 0.18, 'sine', 0.12, 480),
  doubleJump: () => playTone(480, 0.18, 'triangle', 0.16, 880),
  bounce: () => playTone(260, 0.25, 'sine', 0.22, 920),
  star: () => {
    playTone(784, 0.1, 'sine', 0.14);
    setTimeout(() => playTone(1046, 0.16, 'sine', 0.14), 65);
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
  combo: () => {
    playTone(659, 0.12, 'triangle', 0.18, 1318);
    setTimeout(() => playTone(880, 0.16, 'sine', 0.18, 1760), 50);
  },
  baba: () => {
    playTone(180, 0.18, 'sawtooth', 0.16, 90);
    setTimeout(() => playTone(320, 0.22, 'triangle', 0.2, 640), 90);
    setTimeout(() => playTone(120, 0.3, 'square', 0.16, 55), 220);
  },
  mama: () => {
    const notes = [523, 659, 784, 987, 1046];
    notes.forEach((n, i) => setTimeout(() => playTone(n, 0.25, 'sine', 0.14), i * 75));
  },
  chest: () => {
    playTone(587, 0.12, 'triangle', 0.16);
    setTimeout(() => playTone(880, 0.14, 'triangle', 0.16), 90);
    setTimeout(() => playTone(1174, 0.22, 'triangle', 0.16), 180);
  },
  checkpoint: () => {
    playTone(659, 0.12, 'sine', 0.15);
    setTimeout(() => playTone(987, 0.2, 'sine', 0.15), 90);
  },
  hurt: () => playTone(220, 0.22, 'sawtooth', 0.12, 110),
  win: () => {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => playTone(n, 0.24, 'triangle', 0.18), i * 110));
  }
};

// =========================================================
// Voice Speech for Baba & Mama (Arabic TTS directly in gesture)
// Note: If you later add real MP3 recordings (baba_voice.mp3 / mama_voice.mp3),
// set HAS_CUSTOM_VOICE_FILES = true.
// =========================================================
const HAS_CUSTOM_VOICE_FILES = true;
const voiceAudio = HAS_CUSTOM_VOICE_FILES
  ? {
      baba: new Audio('assets/baba_voice.mp3'),
      mama: new Audio('assets/mama_voice.mp3')
    }
  : null;
if (voiceAudio) {
  voiceAudio.baba.preload = 'auto';
  voiceAudio.mama.preload = 'auto';
}

function speakArabic(text, role) {
  if (!soundEnabled) return;

  if (HAS_CUSTOM_VOICE_FILES && voiceAudio && voiceAudio[role]) {
    try {
      voiceAudio[role].currentTime = 0;
      const p = voiceAudio[role].play();
      if (p && typeof p.catch === 'function') p.catch(() => speakWithTTS(text, role));
      return;
    } catch (_) {}
  }

  speakWithTTS(text, role);
}

function unlockSpeech() {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.getVoices();
    const silent = new SpeechSynthesisUtterance('');
    silent.volume = 0;
    window.speechSynthesis.speak(silent);
  } catch (_) {}
}

function speakWithTTS(text, role) {
  if (!('speechSynthesis' in window)) {
    showToast('⚠️ المتصفح لا يدعم نطق الصوت تلقائياً', 2500);
    return;
  }
  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    utter.volume = 1.0;

    const voices = window.speechSynthesis.getVoices() || [];
    const arVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('ar'));

    if (role === 'baba') {
      const maleVoice = arVoices.find((v) => /maged|naayf|hamza|tariq|omar|hamed|male|ar-sa/i.test(v.name));
      if (maleVoice) utter.voice = maleVoice;
      else if (arVoices[0]) utter.voice = arVoices[0];
      utter.pitch = 0.78;
      utter.rate = 0.92;
    } else {
      const femaleVoice = arVoices.find((v) => /laila|salma|zariyah|hoda|amina|mariam|female|ar-eg/i.test(v.name));
      if (femaleVoice) utter.voice = femaleVoice;
      else if (arVoices[0]) utter.voice = arVoices[0];
      utter.pitch = 1.22;
      utter.rate = 0.92;
    }

    window.speechSynthesis.speak(utter);
  } catch (_) {}
}

// Preload browser voices early
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// =========================================================
// Character Sprite Processing & Animation Synthesis
// =========================================================
const sprites = {
  cartoon: null, cartoonRun1: null, cartoonRun2: null, cartoonJump: null,
  photo: null, photoRun1: null, photoRun2: null, photoJump: null,
  aisha: null, aishaRun1: null, aishaRun2: null, aishaJump: null,
  baba: null,
  mama: null,
  mode: 'cartoon'
};

function processSprite(img, type) {
  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  const sw = type === 'photo' ? Math.floor(img.width * 0.58) : img.width;
  const sh = img.height;

  off.width = sw;
  off.height = sh;
  octx.drawImage(img, 0, 0, sw, sh, 0, 0, sw, sh);

  const imgData = octx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const isGreenScreen = type === 'cartoon' && d[1] > 160 && d[0] < 110 && d[2] < 110;

  let minX = sw, minY = sh, maxX = 0, maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      let transparent = false;
      if (isGreenScreen) {
        if (g > 140 && g > r * 1.35 && g > b * 1.35) {
          d[i + 3] = 0;
          transparent = true;
        }
      } else if (type === 'photo') {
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
  const headY = Math.floor(h * 0.38);
  const legY = Math.floor(h * 0.68);

  const makeFrame = (cfg) => {
    const c = document.createElement('canvas');
    c.width = fw;
    c.height = fh;
    const xctx = c.getContext('2d');
    const cx = fw / 2;
    const halfW = Math.floor(w / 2);

    xctx.save();
    xctx.translate(cx, legY + cfg.bodyY);
    xctx.rotate(cfg.backLegRot);
    xctx.drawImage(baseCanvas, 0, legY, halfW, h - legY, -halfW, 0, halfW, h - legY);
    xctx.restore();

    xctx.save();
    xctx.translate(cx, legY + cfg.bodyY);
    xctx.rotate(cfg.frontLegRot);
    xctx.drawImage(baseCanvas, halfW, legY, w - halfW, h - legY, 0, 0, w - halfW, h - legY);
    xctx.restore();

    xctx.save();
    xctx.translate(cx, legY + cfg.bodyY);
    xctx.rotate(cfg.torsoRot);
    xctx.drawImage(baseCanvas, 0, headY, w, legY - headY + 4, -w / 2, -(legY - headY), w, legY - headY + 4);
    xctx.restore();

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
    if (sprites.mode === 'cartoon') previewImg.src = sprites.cartoon.toDataURL();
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
    if (sprites.mode === 'photo' || !sprites.cartoon) previewImg.src = sprites.photo.toDataURL();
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

  const babaImg = new Image();
  babaImg.onload = () => {
    sprites.baba = processSprite(babaImg, 'cartoon');
    hudBabaImg.src = sprites.baba.toDataURL();
    hudBabaImg.style.display = 'block';
  };
  babaImg.src = 'assets/baba.png';

  const mamaImg = new Image();
  mamaImg.onload = () => {
    sprites.mama = processSprite(mamaImg, 'cartoon');
    hudMamaImg.src = sprites.mama.toDataURL();
    hudMamaImg.style.display = 'block';
  };
  mamaImg.src = 'assets/mama.png';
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

function getAishaFrames() {
  const idle = sprites.aisha || sprites.cartoon || sprites.photo;
  return {
    idle,
    run1: sprites.aishaRun1 || idle,
    run2: sprites.aishaRun2 || idle,
    jump: sprites.aishaJump || idle
  };
}

function updatePickerUI() {
  pickCartoonBtn.classList.toggle('active', sprites.mode === 'cartoon');
  pickPhotoBtn.classList.toggle('active', sprites.mode === 'photo');
  const active = sprites[sprites.mode] || sprites.photo || sprites.cartoon;
  if (active) previewImg.src = active.toDataURL();
}

// =========================================================
// Level Definitions (10 Worlds!)
// =========================================================
const GROUND_Y = 460;

const LEVELS = [
  // Level 1 (0): Magic Garden
  {
    name: 'الحديقة السحرية 🌸',
    skyTop: '#56ccf2', skyBottom: '#d4f3ff',
    hillColor1: '#7ed957', hillColor2: '#5cb85c',
    groundTop: '#4caf50', groundBody: '#8d5524',
    length: 3400, theme: 'garden',
    checkpointX: 1650,
    platforms: [
      { x: 0, y: GROUND_Y, w: 950, h: 160 },
      { x: 320, y: 360, w: 150, h: 24 },
      { x: 560, y: 290, w: 150, h: 24 },
      { x: 1050, y: GROUND_Y, w: 680, h: 160 },
      { x: 1180, y: 350, w: 140, h: 24 },
      { x: 1420, y: 280, w: 150, h: 24 },
      { x: 1800, y: 380, w: 180, h: 24, moveX: 120, speed: 1.4 },
      { x: 2100, y: GROUND_Y, w: 600, h: 160 },
      { x: 2250, y: 330, w: 150, h: 24 },
      { x: 2480, y: 250, w: 150, h: 24 },
      { x: 2800, y: GROUND_Y, w: 650, h: 160 }
    ],
    bouncers: [{ x: 850, y: GROUND_Y - 28 }, { x: 1600, y: GROUND_Y - 28 }, { x: 2630, y: GROUND_Y - 28 }],
    stars: [
      { x: 240, y: 400 }, { x: 360, y: 310 }, { x: 420, y: 310 },
      { x: 610, y: 240 }, { x: 660, y: 240 }, { x: 870, y: 260 },
      { x: 1120, y: 400 }, { x: 1230, y: 300 }, { x: 1470, y: 230 },
      { x: 1850, y: 310 }, { x: 1910, y: 310 }, { x: 2180, y: 400 },
      { x: 2310, y: 280 }, { x: 2540, y: 200 }, { x: 2920, y: 400 },
      { x: 3000, y: 370 }, { x: 3080, y: 400 }
    ],
    hearts: [{ x: 1490, y: 220 }, { x: 2550, y: 190 }],
    chests: [{ x: 630, y: 250, reward: 'stars' }, { x: 2550, y: 210, reward: 'speed' }],
    enemies: [
      { x: 650, y: GROUND_Y - 36, minX: 480, maxX: 800, speed: 1.4, color: '#ff6b9d' },
      { x: 1300, y: GROUND_Y - 36, minX: 1100, maxX: 1520, speed: 1.6, color: '#a855f7' },
      { x: 2350, y: GROUND_Y - 36, minX: 2140, maxX: 2580, speed: 1.7, color: '#ff6b9d' }
    ],
    goalX: 3220
  },
  // Level 2 (1): Golden Oasis
  {
    name: 'الواحة الذهبية 🌴',
    skyTop: '#ff9a56', skyBottom: '#ffe699',
    hillColor1: '#f4b942', hillColor2: '#e09f3e',
    groundTop: '#f59e0b', groundBody: '#b45309',
    length: 3600, theme: 'oasis',
    checkpointX: 1650,
    platforms: [
      { x: 0, y: GROUND_Y, w: 720, h: 160 },
      { x: 260, y: 350, w: 140, h: 24 },
      { x: 480, y: 270, w: 140, h: 24 },
      { x: 840, y: 390, w: 160, h: 24, moveX: 110, speed: 1.7 },
      { x: 1160, y: GROUND_Y, w: 600, h: 160 },
      { x: 1320, y: 330, w: 150, h: 24 },
      { x: 1560, y: 250, w: 140, h: 24 },
      { x: 1860, y: 360, w: 160, h: 24, moveY: 70, speed: 1.6 },
      { x: 2140, y: GROUND_Y, w: 560, h: 160 },
      { x: 2300, y: 340, w: 150, h: 24 },
      { x: 2800, y: 370, w: 160, h: 24, moveX: 100, speed: 1.8 },
      { x: 3060, y: GROUND_Y, w: 600, h: 160 }
    ],
    bouncers: [{ x: 640, y: GROUND_Y - 28 }, { x: 1670, y: GROUND_Y - 28 }, { x: 2620, y: GROUND_Y - 28 }],
    stars: [
      { x: 310, y: 300 }, { x: 530, y: 220 }, { x: 660, y: 240 },
      { x: 920, y: 320 }, { x: 1240, y: 400 }, { x: 1380, y: 280 },
      { x: 1610, y: 200 }, { x: 1920, y: 240 }, { x: 2220, y: 400 },
      { x: 2360, y: 290 }, { x: 2640, y: 240 }, { x: 2880, y: 300 },
      { x: 3180, y: 400 }, { x: 3250, y: 360 }, { x: 3320, y: 400 }
    ],
    hearts: [{ x: 1620, y: 190 }, { x: 2370, y: 280 }],
    chests: [{ x: 540, y: 230, reward: 'heart' }, { x: 2360, y: 300, reward: 'stars' }],
    enemies: [
      { x: 450, y: GROUND_Y - 36, minX: 280, maxX: 600, speed: 1.8, color: '#ef4444' },
      { x: 1400, y: GROUND_Y - 36, minX: 1200, maxX: 1620, speed: 2.0, color: '#f97316' },
      { x: 2380, y: GROUND_Y - 36, minX: 2180, maxX: 2560, speed: 2.1, color: '#ef4444' }
    ],
    goalX: 3440
  },
  // Level 3 (2): Cloud Castle
  {
    name: 'قلعة الغيوم 🌈',
    skyTop: '#a78bfa', skyBottom: '#fbcfe8',
    hillColor1: '#f9a8d4', hillColor2: '#c4b5fd',
    groundTop: '#ffffff', groundBody: '#ddd6fe',
    length: 3700, theme: 'clouds',
    checkpointX: 1650,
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
    bouncers: [{ x: 540, y: GROUND_Y - 28 }, { x: 1810, y: GROUND_Y - 28 }, { x: 2980, y: GROUND_Y - 28 }],
    stars: [
      { x: 350, y: 290 }, { x: 560, y: 240 }, { x: 810, y: 280 },
      { x: 1090, y: 250 }, { x: 1450, y: 400 }, { x: 1580, y: 260 },
      { x: 1830, y: 230 }, { x: 2100, y: 300 }, { x: 2420, y: 210 },
      { x: 2760, y: 400 }, { x: 2840, y: 360 }, { x: 3000, y: 240 },
      { x: 3280, y: 400 }, { x: 3360, y: 360 }, { x: 3440, y: 400 }
    ],
    hearts: [{ x: 1590, y: 250 }, { x: 2840, y: 350 }],
    chests: [{ x: 1590, y: 280, reward: 'speed' }],
    enemies: [
      { x: 1550, y: GROUND_Y - 36, minX: 1400, maxX: 1760, speed: 2.1, color: '#ec4899' },
      { x: 2800, y: GROUND_Y - 36, minX: 2690, maxX: 2940, speed: 2.2, color: '#8b5cf6' }
    ],
    goalX: 3560
  },
  // Level 4 (3): 3D Crystal World (handled by level3d.js)
  null,
  // Level 5 (4): Butterfly Forest — Meet Aisha!
  {
    name: 'غابة الفراشات — لقاء عائشة 🦋👧',
    skyTop: '#f472b6', skyBottom: '#fef3c7',
    hillColor1: '#34d399', hillColor2: '#10b981',
    groundTop: '#22c55e', groundBody: '#78350f',
    length: 5400, theme: 'garden',
    aishaMeetX: 1850,
    checkpointX: 2800,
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
    bouncers: [{ x: 820, y: GROUND_Y - 28 }, { x: 2080, y: GROUND_Y - 28 }, { x: 3200, y: GROUND_Y - 28 }, { x: 4440, y: GROUND_Y - 28 }],
    stars: [
      { x: 250, y: 400 }, { x: 400, y: 300 }, { x: 660, y: 220 },
      { x: 1100, y: 310 }, { x: 1450, y: 400 }, { x: 1590, y: 290 },
      { x: 1960, y: 390 }, { x: 2360, y: 260 }, { x: 2680, y: 400 },
      { x: 2820, y: 280 }, { x: 3070, y: 200 }, { x: 3500, y: 310 },
      { x: 3880, y: 400 }, { x: 4020, y: 280 }, { x: 4280, y: 200 },
      { x: 4780, y: 400 }, { x: 4860, y: 360 }, { x: 4940, y: 400 }
    ],
    hearts: [{ x: 1600, y: 280 }, { x: 3080, y: 190 }, { x: 4290, y: 190 }],
    chests: [{ x: 670, y: 230, reward: 'stars' }, { x: 3080, y: 210, reward: 'heart' }, { x: 4290, y: 210, reward: 'speed' }],
    enemies: [
      { x: 520, y: GROUND_Y - 36, minX: 380, maxX: 780, speed: 1.6, color: '#ff6b9d' },
      { x: 1550, y: GROUND_Y - 36, minX: 1360, maxX: 1720, speed: 1.7, color: '#a855f7' },
      { x: 2850, y: GROUND_Y - 36, minX: 2620, maxX: 3120, speed: 1.9, color: '#ec4899' },
      { x: 4050, y: GROUND_Y - 36, minX: 3800, maxX: 4380, speed: 2.0, color: '#ef4444' },
      { x: 4850, y: GROUND_Y - 36, minX: 4680, maxX: 5060, speed: 2.0, color: '#8b5cf6' }
    ],
    goalX: 5220
  },
  // Level 6 (5): Giant Boss Battle
  {
    name: 'معركة الوحش العملاق 🐉🔥',
    skyTop: '#312e81', skyBottom: '#7e22ce',
    hillColor1: '#581c87', hillColor2: '#3b0764',
    groundTop: '#c084fc', groundBody: '#4c1d95',
    length: 1200, theme: 'boss',
    duoStart: true, isBossLevel: true, bossType: 'monster',
    platforms: [
      { x: 0, y: GROUND_Y, w: 1200, h: 160 },
      { x: 180, y: 340, w: 170, h: 24 },
      { x: 510, y: 270, w: 180, h: 24 },
      { x: 850, y: 340, w: 170, h: 24 }
    ],
    bouncers: [{ x: 80, y: GROUND_Y - 28 }, { x: 1060, y: GROUND_Y - 28 }],
    stars: [{ x: 260, y: 290 }, { x: 600, y: 220 }, { x: 930, y: 290 }],
    hearts: [{ x: 260, y: 290 }, { x: 930, y: 290 }],
    chests: [{ x: 590, y: 230, reward: 'heart' }],
    enemies: [],
    goalX: 99999
  },
  // Level 7 (6): Candy & Ice Cream Valley (Biscuit, Jelly bouncers, Slippery chocolate/ice cream!)
  {
    name: 'وادي الحلوى والمثلجات 🍭',
    skyTop: '#fb7185', skyBottom: '#fef08a',
    hillColor1: '#f9a8d4', hillColor2: '#fda4af',
    groundTop: '#f472b6', groundBody: '#92400e',
    length: 4400, theme: 'candy',
    duoStart: true,
    checkpointX: 2200,
    platforms: [
      { x: 0, y: GROUND_Y, w: 780, h: 160 },
      { x: 300, y: 340, w: 160, h: 26, kind: 'biscuit' },
      { x: 560, y: 260, w: 150, h: 26, kind: 'jelly' },
      { x: 900, y: GROUND_Y, w: 760, h: 160, slippery: true }, // Slippery ice cream zone!
      { x: 1120, y: 330, w: 160, h: 26, kind: 'jelly' },
      { x: 1400, y: 240, w: 160, h: 26, kind: 'biscuit' },
      { x: 1780, y: 380, w: 170, h: 26, kind: 'jelly', moveX: 90, speed: 1.5 },
      { x: 2080, y: GROUND_Y, w: 780, h: 160 },
      { x: 2340, y: 320, w: 160, h: 26, kind: 'biscuit' },
      { x: 2620, y: 250, w: 160, h: 26, kind: 'jelly' },
      { x: 2980, y: GROUND_Y, w: 680, h: 160, slippery: true }, // Slippery chocolate zone!
      { x: 3200, y: 320, w: 160, h: 26, kind: 'biscuit' },
      { x: 3760, y: GROUND_Y, w: 700, h: 160 }
    ],
    bouncers: [{ x: 690, y: GROUND_Y - 28 }, { x: 1560, y: GROUND_Y - 28 }, { x: 2740, y: GROUND_Y - 28 }, { x: 3560, y: GROUND_Y - 28 }],
    stars: [
      { x: 220, y: 400 }, { x: 380, y: 280 }, { x: 630, y: 180 },
      { x: 1020, y: 400 }, { x: 1200, y: 220 }, { x: 1480, y: 180 },
      { x: 1860, y: 250 }, { x: 2220, y: 400 }, { x: 2420, y: 260 },
      { x: 2700, y: 160 }, { x: 3120, y: 400 }, { x: 3280, y: 260 },
      { x: 3920, y: 400 }, { x: 4000, y: 360 }, { x: 4080, y: 400 }
    ],
    hearts: [{ x: 1490, y: 180 }, { x: 2700, y: 190 }],
    chests: [{ x: 1480, y: 200, reward: 'stars' }, { x: 3280, y: 280, reward: 'speed' }],
    enemies: [
      { x: 500, y: GROUND_Y - 36, minX: 320, maxX: 660, speed: 1.8, color: '#ec4899' },
      { x: 1250, y: GROUND_Y - 36, minX: 980, maxX: 1500, speed: 2.0, color: '#f97316' },
      { x: 2480, y: GROUND_Y - 36, minX: 2240, maxX: 2680, speed: 2.0, color: '#a855f7' },
      { x: 3320, y: GROUND_Y - 36, minX: 3060, maxX: 3500, speed: 2.2, color: '#fb7185' }
    ],
    goalX: 4240
  },
  // Level 8 (7): Glowing Ocean Depths (Swimming Physics, Bubbles, Jellyfish, Golden Pearls!)
  {
    name: 'أعماق المحيط المضيء 🌊',
    skyTop: '#0369a1', skyBottom: '#0891b2',
    hillColor1: '#0e7490', hillColor2: '#155e75',
    groundTop: '#2dd4bf', groundBody: '#0f766e',
    length: 4300, theme: 'ocean',
    duoStart: true,
    isUnderwater: true,
    checkpointX: 2100,
    platforms: [
      { x: 0, y: GROUND_Y, w: 4300, h: 160 }, // Ocean seabed!
      { x: 420, y: 340, w: 150, h: 24 },
      { x: 960, y: 260, w: 150, h: 24 },
      { x: 1540, y: 330, w: 160, h: 24 },
      { x: 2300, y: 270, w: 160, h: 24 },
      { x: 2980, y: 320, w: 170, h: 24 },
      { x: 3520, y: 240, w: 160, h: 24 }
    ],
    bouncers: [],
    bubbles: [
      { x: 320, y: 420, w: 68 },
      { x: 860, y: 420, w: 72 },
      { x: 1420, y: 420, w: 72 },
      { x: 2180, y: 420, w: 74 },
      { x: 2860, y: 420, w: 74 },
      { x: 3400, y: 420, w: 72 }
    ],
    stars: [
      { x: 250, y: 340, pearl: true }, { x: 490, y: 290, pearl: true }, { x: 740, y: 210, pearl: true },
      { x: 1030, y: 200, pearl: true }, { x: 1280, y: 280, pearl: true }, { x: 1620, y: 260, pearl: true },
      { x: 1920, y: 210, pearl: true }, { x: 2380, y: 210, pearl: true }, { x: 2680, y: 300, pearl: true },
      { x: 3060, y: 250, pearl: true }, { x: 3600, y: 180, pearl: true }, { x: 3880, y: 300, pearl: true }
    ],
    hearts: [{ x: 1620, y: 210 }, { x: 3060, y: 200 }],
    chests: [{ x: 1030, y: 220, reward: 'stars' }, { x: 3600, y: 200, reward: 'heart' }],
    enemies: [
      { x: 640, y: 280, minX: 520, maxX: 780, speed: 1.5, color: '#f472b6', jelly: true, baseY: 270 },
      { x: 1240, y: 220, minX: 1120, maxX: 1380, speed: 1.6, color: '#a78bfa', jelly: true, baseY: 210 },
      { x: 1880, y: 300, minX: 1740, maxX: 2020, speed: 1.7, color: '#38bdf8', jelly: true, baseY: 290 },
      { x: 2640, y: 240, minX: 2500, maxX: 2780, speed: 1.7, color: '#f472b6', jelly: true, baseY: 230 },
      { x: 3280, y: 280, minX: 3140, maxX: 3420, speed: 1.8, color: '#22d3ee', jelly: true, baseY: 270 }
    ],
    goalX: 4100
  },
  // Level 9 (8): 3D Night Carnival (handled by level3d.js)
  null,
  // Level 10 (9): Ice Palace — Final Boss: Flying Ice Dragon!
  {
    name: 'القصر الجليدي — التنين الجليدي ❄️🐉',
    skyTop: '#0c4a6e', skyBottom: '#bae6fd',
    hillColor1: '#7dd3fc', hillColor2: '#38bdf8',
    groundTop: '#e0f2fe', groundBody: '#0369a1',
    length: 1200, theme: 'ice',
    duoStart: true, isBossLevel: true, bossType: 'dragon',
    platforms: [
      { x: 0, y: GROUND_Y, w: 1200, h: 160, slippery: true }, // Slippery icy floor!
      { x: 160, y: 340, w: 170, h: 24, slippery: true },
      { x: 510, y: 265, w: 180, h: 24, slippery: true },
      { x: 870, y: 340, w: 170, h: 24, slippery: true }
    ],
    bouncers: [{ x: 75, y: GROUND_Y - 28 }, { x: 1065, y: GROUND_Y - 28 }],
    stars: [{ x: 245, y: 290 }, { x: 600, y: 215 }, { x: 955, y: 290 }],
    hearts: [{ x: 245, y: 290 }, { x: 955, y: 290 }],
    chests: [{ x: 590, y: 225, reward: 'heart' }],
    enemies: [],
    goalX: 99999
  }
];

// =========================================================
// Game State
// =========================================================
const VIEW_H = 600;
let viewW = 960;
let gameState = 'start';
let currentLevelIdx = 0;
let selectedStartLevel = 0;
let totalStars = 0;
let timeSec = 0;
let is3DMode = false;

let levelData = null;
let platforms = [];
let bouncers = [];
let bubbles = [];
let stars = [];
let hearts = [];
let chests = [];
let enemies = [];
let particles = [];
let projectiles2D = [];
let bossProjectiles = [];
let cameraX = 0;
let shootCooldown2D = 0;

// Checkpoint state
let checkpoint = null; // { x, y, reached }

// Duo Sisters & Boss State
let activeChar = 'hero'; // 'hero' (Sara) | 'aisha'
let companionJoined = false;
let aishaWaiting = null;
let leaderTrail = [];
const companion = { x: 40, y: 340, facing: 1, onGround: true, walkAnim: 0 };
let boss = null;
let toastTimer = null;

// Assist System State (Baba & Mama)
const assist = {
  babaCooldown: 0,
  babaMaxCd: 20,
  babaActive: false,
  babaTimer: 0,
  babaX: -120,
  babaY: GROUND_Y - 120,
  shockwaveR: 0,

  mamaCooldown: 0,
  mamaMaxCd: 30,
  mamaActive: false,
  mamaTimer: 0,
  mamaX: 0,
  mamaY: 0,

  shieldTimer: 0,
  slowTimer: 0,
  speedBoostTimer: 0
};

const player = {
  x: 80, y: 340, w: 52, h: 78,
  vx: 0, vy: 0, facing: 1,
  onGround: false, jumpsLeft: 2,
  hearts: 5, maxHearts: 5,
  invulnTimer: 0, walkAnim: 0, coyoteTimer: 0,
  scaleX: 1, scaleY: 1, wasOnGround: false,
  onSlippery: false
};

const keys = { left: false, right: false, up: false, down: false, jump: false, attack: false };
let jumpPressedThisFrame = false;
let attackPressedThisFrame = false;

function showToast(msg, durationMs = 4200) {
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
  showToast(activeChar === 'aisha' ? '👧 أنتِ الآن تلعبين بعائشة الصغيرة! 💖' : '✨ أنتِ الآن تلعبين بسارة الكبرى! 🪄', 2000);
}

// =========================================================
// Summon Assists: Baba (E, 20s) & Mama (R, 30s)
// =========================================================
function summonBaba() {
  if (gameState !== 'playing' || assist.babaCooldown > 0) return;
  assist.babaCooldown = assist.babaMaxCd;
  assist.babaActive = true;
  assist.babaTimer = 2.4;
  assist.babaX = Math.max(20, cameraX - 80);
  assist.babaY = GROUND_Y - 125;
  assist.shockwaveR = 10;

  sfx.baba();
  speakArabic('سأساعدكما سارة وعائشة', 'baba');
  showToast('🛡️ بابا: "سأساعدكما سارة وعائشة" ⚡', 2600);

  if (is3DMode && window.Level3D) {
    window.Level3D.triggerBabaShockwave();
  } else {
    // Defeat all enemies on screen / nearby
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.x >= cameraX - 100 && e.x <= cameraX + viewW + 140) {
        e.alive = false;
        totalStars += 2;
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, '#38bdf8', 18, 6);
      }
    }
    // Huge damage to Boss!
    if (boss && boss.alive) {
      damageBoss(5);
    }
    updateHUD();
  }
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#38bdf8', 22, 6);
  updateAssistUI();
}

function summonMama() {
  if (gameState !== 'playing' || assist.mamaCooldown > 0) return;
  assist.mamaCooldown = assist.mamaMaxCd;
  assist.mamaActive = true;
  assist.mamaTimer = 2.8;
  assist.mamaX = player.x - 50;
  assist.mamaY = player.y - 30;
  assist.shieldTimer = 5.0;
  assist.slowTimer = 5.0;

  // Heal +2 hearts!
  player.hearts = Math.min(player.maxHearts, player.hearts + 2);
  sfx.mama();
  speakArabic('سارة وعائشة أحبكما', 'mama');
  updateHUD();
  showToast('💖 ماما: "سارة وعائشة أحبكما" (+٢ قلب + درع حماية!)', 3000);
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#f472b6', 24, 5);
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#34d399', 16, 4);
  updateAssistUI();
}

function updateAssistUI() {
  // Baba HUD + Mobile
  if (assist.babaCooldown > 0) {
    const secs = Math.ceil(assist.babaCooldown);
    const pct = (assist.babaCooldown / assist.babaMaxCd) * 360;
    hudBabaBtn.classList.remove('ready');
    hudBabaBtn.classList.add('cooling');
    hudBabaCd.classList.remove('hidden');
    hudBabaCd.textContent = secs;
    hudBabaCd.style.setProperty('--cd-deg', `${pct}deg`);
    btnBaba.classList.add('cooling');
    btnBabaCd.classList.remove('hidden');
    btnBabaCd.textContent = secs;
  } else {
    hudBabaBtn.classList.add('ready');
    hudBabaBtn.classList.remove('cooling');
    hudBabaCd.classList.add('hidden');
    btnBaba.classList.remove('cooling');
    btnBabaCd.classList.add('hidden');
  }

  // Mama HUD + Mobile
  if (assist.mamaCooldown > 0) {
    const secs = Math.ceil(assist.mamaCooldown);
    const pct = (assist.mamaCooldown / assist.mamaMaxCd) * 360;
    hudMamaBtn.classList.remove('ready');
    hudMamaBtn.classList.add('cooling');
    hudMamaCd.classList.remove('hidden');
    hudMamaCd.textContent = secs;
    hudMamaCd.style.setProperty('--cd-deg', `${pct}deg`);
    btnMama.classList.add('cooling');
    btnMamaCd.classList.remove('hidden');
    btnMamaCd.textContent = secs;
  } else {
    hudMamaBtn.classList.add('ready');
    hudMamaBtn.classList.remove('cooling');
    hudMamaCd.classList.add('hidden');
    btnMama.classList.remove('cooling');
    btnMamaCd.classList.add('hidden');
  }

  // Buff status badges
  const hasShield = assist.shieldTimer > 0;
  const hasSpeed = assist.speedBoostTimer > 0;
  statusBadges.classList.toggle('hidden', !hasShield && !hasSpeed);
  badgeShield.classList.toggle('hidden', !hasShield);
  badgeSpeed.classList.toggle('hidden', !hasSpeed);
  if (hasShield) shieldTimerEl.textContent = Math.ceil(assist.shieldTimer);
  if (hasSpeed) speedTimerEl.textContent = Math.ceil(assist.speedBoostTimer);
}

// =========================================================
// Resize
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
  bossProjectiles = [];
  shootCooldown2D = 0;

  if (idx === 0) {
    player.hearts = player.maxHearts;
    totalStars = 0;
  } else {
    player.hearts = Math.max(player.hearts, 3);
  }
  persistSave(idx);

  // 3D Levels: Level 4 (idx 3) & Level 9 (idx 8)
  if (idx === 3 || idx === 8) {
    is3DMode = true;
    const isCarnival = idx === 8;
    bossHud.classList.add('hidden');
    canvas.classList.add('hidden');
    container3d.classList.remove('hidden');
    btnUp.classList.remove('hidden');
    btnDown.classList.remove('hidden');
    updateSwitchUI();
    levelNameEl.textContent = isCarnival ? 'مدينة الألعاب الليلية 3D 🎡' : 'عالم الكريستال 3D 💎';
    updateHUD();
    updateAssistUI();

    const heroFrames = getHeroFrames();
    const aishaCanvas = isCarnival ? getAishaFrames().idle : null;
    if (window.Level3D && heroFrames.idle) {
      window.Level3D.start(
        container3d,
        heroFrames,
        {
          getInput: () => {
            const inp = {
              left: keys.left,
              right: keys.right,
              up: keys.up,
              down: keys.down,
              jumpPressed: jumpPressedThisFrame,
              attackPressed: attackPressedThisFrame,
              shieldActive: assist.shieldTimer > 0,
              enemiesSlowed: assist.slowTimer > 0,
              speedBoost: assist.speedBoostTimer > 0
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
        },
        isCarnival ? 'carnival' : 'crystal',
        aishaCanvas
      );
    }
    return;
  }

  // 2D Levels
  is3DMode = false;
  if (window.Level3D) window.Level3D.stop();
  container3d.classList.add('hidden');
  canvas.classList.remove('hidden');
  btnUp.classList.add('hidden');
  btnDown.classList.add('hidden');

  const tpl = LEVELS[idx];
  levelData = tpl;

  activeChar = 'hero';
  leaderTrail = [];
  boss = null;
  bossHud.classList.add('hidden');

  if (tpl.aishaMeetX) {
    companionJoined = false;
    aishaWaiting = { x: tpl.aishaMeetX, y: GROUND_Y - 64 };
  } else if (tpl.duoStart) {
    companionJoined = true;
    aishaWaiting = null;
  } else {
    companionJoined = false;
    aishaWaiting = null;
  }

  if (tpl.isBossLevel) {
    const isDragon = tpl.bossType === 'dragon';
    boss = {
      type: tpl.bossType,
      x: 900,
      y: isDragon ? 160 : GROUND_Y - 120,
      w: isDragon ? 130 : 115,
      h: isDragon ? 100 : 120,
      vx: isDragon ? -2.8 : -2.2,
      vy: 0,
      hp: isDragon ? 30 : 20,
      maxHp: isDragon ? 30 : 20,
      shootTimer: isDragon ? 1.5 : 1.8,
      jumpTimer: 2.5,
      flashTimer: 0,
      alive: true
    };
    bossLabelEl.textContent = isDragon ? '❄️🐉 التنين الجليدي (الزعيم النهائي)' : '🐉 الوحش العملاق';
    bossHud.classList.remove('hidden');
    bossBarFill.style.width = '100%';
    showToast(
      isDragon
        ? '❄️🐉 التنين الجليدي! استخدما الهجوم الثنائي ومساعدة بابا (E) وماما (R)!'
        : '🐉 الوحش العملاق! اضرباه معاً أو اقفزا فوق رأسه!',
      4800
    );
  } else if (tpl.isUnderwater) {
    showToast('🌊 أعماق المحيط! اضغطي القفز للسباحة الناعمة واجمعي اللآلئ الذهبية!', 4200);
  } else if (tpl.theme === 'candy') {
    showToast('🍭 وادي الحلوى! احذري المثلجات الزلقة واقفزي على الجيلي النطاط!', 4200);
  }
  updateSwitchUI();

  platforms = tpl.platforms.map((p) => ({ ...p, baseX: p.x, baseY: p.y, prevX: p.x, prevY: p.y }));
  bouncers = (tpl.bouncers || []).map((b) => ({ ...b, bounceAnim: 0 }));
  bubbles = (tpl.bubbles || []).map((b) => ({ ...b, phase: Math.random() * 6 }));
  stars = (tpl.stars || []).map((s) => ({ ...s, collected: false, bob: Math.random() * 6 }));
  hearts = (tpl.hearts || []).map((h) => ({ ...h, collected: false }));
  chests = (tpl.chests || []).map((c) => ({ ...c, opened: false, w: 46, h: 38 }));
  enemies = (tpl.enemies || []).map((e) => ({ ...e, w: 42, h: 36, dir: 1, alive: true }));
  particles = [];

  checkpoint = tpl.checkpointX ? { x: tpl.checkpointX, y: GROUND_Y - 70, reached: false } : null;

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
  updateAssistUI();
}

function updateHUD() {
  heartsEl.textContent = '❤️'.repeat(Math.max(0, player.hearts)) + '🤍'.repeat(Math.max(0, player.maxHearts - player.hearts));
  starsCountEl.textContent = totalStars;
}

function spawnParticles(x, y, color, count = 12, speed = 4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (0.4 + Math.random() * 0.8) * speed;
    particles.push({
      x, y,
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
// Input Handling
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
  if (e.code === 'KeyE') {
    summonBaba();
  }
  if (e.code === 'KeyR') {
    summonMama();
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
  if (!el) return;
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
bindTouchButton('btn-jump', () => {
  if (!keys.jump) jumpPressedThisFrame = true;
  keys.jump = true;
}, () => (keys.jump = false));
bindTouchButton('btn-attack', () => {
  attackPressedThisFrame = true;
  keys.attack = true;
}, () => (keys.attack = false));
bindTouchButton('btn-switch', () => switchActiveCharacter(), () => {});
bindTouchButton('btn-baba', () => summonBaba(), () => {});
bindTouchButton('btn-mama', () => summonMama(), () => {});

hudBabaBtn.addEventListener('click', () => { hudBabaBtn.blur(); initAudio(); summonBaba(); });
hudMamaBtn.addEventListener('click', () => { hudMamaBtn.blur(); initAudio(); summonMama(); });
switchCharBtn.addEventListener('click', () => { switchCharBtn.blur(); switchActiveCharacter(); });

document.querySelectorAll('.lvl-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lvl-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedStartLevel = Number(btn.dataset.level);
  });
});

pickCartoonBtn.addEventListener('click', () => { sprites.mode = 'cartoon'; updatePickerUI(); });
pickPhotoBtn.addEventListener('click', () => { sprites.mode = 'photo'; updatePickerUI(); });

charToggleBtn.addEventListener('click', () => {
  charToggleBtn.blur();
  sprites.mode = sprites.mode === 'cartoon' ? 'photo' : 'cartoon';
  updatePickerUI();
  if (is3DMode && window.Level3D) {
    const heroFrames = getHeroFrames();
    if (heroFrames.idle) window.Level3D.updateFrames(heroFrames);
  }
});

soundBtn.addEventListener('click', () => {
  soundBtn.blur();
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
});

restartBtn.addEventListener('click', () => {
  restartBtn.blur();
  loadLevel(currentLevelIdx);
});

playBtn.addEventListener('click', () => {
  playBtn.blur();
  initAudio();
  unlockSpeech();
  startScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');
  touchControls.classList.remove('hidden');
  loadLevel(selectedStartLevel);
  gameState = 'playing';
});

continueBtn.addEventListener('click', () => {
  continueBtn.blur();
  initAudio();
  unlockSpeech();
  totalStars = saveData.bestStars;
  startScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');
  touchControls.classList.remove('hidden');
  loadLevel(saveData.unlockedLevel);
  gameState = 'playing';
});

nextLevelBtn.addEventListener('click', () => {
  nextLevelBtn.blur();
  winScreen.classList.add('hidden');
  if (currentLevelIdx + 1 < TOTAL_LEVELS) {
    loadLevel(currentLevelIdx + 1);
  } else {
    loadLevel(0);
  }
  gameState = 'playing';
});

retryBtn.addEventListener('click', () => {
  retryBtn.blur();
  gameoverScreen.classList.add('hidden');
  player.hearts = player.maxHearts;
  if (checkpoint && checkpoint.reached && !is3DMode) {
    player.x = checkpoint.x;
    player.y = checkpoint.y - player.h;
    player.vy = 0;
    companion.x = Math.max(20, checkpoint.x - 46);
    companion.y = player.y;
    updateHUD();
  } else {
    loadLevel(currentLevelIdx);
  }
  gameState = 'playing';
});

// =========================================================
// Physics & Update Loop
// =========================================================
function update(dt) {
  timeSec += dt;

  // Tick Assist Cooldowns & Buffs in BOTH 2D & 3D!
  if (gameState === 'playing') {
    const prevNeed = assist.babaCooldown > 0 || assist.mamaCooldown > 0 || assist.shieldTimer > 0 || assist.speedBoostTimer > 0;
    if (assist.babaCooldown > 0) assist.babaCooldown = Math.max(0, assist.babaCooldown - dt);
    if (assist.mamaCooldown > 0) assist.mamaCooldown = Math.max(0, assist.mamaCooldown - dt);
    if (assist.shieldTimer > 0) assist.shieldTimer = Math.max(0, assist.shieldTimer - dt);
    if (assist.slowTimer > 0) assist.slowTimer = Math.max(0, assist.slowTimer - dt);
    if (assist.speedBoostTimer > 0) assist.speedBoostTimer = Math.max(0, assist.speedBoostTimer - dt);
    if (prevNeed) updateAssistUI();
  }

  if (gameState !== 'playing' || is3DMode) return;

  // Baba Assist animation
  if (assist.babaActive) {
    assist.babaTimer -= dt;
    assist.babaX += ((player.x + 30) - assist.babaX) * 0.14;
    assist.babaY = player.y - 30;
    assist.shockwaveR += dt * 420;
    if (assist.babaTimer <= 0) {
      assist.babaActive = false;
      spawnParticles(assist.babaX + 35, assist.babaY + 55, '#ffd166', 22, 6);
    }
  }

  // Mama Assist animation
  if (assist.mamaActive) {
    assist.mamaTimer -= dt;
    assist.mamaX += ((player.x - 56) - assist.mamaX) * 0.12;
    assist.mamaY = player.y - 34 + Math.sin(timeSec * 5) * 6;
    if (assist.mamaTimer <= 0) {
      assist.mamaActive = false;
      spawnParticles(assist.mamaX + 32, assist.mamaY + 55, '#f472b6', 22, 5);
    }
  }

  // Shooting (with Team Combo Rainbow Beam when Sara & Aisha are close!)
  if (shootCooldown2D > 0) shootCooldown2D -= dt;
  if (attackPressedThisFrame && shootCooldown2D <= 0) {
    shootCooldown2D = 0.26;
    const isTeamCombo =
      companionJoined && Math.hypot(player.x - companion.x, player.y - companion.y) < 115;

    const px = player.x + (player.facing > 0 ? player.w + 8 : -8);
    const py = player.y + player.h * 0.45;
    if (isTeamCombo) {
      sfx.combo();
      projectiles2D.push({ x: px, y: py, vx: player.facing * 14, life: 1.7, type: 'rainbow', damage: 2 });
      spawnParticles(px, py, '#ff6b9d', 8, 4);
      spawnParticles(px, py, '#38bdf8', 8, 4);
      spawnParticles(px, py, '#ffd166', 8, 4);
    } else {
      sfx.magic();
      projectiles2D.push({
        x: px, y: py, vx: player.facing * 12, life: 1.5,
        type: activeChar === 'aisha' ? 'heart' : 'star',
        damage: 1
      });
      spawnParticles(px, py, activeChar === 'aisha' ? '#ff4d6d' : '#ffd166', 8, 3);
    }
  }
  attackPressedThisFrame = false;

  // Moving platforms
  for (const p of platforms) {
    p.prevX = p.x;
    p.prevY = p.y;
    if (p.moveX) p.x = p.baseX + Math.sin(timeSec * p.speed) * p.moveX;
    if (p.moveY) p.y = p.baseY + Math.sin(timeSec * p.speed) * p.moveY;
  }

  // Horizontal Movement (with slippery candy/ice & speed boost!)
  const baseSpeed = activeChar === 'aisha' ? 6.0 : 5.4;
  const moveSpeed = baseSpeed * (assist.speedBoostTimer > 0 ? 1.45 : 1.0);
  const friction = player.onSlippery && player.onGround ? 0.94 : 0.75;

  if (keys.left) {
    player.vx = player.onSlippery ? Math.max(-moveSpeed * 1.15, player.vx - 0.55) : -moveSpeed;
    player.facing = -1;
    player.walkAnim += dt * 12;
  } else if (keys.right) {
    player.vx = player.onSlippery ? Math.min(moveSpeed * 1.15, player.vx + 0.55) : moveSpeed;
    player.facing = 1;
    player.walkAnim += dt * 12;
  } else {
    player.vx *= friction;
    if (Math.abs(player.vx) < 0.2) player.vx = 0;
  }

  const underwater = Boolean(levelData.isUnderwater);

  if (player.onGround) {
    player.coyoteTimer = 0.12;
    player.jumpsLeft = 2;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Jump / Underwater Swim
  if (jumpPressedThisFrame) {
    if (underwater) {
      player.vy = -7.6;
      player.onGround = false;
      sfx.swim();
      spawnParticles(player.x + player.w / 2, player.y + player.h, '#bae6fd', 5, 2);
    } else if (player.coyoteTimer > 0) {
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

  player.scaleX += (1 - player.scaleX) * 0.18;
  player.scaleY += (1 - player.scaleY) * 0.18;

  // Gravity (very light when underwater!)
  player.vy += underwater ? 0.2 : 0.58;
  if (player.vy > (underwater ? 4.8 : 15)) player.vy = underwater ? 4.8 : 15;

  // Rising air bubbles lift player up in Ocean level!
  for (const b of bubbles) {
    if (Math.abs(player.x + player.w / 2 - b.x) < b.w / 2 + 12 && player.y + player.h > 80) {
      player.vy = Math.max(-7.5, player.vy - 0.55);
    }
  }

  player.x += player.vx;
  if (player.x < 10) player.x = 10;
  if (player.x > levelData.length - player.w) player.x = levelData.length - player.w;

  // Platform collisions
  const prevBottom = player.y + player.h;
  player.y += player.vy;
  if (underwater && player.y < 20) { player.y = 20; player.vy = 0; }
  player.wasOnGround = player.onGround;
  player.onGround = false;
  player.onSlippery = false;

  for (const p of platforms) {
    const withinX = player.x + player.w - 10 > p.x && player.x + 10 < p.x + p.w;
    if (withinX && player.vy >= 0 && prevBottom <= p.prevY + 14 && player.y + player.h >= p.y) {
      if (p.kind === 'jelly') {
        player.y = p.y - player.h;
        player.vy = -17.0;
        player.onGround = false;
        player.jumpsLeft = 1;
        sfx.bounce();
        spawnParticles(player.x + player.w / 2, p.y, '#f472b6', 12, 4);
      } else {
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
        player.onSlippery = Boolean(p.slippery);
        if (!player.wasOnGround) {
          player.scaleX = 1.18;
          player.scaleY = 0.84;
        }
        player.x += p.x - p.prevX;
      }
    }
  }

  // Bouncers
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

  // Checkpoint activation
  if (checkpoint && !checkpoint.reached && Math.abs(player.x - checkpoint.x) < 60) {
    checkpoint.reached = true;
    sfx.checkpoint();
    spawnParticles(checkpoint.x, checkpoint.y, '#ffd166', 24, 5);
    showToast('🦋 تم حفظ موقعك في منتصف المرحلة!', 2600);
  }

  // Stars / Golden Pearls
  for (const s of stars) {
    if (s.collected) continue;
    if (Math.hypot(player.x + player.w / 2 - s.x, player.y + player.h / 2 - s.y) < 42) {
      s.collected = true;
      totalStars += s.pearl ? 3 : 1;
      updateHUD();
      sfx.star();
      spawnParticles(s.x, s.y, s.pearl ? '#fef08a' : '#ffd166', 12, 4);
    }
  }

  // Hearts
  for (const h of hearts) {
    if (h.collected) continue;
    if (Math.hypot(player.x + player.w / 2 - h.x, player.y + player.h / 2 - h.y) < 42) {
      h.collected = true;
      if (player.hearts < player.maxHearts) player.hearts++;
      updateHUD();
      sfx.heart();
      spawnParticles(h.x, h.y, '#ff4d6d', 14, 4.5);
    }
  }

  // Enemies (slowed when Mama's aura is active!)
  const slowMult = assist.slowTimer > 0 ? 0.45 : 1.0;
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  for (const e of enemies) {
    if (!e.alive) continue;
    e.x += e.speed * e.dir * slowMult;
    if (e.x < e.minX) e.dir = 1;
    if (e.x > e.maxX) e.dir = -1;
    if (e.jelly) e.y = e.baseY + Math.sin(timeSec * 3 + e.x * 0.03) * 28;

    const overlap =
      player.x + player.w - 8 > e.x &&
      player.x + 8 < e.x + e.w &&
      player.y + player.h > e.y &&
      player.y < e.y + e.h;

    if (overlap) {
      if (player.vy > 0 && player.y + player.h - player.vy <= e.y + 18) {
        e.alive = false;
        player.vy = -10.5;
        totalStars += 2;
        updateHUD();
        sfx.stomp();
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 16, 5);
      } else if (player.invulnTimer <= 0 && assist.shieldTimer <= 0) {
        hurtPlayer();
      }
    }
  }

  // Fall rescue (respawn at checkpoint if reached!)
  if (player.y > VIEW_H + 100) {
    hurtPlayer();
    if (gameState === 'playing') {
      if (checkpoint && checkpoint.reached) {
        player.x = checkpoint.x;
        player.y = checkpoint.y - player.h;
      } else {
        const safe = platforms.find((p) => p.x <= player.x && p.x + p.w >= player.x - 250) || platforms[0];
        player.x = Math.max(40, safe.x + 40);
        player.y = safe.y - player.h - 20;
      }
      player.vy = 0;
    }
  }

  // Goal check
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
      showToast('🎉 وجدتِ أختك الصغيرة عائشة! اضغطي Q للتبديل أو اقتربا معاً لهجوم قوس قزح!', 5500);
    }
  }

  // Companion follows behind leader
  if (companionJoined) {
    leaderTrail.push({
      x: player.x, y: player.y, facing: player.facing,
      onGround: player.onGround, walkAnim: player.walkAnim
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

  // Boss Battle Logic (Levels 6 & 10)
  if (boss && boss.alive) {
    if (boss.flashTimer > 0) boss.flashTimer -= dt;
    const bossSlow = assist.slowTimer > 0 ? 0.5 : 1.0;
    boss.x += boss.vx * bossSlow;
    if (boss.x < 100) boss.vx = Math.abs(boss.vx);
    if (boss.x + boss.w > levelData.length - 120) boss.vx = -Math.abs(boss.vx);

    if (boss.type === 'dragon') {
      // Flying Ice Dragon sine wave!
      boss.y = 145 + Math.sin(timeSec * 2.1 * bossSlow) * 85;
      boss.shootTimer -= dt;
      if (boss.shootTimer <= 0) {
        boss.shootTimer = 1.65;
        const dx = (player.x + player.w / 2) - (boss.x + boss.w / 2);
        const dy = (player.y + player.h / 2) - (boss.y + boss.h / 2);
        const mag = Math.max(1, Math.hypot(dx, dy));
        bossProjectiles.push({
          x: boss.x + boss.w / 2,
          y: boss.y + boss.h * 0.65,
          vx: (dx / mag) * 6.0 * bossSlow,
          vy: (dy / mag) * 6.0 * bossSlow,
          ice: true,
          life: 4.0
        });
      }
    } else {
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
          vx: dir * 5.2 * bossSlow,
          vy: 0,
          life: 3.5
        });
      }
    }

    const bOverlap =
      player.x + player.w - 8 > boss.x &&
      player.x + 8 < boss.x + boss.w &&
      player.y + player.h > boss.y &&
      player.y < boss.y + boss.h;
    if (bOverlap) {
      if (player.vy > 0 && player.y + player.h - player.vy <= boss.y + 34) {
        player.vy = -13;
        damageBoss(2);
      } else if (player.invulnTimer <= 0 && assist.shieldTimer <= 0) {
        hurtPlayer();
      }
    }

    for (let i = bossProjectiles.length - 1; i >= 0; i--) {
      const bp = bossProjectiles[i];
      bp.x += bp.vx;
      bp.y += bp.vy || 0;
      bp.life -= dt;
      if (
        player.invulnTimer <= 0 &&
        assist.shieldTimer <= 0 &&
        Math.hypot(bp.x - (player.x + player.w / 2), bp.y - (player.y + player.h / 2)) < 32
      ) {
        hurtPlayer();
        bossProjectiles.splice(i, 1);
        continue;
      }
      if (bp.life <= 0) bossProjectiles.splice(i, 1);
    }
  }

  // Update 2D Magic Projectiles (Hits enemies, Boss & Secret Chests!)
  for (let i = projectiles2D.length - 1; i >= 0; i--) {
    const pr = projectiles2D[i];
    pr.x += pr.vx;
    pr.life -= dt;
    let hit = false;
    const hitRadius = pr.type === 'rainbow' ? 46 : 34;

    // Secret Treasure Chests
    for (const c of chests) {
      if (c.opened) continue;
      if (Math.hypot(pr.x - (c.x + c.w / 2), pr.y - (c.y + c.h / 2)) < 38) {
        c.opened = true;
        hit = true;
        sfx.chest();
        spawnParticles(c.x + c.w / 2, c.y, '#ffd166', 22, 5.5);
        if (c.reward === 'heart') {
          player.hearts = Math.min(player.maxHearts, player.hearts + 1);
          showToast('🎁 صندوق كنز! حصلتِ على قلب إضافي! ❤️', 2500);
        } else if (c.reward === 'speed') {
          assist.speedBoostTimer = 6.0;
          showToast('🎁 صندوق كنز! سرعة خارقة لمدة 6 ثوانٍ! ⚡', 2500);
        } else {
          totalStars += 5;
          showToast('🎁 صندوق كنز! +5 نجوم ذهبية! ⭐', 2500);
        }
        updateHUD();
        updateAssistUI();
        break;
      }
    }

    if (!hit) {
      for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.hypot(pr.x - (e.x + e.w / 2), pr.y - (e.y + e.h / 2)) < hitRadius) {
          e.alive = false;
          hit = true;
          totalStars += 2;
          updateHUD();
          sfx.stomp();
          spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 18, 5);
          break;
        }
      }
    }

    if (!hit && boss && boss.alive) {
      if (pr.x > boss.x && pr.x < boss.x + boss.w && pr.y > boss.y && pr.y < boss.y + boss.h) {
        hit = true;
        damageBoss(pr.damage || 1);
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
  if (assist.shieldTimer > 0) return;
  player.hearts--;
  player.invulnTimer = 1.6;
  player.vy = -8;
  updateHUD();
  sfx.hurt();
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ff4d6d', 12, 4);

  if (player.hearts <= 0) {
    gameState = 'gameover';
    document.getElementById('gameover-msg').textContent =
      checkpoint && checkpoint.reached && !is3DMode
        ? 'ستعودان إلى علم الحفظ في منتصف المرحلة!'
        : 'حاولتا بشجاعة، جربا مرة أخرى!';
    gameoverScreen.classList.remove('hidden');
  }
}

function damageBoss(amount) {
  if (!boss || !boss.alive) return;
  boss.hp = Math.max(0, boss.hp - amount);
  boss.flashTimer = 0.25;
  bossBarFill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
  sfx.stomp();
  spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, boss.type === 'dragon' ? '#7dd3fc' : '#ffd166', 18, 5);
  if (boss.hp <= 0) {
    boss.alive = false;
    bossHud.classList.add('hidden');
    totalStars += boss.type === 'dragon' ? 50 : 25;
    updateHUD();
    spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, '#ff6b9d', 40, 8);
    spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, '#38bdf8', 40, 8);
    setTimeout(() => winLevel(), 650);
  }
}

function winLevel() {
  gameState = 'win';
  sfx.win();
  persistSave(Math.min(TOTAL_LEVELS - 1, currentLevelIdx + 1));
  const isFinal = currentLevelIdx === TOTAL_LEVELS - 1;
  document.getElementById('win-emoji').textContent = isFinal ? '👑👨‍👩‍👧‍👧' : '🎉';
  document.getElementById('win-title').textContent = isFinal
    ? 'مبروك! هزمت العائلة التنين الجليدي! 👑❄️'
    : 'أحسنتما يا سارة وعائشة! 🌟';
  document.getElementById('win-subtitle').textContent = isFinal
    ? 'أنهيتما كل المراحل العشرة بنجاح بمساعدة بابا وماما!'
    : `لقد أكملتِ المرحلة ${currentLevelIdx + 1} بنجاح!`;
  document.getElementById('win-stars').textContent = totalStars;
  nextLevelBtn.textContent = isFinal ? 'العب من البداية 🔄' : 'المرحلة التالية ➡️';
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

  const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  skyGrad.addColorStop(0, lvl.skyTop);
  skyGrad.addColorStop(1, lvl.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, VIEW_H);

  if (lvl.theme === 'clouds') {
    drawRainbow(viewW * 0.7 - cameraX * 0.05, 360);
  } else if (lvl.theme === 'ocean') {
    // Soft sunbeams underwater
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 220 - cameraX * 0.15) % (viewW + 200) + viewW + 200) % (viewW + 200) - 100;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 70, 0);
      ctx.lineTo(bx + 180, VIEW_H);
      ctx.lineTo(bx - 20, VIEW_H);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = lvl.theme === 'ice' ? '#e0f2fe' : lvl.theme === 'oasis' ? '#ffeb3b' : '#fff59d';
    ctx.beginPath();
    ctx.arc(viewW - 120, 90, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  if (lvl.theme !== 'ocean') {
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (let i = 0; i < 8; i++) {
      const cx = ((i * 280 - cameraX * 0.2) % (viewW + 300) + viewW + 300) % (viewW + 300) - 150;
      const cy = 70 + (i % 3) * 45;
      drawCloud(cx, cy, 34 + (i % 2) * 10);
    }
  }

  drawHills(lvl.hillColor2, 0.25, 380, 90);
  drawHills(lvl.hillColor1, 0.45, 430, 70);

  ctx.save();
  ctx.translate(-cameraX, 0);

  // Rising air bubbles (Ocean Level)
  for (const b of bubbles) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.fillRect(b.x - b.w / 2, 40, b.w, GROUND_Y - 40);
    for (let k = 0; k < 5; k++) {
      const by = GROUND_Y - ((timeSec * 90 + k * 85 + b.phase * 40) % (GROUND_Y - 60));
      const bx = b.x + Math.sin(timeSec * 3 + k) * 14;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 7 + (k % 3) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  for (const p of platforms) drawPlatform(p, lvl);
  for (const b of bouncers) drawBouncer(b);

  if (checkpoint) drawCheckpoint(checkpoint);
  if (lvl.goalX < 90000) drawGoal(lvl.goalX, GROUND_Y, lvl.theme);

  for (const c of chests) drawChest(c);

  for (const s of stars) {
    if (s.collected) continue;
    const by = s.y + Math.sin(timeSec * 4 + s.bob) * 6;
    if (s.pearl) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, by, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      drawStar(s.x, by, 16, '#ffd166', '#ff9f1c');
    }
  }

  for (const h of hearts) {
    if (h.collected) continue;
    const by = h.y + Math.sin(timeSec * 3.5) * 6;
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❤️', h.x, by);
  }

  for (const e of enemies) {
    if (!e.alive) continue;
    if (e.jelly) drawJellyfish(e);
    else drawSlime(e);
  }

  if (aishaWaiting && !companionJoined) drawWaitingAisha(aishaWaiting.x, aishaWaiting.y);

  if (boss && boss.alive) {
    if (boss.type === 'dragon') drawIceDragon(boss);
    else drawBoss(boss);
  }

  for (const bp of bossProjectiles) {
    ctx.fillStyle = bp.ice ? '#38bdf8' : '#c026d3';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, bp.ice ? 12 : 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bp.ice ? '#e0f2fe' : '#f5d0fe';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (companionJoined) {
    drawSister(activeChar === 'hero' ? 'aisha' : 'hero', companion.x, companion.y, companion.facing, companion.onGround, companion.walkAnim, 1, 1, false);
  }
  drawPlayer();

  // Summoned Baba + Shockwave + Speech Bubble
  if (assist.babaActive) {
    drawAssistCharacter(
      sprites.baba, assist.babaX, assist.babaY,
      'سأساعدكما سارة وعائشة', '#38bdf8', '#0284c7', '🛡️'
    );
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(assist.babaX + 35, assist.babaY + 60, assist.shockwaveR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Summoned Mama + Aura + Speech Bubble
  if (assist.mamaActive) {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
    ctx.beginPath();
    ctx.arc(assist.mamaX + 32, assist.mamaY + 55, 70 + Math.sin(timeSec * 8) * 8, 0, Math.PI * 2);
    ctx.fill();
    drawAssistCharacter(
      sprites.mama, assist.mamaX, assist.mamaY,
      'سارة وعائشة أحبكما', '#f472b6', '#be185d', '💖'
    );
  }

  // Magic Projectiles
  for (const pr of projectiles2D) {
    if (pr.type === 'rainbow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      drawStar(pr.x + 8, pr.y, 13, '#38bdf8', '#ffd166');
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💖', pr.x - 10, pr.y);
    } else if (pr.type === 'heart') {
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💖', pr.x, pr.y);
    } else {
      drawStar(pr.x, pr.y, 13, '#38bdf8', '#ffffff');
    }
  }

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

function drawAssistCharacter(sprite, x, y, text, borderColor, textColor, fallbackEmoji) {
  ctx.save();
  ctx.translate(x + 34, y + 112);
  if (sprite) {
    const aspect = sprite.width / sprite.height;
    const drawH = 112;
    const drawW = drawH * aspect;
    ctx.drawImage(sprite, -drawW / 2, -drawH, drawW, drawH);
  } else {
    ctx.font = '56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fallbackEmoji, 0, -40);
  }

  // Clear Speech Bubble
  ctx.font = 'bold 17px Cairo, sans-serif';
  const tw = ctx.measureText(text).width;
  const bw = tw + 28;
  const bh = 38;
  const by = -160;

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-bw / 2, by, bw, bh, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, by + bh / 2);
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
  let body = lvl.groundBody;
  let top = lvl.groundTop;
  if (p.kind === 'jelly') { body = '#f472b6'; top = '#fbcfe8'; }
  else if (p.kind === 'biscuit') { body = '#d97706'; top = '#fde68a'; }
  else if (p.slippery && lvl.theme === 'candy') { body = '#78350f'; top = '#fef9c3'; }

  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();

  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, Math.min(20, p.h), [14, 14, 6, 6]);
  ctx.fill();

  if (p.kind === 'jelly') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 12px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('جيلي نطاط ⬆', p.x + p.w / 2, p.y + 16);
  }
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

function drawCheckpoint(cp) {
  ctx.save();
  ctx.translate(cp.x, GROUND_Y);
  ctx.fillStyle = cp.reached ? '#ffd166' : '#cbd5e1';
  ctx.fillRect(-3, -72, 6, 72);
  ctx.font = '32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cp.reached ? '🦋' : '🏳️', 0, -78 + Math.sin(timeSec * 5) * 4);
  ctx.restore();
}

function drawChest(c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = c.opened ? '#a16207' : '#b45309';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(0, 0, c.w, c.h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = c.opened ? '#fef08a' : '#ffd166';
  ctx.fillRect(c.w / 2 - 5, c.h / 2 - 5, 10, 10);
  if (!c.opened) {
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨', c.w / 2, -6 + Math.sin(timeSec * 5) * 3);
  }
  ctx.restore();
}

function drawBouncer(b) {
  const squash = 1 + b.bounceAnim * 0.3;
  ctx.save();
  ctx.translate(b.x + 22, b.y + 28);
  ctx.scale(squash, 1 / squash);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(-8, -16, 16, 16);
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.arc(0, -14, 22, Math.PI, 0);
  ctx.fill();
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

function drawJellyfish(e) {
  ctx.save();
  ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
  ctx.fillStyle = e.color;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.arc(0, 0, 20, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = e.color;
  ctx.lineWidth = 3;
  for (let i = -12; i <= 12; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + Math.sin(timeSec * 6 + i) * 5, 20);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-6, -6, 4, 0, Math.PI * 2);
  ctx.arc(6, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoal(x, groundY, theme) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = theme === 'ocean' ? '#0ea5e9' : theme === 'candy' ? '#ec4899' : '#8b5cf6';
  ctx.fillRect(-35, -120, 70, 120);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(-45, -120);
  ctx.lineTo(0, -175);
  ctx.lineTo(45, -120);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, -35, 22, Math.PI, 0);
  ctx.lineTo(22, 0);
  ctx.lineTo(-22, 0);
  ctx.closePath();
  ctx.fill();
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

function drawIceDragon(b) {
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  const flap = Math.sin(timeSec * 9) * 18;
  // Ice Wings
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.lineTo(-75, -55 + flap);
  ctx.lineTo(-40, 15);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -10);
  ctx.lineTo(75, -55 + flap);
  ctx.lineTo(40, 15);
  ctx.closePath();
  ctx.fill();
  // Dragon Body
  ctx.fillStyle = b.flashTimer > 0 ? '#ffffff' : '#0284c7';
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crown / Ice Horns
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.moveTo(-26, -34);
  ctx.lineTo(-14, -64);
  ctx.lineTo(-2, -36);
  ctx.lineTo(14, -64);
  ctx.lineTo(26, -34);
  ctx.closePath();
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-18, -8, 11, 0, Math.PI * 2);
  ctx.arc(18, -8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c4a6e';
  ctx.beginPath();
  ctx.arc(-18, -8, 5, 0, Math.PI * 2);
  ctx.arc(18, -8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSister(who, x, y, facing, onGround, walkAnim, scaleX, scaleY, isLeader) {
  const frames = who === 'aisha' ? getAishaFrames() : getHeroFrames();
  const isMoving = Math.abs(player.vx) > 0.5 && onGround;

  let sprite = frames.idle;
  if (!onGround) sprite = frames.jump;
  else if (isMoving) {
    const step = Math.floor(walkAnim * 0.9) % 4;
    sprite = step === 0 ? frames.run1 : step === 2 ? frames.run2 : frames.idle;
  }

  const cx = x + player.w / 2;
  const cy = y + player.h;

  ctx.save();
  ctx.translate(cx, cy);

  // Mama's protective glowing shield bubble around active player
  if (isLeader && assist.shieldTimer > 0) {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.24)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -40, 50 + Math.sin(timeSec * 8) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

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
  drawSister(activeChar, player.x, player.y, player.facing, player.onGround, player.walkAnim, player.scaleX, player.scaleY, true);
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

loadSaveData();
loadSprites();
loadLevel(0);
requestAnimationFrame(loop);
