// Liga Senja — ball physics: rolling friction, dribbling glue, kicks, bounces
// off the pitch walls, and the goal line itself.
import {
  BALL_FRICTION,
  BALL_MAX_SPEED,
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  PITCH,
  PITCH_CENTER,
} from './config.js';

export const GOAL_NONE = 0;
export const GOAL_HOME = 1;
export const GOAL_AWAY = 2;

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Send the ball toward a point at a given power, from its current spot. */
export function kickBallToward(ball, targetX, targetY, power) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / length) * power;
  ball.vy = (dy / length) * power;
  clampSpeed(ball);
}

/** Keep a slow ball glued to a dribbling player's feet, just ahead of them. */
export function glueBallToPlayer(ball, player, facingX, facingY) {
  const distance = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (distance < player.radius + BALL_RADIUS + 8 && ballSpeed(ball) < 320) {
    const ahead = 22;
    ball.x = player.x + facingX * ahead;
    ball.y = player.y + facingY * ahead;
    ball.vx = player.vx * 0.92;
    ball.vy = player.vy * 0.92;
  }
}

/**
 * Move the ball one step. Returns GOAL_HOME when Elang Senja scores (the ball
 * crossed the right line), GOAL_AWAY when Badak Biru scores, else GOAL_NONE.
 * The ball bounces off every wall except the two goal mouths.
 */
export function stepBall(ball, dt) {
  const drag = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const top = PITCH.y + BALL_RADIUS;
  const bottom = PITCH.y + PITCH.height - BALL_RADIUS;
  const left = PITCH.x + BALL_RADIUS;
  const right = PITCH.x + PITCH.width - BALL_RADIUS;
  const mouthTop = PITCH_CENTER.y - GOAL_MOUTH / 2;
  const mouthBottom = PITCH_CENTER.y + GOAL_MOUTH / 2;

  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.82;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.82;
  }

  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  if (ball.x < left) {
    if (inMouth) {
      // Inside the left net: let it travel in, then the world calls it a goal.
      if (ball.x < PITCH.x - GOAL_DEPTH) {
        ball.x = PITCH.x - GOAL_DEPTH;
        ball.vx = 0;
        ball.vy *= 0.5;
        return GOAL_AWAY;
      }
    } else {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.82;
    }
  } else if (ball.x > right) {
    if (inMouth) {
      if (ball.x > PITCH.x + PITCH.width + GOAL_DEPTH) {
        ball.x = PITCH.x + PITCH.width + GOAL_DEPTH;
        ball.vx = 0;
        ball.vy *= 0.5;
        return GOAL_HOME;
      }
    } else {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.82;
    }
  }
  return GOAL_NONE;
}

/** Push a player out of the ball and hand it some of the player's speed. A slow
 * ball only ever gets a gentle nudge (a touch is not a kick); a fast ball keeps
 * its speed and is merely deflected. A hard shot flies straight through an
 * outfield player: only the goalkeeper's dive can stop it. */
export function collidePlayerBall(player, ball) {
  if (ballSpeed(ball) > 420) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = player.radius + BALL_RADIUS;
  if (distance >= minDistance || distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  ball.x = player.x + nx * minDistance;
  ball.y = player.y + ny * minDistance;
  const before = ballSpeed(ball);
  const push = Math.hypot(player.vx, player.vy);
  if (push > 30) {
    ball.vx += nx * push * 0.55 + player.vx * 0.35;
    ball.vy += ny * push * 0.55 + player.vy * 0.35;
    // A touch never turns a slow ball into a shot.
    if (before < 300) {
      const after = ballSpeed(ball);
      if (after > 320) {
        ball.vx = (ball.vx / after) * 320;
        ball.vy = (ball.vy / after) * 320;
      }
    } else {
      clampSpeed(ball);
    }
  }
  return true;
}

/** Keep a player inside the pitch (goalkeepers may step into their own net). */
export function clampPlayerToPitch(player) {
  const margin = player.radius;
  player.x = Math.max(PITCH.x - GOAL_DEPTH + margin, Math.min(PITCH.x + PITCH.width + GOAL_DEPTH - margin, player.x));
  player.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.height - margin, player.y));
}

/** Separate two overlapping players with a gentle push. The ball carrier and
 * the player-controlled star hold their ground: only the other player gives way. */
export function separatePlayers(a, b, owner, activePlayer) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = a.radius + b.radius - 4;
  if (distance >= minDistance || distance === 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const overlap = minDistance - distance;
  const aHolds = a === owner || a === activePlayer;
  const bHolds = b === owner || b === activePlayer;
  if (aHolds && !bHolds) {
    // Push b out along the line, plus a sideways slide so a chaser whose
    // target lies beyond the holder can get around them instead of being
    // pinned against them step after step.
    const side = b.y - a.y >= 0 ? 1 : -1;
    b.x += nx * overlap;
    b.y += ny * overlap + side * overlap * 0.6;
  } else if (bHolds && !aHolds) {
    const side = a.y - b.y >= 0 ? 1 : -1;
    a.x -= nx * overlap;
    a.y -= ny * overlap + side * overlap * 0.6;
  } else if (!aHolds && !bHolds) {
    const push = overlap / 2;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
  }
}
