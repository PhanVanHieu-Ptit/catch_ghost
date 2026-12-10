import { parseSaveSlots, type SaveSlots, type SaveStore } from './SaveGameService.js';
const empty = (): SaveSlots => ({ main: null, backup: null, quarantine: null });
export class IndexedDbSaveStore implements SaveStore {
  private db: Promise<IDBDatabase> | null = null;
  private open(): Promise<IDBDatabase> {
    if (!this.db)
      this.db = new Promise((resolve, reject) => {
        const request = indexedDB.open('da-hanh.progression', 1);
        let blocked = false;
        request.onupgradeneeded = () => {
          request.result.createObjectStore('saves');
        };
        request.onerror = () => {
          this.db = null;
          reject(request.error);
        };
        request.onblocked = () => {
          blocked = true;
          this.db = null;
          reject(new Error('IndexedDB blocked'));
        };
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) {
            db.close();
            return;
          }
          db.onversionchange = () => {
            db.close();
            this.db = null;
          };
          resolve(db);
        };
      });
    return this.db;
  }
  async transact(update: (slots: SaveSlots) => SaveSlots): Promise<SaveSlots> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite'),
        store = tx.objectStore('saves');
      let next: SaveSlots, failure: unknown;
      const request = store.get('solo');
      request.onsuccess = () => {
        try {
          const slots = request.result === undefined ? empty() : parseSaveSlots(request.result);
          next = update(slots);
          if (JSON.stringify(slots) !== JSON.stringify(next)) store.put(next, 'solo');
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(next);
      tx.onabort = tx.onerror = () => reject(failure ?? tx.error ?? new Error('Save aborted'));
    });
  }
  async close(): Promise<void> {
    if (this.db) (await this.db).close();
    this.db = null;
  }
}
