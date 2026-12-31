import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Navigation,
  Package,
  Sparkles,
  Store,
  Trophy,
  X,
} from 'lucide-react';
import { ActiveMission, MissionOffer, ShopId, WorldTelemetry } from '../game/types';
import { SHOPS, formatKz } from '../game/state';
import {
  MISSION_STEP_LABELS,
  computeDistanceMeters,
  getDestinationById,
  getMissionStepIndex,
} from '../game/missions';
import ItemVisual from './ItemVisual';

export interface MissionRewardBanner {
  id: string;
  rewardKz: number;
  rewardXp: number;
  rewardCoins: number;
  leveledUpTo: number | null;
  levelTitle: string;
}

interface MissionHudProps {
  offer: MissionOffer | null;
  pendingCount: number;
  activeMission: ActiveMission | null;
  nearShopId: ShopId | null;
  telemetry: WorldTelemetry;
  rewardBanner: MissionRewardBanner | null;
  onAcceptOffer: () => void;
  onOpenShops: () => void;
  onPickupPackage: () => void;
  onDeliverPackage: () => void;
  onClaimReward: () => void;
  onCancelMission: () => void;
  onTeleportToShop: (shopId: ShopId) => void;
  onTeleportToDestination: (destinationId: string) => void;
}

export default function MissionHud({
  offer,
  pendingCount,
  activeMission,
  nearShopId,
  telemetry,
  rewardBanner,
  onAcceptOffer,
  onOpenShops,
  onPickupPackage,
  onDeliverPackage,
  onClaimReward,
  onCancelMission,
  onTeleportToShop,
  onTeleportToDestination,
}: MissionHudProps) {
  const [collapsed, setCollapsed] = useState(false);

  // Reward celebration banner (short-lived after completing a mission)
  if (rewardBanner && !activeMission) {
    return (
      <div
        className="pointer-events-auto w-[264px] max-w-[calc(100vw-24px)] rounded-2xl border border-emerald-400/50 p-3.5 text-white shadow-2xl space-y-2"
        style={{ backgroundColor: 'rgba(20, 20, 19, 0.94)' }}
      >
        <div className="flex items-center gap-2 text-emerald-400">
          <Trophy className="w-4 h-4 shrink-0" />
          <span className="font-display text-sm font-bold">Entrega concluída!</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300">
            +{formatKz(rewardBanner.rewardKz)}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300">
            +{rewardBanner.rewardXp} XP
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 inline-flex items-center gap-1">
            <Coins className="w-3 h-3" />+{rewardBanner.rewardCoins}
          </span>
        </div>
        {rewardBanner.leveledUpTo !== null && (
          <div className="px-2.5 py-1.5 rounded-xl bg-[#FF5A00]/20 border border-[#FF5A00]/50 text-xs font-semibold text-amber-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF5A00]" />
            <span>
              Nível {String(rewardBanner.leveledUpTo).padStart(2, '0')} · {rewardBanner.levelTitle}!
            </span>
          </div>
        )}
      </div>
    );
  }

  // Collapsed pill toggle
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="pointer-events-auto inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-white/15 text-white text-xs font-semibold shadow-lg cursor-pointer hover:bg-black"
        style={{ backgroundColor: 'rgba(20, 20, 19, 0.9)' }}
      >
        <Package className="w-3.5 h-3.5 text-[#FF5A00]" />
        <span>{activeMission ? 'Missão ativa' : offer ? `Pedidos (${pendingCount})` : 'Entregas (0)'}</span>
        <ChevronDown className="w-3.5 h-3.5 text-white/70" />
      </button>
    );
  }

  // ACTIVE MISSION — 5-Step Live Progress Card
  if (activeMission) {
    const activeIdx = getMissionStepIndex(activeMission.step);
    const shop = SHOPS.find((s) => s.id === activeMission.shopId) ?? SHOPS[0];
    const dest = getDestinationById(activeMission.destinationId);

    const canPickup = nearShopId === activeMission.shopId;
    const canDeliver = telemetry.nearDestinationId === activeMission.destinationId;

    const currentDist = !activeMission.packagePickedUp
      ? computeDistanceMeters(telemetry.playerX, telemetry.playerZ, shop.x, shop.z)
      : !activeMission.deliveredToCustomer
        ? computeDistanceMeters(telemetry.playerX, telemetry.playerZ, dest.x, dest.z)
        : 0;

    return (
      <div
        className="pointer-events-auto w-[268px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/15 text-white shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'rgba(20, 20, 19, 0.92)' }}
      >
        <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="font-display text-xs font-bold truncate">
              {activeMission.itemName}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="p-0.5 text-white/60 hover:text-white cursor-pointer"
              aria-label="Recolher missão"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCancelMission}
              className="p-0.5 text-white/50 hover:text-rose-400 cursor-pointer"
              aria-label="Cancelar missão"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3 space-y-2.5">
          {/* Reward & Distance Row */}
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-amber-300 tabular-nums">
              {formatKz(activeMission.rewardKz)} · +{activeMission.rewardXp} XP
            </span>
            {currentDist > 0 && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 tabular-nums font-semibold">
                <Navigation className="w-2.5 h-2.5 text-[#FF5A00]" />
                {currentDist} m
              </span>
            )}
          </div>

          {/* 5-Step Progress Tracker */}
          <ol className="space-y-1.5">
            {MISSION_STEP_LABELS.map((entry, idx) => {
              const isDone = idx < activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <li
                  key={entry.step}
                  className={`flex items-center gap-2 text-[11px] ${
                    isDone
                      ? 'text-emerald-300'
                      : isCurrent
                        ? 'text-white font-semibold'
                        : 'text-white/40'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <span
                      className={`w-3.5 h-3.5 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-[#FF5A00] text-white'
                          : 'bg-white/10 text-white/50'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <span className="truncate flex-1">{entry.label}</span>
                  <span className="text-[9px] uppercase tracking-wide opacity-75">
                    {isDone ? 'Feito' : isCurrent ? 'Agora' : ''}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Contextual Next-Action Button */}
          {!activeMission.packagePickedUp ? (
            canPickup ? (
              <button
                type="button"
                onClick={onPickupPackage}
                className="w-full py-2 rounded-xl bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Recolher encomenda</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onTeleportToShop(activeMission.shopId)}
                className="w-full py-2 rounded-xl bg-white/15 hover:bg-[#FF5A00] text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Ir para {shop.name}</span>
              </button>
            )
          ) : !activeMission.deliveredToCustomer ? (
            canDeliver ? (
              <button
                type="button"
                onClick={onDeliverPackage}
                className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Confirmar entrega</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onTeleportToDestination(activeMission.destinationId)}
                className="w-full py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Ir para {dest.shortName}</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onClaimReward}
              className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Receber {formatKz(activeMission.rewardKz)}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // NO ACTIVE MISSION — Honest Empty State when no real player orders exist
  if (!offer) {
    return (
      <div
        className="pointer-events-auto w-[256px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/15 text-white shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'rgba(20, 20, 19, 0.9)' }}
      >
        <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white/80 uppercase tracking-wide">
            <Package className="w-3.5 h-3.5 text-[#FF5A00]" />
            <span>Entregas reais</span>
          </span>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="p-0.5 text-white/60 hover:text-white cursor-pointer"
            aria-label="Recolher entregas"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="p-3 space-y-2.5">
          <p className="font-display text-sm font-bold text-white leading-snug">
            Sem entregas pendentes
          </p>
          <p className="text-[11px] text-white/65 leading-relaxed">
            As missões nascem apenas de pedidos reais feitos nas lojas. Faça uma compra ou aguarde um cliente.
          </p>
          <button
            type="button"
            onClick={onOpenShops}
            className="w-full py-2 rounded-xl bg-white/15 hover:bg-[#FF5A00] text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Store className="w-3.5 h-3.5" />
            <span>Explorar lojas</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-auto w-[256px] max-w-[calc(100vw-24px)] rounded-2xl border border-white/15 text-white shadow-2xl overflow-hidden"
      style={{ backgroundColor: 'rgba(20, 20, 19, 0.9)' }}
    >
      <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase tracking-wide">
          <Package className="w-3.5 h-3.5 text-[#FF5A00]" />
          <span>Pedido real{pendingCount > 1 ? ` (${pendingCount})` : ''}</span>
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="p-0.5 text-white/60 hover:text-white cursor-pointer"
          aria-label="Recolher oferta"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <ItemVisual
            item={{
              name: offer.itemName,
              category: offer.itemCategory,
              keywords: [],
              color: '#FF5A00',
              shopId: offer.shopId,
            }}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-extrabold text-white leading-tight tabular-nums">
              {formatKz(offer.rewardKz)}
            </p>
            <p className="text-[11px] text-amber-300 font-semibold tabular-nums">
              +{offer.rewardXp} XP · +{offer.rewardCoins} moedas
            </p>
          </div>
        </div>

        <div className="text-[11px] space-y-0.5 text-white/80">
          <div className="flex justify-between gap-2">
            <span className="text-white/50">Pedido</span>
            <span className="font-semibold truncate">{offer.itemName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/50">Origem</span>
            <span className="font-semibold truncate">{offer.shopName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/50">Destino</span>
            <span className="font-semibold truncate">{offer.destinationName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/50">Cliente</span>
            <span className="truncate">{offer.customerName}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onAcceptOffer}
          className="w-full py-2 rounded-xl bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-bold cursor-pointer"
        >
          Aceitar missão ({offer.distanceMeters} m)
        </button>
      </div>
    </div>
  );
}
