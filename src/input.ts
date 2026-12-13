export interface InputState {
  moveX: number;
  moveY: number;
  dragTarget: {
    active: boolean;
    x: number;
    y: number;
  };
  fire: boolean;
  confirmPressed: boolean;
  pausePressed: boolean;
  activeSource: 'none' | 'touch' | 'gamepad' | 'keyboard';
  gamepadName: string | null;
}

const DEADZONE = 0.16;
const DRAG_THRESHOLD_PX = 10;

export class InputManager {
  private keys = new Set<string>();
  private dragPointerId: number | null = null;
  private dragStart = { x: 0, y: 0 };
  private dragCurrent = { x: 0, y: 0 };
  private dragMoved = false;
  private hadSecondaryTouch = false;
  private firePointers = new Set<number>();
  private queuedTapFire = false;
  private lastSource: InputState['activeSource'] = 'none';
  private gamepadName: string | null = null;
  private prevConfirmHeld = false;
  private prevPauseHeld = false;

  constructor(private readonly target: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);

    target.addEventListener('pointerdown', this.onPointerDown);
    target.addEventListener('pointermove', this.onPointerMove);
    target.addEventListener('pointerup', this.onPointerUp);
    target.addEventListener('pointercancel', this.onPointerCancel);
  }

  public resetTouch(): void {
    this.dragPointerId = null;
    this.dragMoved = false;
    this.hadSecondaryTouch = false;
    this.firePointers.clear();
    this.queuedTapFire = false;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    this.lastSource = 'keyboard';
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onGamepadConnected = (e: GamepadEvent) => {
    this.gamepadName = e.gamepad.id;
    this.lastSource = 'gamepad';
  };

  private onGamepadDisconnected = () => {
    this.gamepadName = this.findConnectedGamepad()?.id ?? null;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.target !== this.target) return;
    e.preventDefault();
    this.target.setPointerCapture?.(e.pointerId);
    this.lastSource = 'touch';

    if (this.dragPointerId === null) {
      this.dragPointerId = e.pointerId;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.dragCurrent = { x: e.clientX, y: e.clientY };
      this.dragMoved = false;
      this.hadSecondaryTouch = false;
    } else {
      // Any second finger shoots immediately while the first finger drags
      this.hadSecondaryTouch = true;
      this.firePointers.add(e.pointerId);
      this.queuedTapFire = true;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.dragPointerId) return;
    e.preventDefault();
    this.dragCurrent = { x: e.clientX, y: e.clientY };

    if (!this.dragMoved) {
      const moved = Math.hypot(
        e.clientX - this.dragStart.x,
        e.clientY - this.dragStart.y,
      );
      if (moved >= DRAG_THRESHOLD_PX) {
        this.dragMoved = true;
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.dragPointerId) {
      // Quick single-finger tap without dragging fires a shot
      if (!this.dragMoved && !this.hadSecondaryTouch) {
        this.queuedTapFire = true;
      }
      this.dragPointerId = null;
      this.dragMoved = false;
      this.hadSecondaryTouch = false;
    } else {
      this.firePointers.delete(e.pointerId);
    }
  };

  private onPointerCancel = (e: PointerEvent) => {
    if (e.pointerId === this.dragPointerId) {
      this.dragPointerId = null;
      this.dragMoved = false;
      this.hadSecondaryTouch = false;
    } else {
      this.firePointers.delete(e.pointerId);
    }
  };

  private findConnectedGamepad(): Gamepad | null {
    const pads = navigator.getGamepads?.() ?? [];
    for (const pad of pads) {
      if (pad && pad.connected) return pad;
    }
    return null;
  }

  private applyDeadzone(value: number): number {
    if (Math.abs(value) < DEADZONE) return 0;
    const sign = Math.sign(value);
    return (sign * (Math.abs(value) - DEADZONE)) / (1 - DEADZONE);
  }

  public poll(): InputState {
    let moveX = 0;
    let moveY = 0;
    let fire = false;
    let confirmHeld = false;
    let pauseHeld = false;

    // 1. Keyboard
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) moveY -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) moveY += 1;
    if (this.keys.has('Space') || this.keys.has('KeyZ') || this.keys.has('Enter')) {
      fire = true;
      confirmHeld = true;
    }
    if (this.keys.has('Escape') || this.keys.has('KeyP')) {
      pauseHeld = true;
    }

    // 2. Touch fire (single-finger tap or multi-touch tap/hold)
    if (this.firePointers.size > 0 || this.queuedTapFire) {
      fire = true;
      this.queuedTapFire = false;
    }

    // 3. Gamepad (iPadOS Bluetooth controllers & desktop gamepads)
    const pad = this.findConnectedGamepad();
    if (pad) {
      this.gamepadName = pad.id;
      const gx = this.applyDeadzone(pad.axes[0] ?? 0);
      const gy = this.applyDeadzone(pad.axes[1] ?? 0);
      const dpadX = (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
      const dpadY = (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);
      const padFire = Boolean(
        pad.buttons[0]?.pressed ||
          pad.buttons[1]?.pressed ||
          pad.buttons[2]?.pressed ||
          pad.buttons[7]?.pressed,
      );
      const padStart = Boolean(pad.buttons[9]?.pressed);

      if (pad.buttons[0]?.pressed || padStart) {
        confirmHeld = true;
      }
      if (padStart) {
        pauseHeld = true;
      }

      if (gx !== 0 || gy !== 0 || dpadX !== 0 || dpadY !== 0 || padFire || padStart) {
        this.lastSource = 'gamepad';
        moveX = dpadX !== 0 ? dpadX : gx;
        moveY = dpadY !== 0 ? dpadY : gy;
        fire = fire || padFire;
      }
    } else {
      this.gamepadName = null;
    }

    const confirmPressed = confirmHeld && !this.prevConfirmHeld;
    this.prevConfirmHeld = confirmHeld;

    const pausePressed = pauseHeld && !this.prevPauseHeld;
    this.prevPauseHeld = pauseHeld;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    return {
      moveX,
      moveY,
      dragTarget: {
        active: this.dragPointerId !== null && this.dragMoved,
        x: this.dragCurrent.x,
        y: this.dragCurrent.y,
      },
      fire,
      confirmPressed,
      pausePressed,
      activeSource: this.lastSource,
      gamepadName: this.gamepadName,
    };
  }
}
