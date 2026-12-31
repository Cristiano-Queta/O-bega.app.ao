import type { MissionOffer, PlayerRole, ShopId } from './types';

export type RoomId = 'praca-01' | 'praca-02' | 'comercial-01';

export interface RoomSummary {
  id: RoomId;
  name: string;
  capacity: number;
  count: number;
}

export type PlayerLiveStatus = 'explorar' | 'entregar' | 'comprar' | 'banca';

export interface RemotePlayerSnapshot {
  id: string;
  roomId: RoomId;
  name: string;
  role: PlayerRole;
  shirtColor: string;
  hatColor: string;
  x: number;
  z: number;
  yaw: number;
  carrying: boolean;
  level: number;
  status: PlayerLiveStatus;
  updatedAt: number;
}

export interface SharedContestedMission extends MissionOffer {
  roomId: RoomId;
  orderId?: string;
  buyerId?: string;
  claimedById: string | null;
  claimedByName: string | null;
  claimedAt: number | null;
  completed: boolean;
}

export interface PlazaFeedEvent {
  id: string;
  roomId: RoomId;
  text: string;
  kind: 'join' | 'leave' | 'mission' | 'delivery' | 'room';
  timestamp: number;
}

export type ClientToServerMessage =
  | {
      type: 'join';
      roomId: RoomId;
      name: string;
      role: PlayerRole;
      shirtColor: string;
      hatColor: string;
      level: number;
      x: number;
      z: number;
      yaw: number;
      carrying: boolean;
      status: PlayerLiveStatus;
    }
  | {
      type: 'move';
      x: number;
      z: number;
      yaw: number;
      carrying: boolean;
      status: PlayerLiveStatus;
    }
  | {
      type: 'profile';
      name: string;
      role: PlayerRole;
      shirtColor: string;
      hatColor: string;
      level: number;
    }
  | { type: 'room:switch'; roomId: RoomId }
  | {
      type: 'order:publish';
      orderId: string;
      shopId: ShopId;
      itemName: string;
      itemCategory: string;
      destinationId?: string;
    }
  | { type: 'mission:claim'; missionId: string }
  | { type: 'mission:release'; missionId: string }
  | { type: 'mission:complete'; missionId: string }
  | { type: 'activity'; text: string; shopId?: ShopId };

export type ServerToClientMessage =
  | {
      type: 'world:init';
      selfId: string;
      roomId: RoomId;
      rooms: RoomSummary[];
      players: RemotePlayerSnapshot[];
      missions: SharedContestedMission[];
      feed: PlazaFeedEvent[];
    }
  | { type: 'player:joined'; player: RemotePlayerSnapshot }
  | { type: 'player:updated'; player: RemotePlayerSnapshot }
  | { type: 'player:left'; id: string }
  | { type: 'room:counts'; rooms: RoomSummary[] }
  | { type: 'missions:sync'; missions: SharedContestedMission[] }
  | { type: 'mission:claim:ok'; mission: SharedContestedMission }
  | { type: 'mission:claim:rejected'; missionId: string; reason: string }
  | {
      type: 'mission:reward:confirmed';
      missionId: string;
      rewardKz: number;
      rewardXp: number;
      rewardCoins: number;
    }
  | { type: 'feed:event'; event: PlazaFeedEvent }
  | { type: 'error'; message: string };
