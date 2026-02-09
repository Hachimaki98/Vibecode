export interface InputState {
  throttle: number;      // 0 to 1
  brake: number;         // 0 to 1
  steer: number;         // -1 (left) to 1 (right)
  leanForward: boolean;
  enter: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private _enterPressed = false;

  constructor() {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Enter') this._enterPressed = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    // Prevent arrow-key scrolling
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
  }

  getState(): InputState {
    const throttle = (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ? 1 : 0;
    const brake = (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ? 1 : 0;

    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;

    const leanForward = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const enter = this._enterPressed;
    this._enterPressed = false;

    return { throttle, brake, steer, leanForward, enter };
  }
}
