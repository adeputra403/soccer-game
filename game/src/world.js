// Liga Senja — the match itself: screens, the clock, scoring, stamina, tackles,
// kickoffs and the final whistle. The AI and the physics live in their own files;
// this one decides what a match means.
import {
  AWAY_SQUAD,
  GOAL_CELEBRATION_SECONDS,
  KICKOFF_SECONDS,
  KICK_CHARGE_SECONDS,
  KICK_MAX_POWER,
  KICK_MIN_POWER,
  KICK_RANGE,
  KIT_VARIANTS,
  MATCH_SECONDS,
  PITCH,
  PITCH_CENTER,
  PLAYER_RADIUS,
  SQUAD,
  STAMINA_DRAIN,
  STAMINA_MAX,
  STAMINA_REGEN,
  STRIKER_RADIUS,
  TACKLE_COOLDOWN,
  TACKLE_RANGE,
  TEAMS,
} from './config.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import {
  activePlayerSpeed,
  autopilotInput,
  choosePassTarget,
  movePlayerToward,
  nearestToBall,
  updateGoalkeeperAI,
  updateOpponentAI,
  updateTeammateAI,
} from './ai.js';
import {
  ballSpeed,
  collidePlayerBall,
  glueBallToPlayer,
  kickBallToward,
  clampPlayerToPitch,
  GOAL_AWAY,
  GOAL_HOME,
  GOAL_NONE,
  separatePlayers,
  stepBall,
} from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_KICKOFF = 'kickoff';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_PAUSED = 'paused';

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function makePlayer(teamKey, spec, index) {
  const team = TEAMS[teamKey];
  const mirror = teamKey === 'away';
  const homeX = mirror ? PITCH.x + PITCH.width - (spec.x - PITCH.x) : spec.x;
  return {
    team: teamKey,
    number: spec.number,
    name: spec.name,
    role: spec.role,
    keeper: spec.keeper,
    x: homeX,
    y: spec.y,
    vx: 0,
    vy: 0,
    homeX,
    homeY: spec.y,
    radius: spec.role === 'STRIKER' ? STRIKER_RADIUS : PLAYER_RADIUS,
    stamina: STAMINA_MAX,
    tackleCooldown: 0,
    facingX: team.attacksRight ? 1 : -1,
    facingY: 0,
    variant: KIT_VARIANTS[index],
    bobPhase: index * 1.3,
    celebrateAngle: 0,
    diveLock: false,
    diveTargetY: null,
  };
}

export function createWorld(random) {
  const audio = createAudio();
  const particles = createParticles();
  const state = {
    random,
    audio,
    particles,
    screen: SCREEN_TITLE,
    previousScreen: SCREEN_TITLE,
    timeLeft: MATCH_SECONDS,
    elapsed: 0,
    scoreHome: 0,
    scoreAway: 0,
    ball: { x: PITCH_CENTER.x, y: PITCH_CENTER.y, vx: 0, vy: 0, trail: [] },
    players: [],
    activePlayer: null,
    ballOwner: null,
    kickoffTeam: 'home',
    kickoffTimer: 0,
    goalTimer: 0,
    goalScorer: null,
    goalTeam: null,
    kickCharge: 0,
    charging: false,
    lastKickAt: -10,
    lastTickSecond: -1,
    fireworkTimer: 0,
    crowdEnergy: 0.3,
    shake: 0,
    result: null,
    stats: { shotsHome: 0, shotsAway: 0, savesHome: 0, savesAway: 0, passesHome: 0, passesAway: 0 },
    best: 0,
  };

  function buildPlayers() {
    state.players = [];
    for (let index = 0; index < SQUAD.length; index += 1) {
      state.players.push(makePlayer('home', SQUAD[index], index));
    }
    for (let index = 0; index < AWAY_SQUAD.length; index += 1) {
      state.players.push(makePlayer('away', AWAY_SQUAD[index], index));
    }
  }

  function resetPositions(kickoffTeam) {
    buildPlayers();
    state.ball.x = PITCH_CENTER.x;
    state.ball.y = PITCH_CENTER.y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail = [];
    state.ballOwner = null;
    state.kickoffTeam = kickoffTeam;
    // The kicking team's striker takes the centre spot with the ball.
    for (const player of state.players) {
      player.vx = 0;
      player.vy = 0;
      player.stamina = STAMINA_MAX;
      player.tackleCooldown = 0;
      if (player.team === kickoffTeam && player.role === 'STRIKER') {
        player.x = PITCH_CENTER.x - (kickoffTeam === 'home' ? 26 : -26);
        player.y = PITCH_CENTER.y;
      }
    }
    state.activePlayer = nearestToBall(state.players, 'home', state.ball, false);
  }

  function reset() {
    state.screen = SCREEN_TITLE;
    state.previousScreen = SCREEN_TITLE;
    state.timeLeft = MATCH_SECONDS;
    state.elapsed = 0;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.kickoffTimer = 0;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.goalTeam = null;
    state.kickCharge = 0;
    state.charging = false;
    state.lastKickAt = -10;
    state.lastTickSecond = -1;
    state.fireworkTimer = 0;
    state.crowdEnergy = 0.3;
    state.shake = 0;
    state.result = null;
    state.stats = { shotsHome: 0, shotsAway: 0, savesHome: 0, savesAway: 0, passesHome: 0, passesAway: 0 };
    particles.clear();
    resetPositions('home');
  }

  function startMatch() {
    reset();
    state.screen = SCREEN_KICKOFF;
    state.kickoffTimer = KICKOFF_SECONDS;
    audio.unlock();
    audio.playWhistle(1);
  }

  function updateBallOwner() {
    if (ballSpeed(state.ball) > 380) {
      state.ballOwner = null;
      return;
    }
    let best = null;
    let bestDistance = 34;
    for (const player of state.players) {
      const distance = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = player;
      }
    }
    state.ballOwner = best;
  }

  function switchActivePlayer() {
    const ball = state.ball;
    const current = state.activePlayer;
    let best = null;
    let bestDistance = Infinity;
    for (const player of state.players) {
      if (player.team !== 'home' || player.keeper) continue;
      const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = player;
      }
    }
    if (!best) return;
    if (!current) {
      state.activePlayer = best;
      return;
    }
    const currentDistance = Math.hypot(current.x - ball.x, current.y - ball.y);
    if (best !== current && bestDistance < currentDistance - 25) state.activePlayer = best;
  }

  function kickBall(player, targetX, targetY, power) {
    const ball = state.ball;
    if (Math.hypot(ball.x - player.x, ball.y - player.y) > KICK_RANGE + 14) return false;
    kickBallToward(ball, targetX, targetY, power);
    state.lastKickAt = state.elapsed;
    state.lastKicker = player;
    state.ballOwner = null;
    particles.spawnKickDust(ball.x, ball.y, random);
    audio.playKick(power);
    if (power > 650) state.shake = 4;
    // A shot on the goal the kicker attacks counts as a shot.
    const goalX = player.team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const towardGoal =
      (player.team === 'home' && targetX > goalX - 40) || (player.team === 'away' && targetX < goalX + 40);
    if (towardGoal && power > 500) {
      if (player.team === 'home') state.stats.shotsHome += 1;
      else state.stats.shotsAway += 1;
    }
    return true;
  }

  function onGoal(team) {
    if (team === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    state.goalTeam = team;
    state.goalScorer = nearestToBall(state.players, team, state.ball, true);
    state.screen = SCREEN_GOAL;
    state.goalTimer = GOAL_CELEBRATION_SECONDS;
    state.crowdEnergy = 1;
    state.shake = 6;
    particles.spawnGoalConfetti(random);
    audio.playGoalCheer();
    audio.playApplause();
    audio.playWhistle(1);
  }

  function onFullTime() {
    state.screen = SCREEN_FULLTIME;
    state.result =
      state.scoreHome > state.scoreAway ? 'MENANG' : state.scoreHome < state.scoreAway ? 'KALAH' : 'SERI';
    state.fireworkTimer = 0;
    audio.playWhistle(3);
    if (state.result === 'MENANG') {
      audio.playGoalCheer();
      audio.playApplause();
    }
    if (state.scoreHome > state.best) state.best = state.scoreHome;
  }

  function moveActivePlayer(control, dt) {
    const player = state.activePlayer;
    if (!player) return;
    const sprinting = control.sprint && player.stamina > 1;
    const speed = activePlayerSpeed(state, sprinting);
    player.vx = control.move.x * speed;
    player.vy = control.move.y * speed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (control.move.x !== 0 || control.move.y !== 0) {
      player.facingX = control.move.x;
      player.facingY = control.move.y;
    }
    if (sprinting && (control.move.x !== 0 || control.move.y !== 0)) {
      player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
    } else {
      player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
    }
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    // A sprinting tackle on the carrier steals the ball.
    const owner = state.ballOwner;
    if (
      sprinting &&
      owner &&
      owner.team === 'away' &&
      player.tackleCooldown <= 0 &&
      Math.hypot(owner.x - player.x, owner.y - player.y) < TACKLE_RANGE + 12
    ) {
      const dx = state.ball.x - player.x;
      const dy = state.ball.y - player.y;
      const length = Math.hypot(dx, dy) || 1;
      state.ball.vx = (dx / length) * 430;
      state.ball.vy = (dy / length) * 430;
      state.ballOwner = null;
      player.tackleCooldown = TACKLE_COOLDOWN;
      particles.spawnKickDust(state.ball.x, state.ball.y, random);
      audio.playKick(420);
    }
  }

  function handleKick(control) {
    const player = state.activePlayer;
    if (!player) return;
    if (control.kick) {
      kickBall(player, control.kick.x, control.kick.y, control.kick.power);
      return;
    }
    const ballNear = Math.hypot(state.ball.x - player.x, state.ball.y - player.y) < KICK_RANGE + 10;
    // The release is checked first: the charge is spent by the kick, and the
    // release frame must read the charge built up while holding — resetting
    // it here first would turn every charged shot into a minimum-power tap.
    if (control.mouseReleased && ballNear) {
      const fraction = state.kickCharge / KICK_CHARGE_SECONDS;
      const power = KICK_MIN_POWER + (KICK_MAX_POWER - KICK_MIN_POWER) * fraction;
      const target = { x: control.mouse.x, y: control.mouse.y };
      // A teammate near the cursor gets a pass, led slightly ahead of them.
      let passTarget = null;
      let passDistance = 90;
      for (const mate of state.players) {
        if (mate.team !== 'home' || mate === player || mate.keeper) continue;
        const d = Math.hypot(mate.x - target.x, mate.y - target.y);
        if (d < passDistance) {
          passDistance = d;
          passTarget = mate;
        }
      }
      if (passTarget) {
        const leadX = passTarget.x + passTarget.vx * 0.25;
        const leadY = passTarget.y + passTarget.vy * 0.25;
        const passPower = Math.max(320, Math.min(620, Math.hypot(leadX - player.x, leadY - player.y) * 1.5));
        if (kickBall(player, leadX, leadY, passPower)) state.stats.passesHome += 1;
      } else {
        kickBall(player, target.x, target.y, power);
      }
      state.charging = false;
      state.kickCharge = 0;
    } else if (control.mouseDown && ballNear) {
      state.charging = true;
      state.kickCharge = Math.min(KICK_CHARGE_SECONDS, state.kickCharge + 1 / 60);
    } else if (!control.mouseDown) {
      state.charging = false;
      state.kickCharge = 0;
    }
  }

  function stepPlay(control, dt) {
    state.timeLeft -= dt;
    state.elapsed += dt;
    const wholeSecond = Math.ceil(state.timeLeft);
    if (state.timeLeft <= 10 && wholeSecond !== state.lastTickSecond && state.timeLeft > 0) {
      state.lastTickSecond = wholeSecond;
      audio.playTick();
    }
    switchActivePlayer();
    moveActivePlayer(control, dt);
    handleKick(control);
    updateTeammateAI(world, dt);
    updateOpponentAI(world, dt);
    for (const player of state.players) {
      if (player.keeper) updateGoalkeeperAI(world, player, dt);
    }
    // The ball follows its carrier's feet, collides with everyone else.
    // (The carrier is skipped: the glue already places the ball at their feet.)
    const owner = state.ballOwner;
    if (owner) glueBallToPlayer(state.ball, owner, owner.facingX, owner.facingY);
    // The kicker's own body must not eat their kick: a slow tap is still
    // overlapping the kicker on the first frames after the kick.
    const justKicked = state.lastKicker && state.elapsed - state.lastKickAt < 0.25;
    for (const player of state.players) {
      if (player !== owner && !(justKicked && player === state.lastKicker)) {
        collidePlayerBall(player, state.ball);
      }
      clampPlayerToPitch(player);
    }
    for (let a = 0; a < state.players.length; a += 1) {
      for (let b = a + 1; b < state.players.length; b += 1) {
        separatePlayers(state.players[a], state.players[b], state.ballOwner, state.activePlayer);
      }
    }
    const goal = stepBall(state.ball, dt);
    if (goal === GOAL_HOME) onGoal('home');
    else if (goal === GOAL_AWAY) onGoal('away');
    updateBallOwner();
    // The trail only shows when the ball really flies.
    if (ballSpeed(state.ball) > 320) {
      state.ball.trail.push({ x: state.ball.x, y: state.ball.y });
      if (state.ball.trail.length > 8) state.ball.trail.shift();
    } else if (state.ball.trail.length > 0) {
      state.ball.trail.shift();
    }
    if (state.timeLeft <= 0 && state.screen === SCREEN_PLAY) {
      state.timeLeft = 0;
      onFullTime();
    }
  }

  function step(dt, control) {
    state.crowdEnergy = Math.max(0.25, state.crowdEnergy - dt * 0.12);
    state.shake = Math.max(0, state.shake - dt * 22);
    particles.update(dt, random);
    if (state.screen === SCREEN_TITLE) {
      state.elapsed += dt;
      for (const player of state.players) {
        player.y = player.homeY + Math.sin(state.elapsed * 2 + player.bobPhase) * 3;
      }
      return;
    }
    if (state.screen === SCREEN_KICKOFF) {
      state.elapsed += dt;
      state.kickoffTimer -= dt;
      if (state.kickoffTimer <= 0) state.screen = SCREEN_PLAY;
      return;
    }
    if (state.screen === SCREEN_PLAY) {
      stepPlay(control, dt);
      return;
    }
    if (state.screen === SCREEN_GOAL) {
      state.elapsed += dt;
      state.goalTimer -= dt;
      // The scorer runs a little circle with arms up; teammates close in.
      const scorer = state.goalScorer;
      if (scorer) {
        scorer.celebrateAngle += dt * 4;
        const cx = scorer.x;
        const cy = scorer.y;
        scorer.x = cx + Math.cos(scorer.celebrateAngle) * 26 * dt;
        scorer.y = cy + Math.sin(scorer.celebrateAngle) * 26 * dt;
      }
      for (const player of state.players) {
        if (player === scorer || !scorer) continue;
        if (player.team === state.goalTeam) {
          movePlayerToward(player, scorer.x, scorer.y, 120, dt);
        }
      }
      if (state.goalTimer <= 0) {
        resetPositions(state.goalTeam === 'home' ? 'away' : 'home');
        state.screen = SCREEN_KICKOFF;
        state.kickoffTimer = KICKOFF_SECONDS;
        audio.playWhistle(1);
      }
      return;
    }
    if (state.screen === SCREEN_FULLTIME) {
      state.elapsed += dt;
      if (state.result === 'MENANG') {
        state.fireworkTimer -= dt;
        if (state.fireworkTimer <= 0) {
          particles.launchFirework(random);
          audio.playFireworkPop();
          state.fireworkTimer = 0.4;
        }
      }
    }
  }

  function pause() {
    if (state.screen === SCREEN_PLAY) {
      state.previousScreen = SCREEN_PLAY;
      state.screen = SCREEN_PAUSED;
    }
  }

  function resume() {
    if (state.screen === SCREEN_PAUSED) state.screen = state.previousScreen;
  }

  function toTitle() {
    reset();
  }

  // The object the AI, the renderer and the screenshots read: the live fields
  // are getters over the state above, so they never go stale.
  const world = {
    get ball() {
      return state.ball;
    },
    get players() {
      return state.players;
    },
    get random() {
      return state.random;
    },
    get stats() {
      return state.stats;
    },
    get ballOwner() {
      return state.ballOwner;
    },
    get activePlayer() {
      return state.activePlayer;
    },
    get elapsed() {
      return state.elapsed;
    },
    get lastKickAt() {
      return state.lastKickAt;
    },
    state,
    reset,
    startMatch,
    pause,
    resume,
    toTitle,
    step,
    kickBall,
    onSave(player) {
      state.crowdEnergy = Math.max(state.crowdEnergy, 0.7);
      audio.playSave();
    },
    formatClock,
    autopilotInput(dt) {
      return autopilotInput(world, dt);
    },
    choosePassTarget(player) {
      return choosePassTarget(world, player);
    },
  };

  reset();
  return world;
}
