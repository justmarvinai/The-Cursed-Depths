/** The only place that knows where data is kept. Electron will bring its own version. */
export interface SaveStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
}

const PREFIX = 'cursed-depths:';

class BrowserStorage implements SaveStorage {
  /** Used when the browser forbids saving, for example in private windows. */
  private readonly memory = new Map<string, string>();

  read(key: string): string | null {
    try {
      return window.localStorage.getItem(PREFIX + key) ?? this.memory.get(key) ?? null;
    } catch {
      return this.memory.get(key) ?? null;
    }
  }

  write(key: string, value: string): void {
    this.memory.set(key, value);
    try {
      window.localStorage.setItem(PREFIX + key, value);
    } catch {
      // Still works for this visit, thanks to the copy in memory.
    }
  }

  remove(key: string): void {
    this.memory.delete(key);
    try {
      window.localStorage.removeItem(PREFIX + key);
    } catch {
      // Nothing to remove then.
    }
  }
}

export const storage: SaveStorage = new BrowserStorage();
