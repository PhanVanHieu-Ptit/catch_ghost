import type { Vector3 } from '@da-hanh/shared';

export const playerStates = [
  'Idle',
  'Walking',
  'Running',
  'Crouching',
  'Jumping',
  'Falling',
  'Interacting',
  'Carrying',
  'Capturing',
  'Hiding',
  'Captured',
  'Incapacitated',
] as const;
export type PlayerState = (typeof playerStates)[number];
export interface PlayerInput {
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  interact: boolean;
  sprint?: boolean;
  crouch?: boolean;
  jump?: boolean;
}
export interface PlayerConfig {
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  jumpSpeed: number;
  terminalSpeed: number;
  maxStamina: number;
  sprintDrain: number;
  staminaRegen: number;
  regenDelay: number;
  sprintRecovery: number;
  crouchHalfHeight: number;
  maxSlopeDegrees: number;
  slideSlopeDegrees: number;
  stepHeight: number;
  stepWidth: number;
  groundSnap: number;
  softLoad: number;
  hardLoad: number;
  minLoadSpeed: number;
  stride: number;
  cameraResponse: number;
  thirdPersonDistance: number;
  cameraRadius: number;
  bobAmplitude: number;
}
/** Supplied by gameplay/authority, never by device mapping. */
export interface PlayerActivity {
  carrying: boolean;
  twoHanded: boolean;
  loadKg: number;
  capturing: boolean;
  interacting: boolean;
  hiding: boolean;
  captured: boolean;
  incapacitated: boolean;
  carryDrainPerKg: number;
}
export interface PlayerGround {
  readonly grounded: boolean;
  readonly ceiling: boolean;
  setCrouched(value: boolean): boolean;
}
const axis = (value: number) => (Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0);

/** Pure fixed-tick motor. Physics owns contacts; presentation only reads this state. */
export class PlayerController {
  state: PlayerState = 'Idle';
  stamina: number;
  grounded = false;
  crouched = false;
  verticalSpeed = 0;
  distance = 0;
  footstep = false;
  readonly movement = { x: 0, y: 0, z: 0 };
  readonly activity: PlayerActivity = {
    carrying: false,
    twoHanded: false,
    loadKg: 0,
    capturing: false,
    interacting: false,
    hiding: false,
    captured: false,
    incapacitated: false,
    carryDrainPerKg: 0,
  };
  private regenWait = 0;
  private exhausted = false;
  moving = false;
  running = false;
  private interacting = false;
  private lastStepDistance = 0;
  constructor(
    readonly config: PlayerConfig,
    private readonly gravity: number,
  ) {
    this.stamina = config.maxStamina;
  }
  setActivity(activity: Partial<PlayerActivity>): void {
    Object.assign(this.activity, activity);
    this.activity.loadKg = Number.isFinite(this.activity.loadKg)
      ? Math.max(0, this.activity.loadKg)
      : this.config.hardLoad;
    if (this.immobilized) {
      this.interacting = false;
      this.moving = false;
      this.running = false;
      this.footstep = false;
      this.movement.x = 0;
      this.movement.z = 0;
    }
    this.selectState();
  }
  private get immobilized(): boolean {
    return this.activity.incapacitated || this.activity.captured || this.activity.hiding;
  }
  beginInteraction(): boolean {
    if (this.immobilized || this.activity.capturing || !this.grounded) return false;
    this.interacting = true;
    this.state = 'Interacting';
    return true;
  }
  prepare(seconds: number, input: PlayerInput, ground: PlayerGround): Vector3 {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 0.1)
      throw new Error('Player timestep must be in (0, 0.1]');
    this.footstep = false;
    this.interacting = false;
    this.grounded = ground.grounded;
    this.crouched = ground.setCrouched(
      this.activity.hiding ||
        (Boolean(input.crouch) && !this.activity.incapacitated && !this.activity.captured),
    );
    let x = axis(input.moveX),
      z = axis(input.moveZ);
    if (this.immobilized) {
      x = 0;
      z = 0;
    }
    const length = Math.max(1, Math.hypot(x, z));
    this.moving = Math.hypot(x, z) > 0.001;
    if (this.exhausted && this.stamina >= this.config.sprintRecovery) this.exhausted = false;
    this.running =
      Boolean(input.sprint) &&
      this.moving &&
      this.grounded &&
      !this.crouched &&
      !this.activity.capturing &&
      !this.immobilized &&
      !this.activity.twoHanded &&
      this.activity.loadKg <= this.config.softLoad &&
      !this.exhausted &&
      this.stamina > 0;
    let speed = this.crouched ? this.config.crouchSpeed : this.config.walkSpeed;
    if (this.running) {
      // Spend only the affordable fraction of the tick at sprint speed.
      const fraction = Math.min(1, this.stamina / (this.config.sprintDrain * seconds));
      speed += (this.config.sprintSpeed - speed) * fraction;
      this.stamina = Math.max(0, this.stamina - this.config.sprintDrain * seconds);
      this.regenWait = this.config.regenDelay;
      if (this.stamina === 0) {
        this.exhausted = true;
        this.running = false;
      }
    } else if (!(
      this.activity.carrying &&
      this.moving &&
      this.grounded &&
      this.activity.carryDrainPerKg > 0
    )) {
      const regenTime = Math.max(0, seconds - this.regenWait);
      this.regenWait = Math.max(0, this.regenWait - seconds);
      this.stamina = Math.min(
        this.config.maxStamina,
        this.stamina + this.config.staminaRegen * regenTime,
      );
    }
    const loadRatio = Math.max(
      0,
      Math.min(
        1,
        (this.activity.loadKg - this.config.softLoad) /
          (this.config.hardLoad - this.config.softLoad),
      ),
    );
    speed *= 1 - loadRatio * (1 - this.config.minLoadSpeed);
    if (
      this.activity.carrying &&
      this.moving &&
      this.grounded &&
      !this.immobilized &&
      this.activity.carryDrainPerKg > 0
    ) {
      this.stamina = Math.max(
        0,
        this.stamina - this.activity.loadKg * this.activity.carryDrainPerKg * seconds,
      );
      this.regenWait = this.config.regenDelay;
    }
    const yaw = Number.isFinite(input.yaw) ? input.yaw : 0;
    this.movement.x = ((x * Math.cos(yaw) + z * Math.sin(yaw)) * speed * seconds) / length;
    this.movement.z = ((-x * Math.sin(yaw) + z * Math.cos(yaw)) * speed * seconds) / length;
    if (this.grounded && this.verticalSpeed < 0) this.verticalSpeed = 0;
    if (
      input.jump &&
      this.grounded &&
      !this.crouched &&
      !this.immobilized &&
      !this.activity.capturing &&
      !this.activity.twoHanded
    ) {
      this.verticalSpeed = this.config.jumpSpeed;
      this.grounded = false;
    }
    // Jump is an edge, not an auto-repeat while held through landing.
    input.jump = false;
    this.verticalSpeed = Math.max(
      -this.config.terminalSpeed,
      this.verticalSpeed - this.gravity * seconds,
    );
    this.movement.y = this.verticalSpeed * seconds;
    this.selectState();
    return this.movement;
  }
  resolve(ground: PlayerGround, actualDistance: number): void {
    this.grounded = ground.grounded;
    if ((this.grounded && this.verticalSpeed < 0) || (ground.ceiling && this.verticalSpeed > 0))
      this.verticalSpeed = 0;
    this.moving = !this.immobilized && actualDistance > 0.0001;
    if (!this.moving) this.running = false;
    if (this.grounded && this.moving) {
      this.distance += actualDistance;
      if (this.distance - this.lastStepDistance >= this.config.stride) {
        this.lastStepDistance = this.distance;
        this.footstep = true;
      }
    }
    this.selectState();
  }
  private selectState(): void {
    this.state = this.activity.captured
      ? 'Captured'
      : this.activity.hiding
        ? 'Hiding'
        : this.activity.incapacitated
          ? 'Incapacitated'
          : !this.grounded
            ? this.verticalSpeed > 0
              ? 'Jumping'
              : 'Falling'
            : this.interacting || this.activity.interacting
              ? 'Interacting'
              : this.activity.capturing
                ? 'Capturing'
                : this.activity.carrying
                  ? 'Carrying'
                  : this.crouched
                    ? 'Crouching'
                    : this.moving
                      ? this.running
                        ? 'Running'
                        : 'Walking'
                      : 'Idle';
  }
}
