export type ShopId = 'burger' | 'begamart' | 'farmacia' | 'tech' | 'banca';

export type PlayerRole = 'cliente' | 'estafeta' | 'vendedor' | 'construtor';

export type WorldLighting = 'dia' | 'por-do-sol' | 'noite';

export type OrderStatus = 'confirmado' | 'a-caminho' | 'entregue';

export interface ShopDef {
  id: ShopId;
  name: string;
  subtitle: string;
  color: string;
  accent: string;
  x: number;
  z: number;
  interactRadius: number;
  tagKeywords: string[];
}

export interface GameItem {
  id: string;
  name: string;
  shopId: ShopId;
  category: string;
  price: number;
  description: string;
  keywords: string[];
  color: string;
  sellerName?: string;
  sellerUid?: string;
  isPlayerItem?: boolean;
  isCloud?: boolean;
  inStock: boolean;
  salesCount: number;
  searchHits: number;
}

export interface CartEntry {
  itemId: string;
  quantity: number;
}

export interface GameOrder {
  id: string;
  docId?: string;
  buyerUid?: string;
  createdAt: string;
  items: { itemId: string; name: string; price: number; quantity: number; shopId: ShopId }[];
  total: number;
  shopId: ShopId;
  status: OrderStatus;
  buyerName: string;
  isAutoDrop?: boolean;
  note?: string;
}

export interface PlayerProfile {
  name: string;
  role: PlayerRole;
  shirtColor: string;
  hatColor: string;
  walletKz: number;
  begaCoins: number;
  deliveriesDone: number;
  itemsSold: number;
  itemsBought: number;
  neighborhood: string;
  xp: number;
  level: number;
  missionsDone: number;
}

export interface CloudUserSummary extends PlayerProfile {
  uid: string;
  email?: string;
}

export interface AlgorithmSignal {
  term: string;
  source: 'pesquisa' | 'compra' | 'venda';
  shopId?: ShopId;
  timestamp: string;
}

export interface AlgorithmConfig {
  searchWeight: number;
  saleWeight: number;
  purchaseWeight: number;
  autoDispatchEnabled: boolean;
}

export type AlgoContainerKind = 'pesquisa' | 'banca' | 'compras' | 'motor' | 'entrega' | 'api-custom';

export type AlgoContainerMode = 'interno' | 'api-externa';

export interface AlgoContainerNode {
  id: string;
  name: string;
  kind: AlgoContainerKind;
  endpoint: string;
  mode: AlgoContainerMode;
  enabled: boolean;
  weight: number;
  connectsTo: string[];
  targetShopId?: ShopId;
  externalUrl?: string;
  description: string;
}

export interface WorldSettings {
  adminDomainLabel: string;
  welcomeBanner: string;
  lighting: WorldLighting;
  worldSeed: string;
}

export interface RecommendedShopResult {
  shopId: ShopId;
  score: number;
  reason: string;
  matchedTerms: string[];
}

export interface GameStoreState {
  profile: PlayerProfile;
  items: GameItem[];
  orders: GameOrder[];
  signals: AlgorithmSignal[];
  algoConfig: AlgorithmConfig;
  dockerContainers: AlgoContainerNode[];
  worldSettings: WorldSettings;
  adminPassHash: string | null;
  adminName: string;
  adminNote: string;
}

export interface ActiveDeliveryEvent {
  id: string;
  shopId: ShopId;
  label: string;
  isAutoDrop?: boolean;
  startedAt: number;
}

export interface DestinationDef {
  id: string;
  name: string;
  shortName: string;
  color: string;
  roofColor: string;
  x: number;
  z: number;
  interactRadius: number;
}

export type MissionStep = 'recebido' | 'recolher' | 'deslocacao' | 'entregar' | 'recompensa';

export interface MissionOffer {
  id: string;
  title: string;
  itemName: string;
  itemCategory: string;
  shopId: ShopId;
  shopName: string;
  destinationId: string;
  destinationName: string;
  customerName: string;
  rewardKz: number;
  rewardXp: number;
  rewardCoins: number;
  distanceMeters: number;
}

export interface ActiveMission extends MissionOffer {
  step: MissionStep;
  acceptedAt: string;
  packagePickedUp: boolean;
  deliveredToCustomer: boolean;
}

export interface WorldTelemetry {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  motoVisible: boolean;
  motoX: number;
  motoZ: number;
  nearDestinationId: string | null;
}
