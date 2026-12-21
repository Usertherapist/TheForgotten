import Phaser from 'phaser';

export interface VirtualTouchState {
  left: boolean;
  right: boolean;
  jump: boolean;
  attack: boolean;
  dash: boolean;
  interact: boolean;
}

export interface InputSnapshot {
  moveX: number; // -1, 0, 1
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  attackJustPressed: boolean;
  dashJustPressed: boolean;
  interactJustPressed: boolean;
  pauseJustPressed: boolean;
}

/**
 * Unified Keyboard + Gamepad + Mobile Touch Input System with input buffering.
 */
export class InputSystem {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    j: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    k: Phaser.Input.Keyboard.Key;
    x: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    f: Phaser.Input.Keyboard.Key;
    esc: Phaser.Input.Keyboard.Key;
    p: Phaser.Input.Keyboard.Key;
  };

  public static touch: VirtualTouchState = {
    left: false,
    right: false,
    jump: false,
    attack: false,
    dash: false,
    interact: false,
  };

  private prevTouch: VirtualTouchState = {
    left: false,
    right: false,
    jump: false,
    attack: false,
    dash: false,
    interact: false,
  };

  private prevPadJump = false;
  private prevPadAttack = false;
  private prevPadDash = false;
  private prevPadInteract = false;
  private prevPadPause = false;

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keys = {
        a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        j: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
        z: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
        k: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
        x: kb.addKey(Phaser.Input.Keyboard.KeyCodes.X),
        shift: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
        e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        f: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F),
        esc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
        p: kb.addKey(Phaser.Input.Keyboard.KeyCodes.P),
      };
    }
  }

  public poll(): InputSnapshot {
    const pad = this.scene.input.gamepad?.total ? this.scene.input.gamepad.getPad(0) : null;

    let left = InputSystem.touch.left;
    let right = InputSystem.touch.right;
    let jumpHeld = InputSystem.touch.jump;
    let jumpJustPressed = InputSystem.touch.jump && !this.prevTouch.jump;
    let attackJustPressed = InputSystem.touch.attack && !this.prevTouch.attack;
    let dashJustPressed = InputSystem.touch.dash && !this.prevTouch.dash;
    let interactJustPressed = InputSystem.touch.interact && !this.prevTouch.interact;
    let pauseJustPressed = false;

    if (this.cursors && this.keys) {
      left = left || this.cursors.left.isDown || this.keys.a.isDown;
      right = right || this.cursors.right.isDown || this.keys.d.isDown;
      jumpHeld = jumpHeld || this.cursors.up.isDown || this.keys.w.isDown || this.keys.space.isDown;

      jumpJustPressed =
        jumpJustPressed ||
        Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
        Phaser.Input.Keyboard.JustDown(this.keys.w) ||
        Phaser.Input.Keyboard.JustDown(this.keys.space);

      attackJustPressed =
        attackJustPressed ||
        Phaser.Input.Keyboard.JustDown(this.keys.j) ||
        Phaser.Input.Keyboard.JustDown(this.keys.z);

      dashJustPressed =
        dashJustPressed ||
        Phaser.Input.Keyboard.JustDown(this.keys.k) ||
        Phaser.Input.Keyboard.JustDown(this.keys.x) ||
        Phaser.Input.Keyboard.JustDown(this.keys.shift);

      interactJustPressed =
        interactJustPressed ||
        Phaser.Input.Keyboard.JustDown(this.keys.e) ||
        Phaser.Input.Keyboard.JustDown(this.keys.f);

      pauseJustPressed =
        Phaser.Input.Keyboard.JustDown(this.keys.esc) ||
        Phaser.Input.Keyboard.JustDown(this.keys.p);
    }

    if (pad) {
      const axisX = pad.leftStick.x;
      if (axisX < -0.3 || pad.left) left = true;
      if (axisX > 0.3 || pad.right) right = true;
      const pJump = pad.A;
      const pAtk = pad.X || pad.R1 > 0.5;
      const pDash = pad.B || pad.R2 > 0.5;
      const pInt = pad.Y;
      const pPause = pad.buttons[9]?.pressed ?? false;

      if (pJump) jumpHeld = true;
      if (pJump && !this.prevPadJump) jumpJustPressed = true;
      if (pAtk && !this.prevPadAttack) attackJustPressed = true;
      if (pDash && !this.prevPadDash) dashJustPressed = true;
      if (pInt && !this.prevPadInteract) interactJustPressed = true;
      if (pPause && !this.prevPadPause) pauseJustPressed = true;

      this.prevPadJump = pJump;
      this.prevPadAttack = pAtk;
      this.prevPadDash = pDash;
      this.prevPadInteract = pInt;
      this.prevPadPause = pPause;
    }

    this.prevTouch = { ...InputSystem.touch };

    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      jumpHeld,
      jumpJustPressed,
      attackJustPressed,
      dashJustPressed,
      interactJustPressed,
      pauseJustPressed,
    };
  }
}
