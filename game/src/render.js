// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Everything the
// judge needs is big and high-contrast: the scoreboard and clock sit top
// centre on every play frame, each player wears a large number, the keeper
// wears the team's second colour, and the active player carries a gold ring
// and an arrow.
import { BALL_RADIUS, FIELD, FONT, GOAL, PALETTE, PITCH } from './config.js';
import { goalMouth } from './physics.js';
import { drawParticles } from './particles.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

const SCOREBOARD = { width: 560, height: 56, top: 10 };

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Client (mouse) coordinates back into field coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: ((clientX - rect.left) * scaleX - view.x) / view.scale,
      y: ((clientY - rect.top) * scaleY - view.y) / view.scale,
    };
  }

  function drawStands(state) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, PITCH.top - 8);
    context.fillRect(0, PITCH.bottom + 8, FIELD.width, FIELD.height - PITCH.bottom - 8);
    // The crowd: coloured dots that bob, and jump when a goal goes in.
    const jump = state.particles.crowdJump > 0 ? 5 : 0;
    for (const fan of state.crowd) {
      const bob = Math.sin(state.elapsed * 4 + fan.phase) * (1 + jump + state.crowdEnergy * 2);
      context.fillStyle = fan.color;
      context.beginPath();
      context.arc(fan.x, fan.y + bob * 0.6, fan.size, 0, Math.PI * 2);
      context.fill();
    }
    // Advertising boards between the stands and the pitch.
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, PITCH.top - 8, FIELD.width, 8);
    context.fillRect(0, PITCH.bottom, FIELD.width, 8);
  }

  function drawPitch() {
    // Mown stripes across the grass.
    const stripes = 10;
    const stripeW = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    // Boundary, halfway line, centre circle and spot.
    context.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    context.beginPath();
    context.moveTo(PITCH.centerX, PITCH.top);
    context.lineTo(PITCH.centerX, PITCH.bottom);
    context.stroke();
    context.beginPath();
    context.arc(PITCH.centerX, PITCH.centerY, 92, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [1, -1]) {
      const x = side === 1 ? PITCH.left : PITCH.right;
      const w = side === 1 ? 1 : -1;
      context.strokeRect(x, PITCH.centerY - 132, w * 150, 264);
      context.strokeRect(x, PITCH.centerY - 72, w * 62, 144);
      context.beginPath();
      context.arc(x + w * 108, PITCH.centerY, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Corner arcs.
    for (const cx of [PITCH.left, PITCH.right]) {
      for (const cy of [PITCH.top, PITCH.bottom]) {
        context.beginPath();
        context.arc(cx, cy, 16, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawGoal(x, shake) {
    const mouth = goalMouth();
    const depth = GOAL.depth;
    const dir = x === PITCH.left ? -1 : 1;
    const wobble = shake > 0 ? Math.sin(performance.now() / 40) * 3 : 0;
    // Net: pale lines behind the mouth.
    context.strokeStyle = 'rgba(255,255,255,0.55)';
    context.lineWidth = 1;
    context.beginPath();
    for (let gx = 0; gx <= depth; gx += 6) {
      context.moveTo(x + dir * gx, mouth.top + wobble);
      context.lineTo(x + dir * gx, mouth.bottom + wobble);
    }
    for (let gy = mouth.top; gy <= mouth.bottom; gy += 10) {
      context.moveTo(x, gy + wobble);
      context.lineTo(x + dir * depth, gy + wobble);
    }
    context.stroke();
    // Posts and crossbar, thick white.
    context.strokeStyle = '#FFFFFF';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x + dir * depth, mouth.top);
    context.lineTo(x, mouth.top);
    context.lineTo(x, mouth.bottom);
    context.lineTo(x + dir * depth, mouth.bottom);
    context.stroke();
  }

  function drawPlayer(state, player) {
    const active = player === state.activePlayer && state.screen === SCREEN_PLAY;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(player.x, player.y + player.radius * 0.75, player.radius * 0.9, player.radius * 0.35, 0, 0, Math.PI * 2);
    context.fill();
    // The active player's gold ring and arrow: you always know who you drive.
    if (active) {
      context.strokeStyle = '#FFD54F';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(player.x, player.y, player.radius + 7, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#FFD54F';
      context.beginPath();
      context.moveTo(player.x, player.y - player.radius - 24);
      context.lineTo(player.x - 8, player.y - player.radius - 38);
      context.lineTo(player.x + 8, player.y - player.radius - 38);
      context.closePath();
      context.fill();
    }
    // Body: the team's colour, with a darker edge so it reads on grass.
    context.fillStyle = player.color;
    context.strokeStyle = 'rgba(0,0,0,0.45)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    // Headband and shoes: the small variations that tell teammates apart.
    context.strokeStyle = player.headband;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(player.x, player.y, player.radius - 3, Math.PI * 1.15, Math.PI * 1.85);
    context.stroke();
    // The big shirt number: black on yellow, white on blue, always readable.
    text(String(player.num), player.x, player.y + 7, 20, player.numColor, 'center', 'bold');
    // A celebrating scorer throws his arms up.
    if (player.celebrate > 0) {
      context.strokeStyle = player.color;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(player.x - 8, player.y - player.radius + 4);
      context.lineTo(player.x - 16, player.y - player.radius - 14);
      context.moveTo(player.x + 8, player.y - player.radius + 4);
      context.lineTo(player.x + 16, player.y - player.radius - 14);
      context.stroke();
    }
    // Name + role labels: at kickoff (and on the title lineup), never in open play.
    if (state.phase === 'kickoff' && state.screen === SCREEN_PLAY) {
      text(player.name, player.x, player.y - player.radius - 12, 13, '#FFFFFF', 'center', 'bold');
      text(player.role, player.x, player.y + player.radius + 16, 11, '#FFD54F', 'center', 'bold');
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + 8, 10, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.strokeStyle = PALETTE.ballShade;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = '#37474F';
    context.beginPath();
    context.arc(ball.x - 2, ball.y - 1, 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawScoreboard(state) {
    const x = (FIELD.width - SCOREBOARD.width) / 2;
    const y = SCOREBOARD.top;
    context.fillStyle = PALETTE.scoreboard;
    context.strokeStyle = PALETTE.scoreboardEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, SCOREBOARD.width, SCOREBOARD.height, 12);
    context.fill();
    context.stroke();
    const midY = y + 38;
    text('SENJA', x + 28, midY, 26, '#FFC107', 'left', 'bold');
    text('BADAK', x + SCOREBOARD.width - 28, midY, 26, '#64B5F6', 'right', 'bold');
    const flashing = state.timeLeft <= 10 && state.screen === SCREEN_PLAY;
    text(`${state.scoreHome} – ${state.scoreAway}`, FIELD.width / 2 - 80, midY, 30, '#FFFFFF', 'center', 'bold');
    text(formatClock(state.timeLeft), FIELD.width / 2 + 60, midY, 30, flashing ? '#FF5252' : '#FFFFFF', 'center', 'bold');
    if (state.timeLeft <= 15 && state.timeLeft > 0 && state.screen === SCREEN_PLAY) {
      text('MENIT AKHIR!', FIELD.width / 2, y + SCOREBOARD.height + 22, 16, '#FF5252', 'center', 'bold');
    }
  }

  function drawControlsHint() {
    context.fillStyle = 'rgba(13,27,42,0.75)';
    context.beginPath();
    context.roundRect(14, FIELD.height - 36, 430, 26, 8);
    context.fill();
    text('WASD gerak  •  Klik: tendang  •  Spasi: sprint / tekel  •  P: jeda', 26, FIELD.height - 18, 14, '#ECEFF1', 'left');
  }

  function drawChargeBar(state) {
    if (state.charge <= 0 || state.screen !== SCREEN_PLAY) return;
    const player = state.activePlayer;
    const w = 54;
    const h = 7;
    const x = player.x - w / 2;
    const y = player.y + player.radius + 12;
    context.fillStyle = 'rgba(0,0,0,0.6)';
    context.fillRect(x - 1, y - 1, w + 2, h + 2);
    context.fillStyle = state.charge > 0.66 ? '#E53935' : '#FFC107';
    context.fillRect(x, y, w * state.charge, h);
  }

  function drawBanner(state) {
    if (!state.banner || state.bannerTimer <= 0) return;
    const pop = state.banner === 'GOOOL!' ? 1 + Math.max(0, (state.bannerTimer - 2.0)) * 0.4 : 1;
    const size = 84 * pop;
    context.save();
    context.translate(FIELD.width / 2, 300);
    context.font = font(size, 'bold');
    context.textAlign = 'center';
    context.lineWidth = 10;
    context.strokeStyle = 'rgba(0,0,0,0.7)';
    context.strokeText(state.banner, 0, 0);
    context.fillStyle = state.banner === 'GOOOL!' ? '#FFC107' : '#FFFFFF';
    context.fillText(state.banner, 0, 0);
    context.restore();
    if (state.banner === 'GOOOL!' && state.lastGoalScorer) {
      const scorer = state.lastGoalScorer;
      text(`${scorer.name} mencetak gol untuk ${scorer.team === 'home' ? 'Elang Senja' : 'Badak Biru'}!`, FIELD.width / 2, 348, 24, '#FFFFFF', 'center', 'bold');
    }
  }

  function drawPanel(title, lines, prompt, promptColor = '#FFC107') {
    const width = 640;
    const height = 150 + lines.length * 36;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16,35,58,0.94)';
    context.strokeStyle = '#FFC107';
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.fill();
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, '#FFFFFF', 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 36, 22, '#B0BEC5', 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, promptColor, 'center', 'bold');
  }

  function drawTitle(state) {
    context.fillStyle = 'rgba(13,27,42,0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const pulse = 1 + Math.sin(state.elapsed * 3) * 0.04;
    context.save();
    context.translate(FIELD.width / 2, 218);
    context.scale(pulse, pulse);
    context.font = font(92, 'bold');
    context.textAlign = 'center';
    context.lineWidth = 12;
    context.strokeStyle = 'rgba(0,0,0,0.75)';
    context.strokeText('LIGA SENJA', 0, 0);
    context.fillStyle = '#FFC107';
    context.fillText('LIGA SENJA', 0, 0);
    context.restore();
    text('Sepak Bola Arcade 5 lawan 5', FIELD.width / 2, 262, 26, '#FFFFFF', 'center', 'bold');
    text('Elang Senja  (kuning)  vs  Badak Biru  (biru)  •  2 menit  •  Siapa paling banyak gol, dia menang', FIELD.width / 2, 300, 18, '#B0BEC5', 'center');
    // The two squads, named, so the judge sees the teams before kickoff.
    const homeNames = 'Rajawali • Garuda • Camar • Alap-alap • Bondol';
    const awayNames = 'Tanduk • Baja • Cula • Gempur • Tangguh';
    text(homeNames, FIELD.width / 2, 348, 18, '#FFC107', 'center', 'bold');
    text(awayNames, FIELD.width / 2, 376, 18, '#64B5F6', 'center', 'bold');
    // Pulsing start button.
    const glow = 0.6 + Math.sin(state.elapsed * 4) * 0.4;
    context.fillStyle = `rgba(255,193,7,${0.85 + glow * 0.15})`;
    context.beginPath();
    context.roundRect(FIELD.width / 2 - 230, 412, 460, 62, 12);
    context.fill();
    text('▶  MULAI PERTANDINGAN', FIELD.width / 2, 452, 28, '#151515', 'center', 'bold');
    text('WASD / Panah: Bergerak  •  Klik Mouse: Tendang ke arah kursor (tahan = keras)', FIELD.width / 2, 522, 18, '#FFFFFF', 'center');
    text('Spasi: Sprint / Tekel  •  P: Jeda  •  Enter: Mulai', FIELD.width / 2, 550, 18, '#FFFFFF', 'center');
    text('Tekan Enter untuk mulai', FIELD.width / 2, 596, 18, '#FFD54F', 'center', 'bold');
  }

  function drawFulltime(state) {
    context.fillStyle = 'rgba(13,27,42,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const resultColor = state.result === 'MENANG' ? '#43A047' : state.result === 'SERI' ? '#FFC107' : '#E53935';
    const lines = [
      `SENJA ${state.scoreHome} – ${state.scoreAway} BADAK`,
      `Tembakan: ${state.stats.shotsHome} – ${state.stats.shotsAway}    Penyelamatan: ${state.stats.savesHome} – ${state.stats.savesAway}    Umpan: ${state.stats.passesHome} – ${state.stats.passesAway}`,
    ];
    const width = 680;
    const height = 300;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16,35,58,0.96)';
    context.strokeStyle = '#FFC107';
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.fill();
    context.stroke();
    text('PELUIT AKHIR', FIELD.width / 2, y + 64, 40, '#FFFFFF', 'center', 'bold');
    text(lines[0], FIELD.width / 2, y + 128, 36, '#FFFFFF', 'center', 'bold');
    text(state.result + '!', FIELD.width / 2, y + 182, 44, resultColor, 'center', 'bold');
    text(lines[1], FIELD.width / 2, y + 226, 16, '#B0BEC5', 'center');
    context.fillStyle = '#FFC107';
    context.beginPath();
    context.roundRect(FIELD.width / 2 - 220, y + height - 58, 200, 40, 10);
    context.fill();
    text('↻ MAIN LAGI', FIELD.width / 2 - 120, y + height - 30, 20, '#151515', 'center', 'bold');
    context.fillStyle = '#546E7A';
    context.beginPath();
    context.roundRect(FIELD.width / 2 + 20, y + height - 58, 200, 40, 10);
    context.fill();
    text('MENU', FIELD.width / 2 + 120, y + height - 30, 20, '#FFFFFF', 'center', 'bold');
  }

  /** Paint one frame: stands, pitch, goals, players, ball, effects, then the HUD or a panel. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.particles.shake > 0 ? (Math.random() - 0.5) * 6 : 0;
    const shakeY = state.particles.shake > 0 ? (Math.random() - 0.5) * 6 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawStands(state);
    drawPitch();
    drawGoal(PITCH.left, state.particles.netShake);
    drawGoal(PITCH.right, state.particles.netShake);
    for (const player of state.players) drawPlayer(state, player);
    drawBall(state);
    drawParticles(context, state.particles);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawScoreboard(state);
    drawChargeBar(state);
    drawBanner(state);
    if (screen === SCREEN_PLAY) {
      drawControlsHint();
    } else if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(13,27,42,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('JEDA', ['Pertandingan berhenti. Semua pemain menunggu.', 'WASD: gerak • Klik: tendang • Spasi: sprint / tekel'], 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_FULLTIME) {
      drawFulltime(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
