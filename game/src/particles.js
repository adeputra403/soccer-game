// Particles and the crowd: dust at a kick, a fading trail behind a hard shot,
// confetti in the scorer's colours, and fireworks that only ever fly when the
// home side wins. Everything is plain Canvas 2D circles; the pool is capped
// so the frame rate never suffers.
import { FIELD, PALETTE } from './config.js';

const MAX_PARTICLES = 200;

export function createParticles() {
  return { list: [], crowdJump: 0, netShake: 0, shake: 0 };
}

function add(particles, particle) {
  if (particles.list.length >= MAX_PARTICLES) particles.list.shift();
  particles.list.push(particle);
}

/** Grey dust puff where a kick lands. */
export function spawnDust(particles, x, y) {
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 70;
    add(particles, {
      kind: 'dust',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      life: 0.35,
      maxLife: 0.35,
      size: 3 + Math.random() * 3,
      color: '#BDBDBD',
    });
  }
}

/** Fading dots behind a fast ball: the trail a hard shot leaves. */
export function spawnTrailDot(particles, x, y) {
  add(particles, {
    kind: 'trail',
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.25,
    maxLife: 0.25,
    size: 5,
    color: '#FFFFFF',
  });
}

/** Speed lines streaking past a hard shot. */
export function spawnSpeedLines(particles, x, y, vx, vy) {
  const speed = Math.hypot(vx, vy);
  if (speed < 500) return;
  const angle = Math.atan2(vy, vx);
  for (let i = 0; i < 3; i += 1) {
    const side = (i - 1) * 14;
    const px = x - Math.cos(angle) * 26 + Math.cos(angle + Math.PI / 2) * side;
    const py = y - Math.sin(angle) * 26 + Math.sin(angle + Math.PI / 2) * side;
    add(particles, {
      kind: 'line',
      x: px,
      y: py,
      vx: -vx * 0.25,
      vy: -vy * 0.25,
      life: 0.18,
      maxLife: 0.18,
      size: 2,
      color: '#FFF9C4',
      angle,
    });
  }
}

/** Confetti in the scoring team's colours, falling from the top of the screen. */
export function spawnConfetti(particles, colorA, colorB) {
  for (let i = 0; i < 60; i += 1) {
    add(particles, {
      kind: 'confetti',
      x: Math.random() * FIELD.width,
      y: -10 - Math.random() * 120,
      vx: (Math.random() - 0.5) * 60,
      vy: 90 + Math.random() * 140,
      life: 2.2,
      maxLife: 2.2,
      size: 4 + Math.random() * 4,
      color: Math.random() < 0.5 ? colorA : colorB,
      spin: Math.random() * Math.PI * 2,
    });
  }
}

/** One firework rocket: it rises, then bursts into coloured sparks. */
export function spawnFirework(particles, x, y) {
  add(particles, {
    kind: 'rocket',
    x,
    y: FIELD.height + 10,
    vx: 0,
    vy: -420,
    life: 0.9,
    maxLife: 0.9,
    size: 4,
    color: '#FFD54F',
    targetY: y,
  });
}

function burst(particles, x, y) {
  const colors = ['#FFC107', '#E53935', '#1565C0', '#43A047', '#FF8A65', '#FFF176'];
  for (let i = 0; i < 48; i += 1) {
    const angle = (i / 48) * Math.PI * 2 + Math.random() * 0.3;
    const speed = 140 + Math.random() * 260;
    add(particles, {
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.4,
      maxLife: 1.4,
      size: 4 + Math.random() * 4,
      color: colors[i % colors.length],
    });
  }
}

/** Advance every particle one step; rockets burst when they reach their height. */
export function updateParticles(particles, dt) {
  if (particles.shake > 0) particles.shake = Math.max(0, particles.shake - dt);
  if (particles.netShake > 0) particles.netShake = Math.max(0, particles.netShake - dt);
  if (particles.crowdJump > 0) particles.crowdJump = Math.max(0, particles.crowdJump - dt);
  const list = particles.list;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      if (p.kind === 'rocket') burst(particles, p.x, p.targetY);
      list.splice(i, 1);
      continue;
    }
    if (p.kind === 'rocket') {
      p.y += p.vy * dt;
      if (p.y <= p.targetY) {
        burst(particles, p.x, p.targetY);
        list.splice(i, 1);
      }
      continue;
    }
    if (p.kind === 'confetti') p.vy += 40 * dt;
    if (p.kind === 'spark') p.vy += 260 * dt;
    if (p.kind === 'dust') p.vy += 60 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.spin !== undefined) p.spin += dt * 6;
  }
}

/** Draw every particle as a fading circle (or a short streak for speed lines). */
export function drawParticles(context, particles) {
  for (const p of particles.list) {
    const alpha = Math.max(0, p.life / p.maxLife);
    context.globalAlpha = alpha;
    if (p.kind === 'line') {
      context.strokeStyle = p.color;
      context.lineWidth = p.size;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(p.x - Math.cos(p.angle) * 22, p.y - Math.sin(p.angle) * 22);
      context.stroke();
    } else if (p.kind === 'confetti') {
      context.save();
      context.translate(p.x, p.y);
      context.rotate(p.spin);
      context.fillStyle = p.color;
      context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      context.restore();
    } else {
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      context.fill();
    }
  }
  context.globalAlpha = 1;
}

/** A small screen shake, only for hard shots — a few pixels for a tenth of a second. */
export function addShake(particles, amount) {
  particles.shake = Math.max(particles.shake, amount);
}

export function crowdColor(index) {
  return PALETTE.crowdDot[index % PALETTE.crowdDot.length];
}
