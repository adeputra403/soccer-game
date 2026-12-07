// Keyboard and mouse input for Liga Senja. WASD or arrows steer the active
// player; holding the left mouse button charges a kick (a tap is a pass, a
// hold is a shot) and releasing it kicks toward the cursor; Space sprints and,
// pressed into the carrier, tackles. One-shot presses (start, pause) are
// queued as flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice.
import { KICK } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toField) {
  const keys = new Set();
  let actions = 0;
  let sprint = false;
  let mouseDown = false;
  let mouseDownAt = 0;
  let mouseClient = { x: 0, y: 0 };
  let release = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      keys.add(event.code);
    } else if (SPRINT.has(event.code)) {
      sprint = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.clear();
    sprint = false;
    mouseDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    mouseClient = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    mouseClient = { x: event.clientX, y: event.clientY };
    mouseDown = true;
    mouseDownAt = performance.now();
    // A click also confirms: it starts the match from the title screen.
    actions |= ACTION_CONFIRM;
  });
  function endPointer(event) {
    if (!mouseDown) return;
    mouseDown = false;
    const held = (performance.now() - mouseDownAt) / 1000;
    const power = Math.min(1, held / KICK.chargeTime);
    const field = toField(event.clientX, event.clientY);
    release = { x: field.x, y: field.y, power };
  }
  canvas.addEventListener('pointerup', endPointer);
  window.addEventListener('pointerup', endPointer);

  return {
    /** Normalised steering vector from WASD / arrows. */
    moveVector() {
      const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
      const mag = Math.hypot(x, y);
      if (mag === 0) return { x: 0, y: 0 };
      return { x: x / mag, y: y / mag };
    },
    /** Space held: sprint (and tackle when close to the carrier). */
    isSprint() {
      return sprint;
    },
    /** The mouse position in field coordinates, for aiming a kick. */
    mouseField() {
      return toField(mouseClient.x, mouseClient.y);
    },
    /** 0..1: how charged the held kick is (0 when the button is up). */
    charge() {
      if (!mouseDown) return 0;
      return Math.min(1, (performance.now() - mouseDownAt) / 1000 / KICK.chargeTime);
    },
    /** The kick released since the last call, with its charged power, or null. */
    takePointerRelease() {
      const taken = release;
      release = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
