export interface InputState {
  moveX: number;
  moveY: number;
  fire: boolean;
  activeSource: 'none' | 'touch' | 'gamepad' | 'keyboard';
  gamepadName: string | null;
  touchStick: {
    active: boolean;
    originX: number;
    originY: number;
    currentX: number;
    currentY: number;
  };
}

const DEADZONE = 0.16;
const STICK_RADIUS = 56;

export class InputManager {
  private keys = new Set<string>();
  private stickPointerId: number | null = null;
  private firePointerId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private stickCurrent = { x: 0, y: 0 };
  private lastSource: InputState['activeSource'] = 'none';
  private gamepadName: string | null = null;

  constructor(private readonly target: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);

    target.addEventListener('pointerdown', this.onPointerDown);
    target.addEventListener('pointermove', this.onPointerMove);
    target.addEventListener('pointerup', this.onPointerUp);
    target.addEventListener('pointercancel', this.onPointerUp);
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
    e.preventDefault();
    this.target.setPointerCapture?.(e.pointerId);
    this.lastSource = 'touch';

    const halfWidth = window.innerWidth * 0.5;
    if (e.clientX < halfWidth && this.stickPointerId === null) {
      this.stickPointerId = e.pointerId;
      this.stickOrigin = { x: e.clientX, y: e.clientY };
      this.stickCurrent = { x: e.clientX, y: e.clientY };
    } else if (this.firePointerId === null) {
      this.firePointerId = e.pointerId;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId === this.stickPointerId) {
      e.preventDefault();
      this.stickCurrent = { x: e.clientX, y: e.clientY };
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.stickPointerId) {
      this.stickPointerId = null;
    }
    if (e.pointerId === this.firePointerId) {
      this.firePointerId = null;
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

    // 1. Keyboard
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) moveY -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) moveY += 1;
    if (this.keys.has('Space') || this.keys.has('KeyZ') || this.keys.has('Enter')) {
      fire = true;
    }

    // 2. Touch virtual stick (left half) + fire (right half)
    if (this.stickPointerId !== null) {
      const dx = this.stickCurrent.x - this.stickOrigin.x;
      const dy = this.stickCurrent.y - this.stickOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, STICK_RADIUS);
      if (dist > 0) {
        moveX = (dx / dist) * (clamped / STICK_RADIUS);
        moveY = (dy / dist) * (clamped / STICK_RADIUS);
      }
    }
    if (this.firePointerId !== null) {
      fire = true;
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

      if (gx !== 0 || gy !== 0 || dpadX !== 0 || dpadY !== 0 || padFire) {
        this.lastSource = 'gamepad';
        moveX = dpadX !== 0 ? dpadX : gx;
        moveY = dpadY !== 0 ? dpadY : gy;
        fire = fire || padFire;
      }
    } else {
      this.gamepadName = null;
    }

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    return {
      moveX,
      moveY,
      fire,
      activeSource: this.lastSource,
      gamepadName: this.gamepadName,
      touchStick: {
        active: this.stickPointerId !== null,
        originX: this.stickOrigin.x,
        originY: this.stickOrigin.y,
        currentX: this.stickCurrent.x,
        currentY: this.stickCurrent.y,
      },
    };
  }
}
