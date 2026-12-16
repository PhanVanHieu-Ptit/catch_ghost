import { randomInt } from 'node:crypto';
import type { PublicRoom } from '@da-hanh/shared';
import type { RoomController } from './RoomController.js';

/** Single-process directory. Codes are private invite capabilities, never listed publicly. */
export class RoomDirectory {
  private readonly rooms = new Map<string, RoomController>();
  private readonly displayNames = new Map<string, () => boolean>();
  newCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code: string;
    do {
      code = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }
  add(room: RoomController, displayName = () => false): void {
    if (this.rooms.size >= 1000) throw new Error('Room capacity reached');
    this.rooms.set(room.code, room);
    this.displayNames.set(room.code, displayName);
  }
  remove(code: string): void {
    this.rooms.delete(code);
    this.displayNames.delete(code);
  }
  resolve(code: string): string {
    const room = this.rooms.get(code);
    if (!room?.joinable()) throw new Error('Room unavailable');
    return room.id;
  }
  list(): PublicRoom[] {
    return [...this.rooms.values()]
      .filter((r) => r.joinable() && r.snapshot().visibility === 'public')
      .slice(0, 100)
      .map((r) => {
        const s = r.snapshot();
        return {
          id: r.id,
          host: this.displayNames.get(r.code)?.()
            ? (s.players.find((p) => p.id === s.hostId)?.name ?? '')
            : 'Trạm 13',
          players: s.players.length,
          capacity: s.capacity,
          phase: s.phase as PublicRoom['phase'],
          definitionId: s.definitionId,
        };
      });
  }
}
