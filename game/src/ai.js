// Team AI and the autopilot that plays the home side in tests and screenshot
// scenes. Teammates hold their formation and shift with the ball, the nearest
// one chases when the ball is loose; opponents press the carrier, pass out of
// trouble and shoot when they are close; keepers hold the line between ball
// and goal and dive at fast shots.
import { AI, BALL_RADIUS, FIELD, FORMATION_HOME, PITCH, PLAYER } from './config.js';
import { goalMouth, kickBall } from './physics.js';
import { spawnDust } from './particles.js';

export const EVENT_KICK = 4;
export const EVENT_SAVE = 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The x of the goal a team attacks, and the x of the goal it defends. */
export function attackGoalX(team) {
  return team === 'home' ? PITCH.right : PITCH.left;
}

export function ownGoalX(team) {
  return team === 'home' ? PITCH.left : PITCH.right;
}

/** Steer a player toward (tx, ty) at up to `speed`, with acceleration and a facing. */
export function steer(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.vx *= Math.pow(0.0001, dt);
    player.vy *= Math.pow(0.0001, dt);
    return;
  }
  const wantX = (dx / d) * speed;
  const wantY = (dy / d) * speed;
  const rate = Math.min(1, (PLAYER.accel * dt) / speed);
  player.vx += (wantX - player.vx) * rate;
  player.vy += (wantY - player.vy) * rate;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.facingX = dx / d;
  player.facingY = dy / d;
}

/** Base formation spot for a player: home spots as drawn, away mirrored. */
export function formationSpot(player) {
  const base = FORMATION_HOME[player.num - 1];
  if (player.team === 'home') return { x: base.x, y: base.y };
  return { x: FIELD.width - base.x, y: base.y };
}

/** The nearest player of a team to the ball. */
export function nearestToBall(state, team) {
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (player.team !== team) continue;
    const d = dist(player, state.ball);
    if (d < bestDist) {
      best = player;
      bestDist = d;
    }
  }
  return best;
}

/** The most open teammate ahead of `player`, for a pass out of pressure. */
function openTeammate(state, player) {
  const dir = player.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate === player || mate.keeper) continue;
    const forward = (mate.x - player.x) * dir;
    if (forward < 30) continue;
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === player.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(mate, foe));
    }
    const score = nearestFoe + forward * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function shootAtGoal(state, player, random) {
  const goalX = attackGoalX(player.team);
  const mouth = goalMouth();
  const corner = random() < 0.5 ? mouth.top + 22 : mouth.bottom - 22;
  const aimY = corner + (random() - 0.5) * AI.shootError;
  const power = 0.75 + random() * 0.25;
  kickBall(state, player, goalX, aimY, power);
  state.stats[player.team === 'home' ? 'shotsHome' : 'shotsAway'] += 1;
  return EVENT_KICK;
}

function passTo(state, player, mate, random) {
  const lead = 30 + random() * 20;
  const tx = mate.x + mate.facingX * lead;
  const ty = mate.y + mate.facingY * lead;
  const d = dist(player, { x: tx, y: ty });
  const power = clamp(d / 700, 0.25, 0.8);
  kickBall(state, player, tx, ty, power);
  state.stats[player.team === 'home' ? 'passesHome' : 'passesAway'] += 1;
  return EVENT_KICK;
}

/** What an AI-controlled ball carrier does: shoot in range, pass under pressure, else dribble upfield. */
function carrierDecision(state, player, dt, random) {
  const goalX = attackGoalX(player.team);
  const goalDist = Math.hypot(goalX - player.x, PITCH.centerY - player.y);
  if (goalDist < AI.shootRange && Math.abs(player.y - PITCH.centerY) < 200) {
    return shootAtGoal(state, player, random);
  }
  let nearestFoe = Infinity;
  for (const foe of state.players) {
    if (foe.team !== player.team) nearestFoe = Math.min(nearestFoe, dist(player, foe));
  }
  if (nearestFoe < 55) {
    const mate = openTeammate(state, player);
    if (mate) return passTo(state, player, mate, random);
  }
  const dir = player.team === 'home' ? 1 : -1;
  steer(player, player.x + dir * 200, PITCH.centerY + (player.y - PITCH.centerY) * 0.5, PLAYER.speed, dt);
  return 0;
}

/**
 * A kick the world triggers for the active player (autopilot or a scripted
 * shot): shoot when in range, pass to the open teammate under pressure, else
 * shoot anyway — the player asked for a kick, so the ball goes upfield.
 */
export function doKick(state, player, random) {
  const goalX = attackGoalX(player.team);
  const goalDist = Math.hypot(goalX - player.x, PITCH.centerY - player.y);
  if (goalDist < AI.shootRange && Math.abs(player.y - PITCH.centerY) < 210) {
    return shootAtGoal(state, player, random);
  }
  let nearestFoe = Infinity;
  for (const foe of state.players) {
    if (foe.team !== player.team) nearestFoe = Math.min(nearestFoe, dist(player, foe));
  }
  if (nearestFoe < 55) {
    const mate = openTeammate(state, player);
    if (mate) return passTo(state, player, mate, random);
  }
  return shootAtGoal(state, player, random);
}

/** A keeper holds the line between ball and goal, and dives at a fast incoming shot. */
function updateKeeper(state, keeper, dt) {
  const ball = state.ball;
  const goalX = ownGoalX(keeper.team);
  const mouth = goalMouth();
  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    // Dive at the spot picked when the dive started — the keeper commits and
    // can guess wrong, which is what lets a well-placed shot in.
    const dx = goalX - keeper.x;
    const dy = (keeper.diveTargetY ?? PITCH.centerY) - keeper.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      keeper.vx = (dx / d) * PLAYER.diveSpeed;
      keeper.vy = (dy / d) * PLAYER.diveSpeed;
    } else {
      keeper.vx *= 0.8;
      keeper.vy *= 0.8;
    }
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    return;
  }
  // Stand on the ball-to-goal line, a step in front of the line, tracking the
  // ball's height so a corner shot does not catch the keeper flat-footed.
  const lineY = PITCH.centerY + (ball.y - PITCH.centerY) * 0.45;
  const homeX = goalX + (keeper.team === 'home' ? 26 : -26);
  const targetY = clamp(lineY, mouth.top + 24, mouth.bottom - 24);
  steer(keeper, homeX, targetY, PLAYER.keeperSpeed, dt);

  // A fast ball heading for this goal, close enough: pick where it will cross
  // the line — with a guess error — and dive there.
  if (!ball.owner && ball.vx !== 0) {
    const towardGoal = keeper.team === 'home' ? ball.vx < -350 : ball.vx > 350;
    const nearGoal = keeper.team === 'home' ? ball.x < goalX + 300 : ball.x > goalX - 300;
    if (towardGoal && nearGoal) {
      const timeToLine = Math.abs((goalX - ball.x) / ball.vx);
      const crossY = ball.y + ball.vy * timeToLine;
      if (crossY > mouth.top - 30 && crossY < mouth.bottom + 30) {
        keeper.diveTargetY = clamp(crossY + (state.random() - 0.5) * 80, mouth.top + 8, mouth.bottom - 8);
        keeper.diveTimer = PLAYER.diveTime;
        keeper.diving = true;
      }
    }
  }
}

/**
 * Move every player the human does not control: teammates keep shape and chase
 * when closest, opponents press and shoot, keepers guard their line. Returns
 * event flags (a kick happened, ...).
 */
export function updateAI(state, dt, random) {
  let events = 0;
  const ball = state.ball;
  const owner = ball.owner;
  for (const player of state.players) {
    if (player === state.activePlayer) continue;
    if (player.keeper) {
      updateKeeper(state, player, dt);
      continue;
    }
    if (owner && owner === player) {
      events |= carrierDecision(state, player, dt, random);
      continue;
    }
    if (!owner) {
      const nearest = nearestToBall(state, player.team);
      if (nearest === player) {
        steer(player, ball.x, ball.y, PLAYER.speed * 1.05, dt);
        continue;
      }
    } else if (owner.team !== player.team) {
      // Press the carrier when closest to him; close enough, take the ball.
      const chaser = nearestToBall(state, player.team);
      if (chaser === player) {
        if (dist(player, owner) < PLAYER.tackleRange && player.tackleCooldown <= 0 && state.kickoffProtect <= 0) {
          player.tackleCooldown = PLAYER.tackleCooldown;
          state.ball.owner = player;
          state.ball.vx = 0;
          state.ball.vy = 0;
          owner.x -= player.facingX * 14;
          owner.y -= player.facingY * 14;
          spawnDust(state.particles, owner.x, owner.y);
          continue;
        }
        steer(player, owner.x, owner.y, PLAYER.speed * 1.08, dt);
        continue;
      }
    } else {
      // Our teammate has it: open up ahead of the ball.
      const spot = formationSpot(player);
      const shift = (ball.x - PITCH.centerX) * 0.22;
      const ahead = player.team === 'home' ? 60 : -60;
      steer(player, spot.x + shift + ahead, spot.y + (ball.y - PITCH.centerY) * 0.15, PLAYER.speed * 0.9, dt);
      continue;
    }
    // Hold formation, shifted toward the ball.
    const spot = formationSpot(player);
    const shift = (ball.x - PITCH.centerX) * 0.22;
    steer(player, spot.x + shift, spot.y + (ball.y - PITCH.centerY) * 0.15, PLAYER.speed * 0.85, dt);
  }
  return events;
}

/**
 * A diving keeper who meets a fast ball parries it away from goal. Only a ball
 * actually heading for the goal counts as a save: a fast pass across the box
 * flies past him instead. Returns true when a save happened.
 */
export function keeperSaveCheck(state) {
  const ball = state.ball;
  if (ball.owner) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 300) return false;
  for (const keeper of state.players) {
    if (!keeper.keeper) continue;
    const goalX = ownGoalX(keeper.team);
    const towardGoal = keeper.team === 'home' ? ball.vx < 0 : ball.vx > 0;
    if (!towardGoal) continue;
    const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const crossY = ball.y + ball.vy * timeToLine;
    const mouth = goalMouth();
    if (crossY < mouth.top - 40 || crossY > mouth.bottom + 40) continue;
    const d = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    if (d < keeper.radius + BALL_RADIUS + 12) {
      const away = keeper.team === 'home' ? 1 : -1;
      const push = 520;
      ball.vx = away * push + (state.random() - 0.5) * 120;
      ball.vy = (ball.y < PITCH.centerY ? -1 : 1) * 260 + (state.random() - 0.5) * 120;
      ball.x = keeper.x + away * (keeper.radius + BALL_RADIUS + 4);
      ball.kickGracePlayer = keeper;
      ball.kickGrace = 0.2;
      keeper.diveTimer = Math.max(keeper.diveTimer, 0.3);
      keeper.diving = true;
      state.stats[keeper.team === 'home' ? 'savesHome' : 'savesAway'] += 1;
      return true;
    }
  }
  return false;
}

/**
 * The autopilot that plays the home side in headless tests and screenshot
 * scenes: chase the ball, dribble upfield, shoot in range, tackle by sprinting
 * into the carrier. Same rules as a human, through the same input shape.
 */
export function autopilotInput(state) {
  const active = state.activePlayer;
  const ball = state.ball;
  const owner = ball.owner;
  const goalX = attackGoalX('home');
  const out = { mx: 0, my: 0, sprint: false, kick: false };

  function toward(tx, ty, sprint) {
    const dx = tx - active.x;
    const dy = ty - active.y;
    const d = Math.hypot(dx, dy) || 1;
    out.mx = dx / d;
    out.my = dy / d;
    out.sprint = sprint;
  }

  if (owner === active) {
    const goalDist = Math.hypot(goalX - active.x, PITCH.centerY - active.y);
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team !== 'home') nearestFoe = Math.min(nearestFoe, dist(active, foe));
    }
    if (goalDist < 300 && Math.abs(active.y - PITCH.centerY) < 210) {
      out.kick = true;
      return out;
    }
    if (nearestFoe < 48) {
      out.kick = true;
      return out;
    }
    toward(goalX, PITCH.centerY + (active.y - PITCH.centerY) * 0.4, nearestFoe < 90);
    return out;
  }
  if (owner && owner.team === 'away') {
    toward(owner.x, owner.y, true);
    return out;
  }
  if (owner && owner.team === 'home') {
    // A teammate has it: move upfield to offer a pass.
    toward(active.x + 160, active.y + (ball.y - PITCH.centerY) * 0.2, false);
    return out;
  }
  toward(ball.x, ball.y, true);
  return out;
}
