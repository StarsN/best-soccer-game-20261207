// Keyboard + touch input. Actions are edge-triggered bits the loop consumes once,
// direction is a held vector. Touch: left half is a virtual stick, right half has
// PASS / SHOOT / TACKLE buttons drawn by the renderer.
export const ACTION_CONFIRM = 1;
export const ACTION_PASS = 2;
export const ACTION_SHOOT = 4;
export const ACTION_TACKLE = 8;
export const ACTION_SWITCH = 16;
export const ACTION_PAUSE = 32;
export const ACTION_SPRINT = 64;

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyX: 'pass', KeyJ: 'pass',
  KeyZ: 'shoot', KeyK: 'shoot',
  Space: 'tackle',
  KeyC: 'switch', Tab: 'switch',
  Enter: 'confirm', SpaceConfirm: 'confirm',
  KeyP: 'pause', Escape: 'pause',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyM: 'mute',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  let queued = 0;
  let mutePressed = false;
  const touch = { active: false, id: -1, sx: 0, sy: 0, x: 0, y: 0 };

  function press(action) {
    if (action === 'confirm') queued |= ACTION_CONFIRM;
    else if (action === 'pass') queued |= ACTION_PASS;
    else if (action === 'shoot') queued |= ACTION_SHOOT;
    else if (action === 'tackle') queued |= ACTION_TACKLE;
    else if (action === 'switch') queued |= ACTION_SWITCH;
    else if (action === 'pause') queued |= ACTION_PAUSE;
    else if (action === 'mute') mutePressed = true;
    else if (action === 'sprint') held.sprint = true;
    else held[action] = true;
  }
  function release(action) {
    if (action === 'sprint') held.sprint = false;
    else if (held[action] !== undefined) held[action] = false;
  }

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action === 'confirm' && event.code === 'Space') {
      // Space is tackle while playing, confirm on menus: both bits are queued and
      // the screen decides which one it honours.
      queued |= ACTION_TACKLE | ACTION_CONFIRM;
    } else {
      press(action);
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) release(action);
  });
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.sprint = false;
  });

  function touchPos(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
  }
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    for (const t of event.changedTouches) {
      const p = touchPos(t);
      if (p.x < canvas.width * 0.45 && touch.id === -1) {
        touch.active = true; touch.id = t.identifier; touch.sx = p.x; touch.sy = p.y; touch.x = p.x; touch.y = p.y;
      } else if (p.x > canvas.width * 0.62 && p.y > canvas.height * 0.6) {
        // Right-bottom cluster: top button shoot, bottom-left pass, bottom-right tackle.
        if (p.y < canvas.height * 0.78) queued |= ACTION_SHOOT;
        else if (p.x < canvas.width * 0.82) queued |= ACTION_PASS;
        else queued |= ACTION_TACKLE;
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    for (const t of event.changedTouches) {
      if (t.identifier === touch.id) {
        const p = touchPos(t);
        touch.x = p.x; touch.y = p.y;
      }
    }
  }, { passive: false });
  canvas.addEventListener('touchend', (event) => {
    for (const t of event.changedTouches) {
      if (t.identifier === touch.id) { touch.active = false; touch.id = -1; }
    }
  });

  function direction() {
    let x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    let y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (touch.active) {
      const dx = touch.x - touch.sx;
      const dy = touch.y - touch.sy;
      if (Math.abs(dx) > 14) x = dx > 0 ? 1 : -1;
      if (Math.abs(dy) > 14) y = dy > 0 ? 1 : -1;
    }
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  }

  function takeActions() {
    const out = queued;
    queued = 0;
    return out;
  }

  function takeMute() {
    const out = mutePressed;
    mutePressed = false;
    return out;
  }

  return { direction, takeActions, takeMute, held, touch };
}
