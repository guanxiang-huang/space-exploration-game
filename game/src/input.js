// STARWAKE — keyboard and mouse input.
// Keys are tracked by code so the game answers WASD and arrows alike.
// A click on the starfield is a waypoint (or a scan, when it lands on a
// site in range); the world decides what the click means.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    // Keys pressed since the last read: keydown lands here, and only a
    // pressed() read clears one — a quick tap between two frames is
    // never lost the way it would be if keyup cleared it.
    this.pressedKeys = new Set();
    this.clicked = null;
    this.mouse = { x: 0, y: 0 };
    this._onKeyDown = (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      this.keys.add(event.code);
      this.pressedKeys.add(event.code);
    };
    this._onKeyUp = (event) => { this.keys.delete(event.code); };
    this._onMouse = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    };
    this._onClick = (event) => {
      this._onMouse(event);
      this.clicked = { x: this.mouse.x, y: this.mouse.y };
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouse);
    canvas.addEventListener('click', this._onClick);
  }

  down(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  get thrust() { return this.down('KeyW', 'ArrowUp'); }
  get brake() { return this.down('KeyS', 'ArrowDown'); }
  get boost() { return this.down('ShiftLeft', 'ShiftRight'); }
  get left() { return this.down('KeyA', 'ArrowLeft'); }
  get right() { return this.down('KeyD', 'ArrowRight'); }

  /** True once when a key was pressed; the caller clears it by reading. */
  pressed(code) {
    if (!this.pressedKeys.has(code)) return false;
    this.pressedKeys.delete(code);
    return true;
  }

  /** The last click, consumed on read. */
  takeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }
}
