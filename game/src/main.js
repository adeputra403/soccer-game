// Liga Senja — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between title, kickoff, play, goal, full time and paused screens.
//
// ?seed=N fixes the match. ?shot=cover|goal|title|fulltime (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_KICKOFF, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

// A small JSON summary of the match, for tests and for anyone driving the game.
window.render_game_to_text = function renderGameToText() {
  const state = world.state;
  return JSON.stringify({
    screen: state.screen,
    score: `${state.scoreHome}-${state.scoreAway}`,
    clock: renderer.formatClock(state.timeLeft),
    ball: { x: Math.round(state.ball.x), y: Math.round(state.ball.y) },
    active: state.activePlayer ? `${state.activePlayer.name} #${state.activePlayer.number}` : null,
    stamina: state.activePlayer ? Math.round(state.activePlayer.stamina) : null,
    shots: state.stats.shotsHome,
    saves: state.stats.savesHome,
    result: state.result,
  });
};
window.__game = world;
window.__input = null;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, readBest(), { x: 640, y: 360 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  window.__input = input;
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.startMatch();
    screen = SCREEN_KICKOFF;
    accumulator = 0;
    announce('Pertandingan dimulai. Elang Senja melawan Badak Biru.');
  }

  function endGame() {
    screen = SCREEN_FULLTIME;
    if (world.state.scoreHome > best) {
      best = world.state.scoreHome;
      saveBest(best);
    }
    announce(`Peluit akhir. Skor ${world.state.scoreHome} lawan ${world.state.scoreAway}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const pressed = input.takeMousePressed();
    if ((actions & ACTION_CONFIRM) && (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME)) {
      startGame();
      return;
    }
    if (pressed && screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (pressed && screen === SCREEN_FULLTIME) {
      const point = input.mousePosition();
      // The two buttons on the result panel.
      if (point.y > 438 && point.y < 494) {
        if (point.x > 440 && point.x < 630) startGame();
        else if (point.x > 650 && point.x < 840) {
          world.toTitle();
          screen = SCREEN_TITLE;
        }
      }
      return;
    }
    if ((actions & ACTION_PAUSE) && screen === SCREEN_PLAY) {
      world.pause();
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) {
      world.resume();
      screen = SCREEN_PLAY;
      announce('Lanjut.');
    }
  }

  function control() {
    return {
      move: input.moveVector(),
      sprint: input.isSprinting(),
      mouseDown: input.isMouseDown(),
      mouseReleased: input.takeMouseReleased(),
      mouse: input.mousePosition(),
      kick: null,
    };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, control());
      return;
    }
    if (screen === SCREEN_KICKOFF) {
      world.step(STEP, control());
      if (world.state.screen === SCREEN_PLAY) screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_PLAY) {
      world.step(STEP, control());
      if (world.state.screen === SCREEN_GOAL) screen = SCREEN_GOAL;
      else if (world.state.screen === SCREEN_FULLTIME) endGame();
      return;
    }
    if (screen === SCREEN_GOAL) {
      world.step(STEP, control());
      if (world.state.screen === SCREEN_KICKOFF) screen = SCREEN_KICKOFF;
      return;
    }
    if (screen === SCREEN_FULLTIME) {
      world.step(STEP, control());
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen !== SCREEN_PAUSED) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen === SCREEN_PAUSED) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, input.mousePosition());
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      world.pause();
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Liga Senja. Tekan Enter atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
