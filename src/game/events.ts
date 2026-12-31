import { MissionStep, PlayerRole, ShopId } from './types';

/**
 * Typed domain event bus for O Bega.
 * Decouples 3D world, HUD, mission logic, and persistence —
 * ready to plug in a real-time multiplayer transport later
 * without rewriting UI or scene code.
 */
export interface GameEventMap {
  'mission:offered': { missionId: string; shopId: ShopId; destinationId: string; rewardKz: number; rewardXp: number };
  'mission:accepted': { missionId: string; shopId: ShopId; destinationId: string };
  'mission:step': { missionId: string; step: MissionStep };
  'mission:completed': { missionId: string; rewardKz: number; rewardXp: number; rewardCoins: number };
  'mission:cancelled': { missionId: string };
  'xp:gained': { amount: number; totalXp: number; reason: string };
  'level:up': { previousLevel: number; newLevel: number; title: string };
  'player:moved': { x: number; z: number; yaw: number; role: PlayerRole; carrying: boolean };
}

type Listener<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

const listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();

export function subscribeGameEvent<K extends keyof GameEventMap>(
  event: K,
  listener: Listener<K>
): () => void {
  let set = listeners.get(event);
  if (!set) {
    set = new Set();
    listeners.set(event, set);
  }
  set.add(listener as Listener<never>);
  return () => {
    set?.delete(listener as Listener<never>);
  };
}

export function emitGameEvent<K extends keyof GameEventMap>(
  event: K,
  payload: GameEventMap[K]
): void {
  const set = listeners.get(event);
  if (!set) return;
  for (const listener of set) {
    try {
      (listener as Listener<K>)(payload);
    } catch (err) {
      console.error(`GameEvent handler error for ${event}:`, err);
    }
  }
}
