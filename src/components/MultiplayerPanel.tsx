import { useState } from 'react';
import {
  CheckCircle2,
  Package,
  Radio,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  PlazaFeedEvent,
  RemotePlayerSnapshot,
  RoomId,
  RoomSummary,
  SharedContestedMission,
} from '../game/multiplayerTypes';
import { ROLE_META, formatKz } from '../game/state';

interface MultiplayerPanelProps {
  connectionStatus: 'connecting' | 'online' | 'reconnecting' | 'offline';
  currentRoomId: RoomId;
  selfName: string;
  selfId: string | null;
  rooms: RoomSummary[];
  remotePlayers: RemotePlayerSnapshot[];
  sharedMissions: SharedContestedMission[];
  feed: PlazaFeedEvent[];
  hasActiveMission: boolean;
  onSwitchRoom: (roomId: RoomId) => void;
  onClaimMission: (missionId: string) => void;
}

export default function MultiplayerPanel({
  connectionStatus,
  currentRoomId,
  selfName,
  selfId,
  rooms,
  remotePlayers,
  sharedMissions,
  feed,
  hasActiveMission,
  onSwitchRoom,
  onClaimMission,
}: MultiplayerPanelProps) {
  const [open, setOpen] = useState(false);

  const onlineInRoom = remotePlayers.length + (connectionStatus === 'online' ? 1 : 0);
  const currentRoom = rooms.find((r) => r.id === currentRoomId);
  const statusColor =
    connectionStatus === 'online'
      ? 'bg-emerald-400'
      : connectionStatus === 'reconnecting' || connectionStatus === 'connecting'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  return (
    <div className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 text-white text-xs font-semibold shadow-lg cursor-pointer hover:bg-black whitespace-nowrap"
        style={{ backgroundColor: 'rgba(20, 20, 19, 0.88)' }}
        title="Praça online, salas e missões partilhadas"
      >
        <span className={`w-2 h-2 rounded-full ${statusColor}`} />
        <Users className="w-3.5 h-3.5 text-amber-300" />
        <span className="tabular-nums">{onlineInRoom}</span>
        <span className="hidden md:inline text-white/70">
          · {currentRoom?.name.replace('Praça Central ', 'Praça ').replace('Zona Comercial ', 'Comercial ') ?? 'Praça 01'}
        </span>
      </button>

      {open && (
        <div
          className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-11 z-40 w-[312px] max-w-[calc(100vw-24px)] max-h-[72vh] flex flex-col rounded-2xl border border-white/15 text-white shadow-2xl overflow-hidden"
          style={{ backgroundColor: 'rgba(20, 20, 19, 0.96)' }}
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {connectionStatus === 'online' ? (
                <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span className="font-display text-sm font-bold truncate">
                {connectionStatus === 'online'
                  ? 'Multijogador ao vivo'
                  : connectionStatus === 'reconnecting'
                    ? 'A reconectar...'
                    : 'A ligar ao servidor...'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 text-white/60 hover:text-white cursor-pointer"
              aria-label="Fechar painel online"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto p-3 space-y-3.5 text-xs">
            {/* Room Instances */}
            <section className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/50">
                Salas / Instâncias
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {rooms.map((room) => {
                  const active = room.id === currentRoomId;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        if (!active) onSwitchRoom(room.id);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#FF5A00] bg-[#FF5A00]/20 text-white'
                          : 'border-white/10 bg-white/5 hover:bg-white/10 text-white/85'
                      }`}
                    >
                      <span className="font-semibold truncate">{room.name}</span>
                      <span className="tabular-nums text-[11px] font-bold text-amber-300 shrink-0">
                        {room.count}/{room.capacity}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Players Currently in Room */}
            <section className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/50">
                Jogadores nesta praça ({onlineInRoom})
              </p>
              <ul className="space-y-1">
                <li className="px-2.5 py-1.5 rounded-lg bg-white/10 flex items-center justify-between gap-2">
                  <span className="font-semibold truncate">{selfName} (tu)</span>
                  <span className="text-[10px] text-emerald-300 font-semibold shrink-0">Online</span>
                </li>
                {remotePlayers.map((p) => (
                  <li
                    key={p.id}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ROLE_META[p.role]?.accent ?? '#FF5A00' }}
                      />
                      <span className="font-medium truncate">{p.name}</span>
                      <span className="text-[10px] text-white/50 shrink-0">NV{p.level}</span>
                    </div>
                    <span className="text-[10px] text-amber-300 shrink-0">
                      {p.carrying ? 'A entregar' : ROLE_META[p.role]?.label.split(' ')[0] ?? p.role}
                    </span>
                  </li>
                ))}
                {remotePlayers.length === 0 && (
                  <li className="px-2.5 py-2 rounded-lg border border-dashed border-white/15 text-[11px] text-white/60 text-center">
                    Abre o link noutro separador ou telemóvel para veres outro jogador ao vivo aqui!
                  </li>
                )}
              </ul>
            </section>

            {/* Real Player Orders (Server Atomic Lock) */}
            <section className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/50 flex items-center gap-1">
                <Package className="w-3 h-3 text-[#FF5A00]" />
                <span>Pedidos reais em aberto ({sharedMissions.length})</span>
              </p>
              <div className="space-y-1.5">
                {sharedMissions.length === 0 ? (
                  <p className="px-2.5 py-2 rounded-lg border border-dashed border-white/15 text-[11px] text-white/60 text-center">
                    Sem entregas reais pendentes. Faça um pedido numa loja para criar uma missão ao vivo.
                  </p>
                ) : (
                  sharedMissions.slice(0, 4).map((m) => {
                    const claimedByMe = selfId && m.claimedById === selfId;
                    const claimedByOther = Boolean(m.claimedById && m.claimedById !== selfId);
                    return (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[11px] truncate">
                            {m.shopName} → {m.destinationName.replace('Residencial ', '').replace('Apartamentos ', '')}
                          </span>
                          <span className="font-bold text-amber-300 tabular-nums shrink-0 text-[11px]">
                            {formatKz(m.rewardKz)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-white/60 truncate">
                            {m.itemName} · {m.customerName}
                          </span>
                          {claimedByMe ? (
                            <span className="inline-flex items-center gap-1 text-emerald-300 font-bold shrink-0">
                              <CheckCircle2 className="w-3 h-3" />
                              Tua
                            </span>
                          ) : claimedByOther ? (
                            <span className="text-rose-300 font-semibold shrink-0 truncate max-w-[110px]">
                              Com {m.claimedByName}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={hasActiveMission || connectionStatus !== 'online'}
                              onClick={() => onClaimMission(m.id)}
                              className="px-2 py-0.5 rounded-md bg-[#FF5A00] hover:bg-[#E54E00] disabled:opacity-40 text-white font-bold cursor-pointer shrink-0"
                            >
                              Aceitar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Real Plaza Feed */}
            {feed.length > 0 && (
              <section className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-white/50 flex items-center gap-1">
                  <Radio className="w-3 h-3 text-emerald-400" />
                  <span>Acontecimentos na praça</span>
                </p>
                <ul className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {feed.slice(-6).reverse().map((ev) => (
                    <li key={ev.id} className="text-[11px] text-white/75 leading-snug">
                      • {ev.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
