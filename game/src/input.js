// Liga Senja — keyboard and mouse input. WASD or arrows move, the mouse aims a
// kick (hold to charge it), Space sprints and tackles, P pauses, Enter confirms.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 640, y: 360, down: false, pressed: false, released: false };
  let sprintHeld = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' || event.code === 'NumpadEnter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'Space') {
      sprintHeld = true;
      event.preventDefault();
    }
    keys.add(event.code);
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') sprintHeld = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    mouse.pressed = true;
    canvas.focus();
  });
  window.addEventListener('pointerup', (event) => {
    const point = canvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = false;
    mouse.released = true;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    sprintHeld = false;
    mouse.down = false;
  });

  return {
    // A normalised movement vector from the held keys, or {x:0,y:0}.
    moveVector() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const vector = MOVE_KEYS[code];
        if (vector) {
          x += vector[0];
          y += vector[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    isSprinting() {
      return sprintHeld;
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
    isMouseDown() {
      return mouse.down;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeMousePressed() {
      const value = mouse.pressed;
      mouse.pressed = false;
      return value;
    },
    takeMouseReleased() {
      const value = mouse.released;
      mouse.released = false;
      return value;
    },
  };
}
