import type { LiteRun } from '@da-hanh/game-core';
import type { Vector3 } from '@da-hanh/shared';
import type { AudioManager } from './AudioManager.js';

type AudioPort = Pick<AudioManager, 'play' | 'footstep' | 'setListener' | 'setMusic'>;

/** Presentation reacts to every notice, including multiple notices inside one fixed tick. */
export class LiteAudioPresenter {
  private lastEnemyState = 'Dormant';
  private lastBeat: number | null = null;
  private readonly unsubscribe: () => void;
  private disposed = false;
  constructor(
    private readonly audio: AudioPort,
    private readonly run: LiteRun,
  ) {
    this.unsubscribe = run.events.on('notice', ({ notice }) => {
      if (notice === 'collected' || notice === 'rattle') audio.play('artifact');
      if (notice === 'door') audio.play('door');
      if (notice === 'hit') audio.play('blocked');
      if (notice === 'lightOn' || notice === 'lightOff') audio.play('equipment');
    });
  }
  update(eye: Vector3, yaw: number, footstep: boolean): void {
    if (this.disposed) return;
    const ghost = this.run.ghosts.ghosts.get('lite-spirit');
    this.audio.setListener(eye, yaw);
    if (footstep) this.audio.footstep('concrete');
    if (ghost && ghost.state !== this.lastEnemyState) {
      const position = { ...ghost.position, y: this.run.config.enemy.height };
      if (ghost.state === 'Alert') this.audio.play('alert', { position });
      if (ghost.state === 'Chase') this.audio.play('chase', { position });
      if (ghost.state === 'Interact') this.audio.play('windup', { position });
      this.lastEnemyState = ghost.state;
    }
    const beat =
      this.run.phase === 'Extracting'
        ? Math.ceil((1 - this.run.snapshot().extraction) * this.run.config.extractionSeconds)
        : null;
    if (beat !== null && beat !== this.lastBeat)
      this.audio.play(this.lastBeat === null ? 'extraction' : 'countdown');
    this.lastBeat = beat;
    this.audio.setMusic(
      this.run.phase === 'Extracting'
        ? 'extraction'
        : ghost && ['Chase', 'Interact'].includes(ghost.state)
          ? 'danger'
          : ghost && ['Alert', 'Investigate'].includes(ghost.state)
            ? 'tension'
            : 'calm',
    );
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe();
  }
}
