// Keyboard input mapped to game actions. Keyboard only for the first build.

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'hammer' | 'torch' | 'gadget' | 'use' | 'pause' | 'confirm';

const KEYMAP: Record<string, Action[]> = {
  ArrowLeft: ['left'], KeyA: ['left'],
  ArrowRight: ['right'], KeyD: ['right'],
  ArrowUp: ['up'], KeyW: ['up'],
  ArrowDown: ['down'], KeyS: ['down'],
  KeyZ: ['jump', 'confirm'], Space: ['jump', 'confirm'],
  KeyX: ['hammer'],
  KeyC: ['torch'],
  KeyV: ['gadget'],
  KeyE: ['use', 'confirm'], Enter: ['confirm'],
  Escape: ['pause'], KeyP: ['pause']
};

class Input {
  private down = new Set<Action>();
  private pressedNow = new Set<Action>();
  private rawPressed = new Set<string>();

  attach(target: Window): void {
    target.addEventListener('keydown', e => {
      if (e.repeat) return;
      const acts = KEYMAP[e.code];
      this.rawPressed.add(e.code);
      if (!acts) return;
      e.preventDefault();
      for (const a of acts) { if (!this.down.has(a)) this.pressedNow.add(a); this.down.add(a); }
    });
    target.addEventListener('keyup', e => {
      const acts = KEYMAP[e.code];
      if (!acts) return;
      for (const a of acts) this.down.delete(a);
    });
    target.addEventListener('blur', () => this.down.clear());
  }

  held(a: Action): boolean { return this.down.has(a); }
  pressed(a: Action): boolean { return this.pressedNow.has(a); }
  /** Raw key codes pressed this frame (debug keys, initials entry). */
  keyPressed(code: string): boolean { return this.rawPressed.has(code); }
  /** Call once at the end of every fixed update. */
  endFrame(): void { this.pressedNow.clear(); this.rawPressed.clear(); }
  /** Test hook: simulate presses without a keyboard. */
  simulate(a: Action, isDown: boolean): void {
    if (isDown) { if (!this.down.has(a)) this.pressedNow.add(a); this.down.add(a); } else this.down.delete(a);
  }
}

export const input = new Input();
