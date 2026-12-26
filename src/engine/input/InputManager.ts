import type { VehicleInputState } from '../sim/VehiclePhysics';

export class InputManager {
  private keys = new Set<string>();
  public touchSteer = 0; // -1..1 from arrows or virtual wheel
  public touchThrottle = 0;
  public touchBrake = 0;
  public touchHandbrake = false;
  public touchNitro = false;
  private gyroSteer = 0;
  private gyroActive = false;

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private onOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta == null) return;
    // Landscape tilt steering using beta angle
    this.gyroSteer = Math.max(-1, Math.min(1, e.beta / 28));
  };

  public attach(onShortcut?: (code: string) => void): () => void {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.onKeyDown(e);
      if (onShortcut && !e.repeat) onShortcut(e.code);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('deviceorientation', this.onOrientation);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('deviceorientation', this.onOrientation);
    };
  }

  public setGyroEnabled(enabled: boolean): void {
    this.gyroActive = enabled;
  }

  public sample(autoAccelerate: boolean, gyroSensitivity: number): VehicleInputState {
    let kbSteer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbSteer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbSteer += 1;

    let throttle = Math.max(
      this.touchThrottle,
      this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0
    );
    const brake = Math.max(
      this.touchBrake,
      this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0
    );
    if (autoAccelerate && brake === 0) throttle = 1;

    let steer = kbSteer !== 0 ? kbSteer : this.touchSteer;
    if (this.gyroActive && Math.abs(this.gyroSteer) > 0.08 && kbSteer === 0) {
      steer = Math.max(-1, Math.min(1, this.gyroSteer * gyroSensitivity));
    }

    return {
      throttle,
      brake,
      steer,
      handbrake: this.touchHandbrake || this.keys.has('Space'),
      nitro: this.touchNitro || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
    };
  }
}
