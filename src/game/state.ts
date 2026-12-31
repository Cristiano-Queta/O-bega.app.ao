import {
  AlgoContainerNode,
  AlgorithmConfig,
  GameItem,
  GameStoreState,
  PlayerRole,
  RecommendedShopResult,
  ShopDef,
  ShopId,
} from './types';

export const STORAGE_KEY = 'obega_voxel_state_v1';
export const ADMIN_SESSION_KEY = 'obega_admin_session_v1';

export const ROLE_META: Record<
  PlayerRole,
  {
    label: string;
    shortDesc: string;
    perk: string;
    accent: string;
    defaultShirt: string;
    defaultHat: string;
    speedMult: number;
  }
> = {
  cliente: {
    label: 'Cliente VIP',
    shortDesc: 'Explora lojas e recebe entregas rápidas.',
    perk: '+10% Bega Coins nas compras',
    accent: '#FF5A00',
    defaultShirt: '#FF5A00',
    defaultHat: '#1E293B',
    speedMult: 1.0,
  },
  estafeta: {
    label: 'Estafeta Bega',
    shortDesc: 'Entrega encomendas pela cidade com velocidade extra.',
    perk: '+35% velocidade de movimento',
    accent: '#F59E0B',
    defaultShirt: '#F59E0B',
    defaultHat: '#FF5A00',
    speedMult: 1.35,
  },
  vendedor: {
    label: 'Vendedor / Chef',
    shortDesc: 'Gere a sua banca e vende os seus produtos.',
    perk: 'NPCs compram da sua banca 2x mais rápido',
    accent: '#10B981',
    defaultShirt: '#10B981',
    defaultHat: '#FFFFFF',
    speedMult: 1.08,
  },
  construtor: {
    label: 'Explorador Livre',
    shortDesc: 'Cria a sua identidade e testa o algoritmo.',
    perk: 'Acesso rápido a todas as lojas e bancas',
    accent: '#3B82F6',
    defaultShirt: '#3B82F6',
    defaultHat: '#F59E0B',
    speedMult: 1.18,
  },
};

export const SHOPS: ShopDef[] = [
  {
    id: 'burger',
    name: 'Brava Burger',
    subtitle: 'Hambúrgueres artesanais & grelhados quentes',
    color: '#DC2626',
    accent: '#F59E0B',
    x: -13,
    z: -11,
    interactRadius: 6.8,
    tagKeywords: ['hamburguer', 'hamburger', 'amburguer', 'burger', 'frango', 'batata', 'pizza', 'comida', 'lanche', 'refeicao'],
  },
  {
    id: 'begamart',
    name: 'BegaMart',
    subtitle: 'Supermercado dark-store · Entrega rápida',
    color: '#FF5A00',
    accent: '#FFFFFF',
    x: 13,
    z: -11,
    interactRadius: 6.8,
    tagKeywords: ['supermercado', 'frescos', 'pao', 'leite', 'cafe', 'sumo', 'agua', 'arroz', 'compras', 'grosso', 'manga'],
  },
  {
    id: 'farmacia',
    name: 'Farmácia Vida',
    subtitle: 'Saúde, vitaminas e primeiros socorros',
    color: '#16A34A',
    accent: '#DCFCE7',
    x: -13,
    z: 11,
    interactRadius: 6.8,
    tagKeywords: ['farmacia', 'vitamina', 'saude', 'protetor', 'creme', 'remedio', 'bem-estar', 'termometro'],
  },
  {
    id: 'tech',
    name: 'Bega Tech & Flores',
    subtitle: 'Eletrónica, carregadores e ramos frescos',
    color: '#2563EB',
    accent: '#F472B6',
    x: 13,
    z: 11,
    interactRadius: 6.8,
    tagKeywords: ['tech', 'fone', 'auscultador', 'power bank', 'carregador', 'flor', 'ramo', 'presente', 'rosa'],
  },
  {
    id: 'banca',
    name: 'A Sua Banca',
    subtitle: 'Venda o que quiser na praça de Luanda',
    color: '#F59E0B',
    accent: '#78350F',
    x: 0,
    z: -18,
    interactRadius: 6.4,
    tagKeywords: ['banca', 'vender', 'meu', 'mercado', 'negocio', 'empreendedor'],
  },
];

export const INITIAL_ITEMS: GameItem[] = [
  {
    id: 'itm-burger-smash',
    name: 'Hambúrguer Bega Smash Duplo',
    shopId: 'burger',
    category: 'Hambúrgueres',
    price: 7800,
    description: 'Dois discos de carne na brasa, queijo cheddar fundido, molho da casa e batata rústica.',
    keywords: ['hamburguer', 'amburguer', 'burger', 'smash', 'carne', 'queijo', 'lanche', 'batata'],
    color: '#DC2626',
    inStock: true,
    salesCount: 42,
    searchHits: 18,
  },
  {
    id: 'itm-frango-piripiri',
    name: 'Frango Piri-Piri com Banana Frita',
    shopId: 'burger',
    category: 'Grelhados',
    price: 8900,
    description: 'Meio frango grelhado com limão, gindungo suave, banana pão dourada e arroz de ervas.',
    keywords: ['frango', 'piripiri', 'banana', 'grelhado', 'almoco', 'comida'],
    color: '#EA580C',
    inStock: true,
    salesCount: 31,
    searchHits: 12,
  },
  {
    id: 'itm-pizza-lenha',
    name: 'Pizza Artesanal Margherita',
    shopId: 'burger',
    category: 'Pizzas',
    price: 9500,
    description: 'Massa de 48h, tomate italiano, mozzarella fresca e manjericão direto do forno.',
    keywords: ['pizza', 'queijo', 'massa', 'jantar', 'forno'],
    color: '#B91C1C',
    inStock: true,
    salesCount: 24,
    searchHits: 9,
  },
  {
    id: 'itm-cesto-fresco',
    name: 'Cesto Frescos BegaMart',
    shopId: 'begamart',
    category: 'Supermercado',
    price: 12900,
    description: 'Abacates, tomates maduros, laranjas, ovos caipiras, leite fresco e baguete quente.',
    keywords: ['frescos', 'supermercado', 'fruta', 'pao', 'leite', 'abacate', 'cesto'],
    color: '#FF5A00',
    inStock: true,
    salesCount: 37,
    searchHits: 14,
  },
  {
    id: 'itm-sumo-manga',
    name: 'Sumo Natural Manga & Maracujá',
    shopId: 'begamart',
    category: 'Bebidas',
    price: 3800,
    description: 'Prensado a frio sem açúcar adicionado, servido bem gelado.',
    keywords: ['sumo', 'manga', 'maracuja', 'bebida', 'fresco'],
    color: '#F59E0B',
    inStock: true,
    salesCount: 29,
    searchHits: 10,
  },
  {
    id: 'itm-arroz-25kg',
    name: 'Saco de Arroz Agulha (25 kg)',
    shopId: 'begamart',
    category: 'Por Grosso',
    price: 27900,
    description: 'Abastecimento mensal com entrega programada para casa ou negócio.',
    keywords: ['arroz', 'grosso', 'saco', 'despensa', 'casa'],
    color: '#A16207',
    inStock: true,
    salesCount: 18,
    searchHits: 7,
  },
  {
    id: 'itm-cafe-kwanza',
    name: 'Café Arábica do Kwanza Sul',
    shopId: 'begamart',
    category: 'Despensa',
    price: 6800,
    description: 'Torra média com notas de cacau e aroma fresco angolano.',
    keywords: ['cafe', 'arabica', 'angola', 'manha', 'bebida'],
    color: '#78350F',
    inStock: true,
    salesCount: 21,
    searchHits: 8,
  },
  {
    id: 'itm-kit-vitaminas',
    name: 'Kit Vitaminas & Bem-Estar',
    shopId: 'farmacia',
    category: 'Farmácia',
    price: 18500,
    description: 'Multivitamínico diário, hidratante suave, sabonete de eucalipto e kit rápido.',
    keywords: ['vitamina', 'farmacia', 'saude', 'bem-estar', 'hidratante', 'remedio'],
    color: '#16A34A',
    inStock: true,
    salesCount: 19,
    searchHits: 6,
  },
  {
    id: 'itm-protetor-solar',
    name: 'Protetor Solar FPS 50+',
    shopId: 'farmacia',
    category: 'Dermatologia',
    price: 14200,
    description: 'Toque seco resistente ao sol tropical de Luanda.',
    keywords: ['protetor', 'solar', 'pele', 'farmacia', 'fps'],
    color: '#059669',
    inStock: true,
    salesCount: 15,
    searchHits: 5,
  },
  {
    id: 'itm-auscultadores',
    name: 'Auscultadores Wireless + Power Bank',
    shopId: 'tech',
    category: 'Eletrónica',
    price: 46500,
    description: 'Som limpo, bateria de 32 horas e carregador portátil de 10.000 mAh.',
    keywords: ['fone', 'auscultador', 'tech', 'eletronica', 'power bank', 'carregador', 'bluetooth'],
    color: '#2563EB',
    inStock: true,
    salesCount: 14,
    searchHits: 6,
  },
  {
    id: 'itm-ramo-tangerina',
    name: 'Ramo Tangerina & Eucalipto',
    shopId: 'tech',
    category: 'Flores',
    price: 22000,
    description: 'Arranjo fresco montado à mão em papel kraft com cartão incluído.',
    keywords: ['flor', 'ramo', 'rosa', 'presente', 'eucalipto', 'casa'],
    color: '#EC4899',
    inStock: true,
    salesCount: 16,
    searchHits: 5,
  },
  {
    id: 'itm-banca-demo',
    name: 'Hambúrguer Caseiro da Praça',
    shopId: 'banca',
    category: 'Banca do Jogador',
    price: 5200,
    description: 'Receita especial criada na sua banca voxel em Luanda. Pronto para vender!',
    keywords: ['hamburguer', 'amburguer', 'burger', 'banca', 'caseiro', 'especial'],
    color: '#D97706',
    sellerName: 'Você',
    isPlayerItem: true,
    inStock: true,
    salesCount: 4,
    searchHits: 2,
  },
];

export const DEFAULT_ALGO_CONFIG: AlgorithmConfig = {
  searchWeight: 3,
  saleWeight: 4,
  purchaseWeight: 2,
  autoDispatchEnabled: true,
};

export const DEFAULT_DOCKER_CONTAINERS: AlgoContainerNode[] = [
  {
    id: 'app-pesquisa',
    name: 'App Pesquisa',
    kind: 'pesquisa',
    endpoint: '/api/pesquisa',
    mode: 'interno',
    enabled: true,
    weight: 3,
    connectsTo: ['app-motor'],
    description: 'Captura o que o jogador pesquisa e envia sinais JSON para o motor.',
  },
  {
    id: 'app-banca',
    name: 'App Banca',
    kind: 'banca',
    endpoint: '/api/banca',
    mode: 'interno',
    enabled: true,
    weight: 4,
    connectsTo: ['app-motor'],
    description: 'Monitoriza vendas da banca do jogador para reforçar afinidade.',
  },
  {
    id: 'app-compras',
    name: 'App Compras',
    kind: 'compras',
    endpoint: '/api/compras',
    mode: 'interno',
    enabled: true,
    weight: 2,
    connectsTo: ['app-motor'],
    description: 'Lê pedidos concluídos e atualiza prioridades de lojas.',
  },
  {
    id: 'app-motor',
    name: 'Motor Algoritmo',
    kind: 'motor',
    endpoint: '/api/motor',
    mode: 'interno',
    enabled: true,
    weight: 1,
    connectsTo: ['app-entrega'],
    description: 'Núcleo que junta todos os apps ligados e calcula o ranking 3D.',
  },
  {
    id: 'app-entrega',
    name: 'App Moto Entrega',
    kind: 'entrega',
    endpoint: '/api/entrega',
    mode: 'interno',
    enabled: true,
    weight: 1,
    connectsTo: [],
    description: 'Recebe a loja vencedora e despacha a moto e o farol dourado.',
  },
];

export function isSafeExternalHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 200) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      !host.includes('.') && !host.includes(':') ||
      host === 'localhost' ||
      host === '::1' ||
      host === '::' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const a = Number(ipv4Match[1]);
      const b = Number(ipv4Match[2]);
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
      ) {
        return false;
      }
    }
    if (host.includes(':')) {
      if (
        host.startsWith('fc') ||
        host.startsWith('fd') ||
        host.startsWith('fe80') ||
        host.startsWith('::ffff:')
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizeDockerContainers(raw: unknown): AlgoContainerNode[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_DOCKER_CONTAINERS.map((c) => ({ ...c, connectsTo: [...c.connectsTo] }));
  const validKinds = ['pesquisa', 'banca', 'compras', 'motor', 'entrega', 'api-custom'];
  const validShops: ShopId[] = ['burger', 'begamart', 'farmacia', 'tech', 'banca'];
  const cleaned = raw
    .filter((n): n is AlgoContainerNode => Boolean(n && typeof n === 'object' && typeof (n as AlgoContainerNode).id === 'string' && typeof (n as AlgoContainerNode).name === 'string'))
    .slice(0, 12)
    .map((n) => {
      const mode: AlgoContainerNode['mode'] = n.mode === 'api-externa' ? 'api-externa' : 'interno';
      const candidateUrl = typeof n.externalUrl === 'string' ? n.externalUrl.trim() : '';
      return {
        id: String(n.id).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64) || `app-${Date.now()}`,
        name: String(n.name).trim().slice(0, 48) || 'App Objeto',
        kind: (validKinds.includes(n.kind) ? n.kind : 'api-custom') as AlgoContainerNode['kind'],
        endpoint: String(n.endpoint || '/api/custom').trim().slice(0, 80),
        mode,
        enabled: n.enabled !== false,
        weight: Math.max(0, Math.min(10, Number(n.weight) || 0)),
        connectsTo: Array.isArray(n.connectsTo)
          ? n.connectsTo.map((x) => String(x).slice(0, 64)).slice(0, 8)
          : [],
        targetShopId: n.targetShopId && validShops.includes(n.targetShopId) ? n.targetShopId : undefined,
        externalUrl: mode === 'api-externa' && isSafeExternalHttpsUrl(candidateUrl) ? candidateUrl : undefined,
        description: String(n.description ?? '').trim().slice(0, 160),
      };
    });
  return cleaned.length > 0 ? cleaned : DEFAULT_DOCKER_CONTAINERS.map((c) => ({ ...c, connectsTo: [...c.connectsTo] }));
}

export function createDefaultState(): GameStoreState {
  return {
    profile: {
      name: 'Jogador Luanda',
      role: 'cliente',
      shirtColor: '#FF5A00',
      hatColor: '#1E293B',
      walletKz: 120000,
      begaCoins: 250,
      deliveriesDone: 0,
      itemsSold: 4,
      itemsBought: 0,
      neighborhood: 'Talatona',
      xp: 0,
      level: 1,
      missionsDone: 0,
    },
    items: INITIAL_ITEMS,
    orders: [],
    signals: [
      {
        term: 'hamburguer',
        source: 'pesquisa',
        shopId: 'burger',
        timestamp: new Date().toISOString(),
      },
    ],
    algoConfig: DEFAULT_ALGO_CONFIG,
    dockerContainers: DEFAULT_DOCKER_CONTAINERS.map((c) => ({ ...c, connectsTo: [...c.connectsTo] })),
    worldSettings: {
      adminDomainLabel: 'admin.obega.ao',
      welcomeBanner: 'Bem-vindo ao mundo O Bega · Pesquise ou venda e o algoritmo entrega até si',
      lighting: 'dia',
      worldSeed: 'LUANDA-01',
    },
    adminPassHash: null,
    adminName: 'Proprietário O Bega',
    adminNote: 'Configure aqui os pesos do algoritmo, lojas e entregas da praça.',
  };
}

export function loadGameState(): GameStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<GameStoreState>;
    const defaults = createDefaultState();
    const safeItems =
      Array.isArray(parsed.items) && parsed.items.length > 0
        ? parsed.items
            .filter((i): i is GameItem => Boolean(i && typeof i === 'object' && typeof i.id === 'string' && typeof i.name === 'string'))
            .map((i) => ({
              ...i,
              keywords: Array.isArray(i.keywords) ? i.keywords.map(String) : [],
              price: Number.isFinite(Number(i.price)) ? Number(i.price) : 0,
              salesCount: Number.isFinite(Number(i.salesCount)) ? Number(i.salesCount) : 0,
              searchHits: Number.isFinite(Number(i.searchHits)) ? Number(i.searchHits) : 0,
              inStock: i.inStock !== false,
            }))
        : [];
    const safeOrders = Array.isArray(parsed.orders)
      ? parsed.orders.filter((o) => Boolean(o && typeof o === 'object' && typeof o.id === 'string' && Array.isArray(o.items)))
      : [];
    const safeSignals = Array.isArray(parsed.signals)
      ? parsed.signals.filter((s) => Boolean(s && typeof s === 'object' && typeof s.term === 'string'))
      : defaults.signals;

    return {
      ...defaults,
      ...parsed,
      profile: {
        ...defaults.profile,
        ...(parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : {}),
      },
      algoConfig: {
        ...defaults.algoConfig,
        ...(parsed.algoConfig && typeof parsed.algoConfig === 'object' ? parsed.algoConfig : {}),
      },
      dockerContainers: sanitizeDockerContainers(parsed.dockerContainers),
      worldSettings: {
        ...defaults.worldSettings,
        ...(parsed.worldSettings && typeof parsed.worldSettings === 'object' ? parsed.worldSettings : {}),
      },
      items: safeItems.length > 0 ? safeItems : defaults.items,
      orders: safeOrders,
      signals: safeSignals,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveGameState(state: GameStoreState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const salted = `obega-salt-2026::${text.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest if Web Crypto is blocked in an insecure context
  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function formatKz(amount: number): string {
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted} Kz`;
}

export function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function inferShopFromTerm(term: string, items: GameItem[]): ShopId | undefined {
  const clean = normalizeText(term);
  if (!clean) return undefined;

  // First check direct product matches
  for (const item of items) {
    const nameMatch = normalizeText(item.name).includes(clean);
    const kwMatch = item.keywords.some((k) => normalizeText(k).includes(clean) || clean.includes(normalizeText(k)));
    if (nameMatch || kwMatch) return item.shopId;
  }

  for (const shop of SHOPS) {
    if (
      normalizeText(shop.name).includes(clean) ||
      shop.tagKeywords.some((k) => clean.includes(k) || k.includes(clean))
    ) {
      return shop.id;
    }
  }
  return undefined;
}

export function computeRecommendations(
  state: GameStoreState
): {
  topShop: RecommendedShopResult;
  shopRanking: RecommendedShopResult[];
  recommendedItems: GameItem[];
  topTerms: { term: string; count: number }[];
  activeContainerIds: string[];
  motorRunning: boolean;
  deliveryConnected: boolean;
} {
  const { signals, items, algoConfig } = state;
  const containers = sanitizeDockerContainers(state.dockerContainers);

  const motorNode = containers.find((c) => c.kind === 'motor');
  const deliveryNode = containers.find((c) => c.kind === 'entrega');
  const motorRunning = motorNode ? motorNode.enabled : true;
  const deliveryConnected = Boolean(
    motorRunning &&
      deliveryNode?.enabled &&
      (!motorNode || motorNode.connectsTo.includes(deliveryNode.id))
  );

  const searchNode = containers.find((c) => c.kind === 'pesquisa');
  const saleNode = containers.find((c) => c.kind === 'banca');
  const buyNode = containers.find((c) => c.kind === 'compras');

  const isLinkedToMotor = (node?: AlgoContainerNode): boolean => {
    if (!node || !node.enabled || !motorRunning) return false;
    if (!motorNode) return true;
    return node.connectsTo.includes(motorNode.id);
  };

  const effSearchWeight = isLinkedToMotor(searchNode) ? (searchNode?.weight ?? algoConfig.searchWeight) : 0;
  const effSaleWeight = isLinkedToMotor(saleNode) ? (saleNode?.weight ?? algoConfig.saleWeight) : 0;
  const effBuyWeight = isLinkedToMotor(buyNode) ? (buyNode?.weight ?? algoConfig.purchaseWeight) : 0;

  const activeContainerIds = containers
    .filter((c) => c.enabled && (c.kind === 'motor' || c.kind === 'entrega' ? motorRunning : isLinkedToMotor(c)))
    .map((c) => c.id);

  const scoreMap = new Map<ShopId, { score: number; terms: Set<string>; searchScore: number; saleScore: number; buyScore: number; customBoost: number }>();

  for (const shop of SHOPS) {
    scoreMap.set(shop.id, { score: 0, terms: new Set(), searchScore: 0, saleScore: 0, buyScore: 0, customBoost: 0 });
  }

  const termCounts = new Map<string, number>();

  if (motorRunning) {
    signals.slice(-60).forEach((sig, index) => {
      const clean = normalizeText(sig.term);
      if (clean) {
        termCounts.set(clean, (termCounts.get(clean) ?? 0) + 1);
      }
      const recencyBoost = 1 + index / Math.max(20, signals.length);
      const targetShop = sig.shopId ?? inferShopFromTerm(sig.term, items);
      if (!targetShop) return;
      const entry = scoreMap.get(targetShop);
      if (!entry) return;
      if (clean) entry.terms.add(clean);

      if (sig.source === 'pesquisa' && effSearchWeight > 0) {
        const add = effSearchWeight * recencyBoost;
        entry.score += add;
        entry.searchScore += add;
      } else if (sig.source === 'venda' && effSaleWeight > 0) {
        const add = effSaleWeight * recencyBoost;
        entry.score += add;
        entry.saleScore += add;
      } else if (sig.source === 'compra' && effBuyWeight > 0) {
        const add = effBuyWeight * recencyBoost;
        entry.score += add;
        entry.buyScore += add;
      }
    });

    // Apply custom App-Objects (Docker containers / external APIs) linked to Motor
    for (const node of containers) {
      if (node.kind === 'api-custom' && isLinkedToMotor(node) && node.targetShopId) {
        const entry = scoreMap.get(node.targetShopId);
        if (entry) {
          const boost = node.weight * 2.5;
          entry.score += boost;
          entry.customBoost += boost;
          entry.terms.add(normalizeText(node.name));
        }
      }
    }

    // Also add small base from live player stall item sales when App Banca is active
    if (effSaleWeight > 0) {
      for (const item of items) {
        const entry = scoreMap.get(item.shopId);
        if (entry && item.isPlayerItem) {
          entry.score += item.salesCount * 0.4;
        }
      }
    }
  }

  const shopRanking: RecommendedShopResult[] = SHOPS.map((shop) => {
    const entry = scoreMap.get(shop.id)!;
    let reason = motorRunning ? 'Tendência local em Luanda' : 'Motor Algoritmo parado na Docker';
    if (motorRunning) {
      if (entry.customBoost > 0 && entry.customBoost >= entry.searchScore && entry.customBoost >= entry.saleScore) {
        reason = 'Impulsionado por App-Objeto conectado';
      } else if (entry.searchScore >= entry.saleScore && entry.searchScore >= entry.buyScore && entry.searchScore > 0) {
        reason = 'App Pesquisa → Motor Algoritmo';
      } else if (entry.saleScore >= entry.searchScore && entry.saleScore >= entry.buyScore && entry.saleScore > 0) {
        reason = 'App Banca → Motor Algoritmo';
      } else if (entry.buyScore > 0) {
        reason = 'App Compras → Motor Algoritmo';
      }
    }
    return {
      shopId: shop.id,
      score: Math.round(entry.score * 10) / 10,
      reason,
      matchedTerms: Array.from(entry.terms).slice(0, 4),
    };
  }).sort((a, b) => b.score - a.score);

  const topShop = shopRanking[0] ?? {
    shopId: 'burger' as ShopId,
    score: 0,
    reason: 'Destaque da praça',
    matchedTerms: ['hamburguer'],
  };

  const recentTerms = Array.from(termCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([term, count]) => ({ term, count }));

  const scoredItems = items
    .filter((i) => i.inStock)
    .map((item) => {
      let score = item.salesCount * 0.25 + item.searchHits * 0.5;
      const rankIdx = shopRanking.findIndex((s) => s.shopId === item.shopId);
      if (rankIdx === 0) score += 12;
      else if (rankIdx === 1) score += 6;

      for (const { term, count } of recentTerms) {
        if (
          normalizeText(item.name).includes(term) ||
          item.keywords.some((k) => normalizeText(k).includes(term) || term.includes(normalizeText(k)))
        ) {
          score += count * effSearchWeight * 2.2;
        }
      }
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);

  return {
    topShop,
    shopRanking,
    recommendedItems: scoredItems.slice(0, 6).map((x) => x.item),
    topTerms: recentTerms,
    activeContainerIds,
    motorRunning,
    deliveryConnected,
  };
}

export function buildContainerApiResponse(
  container: AlgoContainerNode,
  state: GameStoreState
): Record<string, unknown> {
  const recs = computeRecommendations(state);
  const motorNode = state.dockerContainers.find((c) => c.kind === 'motor');
  const connected = container.enabled && (
    container.kind === 'motor' ||
    container.kind === 'entrega' ||
    !motorNode ||
    container.connectsTo.includes(motorNode.id)
  );
  return {
    app: container.name,
    endpoint: container.endpoint,
    mode: container.mode,
    status: container.enabled ? 200 : 503,
    state: container.enabled ? (connected ? 'CONECTADO' : 'ISOLADO') : 'PARADO',
    weight: container.weight,
    connectsTo: container.connectsTo,
    output: {
      topShop: recs.topShop.shopId,
      topScore: recs.topShop.score,
      reason: recs.topShop.reason,
      motorRunning: recs.motorRunning,
      deliveryReady: recs.deliveryConnected,
    },
    timestamp: new Date().toISOString(),
  };
}
