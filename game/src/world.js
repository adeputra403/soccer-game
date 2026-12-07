// Liga Senja's rules and state, with no drawing and no browser in it: two
// squads of five, a ball, a two-minute clock, goals, kickoffs and a full-time
// whistle. step() advances one fixed step and returns what happened as bit
// flags, so the caller can play sounds without the world knowing about audio.
import {
  AI,
  AWAY,
  BALL_RADIUS,
  FIELD,
  FORMATION_HOME,
  HOME,
  KEEPER_RADIUS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  PLAYER_RADIUS,
  ROSTER_AWAY,
  ROSTER_HOME,
} from './config.js';
import { kickBall, separatePlayers, trapBall, updateBall } from './physics.js';
import { autopilotInput, doKick, keeperSaveCheck, nearestToBall, updateAI } from './ai.js';
import { addShake, createParticles, spawnConfetti, spawnDust, spawnFirework, spawnSpeedLines, spawnTrailDot, updateParticles } from './particles.js';

export const EVENT_GOAL = 1;
export const EVENT_SAVE = 2;
export const EVENT_KICK = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_TICK = 32;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function makePlayer(roster, team, spot) {
  const keeper = roster.num === 1;
  return {
    team: team.key,
    num: roster.num,
    name: roster.name,
    role: roster.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    facingX: team.attack,
    facingY: 0,
    radius: (keeper ? KEEPER_RADIUS : PLAYER_RADIUS) * roster.size,
    color: keeper ? team.keeperColor : team.color,
    numColor: keeper ? '#FFFFFF' : team.numColor,
    keeper,
    shoe: roster.shoe,
    headband: roster.headband,
    size: roster.size,
    stamina: PLAYER.staminaMax,
    tackleCooldown: 0,
    diveTimer: 0,
    diving: false,
    celebrate: 0,
  };
}

function makeCrowd(random) {
  const crowd = [];
  for (let i = 0; i < 220; i += 1) {
    const top = i % 2 === 0;
    crowd.push({
      x: 60 + random() * (FIELD.width - 120),
      y: top ? 14 + random() * 44 : FIELD.height - 58 + random() * 44,
      color: ['#FFD54F', '#FF8A65', '#4FC3F7', '#F06292', '#AED581', '#FFF176'][i % 6],
      phase: random() * Math.PI * 2,
      size: 3 + random() * 3,
    });
  }
  return crowd;
}

export function createWorld(random) {
  const players = [];
  for (let i = 0; i < 5; i += 1) {
    players.push(makePlayer(ROSTER_HOME[i], HOME, FORMATION_HOME[i]));
    const awaySpot = { x: FIELD.width - FORMATION_HOME[i].x, y: FORMATION_HOME[i].y };
    players.push(makePlayer(ROSTER_AWAY[i], AWAY, awaySpot));
  }
  const state = {
    random,
    screen: SCREEN_TITLE,
    phase: 'kickoff',
    phaseTimer: 0,
    timeLeft: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    result: '',
    players,
    ball: { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, owner: null, lastTouch: null, kickGracePlayer: null, kickGrace: 0 },
    activePlayer: players[4],
    ballOwner: null,
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, savesHome: 0, savesAway: 0 },
    banner: '',
    bannerTimer: 0,
    lastGoalScorer: null,
    lastGoalTeam: '',
    crowd: makeCrowd(random),
    crowdEnergy: 0.15,
    particles: createParticles(),
    charge: 0,
    tickSecond: -1,
    fireworkTimer: 0,
    elapsed: 0,
  };

  function resetPositions(kickoffTeam) {
    for (let i = 0; i < 5; i += 1) {
      const home = players[i * 2];
      const away = players[i * 2 + 1];
      home.x = FORMATION_HOME[i].x;
      home.y = FORMATION_HOME[i].y;
      away.x = FIELD.width - FORMATION_HOME[i].x;
      away.y = FORMATION_HOME[i].y;
      home.vx = 0;
      home.vy = 0;
      away.vx = 0;
      away.vy = 0;
      home.diveTimer = 0;
      away.diveTimer = 0;
      home.diving = false;
      away.diving = false;
      home.celebrate = 0;
      away.celebrate = 0;
    }
    // The kickoff striker stands just behind the ball at the centre spot.
    const striker = kickoffTeam === 'home' ? players[8] : players[9];
    striker.x = PITCH.centerX - (kickoffTeam === 'home' ? 26 : -26);
    striker.y = PITCH.centerY;
    state.ball.x = PITCH.centerX;
    state.ball.y = PITCH.centerY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = striker;
    state.ball.lastTouch = striker;
    state.ballOwner = striker;
    state.activePlayer = kickoffTeam === 'home' ? striker : nearestToBall(state, 'home');
    // A second of grace after every kickoff: the carrier gets a first touch
    // before anyone can tackle him.
    state.kickoffProtect = 1.0;
  }

  function reset() {
    state.screen = SCREEN_TITLE;
    state.phase = 'kickoff';
    state.phaseTimer = 0;
    state.timeLeft = MATCH_SECONDS;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.result = '';
    state.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0, savesHome: 0, savesAway: 0 };
    state.banner = '';
    state.bannerTimer = 0;
    state.lastGoalScorer = null;
    state.lastGoalTeam = '';
    state.crowdEnergy = 0.15;
    state.tickSecond = -1;
    state.elapsed = 0;
    state.charge = 0;
    state.kickoffProtect = 0;
    resetPositions('home');
  }

  function startMatch() {
    reset();
    state.screen = SCREEN_PLAY;
    state.phase = 'kickoff';
    state.phaseTimer = AI.kickoffTime;
    state.banner = 'KICK OFF!';
    state.bannerTimer = AI.kickoffTime;
  }

  /** The home player nearest the ball is the one the human controls. */
  function switchActivePlayer() {
    let best = null;
    let bestDist = Infinity;
    for (const player of state.players) {
      if (player.team !== 'home') continue;
      const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
      if (d < bestDist) {
        best = player;
        bestDist = d;
      }
    }
    if (best) state.activePlayer = best;
  }

  function moveActivePlayer(input, dt) {
    const player = state.activePlayer;
    const mx = input.move?.x ?? 0;
    const my = input.move?.y ?? 0;
    const mag = Math.hypot(mx, my);
    const sprinting = input.sprint && player.stamina > 0.2 && mag > 0.1;
    if (sprinting) player.stamina = Math.max(0, player.stamina - dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    const speed = PLAYER.speed * (sprinting ? PLAYER.sprintMult : 1);
    if (mag > 0.01) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      const rate = Math.min(1, (PLAYER.accel * dt) / speed);
      player.vx += (nx * speed - player.vx) * rate;
      player.vy += (ny * speed - player.vy) * rate;
      player.facingX = nx;
      player.facingY = ny;
    } else {
      player.vx *= Math.pow(0.0001, dt);
      player.vy *= Math.pow(0.0001, dt);
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, PITCH.left, PITCH.right);
    player.y = clamp(player.y, PITCH.top, PITCH.bottom);
  }

  /** Sprinting into the carrier steals the ball; a tackle only fires when the carrier still has it. */
  function tryTackle(input) {
    const player = state.activePlayer;
    if (!input.sprint || player.tackleCooldown > 0) return false;
    if (state.kickoffProtect > 0) return false;
    const carrier = state.ball.owner;
    if (!carrier || carrier.team === 'home') return false;
    const d = Math.hypot(player.x - carrier.x, player.y - carrier.y);
    if (d > PLAYER.tackleRange) return false;
    player.tackleCooldown = PLAYER.tackleCooldown;
    state.ball.owner = player;
    state.ballOwner = player;
    state.ball.vx = 0;
    state.ball.vy = 0;
    carrier.x -= player.facingX * 14;
    carrier.y -= player.facingY * 14;
    spawnDust(state.particles, carrier.x, carrier.y);
    return true;
  }

  function onGoal(scoringTeam) {
    if (scoringTeam === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    state.lastGoalScorer = state.ball.lastTouch;
    state.lastGoalTeam = scoringTeam;
    state.banner = 'GOOOL!';
    state.bannerTimer = AI.celebrateTime;
    state.phase = 'celebrate';
    state.phaseTimer = AI.celebrateTime;
    state.crowdEnergy = 1;
    state.particles.crowdJump = 2.5;
    state.particles.netShake = 0.5;
    const scorer = state.lastGoalScorer;
    if (scorer) scorer.celebrate = AI.celebrateTime;
    spawnConfetti(state.particles, scoringTeam === 'home' ? '#FFC107' : '#1565C0', '#FFFFFF');
  }

  function endMatch() {
    state.screen = SCREEN_FULLTIME;
    state.phase = 'fulltime';
    state.banner = '';
    state.bannerTimer = 0;
    if (state.scoreHome > state.scoreAway) state.result = 'MENANG';
    else if (state.scoreHome === state.scoreAway) state.result = 'SERI';
    else state.result = 'KALAH';
    state.fireworkTimer = 0.2;
  }

  /**
   * One fixed step. `input` carries the human (or autopilot) controls; the
   * same shape the headless test passes. Returns what happened as bit flags.
   */
  function step(dt, input) {
    let events = 0;
    state.elapsed += dt;
    state.charge = input?.charge ?? 0;
    updateParticles(state.particles, dt);
    if (state.crowdEnergy > 0.15) state.crowdEnergy = Math.max(0.15, state.crowdEnergy - dt * 0.25);

    if (state.screen === SCREEN_TITLE) {
      // Idle life behind the title: the crowd sways, the teams hold their line.
      return 0;
    }
    if (state.screen === SCREEN_FULLTIME) {
      // Fireworks only ever fly for a win, a rocket every half second.
      if (state.result === 'MENANG') {
        state.fireworkTimer -= dt;
        if (state.fireworkTimer <= 0) {
          state.fireworkTimer = 0.4;
          spawnFirework(state.particles, 200 + state.random() * 880, 140 + state.random() * 180);
          events |= 64;
        }
      }
      return events;
    }
    if (state.screen !== SCREEN_PLAY) return 0;

    // The clock only runs while the ball is actually in play.
    if (state.phase === 'play') {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      const whole = Math.ceil(state.timeLeft);
      if (state.timeLeft <= 10 && whole !== state.tickSecond) {
        state.tickSecond = whole;
        events |= EVENT_TICK;
      }
      if (state.timeLeft <= 0) {
        endMatch();
        return EVENT_FULLTIME;
      }
    }

    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    for (const player of state.players) {
      if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
      if (player.celebrate > 0) player.celebrate -= dt;
    }

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        state.banner = '';
        events |= EVENT_WHISTLE;
      }
      // Nobody moves during the kickoff countdown: the striker holds the ball.
      return events;
    } else if (state.phase === 'celebrate') {
      state.phaseTimer -= dt;
      // The scorer runs a little circle with his arms up; teammates close in.
      const scorer = state.lastGoalScorer;
      if (scorer) {
        scorer.x += Math.cos(state.elapsed * 3) * 40 * dt;
        scorer.y += Math.sin(state.elapsed * 3) * 40 * dt;
      }
      if (state.phaseTimer <= 0) {
        resetPositions(state.lastGoalTeam === 'home' ? 'away' : 'home');
        state.phase = 'kickoff';
        state.phaseTimer = AI.kickoffTime;
        state.banner = 'KICK OFF!';
        state.bannerTimer = AI.kickoffTime;
      }
      return events;
    }

    // --- open play ---
    if (state.kickoffProtect > 0) state.kickoffProtect -= dt;
    switchActivePlayer();
    moveActivePlayer(input, dt);
    tryTackle(input);

    // The active player's kicks: mouse release toward the cursor (charged
    // power), or the autopilot's kick toward goal / a teammate.
    const active = state.activePlayer;
    const carrier = state.ball.owner;
    if (input?.mouseReleased && carrier === active) {
      const power = input.kickPower ?? 0.5;
      const speed = kickBall(state, active, input.mouse.x, input.mouse.y, power);
      spawnDust(state.particles, active.x, active.y);
      if (power > 0.6) addShake(state.particles, 0.12);
      if (input.mouse.x > PITCH.centerX + 300 || input.mouse.x < PITCH.centerX - 300) {
        state.stats[active.team === 'home' ? 'shotsHome' : 'shotsAway'] += 1;
      } else {
        state.stats[active.team === 'home' ? 'passesHome' : 'passesAway'] += 1;
      }
      void speed;
      events |= EVENT_KICK;
    } else if (input?.mouseReleased && !carrier) {
      const d = Math.hypot(active.x - state.ball.x, active.y - state.ball.y);
      if (d < active.radius + BALL_RADIUS + 10) {
        const power = input.kickPower ?? 0.5;
        kickBall(state, active, input.mouse.x, input.mouse.y, power);
        spawnDust(state.particles, active.x, active.y);
        events |= EVENT_KICK;
      }
    } else if (input?.kick && carrier === active) {
      events |= doKick(state, active, random);
    }

    events |= updateAI(state, dt, random);

    // The ball the owner dribbles stays a step ahead of his feet.
    if (state.ball.owner) {
      const owner = state.ball.owner;
      state.ball.x = owner.x + owner.facingX * 26;
      state.ball.y = owner.y + owner.facingY * 26;
      state.ball.vx = owner.vx;
      state.ball.vy = owner.vy;
    } else {
      const scored = updateBall(state, dt);
      if (scored) {
        onGoal(scored);
        return events | EVENT_GOAL;
      }
      if (keeperSaveCheck(state)) {
        events |= EVENT_SAVE;
      } else {
        trapBall(state);
      }
      // A hard shot leaves a trail and speed lines.
      const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
      if (ballSpeed > 520) {
        spawnTrailDot(state.particles, state.ball.x, state.ball.y);
        spawnSpeedLines(state.particles, state.ball.x, state.ball.y, state.ball.vx, state.ball.vy);
      }
    }
    state.ballOwner = state.ball.owner;
    separatePlayers(state);
    return events;
  }

  reset();
  return { state, reset, startMatch, step, autopilotInput: () => autopilotInput(state) };
}
