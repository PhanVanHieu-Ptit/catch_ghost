export interface MiniPoint {
  readonly x: number;
  readonly y: number;
}
export interface MiniRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export type MiniRelicKind = 'bell' | 'ticket' | 'cup';
export interface MiniConfig {
  readonly version: string;
  readonly fixedStepHz: number;
  readonly hudHz: number;
  readonly seconds: number;
  readonly slots: number;
  readonly health: number;
  readonly reach: number;
  readonly radius: number;
  readonly walkSpeed: number;
  readonly sprintSpeed: number;
  readonly heavySpeedFactor: number;
  readonly lanternLightFactor: number;
  readonly staminaDrain: number;
  readonly staminaRegen: number;
  readonly damageGrace: number;
  readonly hideSeconds: number;
  readonly extractionSeconds: number;
  readonly grid: number;
  readonly map: {
    readonly width: number;
    readonly height: number;
    readonly spawn: MiniPoint;
    readonly exit: MiniPoint;
    readonly safe: MiniRect;
    readonly walls: readonly MiniRect[];
    readonly hiding: readonly (MiniPoint & { readonly id: string })[];
  };
  readonly relics: readonly {
    readonly kind: MiniRelicKind;
    readonly value: number;
    readonly behavior: 'noise' | 'glow' | 'heavy';
    readonly position: MiniPoint;
  }[];
  readonly ghosts: readonly {
    readonly id: string;
    readonly kind: 'bell' | 'lantern';
    readonly patrol: readonly MiniPoint[];
    readonly speed: number;
    readonly chaseSpeed: number;
    readonly sight: number;
    readonly hearing: number;
    readonly wake: number;
    readonly warning: number;
    readonly memory: number;
  }[];
}
export type MiniOutcome = 'success' | 'withdrawn' | 'caught' | 'timeout' | 'abandoned';
export interface MiniResult {
  readonly outcome: MiniOutcome;
  readonly seed: string;
  readonly seconds: number;
  readonly value: number;
  readonly items: readonly MiniRelicKind[];
}
export type MiniNotice =
  | 'ready'
  | 'collected'
  | 'full'
  | 'dropped'
  | 'hidden'
  | 'seen'
  | 'exposed'
  | 'hit'
  | 'alert'
  | 'extracting'
  | 'early'
  | 'blocked'
  | 'lightOn'
  | 'lightOff'
  | 'linking'
  | 'linkInterrupted'
  | 'needCargo'
  | 'escape';
export type MiniAction = 'collect' | 'hide' | 'unhide' | 'extract' | 'link';
export interface MiniView {
  readonly elapsed: number;
  readonly remaining: number;
  readonly hp: number;
  readonly stamina: number;
  readonly light: boolean;
  readonly hidden: boolean;
  readonly hideLeft: number;
  readonly bag: readonly {
    readonly id: string;
    readonly kind: MiniRelicKind;
    readonly value: number;
  }[];
  readonly position: MiniPoint;
  readonly prompt: MiniAction | null;
  readonly notice: MiniNotice;
  readonly event: number;
  readonly extraction: number;
  readonly early: boolean;
  readonly danger: boolean;
  readonly operation: {
    readonly phase: 'search' | 'linking' | 'escape';
    readonly progress: number;
    readonly remaining: number | null;
  } | null;
  readonly result: MiniResult | null;
}
