// Liga Senja — the deterministic screenshot scenes behind ?shot=cover|goal|
// title|fulltime. Each one plays the real rules forward from a fresh world,
// steered by the autopilot, so the frame is what a real match looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_KICKOFF, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const SAMPLE_SECONDS = 1 / 30;

/** Run the match forward with the autopilot until `stop` says to freeze. */
function simulate(world, maxSeconds, stop) {
  let steps = 0;
  const maxSteps = Math.floor(maxSeconds / STEP);
  while (steps < maxSteps) {
    const state = world.state;
    if (state.screen === SCREEN_KICKOFF) {
      world.step(STEP, { move: { x: 0, y: 0 }, sprint: false, mouseDown: false, mouseReleased: false, mouse: { x: 640, y: 360 } });
    } else if (state.screen === SCREEN_PLAY) {
      const control = world.autopilotInput(STEP);
      world.step(STEP, {
        move: { x: control.mx, y: control.my },
        sprint: control.sprint,
        mouseDown: false,
        mouseReleased: false,
        mouse: { x: 640, y: 360 },
        kick: control.kick,
      });
    } else {
      world.step(STEP, { move: { x: 0, y: 0 }, sprint: false, mouseDown: false, mouseReleased: false, mouse: { x: 640, y: 360 } });
    }
    steps += 1;
    if (stop && stop(world.state)) return true;
  }
  return false;
}

/**
 * Stage the named scene on `world` and return the screen to draw over it.
 * The cover freezes mid-attack with the clock running and a goal already in;
 * the goal scene freezes inside the celebration; the full-time scene freezes
 * on the result panel with fireworks going off for a win.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'title') {
    world.reset();
    for (let index = 0; index < 5 / STEP; index += 1) {
      world.step(STEP, { move: { x: 0, y: 0 }, sprint: false, mouseDown: false, mouseReleased: false, mouse: { x: 640, y: 360 } });
    }
    return { screen: SCREEN_TITLE };
  }
  if (name === 'goal') {
    world.reset();
    world.startMatch();
    // Play until someone scores, then freeze 0.9 s into the celebration.
    simulate(world, 150, (s) => s.screen === SCREEN_GOAL);
    if (state.screen === SCREEN_GOAL) {
      const target = state.goalTimer - 0.9;
      simulate(world, 3, (s) => s.goalTimer <= target);
    }
    return { screen: state.screen === SCREEN_GOAL ? SCREEN_GOAL : SCREEN_PLAY };
  }
  if (name === 'fulltime') {
    world.reset();
    world.startMatch();
    simulate(world, 400, (s) => s.screen === SCREEN_FULLTIME);
    if (state.screen === SCREEN_FULLTIME) {
      simulate(world, 3.5, (s) => s.particles.count() > 70);
    }
    return { screen: state.screen === SCREEN_FULLTIME ? SCREEN_FULLTIME : SCREEN_PLAY };
  }
  // Cover: open play, a goal already on the board, the clock running, and the
  // ball being dribbled in the away third with defenders closing in. First
  // play until a goal falls (or 100 s pass), then keep playing until the ball
  // is up the pitch; freeze in open play whatever happens.
  world.reset();
  world.startMatch();
  simulate(world, 100, (s) => {
    const played = 120 - s.timeLeft;
    return s.screen === SCREEN_PLAY && played >= 30 && s.scoreHome + s.scoreAway >= 1;
  });
  simulate(world, 20, (s) => s.screen === SCREEN_PLAY && s.ball.x > 880);
  if (state.screen !== SCREEN_PLAY) {
    // The match ended without a usable frame: restart and take plain open play.
    world.reset();
    world.startMatch();
    simulate(world, 60, (s) => s.screen === SCREEN_PLAY && 120 - s.timeLeft >= 20);
  }
  return { screen: SCREEN_PLAY };
}

export { SAMPLE_SECONDS };
