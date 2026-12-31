import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  AlgoContainerNode,
  AlgorithmConfig,
  AlgorithmSignal,
  CloudUserSummary,
  GameItem,
  GameOrder,
  OrderStatus,
  PlayerProfile,
  PlayerRole,
  ShopId,
  WorldSettings,
} from './types';
import {
  DEFAULT_ALGO_CONFIG,
  DEFAULT_DOCKER_CONTAINERS,
  INITIAL_ITEMS,
  createDefaultState,
  sanitizeDockerContainers,
} from './state';

export const ADMIN_OWNER_EMAIL = 'gildoqueta4@gmail.com';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const VALID_ROLES: PlayerRole[] = ['cliente', 'estafeta', 'vendedor', 'construtor'];
const VALID_SHOPS: ShopId[] = ['burger', 'begamart', 'farmacia', 'tech', 'banca'];

function sanitizeStr(val: string, maxLen: number, fallback: string): string {
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeColor(val: string | undefined, fallback = '#FF5A00'): string {
  return val && HEX_COLOR_RE.test(val) ? val : fallback;
}

function sanitizeRole(val: string | undefined): PlayerRole {
  return VALID_ROLES.includes(val as PlayerRole) ? (val as PlayerRole) : 'cliente';
}

function sanitizeShop(val: string | undefined): ShopId {
  return VALID_SHOPS.includes(val as ShopId) ? (val as ShopId) : 'burger';
}

function sanitizeKeywords(keywords: string[]): string[] {
  return keywords
    .map((k) => k.trim().slice(0, 40))
    .filter((k) => k.length >= 1)
    .slice(0, 12);
}

function toIsoString(ts: unknown): string {
  if (ts instanceof Timestamp) return ts.toDate().toISOString();
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export function isVerifiedAdminEmail(user: User | null): boolean {
  return Boolean(user && user.email === ADMIN_OWNER_EMAIL && user.emailVerified);
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (isVerifiedAdminEmail(user)) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    // Non-admin denial is expected during role probe; log without blocking guest/player login
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return false;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfile(user: User): Promise<PlayerProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        name: sanitizeStr(String(d.name ?? ''), 48, user.displayName || 'Jogador Luanda'),
        role: sanitizeRole(String(d.role ?? 'cliente')),
        shirtColor: sanitizeColor(String(d.shirtColor ?? ''), '#FF5A00'),
        hatColor: sanitizeColor(String(d.hatColor ?? ''), '#1E293B'),
        walletKz: Math.max(0, Number(d.walletKz) || 0),
        begaCoins: Math.max(0, Number(d.begaCoins) || 0),
        deliveriesDone: Math.max(0, Number(d.deliveriesDone) || 0),
        itemsSold: Math.max(0, Number(d.itemsSold) || 0),
        itemsBought: Math.max(0, Number(d.itemsBought) || 0),
        neighborhood: sanitizeStr(String(d.neighborhood ?? ''), 64, 'Talatona'),
        xp: Math.max(0, Number(d.xp) || 0),
        level: Math.max(1, Number(d.level) || 1),
        missionsDone: Math.max(0, Number(d.missionsDone) || 0),
      };
    }

    const base = createDefaultState().profile;
    const displayName = sanitizeStr(user.displayName || user.email?.split('@')[0] || base.name, 48, base.name);
    const payload: Record<string, unknown> = {
      uid: user.uid,
      name: displayName,
      role: base.role,
      shirtColor: base.shirtColor,
      hatColor: base.hatColor,
      walletKz: 120000,
      begaCoins: 250,
      deliveriesDone: 0,
      itemsSold: 0,
      itemsBought: 0,
      xp: 0,
      level: 1,
      missionsDone: 0,
      neighborhood: base.neighborhood,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.email) {
      payload.email = user.email.slice(0, 120);
    }
    await setDoc(ref, payload);
    return {
      ...base,
      name: displayName,
      itemsSold: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  patch: {
    name?: string;
    role?: PlayerRole;
    shirtColor?: string;
    hatColor?: string;
    neighborhood?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) cleanPatch.name = sanitizeStr(patch.name, 48, 'Jogador Luanda');
  if (patch.role !== undefined) cleanPatch.role = sanitizeRole(patch.role);
  if (patch.shirtColor !== undefined) cleanPatch.shirtColor = sanitizeColor(patch.shirtColor, '#FF5A00');
  if (patch.hatColor !== undefined) cleanPatch.hatColor = sanitizeColor(patch.hatColor, '#1E293B');
  if (patch.neighborhood !== undefined) cleanPatch.neighborhood = sanitizeStr(patch.neighborhood, 64, 'Talatona');

  try {
    await updateDoc(doc(db, 'users', uid), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserCounters(
  uid: string,
  counters: {
    walletKz?: number;
    begaCoins?: number;
    deliveriesDone?: number;
    itemsSold?: number;
    itemsBought?: number;
    xp?: number;
    level?: number;
    missionsDone?: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (counters.walletKz !== undefined) clean.walletKz = Math.max(0, Math.min(50000000, Math.round(counters.walletKz)));
  if (counters.begaCoins !== undefined) clean.begaCoins = Math.max(0, Math.min(10000000, Math.round(counters.begaCoins)));
  if (counters.deliveriesDone !== undefined) clean.deliveriesDone = Math.max(0, Math.round(counters.deliveriesDone));
  if (counters.itemsSold !== undefined) clean.itemsSold = Math.max(0, Math.round(counters.itemsSold));
  if (counters.itemsBought !== undefined) clean.itemsBought = Math.max(0, Math.round(counters.itemsBought));
  if (counters.xp !== undefined) clean.xp = Math.max(0, Math.min(10000000, Math.round(counters.xp)));
  if (counters.level !== undefined) clean.level = Math.max(1, Math.min(50, Math.round(counters.level)));
  if (counters.missionsDone !== undefined) clean.missionsDone = Math.max(0, Math.min(1000000, Math.round(counters.missionsDone)));

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserSignals(uid: string): Promise<AlgorithmSignal[]> {
  const path = `users/${uid}/signals`;
  try {
    const q = query(collection(db, 'users', uid, 'signals'), limit(60));
    const snap = await getDocs(q);
    const list: AlgorithmSignal[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        term: sanitizeStr(String(data.term ?? ''), 80, 'hamburguer'),
        source:
          data.source === 'venda' || data.source === 'compra' ? data.source : 'pesquisa',
        shopId: data.shopId ? sanitizeShop(String(data.shopId)) : undefined,
        timestamp: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordUserSignal(
  uid: string,
  signal: { term: string; source: 'pesquisa' | 'compra' | 'venda'; shopId?: ShopId }
): Promise<void> {
  const signalId = `sig-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `users/${uid}/signals/${signalId}`;
  const payload: Record<string, unknown> = {
    ownerUid: uid,
    term: sanitizeStr(signal.term, 80, 'produto'),
    source: signal.source,
    createdAt: serverTimestamp(),
  };
  if (signal.shopId) {
    payload.shopId = sanitizeShop(signal.shopId);
  }
  try {
    await setDoc(doc(db, 'users', uid, 'signals', signalId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearUserSignals(uid: string): Promise<void> {
  const path = `users/${uid}/signals`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'signals'), limit(60)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapDocToGameItem(id: string, data: Record<string, unknown>): GameItem {
  return {
    id,
    name: sanitizeStr(String(data.name ?? ''), 80, 'Artigo O Bega'),
    shopId: sanitizeShop(String(data.shopId ?? 'burger')),
    category: sanitizeStr(String(data.category ?? ''), 40, 'Geral'),
    price: Math.max(100, Number(data.price) || 1000),
    description: String(data.description ?? '').slice(0, 280),
    keywords: Array.isArray(data.keywords) ? sanitizeKeywords(data.keywords.map(String)) : [],
    color: sanitizeColor(String(data.color ?? ''), '#FF5A00'),
    sellerName: data.sellerName ? String(data.sellerName).slice(0, 48) : undefined,
    sellerUid: data.sellerUid ? String(data.sellerUid) : undefined,
    isPlayerItem: Boolean(data.isPlayerItem),
    isCloud: true,
    inStock: data.inStock !== false,
    salesCount: Math.max(0, Number(data.salesCount) || 0),
    searchHits: Math.max(0, Number(data.searchHits) || 0),
  };
}

export async function loadPlayerVisibleItems(uid: string): Promise<GameItem[]> {
  const path = 'items';
  try {
    const [inStockSnap, ownSnap] = await Promise.all([
      getDocs(query(collection(db, 'items'), where('inStock', '==', true), limit(100))),
      getDocs(query(collection(db, 'items'), where('sellerUid', '==', uid), limit(50))),
    ]);
    const map = new Map<string, GameItem>();
    inStockSnap.docs.forEach((d) => map.set(d.id, mapDocToGameItem(d.id, d.data())));
    ownSnap.docs.forEach((d) => map.set(d.id, mapDocToGameItem(d.id, d.data())));
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlayerStallItem(
  uid: string,
  sellerName: string,
  payload: {
    name: string;
    price: number;
    category: string;
    description: string;
    keywords: string;
    color: string;
  }
): Promise<GameItem> {
  const itemId = `plr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `items/${itemId}`;
  const cleanKeywords = sanitizeKeywords(payload.keywords.split(','));
  const cleanName = sanitizeStr(payload.name, 80, 'Produto da Banca');
  const cleanCategory = sanitizeStr(payload.category, 40, 'Banca do Jogador');
  const cleanPrice = Math.max(100, Math.min(5000000, Math.round(payload.price)));
  const cleanDesc = payload.description.trim().slice(0, 280);
  const cleanColor = sanitizeColor(payload.color, '#F59E0B');
  const cleanSeller = sanitizeStr(sellerName, 48, 'Jogador');

  try {
    await setDoc(doc(db, 'items', itemId), {
      name: cleanName,
      shopId: 'banca',
      category: cleanCategory,
      price: cleanPrice,
      description: cleanDesc,
      keywords: cleanKeywords,
      color: cleanColor,
      sellerName: cleanSeller,
      sellerUid: uid,
      isPlayerItem: true,
      inStock: true,
      salesCount: 0,
      searchHits: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: itemId,
      name: cleanName,
      shopId: 'banca',
      category: cleanCategory,
      price: cleanPrice,
      description: cleanDesc,
      keywords: cleanKeywords,
      color: cleanColor,
      sellerName: cleanSeller,
      sellerUid: uid,
      isPlayerItem: true,
      isCloud: true,
      inStock: true,
      salesCount: 0,
      searchHits: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudItem(itemId: string): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function incrementItemMetrics(
  itemId: string,
  salesDelta: number,
  searchDelta: number
): Promise<void> {
  const path = `items/${itemId}`;
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (salesDelta > 0) patch.salesCount = increment(Math.min(20, Math.round(salesDelta)));
  if (searchDelta > 0) patch.searchHits = increment(Math.min(5, Math.round(searchDelta)));
  if (salesDelta <= 0 && searchDelta <= 0) return;

  try {
    await updateDoc(doc(db, 'items', itemId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapDocToOrder(id: string, data: Record<string, unknown>): GameOrder {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  return {
    id: sanitizeStr(String(data.orderCode ?? id), 24, id.slice(0, 16)),
    docId: id,
    buyerUid: data.buyerUid ? String(data.buyerUid) : undefined,
    buyerName: sanitizeStr(String(data.buyerName ?? ''), 48, 'Jogador'),
    items: rawItems.map((entry: Record<string, unknown>) => ({
      itemId: String(entry.itemId ?? ''),
      name: String(entry.name ?? 'Produto').slice(0, 80),
      price: Math.max(0, Number(entry.price) || 0),
      quantity: Math.max(1, Number(entry.quantity) || 1),
      shopId: sanitizeShop(String(entry.shopId ?? 'burger')),
    })),
    total: Math.max(0, Number(data.total) || 0),
    shopId: sanitizeShop(String(data.shopId ?? 'burger')),
    status:
      data.status === 'confirmado' || data.status === 'entregue' ? data.status : 'a-caminho',
    isAutoDrop: Boolean(data.isAutoDrop),
    note: data.note ? String(data.note).slice(0, 200) : undefined,
    createdAt: toIsoString(data.createdAt),
  };
}

export async function loadPlayerOrders(uid: string): Promise<GameOrder[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), where('buyerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToOrder(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudOrder(
  uid: string,
  buyerName: string,
  orderCode: string,
  orderItems: { itemId: string; name: string; price: number; quantity: number; shopId: ShopId }[],
  total: number,
  shopId: ShopId,
  isAutoDrop: boolean
): Promise<GameOrder> {
  const docId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `orders/${docId}`;
  const cleanItems = orderItems.slice(0, 20).map((it) => ({
    itemId: sanitizeStr(it.itemId, 128, 'item'),
    name: sanitizeStr(it.name, 80, 'Produto'),
    price: Math.max(0, Math.min(5000000, Math.round(it.price))),
    quantity: Math.max(1, Math.min(99, Math.round(it.quantity))),
    shopId: sanitizeShop(it.shopId),
  }));
  const cleanCode = sanitizeStr(orderCode, 24, `BG-${Date.now().toString().slice(-4)}`).replace(
    /[^a-zA-Z0-9_-]/g,
    '-'
  );
  const cleanBuyer = sanitizeStr(buyerName, 48, 'Jogador');
  const cleanTotal = Math.max(0, Math.min(100000000, Math.round(total)));

  try {
    await setDoc(doc(db, 'orders', docId), {
      orderCode: cleanCode,
      buyerUid: uid,
      buyerName: cleanBuyer,
      items: cleanItems,
      total: cleanTotal,
      shopId: sanitizeShop(shopId),
      status: 'a-caminho',
      isAutoDrop: Boolean(isAutoDrop),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: cleanCode,
      docId,
      buyerUid: uid,
      buyerName: cleanBuyer,
      items: cleanItems,
      total: cleanTotal,
      shopId: sanitizeShop(shopId),
      status: 'a-caminho',
      isAutoDrop: Boolean(isAutoDrop),
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markOrderDelivered(orderDocId: string): Promise<void> {
  const path = `orders/${orderDocId}`;
  try {
    await updateDoc(doc(db, 'orders', orderDocId), {
      status: 'entregue',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadGlobalConfigs(): Promise<{
  worldSettings: WorldSettings;
  algoConfig: AlgorithmConfig;
  dockerContainers: AlgoContainerNode[];
}> {
  const defaults = createDefaultState();
  try {
    const [worldSnap, algoSnap, dockerSnap] = await Promise.all([
      getDoc(doc(db, 'config', 'world')),
      getDoc(doc(db, 'config', 'algo')),
      getDoc(doc(db, 'config', 'docker')),
    ]);
    const worldSettings: WorldSettings = worldSnap.exists()
      ? {
          adminDomainLabel: sanitizeStr(
            String(worldSnap.data().adminDomainLabel ?? ''),
            80,
            defaults.worldSettings.adminDomainLabel
          ),
          welcomeBanner: sanitizeStr(
            String(worldSnap.data().welcomeBanner ?? ''),
            160,
            defaults.worldSettings.welcomeBanner
          ),
          lighting:
            worldSnap.data().lighting === 'por-do-sol' || worldSnap.data().lighting === 'noite'
              ? worldSnap.data().lighting
              : 'dia',
          worldSeed: sanitizeStr(
            String(worldSnap.data().worldSeed ?? ''),
            32,
            defaults.worldSettings.worldSeed
          ),
        }
      : defaults.worldSettings;

    const algoConfig: AlgorithmConfig = algoSnap.exists()
      ? {
          searchWeight: Math.max(1, Math.min(10, Number(algoSnap.data().searchWeight) || 3)),
          saleWeight: Math.max(1, Math.min(10, Number(algoSnap.data().saleWeight) || 4)),
          purchaseWeight: Math.max(1, Math.min(10, Number(algoSnap.data().purchaseWeight) || 2)),
          autoDispatchEnabled: algoSnap.data().autoDispatchEnabled !== false,
        }
      : DEFAULT_ALGO_CONFIG;

    const dockerContainers = dockerSnap.exists()
      ? sanitizeDockerContainers(dockerSnap.data().containers)
      : DEFAULT_DOCKER_CONTAINERS.map((c) => ({ ...c, connectsTo: [...c.connectsTo] }));

    return { worldSettings, algoConfig, dockerContainers };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'config');
  }
}

// ------------------------------------------------------------------
// Admin Operations (enforced server-side by isAdmin() in firestore.rules)
// ------------------------------------------------------------------
export async function adminListAllItems(): Promise<GameItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'items'), limit(100)));
    return snap.docs.map((d) => mapDocToGameItem(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'items');
  }
}

export async function adminListAllOrders(): Promise<GameOrder[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    return snap.docs
      .map((d) => mapDocToOrder(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function adminListAllUsers(): Promise<CloudUserSummary[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: data.email ? String(data.email) : undefined,
        name: sanitizeStr(String(data.name ?? ''), 48, 'Jogador'),
        role: sanitizeRole(String(data.role ?? 'cliente')),
        shirtColor: sanitizeColor(String(data.shirtColor ?? ''), '#FF5A00'),
        hatColor: sanitizeColor(String(data.hatColor ?? ''), '#1E293B'),
        walletKz: Math.max(0, Number(data.walletKz) || 0),
        begaCoins: Math.max(0, Number(data.begaCoins) || 0),
        deliveriesDone: Math.max(0, Number(data.deliveriesDone) || 0),
        itemsSold: Math.max(0, Number(data.itemsSold) || 0),
        itemsBought: Math.max(0, Number(data.itemsBought) || 0),
        neighborhood: sanitizeStr(String(data.neighborhood ?? ''), 64, 'Luanda'),
        xp: Math.max(0, Number(data.xp) || 0),
        level: Math.max(1, Number(data.level) || 1),
        missionsDone: Math.max(0, Number(data.missionsDone) || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminSeedInitialCatalog(adminUid: string): Promise<number> {
  const path = 'items';
  try {
    const batch = writeBatch(db);
    // Keep explicit seed batch compact (<= 10 official items + 2 config docs)
    const seedItems = INITIAL_ITEMS.slice(0, 10);
    seedItems.forEach((item) => {
      batch.set(doc(db, 'items', item.id), {
        name: sanitizeStr(item.name, 80, 'Artigo'),
        shopId: sanitizeShop(item.shopId),
        category: sanitizeStr(item.category, 40, 'Geral'),
        price: Math.max(100, Math.round(item.price)),
        description: item.description.slice(0, 280),
        keywords: sanitizeKeywords(item.keywords),
        color: sanitizeColor(item.color, '#FF5A00'),
        sellerName: 'O Bega Oficial',
        sellerUid: adminUid,
        isPlayerItem: false,
        inStock: true,
        salesCount: Math.max(0, Math.round(item.salesCount)),
        searchHits: Math.max(0, Math.round(item.searchHits)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const defaults = createDefaultState();
    batch.set(doc(db, 'config', 'world'), {
      ...defaults.worldSettings,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'config', 'algo'), {
      ...DEFAULT_ALGO_CONFIG,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return seedItems.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminAddCatalogItem(
  adminUid: string,
  payload: {
    name: string;
    price: number;
    shopId: ShopId;
    category: string;
    description: string;
    keywords: string;
    color: string;
  }
): Promise<GameItem> {
  const itemId = `adm-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `items/${itemId}`;
  const cleanName = sanitizeStr(payload.name, 80, 'Artigo Admin');
  const cleanShop = sanitizeShop(payload.shopId);
  const cleanCat = sanitizeStr(payload.category, 40, 'Especial');
  const cleanPrice = Math.max(100, Math.min(5000000, Math.round(payload.price)));
  const cleanDesc = payload.description.trim().slice(0, 280);
  const cleanKeywords = sanitizeKeywords(payload.keywords.split(','));
  const cleanColor = sanitizeColor(payload.color, '#FF5A00');

  try {
    await setDoc(doc(db, 'items', itemId), {
      name: cleanName,
      shopId: cleanShop,
      category: cleanCat,
      price: cleanPrice,
      description: cleanDesc,
      keywords: cleanKeywords,
      color: cleanColor,
      sellerName: 'O Bega Oficial',
      sellerUid: adminUid,
      isPlayerItem: false,
      inStock: true,
      salesCount: 0,
      searchHits: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: itemId,
      name: cleanName,
      shopId: cleanShop,
      category: cleanCat,
      price: cleanPrice,
      description: cleanDesc,
      keywords: cleanKeywords,
      color: cleanColor,
      sellerName: 'O Bega Oficial',
      sellerUid: adminUid,
      isPlayerItem: false,
      isCloud: true,
      inStock: true,
      salesCount: 0,
      searchHits: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminToggleItemStock(itemId: string, inStock: boolean): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      inStock,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateOrderStatus(orderDocId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderDocId}`;
  try {
    await updateDoc(doc(db, 'orders', orderDocId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSaveWorldConfig(world: WorldSettings): Promise<void> {
  const path = 'config/world';
  try {
    await setDoc(doc(db, 'config', 'world'), {
      adminDomainLabel: sanitizeStr(world.adminDomainLabel, 80, 'admin.obega.ao'),
      welcomeBanner: sanitizeStr(world.welcomeBanner, 160, 'Bem-vindo ao mundo O Bega'),
      lighting:
        world.lighting === 'por-do-sol' || world.lighting === 'noite' ? world.lighting : 'dia',
      worldSeed: sanitizeStr(world.worldSeed, 32, 'LUANDA-01'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveAlgoConfig(algo: AlgorithmConfig): Promise<void> {
  const path = 'config/algo';
  try {
    await setDoc(doc(db, 'config', 'algo'), {
      searchWeight: Math.max(1, Math.min(10, Math.round(algo.searchWeight))),
      saleWeight: Math.max(1, Math.min(10, Math.round(algo.saleWeight))),
      purchaseWeight: Math.max(1, Math.min(10, Math.round(algo.purchaseWeight))),
      autoDispatchEnabled: Boolean(algo.autoDispatchEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSaveDockerConfig(containers: AlgoContainerNode[]): Promise<void> {
  const path = 'config/docker';
  const clean = sanitizeDockerContainers(containers).map((node) => {
    const out: Record<string, unknown> = {
      id: node.id,
      name: node.name,
      kind: node.kind,
      endpoint: node.endpoint,
      mode: node.mode,
      enabled: Boolean(node.enabled),
      weight: Math.max(0, Math.min(10, Math.round(node.weight))),
      connectsTo: node.connectsTo.slice(0, 8),
      description: node.description.slice(0, 160),
    };
    if (node.targetShopId) out.targetShopId = node.targetShopId;
    if (node.externalUrl) out.externalUrl = node.externalUrl.slice(0, 200);
    return out;
  });
  try {
    await setDoc(doc(db, 'config', 'docker'), {
      containers: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminGrantBonus(
  targetUid: string,
  walletKz: number,
  begaCoins: number
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      walletKz: Math.max(0, Math.min(50000000, Math.round(walletKz))),
      begaCoins: Math.max(0, Math.min(10000000, Math.round(begaCoins))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetUserRole(targetUid: string, role: PlayerRole): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: sanitizeRole(role),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
