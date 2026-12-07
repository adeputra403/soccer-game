// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time.
//
// ?seed=N fixes the match. ?shot=cover|goal|title|fulltime (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_SAVE, EVENT_TICK, EVENT_WHISTLE, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** Compact JSON of the live state, for the play-test driver and debugging. */
function renderGameToText() {
  const s = world.state;
  const total = Math.ceil(Math.max(0, s.timeLeft));
  const clock = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  return JSON.stringify({
    screen: s.screen,
    phase: s.phase,
    clock,
    score: `${s.scoreHome}-${s.scoreAway}`,
    result: s.result,
    ball: { x: Math.round(s.ball.x), y: Math.round(s.ball.y), owner: s.ball.owner ? s.ball.owner.name : null },
    active: s.activePlayer ? s.activePlayer.name : null,
    shots: `${s.stats.shotsHome}-${s.stats.shotsAway}`,
    saves: `${s.stats.savesHome}-${s.stats.savesAway}`,
  });
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toField);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_KICK) audio.playThump(0.7);
    if (events & EVENT_SAVE) audio.playSave();
    if (events & EVENT_TICK) audio.playTick();
    if (events & EVENT_WHISTLE) audio.playWhistle(1);
    if (events & EVENT_GOAL) {
      audio.playCheer();
      audio.playApplause();
      announce(`Gol! Elang Senja ${world.state.scoreHome}, Badak Biru ${world.state.scoreAway}.`);
    }
    if (events & EVENT_FULLTIME) {
      audio.playWhistle(3);
      announce(`Peluit akhir. Elang Senja ${world.state.scoreHome}, Badak Biru ${world.state.scoreAway}. ${world.state.result}.`);
    }
    if (events & 64) audio.playFireworkPop();
  }

  function startMatch() {
    audio.resume();
    audio.playClick();
    world.startMatch();
    screen = SCREEN_PLAY;
    audio.playWhistle(1);
    announce('Pertandingan dimulai. Elang Senja melawan Badak Biru.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_FULLTIME)) {
      startMatch();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut main.');
    }
  }

  function stepWorld() {
    const release = input.takePointerRelease();
    const mouse = input.mouseField();
    const events = world.step(STEP, {
      move: input.moveVector(),
      sprint: input.isSprint(),
      mouseDown: false,
      mouseReleased: Boolean(release),
      mouse: release ? { x: release.x, y: release.y } : mouse,
      kick: false,
      kickPower: release ? release.power : 0,
      charge: input.charge(),
    });
    playEvents(events);
    if (world.state.screen === SCREEN_FULLTIME) screen = SCREEN_FULLTIME;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepWorld();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  // The test hooks: a deterministic stepper and the state dump.
  window.__game = world;
  window.render_game_to_text = renderGameToText;
  window.advanceTime = (ms) => {
    const steps = Math.round(ms / 1000 / STEP);
    for (let i = 0; i < steps; i += 1) stepWorld();
  };

  announce('Liga Senja. Tekan Enter untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
