import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { loadGameAssets, type GameAssets } from './assets';
import { loadSavedLang, saveLang, t, type Lang } from './i18n';
import { InputManager } from './input';

const hadController = Boolean(navigator.serviceWorker?.controller);
registerSW({ immediate: true });
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  if (hadController) window.location.reload();
});

const SPACE_BG = '#11053b';
const MAX_HEARTS = 3;
const BEST_SCORE_KEY = 'rock_blast_best';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const input = new InputManager(canvas);

// DOM UI elements
const hudLeft = document.getElementById('hud-left')!;
const heartsEl = document.getElementById('hearts')!;
const hudScore = document.getElementById('hud-score')!;
const scoreLabel = document.getElementById('score-label')!;
const scoreValue = document.getElementById('score-value')!;
const pauseBtn = document.getElementById('pause-btn') as HTMLButtonElement;
const langToggle = document.getElementById('lang-toggle') as HTMLButtonElement;
const titleOverlay = document.getElementById('title-overlay')!;
const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
const startBtnJa = document.getElementById('start-btn-ja')!;
const startBtnEn = document.getElementById('start-btn-en')!;
const controlsHint = document.getElementById('controls-hint')!;
const titleBest = document.getElementById('title-best')!;
const pauseOverlay = document.getElementById('pause-overlay')!;
const pauseTitle = document.getElementById('pause-title')!;
const resumeBtn = document.getElementById('resume-btn') as HTMLButtonElement;
const pauseRestartBtn = document.getElementById('pause-restart-btn') as HTMLButtonElement;
const pauseTitleBtn = document.getElementById('pause-title-btn') as HTMLButtonElement;
const gameoverOverlay = document.getElementById('gameover-overlay')!;
const gameoverTitle = document.getElementById('gameover-title')!;
const newBestBadge = document.getElementById('new-best-badge')!;
const goScoreLabel = document.getElementById('go-score-label')!;
const goScoreValue = document.getElementById('go-score-value')!;
const goBestLabel = document.getElementById('go-best-label')!;
const goBestValue = document.getElementById('go-best-value')!;
const replayBtn = document.getElementById('replay-btn') as HTMLButtonElement;
const titleBtn = document.getElementById('title-btn') as HTMLButtonElement;
const gamepadToast = document.getElementById('gamepad-toast')!;

type GameMode = 'title' | 'playing' | 'paused' | 'dying' | 'gameover';

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
  warm: boolean;
  twinklePhase: number;
}

interface Laser {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  variant: number;
  hp: 1 | 2;
  flashTimer: number;
  popScale: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'shard' | 'ember' | 'spark';
  angle: number;
  spin: number;
  drag: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ScorePop {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
}

interface TitleRock {
  nx: number;
  ny: number;
  size: number;
  variant: number;
  phase: number;
  angle: number;
  spin: number;
}

let width = window.innerWidth;
let height = window.innerHeight;
let assets: GameAssets | null = null;
let lang: Lang = loadSavedLang();
let mode: GameMode = 'title';
let elapsed = 0;

let score = 0;
let bestScore = loadBestScore();
let isNewBest = false;
let hearts = MAX_HEARTS;
let spawnTimer = 0;
let playElapsed = 0;
let dyingTimer = 0;
let shakeTime = 0;
let shakeIntensity = 0;

const stars: Star[] = [];
const lasers: Laser[] = [];
const rocks: Rock[] = [];
const particles: Particle[] = [];
const shockwaves: Shockwave[] = [];
const scorePops: ScorePop[] = [];

// Decorative rock positions inspired by her start page drawing
const titleRocks: TitleRock[] = [
  { nx: 0.14, ny: 0.24, size: 108, variant: 0, phase: 0.0, angle: 0.05, spin: 0.12 },
  { nx: 0.85, ny: 0.26, size: 96, variant: 1, phase: 1.4, angle: -0.1, spin: -0.1 },
  { nx: 0.12, ny: 0.56, size: 68, variant: 2, phase: 2.3, angle: 0.2, spin: 0.16 },
  { nx: 0.24, ny: 0.48, size: 62, variant: 3, phase: 3.1, angle: -0.15, spin: -0.14 },
  { nx: 0.91, ny: 0.56, size: 92, variant: 1, phase: 4.2, angle: 0.08, spin: 0.09 },
  { nx: 0.16, ny: 0.84, size: 78, variant: 0, phase: 5.0, angle: -0.2, spin: -0.11 },
  { nx: 0.5, ny: 0.86, size: 120, variant: 4, phase: 1.9, angle: 0.03, spin: 0.08 },
  { nx: 0.74, ny: 0.8, size: 84, variant: 3, phase: 2.8, angle: -0.12, spin: -0.12 },
  { nx: 0.91, ny: 0.78, size: 54, variant: 2, phase: 3.9, angle: 0.14, spin: 0.18 },
];

const ship = {
  x: width * 0.78,
  y: height * 0.5,
  angle: Math.PI, // Start facing left like her gameplay concept art
  speed: 380,
  cooldown: 0,
  moving: false,
  invincibleTimer: 0,
  muzzleFlash: 0,
  visible: true,
};

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(value: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(value));
  } catch {
    // Ignore storage errors
  }
}

function getShipDrawSize(): number {
  return Math.max(46, Math.min(58, Math.min(width, height) * 0.08));
}

function getShipHitRadius(): number {
  return getShipDrawSize() * 0.34;
}

function renderHearts(): void {
  heartsEl.innerHTML = '';
  for (let i = 0; i < MAX_HEARTS; i++) {
    const filled = i < hearts;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', filled ? 'heart-icon' : 'heart-icon lost');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
    );
    path.setAttribute('fill', filled ? '#ff4769' : 'none');
    path.setAttribute('stroke', filled ? '#ffd6df' : '#94a3b8');
    path.setAttribute('stroke-width', '1.8');
    svg.appendChild(path);
    heartsEl.appendChild(svg);
  }
}

function applyLanguage(): void {
  const strings = t(lang);
  document.documentElement.lang = lang;
  document.title = lang === 'ja' ? `${strings.title} | Rock Blast` : 'Rock Blast';

  scoreLabel.textContent = strings.score;
  pauseBtn.setAttribute('aria-label', strings.pause);
  controlsHint.textContent = strings.controlsHint;
  pauseTitle.textContent = strings.paused;
  resumeBtn.textContent = strings.resume;
  pauseRestartBtn.textContent = strings.restart;
  pauseTitleBtn.textContent = strings.toTitle;
  gameoverTitle.textContent = strings.gameOver;
  newBestBadge.textContent = strings.newBest;
  goScoreLabel.textContent = strings.score;
  goBestLabel.textContent = strings.best;
  replayBtn.textContent = strings.playAgain;
  titleBtn.textContent = strings.toTitle;

  startBtnJa.classList.toggle('hidden', lang !== 'ja');
  startBtnEn.classList.toggle('hidden', lang !== 'en');

  langToggle.querySelectorAll('span[data-lang]').forEach((el) => {
    el.classList.toggle('active', el.getAttribute('data-lang') === lang);
  });

  if (bestScore > 0) {
    titleBest.textContent = `${strings.best}: ${bestScore}`;
    titleBest.classList.remove('hidden');
  } else {
    titleBest.classList.add('hidden');
  }
}

function syncModeUI(): void {
  const inGame = mode === 'playing' || mode === 'paused' || mode === 'dying';
  hudLeft.classList.toggle('hidden', !inGame);
  hudScore.classList.toggle('hidden', !inGame);
  pauseBtn.classList.toggle('hidden', mode !== 'playing');
  titleOverlay.classList.toggle('hidden', mode !== 'title');
  pauseOverlay.classList.toggle('hidden', mode !== 'paused');
  gameoverOverlay.classList.toggle('hidden', mode !== 'gameover');

  if (mode === 'gameover') {
    goScoreValue.textContent = String(score);
    goBestValue.textContent = String(bestScore);
    newBestBadge.classList.toggle('hidden', !isNewBest);
  }
  applyLanguage();
}

function pauseGame(): void {
  if (mode !== 'playing') return;
  input.resetTouch();
  mode = 'paused';
  syncModeUI();
}

function resumeGame(): void {
  if (mode !== 'paused') return;
  input.resetTouch();
  mode = 'playing';
  syncModeUI();
}

function startGame(): void {
  input.resetTouch();
  mode = 'playing';
  score = 0;
  isNewBest = false;
  hearts = MAX_HEARTS;
  playElapsed = 0;
  spawnTimer = 0.25;
  shakeTime = 0;
  lasers.length = 0;
  rocks.length = 0;
  particles.length = 0;
  shockwaves.length = 0;
  scorePops.length = 0;

  ship.x = width * 0.78;
  ship.y = height * 0.5;
  ship.angle = Math.PI;
  ship.cooldown = 0;
  ship.moving = false;
  ship.invincibleTimer = 0.6;
  ship.muzzleFlash = 0;
  ship.visible = true;

  scoreValue.textContent = '0';
  renderHearts();
  syncModeUI();

  // Spawn 3 starter rocks on the left half so action begins right away (like IMG_3143)
  for (let i = 0; i < 3; i++) {
    spawnRock(true);
  }
}

function showTitle(): void {
  input.resetTouch();
  mode = 'title';
  lasers.length = 0;
  rocks.length = 0;
  particles.length = 0;
  shockwaves.length = 0;
  scorePops.length = 0;
  syncModeUI();
}

langToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  lang = lang === 'ja' ? 'en' : 'ja';
  saveLang(lang);
  applyLanguage();
});

pauseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  pauseGame();
});

resumeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resumeGame();
});

pauseRestartBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  startGame();
});

pauseTitleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  showTitle();
});

startBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  startGame();
});

replayBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  startGame();
});

titleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  showTitle();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing') {
    pauseGame();
  }
});

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ship.x = Math.min(Math.max(ship.x, 30), width - 30);
  ship.y = Math.min(Math.max(ship.y, 30), height - 30);
}

function initStars(): void {
  stars.length = 0;
  for (let i = 0; i < 105; i++) {
    const layer = i % 3; // 0 = far, 1 = mid, 2 = near
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: layer === 2 ? 1.8 + Math.random() * 1.4 : layer === 1 ? 1.3 + Math.random() * 1.0 : 0.9 + Math.random() * 0.7,
      speed: layer === 2 ? 75 + Math.random() * 45 : layer === 1 ? 40 + Math.random() * 28 : 18 + Math.random() * 16,
      alpha: layer === 2 ? 0.65 + Math.random() * 0.3 : 0.3 + Math.random() * 0.4,
      warm: i % 3 === 0, // Subtle warm-dot stars inspired by IMG_3143
      twinklePhase: Math.random() * Math.PI * 2,
    });
  }
}

function triggerShake(duration: number, intensity: number): void {
  shakeTime = Math.max(shakeTime, duration);
  shakeIntensity = Math.max(shakeIntensity, intensity);
}

function spawnRock(initialLeftWave = false): void {
  const radius = 26 + Math.random() * 20; // 52..92px visual rocks
  const speedScale = 1 + Math.min(0.65, playElapsed / 140);
  const baseSpeed = (68 + Math.random() * 68) * speedScale;
  const margin = radius + 24;

  const x = initialLeftWave
    ? -margin * 0.3 + Math.random() * (width * 0.22)
    : -margin;

  // Pick a Y inside the playfield, avoiding spawning directly in front of the ship if she's near the left edge
  let y = 76 + Math.random() * Math.max(100, height - 152);
  if (ship.x < width * 0.32) {
    for (let tries = 0; tries < 6; tries++) {
      if (Math.abs(y - ship.y) >= 120) break;
      y = 76 + Math.random() * Math.max(100, height - 152);
    }
  }

  // Always drift from left to right with a gentle organic vertical drift
  const driftAngle = (Math.random() - 0.5) * 0.34;
  const vx = Math.cos(driftAngle) * baseSpeed;
  const vy = Math.sin(driftAngle) * baseSpeed;

  // Keep a safety distance if ship is parked right at the left border
  if (Math.hypot(x - ship.x, y - ship.y) < 150) {
    return;
  }

  rocks.push({
    x,
    y,
    vx,
    vy,
    radius,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 1.1,
    variant: Math.floor(Math.random() * 5),
    hp: 2,
    flashTimer: 0,
    popScale: 1,
  });
}

function spawnHitSparks(x: number, y: number): void {
  const colors = ['#ff6b6b', '#ffdf5e', '#e93342', '#cbd5e1'];
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 70 + Math.random() * 170;
    const maxLife = 0.25 + Math.random() * 0.22;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: 2.5 + Math.random() * 3.5,
      color: colors[i % colors.length],
      alpha: 1,
      life: maxLife,
      maxLife,
      kind: i % 2 === 0 ? 'spark' : 'ember',
      angle: a,
      spin: (Math.random() - 0.5) * 8,
      drag: 0.94,
    });
  }
}

function spawnRockExplosion(x: number, y: number, rockRadius: number, awardScore: boolean): void {
  shockwaves.push({
    x,
    y,
    radius: rockRadius * 0.35,
    maxRadius: rockRadius * 2.4,
    color: '#ff6b6b',
    life: 0.34,
    maxLife: 0.34,
  });
  shockwaves.push({
    x,
    y,
    radius: rockRadius * 0.15,
    maxRadius: rockRadius * 1.65,
    color: '#ffdf5e',
    life: 0.24,
    maxLife: 0.24,
  });

  // 1. Tumbling rock shards
  const shardColors = ['#e93342', '#c82333', '#fb923c', '#73737d'];
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
    const speed = 90 + Math.random() * 230;
    const maxLife = 0.45 + Math.random() * 0.38;
    particles.push({
      x: x + (Math.random() - 0.5) * rockRadius * 0.5,
      y: y + (Math.random() - 0.5) * rockRadius * 0.5,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: 5 + Math.random() * 7,
      color: shardColors[i % shardColors.length],
      alpha: 1,
      life: maxLife,
      maxLife,
      kind: 'shard',
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 11,
      drag: 0.95,
    });
  }

  // 2. Bright fiery embers
  const emberColors = ['#ffdf5e', '#fb923c', '#ff4769', '#ffffff'];
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    const maxLife = 0.32 + Math.random() * 0.36;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: 2.5 + Math.random() * 4.5,
      color: emberColors[i % emberColors.length],
      alpha: 1,
      life: maxLife,
      maxLife,
      kind: 'ember',
      angle: a,
      spin: 0,
      drag: 0.93,
    });
  }

  // 3. Fast starlight spark streaks
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 220 + Math.random() * 240;
    const maxLife = 0.22 + Math.random() * 0.2;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: 2 + Math.random() * 2,
      color: i % 2 === 0 ? '#ffffff' : '#ffdf5e',
      alpha: 1,
      life: maxLife,
      maxLife,
      kind: 'spark',
      angle: a,
      spin: 0,
      drag: 0.92,
    });
  }

  triggerShake(0.14, 4.5);

  if (awardScore) {
    scorePops.push({
      x,
      y: y - 8,
      text: '+10',
      life: 0.7,
      maxLife: 0.7,
    });
  }
}

function spawnShipExplosion(x: number, y: number): void {
  const colors = ['#1e90ff', '#4ade80', '#9333ea', '#ffdf5e', '#ff4769', '#ffffff'];
  shockwaves.push({
    x,
    y,
    radius: 10,
    maxRadius: 110,
    color: '#ffdf5e',
    life: 0.5,
    maxLife: 0.5,
  });
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 300;
    const maxLife = 0.5 + Math.random() * 0.45;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      size: 4 + Math.random() * 6,
      color: colors[i % colors.length],
      alpha: 1,
      life: maxLife,
      maxLife,
      kind: i % 3 === 0 ? 'shard' : 'ember',
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 10,
      drag: 0.95,
    });
  }
  triggerShake(0.32, 9);
}

function updateStars(dt: number): void {
  for (const s of stars) {
    s.x += s.speed * dt;
    if (s.x > width + 4) {
      s.x = -4;
      s.y = Math.random() * height;
    }
  }
}

function updateEffects(dt: number): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    const damping = Math.pow(p.drag, dt * 60);
    p.vx *= damping;
    p.vy *= damping;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    p.alpha = Math.max(0, p.life / p.maxLife);
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    const progress = 1 - sw.life / sw.maxLife;
    sw.radius = sw.maxRadius * (1 - Math.pow(1 - progress, 3));
  }

  for (let i = scorePops.length - 1; i >= 0; i--) {
    const pop = scorePops[i];
    pop.life -= dt;
    pop.y -= 42 * dt;
    if (pop.life <= 0) {
      scorePops.splice(i, 1);
    }
  }

  if (shakeTime > 0) {
    shakeTime = Math.max(0, shakeTime - dt);
  }
}

function updatePlaying(dt: number, state: ReturnType<InputManager['poll']>): void {
  playElapsed += dt;
  ship.moving = false;
  ship.invincibleTimer = Math.max(0, ship.invincibleTimer - dt);
  ship.muzzleFlash = Math.max(0, ship.muzzleFlash - dt);

  let verticalVel = 0;

  // Move ship freely anywhere in the field (drag-to-move or gamepad/keyboard)
  if (state.dragTarget.active) {
    const dx = state.dragTarget.x - ship.x;
    const dy = state.dragTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const follow = 1 - Math.exp(-22 * dt);

    ship.x += dx * follow;
    ship.y += dy * follow;
    verticalVel = (dy * follow) / Math.max(dt, 0.008);

    if (dist > 4) {
      ship.moving = true;
    }
  } else if (Math.hypot(state.moveX, state.moveY) > 0.01) {
    ship.x += state.moveX * ship.speed * dt;
    ship.y += state.moveY * ship.speed * dt;
    verticalVel = state.moveY * ship.speed;
    ship.moving = true;
  }

  // Always face left, with a subtle banking tilt when climbing or diving
  const targetTilt = Math.max(-0.1, Math.min(0.1, -verticalVel / 1800));
  const targetAngle = Math.PI + targetTilt;
  ship.angle += (targetAngle - ship.angle) * Math.min(1, 14 * dt);

  const shipSize = getShipDrawSize();
  const pad = shipSize * 0.48;
  ship.x = Math.min(Math.max(ship.x, pad), width - pad);
  ship.y = Math.min(Math.max(ship.y, pad), height - pad);

  // Shoot yellow laser bolts straight to the left
  ship.cooldown = Math.max(0, ship.cooldown - dt);
  if (state.fire && ship.cooldown <= 0) {
    const noseDist = shipSize * 0.54;
    lasers.push({
      x: ship.x - noseDist,
      y: ship.y,
      vx: -780,
      vy: 0,
      life: 1.8,
    });
    ship.cooldown = 0.15;
    ship.muzzleFlash = 0.07;
  }

  // Spawn rocks gently over time
  const targetRockCount = Math.min(11, 5 + Math.floor(score / 70));
  spawnTimer -= dt;
  if (spawnTimer <= 0 && rocks.length < targetRockCount) {
    spawnRock(false);
    spawnTimer = Math.max(0.55, 1.35 - playElapsed * 0.006);
  }

  // Update lasers
  for (let i = lasers.length - 1; i >= 0; i--) {
    const l = lasers[i];
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.life -= dt;
    if (l.life <= 0 || l.x < -30 || l.x > width + 30 || l.y < -30 || l.y > height + 30) {
      lasers.splice(i, 1);
    }
  }

  // Update rocks + collisions
  const shipHitR = getShipHitRadius();
  for (let i = rocks.length - 1; i >= 0; i--) {
    const rk = rocks[i];
    rk.x += rk.vx * dt;
    rk.y += rk.vy * dt;
    rk.angle += rk.spin * dt;
    rk.flashTimer = Math.max(0, rk.flashTimer - dt);
    rk.popScale += (1 - rk.popScale) * Math.min(1, 14 * dt);

    // Cull rocks far off-screen
    const cullMargin = rk.radius + 140;
    if (
      rk.x < -cullMargin ||
      rk.x > width + cullMargin ||
      rk.y < -cullMargin ||
      rk.y > height + cullMargin
    ) {
      rocks.splice(i, 1);
      continue;
    }

    // Laser vs Rock
    let destroyed = false;
    for (let j = lasers.length - 1; j >= 0; j--) {
      const l = lasers[j];
      if (Math.hypot(l.x - rk.x, l.y - rk.y) <= rk.radius * 0.9 + 8) {
        lasers.splice(j, 1);
        if (rk.hp === 2) {
          // First hit: Gray rock turns Red!
          rk.hp = 1;
          rk.flashTimer = 0.12;
          rk.popScale = 1.18;
          rk.vx += l.vx * 0.035;
          rk.vy += l.vy * 0.035;
          spawnHitSparks(l.x, l.y);
        } else {
          // Second hit: Red rock explodes with particles!
          spawnRockExplosion(rk.x, rk.y, rk.radius, true);
          rocks.splice(i, 1);
          score += 10;
          scoreValue.textContent = String(score);
          if (score > bestScore) {
            bestScore = score;
            isNewBest = true;
            saveBestScore(bestScore);
          }
          destroyed = true;
        }
        break;
      }
    }
    if (destroyed) continue;

    // Ship vs Rock
    if (ship.invincibleTimer <= 0) {
      if (Math.hypot(ship.x - rk.x, ship.y - rk.y) <= shipHitR + rk.radius * 0.78) {
        hearts = Math.max(0, hearts - 1);
        renderHearts();
        spawnRockExplosion(rk.x, rk.y, rk.radius, false);
        rocks.splice(i, 1);

        if (hearts <= 0) {
          ship.visible = false;
          spawnShipExplosion(ship.x, ship.y);
          mode = 'dying';
          dyingTimer = 0.8;
          break;
        } else {
          ship.invincibleTimer = 1.6;
          triggerShake(0.24, 7);
        }
      }
    }
  }
}

function drawThrusterFlame(shipSize: number, flameScale: number): void {
  if (flameScale <= 0) return;
  const tailY = shipSize * 0.44;
  const flicker = (mode === 'paused' ? 1.0 : 0.85 + Math.random() * 0.35) * flameScale;
  const flameH = shipSize * 0.44 * flicker;
  const flameW = shipSize * 0.3;

  // Outer jagged red flame (inspired by her icon & gameplay art!)
  ctx.fillStyle = '#f42c3c';
  ctx.beginPath();
  ctx.moveTo(-flameW * 0.75, tailY);
  ctx.lineTo(-flameW * 0.55, tailY + flameH * 0.92);
  ctx.lineTo(-flameW * 0.2, tailY + flameH * 0.58);
  ctx.lineTo(0, tailY + flameH * 1.12);
  ctx.lineTo(flameW * 0.22, tailY + flameH * 0.58);
  ctx.lineTo(flameW * 0.58, tailY + flameH * 0.95);
  ctx.lineTo(flameW * 0.75, tailY);
  ctx.closePath();
  ctx.fill();

  // Inner bright yellow flame core
  ctx.fillStyle = '#ffe135';
  ctx.beginPath();
  ctx.moveTo(-flameW * 0.45, tailY);
  ctx.lineTo(-flameW * 0.25, tailY + flameH * 0.6);
  ctx.lineTo(0, tailY + flameH * 0.72);
  ctx.lineTo(flameW * 0.25, tailY + flameH * 0.58);
  ctx.lineTo(flameW * 0.45, tailY);
  ctx.closePath();
  ctx.fill();
}

function drawShipAt(
  x: number,
  y: number,
  angle: number,
  size: number,
  flameScale: number,
  invincible = false,
): void {
  ctx.save();
  ctx.translate(x, y);

  if (invincible) {
    // Protective shimmer ring while briefly invincible
    const pulse = 0.45 + 0.35 * Math.sin(elapsed * 22);
    ctx.strokeStyle = `rgba(103, 232, 249, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    if (Math.floor(elapsed * 16) % 2 === 0) {
      ctx.globalAlpha = 0.42;
    }
  }

  ctx.rotate(angle + Math.PI / 2);
  drawThrusterFlame(size, flameScale);

  if (assets) {
    const aspect = assets.ship.width / assets.ship.height;
    const drawH = size;
    const drawW = size * aspect;
    ctx.drawImage(assets.ship, -drawW / 2, -drawH / 2, drawW, drawH);
  } else {
    ctx.fillStyle = '#1e90ff';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ship.muzzleFlash > 0 && mode === 'playing') {
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(0, -size * 0.56, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawRockSprite(
  x: number,
  y: number,
  radius: number,
  angle: number,
  variant: number,
  isRed: boolean,
  popScale = 1,
  flash = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(popScale, popScale);

  const img = assets ? (isRed ? assets.redRocks[variant] : assets.grayRocks[variant]) : null;
  if (img) {
    const maxDim = radius * 2.08;
    const scale = maxDim / Math.max(img.width, img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);

    if (flash) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.45;
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }
  } else {
    ctx.fillStyle = isRed ? '#e93342' : '#5b5b5b';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function draw(): void {
  ctx.fillStyle = SPACE_BG;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  if (shakeTime > 0) {
    const mag = shakeIntensity * (shakeTime / 0.25);
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }

  // Stars
  for (const s of stars) {
    const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 2.2 + s.twinklePhase);
    ctx.fillStyle = s.warm
      ? `rgba(178, 134, 102, ${s.alpha * twinkle})`
      : `rgba(226, 236, 255, ${s.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (mode === 'title') {
    const minSide = Math.min(width, height);
    const scaleFactor = Math.max(0.65, Math.min(1.15, minSide / 760));
    for (const tr of titleRocks) {
      const bobY = Math.sin(elapsed * 1.1 + tr.phase) * 7;
      const bobX = Math.cos(elapsed * 0.8 + tr.phase) * 4;
      drawRockSprite(
        tr.nx * width + bobX,
        tr.ny * height + bobY,
        tr.size * 0.5 * scaleFactor,
        tr.angle + Math.sin(elapsed * 0.6 + tr.phase) * 0.08,
        tr.variant,
        false,
      );
    }

    // Hovering hand-drawn ship above her Start button (matching IMG_3145 layout)
    const titleShipSize = Math.max(82, Math.min(138, minSide * 0.2));
    const shipY = height * 0.5 - Math.min(165, height * 0.22) + Math.sin(elapsed * 2.4) * 7;
    drawShipAt(width * 0.5, shipY, -Math.PI / 2, titleShipSize, 1, false);
  } else {
    // Lasers (bright glowing yellow with crisp white core)
    ctx.lineCap = 'round';
    for (const l of lasers) {
      const tx = l.x - l.vx * 0.028;
      const ty = l.y - l.vy * 0.028;

      ctx.strokeStyle = 'rgba(255, 223, 94, 0.45)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = '#ffdf5e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    // Rocks
    for (const rk of rocks) {
      drawRockSprite(
        rk.x,
        rk.y,
        rk.radius,
        rk.angle,
        rk.variant,
        rk.hp === 1,
        rk.popScale,
        rk.flashTimer > 0,
      );
    }

    // Ship (always flying left with rocket flame lit!)
    if (ship.visible) {
      drawShipAt(
        ship.x,
        ship.y,
        ship.angle,
        getShipDrawSize(),
        ship.moving ? 1.15 : 0.85,
        ship.invincibleTimer > 0,
      );
    }

    // Shockwave rings
    for (const sw of shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3 + alpha * 5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Explosion & hit particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;

      if (p.kind === 'shard') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.5);
        ctx.lineTo(p.size * 0.4, -p.size * 0.9);
        ctx.lineTo(p.size, p.size * 0.25);
        ctx.lineTo(-p.size * 0.2, p.size * 0.85);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + p.alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating +10 pops
    ctx.textAlign = 'center';
    ctx.font = '800 20px -apple-system, BlinkMacSystemFont, sans-serif';
    for (const pop of scorePops) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = `rgba(255, 223, 94, ${alpha})`;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
  }

  ctx.restore();
}

window.addEventListener('resize', resize);
resize();
initStars();
renderHearts();
syncModeUI();

loadGameAssets()
  .then((loaded) => {
    assets = loaded;
  })
  .catch((err) => {
    console.error('Failed to load game artwork:', err);
  });

let lastTime = performance.now();

function loop(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const state = input.poll();

  if (state.gamepadName) {
    gamepadToast.textContent = `🎮 ${t(lang).gamepadReady}`;
    gamepadToast.classList.remove('hidden');
  } else {
    gamepadToast.classList.add('hidden');
  }

  if (mode === 'paused') {
    if (state.pausePressed || state.confirmPressed) {
      resumeGame();
    }
    draw();
    requestAnimationFrame(loop);
    return;
  }

  elapsed += dt;
  updateStars(dt);

  if (mode === 'title') {
    if (state.confirmPressed) {
      startGame();
    }
  } else if (mode === 'playing') {
    if (state.pausePressed) {
      pauseGame();
    } else {
      updatePlaying(dt, state);
    }
  } else if (mode === 'dying') {
    dyingTimer -= dt;
    if (dyingTimer <= 0) {
      mode = 'gameover';
      syncModeUI();
    }
  } else if (mode === 'gameover') {
    if (state.confirmPressed) {
      startGame();
    }
  }

  updateEffects(dt);
  draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
