import type { GameEventMap, GameEventName } from './GameEvents';

export type EventHandler<T> = (payload: T) => void;

/**
 * Typed publish/subscribe event bus for decoupled communication across
 * engine, world, fishing, RPG, audio, and UI modules.
 */
export class EventBus {
  private listeners = new Map<GameEventName, Set<EventHandler<unknown>>>();

  on<K extends GameEventName>(event: K, handler: EventHandler<GameEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as EventHandler<unknown>);
    return () => this.off(event, handler);
  }

  once<K extends GameEventName>(event: K, handler: EventHandler<GameEventMap[K]>): () => void {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  off<K extends GameEventName>(event: K, handler: EventHandler<GameEventMap[K]>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as EventHandler<unknown>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit<K extends GameEventName>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      (handler as EventHandler<GameEventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const gameEvents = new EventBus();
