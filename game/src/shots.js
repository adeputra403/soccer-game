// The screenshot scenes behind ?shot=cover|goal|title|fulltime. Each one plays
// the real rules forward from a fresh world, steered by the same autopilot a
// headless test uses, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The cover is live open play at
// 1-0 with the clock running; the goal shot is caught mid-celebration while
// the GOOOL! banner is up; the full-time shot shows the result panel.
import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const IDLE_SECONDS = 4;

function zeroInput() {
  return { move: { x: 0, y: 0 }, sprint: false, mouseDown: false, mouseReleased: false, mouse: { x: 640, y: 360 }, kick: false, kickPower: 0, charge: 0 };
}

function autopilotStep(world) {
  const control = world.autopilotInput();
  return world.step(STEP, {
    move: { x: control.mx, y: control.my },
    sprint: control.sprint,
    mouseDown: false,
    mouseReleased: false,
    mouse: { x: 640, y: 360 },
    kick: control.kick,
    kickPower: 0.9,
    charge: 0,
  });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: open play, 1-0, clock running. goal: the GOOOL! banner mid-flight.
 * title: the title screen, teams lined up. fulltime: the result panel.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    world.reset();
    for (let i = 0; i < IDLE_SECONDS / STEP; i += 1) world.step(STEP, zeroInput());
    return { screen: SCREEN_TITLE };
  }

  world.startMatch();
  if (name === 'goal') {
    // Play until a goal, then hold the frame while the banner is still up.
    for (let i = 0; i < (MATCH_SECONDS + 60) / STEP; i += 1) {
      const events = autopilotStep(world);
      if (events & EVENT_GOAL) {
        for (let j = 0; j < 0.8 / STEP; j += 1) autopilotStep(world);
        return { screen: SCREEN_PLAY };
      }
      if (world.state.screen === SCREEN_FULLTIME) break;
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'fulltime') {
    // Play the whole match, then let the fireworks (on a win) get going.
    for (let i = 0; i < (MATCH_SECONDS + 120) / STEP; i += 1) {
      const events = autopilotStep(world);
      if (events & EVENT_FULLTIME) break;
    }
    for (let i = 0; i < 3.0 / STEP; i += 1) world.step(STEP, zeroInput());
    return { screen: SCREEN_FULLTIME };
  }

  // cover: play until the home side leads 1-0, then six more seconds of open
  // play so the frame shows a live match, not the goal itself.
  for (let i = 0; i < (MATCH_SECONDS + 60) / STEP; i += 1) {
    autopilotStep(world);
    if (world.state.scoreHome >= 1 && world.state.phase === 'play') {
      for (let j = 0; j < 6 / STEP; j += 1) autopilotStep(world);
      return { screen: SCREEN_PLAY };
    }
    if (world.state.screen === SCREEN_FULLTIME) break;
  }
  return { screen: SCREEN_PLAY };
}
