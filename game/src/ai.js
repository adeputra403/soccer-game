// Liga Senja — the brains: teammate positioning, opponent pressing and shooting,
// goalkeeper dives, and the autopilot that plays the home team for screenshots.
import {
  AI_SPEED,
  GOALKEEPER_DIVE_SPEED,
  GOALKEEPER_SPEED,
  GOAL_MOUTH,
  PITCH,
  PITCH_CENTER,
  PLAYER_RADIUS,
  SPRINT_SPEED,
  WALK_SPEED,
} from './config.js';
import { ballSpeed } from './physics.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Steer a player toward a point at a speed; returns true once it arrives. */
export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const length = Math.hypot(dx, dy);
  if (length < 6) {
    player.vx = 0;
    player.vy = 0;
    return true;
  }
  player.vx = (dx / length) * speed;
  player.vy = (dy / length) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.facingX = dx / length;
  player.facingY = dy / length;
  return false;
}

/** The player of a team nearest the ball (goalkeepers count only near their goal). */
export function nearestToBall(players, team, ball, includeKeeper) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team) continue;
    if (player.keeper && !includeKeeper) continue;
    const d = distance(player, ball);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

/** Which goal a team attacks: the point at the middle of that goal mouth. */
export function attackGoal(team) {
  return team === 'home'
    ? { x: PITCH.x + PITCH.width, y: PITCH_CENTER.y }
    : { x: PITCH.x, y: PITCH_CENTER.y };
}

function ownGoal(team) {
  return team === 'home'
    ? { x: PITCH.x, y: PITCH_CENTER.y }
    : { x: PITCH.x + PITCH.width, y: PITCH_CENTER.y };
}

/**
 * A tackle: when a defender is close to the carrier and their cooldown is
 * ready, the ball is knocked loose past them, toward their own goal side.
 * Returns true when a steal happened.
 */
export function tryTackle(world, tackler, carrier, dt) {
  tackler.tackleCooldown = Math.max(0, tackler.tackleCooldown - dt);
  if (!carrier || carrier.team === tackler.team) return false;
  // Only a carrier who still has the ball can be tackled: a ball that was
  // just kicked is already flying away and must not be knocked back.
  if (world.ballOwner !== carrier) return false;
  if (tackler.tackleCooldown > 0) return false;
  if (distance(tackler, carrier) > 52) return false;
  const ball = world.ball;
  // The ball is knocked back the way the carrier came — a tackle that sent
  // it past the tackler would hand the attacker a free run on goal.
  const dx = carrier.x - tackler.x;
  const dy = carrier.y - tackler.y;
  const length = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / length) * 430;
  ball.vy = (dy / length) * 430;
  tackler.tackleCooldown = 1.2;
  return true;
}

/** The spot a presser holds: goal-side of the carrier, a boot's length away. */
function pressSpot(carrier, goal) {
  const dx = goal.x - carrier.x;
  const dy = goal.y - carrier.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: carrier.x + (dx / length) * 46, y: carrier.y + (dy / length) * 46 };
}

/**
 * A goalkeeper holds the line, tracks the ball, and dives at a fast ball heading
 * for the goal. Returns true when it touched a shot (a save).
 */
export function updateGoalkeeperAI(world, keeper, dt) {
  const ball = world.ball;
  const goal = ownGoal(keeper.team);
  const inward = keeper.team === 'home' ? 1 : -1;
  const baseX = goal.x + inward * 30;
  // A goalkeeper who collects the ball clears it upfield at once.
  if (world.ballOwner === keeper) {
    const upfieldX = keeper.team === 'home' ? 900 : 380;
    const upfieldY = PITCH_CENTER.y + world.random.range(-140, 140);
    world.kickBall(keeper, upfieldX, upfieldY, 640);
    return false;
  }
  const targetY = Math.max(
    PITCH_CENTER.y - GOAL_MOUTH / 2 + 12,
    Math.min(PITCH_CENTER.y + GOAL_MOUTH / 2 - 12, ball.y),
  );
  const incoming =
    ballSpeed(ball) > 380 &&
    ((keeper.team === 'home' && ball.vx < -80) || (keeper.team === 'away' && ball.vx > 80)) &&
    distance(ball, goal) < 300;
  if (incoming) {
    // Dive at where the ball will cross the line. The keeper commits to one
    // dive: the target is picked once per shot, with a real chance of
    // guessing the wrong corner — a keeper who re-aimed every step would
    // never be beaten.
    if (!keeper.diveLock) {
      const timeToLine = Math.abs((goal.x - ball.x) / (ball.vx || 1));
      const interceptY = ball.y + ball.vy * timeToLine;
      keeper.diveTargetY = interceptY + world.random.range(-45, 45);
      keeper.diveLock = true;
    }
    movePlayerToward(keeper, baseX, keeper.diveTargetY, GOALKEEPER_DIVE_SPEED, dt);
    if (distance(keeper, ball) < keeper.radius + 16) {
      ball.vx = -ball.vx * 0.45 + inward * 160;
      ball.vy += (world.random.next() - 0.5) * 260;
      if (keeper.team === 'home') world.stats.savesHome += 1;
      else world.stats.savesAway += 1;
      world.onSave(keeper);
      return true;
    }
    return false;
  }
  movePlayerToward(keeper, baseX, targetY, GOALKEEPER_SPEED, dt);
  keeper.diveLock = false;
  keeper.diveTargetY = null;
  return false;
}

/** Teammates of the player: hold shape, support the attack, cover the defence. */
export function updateTeammateAI(world, dt) {
  const ball = world.ball;
  const owner = world.ballOwner;
  for (const player of world.players) {
    if (player.team !== 'home' || player.keeper) continue;
    if (player === world.activePlayer) continue;
    // A teammate with the ball attacks: dribble at the goal and shoot.
    if (owner === player) {
      carrierDribbleAndShoot(world, player, dt);
      continue;
    }
    const shift = (ball.x - PITCH_CENTER.x) / PITCH.width;
    if (owner && owner.team === 'home') {
      // Attack: push up with the ball, spread wide, offer a pass.
      const targetX = player.homeX + shift * 260 + (player.role === 'STRIKER' ? 120 : 40);
      const lane = player.role === 'BEK' ? 0.6 : 1;
      const targetY = PITCH_CENTER.y + (player.homeY - PITCH_CENTER.y) * lane;
      movePlayerToward(player, targetX, targetY, AI_SPEED, dt);
    } else if (owner && owner.team === 'away') {
      // Defend: the nearest outfielder presses goal-side and tackles, the rest drop back.
      const nearest = nearestToBall(world.players, 'home', ball, false);
      if (player === nearest) {
        const spot = pressSpot(owner, ownGoal('home'));
        movePlayerToward(player, spot.x, spot.y, AI_SPEED * 1.08, dt);
        tryTackle(world, player, owner, dt);
      } else {
        const goal = ownGoal('home');
        const targetX = player.homeX * 0.55 + ball.x * 0.2 + goal.x * 0.25;
        const targetY = player.homeY * 0.8 + ball.y * 0.2;
        movePlayerToward(player, targetX, targetY, AI_SPEED, dt);
      }
    } else {
      // Loose ball: the nearest chases, the rest hold their shape.
      const nearest = nearestToBall(world.players, 'home', ball, false);
      if (player === nearest) {
        movePlayerToward(player, ball.x, ball.y, AI_SPEED * 1.1, dt);
      } else {
        movePlayerToward(player, player.homeX + shift * 120, player.homeY, AI_SPEED, dt);
      }
    }
  }
}

/** The away team: press the carrier, dribble at the goal, shoot when close. */
export function updateOpponentAI(world, dt) {
  const ball = world.ball;
  const owner = world.ballOwner;
  for (const player of world.players) {
    if (player.team !== 'away' || player.keeper) continue;
    if (owner && owner.team === 'away') {
      if (player === owner) {
        // The carrier drives at the home goal and shoots from range.
        carrierDribbleAndShoot(world, player, dt);
      } else {
        const shift = (ball.x - PITCH_CENTER.x) / PITCH.width;
        const targetX = player.homeX + shift * 220 - 60;
        const targetY = player.homeY;
        movePlayerToward(player, targetX, targetY, AI_SPEED, dt);
      }
    } else if (owner && owner.team === 'home') {
      // Press: nearest hunts the carrier from the goal side and tackles, the
      // next cuts the lane to goal.
      const nearest = nearestToBall(world.players, 'away', ball, false);
      if (player === nearest) {
        const spot = pressSpot(owner, ownGoal('away'));
        movePlayerToward(player, spot.x, spot.y, AI_SPEED * 1.12, dt);
        tryTackle(world, player, owner, dt);
      } else {
        const goal = ownGoal('home');
        const laneX = (owner.x + goal.x) / 2;
        const laneY = (owner.y + goal.y) / 2;
        movePlayerToward(player, laneX, laneY, AI_SPEED * 0.9, dt);
      }
    } else {
      const nearest = nearestToBall(world.players, 'away', ball, false);
      if (player === nearest) {
        movePlayerToward(player, ball.x, ball.y, AI_SPEED * 1.1, dt);
      } else {
        movePlayerToward(player, player.homeX, player.homeY, AI_SPEED, dt);
      }
    }
  }
}

/** The ball carrier drives at the goal they attack and shoots from range. */
function carrierDribbleAndShoot(world, player, dt) {
  const goal = attackGoal(player.team);
  const goalDistance = distance(player, goal);
  if (goalDistance < 340) {
    // Shoot at the corner farthest from the goalkeeper.
    const keeper = world.players.find((p) => p.team !== player.team && p.keeper);
    const side = keeper && keeper.y < PITCH_CENTER.y ? 1 : -1;
    const aimY = PITCH_CENTER.y + side * (GOAL_MOUTH / 2 - 18);
    world.kickBall(player, goal.x, aimY, 840 + world.random.range(0, 100));
    // kickBall itself counts the shot; nothing to add here.
  } else {
    movePlayerToward(player, goal.x, goal.y, AI_SPEED * 1.05, dt);
  }
}
export function choosePassTarget(world, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== passer.team || mate === passer || mate.keeper) continue;
    const goal = attackGoal(passer.team);
    const forward = passer.team === 'home' ? mate.x - passer.x : passer.x - mate.x;
    let nearestFoe = Infinity;
    for (const foe of world.players) {
      if (foe.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate, foe));
    }
    const score = forward * 0.6 + nearestFoe * 1.4 + distance(mate, goal) * -0.05;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * The autopilot: plays the home team for deterministic screenshots. It dribbles
 * at the away goal, passes when pressed, sidesteps around a presser when there
 * is no pass on, and shoots from range at a corner.
 */
export function autopilotInput(world, dt) {
  const ball = world.ball;
  const active = world.activePlayer;
  const goal = attackGoal('home');
  const now = world.elapsed;
  const out = { mx: 0, my: 0, kick: null, sprint: false };
  if (!active) return out;

  const owner = world.ballOwner;
  const activeHasBall = owner === active;
  const ballDistance = distance(active, ball);
  const presser = nearestToBall(world.players, 'away', active, false);
  const presserDistance = presser ? distance(presser, active) : Infinity;

  if (activeHasBall) {
    const goalDistance = distance(active, goal);
    if (goalDistance < 340 && now - world.lastKickAt > 1.0) {
      // Shoot at the corner farthest from the goalkeeper.
      const keeper = world.players.find((p) => p.team !== 'home' && p.keeper);
      const side = keeper && keeper.y < PITCH_CENTER.y ? 1 : -1;
      const aimY = PITCH_CENTER.y + side * (GOAL_MOUTH / 2 - 20);
      out.kick = { x: goal.x, y: aimY, power: 880 };
      return out;
    }
    if (presserDistance < 55 && now - world.lastKickAt > 1.0) {
      const target = choosePassTarget(world, active);
      if (target) {
        out.kick = { x: target.x, y: target.y, power: 520 };
        world.stats.passesHome += 1;
        return out;
      }
      // No pass on: sidestep around the presser instead of running into them.
      const side = active.y < PITCH_CENTER.y ? 1 : -1;
      out.mx = 0.5;
      out.my = side;
      out.sprint = true;
    } else {
      // Dribble at the goal, veering around anyone standing straight ahead.
      out.mx = goal.x - active.x;
      out.my = (goal.y - active.y) * 0.35;
      if (presser && presserDistance < 80 && presser.x > active.x) {
        out.my += (active.y < PITCH_CENTER.y ? 1 : -1) * 0.9;
      }
      out.sprint = ballDistance > 120;
    }
  } else if (owner && owner.team === 'away') {
    // Chase the carrier down; sprint in close so the tackle can land.
    out.mx = owner.x - active.x;
    out.my = owner.y - active.y;
    out.sprint = ballDistance > 150 || ballDistance < 90;
  } else {
    out.mx = ball.x - active.x;
    out.my = ball.y - active.y;
    out.sprint = ballDistance > 180;
  }
  const length = Math.hypot(out.mx, out.my) || 1;
  out.mx /= length;
  out.my /= length;
  return out;
}

/** How fast the active player runs right now (sprint costs stamina). */
export function activePlayerSpeed(world, sprinting) {
  if (sprinting && world.activePlayer && world.activePlayer.stamina > 1) return SPRINT_SPEED;
  return WALK_SPEED;
}

export { PLAYER_RADIUS };
