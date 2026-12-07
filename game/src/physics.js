// Ball physics and body contact, with no drawing and no input in it: the ball
// rolls with friction, bounces off the pitch walls except through a goal
// mouth, and is trapped and dribbled by the player it touches. A kicked ball
// is too fast to be trapped until it slows, and the kicker cannot catch his
// own kick for a quarter of a second, so a shot never dies on the shooter's
// own boots.
import { BALL, BALL_RADIUS, GOAL, KICK, PITCH, PLAYER_RADIUS } from './config.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Launch the ball from `player` toward (targetX, targetY). power is 0..1:
 * 0 is a tap pass, 1 is a full charged shot. The ball leaves the owner's feet.
 */
export function kickBall(state, player, targetX, targetY, power) {
  const ball = state.ball;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = KICK.minPower + (KICK.maxPower - KICK.minPower) * clamp(power, 0, 1);
  ball.owner = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.x = player.x + (dx / dist) * (PLAYER_RADIUS + BALL_RADIUS + 2);
  ball.y = player.y + (dy / dist) * (PLAYER_RADIUS + BALL_RADIUS + 2);
  ball.kickGracePlayer = player;
  ball.kickGrace = KICK.graceTime;
  ball.lastTouch = player;
  return speed;
}

/** Goal mouth vertical span, in field coordinates. */
export function goalMouth() {
  const half = GOAL.mouth / 2;
  return { top: PITCH.centerY - half, bottom: PITCH.centerY + half };
}

/**
 * Move the free ball one step. Returns 'home' when the ball crossed the right
 * line inside the mouth (Elang Senja score), 'away' for the left line, and
 * null otherwise. The ball bounces off every wall and post.
 */
export function updateBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) return null;
  if (ball.kickGrace > 0) ball.kickGrace = Math.max(0, ball.kickGrace - dt);
  const decay = Math.pow(BALL.friction, dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const mouth = goalMouth();
  const r = BALL_RADIUS;

  // Top and bottom walls always bounce.
  if (ball.y < PITCH.top + r) {
    ball.y = PITCH.top + r;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  } else if (ball.y > PITCH.bottom - r) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }

  // Goal lines: inside the mouth the ball goes in; outside it bounces.
  if (ball.x < PITCH.left + r) {
    if (ball.y > mouth.top + 4 && ball.y < mouth.bottom - 4) return 'away';
    ball.x = PITCH.left + r;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  } else if (ball.x > PITCH.right - r) {
    if (ball.y > mouth.top + 4 && ball.y < mouth.bottom - 4) return 'home';
    ball.x = PITCH.right - r;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }

  // The posts: a ball hitting the mouth's edge pings away instead of scoring.
  for (const edge of [mouth.top, mouth.bottom]) {
    const nearPost =
      (Math.abs(ball.x - PITCH.left) < r + 6 || Math.abs(ball.x - PITCH.right) < r + 6) &&
      Math.abs(ball.y - edge) < r + 4;
    if (nearPost) {
      ball.vx = -ball.vx * 0.6;
      ball.vy = (ball.y < edge ? -1 : 1) * Math.abs(ball.vy) * 0.6 + (ball.y < edge ? -60 : 60);
    }
  }
  return null;
}

/**
 * A slow free ball is trapped by the nearest player inside reach and becomes
 * his to dribble. A fast ball flies straight through (no tunnelling catch),
 * and the kicker cannot trap his own kick while the grace timer runs.
 */
export function trapBall(state) {
  const ball = state.ball;
  if (ball.owner) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.trapSpeed) return null;
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (ball.kickGrace > 0 && player === ball.kickGracePlayer) continue;
    if (player.diveTimer > 0) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    const reach = player.radius + BALL_RADIUS + 6;
    if (dist < reach && dist < bestDist) {
      best = player;
      bestDist = dist;
    }
  }
  if (!best) return null;
  ball.owner = best;
  ball.vx = 0;
  ball.vy = 0;
  ball.lastTouch = best;
  return best;
}

/** Push overlapping players apart so a chaser slides around the carrier instead of sticking to him. */
export function separatePlayers(state) {
  const players = state.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Keep every player inside the pitch (keepers may step a little into the net). */
export function clampPlayers(state) {
  for (const player of state.players) {
    const margin = player.keeper ? GOAL.depth : 0;
    player.x = clamp(player.x, PITCH.left - margin, PITCH.right + margin);
    player.y = clamp(player.y, PITCH.top, PITCH.bottom);
  }
}
