// input.js — keyboard and mouse: arrows/WASD fly, W/S throttle, Q/E rudder,
// ./, elevator trim, mouse drag steers like a stick, wheel trims throttle.
// Discrete toggles (gear, flaps, camera, pause, mute, difficulty, help) fire
// once per press through the callback.

export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.onAction = onAction;
    this.mouse = { down: false, dx: 0, dy: 0, wheel: 0 };
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        const map = {
          KeyG: 'gear', KeyF: 'flaps', KeyC: 'camera', KeyP: 'pause', KeyM: 'mute',
          KeyR: 'restart', KeyV: 'difficulty', KeyH: 'help',
          Enter: 'confirm', Escape: 'title',
          Digit1: 'mission1', Digit2: 'mission2', Digit3: 'mission3',
          Digit4: 'mission4', Digit5: 'mission5',
        };
        if (map[e.code]) onAction(map[e.code]);
      }
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      this.mouse.down = true; this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      onAction('click', e);
    });
    addEventListener('pointerup', () => { this.mouse.down = false; this.mouse.dx = 0; this.mouse.dy = 0; });
    addEventListener('pointermove', (e) => {
      if (!this.mouse.down) return;
      this.mouse.dx = (e.clientX - this.mouse.x) / 130;
      this.mouse.dy = (e.clientY - this.mouse.y) / 130;
    });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.mouse.wheel += -Math.sign(e.deltaY); }, { passive: false });
  }
  read() {
    const k = this.keys;
    const pitchKey = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
    const rollKey = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    const out = {
      pitch: clamp(pitchKey - this.mouse.dy),
      roll: clamp(rollKey + this.mouse.dx),
      rudder: clamp((k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0)),
      trimDelta: (k.has('Period') ? 1 : 0) - (k.has('Comma') ? 1 : 0),
      throttleDelta: (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0) + this.mouse.wheel * 2.2,
      boost: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('Space'),
      brake: k.has('KeyB'),
    };
    this.mouse.wheel = 0;
    return out;
  }
}
