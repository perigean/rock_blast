import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { InputManager } from './input';

registerSW({ immediate: true });

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const input = new InputManager(canvas);

let width = window.innerWidth;
let height = window.innerHeight;

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
}

interface Laser {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const stars: Star[] = [];
const lasers: Laser[] = [];

const ship = {
  x: width * 0.5,
  y: height * 0.6,
  angle: -Math.PI / 2,
  speed: 360,
  cooldown: 0,
};

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ship.x = Math.min(Math.max(ship.x, 32), width - 32);
  ship.y = Math.min(Math.max(ship.y, 32), height - 32);
}

function initStars() {
  stars.length = 0;
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.8 + Math.random() * 1.8,
      speed: 14 + Math.random() * 44,
      alpha: 0.35 + Math.random() * 0.65,
    });
  }
}

window.addEventListener('resize', resize);
resize();
initStars();

let lastTime = performance.now();

function update(dt: number) {
  const state = input.poll();

  // Move placeholder ship so touch & gamepad controls can be tested right away
  ship.x += state.moveX * ship.speed * dt;
  ship.y += state.moveY * ship.speed * dt;
  ship.x = Math.min(Math.max(ship.x, 28), width - 28);
  ship.y = Math.min(Math.max(ship.y, 28), height - 28);

  if (Math.hypot(state.moveX, state.moveY) > 0.15) {
    ship.angle = Math.atan2(state.moveY, state.moveX);
  }

  ship.cooldown = Math.max(0, ship.cooldown - dt);
  if (state.fire && ship.cooldown <= 0) {
    lasers.push({
      x: ship.x + Math.cos(ship.angle) * 24,
      y: ship.y + Math.sin(ship.angle) * 24,
      vx: Math.cos(ship.angle) * 720,
      vy: Math.sin(ship.angle) * 720,
    });
    ship.cooldown = 0.16;
  }

  for (let i = lasers.length - 1; i >= 0; i--) {
    const l = lasers[i];
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    if (l.x < -20 || l.x > width + 20 || l.y < -20 || l.y > height + 20) {
      lasers.splice(i, 1);
    }
  }

  for (const s of stars) {
    s.y += s.speed * dt;
    if (s.y > height + 4) {
      s.y = -4;
      s.x = Math.random() * width;
    }
  }

  return state;
}

function draw(state: ReturnType<InputManager['poll']>) {
  // Space background
  ctx.fillStyle = '#0b1026';
  ctx.fillRect(0, 0, width, height);

  // Stars
  for (const s of stars) {
    ctx.fillStyle = `rgba(220, 232, 255, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lasers
  ctx.strokeStyle = '#ffdf5e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const l of lasers) {
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(l.x - l.vx * 0.025, l.y - l.vy * 0.025);
    ctx.stroke();
  }

  // Placeholder spaceship
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#67e8f9';
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(17, 18);
  ctx.lineTo(0, 10);
  ctx.lineTo(-17, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Virtual touch joystick indicator
  if (state.touchStick.active) {
    const { originX, originY, currentX, currentY } = state.touchStick;
    const dx = currentX - originX;
    const dy = currentY - originY;
    const dist = Math.hypot(dx, dy);
    const maxR = 56;
    const knobX = dist > maxR ? originX + (dx / dist) * maxR : currentX;
    const knobY = dist > maxR ? originY + (dy / dist) * maxR : currentY;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(originX, originY, maxR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.beginPath();
    ctx.arc(knobX, knobY, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  // HUD / Starter status banner
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 30px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('ROCK BLAST', width / 2, 54);

  ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
  ctx.font = '500 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Drag left side to fly · Tap right side to blast · Gamepad & keyboard ready', width / 2, 80);

  const padStatus = state.gamepadName
    ? `Gamepad connected: ${state.gamepadName.slice(0, 42)}`
    : 'Gamepad: press any button on a paired controller to test';
  ctx.fillStyle = state.gamepadName ? '#86efac' : 'rgba(148, 163, 184, 0.8)';
  ctx.font = '500 13px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(padStatus, width / 2, height - 24);
}

function loop(now: number) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const state = update(dt);
  draw(state);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
