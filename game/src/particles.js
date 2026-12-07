// Liga Senja — particles: kick dust, goal confetti, the ball's trail, and the
// fireworks that only a win earns. Everything is drawn on the one canvas.
import { VIEW } from './config.js';

const MAX_PARTICLES = 220;

export function createParticles() {
  const list = [];
  return {
    list,
    count() {
      return list.length;
    },
    clear() {
      list.length = 0;
    },
    /** A puff of dust where a kick lands. */
    spawnKickDust(x, y, random) {
      for (let index = 0; index < 8; index += 1) {
        if (list.length >= MAX_PARTICLES) return;
        const angle = random.next() * Math.PI * 2;
        const speed = 30 + random.next() * 70;
        list.push({
          kind: 'dust',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          life: 0.35,
          maxLife: 0.35,
          size: 4 + random.next() * 4,
          color: '#D7CCC8',
        });
      }
    },
    /** Team-coloured confetti raining from the top of the screen. */
    spawnGoalConfetti(random) {
      const colors = ['#FFC107', '#FF7043', '#FFFFFF', '#1565C0', '#FFD54F'];
      for (let index = 0; index < 90; index += 1) {
        if (list.length >= MAX_PARTICLES) return;
        list.push({
          kind: 'confetti',
          x: random.range(80, VIEW.width - 80),
          y: random.range(-40, 60),
          vx: random.range(-40, 40),
          vy: random.range(120, 260),
          life: random.range(1.4, 2.4),
          maxLife: 2.4,
          size: 4 + random.next() * 4,
          color: colors[Math.floor(random.next() * colors.length)],
          spin: random.range(-6, 6),
        });
      }
    },
    /** One firework rocket: it climbs, then bursts into sparks. */
    launchFirework(random) {
      if (list.length >= MAX_PARTICLES - 40) return;
      list.push({
        kind: 'rocket',
        x: random.range(200, VIEW.width - 200),
        y: VIEW.height + 10,
        vx: random.range(-20, 20),
        vy: -(380 + random.next() * 160),
        life: 1.1,
        maxLife: 1.1,
        size: 4,
        color: '#FFD54F',
        burstAt: random.range(0.55, 0.9),
        burstColor: ['#FFC107', '#FF5252', '#448AFF', '#69F0AE', '#FF6E40'][Math.floor(random.next() * 5)],
      });
    },
    /** A burst of sparks from a rocket that reached its height. */
    burstFirework(rocket, random) {
      for (let index = 0; index < 34; index += 1) {
        if (list.length >= MAX_PARTICLES) return;
        const angle = (index / 34) * Math.PI * 2 + random.next() * 0.3;
        const speed = 90 + random.next() * 190;
        list.push({
          kind: 'spark',
          x: rocket.x,
          y: rocket.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: random.range(0.9, 1.6),
          maxLife: 1.6,
          size: 2.5 + random.next() * 2.5,
          color: rocket.burstColor,
        });
      }
    },
    update(dt, random) {
      for (let index = list.length - 1; index >= 0; index -= 1) {
        const particle = list[index];
        particle.life -= dt;
        if (particle.life <= 0) {
          if (particle.kind === 'rocket') this.burstFirework(particle, random);
          list.splice(index, 1);
          continue;
        }
        if (particle.kind === 'rocket' && particle.life < particle.maxLife - particle.burstAt) {
          this.burstFirework(particle, random);
          list.splice(index, 1);
          continue;
        }
        if (particle.kind === 'spark') {
          particle.vy += 260 * dt;
          particle.vx *= 0.985;
          particle.vy *= 0.985;
        }
        if (particle.kind === 'confetti') {
          particle.vx += Math.sin(particle.life * 8) * 12 * dt;
        }
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
      }
    },
    draw(ctx) {
      for (const particle of list) {
        const alpha = Math.max(0, particle.life / particle.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.color;
        if (particle.kind === 'confetti') {
          ctx.save();
          ctx.translate(particle.x, particle.y);
          ctx.rotate(particle.life * (particle.spin || 0));
          ctx.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.66);
          ctx.restore();
        } else if (particle.kind === 'spark' || particle.kind === 'rocket') {
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
