/**
 * Hub unificado de entrada (Touch COD Mobile + Teclado/Mouse com Pointer Lock + Gamepad Bluetooth/USB).
 * Detecta automaticamente o ultimo dispositivo usado e nunca pausa ao conectar/desconectar controles.
 */
import {
  applyRadialDeadzone,
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  type GameOptions,
  type InputDeviceType,
} from '../core/config';

export interface InputSnapshot {
  moveX: number; // -1..1 (direita positivo)
  moveY: number; // -1..1 (frente positivo)
  sprintHeld: boolean;
  fireHeld: boolean;
  fireJustPressed: boolean;
  adsHeld: boolean;
  adsTogglePressed: boolean;
  dodgePressed: boolean;
  reloadPressed: boolean;
  healPressed: boolean;
  energyPressed: boolean;
  interactPressed: boolean;
  // Deltas separados para sensibilidade / inverter Y individuais
  lookDXTouch: number;
  lookDYTouch: number;
  lookDXMouse: number;
  lookDYMouse: number;
  lookDXGamepad: number;
  lookDYGamepad: number;
  activeDevice: InputDeviceType;
  pointerLocked: boolean;
  connectedGamepad: string | null;
}

function isTouchPrimary(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    (window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
    navigator.maxTouchPoints > 0
  );
}

export class InputHub {
  private readonly keys = new Set<string>();
  private mouseFireHeld = false;
  private mouseAdsHeld = false;
  private mouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private pointerLocked = false;

  // Estado vindo dos controles touch (COD Mobile)
  private joyX = 0;
  private joyY = 0;
  private joySprint = false;
  private touchFireHeld = false;
  private touchAdsHeld = false;

  // Gamepad estado anterior para deteccao de borda
  private prevPadButtons: boolean[] = [];
  private connectedGamepadName: string | null = null;
  private activeDevice: InputDeviceType = isTouchPrimary() ? 'touch' : 'kbm';
  private opts: GameOptions | null = null;

  // Bordas de disparo unico (consumidas por frame)
  private edgeFire = false;
  private edgeAdsToggle = false;
  private edgeDodge = false;
  private edgeReload = false;
  private edgeHeal = false;
  private edgeEnergy = false;
  private edgeInteract = false;

  private accTouchX = 0;
  private accTouchY = 0;
  private accMouseX = 0;
  private accMouseY = 0;
  private accPadX = 0;
  private accPadY = 0;

  // Captura de remapeamento (quando aberta na tela de Opcoes)
  private remappingActive = false;

  private readonly targetEl: HTMLElement;
  private readonly onPauseKey: () => void;
  private readonly onMuteKey: () => void;
  private readonly onStartKey: () => void;
  private readonly onUserGesture: () => void;
  private readonly onDeviceChange?: (dev: InputDeviceType, gamepadName: string | null) => void;
  private readonly onPointerLockChange?: (locked: boolean) => void;

  constructor(
    targetEl: HTMLElement,
    callbacks: {
      onPauseKey: () => void;
      onMuteKey: () => void;
      onStartKey: () => void;
      onUserGesture: () => void;
      onDeviceChange?: (dev: InputDeviceType, gamepadName: string | null) => void;
      onPointerLockChange?: (locked: boolean) => void;
    },
  ) {
    this.targetEl = targetEl;
    this.onPauseKey = callbacks.onPauseKey;
    this.onMuteKey = callbacks.onMuteKey;
    this.onStartKey = callbacks.onStartKey;
    this.onUserGesture = callbacks.onUserGesture;
    this.onDeviceChange = callbacks.onDeviceChange;
    this.onPointerLockChange = callbacks.onPointerLockChange;

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);

    targetEl.addEventListener('mousedown', this.handleMouseDown);
    targetEl.addEventListener('touchstart', this.handleCanvasTouchStart, { passive: true });
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    targetEl.addEventListener('contextmenu', this.handleContextMenu);

    this.refreshGamepadName();
  }

  setOptions(opts: GameOptions): void {
    this.opts = opts;
  }

  setRemappingActive(active: boolean): void {
    this.remappingActive = active;
  }

  getActiveDevice(): InputDeviceType {
    return this.activeDevice;
  }

  getConnectedGamepad(): string | null {
    return this.connectedGamepadName;
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  requestPointerLock(): void {
    if (document.body.dataset.state !== 'playing') return;
    if (document.pointerLockElement === this.targetEl) return;
    try {
      const fn = (this.targetEl as HTMLElement & { requestPointerLock?: () => Promise<void> | void })
        .requestPointerLock;
      if (typeof fn === 'function') {
        const res = fn.call(this.targetEl);
        if (res && typeof (res as Promise<void>).catch === 'function') {
          (res as Promise<void>).catch(() => {
            // Iframe/headless pode negar pointer lock; fallback de mouse continua funcionando.
          });
        }
      }
    } catch {
      // Fallback silencioso
    }
  }

  exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  vibrate(durationMs: number, weak = 0.35, strong = 0.65): void {
    if (this.opts && !this.opts.vibracao) return;
    // Gamepad rumble (quando suportado)
    if (this.activeDevice === 'gamepad') {
      try {
        const pad = this.getFirstGamepad();
        const act = (pad as (Gamepad & {
          vibrationActuator?: {
            playEffect?: (
              type: string,
              params: { duration: number; weakMagnitude: number; strongMagnitude: number },
            ) => Promise<string> | void;
          };
        }) | null)?.vibrationActuator;
        if (act?.playEffect) {
          const p = act.playEffect('dual-rumble', {
            duration: durationMs,
            weakMagnitude: Math.max(0, Math.min(1, weak)),
            strongMagnitude: Math.max(0, Math.min(1, strong)),
          });
          if (p && typeof (p as Promise<string>).catch === 'function') {
            (p as Promise<string>).catch(() => {});
          }
        }
      } catch {
        // Sem suporte a rumble no dispositivo/browser
      }
      return;
    }
    // Mobile vibration API (somente no touch e se suportado)
    if (this.activeDevice === 'touch') {
      try {
        navigator.vibrate?.(durationMs);
      } catch {
        // Sem suporte
      }
    }
  }

  readPressedGamepadButton(): number | null {
    const pad = this.getFirstGamepad();
    if (!pad) return null;
    for (let i = 0; i < pad.buttons.length; i++) {
      if (pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.6) return i;
    }
    return null;
  }

  private setActiveDevice(dev: InputDeviceType): void {
    if (this.activeDevice !== dev) {
      this.activeDevice = dev;
      this.onDeviceChange?.(dev, this.connectedGamepadName);
    }
  }

  private getKeyBindings() {
    return this.opts?.keyBindings ?? DEFAULT_KEY_BINDINGS;
  }

  private getGamepadBindings() {
    return this.opts?.gamepadBindings ?? DEFAULT_GAMEPAD_BINDINGS;
  }

  private getFirstGamepad(): Gamepad | null {
    try {
      const pads = navigator.getGamepads?.();
      if (!pads) return null;
      for (const p of pads) {
        if (p && p.connected) return p;
      }
    } catch {
      return null;
    }
    return null;
  }

  private refreshGamepadName(): void {
    const pad = this.getFirstGamepad();
    this.connectedGamepadName = pad ? pad.id || 'Gamepad' : null;
  }

  private handleGamepadConnected = (e: Event): void => {
    const ge = e as GamepadEvent;
    this.connectedGamepadName = ge.gamepad?.id || 'Gamepad';
    // NAO pausa nem trava ao conectar controle
    this.onDeviceChange?.(this.activeDevice, this.connectedGamepadName);
  };

  private handleGamepadDisconnected = (): void => {
    this.prevPadButtons = [];
    this.refreshGamepadName();
    // NAO pausa nem trava ao desconectar: volta suavemente para touch ou teclado/mouse
    if (this.activeDevice === 'gamepad') {
      this.activeDevice = isTouchPrimary() ? 'touch' : 'kbm';
    }
    this.onDeviceChange?.(this.activeDevice, this.connectedGamepadName);
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.targetEl;
    this.pointerLocked = locked;
    this.onPointerLockChange?.(locked);
  };

  private handleCanvasTouchStart = (): void => {
    this.onUserGesture();
    this.setActiveDevice('touch');
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.remappingActive) return;
    const code = e.code;
    const kb = this.getKeyBindings();

    if (
      code === 'Space' ||
      code === kb.dodge ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.onUserGesture();
    this.setActiveDevice('kbm');
    const isRepeat = e.repeat;
    this.keys.add(code);

    if (isRepeat) return;

    if (code === 'Escape' || code === kb.pause) {
      this.onPauseKey();
      return;
    }
    if (code === 'KeyM') {
      this.onMuteKey();
      return;
    }
    if (code === 'Enter' || (code === 'Space' && document.body.dataset.state === 'title')) {
      this.onStartKey();
      if (document.body.dataset.state !== 'playing') return;
    }
    if (code === kb.dodge) this.edgeDodge = true;
    if (code === kb.reload) this.edgeReload = true;
    if (code === kb.interact) this.edgeInteract = true;
    if (code === kb.energy) this.edgeEnergy = true;
    if (code === kb.heal) this.edgeHeal = true;
    if (code === kb.ads) this.edgeAdsToggle = true;
    if (code === kb.fire) this.edgeFire = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clearAll();
  };

  private handleVisibility = (): void => {
    if (document.hidden) this.clearAll();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.onUserGesture();
    if (document.body.dataset.state !== 'playing') return;
    this.setActiveDevice('kbm');

    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      this.mouseFireHeld = true;
      this.edgeFire = true;
      this.mouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    } else if (e.button === 2) {
      this.mouseAdsHeld = true;
      this.edgeAdsToggle = true;
      if (!this.pointerLocked) {
        this.mouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    } else if (e.button === 1) {
      // Botao do meio permite girar camera sem atirar mesmo sem pointer lock
      e.preventDefault();
      this.mouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseFireHeld = false;
      this.mouseDragging = this.mouseAdsHeld;
    } else if (e.button === 2) {
      this.mouseAdsHeld = false;
      this.mouseDragging = this.mouseFireHeld;
    } else if (e.button === 1) {
      this.mouseDragging = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (document.body.dataset.state !== 'playing') return;
    if (this.pointerLocked) {
      this.setActiveDevice('kbm');
      this.accMouseX += e.movementX;
      this.accMouseY += e.movementY;
    } else if (this.mouseDragging) {
      this.setActiveDevice('kbm');
      this.accMouseX += e.clientX - this.lastMouseX;
      this.accMouseY += e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  // Metodos usados pelos controles touch COD Mobile
  setJoystick(x: number, y: number, sprint: boolean): void {
    this.setActiveDevice('touch');
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
    this.joySprint = sprint;
  }

  addTouchLook(dx: number, dy: number): void {
    this.setActiveDevice('touch');
    this.accTouchX += dx;
    this.accTouchY += dy;
  }

  setTouchFire(held: boolean): void {
    this.onUserGesture();
    this.setActiveDevice('touch');
    if (held && !this.touchFireHeld) this.edgeFire = true;
    this.touchFireHeld = held;
  }

  setTouchAds(held: boolean, isToggleMode: boolean): void {
    this.onUserGesture();
    this.setActiveDevice('touch');
    if (isToggleMode) {
      if (held && !this.touchAdsHeld) this.edgeAdsToggle = true;
    }
    this.touchAdsHeld = held;
  }

  triggerDodge(): void {
    this.onUserGesture();
    this.edgeDodge = true;
  }

  triggerReload(): void {
    this.onUserGesture();
    this.edgeReload = true;
  }

  triggerHeal(): void {
    this.onUserGesture();
    this.edgeHeal = true;
  }

  triggerEnergy(): void {
    this.onUserGesture();
    this.edgeEnergy = true;
  }

  triggerInteract(): void {
    this.onUserGesture();
    this.edgeInteract = true;
  }

  clearAll(): void {
    this.keys.clear();
    this.mouseFireHeld = false;
    this.mouseAdsHeld = false;
    this.mouseDragging = false;
    this.joyX = 0;
    this.joyY = 0;
    this.joySprint = false;
    this.touchFireHeld = false;
    this.touchAdsHeld = false;
    this.edgeFire = false;
    this.edgeAdsToggle = false;
    this.edgeDodge = false;
    this.edgeReload = false;
    this.edgeHeal = false;
    this.edgeEnergy = false;
    this.edgeInteract = false;
    this.accTouchX = 0;
    this.accTouchY = 0;
    this.accMouseX = 0;
    this.accMouseY = 0;
    this.accPadX = 0;
    this.accPadY = 0;
  }

  consume(dt = 0.016): InputSnapshot {
    const kb = this.getKeyBindings();
    const gb = this.getGamepadBindings();
    const dz = this.opts?.gamepadZonaMorta ?? 0.16;

    let moveX = this.joyX;
    let moveY = this.joyY;
    let sprintHeld =
      this.joySprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    let fireHeld = this.mouseFireHeld || this.touchFireHeld || this.keys.has(kb.fire);
    let adsHeld = this.mouseAdsHeld || this.touchAdsHeld || this.keys.has(kb.ads);

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;

    // Leitura do Gamepad (Bluetooth / USB: Xbox, PlayStation, generico)
    const pad = this.getFirstGamepad();
    if (pad) {
      if (!this.connectedGamepadName) {
        this.connectedGamepadName = pad.id || 'Gamepad';
        this.onDeviceChange?.(this.activeDevice, this.connectedGamepadName);
      }

      const ls = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, dz);
      const rs = applyRadialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, dz);

      if (ls.mag > 0) {
        this.setActiveDevice('gamepad');
        moveX += ls.x;
        moveY -= ls.y; // Y negativo no eixo do gamepad = frente
        if (ls.mag >= 0.88) sprintHeld = true;
      }

      if (rs.mag > 0) {
        this.setActiveDevice('gamepad');
        // Escala independente do FPS
        this.accPadX += rs.x * dt * 360;
        this.accPadY += rs.y * dt * 300;
      }

      const pressedAt = (idx: number): boolean => {
        const b = pad.buttons[idx];
        return Boolean(b && (b.pressed || b.value > 0.35));
      };

      const padFire = pressedAt(gb.fire);
      const padAds = pressedAt(gb.ads);
      if (padFire) {
        this.setActiveDevice('gamepad');
        fireHeld = true;
        if (!this.prevPadButtons[gb.fire]) this.edgeFire = true;
      }
      if (padAds) {
        this.setActiveDevice('gamepad');
        adsHeld = true;
        if (!this.prevPadButtons[gb.ads]) this.edgeAdsToggle = true;
      }

      const checkEdge = (idx: number, cb: () => void) => {
        const cur = pressedAt(idx);
        if (cur && !this.prevPadButtons[idx]) {
          this.setActiveDevice('gamepad');
          cb();
        }
      };

      if (!this.remappingActive) {
        checkEdge(gb.dodge, () => (this.edgeDodge = true));
        checkEdge(gb.reload, () => (this.edgeReload = true));
        checkEdge(gb.interact, () => (this.edgeInteract = true));
        checkEdge(gb.energy, () => (this.edgeEnergy = true));
        checkEdge(gb.heal, () => (this.edgeHeal = true));
        checkEdge(gb.pause, () => this.onPauseKey());
      }

      const nextPrev: boolean[] = [];
      for (let i = 0; i < pad.buttons.length; i++) {
        nextPrev[i] = pressedAt(i);
      }
      this.prevPadButtons = nextPrev;
    }

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const snap: InputSnapshot = {
      moveX,
      moveY,
      sprintHeld,
      fireHeld,
      fireJustPressed: this.edgeFire,
      adsHeld,
      adsTogglePressed: this.edgeAdsToggle,
      dodgePressed: this.edgeDodge,
      reloadPressed: this.edgeReload,
      healPressed: this.edgeHeal,
      energyPressed: this.edgeEnergy,
      interactPressed: this.edgeInteract,
      lookDXTouch: this.accTouchX,
      lookDYTouch: this.accTouchY,
      lookDXMouse: this.accMouseX,
      lookDYMouse: this.accMouseY,
      lookDXGamepad: this.accPadX,
      lookDYGamepad: this.accPadY,
      activeDevice: this.activeDevice,
      pointerLocked: this.pointerLocked,
      connectedGamepad: this.connectedGamepadName,
    };

    this.edgeFire = false;
    this.edgeAdsToggle = false;
    this.edgeDodge = false;
    this.edgeReload = false;
    this.edgeHeal = false;
    this.edgeEnergy = false;
    this.edgeInteract = false;
    this.accTouchX = 0;
    this.accTouchY = 0;
    this.accMouseX = 0;
    this.accMouseY = 0;
    this.accPadX = 0;
    this.accPadY = 0;

    return snap;
  }

  dispose(): void {
    this.exitPointerLock();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    this.targetEl.removeEventListener('mousedown', this.handleMouseDown);
    this.targetEl.removeEventListener('touchstart', this.handleCanvasTouchStart);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.targetEl.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
