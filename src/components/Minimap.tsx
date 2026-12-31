import { useState } from 'react';
import { ChevronDown, MapPin, Navigation } from 'lucide-react';
import { ActiveMission, ShopId, WorldTelemetry } from '../game/types';
import type { RemotePlayerSnapshot } from '../game/multiplayerTypes';
import { ROLE_META, SHOPS } from '../game/state';
import { DELIVERY_DESTINATIONS, computeDistanceMeters, getDestinationById } from '../game/missions';

interface MinimapProps {
  telemetry: WorldTelemetry;
  activeMission: ActiveMission | null;
  topShopId: ShopId;
  remotePlayers?: RemotePlayerSnapshot[];
  onTeleportToShop: (shopId: ShopId) => void;
  onTeleportToDestination: (destinationId: string) => void;
}

// World bounds mapped from [-34, 34] to SVG [0, 148]
const MAP_SIZE = 148;
const WORLD_HALF = 33;

function worldToMap(x: number, z: number): { mx: number; my: number } {
  const mx = ((x + WORLD_HALF) / (WORLD_HALF * 2)) * MAP_SIZE;
  const my = ((z + WORLD_HALF) / (WORLD_HALF * 2)) * MAP_SIZE;
  return {
    mx: Math.max(8, Math.min(MAP_SIZE - 8, mx)),
    my: Math.max(8, Math.min(MAP_SIZE - 8, my)),
  };
}

export default function Minimap({
  telemetry,
  activeMission,
  topShopId,
  remotePlayers = [],
  onTeleportToShop,
  onTeleportToDestination,
}: MinimapProps) {
  const [collapsed, setCollapsed] = useState(false);

  const playerPt = worldToMap(telemetry.playerX, telemetry.playerZ);
  const motoPt = worldToMap(telemetry.motoX, telemetry.motoZ);

  let targetPos: { x: number; z: number; color: string; label: string } | null = null;
  if (activeMission) {
    if (!activeMission.packagePickedUp) {
      const shop = SHOPS.find((s) => s.id === activeMission.shopId) ?? SHOPS[0];
      targetPos = { x: shop.x, z: shop.z, color: '#FF5A00', label: shop.name };
    } else if (!activeMission.deliveredToCustomer) {
      const dest = getDestinationById(activeMission.destinationId);
      targetPos = { x: dest.x, z: dest.z, color: '#10B981', label: dest.shortName };
    }
  }

  const targetPt = targetPos ? worldToMap(targetPos.x, targetPos.z) : null;
  const distMeters = targetPos
    ? computeDistanceMeters(telemetry.playerX, telemetry.playerZ, targetPos.x, targetPos.z)
    : null;

  // Player heading angle in SVG degrees (world +Z faces down in top-down map)
  const headingDeg = (-telemetry.playerYaw * 180) / Math.PI + 180;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 text-white text-xs font-semibold shadow-lg cursor-pointer hover:bg-black"
        style={{ backgroundColor: 'rgba(20, 20, 19, 0.9)' }}
      >
        <MapPin className="w-3.5 h-3.5 text-[#FF5A00]" />
        <span>Mapa</span>
        {distMeters !== null && (
          <span className="tabular-nums text-amber-300">{distMeters} m</span>
        )}
      </button>
    );
  }

  return (
    <div
      className="pointer-events-auto rounded-2xl border border-white/15 shadow-2xl overflow-hidden text-white w-[164px]"
      style={{ backgroundColor: 'rgba(20, 20, 19, 0.9)' }}
    >
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-tight">
          <Navigation className="w-3 h-3 text-[#FF5A00]" />
          <span>Praça Luanda</span>
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="text-white/60 hover:text-white cursor-pointer p-0.5"
          aria-label="Minimizar mapa"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-2 flex flex-col items-center gap-1.5">
        <svg
          width={MAP_SIZE}
          height={MAP_SIZE}
          viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
          className="rounded-xl border border-white/10 bg-[#2C3E2D]"
          role="img"
          aria-label="Minimapa da cidade O Bega"
        >
          {/* Roads cross & outer loop */}
          <rect x={MAP_SIZE / 2 - 7} y={0} width={14} height={MAP_SIZE} fill="#475569" opacity="0.72" />
          <rect x={0} y={MAP_SIZE / 2 - 7} width={MAP_SIZE} height={14} fill="#475569" opacity="0.72" />
          <circle cx={MAP_SIZE / 2} cy={MAP_SIZE / 2} r={11} fill="#38BDF8" opacity="0.55" stroke="#E2E8F0" strokeWidth={1.5} />

          {/* Dashed active route line */}
          {targetPt && (
            <line
              x1={playerPt.mx}
              y1={playerPt.my}
              x2={targetPt.mx}
              y2={targetPt.my}
              stroke={targetPos?.color ?? '#FF5A00'}
              strokeWidth={2.5}
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
          )}

          {/* Residential Drop-off Buildings */}
          {DELIVERY_DESTINATIONS.map((dest) => {
            const pt = worldToMap(dest.x, dest.z);
            const isTarget =
              activeMission?.packagePickedUp &&
              !activeMission.deliveredToCustomer &&
              activeMission.destinationId === dest.id;
            return (
              <g
                key={dest.id}
                onClick={() => onTeleportToDestination(dest.id)}
                className="cursor-pointer"
              >
                <title>{dest.name} (clique para ir)</title>
                {isTarget && (
                  <circle cx={pt.mx} cy={pt.my} r={9} fill="#10B981" opacity={0.35} />
                )}
                <rect
                  x={pt.mx - 4.5}
                  y={pt.my - 4.5}
                  width={9}
                  height={9}
                  rx={2}
                  fill={dest.color}
                  stroke={isTarget ? '#FFFFFF' : '#0F172A'}
                  strokeWidth={isTarget ? 1.8 : 1}
                />
              </g>
            );
          })}

          {/* Shops */}
          {SHOPS.map((shop) => {
            const pt = worldToMap(shop.x, shop.z);
            const isPickup =
              activeMission &&
              !activeMission.packagePickedUp &&
              activeMission.shopId === shop.id;
            const isTop = topShopId === shop.id;
            return (
              <g
                key={shop.id}
                onClick={() => onTeleportToShop(shop.id)}
                className="cursor-pointer"
              >
                <title>{shop.name} (clique para ir)</title>
                {isPickup && (
                  <circle cx={pt.mx} cy={pt.my} r={9.5} fill="#FF5A00" opacity={0.38} />
                )}
                <circle
                  cx={pt.mx}
                  cy={pt.my}
                  r={isTop ? 5.8 : 4.8}
                  fill={shop.color}
                  stroke={isPickup || isTop ? '#FDE68A' : '#FFFFFF'}
                  strokeWidth={isPickup ? 2 : 1.2}
                />
              </g>
            );
          })}

          {/* Delivery Moto dot */}
          {telemetry.motoVisible && (
            <circle
              cx={motoPt.mx}
              cy={motoPt.my}
              r={4}
              fill="#F59E0B"
              stroke="#141413"
              strokeWidth={1.2}
            />
          )}

          {/* Other real connected multiplayer players */}
          {remotePlayers.map((rp) => {
            const pt = worldToMap(rp.x, rp.z);
            return (
              <g key={rp.id}>
                <title>{rp.name} (NV{rp.level})</title>
                <circle
                  cx={pt.mx}
                  cy={pt.my}
                  r={3.8}
                  fill={rp.carrying ? '#10B981' : ROLE_META[rp.role]?.accent ?? '#38BDF8'}
                  stroke="#FFFFFF"
                  strokeWidth={1.1}
                />
              </g>
            );
          })}

          {/* Player heading arrow */}
          <g transform={`translate(${playerPt.mx}, ${playerPt.my}) rotate(${headingDeg})`}>
            <polygon
              points="0,-6.5 4.8,4.8 0,2.5 -4.8,4.8"
              fill="#FFFFFF"
              stroke="#141413"
              strokeWidth={1.3}
            />
          </g>
        </svg>

        {targetPos && distMeters !== null ? (
          <div className="w-full flex items-center justify-between text-[11px] px-0.5">
            <span className="truncate text-white/80 font-medium max-w-[100px]">
              {targetPos.label}
            </span>
            <span
              className="tabular-nums font-bold px-1.5 py-0.5 rounded text-[10px]"
              style={{ backgroundColor: targetPos.color }}
            >
              {distMeters} m
            </span>
          </div>
        ) : (
          <div className="w-full flex items-center justify-between text-[10px] text-white/60 px-0.5">
            <span>● Loja</span>
            <span>■ Casa</span>
            <span>Clique p/ ir</span>
          </div>
        )}
      </div>
    </div>
  );
}
