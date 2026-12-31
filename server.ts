import http from 'http';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ClientToServerMessage,
  PlayerLiveStatus,
  PlazaFeedEvent,
  RemotePlayerSnapshot,
  RoomId,
  RoomSummary,
  ServerToClientMessage,
  SharedContestedMission,
} from './src/game/multiplayerTypes.ts';
import type { PlayerRole, ShopId } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_ROLES = new Set<PlayerRole>(['cliente', 'estafeta', 'vendedor', 'construtor']);
const VALID_STATUSES = new Set<PlayerLiveStatus>(['explorar', 'entregar', 'comprar', 'banca']);
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const ROOM_DEFS: { id: RoomId; name: string; capacity: number }[] = [
  { id: 'praca-01', name: 'Praça Central 01', capacity: 50 },
  { id: 'praca-02', name: 'Praça Central 02', capacity: 50 },
  { id: 'comercial-01', name: 'Zona Comercial 01', capacity: 50 },
];
const VALID_ROOMS = new Set<RoomId>(ROOM_DEFS.map((r) => r.id));

const SHOP_ALLOWLIST: Record<ShopId, { id: ShopId; name: string; x: number; z: number }> = {
  burger: { id: 'burger', name: 'Brava Burger', x: -13, z: -11 },
  begamart: { id: 'begamart', name: 'BegaMart', x: 13, z: -11 },
  farmacia: { id: 'farmacia', name: 'Farmácia Vida', x: -13, z: 11 },
  tech: { id: 'tech', name: 'Bega Tech & Flores', x: 13, z: 11 },
  banca: { id: 'banca', name: 'A Sua Banca', x: 0, z: -18 },
};

const DEST_POOL = [
  { id: 'res-talatona', name: 'Residencial Talatona', x: 0, z: 21 },
  { id: 'res-mutamba', name: 'Torre Mutamba', x: -25, z: 3 },
  { id: 'res-maianga', name: 'Apartamentos Maianga', x: 25, z: -3 },
  { id: 'res-ingombota', name: 'Vila Ingombota', x: 18, z: -23 },
];

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanText(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val) ? val : fallback;
}

function cleanRole(val: unknown): PlayerRole {
  return typeof val === 'string' && VALID_ROLES.has(val as PlayerRole)
    ? (val as PlayerRole)
    : 'cliente';
}

function cleanStatus(val: unknown): PlayerLiveStatus {
  return typeof val === 'string' && VALID_STATUSES.has(val as PlayerLiveStatus)
    ? (val as PlayerLiveStatus)
    : 'explorar';
}

function cleanRoom(val: unknown): RoomId {
  return typeof val === 'string' && VALID_ROOMS.has(val as RoomId)
    ? (val as RoomId)
    : 'praca-01';
}

// ------------------------------------------------------------------
// Authoritative Room & Mission State (in-memory real-time hub)
// ------------------------------------------------------------------
interface RoomState {
  id: RoomId;
  players: Map<string, RemotePlayerSnapshot>;
  missions: Map<string, SharedContestedMission>;
  feed: PlazaFeedEvent[];
  missionCounter: number;
}

const rooms = new Map<RoomId, RoomState>();
const socketsByPlayerId = new Map<string, WebSocket>();
const playerRoomById = new Map<string, RoomId>();
const aliveFlag = new WeakMap<WebSocket, boolean>();

function buildMissionFromRealOrder(
  room: RoomState,
  buyerId: string,
  buyerName: string,
  orderId: string,
  shopId: ShopId,
  itemName: string,
  itemCategory: string,
  destinationId?: string
): SharedContestedMission | null {
  const shop = SHOP_ALLOWLIST[shopId];
  if (!shop) return null;

  room.missionCounter += 1;
  const matchedDest = destinationId ? DEST_POOL.find((d) => d.id === destinationId) : undefined;
  const dest = matchedDest ?? DEST_POOL[(room.missionCounter - 1) % DEST_POOL.length];

  // Authoritative server-side reward calculation from real distance
  const distanceMeters = Math.max(20, Math.round(Math.hypot(shop.x - dest.x, shop.z - dest.z) * 2.2));
  const rewardKz = Math.round((1600 + distanceMeters * 20) / 100) * 100;
  const rewardXp = 50 + Math.round(distanceMeters / 4);
  const rewardCoins = 14 + Math.round(distanceMeters / 10);

  return {
    id: `ord-${room.id}-${Date.now().toString(36)}-${room.missionCounter}`,
    roomId: room.id,
    orderId,
    buyerId,
    title: `Entregar ${itemName}`,
    itemName,
    itemCategory,
    shopId: shop.id,
    shopName: shop.name,
    destinationId: dest.id,
    destinationName: dest.name,
    customerName: buyerName,
    rewardKz,
    rewardXp,
    rewardCoins,
    distanceMeters,
    claimedById: null,
    claimedByName: null,
    claimedAt: null,
    completed: false,
  };
}

for (const def of ROOM_DEFS) {
  const state: RoomState = {
    id: def.id,
    players: new Map(),
    missions: new Map(),
    feed: [],
    missionCounter: 0,
  };
  rooms.set(def.id, state);
}

function getRoomSummaries(): RoomSummary[] {
  return ROOM_DEFS.map((def) => ({
    ...def,
    count: rooms.get(def.id)?.players.size ?? 0,
  }));
}

function sendJson(ws: WebSocket, msg: ServerToClientMessage): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // ignore closed socket race
  }
}

function broadcastRoom(roomId: RoomId, msg: ServerToClientMessage, exceptId?: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const pid of room.players.keys()) {
    if (exceptId && pid === exceptId) continue;
    const sock = socketsByPlayerId.get(pid);
    if (sock) sendJson(sock, msg);
  }
}

function broadcastAllCounts(): void {
  const msg: ServerToClientMessage = { type: 'room:counts', rooms: getRoomSummaries() };
  for (const sock of socketsByPlayerId.values()) {
    sendJson(sock, msg);
  }
}

function pushFeed(room: RoomState, kind: PlazaFeedEvent['kind'], text: string): void {
  const event: PlazaFeedEvent = {
    id: crypto.randomUUID(),
    roomId: room.id,
    kind,
    text: text.slice(0, 140),
    timestamp: Date.now(),
  };
  room.feed.push(event);
  if (room.feed.length > 20) room.feed.shift();
  broadcastRoom(room.id, { type: 'feed:event', event });
}

function releaseMissionsHeldBy(room: RoomState, playerId: string): boolean {
  let changed = false;
  for (const m of room.missions.values()) {
    if (m.claimedById === playerId && !m.completed) {
      m.claimedById = null;
      m.claimedByName = null;
      m.claimedAt = null;
      changed = true;
    }
  }
  return changed;
}

function removePlayerFromCurrentRoom(playerId: string, silentLeave = false): void {
  const roomId = playerRoomById.get(playerId);
  if (!roomId) return;
  const room = rooms.get(roomId);
  if (!room) return;

  const existing = room.players.get(playerId);
  room.players.delete(playerId);
  playerRoomById.delete(playerId);

  const released = releaseMissionsHeldBy(room, playerId);
  if (existing) {
    broadcastRoom(roomId, { type: 'player:left', id: playerId });
    if (!silentLeave) {
      pushFeed(room, 'leave', `${existing.name} saiu da ${ROOM_DEFS.find((r) => r.id === roomId)?.name ?? 'praça'}.`);
    }
  }
  if (released) {
    broadcastRoom(roomId, { type: 'missions:sync', missions: Array.from(room.missions.values()) });
  }
  broadcastAllCounts();
}

function placePlayerInRoom(
  ws: WebSocket,
  playerId: string,
  targetRoomId: RoomId,
  snapshotBase: Omit<RemotePlayerSnapshot, 'id' | 'roomId' | 'updatedAt'>
): void {
  const room = rooms.get(targetRoomId);
  if (!room) return;
  const def = ROOM_DEFS.find((r) => r.id === targetRoomId);
  if (def && room.players.size >= def.capacity && !room.players.has(playerId)) {
    sendJson(ws, { type: 'error', message: `${def.name} está cheia. Escolha outra instância.` });
    return;
  }

  removePlayerFromCurrentRoom(playerId, true);

  const snapshot: RemotePlayerSnapshot = {
    id: playerId,
    roomId: targetRoomId,
    ...snapshotBase,
    updatedAt: Date.now(),
  };

  room.players.set(playerId, snapshot);
  playerRoomById.set(playerId, targetRoomId);

  sendJson(ws, {
    type: 'world:init',
    selfId: playerId,
    roomId: targetRoomId,
    rooms: getRoomSummaries(),
    players: Array.from(room.players.values()),
    missions: Array.from(room.missions.values()),
    feed: room.feed.slice(-12),
  });

  broadcastRoom(targetRoomId, { type: 'player:joined', player: snapshot }, playerId);
  pushFeed(room, 'join', `${snapshot.name} (${snapshot.role}) entrou na praça.`);
  broadcastAllCounts();
}

// ------------------------------------------------------------------
// Express + HTTP + WebSocket Server (single port 3000)
// ------------------------------------------------------------------
async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.get('/api/multiplayer/status', (_req, res) => {
    const summary = getRoomSummaries();
    const totalOnline = summary.reduce((acc, r) => acc + r.count, 0);
    const activeMissions = Array.from(rooms.values()).reduce(
      (acc, room) => acc + Array.from(room.missions.values()).filter((m) => !m.completed).length,
      0
    );
    res.json({ totalOnline, activeMissions, rooms: summary });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 4096,
  });

  wss.on('connection', (ws: WebSocket) => {
    const playerId = crypto.randomUUID();
    socketsByPlayerId.set(playerId, ws);
    aliveFlag.set(ws, true);

    let msgWindowStart = Date.now();
    let msgWindowCount = 0;

    ws.on('pong', () => {
      aliveFlag.set(ws, true);
    });

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - msgWindowStart > 1000) {
        msgWindowStart = now;
        msgWindowCount = 0;
      }
      msgWindowCount += 1;
      if (msgWindowCount > 25) return;

      let parsed: ClientToServerMessage;
      try {
        parsed = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') return;

      switch (parsed.type) {
        case 'join': {
          const targetRoom = cleanRoom(parsed.roomId);
          placePlayerInRoom(ws, playerId, targetRoom, {
            name: cleanText(parsed.name, 32, 'Jogador Luanda'),
            role: cleanRole(parsed.role),
            shirtColor: cleanColor(parsed.shirtColor, '#FF5A00'),
            hatColor: cleanColor(parsed.hatColor, '#1E293B'),
            level: Math.round(clampNum(parsed.level, 1, 50, 1)),
            x: clampNum(parsed.x, -36, 36, 0),
            z: clampNum(parsed.z, -36, 36, 6.2),
            yaw: clampNum(parsed.yaw, -Math.PI * 4, Math.PI * 4, Math.PI),
            carrying: Boolean(parsed.carrying),
            status: cleanStatus(parsed.status),
          });
          break;
        }

        case 'move': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          const p = room?.players.get(playerId);
          if (!room || !p) return;

          p.x = clampNum(parsed.x, -36, 36, p.x);
          p.z = clampNum(parsed.z, -36, 36, p.z);
          p.yaw = clampNum(parsed.yaw, -Math.PI * 4, Math.PI * 4, p.yaw);
          p.carrying = Boolean(parsed.carrying);
          p.status = cleanStatus(parsed.status);
          p.updatedAt = now;

          broadcastRoom(roomId, { type: 'player:updated', player: p }, playerId);
          break;
        }

        case 'profile': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          const p = room?.players.get(playerId);
          if (!room || !p) return;

          p.name = cleanText(parsed.name, 32, p.name);
          p.role = cleanRole(parsed.role);
          p.shirtColor = cleanColor(parsed.shirtColor, p.shirtColor);
          p.hatColor = cleanColor(parsed.hatColor, p.hatColor);
          p.level = Math.round(clampNum(parsed.level, 1, 50, p.level));
          p.updatedAt = now;

          broadcastRoom(roomId, { type: 'player:updated', player: p }, playerId);
          break;
        }

        case 'room:switch': {
          const currentRoomId = playerRoomById.get(playerId);
          const nextRoomId = cleanRoom(parsed.roomId);
          if (!currentRoomId || currentRoomId === nextRoomId) return;
          const existing = rooms.get(currentRoomId)?.players.get(playerId);
          if (!existing) return;

          placePlayerInRoom(ws, playerId, nextRoomId, {
            name: existing.name,
            role: existing.role,
            shirtColor: existing.shirtColor,
            hatColor: existing.hatColor,
            level: existing.level,
            x: existing.x,
            z: existing.z,
            yaw: existing.yaw,
            carrying: false,
            status: 'explorar',
          });
          break;
        }

        case 'order:publish': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          const player = room?.players.get(playerId);
          if (!room || !player) return;

          if (typeof parsed.shopId !== 'string' || !Object.prototype.hasOwnProperty.call(SHOP_ALLOWLIST, parsed.shopId)) {
            return;
          }
          const orderId = cleanText(parsed.orderId, 32, '');
          const itemName = cleanText(parsed.itemName, 80, '');
          const itemCategory = cleanText(parsed.itemCategory, 40, 'Encomenda');
          if (!orderId || !itemName) return;

          // Guard against duplicate orders and unbounded queue growth
          if (room.missions.size >= 30) {
            sendJson(ws, { type: 'error', message: 'Fila de entregas cheia nesta sala. Aguarde um momento.' });
            return;
          }
          for (const existing of room.missions.values()) {
            if (existing.orderId === orderId && existing.buyerId === playerId) return;
          }

          const destId = typeof parsed.destinationId === 'string' ? parsed.destinationId : undefined;
          const mission = buildMissionFromRealOrder(
            room,
            playerId,
            player.name,
            orderId,
            parsed.shopId as ShopId,
            itemName,
            itemCategory,
            destId
          );
          if (!mission) return;

          room.missions.set(mission.id, mission);
          broadcastRoom(roomId, { type: 'missions:sync', missions: Array.from(room.missions.values()) });
          pushFeed(room, 'mission', `${player.name} fez um pedido em ${mission.shopName}: ${mission.itemName}.`);
          break;
        }

        case 'mission:claim': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          const player = room?.players.get(playerId);
          if (!room || !player || typeof parsed.missionId !== 'string') return;

          const mission = room.missions.get(parsed.missionId);
          if (!mission || mission.completed) {
            sendJson(ws, {
              type: 'mission:claim:rejected',
              missionId: parsed.missionId,
              reason: 'Esta missão já não está disponível.',
            });
            return;
          }
          // Atomic single-threaded lock — prevents two players claiming same mission
          if (mission.claimedById && mission.claimedById !== playerId) {
            sendJson(ws, {
              type: 'mission:claim:rejected',
              missionId: mission.id,
              reason: `Missão já atribuída a ${mission.claimedByName ?? 'outro jogador'}.`,
            });
            return;
          }

          mission.claimedById = playerId;
          mission.claimedByName = player.name;
          mission.claimedAt = now;

          sendJson(ws, { type: 'mission:claim:ok', mission });
          broadcastRoom(roomId, { type: 'missions:sync', missions: Array.from(room.missions.values()) });
          pushFeed(room, 'mission', `${player.name} aceitou entrega de ${mission.shopName} → ${mission.destinationName}.`);
          break;
        }

        case 'mission:release': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          if (!room || typeof parsed.missionId !== 'string') return;
          const mission = room.missions.get(parsed.missionId);
          if (mission && mission.claimedById === playerId && !mission.completed) {
            mission.claimedById = null;
            mission.claimedByName = null;
            mission.claimedAt = null;
            broadcastRoom(roomId, { type: 'missions:sync', missions: Array.from(room.missions.values()) });
          }
          break;
        }

        case 'mission:complete': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          const player = room?.players.get(playerId);
          if (!room || !player || typeof parsed.missionId !== 'string') return;
          const mission = room.missions.get(parsed.missionId);
          if (!mission || mission.completed || mission.claimedById !== playerId) return;

          // Authoritative reward values come strictly from the server mission record
          mission.completed = true;
          room.missions.delete(mission.id);

          sendJson(ws, {
            type: 'mission:reward:confirmed',
            missionId: mission.id,
            rewardKz: mission.rewardKz,
            rewardXp: mission.rewardXp,
            rewardCoins: mission.rewardCoins,
          });
          broadcastRoom(roomId, { type: 'missions:sync', missions: Array.from(room.missions.values()) });
          pushFeed(room, 'delivery', `${player.name} entregou em ${mission.destinationName} (+${mission.rewardXp} XP)!`);
          break;
        }

        case 'activity': {
          const roomId = playerRoomById.get(playerId);
          if (!roomId) return;
          const room = rooms.get(roomId);
          const player = room?.players.get(playerId);
          if (!room || !player) return;
          const text = cleanText(parsed.text, 90, '');
          if (text) pushFeed(room, 'mission', `${player.name}: ${text}`);
          break;
        }
      }
    });

    ws.on('close', () => {
      socketsByPlayerId.delete(playerId);
      removePlayerFromCurrentRoom(playerId);
    });

    ws.on('error', () => {
      socketsByPlayerId.delete(playerId);
      removePlayerFromCurrentRoom(playerId);
    });
  });

  // Heartbeat cleans up dropped mobile/background connections
  const heartbeat = setInterval(() => {
    for (const [pid, ws] of socketsByPlayerId.entries()) {
      if (aliveFlag.get(ws) === false) {
        try {
          ws.terminate();
        } catch {
          // ignore
        }
        socketsByPlayerId.delete(pid);
        removePlayerFromCurrentRoom(pid);
        continue;
      }
      aliveFlag.set(ws, false);
      try {
        ws.ping();
      } catch {
        // ignore
      }
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeat));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`O Bega server (HTTP + WebSocket /ws) listening on http://localhost:${PORT}`);
  });
}

void startServer();
