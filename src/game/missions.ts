import { ActiveMission, DestinationDef, GameItem, MissionOffer, MissionStep, ShopId } from './types';
import { SHOPS } from './state';

export const DELIVERY_DESTINATIONS: DestinationDef[] = [
  {
    id: 'res-talatona',
    name: 'Residencial Talatona',
    shortName: 'Talatona',
    color: '#0EA5E9',
    roofColor: '#0369A1',
    x: 0,
    z: 21,
    interactRadius: 5.8,
  },
  {
    id: 'res-mutamba',
    name: 'Torre Mutamba',
    shortName: 'Mutamba',
    color: '#8B5CF6',
    roofColor: '#5B21B6',
    x: -25,
    z: 3,
    interactRadius: 5.8,
  },
  {
    id: 'res-maianga',
    name: 'Apartamentos Maianga',
    shortName: 'Maianga',
    color: '#EC4899',
    roofColor: '#9D174D',
    x: 25,
    z: -3,
    interactRadius: 5.8,
  },
  {
    id: 'res-ingombota',
    name: 'Vila Ingombota',
    shortName: 'Ingombota',
    color: '#14B8A6',
    roofColor: '#0F766E',
    x: 18,
    z: -23,
    interactRadius: 5.8,
  },
];

export const MISSION_STEP_LABELS: { step: MissionStep; label: string }[] = [
  { step: 'recebido', label: 'Pedido recebido' },
  { step: 'recolher', label: 'Recolher encomenda' },
  { step: 'deslocacao', label: 'Deslocação' },
  { step: 'entregar', label: 'Entrega ao cliente' },
  { step: 'recompensa', label: 'Receber recompensa' },
];

export function getMissionStepIndex(step: MissionStep): number {
  return MISSION_STEP_LABELS.findIndex((entry) => entry.step === step);
}

const LEVEL_TITLES = [
  'Novato da Praça',
  'Estafeta Local',
  'Expresso Luanda',
  'Mensageiro Ouro',
  'Mestre das Rotas',
  'Lenda O Bega',
];

export interface LevelProgressInfo {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
  totalXp: number;
}

/**
 * Progressive XP curve:
 * Lv 1 -> 2: 100 XP
 * Lv 2 -> 3: 150 XP
 * Lv 3 -> 4: 200 XP ...
 */
export function getLevelInfo(totalXpRaw: number): LevelProgressInfo {
  const totalXp = Math.max(0, Math.floor(Number.isFinite(totalXpRaw) ? totalXpRaw : 0));
  let level = 1;
  let remaining = totalXp;
  let req = 100;

  while (remaining >= req && level < 50) {
    remaining -= req;
    level += 1;
    req = 100 + (level - 1) * 50;
  }

  const title = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)];
  const progressPct = Math.min(100, Math.max(0, Math.round((remaining / req) * 100)));

  return {
    level,
    title,
    currentXp: remaining,
    nextLevelXp: req,
    progressPct,
    totalXp,
  };
}

export function getDestinationById(id: string): DestinationDef {
  return DELIVERY_DESTINATIONS.find((d) => d.id === id) ?? DELIVERY_DESTINATIONS[0];
}

export function computeDistanceMeters(ax: number, az: number, bx: number, bz: number): number {
  // 1 voxel unit ≈ 2.2 game meters for intuitive delivery distances
  return Math.max(0, Math.round(Math.hypot(ax - bx, az - bz) * 2.2));
}

const CUSTOMER_NAMES = [
  'Dona Filomena',
  'Tiago Mendes',
  'Carla Bento',
  'Paulo Kiala',
  'Sofia Andrade',
  'Nuno Costa',
  'Berta Domingos',
  'Rui Mateus',
];

export function generateMissionOffer(
  seed: number,
  playerLevel: number,
  items: GameItem[],
  preferredShopId?: ShopId
): MissionOffer {
  const availableShops = SHOPS.filter((s) => s.id !== 'banca');
  const shop =
    (preferredShopId && SHOPS.find((s) => s.id === preferredShopId)) ||
    availableShops[Math.abs(seed) % availableShops.length];

  const shopItems = items.filter((i) => i.shopId === shop.id && i.inStock);
  const pickedItem =
    shopItems[Math.abs(seed * 3 + 1) % Math.max(1, shopItems.length)] ??
    items.find((i) => i.inStock) ??
    items[0];

  const dest = DELIVERY_DESTINATIONS[Math.abs(seed * 5 + 2) % DELIVERY_DESTINATIONS.length];
  const customerName = CUSTOMER_NAMES[Math.abs(seed * 7) % CUSTOMER_NAMES.length];
  const distMeters = computeDistanceMeters(shop.x, shop.z, dest.x, dest.z);
  const levelBonus = Math.max(0, playerLevel - 1) * 250;
  const rewardKz = Math.round((1500 + distMeters * 18 + levelBonus) / 100) * 100;
  const rewardXp = 45 + Math.round(distMeters / 4);
  const rewardCoins = 12 + Math.round(distMeters / 10);

  return {
    id: `mis-${Date.now().toString(36)}-${Math.abs(seed) % 999}`,
    title: `Entregar ${pickedItem?.name ?? 'Encomenda'}`,
    itemName: pickedItem?.name ?? 'Encomenda O Bega',
    itemCategory: pickedItem?.category ?? 'Geral',
    shopId: shop.id,
    shopName: shop.name,
    destinationId: dest.id,
    destinationName: dest.name,
    customerName,
    rewardKz,
    rewardXp,
    rewardCoins,
    distanceMeters: distMeters,
  };
}

export function createActiveMissionFromOffer(offer: MissionOffer): ActiveMission {
  return {
    ...offer,
    step: 'recolher',
    acceptedAt: new Date().toISOString(),
    packagePickedUp: false,
    deliveredToCustomer: false,
  };
}
