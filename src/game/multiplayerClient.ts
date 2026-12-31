import type {
  ClientToServerMessage,
  PlayerLiveStatus,
  PlazaFeedEvent,
  RemotePlayerSnapshot,
  RoomId,
  RoomSummary,
  ServerToClientMessage,
  SharedContestedMission,
} from './multiplayerTypes';
import type { PlayerRole, ShopId } from './types';

export interface MultiplayerClientHandlers {
  onStatusChange: (status: 'connecting' | 'online' | 'reconnecting' | 'offline') => void;
  onWorldInit: (data: {
    selfId: string;
    roomId: RoomId;
    rooms: RoomSummary[];
    players: RemotePlayerSnapshot[];
    missions: SharedContestedMission[];
    feed: PlazaFeedEvent[];
  }) => void;
  onPlayersChange: (players: RemotePlayerSnapshot[]) => void;
  onRoomCounts: (rooms: RoomSummary[]) => void;
  onMissionsSync: (missions: SharedContestedMission[]) => void;
  onMissionClaimOk: (mission: SharedContestedMission) => void;
  onMissionClaimRejected: (missionId: string, reason: string) => void;
  onMissionRewardConfirmed: (data: {
    missionId: string;
    rewardKz: number;
    rewardXp: number;
    rewardCoins: number;
  }) => void;
  onFeedEvent: (event: PlazaFeedEvent) => void;
  onError?: (message: string) => void;
}

export interface JoinProfilePayload {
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

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private disposed = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private selfId: string | null = null;
  private players = new Map<string, RemotePlayerSnapshot>();
  private lastJoin: JoinProfilePayload;
  private lastMoveSentAt = 0;
  private lastMoveKey = '';
  private handlers: MultiplayerClientHandlers;

  constructor(initialJoin: JoinProfilePayload, handlers: MultiplayerClientHandlers) {
    this.lastJoin = { ...initialJoin };
    this.handlers = handlers;
    this.connect();
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private connect(): void {
    if (this.disposed) return;
    this.handlers.onStatusChange(this.reconnectAttempt === 0 ? 'connecting' : 'reconnecting');

    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.addEventListener('open', () => {
        if (this.disposed || this.ws !== ws) return;
        this.reconnectAttempt = 0;
        this.handlers.onStatusChange('online');
        this.sendRaw({ type: 'join', ...this.lastJoin });
      });

      ws.addEventListener('message', (event) => {
        if (this.disposed || this.ws !== ws || typeof event.data !== 'string') return;
        try {
          const msg = JSON.parse(event.data) as ServerToClientMessage;
          this.handleMessage(msg);
        } catch {
          // ignore malformed server frame
        }
      });

      ws.addEventListener('close', () => {
        if (this.disposed || this.ws !== ws) return;
        this.ws = null;
        this.scheduleReconnect();
      });

      ws.addEventListener('error', () => {
        // Close handler triggers backoff reconnect cleanly
      });
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.disposed) return;
    this.handlers.onStatusChange('reconnecting');
    const delay = Math.min(8000, 1000 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt = Math.min(this.reconnectAttempt + 1, 5);
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
  }

  private handleMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'world:init': {
        this.selfId = msg.selfId;
        this.lastJoin.roomId = msg.roomId;
        this.players.clear();
        for (const p of msg.players) {
          if (p.id !== this.selfId) {
            this.players.set(p.id, p);
          }
        }
        this.handlers.onWorldInit(msg);
        this.handlers.onPlayersChange(Array.from(this.players.values()));
        break;
      }
      case 'player:joined':
      case 'player:updated': {
        if (msg.player.id === this.selfId) return;
        this.players.set(msg.player.id, msg.player);
        this.handlers.onPlayersChange(Array.from(this.players.values()));
        break;
      }
      case 'player:left': {
        if (this.players.delete(msg.id)) {
          this.handlers.onPlayersChange(Array.from(this.players.values()));
        }
        break;
      }
      case 'room:counts': {
        this.handlers.onRoomCounts(msg.rooms);
        break;
      }
      case 'missions:sync': {
        this.handlers.onMissionsSync(msg.missions);
        break;
      }
      case 'mission:claim:ok': {
        this.handlers.onMissionClaimOk(msg.mission);
        break;
      }
      case 'mission:claim:rejected': {
        this.handlers.onMissionClaimRejected(msg.missionId, msg.reason);
        break;
      }
      case 'mission:reward:confirmed': {
        this.handlers.onMissionRewardConfirmed(msg);
        break;
      }
      case 'feed:event': {
        this.handlers.onFeedEvent(msg.event);
        break;
      }
      case 'error': {
        this.handlers.onError?.(msg.message);
        break;
      }
    }
  }

  private sendRaw(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // socket closing; reconnect handles recovery
    }
  }

  public sendMove(x: number, z: number, yaw: number, carrying: boolean, status: PlayerLiveStatus): void {
    this.lastJoin.x = x;
    this.lastJoin.z = z;
    this.lastJoin.yaw = yaw;
    this.lastJoin.carrying = carrying;
    this.lastJoin.status = status;

    const now = Date.now();
    const key = `${Math.round(x * 10)}:${Math.round(z * 10)}:${Math.round(yaw * 10)}:${carrying ? 1 : 0}:${status}`;
    if (key === this.lastMoveKey && now - this.lastMoveSentAt < 2500) return;
    if (now - this.lastMoveSentAt < 80) return;

    this.lastMoveKey = key;
    this.lastMoveSentAt = now;
    this.sendRaw({ type: 'move', x, z, yaw, carrying, status });
  }

  public sendProfile(patch: {
    name: string;
    role: PlayerRole;
    shirtColor: string;
    hatColor: string;
    level: number;
  }): void {
    this.lastJoin = { ...this.lastJoin, ...patch };
    this.sendRaw({ type: 'profile', ...patch });
  }

  public switchRoom(roomId: RoomId): void {
    this.lastJoin.roomId = roomId;
    this.sendRaw({ type: 'room:switch', roomId });
  }

  public publishOrder(payload: {
    orderId: string;
    shopId: ShopId;
    itemName: string;
    itemCategory: string;
    destinationId?: string;
  }): void {
    this.sendRaw({ type: 'order:publish', ...payload });
  }

  public claimMission(missionId: string): void {
    this.sendRaw({ type: 'mission:claim', missionId });
  }

  public releaseMission(missionId: string): void {
    this.sendRaw({ type: 'mission:release', missionId });
  }

  public completeMission(missionId: string): void {
    this.sendRaw({ type: 'mission:complete', missionId });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.players.clear();
    if (this.ws) {
      try {
        this.ws.close(1000, 'client_unmount');
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
    this.handlers.onStatusChange('offline');
  }
}
