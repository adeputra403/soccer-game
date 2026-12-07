// Liga Senja — everything the eye sees: the stands and their crowd, the striped
// pitch, the goals and nets, the numbered kits, the scoreboard and clock, and
// the title, goal and full-time screens. One canvas, drawn every frame.
import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  MATCH_SECONDS,
  PITCH,
  PITCH_CENTER,
  TEAMS,
  VIEW,
} from './config.js';
import { createRandom } from './random.js';
import { ballSpeed } from './physics.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_KICKOFF, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const CROWD_COLORS = ['#FFD54F', '#FF8A65', '#4FC3F7', '#AED581', '#F06292', '#FFF176', '#CE93D8', '#FFFFFF'];

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, weight = 'bold', align = 'center', stroke = true) {
  ctx.font = `${weight} ${size}px 'Arial Black', Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = 'rgba(10, 20, 30, 0.85)';
    ctx.strokeText(value, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  // The crowd never moves seats: one seeded scatter, drawn every frame.
  const crowdRandom = createRandom(424242);
  const crowd = [];
  function scatterCrowd(x0, y0, x1, y1) {
    for (let y = y0 + 7; y < y1; y += 13) {
      for (let x = x0 + 7; x < x1; x += 13) {
        crowd.push({
          x: x + crowdRandom.range(-3, 3),
          y: y + crowdRandom.range(-3, 3),
          color: CROWD_COLORS[Math.floor(crowdRandom.next() * CROWD_COLORS.length)],
          phase: crowdRandom.next() * Math.PI * 2,
        });
      }
    }
  }
  scatterCrowd(0, 0, VIEW.width, PITCH.y - 6);
  scatterCrowd(0, PITCH.y + PITCH.height + 6, VIEW.width, VIEW.height);
  scatterCrowd(0, PITCH.y, PITCH.x - 6, PITCH.y + PITCH.height);
  scatterCrowd(PITCH.x + PITCH.width + 6, PITCH.y, VIEW.width, PITCH.y + PITCH.height);

  function drawCrowd(state, time) {
    ctx.fillStyle = '#0D1B2A';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const energy = state.crowdEnergy;
    for (const dot of crowd) {
      const jump = energy > 0.45 ? Math.abs(Math.sin(time * 9 + dot.phase)) * energy * 7 : 0;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    const stripeCount = 12;
    const stripeWidth = PITCH.width / stripeCount;
    for (let index = 0; index < stripeCount; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? '#4CAF50' : '#43A047';
      ctx.fillRect(PITCH.x + index * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 4;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH_CENTER.x, PITCH.y);
    ctx.lineTo(PITCH_CENTER.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CENTER.x, PITCH_CENTER.y, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(PITCH_CENTER.x, PITCH_CENTER.y, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and corner arcs, both ends.
    for (const side of [0, 1]) {
      const boxX = side === 0 ? PITCH.x : PITCH.x + PITCH.width - 168;
      ctx.strokeRect(boxX, PITCH_CENTER.y - 158, 168, 316);
      const smallX = side === 0 ? PITCH.x : PITCH.x + PITCH.width - 72;
      ctx.strokeRect(smallX, PITCH_CENTER.y - 92, 72, 184);
      const spotX = side === 0 ? PITCH.x + 118 : PITCH.x + PITCH.width - 118;
      ctx.beginPath();
      ctx.arc(spotX, PITCH_CENTER.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [cx, cy, start] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 26, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    const goalX = side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
    const top = PITCH_CENTER.y - GOAL_MOUTH / 2;
    const depth = side === 'left' ? -GOAL_DEPTH : GOAL_DEPTH;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(Math.min(goalX, goalX + depth), top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    for (let index = 1; index < 5; index += 1) {
      const y = top + (GOAL_MOUTH / 5) * index;
      ctx.beginPath();
      ctx.moveTo(goalX, y);
      ctx.lineTo(goalX + depth, y);
      ctx.stroke();
    }
    for (let index = 1; index < 3; index += 1) {
      const x = goalX + (depth / 3) * index;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + GOAL_MOUTH);
      ctx.stroke();
    }
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(goalX, top);
    ctx.lineTo(goalX + depth, top);
    ctx.lineTo(goalX + depth, top + GOAL_MOUTH);
    ctx.lineTo(goalX, top + GOAL_MOUTH);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(goalX, top);
    ctx.lineTo(goalX, top + GOAL_MOUTH);
    ctx.stroke();
  }

  function drawPlayer(state, player, screen) {
    const team = TEAMS[player.team];
    const radius = player.radius + (player.variant.size || 0);
    const showName = screen === SCREEN_KICKOFF;
    const isActive = state.screen === SCREEN_PLAY && state.activePlayer === player;
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + radius * 0.85, radius * 0.95, radius * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    // The active player's ring and marker.
    if (isActive) {
      ctx.save();
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#FFEB3B';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - radius - 16);
      ctx.lineTo(player.x - 8, player.y - radius - 28);
      ctx.lineTo(player.x + 8, player.y - radius - 28);
      ctx.closePath();
      ctx.fill();
    }
    // Shoes, then the body.
    ctx.fillStyle = player.variant.shoe;
    ctx.beginPath();
    ctx.arc(player.x - radius * 0.45, player.y + radius * 0.8, 4, 0, Math.PI * 2);
    ctx.arc(player.x + radius * 0.45, player.y + radius * 0.8, 4, 0, Math.PI * 2);
    ctx.fill();
    const bodyColor = player.keeper ? team.keeperColor : team.color;
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 20, 30, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (player.variant.band) {
      ctx.strokeStyle = player.variant.band;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, radius - 4, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }
    // The big number: black on yellow, white on blue, always high contrast.
    const numberColor = player.keeper ? team.keeperNumberColor : team.numberColor;
    text(ctx, String(player.number), player.x, player.y + 1, 21, numberColor, 'bold');
    // Arms up for the scorer's celebration.
    if (screen === SCREEN_GOAL && state.goalScorer === player) {
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(player.x - radius * 0.7, player.y - radius * 0.3);
      ctx.lineTo(player.x - radius * 1.25, player.y - radius * 1.25);
      ctx.moveTo(player.x + radius * 0.7, player.y - radius * 0.3);
      ctx.lineTo(player.x + radius * 1.25, player.y - radius * 1.25);
      ctx.stroke();
    }
    if (showName) {
      text(ctx, player.name, player.x, player.y - radius - 34, 14, '#FFFFFF');
      text(ctx, player.role, player.x, player.y + radius + 16, 11, '#FFE082');
    }
    // Stamina bar under the active player.
    if (isActive) {
      const barWidth = 52;
      const barX = player.x - barWidth / 2;
      const barY = player.y + radius + 10;
      ctx.fillStyle = 'rgba(10, 20, 30, 0.7)';
      roundRect(ctx, barX - 1, barY - 1, barWidth + 2, 8, 3);
      ctx.fill();
      const stamina = player.stamina / 100;
      ctx.fillStyle = stamina > 0.5 ? '#69F0AE' : stamina > 0.25 ? '#FFD54F' : '#FF5252';
      roundRect(ctx, barX, barY, barWidth * stamina, 6, 3);
      ctx.fill();
      text(ctx, 'STAMINA', player.x, barY + 16, 9, '#FFFFFF');
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const speed = ballSpeed(ball);
    // Trail when the ball flies.
    ball.trail.forEach((point, index) => {
      const alpha = (index + 1) / ball.trail.length;
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(point.x, point.y, BALL_RADIUS * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    const rise = Math.min(speed / 420, 2.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS + rise * 3, BALL_RADIUS, BALL_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - rise, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#37474F';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - rise - 1, 2.6, 0, Math.PI * 2);
    ctx.arc(ball.x + 4, ball.y - rise + 3, 2, 0, Math.PI * 2);
    ctx.arc(ball.x - 4, ball.y - rise + 4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const centerX = VIEW.width / 2;
    const width = 640;
    const x = centerX - width / 2;
    const y = 12;
    ctx.fillStyle = 'rgba(13, 27, 42, 0.93)';
    roundRect(ctx, x, y, width, 58, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Home chip.
    ctx.fillStyle = TEAMS.home.color;
    roundRect(ctx, x + 12, y + 11, 128, 36, 8);
    ctx.fill();
    text(ctx, 'SENJA', x + 76, y + 30, 22, '#111111');
    // Score.
    text(ctx, `${state.scoreHome} – ${state.scoreAway}`, centerX - 62, y + 30, 34, '#FFFFFF');
    // Away chip.
    ctx.fillStyle = TEAMS.away.color;
    roundRect(ctx, centerX + 22, y + 11, 128, 36, 8);
    ctx.fill();
    text(ctx, 'BADAK', centerX + 86, y + 30, 22, '#FFFFFF');
    // Clock.
    const clock = state.screen === SCREEN_FULLTIME ? '00:00' : formatClock(state.timeLeft);
    const urgent = state.timeLeft <= 15 && state.screen === SCREEN_PLAY;
    const clockColor = urgent && Math.floor(state.elapsed * 3) % 2 === 0 ? '#FF5252' : '#FFFFFF';
    text(ctx, clock, x + width - 62, y + 30, 32, clockColor);
    if (urgent) {
      text(ctx, 'MENIT AKHIR!', centerX, y + 82, 20, '#FF5252');
    }
    // Match label, top left.
    text(ctx, '★ LIGA SENJA ★', 118, 34, 20, '#FFD54F', 'bold', 'left');
    text(ctx, 'ELANG SENJA vs BADAK BIRU', 118, 58, 13, '#FFFFFF', 'bold', 'left');
  }

  function drawControlsHint(state) {
    const x = 16;
    const y = VIEW.height - 52;
    ctx.fillStyle = 'rgba(13, 27, 42, 0.78)';
    roundRect(ctx, x, y, 1000, 38, 10);
    ctx.fill();
    text(
      ctx,
      'WASD gerak  •  Klik: tendang (tahan = keras)  •  Spasi: sprint / tekel  •  P: jeda',
      x + 16,
      y + 20,
      14,
      '#FFFFFF',
      'bold',
      'left',
    );
    // Sprint meter, bottom right.
    const stamina = state.activePlayer ? state.activePlayer.stamina : 100;
    const barX = VIEW.width - 236;
    ctx.fillStyle = 'rgba(13, 27, 42, 0.78)';
    roundRect(ctx, barX - 10, y, 220, 38, 10);
    ctx.fill();
    text(ctx, 'SPRINT', barX + 8, y + 20, 14, '#FFFFFF', 'bold', 'left');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    roundRect(ctx, barX + 72, y + 12, 120, 14, 6);
    ctx.fill();
    ctx.fillStyle = stamina > 50 ? '#69F0AE' : '#FFD54F';
    roundRect(ctx, barX + 72, y + 12, 120 * (stamina / 100), 14, 6);
    ctx.fill();
  }

  function drawAimLine(state, mouse) {
    if (!state.charging || !state.activePlayer) return;
    const player = state.activePlayer;
    const fraction = state.kickCharge / 0.7;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(mouse.x, mouse.y);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(10, 20, 30, 0.7)';
    roundRect(ctx, player.x - 32, player.y - player.radius - 30, 64, 10, 4);
    ctx.fill();
    ctx.fillStyle = fraction > 0.66 ? '#FF5252' : '#FFD54F';
    roundRect(ctx, player.x - 30, player.y - player.radius - 28, 60 * fraction, 6, 3);
    ctx.fill();
  }

  function drawBanner(big, small, color) {
    ctx.fillStyle = 'rgba(10, 20, 30, 0.45)';
    ctx.fillRect(0, VIEW.height / 2 - 92, VIEW.width, 150);
    text(ctx, big, VIEW.width / 2, VIEW.height / 2 - 28, 92, color);
    if (small) text(ctx, small, VIEW.width / 2, VIEW.height / 2 + 42, 26, '#FFFFFF');
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 20, 30, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'LIGA SENJA', VIEW.width / 2, 168, 96, '#FFC107');
    text(ctx, 'Sepak Bola Arcade  •  5 lawan 5  •  2 menit', VIEW.width / 2, 232, 26, '#FFFFFF');
    text(ctx, 'ELANG SENJA  vs  BADAK BIRU', VIEW.width / 2, 272, 22, '#FFE082');
    const buttonY = 320;
    const pulse = 1 + Math.sin(state.elapsed * 4) * 0.04;
    ctx.save();
    ctx.translate(VIEW.width / 2, buttonY);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#FFC107';
    roundRect(ctx, -190, -30, 380, 60, 14);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    text(ctx, 'MULAI PERTANDINGAN', VIEW.width / 2, buttonY + 1, 26, '#111111', 'bold', 'center', false);
    text(ctx, 'Tekan Enter atau klik tombol', VIEW.width / 2, buttonY + 52, 17, '#FFFFFF');
    const hintY = 452;
    ctx.fillStyle = 'rgba(13, 27, 42, 0.85)';
    roundRect(ctx, VIEW.width / 2 - 330, hintY, 660, 96, 12);
    ctx.fill();
    text(ctx, 'WASD / Panah: bergerak', VIEW.width / 2, hintY + 22, 18, '#FFFFFF');
    text(ctx, 'Klik mouse: tendang ke arah kursor (tahan = tembakan keras)', VIEW.width / 2, hintY + 48, 18, '#FFFFFF');
    text(ctx, 'Spasi: sprint / tekel    •    P: jeda', VIEW.width / 2, hintY + 74, 18, '#FFFFFF');
    if (best > 0) {
      text(ctx, `Gol terbanyak dalam satu laga: ${best}`, VIEW.width / 2, 600, 18, '#FFD54F');
    }
    text(ctx, 'Game orisinal — dimainkan offline di browser', VIEW.width / 2, 648, 15, '#B0BEC5');
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(10, 20, 30, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const panelX = VIEW.width / 2 - 330;
    const panelY = 108;
    ctx.fillStyle = 'rgba(13, 27, 42, 0.94)';
    roundRect(ctx, panelX, panelY, 660, 470, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'PELUIT AKHIR', VIEW.width / 2, panelY + 44, 40, '#FFFFFF');
    const resultColor = state.result === 'MENANG' ? '#69F0AE' : state.result === 'SERI' ? '#FFD54F' : '#FF5252';
    text(ctx, state.result === 'MENANG' ? 'MENANG!' : state.result === 'SERI' ? 'SERI' : 'KALAH', VIEW.width / 2, panelY + 100, 56, resultColor);
    text(ctx, `SENJA  ${state.scoreHome} – ${state.scoreAway}  BADAK`, VIEW.width / 2, panelY + 168, 44, '#FFFFFF');
    text(
      ctx,
      `Gol: ${state.scoreHome}   •   Tembakan: ${state.stats.shotsHome}   •   Penyelamatan: ${state.stats.savesHome}`,
      VIEW.width / 2,
      panelY + 228,
      20,
      '#FFFFFF',
    );
    text(
      ctx,
      `Umpan: ${state.stats.passesHome}   •   Tembakan lawan: ${state.stats.shotsAway}`,
      VIEW.width / 2,
      panelY + 262,
      20,
      '#B0BEC5',
    );
    text(ctx, 'Pertandingan berakhir — skor akhir di atas.', VIEW.width / 2, panelY + 300, 17, '#FFE082');
    ctx.fillStyle = '#FFC107';
    roundRect(ctx, VIEW.width / 2 - 200, panelY + 330, 190, 56, 12);
    ctx.fill();
    text(ctx, 'MAIN LAGI', VIEW.width / 2 - 105, panelY + 359, 24, '#111111', 'bold', 'center', false);
    ctx.fillStyle = '#546E7A';
    roundRect(ctx, VIEW.width / 2 + 10, panelY + 330, 190, 56, 12);
    ctx.fill();
    text(ctx, 'MENU', VIEW.width / 2 + 105, panelY + 359, 24, '#FFFFFF');
    text(ctx, 'Enter: main lagi', VIEW.width / 2, panelY + 420, 16, '#B0BEC5');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 20, 30, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'JEDA', VIEW.width / 2, VIEW.height / 2 - 20, 64, '#FFFFFF');
    text(ctx, 'Tekan P atau Enter untuk lanjut', VIEW.width / 2, VIEW.height / 2 + 40, 22, '#FFE082');
  }

  function formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function draw(world, screen, best, mouse) {
    const state = world.state;
    const time = state.elapsed;
    ctx.save();
    if (state.shake > 0.5) {
      // Deterministic jitter from the clock, so a frozen frame is byte-stable.
      ctx.translate(Math.sin(time * 127.1) * state.shake * 0.5, Math.cos(time * 149.3) * state.shake * 0.5);
    }
    drawCrowd(state, time);
    drawPitch();
    drawGoal('left');
    drawGoal('right');
    // Players sorted so the lower ones draw last.
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of sorted) drawPlayer(state, player, screen);
    drawBall(state);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_KICKOFF || screen === SCREEN_GOAL) {
      drawControlsHint(state);
      drawAimLine(state, mouse || { x: 640, y: 360 });
    }
    if (screen === SCREEN_KICKOFF) {
      const shown = state.kickoffTimer > 0.4 ? 'KICK OFF!' : '';
      if (shown) drawBanner(shown, 'Elang Senja memulai pertandingan', '#FFD54F');
    }
    if (screen === SCREEN_GOAL && state.goalScorer) {
      const scorer = state.goalScorer;
      const teamName = state.goalTeam === 'home' ? 'ELANG SENJA' : 'BADAK BIRU';
      drawBanner('GOOOL!', `${scorer.name} mencetak gol untuk ${teamName}!`, '#FFC107');
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_FULLTIME) drawFullTime(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    // Particles last, so confetti rains over the banners and fireworks burst
    // over the result panel instead of hiding behind it.
    state.particles.draw(ctx);
    ctx.restore();
  }

  return { draw, formatClock };
}
